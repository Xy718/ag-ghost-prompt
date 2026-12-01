#!/usr/bin/env node
/**
 * CLI entrypoint for AG Ghost Prompt core operations:
 * - node core/cli.mjs trigger --conversation <id> [--transcript <path>] [--force]
 * - node core/cli.mjs profile [--refresh]
 * - node core/cli.mjs state [--conversation <id>]
 */
import { generatePredictionForConversation } from './predictor.mjs';
import {
  getPrediction,
  getSettings,
  getStats,
  isEffectiveEnabled,
  markPredictionFeedback,
  updateSettings,
} from './state-store.mjs';
import {
  buildUserStyleProfile,
  enrichStyleProfileWithAI,
} from './style-profiler.mjs';

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(a);
    }
  }
  return { cmd: positional[0] || 'state', flags };
}

const { cmd, flags } = parseArgs(process.argv.slice(2));

if (cmd === 'trigger') {
  const res = await generatePredictionForConversation({
    conversationId: String(flags.conversation || ''),
    transcriptPath: String(flags.transcript || ''),
    force: Boolean(flags.force),
    skipDelay: Boolean(flags['skip-delay']),
  });
  console.log(JSON.stringify(res, null, 2));
  process.exit(0);
}

if (cmd === 'profile') {
  const profile = flags.refresh
    ? await enrichStyleProfileWithAI({ force: true })
    : buildUserStyleProfile({ force: false });
  console.log(JSON.stringify(profile, null, 2));
  process.exit(0);
}

if (cmd === 'feedback') {
  const res = markPredictionFeedback(
    String(flags.conversation || ''),
    String(flags.action || 'accept'),
    String(flags.key || '')
  );
  console.log(JSON.stringify({ ok: Boolean(res), prediction: res }, null, 2));
  process.exit(0);
}

if (cmd === 'set') {
  const patch = flags.json ? JSON.parse(String(flags.json)) : {};
  console.log(JSON.stringify(updateSettings(patch), null, 2));
  process.exit(0);
}

console.log(
  JSON.stringify(
    {
      effectiveEnabled: isEffectiveEnabled(),
      settings: getSettings(),
      stats: getStats(),
      prediction: flags.conversation ? getPrediction(String(flags.conversation)) : null,
    },
    null,
    2
  )
);
