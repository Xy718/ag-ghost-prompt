'use strict';
/**
 * AG Ghost Prompt - Thin Shell Bridge (Electron Main Process Hook)
 * Loaded dynamically by ~/.gemini/config/shell-bridge/loader.cjs (or standalone 1-line require).
 * Automatically attaches to Antigravity 2.x Hub WebContentsViews (127.0.0.1:<lsPort>)
 * and legacy workbench windows, pushing real-time Composer Predictions.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

if (global.__AG_GP_SHELL_BRIDGE_LOADED__) {
  module.exports = {};
} else {
  global.__AG_GP_SHELL_BRIDGE_LOADED__ = true;
  bootGhostPromptBridge();
}

function bootGhostPromptBridge() {

const PLUGIN_NAME = 'ag-ghost-prompt';
const HOME = os.homedir();
const PLUGIN_DIR = path.join(HOME, '.gemini', 'config', 'plugins', PLUGIN_NAME);
const PLUGIN_MANIFEST = path.join(PLUGIN_DIR, 'plugin.json');
const USER_CONFIG = path.join(HOME, '.gemini', 'config', 'config.json');
const DATA_DIR = path.join(HOME, '.gemini', 'config', 'plugin-data', PLUGIN_NAME);
const BRAIN_DIR = path.join(HOME, '.gemini', 'antigravity', 'brain');
const PREDICTIONS_DIR = path.join(DATA_DIR, 'predictions');
const SETTINGS_PATH = path.join(DATA_DIR, 'settings.json');
const LS_ENDPOINT_PATH = path.join(DATA_DIR, 'ls-endpoint.json');
const GHOST_JS_PATH = path.join(__dirname, 'composer-ghost.js');
const NODE_RUNNER = path.join(PLUGIN_DIR, 'bin', 'run-node.sh');
const CLI_MJS = path.join(PLUGIN_DIR, 'core', 'cli.mjs');

const CMD_PREFIX = '__AG_GP_CMD__:';
const LOCAL_HUB_RE = /^https?:\/\/(?:127\.0\.0\.1|localhost|\[::1\])(?::\d+)?(?:\/|$)/i;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function ensureDirs() {
  try {
    fs.mkdirSync(PREDICTIONS_DIR, { recursive: true, mode: 0o700 });
  } catch {}
}

function readJsonSafe(p, fallback = null) {
  try {
    if (!fs.existsSync(p)) return fallback;
    return JSON.parse(fs.readFileSync(p, 'utf-8'));
  } catch {
    return fallback;
  }
}

function isPluginEnabled() {
  try {
    if (!fs.existsSync(PLUGIN_MANIFEST)) return false;
    const manifest = readJsonSafe(PLUGIN_MANIFEST, {});
    let defEnabled = manifest?.disabled !== true;
    const cfg = readJsonSafe(USER_CONFIG, null);
    const map = cfg?.plugins || cfg?.userSettings?.plugins || cfg?.customizations?.plugins;
    if (map && typeof map === 'object' && PLUGIN_NAME in map) {
      const entry = map[PLUGIN_NAME];
      if (typeof entry === 'boolean') return entry;
      if (entry && typeof entry.enabled === 'boolean') return entry.enabled;
      if (entry && typeof entry.disabled === 'boolean') return !entry.disabled;
    }
    return defEnabled;
  } catch {
    return true;
  }
}

function trySyncHostLsEndpoint() {
  try {
    const mainDir = require.main && require.main.filename ? path.dirname(require.main.filename) : '';
    if (!mainDir) return;
    const lsModPath = path.join(mainDir, 'languageServer.js');
    if (!fs.existsSync(lsModPath)) return;
    const lsMod = require(lsModPath);
    const port = typeof lsMod.getLsPort === 'function' ? Number(lsMod.getLsPort()) : 0;
    const csrf = typeof lsMod.getLsCsrfToken === 'function' ? String(lsMod.getLsCsrfToken() || '').trim() : '';
    const baseUrl = typeof lsMod.getLsBaseUrl === 'function' ? String(lsMod.getLsBaseUrl() || '').trim() : '';
    const protocol = baseUrl.startsWith('http://') ? 'http' : 'https';
    if (port > 0 && csrf) {
      ensureDirs();
      const payload = JSON.stringify({
        protocol,
        host: '127.0.0.1',
        port,
        csrf,
        updatedAt: Date.now(),
      });
      fs.writeFileSync(LS_ENDPOINT_PATH, payload, { mode: 0o600 });
    }
  } catch {}
}

function spawnCoreCli(args) {
  try {
    if (!fs.existsSync(NODE_RUNNER) || !fs.existsSync(CLI_MJS)) return;
    trySyncHostLsEndpoint();
    const child = spawn('/bin/sh', [NODE_RUNNER, CLI_MJS, ...args], {
      detached: true,
      stdio: 'ignore',
      env: process.env,
    });
    child.unref();
  } catch {}
}

function isTrustedSurfaceUrl(url) {
  if (typeof url !== 'string' || !url) return false;
  return LOCAL_HUB_RE.test(url) || url.startsWith('vscode-file://') || url.startsWith('file://');
}

function isEligibleWebContents(wc) {
  if (!wc || wc.isDestroyed()) return false;
  const wcType = typeof wc.getType === 'function' ? wc.getType() : '';
  if (wcType === 'webview' || wcType === 'devtools' || wcType === 'offscreen' || wcType === 'backgroundPage') {
    return false;
  }
  return isTrustedSurfaceUrl(wc.getURL());
}

function setupBridge() {
  let electron;
  try {
    electron = require('electron');
  } catch {
    return;
  }
  const { app, BrowserWindow, webContents } = electron;
  if (!app) return;

  ensureDirs();
  const trackedWcs = new Set();
  const watchedConvs = new Set();

  function buildPushPayload(extraConvId = '') {
    const hostEnabled = isPluginEnabled();
    const settings = readJsonSafe(SETTINGS_PATH, {
      enabled: true,
      enterBehavior: 'materialize',
      enableEnter: true,
    });

    if (extraConvId && UUID_RE.test(extraConvId)) {
      watchedConvs.add(extraConvId.toLowerCase());
    }

    const predictions = {};
    const contextReady = {};
    if (hostEnabled && settings.enabled !== false) {
      for (const cid of watchedConvs) {
        const p = readJsonSafe(path.join(PREDICTIONS_DIR, `${cid}.json`), null);
        if (p) predictions[cid] = p;
        try {
          const tf = path.join(BRAIN_DIR, cid, '.system_generated', 'logs', 'transcript.jsonl');
          contextReady[cid] = Boolean(p || (fs.existsSync(tf) && fs.statSync(tf).size > 0));
        } catch {
          contextReady[cid] = Boolean(p);
        }
      }
      // Also load up to 12 most recent prediction files so fresh tabs find them immediately
      try {
        const files = fs.readdirSync(PREDICTIONS_DIR).filter((f) => f.endsWith('.json')).slice(0, 16);
        for (const f of files) {
          const cid = f.slice(0, -5).toLowerCase();
          if (!predictions[cid]) {
            const p = readJsonSafe(path.join(PREDICTIONS_DIR, f), null);
            if (p) predictions[cid] = p;
          }
          if (predictions[cid]) contextReady[cid] = true;
        }
      } catch {}
    }

    return {
      enabled: Boolean(hostEnabled && settings.enabled !== false),
      settings,
      predictions,
      contextReady,
    };
  }

  function pushToWc(wc, payloadObj) {
    if (!isEligibleWebContents(wc)) return;
    const json = JSON.stringify(payloadObj || buildPushPayload());
    wc.executeJavaScript(`window.__agGpPushState && window.__agGpPushState(${json});`, true).catch(() => {});
  }

  let lastBroadcastJson = '';
  function broadcastAll(force = false) {
    if (trackedWcs.size === 0) return;
    const payload = buildPushPayload();
    const json = JSON.stringify(payload);
    if (!force && json === lastBroadcastJson) return;
    lastBroadcastJson = json;
    for (const wc of Array.from(trackedWcs)) {
      if (wc.isDestroyed()) {
        trackedWcs.delete(wc);
        continue;
      }
      pushToWc(wc, payload);
    }
  }

  function injectWc(wc) {
    if (!isEligibleWebContents(wc)) return;
    try {
      if (!fs.existsSync(GHOST_JS_PATH)) return;
      const script = fs.readFileSync(GHOST_JS_PATH, 'utf-8');
      wc.executeJavaScript(script, true)
        .then(() => pushToWc(wc, buildPushPayload()))
        .catch(() => {});
    } catch {}
  }

  function bindWebContents(wc) {
    if (!wc || wc.isDestroyed() || trackedWcs.has(wc)) return;
    const wcType = typeof wc.getType === 'function' ? wc.getType() : '';
    if (wcType === 'webview' || wcType === 'devtools' || wcType === 'offscreen') return;

    trackedWcs.add(wc);
    wc.on('destroyed', () => trackedWcs.delete(wc));
    wc.on('dom-ready', () => injectWc(wc));
    wc.on('did-finish-load', () => injectWc(wc));

    wc.on('console-message', (evOrLevel, maybeLevel, maybeMsg) => {
      if (!isEligibleWebContents(wc)) return;
      const raw =
        (evOrLevel && typeof evOrLevel.message === 'string' && evOrLevel.message) ||
        (typeof maybeMsg === 'string' && maybeMsg) ||
        (typeof maybeLevel === 'string' && maybeLevel) ||
        '';
      if (!raw.startsWith(CMD_PREFIX)) return;

      try {
        const msg = JSON.parse(raw.slice(CMD_PREFIX.length));
        const cid = typeof msg.conversationId === 'string' && UUID_RE.test(msg.conversationId)
          ? msg.conversationId.toLowerCase()
          : '';

        if (msg.cmd === 'sync' || msg.cmd === 'watch') {
          pushToWc(wc, buildPushPayload(cid));
        } else if (msg.cmd === 'turn_ended' && cid) {
          watchedConvs.add(cid);
          spawnCoreCli(['trigger', '--conversation', cid]);
        } else if (msg.cmd === 'regenerate' && cid) {
          watchedConvs.add(cid);
          spawnCoreCli(['trigger', '--conversation', cid, '--force', '--skip-delay']);
        } else if (msg.cmd === 'materialize' && cid) {
          spawnCoreCli([
            'materialize',
            '--conversation',
            cid,
            '--key',
            String(msg.key || 'Tab'),
          ]);
        } else if (msg.cmd === 'settle_send' && cid) {
          spawnCoreCli([
            'settle-send',
            '--conversation',
            cid,
            '--text',
            String(msg.text || ''),
            '--key',
            String(msg.key || ''),
          ]);
        } else if (msg.cmd === 'feedback' && cid) {
          spawnCoreCli([
            'feedback',
            '--conversation',
            cid,
            '--action',
            String(msg.action || 'accept'),
            '--key',
            String(msg.key || ''),
          ]);
        }
      } catch {}
    });

    if (isEligibleWebContents(wc)) {
      injectWc(wc);
    }
  }

  app.on('web-contents-created', (_event, wc) => bindWebContents(wc));
  app.on('browser-window-created', (_event, win) => {
    if (win && !win.isDestroyed() && win.webContents) bindWebContents(win.webContents);
  });

  app.whenReady().then(() => {
    trySyncHostLsEndpoint();
    const all = typeof webContents?.getAllWebContents === 'function'
      ? webContents.getAllWebContents()
      : BrowserWindow.getAllWindows().map((w) => !w.isDestroyed() && w.webContents).filter(Boolean);
    for (const wc of all) {
      bindWebContents(wc);
    }

    // Watch DATA_DIR & PREDICTIONS_DIR for sub-20ms instant push when predictions finish!
    let watchDebounce = null;
    const schedulePush = () => {
      clearTimeout(watchDebounce);
      watchDebounce = setTimeout(() => broadcastAll(false), 35);
    };
    try {
      fs.watch(DATA_DIR, schedulePush).unref?.();
      fs.watch(PREDICTIONS_DIR, schedulePush).unref?.();
    } catch {}

    let lastGhostMtime = 0;
    try {
      if (fs.existsSync(GHOST_JS_PATH)) lastGhostMtime = fs.statSync(GHOST_JS_PATH).mtimeMs;
    } catch {}

    setInterval(() => {
      trySyncHostLsEndpoint();
      try {
        if (fs.existsSync(GHOST_JS_PATH)) {
          const mt = fs.statSync(GHOST_JS_PATH).mtimeMs;
          if (lastGhostMtime > 0 && mt > lastGhostMtime) {
            lastGhostMtime = mt;
            for (const wc of Array.from(trackedWcs)) {
              if (!wc.isDestroyed()) injectWc(wc);
            }
          } else {
            lastGhostMtime = mt;
          }
        }
      } catch {}
      broadcastAll(false);
    }, 1200).unref();
  });
}

  try {
    setupBridge();
  } catch {}
}
