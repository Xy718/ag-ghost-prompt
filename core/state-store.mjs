/**
 * AG Ghost Prompt - Canonical State, Feedback & Settings Store
 * Shared across Stop Hook, Sidecar, MCP Server, and Electron Main Shell Bridge.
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
export const HEARTBEAT_PATH = join(DATA_DIR, 'latest-event.json');

export const DEFAULT_SETTINGS = {
  enabled: true,
  delayMs: 400,
  enterBehavior: 'materialize', // 'materialize' (Tab / -> / Enter insert draft) | 'send' (Enter inserts & sends)
  enableRightArrow: true,
  enableEnter: true,
  showComposerWand: true,
  provider: 'antigravity', // 'antigravity' | 'openai_compatible'
  antigravityModel: 'auto',
  customApi: {
    baseUrl: 'https://api.openai.com/v1',
    apiKey: '',
    model: 'gpt-4.1-mini',
  },
  customStyleNotes: '',
};

export const DEFAULT_STATS = {
  generatedCount: 0,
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

export function getSettings() {
  const saved = readJsonSafe(SETTINGS_PATH, {});
  const merged = {
    ...DEFAULT_SETTINGS,
    ...(saved && typeof saved === 'object' ? saved : {}),
    customApi: {
      ...DEFAULT_SETTINGS.customApi,
      ...(saved?.customApi && typeof saved.customApi === 'object' ? saved.customApi : {}),
    },
  };
  merged.delayMs = Math.max(0, Math.min(10000, Number(merged.delayMs ?? 400) || 0));
  if (merged.enterBehavior !== 'send') merged.enterBehavior = 'materialize';
  if (merged.provider !== 'openai_compatible') merged.provider = 'antigravity';
  return merged;
}

export function updateSettings(patch = {}) {
  const current = getSettings();
  const next = {
    ...current,
    ...patch,
    customApi: {
      ...current.customApi,
      ...(patch?.customApi && typeof patch.customApi === 'object' ? patch.customApi : {}),
    },
  };
  next.delayMs = Math.max(0, Math.min(10000, Number(next.delayMs ?? 400) || 0));
  if (next.enterBehavior !== 'send') next.enterBehavior = 'materialize';
  if (next.provider !== 'openai_compatible') next.provider = 'antigravity';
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

export function sanitizeConvId(convId) {
  const s = String(convId || '').trim().toLowerCase();
  return UUID_SAFE_RE.test(s) ? s : '';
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
 * Settles a prediction as either 'accepted' or 'ignored' (any unaccepted suggestion = ignored,
 * regardless of whether the user typed their own text, sent another message, or pressed Esc).
 */
export function markPredictionFeedback(convId, action, keyName = '', actualUserReply = '') {
  const cur = getPrediction(convId);
  if (!cur || !cur.suggestion) return null;

  const isAccept = action === 'accept';
  const nextStatus = isAccept ? 'accepted' : 'ignored';

  // Avoid double-counting if already settled
  if (cur.status === 'accepted' || cur.status === 'ignored' || cur.status === 'dismissed') {
    // Still attach actualUserReply contrast if newly discovered on next turn!
    if (!isAccept && actualUserReply && !cur.actualUserReply) {
      const enriched = savePrediction(convId, { ...cur, status: 'ignored', actualUserReply });
      attachActualReplyToIgnoredSample(cur.suggestion, actualUserReply);
      return enriched;
    }
    return cur;
  }

  const updated = savePrediction(convId, {
    ...cur,
    status: nextStatus,
    actedKey: isAccept ? (keyName || 'Tab') : null,
    actualUserReply: actualUserReply || undefined,
    actedAt: Date.now(),
  });

  const stats = getStats();
  stats.feedbackSeq = (stats.feedbackSeq || 0) + 1;

  if (isAccept) {
    stats.acceptedCount = (stats.acceptedCount || 0) + 1;
    if (keyName && stats.acceptedByKey && keyName in stats.acceptedByKey) {
      stats.acceptedByKey[keyName] = (stats.acceptedByKey[keyName] || 0) + 1;
    }
    const cleanSug = cur.suggestion.trim();
    stats.acceptedSamples = [
      cleanSug,
      ...(stats.acceptedSamples || []).filter((x) => x !== cleanSug),
    ].slice(0, 12);
  } else {
    stats.ignoredCount = (stats.ignoredCount || 0) + 1;
    const item = {
      predicted: cur.suggestion.trim(),
      actual: actualUserReply ? actualUserReply.trim().slice(0, 100) : '',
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
      hItem.status = nextStatus;
      hItem.actedKey = isAccept ? (keyName || 'Tab') : null;
    }
  }
  writeJsonAtomic(STATS_PATH, stats, 0o600);
  return updated;
}

function attachActualReplyToIgnoredSample(predictedText, actualText) {
  try {
    const stats = getStats();
    if (!Array.isArray(stats.ignoredSamples)) return;
    const hit = stats.ignoredSamples.find((x) => x && x.predicted === predictedText.trim());
    if (hit && !hit.actual) {
      hit.actual = actualText.trim().slice(0, 100);
      writeJsonAtomic(STATS_PATH, stats, 0o600);
    }
  } catch {}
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
  stats.recentHistory = [historyItem, ...(Array.isArray(stats.recentHistory) ? stats.recentHistory : [])].slice(0, 25);
  writeJsonAtomic(STATS_PATH, stats, 0o600);
  return stats;
}

export function getStats() {
  const saved = readJsonSafe(STATS_PATH, {});
  const ignoredCount = Number(saved?.ignoredCount ?? saved?.dismissedCount ?? 0);
  return {
    ...DEFAULT_STATS,
    ...(saved && typeof saved === 'object' ? saved : {}),
    ignoredCount,
    acceptedByKey: {
      ...DEFAULT_STATS.acceptedByKey,
      ...(saved?.acceptedByKey && typeof saved.acceptedByKey === 'object' ? saved.acceptedByKey : {}),
    },
    acceptedSamples: Array.isArray(saved?.acceptedSamples) ? saved.acceptedSamples : [],
    ignoredSamples: Array.isArray(saved?.ignoredSamples) ? saved.ignoredSamples : [],
    recentHistory: Array.isArray(saved?.recentHistory) ? saved.recentHistory : [],
  };
}

export function emitHeartbeat(payload) {
  try {
    writeJsonAtomic(HEARTBEAT_PATH, payload, 0o600);
  } catch {}
}

export function tryAcquireTurnLock(convId, stepIndex, ttlMs = 18000) {
  ensureDataDirs();
  const id = sanitizeConvId(convId);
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
    return true;
  } catch {
    return false;
  }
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
}
