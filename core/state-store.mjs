/**
 * AG Ghost Prompt - Canonical State, Send-Time Feedback Settlement & Settings Store
 * Shared across PreInvocation/Stop Hooks, Sidecar, MCP Server, and Electron Shell Bridge.
 */
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const PLUGIN_NAME = 'ag-ghost-prompt';
export const HOME_DIR = homedir();
export const GEMINI_CONFIG_DIR = join(HOME_DIR, '.gemini', 'config');
export const INSTALLED_PLUGIN_DIR = join(GEMINI_CONFIG_DIR, 'plugins', PLUGIN_NAME);
export const USER_CONFIG_JSON = join(GEMINI_CONFIG_DIR, 'config.json');
export const BRAIN_DIR = join(HOME_DIR, '.gemini', 'antigravity', 'brain');

export const DATA_DIR = join(GEMINI_CONFIG_DIR, 'plugin-data', PLUGIN_NAME);
export const PREDICTIONS_DIR = join(DATA_DIR, 'predictions');
export const LOCKS_DIR = join(DATA_DIR, 'locks');
export const SETTINGS_PATH = join(DATA_DIR, 'settings.json');
export const STYLE_PROFILE_PATH = join(DATA_DIR, 'style-profile.json');
export const STATS_PATH = join(DATA_DIR, 'stats.json');
export const LS_ENDPOINT_PATH = join(DATA_DIR, 'ls-endpoint.json');
export const LS_VERIFIED_ENDPOINT_PATH = join(DATA_DIR, 'ls-verified-endpoint.json');
export const MODELS_CACHE_PATH = join(DATA_DIR, 'models-cache.json');
export const HEARTBEAT_PATH = join(DATA_DIR, 'latest-event.json');

export const BUILTIN_DISLIKE_RULES = [
  {
    id: 'builtin-pred-1',
    category: 'predictor',
    text: '环境或复杂前置未就绪时别瞎猜“我全配好了”；若代码已改待提交或仅剩点一下授权即可接力，优先建议提交发版、协助核验或备好“授权好了，帮我实测…”切勿直接闭嘴',
    source: 'builtin',
    reason: '防瞎猜且不误闭嘴',
    enabled: true,
  },
  {
    id: 'builtin-pred-2',
    category: 'predictor',
    text: '遇到多道开放式决策题或涉及具体账号与业务参数时，不要擅自替我拍板填答案',
    source: 'builtin',
    reason: '防越权拍板',
    enabled: true,
  },
  {
    id: 'builtin-pred-3',
    category: 'predictor',
    text: '当指标异常、报错原因未明或结果存疑时，禁止盲目催促提交代码或发版上线',
    source: 'builtin',
    reason: '防盲目乐观',
    enabled: true,
  },
  {
    id: 'builtin-pred-4',
    category: 'predictor',
    text: '纯解释问答已闭环或只能凑出“好的明白了、继续优化”等空洞套话时保持静默不出词',
    source: 'builtin',
    reason: '防无意义噪音',
    enabled: true,
  },
  {
    id: 'builtin-agent-1',
    category: 'agent',
    text: '反感框套框、堆砌胶囊等像临时搭出来的粗糙 UI，涉及界面改动时要求克制原生质感',
    source: 'builtin',
    reason: '界面审美红线',
    enabled: true,
  },
  {
    id: 'builtin-agent-2',
    category: 'agent',
    text: '反感只针对单点写死硬编码打补丁，涉及修复或重构时优先要求做成通用机制',
    source: 'builtin',
    reason: '工程质量红线',
    enabled: true,
  },
  {
    id: 'builtin-agent-3',
    category: 'agent',
    text: '反感只给纸面方案不验证，代码改动后优先要求完成构建、测试与热重载闭环',
    source: 'builtin',
    reason: '交付验收红线',
    enabled: true,
  },
];

export function normalizeDislikeKey(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\s，,。.！!？?；;：:“”"'「」『』（）()【】\[\]\-_/\\]/g, '')
    .slice(0, 64);
}

export const DEFAULT_SETTINGS = {
  enabled: true,
  delayMs: 400,
  contextHistoryCount: 10, // Number of recent user turns fed into predictor (default 10, range 1..30)
  triggerPolicy: 'smart', // 'smart' (selective high-confidence) | 'strict' (only explicit questions/next-actions) | 'always' (100% turns)
  enterBehavior: 'materialize', // 'materialize' (Tab / -> / Enter insert draft) | 'send' (Enter inserts & sends)
  enableEnter: true,
  provider: 'antigravity', // 'antigravity' | 'openai_compatible'
  antigravityModel: 'auto',
  customApi: {
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    model: 'gpt-4.1-mini',
  },
  dislikeRulesInitialized: false,
  dislikeRules: [],
  dismissedRuleKeys: [],
  customStyleNotes: '',
  customPrompts: {
    predictorSystem: '',
    profilerSystem: '',
  },
};

export const DEFAULT_STATS = {
  generatedCount: 0,
  skippedCount: 0,
  acceptedCount: 0,
  ignoredCount: 0,
  feedbackSeq: 0,
  acceptedByKey: {
    Tab: 0,
    ArrowRight: 0,
    Enter: 0,
  },
  acceptedSamples: [],
  ignoredSamples: [],
  editDeltas: [],
  totalLatencyMs: 0,
  avgLatencyMs: 0,
  recentHistory: [],
};

export function ensureDataDirs() {
  mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  mkdirSync(PREDICTIONS_DIR, { recursive: true, mode: 0o700 });
  mkdirSync(LOCKS_DIR, { recursive: true, mode: 0o700 });
  try {
    chmodSync(DATA_DIR, 0o700);
  } catch {}
}

export function readJsonSafe(filePath, fallback = null) {
  try {
    if (!existsSync(filePath)) return fallback;
    return JSON.parse(readFileSync(filePath, 'utf-8'));
  } catch {
    return fallback;
  }
}

export function writeJsonAtomic(filePath, data, mode = 0o600) {
  ensureDataDirs();
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmpPath, JSON.stringify(data, null, 2), { encoding: 'utf-8', mode });
  try {
    chmodSync(tmpPath, mode);
  } catch {}
  renameSync(tmpPath, filePath);
}

export function isHostPluginEnabled() {
  try {
    const manifestPath = join(INSTALLED_PLUGIN_DIR, 'plugin.json');
    let defaultEnabled = true;
    if (existsSync(manifestPath)) {
      const manifest = readJsonSafe(manifestPath, {});
      if (manifest && manifest.disabled === true) defaultEnabled = false;
    }
    if (existsSync(USER_CONFIG_JSON)) {
      const cfg = readJsonSafe(USER_CONFIG_JSON, {});
      const pluginsMap = cfg?.plugins || cfg?.userSettings?.plugins || cfg?.customizations?.plugins;
      if (pluginsMap && typeof pluginsMap === 'object' && PLUGIN_NAME in pluginsMap) {
        const entry = pluginsMap[PLUGIN_NAME];
        if (typeof entry === 'boolean') return entry;
        if (entry && typeof entry.enabled === 'boolean') return entry.enabled;
        if (entry && typeof entry.disabled === 'boolean') return !entry.disabled;
      }
    }
    return defaultEnabled;
  } catch {
    return true;
  }
}

function normalizeSettingsShape(merged) {
  merged.delayMs = Math.max(0, Math.min(10000, Number(merged.delayMs ?? 400) || 0));
  const rawHist = Number(merged.contextHistoryCount ?? 10);
  merged.contextHistoryCount = Number.isFinite(rawHist)
    ? Math.max(1, Math.min(30, Math.round(rawHist)))
    : 10;
  if (!['smart', 'strict', 'always'].includes(merged.triggerPolicy)) {
    merged.triggerPolicy = 'smart';
  }
  if (merged.enterBehavior !== 'send') merged.enterBehavior = 'materialize';
  if (merged.provider !== 'openai_compatible') merged.provider = 'antigravity';

  const rawModel = String(merged.antigravityModel || 'auto').trim() || 'auto';
  if (rawModel !== 'auto' && rawModel.startsWith('MODEL_')) {
    const cached = readJsonSafe(MODELS_CACHE_PATH, null);
    const hit = Array.isArray(cached?.models)
      ? cached.models.find((m) => m && m.enumModel === rawModel && m.modelId)
      : null;
    merged.antigravityModel = hit ? hit.modelId : rawModel;
  } else {
    merged.antigravityModel = rawModel;
  }

  const cp = merged.customPrompts && typeof merged.customPrompts === 'object' ? merged.customPrompts : {};
  merged.customPrompts = {
    predictorSystem: String(cp.predictorSystem || '').replace(/\u00b7/g, '，'),
    profilerSystem: String(cp.profilerSystem || '').replace(/\u00b7/g, '，'),
  };
  merged.customStyleNotes = String(merged.customStyleNotes || '').replace(/\u00b7/g, '，');

  const rawDismissed = Array.isArray(merged.dismissedRuleKeys) ? merged.dismissedRuleKeys : [];
  merged.dismissedRuleKeys = Array.from(
    new Set(rawDismissed.map((k) => String(k || '').trim()).filter(Boolean))
  ).slice(0, 150);

  if (!merged.dislikeRulesInitialized && (!Array.isArray(merged.dislikeRules) || merged.dislikeRules.length === 0)) {
    const dismissedSet = new Set(merged.dismissedRuleKeys);
    merged.dislikeRules = BUILTIN_DISLIKE_RULES.filter(
      (r) => !dismissedSet.has(r.id) && !dismissedSet.has(normalizeDislikeKey(r.text))
    ).map((r) => ({ ...r }));
    merged.dislikeRulesInitialized = true;
  } else {
    const rawRules = Array.isArray(merged.dislikeRules) ? merged.dislikeRules : [];
    const seenIds = new Set();
    const cleaned = [];
    for (let i = 0; i < rawRules.length; i++) {
      const r = rawRules[i];
      if (!r || typeof r !== 'object') continue;
      let text = String(r.text || '').replace(/\u00b7/g, '，').trim().slice(0, 160);
      if (text.length < 2) continue;
      let id = String(r.id || '').trim() || `rule-${i}-${normalizeDislikeKey(text).slice(0, 14)}`;
      if (seenIds.has(id)) id = `${id}-${i}`;
      seenIds.add(id);
      let reason = String(r.reason || '').replace(/\u00b7/g, '，').trim().slice(0, 48);
      if (id === 'builtin-pred-1' && r.source === 'builtin' && text.startsWith('未确认前严禁假定手动操作已完成')) {
        text = BUILTIN_DISLIKE_RULES[0].text;
        reason = BUILTIN_DISLIKE_RULES[0].reason;
      }
      cleaned.push({
        id,
        category: r.category === 'agent' ? 'agent' : 'predictor',
        text,
        source: ['builtin', 'ai', 'manual'].includes(r.source) ? r.source : 'manual',
        reason,
        enabled: r.enabled !== false,
      });
    }
    merged.dislikeRules = cleaned;
    merged.dislikeRulesInitialized = true;
  }

  delete merged.showKeyHintBadge;
  delete merged.enableRightArrow;
  delete merged.showComposerWand;
  return merged;
}

export function mergeAiDislikeCandidates({ predictorDislikes = [], agentDislikes = [] } = {}) {
  const current = getSettings();
  const rules = Array.isArray(current.dislikeRules) ? [...current.dislikeRules] : [];
  const dismissedSet = new Set(current.dismissedRuleKeys || []);
  let added = 0;

  function tryAppend(rawItem, category) {
    const text = String(typeof rawItem === 'string' ? rawItem : rawItem?.text || '')
      .replace(/\u00b7/g, '，')
      .trim()
      .slice(0, 140);
    if (text.length < 6) return;
    const normKey = normalizeDislikeKey(text);
    if (!normKey || dismissedSet.has(normKey)) return;

    // Skip if similar to any dismissed key or any existing rule in the same category
    for (const dk of dismissedSet) {
      if (dk.length >= 6 && computeBigramSimilarity(dk, normKey) >= 0.62) return;
    }
    for (const ex of rules) {
      const exKey = normalizeDislikeKey(ex.text);
      if (exKey === normKey || computeBigramSimilarity(ex.text, text) >= 0.56) {
        return;
      }
    }

    const aiCountInCat = rules.filter((r) => r.category === category && r.source === 'ai').length;
    if (aiCountInCat >= 8) return;

    const reason = String(typeof rawItem === 'object' ? rawItem?.reason || '' : '')
      .replace(/\u00b7/g, '，')
      .trim()
      .slice(0, 42);

    rules.push({
      id: `ai-${category}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      category,
      text,
      source: 'ai',
      reason: reason || '从历史记录自动提炼',
      enabled: true,
    });
    added++;
  }

  for (const p of Array.isArray(predictorDislikes) ? predictorDislikes : []) {
    tryAppend(p, 'predictor');
  }
  for (const a of Array.isArray(agentDislikes) ? agentDislikes : []) {
    tryAppend(a, 'agent');
  }

  if (added > 0) {
    return updateSettings({ dislikeRules: rules, dislikeRulesInitialized: true });
  }
  return current;
}

export function getSettings() {
  const saved = readJsonSafe(SETTINGS_PATH, {});
  const merged = {
    ...DEFAULT_SETTINGS,
    ...(saved && typeof saved === 'object' ? saved : {}),
    customApi: {
      ...DEFAULT_SETTINGS.customApi,
      ...(saved?.customApi && typeof saved.customApi === 'object' ? saved.customApi : {}),
    },
    customPrompts: {
      ...DEFAULT_SETTINGS.customPrompts,
      ...(saved?.customPrompts && typeof saved.customPrompts === 'object' ? saved.customPrompts : {}),
    },
  };
  return normalizeSettingsShape(merged);
}

export function updateSettings(patch = {}) {
  const current = getSettings();
  const next = normalizeSettingsShape({
    ...current,
    ...patch,
    customApi: {
      ...current.customApi,
      ...(patch?.customApi && typeof patch.customApi === 'object' ? patch.customApi : {}),
    },
    customPrompts: {
      ...current.customPrompts,
      ...(patch?.customPrompts && typeof patch.customPrompts === 'object' ? patch.customPrompts : {}),
    },
  });
  writeJsonAtomic(SETTINGS_PATH, next, 0o600);
  emitHeartbeat({ type: 'settings-updated', ts: Date.now() });
  return next;
}

export function isEffectiveEnabled() {
  if (!isHostPluginEnabled()) return false;
  const s = getSettings();
  return s.enabled !== false;
}

const UUID_SAFE_RE = /^[0-9a-f-]{8,64}$/i;
const LOCK_KEY_SAFE_RE = /^[a-z0-9_-]{3,80}$/i;

export function sanitizeConvId(convId) {
  const s = String(convId || '').trim().toLowerCase();
  return UUID_SAFE_RE.test(s) ? s : '';
}

export function sanitizeLockKey(lockKey) {
  const s = String(lockKey || '').trim().toLowerCase();
  return LOCK_KEY_SAFE_RE.test(s) ? s : '';
}

export function getPrediction(convId) {
  const id = sanitizeConvId(convId);
  if (!id) return null;
  return readJsonSafe(join(PREDICTIONS_DIR, `${id}.json`), null);
}

export function savePrediction(convId, record) {
  const id = sanitizeConvId(convId);
  if (!id) return null;
  const payload = {
    conversationId: id,
    updatedAt: Date.now(),
    ...record,
  };
  writeJsonAtomic(join(PREDICTIONS_DIR, `${id}.json`), payload, 0o600);
  emitHeartbeat({
    type: 'prediction-updated',
    conversationId: id,
    status: payload.status,
    ts: payload.updatedAt,
  });
  pruneOldPredictions();
  return payload;
}

/**
 * Records that the user pressed Tab / ArrowRight / Enter to materialize the suggestion into the draft box.
 * Final settlement happens immediately when the message is actually SENT (settlePredictionOnSend),
 * so if the user deletes the materialized draft and types something completely different, it settles accurately as 'ignored'!
 */
export function markPendingMaterialized(convId, keyName = 'Tab') {
  const cur = getPrediction(convId);
  if (!cur || !cur.suggestion || cur.settledAtSend) return cur;
  return savePrediction(convId, {
    ...cur,
    status: 'materialized',
    materializedKey: keyName || 'Tab',
    materializedAt: Date.now(),
  });
}

export function computeBigramSimilarity(a, b) {
  const s1 = String(a || '').replace(/\s+/g, '');
  const s2 = String(b || '').replace(/\s+/g, '');
  if (!s1 || !s2) return 0;
  if (s1 === s2) return 1;
  if (s1.includes(s2) || s2.includes(s1)) {
    const minLen = Math.min(s1.length, s2.length);
    if (minLen >= 4) return 0.85;
  }
  if (s1.length < 2 || s2.length < 2) return s1 === s2 ? 1 : 0;
  const bg1 = new Set();
  for (let i = 0; i < s1.length - 1; i++) bg1.add(s1.slice(i, i + 2));
  let hits = 0;
  const total2 = s2.length - 1;
  for (let i = 0; i < total2; i++) {
    if (bg1.has(s2.slice(i, i + 2))) hits++;
  }
  return (2 * hits) / (bg1.size + total2);
}

export function stripRequestTags(raw) {
  const str = String(raw || '').trim();
  const m = str.match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/i);
  return (m ? m[1] : str).trim();
}

export function extractUserEditDelta(predicted, sentText) {
  const p = String(predicted || '').trim();
  const s = String(sentText || '').trim();
  if (!p || !s || p === s) return '';
  const corePred = p.replace(/[。.！!？?，,；;：:\s]+$/, '');
  if (corePred.length >= 4 && s.includes(corePred)) {
    const idx = s.indexOf(corePred);
    const before = s.slice(0, idx).replace(/^[。.！!？?，,；;：:\s]+|[。.！!？?，,；;：:\s]+$/g, '');
    const after = s.slice(idx + corePred.length).replace(/^[。.！!？?，,；;：:\s]+|[。.！!？?，,；;：:\s]+$/g, '');
    const combined = [before, after].filter((part) => part.length >= 4).join('；');
    return combined.trim();
  }
  // Fallback: strip longest common prefix and longest common suffix
  let pre = 0;
  const minLen = Math.min(p.length, s.length);
  while (pre < minLen && p[pre] === s[pre]) pre++;
  let suf = 0;
  while (suf < minLen - pre && p[p.length - 1 - suf] === s[s.length - 1 - suf]) suf++;
  const inserted = s.slice(pre, s.length - suf).replace(/^[。.！!？?，,；;：:\s]+|[。.！!？?，,；;：:\s]+$/g, '');
  return inserted.length >= 5 ? inserted : '';
}

/**
 * Settles the current turn's prediction IMMEDIATELY at the moment the user sends their message!
 * Guards strictly against background task / subagent <SYSTEM_MESSAGE> wakeups re-settling stale user inputs.
 */
export function settlePredictionOnSend(convId, rawSentMessage = '', keyHint = '', options = {}) {
  let resolvedKeyHint = keyHint;
  let resolvedOptions = options || {};
  if (typeof keyHint === 'object' && keyHint !== null) {
    resolvedOptions = keyHint;
    resolvedKeyHint = '';
  }
  const cur = getPrediction(convId);
  if (!cur || !cur.suggestion) return null;
  if (
    cur.settledAtSend ||
    cur.status === 'skipped' ||
    cur.status === 'busy' ||
    cur.status === 'error' ||
    cur.status === 'generating'
  ) {
    return cur;
  }

  const rawStr = String(rawSentMessage || '');
  if (rawStr.includes('<SYSTEM_MESSAGE>') && !/<USER_REQUEST>/i.test(rawStr)) {
    return cur;
  }

  if (
    typeof resolvedOptions.userStepIndex === 'number' &&
    typeof cur.stepIndex === 'number' &&
    resolvedOptions.userStepIndex <= cur.stepIndex
  ) {
    return cur;
  }

  const sentText = stripRequestTags(rawStr);
  if (!sentText) return cur;

  const usedMaterializeKey = resolvedKeyHint || cur.materializedKey || '';
  if (
    !usedMaterializeKey &&
    resolvedOptions.source !== 'composer_submit' &&
    cur.baselineUserText &&
    stripRequestTags(cur.baselineUserText) === sentText &&
    !(typeof resolvedOptions.userStepIndex === 'number' && resolvedOptions.userStepIndex > cur.stepIndex)
  ) {
    return cur;
  }

  const predicted = cur.suggestion.trim();
  const similarity = computeBigramSimilarity(predicted, sentText);

  // Adopted if:
  // 1) User materialized via Tab/->/Enter AND kept the core text (similarity >= 0.42), OR
  // 2) User typed virtually the exact predicted sentence (similarity >= 0.82)
  const isAccepted =
    (Boolean(usedMaterializeKey) && similarity >= 0.42) || similarity >= 0.82;

  const finalStatus = isAccepted ? 'accepted' : 'ignored';
  const actedKey = isAccepted ? (usedMaterializeKey || 'Tab') : null;
  const editDelta = isAccepted ? extractUserEditDelta(predicted, sentText) : '';

  const updated = savePrediction(convId, {
    ...cur,
    status: finalStatus,
    actedKey,
    actualUserReply: sentText.slice(0, 180),
    userEditDelta: editDelta || undefined,
    settledAtSend: true,
    settledAt: Date.now(),
  });

  const stats = getStats();
  stats.feedbackSeq = (stats.feedbackSeq || 0) + 1;

  if (isAccepted) {
    stats.acceptedCount = (stats.acceptedCount || 0) + 1;
    if (actedKey && stats.acceptedByKey && actedKey in stats.acceptedByKey) {
      stats.acceptedByKey[actedKey] = (stats.acceptedByKey[actedKey] || 0) + 1;
    }
    const sampleToSave = sentText.length <= 95 ? sentText : predicted;
    stats.acceptedSamples = [
      sampleToSave,
      ...(stats.acceptedSamples || []).filter((x) => x !== sampleToSave),
    ].slice(0, 12);
    if (editDelta.length >= 4) {
      const dItem = {
        predicted: predicted.slice(0, 100),
        delta: editDelta.slice(0, 120),
        ts: Date.now(),
      };
      stats.editDeltas = [
        dItem,
        ...(stats.editDeltas || []).filter((x) => x?.delta !== dItem.delta),
      ].slice(0, 15);
    }
  } else {
    stats.ignoredCount = (stats.ignoredCount || 0) + 1;
    const item = {
      predicted,
      actual: sentText.slice(0, 110),
      ts: Date.now(),
    };
    stats.ignoredSamples = [
      item,
      ...(stats.ignoredSamples || []).filter((x) => x.predicted !== item.predicted),
    ].slice(0, 12);
  }

  if (Array.isArray(stats.recentHistory)) {
    const hItem = stats.recentHistory.find(
      (h) => h.conversationId === cur.conversationId && h.stepIndex === cur.stepIndex
    );
    if (hItem) {
      hItem.status = finalStatus;
      hItem.actedKey = actedKey;
      hItem.actualUserReply = isAccepted ? undefined : sentText.slice(0, 80);
    }
  }

  writeJsonAtomic(STATS_PATH, stats, 0o600);
  return updated;
}

/**
 * Compatibility helper for direct CLI/legacy calls
 */
export function markPredictionFeedback(convId, action, keyName = '', actualUserReply = '') {
  if (action === 'materialize') {
    return markPendingMaterialized(convId, keyName);
  }
  if (action === 'accept') {
    const cur = getPrediction(convId);
    return settlePredictionOnSend(convId, actualUserReply || cur?.suggestion || '', keyName || 'Tab');
  }
  const cur = getPrediction(convId);
  if (!cur || !cur.suggestion || cur.settledAtSend) return cur;
  return settlePredictionOnSend(convId, actualUserReply || '[未采纳]', '');
}

export function recordSkippedStat(convId, stepIndex, reason = 'low_confidence') {
  const stats = getStats();
  stats.skippedCount = (stats.skippedCount || 0) + 1;
  writeJsonAtomic(STATS_PATH, stats, 0o600);
  return savePrediction(convId, {
    stepIndex,
    status: 'skipped',
    skipReason: reason,
    suggestion: '',
  });
}

export function recordGeneratedStat(entry) {
  const stats = getStats();
  stats.generatedCount = (stats.generatedCount || 0) + 1;
  const lat = Math.max(0, Number(entry.latencyMs || 0));
  stats.totalLatencyMs = (stats.totalLatencyMs || 0) + lat;
  stats.avgLatencyMs = Math.round(stats.totalLatencyMs / Math.max(1, stats.generatedCount));
  const historyItem = {
    conversationId: entry.conversationId,
    stepIndex: entry.stepIndex ?? 0,
    suggestion: entry.suggestion,
    modelUsed: entry.modelUsed || 'Antigravity',
    latencyMs: lat,
    status: 'ready',
    actedKey: null,
    createdAt: Date.now(),
  };
  stats.recentHistory = [historyItem, ...(Array.isArray(stats.recentHistory) ? stats.recentHistory : [])].slice(0, 80);
  writeJsonAtomic(STATS_PATH, stats, 0o600);
  return stats;
}

export function getStats() {
  const saved = readJsonSafe(STATS_PATH, {});
  const ignoredCount = Number(saved?.ignoredCount ?? saved?.dismissedCount ?? 0);
  const rawIgnored = Array.isArray(saved?.ignoredSamples) ? saved.ignoredSamples : [];
  // Collapse consecutive phantom duplicate-actual entries from legacy background-task wakeups
  const dedupedIgnored = [];
  let prevActual = null;
  for (const item of rawIgnored) {
    const act = typeof item === 'object' && item ? String(item.actual || '').trim() : '';
    if (act && act === prevActual) continue;
    if (act) prevActual = act;
    dedupedIgnored.push(item);
  }
  return {
    ...DEFAULT_STATS,
    ...(saved && typeof saved === 'object' ? saved : {}),
    ignoredCount,
    skippedCount: Number(saved?.skippedCount ?? 0),
    acceptedByKey: {
      ...DEFAULT_STATS.acceptedByKey,
      ...(saved?.acceptedByKey && typeof saved.acceptedByKey === 'object' ? saved.acceptedByKey : {}),
    },
    acceptedSamples: Array.isArray(saved?.acceptedSamples) ? saved.acceptedSamples : [],
    ignoredSamples: dedupedIgnored,
    editDeltas: Array.isArray(saved?.editDeltas) ? saved.editDeltas : [],
    recentHistory: Array.isArray(saved?.recentHistory) ? saved.recentHistory : [],
  };
}

export function emitHeartbeat(payload) {
  try {
    writeJsonAtomic(HEARTBEAT_PATH, payload, 0o600);
  } catch {}
}

export function pruneStaleLocks(maxAgeMs = 10 * 60 * 1000) {
  try {
    if (!existsSync(LOCKS_DIR)) return 0;
    const now = Date.now();
    let removed = 0;
    for (const f of readdirSync(LOCKS_DIR)) {
      if (!f.endsWith('.lock')) continue;
      const full = join(LOCKS_DIR, f);
      try {
        if (now - statSync(full).mtimeMs >= maxAgeMs) {
          rmSync(full, { force: true });
          removed++;
        }
      } catch {}
    }
    return removed;
  } catch {
    return 0;
  }
}

export function tryAcquireTurnLock(lockKey, stepIndex = 0, ttlMs = 18000) {
  ensureDataDirs();
  const id = sanitizeLockKey(lockKey);
  if (!id) return false;
  const lockFile = join(LOCKS_DIR, `${id}_${stepIndex}.lock`);
  try {
    if (existsSync(lockFile)) {
      const st = statSync(lockFile);
      if (Date.now() - st.mtimeMs < ttlMs) {
        return false;
      }
      rmSync(lockFile, { force: true });
    }
    writeFileSync(lockFile, String(process.pid), { flag: 'wx', mode: 0o600 });
    if (!UUID_SAFE_RE.test(id) || Math.random() < 0.1) {
      pruneStaleLocks();
    }
    return true;
  } catch {
    return false;
  }
}

export function releaseTurnLock(lockKey, stepIndex = 0) {
  const id = sanitizeLockKey(lockKey);
  if (!id) return;
  try {
    rmSync(join(LOCKS_DIR, `${id}_${stepIndex}.lock`), { force: true });
  } catch {}
}

function pruneOldPredictions() {
  try {
    const files = readdirSync(PREDICTIONS_DIR)
      .filter((f) => f.endsWith('.json'))
      .map((f) => {
        const full = join(PREDICTIONS_DIR, f);
        return { full, mtime: statSync(full).mtimeMs };
      })
      .sort((a, b) => b.mtime - a.mtime);
    for (const old of files.slice(60)) {
      rmSync(old.full, { force: true });
    }
  } catch {}
  pruneStaleLocks();
}
