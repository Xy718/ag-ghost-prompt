/**
 * AG Ghost Prompt - Language Server & External OpenAI-Compatible Client
 * Discovers Antigravity's local LanguageServer automatically (env -> cached file -> ps/lsof)
 * and calls stateless GetModelResponse with zero external configuration required.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { join } from 'node:path';
import {
  HOME_DIR,
  LS_ENDPOINT_PATH,
  LS_VERIFIED_ENDPOINT_PATH,
  MODELS_CACHE_PATH,
  SETTINGS_PATH,
  getSettings,
  readJsonSafe,
  updateSettings,
  writeJsonAtomic,
} from './state-store.mjs';

const DAEMON_DIR = join(HOME_DIR, '.gemini', 'antigravity', 'daemon');

const httpAgent = new http.Agent({ keepAlive: true, maxSockets: 4 });
const httpsAgent = new https.Agent({ keepAlive: true, maxSockets: 4, rejectUnauthorized: false });

const LS_SERVICE_PREFIX = '/exa.language_server_pb.LanguageServerService/';
const CONV_SERVICE_PREFIX = '/product.v1.ConversationService/';

let cachedModels = { key: '', fetchedAt: 0, models: [] };

function rawHttpPost({ protocol, host = '127.0.0.1', port, path, headers, bodyText, timeoutMs = 12000 }) {
  return new Promise((resolve, reject) => {
    const mod = protocol === 'https' ? https : http;
    const req = mod.request(
      {
        hostname: host,
        port,
        path,
        method: 'POST',
        agent: protocol === 'https' ? httpsAgent : httpAgent,
        headers: {
          'Content-Type': 'application/json',
          'Connect-Protocol-Version': '1',
          ...headers,
          'Content-Length': Buffer.byteLength(bodyText),
        },
      },
      (res) => {
        let chunks = '';
        res.setEncoding('utf8');
        res.on('data', (c) => {
          chunks += c;
        });
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(chunks ? JSON.parse(chunks) : {});
            } catch (err) {
              reject(new Error(`Invalid JSON from ${path}: ${err.message}`));
            }
          } else {
            reject(
              Object.assign(new Error(`HTTP ${res.statusCode} on ${path}: ${chunks.slice(0, 200)}`), {
                statusCode: res.statusCode,
              })
            );
          }
        });
      }
    );
    req.on('error', reject);
    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error(`Timeout after ${timeoutMs}ms on ${path}`));
    });
    req.end(bodyText);
  });
}

async function probeEndpointCandidate(port, csrf, preferredProtocol = 'https') {
  if (!port || !csrf) return null;
  const order = preferredProtocol === 'http' ? ['http', 'https'] : ['https', 'http'];
  for (const protocol of order) {
    try {
      await rawHttpPost({
        protocol,
        port: Number(port),
        path: `${LS_SERVICE_PREFIX}GetCascadeModelConfigData`,
        headers: { 'x-codeium-csrf-token': csrf },
        bodyText: '{}',
        timeoutMs: 1800,
      });
      return { protocol, host: '127.0.0.1', port: Number(port), csrf, updatedAt: Date.now() };
    } catch {}
  }
  return null;
}

function discoverFromProcessTable() {
  const candidates = [];
  try {
    const psOut = execFileSync('/bin/ps', ['-axww', '-o', 'pid=,command='], {
      encoding: 'utf-8',
      timeout: 2500,
    });
    for (const line of psOut.split('\n')) {
      if (!line.includes('language_server')) continue;
      const trimmed = line.trim();
      const pidMatch = trimmed.match(/^(\d+)\s+(.*)$/);
      if (!pidMatch) continue;
      const pid = Number(pidMatch[1]);
      const cmd = pidMatch[2];
      const csrfMatch = cmd.match(/--csrf_token(?:=|\s+)([^\s"']+)/);
      if (!csrfMatch) continue;
      const csrf = csrfMatch[1];

      try {
        const lsofOut = execFileSync(
          '/usr/sbin/lsof',
          ['-Pan', '-p', String(pid), '-iTCP', '-sTCP:LISTEN'],
          { encoding: 'utf-8', timeout: 2500 }
        );
        for (const lLine of lsofOut.split('\n')) {
          const portMatch = lLine.match(/(?:127\.0\.0\.1|\*|localhost):(\d+)\s+\(LISTEN\)/);
          if (portMatch) {
            candidates.push({ pid, port: Number(portMatch[1]), csrf });
          }
        }
      } catch {}
    }
  } catch {}
  return candidates;
}

function discoverFromDaemonDir() {
  const candidates = [];
  try {
    if (!existsSync(DAEMON_DIR)) return candidates;
    const files = readdirSync(DAEMON_DIR)
      .filter((f) => f.endsWith('.json'))
      .map((f) => {
        const full = join(DAEMON_DIR, f);
        try {
          return { full, mtime: statSync(full).mtimeMs };
        } catch {
          return null;
        }
      })
      .filter(Boolean)
      .sort((a, b) => b.mtime - a.mtime);

    for (const item of files) {
      const info = readJsonSafe(item.full, null);
      if (!info || !info.csrfToken) continue;
      if (info.pid) {
        try {
          process.kill(Number(info.pid), 0);
        } catch {
          continue;
        }
      }
      if (info.httpsPort) {
        candidates.push({ port: Number(info.httpsPort), csrf: String(info.csrfToken), protocol: 'https' });
      }
      if (info.httpPort) {
        candidates.push({ port: Number(info.httpPort), csrf: String(info.csrfToken), protocol: 'http' });
      }
    }
  } catch {}
  return candidates;
}

export async function resolveLsEndpoint() {
  // 1. Environment variables (present inside Antigravity shell)
  const envAddr = process.env.ANTIGRAVITY_LS_ADDRESS || '';
  const envCsrf = process.env.ANTIGRAVITY_CSRF_TOKEN || '';
  if (envAddr && envCsrf) {
    const m = envAddr.match(/^(https?:\/\/)?([^:/]+):(\d+)/);
    if (m) {
      const hintProto = m[1]?.startsWith('https') ? 'https' : 'http';
      const ok = await probeEndpointCandidate(Number(m[3]), envCsrf, hintProto);
      if (ok) {
        writeJsonAtomic(LS_VERIFIED_ENDPOINT_PATH, ok, 0o600);
        return ok;
      }
    }
  }

  // 2. Verified endpoint cache (fast path for Stop hook & background triggers)
  const verified = readJsonSafe(LS_VERIFIED_ENDPOINT_PATH, null);
  const bridgeHint = readJsonSafe(LS_ENDPOINT_PATH, null);

  if (
    verified?.port &&
    verified?.csrf &&
    (!bridgeHint?.port || (Number(verified.port) === Number(bridgeHint.port) && verified.csrf === bridgeHint.csrf))
  ) {
    const ok = await probeEndpointCandidate(verified.port, verified.csrf, verified.protocol || 'https');
    if (ok) {
      if (ok.protocol !== verified.protocol) {
        writeJsonAtomic(LS_VERIFIED_ENDPOINT_PATH, ok, 0o600);
      }
      return ok;
    }
  }

  // 3. Bridge-synced endpoint file (always probe BOTH https and http — getLsPort() is HTTPS!)
  if (bridgeHint?.port && bridgeHint?.csrf) {
    const ok = await probeEndpointCandidate(bridgeHint.port, bridgeHint.csrf, 'https');
    if (ok) {
      writeJsonAtomic(LS_VERIFIED_ENDPOINT_PATH, ok, 0o600);
      return ok;
    }
  }

  // 4. Fallback: try previous verified endpoint even if bridgeHint differed
  if (verified?.port && verified?.csrf) {
    const ok = await probeEndpointCandidate(verified.port, verified.csrf, verified.protocol || 'https');
    if (ok) return ok;
  }

  // 5. Antigravity 2.41.3+ official daemon discovery files (~/.gemini/antigravity/daemon/hub_*.json)
  const daemonCandidates = discoverFromDaemonDir();
  for (const cand of daemonCandidates) {
    const ok = await probeEndpointCandidate(cand.port, cand.csrf, cand.protocol || 'https');
    if (ok) {
      writeJsonAtomic(LS_VERIFIED_ENDPOINT_PATH, ok, 0o600);
      return ok;
    }
  }

  // 6. Legacy process scan fallback (ps + lsof)
  const procCandidates = discoverFromProcessTable();
  for (const cand of procCandidates) {
    const ok = await probeEndpointCandidate(cand.port, cand.csrf, 'https');
    if (ok) {
      writeJsonAtomic(LS_VERIFIED_ENDPOINT_PATH, ok, 0o600);
      return ok;
    }
  }

  return null;
}

export async function callLsRpc(method, body = {}, timeoutMs = 15000) {
  const ep = await resolveLsEndpoint();
  if (!ep) {
    throw new Error('Unable to locate running Antigravity LanguageServer');
  }
  return rawHttpPost({
    protocol: ep.protocol || 'http',
    host: ep.host || '127.0.0.1',
    port: ep.port,
    path: `${LS_SERVICE_PREFIX}${method}`,
    headers: { 'x-codeium-csrf-token': ep.csrf },
    bodyText: JSON.stringify(body),
    timeoutMs,
  });
}

export async function callConversationRpc(method, body = {}, timeoutMs = 6000) {
  const ep = await resolveLsEndpoint();
  if (!ep) {
    throw new Error('Unable to locate running Antigravity LanguageServer');
  }
  return rawHttpPost({
    protocol: ep.protocol || 'http',
    host: ep.host || '127.0.0.1',
    port: ep.port,
    path: `${CONV_SERVICE_PREFIX}${method}`,
    headers: {
      'x-antigravity-csrf-token': ep.csrf,
      'x-codeium-csrf-token': ep.csrf,
    },
    bodyText: JSON.stringify(body),
    timeoutMs,
  });
}

function scoreModelForFastPrediction(item) {
  const id = String(item.modelId || '').toLowerCase();
  const label = String(item.label || '').toLowerCase();
  if (id.includes('orchestrator') || id.includes('image') || id.includes('tab_')) return 999;
  if (id === 'gemini-3.5-flash-lite') return 1;
  if (id === 'gemini-3.1-flash-lite') return 2;
  if (id === 'gemini-2.5-flash-lite') return 3;
  if (id.includes('flash-lite')) return 4;
  if (id.includes('carbon-low')) return 5;
  if (id.includes('sonnet') && id.includes('low')) return 6;
  if (id.includes('flash')) return 7;
  if (id.includes('hydrogen-low')) return 8;
  if (id.includes('low')) return 10;
  if (id.includes('medium')) return 20;
  return 30;
}

export async function listAvailableFastModels() {
  const ep = await resolveLsEndpoint();
  if (!ep) {
    const diskCached = readJsonSafe(MODELS_CACHE_PATH, null);
    return Array.isArray(diskCached?.models) ? diskCached.models : [];
  }
  const epKey = `${ep.port}:${ep.csrf}`;
  if (cachedModels.key === epKey && Date.now() - cachedModels.fetchedAt < 5 * 60 * 1000 && cachedModels.models.length > 0) {
    return cachedModels.models;
  }

  const byEnum = new Map();

  // 1. Query GetAvailableModels first — exposes ultra-fast Gemini 3.5/3.1 Flash Lite (~0.8s latency!)
  try {
    const availRes = await callLsRpc('GetAvailableModels', {}, 4000);
    const modelsMap = availRes?.response?.models || availRes?.models || {};
    for (const [modelId, info] of Object.entries(modelsMap)) {
      if (!info || !info.model) continue;
      if (modelId.includes('image') || modelId.startsWith('tab_') || modelId.includes('orchestrator')) continue;
      byEnum.set(info.model, {
        label: info.displayName ? `${info.displayName} (${modelId})` : modelId,
        modelId,
        enumModel: info.model,
      });
    }
  } catch {}

  // 2. Merge GetCascadeModelConfigData as fallback
  try {
    const res = await callLsRpc('GetCascadeModelConfigData', {}, 4000);
    const rawList = res?.clientModelConfigs || res?.userStatus?.cascadeModelConfigData?.clientModelConfigs || [];
    for (const cfg of rawList) {
      const enumModel = cfg?.modelOrAlias?.model || cfg?.modelOrAlias?.alias || '';
      if (!enumModel || byEnum.has(enumModel)) continue;
      const modelId = cfg?.modelId || '';
      if (modelId.includes('orchestrator')) continue;
      byEnum.set(enumModel, {
        label: cfg?.label || modelId || 'Unknown Model',
        modelId,
        enumModel,
      });
    }
  } catch {}

  const models = Array.from(byEnum.values()).sort(
    (a, b) => scoreModelForFastPrediction(a) - scoreModelForFastPrediction(b)
  );

  if (models.length > 0) {
    cachedModels = { key: epKey, fetchedAt: Date.now(), models };
    writeJsonAtomic(MODELS_CACHE_PATH, { updatedAt: Date.now(), models }, 0o600);
    // Seamlessly upgrade any legacy volatile MODEL_PLACEHOLDER_* setting on disk to stable modelId
    try {
      const rawSaved = readJsonSafe(SETTINGS_PATH, null);
      if (rawSaved?.antigravityModel && String(rawSaved.antigravityModel).startsWith('MODEL_')) {
        const hit = models.find((m) => m.enumModel === rawSaved.antigravityModel && m.modelId);
        if (hit) {
          updateSettings({ antigravityModel: hit.modelId });
        }
      }
    } catch {}
    return models;
  }

  const diskCached = readJsonSafe(MODELS_CACHE_PATH, null);
  return Array.isArray(diskCached?.models) ? diskCached.models : [];
}

export async function generateViaLanguageServer({ systemPrompt, prompt, preferredModel = 'auto' }) {
  const models = await listAvailableFastModels();
  const tryChain = [];

  if (preferredModel && preferredModel !== 'auto') {
    const exact = models.find(
      (m) => m.enumModel === preferredModel || m.modelId === preferredModel || m.label === preferredModel
    );
    if (exact) tryChain.push(exact);
  }
  for (const m of models.slice(0, 3)) {
    if (!tryChain.some((x) => x.enumModel === m.enumModel)) {
      tryChain.push(m);
    }
  }
  if (tryChain.length === 0) {
    tryChain.push({
      label: 'Gemini 3.5 Flash Lite',
      modelId: 'gemini-3.5-flash-lite',
      enumModel: 'MODEL_PLACEHOLDER_M198',
    });
  }

  let lastErr = null;
  for (let i = 0; i < Math.min(3, tryChain.length); i++) {
    const candidate = tryChain[i];
    const t0 = Date.now();
    try {
      const res = await callLsRpc(
        'GetModelResponse',
        {
          model: candidate.enumModel,
          systemPrompt,
          prompt,
        },
        i === 0 ? 7000 : 14000
      );
      const text = String(res?.response || '').trim();
      if (text) {
        return {
          text,
          modelUsed: candidate.label,
          latencyMs: Date.now() - t0,
        };
      }
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('GetModelResponse returned empty output');
}

export async function generateViaOpenAiCompatible({ baseUrl, apiKey, model, systemPrompt, prompt }) {
  const cleanBase = String(baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const endpoint = cleanBase.endsWith('/chat/completions') ? cleanBase : `${cleanBase}/chat/completions`;
  const urlObj = new URL(endpoint);
  const t0 = Date.now();

  const bodyText = JSON.stringify({
    model: model || 'gpt-4.1-mini',
    temperature: 0.5,
    max_tokens: 90,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: prompt },
    ],
  });

  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const res = await new Promise((resolve, reject) => {
    const mod = urlObj.protocol === 'https:' ? https : http;
    const req = mod.request(
      {
        hostname: urlObj.hostname,
        port: urlObj.port || (urlObj.protocol === 'https:' ? 443 : 80),
        path: urlObj.pathname + urlObj.search,
        method: 'POST',
        headers: {
          ...headers,
          'Content-Length': Buffer.byteLength(bodyText),
        },
      },
      (resp) => {
        let raw = '';
        resp.setEncoding('utf8');
        resp.on('data', (c) => {
          raw += c;
        });
        resp.on('end', () => {
          if (resp.statusCode >= 200 && resp.statusCode < 300) {
            try {
              resolve(JSON.parse(raw));
            } catch (e) {
              reject(e);
            }
          } else {
            reject(new Error(`Custom API HTTP ${resp.statusCode}: ${raw.slice(0, 180)}`));
          }
        });
      }
    );
    req.on('error', reject);
    req.setTimeout(12000, () => req.destroy(new Error('Custom API request timeout')));
    req.end(bodyText);
  });

  const text = String(res?.choices?.[0]?.message?.content || '').trim();
  return {
    text,
    modelUsed: model || 'Custom API',
    latencyMs: Date.now() - t0,
  };
}
