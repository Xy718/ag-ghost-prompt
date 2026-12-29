/**
 * Shared Studio UI template for AG Ghost Prompt v1.2
 * Minimalist Linear / Cursor Settings / Apple Onyx aesthetic:
 * - Left sidebar rail + pure borderless canvas (zero nested card-in-card clutter)
 * - Unified full-width document prompt editor with 500ms debounced auto-save, in-place preview toggle & variable popover
 */
export function buildStudioStyles() {
  return `
  :root {
    color-scheme: light;
    --gp-bg: var(--color-background-primary, var(--background, #ffffff));
    --gp-rail: color-mix(in srgb, var(--gp-fg) 2.2%, var(--gp-bg));
    --gp-subtle: color-mix(in srgb, var(--gp-fg) 3.2%, var(--gp-bg));
    --gp-surface: #ffffff;
    --gp-fg: var(--color-text-primary, var(--foreground, #18181b));
    --gp-fg-2: var(--secondary-foreground, #3f3f46);
    --gp-muted: var(--color-text-secondary, var(--muted-foreground, #71717a));
    --gp-faint: color-mix(in srgb, var(--gp-fg) 38%, transparent);
    --gp-border: rgba(10, 10, 12, 0.08);
    --gp-border-strong: rgba(10, 10, 12, 0.14);
    --gp-hover: rgba(10, 10, 12, 0.045);
    --gp-active-nav: rgba(10, 10, 12, 0.065);
    --gp-seg-track: rgba(10, 10, 12, 0.048);
    --gp-seg-thumb: #ffffff;
    --gp-seg-shadow: 0 1px 2px rgba(10, 10, 12, 0.08), 0 0 0 0.5px rgba(10, 10, 12, 0.06);
    --gp-ok: #15803d;
    --gp-ok-bg: rgba(21, 128, 61, 0.08);
    --gp-warn: #b45309;
    --gp-warn-bg: rgba(180, 83, 9, 0.08);
    --gp-pop-shadow: 0 12px 32px -6px rgba(10, 10, 12, 0.14), 0 2px 6px rgba(10, 10, 12, 0.06);
    --gp-font: var(--font-sans, var(--font-family, -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif));
    --gp-mono: var(--editor-font-family, "SF Mono", ui-monospace, Menlo, Consolas, monospace);
    --gp-ease: cubic-bezier(0.23, 1, 0.32, 1);
  }

  :root[data-theme="dark"] {
    color-scheme: dark;
    --gp-bg: var(--color-background-primary, var(--background, #101010));
    --gp-rail: #131315;
    --gp-subtle: rgba(255, 255, 255, 0.032);
    --gp-surface: #161618;
    --gp-fg: var(--color-text-primary, var(--foreground, #ededef));
    --gp-fg-2: var(--secondary-foreground, #c4c4ca);
    --gp-muted: var(--color-text-secondary, var(--muted-foreground, #8a8a93));
    --gp-faint: rgba(237, 237, 239, 0.42);
    --gp-border: rgba(255, 255, 255, 0.075);
    --gp-border-strong: rgba(255, 255, 255, 0.13);
    --gp-hover: rgba(255, 255, 255, 0.055);
    --gp-active-nav: rgba(255, 255, 255, 0.085);
    --gp-seg-track: rgba(255, 255, 255, 0.055);
    --gp-seg-thumb: #242529;
    --gp-seg-shadow: 0 1px 3px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.08);
    --gp-ok: #4ade80;
    --gp-ok-bg: rgba(74, 222, 128, 0.11);
    --gp-warn: #fbbf24;
    --gp-warn-bg: rgba(251, 191, 36, 0.11);
    --gp-pop-shadow: 0 16px 38px -8px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.1);
  }

  * {
    box-sizing: border-box;
    scrollbar-width: thin;
  }

  html, body {
    margin: 0;
    padding: 0;
    height: 100%;
    background: var(--gp-bg);
    color: var(--gp-fg);
    font-family: var(--gp-font);
    font-size: 13px;
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
  }

  button, input, select, textarea {
    font: inherit;
    color: inherit;
  }

  [hidden] {
    display: none !important;
  }

  /* App Shell: Left Rail + Clean Canvas */
  .app-layout {
    display: grid;
    grid-template-columns: 212px minmax(0, 1fr);
    height: 100vh;
    width: 100%;
    overflow: hidden;
  }

  .sidebar {
    background: var(--gp-rail);
    border-right: 1px solid var(--gp-border);
    padding: 20px 12px 16px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    user-select: none;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 0 8px 18px;
  }

  .brand-mark {
    width: 24px;
    height: 24px;
    border-radius: 7px;
    corner-shape: squircle;
    background: var(--gp-fg);
    color: var(--gp-bg);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
  }

  .brand-title {
    font-size: 13.5px;
    font-weight: 640;
    letter-spacing: -0.01em;
  }

  .nav-list {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .nav-item {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--gp-muted);
    width: 100%;
    height: 33px;
    padding: 0 10px;
    border-radius: 8px;
    corner-shape: squircle;
    display: flex;
    align-items: center;
    gap: 9px;
    font-size: 12.5px;
    font-weight: 520;
    cursor: pointer;
    text-align: left;
    transition: background-color 120ms ease, color 120ms ease;
  }

  .nav-item:hover {
    background: var(--gp-hover);
    color: var(--gp-fg);
  }

  .nav-item.active {
    background: var(--gp-active-nav);
    color: var(--gp-fg);
    font-weight: 590;
  }

  .nav-ico {
    width: 15px;
    height: 15px;
    opacity: 0.78;
    flex: none;
  }
  .nav-item.active .nav-ico {
    opacity: 1;
  }

  .custom-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--gp-fg);
    margin-left: auto;
    opacity: 0.65;
  }

  .rail-footer {
    padding: 12px 8px 0;
    border-top: 1px solid var(--gp-border);
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 11.5px;
    color: var(--gp-muted);
  }

  .status-line {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .status-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--gp-ok);
    flex: none;
  }
  .status-dot.warn {
    background: var(--gp-warn);
  }

  /* Responsive Compact Mode (< 680px Aux Pane) */
  @media (max-width: 680px) {
    .app-layout {
      grid-template-columns: 1fr;
      grid-template-rows: auto minmax(0, 1fr);
    }
    .sidebar {
      border-right: 0;
      border-bottom: 1px solid var(--gp-border);
      padding: 10px 14px;
      flex-direction: row;
      align-items: center;
      gap: 10px;
      overflow-x: auto;
    }
    .brand, .rail-footer {
      display: none;
    }
    .nav-list {
      flex-direction: row;
      gap: 4px;
    }
    .nav-item {
      width: auto;
      height: 29px;
      white-space: nowrap;
    }
  }

  /* Right Content Stage */
  .stage-scroll {
    overflow-y: auto;
    height: 100%;
    padding: 34px 44px 64px;
  }
  @media (max-width: 680px) {
    .stage-scroll {
      padding: 20px 18px 48px;
    }
  }

  .stage-inner {
    max-width: 760px;
    margin: 0 auto;
  }

  .page-hd {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 24px;
  }

  .page-title {
    font-size: 19px;
    font-weight: 640;
    letter-spacing: -0.02em;
    line-height: 1.25;
    margin: 0;
  }

  .page-desc {
    font-size: 12.5px;
    color: var(--gp-muted);
    margin: 5px 0 0;
    line-height: 1.5;
  }

  .section-label {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--gp-muted);
    margin: 24px 0 8px;
    letter-spacing: 0.01em;
  }
  .section-label:first-child {
    margin-top: 0;
  }

  /* Grouped Settings Frame (Clean Apple / Linear Rows — Zero Nested Card Clutter) */
  .group-frame {
    border: 1px solid var(--gp-border);
    border-radius: 12px;
    corner-shape: squircle;
    background: var(--gp-surface);
    overflow: hidden;
  }

  .setting-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 13px 16px;
    border-bottom: 1px solid var(--gp-border);
  }
  .setting-row:last-child {
    border-bottom: 0;
  }
  @media (max-width: 560px) {
    .setting-row {
      flex-direction: column;
      align-items: flex-start;
      gap: 9px;
    }
  }

  .row-title {
    font-size: 13px;
    font-weight: 540;
    color: var(--gp-fg);
  }

  .row-desc {
    font-size: 11.5px;
    color: var(--gp-muted);
    margin-top: 2px;
    line-height: 1.42;
  }

  /* Onyx Monochrome Switch */
  .onyx-switch {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    user-select: none;
    font-size: 12.5px;
    font-weight: 530;
  }
  .onyx-switch input {
    appearance: none;
    width: 34px;
    height: 19px;
    border-radius: 9999px;
    background: color-mix(in srgb, var(--gp-fg) 18%, transparent);
    position: relative;
    cursor: pointer;
    margin: 0;
    transition: background-color 160ms var(--gp-ease);
  }
  .onyx-switch input::after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 15px;
    height: 15px;
    border-radius: 50%;
    background: var(--gp-bg);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
    transition: transform 160ms var(--gp-ease);
  }
  .onyx-switch input:checked {
    background: var(--gp-fg);
  }
  .onyx-switch input:checked::after {
    transform: translateX(15px);
  }

  /* Segmented Control */
  .seg {
    display: inline-flex;
    padding: 2.5px;
    background: var(--gp-seg-track);
    border-radius: 8px;
    corner-shape: squircle;
    gap: 2px;
    flex: none;
  }

  .seg-btn {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--gp-muted);
    height: 25px;
    padding: 0 10px;
    border-radius: 6px;
    corner-shape: squircle;
    font-size: 12px;
    font-weight: 520;
    cursor: pointer;
    white-space: nowrap;
    transition: color 120ms ease, background-color 120ms ease;
  }
  .seg-btn:hover {
    color: var(--gp-fg);
  }
  .seg-btn.active {
    background: var(--gp-seg-thumb);
    color: var(--gp-fg);
    font-weight: 570;
    box-shadow: var(--gp-seg-shadow);
  }

  /* Stepper & Custom Select */
  .stepper {
    display: inline-flex;
    align-items: center;
    height: 29px;
    border: 1px solid var(--gp-border-strong);
    border-radius: 8px;
    corner-shape: squircle;
    background: var(--gp-bg);
    overflow: hidden;
  }
  .step-btn {
    appearance: none;
    border: 0;
    background: transparent;
    width: 26px;
    height: 100%;
    cursor: pointer;
    color: var(--gp-muted);
    font-size: 14px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .step-btn:hover {
    background: var(--gp-hover);
    color: var(--gp-fg);
  }
  .step-input {
    width: 38px;
    height: 100%;
    border: 0;
    border-inline: 1px solid var(--gp-border);
    background: transparent;
    text-align: center;
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    outline: none;
    -moz-appearance: textfield;
  }
  .step-input::-webkit-outer-spin-button,
  .step-input::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
  }

  .select-wrap {
    position: relative;
    min-width: 270px;
    max-width: 100%;
  }
  .clean-select {
    appearance: none;
    width: 100%;
    height: 31px;
    padding: 0 28px 0 10px;
    border-radius: 8px;
    corner-shape: squircle;
    border: 1px solid var(--gp-border-strong);
    background: var(--gp-bg);
    font-size: 12.5px;
    outline: none;
    cursor: pointer;
    transition: border-color 130ms ease;
  }
  .clean-select:hover, .clean-select:focus {
    border-color: color-mix(in srgb, var(--gp-fg) 35%, transparent);
  }
  .select-caret {
    position: absolute;
    right: 9px;
    top: 50%;
    transform: translateY(-50%);
    pointer-events: none;
    color: var(--gp-muted);
  }

  .clean-input {
    width: 100%;
    height: 31px;
    padding: 0 10px;
    border-radius: 8px;
    corner-shape: squircle;
    border: 1px solid var(--gp-border-strong);
    background: var(--gp-bg);
    font-size: 12.5px;
    outline: none;
    transition: border-color 130ms ease;
  }
  .clean-input:focus {
    border-color: color-mix(in srgb, var(--gp-fg) 38%, transparent);
  }

  /* Subtle Buttons */
  .btn-quiet {
    appearance: none;
    border: 1px solid var(--gp-border-strong);
    background: var(--gp-bg);
    color: var(--gp-fg);
    height: 28px;
    padding: 0 11px;
    border-radius: 7px;
    corner-shape: squircle;
    font-size: 12px;
    font-weight: 540;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 120ms ease, border-color 120ms ease, opacity 120ms ease;
  }
  .btn-quiet:hover {
    background: var(--gp-hover);
  }
  .btn-quiet:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .btn-text {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--gp-muted);
    height: 27px;
    padding: 0 8px;
    border-radius: 6px;
    font-size: 12px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    transition: color 120ms ease, background-color 120ms ease;
  }
  .btn-text:hover {
    color: var(--gp-fg);
    background: var(--gp-hover);
  }

  /* Realistic Onyx Composer Preview */
  .composer-preview {
    border: 1px solid var(--gp-border-strong);
    border-radius: 18px;
    background: var(--gp-surface);
    padding: 13px 15px 10px;
    box-shadow: 0 2px 10px -2px rgba(0, 0, 0, 0.04);
    transition: border-color 140ms ease;
  }
  .composer-preview:focus-within {
    border-color: color-mix(in srgb, var(--gp-fg) 28%, transparent);
  }

  .composer-line {
    position: relative;
    min-height: 24px;
    display: flex;
    align-items: center;
  }

  .composer-input {
    width: 100%;
    border: 0;
    outline: none;
    background: transparent;
    font-size: 13.5px;
    line-height: 22px;
    padding: 0;
    margin: 0;
    position: relative;
    z-index: 2;
  }

  .composer-ghost-layer {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    white-space: nowrap;
    overflow: visible;
    pointer-events: none;
    color: var(--gp-faint);
    font-size: 13.5px;
    line-height: 22px;
    z-index: 3;
  }

  .composer-inline-pill {
    appearance: none;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    line-height: 1.2;
    display: inline-flex;
    align-items: center;
    gap: 3.5px;
    height: 22px;
    padding: 0 7.5px 0 6.5px;
    margin: -1px 0 -1px -3px;
    border-radius: 9999px;
    pointer-events: auto;
    cursor: pointer;
    transition: color 130ms ease, background-color 130ms ease, box-shadow 130ms ease;
  }
  .composer-inline-pill:hover {
    color: var(--gp-fg-2);
    background: var(--gp-hover);
    box-shadow: inset 0 0 0 0.5px var(--gp-border-strong);
  }

  .composer-bar {
    margin-top: 10px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 11.5px;
    color: var(--gp-muted);
  }

  .kbd {
    display: inline-flex;
    align-items: center;
    height: 17px;
    padding: 0 5px;
    border-radius: 4px;
    background: var(--gp-subtle);
    border: 1px solid var(--gp-border);
    font-family: var(--gp-mono);
    font-size: 10.5px;
    color: var(--gp-fg-2);
  }

  /* Unified Document Prompt Editor (Linear / Cursor Rules Style) */
  .doc-frame {
    border: 1px solid var(--gp-border-strong);
    border-radius: 12px;
    corner-shape: squircle;
    background: var(--gp-surface);
    position: relative;
  }

  .doc-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 8px 12px;
    border-bottom: 1px solid var(--gp-border);
    background: var(--gp-subtle);
    border-top-left-radius: 11px;
    border-top-right-radius: 11px;
    flex-wrap: wrap;
  }

  .doc-tabs {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }

  .doc-tab {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--gp-muted);
    height: 28px;
    padding: 0 10px;
    border-radius: 7px;
    corner-shape: squircle;
    font-size: 12.5px;
    font-weight: 530;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    transition: color 120ms ease, background-color 120ms ease;
  }
  .doc-tab:hover {
    color: var(--gp-fg);
  }
  .doc-tab.active {
    background: var(--gp-seg-thumb);
    color: var(--gp-fg);
    font-weight: 600;
    box-shadow: var(--gp-seg-shadow);
  }

  .doc-actions {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .save-indicator {
    font-size: 11.5px;
    color: var(--gp-muted);
    padding: 0 4px;
    white-space: nowrap;
  }
  .save-indicator.saving {
    color: var(--gp-warn);
  }
  .save-indicator.saved {
    color: var(--gp-ok);
  }

  /* Variable Insert Popover */
  .pop-anchor {
    position: relative;
  }
  .var-popover {
    position: absolute;
    right: 0;
    top: calc(100% + 6px);
    width: 268px;
    background: var(--gp-surface);
    border: 1px solid var(--gp-border-strong);
    border-radius: 10px;
    corner-shape: squircle;
    box-shadow: var(--gp-pop-shadow);
    padding: 5px;
    z-index: 40;
  }
  .var-option {
    appearance: none;
    border: 0;
    background: transparent;
    width: 100%;
    padding: 7px 9px;
    border-radius: 7px;
    text-align: left;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .var-option:hover {
    background: var(--gp-hover);
  }
  .var-token {
    font-family: var(--gp-mono);
    font-size: 11.5px;
    font-weight: 580;
    color: var(--gp-fg);
  }
  .var-desc {
    font-size: 11px;
    color: var(--gp-muted);
  }

  /* Inline Test Result Banner */
  .doc-test-bar {
    padding: 10px 16px;
    border-bottom: 1px solid var(--gp-border);
    background: var(--gp-ok-bg);
    font-size: 12px;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    line-height: 1.5;
  }

  /* Seamless Auto-Growing Document Textarea (Zero Inner Scrollbar / Zero Resize Grip) */
  .doc-editor {
    display: block;
    width: 100%;
    min-height: 380px;
    padding: 18px 20px 22px;
    border: 0;
    outline: none;
    resize: none;
    background: transparent;
    font-family: var(--gp-font);
    font-size: 13px;
    line-height: 1.72;
    color: var(--gp-fg);
    overflow: hidden;
  }

  .doc-preview {
    margin: 0;
    padding: 18px 20px 22px;
    font-family: var(--gp-font);
    font-size: 12.5px;
    line-height: 1.7;
    color: var(--gp-fg-2);
    white-space: pre-wrap;
    word-break: break-word;
  }

  .doc-foot-hint {
    margin-top: 10px;
    font-size: 11.5px;
    color: var(--gp-muted);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  /* Persona & Activity Clean Lists */
  .stat-inline-bar {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 18px;
    padding: 13px 16px;
    border-bottom: 1px solid var(--gp-border);
    font-size: 12px;
    color: var(--gp-muted);
  }
  .stat-inline-bar strong {
    color: var(--gp-fg);
    font-weight: 640;
    font-variant-numeric: tabular-nums;
    margin-right: 3px;
  }

  .pill-wrap {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .clean-pill {
    display: inline-flex;
    align-items: center;
    height: 24px;
    padding: 0 10px;
    border-radius: 9999px;
    background: var(--gp-subtle);
    border: 1px solid var(--gp-border);
    font-size: 12px;
    color: var(--gp-fg-2);
  }
  .clean-pill.ok {
    background: var(--gp-ok-bg);
    color: var(--gp-ok);
    border-color: transparent;
  }
  .clean-pill.warn {
    background: var(--gp-warn-bg);
    color: var(--gp-warn);
    border-color: transparent;
  }

  .notes-area {
    display: block;
    width: 100%;
    min-height: 68px;
    padding: 12px 16px;
    border: 0;
    outline: none;
    resize: none;
    background: transparent;
    font-size: 13px;
    line-height: 1.6;
  }

  .list-row {
    padding: 11px 16px;
    border-bottom: 1px solid var(--gp-border);
    font-size: 12.5px;
    line-height: 1.5;
  }
  .list-row:last-child {
    border-bottom: 0;
  }

  .row-flex {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .sub-note {
    margin-top: 3px;
    font-size: 11.5px;
    color: var(--gp-muted);
  }

  /* Disliked Behaviors & Guardrails List */
  .rule-add-bar {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 9px 12px;
  }
  @media (max-width: 600px) {
    .rule-add-bar {
      flex-wrap: wrap;
    }
  }

  .rule-add-input {
    flex: 1;
    min-width: 180px;
    border: 0;
    outline: none;
    background: transparent;
    font-size: 13px;
    height: 28px;
    padding: 0 4px;
    color: var(--gp-fg);
  }
  .rule-add-input::placeholder {
    color: var(--gp-muted);
  }

  .rule-row {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 11px 14px 11px 16px;
    border-bottom: 1px solid var(--gp-border);
    transition: background-color 120ms ease;
  }
  .rule-row:last-child {
    border-bottom: 0;
  }
  .rule-row:hover {
    background: color-mix(in srgb, var(--gp-fg) 1.6%, transparent);
  }
  .rule-row.is-disabled .rule-body {
    opacity: 0.46;
  }

  .rule-switch {
    appearance: none;
    width: 28px;
    height: 16px;
    border-radius: 9999px;
    background: color-mix(in srgb, var(--gp-fg) 18%, transparent);
    position: relative;
    cursor: pointer;
    margin: 3px 0 0;
    flex: none;
    transition: background-color 150ms var(--gp-ease);
  }
  .rule-switch::after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--gp-bg);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
    transition: transform 150ms var(--gp-ease);
  }
  .rule-switch:checked {
    background: var(--gp-fg);
  }
  .rule-switch:checked::after {
    transform: translateX(12px);
  }

  .rule-body {
    flex: 1;
    min-width: 0;
    transition: opacity 140ms ease;
  }

  .rule-edit-area {
    display: block;
    width: 100%;
    border: 0;
    outline: none;
    resize: none;
    overflow: hidden;
    background: transparent;
    padding: 1px 4px;
    margin: -1px -4px;
    border-radius: 5px;
    font-size: 13px;
    line-height: 1.5;
    color: var(--gp-fg);
    transition: background-color 120ms ease;
  }
  .rule-edit-area:hover {
    background: var(--gp-subtle);
  }
  .rule-edit-area:focus {
    background: var(--gp-hover);
  }

  .rule-meta {
    margin-top: 4px;
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    color: var(--gp-muted);
  }

  .rule-badge {
    display: inline-flex;
    align-items: center;
    height: 18px;
    padding: 0 6px;
    border-radius: 4px;
    background: var(--gp-subtle);
    border: 1px solid var(--gp-border);
    font-size: 10.5px;
    color: var(--gp-muted);
  }
  .rule-badge.ai {
    color: var(--gp-fg-2);
  }

  .rule-del-btn {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--gp-muted);
    width: 24px;
    height: 24px;
    border-radius: 6px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    opacity: 0;
    transition: opacity 120ms ease, background-color 120ms ease, color 120ms ease;
  }
  .rule-row:hover .rule-del-btn,
  .rule-del-btn:focus-visible {
    opacity: 0.78;
  }
  .rule-del-btn:hover {
    opacity: 1 !important;
    background: var(--gp-hover);
    color: var(--gp-fg);
  }
  `;
}

export function buildStudioBodyHtml() {
  return `
  <div class="app-layout">
    <!-- Left Minimalist Navigation Rail -->
    <aside class="sidebar">
      <div>
        <div class="brand">
          <div class="brand-mark" aria-hidden="true">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>
            </svg>
          </div>
          <span class="brand-title">Ghost Prompt</span>
        </div>

        <nav class="nav-list" aria-label="设置导航">
          <button type="button" class="nav-item active" data-tab="console">
            <svg class="nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><line x1="4" x2="20" y1="21" y2="21"/><line x1="4" x2="20" y1="14" y2="14"/><line x1="4" x2="20" y1="7" y2="7"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="14" r="2"/><circle cx="10" cy="21" r="2"/></svg>
            <span>常规与策略</span>
          </button>

          <button type="button" class="nav-item" data-tab="prompts">
            <svg class="nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="8" x2="16" y1="13" y2="13"/><line x1="8" x2="13" y1="17" y2="17"/></svg>
            <span>提示词引擎</span>
            <span id="nav-prompt-dot" class="custom-dot" hidden title="已启用自定义提示词"></span>
          </button>

          <button type="button" class="nav-item" data-tab="persona">
            <svg class="nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <span>反感行为与避坑</span>
          </button>

          <button type="button" class="nav-item" data-tab="history">
            <svg class="nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>
            <span>实装记录</span>
          </button>
        </nav>
      </div>

      <div class="rail-footer">
        <div class="status-line">
          <span id="bridge-dot" class="status-dot"></span>
          <span id="bridge-label">检测壳层桥中</span>
        </div>
        <div id="rail-stats-line">采纳 0 / 跳过 0</div>
      </div>
    </aside>

    <!-- Right Content Stage -->
    <main class="stage-scroll">
      <div class="stage-inner">

        <!-- VIEW 1: GENERAL & STRATEGY -->
        <section id="view-console">
          <header class="page-hd">
            <div>
              <h1 class="page-title">常规与策略</h1>
              <p class="page-desc">管理输入框跟进建议的出词克制程度、多轮记忆长度与推理模型通道</p>
            </div>
            <label class="onyx-switch">
              <span>启用建议</span>
              <input id="toggle-enabled" type="checkbox" checked />
            </label>
          </header>

          <div class="section-label">交互预览沙盒</div>
          <div class="composer-preview">
            <div class="composer-line">
              <input id="sandbox-input" type="text" class="composer-input" autocomplete="off" />
              <div id="sandbox-overlay" class="composer-ghost-layer">
                <span id="sandbox-ghost-text">可以，就按推荐的方案直接开始做吧</span>
                <span id="sandbox-inline-wrap" hidden>
                  <span>提问任何问题，使用 @ 提及，/ 执行操作，</span>
                  <button id="sandbox-inline-wand" type="button" class="composer-inline-pill">
                    <svg width="12.5" height="12.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>
                      <path d="M20 3v4"/><path d="M22 5h-4"/>
                    </svg>
                    <span id="sandbox-wand-label">生成建议</span>
                  </button>
                </span>
              </div>
            </div>
            <div class="composer-bar">
              <span id="sandbox-status">点击输入框按 <span class="kbd">Tab</span> <span class="kbd">→</span> <span class="kbd">Enter</span> 实装，按 <span class="kbd">Esc</span> 查看内联胶囊</span>
              <button id="btn-demo-predict" type="button" class="btn-text">↻ 换一条试试</button>
            </div>
          </div>

          <div class="section-label">触发与按键行为</div>
          <div class="group-frame">
            <div class="setting-row">
              <div>
                <div class="row-title">出词克制策略</div>
                <div class="row-desc">智能按需会在问答已闭环、任务已收尾或只能凑出客套话时保持安静</div>
              </div>
              <div class="seg" id="seg-policy">
                <button type="button" class="seg-btn active" data-val="smart">智能按需</button>
                <button type="button" class="seg-btn" data-val="strict">仅强意图</button>
                <button type="button" class="seg-btn" data-val="always">每轮必出</button>
              </div>
            </div>

            <div class="setting-row">
              <div>
                <div class="row-title">当前目标上下文轮数（最近 X 条）</div>
                <div class="row-desc">每次预测喂入最近成对问答脉络条数（范围 1 到 30 条）</div>
              </div>
              <div style="display:inline-flex;align-items:center;gap:8px;">
                <div class="seg" id="seg-history">
                  <button type="button" class="seg-btn" data-val="5">5</button>
                  <button type="button" class="seg-btn active" data-val="10">10</button>
                  <button type="button" class="seg-btn" data-val="15">15</button>
                  <button type="button" class="seg-btn" data-val="20">20</button>
                </div>
                <div class="stepper">
                  <button type="button" id="step-hist-dec" class="step-btn" aria-label="减少轮数">−</button>
                  <input id="input-history-count" type="number" min="1" max="30" value="10" class="step-input" />
                  <button type="button" id="step-hist-inc" class="step-btn" aria-label="增加轮数">+</button>
                </div>
              </div>
            </div>

            <div class="setting-row">
              <div>
                <div class="row-title">空输入框按 Enter 行为</div>
                <div class="row-desc">Tab 与右方向键（→）始终为先实装草稿可继续修改</div>
              </div>
              <div class="seg" id="seg-enter">
                <button type="button" class="seg-btn active" data-val="materialize">先实装草稿</button>
                <button type="button" class="seg-btn" data-val="send">实装并直发</button>
              </div>
            </div>

            <div class="setting-row">
              <div>
                <div class="row-title">回合结束后静默等待</div>
                <div class="row-desc">回复输出完成后稍作停顿再淡入建议，贴合阅读节奏</div>
              </div>
              <div class="seg" id="seg-delay">
                <button type="button" class="seg-btn" data-val="400">0.4s</button>
                <button type="button" class="seg-btn active" data-val="900">0.9s</button>
                <button type="button" class="seg-btn" data-val="1600">1.6s</button>
              </div>
            </div>
          </div>

          <div class="section-label">推理模型通道</div>
          <div class="group-frame">
            <div class="setting-row">
              <div>
                <div class="row-title">通道来源</div>
                <div class="row-desc">内置通道免填 API Key 且不会污染左侧对话列表</div>
              </div>
              <div class="seg" id="seg-provider">
                <button type="button" class="seg-btn active" data-val="antigravity">内置通道</button>
                <button type="button" class="seg-btn" data-val="openai_compatible">自定义接口</button>
              </div>
            </div>

            <div id="row-ag-model" class="setting-row">
              <div>
                <div class="row-title">内置轻量模型</div>
                <div class="row-desc">用于生成输入框建议与从历史纠偏中提炼反感行为</div>
              </div>
              <div class="select-wrap">
                <select id="select-ag-model" class="clean-select">
                  <option value="auto">自动优选极速轻量模型</option>
                </select>
                <svg class="select-caret" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>
              </div>
            </div>

            <div id="pane-custom-api" hidden>
              <div class="setting-row">
                <div class="row-title">OpenAI 兼容 Base URL</div>
                <div style="width:300px;max-width:100%;">
                  <input id="input-api-base" type="text" class="clean-input" placeholder="https://api.openai.com/v1" />
                </div>
              </div>
              <div class="setting-row">
                <div class="row-title">模型名称</div>
                <div style="width:300px;max-width:100%;">
                  <input id="input-api-model" type="text" class="clean-input" placeholder="gpt-4.1-mini" />
                </div>
              </div>
              <div class="setting-row">
                <div class="row-title">API Key</div>
                <div style="display:flex;gap:8px;width:300px;max-width:100%;">
                  <input id="input-api-key" type="password" class="clean-input" placeholder="sk-..." />
                  <button id="btn-save-api" type="button" class="btn-quiet">保存</button>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- VIEW 2: UNIFIED DOCUMENT PROMPT STUDIO (1 + 2) -->
        <section id="view-prompts" hidden>
          <header class="page-hd">
            <div>
              <h1 class="page-title">提示词引擎</h1>
              <p class="page-desc">直接编辑底层系统提示词，修改后自动保存并在下一轮对话实时生效（无需重启客户端）</p>
            </div>
          </header>

          <div class="doc-frame">
            <div class="doc-toolbar">
              <div class="doc-tabs" role="tablist">
                <button type="button" id="btn-tab-p1" class="doc-tab active" data-pkind="predictor">
                  <span>1. 跟进建议生成提示词</span>
                </button>
                <button type="button" id="btn-tab-p2" class="doc-tab" data-pkind="profiler">
                  <span>2. 反感行为提炼提示词</span>
                </button>
              </div>

              <div class="doc-actions">
                <span id="prompt-save-status" class="save-indicator">自动实时生效</span>

                <div class="seg" id="seg-prompt-mode">
                  <button type="button" class="seg-btn active" data-pmode="edit">编辑模板</button>
                  <button type="button" class="seg-btn" data-pmode="preview">生效全文</button>
                </div>

                <div id="var-pop-wrap" class="pop-anchor">
                  <button type="button" id="btn-toggle-vars" class="btn-quiet">+ 插入变量</button>
                  <div id="var-popover" class="var-popover" hidden></div>
                </div>

                <button type="button" id="btn-copy-preview" class="btn-quiet" hidden>复制</button>
                <button type="button" id="btn-reset-prompt" class="btn-text" hidden>恢复默认</button>
                <button type="button" id="btn-test-prompt" class="btn-quiet">▶ 试跑</button>
              </div>
            </div>

            <div id="prompt-test-bar" class="doc-test-bar" hidden>
              <div id="prompt-test-text" style="white-space:pre-wrap;"></div>
              <button type="button" id="btn-close-test" class="btn-text" style="height:20px;padding:0 4px;">关闭</button>
            </div>

            <textarea id="prompt-editor" class="doc-editor" spellcheck="false"></textarea>
            <pre id="prompt-live-preview" class="doc-preview" hidden></pre>
          </div>

          <div class="doc-foot-hint">
            <span id="prompt-foot-desc">提示：停笔 0.5 秒或按 ⌘S 即自动保存生效；切换到「生效全文」可查看代入反感清单后的完整输入</span>
          </div>
        </section>

        <!-- VIEW 3: DISLIKED BEHAVIORS & GUARDRAILS -->
        <section id="view-persona" hidden>
          <header class="page-hd">
            <div>
              <h1 class="page-title">反感行为与避坑清单</h1>
              <p class="page-desc">列出你不喜欢的建议时机与 AI 执行毛病，让预测器少添乱，并在写提示词时替你提前设防</p>
            </div>
            <button id="btn-refresh-profile" type="button" class="btn-quiet">↻ 从历史对话提炼</button>
          </header>

          <div class="group-frame">
            <div class="rule-add-bar">
              <div class="seg" id="seg-new-rule-cat">
                <button type="button" class="seg-btn active" data-rcat="predictor">防蠢建议</button>
                <button type="button" class="seg-btn" data-rcat="agent">防 AI 踩坑</button>
              </div>
              <input id="input-new-rule" type="text" class="rule-add-input" autocomplete="off" placeholder="添加你不喜欢的建议情况，按回车直接加入清单..." />
              <button id="btn-add-rule" type="button" class="btn-quiet">+ 添加</button>
            </div>
          </div>

          <div class="section-label" style="display:flex;justify-content:space-between;align-items:center;">
            <span>一、不喜欢的建议时机与方式（防蠢建议）</span>
            <span id="pred-rule-count" style="font-weight:400;">已启用 0 条</span>
          </div>
          <div id="list-pred-rules" class="group-frame"></div>

          <div class="section-label" style="display:flex;justify-content:space-between;align-items:center;">
            <span>二、不喜欢的 AI 执行毛病（写提示词时按需设防）</span>
            <span id="agent-rule-count" style="font-weight:400;">已启用 0 条</span>
          </div>
          <div id="list-agent-rules" class="group-frame"></div>

          <div class="section-label" style="display:flex;justify-content:space-between;align-items:center;">
            <span>补充全局原则（可选）</span>
            <span id="notes-save-hint" style="font-weight:400;">自动保存生效</span>
          </div>
          <div class="group-frame">
            <textarea id="input-style-notes" class="notes-area" placeholder="补充其他长期要求，例如：公开仓库推送前必须检查隐私与提交邮箱；操作桌面应用优先后台执行不抢鼠标"></textarea>
          </div>

          <div class="section-label" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
            <span>近期未采纳与历史纠偏线索 <span id="signal-scan-meta" style="font-weight:400;margin-left:6px;"></span></span>
            <div class="seg" id="seg-signal-tab">
              <button type="button" class="seg-btn active" data-stab="ignored">未采纳对比</button>
              <button type="button" class="seg-btn" data-stab="corrections">历史纠偏原句</button>
            </div>
          </div>
          <div id="ignored-signal-list" class="group-frame"></div>
          <div id="correction-signal-list" class="group-frame" hidden></div>
        </section>

        <!-- VIEW 4: ACTIVITY & CONTRAST LOG -->
        <section id="view-history" hidden>
          <header class="page-hd">
            <div>
              <h1 class="page-title">实装记录</h1>
              <p class="page-desc">发送消息瞬间实时比对结算，记录每次采纳按键与未采纳真实输入</p>
            </div>
            <div class="seg" id="seg-history-filter">
              <button type="button" class="seg-btn active" data-filter="all">全部</button>
              <button type="button" class="seg-btn" data-filter="accepted">已实装</button>
              <button type="button" class="seg-btn" data-filter="ignored">未采纳</button>
            </div>
          </header>

          <div class="group-frame">
            <div id="history-stat-bar" class="stat-inline-bar"></div>
            <div id="history-list"></div>
          </div>
        </section>

      </div>
    </main>
  </div>
  `;
}

export function buildSharedControllerScript() {
  return function attachStudioUI(transport) {
    const $ = (id) => document.getElementById(id);
    let latestSnap = null;
    let currentSettings = {};
    let activeTab = 'console';
    let activePromptKind = 'predictor'; // 'predictor' | 'profiler'
    let promptViewMode = 'edit'; // 'edit' | 'preview'
    let historyFilter = 'all';
    let demoGhostText = '可以，就按推荐的方案直接开始做吧';
    let sandboxGenerating = false;
    let promptSaveTimer = null;
    let notesSaveTimer = null;

    let newRuleCategory = 'predictor';
    const promptDrafts = {
      predictor: null,
      profiler: null,
    };

    const PREDICTOR_VARS = [
      { token: '{{预测器禁区清单}}', desc: '注入已启用的防蠢建议与禁出场景规则' },
      { token: '{{AI执行避坑清单}}', desc: '注入已启用的防 AI 踩坑红线（按场景带入）' },
      { token: '{{输出格式要求}}', desc: '单句输出与是否允许 NONE 规则' },
      { token: '{{模式细分要求}}', desc: '智能按需或仅强意图细分条件' },
      { token: '{{补充全局要求}}', desc: '注入补充全局原则与重生成指引' },
      { token: '{{已采纳正样本}}', desc: '注入近期采纳过的高价值提示词参考' },
    ];

    function normalizeKeyClient(text) {
      return String(text || '')
        .toLowerCase()
        .replace(/[\s，,。.！!？?；;：:“”"'「」『』（）()【】\[\]\-_/\\]/g, '')
        .slice(0, 64);
    }

    function fitRuleTextarea(el) {
      if (!el) return;
      el.style.height = 'auto';
      if (el.scrollHeight > 0) {
        el.style.height = el.scrollHeight + 'px';
      }
    }

    function autoGrowTextarea(el) {
      if (!el || el.hidden) return;
      el.style.height = 'auto';
      el.style.height = Math.max(380, el.scrollHeight + 4) + 'px';
    }

    function switchMainTab(tabName) {
      activeTab = tabName;
      document.querySelectorAll('.nav-item').forEach((b) => {
        b.classList.toggle('active', b.dataset.tab === tabName);
      });
      $('view-console').hidden = tabName !== 'console';
      $('view-prompts').hidden = tabName !== 'prompts';
      $('view-persona').hidden = tabName !== 'persona';
      $('view-history').hidden = tabName !== 'history';
      if (tabName === 'prompts') {
        syncPromptStudio();
      } else if (tabName === 'persona') {
        document.querySelectorAll('.rule-edit-area').forEach((ta) => fitRuleTextarea(ta));
      }
    }

    function getDefaultTemplate(kind) {
      return kind === 'profiler'
        ? latestSnap?.promptMeta?.defaultProfilerSystem || ''
        : latestSnap?.promptMeta?.defaultPredictorSystem || '';
    }

    function getSavedCustomTemplate(kind) {
      const cp = currentSettings?.customPrompts || {};
      return kind === 'profiler'
        ? String(cp.profilerSystem || '').trim()
        : String(cp.predictorSystem || '').trim();
    }

    function getEffectiveDraft(kind) {
      if (promptDrafts[kind] !== null) return promptDrafts[kind];
      return getSavedCustomTemplate(kind) || getDefaultTemplate(kind);
    }

    function isPromptCustomized(kind) {
      const saved = getSavedCustomTemplate(kind);
      const def = getDefaultTemplate(kind).trim();
      return Boolean(saved && saved !== def);
    }

    function buildLivePreviewText(kind, templateStr) {
      if (kind === 'profiler') {
        const sys = String(templateStr || getDefaultTemplate('profiler')).trim();
        const usr = latestSnap?.promptMeta?.profilerInputPreview || '（扫描本地会话后自动填充）';
        return `[System Prompt]\n${sys}\n\n[User Prompt 输入语料]\n${usr}`;
      }

      const stats = latestSnap?.stats || {};
      const policy = currentSettings?.triggerPolicy || 'smart';
      const mustGenerate = policy === 'always';

      let sys = String(templateStr || getDefaultTemplate('predictor'));
      if (mustGenerate) {
        sys = sys
          .replace(/\{\{#按需克制模式\}\}[\s\S]*?\{\{\/按需克制模式\}\}/g, '')
          .replace(/\{\{#selective_mode\}\}[\s\S]*?\{\{\/selective_mode\}\}/g, '');
      } else {
        sys = sys
          .replace(/\{\{#(?:按需克制模式|selective_mode)\}\}/g, '')
          .replace(/\{\{\/(?:按需克制模式|selective_mode)\}\}/g, '');
      }

      const activeRules = (currentSettings?.dislikeRules || []).filter((r) => r && r.enabled !== false && r.text);
      const predRules = activeRules.filter((r) => r.category !== 'agent');
      const agentRules = activeRules.filter((r) => r.category === 'agent');
      const acceptedRecent = (stats?.acceptedSamples || []).slice(0, 4);
      const notes = String(currentSettings?.customStyleNotes || '').trim();

      const predBlock =
        predRules.length > 0
          ? [
              mustGenerate
                ? '【我不喜欢的预测方式（手动生成时严禁触犯以下瞎猜写法）】'
                : '【我不喜欢的预测方式与规避项（遇到以下情况请避开讨厌的写法、改换更合适的推进切入点，切勿因此一刀切闭嘴输出 NONE）】',
              ...predRules.map((r) => `- ${r.text}`),
            ].join('\n')
          : '';

      const agentBlock =
        agentRules.length > 0
          ? [
              '【我不喜欢的 AI 执行毛病（仅当当前对话正涉及对应场景时，顺势把防踩坑要求自然带入提示词；无关场景切勿生搬硬套）】',
              ...agentRules.map((r) => `- ${r.text}`),
            ].join('\n')
          : '';

      const customNotesBlock = notes ? `【补充全局原则】：${notes}` : '';
      const acceptedBlock =
        acceptedRecent.length > 0 ? `【近期采纳过的高价值提示词参考】：${acceptedRecent.join(' / ')}` : '';
      const combinedExtras = [customNotesBlock, acceptedBlock].filter(Boolean).join('\n');

      const outputRule = mustGenerate
        ? '只输出最终那 1 句用户会发的提示词本身（不要引号、编号、解释或换行；严禁输出 NONE）。'
        : '要么只输出 NONE（代表本轮静默不出建议），要么只输出最终那 1 句用户会发的提示词本身。';

      const policyDetail =
        policy === 'strict'
          ? '4. 当前为仅强意图模式：仅当助手明确抛出问题或选项待拍板时才输出建议，其余一律输出 NONE。'
          : '4. 仅当存在明确待确认项或顺理成章的下一步推进动作时才输出建议句子。';

      const map = {
        '{{输出格式要求}}': outputRule,
        '{{预测器禁区清单}}': predBlock,
        '{{AI执行避坑清单}}': agentBlock,
        '{{模式细分要求}}': policyDetail,
        '{{补充全局要求}}': combinedExtras,
        '{{已采纳正样本}}': acceptedBlock,
        '{{个人风格画像}}': '直接清晰表达核心意图与约束',
        '{{动态上下文注入}}': [predBlock, agentBlock, combinedExtras].filter(Boolean).join('\n\n'),
        '{{避坑准则}}': predBlock,
        '{{补充口吻偏好}}': customNotesBlock,
        '{{近期真实原句}}': '',
        '{{output_rule}}': outputRule,
        '{{style_directive}}': '直接清晰表达核心意图与约束',
        '{{policy_detail_rule}}': policyDetail,
        '{{avoid_block}}': predBlock,
        '{{custom_notes_block}}': customNotesBlock,
        '{{accepted_samples_block}}': acceptedBlock,
        '{{utterance_examples_block}}': '',
        '{{core_duty}}': '',
        '{{regenerate_block}}': '',
      };

      for (const [k, v] of Object.entries(map)) {
        sys = sys.split(k).join(v);
      }
      sys = sys
        .split('\n')
        .filter((line, idx, arr) => !(line.trim() === '' && arr[idx - 1]?.trim() === ''))
        .join('\n')
        .trim();

      const histN = Number(currentSettings?.contextHistoryCount ?? 10);
      return `[System Prompt]\n${sys}\n\n[User Prompt 运行时注入最近 ${histN} 轮脉络]\n=== 当前会话最近 ${histN} 轮完整上下文脉络 ===\n[第 1 轮 - 我]: ...\n[第 ${histN} 轮 - 我刚刚发的消息]: ...\n[第 ${histN} 轮 - 助手刚刚结束的回复]: ...\n\n=== 预测指引 ===\n${mustGenerate ? '输出（直接输出下一句，禁止 NONE）：' : '输出（NONE 或下一句要发的话）：'}`;
    }

    function syncPromptToolbarState() {
      const customNow =
        $('prompt-editor').value.trim() !== getDefaultTemplate(activePromptKind).trim();
      $('btn-reset-prompt').hidden = !customNow;
      $('var-pop-wrap').hidden = !(promptViewMode === 'edit' && activePromptKind === 'predictor');
      $('btn-copy-preview').hidden = promptViewMode !== 'preview';
      $('nav-prompt-dot').hidden = !(isPromptCustomized('predictor') || isPromptCustomized('profiler'));
    }

    function syncPromptStudio() {
      $('btn-tab-p1').classList.toggle('active', activePromptKind === 'predictor');
      $('btn-tab-p2').classList.toggle('active', activePromptKind === 'profiler');

      document.querySelectorAll('#seg-prompt-mode .seg-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.pmode === promptViewMode);
      });

      const editor = $('prompt-editor');
      const preview = $('prompt-live-preview');
      const draft = getEffectiveDraft(activePromptKind);

      if (document.activeElement !== editor) {
        editor.value = draft;
      }

      if (promptViewMode === 'edit') {
        editor.hidden = false;
        preview.hidden = true;
        autoGrowTextarea(editor);
      } else {
        editor.hidden = true;
        preview.hidden = false;
        preview.textContent = buildLivePreviewText(activePromptKind, editor.value);
      }

      $('prompt-foot-desc').textContent =
        activePromptKind === 'predictor'
          ? '停笔 0.5 秒自动保存，下一轮对话立即结合你的反感清单生成提示词'
          : '停笔 0.5 秒自动保存；点击右上角「▶ 试跑」可立即扫描历史纠偏补充新规则（请保留 JSON 字段名）';

      // Build variable popover options
      const pop = $('var-popover');
      pop.innerHTML = '';
      for (const item of PREDICTOR_VARS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'var-option';
        btn.innerHTML = `<span class="var-token">${item.token}</span><span class="var-desc">${item.desc}</span>`;
        btn.addEventListener('click', () => {
          const start = editor.selectionStart ?? editor.value.length;
          const end = editor.selectionEnd ?? editor.value.length;
          editor.value = editor.value.slice(0, start) + item.token + editor.value.slice(end);
          pop.hidden = true;
          editor.focus();
          const pos = start + item.token.length;
          editor.setSelectionRange(pos, pos);
          autoGrowTextarea(editor);
          schedulePromptAutoSave();
        });
        pop.appendChild(btn);
      }

      syncPromptToolbarState();
    }

    async function flushPromptSave() {
      clearTimeout(promptSaveTimer);
      const raw = $('prompt-editor').value.trim();
      const def = getDefaultTemplate(activePromptKind).trim();
      const toStore = !raw || raw === def ? '' : raw;
      promptDrafts[activePromptKind] = toStore || def;

      const statusEl = $('prompt-save-status');
      statusEl.textContent = '保存中...';
      statusEl.className = 'save-indicator saving';

      const patch =
        activePromptKind === 'profiler'
          ? { customPrompts: { profilerSystem: toStore } }
          : { customPrompts: { predictorSystem: toStore } };

      const snap = await transport.updateSettings(patch);
      latestSnap = snap;
      currentSettings = snap?.settings || currentSettings;
      statusEl.textContent = '✓ 已实时生效';
      statusEl.className = 'save-indicator saved';
      syncPromptToolbarState();
    }

    function schedulePromptAutoSave() {
      promptDrafts[activePromptKind] = $('prompt-editor').value;
      syncPromptToolbarState();
      const statusEl = $('prompt-save-status');
      statusEl.textContent = '待自动保存...';
      statusEl.className = 'save-indicator saving';
      clearTimeout(promptSaveTimer);
      promptSaveTimer = setTimeout(() => {
        flushPromptSave().catch(() => {});
      }, 520);
    }

    function updateSandboxVisibility() {
      const inp = $('sandbox-input');
      const overlay = $('sandbox-overlay');
      const ghostTxt = $('sandbox-ghost-text');
      const inlineWrap = $('sandbox-inline-wrap');
      const wandLbl = $('sandbox-wand-label');
      if (!inp || !overlay) return;

      if (inp.value.length > 0) {
        overlay.hidden = true;
        return;
      }
      overlay.hidden = false;
      if (demoGhostText && !sandboxGenerating) {
        ghostTxt.textContent = demoGhostText;
        ghostTxt.hidden = false;
        inlineWrap.hidden = true;
      } else {
        ghostTxt.hidden = true;
        inlineWrap.hidden = false;
        wandLbl.textContent = sandboxGenerating ? '生成中...' : '生成建议';
      }
    }

    function renderHistoryList() {
      const hList = $('history-list');
      if (!hList) return;
      const items = (latestSnap?.stats?.recentHistory || []).filter((h) => {
        if (historyFilter === 'accepted') return h.status === 'accepted';
        if (historyFilter === 'ignored') return h.status === 'ignored' || h.status === 'dismissed';
        return true;
      });

      if (items.length === 0) {
        hList.innerHTML = '<div class="list-row" style="color:var(--gp-muted);">当前筛选下暂无记录</div>';
        return;
      }

      hList.innerHTML = '';
      for (const h of items.slice(0, 25)) {
        const row = document.createElement('div');
        row.className = 'list-row';

        const top = document.createElement('div');
        top.className = 'row-flex';

        const txt = document.createElement('div');
        txt.style.fontWeight = '540';
        txt.textContent = h.suggestion || '';

        const right = document.createElement('div');
        right.style.cssText = 'display:inline-flex;align-items:center;gap:8px;flex:none;';

        const pill = document.createElement('span');
        if (h.status === 'accepted') {
          pill.className = 'clean-pill ok';
          pill.textContent = `已实装 ${h.actedKey || 'Tab'}`;
        } else if (h.status === 'ignored' || h.status === 'dismissed') {
          pill.className = 'clean-pill warn';
          pill.textContent = '未采纳';
        } else {
          pill.className = 'clean-pill';
          pill.textContent = '待结算';
        }

        const lat = document.createElement('span');
        lat.style.cssText = 'font-size:11.5px;color:var(--gp-muted);font-variant-numeric:tabular-nums;';
        lat.textContent = `${((h.latencyMs || 0) / 1000).toFixed(1)}s`;

        right.appendChild(pill);
        right.appendChild(lat);
        top.appendChild(txt);
        top.appendChild(right);
        row.appendChild(top);

        if ((h.status === 'ignored' || h.status === 'dismissed') && h.actualUserReply) {
          const sub = document.createElement('div');
          sub.className = 'sub-note';
          sub.textContent = `你实际发送：「${h.actualUserReply}」`;
          row.appendChild(sub);
        }
        hList.appendChild(row);
      }
    }

    function renderSnapshot(snap) {
      if (!snap) return;
      latestSnap = snap;
      const { settings, profile, stats, bridge, models } = snap;
      currentSettings = settings || {};

      // Left Rail Status
      const bDot = $('bridge-dot');
      const bLbl = $('bridge-label');
      if (bridge?.shell_bridge_installed) {
        bDot.className = 'status-dot';
        bLbl.textContent = `壳层桥正常 v${bridge.antigravity_version || ''}`;
      } else {
        bDot.className = 'status-dot warn';
        bLbl.textContent = '壳层桥待恢复 (/all-repair)';
      }

      const acc = stats?.acceptedCount || 0;
      const ign = stats?.ignoredCount || 0;
      const skp = stats?.skippedCount || 0;
      const gen = stats?.generatedCount || 0;
      const settled = acc + ign;
      const ratePct = settled > 0 ? `${Math.round((acc / settled) * 100)}%` : '--';
      $('rail-stats-line').textContent = `采纳 ${acc} (${ratePct}) / 跳过 ${skp}`;

      // Console Controls
      $('toggle-enabled').checked = currentSettings.enabled !== false;

      const curPolicy = currentSettings.triggerPolicy || 'smart';
      document.querySelectorAll('#seg-policy .seg-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.val === curPolicy);
      });

      const curHist = Number(currentSettings.contextHistoryCount ?? 10);
      if (document.activeElement !== $('input-history-count')) {
        $('input-history-count').value = String(curHist);
      }
      document.querySelectorAll('#seg-history .seg-btn').forEach((b) => {
        b.classList.toggle('active', Number(b.dataset.val) === curHist);
      });

      document.querySelectorAll('#seg-enter .seg-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.val === (currentSettings.enterBehavior || 'materialize'));
      });

      const curDelay = Number(currentSettings.delayMs ?? 400);
      document.querySelectorAll('#seg-delay .seg-btn').forEach((b) => {
        const v = Number(b.dataset.val);
        b.classList.toggle('active', Math.abs(v - curDelay) < 250);
      });

      const prov = currentSettings.provider || 'antigravity';
      document.querySelectorAll('#seg-provider .seg-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.val === prov);
      });
      $('row-ag-model').hidden = prov !== 'antigravity';
      $('pane-custom-api').hidden = prov !== 'openai_compatible';

      const sel = $('select-ag-model');
      const prevVal = currentSettings.antigravityModel || 'auto';
      sel.innerHTML = '';
      const autoOpt = document.createElement('option');
      autoOpt.value = 'auto';
      autoOpt.textContent =
        Array.isArray(models) && models.length > 0
          ? `自动优选 (${models[0].label})`
          : '自动优选极速轻量模型';
      sel.appendChild(autoOpt);

      let matched = prevVal === 'auto';
      if (Array.isArray(models)) {
        for (const m of models) {
          const opt = document.createElement('option');
          const stableVal = m.modelId || m.enumModel;
          opt.value = stableVal;
          opt.textContent = m.label;
          if (m.modelId === prevVal || m.enumModel === prevVal) {
            opt.selected = true;
            matched = true;
          }
          sel.appendChild(opt);
        }
      }
      if (!matched && prevVal && prevVal !== 'auto') {
        const fb = document.createElement('option');
        fb.value = prevVal;
        fb.textContent = `当前已选模型 (${prevVal})`;
        fb.selected = true;
        sel.appendChild(fb);
      }

      if (currentSettings.customApi) {
        if (document.activeElement !== $('input-api-base')) {
          $('input-api-base').value = currentSettings.customApi.baseUrl || 'https://api.openai.com/v1';
        }
        if (document.activeElement !== $('input-api-model')) {
          $('input-api-model').value = currentSettings.customApi.model || 'gpt-4.1-mini';
        }
        if (document.activeElement !== $('input-api-key') && currentSettings.customApi.apiKey) {
          $('input-api-key').value = currentSettings.customApi.apiKey;
        }
      }

      // Disliked Behaviors & Guardrails View
      const allRules = Array.isArray(currentSettings.dislikeRules) ? currentSettings.dislikeRules : [];
      const predRules = allRules.filter((r) => r.category !== 'agent');
      const agentRules = allRules.filter((r) => r.category === 'agent');
      $('pred-rule-count').textContent = `已启用 ${predRules.filter((r) => r.enabled !== false).length} / ${predRules.length} 条`;
      $('agent-rule-count').textContent = `已启用 ${agentRules.filter((r) => r.enabled !== false).length} / ${agentRules.length} 条`;

      function renderRuleGroup(containerEl, groupRules, emptyText) {
        if (!containerEl) return;
        if (containerEl.contains(document.activeElement) && document.activeElement?.classList?.contains('rule-edit-area')) {
          return;
        }
        containerEl.innerHTML = '';
        if (groupRules.length === 0) {
          containerEl.innerHTML = `<div class="list-row" style="color:var(--gp-muted);">${emptyText}</div>`;
          return;
        }
        for (const rule of groupRules) {
          const row = document.createElement('div');
          row.className = 'rule-row' + (rule.enabled === false ? ' is-disabled' : '');

          const chk = document.createElement('input');
          chk.type = 'checkbox';
          chk.className = 'rule-switch';
          chk.checked = rule.enabled !== false;
          chk.title = rule.enabled !== false ? '点击暂停此条规则' : '点击启用此条规则';
          chk.addEventListener('change', () => {
            const next = (currentSettings.dislikeRules || []).map((r) =>
              r.id === rule.id ? { ...r, enabled: chk.checked } : r
            );
            savePatch({ dislikeRules: next });
          });

          const body = document.createElement('div');
          body.className = 'rule-body';

          const ta = document.createElement('textarea');
          ta.className = 'rule-edit-area';
          ta.rows = 1;
          ta.spellcheck = false;
          ta.value = rule.text || '';
          ta.addEventListener('input', () => fitRuleTextarea(ta));
          ta.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
              e.preventDefault();
              ta.blur();
            }
          });
          ta.addEventListener('blur', () => {
            const trimmed = ta.value.trim();
            if (!trimmed) {
              ta.value = rule.text || '';
              fitRuleTextarea(ta);
              return;
            }
            if (trimmed !== rule.text) {
              const next = (currentSettings.dislikeRules || []).map((r) =>
                r.id === rule.id ? { ...r, text: trimmed, source: 'manual' } : r
              );
              savePatch({ dislikeRules: next });
            }
          });

          const meta = document.createElement('div');
          meta.className = 'rule-meta';
          const badge = document.createElement('span');
          badge.className = 'rule-badge' + (rule.source === 'ai' ? ' ai' : '');
          badge.textContent =
            rule.source === 'ai' ? 'AI 提炼' : rule.source === 'manual' ? '手动维护' : '默认内置';
          meta.appendChild(badge);
          if (rule.reason) {
            const rsn = document.createElement('span');
            rsn.textContent = rule.reason;
            meta.appendChild(rsn);
          }

          body.appendChild(ta);
          body.appendChild(meta);

          const del = document.createElement('button');
          del.type = 'button';
          del.className = 'rule-del-btn';
          del.title = '移除此条（后续扫描不会再自动加回）';
          del.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
          del.addEventListener('click', () => {
            const nextRules = (currentSettings.dislikeRules || []).filter((r) => r.id !== rule.id);
            const prevDismissed = Array.isArray(currentSettings.dismissedRuleKeys)
              ? currentSettings.dismissedRuleKeys
              : [];
            const nextDismissed = Array.from(
              new Set([...prevDismissed, rule.id, normalizeKeyClient(rule.text)].filter(Boolean))
            );
            savePatch({ dislikeRules: nextRules, dismissedRuleKeys: nextDismissed });
          });

          row.appendChild(chk);
          row.appendChild(body);
          row.appendChild(del);
          containerEl.appendChild(row);
          if (activeTab === 'persona') {
            requestAnimationFrame(() => fitRuleTextarea(ta));
          }
        }
      }

      renderRuleGroup(
        $('list-pred-rules'),
        predRules,
        '暂无防蠢建议规则，可在上方输入框添加或点击右上角从历史对话提炼'
      );
      renderRuleGroup(
        $('list-agent-rules'),
        agentRules,
        '暂无防 AI 踩坑红线，可在上方切换到「防 AI 踩坑」后添加'
      );

      if (document.activeElement !== $('input-style-notes')) {
        $('input-style-notes').value = currentSettings.customStyleNotes || '';
      }

      $('signal-scan-meta').textContent = `（已扫描 ${profile?.scannedSessions ?? 0} 个会话，捕获 ${profile?.correctionCount ?? 0} 条纠偏原句）`;

      function prefillQuickRule(cat, draftText) {
        newRuleCategory = cat;
        document.querySelectorAll('#seg-new-rule-cat .seg-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.rcat === cat);
        });
        const inp = $('input-new-rule');
        inp.value = draftText;
        inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => {
          inp.focus();
          inp.select();
        }, 120);
      }

      const ignList = $('ignored-signal-list');
      ignList.innerHTML = '';
      const ignS = (stats?.ignoredSamples || []).slice(0, 10);
      if (ignS.length === 0) {
        ignList.innerHTML = '<div class="list-row" style="color:var(--gp-muted);">日常忽略不合适的预测后，此处会自动记录对比供提炼避坑规则</div>';
      } else {
        for (const item of ignS) {
          const d = document.createElement('div');
          d.className = 'list-row';
          const predStr = typeof item === 'string' ? item : item.predicted || '';
          const actStr = typeof item === 'object' && item.actual ? item.actual : '';
          const top = document.createElement('div');
          top.className = 'row-flex';
          const sp = document.createElement('span');
          sp.textContent = `未采纳预测：「${predStr}」`;
          const actBtn = document.createElement('button');
          actBtn.type = 'button';
          actBtn.className = 'btn-text';
          actBtn.textContent = '+ 设为禁区';
          actBtn.addEventListener('click', () => {
            prefillQuickRule('predictor', `遇到类似场景时不要盲目建议「${predStr.slice(0, 26)}」`);
          });
          top.appendChild(sp);
          top.appendChild(actBtn);
          d.appendChild(top);
          if (actStr) {
            const sub = document.createElement('div');
            sub.className = 'sub-note';
            sub.textContent = `你实际发送：「${actStr}」`;
            d.appendChild(sub);
          }
          ignList.appendChild(d);
        }
      }

      const corrList = $('correction-signal-list');
      corrList.innerHTML = '';
      const corrS = (profile?.correctionSamples || []).slice(0, 12);
      if (corrS.length === 0) {
        corrList.innerHTML = '<div class="list-row" style="color:var(--gp-muted);">暂未捕获到明显纠偏原句</div>';
      } else {
        for (const c of corrS) {
          const d = document.createElement('div');
          d.className = 'list-row';
          const top = document.createElement('div');
          top.className = 'row-flex';
          const sp = document.createElement('span');
          const txt = typeof c === 'string' ? c : c.text || '';
          sp.textContent = txt;
          const actBtn = document.createElement('button');
          actBtn.type = 'button';
          actBtn.className = 'btn-text';
          actBtn.textContent = '+ 设为红线';
          actBtn.addEventListener('click', () => {
            prefillQuickRule('agent', txt.slice(0, 60));
          });
          top.appendChild(sp);
          top.appendChild(actBtn);
          d.appendChild(top);
          if (typeof c === 'object' && c.prevBrief) {
            const sub = document.createElement('div');
            sub.className = 'sub-note';
            sub.textContent = `前文背景：${c.prevBrief}`;
            d.appendChild(sub);
          }
          corrList.appendChild(d);
        }
      }

      // History Stat Bar
      const byK = stats?.acceptedByKey || {};
      $('history-stat-bar').innerHTML = `
        <span><strong>${gen}</strong>累计生成</span>
        <span><strong>${acc} (${ratePct})</strong>已实装</span>
        <span><strong>${ign}</strong>未采纳</span>
        <span><strong>${skp}</strong>静默跳过</span>
        <span><strong>Tab ${byK.Tab || 0} / → ${byK.ArrowRight || 0} / ↵ ${byK.Enter || 0}</strong>实装按键</span>
      `;
      renderHistoryList();

      if (activeTab === 'prompts') {
        syncPromptStudio();
      } else {
        $('nav-prompt-dot').hidden = !(isPromptCustomized('predictor') || isPromptCustomized('profiler'));
      }
      updateSandboxVisibility();
    }

    async function savePatch(patch) {
      const snap = await transport.updateSettings(patch);
      renderSnapshot(snap);
      return snap;
    }

    // Navigation
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchMainTab(btn.dataset.tab));
    });

    // Console Settings
    $('toggle-enabled').addEventListener('change', (e) => {
      savePatch({ enabled: e.target.checked });
    });

    document.querySelectorAll('#seg-policy .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => savePatch({ triggerPolicy: btn.dataset.val }));
    });

    function applyHistoryCount(val) {
      const n = Math.max(1, Math.min(30, Math.round(Number(val) || 10)));
      $('input-history-count').value = String(n);
      savePatch({ contextHistoryCount: n });
    }
    document.querySelectorAll('#seg-history .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => applyHistoryCount(btn.dataset.val));
    });
    $('input-history-count').addEventListener('change', (e) => applyHistoryCount(e.target.value));
    $('step-hist-dec').addEventListener('click', () => {
      applyHistoryCount((Number($('input-history-count').value) || 10) - 1);
    });
    $('step-hist-inc').addEventListener('click', () => {
      applyHistoryCount((Number($('input-history-count').value) || 10) + 1);
    });

    document.querySelectorAll('#seg-enter .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => savePatch({ enterBehavior: btn.dataset.val }));
    });

    document.querySelectorAll('#seg-delay .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => savePatch({ delayMs: Number(btn.dataset.val) }));
    });

    document.querySelectorAll('#seg-provider .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => savePatch({ provider: btn.dataset.val }));
    });

    $('select-ag-model').addEventListener('change', (e) => {
      savePatch({ antigravityModel: e.target.value });
    });

    $('btn-save-api').addEventListener('click', () => {
      savePatch({
        provider: 'openai_compatible',
        customApi: {
          baseUrl: $('input-api-base').value.trim() || 'https://api.openai.com/v1',
          model: $('input-api-model').value.trim() || 'gpt-4.1-mini',
          apiKey: $('input-api-key').value.trim(),
        },
      });
    });

    // Quick Add Dislike Rule + Notes + Signal Sub-tabs
    document.querySelectorAll('#seg-new-rule-cat .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        newRuleCategory = btn.dataset.rcat;
        document.querySelectorAll('#seg-new-rule-cat .seg-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        $('input-new-rule').placeholder =
          newRuleCategory === 'agent'
            ? '添加讨厌的 AI 执行毛病（如：改完代码必须先跑通测试再回复），按回车加入...'
            : '添加不喜欢的建议情况（如：没等我看完报错日志前别催我重试），按回车加入...';
        $('input-new-rule').focus();
      });
    });

    async function handleAddRule() {
      const inp = $('input-new-rule');
      const text = inp.value.trim();
      if (text.length < 2) return;
      const newRule = {
        id: `manual-${Date.now().toString(36)}`,
        category: newRuleCategory,
        text,
        source: 'manual',
        reason: '手动添加',
        enabled: true,
      };
      inp.value = '';
      const prevRules = Array.isArray(currentSettings.dislikeRules) ? currentSettings.dislikeRules : [];
      const prevDismissed = Array.isArray(currentSettings.dismissedRuleKeys) ? currentSettings.dismissedRuleKeys : [];
      const normK = normalizeKeyClient(text);
      await savePatch({
        dislikeRules: [newRule, ...prevRules],
        dismissedRuleKeys: prevDismissed.filter((k) => k !== normK),
      });
    }

    $('btn-add-rule').addEventListener('click', () => {
      handleAddRule().catch(() => {});
    });
    $('input-new-rule').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault();
        handleAddRule().catch(() => {});
      }
    });

    $('input-style-notes').addEventListener('input', () => {
      $('notes-save-hint').textContent = '待保存...';
      clearTimeout(notesSaveTimer);
      notesSaveTimer = setTimeout(async () => {
        await savePatch({ customStyleNotes: $('input-style-notes').value.trim() });
        $('notes-save-hint').textContent = '✓ 已自动保存';
      }, 520);
    });

    document.querySelectorAll('#seg-signal-tab .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.stab;
        document.querySelectorAll('#seg-signal-tab .seg-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        $('ignored-signal-list').hidden = mode !== 'ignored';
        $('correction-signal-list').hidden = mode !== 'corrections';
      });
    });

    $('btn-refresh-profile').addEventListener('click', async () => {
      const btn = $('btn-refresh-profile');
      btn.disabled = true;
      btn.textContent = '扫描提炼中...';
      try {
        const snap = await transport.refreshProfile();
        renderSnapshot(snap);
      } finally {
        btn.disabled = false;
        btn.textContent = '↻ 从历史对话提炼';
      }
    });

    // Prompt Studio (1 + 2) Unified Document Editor
    document.querySelectorAll('[data-pkind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activePromptKind = btn.dataset.pkind;
        $('prompt-test-bar').hidden = true;
        $('var-popover').hidden = true;
        syncPromptStudio();
      });
    });

    document.querySelectorAll('#seg-prompt-mode .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        promptViewMode = btn.dataset.pmode;
        $('var-popover').hidden = true;
        syncPromptStudio();
      });
    });

    $('btn-toggle-vars').addEventListener('click', (e) => {
      e.stopPropagation();
      $('var-popover').hidden = !$('var-popover').hidden;
    });
    document.addEventListener('click', () => {
      const pop = $('var-popover');
      if (pop && !pop.hidden) pop.hidden = true;
    });

    $('prompt-editor').addEventListener('input', () => {
      autoGrowTextarea($('prompt-editor'));
      schedulePromptAutoSave();
    });

    $('prompt-editor').addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        flushPromptSave().catch(() => {});
      }
    });

    $('btn-reset-prompt').addEventListener('click', async () => {
      const def = getDefaultTemplate(activePromptKind);
      promptDrafts[activePromptKind] = def;
      $('prompt-editor').value = def;
      autoGrowTextarea($('prompt-editor'));
      await flushPromptSave();
      if (promptViewMode === 'preview') syncPromptStudio();
    });

    $('btn-copy-preview').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText($('prompt-live-preview').textContent || '');
        const b = $('btn-copy-preview');
        b.textContent = '已复制';
        setTimeout(() => { b.textContent = '复制'; }, 1400);
      } catch {}
    });

    $('btn-close-test').addEventListener('click', () => {
      $('prompt-test-bar').hidden = true;
    });

    $('btn-test-prompt').addEventListener('click', async () => {
      const btn = $('btn-test-prompt');
      const bar = $('prompt-test-bar');
      const txt = $('prompt-test-text');
      btn.disabled = true;
      btn.textContent = '试跑中...';
      bar.hidden = false;
      txt.textContent = '正在调用模型实时验证...';
      try {
        await flushPromptSave();
        if (activePromptKind === 'predictor') {
          const res = await transport.runDemoPredict();
          if (res?.snapshot) renderSnapshot(res.snapshot);
          txt.textContent = res?.suggestion
            ? `试跑输出（${res.modelUsed || '内置模型'}，${((res.latencyMs || 0) / 1000).toFixed(1)}s）：「${res.suggestion}」`
            : '未返回有效建议，请检查推理模型设置';
        } else {
          const snap = await transport.refreshProfile();
          renderSnapshot(snap);
          const enabledRules = (snap?.settings?.dislikeRules || []).filter((r) => r.enabled !== false);
          txt.textContent = `提炼完成！当前共启用 ${enabledRules.length} 条反感行为与避坑规则（可在左侧「反感行为与避坑」查看与编辑）`;
        }
      } catch (err) {
        txt.textContent = '试跑异常：' + (err?.message || err);
      } finally {
        btn.disabled = false;
        btn.textContent = '▶ 试跑';
      }
    });

    // History Filter
    document.querySelectorAll('#seg-history-filter .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        historyFilter = btn.dataset.filter;
        document.querySelectorAll('#seg-history-filter .seg-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        renderHistoryList();
      });
    });

    // Sandbox Preview
    async function triggerSandboxPredict() {
      const btn = $('btn-demo-predict');
      sandboxGenerating = true;
      btn.disabled = true;
      $('sandbox-input').value = '';
      updateSandboxVisibility();
      $('sandbox-status').textContent = '正在结合你的反感行为避坑清单生成建议...';
      try {
        const res = await transport.runDemoPredict();
        sandboxGenerating = false;
        if (res?.suggestion) {
          demoGhostText = res.suggestion;
          $('sandbox-status').textContent = `已生成（${((res.latencyMs || 0) / 1000).toFixed(1)}s）— 按 Tab / → / Enter 实装，按 Esc 查看内联胶囊`;
          $('sandbox-input').focus();
        }
        if (res?.snapshot) renderSnapshot(res.snapshot);
      } catch (err) {
        sandboxGenerating = false;
        $('sandbox-status').textContent = '生成提示：' + (err?.message || err);
      } finally {
        sandboxGenerating = false;
        btn.disabled = false;
        updateSandboxVisibility();
      }
    }

    $('btn-demo-predict').addEventListener('click', triggerSandboxPredict);
    $('sandbox-inline-wand').addEventListener('mousedown', (e) => e.preventDefault());
    $('sandbox-inline-wand').addEventListener('click', triggerSandboxPredict);

    const sbInput = $('sandbox-input');
    sbInput.addEventListener('input', updateSandboxVisibility);
    sbInput.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (!sbInput.value && demoGhostText && !sandboxGenerating) {
        if (e.key === 'Tab' || e.key === 'ArrowRight' || e.key === 'Enter') {
          e.preventDefault();
          sbInput.value = demoGhostText;
          updateSandboxVisibility();
          const mode = currentSettings?.enterBehavior || 'materialize';
          $('sandbox-status').textContent =
            e.key === 'Enter' && mode === 'send'
              ? `已通过 Enter 实装并发送：「${demoGhostText}」`
              : `已通过 ${e.key} 实装为草稿，清空后按 Esc 可查看内联胶囊`;
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          demoGhostText = '';
          updateSandboxVisibility();
          $('sandbox-status').textContent = '已切换至无建议态，可直接点击上方框内的「生成建议」内联胶囊';
        }
      }
    });

    transport.getSnapshot().then(renderSnapshot).catch(() => {});
    return { renderSnapshot };
  };
}
