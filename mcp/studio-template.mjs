/**
 * Shared Studio UI template for AG Ghost Prompt v1.1
 * Used by both MCP App (ui://ag-ghost-prompt/panel.html) and Sidecar Aux Pane.
 * Native Antigravity Onyx design language with 4-tab workbench & live Prompt 1 + 2 Studio.
 */
export function buildStudioStyles() {
  return `
  :root {
    color-scheme: light;
    --gp-bg: var(--color-background-primary, var(--background, #f6f7f8));
    --gp-surface: var(--color-background-secondary, var(--card, #ffffff));
    --gp-elevated: #ffffff;
    --gp-fg: var(--color-text-primary, var(--foreground, #18181b));
    --gp-fg-2: var(--secondary-foreground, #3f3f46);
    --gp-muted: var(--color-text-secondary, var(--muted-foreground, #71717a));
    --gp-ghost: color-mix(in srgb, var(--gp-fg) 43%, transparent);
    --gp-border: var(--color-border-primary, var(--border, rgba(10, 10, 12, 0.085)));
    --gp-border-strong: rgba(10, 10, 12, 0.15);
    --gp-hover: color-mix(in srgb, var(--gp-fg) 5%, transparent);
    --gp-field: color-mix(in srgb, var(--gp-fg) 3.8%, transparent);
    --gp-accent: #2563eb;
    --gp-accent-soft: rgba(37, 99, 235, 0.10);
    --gp-accent-border: rgba(37, 99, 235, 0.28);
    --gp-ok: #16a34a;
    --gp-ok-soft: rgba(22, 163, 74, 0.11);
    --gp-warn: #d97706;
    --gp-warn-soft: rgba(217, 119, 6, 0.12);
    --gp-shadow: 0 1px 3px rgba(10, 10, 12, 0.04), 0 1px 2px rgba(10, 10, 12, 0.02);
    --gp-font: var(--font-sans, var(--font-family, -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif));
    --gp-mono: var(--editor-font-family, "SF Mono", ui-monospace, Menlo, Consolas, monospace);
    --gp-ease: cubic-bezier(0.23, 1, 0.32, 1);
  }

  :root[data-theme="dark"] {
    color-scheme: dark;
    --gp-bg: var(--color-background-primary, var(--background, #101010));
    --gp-surface: var(--color-background-secondary, var(--card, #171719));
    --gp-elevated: #1e1e21;
    --gp-fg: var(--color-text-primary, var(--foreground, #ededef));
    --gp-fg-2: var(--secondary-foreground, #c8c8ce);
    --gp-muted: var(--color-text-secondary, var(--muted-foreground, #8e8e95));
    --gp-ghost: color-mix(in srgb, var(--gp-fg) 43%, transparent);
    --gp-border: var(--color-border-primary, var(--border, rgba(255, 255, 255, 0.08)));
    --gp-border-strong: rgba(255, 255, 255, 0.15);
    --gp-hover: color-mix(in srgb, var(--gp-fg) 6.5%, transparent);
    --gp-field: rgba(255, 255, 255, 0.042);
    --gp-accent: #4f86ff;
    --gp-accent-soft: rgba(79, 134, 255, 0.14);
    --gp-accent-border: rgba(79, 134, 255, 0.34);
    --gp-ok: #34d399;
    --gp-ok-soft: rgba(52, 211, 153, 0.14);
    --gp-warn: #fbbf24;
    --gp-warn-soft: rgba(251, 191, 36, 0.14);
    --gp-shadow: 0 8px 24px rgba(0, 0, 0, 0.32);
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

  .shell {
    display: flex;
    flex-direction: column;
    height: 100vh;
    width: 100%;
    overflow: hidden;
  }

  /* Onyx Command Topbar (keeps controls away from far-right OS toast zone) */
  .topbar {
    flex: 0 0 auto;
    background: var(--gp-surface);
    border-bottom: 1px solid var(--gp-border);
    padding: 10px 20px;
  }

  .topbar-inner {
    max-width: 1140px;
    margin: 0 auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
  }

  .brand-row {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .brand-icon {
    width: 26px;
    height: 26px;
    border-radius: 8px;
    corner-shape: squircle;
    background: color-mix(in srgb, var(--gp-fg) 9%, var(--gp-surface));
    border: 1px solid var(--gp-border-strong);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--gp-fg);
    flex: none;
  }

  .brand-name {
    font-weight: 650;
    font-size: 14px;
    letter-spacing: -0.01em;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 22px;
    padding: 0 9px;
    border-radius: 9999px;
    font-size: 11.5px;
    font-weight: 500;
    background: var(--gp-field);
    color: var(--gp-muted);
    border: 1px solid var(--gp-border);
    white-space: nowrap;
  }

  .chip.ok {
    background: var(--gp-ok-soft);
    color: var(--gp-ok);
    border-color: transparent;
  }

  .chip.warn {
    background: var(--gp-warn-soft);
    color: var(--gp-warn);
    border-color: transparent;
  }

  .chip.accent {
    background: var(--gp-accent-soft);
    color: var(--gp-accent);
    border-color: transparent;
  }

  .divider-v {
    width: 1px;
    height: 16px;
    background: var(--gp-border-strong);
    margin: 0 2px;
  }

  /* Master Switch */
  .switch-wrap {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    cursor: pointer;
    user-select: none;
    font-size: 12px;
    font-weight: 550;
    padding: 3px 8px 3px 4px;
    border-radius: 9999px;
    transition: background 140ms var(--gp-ease);
  }
  .switch-wrap:hover {
    background: var(--gp-hover);
  }
  .switch-wrap input {
    appearance: none;
    width: 32px;
    height: 18px;
    border-radius: 9999px;
    background: color-mix(in srgb, var(--gp-fg) 22%, transparent);
    position: relative;
    cursor: pointer;
    transition: background 160ms var(--gp-ease);
    margin: 0;
    flex: none;
  }
  .switch-wrap input::after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #ffffff;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
    transition: transform 160ms var(--gp-ease);
  }
  .switch-wrap input:checked {
    background: var(--gp-ok);
  }
  .switch-wrap input:checked::after {
    transform: translateX(14px);
  }

  /* Navigation Tabs */
  .nav-tabs {
    display: inline-flex;
    align-items: center;
    padding: 3px;
    background: var(--gp-field);
    border: 1px solid var(--gp-border);
    border-radius: 9999px;
    gap: 2px;
  }

  .nav-tab {
    appearance: none;
    border: 0;
    background: transparent;
    color: var(--gp-muted);
    height: 28px;
    padding: 0 13px;
    border-radius: 9999px;
    font-size: 12px;
    font-weight: 560;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    white-space: nowrap;
    transition: color 140ms var(--gp-ease), background-color 140ms var(--gp-ease);
  }
  .nav-tab:hover {
    color: var(--gp-fg);
  }
  .nav-tab.active {
    background: var(--gp-surface);
    color: var(--gp-fg);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.14), inset 0 0 0 0.5px var(--gp-border-strong);
  }
  .tab-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--gp-accent);
  }

  /* Main Scroll Area */
  .main-scroll {
    flex: 1;
    overflow-y: auto;
    padding: 18px 20px 42px;
  }

  .page-wrap {
    max-width: 1140px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  /* Compact KPI Strip */
  .kpi-strip {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
  }
  @media (max-width: 820px) {
    .kpi-strip {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  .kpi-card {
    background: var(--gp-surface);
    border: 1px solid var(--gp-border);
    border-radius: 12px;
    corner-shape: squircle;
    padding: 11px 14px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .kpi-val {
    font-size: 18px;
    font-weight: 680;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
  }
  .kpi-lbl {
    font-size: 11.5px;
    color: var(--gp-muted);
  }

  /* Two-Column Grids */
  .grid-2 {
    display: grid;
    grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.92fr);
    gap: 14px;
    align-items: start;
  }
  .grid-prompt {
    display: grid;
    grid-template-columns: minmax(0, 1.08fr) minmax(0, 0.92fr);
    gap: 14px;
    align-items: stretch;
  }
  @media (max-width: 860px) {
    .grid-2, .grid-prompt {
      grid-template-columns: 1fr;
    }
  }

  .stack {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
  }

  .card {
    background: var(--gp-surface);
    border: 1px solid var(--gp-border);
    border-radius: 14px;
    corner-shape: squircle;
    padding: 16px;
    box-shadow: var(--gp-shadow);
  }

  .card-hd {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 12px;
  }

  .card-title {
    font-size: 13.5px;
    font-weight: 650;
    letter-spacing: -0.01em;
    display: flex;
    align-items: center;
    gap: 7px;
  }

  .card-sub {
    font-size: 11.5px;
    color: var(--gp-muted);
    margin-top: 2px;
    line-height: 1.45;
  }

  /* Buttons */
  .btn {
    appearance: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 30px;
    padding: 0 12px;
    border-radius: 9999px;
    border: 1px solid var(--gp-border-strong);
    background: var(--gp-surface);
    color: var(--gp-fg);
    font-size: 12px;
    font-weight: 560;
    cursor: pointer;
    white-space: nowrap;
    transition: background-color 140ms var(--gp-ease), border-color 140ms var(--gp-ease), opacity 140ms ease;
  }
  .btn:hover {
    background: var(--gp-hover);
  }
  .btn.primary {
    background: var(--gp-fg);
    border-color: var(--gp-fg);
    color: var(--gp-bg);
  }
  .btn.primary:hover {
    opacity: 0.9;
  }
  .btn.ghost {
    border-color: transparent;
    background: var(--gp-field);
  }
  .btn.ghost:hover {
    background: var(--gp-hover);
    border-color: var(--gp-border);
  }
  .btn:disabled {
    opacity: 0.48;
    cursor: not-allowed;
  }

  /* Form Rows & Segmented Controls */
  .form-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 11px 0;
    border-bottom: 1px solid var(--gp-border);
  }
  .form-row:first-of-type {
    padding-top: 2px;
  }
  .form-row:last-of-type {
    border-bottom: 0;
    padding-bottom: 0;
  }
  .form-label {
    font-size: 12.5px;
    font-weight: 580;
  }
  .form-hint {
    font-size: 11.5px;
    color: var(--gp-muted);
    margin-top: 2px;
  }

  .seg-group {
    display: inline-flex;
    padding: 2.5px;
    background: var(--gp-field);
    border: 1px solid var(--gp-border);
    border-radius: 9999px;
    gap: 2px;
    flex: none;
  }
  .seg-btn {
    appearance: none;
    border: 0;
    background: transparent;
    padding: 4.5px 10px;
    border-radius: 9999px;
    font-size: 11.5px;
    font-weight: 550;
    color: var(--gp-muted);
    cursor: pointer;
    white-space: nowrap;
    transition: color 130ms ease, background-color 130ms ease;
  }
  .seg-btn:hover {
    color: var(--gp-fg);
  }
  .seg-btn.active {
    background: var(--gp-surface);
    color: var(--gp-fg);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.12), inset 0 0 0 0.5px var(--gp-border-strong);
  }

  .field-input, .field-select {
    width: 100%;
    height: 33px;
    padding: 0 11px;
    border-radius: 9px;
    corner-shape: squircle;
    border: 1px solid var(--gp-border-strong);
    background: var(--gp-field);
    font-size: 12.5px;
    outline: none;
    transition: border-color 140ms ease;
  }
  .field-input:focus, .field-select:focus, .field-textarea:focus, .prompt-textarea:focus {
    border-color: var(--gp-accent);
  }

  .field-textarea {
    width: 100%;
    min-height: 68px;
    padding: 9px 11px;
    border-radius: 10px;
    corner-shape: squircle;
    border: 1px solid var(--gp-border-strong);
    background: var(--gp-field);
    font-size: 12.5px;
    line-height: 1.5;
    resize: vertical;
    outline: none;
  }

  /* Onyx Realistic Composer Sandbox */
  .sandbox-shell {
    background: var(--gp-field);
    border: 1px solid var(--gp-border-strong);
    border-radius: 18px;
    padding: 12px 14px 10px;
    transition: border-color 150ms ease, box-shadow 150ms ease;
  }
  .sandbox-shell:focus-within {
    border-color: color-mix(in srgb, var(--gp-fg) 32%, transparent);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--gp-fg) 6%, transparent);
  }
  .sandbox-line-box {
    position: relative;
    min-height: 26px;
    display: flex;
    align-items: center;
  }
  .mock-input {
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
  .mock-overlay {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    white-space: nowrap;
    overflow: visible;
    pointer-events: none;
    color: var(--gp-ghost);
    font-size: 13.5px;
    line-height: 22px;
    z-index: 3;
  }
  .mock-inline-wand {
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
    transition: color 140ms var(--gp-ease), background-color 140ms var(--gp-ease), box-shadow 140ms var(--gp-ease);
  }
  .mock-inline-wand:hover {
    color: color-mix(in srgb, var(--gp-fg) 76%, transparent);
    background: var(--gp-hover);
    box-shadow: inset 0 0 0 0.5px var(--gp-border-strong);
  }
  .sandbox-footer {
    margin-top: 12px;
    padding-top: 8px;
    border-top: 1px solid var(--gp-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 11px;
    color: var(--gp-muted);
  }
  .kbd {
    display: inline-flex;
    align-items: center;
    height: 18px;
    padding: 0 5px;
    border-radius: 4px;
    background: var(--gp-surface);
    border: 1px solid var(--gp-border-strong);
    font-family: var(--gp-mono);
    font-size: 10.5px;
    color: var(--gp-fg-2);
  }

  /* Prompt Studio (1 + 2) */
  .prompt-Kind-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    background: var(--gp-surface);
    border: 1px solid var(--gp-border);
    border-radius: 14px;
    corner-shape: squircle;
    padding: 12px 16px;
  }

  .prompt-switch-group {
    display: inline-flex;
    gap: 6px;
    flex-wrap: wrap;
  }

  .prompt-switch-btn {
    appearance: none;
    border: 1px solid var(--gp-border);
    background: var(--gp-field);
    color: var(--gp-fg-2);
    height: 34px;
    padding: 0 14px;
    border-radius: 9999px;
    font-size: 12.5px;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    transition: all 140ms var(--gp-ease);
  }
  .prompt-switch-btn:hover {
    border-color: var(--gp-border-strong);
    color: var(--gp-fg);
  }
  .prompt-switch-btn.active {
    background: var(--gp-fg);
    border-color: var(--gp-fg);
    color: var(--gp-bg);
  }
  .prompt-switch-btn.active .p-badge {
    background: rgba(128, 128, 128, 0.28);
    color: inherit;
  }
  .p-badge {
    font-size: 10.5px;
    font-weight: 550;
    padding: 1px 7px;
    border-radius: 9999px;
    background: var(--gp-surface);
    color: var(--gp-muted);
  }

  .var-bar {
    display: flex;
    align-items: center;
    gap: 5px;
    flex-wrap: wrap;
    margin-bottom: 9px;
  }
  .var-chip {
    appearance: none;
    border: 1px dashed var(--gp-border-strong);
    background: var(--gp-field);
    color: var(--gp-fg-2);
    height: 23px;
    padding: 0 8px;
    border-radius: 6px;
    font-family: var(--gp-mono);
    font-size: 11px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    transition: background-color 120ms ease, border-color 120ms ease;
  }
  .var-chip:hover {
    background: var(--gp-hover);
    border-style: solid;
    border-color: var(--gp-accent);
    color: var(--gp-fg);
  }

  .prompt-textarea {
    width: 100%;
    min-height: 360px;
    padding: 12px;
    border-radius: 10px;
    corner-shape: squircle;
    border: 1px solid var(--gp-border-strong);
    background: var(--gp-field);
    font-family: var(--gp-mono);
    font-size: 12px;
    line-height: 1.58;
    resize: vertical;
    outline: none;
  }

  .prompt-preview-box {
    width: 100%;
    min-height: 310px;
    max-height: 430px;
    overflow-y: auto;
    margin: 0;
    padding: 12px;
    border-radius: 10px;
    corner-shape: squircle;
    border: 1px solid var(--gp-border);
    background: var(--gp-field);
    font-family: var(--gp-mono);
    font-size: 11.5px;
    line-height: 1.56;
    color: var(--gp-fg-2);
    white-space: pre-wrap;
    word-break: break-word;
  }

  .prompt-footer {
    margin-top: 10px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }

  .dirty-state {
    font-size: 11.5px;
    color: var(--gp-muted);
  }
  .dirty-state.unsaved {
    color: var(--gp-warn);
    font-weight: 560;
  }

  .test-output-box {
    margin-top: 10px;
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px solid var(--gp-accent-border);
    background: var(--gp-accent-soft);
    font-size: 12px;
    line-height: 1.5;
  }

  /* Tags & Lists */
  .tag-list {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .style-tag {
    display: inline-flex;
    align-items: center;
    height: 24px;
    padding: 0 10px;
    border-radius: 9999px;
    background: var(--gp-field);
    border: 1px solid var(--gp-border-strong);
    color: var(--gp-fg);
    font-size: 11.5px;
    font-weight: 550;
  }
  .avoid-tag {
    display: inline-flex;
    align-items: center;
    height: 24px;
    padding: 0 10px;
    border-radius: 9999px;
    background: var(--gp-warn-soft);
    color: var(--gp-warn);
    font-size: 11.5px;
    font-weight: 550;
  }

  .sample-list, .history-list {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .sample-item, .history-row {
    padding: 9px 11px;
    border-radius: 9px;
    corner-shape: squircle;
    background: var(--gp-field);
    border: 1px solid var(--gp-border);
    font-size: 12px;
    line-height: 1.46;
  }

  .history-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
  .history-text {
    font-weight: 560;
    color: var(--gp-fg);
    min-width: 0;
    flex: 1;
  }
  .history-actual {
    margin-top: 4px;
    font-size: 11.5px;
    color: var(--gp-muted);
  }

  /* Bottom Floating Toast */
  .floating-toast {
    position: fixed;
    left: 50%;
    bottom: 18px;
    transform: translate(-50%, 14px);
    opacity: 0;
    pointer-events: none;
    background: var(--gp-fg);
    color: var(--gp-bg);
    padding: 6px 14px;
    border-radius: 9999px;
    font-size: 12px;
    font-weight: 560;
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
    transition: opacity 160ms var(--gp-ease), transform 160ms var(--gp-ease);
    z-index: 100;
  }
  .floating-toast.show {
    opacity: 1;
    transform: translate(-50%, 0);
  }
  `;
}

export function buildStudioBodyHtml() {
  return `
  <div class="shell">
    <header class="topbar">
      <div class="topbar-inner">
        <div class="brand-row">
          <div class="brand-icon" aria-hidden="true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>
              <path d="M20 3v4"/><path d="M22 5h-4"/>
            </svg>
          </div>
          <span class="brand-name">Ghost Prompt</span>
          <span id="bridge-chip" class="chip">检测壳层桥中</span>
          <div class="divider-v"></div>
          <label class="switch-wrap" title="全局启用或暂停输入框跟进建议">
            <input id="toggle-enabled" type="checkbox" checked />
            <span>启用跟进建议</span>
          </label>
        </div>

        <nav class="nav-tabs" aria-label="工作台视图切换">
          <button type="button" class="nav-tab active" data-tab="console">控制台</button>
          <button type="button" class="nav-tab" data-tab="prompts">
            <span>提示词引擎</span>
            <span id="nav-prompt-dot" class="tab-dot" hidden title="已启用自定义提示词"></span>
          </button>
          <button type="button" class="nav-tab" data-tab="persona">我的说话风格画像</button>
          <button type="button" class="nav-tab" data-tab="history">实装记录</button>
        </nav>
      </div>
    </header>

    <main class="main-scroll">
      <div class="page-wrap">

        <!-- TAB 1: CONSOLE (Strategy + Model + Realistic Sandbox) -->
        <div id="view-console" class="stack">
          <div class="kpi-strip">
            <div class="kpi-card">
              <div id="kpi-rate" class="kpi-val">--</div>
              <div id="kpi-rate-sub" class="kpi-lbl">采纳率（已实装 0 / 未采纳 0）</div>
            </div>
            <div class="kpi-card">
              <div id="kpi-skip" class="kpi-val">0</div>
              <div class="kpi-lbl">静默跳过低价值回合</div>
            </div>
            <div class="kpi-card">
              <div id="kpi-corpus" class="kpi-val">--</div>
              <div id="kpi-corpus-sub" class="kpi-lbl">有效真实语料</div>
            </div>
            <div class="kpi-card">
              <div id="kpi-latency" class="kpi-val">--</div>
              <div class="kpi-lbl">平均生成耗时</div>
            </div>
          </div>

          <div class="grid-2">
            <div class="stack">
              <section class="card">
                <div class="card-hd">
                  <div>
                    <div class="card-title">生成策略与快捷键</div>
                    <div class="card-sub">所有开关切换即刻自动保存生效，发送消息瞬间实时结算采纳状态</div>
                  </div>
                </div>

                <div class="form-row">
                  <div>
                    <div class="form-label">出词克制策略（避免无意义打扰）</div>
                    <div class="form-hint">智能按需会在纯解释已答透、任务已收尾或只能凑出客套话时自动静默跳过</div>
                  </div>
                  <div class="seg-group" id="seg-policy">
                    <button type="button" class="seg-btn active" data-val="smart">智能按需</button>
                    <button type="button" class="seg-btn" data-val="strict">仅强意图</button>
                    <button type="button" class="seg-btn" data-val="always">每轮必出</button>
                  </div>
                </div>

                <div class="form-row">
                  <div>
                    <div class="form-label">当前目标上下文轮数（最近 X 条）</div>
                    <div class="form-hint">注入最近成对问答脉络数量（默认 10 条，范围 1 到 30 条）</div>
                  </div>
                  <div style="display:inline-flex;align-items:center;gap:6px;">
                    <div class="seg-group" id="seg-history">
                      <button type="button" class="seg-btn" data-val="5">5</button>
                      <button type="button" class="seg-btn active" data-val="10">10</button>
                      <button type="button" class="seg-btn" data-val="15">15</button>
                      <button type="button" class="seg-btn" data-val="20">20</button>
                    </div>
                    <input id="input-history-count" type="number" min="1" max="30" value="10" class="field-input" style="width:58px;height:30px;text-align:center;padding:0 4px;" title="自定义 1~30 轮" />
                  </div>
                </div>

                <div class="form-row">
                  <div>
                    <div class="form-label">空输入框按 Enter 回车键行为</div>
                    <div class="form-hint">Tab 与右方向键（→）始终为先实装进草稿可继续编辑</div>
                  </div>
                  <div class="seg-group" id="seg-enter">
                    <button type="button" class="seg-btn active" data-val="materialize">先实装草稿</button>
                    <button type="button" class="seg-btn" data-val="send">实装并直发</button>
                  </div>
                </div>

                <div class="form-row">
                  <div>
                    <div class="form-label">回合结束后静默等待时间</div>
                    <div class="form-hint">AI 回复完成后稍等片刻再浮现建议，贴合阅读节奏</div>
                  </div>
                  <div class="seg-group" id="seg-delay">
                    <button type="button" class="seg-btn" data-val="400">0.4s</button>
                    <button type="button" class="seg-btn active" data-val="900">0.9s</button>
                    <button type="button" class="seg-btn" data-val="1600">1.6s</button>
                  </div>
                </div>
              </section>

              <section class="card">
                <div class="card-hd">
                  <div>
                    <div class="card-title">推理模型通道</div>
                    <div class="card-sub">默认复用本机 Antigravity 内置无状态推理通道，不污染左侧会话列表</div>
                  </div>
                  <div class="seg-group" id="seg-provider">
                    <button type="button" class="seg-btn active" data-val="antigravity">内置零配置</button>
                    <button type="button" class="seg-btn" data-val="openai_compatible">自定义 API</button>
                  </div>
                </div>

                <div id="pane-ag-model">
                  <select id="select-ag-model" class="field-select">
                    <option value="auto">自动优选极速轻量模型</option>
                  </select>
                </div>

                <div id="pane-custom-api" hidden style="display:grid;gap:9px;">
                  <div>
                    <div style="font-size:11.5px;color:var(--gp-muted);margin-bottom:4px;">OpenAI 兼容 Base URL</div>
                    <input id="input-api-base" type="text" class="field-input" placeholder="https://api.openai.com/v1" />
                  </div>
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                    <div>
                      <div style="font-size:11.5px;color:var(--gp-muted);margin-bottom:4px;">Model 名称</div>
                      <input id="input-api-model" type="text" class="field-input" placeholder="gpt-4.1-mini" />
                    </div>
                    <div>
                      <div style="font-size:11.5px;color:var(--gp-muted);margin-bottom:4px;">API Key</div>
                      <input id="input-api-key" type="password" class="field-input" placeholder="sk-..." />
                    </div>
                  </div>
                  <div style="display:flex;justify-content:flex-end;">
                    <button id="btn-save-api" type="button" class="btn primary">保存自定义接口</button>
                  </div>
                </div>
              </section>
            </div>

            <div class="stack">
              <section class="card">
                <div class="card-hd">
                  <div>
                    <div class="card-title">仿真输入框体验沙盒</div>
                    <div class="card-sub">还原真实输入框手感：支持按 Esc 退回内联「生成建议」胶囊并点击重生成</div>
                  </div>
                  <button id="btn-demo-predict" type="button" class="btn primary">试生成一条</button>
                </div>

                <div class="sandbox-shell">
                  <div class="sandbox-line-box">
                    <input id="sandbox-input" type="text" class="mock-input" autocomplete="off" />
                    <div id="sandbox-overlay" class="mock-overlay">
                      <span id="sandbox-ghost-text">可以，就按推荐的方案直接开始做吧</span>
                      <span id="sandbox-inline-wrap" hidden>
                        <span>提问任何问题，使用 @ 提及，/ 执行操作，</span>
                        <button id="sandbox-inline-wand" type="button" class="mock-inline-wand">
                          <svg width="12.5" height="12.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>
                            <path d="M20 3v4"/><path d="M22 5h-4"/>
                          </svg>
                          <span id="sandbox-wand-label">生成建议</span>
                        </button>
                      </span>
                    </div>
                  </div>
                  <div class="sandbox-footer">
                    <span id="sandbox-status">聚焦空框按 <span class="kbd">Tab</span> <span class="kbd">→</span> <span class="kbd">Enter</span> 实装，按 <span class="kbd">Esc</span> 体验内联胶囊</span>
                    <span id="sandbox-model-tag">就绪</span>
                  </div>
                </div>
              </section>

              <section class="card">
                <div class="card-hd">
                  <div>
                    <div class="card-title">核心双提示词引擎</div>
                    <div class="card-sub">直接查看、定制或实时预览跟进预测与个人风格提炼两套底层提示词</div>
                  </div>
                  <button id="btn-goto-prompts" type="button" class="btn ghost">打开提示词引擎 →</button>
                </div>

                <div class="sample-list">
                  <div class="sample-item" style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
                    <div>
                      <div style="font-weight:600;">1. 跟进建议生成提示词（Predictor）</div>
                      <div style="font-size:11.5px;color:var(--gp-muted);">控制第一人称口吻、NONE 宁缺毋滥门控与多轮脉络承接</div>
                    </div>
                    <div style="display:flex;align-items:center;gap:8px;flex:none;">
                      <span id="overview-p1-badge" class="chip">系统默认</span>
                      <button type="button" class="btn" data-jump-prompt="predictor">编辑</button>
                    </div>
                  </div>

                  <div class="sample-item" style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
                    <div>
                      <div style="font-weight:600;">2. 风格画像蒸馏提示词（Style Profiler）</div>
                      <div style="font-size:11.5px;color:var(--gp-muted);">从真实提问与「已实装 vs 未采纳」正负样本提炼口吻标签和避坑项</div>
                    </div>
                    <div style="display:flex;align-items:center;gap:8px;flex:none;">
                      <span id="overview-p2-badge" class="chip">系统默认</span>
                      <button type="button" class="btn" data-jump-prompt="profiler">编辑</button>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        </div>

        <!-- TAB 2: PROMPT ENGINE (1 + 2 Editable Studio + Live Assembled Preview) -->
        <div id="view-prompts" class="stack" hidden>
          <div class="prompt-Kind-bar">
            <div class="prompt-switch-group">
              <button type="button" id="btn-tab-p1" class="prompt-switch-btn active" data-pkind="predictor">
                <span>1. 跟进建议生成提示词</span>
                <span id="badge-p1" class="p-badge">系统默认</span>
              </button>
              <button type="button" id="btn-tab-p2" class="prompt-switch-btn" data-pkind="profiler">
                <span>2. 风格画像蒸馏提示词</span>
                <span id="badge-p2" class="p-badge">系统默认</span>
              </button>
            </div>
            <div style="font-size:11.5px;color:var(--gp-muted);">
              支持直接修改模板文字，按 <span class="kbd">⌘S</span> 保存后下一轮对话立即生效（无需重启客户端）
            </div>
          </div>

          <div class="grid-prompt">
            <!-- Left: Editable Prompt Template -->
            <section class="card" style="display:flex;flex-direction:column;">
              <div class="card-hd">
                <div>
                  <div id="prompt-edit-title" class="card-title">1. 跟进建议生成提示词模板</div>
                  <div id="prompt-edit-desc" class="card-sub">点击下方变量胶囊可在光标处插入动态占位符；{{#selective_mode}} 块在智能按需/仅强意图模式下自动启用</div>
                </div>
              </div>

              <div id="prompt-var-bar" class="var-bar"></div>

              <textarea id="prompt-editor" class="prompt-textarea" spellcheck="false"></textarea>

              <div class="prompt-footer">
                <span id="prompt-dirty-label" class="dirty-state">当前使用系统默认模板</span>
                <div style="display:flex;align-items:center;gap:8px;">
                  <button id="btn-reset-prompt" type="button" class="btn">恢复默认模板</button>
                  <button id="btn-save-prompt" type="button" class="btn primary">保存并立即生效 (⌘S)</button>
                </div>
              </div>
            </section>

            <!-- Right: Live Rendered Full Prompt Preview + Instant Test Runner -->
            <section class="card" style="display:flex;flex-direction:column;">
              <div class="card-hd">
                <div>
                  <div class="card-title">实时最终拼装预览</div>
                  <div class="card-sub">代入你本机真实风格画像、避坑准则与上下文结构后的最终模型输入全文</div>
                </div>
                <div style="display:flex;align-items:center;gap:6px;flex:none;">
                  <button id="btn-copy-preview" type="button" class="btn ghost">复制全文</button>
                  <button id="btn-test-prompt" type="button" class="btn primary">保存并试跑验证</button>
                </div>
              </div>

              <pre id="prompt-live-preview" class="prompt-preview-box"></pre>

              <div id="prompt-test-output" class="test-output-box" hidden></div>
            </section>
          </div>
        </div>

        <!-- TAB 3: SPEAKING STYLE PERSONA -->
        <div id="view-persona" class="stack" hidden>
          <section class="card">
            <div class="card-hd">
              <div>
                <div class="card-title">我的说话风格画像</div>
                <div id="persona-meta-sub" class="card-sub">结合本机真实会话与采纳反馈动态进化</div>
              </div>
              <button id="btn-refresh-profile" type="button" class="btn primary">重新扫描并蒸馏画像</button>
            </div>

            <div style="margin-bottom:12px;">
              <div style="font-size:11.5px;font-weight:600;color:var(--gp-muted);margin-bottom:6px;">识别到的语言与协作特征标签</div>
              <div id="style-tags" class="tag-list"></div>
            </div>

            <div id="ai-persona-summary-wrap" style="margin-bottom:12px;">
              <div style="font-size:11.5px;font-weight:600;color:var(--gp-muted);margin-bottom:5px;">AI 提炼的一句话口吻指令</div>
              <div id="ai-persona-summary" class="sample-item"></div>
            </div>

            <div id="avoid-patterns-wrap" style="margin-bottom:4px;" hidden>
              <div style="font-size:11.5px;font-weight:600;color:var(--gp-muted);margin-bottom:6px;">从「未采纳」记录自动归纳的避坑准则</div>
              <div id="avoid-tags" class="tag-list"></div>
            </div>
          </section>

          <section class="card">
            <div class="card-hd">
              <div>
                <div class="card-title">长期补充口吻偏好（可选）</div>
                <div class="card-sub">作为固定高优规则注入每次生成提示词，失焦或按 ⌘S 自动保存</div>
              </div>
              <button id="btn-save-notes" type="button" class="btn">保存备注</button>
            </div>
            <textarea id="input-style-notes" class="field-textarea" placeholder="例如：偏向简短直接、不用句号收尾、代码改动后优先让我跑测试验收"></textarea>
          </section>

          <div class="grid-2">
            <section class="card">
              <div class="card-hd">
                <div>
                  <div class="card-title">近期真实语感参考样本</div>
                  <div class="card-sub">从本地会话自动采样的你本人的真实提问原句（已自动脱敏密钥）</div>
                </div>
              </div>
              <div id="sample-list" class="sample-list"></div>
            </section>

            <section class="card">
              <div class="card-hd">
                <div>
                  <div class="card-title">正负反馈进化对照</div>
                  <div class="card-sub">对比你采纳过的建议与忽略后实际发出的话，驱动画像持续贴合</div>
                </div>
              </div>
              <div id="feedback-contrast-list" class="sample-list"></div>
            </section>
          </div>
        </div>

        <!-- TAB 4: HISTORY & CONTRAST LOG -->
        <div id="view-history" class="stack" hidden>
          <section class="card">
            <div class="card-hd">
              <div>
                <div class="card-title">最近生成与发送结算记录</div>
                <div id="history-summary-sub" class="card-sub">每次发送消息瞬间比对结算，准确区分已实装与未采纳</div>
              </div>
              <div class="seg-group" id="seg-history-filter">
                <button type="button" class="seg-btn active" data-filter="all">全部</button>
                <button type="button" class="seg-btn" data-filter="accepted">已实装</button>
                <button type="button" class="seg-btn" data-filter="ignored">未采纳</button>
              </div>
            </div>
            <div id="history-list" class="history-list">
              <div style="color:var(--gp-muted);font-size:12px;">暂无历史记录</div>
            </div>
          </section>
        </div>

      </div>
    </main>

    <div id="toast-msg" class="floating-toast"></div>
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
    let historyFilter = 'all';
    let demoGhostText = '可以，就按推荐的方案直接开始做吧';
    let sandboxGenerating = false;

    // Local draft buffers for Prompt 1 & Prompt 2 so switching tabs never loses unsaved edits
    const promptDrafts = {
      predictor: null,
      profiler: null,
    };

    const PREDICTOR_VARS = [
      { token: '{{style_directive}}', desc: '你的动态说话风格画像指令' },
      { token: '{{avoid_block}}', desc: '从未采纳记录提炼的避坑准则' },
      { token: '{{custom_notes_block}}', desc: '你填写的长期补充口吻偏好' },
      { token: '{{output_rule}}', desc: '单句输出与 NONE 规则' },
      { token: '{{policy_detail_rule}}', desc: '智能按需 / 仅强意图细分规则' },
      { token: '{{accepted_samples_block}}', desc: '近期已实装正样本' },
      { token: '{{utterance_examples_block}}', desc: '近期真实提问原句样本' },
    ];

    const PROFILER_VARS = [
      { token: '"tags"', desc: 'JSON 字段：5~6 个风格短标签' },
      { token: '"summary"', desc: 'JSON 字段：60 字以内口吻指令' },
      { token: '"avoid"', desc: 'JSON 字段：不喜欢的表达避坑项' },
    ];

    function flashToast(text) {
      const el = $('toast-msg');
      if (!el || !text) return;
      el.textContent = text;
      el.classList.add('show');
      clearTimeout(el._timer);
      el._timer = setTimeout(() => {
        el.classList.remove('show');
      }, 2200);
    }

    function switchMainTab(tabName) {
      activeTab = tabName;
      document.querySelectorAll('.nav-tab').forEach((b) => {
        b.classList.toggle('active', b.dataset.tab === tabName);
      });
      $('view-console').hidden = tabName !== 'console';
      $('view-prompts').hidden = tabName !== 'prompts';
      $('view-persona').hidden = tabName !== 'persona';
      $('view-history').hidden = tabName !== 'history';
      if (tabName === 'prompts') {
        syncPromptWorkbenchUI();
      }
    }

    function getDefaultTemplate(kind) {
      if (kind === 'profiler') {
        return latestSnap?.promptMeta?.defaultProfilerSystem || '';
      }
      return latestSnap?.promptMeta?.defaultPredictorSystem || '';
    }

    function getSavedCustomTemplate(kind) {
      const cp = currentSettings?.customPrompts || {};
      return kind === 'profiler'
        ? String(cp.profilerSystem || '').trim()
        : String(cp.predictorSystem || '').trim();
    }

    function getEffectiveDraft(kind) {
      if (promptDrafts[kind] !== null) return promptDrafts[kind];
      const saved = getSavedCustomTemplate(kind);
      return saved || getDefaultTemplate(kind);
    }

    function renderClientSidePredictorPreview(templateStr) {
      const profile = latestSnap?.profile || {};
      const stats = latestSnap?.stats || {};
      const policy = currentSettings?.triggerPolicy || 'smart';
      const mustGenerate = policy === 'always';

      let sys = String(templateStr || getDefaultTemplate('predictor'));
      if (mustGenerate) {
        sys = sys.replace(/\{\{#selective_mode\}\}[\s\S]*?\{\{\/selective_mode\}\}/g, '');
      } else {
        sys = sys.replace(/\{\{#selective_mode\}\}/g, '').replace(/\{\{\/selective_mode\}\}/g, '');
      }

      const examplesBlock = (profile?.examples || [])
        .slice(0, 6)
        .map((ex, i) => `${i + 1}. ${ex}`)
        .join('\n');
      const avoidList = (profile?.traits?.avoidPatterns || []).slice(0, 3);
      const acceptedRecent = (stats?.acceptedSamples || []).slice(0, 4);
      const notes = String(currentSettings?.customStyleNotes || '').trim();

      const map = {
        '{{core_duty}}': mustGenerate
          ? '核心职责：站在【用户本人】第一人称视角，结合当前完整对话脉络，输出用户本人最可能紧接着敲出的那 1 句话。'
          : '核心职责：站在【用户本人】第一人称视角，结合当前完整对话脉络，决定是否需要预测下一句输入；若需要，输出用户本人最可能敲出的那 1 句话。',
        '{{output_rule}}': mustGenerate
          ? '只输出最终那 1 句用户会发的话本身（不要引号、编号、解释、前缀或换行；严禁输出 NONE 或留空）。'
          : '要么只输出 NONE（代表本轮静默不出建议），要么只输出最终那 1 句用户会发的话本身（不要引号、编号、解释、前缀或换行）。',
        '{{style_directive}}': profile?.traits?.promptDirective || '简短口语直给，句末不加句号',
        '{{avoid_block}}':
          avoidList.length > 0 ? `4. 避坑准则（从用户过往未采纳记录提炼）：${avoidList.join('；')}` : '',
        '{{custom_notes_block}}': notes ? `5. 用户补充口吻偏好：${notes}` : '',
        '{{regenerate_block}}': '',
        '{{policy_detail_rule}}':
          policy === 'strict'
            ? '4. 当前为【严格强意图模式】：只有当助手明确抛出了问题/选项等用户拍板，或有极其明确的紧接操作时才输出建议，其余一律输出 NONE。'
            : '4. 只有当助手抛出了确认项/选项待拍板，或任务正处于推进中途能高置信度预测用户下一句具体指令时，才输出建议句子！',
        '{{accepted_samples_block}}':
          acceptedRecent.length > 0 ? `\n【该用户近期满意并直接采纳的句式】：${acceptedRecent.join(' / ')}` : '',
        '{{utterance_examples_block}}': examplesBlock
          ? `\n【该用户近期真实原句样本（仅模仿语气、长短与标点，内容必须贴合当前会话脉络）】\n${examplesBlock}`
          : '',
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
      const userPreview = [
        `=== 当前会话最近 ${histN} 轮完整上下文脉络（运行时动态注入） ===`,
        '[第 1 轮 - 我]: ...',
        '[第 1 轮 - 助手摘要]: ...',
        `[第 ${histN} 轮 - 我刚刚发的消息]: 帮我把这个模块改好并验证`,
        `[第 ${histN} 轮 - 助手刚刚结束的回复]: 已完成核心改造并通过测试，需要现在执行构建发布吗？`,
        '',
        '=== 预测指引 ===',
        mustGenerate
          ? '输出（直接输出我下一句最可能发的那 1 句话，禁止输出 NONE）：'
          : '输出（NONE 或我下一句要发的话）：',
      ].join('\n');

      return `【System Prompt 最终生效全文】\n${sys}\n\n----------------------------------------\n\n【User Prompt 上下文输入结构】\n${userPreview}`;
    }

    function renderClientSideProfilerPreview(templateStr) {
      const sys = String(templateStr || getDefaultTemplate('profiler')).trim();
      const usr = latestSnap?.promptMeta?.profilerInputPreview || '（扫描本机对话语料后自动填充）';
      return `【System Prompt 最终生效全文】\n${sys}\n\n----------------------------------------\n\n【User Prompt 真实喂入语料预览】\n${usr}`;
    }

    function updatePromptPreviewAndDirtyState() {
      const editor = $('prompt-editor');
      const preview = $('prompt-live-preview');
      const dirtyLbl = $('prompt-dirty-label');
      if (!editor || !preview) return;

      const curText = editor.value;
      promptDrafts[activePromptKind] = curText;

      const defTpl = getDefaultTemplate(activePromptKind);
      const savedCustom = getSavedCustomTemplate(activePromptKind);
      const effectiveSaved = savedCustom || defTpl;
      const isUnsaved = curText.trim() !== effectiveSaved.trim();
      const isCustomized = Boolean(savedCustom && savedCustom.trim() !== defTpl.trim());

      if (isUnsaved) {
        dirtyLbl.textContent = '● 有未保存的修改（按 ⌘S 保存立即生效）';
        dirtyLbl.className = 'dirty-state unsaved';
      } else if (isCustomized) {
        dirtyLbl.textContent = '✓ 当前已启用你的自定义提示词模板';
        dirtyLbl.className = 'dirty-state';
      } else {
        dirtyLbl.textContent = '✓ 当前使用系统默认提示词模板';
        dirtyLbl.className = 'dirty-state';
      }

      preview.textContent =
        activePromptKind === 'profiler'
          ? renderClientSideProfilerPreview(curText)
          : renderClientSidePredictorPreview(curText);
    }

    function syncPromptBadges() {
      const p1Custom = Boolean(
        getSavedCustomTemplate('predictor') &&
        getSavedCustomTemplate('predictor') !== getDefaultTemplate('predictor').trim()
      );
      const p2Custom = Boolean(
        getSavedCustomTemplate('profiler') &&
        getSavedCustomTemplate('profiler') !== getDefaultTemplate('profiler').trim()
      );

      $('badge-p1').textContent = p1Custom ? '已自定义' : '系统默认';
      $('badge-p2').textContent = p2Custom ? '已自定义' : '系统默认';

      $('overview-p1-badge').textContent = p1Custom ? '已自定义' : '系统默认';
      $('overview-p1-badge').className = p1Custom ? 'chip accent' : 'chip';
      $('overview-p2-badge').textContent = p2Custom ? '已自定义' : 'chip';
      $('overview-p2-badge').textContent = p2Custom ? '已自定义' : '系统默认';
      $('overview-p2-badge').className = p2Custom ? 'chip accent' : 'chip';

      $('nav-prompt-dot').hidden = !(p1Custom || p2Custom);
    }

    function syncPromptWorkbenchUI() {
      $('btn-tab-p1').classList.toggle('active', activePromptKind === 'predictor');
      $('btn-tab-p2').classList.toggle('active', activePromptKind === 'profiler');

      if (activePromptKind === 'predictor') {
        $('prompt-edit-title').textContent = '1. 跟进建议生成提示词模板（Predictor）';
        $('prompt-edit-desc').textContent =
          '控制输入框建议的视角、口吻以及何时输出 NONE 静默跳过；点击下方胶囊可在光标处插入动态变量';
      } else {
        $('prompt-edit-title').textContent = '2. 风格画像蒸馏提示词模板（Style Profiler）';
        $('prompt-edit-desc').textContent =
          '控制轻量模型如何从你的历史原句与「已实装 vs 未采纳」对比中总结风格标签、口吻指令与避坑项（请保持 JSON 输出格式）';
      }

      const varBar = $('prompt-var-bar');
      varBar.innerHTML = '';
      const list = activePromptKind === 'predictor' ? PREDICTOR_VARS : PROFILER_VARS;
      for (const item of list) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'var-chip';
        b.title = `${item.desc}（点击插入到光标处）`;
        b.textContent = item.token;
        b.addEventListener('click', () => {
          const ed = $('prompt-editor');
          const start = ed.selectionStart ?? ed.value.length;
          const end = ed.selectionEnd ?? ed.value.length;
          ed.value = ed.value.slice(0, start) + item.token + ed.value.slice(end);
          ed.focus();
          const pos = start + item.token.length;
          ed.setSelectionRange(pos, pos);
          updatePromptPreviewAndDirtyState();
        });
        varBar.appendChild(b);
      }

      const editor = $('prompt-editor');
      editor.value = getEffectiveDraft(activePromptKind);
      $('prompt-test-output').hidden = true;
      updatePromptPreviewAndDirtyState();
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
        hList.innerHTML = '<div style="color:var(--gp-muted);font-size:12px;">当前筛选条件下暂无记录</div>';
        return;
      }

      hList.innerHTML = '';
      for (const h of items.slice(0, 20)) {
        const row = document.createElement('div');
        row.className = 'history-row';

        const top = document.createElement('div');
        top.className = 'history-top';

        const txt = document.createElement('div');
        txt.className = 'history-text';
        txt.textContent = h.suggestion || '';

        const badge = document.createElement('span');
        if (h.status === 'accepted') {
          badge.className = 'chip ok';
          badge.textContent = `已实装 (${h.actedKey || 'Tab'})`;
        } else if (h.status === 'ignored' || h.status === 'dismissed') {
          badge.className = 'chip warn';
          badge.textContent = '未采纳';
        } else {
          badge.className = 'chip';
          badge.textContent = '待结算';
        }

        const lat = document.createElement('span');
        lat.style.cssText = 'font-size:11px;color:var(--gp-muted);flex:none;';
        lat.textContent = `${((h.latencyMs || 0) / 1000).toFixed(1)}s`;

        const rightMeta = document.createElement('div');
        rightMeta.style.cssText = 'display:inline-flex;align-items:center;gap:6px;flex:none;';
        rightMeta.appendChild(badge);
        rightMeta.appendChild(lat);

        top.appendChild(txt);
        top.appendChild(rightMeta);
        row.appendChild(top);

        if ((h.status === 'ignored' || h.status === 'dismissed') && h.actualUserReply) {
          const act = document.createElement('div');
          act.className = 'history-actual';
          act.textContent = `你实际发出：「${h.actualUserReply}」`;
          row.appendChild(act);
        }
        hList.appendChild(row);
      }
    }

    function renderSnapshot(snap) {
      if (!snap) return;
      latestSnap = snap;
      const { settings, profile, stats, bridge, models } = snap;
      currentSettings = settings || {};

      // Bridge chip
      const bChip = $('bridge-chip');
      if (bridge?.shell_bridge_installed) {
        bChip.textContent = `壳层桥已激活 v${bridge.antigravity_version || ''}`;
        bChip.className = 'chip ok';
      } else {
        bChip.textContent = '壳层桥待恢复（运行 /all-repair）';
        bChip.className = 'chip warn';
      }

      // KPIs
      const acc = stats?.acceptedCount || 0;
      const ign = stats?.ignoredCount || 0;
      const skp = stats?.skippedCount || 0;
      const gen = stats?.generatedCount || 0;
      const settled = acc + ign;
      $('kpi-rate').textContent = settled > 0 ? `${Math.round((acc / settled) * 100)}%` : '--';
      $('kpi-rate-sub').textContent = `采纳率（已实装 ${acc} / 未采纳 ${ign}）`;
      $('kpi-skip').textContent = String(skp);
      $('kpi-corpus').textContent = `${profile?.sampleCount ?? 0} 条`;
      $('kpi-corpus-sub').textContent = `已扫描 ${profile?.scannedSessions ?? 0} 个会话（典型句长 ${profile?.traits?.medianLength ?? 22} 字）`;
      $('kpi-latency').textContent = stats?.avgLatencyMs ? `${(stats.avgLatencyMs / 1000).toFixed(1)}s` : '--';

      // Master controls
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
      $('pane-ag-model').hidden = prov !== 'antigravity';
      $('pane-custom-api').hidden = prov !== 'openai_compatible';
      $('pane-custom-api').style.display = prov === 'openai_compatible' ? 'grid' : 'none';

      // Model select (preserves custom enumModel even if list temporarily empty)
      const sel = $('select-ag-model');
      const prevVal = currentSettings.antigravityModel || 'auto';
      sel.innerHTML = '';
      const autoOpt = document.createElement('option');
      autoOpt.value = 'auto';
      autoOpt.textContent =
        Array.isArray(models) && models.length > 0
          ? `自动优选最快轻量模型 (${models[0].label})`
          : '自动优选极速轻量模型 (Gemini 3.5 Flash Lite)';
      sel.appendChild(autoOpt);

      let matched = prevVal === 'auto';
      if (Array.isArray(models)) {
        for (const m of models) {
          const opt = document.createElement('option');
          opt.value = m.enumModel;
          opt.textContent = m.label;
          if (m.enumModel === prevVal || m.modelId === prevVal) {
            opt.selected = true;
            matched = true;
          }
          sel.appendChild(opt);
        }
      }
      if (!matched && prevVal && prevVal !== 'auto') {
        const fallbackOpt = document.createElement('option');
        fallbackOpt.value = prevVal;
        fallbackOpt.textContent = `当前已选模型 (${prevVal})`;
        fallbackOpt.selected = true;
        sel.appendChild(fallbackOpt);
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

      // Persona Tab
      $('persona-meta-sub').textContent = `已扫描 ${profile?.scannedSessions ?? 0} 个本地会话，提取 ${profile?.sampleCount ?? 0} 条真实发言，中位句长 ${profile?.traits?.medianLength ?? 22} 字，免句号率 ${Math.round((1 - (profile?.traits?.endsWithPeriodRatio ?? 0.15)) * 100)}%`;

      const tagsEl = $('style-tags');
      tagsEl.innerHTML = '';
      for (const t of profile?.traits?.styleTags || []) {
        const span = document.createElement('span');
        span.className = 'style-tag';
        span.textContent = t;
        tagsEl.appendChild(span);
      }

      $('ai-persona-summary').textContent =
        profile?.traits?.promptDirective || '简短口语直给，句末免句号';

      const avoids = profile?.traits?.avoidPatterns || [];
      $('avoid-patterns-wrap').hidden = avoids.length === 0;
      const avoidEl = $('avoid-tags');
      avoidEl.innerHTML = '';
      for (const a of avoids) {
        const sp = document.createElement('span');
        sp.className = 'avoid-tag';
        sp.textContent = `避免：${a}`;
        avoidEl.appendChild(sp);
      }

      if (document.activeElement !== $('input-style-notes')) {
        $('input-style-notes').value = currentSettings.customStyleNotes || '';
      }

      const sList = $('sample-list');
      sList.innerHTML = '';
      for (const ex of (profile?.examples || []).slice(0, 10)) {
        const div = document.createElement('div');
        div.className = 'sample-item';
        div.textContent = ex;
        sList.appendChild(div);
      }

      const fcList = $('feedback-contrast-list');
      fcList.innerHTML = '';
      const accSamples = (stats?.acceptedSamples || []).slice(0, 4);
      const ignSamples = (stats?.ignoredSamples || []).slice(0, 5);
      if (accSamples.length === 0 && ignSamples.length === 0) {
        fcList.innerHTML = '<div style="color:var(--gp-muted);font-size:12px;">日常发送消息后将自动积累采纳与未采纳对比样本</div>';
      } else {
        for (const s of accSamples) {
          const d = document.createElement('div');
          d.className = 'sample-item';
          d.innerHTML = '<span class="chip ok" style="margin-right:6px;height:19px;">已采纳</span>';
          const sp = document.createElement('span');
          sp.textContent = s;
          d.appendChild(sp);
          fcList.appendChild(d);
        }
        for (const item of ignSamples) {
          const d = document.createElement('div');
          d.className = 'sample-item';
          const predStr = typeof item === 'string' ? item : item.predicted || '';
          const actStr = typeof item === 'object' && item.actual ? item.actual : '';
          d.innerHTML = '<span class="chip warn" style="margin-right:6px;height:19px;">未采纳</span>';
          const sp = document.createElement('span');
          sp.textContent = actStr ? `预测「${predStr}」 → 实发「${actStr}」` : `忽略「${predStr}」`;
          d.appendChild(sp);
          fcList.appendChild(d);
        }
      }

      // History Tab Summary
      const byK = stats?.acceptedByKey || {};
      $('history-summary-sub').textContent = `累计生成 ${gen} 次 / 已实装 ${acc} 次（Tab ${byK.Tab || 0}，右方向键 ${byK.ArrowRight || 0}，回车 ${byK.Enter || 0}）/ 未采纳 ${ign} 次 / 静默跳过 ${skp} 次`;
      renderHistoryList();

      syncPromptBadges();
      if (activeTab === 'prompts') {
        updatePromptPreviewAndDirtyState();
      }
      updateSandboxVisibility();
    }

    async function savePatch(patch, msg = '设置已保存生效') {
      const snap = await transport.updateSettings(patch);
      renderSnapshot(snap);
      flashToast(msg);
      return snap;
    }

    // Navigation bindings
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchMainTab(btn.dataset.tab));
    });
    $('btn-goto-prompts').addEventListener('click', () => switchMainTab('prompts'));
    document.querySelectorAll('[data-jump-prompt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activePromptKind = btn.dataset.jumpPrompt;
        switchMainTab('prompts');
      });
    });

    // Console controls
    $('toggle-enabled').addEventListener('change', (e) => {
      savePatch({ enabled: e.target.checked }, e.target.checked ? '已开启输入框跟进建议' : '已暂停输入框跟进建议');
    });

    document.querySelectorAll('#seg-policy .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.val;
        const label = val === 'smart' ? '智能按需出词' : val === 'strict' ? '仅强意图出词' : '每轮必出';
        savePatch({ triggerPolicy: val }, `已切换为${label}`);
      });
    });

    document.querySelectorAll('#seg-history .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const n = Number(btn.dataset.val);
        $('input-history-count').value = String(n);
        savePatch({ contextHistoryCount: n }, `上下文轮数已设为最近 ${n} 条`);
      });
    });

    $('input-history-count').addEventListener('change', (e) => {
      const n = Math.max(1, Math.min(30, Math.round(Number(e.target.value) || 10)));
      e.target.value = String(n);
      savePatch({ contextHistoryCount: n }, `上下文轮数已设为最近 ${n} 条`);
    });

    document.querySelectorAll('#seg-enter .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        savePatch(
          { enterBehavior: btn.dataset.val },
          btn.dataset.val === 'send' ? '已切换为 Enter 实装并直接发送' : '已切换为 Enter 先实装草稿'
        );
      });
    });

    document.querySelectorAll('#seg-delay .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        savePatch({ delayMs: Number(btn.dataset.val) }, `静默等待已设为 ${(Number(btn.dataset.val) / 1000).toFixed(1)}s`);
      });
    });

    document.querySelectorAll('#seg-provider .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        savePatch({ provider: btn.dataset.val }, btn.dataset.val === 'antigravity' ? '已切换至内置推理通道' : '已切换至自定义 API');
      });
    });

    $('select-ag-model').addEventListener('change', (e) => {
      savePatch({ antigravityModel: e.target.value }, '推理模型已更新');
    });

    $('btn-save-api').addEventListener('click', () => {
      savePatch(
        {
          provider: 'openai_compatible',
          customApi: {
            baseUrl: $('input-api-base').value.trim() || 'https://api.openai.com/v1',
            model: $('input-api-model').value.trim() || 'gpt-4.1-mini',
            apiKey: $('input-api-key').value.trim(),
          },
        },
        '自定义接口配置已保存'
      );
    });

    // Persona notes (auto-save on blur + Cmd+S + button)
    async function saveNotesIfChanged() {
      const val = $('input-style-notes').value.trim();
      if (val === String(currentSettings?.customStyleNotes || '').trim()) return;
      await savePatch({ customStyleNotes: val }, '补充口吻偏好已保存');
    }
    $('btn-save-notes').addEventListener('click', () => {
      savePatch({ customStyleNotes: $('input-style-notes').value.trim() }, '补充口吻偏好已保存');
    });
    $('input-style-notes').addEventListener('blur', saveNotesIfChanged);
    $('input-style-notes').addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        savePatch({ customStyleNotes: $('input-style-notes').value.trim() }, '补充口吻偏好已保存');
      }
    });

    $('btn-refresh-profile').addEventListener('click', async () => {
      const btn = $('btn-refresh-profile');
      btn.disabled = true;
      btn.textContent = '扫描蒸馏中...';
      try {
        const snap = await transport.refreshProfile();
        renderSnapshot(snap);
        flashToast('说话风格画像与避坑准则已刷新');
      } finally {
        btn.disabled = false;
        btn.textContent = '重新扫描并蒸馏画像';
      }
    });

    // Prompt Studio (1 + 2) bindings
    document.querySelectorAll('[data-pkind]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activePromptKind = btn.dataset.pkind;
        syncPromptWorkbenchUI();
      });
    });

    $('prompt-editor').addEventListener('input', updatePromptPreviewAndDirtyState);

    async function saveCurrentPromptTemplate() {
      const raw = $('prompt-editor').value.trim();
      const def = getDefaultTemplate(activePromptKind).trim();
      const toStore = !raw || raw === def ? '' : raw;
      const patch =
        activePromptKind === 'profiler'
          ? { customPrompts: { profilerSystem: toStore } }
          : { customPrompts: { predictorSystem: toStore } };

      promptDrafts[activePromptKind] = toStore || def;
      await savePatch(
        patch,
        toStore ? '自定义提示词已保存并立即生效' : '已保存（与系统默认一致）'
      );
      updatePromptPreviewAndDirtyState();
    }

    $('btn-save-prompt').addEventListener('click', saveCurrentPromptTemplate);

    $('prompt-editor').addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveCurrentPromptTemplate();
      }
    });

    $('btn-reset-prompt').addEventListener('click', async () => {
      const def = getDefaultTemplate(activePromptKind);
      promptDrafts[activePromptKind] = def;
      $('prompt-editor').value = def;
      const patch =
        activePromptKind === 'profiler'
          ? { customPrompts: { profilerSystem: '' } }
          : { customPrompts: { predictorSystem: '' } };
      await savePatch(patch, '已恢复为系统默认提示词模板');
      updatePromptPreviewAndDirtyState();
    });

    $('btn-copy-preview').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText($('prompt-live-preview').textContent || '');
        flashToast('完整拼装提示词已复制到剪贴板');
      } catch {
        flashToast('复制失败，请手动选中复制');
      }
    });

    $('btn-test-prompt').addEventListener('click', async () => {
      const btn = $('btn-test-prompt');
      const outBox = $('prompt-test-output');
      btn.disabled = true;
      btn.textContent = '保存并试跑中...';
      outBox.hidden = false;
      outBox.textContent = '正在调用当前推理通道执行实测...';
      try {
        await saveCurrentPromptTemplate();
        if (activePromptKind === 'predictor') {
          const res = await transport.runDemoPredict();
          if (res?.snapshot) renderSnapshot(res.snapshot);
          outBox.textContent = res?.suggestion
            ? `试跑成功（${res.modelUsed || '内置模型'}，耗时 ${((res.latencyMs || 0) / 1000).toFixed(1)}s）\n生成结果：「${res.suggestion}」`
            : '试跑未返回有效文本，请检查模型通道配置';
        } else {
          const snap = await transport.refreshProfile();
          renderSnapshot(snap);
          const tags = (snap?.profile?.traits?.styleTags || []).join('、');
          const sum = snap?.profile?.traits?.aiSummary || snap?.profile?.traits?.promptDirective || '';
          outBox.textContent = `蒸馏成功！新提炼特征标签：${tags}\n一句话画像：${sum}`;
        }
      } catch (err) {
        outBox.textContent = '试跑出错：' + (err?.message || err);
      } finally {
        btn.disabled = false;
        btn.textContent = '保存并试跑验证';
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

    // Realistic Sandbox interactions
    async function triggerSandboxPredict() {
      const btn = $('btn-demo-predict');
      sandboxGenerating = true;
      btn.disabled = true;
      btn.textContent = '生成中...';
      $('sandbox-input').value = '';
      updateSandboxVisibility();
      $('sandbox-status').textContent = '正在按你的说话风格推理跟进建议...';
      try {
        const res = await transport.runDemoPredict();
        sandboxGenerating = false;
        if (res?.suggestion) {
          demoGhostText = res.suggestion;
          $('sandbox-model-tag').textContent = `${res.modelUsed || '内置模型'} (${((res.latencyMs || 0) / 1000).toFixed(1)}s)`;
          $('sandbox-status').textContent = '生成完毕！按 Tab / → / Enter 实装，按 Esc 切换内联「生成建议」胶囊';
          $('sandbox-input').focus();
        }
        if (res?.snapshot) renderSnapshot(res.snapshot);
      } catch (err) {
        sandboxGenerating = false;
        $('sandbox-status').textContent = '生成提示: ' + (err?.message || err);
      } finally {
        sandboxGenerating = false;
        btn.disabled = false;
        btn.textContent = '试生成一条';
        updateSandboxVisibility();
      }
    }

    $('btn-demo-predict').addEventListener('click', triggerSandboxPredict);
    $('sandbox-inline-wand').addEventListener('mousedown', (e) => {
      e.preventDefault();
    });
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
              ? `已通过 Enter 实装并直接发送：「${demoGhostText}」`
              : `已通过 ${e.key} 实装为草稿！可继续编辑，或清空后按 Esc 体验内联胶囊`;
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          demoGhostText = '';
          updateSandboxVisibility();
          $('sandbox-status').textContent = '已收起建议，现已展现真实内联「提问任何问题...，✨ 生成建议」胶囊，可直接点击它重生成';
        }
      }
    });

    transport.getSnapshot().then(renderSnapshot).catch(() => {});
    return { renderSnapshot };
  };
}
