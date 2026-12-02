(() => {
  if (typeof window.__agGpCleanup === 'function') {
    try { window.__agGpCleanup(); } catch {}
  }
  try {
    document.querySelectorAll('.ag-gp-wand-host, .ag-gp-ghost-host').forEach((el) => el.remove());
    document.querySelectorAll('[data-testid="agent-input-box"]').forEach((box) => {
      box.removeAttribute('data-ag-gp-showing');
      box.removeAttribute('data-ag-gp-inline');
    });
  } catch {}
  window.__agGpComposerMounted = true;

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const CMD_PREFIX = '__AG_GP_CMD__:';

  let bridgeState = {
    enabled: true,
    settings: {
      enabled: true,
      enterBehavior: 'materialize',
      enableEnter: true,
    },
    predictions: {},
  };

  // Track mounted composer instances keyed by [data-testid="agent-input-box"] element
  const composers = new Map();
  // Local optimistic dismissals/accepts so UI reacts in 0ms before IPC roundtrip
  const localDismissedKeys = new Set();

  function sendBridgeCmd(payload) {
    try {
      console.debug(CMD_PREFIX + JSON.stringify(payload));
    } catch {}
  }

  function ensureGlobalStyle() {
    let style = document.getElementById('ag-gp-global-style');
    if (!style) {
      style = document.createElement('style');
      style.id = 'ag-gp-global-style';
      style.setAttribute('data-ag-localization-skip', 'true');
      (document.head || document.documentElement).appendChild(style);
    }
    const desiredCss = `
      [data-testid="agent-input-box"][data-ag-gp-showing="true"] [data-lexical-placeholder="true"] {
        opacity: 0 !important;
        visibility: hidden !important;
      }
      [data-testid="agent-input-box"][data-ag-gp-inline="true"] [data-lexical-placeholder="true"] {
        opacity: 0 !important;
        pointer-events: none !important;
      }
    `;
    if (style.textContent !== desiredCss) {
      style.textContent = desiredCss;
    }
  }

  function isVisible(el) {
    return Boolean(
      el &&
      el.isConnected &&
      !el.closest('[hidden],[inert]') &&
      el.getClientRects().length > 0 &&
      getComputedStyle(el).visibility !== 'hidden'
    );
  }

  function detectDarkTheme(refEl) {
    const html = document.documentElement;
    if (html.classList.contains('dark')) return true;
    if (html.classList.contains('light')) return false;
    for (const el of [refEl, document.body, html].filter(Boolean)) {
      const bg = getComputedStyle(el).backgroundColor;
      const m = bg && bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (!m) continue;
      const alpha = m[4] === undefined ? 1 : Number(m[4]);
      if (alpha === 0) continue;
      const lum = (0.2126 * Number(m[1]) + 0.7152 * Number(m[2]) + 0.0722 * Number(m[3])) / 255;
      return lum < 0.5;
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? false;
  }

  function resolveConversationId(box) {
    if (!box || !box.isConnected) return null;
    const readId = (el) => {
      if (!el) return null;
      const v = el.getAttribute('data-cascade-id');
      return UUID_RE.test(v || '') ? v.toLowerCase() : null;
    };

    let branch = null;
    for (let el = box, hops = 0; el && el !== document.body && hops < 28; branch = el, el = el.parentElement, hops++) {
      if (el.matches('[data-testid="conversation-view"]')) {
        const cid = readId(el);
        if (cid) return cid;
      }
      const direct = readId(el);
      if (direct) return direct;

      if (branch) {
        for (const sib of el.children) {
          if (sib === branch || sib.contains(box) || !isVisible(sib)) continue;
          const sub = sib.matches('[data-testid="subagent-tab-conversation"],[data-testid="side-question-tab-conversation"]')
            ? sib
            : sib.querySelector('[data-testid="subagent-tab-conversation"],[data-testid="side-question-tab-conversation"]');
          if (sub && isVisible(sub)) return readId(sub);
        }
      }
      if (el.matches('[data-testid="side-question-tab-content"],[data-media-drop-scope="subpane"],aside,[role="tabpanel"],[data-pane-id]')) {
        return null;
      }
    }

    const pathMatch = location.pathname.match(/\/c\/([0-9a-f-]{36})/i);
    return pathMatch && UUID_RE.test(pathMatch[1]) ? pathMatch[1].toLowerCase() : null;
  }

  function isConversationRunning(box) {
    return Boolean(
      box.querySelector('[data-testid="input-cancel-button"], [data-testid="send-button-loading"], [data-testid="send-button-pending"]')
    );
  }

  function isAutocompleteMenuOpen(editorEl) {
    if (!editorEl) return false;
    if (editorEl.getAttribute('aria-expanded') === 'true') return true;
    return false;
  }

  function isLexicalEditorEmpty(box, editorEl) {
    if (!editorEl || !editorEl.isConnected) return false;
    const hasNativePlaceholder = Boolean(box.querySelector('[data-lexical-placeholder="true"]'));
    const rawText = (editorEl.textContent || '').replace(/[\u200b\ufeff]/g, '');
    if (rawText.length > 0) return false;

    const lex = editorEl.__lexicalEditor;
    if (lex && typeof lex.getEditorState === 'function') {
      try {
        let nonEmpty = false;
        lex.getEditorState().read(() => {
          const map = lex.getEditorState()._nodeMap;
          if (map && map.size > 2) {
            for (const node of map.values()) {
              if (node.__type && node.__type !== 'root' && node.__type !== 'paragraph') {
                nonEmpty = true;
                break;
              }
            }
          }
        });
        if (nonEmpty) return false;
      } catch {}
    }

    return hasNativePlaceholder || rawText.length === 0;
  }

  function materializeIntoLexical(box, editorEl, suggestionText, shouldAutoSend) {
    if (!editorEl || !suggestionText) return false;
    editorEl.focus({ preventScroll: true });

    try {
      const sel = window.getSelection();
      if (sel && !editorEl.contains(sel.anchorNode)) {
        const range = document.createRange();
        range.selectNodeContents(editorEl);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    } catch {}

    // IMPORTANT: Lexical reconciles DOM asynchronously inside microtasks!
    // Dispatch ONLY native execCommand('insertText') first, then verify AFTER 60ms reconciliation.
    let execAttempted = false;
    try {
      if (typeof document.execCommand === 'function') {
        document.execCommand('insertText', false, suggestionText);
        execAttempted = true;
      }
    } catch {}

    const checkText = () => (editorEl.textContent || '').replace(/[\u200b\ufeff]/g, '').trim();

    const triggerSendIfRequested = () => {
      if (!shouldAutoSend) return;
      requestAnimationFrame(() => {
        setTimeout(() => {
          const sendBtn = box.querySelector('[data-testid="send-button"]:not([disabled])');
          if (sendBtn) sendBtn.click();
        }, 40);
      });
    };

    if (!execAttempted) {
      try {
        const dt = new DataTransfer();
        dt.setData('text/plain', suggestionText);
        editorEl.dispatchEvent(
          new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })
        );
      } catch {}
      triggerSendIfRequested();
      return true;
    }

    setTimeout(() => {
      if (!checkText() && isLexicalEditorEmpty(box, editorEl)) {
        try {
          const dt = new DataTransfer();
          dt.setData('text/plain', suggestionText);
          editorEl.dispatchEvent(
            new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })
          );
        } catch {}
      }
      triggerSendIfRequested();
    }, 60);

    return true;
  }

  function createComposerInstance(box, editorEl) {
    // Unified Shadow Host inside editorEl.parentElement:
    // - Renders either the predicted Ghost Prompt OR the native placeholder + inline clickable "，✨ 生成建议"
    const ghostHost = document.createElement('div');
    ghostHost.className = 'ag-gp-ghost-host';
    ghostHost.setAttribute('data-ag-localization-skip', 'true');
    ghostHost.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:5;overflow:visible;';
    const ghostShadow = ghostHost.attachShadow({ mode: 'open' });
    ghostShadow.innerHTML = `
      <style>
        :host {
          display: block;
          pointer-events: none;
          user-select: none;
        }
        .ghost-line {
          position: absolute;
          left: 8px;
          right: 8px;
          top: 8px;
          display: flex;
          align-items: center;
          min-width: 0;
          overflow: visible;
          white-space: nowrap;
          pointer-events: none;
          opacity: 0;
        }
        .ghost-line.mode-suggestion {
          opacity: 1;
          transition: opacity 150ms var(--ease-cubic-out, cubic-bezier(0.23, 1, 0.32, 1));
        }
        .ghost-line.mode-inline {
          opacity: 1;
          transition: none;
        }
        .ghost-text {
          display: block;
          min-width: 0;
          max-width: 100%;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          pointer-events: none;
          color: var(--gp-placeholder-fg, rgba(120, 128, 142, 0.72));
        }
        .ph-wrap {
          display: inline-flex;
          align-items: center;
          min-width: 0;
          max-width: 100%;
          pointer-events: none;
          color: var(--gp-native-ph-fg, var(--gp-placeholder-fg, rgba(120, 128, 142, 0.72)));
        }
        .ph-wrap[hidden], .ghost-text[hidden] {
          display: none !important;
        }
        .base-ph {
          flex: 0 1 auto;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          pointer-events: none;
          color: inherit;
        }
        .inline-wand {
          appearance: none;
          border: 0;
          outline: none;
          background: transparent;
          box-shadow: none;
          font-family: inherit;
          font-size: inherit;
          font-weight: inherit;
          letter-spacing: inherit;
          line-height: 1.2;
          color: inherit;
          display: inline-flex;
          align-items: center;
          gap: 3.5px;
          flex: 0 0 auto;
          height: 22px;
          padding: 0 7.5px 0 6.5px;
          margin: -1px 0 -1px -3.5px;
          border-radius: var(--nux-radius-pill, 9999px);
          pointer-events: auto;
          cursor: pointer;
          transition:
            color 140ms var(--ease-cubic-out, cubic-bezier(0.23, 1, 0.32, 1)),
            background-color 140ms var(--ease-cubic-out, cubic-bezier(0.23, 1, 0.32, 1)),
            box-shadow 140ms var(--ease-cubic-out, cubic-bezier(0.23, 1, 0.32, 1));
        }
        .star-ico {
          display: block;
          flex: 0 0 auto;
          width: 0.92em;
          height: 0.92em;
          opacity: 0.86;
          transition: opacity 140ms var(--ease-cubic-out, cubic-bezier(0.23, 1, 0.32, 1));
        }
        .inline-wand:hover {
          color: var(--gp-wand-hover-fg, rgba(24, 27, 34, 0.72));
          background: var(--gp-wand-hover-bg, rgba(10, 10, 12, 0.052));
          box-shadow: var(--gp-wand-hover-rim, inset 0 0 0 0.5px rgba(10, 10, 12, 0.065));
        }
        .inline-wand:hover .star-ico {
          opacity: 1;
        }
        .inline-wand:active {
          background: var(--gp-wand-active-bg, rgba(10, 10, 12, 0.085));
        }
        .inline-wand[data-generating="true"] {
          color: var(--gp-wand-gen-fg, rgba(24, 27, 34, 0.62));
          background: var(--gp-wand-gen-bg, rgba(10, 10, 12, 0.038));
          box-shadow: var(--gp-wand-hover-rim, inset 0 0 0 0.5px rgba(10, 10, 12, 0.055));
          pointer-events: none;
          cursor: default;
        }
        .inline-wand[data-generating="true"] .star-ico {
          animation: gpBreathe 1.15s ease-in-out infinite;
        }
        @keyframes gpBreathe {
          0%, 100% { opacity: 0.92; }
          50% { opacity: 0.32; }
        }
      </style>
      <div id="line" class="ghost-line">
        <span id="txt" class="ghost-text"></span>
        <span id="ph-wrap" class="ph-wrap" hidden><span id="base-ph" class="base-ph"></span><button id="inline-wand" type="button" class="inline-wand" title="按你的说话风格生成下一句跟进建议"><svg class="star-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/></svg><span id="wand-label">生成建议</span></button></span>
      </div>
    `;

    const inst = {
      box,
      editorEl,
      ghostHost,
      ghostShadow,
      conversationId: null,
      wasRunning: false,
      isComposing: false,
      activeSuggestion: '',
      activeStepIndex: -1,
      pendingMaterializedKey: '',
      lastMaterializedAt: 0,
      manualGeneratingUntil: 0,
      manualRequestedSince: 0,
      nativePhSample: null,
      showing: false,
      cleanup() {},
    };

    const inlineWandBtn = ghostShadow.getElementById('inline-wand');
    inlineWandBtn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
    inlineWandBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!inst.conversationId) return;
      for (const k of Array.from(localDismissedKeys)) {
        if (k.startsWith(`${inst.conversationId}:`)) {
          localDismissedKeys.delete(k);
        }
      }
      const now = Date.now();
      inst.manualGeneratingUntil = now + 12000;
      inst.manualRequestedSince = now;
      if (isLexicalEditorEmpty(inst.box, inst.editorEl)) {
        try { inst.editorEl.focus({ preventScroll: true }); } catch {}
      }
      renderComposerInstance(inst);
      sendBridgeCmd({ cmd: 'regenerate', conversationId: inst.conversationId });
    });

    function captureSendSettlement() {
      inst.manualGeneratingUntil = 0;
      inst.manualRequestedSince = 0;
      if (!inst.conversationId) return;
      const outgoing = (inst.editorEl.textContent || '').replace(/[\u200b\ufeff]/g, '').trim();
      if (!outgoing) return;
      const keyUsed = inst.pendingMaterializedKey || '';
      inst.pendingMaterializedKey = '';
      sendBridgeCmd({
        cmd: 'settle_send',
        conversationId: inst.conversationId,
        text: outgoing,
        key: keyUsed,
      });
    }

    const onBoxClickCapture = (e) => {
      const target = e.target;
      if (!target || typeof target.closest !== 'function') return;
      const sendBtn = target.closest('[data-testid="send-button"], .agy-send-button');
      if (sendBtn && !sendBtn.disabled) {
        captureSendSettlement();
      }
    };

    const onCompStart = () => {
      inst.isComposing = true;
      renderComposerInstance(inst);
    };
    const onCompEnd = () => {
      inst.isComposing = false;
      renderComposerInstance(inst);
    };
    const onInputOrPaste = () => {
      renderComposerInstance(inst);
      requestAnimationFrame(() => renderComposerInstance(inst));
    };

    const onKeyDownCapture = (e) => {
      if (
        !inst.showing &&
        e.key === 'Enter' &&
        !e.shiftKey &&
        !inst.isComposing &&
        !e.isComposing &&
        e.keyCode !== 229 &&
        !isAutocompleteMenuOpen(inst.editorEl) &&
        !isLexicalEditorEmpty(inst.box, inst.editorEl)
      ) {
        captureSendSettlement();
        return;
      }

      if (!inst.showing || !inst.activeSuggestion) return;
      if (e.repeat) {
        if (e.key === 'Tab' || e.key === 'ArrowRight' || e.key === 'Enter') {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
        return;
      }
      if (Date.now() - inst.lastMaterializedAt < 350) return;
      if (inst.isComposing || e.isComposing || e.keyCode === 229) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      if (isAutocompleteMenuOpen(inst.editorEl)) return;
      if (!isLexicalEditorEmpty(inst.box, inst.editorEl)) {
        renderComposerInstance(inst);
        return;
      }

      const cfg = bridgeState.settings || {};
      const key = e.key;

      if (key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        const dKey = `${inst.conversationId}:${inst.activeStepIndex}`;
        localDismissedKeys.add(dKey);
        inst.manualRequestedSince = 0;
        inst.showing = false;
        inst.activeSuggestion = '';
        renderComposerInstance(inst);
        return;
      }

      const canTab = key === 'Tab';
      const canRight = key === 'ArrowRight';
      const canEnter = key === 'Enter' && cfg.enableEnter !== false;

      if (canTab || canRight || canEnter) {
        e.preventDefault();
        e.stopImmediatePropagation();
        inst.lastMaterializedAt = Date.now();
        const textToInsert = inst.activeSuggestion;
        const dKey = `${inst.conversationId}:${inst.activeStepIndex}`;
        localDismissedKeys.add(dKey);
        inst.manualRequestedSince = 0;
        inst.showing = false;
        inst.activeSuggestion = '';
        inst.pendingMaterializedKey = key;
        renderComposerInstance(inst);

        const shouldAutoSend = canEnter && cfg.enterBehavior === 'send';
        materializeIntoLexical(inst.box, inst.editorEl, textToInsert, shouldAutoSend);

        if (shouldAutoSend) {
          inst.pendingMaterializedKey = '';
          sendBridgeCmd({
            cmd: 'feedback',
            action: 'accept',
            key,
            conversationId: inst.conversationId,
          });
          sendBridgeCmd({
            cmd: 'settle_send',
            conversationId: inst.conversationId,
            text: textToInsert,
            key,
          });
        } else {
          sendBridgeCmd({
            cmd: 'feedback',
            action: 'materialize',
            key,
            conversationId: inst.conversationId,
          });
        }
      }
    };

    box.addEventListener('click', onBoxClickCapture, true);
    editorEl.addEventListener('compositionstart', onCompStart, true);
    editorEl.addEventListener('compositionend', onCompEnd, true);
    editorEl.addEventListener('beforeinput', onInputOrPaste, true);
    editorEl.addEventListener('input', onInputOrPaste, true);
    editorEl.addEventListener('keydown', onKeyDownCapture, true);

    inst.cleanup = () => {
      box.removeEventListener('click', onBoxClickCapture, true);
      editorEl.removeEventListener('compositionstart', onCompStart, true);
      editorEl.removeEventListener('compositionend', onCompEnd, true);
      editorEl.removeEventListener('beforeinput', onInputOrPaste, true);
      editorEl.removeEventListener('input', onInputOrPaste, true);
      editorEl.removeEventListener('keydown', onKeyDownCapture, true);
      if (ghostHost.isConnected) ghostHost.remove();
      box.removeAttribute('data-ag-gp-showing');
      box.removeAttribute('data-ag-gp-inline');
    };

    return inst;
  }

  function syncGhostTypography(inst) {
    const { box, editorEl, ghostShadow } = inst;
    const lineEl = ghostShadow.getElementById('line');
    if (!lineEl || !editorEl) return;

    const nativePh = box.querySelector('[data-lexical-placeholder="true"]');
    const refEl = nativePh || editorEl;
    const cs = getComputedStyle(refEl);
    const parentRect = editorEl.parentElement?.getBoundingClientRect();
    const refRect = refEl.getBoundingClientRect();

    lineEl.style.fontFamily = cs.fontFamily;
    lineEl.style.fontSize = cs.fontSize;
    lineEl.style.fontWeight = cs.fontWeight || '400';
    lineEl.style.lineHeight = cs.lineHeight;
    lineEl.style.letterSpacing = cs.letterSpacing;

    if (nativePh && parentRect && refRect.width > 0) {
      lineEl.style.top = `${Math.max(0, +(refRect.top - parentRect.top).toFixed(2))}px`;
      lineEl.style.left = `${Math.max(0, +(refRect.left - parentRect.left).toFixed(2))}px`;
      lineEl.style.right = `${Math.max(6, +(parentRect.right - refRect.right).toFixed(2))}px`;
      lineEl.style.minHeight = `${Math.max(18, +(refRect.height).toFixed(2))}px`;
    } else {
      const ecs = getComputedStyle(editorEl);
      lineEl.style.top = ecs.paddingTop || '8px';
      lineEl.style.left = ecs.paddingLeft || '8px';
      lineEl.style.right = ecs.paddingRight || '8px';
      lineEl.style.minHeight = cs.lineHeight || '22px';
    }

    const dark = detectDarkTheme(box);
    const defaultPhFg = dark ? 'rgba(226, 232, 240, 0.44)' : 'rgba(24, 27, 34, 0.43)';

    if (nativePh && !box.hasAttribute('data-ag-gp-inline') && !box.hasAttribute('data-ag-gp-showing')) {
      const op = parseFloat(cs.opacity ?? '1');
      if (cs.color && Number.isFinite(op) && op > 0.05) {
        inst.nativePhSample = { color: cs.color, opacity: op };
      }
    }

    let resolvedPhFg = defaultPhFg;
    if (inst.nativePhSample?.color) {
      const m = inst.nativePhSample.color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (m) {
        const r = Number(m[1]);
        const g = Number(m[2]);
        const b = Number(m[3]);
        const baseA = m[4] === undefined ? 1 : Number(m[4]);
        const effA = Math.min(1, Math.max(0.18, baseA * inst.nativePhSample.opacity));
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        // Guard against un-dimmed foreground fallback (e.g. opaque bright white in dark mode)
        const looksUndimmed = effA > 0.82 && ((dark && lum > 0.72) || (!dark && lum < 0.28));
        if (!looksUndimmed) {
          resolvedPhFg = `rgba(${r}, ${g}, ${b}, ${+effA.toFixed(3)})`;
        }
      }
    }

    inst.ghostHost.style.setProperty('--gp-placeholder-fg', resolvedPhFg);
    inst.ghostHost.style.setProperty('--gp-native-ph-fg', resolvedPhFg);
    if (dark) {
      inst.ghostHost.style.setProperty(
        '--gp-wand-hover-fg',
        'color-mix(in srgb, var(--foreground, #e5e7eb) 80%, transparent)'
      );
      inst.ghostHost.style.setProperty(
        '--gp-wand-hover-bg',
        'color-mix(in srgb, var(--foreground, #ffffff) 7.5%, transparent)'
      );
      inst.ghostHost.style.setProperty('--gp-wand-hover-rim', 'inset 0 0 0 0.5px rgba(255, 255, 255, 0.085)');
      inst.ghostHost.style.setProperty(
        '--gp-wand-active-bg',
        'color-mix(in srgb, var(--foreground, #ffffff) 11.5%, transparent)'
      );
      inst.ghostHost.style.setProperty(
        '--gp-wand-gen-fg',
        'color-mix(in srgb, var(--foreground, #e5e7eb) 66%, transparent)'
      );
      inst.ghostHost.style.setProperty(
        '--gp-wand-gen-bg',
        'color-mix(in srgb, var(--foreground, #ffffff) 5%, transparent)'
      );
    } else {
      inst.ghostHost.style.setProperty(
        '--gp-wand-hover-fg',
        'color-mix(in srgb, var(--foreground, #18181b) 72%, transparent)'
      );
      inst.ghostHost.style.setProperty(
        '--gp-wand-hover-bg',
        'color-mix(in srgb, var(--foreground, #0a0a0c) 5.5%, transparent)'
      );
      inst.ghostHost.style.setProperty('--gp-wand-hover-rim', 'inset 0 0 0 0.5px rgba(10, 10, 12, 0.065)');
      inst.ghostHost.style.setProperty(
        '--gp-wand-active-bg',
        'color-mix(in srgb, var(--foreground, #0a0a0c) 8.8%, transparent)'
      );
      inst.ghostHost.style.setProperty(
        '--gp-wand-gen-fg',
        'color-mix(in srgb, var(--foreground, #18181b) 62%, transparent)'
      );
      inst.ghostHost.style.setProperty(
        '--gp-wand-gen-bg',
        'color-mix(in srgb, var(--foreground, #0a0a0c) 3.8%, transparent)'
      );
    }
  }

  function ensureMounts(inst) {
    const { editorEl, ghostHost } = inst;
    const editorContainer = editorEl.parentElement;
    if (editorContainer) {
      const cs = getComputedStyle(editorContainer);
      if (cs.position === 'static') {
        editorContainer.style.position = 'relative';
      }
      if (ghostHost.parentElement !== editorContainer) {
        editorContainer.appendChild(ghostHost);
      }
    }
  }

  function renderComposerInstance(inst) {
    if (!inst.box.isConnected || !inst.editorEl.isConnected) return;
    ensureMounts(inst);

    const enabled = Boolean(bridgeState.enabled && bridgeState.settings?.enabled !== false);
    const convId = inst.conversationId;
    const pred = convId && bridgeState.predictions ? bridgeState.predictions[convId] : null;
    const running = isConversationRunning(inst.box);

    // Detect live turn completion (RUNNING -> IDLE) as backup trigger
    if (inst.wasRunning && !running && convId && enabled) {
      sendBridgeCmd({ cmd: 'turn_ended', conversationId: convId });
    }
    inst.wasRunning = running;

    const now = Date.now();
    if (pred && pred.status !== 'generating' && (pred.updatedAt || 0) >= inst.manualRequestedSince && inst.manualRequestedSince > 0) {
      inst.manualGeneratingUntil = 0;
    }
    const isManualGen = Boolean(
      enabled &&
      inst.manualGeneratingUntil > now &&
      (!pred || pred.status === 'generating' || (pred.updatedAt || 0) < inst.manualRequestedSince)
    );

    const stepIdx = pred?.stepIndex ?? -1;
    const dismissKey = `${convId}:${stepIdx}`;
    const allowWhileRunning =
      inst.manualRequestedSince > 0 && Number(pred?.generatedAt || pred?.updatedAt || 0) >= inst.manualRequestedSince;

    const hasReadySuggestion = Boolean(
      enabled &&
      pred &&
      pred.status === 'ready' &&
      pred.suggestion &&
      !localDismissedKeys.has(dismissKey)
    );

    const editorEmpty = isLexicalEditorEmpty(inst.box, inst.editorEl);
    const canOverlay = Boolean(
      enabled &&
      !inst.isComposing &&
      !isAutocompleteMenuOpen(inst.editorEl) &&
      editorEmpty
    );

    const canDisplayGhost = Boolean(
      canOverlay &&
      hasReadySuggestion &&
      (!running || allowWhileRunning) &&
      !isManualGen
    );

    const nativePh = inst.box.querySelector('[data-lexical-placeholder="true"]');
    const rawPhText = (nativePh?.textContent || '').trim();
    const canDisplayInlineTrigger = Boolean(
      canOverlay &&
      !canDisplayGhost &&
      convId &&
      nativePh &&
      rawPhText.length > 0
    );

    const lineEl = inst.ghostShadow.getElementById('line');
    const txtEl = inst.ghostShadow.getElementById('txt');
    const phWrapEl = inst.ghostShadow.getElementById('ph-wrap');
    const basePhEl = inst.ghostShadow.getElementById('base-ph');
    const inlineWandEl = inst.ghostShadow.getElementById('inline-wand');
    const wandLabelEl = inst.ghostShadow.getElementById('wand-label');

    if (canDisplayGhost) {
      inst.activeSuggestion = pred.suggestion;
      inst.activeStepIndex = stepIdx;
      inst.showing = true;
      syncGhostTypography(inst);
      txtEl.textContent = pred.suggestion;
      txtEl.hidden = false;
      phWrapEl.hidden = true;
      inst.box.setAttribute('data-ag-gp-showing', 'true');
      inst.box.removeAttribute('data-ag-gp-inline');
      lineEl.classList.remove('mode-inline');
      lineEl.classList.add('mode-suggestion');
    } else if (canDisplayInlineTrigger) {
      inst.showing = false;
      inst.activeSuggestion = '';
      syncGhostTypography(inst);
      const cleanPh = rawPhText.replace(/[，,。.!！?？\s]+$/, '');
      const hasCjk = /[\u4e00-\u9fff]/.test(cleanPh);
      basePhEl.textContent = `${cleanPh}${hasCjk ? '，' : ', '}`;
      wandLabelEl.textContent = isManualGen
        ? (hasCjk ? '生成中...' : 'Generating...')
        : (hasCjk ? '生成建议' : 'Suggest');
      inlineWandEl.setAttribute('data-generating', String(isManualGen));
      txtEl.hidden = true;
      phWrapEl.hidden = false;
      inst.box.removeAttribute('data-ag-gp-showing');
      inst.box.setAttribute('data-ag-gp-inline', 'true');
      lineEl.classList.remove('mode-suggestion');
      lineEl.classList.add('mode-inline');
    } else {
      inst.showing = false;
      inst.activeSuggestion = '';
      txtEl.hidden = true;
      phWrapEl.hidden = true;
      inst.box.removeAttribute('data-ag-gp-showing');
      inst.box.removeAttribute('data-ag-gp-inline');
      lineEl.classList.remove('mode-suggestion', 'mode-inline');
    }
  }

  function syncAllComposers() {
    ensureGlobalStyle();
    const boxes = Array.from(document.querySelectorAll('[data-testid="agent-input-box"]')).filter(isVisible);
    const activeBoxes = new Set(boxes);

    for (const [box, inst] of composers.entries()) {
      const currentEditor = box.querySelector('[contenteditable="true"][data-lexical-editor="true"]');
      if (!activeBoxes.has(box) || !currentEditor || currentEditor !== inst.editorEl) {
        inst.cleanup();
        composers.delete(box);
      }
    }

    for (const box of boxes) {
      const editorEl = box.querySelector('[contenteditable="true"][data-lexical-editor="true"]');
      if (!editorEl) continue;

      let inst = composers.get(box);
      if (!inst) {
        inst = createComposerInstance(box, editorEl);
        composers.set(box, inst);
      }

      const nextConvId = resolveConversationId(box);
      if (nextConvId !== inst.conversationId) {
        inst.conversationId = nextConvId;
        inst.wasRunning = isConversationRunning(box);
        inst.manualGeneratingUntil = 0;
        inst.manualRequestedSince = 0;
        if (nextConvId) {
          sendBridgeCmd({ cmd: 'watch', conversationId: nextConvId });
        }
      }

      renderComposerInstance(inst);
    }
  }

  window.__agGpPushState = (nextState) => {
    if (!nextState || typeof nextState !== 'object') return;
    bridgeState = {
      enabled: nextState.enabled !== false,
      settings: {
        ...bridgeState.settings,
        ...(nextState.settings || {}),
      },
      predictions: {
        ...bridgeState.predictions,
        ...(nextState.predictions || {}),
      },
    };
    syncAllComposers();
  };

  let rafPending = false;
  function scheduleSync() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      syncAllComposers();
    });
  }

  const obs = new MutationObserver((records) => {
    for (let i = 0; i < records.length; i++) {
      const t = records[i].target;
      const el = t && t.nodeType === 1 ? t : t?.parentElement;
      if (el && el.classList?.contains('ag-gp-ghost-host')) {
        continue;
      }
      scheduleSync();
      break;
    }
  });

  obs.observe(document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['data-cascade-id', 'data-testid', 'aria-expanded', 'hidden', 'class'],
  });

  window.addEventListener('resize', scheduleSync);
  window.addEventListener('popstate', scheduleSync);
  document.addEventListener('focusin', scheduleSync);
  const pollTimer = setInterval(syncAllComposers, 1100);

  window.__agGpCleanup = () => {
    obs.disconnect();
    clearInterval(pollTimer);
    window.removeEventListener('resize', scheduleSync);
    window.removeEventListener('popstate', scheduleSync);
    document.removeEventListener('focusin', scheduleSync);
    for (const inst of composers.values()) {
      inst.cleanup();
    }
    composers.clear();
  };

  syncAllComposers();
  sendBridgeCmd({ cmd: 'sync' });
})();
