/**
 * AG Ghost Prompt - Self-Evolving User Speaking Style & Preference Profiler
 * Combines:
 * 1. Offline statistical analysis of ~/.gemini/antigravity/brain/<session-id>/.system_generated/logs/transcript.jsonl
 * 2. AI dynamic distillation (Gemini 3.5 Flash Lite) of evolving personal habits, tone, and
 *    positive/negative feedback (Accepted suggestions vs Unaccepted/Ignored suggestions + what the user actually said).
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { userInfo } from 'node:os';
import { join } from 'node:path';
import { generateViaLanguageServer } from './ls-client.mjs';
import {
  BRAIN_DIR,
  getSettings,
  getStats,
  readJsonSafe,
  STYLE_PROFILE_PATH,
  tryAcquireTurnLock,
  writeJsonAtomic,
} from './state-store.mjs';

const BASE_STYLE_TTL_MS = 8 * 60 * 1000;
const AI_DISTILL_TTL_MS = 15 * 60 * 1000;

const SECRET_REDACT_PATTERNS = [
  /\bsk-[A-Za-z0-9_-]{16,}\b/g,
  /\bAIza[0-9A-Za-z_-]{25,}\b/g,
  /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/g,
  /\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi,
];

const CANDIDATE_OPENERS = [
  '请你先',
  '请你帮我',
  '请你',
  '你帮我',
  '帮我',
  '你试试',
  '你看看',
  '看看',
  '顺便',
  '一并',
  '是不是',
  '能不能',
  '可以，',
  '直接',
  '先不要',
  '继续',
];

export function extractUserRequestText(rawContent) {
  if (typeof rawContent !== 'string' || !rawContent) return '';
  const match = rawContent.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i);
  const body = (match ? match[1] : rawContent).trim();
  return redactSecrets(body);
}

export function redactSecrets(text) {
  let out = String(text || '');
  for (const re of SECRET_REDACT_PATTERNS) {
    out = out.replace(re, '[REDACTED]');
  }
  return out;
}

function isCleanConversationalUtterance(text) {
  if (!text) return false;
  if (text.length < 4 || text.length > 180) return false;
  if (text.includes('```') || text.includes('\n\n\n')) return false;
  const lineCount = text.split('\n').length;
  if (lineCount > 4) return false;
  if (/^(https?:\/\/\S+|\/[A-Za-z0-9_-]+)$/.test(text)) return false;
  if (/^\s*[\[{]/.test(text) || /Traceback \(most recent|Error:\s+at\s+/i.test(text)) return false;
  return true;
}

function readTranscriptUserMessages(transcriptFile, maxBytes = 2 * 1024 * 1024) {
  try {
    const st = statSync(transcriptFile);
    if (st.size <= 0) return [];
    let raw = '';
    if (st.size <= maxBytes) {
      raw = readFileSync(transcriptFile, 'utf-8');
    } else {
      const buf = readFileSync(transcriptFile);
      raw = buf.subarray(buf.length - maxBytes).toString('utf-8');
      const firstNl = raw.indexOf('\n');
      if (firstNl !== -1) raw = raw.slice(firstNl + 1);
    }

    const utterances = [];
    let isSubagentLikely = false;
    const lines = raw.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line || !line.includes('"USER_INPUT"')) continue;
      try {
        const obj = JSON.parse(line);
        if (obj.type !== 'USER_INPUT') continue;
        if (obj.source && obj.source !== 'USER_EXPLICIT') continue;
        const msg = extractUserRequestText(obj.content || '');
        if (!msg) continue;
        if (i === 0 && msg.length > 450) {
          isSubagentLikely = true;
          break;
        }
        utterances.push({
          text: msg.replace(/\s*\n+\s*/g, '，').trim(),
          rawText: msg,
          createdAt: obj.created_at || '',
        });
      } catch {}
    }
    return isSubagentLikely ? [] : utterances;
  } catch {
    return [];
  }
}

export function buildUserStyleProfile({ force = false, maxSessions = 30 } = {}) {
  const prevCached = readJsonSafe(STYLE_PROFILE_PATH, null);
  if (!force && prevCached && prevCached.updatedAt && Date.now() - prevCached.updatedAt < BASE_STYLE_TTL_MS) {
    return prevCached;
  }

  const allUtterances = [];
  let scannedSessions = 0;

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
        const msgs = readTranscriptUserMessages(s.path);
        if (msgs.length > 0) {
          scannedSessions++;
          // Reverse within session so the VERY latest utterances come first!
          for (const m of msgs.reverse()) {
            allUtterances.push({ ...m, sessionId: s.id });
          }
        }
      }
    } catch {}
  }

  const cleanList = [];
  const seenTexts = new Set();
  let shortReplyCount = 0;

  for (const item of allUtterances) {
    const raw = item.rawText.trim();
    if (raw.length >= 1 && raw.length <= 6) {
      shortReplyCount++;
    }
    if (!isCleanConversationalUtterance(raw)) continue;
    const normalized = item.text;
    if (seenTexts.has(normalized)) continue;
    seenTexts.add(normalized);
    cleanList.push(normalized);
  }

  if (cleanList.length === 0) {
    const fallbackProfile = {
      updatedAt: Date.now(),
      scannedSessions,
      sampleCount: 0,
      aiDistilledAt: prevCached?.aiDistilledAt || 0,
      aiFeedbackSeq: prevCached?.aiFeedbackSeq || 0,
      traits: {
        avgLength: 22,
        medianLength: 20,
        endsWithPeriodRatio: 0.1,
        questionRatio: 0.25,
        englishTermRatio: 0.5,
        shortConfirmRatio: 0.2,
        commonOpeners: ['帮我', '请你', '看看'],
        englishTechSamples: ['session', 'bug', 'tab'],
        styleTags: prevCached?.traits?.styleTags || ['自然口语直给', '句末免句号', '行动推进导向'],
        promptDirective:
          prevCached?.traits?.promptDirective ||
          '用自然直接的中文开发者口语表达，单句为主（12~32字），句末不要加句号“。”，保留英文技术词原貌。',
        avoidPatterns: prevCached?.traits?.avoidPatterns || [],
      },
      examples: [
        '帮我跑一下测试看看效果',
        '可以，就按推荐的方案直接做吧',
        '顺便检查一下有没有遗漏的边界情况',
      ],
    };
    writeJsonAtomic(STYLE_PROFILE_PATH, fallbackProfile, 0o600);
    return fallbackProfile;
  }

  const lengths = cleanList.map((s) => s.length).sort((a, b) => a - b);
  const avgLength = Math.round(lengths.reduce((a, b) => a + b, 0) / lengths.length);
  const medianLength = lengths[Math.floor(lengths.length / 2)];

  let endsWithPeriod = 0;
  let hasQuestion = 0;
  let hasEnglishTerm = 0;
  let usesCommaChain = 0;
  const openerCounts = new Map();
  const techWords = new Map();
  const curUser = (() => {
    try {
      return userInfo().username.toLowerCase();
    } catch {
      return '';
    }
  })();

  for (const s of cleanList) {
    if (/[。.]$/.test(s) && !/\.\.$|。。$/.test(s)) endsWithPeriod++;
    if (/[?？]|吗|怎么|能不能|是不是|为什么/.test(s)) hasQuestion++;
    if (/[，,]/.test(s)) usesCommaChain++;
    const engMatches = s.match(/\b[a-zA-Z][a-zA-Z0-9_-]{1,18}\b/g);
    if (engMatches && engMatches.length > 0) {
      hasEnglishTerm++;
      for (const w of engMatches) {
        const lw = w.toLowerCase();
        if (['users', 'workspace', 'http', 'https', 'github', 'com', 'downloads', 'desktop', curUser].includes(lw)) {
          continue;
        }
        techWords.set(w, (techWords.get(w) || 0) + 1);
      }
    }
    for (const op of CANDIDATE_OPENERS) {
      if (s.includes(op)) {
        openerCounts.set(op.replace(/，$/, ''), (openerCounts.get(op.replace(/，$/, '')) || 0) + 1);
      }
    }
  }

  const total = cleanList.length;
  const endsWithPeriodRatio = Number((endsWithPeriod / total).toFixed(2));
  const questionRatio = Number((hasQuestion / total).toFixed(2));
  const englishTermRatio = Number((hasEnglishTerm / total).toFixed(2));
  const commaChainRatio = Number((usesCommaChain / total).toFixed(2));
  const shortConfirmRatio = Number((shortReplyCount / Math.max(1, allUtterances.length)).toFixed(2));

  const commonOpeners = Array.from(openerCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([k]) => k);

  const englishTechSamples = Array.from(techWords.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([k]) => k);

  const statTags = [];
  if (endsWithPeriodRatio < 0.3) statTags.push('句末免句号口语');
  else statTags.push('完整句式标点');
  if (commaChainRatio >= 0.45) statTags.push('逗号连句推进');
  if (englishTermRatio >= 0.35) statTags.push('中英术语原样混排');
  if (medianLength <= 28) statTags.push('短促直接不绕弯');
  else statTags.push('上下文交代具体');
  if (commonOpeners.length > 0) statTags.push(`常用「${commonOpeners.slice(0, 2).join(' / ')}」`);

  const sanitizedPool = cleanList
    .map((s) => s.replace(/\/Users\/[^\s，,。]+/g, '/path/to/project'))
    .filter((s) => s.length >= 6 && s.length <= 85);

  const examples = sanitizedPool.slice(0, 12);

  const statDirectiveParts = [
    `典型句长约 ${Math.max(10, Math.min(36, medianLength))} 字（控制在 8~42 字以内，绝不长篇大论）`,
    endsWithPeriodRatio < 0.35 ? '句末习惯不加句号“。”（除非是反问句用“？”）' : '标点自然简洁',
    commaChainRatio >= 0.4 ? '习惯用中文逗号“，”把意图和补充要求自然连成一句大白话' : '单句直奔主题',
    englishTermRatio >= 0.3
      ? `遇到技术概念保留英文原词（如 ${englishTechSamples.slice(0, 4).join(', ') || 'session, tab, bug'}），不要生硬翻译`
      : '使用自然中文表达',
    commonOpeners.length > 0
      ? `自然贴合用户常用起手语感（如：${commonOpeners.slice(0, 4).join('、')}），根据当前语境灵活变化`
      : '第一人称直接对 AI 下达下一步指令，禁止客服腔',
  ];

  const preservedDynamicTags = Array.isArray(prevCached?.traits?.dynamicTags) ? prevCached.traits.dynamicTags : [];
  const mergedTags = preservedDynamicTags.length >= 3 ? preservedDynamicTags : statTags;
  const baseDirective = statDirectiveParts.join('；') + '。';
  const aiSummary = prevCached?.traits?.aiSummary || '';

  const profile = {
    updatedAt: Date.now(),
    scannedSessions,
    sampleCount: cleanList.length,
    aiDistilledAt: prevCached?.aiDistilledAt || 0,
    aiFeedbackSeq: prevCached?.aiFeedbackSeq || 0,
    traits: {
      avgLength,
      medianLength,
      endsWithPeriodRatio,
      questionRatio,
      englishTermRatio,
      commaChainRatio,
      shortConfirmRatio,
      commonOpeners,
      englishTechSamples,
      statTags,
      dynamicTags: preservedDynamicTags,
      styleTags: mergedTags,
      aiSummary,
      statDirective: baseDirective,
      promptDirective: aiSummary ? `${baseDirective} ${aiSummary}` : baseDirective,
      avoidPatterns: Array.isArray(prevCached?.traits?.avoidPatterns) ? prevCached.traits.avoidPatterns : [],
    },
    examples,
  };

  writeJsonAtomic(STYLE_PROFILE_PATH, profile, 0o600);
  return profile;
}

export const DEFAULT_PROFILER_SYSTEM_TEMPLATE = [
  '你是一个用户说话风格与协作习惯画像提炼器。',
  '请根据该用户近期真实的聊天原句、他实际采纳过的预测建议、以及他未采纳（直接忽略）的建议对比，动态归纳他当前最鲜明的说话方式与协作偏好。',
  '',
  '严格只输出合法 JSON 对象（不要 Markdown 代码块，不要任何多余解释，禁止使用间隔号），格式如下：',
  '{"tags":["标签1","标签2","标签3","标签4","标签5","标签6"],"summary":"一句60字以内的画像指令，供预测模型模仿他的口吻与关注点","avoid":["不要做的事1","不要做的事2"]}',
  '',
  '要求：',
  '1. tags 必须是 5~6 个鲜活、具体、非套话的短标签（每个 4~9 个字），既包含语言习惯（如句末免句号、口语直给、中英混排），也包含从他近期提问和正负反馈里看出的真实行事风格（如先调研再动手、反感无用UI点缀、注重同事开箱即用、改完直接验证等）。',
  '2. 如果有“未采纳 vs 用户实际输入”对比，重点分析为什么他忽略了原预测，写进 avoid 中避免下次再犯。',
].join('\n');

export function buildProfilerPrompts({ base, stats, customTemplate = '' }) {
  const recentUtterances = (base?.examples || [])
    .slice(0, 12)
    .map((u, i) => `${i + 1}. ${u}`)
    .join('\n');
  const acceptedBlock = (stats?.acceptedSamples || []).slice(0, 8).join(' | ');
  const ignoredBlock = (stats?.ignoredSamples || [])
    .slice(0, 8)
    .map((item) =>
      typeof item === 'string'
        ? `未采纳「${item}」`
        : item.actual
          ? `未采纳「${item.predicted}」(用户实际输入了：「${item.actual}」)`
          : `未采纳「${item.predicted}」`
    )
    .join('\n');

  const sysPrompt = String(customTemplate || '').trim() || DEFAULT_PROFILER_SYSTEM_TEMPLATE;
  const userPrompt = [
    `【量化统计】中位句长 ${base?.traits?.medianLength ?? 20} 字，句末打句号比例 ${Math.round((base?.traits?.endsWithPeriodRatio ?? 0.15) * 100)}%，高频起手词：${(base?.traits?.commonOpeners || []).join('、') || '无'}`,
    recentUtterances ? `【近期最新真实原句】\n${recentUtterances}` : '',
    acceptedBlock ? `【用户最近按 Tab/回车 采纳的建议（正样本）】\n${acceptedBlock}` : '',
    ignoredBlock ? `【用户未采纳直接忽略的建议（负样本）】\n${ignoredBlock}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  return { sysPrompt, userPrompt };
}

/**
 * Uses ultra-fast Flash Lite to dynamically distill evolving personal habit tags,
 * tone nuances, and preferences from newest utterances + Accepted vs Ignored history.
 */
export async function enrichStyleProfileWithAI({ force = false } = {}) {
  const base = buildUserStyleProfile({ force });
  if (!base || base.sampleCount === 0) return base;

  const stats = getStats();
  const curFeedbackSeq = stats.feedbackSeq || 0;
  const ageMs = Date.now() - (base.aiDistilledAt || 0);
  const feedbackDelta = curFeedbackSeq - (base.aiFeedbackSeq || 0);

  if (
    !force &&
    base.traits?.dynamicTags?.length >= 4 &&
    ageMs < AI_DISTILL_TTL_MS &&
    feedbackDelta < 4
  ) {
    return base;
  }

  if (!force && !tryAcquireTurnLock('style-ai-distill-lock', 0, 20000)) {
    return base;
  }

  const settings = getSettings();
  const { sysPrompt, userPrompt } = buildProfilerPrompts({
    base,
    stats,
    customTemplate: settings.customPrompts?.profilerSystem || '',
  });

  try {
    const res = await generateViaLanguageServer({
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
    const dynamicTags = Array.isArray(parsed.tags)
      ? parsed.tags
          .map((t) => String(t || '').replace(/\u00b7/g, '').trim())
          .filter((t) => t.length >= 2 && t.length <= 14)
          .slice(0, 6)
      : [];
    const aiSummary = String(parsed.summary || '').replace(/\u00b7/g, '，').trim();
    const avoidPatterns = Array.isArray(parsed.avoid)
      ? parsed.avoid.map((a) => String(a || '').replace(/\u00b7/g, '，').trim()).filter(Boolean).slice(0, 4)
      : [];

    if (dynamicTags.length >= 3) {
      const statDirective = base.traits.statDirective || base.traits.promptDirective;
      const enriched = {
        ...base,
        aiDistilledAt: Date.now(),
        aiFeedbackSeq: curFeedbackSeq,
        traits: {
          ...base.traits,
          dynamicTags,
          styleTags: dynamicTags,
          aiSummary,
          avoidPatterns,
          promptDirective: aiSummary ? `${statDirective} ${aiSummary}` : base.traits.promptDirective,
        },
      };
      writeJsonAtomic(STYLE_PROFILE_PATH, enriched, 0o600);
      return enriched;
    }
  } catch {}

  return base;
}

export function shouldRefreshAiPersona(profile) {
  if (!profile) return true;
  if (!Array.isArray(profile.traits?.dynamicTags) || profile.traits.dynamicTags.length < 3) return true;
  const stats = getStats();
  if ((stats.feedbackSeq || 0) - (profile.aiFeedbackSeq || 0) >= 4) return true;
  if (Date.now() - (profile.aiDistilledAt || 0) >= AI_DISTILL_TTL_MS) return true;
  return false;
}
