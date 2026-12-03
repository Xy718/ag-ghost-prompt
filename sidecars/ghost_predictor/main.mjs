/**
 * AG Ghost Prompt - Native Sidecar Aux Pane & Background Profile Warmer
 * Shares the unified Studio UI with ui://ag-ghost-prompt/panel.html.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SidecarApp } from 'sidecar_sdk';
import { listAvailableFastModels } from '../../core/ls-client.mjs';
import {
  DEFAULT_PREDICTOR_SYSTEM_TEMPLATE,
  generatePredictionForConversation,
} from '../../core/predictor.mjs';
import {
  getSettings,
  getStats,
  isEffectiveEnabled,
  updateSettings,
} from '../../core/state-store.mjs';
import {
  DEFAULT_PROFILER_SYSTEM_TEMPLATE,
  buildProfilerPrompts,
  buildUserStyleProfile,
  enrichStyleProfileWithAI,
  shouldRefreshAiPersona,
} from '../../core/style-profiler.mjs';
import { inspectBridgeHealth } from '../../mcp/server.mjs';
import {
  buildSharedControllerScript,
  buildStudioBodyHtml,
  buildStudioStyles,
} from '../../mcp/studio-template.mjs';

const app = new SidecarApp();

function recordBridgeHealth() {
  const health = inspectBridgeHealth();
  const dataDir = process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR;
  if (dataDir) {
    try {
      mkdirSync(dataDir, { recursive: true });
      writeFileSync(join(dataDir, 'bridge-health.json'), JSON.stringify(health, null, 2));
    } catch {}
  }
  return health;
}

async function getSnapshot({ forceProfile = false } = {}) {
  let profile = buildUserStyleProfile({ force: forceProfile });
  if (forceProfile || shouldRefreshAiPersona(profile)) {
    profile = await enrichStyleProfileWithAI({ force: forceProfile });
  }
  const settings = getSettings();
  const stats = getStats();
  const bridge = recordBridgeHealth();
  let models = [];
  try {
    models = await listAvailableFastModels();
  } catch {}
  const { userPrompt: profilerInputPreview } = buildProfilerPrompts({
    base: profile,
    stats,
    settings,
    customTemplate: settings.customPrompts?.profilerSystem || '',
  });
  return {
    effectiveEnabled: isEffectiveEnabled(),
    settings,
    profile,
    stats,
    bridge,
    models,
    promptMeta: {
      defaultPredictorSystem: DEFAULT_PREDICTOR_SYSTEM_TEMPLATE,
      defaultProfilerSystem: DEFAULT_PROFILER_SYSTEM_TEMPLATE,
      profilerInputPreview,
    },
  };
}

const INDEX_HTML = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Ghost Prompt</title>
<script src="/preload.js"></script>
<style>${buildStudioStyles()}</style>
</head>
<body>
${buildStudioBodyHtml()}
<script>
  const token = new URLSearchParams(location.search).get('token') || '';
  function detectTheme() {
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--background').trim();
    if (bg.startsWith('#')) {
      const hex = bg.slice(1);
      const full = hex.length === 3 ? hex.split('').map(c => c + c).join('') : hex;
      const r = parseInt(full.slice(0, 2), 16), g = parseInt(full.slice(2, 4), 16), b = parseInt(full.slice(4, 6), 16);
      if (!Number.isNaN(r)) {
        document.documentElement.dataset.theme = (0.299 * r + 0.587 * g + 0.114 * b) < 128 ? 'dark' : 'light';
      }
    }
  }
  window.addEventListener('message', (e) => {
    if (e.data?.type === 'theme-change') setTimeout(detectTheme, 20);
  });
  if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    document.documentElement.dataset.theme = 'dark';
  }
  setTimeout(detectTheme, 50);

  async function apiGet(path) {
    const sep = path.includes('?') ? '&' : '?';
    const r = await fetch(path + sep + 'token=' + encodeURIComponent(token));
    return r.json();
  }
  async function apiPost(path, body) {
    const r = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-sidecar-token': token },
      body: JSON.stringify(body || {}),
    });
    return r.json();
  }

  const attachUI = (${buildSharedControllerScript().toString()});
  attachUI({
    getSnapshot: () => apiGet('/api/snapshot'),
    updateSettings: (patch) => apiPost('/api/settings', { patch }),
    refreshProfile: () => apiPost('/api/refresh-profile', {}),
    runDemoPredict: () => apiPost('/api/demo-predict', {}),
  });
</script>
</body>
</html>`;

app.page('/', () => INDEX_HTML);

app.api('/api/snapshot', async () => getSnapshot(), 'GET');

app.api('/api/settings', async (data) => {
  updateSettings(data?.patch || {});
  return getSnapshot();
}, 'POST');

app.api('/api/refresh-profile', async () => {
  return getSnapshot({ forceProfile: true });
}, 'POST');

app.api('/api/demo-predict', async () => {
  const res = await generatePredictionForConversation({
    conversationId: 'sandbox-preview-00000000',
    force: true,
    skipDelay: true,
    mockTurnContext: {
      lastStepIndex: Math.floor(Date.now() / 1000),
      recentUserMessages: ['帮我把输入框智能预测插件做好并接入本地环境'],
      latestAssistantReply:
        '已完成 Ghost Prompt 核心预测模块与 Lexical 输入框实装桥接开发，全部单元测试已通过。需要我现在为你挂载壳层桥并验证实际输入框效果吗？',
      asksChoiceOrConfirm: true,
    },
  });
  const snapshot = await getSnapshot();
  return {
    ok: res.ok,
    suggestion: res.prediction?.suggestion || '',
    modelUsed: res.prediction?.modelUsed || '',
    latencyMs: res.prediction?.latencyMs || 0,
    snapshot,
  };
}, 'POST');

// Warm style profile at startup and inspect bridge health periodically
try {
  buildUserStyleProfile({ force: false });
  recordBridgeHealth();
} catch {}
setInterval(recordBridgeHealth, 60_000).unref();

app.run();
