/**
 * AG Ghost Prompt - Multi-Turn Context Extractor & Selective High-Confidence Predictor
 * - Feeds configurable recent X turns (default 10) so full session arc & constraints stay intact
 * - Supports smart selective suppression ('smart' / 'strict' / 'always') so low-value/closed turns stay quiet
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import {
  callConversationRpc,
  generateViaLanguageServer,
  generateViaOpenAiCompatible,
} from './ls-client.mjs';
import {
  BRAIN_DIR,
  HOME_DIR,
  getPrediction,
  getSettings,
  getStats,
  isEffectiveEnabled,
  recordGeneratedStat,
  recordSkippedStat,
  sanitizeConvId,
  savePrediction,
  settlePredictionOnSend,
  tryAcquireTurnLock,
} from './state-store.mjs';
import {
  buildUserStyleProfile,
  enrichStyleProfileWithAI,
  extractUserRequestText,
  redactSecrets,
  shouldRefreshAiPersona,
} from './style-profiler.mjs';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export function resolveTranscriptPath(conversationId, explicitPath = '') {
  if (explicitPath && existsSync(explicitPath)) return explicitPath;
  const id = sanitizeConvId(conversationId);
  if (!id) return '';
  const candidate = join(BRAIN_DIR, id, '.system_generated', 'logs', 'transcript.jsonl');
  return existsSync(candidate) ? candidate : '';
}

const MAX_UNCOMMITTED_TURN_AGE = 3;

function safeRealpath(p) {
  try {
    return realpathSync(p);
  } catch {
    return resolve(p);
  }
}

function findGitRoot(startDir, cacheMap) {
  let dir = safeRealpath(startDir);
  const homeReal = safeRealpath(HOME_DIR);
  const visited = [];
  let found = null;
  for (let depth = 0; depth < 12; depth++) {
    if (!dir || dir === '/' || dir === homeReal) break;
    if (cacheMap.has(dir)) {
      found = cacheMap.get(dir);
      break;
    }
    visited.push(dir);
    if (existsSync(join(dir, '.git'))) {
      found = dir;
      break;
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  for (const v of visited) {
    cacheMap.set(v, found);
  }
  return found;
}

function resolveActiveUncommittedFiles(editedFileMap, activeTurnIdx) {
  if (!editedFileMap || editedFileMap.size === 0) return [];
  const gitRootCache = new Map();
  const byRepo = new Map();
  const resultBasenames = new Set();

  for (const item of editedFileMap.values()) {
    if (activeTurnIdx - item.turnIdx > MAX_UNCOMMITTED_TURN_AGE) continue;
    const dir = dirname(item.fullPath);
    if (existsSync(dir)) {
      const gitRoot = findGitRoot(dir, gitRootCache);
      if (!gitRoot) continue; // Local non-Git folder (e.g. ~/.agents/skills/*) -> never nag to git commit
      if (!byRepo.has(gitRoot)) byRepo.set(gitRoot, []);
      const realFull = existsSync(item.fullPath)
        ? safeRealpath(item.fullPath)
        : join(safeRealpath(dir), item.basename);
      byRepo.get(gitRoot).push({
        ...item,
        relPath: relative(gitRoot, realFull) || item.basename,
      });
    } else {
      // Non-local / remote SSH / synthetic fixture path -> rely on transcript commit tracking + 3-turn decay
      resultBasenames.add(item.basename);
    }
  }

  for (const [gitRoot, items] of byRepo.entries()) {
    try {
      const out = execFileSync(
        'git',
        ['-C', gitRoot, 'status', '--porcelain', '--', ...items.map((x) => x.relPath)],
        { encoding: 'utf-8', timeout: 450, stdio: ['ignore', 'pipe', 'ignore'] }
      );
      const dirtyLines = out
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      if (dirtyLines.length === 0) continue;
      for (const it of items) {
        if (dirtyLines.some((line) => line.endsWith(it.basename) || line.includes(it.basename))) {
          resultBasenames.add(it.basename);
        }
      }
    } catch {
      for (const it of items) resultBasenames.add(it.basename);
    }
  }

  return Array.from(resultBasenames).slice(0, 8);
}

export function readRecentTurnContext(transcriptPath, historyCount = 10) {
  if (!transcriptPath || !existsSync(transcriptPath)) return null;
  const limitTurns = Math.max(1, Math.min(30, Number(historyCount) || 10));
  try {
    const st = statSync(transcriptPath);
    if (st.size <= 0) return null;
    const maxTail = 1536 * 1024; // 1.5 MB tail to comfortably span 10~30 multi-tool turns
    let raw = '';
    if (st.size <= maxTail) {
      raw = readFileSync(transcriptPath, 'utf-8');
    } else {
      const buf = readFileSync(transcriptPath);
      raw = buf.subarray(buf.length - maxTail).toString('utf-8');
      const nl = raw.indexOf('\n');
      if (nl !== -1) raw = raw.slice(nl + 1);
    }

    // Group into paired turns: [{ stepIndex, userText, assistantReply, editedFiles, gitCommitted }]
    const turns = [];
    let currentTurn = null;
    let lastStepIndex = 0;
    let turnCounter = 0;
    let lastEntryStatus = '';
    let sawSystemWakeupSinceUser = false;
    const editedFileMap = new Map();
    const runningStepTasks = new Map();

    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const entry = JSON.parse(trimmed);
        if (typeof entry.step_index === 'number') {
          lastStepIndex = Math.max(lastStepIndex, entry.step_index);
        }
        lastEntryStatus = String(entry.status || '');
        if (entry.type === 'USER_INPUT') {
          if (entry.source && entry.source !== 'USER_EXPLICIT') continue;
          const text = extractUserRequestText(entry.content || '');
          if (!text) continue;
          if (currentTurn) turns.push(currentTurn);
          turnCounter++;
          sawSystemWakeupSinceUser = false;
          runningStepTasks.clear();
          currentTurn = {
            stepIndex: entry.step_index ?? 0,
            userText: text,
            assistantReply: '',
            editedFiles: [],
            gitCommitted: false,
          };
        } else if (entry.type === 'PLANNER_RESPONSE') {
          const resp = String(entry.response || entry.content || '').trim();
          if (resp) {
            const cleanResp = redactSecrets(resp);
            if (currentTurn) {
              currentTurn.assistantReply = cleanResp;
            } else {
              currentTurn = {
                stepIndex: entry.step_index ?? 0,
                userText: '',
                assistantReply: cleanResp,
                editedFiles: [],
                gitCommitted: false,
              };
            }
          }
        } else if (entry.type === 'GENERIC' || entry.type === 'SYSTEM_MESSAGE') {
          if (entry.type === 'SYSTEM_MESSAGE') {
            sawSystemWakeupSinceUser = true;
          }
          const c = String(entry.content || '');
          if (!c) continue;

          const bgStartMatch = c.match(/Tool is running as a background task with task id:\s*([^\s"'\\]+)/);
          if (bgStartMatch) {
            runningStepTasks.set(bgStartMatch[1], entry.step_index ?? lastStepIndex);
          }
          const bgDoneRe = /Task(?: id)?\s+["']?([^\s"']+)["']?\s+(?:finished|failed|was killed|stopped|canceled)/g;
          let bm;
          while ((bm = bgDoneRe.exec(c)) !== null) {
            runningStepTasks.delete(bm[1]);
          }
          if (/All your (?:subagents and )?background tasks have been stopped/i.test(c)) {
            runningStepTasks.clear();
          }

          const editRe = /(?:Made \d+ replacements?|Applied \d+ edits?[^\n]*?) in ([^\s(\n]+)/g;
          let em;
          while ((em = editRe.exec(c)) !== null) {
            const fullPath = em[1] || '';
            if (fullPath.includes('/.gemini/antigravity/brain/')) continue;
            const bname = basename(fullPath);
            if (bname) {
              editedFileMap.set(fullPath, {
                fullPath,
                basename: bname,
                turnIdx: turnCounter,
              });
              if (currentTurn && !currentTurn.editedFiles.includes(bname)) {
                currentTurn.editedFiles.push(bname);
              }
            }
          }
          if (
            /\[[\w./-]+\s+[0-9a-f]{7,12}\]\s+\S/.test(c) ||
            /\d+\s+files?\s+changed,\s+\d+\s+insertions?/.test(c) ||
            /To (?:https:\/\/|git@)\S+[\s\S]{0,160}->\s*[\w./-]+/.test(c)
          ) {
            editedFileMap.clear();
            if (currentTurn) currentTurn.gitCommitted = true;
          }
        }
      } catch {}
    }
    if (currentTurn) turns.push(currentTurn);
    if (turns.length === 0) return null;

    const selectedTurns = turns.slice(-limitTurns);
    const latestTurn = selectedTurns[selectedTurns.length - 1];
    const latestAssistantReply = latestTurn.assistantReply || '';
    const uncommittedFiles = resolveActiveUncommittedFiles(editedFileMap, turnCounter);
    const latestEditedFiles = Array.isArray(latestTurn.editedFiles) ? latestTurn.editedFiles.slice(0, 8) : [];
    const hasInflightStepTask =
      lastEntryStatus === 'RUNNING' ||
      Array.from(runningStepTasks.values()).some((s) => s >= lastStepIndex - 3);

    let compactAssistant = latestAssistantReply;
    if (compactAssistant.length > 820) {
      compactAssistant =
        compactAssistant.slice(0, 260) +
        '\n...(略)...\n' +
        compactAssistant.slice(-520);
    }

    const tailSlice = latestAssistantReply.slice(-460);
    const asksChoiceOrConfirm =
      /[?？]/.test(tailSlice) ||
      /(?:确认|选择|告诉我|是否|需要我|要不要|方案\s*[AB12]|1\.\s+.*2\.\s+)/s.test(tailSlice);

    const mentionsManualHandoff =
      /(?:点击|点一下|扫码|登录授权|交互登录|处理完|完成后|回我一句|在.*窗口里)/.test(tailSlice);

    const hasActionableFollowupCue =
      asksChoiceOrConfirm ||
      mentionsManualHandoff ||
      uncommittedFiles.length > 0 ||
      latestEditedFiles.length > 0 ||
      /(?:Cmd\s*\+\s*R|重启|运行|执行|验证|测试|报错|失败|下一步|待确认|你可以|试试|建议)/.test(tailSlice);

    const conversationArc = selectedTurns.map((t, idx) => {
      const isLast = idx === selectedTurns.length - 1;
      const uClip = (t.userText || '').replace(/\s*\n+\s*/g, ' ').slice(0, isLast ? 340 : 180);
      if (isLast) {
        return { user: uClip, assistant: compactAssistant, isLast: true };
      }
      // Keep a concise 1-line summary of what AI answered in earlier turns so user references ("12都可以", "去掉") have context
      const firstLine = (t.assistantReply || '')
        .split(/\r?\n/)
        .map((l) => l.replace(/^#+\s*/, '').trim())
        .find((l) => l.length >= 4) || '';
      return {
        user: uClip,
        assistantBrief: firstLine.slice(0, 95),
        isLast: false,
      };
    });

    return {
      lastStepIndex,
      latestUserStepIndex: latestTurn.stepIndex ?? 0,
      turnCountIncluded: selectedTurns.length,
      latestUserRaw: latestTurn.userText || '',
      recentUserMessages: selectedTurns.map((t) => t.userText.slice(0, 240)).filter(Boolean),
      conversationArc,
      latestAssistantReply: compactAssistant,
      asksChoiceOrConfirm,
      mentionsManualHandoff,
      uncommittedFiles,
      latestEditedFiles,
      latestGitCommitted: Boolean(latestTurn.gitCommitted),
      hasInflightStepTask,
      endedWithSystemWakeup: sawSystemWakeupSinceUser,
      hasActionableFollowupCue,
    };
  } catch {
    return null;
  }
}

const SKIP_SENTINEL_RE = /^(?:\[?(?:NONE|SKIP|NULL|NO_SUGGESTION|EMPTY)\]?|无|无需建议|不生成)$/i;

const FILLER_ATOM = '(?:好的|好|嗯|行|可以|明白了|知道了|我明白了|我知道了|收到|谢谢你?|多谢|感谢|辛苦了|没问题|ok|okay|got\\s*it|thanks)';
const GENERIC_FILLER_RE = new RegExp(
  [
    `^(?:${FILLER_ATOM}[，,、！!。.~～\\s]*){1,2}$`,
    '^还有什么(?:可以|需要|值得)(?:优化|改进|注意)的?(?:地方|点)?吗?[？?。!]*$',
    '^请继续(?:优化|完善)?[。!]*$',
  ].join('|'),
  'i'
);

export function isLowValueOrSkipOutput(text) {
  const s = String(text || '').trim();
  if (!s) return true;
  if (SKIP_SENTINEL_RE.test(s)) return true;
  if (GENERIC_FILLER_RE.test(s)) return true;
  return false;
}

export function sanitizeSuggestedPlaceholder(rawText) {
  if (!rawText) return '';
  let s = String(rawText).trim();

  const lines = s
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return '';
  s = lines[0];

  if (SKIP_SENTINEL_RE.test(s)) return '__SKIP__';

  s = s
    .replace(/^(?:建议(?:回复|输入|消息|提示词)?|下一句|用户(?:可能说)?|Placeholder|Draft)\s*[:：]\s*/i, '')
    .replace(/^["'“”‘’「」『』`]+|["'“”‘’「」『』`]+$/g, '')
    .replace(/\u00b7/g, '，')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (isLowValueOrSkipOutput(s)) return '__SKIP__';

  if (s.length > 96) {
    s = s.slice(0, 96).replace(/[，,、\s]+$/, '');
  }
  if (s.length < 2) return '';
  return s;
}

export const DEFAULT_PREDICTOR_SYSTEM_TEMPLATE = [
  '你是输入框下一步提示词预测与把关助手（类似 OpenAI Codex 的 Composer Predictions）。',
  '请站在【用户本人】第一人称视角，结合当前多轮对话脉络与我的「反感行为清单」，判断本轮是否需要建议下一步提示词；若需要，帮我写出清晰、干脆、能提前卡住 AI 常见毛病的那 1 句话。',
  '',
  '【核心准则】',
  '1. {{输出格式要求}}',
  '2. 角色严禁反转：你是向 AI 下达指令、追问疑点或拍板决策的【用户】，严禁出现助手客服腔；不要刻意模仿口头禅或标点怪癖，用自然直接的大白话把意图说准（建议控制在 8~52 字以内）。',
  '',
  '{{预测器禁区清单}}',
  '',
  '{{AI执行避坑清单}}',
  '',
  '{{#按需克制模式}}',
  '【何时静默输出 NONE（仅限真正的纯闭环回合）】',
  '只有在以下确实不需要下一步指令的场景，才只输出四个大写字母 NONE：',
  '1. 纯知识问答或状态查询已答透：只是问概念、原理或“提交了吗”等单点确认，助手已完整答完且无任何未提交代码或待验证链路；',
  '2. 完整交付闭环已彻底收工：不仅改动已验证，连 Git 提交、推送或发版也全部执行完毕（或纯一次性管理操作已办妥），没有任何未提交文件、待实测功能或后续动作；',
  '3. 低价值客套水词：除了“好的明白了”、“谢谢”、“还有什么可以优化吗”之外想不出任何具体实质动作时。',
  '{{模式细分要求}}',
  '{{/按需克制模式}}',
  '',
  '{{补充全局要求}}',
].join('\n');

export function renderPredictorTemplate(templateStr, vars) {
  let out = String(templateStr || DEFAULT_PREDICTOR_SYSTEM_TEMPLATE);
  if (vars.mustGenerate) {
    out = out
      .replace(/\{\{#按需克制模式\}\}[\s\S]*?\{\{\/按需克制模式\}\}/g, '')
      .replace(/\{\{#selective_mode\}\}[\s\S]*?\{\{\/selective_mode\}\}/g, '');
  } else {
    out = out
      .replace(/\{\{#(?:按需克制模式|selective_mode)\}\}/g, '')
      .replace(/\{\{\/(?:按需克制模式|selective_mode)\}\}/g, '');
  }

  const combinedExtras = [
    vars.customNotesBlock,
    vars.regenerateBlock,
    vars.acceptedSamplesBlock,
  ]
    .filter(Boolean)
    .join('\n');

  const combinedLegacyDynamic = [
    vars.predictorDislikesBlock,
    vars.agentDislikesBlock,
    combinedExtras,
  ]
    .filter(Boolean)
    .join('\n\n');

  const replacements = {
    '{{输出格式要求}}': vars.outputRule,
    '{{预测器禁区清单}}': vars.predictorDislikesBlock,
    '{{AI执行避坑清单}}': vars.agentDislikesBlock,
    '{{模式细分要求}}': vars.policyDetailRule,
    '{{补充全局要求}}': combinedExtras,
    '{{已采纳正样本}}': vars.acceptedSamplesBlock,
    // Backward-compatible aliases
    '{{个人风格画像}}': '直接清晰表达核心意图与约束，不模仿冗余口癖',
    '{{动态上下文注入}}': combinedLegacyDynamic,
    '{{避坑准则}}': vars.predictorDislikesBlock,
    '{{补充口吻偏好}}': vars.customNotesBlock,
    '{{近期真实原句}}': '',
    '{{core_duty}}': vars.coreDuty,
    '{{output_rule}}': vars.outputRule,
    '{{style_directive}}': '直接清晰表达核心意图与约束',
    '{{avoid_block}}': vars.predictorDislikesBlock,
    '{{custom_notes_block}}': vars.customNotesBlock,
    '{{regenerate_block}}': vars.regenerateBlock,
    '{{policy_detail_rule}}': vars.policyDetailRule,
    '{{accepted_samples_block}}': vars.acceptedSamplesBlock,
    '{{utterance_examples_block}}': '',
  };

  for (const [token, val] of Object.entries(replacements)) {
    out = out.split(token).join(val || '');
  }

  return out
    .split('\n')
    .filter((line, idx, arr) => !(line.trim() === '' && arr[idx - 1]?.trim() === ''))
    .join('\n')
    .trim();
}

export function buildPredictionPrompts({
  turnContext,
  dislikeRules = [],
  stats,
  customStyleNotes = '',
  triggerPolicy = 'smart',
  previousSuggestion = '',
  customTemplate = '',
}) {
  const mustGenerate = triggerPolicy === 'always';
  const activeRules = Array.isArray(dislikeRules) ? dislikeRules.filter((r) => r && r.enabled !== false && r.text) : [];
  const predRules = activeRules.filter((r) => r.category !== 'agent').slice(0, 10);
  const agentRules = activeRules.filter((r) => r.category === 'agent').slice(0, 10);
  const acceptedRecent = (stats?.acceptedSamples || []).slice(0, 4);

  const predictorDislikesBlock =
    predRules.length > 0
      ? [
          mustGenerate
            ? '【我不喜欢的预测方式（手动生成时严禁触犯以下瞎猜写法，改从代码提交、核实疑点或具体推进角度出词）】'
            : '【我不喜欢的预测方式与规避项（遇到以下情况请避开讨厌的写法、改换更合适的推进切入点，切勿因此一刀切闭嘴输出 NONE）】',
          ...predRules.map((r) => `- ${r.text}`),
        ].join('\n')
      : '';

  const agentDislikesBlock =
    agentRules.length > 0
      ? [
          '【我不喜欢的 AI 执行毛病（仅当当前对话正涉及对应场景时，顺势把防踩坑要求自然带入这句提示词；无关场景切勿生搬硬套）】',
          ...agentRules.map((r) => `- ${r.text}`),
        ].join('\n')
      : '';

  const policyDetailRule =
    triggerPolicy === 'strict'
      ? '4. 当前为【仅强意图模式】：只有当助手明确抛出了问题或选项待拍板，或有极其明确的紧接验收动作时才输出建议，其余一律输出 NONE。'
      : '4. 反之，只要当前存在【已修改代码文件但尚未 Git 提交或发版】、【修完 Bug 待端到端实测】、【助手提示点一下授权/按钮即可接力继续】或【待拍板方案】，都属于高价值出词时机！若末尾提到需我点一下授权或弹窗：优先转向无需假定已完成的下一步（如提交发版已改文件、检查隐私或让 AI 协助核验）；若确实只差我点一下授权才能继续，也可给一句“授权好了，帮我实测下…”方便我点完回来直接按快捷键发送。';

  const uncommitted = Array.isArray(turnContext.uncommittedFiles) ? turnContext.uncommittedFiles : [];
  const hasDirtyEdits = uncommitted.length > 0;

  const intentHint = mustGenerate
    ? '当前为用户主动点击手动生成（或开启了每轮必出模式），严禁输出 NONE！即使上一轮刚收尾，也请结合最近多轮脉络，站在“我”的视角给出有实质价值的一步后续提示词（如验证关键边界、排查潜在隐患或推进下一步动作；严禁输出空洞的“好的明白了”）。'
    : turnContext.asksChoiceOrConfirm
      ? '助手在回复末尾提出了待确认项或选项。若属于开放式复杂多选题或需要我提供未知业务参数，请输出 NONE；若是清晰的方案拍板或执行确认，请站在“我”的视角给出干脆明确的指令（若涉及上方反感的 AI 毛病场景可顺带叮嘱一句）。'
      : hasDirtyEdits
        ? `注意：本轮会话存在尚未提交 Git 的代码文件改动（${uncommitted.join(', ')}），任务尚未最终交付闭环！请结合上下文给出最顺理成章的下一步提示词（例如提交并发版、做隐私检查、或接力实测完整调用链路），不要误判为已收尾输出 NONE。`
        : turnContext.mentionsManualHandoff
          ? '助手在末尾提示了一个轻量交互动作（如点击授权或确认弹窗）以接力后续流程。请优先建议让 AI 协助核验或备好一句顺手的“弄好了，继续帮我实测…”接力提示词，方便用户操作完直接一键发送。'
          : '请判断当前回合是否属于真正的纯闭环（如纯知识问答已答完，或代码已提交推送彻底收工）：若是纯闭环才输出 NONE；若仍有顺理成章的核验、提交或推进动作，直接输出那 1 句话。';

  const coreDuty = mustGenerate
    ? '核心职责：站在【用户本人】第一人称视角，结合当前对话脉络与反感清单，输出最有价值的那 1 句下一步提示词。'
    : '核心职责：站在【用户本人】第一人称视角，结合当前对话脉络与反感清单，决定是否建议下一步提示词；若需要，输出那 1 句话。';

  const outputRule = mustGenerate
    ? '只输出最终那 1 句用户会发的提示词本身（不要引号、编号、解释、前缀或换行；严禁输出 NONE 或留空）。'
    : '要么只输出 NONE（代表本轮静默不出建议），要么只输出最终那 1 句用户会发的提示词本身（不要引号、编号、解释、前缀或换行）。';

  const activeTemplate = String(customTemplate || '').trim() || DEFAULT_PREDICTOR_SYSTEM_TEMPLATE;
  const systemPrompt = renderPredictorTemplate(activeTemplate, {
    mustGenerate,
    coreDuty,
    outputRule,
    predictorDislikesBlock,
    agentDislikesBlock,
    customNotesBlock: customStyleNotes ? `【补充全局原则】：${customStyleNotes}` : '',
    regenerateBlock: previousSuggestion
      ? `【换新切入点】：上一条候选是「${previousSuggestion}」，我刚点击了重新生成，请换一个不同关注点（如改为质疑核验或另一推进方向），严禁重复原句！`
      : '',
    policyDetailRule,
    acceptedSamplesBlock:
      acceptedRecent.length > 0 ? `【近期采纳过的高价值提示词参考】：${acceptedRecent.join(' / ')}` : '',
  });

  let arcLines = [];
  if (Array.isArray(turnContext.conversationArc) && turnContext.conversationArc.length > 0) {
    for (let i = 0; i < turnContext.conversationArc.length; i++) {
      const item = turnContext.conversationArc[i];
      const idxLabel = i + 1;
      if (item.isLast) {
        if (item.user) arcLines.push(`[第 ${idxLabel} 轮 - 我刚刚发的消息]: ${item.user}`);
        arcLines.push(`[第 ${idxLabel} 轮 - 助手刚刚结束的回复]:\n${item.assistant || '（已完成任务）'}`);
        if (hasDirtyEdits) {
          arcLines.push(
            `[当前工程状态]: 已修改 ${uncommitted.length} 个代码文件（${uncommitted.join(', ')}），当前尚未执行 Git 提交或发版。`
          );
        } else if (turnContext.latestGitCommitted) {
          arcLines.push('[当前工程状态]: 本轮已执行完 Git 提交或推送。');
        }
      } else {
        if (item.user) arcLines.push(`[第 ${idxLabel} 轮 - 我]: ${item.user}`);
        if (item.assistantBrief) arcLines.push(`[第 ${idxLabel} 轮 - 助手摘要]: ${item.assistantBrief}`);
      }
    }
  } else {
    arcLines = (turnContext.recentUserMessages || []).map((m, idx) => `[用户第 ${idx + 1} 条]: ${m}`);
    arcLines.push('', '[助手刚刚结束的回复]:', turnContext.latestAssistantReply || '（已完成任务）');
  }

  const outputPromptLabel = mustGenerate
    ? '输出（直接输出我下一句最可能发的那 1 句话，禁止输出 NONE）：'
    : '输出（NONE 或我下一句要发的话）：';

  const prompt = [
    `=== 当前会话最近 ${turnContext.turnCountIncluded || turnContext.recentUserMessages?.length || 1} 轮完整上下文脉络 ===`,
    ...arcLines,
    '',
    `=== 预测指引 ===\n${intentHint}\n${outputPromptLabel}`,
  ].join('\n');

  return { systemPrompt, prompt };
}

async function isSubagentConversation(conversationId) {
  try {
    const res = await callConversationRpc('GetConversation', { conversationId }, 2500);
    const parentId = res?.conversation?.metadata?.parentConversationId || '';
    return Boolean(parentId);
  } catch {
    return false;
  }
}

export function markConversationBusy(conversationId, transcriptPath = '') {
  const id = sanitizeConvId(conversationId);
  if (!id) return null;
  const resolved = resolveTranscriptPath(id, transcriptPath);
  const ctx = resolved ? readRecentTurnContext(resolved, 2) : null;
  const cur = getPrediction(id);
  const stepIndex = ctx?.lastStepIndex ?? cur?.stepIndex ?? 0;
  return savePrediction(id, {
    stepIndex,
    status: 'busy',
    suggestion: '',
  });
}

export async function generatePredictionForConversation({
  conversationId,
  transcriptPath = '',
  force = false,
  skipDelay = false,
  fromStopHook = false,
  mockTurnContext = null,
} = {}) {
  const id = sanitizeConvId(conversationId || 'sandbox-preview-00000000');
  if (!id) return { ok: false, reason: 'invalid_conversation_id' };

  if (!force && !isEffectiveEnabled()) {
    return { ok: false, reason: 'plugin_disabled' };
  }

  const settings = getSettings();
  const startedTurnEndAt = Date.now();
  const effectivePolicy = force ? 'always' : (settings.triggerPolicy || 'smart');

  if (!force && id !== 'sandbox-preview-00000000') {
    const isSub = await isSubagentConversation(id);
    if (isSub) {
      return { ok: false, reason: 'subagent_conversation_skipped' };
    }
  }

  if (!skipDelay && !mockTurnContext) {
    await sleep(140);
  }

  const resolvedTranscript = mockTurnContext ? '' : resolveTranscriptPath(id, transcriptPath);
  const turnContext =
    mockTurnContext || readRecentTurnContext(resolvedTranscript, settings.contextHistoryCount || 10);
  if (!turnContext) {
    if (force && id !== 'sandbox-preview-00000000') {
      savePrediction(id, {
        stepIndex: 0,
        status: 'empty',
        reason: 'empty_transcript_context',
        suggestion: '',
      });
    }
    return { ok: false, reason: 'empty_transcript_context' };
  }

  const stepIndex = turnContext.lastStepIndex || 0;
  const existing = getPrediction(id);

  // Safety fallback if PreInvocation hook didn't catch a genuine NEW user send (strictly requires latestUserStepIndex > existing.stepIndex!)
  if (
    !mockTurnContext &&
    existing &&
    existing.stepIndex < stepIndex &&
    existing.suggestion &&
    !existing.settledAtSend &&
    turnContext.latestUserRaw &&
    (turnContext.latestUserStepIndex ?? 0) > existing.stepIndex
  ) {
    settlePredictionOnSend(id, turnContext.latestUserRaw, existing.materializedKey || '', {
      userStepIndex: turnContext.latestUserStepIndex,
    });
  }

  if (!force) {
    if (
      existing &&
      existing.stepIndex === stepIndex &&
      (existing.status === 'ready' || existing.status === 'skipped' || existing.status === 'busy')
    ) {
      return {
        ok: true,
        cached: true,
        skipped: existing.status === 'skipped',
        busy: existing.status === 'busy',
        prediction: existing,
      };
    }
    // If invoked via frontend turn_ended fallback while an async background task was just launched in this step, stay quiet!
    if (
      !fromStopHook &&
      turnContext.hasInflightStepTask &&
      !turnContext.asksChoiceOrConfirm &&
      !turnContext.mentionsManualHandoff
    ) {
      const busyRec = savePrediction(id, { stepIndex, status: 'busy', suggestion: '' });
      return { ok: true, busy: true, prediction: busyRec };
    }
    if (existing?.status !== 'error' && !tryAcquireTurnLock(id, stepIndex, 18000)) {
      return { ok: false, reason: 'already_inflight' };
    }
  }

  // Fast pre-LLM structural gate in 'strict' mode: if assistant neither asked a question nor left an actionable cue, skip in 0ms!
  if (!force && effectivePolicy === 'strict' && turnContext.hasActionableFollowupCue === false) {
    const skipped = recordSkippedStat(id, stepIndex, 'strict_no_action_cue');
    return { ok: true, skipped: true, prediction: skipped };
  }

  savePrediction(id, {
    stepIndex,
    status: 'generating',
    suggestion: '',
  });

  try {
    const profile = buildUserStyleProfile({ force: false });
    const stats = getStats();
    const prevCand =
      force && existing && existing.stepIndex === stepIndex && existing.suggestion
        ? existing.suggestion
        : '';

    const { systemPrompt, prompt } = buildPredictionPrompts({
      turnContext,
      dislikeRules: settings.dislikeRules || [],
      stats,
      customStyleNotes: settings.customStyleNotes || '',
      triggerPolicy: effectivePolicy,
      previousSuggestion: prevCand,
      customTemplate: settings.customPrompts?.predictorSystem || '',
    });

    const invokeModel = async (sys, usr) => {
      if (settings.provider === 'openai_compatible' && settings.customApi?.apiKey) {
        return generateViaOpenAiCompatible({
          baseUrl: settings.customApi.baseUrl,
          apiKey: settings.customApi.apiKey,
          model: settings.customApi.model,
          systemPrompt: sys,
          prompt: usr,
        });
      }
      return generateViaLanguageServer({
        systemPrompt: sys,
        prompt: usr,
        preferredModel: settings.antigravityModel || 'auto',
      });
    };

    let llmRes = await invokeModel(systemPrompt, prompt);
    let suggestion = sanitizeSuggestedPlaceholder(llmRes.text);

    // If user explicitly clicked manual regenerate (or 'always' policy) and model still returned NONE/filler, retry once forcing a concrete action
    if (effectivePolicy === 'always' && (suggestion === '__SKIP__' || !suggestion)) {
      llmRes = await invokeModel(
        systemPrompt,
        `${prompt}\n（补充强制要求：用户刚主动点击了手动生成按钮，严禁输出 NONE 或“好的明白了”等客套词，请直接给出 1 句具体的验证、测试或推进指令！）`
      );
      suggestion = sanitizeSuggestedPlaceholder(llmRes.text);
    }

    if (suggestion === '__SKIP__' || (!suggestion && effectivePolicy !== 'always')) {
      const skipped = recordSkippedStat(id, stepIndex, 'model_selective_skip');
      if (!mockTurnContext && shouldRefreshAiPersona(profile)) {
        await enrichStyleProfileWithAI({ force: false }).catch(() => {});
      }
      return { ok: true, skipped: true, prediction: skipped, profile };
    }

    if (!suggestion) {
      savePrediction(id, { stepIndex, status: 'empty', suggestion: '' });
      return { ok: false, reason: 'empty_model_output' };
    }

    if (!skipDelay && settings.delayMs > 0) {
      const elapsed = Date.now() - startedTurnEndAt;
      if (elapsed < settings.delayMs) {
        await sleep(settings.delayMs - elapsed);
      }
    }

    if (!mockTurnContext && resolvedTranscript) {
      const latestCheck = readRecentTurnContext(resolvedTranscript, settings.contextHistoryCount || 10);
      if (latestCheck && latestCheck.lastStepIndex > stepIndex) {
        return { ok: false, reason: 'superseded_by_newer_step' };
      }
    }

    const saved = savePrediction(id, {
      stepIndex,
      status: 'ready',
      suggestion,
      baselineUserText: (turnContext.latestUserRaw || '').slice(0, 200),
      baselineUserStep: turnContext.latestUserStepIndex ?? 0,
      modelUsed: llmRes.modelUsed,
      latencyMs: llmRes.latencyMs,
      generatedAt: Date.now(),
    });

    recordGeneratedStat({
      conversationId: id,
      stepIndex,
      suggestion,
      modelUsed: llmRes.modelUsed,
      latencyMs: llmRes.latencyMs,
    });

    if (!mockTurnContext && shouldRefreshAiPersona(profile)) {
      await enrichStyleProfileWithAI({ force: false }).catch(() => {});
    }

    return { ok: true, prediction: saved, profile };
  } catch (err) {
    savePrediction(id, {
      stepIndex,
      status: 'error',
      error: err?.message || String(err),
    });
    return { ok: false, reason: 'inference_error', error: err?.message || String(err) };
  }
}
