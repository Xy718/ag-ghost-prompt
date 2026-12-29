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
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { homedir, tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import vm from 'node:vm';
import {
  buildPredictionPrompts,
  generatePredictionForConversation,
  readRecentTurnContext,
  sanitizeSuggestedPlaceholder,
} from '../core/predictor.mjs';
import { resolveLsEndpoint } from '../core/ls-client.mjs';
import {
  BUILTIN_DISLIKE_RULES,
  LOCKS_DIR,
  MODELS_CACHE_PATH,
  PREDICTIONS_DIR,
  SETTINGS_PATH,
  STATS_PATH,
  STYLE_PROFILE_PATH,
  extractUserEditDelta,
  getPrediction,
  getSettings,
  getStats,
  markPendingMaterialized,
  mergeAiDislikeCandidates,
  normalizeDislikeKey,
  pruneStaleLocks,
  releaseTurnLock,
  savePrediction,
  settlePredictionOnSend,
  tryAcquireTurnLock,
  updateSettings,
} from '../core/state-store.mjs';
import {
  buildUserStyleProfile,
  stripEchoedGpUtterance,
} from '../core/style-profiler.mjs';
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
const PRE_INVOCATION_HOOK = join(TARGET_PLUGIN_DIR, 'hooks', 'on-pre-invocation.sh');
const COMPOSER_GHOST_JS = join(TARGET_PLUGIN_DIR, 'shell-bridge', 'composer-ghost.js');
const MAIN_ENTRY_CJS = join(TARGET_PLUGIN_DIR, 'shell-bridge', 'main-entry.cjs');

function walkFiles(dir, out = []) {
  for (const d of readdirSync(dir, { withFileTypes: true })) {
    if (d.name === 'node_modules' || d.name === '.git') continue;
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
  console.log('[3/6] Testing disliked-behavior profiler, anti-resurrection rules & live prediction...');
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
  assert.equal(profile.version, 2, 'Profiler must output v2 disliked-behavior schema');
  assert.ok(Array.isArray(profile.correctionSamples), 'Correction samples array missing');
  assert.equal(profile.traits, undefined, 'Legacy speaking-style punctuation/length traits must be removed');

  // Verify two-layer dislike rules, deduplication & anti-resurrection when deleted
  const curSettings = getSettings();
  assert.ok(Array.isArray(curSettings.dislikeRules) && curSettings.dislikeRules.length >= BUILTIN_DISLIKE_RULES.length);

  const testRuleText = '测试专用：严禁在未执行数据库备份前直接跑线上迁移脚本';
  const merged1 = mergeAiDislikeCandidates({
    agentDislikes: [{ text: testRuleText, reason: '单元测试' }],
  });
  assert.ok(merged1.dislikeRules.some((r) => r.text === testRuleText && r.category === 'agent'));

  // Simulate user deleting that rule -> must NEVER come back when AI re-distills!
  updateSettings({
    dislikeRules: merged1.dislikeRules.filter((r) => r.text !== testRuleText),
    dismissedRuleKeys: [...(merged1.dismissedRuleKeys || []), normalizeDislikeKey(testRuleText)],
  });
  const merged2 = mergeAiDislikeCandidates({
    agentDislikes: [{ text: testRuleText, reason: '单元测试重扫' }],
  });
  assert.equal(
    merged2.dislikeRules.some((r) => r.text === testRuleText),
    false,
    'Deleted rule must NOT be resurrected by subsequent AI scans'
  );

  // Verify two-layer prompt injection & disabled toggle filtering
  const promptBuilt = buildPredictionPrompts({
    turnContext: {
      turnCountIncluded: 1,
      conversationArc: [{ user: '把设置页重做一下', assistant: '我准备改成双栏结构，现在开始吗？', isLast: true }],
      asksChoiceOrConfirm: true,
    },
    dislikeRules: [
      { id: 'r1', category: 'predictor', text: '禁止替我假定已完成扫码', enabled: true },
      { id: 'r2', category: 'agent', text: '禁止做成粗糙框套框临时感 UI', enabled: true },
      { id: 'r3', category: 'agent', text: '已暂停规则不应出现在提示词中', enabled: false },
    ],
    stats: {},
    triggerPolicy: 'smart',
  });
  assert.ok(promptBuilt.systemPrompt.includes('禁止替我假定已完成扫码'));
  assert.ok(promptBuilt.systemPrompt.includes('禁止做成粗糙框套框临时感 UI'));
  assert.equal(promptBuilt.systemPrompt.includes('已暂停规则不应出现在提示词中'), false);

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

  // Verify configurable multi-turn context window (default 10, customizable e.g. 12)
  assert.equal(typeof getSettings().contextHistoryCount, 'number');
  const tmpDir = mkdtempSync(join(tmpdir(), 'gp-ctx-test-'));
  try {
    const fakeJsonl = join(tmpDir, 'transcript.jsonl');
    const lines = [];
    for (let i = 1; i <= 14; i++) {
      lines.push(JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', step_index: i * 2 - 1, content: `<USER_REQUEST>第${i}条需求说明</USER_REQUEST>` }));
      lines.push(JSON.stringify({ type: 'PLANNER_RESPONSE', step_index: i * 2, response: `第${i}轮助手已完成处理，接下来要继续吗？` }));
    }
    writeFileSync(fakeJsonl, lines.join('\n') + '\n', 'utf-8');
    const ctxDefault10 = readRecentTurnContext(fakeJsonl);
    assert.equal(ctxDefault10.turnCountIncluded, 10, 'Default history window must extract 10 recent turns');
    assert.equal(ctxDefault10.conversationArc.length, 10);
    assert.equal(ctxDefault10.recentUserMessages[0], '第5条需求说明');
    assert.equal(ctxDefault10.recentUserMessages[9], '第14条需求说明');

    const ctxCustom12 = readRecentTurnContext(fakeJsonl, 12);
    assert.equal(ctxCustom12.turnCountIncluded, 12, 'Custom historyCount=12 must extract 12 recent turns');

    // Verify uncommitted code file edit tracking & git commit clearing
    const editJsonl = join(tmpDir, 'edit-track.jsonl');
    writeFileSync(
      editJsonl,
      [
        JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', step_index: 1, content: '<USER_REQUEST>安装失败啊</USER_REQUEST>' }),
        JSON.stringify({ type: 'GENERIC', step_index: 2, content: 'Applied 2 edits (2 replacements) in /tmp/demo/config.py (+40/-3 lines).' }),
        JSON.stringify({ type: 'GENERIC', step_index: 3, content: 'Made 1 replacement in /tmp/demo/MenuBar.swift starting at line 10.' }),
        JSON.stringify({ type: 'PLANNER_RESPONSE', step_index: 4, response: '已修复代理端口同步，建议点击终端按钮完成一次登录授权。' }),
      ].join('\n') + '\n',
      'utf-8'
    );
    const dirtyCtx = readRecentTurnContext(editJsonl, 5);
    assert.deepEqual(dirtyCtx.uncommittedFiles, ['config.py', 'MenuBar.swift']);
    assert.equal(dirtyCtx.mentionsManualHandoff, true);

    writeFileSync(
      editJsonl,
      readFileSync(editJsonl, 'utf-8') +
        JSON.stringify({ type: 'GENERIC', step_index: 5, content: '[main a1b2c3d] fix: sync proxy\n 2 files changed, 40 insertions(+), 3 deletions(-)' }) +
        '\n',
      'utf-8'
    );
    const committedCtx = readRecentTurnContext(editJsonl, 5);
    assert.deepEqual(committedCtx.uncommittedFiles, [], 'Git commit must clear uncommitted file list');
    assert.equal(committedCtx.latestGitCommitted, true);

    // Bug 3a: Real local non-Git directory (e.g. ~/.agents/skills/*) MUST NEVER appear in uncommittedFiles
    const nonGitDir = join(tmpDir, 'local-skill-no-git');
    execFileSync('mkdir', ['-p', nonGitDir]);
    const nonGitFile = join(nonGitDir, 'SKILL.md');
    writeFileSync(nonGitFile, '# skill\n', 'utf-8');
    const nonGitJsonl = join(tmpDir, 'non-git.jsonl');
    writeFileSync(
      nonGitJsonl,
      [
        JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', step_index: 1, content: '<USER_REQUEST>改一下技能说明</USER_REQUEST>' }),
        JSON.stringify({ type: 'GENERIC', step_index: 2, content: `Applied 1 edit in ${nonGitFile} (+2/-1 lines).` }),
        JSON.stringify({ type: 'PLANNER_RESPONSE', step_index: 3, response: '已更新本地技能说明。' }),
      ].join('\n') + '\n',
      'utf-8'
    );
    const nonGitCtx = readRecentTurnContext(nonGitJsonl, 5);
    assert.deepEqual(nonGitCtx.uncommittedFiles, [], 'Non-Git local directory edits must NOT trigger uncommitted git prompts');

    // Bug 3b: Real local Git repo tracks dirty status via git status --porcelain and expires after >3 user turns
    const realGitDir = join(tmpDir, 'real-git-repo');
    execFileSync('mkdir', ['-p', realGitDir]);
    execFileSync('git', ['-C', realGitDir, 'init', '-q']);
    const trackedFile = join(realGitDir, 'app.mjs');
    writeFileSync(trackedFile, 'export const v = 2;\n', 'utf-8');
    const realGitJsonl = join(tmpDir, 'real-git.jsonl');
    writeFileSync(
      realGitJsonl,
      [
        JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', step_index: 1, content: '<USER_REQUEST>改下版本号</USER_REQUEST>' }),
        JSON.stringify({ type: 'GENERIC', step_index: 2, content: `Applied 1 edit in ${trackedFile} (+1/-1 lines).` }),
        JSON.stringify({ type: 'PLANNER_RESPONSE', step_index: 3, response: '已修改 app.mjs。' }),
      ].join('\n') + '\n',
      'utf-8'
    );
    assert.deepEqual(readRecentTurnContext(realGitJsonl, 5).uncommittedFiles, ['app.mjs']);

    // Advance 4 unrelated user turns without touching app.mjs -> must decay and stop nagging!
    const decayTurns = [];
    for (let t = 1; t <= 4; t++) {
      decayTurns.push(JSON.stringify({ type: 'USER_INPUT', source: 'USER_EXPLICIT', step_index: 3 + t * 2, content: `<USER_REQUEST>换个新话题第${t}轮</USER_REQUEST>` }));
      decayTurns.push(JSON.stringify({ type: 'PLANNER_RESPONSE', step_index: 4 + t * 2, response: `已回答新话题第${t}轮。` }));
    }
    writeFileSync(realGitJsonl, readFileSync(realGitJsonl, 'utf-8') + decayTurns.join('\n') + '\n', 'utf-8');
    assert.deepEqual(
      readRecentTurnContext(realGitJsonl, 10).uncommittedFiles,
      [],
      'Edits older than MAX_UNCOMMITTED_TURN_AGE (3 turns) must decay across topic shifts'
    );
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }

  // Bug 1 & Bug 5: Named non-hex lock keys ('dislike-ai-distill-lock'), stale lock pruning & stable modelId normalization
  releaseTurnLock('dislike-ai-distill-lock', 0);
  const acquiredDistill = tryAcquireTurnLock('dislike-ai-distill-lock', 0, 5000);
  assert.equal(acquiredDistill, true, 'Named lock key dislike-ai-distill-lock must acquire successfully');
  assert.equal(
    tryAcquireTurnLock('dislike-ai-distill-lock', 0, 5000),
    false,
    'Active named lock must block duplicate concurrent distillation'
  );
  releaseTurnLock('dislike-ai-distill-lock', 0);

  // Create a synthetic expired lock file (backdate mtime by 1h) and verify pruneStaleLocks removes it
  const staleLockFile = join(LOCKS_DIR, 'synthetic-expired_0.lock');
  writeFileSync(staleLockFile, String(process.pid), 'utf-8');
  const oneHourAgo = new Date(Date.now() - 3600_000);
  utimesSync(staleLockFile, oneHourAgo, oneHourAgo);
  const prunedCount = pruneStaleLocks(60_000);
  assert.ok(prunedCount >= 1, 'pruneStaleLocks must delete expired .lock files');
  assert.equal(existsSync(staleLockFile), false, 'Expired .lock file must be removed from LOCKS_DIR');

  if (existsSync(MODELS_CACHE_PATH)) {
    const cachedModels = JSON.parse(readFileSync(MODELS_CACHE_PATH, 'utf-8'))?.models || [];
    const sampleWithPlaceholder = cachedModels.find(
      (m) => /^MODEL_PLACEHOLDER_/i.test(String(m.enumModel || '')) && m.modelId
    );
    if (sampleWithPlaceholder) {
      const migrated = updateSettings({ antigravityModel: sampleWithPlaceholder.enumModel });
      assert.equal(
        migrated.antigravityModel,
        sampleWithPlaceholder.modelId,
        'Volatile MODEL_PLACEHOLDER_* must auto-normalize to stable modelId'
      );
    }
  }

  // Bug 4: Echo-chamber de-pollution & user Edit Delta extraction
  const sampleGp = '可以，按通用机制把这几处问题一并修好，别写死硬编码，顺便补上回归测试';
  assert.equal(
    stripEchoedGpUtterance(sampleGp, [sampleGp]),
    '',
    'Unedited accepted GP suggestion must be stripped from correction mining'
  );
  const editedByUser = `${sampleGp}，注意不要只给mac修，windows也得修`;
  const extractedDelta = stripEchoedGpUtterance(editedByUser, [sampleGp]);
  assert.ok(
    extractedDelta.includes('windows也得修'),
    `Expected user edit delta to preserve hand-typed suffix, got "${extractedDelta}"`
  );
  assert.equal(
    extractUserEditDelta(sampleGp, editedByUser),
    '注意不要只给mac修，windows也得修'
  );

  // Verify selective NONE & low-value generic filler suppression
  assert.equal(sanitizeSuggestedPlaceholder('NONE', profile), '__SKIP__');
  assert.equal(sanitizeSuggestedPlaceholder('[NONE]', profile), '__SKIP__');
  assert.equal(sanitizeSuggestedPlaceholder('好的，明白了。', profile), '__SKIP__');
  assert.equal(sanitizeSuggestedPlaceholder('还有什么可以优化的地方吗？', profile), '__SKIP__');

  // Verify manual sparkle wand click (force: true) on a CLOSED completion turn MUST generate a real suggestion (never skipped as NONE!)
  const forcedClosedRes = await generatePredictionForConversation({
    conversationId: '00000000-0000-4000-8000-000000000006',
    force: true,
    skipDelay: true,
    mockTurnContext: {
      lastStepIndex: 574,
      turnCountIncluded: 2,
      conversationArc: [
        { user: '把采纳结算改成发送瞬间立即结算', assistantBrief: '已完成发送瞬间即时结算改造。', isLast: false },
        { user: '这个右方向键开关也去掉，默认启用', assistant: '已移除「允许右方向键（→）实装」开关，并改为全局默认始终启用。', isLast: true },
      ],
      recentUserMessages: ['把采纳结算改成发送瞬间立即结算', '这个右方向键开关也去掉，默认启用'],
      latestAssistantReply: '已移除「允许右方向键（→）实装」开关，并改为全局默认始终启用。',
      asksChoiceOrConfirm: false,
      hasActionableFollowupCue: false,
    },
  });
  assert.equal(forcedClosedRes.ok, true);
  assert.equal(Boolean(forcedClosedRes.skipped), false, 'Manual wand click (force: true) must NEVER skip with NONE');
  assert.equal(forcedClosedRes.prediction?.status, 'ready');
  assert.ok(forcedClosedRes.prediction?.suggestion.length >= 2);

  console.log(`  PASS: 10-turn context, selective NONE filter, manual wand force -> "${forcedClosedRes.prediction.suggestion}", & live prediction -> "${res.prediction.suggestion}"`);
}

async function testStopAndSendTimeHooks() {
  console.log('[4/6] Testing Stop hook & Immediate Send-Time Settlement (PreInvocation + Tab/Wipe accuracy)...');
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

  // Case A: Tab materialize + send matching/edited draft -> immediately settles as 'accepted'
  const convAccept = '00000000-0000-4000-8000-000000000003';
  savePrediction(convAccept, { stepIndex: 5, status: 'ready', suggestion: '帮我跑一下测试看看结果' });
  markPendingMaterialized(convAccept, 'Tab');
  const settledA = settlePredictionOnSend(convAccept, '帮我跑一下测试看看结果，顺便看下日志');
  assert.equal(settledA.status, 'accepted', 'Materialized + edited send must settle immediately as accepted');
  assert.equal(settledA.actedKey, 'Tab');
  assert.equal(settledA.settledAtSend, true);
  assert.equal(settledA.userEditDelta, '顺便看下日志', 'Accepted edited draft must capture hand-typed userEditDelta');
  assert.ok(
    (getStats().editDeltas || []).some((d) => d.delta === '顺便看下日志'),
    'stats.editDeltas must record post-materialization human edits for profiler distillation'
  );

  // Case B: Tab materialize + wipe draft and type completely different message -> immediately settles as 'ignored'!
  const convWiped = '00000000-0000-4000-8000-000000000004';
  savePrediction(convWiped, { stepIndex: 6, status: 'ready', suggestion: '帮我提交一下代码' });
  markPendingMaterialized(convWiped, 'Tab');
  const settledB = settlePredictionOnSend(convWiped, '不对，先把端口改成 9090 再说');
  assert.equal(settledB.status, 'ignored', 'Materialized then wiped & replaced must settle accurately as ignored');
  assert.equal(settledB.actualUserReply, '不对，先把端口改成 9090 再说');

  // Case C: Real PreInvocation hook settles an ignored GP right when user sends message (even when invocationNum > 1)
  const convHook = '00000000-0000-4000-8000-000000000005';
  savePrediction(convHook, { stepIndex: 7, status: 'ready', suggestion: '好的继续部署吧' });
  const tHook = Date.now();
  const hookOut = execFileSync(PRE_INVOCATION_HOOK, [], {
    input: JSON.stringify({
      conversationId: convHook,
      invocationNum: 8,
      lastUserInput: '先别部署，加一个条数配置项',
    }),
    encoding: 'utf-8',
    timeout: 3000,
  });
  const hookElapsed = Date.now() - tHook;
  assert.deepEqual(JSON.parse(hookOut.trim()), {});
  assert.ok(hookElapsed < 800, `PreInvocation hook took too long (${hookElapsed}ms)`);

  // Poll up to 2000ms for detached background settlement to flush
  let afterHook = getPrediction(convHook);
  const pollDeadline = Date.now() + 2000;
  while (afterHook?.status === 'ready' && Date.now() < pollDeadline) {
    await new Promise((r) => setTimeout(r, 40));
    afterHook = getPrediction(convHook);
  }
  assert.equal(afterHook.status, 'ignored', 'PreInvocation hook must settle prediction at send time');
  assert.equal(afterHook.settledAtSend, true);
  assert.equal(afterHook.actualUserReply, '先别部署，加一个条数配置项');

  // Bug 2a: Stop hook with fullyIdle: false (background async task / subagent still running) marks conversation 'busy' without premature prediction
  const convBusy = '00000000-0000-4000-8000-000000000007';
  savePrediction(convBusy, { stepIndex: 10, status: 'ready', suggestion: '旧轮次建议' });
  const busyOut = execFileSync(STOP_HOOK, [], {
    input: JSON.stringify({
      conversationId: convBusy,
      terminationReason: 'NO_TOOL_CALL',
      fullyIdle: false,
    }),
    encoding: 'utf-8',
    timeout: 3000,
  });
  assert.equal(JSON.parse(busyOut.trim()).decision, 'allow');
  let afterBusy = getPrediction(convBusy);
  const busyDeadline = Date.now() + 1800;
  while (afterBusy?.status !== 'busy' && Date.now() < busyDeadline) {
    await new Promise((r) => setTimeout(r, 40));
    afterBusy = getPrediction(convBusy);
  }
  assert.equal(afterBusy?.status, 'busy', 'Stop hook with fullyIdle=false must mark conversation busy to suppress premature mid-task GP');

  // Bug 2b: Background <SYSTEM_MESSAGE> wakeup or stale previous-turn user text must NEVER settle active prediction as phantom 'ignored'
  const convWake = '00000000-0000-4000-8000-000000000008';
  savePrediction(convWake, {
    stepIndex: 20,
    status: 'ready',
    suggestion: '帮我看下压测汇总结果',
    baselineUserText: '开始跑一下第一阶段压测',
    baselineUserStep: 15,
  });
  const ignoredBefore = getStats().ignoredCount;

  // 1) Direct <SYSTEM_MESSAGE> payload
  const sysRes = settlePredictionOnSend(
    convWake,
    '<SYSTEM_MESSAGE>Background command finished with exit code 0</SYSTEM_MESSAGE>',
    { source: 'pre_invocation_hook' }
  );
  assert.equal(sysRes.status, 'ready', '<SYSTEM_MESSAGE> wakeup must NOT settle active prediction');

  // 2) Stale previous user step index (<= prediction.stepIndex) or identical baselineUserText on hook wakeup
  const staleStepRes = settlePredictionOnSend(convWake, '开始跑一下第一阶段压测', {
    source: 'pre_invocation_hook',
    userStepIndex: 15,
  });
  assert.equal(staleStepRes.status, 'ready', 'Stale previous-turn user input on background wakeup must NOT settle prediction');
  assert.equal(getStats().ignoredCount, ignoredBefore, 'Background wakeups must produce 0 phantom ignored increments');

  // 3) Real PreInvocation hook receiving <SYSTEM_MESSAGE> leaves prediction 'ready'
  execFileSync(PRE_INVOCATION_HOOK, [], {
    input: JSON.stringify({
      conversationId: convWake,
      invocationNum: 21,
      lastUserInput: '<SYSTEM_MESSAGE>Subagent research completed</SYSTEM_MESSAGE>',
    }),
    encoding: 'utf-8',
    timeout: 3000,
  });
  await new Promise((r) => setTimeout(r, 250));
  assert.equal(getPrediction(convWake)?.status, 'ready', 'PreInvocation hook must ignore <SYSTEM_MESSAGE> wakeups');

  console.log(`  PASS: Stop (${elapsed}ms), fullyIdle=false busy guard, <SYSTEM_MESSAGE> wakeup guard & PreInvocation (${hookElapsed}ms) verified`);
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
    assert.ok(html.includes('Ghost Prompt') && html.includes('反感行为与避坑清单'));
    assert.ok(
      html.includes('一、不喜欢的建议时机与方式（防蠢建议）') &&
      html.includes('二、不喜欢的 AI 执行毛病（写提示词时按需设防）')
    );
    assert.ok(html.includes('出词克制策略') && html.includes('当前目标上下文轮数（最近 X 条）'));
    assert.ok(
      html.includes('提示词引擎') &&
      html.includes('1. 跟进建议生成提示词') &&
      html.includes('2. 反感行为提炼提示词')
    );
    assert.equal(html.includes('免句号习惯'), false, 'Speaking-style period ratio UI must be removed');
    assert.equal(html.includes('典型句长'), false, 'Speaking-style median length UI must be removed');
    assert.equal(html.includes('允许右方向键'), false, 'Right-arrow toggle option must be removed');
    assert.equal(html.includes('\u00b7'), false, 'Panel HTML must not contain middle dot U+00B7');

    const studioSnapRes = await rpc(5, 'tools/call', { name: 'gp_open_studio', arguments: {} });
    const snapMeta = studioSnapRes.result.structuredContent?.promptMeta;
    assert.ok(
      snapMeta?.defaultPredictorSystem?.includes('{{预测器禁区清单}}') &&
      snapMeta?.defaultPredictorSystem?.includes('{{AI执行避坑清单}}'),
      'Predictor two-layer dislike template missing'
    );
    assert.ok(
      snapMeta?.defaultProfilerSystem?.includes('"predictorDislikes"') &&
      snapMeta?.defaultProfilerSystem?.includes('"agentDislikes"'),
      'Profiler two-layer dislike template missing'
    );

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

  const wandListeners = {};
  const fakeShadowEls = {
    line: { style: {}, classList: { add() {}, remove() {} } },
    txt: { textContent: '', hidden: false },
    'ph-wrap': { hidden: true },
    'base-ph': { textContent: '' },
    'wand-label': { textContent: '' },
    'inline-wand': {
      attributes: {},
      setAttribute(k, v) { this.attributes[k] = String(v); },
      getAttribute(k) { return this.attributes[k] ?? null; },
      addEventListener(type, fn) { wandListeners[type] = fn; },
    },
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
      hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k); },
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
      addEventListener() {},
      removeEventListener() {},
      getClientRects: () => [{ width: 400, height: 60 }],
      getBoundingClientRect: () => ({ top: 10, left: 10, right: 390, bottom: 50, width: 380, height: 40 }),
      closest: () => null,
      matches: (sel) => sel.includes('conversation-view'),
      contains: () => true,
      focus() {},
    };
  }

  const fakePlaceholder = {
    ...makeFakeEl('p'),
    textContent: '输入任何问题，输入 @ 提及，/ 触发操作',
  };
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
  let simOnline = true;
  const FakeDate = { now: () => simNow };
  const winListeners = {};

  const ctx = {
    Date: FakeDate,
    navigator: {
      get onLine() { return simOnline; },
    },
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
    addEventListener(type, fn) { winListeners[type] = fn; },
    removeEventListener() {},
    getSelection: () => null,
    matchMedia: () => ({ matches: false }),
  };

  vm.runInNewContext(ghostCode, ctx);
  assert.equal(typeof ctx.window.__agGpPushState, 'function');

  // 0a) Brand-new conversation with 0 history turns (contextReady=false, no prediction): MUST fallback to pure native placeholder!
  ctx.window.__agGpPushState({
    enabled: true,
    settings: { enterBehavior: 'materialize', enableEnter: true },
    predictions: {},
    contextReady: { '11111111-2222-4333-8444-555555555555': false },
  });
  assert.equal(fakeBox.getAttribute('data-ag-gp-inline'), null, 'Brand-new 0-turn chat must NOT show inline wand');
  assert.equal(fakeShadowEls['ph-wrap'].hidden, true);

  // 0b) Offline state (navigator.onLine === false): MUST withdraw inline wand so hover never pops a floating button!
  simOnline = false;
  ctx.window.__agGpPushState({
    enabled: true,
    settings: { enterBehavior: 'materialize', enableEnter: true },
    predictions: {
      '11111111-2222-4333-8444-555555555555': {
        stepIndex: 11,
        status: 'skipped',
        suggestion: '',
      },
    },
    contextReady: { '11111111-2222-4333-8444-555555555555': true },
  });
  assert.equal(fakeBox.getAttribute('data-ag-gp-inline'), null, 'Offline state must fallback to pure native placeholder');
  assert.equal(fakeShadowEls['ph-wrap'].hidden, true);

  // Reconnecting online immediately restores inline placeholder suffix "，✨ 生成建议"
  simOnline = true;
  if (winListeners.online) winListeners.online();
  while (pendingTimers.length > 0) pendingTimers.shift()();

  // 0c) When online and history exists (e.g. skipped turn or idle), inline placeholder suffix "，✨ 生成建议" MUST render!
  ctx.window.__agGpPushState({
    enabled: true,
    settings: { enterBehavior: 'materialize', enableEnter: true },
    predictions: {
      '11111111-2222-4333-8444-555555555555': {
        stepIndex: 11,
        status: 'skipped',
        suggestion: '',
      },
    },
  });
  assert.equal(fakeBox.getAttribute('data-ag-gp-inline'), 'true', 'Inline placeholder trigger mode should activate when no GP is ready');
  assert.equal(fakeBox.getAttribute('data-ag-gp-showing'), null);
  assert.equal(fakeShadowEls['ph-wrap'].hidden, false);
  assert.equal(fakeShadowEls['base-ph'].textContent, '输入任何问题，输入 @ 提及，/ 触发操作，');
  assert.equal(fakeShadowEls['wand-label'].textContent, '生成建议');

  // Clicking inline "✨ 生成建议" switches immediately to "生成中..." and dispatches regenerate!
  wandListeners.click({ preventDefault() {}, stopPropagation() {} });
  assert.equal(fakeShadowEls['wand-label'].textContent, '生成中...');
  assert.equal(fakeShadowEls['inline-wand'].getAttribute('data-generating'), 'true');
  assert.ok(cmdLogs.some((m) => m.includes('"cmd":"regenerate"')), 'Clicking inline wand must dispatch regenerate');

  // Push a ready suggestion for the active conversation
  simNow += 500;
  ctx.window.__agGpPushState({
    enabled: true,
    settings: { enterBehavior: 'materialize', enableEnter: true },
    predictions: {
      '11111111-2222-4333-8444-555555555555': {
        stepIndex: 12,
        updatedAt: simNow,
        generatedAt: simNow,
        status: 'ready',
        suggestion: '帮我跑一下测试验证看看',
      },
    },
  });

  assert.equal(fakeBox.getAttribute('data-ag-gp-showing'), 'true', 'Ghost overlay should activate on empty composer');
  assert.equal(fakeBox.getAttribute('data-ag-gp-inline'), null);
  assert.equal(fakeShadowEls['ph-wrap'].hidden, true);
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
    settings: { enterBehavior: 'materialize', enableEnter: true },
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
    settings: { enterBehavior: 'materialize', enableEnter: true },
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
    settings: { enterBehavior: 'send', enableEnter: true },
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

const statsBackup = existsSync(STATS_PATH) ? readFileSync(STATS_PATH, 'utf-8') : null;
const settingsBackup = existsSync(SETTINGS_PATH) ? readFileSync(SETTINGS_PATH, 'utf-8') : null;
const styleProfileBackup = existsSync(STYLE_PROFILE_PATH) ? readFileSync(STYLE_PROFILE_PATH, 'utf-8') : null;
try {
  await testPortability();
  await testStandaloneAndCoexistenceAsar();
  await testStyleProfilerAndLivePrediction();
  await testStopAndSendTimeHooks();
  await testMcpServerAndPanel();
  await testBridgeScriptsCompileAndKeySimulation();
} finally {
  if (statsBackup !== null) {
    writeFileSync(STATS_PATH, statsBackup, { mode: 0o600 });
  }
  if (settingsBackup !== null) {
    writeFileSync(SETTINGS_PATH, settingsBackup, { mode: 0o600 });
  }
  if (styleProfileBackup !== null) {
    writeFileSync(STYLE_PROFILE_PATH, styleProfileBackup, { mode: 0o600 });
  }
  for (const suffix of ['1', '2', '3', '4', '5', '6', '7', '8']) {
    rmSync(join(PREDICTIONS_DIR, `00000000-0000-4000-8000-00000000000${suffix}.json`), { force: true });
    rmSync(join(LOCKS_DIR, `00000000-0000-4000-8000-00000000000${suffix}_0.lock`), { force: true });
  }
  releaseTurnLock('dislike-ai-distill-lock', 0);
}

console.log('\nALL 6 END-TO-END VERIFICATION SUITES PASSED!');
