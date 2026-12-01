(() => {
  if (typeof window.__agGpCleanup === 'function') {
    try { window.__agGpCleanup(); } catch {}
  }
  window.__agGpComposerMounted = true;

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const CMD_PREFIX = '__AG_GP_CMD__:';

  let bridgeState = {
    enabled: true,
    settings: {
      enabled: true,
      enterBehavior: 'materialize',
      enableEnter: true,
      showComposerWand: true,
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
    if (document.getElementById('ag-gp-global-style')) return;
    const style = document.createElement('style');
    style.id = 'ag-gp-global-style';
    style.setAttribute('data-ag-localization-skip', 'true');
    style.textContent = `
      [data-testid="agent-input-box"][data-ag-gp-showing="true"] [data-lexical-placeholder="true"] {
        opacity: 0 !important;
        visibility: hidden !important;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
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
    // Primary check: Lexical RichTextPlugin only renders [data-lexical-placeholder="true"] when editor is completely empty
    const hasNativePlaceholder = Boolean(box.querySelector('[data-lexical-placeholder="true"]'));
    const rawText = (editorEl.textContent || '').replace(/[\u200b\ufeff]/g, '');
    if (rawText.length > 0) return false;

    // Also inspect __lexicalEditor state if attached
    const lex = editorEl.__lexicalEditor;
    if (lex && typeof lex.getEditorState === 'function') {
      try {
        let nonEmpty = false;
        lex.getEditorState().read(() => {
          const map = lex.getEditorState()._nodeMap;
          if (map && map.size > 2) {
            // More than root + 1 empty paragraph (e.g. mention pill or list item)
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

    // Place collapsed caret inside empty Lexical root if focus wasn't inside yet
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
    // Never chain execCommand + paste + beforeinput synchronously, or Lexical will queue 3 insertions!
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

    // Async fallback ONLY if Lexical is STILL empty after microtask + frame flush (60ms)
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
    // 1. Ghost Placeholder Shadow Host inside editorEl.parentElement
    const ghostHost = document.createElement('div');
    ghostHost.className = 'ag-gp-ghost-host';
    ghostHost.setAttribute('data-ag-localization-skip', 'true');
    ghostHost.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:1;overflow:hidden;';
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
          gap: 7px;
          overflow: hidden;
          white-space: nowrap;
          opacity: 0;
          transform: translateY(1px);
          transition: opacity 150ms cubic-bezier(0.22, 1, 0.36, 1), transform 150ms cubic-bezier(0.22, 1, 0.36, 1);
        }
        .ghost-line.visible {
          opacity: 1;
          transform: translateY(0);
        }
        .ghost-text {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          color: var(--gp-placeholder-fg, rgba(120, 128, 142, 0.72));
        }
      </style>
      <div id="line" class="ghost-line">
        <span id="txt" class="ghost-text"></span>
      </div>
    `;

    // 2. Subtle Sparkle Wand Trigger in Composer Footer
    const wandHost = document.createElement('div');
    wandHost.className = 'ag-gp-wand-host';
    wandHost.setAttribute('data-ag-localization-skip', 'true');
    wandHost.style.cssText = 'display:inline-flex;align-items:center;flex:0 0 auto;margin:0 2px;';
    const wandShadow = wandHost.attachShadow({ mode: 'open' });
    wandShadow.innerHTML = `
      <style>
        :host([hidden]) { display: none !important; }
        .wand-btn {
          appearance: none;
          border: 0;
          background: transparent;
          color: var(--wand-fg, rgba(120, 130, 148, 0.78));
          width: 24px;
          height: 24px;
          padding: 0;
          border-radius: 7px;
          corner-shape: squircle;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: background-color 140ms ease, color 140ms ease;
        }
        .wand-btn:hover {
          background: var(--wand-hover, rgba(128, 138, 156, 0.12));
          color: var(--wand-active, #3362f6);
        }
        :host([data-generating="true"]) .wand-btn {
          color: var(--wand-active, #3362f6);
          animation: gpPulse 1.2s ease-in-out infinite;
        }
        :host([data-ready="true"]) .wand-btn {
          color: var(--wand-active, #3362f6);
        }
        @keyframes gpPulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.42; transform: scale(0.88); }
        }
      </style>
      <button id="btn" type="button" class="wand-btn" title="Ghost Prompt：点击按你的说话风格重新生成建议">
        <svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 3l1.8 4.4L18.2 9.2l-4.4 1.8L12 15.4l-1.8-4.4L5.8 9.2l4.4-1.8L12 3z"/>
          <path d="M19 15l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9.9-2.1z"/>
        </svg>
      </button>
    `;

    const inst = {
      box,
      editorEl,
      ghostHost,
      ghostShadow,
      wandHost,
      wandShadow,
      conversationId: null,
      wasRunning: false,
      isComposing: false,
      activeSuggestion: '',
      activeStepIndex: -1,
      pendingMaterializedKey: '',
      lastMaterializedAt: 0,
      showing: false,
      cleanup() {},
    };

    wandShadow.getElementById('btn').addEventListener('click', (e) => {
      e.stopPropagation();
      if (!inst.conversationId) return;
      for (const k of Array.from(localDismissedKeys)) {
        if (k.startsWith(`${inst.conversationId}:`)) {
          localDismissedKeys.delete(k);
        }
      }
      inst.wandHost.setAttribute('data-generating', 'true');
      if (isLexicalEditorEmpty(inst.box, inst.editorEl)) {
        try { inst.editorEl.focus(); } catch {}
      }
      sendBridgeCmd({ cmd: 'regenerate', conversationId: inst.conversationId });
    });

    function captureSendSettlement() {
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
      requestAnimationFrame(() => renderComposerInstance(inst));
    };

    const onKeyDownCapture = (e) => {
      // Immediate send-time settlement when user presses Enter to send a non-empty message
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
      if (wandHost.isConnected) wandHost.remove();
      box.removeAttribute('data-ag-gp-showing');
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
    lineEl.style.lineHeight = cs.lineHeight;
    lineEl.style.letterSpacing = cs.letterSpacing;

    if (nativePh && parentRect && refRect.width > 0) {
      lineEl.style.top = `${Math.max(0, Math.round(refRect.top - parentRect.top))}px`;
      lineEl.style.left = `${Math.max(0, Math.round(refRect.left - parentRect.left))}px`;
      lineEl.style.right = `${Math.max(6, Math.round(parentRect.right - refRect.right))}px`;
    } else {
      const ecs = getComputedStyle(editorEl);
      lineEl.style.top = ecs.paddingTop || '8px';
      lineEl.style.left = ecs.paddingLeft || '8px';
      lineEl.style.right = ecs.paddingRight || '8px';
    }

    const dark = detectDarkTheme(box);
    if (dark) {
      inst.ghostHost.style.setProperty('--gp-placeholder-fg', 'rgba(226, 232, 240, 0.44)');
      inst.wandHost.style.setProperty('--wand-fg', 'rgba(203, 213, 225, 0.62)');
      inst.wandHost.style.setProperty('--wand-hover', 'rgba(255, 255, 255, 0.08)');
      inst.wandHost.style.setProperty('--wand-active', '#60a5fa');
    } else {
      inst.ghostHost.style.setProperty('--gp-placeholder-fg', 'rgba(24, 27, 34, 0.43)');
      inst.wandHost.style.setProperty('--wand-fg', 'rgba(71, 85, 105, 0.68)');
      inst.wandHost.style.setProperty('--wand-hover', 'rgba(15, 23, 42, 0.06)');
      inst.wandHost.style.setProperty('--wand-active', '#2563eb');
    }
  }

  function ensureMounts(inst) {
    const { box, editorEl, ghostHost, wandHost } = inst;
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

    const cfg = bridgeState.settings || {};
    if (cfg.showComposerWand === false || !bridgeState.enabled || !inst.conversationId) {
      wandHost.hidden = true;
      return;
    }

    const footer = box.querySelector('.agy-composer-footer, [data-agent-composer-root], [data-testid="input-box-bottom-toolbar"]');
    if (footer && footer.lastElementChild) {
      const rightGroup = footer.lastElementChild;
      const sendEl = rightGroup.querySelector('[data-testid="send-button"], .agy-send-button, [data-testid="input-cancel-button"]');
      let beforeNode = sendEl;
      while (beforeNode && beforeNode.parentElement !== rightGroup) {
        beforeNode = beforeNode.parentElement;
      }
      if (beforeNode && beforeNode.parentElement === rightGroup) {
        if (wandHost.parentElement !== rightGroup || wandHost.nextElementSibling !== beforeNode) {
          rightGroup.insertBefore(wandHost, beforeNode);
        }
      } else if (wandHost.parentElement !== rightGroup) {
        rightGroup.prepend(wandHost);
      }
      wandHost.hidden = (footer.clientWidth || 400) < 260;
    } else {
      wandHost.hidden = true;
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

    const isGen = Boolean(enabled && pred && pred.status === 'generating' && !running);
    const stepIdx = pred?.stepIndex ?? -1;
    const dismissKey = `${convId}:${stepIdx}`;
    const hasReadySuggestion = Boolean(
      enabled &&
      pred &&
      pred.status === 'ready' &&
      pred.suggestion &&
      !localDismissedKeys.has(dismissKey)
    );

    inst.wandHost.setAttribute('data-generating', String(isGen));
    inst.wandHost.setAttribute('data-ready', String(hasReadySuggestion));

    const canDisplayGhost = Boolean(
      hasReadySuggestion &&
      !running &&
      !inst.isComposing &&
      !isAutocompleteMenuOpen(inst.editorEl) &&
      isLexicalEditorEmpty(inst.box, inst.editorEl)
    );

    const lineEl = inst.ghostShadow.getElementById('line');
    const txtEl = inst.ghostShadow.getElementById('txt');

    if (canDisplayGhost) {
      inst.activeSuggestion = pred.suggestion;
      inst.activeStepIndex = stepIdx;
      inst.showing = true;
      syncGhostTypography(inst);
      txtEl.textContent = pred.suggestion;
      inst.box.setAttribute('data-ag-gp-showing', 'true');
      lineEl.classList.add('visible');
    } else {
      inst.showing = false;
      inst.activeSuggestion = '';
      inst.box.removeAttribute('data-ag-gp-showing');
      lineEl.classList.remove('visible');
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
      if (t && t.nodeType === 1 && (t.classList?.contains('ag-gp-ghost-host') || t.classList?.contains('ag-gp-wand-host'))) {
        continue;
      }
      scheduleSync();
      break;
    }
  });

  obs.observe(document.documentElement, {
    childList: true,
    subtree: true,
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
