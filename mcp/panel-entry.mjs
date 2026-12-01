import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';
import { buildSharedControllerScript } from './studio-template.mjs';

const app = new App({ name: 'Ghost Prompt', version: '1.0.0' }, {});

function syncTheme(themeHint) {
  if (themeHint === 'dark' || themeHint === 'light') {
    document.documentElement.dataset.theme = themeHint;
    return;
  }
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--color-background-primary').trim();
  if (bg.startsWith('#')) {
    const hex = bg.slice(1);
    const full = hex.length === 3 ? hex.split('').map((c) => c + c).join('') : hex;
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    if (!Number.isNaN(r)) {
      document.documentElement.dataset.theme = 0.299 * r + 0.587 * g + 0.114 * b < 128 ? 'dark' : 'light';
    }
  }
}

let uiHandle = null;

async function callAppTool(name, args = {}) {
  const res = await app.callServerTool({ name, arguments: args });
  return res?.structuredContent || {};
}

app.ontoolresult = (result) => {
  if (result?.structuredContent && uiHandle) {
    uiHandle.renderSnapshot(result.structuredContent);
  }
};

app.onhostcontextchanged = (ctx) => {
  if (ctx?.theme) {
    applyDocumentTheme(ctx.theme);
    syncTheme(ctx.theme);
  }
  if (ctx?.styles?.variables) {
    applyHostStyleVariables(ctx.styles.variables);
    syncTheme(ctx?.theme);
  }
};

const attachUI = buildSharedControllerScript();

(async () => {
  await app.connect();
  const hostCtx = app.getHostContext();
  if (hostCtx?.theme) applyDocumentTheme(hostCtx.theme);
  if (hostCtx?.styles?.variables) applyHostStyleVariables(hostCtx.styles.variables);
  syncTheme(hostCtx?.theme);

  uiHandle = attachUI({
    getSnapshot: () => callAppTool('gp_app_snapshot', {}),
    updateSettings: (patch) => callAppTool('gp_app_update_settings', { patch }),
    refreshProfile: () => callAppTool('gp_app_refresh_profile', {}),
    runDemoPredict: () => callAppTool('gp_app_demo_predict', {}),
  });
})();
