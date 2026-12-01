/**
 * AG Ghost Prompt - Turn Context Extractor & Follow-up Message Predictor
 * Reads the finished session turn, blends the user's local speaking-style profile,
 * waits for the configured post-turn quiet delay, and publishes a natural single-line
 * placeholder suggestion ready to materialize via Tab / ArrowRight / Enter.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  callConversationRpc,
  generateViaLanguageServer,
  generateViaOpenAiCompatible,
} from './ls-client.mjs';
import {
  BRAIN_DIR,
  getPrediction,
  getSettings,
  isEffectiveEnabled,
  recordGeneratedStat,
  sanitizeConvId,
  savePrediction,
  tryAcquireTurnLock,
} from './state-store.mjs';
import {
  buildUserStyleProfile,
  extractUserRequestText,
  redactSecrets,
} from './style-profiler.mjs';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export function resolveTranscriptPath(conversationId, explicitPath = '') {
  if (explicitPath && existsSync(explicitPath)) return explicitPath;
  const id = sanitizeConvId(conversationId);
  if (!id) return '';
  const candidate = join(BRAIN_DIR, id, '.system_generated', 'logs', 'transcript.jsonl');
  return existsSync(candidate) ? candidate : '';
}

export function readRecentTurnContext(transcriptPath) {
  if (!transcriptPath || !existsSync(transcriptPath)) return null;
  try {
    const st = statSync(transcriptPath);
    if (st.size <= 0) return null;
    const maxTail = 512 * 1024;
    let raw = '';
    if (st.size <= maxTail) {
      raw = readFileSync(transcriptPath, 'utf-8');
    } else {
      const buf = readFileSync(transcriptPath);
      raw = buf.subarray(buf.length - maxTail).toString('utf-8');
      const nl = raw.indexOf('\n');
      if (nl !== -1) raw = raw.slice(nl + 1);
    }

    const userTurns = [];
    let latestAssistantReply = '';
    let lastStepIndex = 0;

    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const entry = JSON.parse(trimmed);
        if (typeof entry.step_index === 'number') {
          lastStepIndex = Math.max(lastStepIndex, entry.step_index);
        }
        if (entry.type === 'USER_INPUT') {
          const text = extractUserRequestText(entry.content || '');
          if (text) userTurns.push({ stepIndex: entry.step_index ?? 0, text });
        } else if (entry.type === 'PLANNER_RESPONSE') {
          const resp = String(entry.response || entry.content || '').trim();
          if (resp) {
            latestAssistantReply = redactSecrets(resp);
          }
        }
      } catch {}
    }

    if (userTurns.length === 0 && !latestAssistantReply) return null;

    // Trim long assistant markdown tightly for fast TTFT while preserving opening & closing intent
    let compactAssistant = latestAssistantReply;
    if (compactAssistant.length > 760) {
      compactAssistant =
        compactAssistant.slice(0, 240) +
        '\n...(略)...\n' +
        compactAssistant.slice(-480);
    }

    const tailSlice = latestAssistantReply.slice(-450);
    const asksChoiceOrConfirm =
      /[?？]/.test(tailSlice) ||
      /(?:确认|选择|告诉我|是否|需要我|方案\s*[AB12]|1\.\s+.*2\.\s+)/s.test(tailSlice);

    return {
      lastStepIndex,
      recentUserMessages: userTurns.slice(-2).map((u) => u.text.slice(0, 220)),
      latestAssistantReply: compactAssistant,
      asksChoiceOrConfirm,
    };
  } catch {
    return null;
  }
}

export function sanitizeSuggestedPlaceholder(rawText, profile) {
  if (!rawText) return '';
  let s = String(rawText).trim();

  // Take first non-empty line that isn't a markdown heading or label
  const lines = s
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return '';
  s = lines[0];

  // Strip common LLM prefixes or wrapping quotes/backticks
  s = s
    .replace(/^(?:建议(?:回复|输入|消息)?|下一句|用户(?:可能说)?|Placeholder|Draft)\s*[:：]\s*/i, '')
    .replace(/^["'“”‘’「」『』`]+|["'“”‘’「」『』`]+$/g, '')
    .replace(/\u00b7/g, '，') // Never emit middle dot per user typography rule
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Match the user's real trailing-period habit!
  const periodRatio = profile?.traits?.endsWithPeriodRatio ?? 0.15;
  if (periodRatio < 0.35) {
    s = s.replace(/[。.]$/, '');
  }

  if (s.length > 90) {
    s = s.slice(0, 90).replace(/[，,、\s]+$/, '');
  }
  if (s.length < 2) return '';
  return s;
}

export function buildPredictionPrompts({ turnContext, profile, customStyleNotes = '' }) {
  const examplesBlock = (profile?.examples || [])
    .slice(0, 6)
    .map((ex, i) => `${i + 1}. ${ex}`)
    .join('\n');

  const intentHint = turnContext.asksChoiceOrConfirm
    ? '助手在回复末尾向我提出了确认项或选项。请站在“我（用户）”的视角，用我一贯果断直接的说话习惯给出拍板确认或推进指令（若助手有推荐项，默认顺着推荐项往下推进）。'
    : '助手刚完成了本轮回复或代码操作。请站在“我（用户）”的视角，预测我最可能紧接着发出的一句自然跟进指令（例如让它实测验证、跑通构建、检查边界情况、优化体验或推进下一步）。';

  const systemPrompt = [
    '你是输入框跟进消息预测器（类似 OpenAI Codex 的 Composer Predictions）。',
    '你的唯一任务：站在【用户本人】第一人称视角，预测用户在看完助手刚刚的回复后，下一句最想在聊天框输入的话。',
    '',
    '【硬性铁律】',
    '1. 只能输出最终那 1 句用户会发的话本身，绝对不要加引号、编号、解释、前缀或换行。',
    '2. 角色绝对不能反：你是向 AI 提要求或拍板的【用户】，绝不能说出“需要我帮你…”、“请问您…”等助手口吻，也绝不能出现“请详细阐述…”这种死板 AI 腔。',
    `3. 严格复刻该用户的个人说话风格画像：${profile?.traits?.promptDirective || '简短口语直给，句末不加句号'}`,
    customStyleNotes ? `4. 用户额外口吻偏好：${customStyleNotes}` : '',
    examplesBlock ? `\n【该用户平时真实的说话原句样本（请模仿其语气、词汇、长短与标点习惯，但内容必须贴合当前对话）】\n${examplesBlock}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const historyText = turnContext.recentUserMessages
    .map((m, idx) => `[用户第 ${idx + 1} 条]: ${m}`)
    .join('\n');

  const prompt = [
    '=== 当前会话上下文 ===',
    historyText,
    '',
    '[助手刚刚结束的回复]:',
    turnContext.latestAssistantReply || '（已完成任务）',
    '',
    `=== 预测指引 ===\n${intentHint}\n直接输出我下一句要发的话：`,
  ].join('\n');

  return { systemPrompt, prompt };
}

async function isSubagentConversation(conversationId) {
  try {
    const res = await callConversationRpc('GetConversation', { conversationId }, 2500);
    const parentId = res?.conversation?.metadata?.parentConversationId || '';
    return Boolean(parentId);
  } catch {
    return false;
  }
}

export async function generatePredictionForConversation({
  conversationId,
  transcriptPath = '',
  force = false,
  skipDelay = false,
  mockTurnContext = null,
} = {}) {
  const id = sanitizeConvId(conversationId || 'sandbox-preview-00000000');
  if (!id) return { ok: false, reason: 'invalid_conversation_id' };

  if (!force && !isEffectiveEnabled()) {
    return { ok: false, reason: 'plugin_disabled' };
  }

  const settings = getSettings();
  const startedTurnEndAt = Date.now();

  if (!force && id !== 'sandbox-preview-00000000') {
    const isSub = await isSubagentConversation(id);
    if (isSub) {
      return { ok: false, reason: 'subagent_conversation_skipped' };
    }
  }

  // Brief settle pause when triggered from Stop hook so final PLANNER_RESPONSE is flushed to transcript.jsonl
  if (!skipDelay && !mockTurnContext) {
    await sleep(140);
  }

  const resolvedTranscript = mockTurnContext ? '' : resolveTranscriptPath(id, transcriptPath);
  const turnContext = mockTurnContext || readRecentTurnContext(resolvedTranscript);
  if (!turnContext) {
    return { ok: false, reason: 'empty_transcript_context' };
  }

  const stepIndex = turnContext.lastStepIndex || 0;
  if (!force) {
    const existing = getPrediction(id);
    if (existing && existing.stepIndex === stepIndex && existing.status === 'ready' && existing.suggestion) {
      return { ok: true, cached: true, prediction: existing };
    }
    if (existing?.status !== 'error' && !tryAcquireTurnLock(id, stepIndex, 18000)) {
      return { ok: false, reason: 'already_inflight' };
    }
  }

  savePrediction(id, {
    stepIndex,
    status: 'generating',
    suggestion: '',
  });

  try {
    const profile = buildUserStyleProfile({ force: false });
    const { systemPrompt, prompt } = buildPredictionPrompts({
      turnContext,
      profile,
      customStyleNotes: settings.customStyleNotes || '',
    });

    let llmRes;
    if (settings.provider === 'openai_compatible' && settings.customApi?.apiKey) {
      llmRes = await generateViaOpenAiCompatible({
        baseUrl: settings.customApi.baseUrl,
        apiKey: settings.customApi.apiKey,
        model: settings.customApi.model,
        systemPrompt,
        prompt,
      });
    } else {
      llmRes = await generateViaLanguageServer({
        systemPrompt,
        prompt,
        preferredModel: settings.antigravityModel || 'auto',
      });
    }

    const suggestion = sanitizeSuggestedPlaceholder(llmRes.text, profile);
    if (!suggestion) {
      savePrediction(id, { stepIndex, status: 'empty', suggestion: '' });
      return { ok: false, reason: 'empty_model_output' };
    }

    // Ensure at least settings.delayMs has elapsed since turn end ("消息结束之后的一小会之后")
    if (!skipDelay && settings.delayMs > 0) {
      const elapsed = Date.now() - startedTurnEndAt;
      if (elapsed < settings.delayMs) {
        await sleep(settings.delayMs - elapsed);
      }
    }

    // Re-check that no newer step arrived while we were generating!
    if (!mockTurnContext && resolvedTranscript) {
      const latestCheck = readRecentTurnContext(resolvedTranscript);
      if (latestCheck && latestCheck.lastStepIndex > stepIndex) {
        return { ok: false, reason: 'superseded_by_newer_step' };
      }
    }

    const saved = savePrediction(id, {
      stepIndex,
      status: 'ready',
      suggestion,
      modelUsed: llmRes.modelUsed,
      latencyMs: llmRes.latencyMs,
      generatedAt: Date.now(),
    });

    recordGeneratedStat({
      conversationId: id,
      stepIndex,
      suggestion,
      modelUsed: llmRes.modelUsed,
      latencyMs: llmRes.latencyMs,
    });

    return { ok: true, prediction: saved, profile };
  } catch (err) {
    savePrediction(id, {
      stepIndex,
      status: 'error',
      error: err?.message || String(err),
    });
    return { ok: false, reason: 'inference_error', error: err?.message || String(err) };
  }
}
