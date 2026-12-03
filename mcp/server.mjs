#!/usr/bin/env node
/**
 * AG Ghost Prompt - Zero-Dependency MCP Server + MCP App Studio Host
 * Exposes Ghost Prompt configuration, style profiling, and live prediction tools,
 * plus ui://ag-ghost-prompt/panel.html (aux_pane & global sidebar entrypoints).
 */
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listAvailableFastModels } from '../core/ls-client.mjs';
import {
  DEFAULT_PREDICTOR_SYSTEM_TEMPLATE,
  generatePredictionForConversation,
} from '../core/predictor.mjs';
import {
  getSettings,
  getStats,
  isEffectiveEnabled,
  updateSettings,
} from '../core/state-store.mjs';
import {
  DEFAULT_PROFILER_SYSTEM_TEMPLATE,
  buildProfilerPrompts,
  buildUserStyleProfile,
  enrichStyleProfileWithAI,
  shouldRefreshAiPersona,
} from '../core/style-profiler.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = resolve(__dirname, '..');
const PANEL_HTML_PATH = join(__dirname, 'panel.html');
const APP_URI = 'ui://ag-ghost-prompt/panel.html';

function detectAntigravityBundle() {
  const candidates = [
    '/Applications/Antigravity.app',
    join(homedir(), 'Applications', 'Antigravity.app'),
  ];
  for (const appPath of candidates) {
    const asar = join(appPath, 'Contents', 'Resources', 'app.asar');
    if (existsSync(asar)) {
      return {
        appPath,
        asarPath: asar,
        plistPath: join(appPath, 'Contents', 'Info.plist'),
      };
    }
  }
  return {
    appPath: '/Applications/Antigravity.app',
    asarPath: '/Applications/Antigravity.app/Contents/Resources/app.asar',
    plistPath: '/Applications/Antigravity.app/Contents/Info.plist',
  };
}

export function inspectBridgeHealth() {
  const { asarPath, plistPath } = detectAntigravityBundle();
  let appVersion = 'unknown';
  try {
    if (existsSync(plistPath)) {
      const xml = readFileSync(plistPath, 'utf-8');
      const m = xml.match(/<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/);
      if (m) appVersion = m[1].trim();
    }
  } catch {}

  let bridgeInstalled = false;
  try {
    if (existsSync(asarPath)) {
      const buf = readFileSync(asarPath);
      if (buf.length >= 16) {
        const u1 = buf.readUInt32LE(4);
        const u3 = buf.readUInt32LE(12);
        const dataOffset = 8 + u1;
        const header = JSON.parse(buf.subarray(16, 16 + u3).toString('utf-8'));
        const mainNode = header?.files?.dist?.files?.['main.js'];
        if (mainNode && mainNode.offset !== undefined && mainNode.size !== undefined) {
          const start = Math.max(dataOffset, dataOffset + Number(mainNode.offset) + Number(mainNode.size) - 4096);
          const end = Math.min(buf.length, dataOffset + Number(mainNode.offset) + Number(mainNode.size));
          const tail = buf.subarray(start, end).toString('utf-8');
          bridgeInstalled =
            tail.includes('__AG_SHELL_BRIDGE_START__') || tail.includes('__AG_GP_BRIDGE_START__');
        }
      }
    }
  } catch {}

  const loaderPath = join(homedir(), '.gemini', 'config', 'shell-bridge', 'loader.cjs');
  return {
    antigravity_version: appVersion,
    shell_bridge_installed: bridgeInstalled,
    universal_loader_present: existsSync(loaderPath),
    plugin_root: PLUGIN_ROOT,
  };
}

async function buildStudioSnapshot({ forceProfile = false } = {}) {
  let profile = buildUserStyleProfile({ force: forceProfile });
  if (forceProfile || shouldRefreshAiPersona(profile)) {
    profile = await enrichStyleProfileWithAI({ force: forceProfile });
  }
  const settings = getSettings();
  const stats = getStats();
  const bridge = inspectBridgeHealth();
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

const STUDIO_META = {
  ui: { resourceUri: APP_URI },
  'com.google.antigravity/ui': {
    entrypoints: [
      { type: 'aux_pane', title: 'Ghost Prompt' },
      { type: 'global', title: 'Ghost Prompt' },
    ],
  },
};

const APP_ONLY_META = {
  ui: { visibility: ['app'] },
};

const TOOLS = [
  {
    name: 'gp_open_studio',
    title: 'Ghost Prompt',
    description: '打开 Ghost Prompt 可视化配置工作台，管理反感行为与避坑清单、编辑系统提示词、体验按键实装沙盒或调整模型通道。',
    inputSchema: {
      type: 'object',
      properties: {},
    },
    _meta: STUDIO_META,
  },
  {
    name: 'gp_status',
    title: 'Check Ghost Prompt Status',
    description: '查看 Ghost Prompt 插件启用状态、壳层桥接健康度、反感行为规则统计与历史实装数据。',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'gp_refresh_style',
    title: 'Refresh Disliked Behaviors & Guardrails',
    description: '重新扫描本地历史会话纠偏原句与未采纳记录，提炼并补充用户不喜欢的行为与避坑规则。',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'gp_predict_now',
    title: 'Generate Follow-up Placeholder Suggestion',
    description: '立即为指定会话（或测试语境）结合反感行为避坑清单生成一条下一步建议 placeholder。',
    inputSchema: {
      type: 'object',
      properties: {
        conversation_id: {
          type: 'string',
          description: '目标会话 UUID（可选；省略时使用演示上下文试生成）',
        },
      },
    },
  },
  {
    name: 'gp_configure',
    title: 'Configure Ghost Prompt Settings',
    description: '修改 Ghost Prompt 配置（如切换 Enter 键是先实装草稿还是直接发送、调整延迟毫秒数或补充口吻备注）。',
    inputSchema: {
      type: 'object',
      properties: {
        enabled: { type: 'boolean' },
        triggerPolicy: { type: 'string', enum: ['smart', 'strict', 'always'] },
        contextHistoryCount: { type: 'number', description: '注入最近 X 轮上下文数量（默认 10，范围 1~30）' },
        enterBehavior: { type: 'string', enum: ['materialize', 'send'] },
        delayMs: { type: 'number' },
        customStyleNotes: { type: 'string' },
      },
    },
  },
  // App-only UI RPCs
  {
    name: 'gp_app_snapshot',
    description: 'App-only snapshot loader',
    inputSchema: { type: 'object', properties: {} },
    _meta: APP_ONLY_META,
  },
  {
    name: 'gp_app_update_settings',
    description: 'App-only settings updater',
    inputSchema: {
      type: 'object',
      properties: { patch: { type: 'object' } },
    },
    _meta: APP_ONLY_META,
  },
  {
    name: 'gp_app_refresh_profile',
    description: 'App-only profile refresher',
    inputSchema: { type: 'object', properties: {} },
    _meta: APP_ONLY_META,
  },
  {
    name: 'gp_app_demo_predict',
    description: 'App-only live sandbox prediction',
    inputSchema: { type: 'object', properties: {} },
    _meta: APP_ONLY_META,
  },
];

async function handleToolCall(name, args = {}) {
  if (name === 'gp_open_studio' || name === 'gp_app_snapshot') {
    const snap = await buildStudioSnapshot();
    return {
      content: [
        {
          type: 'text',
          text: `Ghost Prompt 工作台已就绪（已扫描 ${snap.profile?.scannedSessions ?? 0} 个会话，壳层桥状态: ${snap.bridge.shell_bridge_installed ? '已激活' : '待安装'}）。`,
        },
      ],
      structuredContent: snap,
    };
  }

  if (name === 'gp_status') {
    const snap = await buildStudioSnapshot();
    const rules = snap.settings.dislikeRules || [];
    const summary = {
      effectiveEnabled: snap.effectiveEnabled,
      bridge: snap.bridge,
      dislikeSummary: {
        scannedSessions: snap.profile.scannedSessions,
        correctionCount: snap.profile.correctionCount,
        activePredictorRules: rules.filter((r) => r.enabled !== false && r.category !== 'agent').length,
        activeAgentRules: rules.filter((r) => r.enabled !== false && r.category === 'agent').length,
      },
      settings: {
        triggerPolicy: snap.settings.triggerPolicy,
        contextHistoryCount: snap.settings.contextHistoryCount,
        enterBehavior: snap.settings.enterBehavior,
        delayMs: snap.settings.delayMs,
        provider: snap.settings.provider,
      },
      stats: {
        generatedCount: snap.stats.generatedCount,
        skippedCount: snap.stats.skippedCount,
        acceptedCount: snap.stats.acceptedCount,
        ignoredCount: snap.stats.ignoredCount,
        acceptedByKey: snap.stats.acceptedByKey,
        avgLatencyMs: snap.stats.avgLatencyMs,
      },
    };
    return {
      content: [{ type: 'text', text: JSON.stringify(summary, null, 2) }],
    };
  }

  if (name === 'gp_refresh_style' || name === 'gp_app_refresh_profile') {
    const snap = await buildStudioSnapshot({ forceProfile: true });
    const activeCount = (snap.settings.dislikeRules || []).filter((r) => r.enabled !== false).length;
    return {
      content: [
        {
          type: 'text',
          text: `已重新扫描 ${snap.profile.scannedSessions} 个会话中的纠偏与未采纳记录，当前共启用 ${activeCount} 条反感行为与避坑规则。`,
        },
      ],
      structuredContent: snap,
    };
  }

  if (name === 'gp_configure') {
    updateSettings(args);
    const snap = await buildStudioSnapshot();
    return {
      content: [{ type: 'text', text: `已更新 Ghost Prompt 配置：${JSON.stringify(snap.settings, null, 2)}` }],
      structuredContent: snap,
    };
  }

  if (name === 'gp_app_update_settings') {
    updateSettings(args?.patch || {});
    const snap = await buildStudioSnapshot();
    return {
      content: [{ type: 'text', text: 'ok' }],
      structuredContent: snap,
    };
  }

  if (name === 'gp_predict_now' || name === 'gp_app_demo_predict') {
    const convId = String(args?.conversation_id || '').trim();
    const res = await generatePredictionForConversation({
      conversationId: convId || 'sandbox-preview-00000000',
      force: true,
      skipDelay: true,
      mockTurnContext: convId
        ? null
        : {
            lastStepIndex: Math.floor(Date.now() / 1000),
            recentUserMessages: ['帮我把输入框智能预测插件做好并接入本地环境'],
            latestAssistantReply:
              '已完成 Ghost Prompt 核心预测模块与 Lexical 输入框实装桥接开发，全部单元测试已通过。需要我现在为你挂载壳层桥并验证实际输入框效果吗？',
            asksChoiceOrConfirm: true,
          },
    });
    const snap = await buildStudioSnapshot();
    const out = {
      ok: res.ok,
      suggestion: res.prediction?.suggestion || '',
      modelUsed: res.prediction?.modelUsed || '',
      latencyMs: res.prediction?.latencyMs || 0,
      snapshot: snap,
    };
    return {
      content: [{ type: 'text', text: JSON.stringify({ ok: out.ok, suggestion: out.suggestion, modelUsed: out.modelUsed, latencyMs: out.latencyMs }, null, 2) }],
      structuredContent: out,
    };
  }

  throw new Error(`Unknown tool: ${name}`);
}

// Stdio JSON-RPC 2.0 MCP Server loop (supports both newline-delimited JSON and Content-Length framing)
let useContentLength = false;
let rawBuffer = Buffer.alloc(0);

function sendRpc(msg) {
  const json = JSON.stringify(msg);
  if (useContentLength) {
    const byteLen = Buffer.byteLength(json, 'utf-8');
    process.stdout.write(`Content-Length: ${byteLen}\r\n\r\n${json}`);
  } else {
    process.stdout.write(`${json}\n`);
  }
}

async function dispatchRpc(req) {
  if (!req || typeof req !== 'object') return;
  const { id, method, params } = req;
  if (id === undefined || id === null) return; // Notification

  try {
    if (method === 'initialize') {
      sendRpc({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: params?.protocolVersion || '2024-11-05',
          capabilities: {
            tools: {},
            resources: {},
          },
          serverInfo: {
            name: 'ag-ghost-prompt',
            version: '1.0.0',
          },
        },
      });
      return;
    }

    if (method === 'ping') {
      sendRpc({ jsonrpc: '2.0', id, result: {} });
      return;
    }

    if (method === 'tools/list') {
      sendRpc({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
      return;
    }

    if (method === 'resources/list') {
      sendRpc({
        jsonrpc: '2.0',
        id,
        result: {
          resources: [
            {
              uri: APP_URI,
              name: 'Ghost Prompt Studio',
              mimeType: 'text/html;profile=mcp-app',
              _meta: { ui: { prefersBorder: false } },
            },
          ],
        },
      });
      return;
    }

    if (method === 'resources/read') {
      if (params?.uri !== APP_URI) {
        throw new Error(`Unknown resource URI: ${params?.uri}`);
      }
      const html = existsSync(PANEL_HTML_PATH)
        ? readFileSync(PANEL_HTML_PATH, 'utf-8')
        : '<!doctype html><html><body>Panel not built yet. Run npm run build.</body></html>';
      sendRpc({
        jsonrpc: '2.0',
        id,
        result: {
          contents: [
            {
              uri: APP_URI,
              mimeType: 'text/html;profile=mcp-app',
              text: html,
              _meta: { ui: { prefersBorder: false } },
            },
          ],
        },
      });
      return;
    }

    if (method === 'tools/call') {
      const result = await handleToolCall(params?.name, params?.arguments || {});
      sendRpc({ jsonrpc: '2.0', id, result });
      return;
    }

    sendRpc({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  } catch (err) {
    sendRpc({
      jsonrpc: '2.0',
      id,
      error: { code: -32000, message: err?.message || String(err) },
    });
  }
}

process.stdin.on('data', (chunk) => {
  rawBuffer = Buffer.concat([rawBuffer, chunk]);
  while (rawBuffer.length > 0) {
    const preview = rawBuffer.subarray(0, Math.min(rawBuffer.length, 64)).toString('utf-8');
    if (preview.startsWith('Content-Length:')) {
      useContentLength = true;
      const headerEnd = rawBuffer.indexOf('\r\n\r\n');
      if (headerEnd === -1) return;
      const headerStr = rawBuffer.subarray(0, headerEnd).toString('utf-8');
      const m = headerStr.match(/Content-Length:\s*(\d+)/i);
      if (!m) {
        rawBuffer = rawBuffer.subarray(headerEnd + 4);
        continue;
      }
      const len = Number(m[1]);
      const totalNeeded = headerEnd + 4 + len;
      if (rawBuffer.length < totalNeeded) return;
      const bodyStr = rawBuffer.subarray(headerEnd + 4, totalNeeded).toString('utf-8');
      rawBuffer = rawBuffer.subarray(totalNeeded);
      try {
        void dispatchRpc(JSON.parse(bodyStr));
      } catch {}
    } else {
      const nlIdx = rawBuffer.indexOf('\n');
      if (nlIdx === -1) return;
      const line = rawBuffer.subarray(0, nlIdx).toString('utf-8').trim();
      rawBuffer = rawBuffer.subarray(nlIdx + 1);
      if (!line) continue;
      try {
        void dispatchRpc(JSON.parse(line));
      } catch {}
    }
  }
});
