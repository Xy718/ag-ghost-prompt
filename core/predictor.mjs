/**
 * AG Ghost Prompt - Turn Context Extractor & Follow-up Message Predictor
 * Reads the finished session turn, settles any prior unaccepted suggestion as 'ignored'
 * (paired with what the user actually typed!), blends the evolving personal style profile,
 * and publishes a natural single-line placeholder suggestion.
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
  getStats,
  isEffectiveEnabled,
  markPredictionFeedback,
  recordGeneratedStat,
  sanitizeConvId,
  savePrediction,
  tryAcquireTurnLock,
} from './state-store.mjs';
import {
  buildUserStyleProfile,
  enrichStyleProfileWithAI,
  extractUserRequestText,
  redactSecrets,
  shouldRefreshAiPersona,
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
      latestUserRaw: userTurns.length > 0 ? userTurns[userTurns.length - 1].text : '',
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

  const lines = s
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return '';
  s = lines[0];

  s = s
    .replace(/^(?:建议(?:回复|输入|消息)?|下一句|用户(?:可能说)?|Placeholder|Draft)\s*[:：]\s*/i, '')
    .replace(/^["'“”‘’「」『』`]+|["'“”‘’「」『』`]+$/g, '')
    .replace(/\u00b7/g, '，')
    .replace(/\s{2,}/g, ' ')
    .trim();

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

export function buildPredictionPrompts({ turnContext, profile, stats, customStyleNotes = '' }) {
  const examplesBlock = (profile?.examples || [])
    .slice(0, 6)
    .map((ex, i) => `${i + 1}. ${ex}`)
    .join('\n');

  const avoidList = (profile?.traits?.avoidPatterns || []).slice(0, 3);
  const acceptedRecent = (stats?.acceptedSamples || []).slice(0, 4);

  const intentHint = turnContext.asksChoiceOrConfirm
    ? '助手在回复末尾提出了确认项或选择。请站在“我（用户）”的视角，用我一贯干脆直接的口吻给出拍板或附加具体要求。'
    : '助手刚完成了回复或改动。请站在“我（用户）”的视角，预测我紧接着最可能说的一句自然跟进话语（如验证效果、指出细节优化或推进下一步）。';

  const systemPrompt = [
    '你是输入框跟进消息预测器（类似 OpenAI Codex 的 Composer Predictions）。',
    '唯一任务：站在【用户本人】第一人称视角，预测用户看完助手刚才的回复后，下一句最想在输入框敲出的话。',
    '',
    '【硬性铁律】',
    '1. 只能输出最终那 1 句用户会发的话本身，不要加引号、编号、解释、前缀或换行。',
    '2. 角色绝对不能反：你是向 AI 提要求或拍板的【用户】，严禁出现助手客服腔或“请详细阐述…”等 AI 套话。',
    `3. 严格贴合该用户的个人说话风格画像：${profile?.traits?.promptDirective || '简短口语直给，句末不加句号'}`,
    avoidList.length > 0 ? `4. 避坑准则（从用户过往未采纳记录提炼）：${avoidList.join('；')}` : '',
    customStyleNotes ? `5. 用户补充口吻偏好：${customStyleNotes}` : '',
    acceptedRecent.length > 0 ? `\n【该用户近期满意并直接采纳的句式风格】：${acceptedRecent.join(' / ')}` : '',
    examplesBlock ? `\n【该用户近期真实原句样本（模仿其语气、长短与标点，内容必须贴合当前上下文）】\n${examplesBlock}` : '',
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

  if (!skipDelay && !mockTurnContext) {
    await sleep(140);
  }

  const resolvedTranscript = mockTurnContext ? '' : resolveTranscriptPath(id, transcriptPath);
  const turnContext = mockTurnContext || readRecentTurnContext(resolvedTranscript);
  if (!turnContext) {
    return { ok: false, reason: 'empty_transcript_context' };
  }

  const stepIndex = turnContext.lastStepIndex || 0;
  const existing = getPrediction(id);

  // Implicit negative feedback ("不采纳就是忽略，不管怎么忽略的"):
  // If a prior turn's prediction was left unaccepted (or already marked ignored when typing started)
  // and the user moved on with their own message, settle it as 'ignored' and record what they actually said!
  if (!mockTurnContext && existing && existing.stepIndex < stepIndex && existing.suggestion) {
    const actualSaid = turnContext.latestUserRaw || '';
    if (actualSaid && actualSaid.trim() !== existing.suggestion.trim()) {
      markPredictionFeedback(id, 'ignore', '', actualSaid);
    }
  }

  if (!force) {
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
    const stats = getStats();
    const { systemPrompt, prompt } = buildPredictionPrompts({
      turnContext,
      profile,
      stats,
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

    if (!skipDelay && settings.delayMs > 0) {
      const elapsed = Date.now() - startedTurnEndAt;
      if (elapsed < settings.delayMs) {
        await sleep(settings.delayMs - elapsed);
      }
    }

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

    // Trigger non-blocking AI persona distillation in the background if due!
    if (shouldRefreshAiPersona(profile)) {
      enrichStyleProfileWithAI({ force: false }).catch(() => {});
    }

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
