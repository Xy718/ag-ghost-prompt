/**
 * AG Ghost Prompt - Local User Speaking Style Profiler
 * Mines ~/.gemini/antigravity/brain/<session-id>/.system_generated/logs/transcript.jsonl
 * locally (100% offline, redacted) to capture the user's real phrasing, rhythm,
 * punctuation habits, and bilingual tech-term style.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { userInfo } from 'node:os';
import { join } from 'node:path';
import {
  BRAIN_DIR,
  readJsonSafe,
  STYLE_PROFILE_PATH,
  writeJsonAtomic,
} from './state-store.mjs';

const STYLE_TTL_MS = 10 * 60 * 1000; // Refresh cached profile every 10 minutes at most unless forced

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
  // Exclude pasted stack traces or JSON blobs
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
        // Subagent delegated prompts usually have structured multi-paragraph instructions in English/Markdown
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
  if (!force) {
    const cached = readJsonSafe(STYLE_PROFILE_PATH, null);
    if (cached && cached.updatedAt && Date.now() - cached.updatedAt < STYLE_TTL_MS) {
      return cached;
    }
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
          for (const m of msgs) {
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
      traits: {
        avgLength: 22,
        medianLength: 20,
        endsWithPeriodRatio: 0.1,
        questionRatio: 0.25,
        englishTermRatio: 0.5,
        shortConfirmRatio: 0.2,
        commonOpeners: ['帮我', '请你', '看看'],
        englishTechSamples: ['session', 'bug', 'tab'],
        styleTags: ['自然口语直给', '句末免句号', '行动推进导向'],
        promptDirective:
          '用自然直接的中文开发者口语表达，单句为主（12~32字），句末不要加句号“。”，保留英文技术词原貌。',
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

  for (const s of cleanList) {
    if (/[。.]$/.test(s) && !/\.\.$|。。$/.test(s)) endsWithPeriod++;
    if (/[?？]|吗|怎么|能不能|是不是|为什么/.test(s)) hasQuestion++;
    if (/[，,]/.test(s)) usesCommaChain++;
    const engMatches = s.match(/\b[a-zA-Z][a-zA-Z0-9_-]{1,18}\b/g);
    if (engMatches && engMatches.length > 0) {
      hasEnglishTerm++;
      const curUser = (() => {
        try { return userInfo().username.toLowerCase(); } catch { return ''; }
      })();
      for (const w of engMatches) {
        const lw = w.toLowerCase();
        if (['users', 'workspace', 'http', 'https', 'github', 'com', 'downloads', 'desktop', curUser].includes(lw)) continue;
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

  const styleTags = [];
  if (endsWithPeriodRatio < 0.3) styleTags.push('句末免句号口语');
  else styleTags.push('完整句式标点');
  if (commaChainRatio >= 0.45) styleTags.push('逗号连句推进');
  if (englishTermRatio >= 0.35) styleTags.push('中英术语原样混排');
  if (medianLength <= 28) styleTags.push('短促直接不绕弯');
  else styleTags.push('上下文交代具体');
  if (commonOpeners.length > 0) styleTags.push(`常用「${commonOpeners.slice(0, 2).join(' / ')}」`);

  // Select up to 12 diverse, authentic examples (preferring 8~75 chars without local file paths)
  const sanitizedPool = cleanList
    .map((s) => s.replace(/\/Users\/[^\s，,。]+/g, '/path/to/project'))
    .filter((s) => s.length >= 6 && s.length <= 85);

  const examples = sanitizedPool.slice(0, 12);

  const directiveParts = [
    `典型句长约 ${Math.max(10, Math.min(36, medianLength))} 字（控制在 8~42 字以内，绝不长篇大论）`,
    endsWithPeriodRatio < 0.35
      ? '句末习惯不加句号“。”（除非是反问句用“？”）'
      : '标点自然简洁',
    commaChainRatio >= 0.4
      ? '习惯用中文逗号“，”把意图和补充要求自然连成一句大白话'
      : '单句直奔主题',
    englishTermRatio >= 0.3
      ? `遇到技术概念保留英文原词（如 ${englishTechSamples.slice(0, 4).join(', ') || 'session, tab, bug'}），不要生硬翻译`
      : '使用自然中文表达',
    commonOpeners.length > 0
      ? `自然贴合用户常用起手语感（如：${commonOpeners.slice(0, 4).join('、')}），但根据当前语境灵活变化，不要机械照抄`
      : '第一人称直接对 AI 下达下一步指令，绝对禁止“请详细阐述”、“能否为您”等客服腔',
  ];

  const profile = {
    updatedAt: Date.now(),
    scannedSessions,
    sampleCount: cleanList.length,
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
      styleTags,
      promptDirective: directiveParts.join('；') + '。',
    },
    examples,
  };

  writeJsonAtomic(STYLE_PROFILE_PATH, profile, 0o600);
  return profile;
}
