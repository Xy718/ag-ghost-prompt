/**
 * AG Ghost Prompt - Disliked Behavior & Correction Signal Miner (v2.0)
 * Replaces shallow speaking-style mimicry (sentence length, punctuation ratios, catchphrases)
 * with concrete extraction of behaviors and situations the user dislikes:
 * 1. Scans local ~/.gemini/antigravity/brain/<session-id>/.system_generated/logs/transcript.jsonl
 *    specifically for user corrections, pushbacks, red lines, and explicit dissatisfaction turns.
 * 2. Contrasts ignored predictions vs what the user actually sent (stats.ignoredSamples).
 * 3. Distills two actionable categories into settings.dislikeRules (without overwriting manual edits or resurrected deleted items):
 *    - predictorDislikes: situations/ways Ghost Prompt itself must NOT suggest
 *    - agentDislikes: AI execution flaws to proactively guard against when crafting follow-up prompts
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  generateViaLanguageServer,
  generateViaOpenAiCompatible,
} from './ls-client.mjs';
import {
  BRAIN_DIR,
  PREDICTIONS_DIR,
  STYLE_PROFILE_PATH,
  computeBigramSimilarity,
  extractUserEditDelta,
  getSettings,
  getStats,
  mergeAiDislikeCandidates,
  readJsonSafe,
  releaseTurnLock,
  tryAcquireTurnLock,
  writeJsonAtomic,
} from './state-store.mjs';

const BASE_SIGNAL_TTL_MS = 8 * 60 * 1000;
const AI_DISTILL_TTL_MS = 20 * 60 * 1000;

const SECRET_REDACT_PATTERNS = [
  /\bsk-[A-Za-z0-9_-]{16,}\b/g,
  /\bAIza[0-9A-Za-z_-]{25,}\b/g,
  /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/g,
  /\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi,
  /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
];

// Matches turns where the user corrects AI mistakes, states dislikes, sets red lines, or pushes back
const CORRECTION_SIGNAL_RE =
  /(?:不要|别再?|禁止|严禁|不希望|不喜欢|反感|讨厌|不对|错了|有问题|好丑|太丑|太乱|临时搭|框套框|为什么(?:不|要|还|都|会|不能)|怎么(?:又|还|这么)|[?？]{2,}|不是让你|不是买的|先别|删掉重建|必须|务必|推之前|检查隐私|抢鼠标|硬编码|写死|重新给我|不行)/;

export function redactSecrets(text) {
  let out = String(text || '');
  for (const re of SECRET_REDACT_PATTERNS) {
    out = out.replace(re, '[已脱敏]');
  }
  out = out.replace(/\/Users\/[^\s，,。'"`)]+/g, '/path/to/project');
  return out;
}

export function extractUserRequestText(rawContent) {
  if (typeof rawContent !== 'string' || !rawContent) return '';
  const match = rawContent.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i);
  const body = (match ? match[1] : rawContent).trim();
  return redactSecrets(body);
}

const GP_ECHO_STOCK_MARKERS = [
  /隐私脱敏检查/,
  /按通用机制/,
  /别写死硬编码/,
  /补上回归测试/,
  /克制原生质感/,
  /实测回归验证/,
  /别碰我本机环境直接发版/,
  /没写死、是通用机制/,
];

export function collectKnownGpSuggestions(stats = null) {
  const s = stats || getStats();
  const pool = new Set();
  const push = (txt) => {
    const clean = redactSecrets(String(txt || '').trim());
    if (clean.length >= 6) pool.add(clean);
  };

  for (const h of s?.recentHistory || []) push(h?.suggestion);
  for (const ig of s?.ignoredSamples || []) {
    push(typeof ig === 'string' ? ig : ig?.predicted);
  }
  for (const ed of s?.editDeltas || []) push(ed?.predicted);

  try {
    if (existsSync(PREDICTIONS_DIR)) {
      for (const f of readdirSync(PREDICTIONS_DIR)) {
        if (!f.endsWith('.json')) continue;
        const p = readJsonSafe(join(PREDICTIONS_DIR, f), null);
        push(p?.suggestion);
      }
    }
  } catch {}

  return Array.from(pool);
}

/**
 * Strips Ghost Prompt's own accepted suggestions out of transcript user turns to eliminate
 * self-reinforcing echo-chamber pollution, while preserving any genuine human suffix/edit delta
 * the user manually typed after pressing ArrowRight / Tab!
 */
export function stripEchoedGpUtterance(rawMsg, knownGpList = []) {
  const msg = String(rawMsg || '').replace(/\s*\n+\s*/g, '，').replace(/\u00b7/g, '，').trim();
  if (!msg) return '';

  for (const gp of knownGpList) {
    if (!gp) continue;
    const sim = computeBigramSimilarity(msg, gp);
    if (sim >= 0.88) {
      return '';
    }
    const coreGp = gp.replace(/[。.！!？?，,\s]+$/, '');
    if ((coreGp.length >= 8 && msg.includes(coreGp)) || sim >= 0.54) {
      const delta = extractUserEditDelta(gp, msg);
      return delta.length >= 5 ? delta : '';
    }
  }

  // Heuristic de-echo for historical accepted GPs that already aged out of recentHistory
  let markerHits = 0;
  for (const re of GP_ECHO_STOCK_MARKERS) {
    if (re.test(msg)) markerHits++;
  }
  if (markerHits >= 2 && /^(?:行，|可以，|帮我确认下刚才修的|先做下隐私脱敏检查)/.test(msg)) {
    const humanClauses = msg
      .split(/[。！!]+/)
      .map((c) => c.replace(/^[，,；;\s]+|[，,；;\s]+$/g, ''))
      .filter((clause) => {
        if (clause.length < 5) return false;
        if (GP_ECHO_STOCK_MARKERS.some((re) => re.test(clause))) return false;
        if (/^(?:行，|可以，).*(?:回归测试|直接发版|提交推送)/.test(clause)) return false;
        return true;
      });
    return humanClauses.join('，').trim();
  }

  return msg;
}

function isUsableCorrectionTurn(text) {
  if (!text) return false;
  if (text.length < 5 || text.length > 220) return false;
  if (text.includes('```') || text.includes('\n\n\n')) return false;
  if (text.split('\n').length > 5) return false;
  if (/^\s*[\[{]/.test(text) || /Traceback \(most recent|Error:\s+at\s+/i.test(text)) return false;
  return CORRECTION_SIGNAL_RE.test(text);
}

function extractSessionCorrections(transcriptFile, knownGpList = [], maxBytes = 2 * 1024 * 1024) {
  try {
    const st = statSync(transcriptFile);
    if (st.size <= 0) return { validSession: false, items: [] };
    let raw = '';
    if (st.size <= maxBytes) {
      raw = readFileSync(transcriptFile, 'utf-8');
    } else {
      const buf = readFileSync(transcriptFile);
      raw = buf.subarray(buf.length - maxBytes).toString('utf-8');
      const firstNl = raw.indexOf('\n');
      if (firstNl !== -1) raw = raw.slice(firstNl + 1);
    }

    const items = [];
    let lastAssistantBrief = '';
    let userMsgSeen = 0;
    const lines = raw.split('\n');

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      if (!line.includes('"USER_INPUT"') && !line.includes('"PLANNER_RESPONSE"')) continue;
      try {
        const obj = JSON.parse(line);
        if (obj.type === 'PLANNER_RESPONSE') {
          const resp = String(obj.response || obj.content || '').trim();
          if (resp) {
            const firstLine =
              resp
                .split(/\r?\n/)
                .map((l) => l.replace(/^#+\s*/, '').trim())
                .find((l) => l.length >= 4) || '';
            lastAssistantBrief = redactSecrets(firstLine).slice(0, 80);
          }
        } else if (obj.type === 'USER_INPUT') {
          if (obj.source && obj.source !== 'USER_EXPLICIT') continue;
          const msg = extractUserRequestText(obj.content || '');
          if (!msg) continue;
          userMsgSeen++;
          // Skip subagent delegated system prompts
          if (userMsgSeen === 1 && msg.length > 450) {
            return { validSession: false, items: [] };
          }
          const humanMsg = stripEchoedGpUtterance(msg, knownGpList);
          if (humanMsg && isUsableCorrectionTurn(humanMsg)) {
            items.push({
              text: humanMsg,
              prevBrief: lastAssistantBrief,
            });
          }
        }
      } catch {}
    }

    return { validSession: userMsgSeen > 0, items: items.reverse() };
  } catch {
    return { validSession: false, items: [] };
  }
}

export function buildUserStyleProfile({ force = false, maxSessions = 30 } = {}) {
  const prevCached = readJsonSafe(STYLE_PROFILE_PATH, null);
  if (
    !force &&
    prevCached &&
    prevCached.version === 2 &&
    prevCached.updatedAt &&
    Date.now() - prevCached.updatedAt < BASE_SIGNAL_TTL_MS
  ) {
    return prevCached;
  }

  let scannedSessions = 0;
  const rawCorrections = [];
  const knownGpList = collectKnownGpSuggestions();

  if (existsSync(BRAIN_DIR)) {
    try {
      const sessionDirs = readdirSync(BRAIN_DIR, { withFileTypes: true })
        .filter((d) => d.isDirectory() && /^[0-9a-f-]{36}$/i.test(d.name))
        .map((d) => {
          const tPath = join(BRAIN_DIR, d.name, '.system_generated', 'logs', 'transcript.jsonl');
          if (!existsSync(tPath)) return null;
          try {
            return { id: d.name, path: tPath, mtime: statSync(tPath).mtimeMs };
          } catch {
            return null;
          }
        })
        .filter(Boolean)
        .sort((a, b) => b.mtime - a.mtime)
        .slice(0, maxSessions);

      for (const s of sessionDirs) {
        const { validSession, items } = extractSessionCorrections(s.path, knownGpList);
        if (validSession) scannedSessions++;
        for (const it of items) {
          rawCorrections.push(it);
        }
      }
    } catch {}
  }

  const seen = new Set();
  const correctionSamples = [];
  for (const item of rawCorrections) {
    const key = item.text.toLowerCase().replace(/\s+/g, '');
    if (seen.has(key)) continue;
    seen.add(key);
    correctionSamples.push(item);
    if (correctionSamples.length >= 18) break;
  }

  const profile = {
    version: 2,
    updatedAt: Date.now(),
    scannedSessions,
    correctionCount: correctionSamples.length,
    aiDistilledAt: prevCached?.version === 2 ? prevCached.aiDistilledAt || 0 : 0,
    aiFeedbackSeq: prevCached?.version === 2 ? prevCached.aiFeedbackSeq || 0 : 0,
    correctionSamples,
  };

  writeJsonAtomic(STYLE_PROFILE_PATH, profile, 0o600);
  return profile;
}

export const DEFAULT_PROFILER_SYSTEM_TEMPLATE = [
  '你是「用户反感行为与避坑规则」提炼器。',
  '请根据用户在本地历史对话中的真实纠偏原句，以及「未采纳预测 vs 用户实际发送」的反差记录，提炼出他明确不喜欢的行为与情况（严禁统计或模仿标点、字数、口头禅等表面说话方式）。',
  '',
  '请将提炼结果分为两类，严格只输出合法 JSON 对象（不要 Markdown 代码块，不要任何多余解释，禁止使用间隔号）：',
  '{"predictorDislikes":[{"text":"预测器出词禁区规则","reason":"简短依据"}],"agentDislikes":[{"text":"AI执行反感点与设防要求","reason":"简短依据"}]}',
  '',
  '提炼准则：',
  '1. predictorDislikes（防蠢建议，最多 3 条）：归纳用户在什么情况下讨厌预测器乱出词或瞎猜（如：未确认前替用户假定已扫码或登录完成、多道开放决策题擅自替用户拍板、数据异常时盲目催发版等）。',
  '2. agentDislikes（防 AI 踩坑，最多 4 条）：归纳用户对 AI 干活方式最反感的毛病与红线，写成可在后续提示词里按需带上的设防要求（如：反感框套框粗糙临时感 UI、反感写死单点硬编码而非通用方案、反感覆盖旧 Release 而非删掉重建、反感操作手机或桌面软件时抢夺物理鼠标等）。',
  '3. 每条 text 控制在 14~48 字，直指具体行为与场景，拒绝“注意细节”、“提高质量”等空话；严禁包含私人邮箱、具体域名或路径等隐私词，将其泛化为通用规则；reason 控制在 6~16 字。',
  '4. 仔细对照输入中的「当前已有规则」，只补充尚未覆盖的新反感点；若已有规则已覆盖完整，对应数组可返回空数组 []。',
].join('\n');

export function buildProfilerPrompts({ base, stats, settings = null, customTemplate = '' }) {
  const activeSettings = settings || getSettings();
  const existingRules = (activeSettings?.dislikeRules || [])
    .map((r, i) => `${i + 1}. [${r.category === 'agent' ? '防AI踩坑' : '防蠢建议'}] ${r.text}`)
    .join('\n');

  const ignoredBlock = (stats?.ignoredSamples || [])
    .slice(0, 10)
    .map((item) =>
      typeof item === 'string'
        ? `- 未采纳预测：「${redactSecrets(item)}」`
        : item.actual
          ? `- 未采纳预测：「${redactSecrets(item.predicted)}」 -> 用户实际发送：「${redactSecrets(item.actual)}」`
          : `- 未采纳预测：「${redactSecrets(item.predicted)}」`
    )
    .join('\n');

  const editDeltaBlock = (stats?.editDeltas || [])
    .slice(0, 8)
    .map((d) => `- 原建议：「${redactSecrets(d.predicted)}」 -> 用户亲手追加修正：「${redactSecrets(d.delta)}」`)
    .join('\n');

  const correctionBlock = (base?.correctionSamples || [])
    .slice(0, 14)
    .map((c, i) =>
      c.prevBrief
        ? `${i + 1}. (前文背景：${c.prevBrief}) 用户纠偏：「${c.text}」`
        : `${i + 1}. 用户纠偏：「${c.text}」`
    )
    .join('\n');

  const sysPrompt = String(customTemplate || '').trim() || DEFAULT_PROFILER_SYSTEM_TEMPLATE;
  const userPrompt = [
    existingRules ? `【当前已有规则（请勿重复提炼）】\n${existingRules}` : '',
    editDeltaBlock ? `【用户采纳建议后亲手追加修改的增量要求（高价值真实痛点）】\n${editDeltaBlock}` : '',
    ignoredBlock ? `【用户未采纳预测 vs 实际发送对比】\n${ignoredBlock}` : '',
    correctionBlock ? `【用户近期真实纠偏与不满原句】\n${correctionBlock}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  return { sysPrompt, userPrompt };
}

export async function enrichStyleProfileWithAI({ force = false } = {}) {
  const base = buildUserStyleProfile({ force });
  const stats = getStats();
  const hasSignals = (base?.correctionSamples?.length || 0) > 0 || (stats?.ignoredSamples?.length || 0) > 0;
  if (!hasSignals) return base;

  const curFeedbackSeq = stats.feedbackSeq || 0;
  const ageMs = Date.now() - (base.aiDistilledAt || 0);
  const feedbackDelta = curFeedbackSeq - (base.aiFeedbackSeq || 0);

  if (!force && base.aiDistilledAt > 0 && ageMs < AI_DISTILL_TTL_MS && feedbackDelta < 5) {
    return base;
  }

  if (!force && !tryAcquireTurnLock('dislike-ai-distill-lock', 0, 20000)) {
    return base;
  }

  const settings = getSettings();
  const { sysPrompt, userPrompt } = buildProfilerPrompts({
    base,
    stats,
    settings,
    customTemplate: settings.customPrompts?.profilerSystem || '',
  });

  try {
    const res =
      settings.provider === 'openai_compatible' && settings.customApi?.apiKey
        ? await generateViaOpenAiCompatible({
            baseUrl: settings.customApi.baseUrl,
            apiKey: settings.customApi.apiKey,
            model: settings.customApi.model,
            systemPrompt: sysPrompt,
            prompt: userPrompt,
          })
        : await generateViaLanguageServer({
            systemPrompt: sysPrompt,
            prompt: userPrompt,
            preferredModel: settings.antigravityModel || 'auto',
          });

    const jsonText = String(res.text || '')
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const firstBrace = jsonText.indexOf('{');
    const lastBrace = jsonText.lastIndexOf('}');
    if (firstBrace === -1 || lastBrace <= firstBrace) {
      return base;
    }

    const parsed = JSON.parse(jsonText.slice(firstBrace, lastBrace + 1));
    const predictorDislikes = Array.isArray(parsed.predictorDislikes)
      ? parsed.predictorDislikes.slice(0, 4)
      : Array.isArray(parsed.avoid)
        ? parsed.avoid.slice(0, 3)
        : [];
    const agentDislikes = Array.isArray(parsed.agentDislikes)
      ? parsed.agentDislikes.slice(0, 5)
      : [];

    mergeAiDislikeCandidates({ predictorDislikes, agentDislikes });

    const updatedProfile = {
      ...base,
      aiDistilledAt: Date.now(),
      aiFeedbackSeq: curFeedbackSeq,
    };
    writeJsonAtomic(STYLE_PROFILE_PATH, updatedProfile, 0o600);
    return updatedProfile;
  } catch {
    if (!force) releaseTurnLock('dislike-ai-distill-lock', 0);
  }

  return base;
}

export function shouldRefreshAiPersona(profile) {
  if (!profile || profile.version !== 2) return true;
  if (!profile.aiDistilledAt) return true;
  const stats = getStats();
  if ((stats.feedbackSeq || 0) - (profile.aiFeedbackSeq || 0) >= 5) return true;
  if (Date.now() - (profile.aiDistilledAt || 0) >= AI_DISTILL_TTL_MS) return true;
  return false;
}
