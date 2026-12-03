/**
 * AG Ghost Prompt - Multi-Turn Context Extractor & Selective High-Confidence Predictor
 * - Feeds configurable recent X turns (default 10) so full session arc & constraints stay intact
 * - Supports smart selective suppression ('smart' / 'strict' / 'always') so low-value/closed turns stay quiet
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
  recordGeneratedStat,
  recordSkippedStat,
  sanitizeConvId,
  savePrediction,
  settlePredictionOnSend,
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

export function readRecentTurnContext(transcriptPath, historyCount = 10) {
  if (!transcriptPath || !existsSync(transcriptPath)) return null;
  const limitTurns = Math.max(1, Math.min(30, Number(historyCount) || 10));
  try {
    const st = statSync(transcriptPath);
    if (st.size <= 0) return null;
    const maxTail = 1536 * 1024; // 1.5 MB tail to comfortably span 10~30 multi-tool turns
    let raw = '';
    if (st.size <= maxTail) {
      raw = readFileSync(transcriptPath, 'utf-8');
    } else {
      const buf = readFileSync(transcriptPath);
      raw = buf.subarray(buf.length - maxTail).toString('utf-8');
      const nl = raw.indexOf('\n');
      if (nl !== -1) raw = raw.slice(nl + 1);
    }

    // Group into paired turns: [{ stepIndex, userText, assistantReply }]
    const turns = [];
    let currentTurn = null;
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
          if (entry.source && entry.source !== 'USER_EXPLICIT') continue;
          const text = extractUserRequestText(entry.content || '');
          if (!text) continue;
          if (currentTurn) turns.push(currentTurn);
          currentTurn = {
            stepIndex: entry.step_index ?? 0,
            userText: text,
            assistantReply: '',
          };
        } else if (entry.type === 'PLANNER_RESPONSE') {
          const resp = String(entry.response || entry.content || '').trim();
          if (resp) {
            const cleanResp = redactSecrets(resp);
            if (currentTurn) {
              currentTurn.assistantReply = cleanResp;
            } else {
              currentTurn = {
                stepIndex: entry.step_index ?? 0,
                userText: '',
                assistantReply: cleanResp,
              };
            }
          }
        }
      } catch {}
    }
    if (currentTurn) turns.push(currentTurn);
    if (turns.length === 0) return null;

    const selectedTurns = turns.slice(-limitTurns);
    const latestTurn = selectedTurns[selectedTurns.length - 1];
    const latestAssistantReply = latestTurn.assistantReply || '';

    let compactAssistant = latestAssistantReply;
    if (compactAssistant.length > 820) {
      compactAssistant =
        compactAssistant.slice(0, 260) +
        '\n...(略)...\n' +
        compactAssistant.slice(-520);
    }

    const tailSlice = latestAssistantReply.slice(-460);
    const asksChoiceOrConfirm =
      /[?？]/.test(tailSlice) ||
      /(?:确认|选择|告诉我|是否|需要我|要不要|方案\s*[AB12]|1\.\s+.*2\.\s+)/s.test(tailSlice);

    const hasActionableFollowupCue =
      asksChoiceOrConfirm ||
      /(?:Cmd\s*\+\s*R|重启|运行|执行|验证|测试|报错|失败|下一步|待确认|你可以|试试)/i.test(tailSlice);

    const conversationArc = selectedTurns.map((t, idx) => {
      const isLast = idx === selectedTurns.length - 1;
      const uClip = (t.userText || '').replace(/\s*\n+\s*/g, ' ').slice(0, isLast ? 340 : 180);
      if (isLast) {
        return { user: uClip, assistant: compactAssistant, isLast: true };
      }
      // Keep a concise 1-line summary of what AI answered in earlier turns so user references ("12都可以", "去掉") have context
      const firstLine = (t.assistantReply || '')
        .split(/\r?\n/)
        .map((l) => l.replace(/^#+\s*/, '').trim())
        .find((l) => l.length >= 4) || '';
      return {
        user: uClip,
        assistantBrief: firstLine.slice(0, 95),
        isLast: false,
      };
    });

    return {
      lastStepIndex,
      turnCountIncluded: selectedTurns.length,
      latestUserRaw: latestTurn.userText || '',
      recentUserMessages: selectedTurns.map((t) => t.userText.slice(0, 240)).filter(Boolean),
      conversationArc,
      latestAssistantReply: compactAssistant,
      asksChoiceOrConfirm,
      hasActionableFollowupCue,
    };
  } catch {
    return null;
  }
}

const SKIP_SENTINEL_RE = /^(?:\[?(?:NONE|SKIP|NULL|NO_SUGGESTION|EMPTY)\]?|无|无需建议|不生成)$/i;

const FILLER_ATOM = '(?:好的|好|嗯|行|可以|明白了|知道了|我明白了|我知道了|收到|谢谢你?|多谢|感谢|辛苦了|没问题|ok|okay|got\\s*it|thanks)';
const GENERIC_FILLER_RE = new RegExp(
  [
    `^(?:${FILLER_ATOM}[，,、！!。.~～\\s]*){1,2}$`,
    '^还有什么(?:可以|需要|值得)(?:优化|改进|注意)的?(?:地方|点)?吗?[？?。!]*$',
    '^请继续(?:优化|完善)?[。!]*$',
  ].join('|'),
  'i'
);

export function isLowValueOrSkipOutput(text) {
  const s = String(text || '').trim();
  if (!s) return true;
  if (SKIP_SENTINEL_RE.test(s)) return true;
  if (GENERIC_FILLER_RE.test(s)) return true;
  return false;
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

  if (SKIP_SENTINEL_RE.test(s)) return '__SKIP__';

  s = s
    .replace(/^(?:建议(?:回复|输入|消息)?|下一句|用户(?:可能说)?|Placeholder|Draft)\s*[:：]\s*/i, '')
    .replace(/^["'“”‘’「」『』`]+|["'“”‘’「」『』`]+$/g, '')
    .replace(/\u00b7/g, '，')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (isLowValueOrSkipOutput(s)) return '__SKIP__';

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

export const DEFAULT_PREDICTOR_SYSTEM_TEMPLATE = [
  '你是输入框跟进消息预测器（类似 OpenAI Codex 的 Composer Predictions）。',
  '请站在【用户本人】第一人称视角，结合当前完整对话脉络，预判我接下来最可能发出的那 1 句话。',
  '',
  '【核心准则】',
  '1. {{输出格式要求}}',
  '2. 角色严禁反转：你是向 AI 提要求或拍板的【用户】，严禁出现助手客服腔或“请详细阐述…”等套话。',
  '3. 贴合我的说话风格：{{个人风格画像}}',
  '',
  '{{#按需克制模式}}',
  '【宁缺毋滥（无需建议时只输出 NONE）】',
  '并不是每一轮对话都需要建议！遇到以下任意场景，请直接只输出四个大写字母 NONE：',
  '1. 纯解释或纯问答已闭环：我刚问了概念、计费或原理问题，助手已完整答完且末尾没有任何待拍板选项；',
  '2. 任务已彻底收尾：代码已改完验证通过、Git 已提交或我刚说完收工确认，没有顺理成章的下一步动作；',
  '3. 低价值客套水词：只能勉强编出“好的明白了”、“谢谢”、“还有什么可以优化吗”这类空洞水词时。',
  '{{模式细分要求}}',
  '{{/按需克制模式}}',
  '',
  '{{动态上下文注入}}',
].join('\n');

export function renderPredictorTemplate(templateStr, vars) {
  let out = String(templateStr || DEFAULT_PREDICTOR_SYSTEM_TEMPLATE);
  if (vars.mustGenerate) {
    out = out
      .replace(/\{\{#按需克制模式\}\}[\s\S]*?\{\{\/按需克制模式\}\}/g, '')
      .replace(/\{\{#selective_mode\}\}[\s\S]*?\{\{\/selective_mode\}\}/g, '');
  } else {
    out = out
      .replace(/\{\{#(?:按需克制模式|selective_mode)\}\}/g, '')
      .replace(/\{\{\/(?:按需克制模式|selective_mode)\}\}/g, '');
  }

  const combinedDynamicContext = [
    vars.avoidBlock,
    vars.customNotesBlock,
    vars.regenerateBlock,
    vars.acceptedSamplesBlock,
    vars.utteranceExamplesBlock,
  ]
    .filter(Boolean)
    .join('\n');

  const replacements = {
    '{{输出格式要求}}': vars.outputRule,
    '{{个人风格画像}}': vars.styleDirective,
    '{{模式细分要求}}': vars.policyDetailRule,
    '{{动态上下文注入}}': combinedDynamicContext,
    '{{避坑准则}}': vars.avoidBlock,
    '{{补充口吻偏好}}': vars.customNotesBlock,
    '{{已采纳正样本}}': vars.acceptedSamplesBlock,
    '{{近期真实原句}}': vars.utteranceExamplesBlock,
    // Backward-compatible English aliases
    '{{core_duty}}': vars.coreDuty,
    '{{output_rule}}': vars.outputRule,
    '{{style_directive}}': vars.styleDirective,
    '{{avoid_block}}': vars.avoidBlock,
    '{{custom_notes_block}}': vars.customNotesBlock,
    '{{regenerate_block}}': vars.regenerateBlock,
    '{{policy_detail_rule}}': vars.policyDetailRule,
    '{{accepted_samples_block}}': vars.acceptedSamplesBlock,
    '{{utterance_examples_block}}': vars.utteranceExamplesBlock,
  };

  for (const [token, val] of Object.entries(replacements)) {
    out = out.split(token).join(val || '');
  }

  return out
    .split('\n')
    .filter((line, idx, arr) => !(line.trim() === '' && arr[idx - 1]?.trim() === ''))
    .join('\n')
    .trim();
}

export function buildPredictionPrompts({
  turnContext,
  profile,
  stats,
  customStyleNotes = '',
  triggerPolicy = 'smart',
  previousSuggestion = '',
  customTemplate = '',
}) {
  const mustGenerate = triggerPolicy === 'always';
  const examplesBlock = (profile?.examples || [])
    .slice(0, 6)
    .map((ex, i) => `${i + 1}. ${ex}`)
    .join('\n');

  const avoidList = (profile?.traits?.avoidPatterns || []).slice(0, 3);
  const acceptedRecent = (stats?.acceptedSamples || []).slice(0, 4);

  const policyDetailRule =
    triggerPolicy === 'strict'
      ? '4. 当前为【严格强意图模式】：只有当助手明确抛出了问题/选项等用户拍板，或有极其明确的紧接操作（如立即测试/重启/部署）时才输出建议，其余一律输出 NONE。'
      : '4. 只有当助手抛出了确认项/选项待拍板，或任务正处于推进中途（如方案刚定待开发、代码刚改完待测试验收、遇到风险待决策）能高置信度预测用户下一句具体指令时，才输出建议句子！';

  const intentHint = turnContext.asksChoiceOrConfirm
    ? '助手在回复末尾提出了确认项、观点征询或选项。请站在“我（用户）”的视角，用我一贯干脆直接的口吻给出拍板回应或附加具体要求。'
    : mustGenerate
      ? '当前为用户主动点击手动生成（或开启了每轮必出模式），严禁输出 NONE！即使上一轮改动刚收尾或解答已闭环，也必须结合最近多轮目标脉络，站在“我（用户）”的视角，用我一贯的口吻给出最自然、有实质推进感的一步后续话语（如实际体验检查、边界情况追问、提交收尾或下一步具体推进想法；严禁输出空洞的“好的明白了”）。'
      : '请先按【宁缺毋滥门控准则】判断当前回合是否有明确、高价值的自然下一步动作：若任务已闭环或纯解答无下文，直接输出 NONE；若有高置信度的推进/验收指令，用我本人的说话风格输出那 1 句话。';

  const coreDuty = mustGenerate
    ? '核心职责：站在【用户本人】第一人称视角，结合当前完整对话脉络，输出用户本人最可能紧接着敲出的那 1 句话。'
    : '核心职责：站在【用户本人】第一人称视角，结合当前完整对话脉络，决定是否需要预测下一句输入；若需要，输出用户本人最可能敲出的那 1 句话。';

  const outputRule = mustGenerate
    ? '只输出最终那 1 句用户会发的话本身（不要引号、编号、解释、前缀或换行；严禁输出 NONE 或留空）。'
    : '要么只输出 NONE（代表本轮静默不出建议），要么只输出最终那 1 句用户会发的话本身（不要引号、编号、解释、前缀或换行）。';

  const activeTemplate = String(customTemplate || '').trim() || DEFAULT_PREDICTOR_SYSTEM_TEMPLATE;
  const systemPrompt = renderPredictorTemplate(activeTemplate, {
    mustGenerate,
    coreDuty,
    outputRule,
    styleDirective: profile?.traits?.promptDirective || '简短口语直给，句末不加句号',
    avoidBlock: avoidList.length > 0 ? `4. 避坑准则（从用户过往未采纳记录提炼）：${avoidList.join('；')}` : '',
    customNotesBlock: customStyleNotes ? `5. 用户补充口吻偏好：${customStyleNotes}` : '',
    regenerateBlock: previousSuggestion
      ? `6. 换新切入点：本轮上一条候选是「${previousSuggestion}」，用户刚主动点击了重新生成，请换一个不同角度或不同关注点的自然下一句，严禁重复原句！`
      : '',
    policyDetailRule,
    acceptedSamplesBlock:
      acceptedRecent.length > 0 ? `\n【该用户近期满意并直接采纳的句式】：${acceptedRecent.join(' / ')}` : '',
    utteranceExamplesBlock: examplesBlock
      ? `\n【该用户近期真实原句样本（仅模仿语气、长短与标点，内容必须贴合当前会话脉络）】\n${examplesBlock}`
      : '',
  });

  let arcLines = [];
  if (Array.isArray(turnContext.conversationArc) && turnContext.conversationArc.length > 0) {
    for (let i = 0; i < turnContext.conversationArc.length; i++) {
      const item = turnContext.conversationArc[i];
      const idxLabel = i + 1;
      if (item.isLast) {
        if (item.user) arcLines.push(`[第 ${idxLabel} 轮 - 我刚刚发的消息]: ${item.user}`);
        arcLines.push(`[第 ${idxLabel} 轮 - 助手刚刚结束的回复]:\n${item.assistant || '（已完成任务）'}`);
      } else {
        if (item.user) arcLines.push(`[第 ${idxLabel} 轮 - 我]: ${item.user}`);
        if (item.assistantBrief) arcLines.push(`[第 ${idxLabel} 轮 - 助手摘要]: ${item.assistantBrief}`);
      }
    }
  } else {
    arcLines = (turnContext.recentUserMessages || []).map((m, idx) => `[用户第 ${idx + 1} 条]: ${m}`);
    arcLines.push('', '[助手刚刚结束的回复]:', turnContext.latestAssistantReply || '（已完成任务）');
  }

  const outputPromptLabel = mustGenerate
    ? '输出（直接输出我下一句最可能发的那 1 句话，禁止输出 NONE）：'
    : '输出（NONE 或我下一句要发的话）：';

  const prompt = [
    `=== 当前会话最近 ${turnContext.turnCountIncluded || turnContext.recentUserMessages?.length || 1} 轮完整上下文脉络 ===`,
    ...arcLines,
    '',
    `=== 预测指引 ===\n${intentHint}\n${outputPromptLabel}`,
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
  const effectivePolicy = force ? 'always' : (settings.triggerPolicy || 'smart');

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
  const turnContext =
    mockTurnContext || readRecentTurnContext(resolvedTranscript, settings.contextHistoryCount || 10);
  if (!turnContext) {
    return { ok: false, reason: 'empty_transcript_context' };
  }

  const stepIndex = turnContext.lastStepIndex || 0;
  const existing = getPrediction(id);

  // Safety fallback if PreInvocation hook didn't catch a send (e.g. legacy session): settle any unsettled prior prediction
  if (!mockTurnContext && existing && existing.stepIndex < stepIndex && existing.suggestion && !existing.settledAtSend) {
    if (turnContext.latestUserRaw) {
      settlePredictionOnSend(id, turnContext.latestUserRaw, existing.materializedKey || '');
    }
  }

  if (!force) {
    if (
      existing &&
      existing.stepIndex === stepIndex &&
      (existing.status === 'ready' || existing.status === 'skipped')
    ) {
      return { ok: true, cached: true, skipped: existing.status === 'skipped', prediction: existing };
    }
    if (existing?.status !== 'error' && !tryAcquireTurnLock(id, stepIndex, 18000)) {
      return { ok: false, reason: 'already_inflight' };
    }
  }

  // Fast pre-LLM structural gate in 'strict' mode: if assistant neither asked a question nor left an actionable cue, skip in 0ms!
  if (!force && effectivePolicy === 'strict' && turnContext.hasActionableFollowupCue === false) {
    const skipped = recordSkippedStat(id, stepIndex, 'strict_no_action_cue');
    return { ok: true, skipped: true, prediction: skipped };
  }

  savePrediction(id, {
    stepIndex,
    status: 'generating',
    suggestion: '',
  });

  try {
    const profile = buildUserStyleProfile({ force: false });
    const stats = getStats();
    const prevCand =
      force && existing && existing.stepIndex === stepIndex && existing.suggestion
        ? existing.suggestion
        : '';

    const { systemPrompt, prompt } = buildPredictionPrompts({
      turnContext,
      profile,
      stats,
      customStyleNotes: settings.customStyleNotes || '',
      triggerPolicy: effectivePolicy,
      previousSuggestion: prevCand,
      customTemplate: settings.customPrompts?.predictorSystem || '',
    });

    const invokeModel = async (sys, usr) => {
      if (settings.provider === 'openai_compatible' && settings.customApi?.apiKey) {
        return generateViaOpenAiCompatible({
          baseUrl: settings.customApi.baseUrl,
          apiKey: settings.customApi.apiKey,
          model: settings.customApi.model,
          systemPrompt: sys,
          prompt: usr,
        });
      }
      return generateViaLanguageServer({
        systemPrompt: sys,
        prompt: usr,
        preferredModel: settings.antigravityModel || 'auto',
      });
    };

    let llmRes = await invokeModel(systemPrompt, prompt);
    let suggestion = sanitizeSuggestedPlaceholder(llmRes.text, profile);

    // If user explicitly clicked manual regenerate (or 'always' policy) and model still returned NONE/filler, retry once forcing a concrete action
    if (effectivePolicy === 'always' && (suggestion === '__SKIP__' || !suggestion)) {
      llmRes = await invokeModel(
        systemPrompt,
        `${prompt}\n（补充强制要求：用户刚主动点击了手动生成按钮，严禁输出 NONE 或“好的明白了”等客套词，请直接给出 1 句具体的验证、测试或推进指令！）`
      );
      suggestion = sanitizeSuggestedPlaceholder(llmRes.text, profile);
    }

    if (suggestion === '__SKIP__' || (!suggestion && effectivePolicy !== 'always')) {
      const skipped = recordSkippedStat(id, stepIndex, 'model_selective_skip');
      if (shouldRefreshAiPersona(profile)) {
        enrichStyleProfileWithAI({ force: false }).catch(() => {});
      }
      return { ok: true, skipped: true, prediction: skipped, profile };
    }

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
      const latestCheck = readRecentTurnContext(resolvedTranscript, settings.contextHistoryCount || 10);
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
