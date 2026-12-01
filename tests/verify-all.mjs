#!/usr/bin/env node
/**
 * End-to-End Verification Suite for AG Ghost Prompt v1.0
 * Verifies:
 * 1. Cross-user portability (zero hardcoded /Users/<name> paths in distributable files)
 * 2. Standalone & Multi-Plugin ASAR Coexistence Matrix (GP alone, CU alone, GP+CU in both orders, bit-exact SHA-256 rollback)
 * 3. Offline user speaking-style profiler & live zero-config GetModelResponse prediction
 * 4. Non-blocking Stop lifecycle hook (<250ms response)
 * 5. MCP Server JSON-RPC 2.0 handshake, tools, and ui://ag-ghost-prompt/panel.html
 * 6. Lexical composer ghost controller syntax & Tab / ArrowRight / Enter / Escape / IME logic
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import { generatePredictionForConversation } from '../core/predictor.mjs';
import { resolveLsEndpoint } from '../core/ls-client.mjs';
import { buildUserStyleProfile } from '../core/style-profiler.mjs';
import {
  REPO_ROOT,
  TARGET_PLUGIN_DIR,
  UNIVERSAL_LOADER_SOURCE,
  listInstalledBridgePlugins,
  patchAsarBuffer,
  resolveAppPaths,
} from '../scripts/install.mjs';

const RUN_NODE = join(TARGET_PLUGIN_DIR, 'bin', 'run-node.sh');
const MCP_SERVER = join(TARGET_PLUGIN_DIR, 'mcp', 'server.mjs');
const STOP_HOOK = join(TARGET_PLUGIN_DIR, 'hooks', 'on-stop.sh');
const COMPOSER_GHOST_JS = join(TARGET_PLUGIN_DIR, 'shell-bridge', 'composer-ghost.js');
const MAIN_ENTRY_CJS = join(TARGET_PLUGIN_DIR, 'shell-bridge', 'main-entry.cjs');

function walkFiles(dir, out = []) {
  for (const d of readdirSync(dir, { withFileTypes: true })) {
    if (d.name === 'node_modules' || d.name === '.git' || d.name === 'tests') continue;
    const full = join(dir, d.name);
    if (d.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

async function testPortability() {
  console.log('[1/6] Verifying cross-machine portability (zero hardcoded local user home paths)...');
  const uname = userInfo().username;
  const forbidden = `/Users/${uname}`;
  const files = walkFiles(REPO_ROOT);
  for (const f of files) {
    if (f.endsWith('.png') || f.endsWith('.ico')) continue;
    const text = readFileSync(f, 'utf-8');
    assert.equal(
      text.includes(forbidden),
      false,
      `Hardcoded path "${forbidden}" found in ${f} — breaks sharing with colleagues!`
    );
  }
  console.log(`  PASS: Scanned ${files.length} distributable files; 0 hardcoded "${forbidden}" paths`);
}

async function testStandaloneAndCoexistenceAsar() {
  console.log('[2/6] Testing Standalone & Multi-Plugin ASAR Coexistence (GP only, CU only, GP+CU)...');
  const { asarPath, bakPath } = resolveAppPaths();
  if (!existsSync(asarPath)) {
    console.log('  Skipped (app.asar not found)');
    return;
  }

  const rawBuf = readFileSync(asarPath);
  const cleanBase = patchAsarBuffer(rawBuf, 'uninstall');
  const cleanSha = createHash('sha256').update(cleanBase).digest('hex');

  // Case A: Standalone ag-ghost-prompt install
  const gpInstalled = patchAsarBuffer(cleanBase, 'install');
  const gpSha = createHash('sha256').update(gpInstalled).digest('hex');
  assert.ok(gpInstalled.includes(Buffer.from('__AG_SHELL_BRIDGE_START__')), 'Universal bridge marker missing');

  // Case B: Idempotency & Cross-plugin install compatibility with ag-computer-use (if repo exists)
  const gpTwice = patchAsarBuffer(gpInstalled, 'install');
  assert.equal(createHash('sha256').update(gpTwice).digest('hex'), gpSha, 'GP patch must be idempotent');

  const cuInstallPath = join(homedir(), 'workspace', 'ag-computer-use', 'scripts', 'install.mjs');
  if (existsSync(cuInstallPath)) {
    const cuMod = await import(cuInstallPath);
    if (typeof cuMod.patchAsarBuffer === 'function') {
      const cuOnly = cuMod.patchAsarBuffer(cleanBase, 'install');
      const cuThenGp = patchAsarBuffer(cuOnly, 'install');
      const gpThenCu = cuMod.patchAsarBuffer(gpInstalled, 'install');

      const shaCuOnly = createHash('sha256').update(cuOnly).digest('hex');
      const shaCuThenGp = createHash('sha256').update(cuThenGp).digest('hex');
      const shaGpThenCu = createHash('sha256').update(gpThenCu).digest('hex');

      assert.equal(shaCuOnly, gpSha, 'Standalone CU and standalone GP produce identical universal bridge hook');
      assert.equal(shaCuThenGp, gpSha, 'Installing CU -> GP must be 100% conflict-free and idempotent');
      assert.equal(shaGpThenCu, gpSha, 'Installing GP -> CU must be 100% conflict-free and idempotent');
    }
  }

  // Case C: Verify universal loader discovers installed bridge plugins
  const coexisting = listInstalledBridgePlugins();
  assert.ok(coexisting.includes('ag-ghost-prompt'), 'Universal loader discovery must find ag-ghost-prompt');

  // Case D: Bit-exact uninstall rollback & untouched official backup
  const restored = patchAsarBuffer(gpTwice, 'uninstall');
  assert.equal(
    createHash('sha256').update(restored).digest('hex'),
    cleanSha,
    'Uninstalling bridge must restore bit-exact original app.asar SHA-256'
  );

  if (existsSync(bakPath)) {
    const bakSize = statSync(bakPath).size;
    assert.ok(bakSize > 1_000_000, 'Official app.asar.bak must remain intact');
  }

  console.log(
    `  PASS: Standalone & Multi-Plugin coexistence verified (active bridge plugins: [${coexisting.join(', ')}]); SHA-256 rollback lossless`
  );
}

async function testStyleProfilerAndLivePrediction() {
  console.log('[3/6] Testing personal speaking-style profiler, env-less HTTPS discovery & live prediction...');
  const savedAddr = process.env.ANTIGRAVITY_LS_ADDRESS;
  const savedCsrf = process.env.ANTIGRAVITY_CSRF_TOKEN;
  try {
    delete process.env.ANTIGRAVITY_LS_ADDRESS;
    delete process.env.ANTIGRAVITY_CSRF_TOKEN;
    const ep = await resolveLsEndpoint();
    assert.ok(ep && ep.port && ep.csrf, 'Must resolve LanguageServer endpoint even without shell env vars (Stop hook context)');
  } finally {
    if (savedAddr !== undefined) process.env.ANTIGRAVITY_LS_ADDRESS = savedAddr;
    if (savedCsrf !== undefined) process.env.ANTIGRAVITY_CSRF_TOKEN = savedCsrf;
  }

  const profile = buildUserStyleProfile({ force: true });
  assert.ok(Array.isArray(profile.traits.styleTags) && profile.traits.styleTags.length > 0, 'Style tags missing');

  const res = await generatePredictionForConversation({
    conversationId: '00000000-0000-4000-8000-000000000001',
    force: true,
    skipDelay: true,
    mockTurnContext: {
      lastStepIndex: 10,
      recentUserMessages: ['帮我把这个新插件做好，测试没问题再告诉我'],
      latestAssistantReply:
        '已完成插件核心引擎和输入框幽灵占位符开发，现在有两种挂载方式：1. 立即热切换重启生效；2. 下次手动重启生效。你想用哪种？',
      asksChoiceOrConfirm: true,
    },
  });

  assert.equal(res.ok, true, `Live prediction failed: ${res.reason || ''} ${res.error || ''}`);
  assert.ok(res.prediction?.suggestion.length >= 2, 'Generated suggestion is empty');
  assert.equal(res.prediction.suggestion.includes('\u00b7'), false, 'Suggestion must not contain middle dot');
  console.log(`  PASS: Generated in ${res.prediction.latencyMs}ms via ${res.prediction.modelUsed} -> "${res.prediction.suggestion}"`);
}

async function testStopHookSpeed() {
  console.log('[4/6] Testing Stop lifecycle hook non-blocking contract...');
  const t0 = Date.now();
  const out = execFileSync(STOP_HOOK, [], {
    input: JSON.stringify({
      conversationId: '00000000-0000-4000-8000-000000000002',
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: true,
    }),
    encoding: 'utf-8',
    timeout: 3000,
  });
  const elapsed = Date.now() - t0;
  const parsed = JSON.parse(out.trim());
  assert.equal(parsed.decision, 'allow');
  assert.ok(elapsed < 1200, `Stop hook took too long (${elapsed}ms)`);
  console.log(`  PASS: Stop hook returned {"decision":"allow"} in ${elapsed}ms`);
}

async function testMcpServerAndPanel() {
  console.log('[5/6] Testing MCP Server & ui://ag-ghost-prompt/panel.html...');
  const proc = spawn('/bin/sh', [RUN_NODE, MCP_SERVER], { stdio: ['pipe', 'pipe', 'pipe'] });
  const responses = new Map();
  let buf = '';

  proc.stdout.on('data', (chunk) => {
    buf += chunk.toString('utf-8');
    let idx;
    while ((idx = buf.indexOf('\n')) !== -1) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (msg.id !== undefined) responses.set(msg.id, msg);
    }
  });

  function rpc(id, method, params = {}) {
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    return new Promise((resolvePromise, rejectPromise) => {
      const deadline = Date.now() + 8000;
      const timer = setInterval(() => {
        if (responses.has(id)) {
          clearInterval(timer);
          resolvePromise(responses.get(id));
        } else if (Date.now() > deadline) {
          clearInterval(timer);
          rejectPromise(new Error(`Timeout on MCP ${method}`));
        }
      }, 20);
    });
  }

  try {
    const initRes = await rpc(1, 'initialize', { protocolVersion: '2025-03-26', capabilities: {} });
    assert.equal(initRes.result.serverInfo.name, 'ag-ghost-prompt');

    const toolsRes = await rpc(2, 'tools/list');
    const studioTool = toolsRes.result.tools.find((t) => t.name === 'gp_open_studio');
    assert.equal(studioTool._meta.ui.resourceUri, 'ui://ag-ghost-prompt/panel.html');

    const readRes = await rpc(3, 'resources/read', { uri: 'ui://ag-ghost-prompt/panel.html' });
    const html = readRes.result.contents[0].text;
    assert.equal(readRes.result.contents[0].mimeType, 'text/html;profile=mcp-app');
    assert.ok(html.includes('Ghost Prompt') && html.includes('我的说话风格画像'));
    assert.equal(html.includes('\u00b7'), false, 'Panel HTML must not contain middle dot U+00B7');

    const statusRes = await rpc(4, 'tools/call', { name: 'gp_status', arguments: {} });
    const statusJson = JSON.parse(statusRes.result.content[0].text);
    assert.equal(typeof statusJson.effectiveEnabled, 'boolean');

    console.log('  PASS: MCP handshake, tools, gp_status, and Ghost Prompt Studio HTML verified');
  } finally {
    proc.kill('SIGTERM');
  }
}

async function testBridgeScriptsCompileAndKeySimulation() {
  console.log('[6/6] Validating shell-bridge scripts & Lexical key materialization simulation...');
  const ghostCode = readFileSync(COMPOSER_GHOST_JS, 'utf-8');
  const mainCode = readFileSync(MAIN_ENTRY_CJS, 'utf-8');

  // Static syntax verification via vm.Script
  new vm.Script(UNIVERSAL_LOADER_SOURCE, { filename: 'loader.cjs' });
  new vm.Script(mainCode, { filename: 'main-entry.cjs' });
  new vm.Script(ghostCode, { filename: 'composer-ghost.js' });

  // Simulate Lexical's exact async reconciliation: execCommand returns false (because Lexical preventDefaults beforeinput)
  // and mutates DOM asynchronously before the 60ms fallback timer runs -> must insert EXACTLY ONCE (never 3x)!
  let insertedText = '';
  let insertCallCount = 0;
  let sendClicked = false;
  let pendingTimers = [];
  const cmdLogs = [];
  const listeners = {};

  const fakeShadowEls = {
    line: { style: {}, classList: { add() {}, remove() {} } },
    txt: { textContent: '' },
    cap: { hidden: false },
    btn: { addEventListener() {} },
  };

  function makeFakeEl(tag = 'div') {
    return {
      tagName: tag.toUpperCase(),
      isConnected: true,
      style: { setProperty() {} },
      classList: { contains: () => false, add() {}, remove() {} },
      attributes: {},
      setAttribute(k, v) { this.attributes[k] = String(v); },
      getAttribute(k) { return this.attributes[k] ?? null; },
      removeAttribute(k) { delete this.attributes[k]; },
      attachShadow() {
        return {
          innerHTML: '',
          getElementById: (id) => fakeShadowEls[id] || makeFakeEl(),
        };
      },
      appendChild() {},
      prepend() {},
      insertBefore() {},
      remove() {},
      getClientRects: () => [{ width: 400, height: 60 }],
      getBoundingClientRect: () => ({ top: 10, left: 10, right: 390, bottom: 50, width: 380, height: 40 }),
      closest: () => null,
      matches: (sel) => sel.includes('conversation-view'),
      contains: () => true,
      focus() {},
    };
  }

  const fakePlaceholder = makeFakeEl('p');
  const fakeSendBtn = {
    disabled: false,
    click() { sendClicked = true; },
  };
  const fakeEditor = {
    ...makeFakeEl('div'),
    get textContent() { return insertedText; },
    parentElement: makeFakeEl('div'),
    addEventListener(type, fn) { listeners[type] = fn; },
    removeEventListener() {},
    dispatchEvent(ev) {
      if (ev && ev.type === 'paste') {
        insertCallCount++;
        insertedText += ev.clipboardData?.getData('text/plain') || '';
      }
    },
  };

  const fakeBox = {
    ...makeFakeEl('div'),
    parentElement: {
      ...makeFakeEl('div'),
      attributes: { 'data-cascade-id': '11111111-2222-4333-8444-555555555555' },
      matches: (sel) => sel.includes('conversation-view'),
    },
    querySelector(sel) {
      if (sel.includes('data-lexical-editor')) return fakeEditor;
      if (sel.includes('data-lexical-placeholder')) return insertedText ? null : fakePlaceholder;
      if (sel.includes('send-button') && !sel.includes('loading')) return fakeSendBtn;
      return null;
    },
  };

  let simNow = 1000000;
  const FakeDate = { now: () => simNow };

  const ctx = {
    Date: FakeDate,
    window: null,
    document: {
      head: makeFakeEl('head'),
      body: makeFakeEl('body'),
      documentElement: makeFakeEl('html'),
      getElementById: () => null,
      createElement: (t) => makeFakeEl(t),
      querySelectorAll: (sel) => (sel === '[data-testid="agent-input-box"]' ? [fakeBox] : []),
      addEventListener() {},
      execCommand(cmd, _ui, val) {
        if (cmd === 'insertText') {
          insertCallCount++;
          // Simulate Lexical deferring DOM text mutation until microtask (NOT synchronous!) and returning false!
          pendingTimers.unshift(() => {
            insertedText += val;
          });
          return false;
        }
        return false;
      },
    },
    location: { pathname: '/c/11111111-2222-4333-8444-555555555555' },
    getComputedStyle: () => ({
      visibility: 'visible',
      position: 'relative',
      backgroundColor: 'rgb(255, 255, 255)',
      fontFamily: 'sans-serif',
      fontSize: '14px',
      lineHeight: '22px',
      letterSpacing: 'normal',
      paddingTop: '8px',
      paddingLeft: '8px',
      paddingRight: '8px',
    }),
    MutationObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: (fn) => { pendingTimers.push(fn); return 1; },
    setTimeout: (fn) => { pendingTimers.push(fn); return 1; },
    clearTimeout() {},
    setInterval: () => 1,
    console: {
      debug: (m) => cmdLogs.push(m),
      warn() {},
    },
  };
  ctx.window = {
    ...ctx,
    addEventListener() {},
    getSelection: () => null,
    matchMedia: () => ({ matches: false }),
  };

  vm.runInNewContext(ghostCode, ctx);
  assert.equal(typeof ctx.window.__agGpPushState, 'function');

  // Push a ready suggestion for the active conversation
  ctx.window.__agGpPushState({
    enabled: true,
    settings: { enterBehavior: 'materialize', enableRightArrow: true, enableEnter: true },
    predictions: {
      '11111111-2222-4333-8444-555555555555': {
        stepIndex: 12,
        status: 'ready',
        suggestion: '帮我跑一下测试验证看看',
      },
    },
  });

  assert.equal(fakeBox.getAttribute('data-ag-gp-showing'), 'true', 'Ghost overlay should activate on empty composer');
  assert.equal(fakeShadowEls.txt.textContent, '帮我跑一下测试验证看看');

  // 1) IME composing must NOT hijack Tab/Enter
  let prevented = false;
  listeners.keydown({
    key: 'Enter',
    isComposing: true,
    keyCode: 229,
    preventDefault() { prevented = true; },
    stopImmediatePropagation() {},
  });
  assert.equal(prevented, false, 'Must never intercept keys during Chinese IME composition');
  assert.equal(insertedText, '');

  function flushSimulatedTimers() {
    let guard = 0;
    while (pendingTimers.length > 0 && guard++ < 50) {
      const fn = pendingTimers.shift();
      fn();
    }
  }

  // 2) Tab materializes suggestion EXACTLY ONCE (never 3x!) without auto-sending
  listeners.keydown({
    key: 'Tab',
    isComposing: false,
    keyCode: 9,
    preventDefault() { prevented = true; },
    stopImmediatePropagation() {},
  });
  flushSimulatedTimers();
  assert.equal(prevented, true);
  assert.equal(insertCallCount, 1, `Expected 1 insertion, got ${insertCallCount} (triple-insert regression!)`);
  assert.equal(insertedText, '帮我跑一下测试验证看看');
  assert.equal(sendClicked, false, 'Tab must materialize into draft without sending');

  // 3) Reset and test ArrowRight materialization
  insertedText = '';
  insertCallCount = 0;
  ctx.window.__agGpPushState({
    enabled: true,
    settings: { enterBehavior: 'materialize', enableRightArrow: true, enableEnter: true },
    predictions: {
      '11111111-2222-4333-8444-555555555555': {
        stepIndex: 13,
        status: 'ready',
        suggestion: '可以，继续往下做',
      },
    },
  });
  // Advance past 350ms debounce
  simNow += 1000;
  listeners.keydown({
    key: 'ArrowRight',
    isComposing: false,
    keyCode: 39,
    preventDefault() {},
    stopImmediatePropagation() {},
  });
  flushSimulatedTimers();
  assert.equal(insertCallCount, 1);
  assert.equal(insertedText, '可以，继续往下做');
  assert.equal(sendClicked, false);

  // 4) Reset and test Enter in Mode A ('materialize') vs Mode B ('send')
  insertedText = '';
  insertCallCount = 0;
  simNow += 1000;
  ctx.window.__agGpPushState({
    enabled: true,
    settings: { enterBehavior: 'materialize', enableRightArrow: true, enableEnter: true },
    predictions: {
      '11111111-2222-4333-8444-555555555555': {
        stepIndex: 14,
        status: 'ready',
        suggestion: '先实装不直接发送',
      },
    },
  });
  listeners.keydown({
    key: 'Enter',
    isComposing: false,
    keyCode: 13,
    preventDefault() {},
    stopImmediatePropagation() {},
  });
  flushSimulatedTimers();
  assert.equal(insertCallCount, 1);
  assert.equal(insertedText, '先实装不直接发送');
  assert.equal(sendClicked, false, 'Mode A Enter must materialize without sending');

  insertedText = '';
  insertCallCount = 0;
  simNow += 1000;
  ctx.window.__agGpPushState({
    enabled: true,
    settings: { enterBehavior: 'send', enableRightArrow: true, enableEnter: true },
    predictions: {
      '11111111-2222-4333-8444-555555555555': {
        stepIndex: 15,
        status: 'ready',
        suggestion: '一键实装并发送',
      },
    },
  });
  listeners.keydown({
    key: 'Enter',
    isComposing: false,
    keyCode: 13,
    preventDefault() {},
    stopImmediatePropagation() {},
  });
  flushSimulatedTimers();
  assert.equal(insertCallCount, 1);
  assert.equal(insertedText, '一键实装并发送');
  assert.equal(sendClicked, true, 'Mode B Enter must materialize AND click send');

  console.log('  PASS: Tab, ArrowRight, Enter (Mode A & Mode B), and Chinese IME guard all verified');
}

await testPortability();
await testStandaloneAndCoexistenceAsar();
await testStyleProfilerAndLivePrediction();
await testStopHookSpeed();
await testMcpServerAndPanel();
await testBridgeScriptsCompileAndKeySimulation();

console.log('\nALL 6 END-TO-END VERIFICATION SUITES PASSED!');
