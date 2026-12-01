/**
 * Shared Studio UI template for AG Ghost Prompt
 * Used by both MCP App (ui://ag-ghost-prompt/panel.html) and Sidecar Aux Pane
 * Aligned with Antigravity Light/Dark design tokens and Apple squircle geometry.
 */
export function buildStudioStyles() {
  return `
  :root {
    color-scheme: light;
    --gp-bg: var(--color-background-primary, var(--background, #f6f7f9));
    --gp-surface: var(--color-background-secondary, var(--card, #ffffff));
    --gp-elevated: #ffffff;
    --gp-fg: var(--color-text-primary, var(--foreground, #16181d));
    --gp-fg-2: var(--secondary-foreground, #3b4250);
    --gp-muted: var(--color-text-secondary, var(--muted-foreground, #697282));
    --gp-ghost: color-mix(in srgb, var(--gp-fg) 42%, transparent);
    --gp-border: var(--color-border-primary, var(--border, rgba(15, 23, 42, 0.09)));
    --gp-border-strong: rgba(15, 23, 42, 0.16);
    --gp-hover: color-mix(in srgb, var(--gp-fg) 4.5%, transparent);
    --gp-field: color-mix(in srgb, var(--gp-fg) 3.8%, transparent);
    --gp-accent: var(--primary, #3362f6);
    --gp-accent-soft: color-mix(in srgb, var(--gp-accent) 11%, transparent);
    --gp-accent-border: color-mix(in srgb, var(--gp-accent) 30%, transparent);
    --gp-ok: #18a058;
    --gp-ok-soft: rgba(24, 160, 88, 0.11);
    --gp-warn: #d97706;
    --gp-warn-soft: rgba(217, 119, 6, 0.12);
    --gp-shadow: 0 2px 8px rgba(15, 23, 42, 0.04), 0 1px 2px rgba(15, 23, 42, 0.03);
    --gp-font: var(--font-sans, var(--font-family, -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif));
    --gp-mono: var(--editor-font-family, "SF Mono", ui-monospace, Menlo, monospace);
  }

  :root[data-theme="dark"] {
    color-scheme: dark;
    --gp-bg: var(--color-background-primary, var(--background, #111318));
    --gp-surface: var(--color-background-secondary, var(--card, #181b22));
    --gp-elevated: #1e222b;
    --gp-fg: var(--color-text-primary, var(--foreground, #eceff4));
    --gp-fg-2: var(--secondary-foreground, #c5ccd8);
    --gp-muted: var(--color-text-secondary, var(--muted-foreground, #8b95a5));
    --gp-ghost: color-mix(in srgb, var(--gp-fg) 42%, transparent);
    --gp-border: var(--color-border-primary, var(--border, rgba(255, 255, 255, 0.08)));
    --gp-border-strong: rgba(255, 255, 255, 0.16);
    --gp-hover: color-mix(in srgb, var(--gp-fg) 6%, transparent);
    --gp-field: color-mix(in srgb, var(--gp-fg) 6%, transparent);
    --gp-accent: var(--primary, #5b84ff);
    --gp-accent-soft: color-mix(in srgb, var(--gp-accent) 16%, transparent);
    --gp-accent-border: color-mix(in srgb, var(--gp-accent) 38%, transparent);
    --gp-ok: #34c759;
    --gp-ok-soft: rgba(52, 199, 89, 0.15);
    --gp-warn: #f59e0b;
    --gp-warn-soft: rgba(245, 158, 11, 0.16);
    --gp-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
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

  .shell {
    display: flex;
    flex-direction: column;
    height: 100vh;
    width: 100%;
    overflow: hidden;
  }

  .topbar {
    flex: 0 0 54px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 0 18px;
    background: var(--gp-surface);
    border-bottom: 1px solid var(--gp-border);
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .brand-icon {
    width: 28px;
    height: 28px;
    border-radius: 8px;
    corner-shape: squircle;
    background: linear-gradient(135deg, #4f7bff 0%, #3362f6 55%, #6b4dff 100%);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    flex: none;
    box-shadow: 0 2px 8px rgba(51, 98, 246, 0.28);
  }

  .brand-name {
    font-weight: 650;
    font-size: 14px;
    letter-spacing: -0.01em;
    white-space: nowrap;
  }

  .chips {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 22px;
    padding: 0 9px;
    border-radius: 999px;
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

  .top-actions {
    display: flex;
    align-items: center;
    gap: 10px;
    flex: none;
  }

  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 30px;
    padding: 0 12px;
    border-radius: 8px;
    corner-shape: squircle;
    border: 1px solid var(--gp-border-strong);
    background: var(--gp-surface);
    color: var(--gp-fg);
    font-size: 12px;
    font-weight: 550;
    cursor: pointer;
    transition: all 0.14s ease;
    white-space: nowrap;
  }

  .btn:hover {
    background: var(--gp-hover);
    border-color: var(--gp-accent-border);
  }

  .btn.primary {
    background: var(--gp-accent);
    border-color: var(--gp-accent);
    color: #fff;
  }

  .btn.primary:hover {
    filter: brightness(1.06);
  }

  .btn:disabled {
    opacity: 0.52;
    cursor: not-allowed;
  }

  /* Toggle Switch */
  .switch-wrap {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    cursor: pointer;
    user-select: none;
    font-size: 12px;
    font-weight: 500;
  }
  .switch-wrap input {
    appearance: none;
    width: 34px;
    height: 20px;
    border-radius: 999px;
    background: color-mix(in srgb, var(--gp-fg) 20%, transparent);
    position: relative;
    cursor: pointer;
    transition: background 0.18s ease;
    margin: 0;
    flex: none;
  }
  .switch-wrap input::after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #ffffff;
    box-shadow: 0 1px 3px rgba(0,0,0,0.22);
    transition: transform 0.18s ease;
  }
  .switch-wrap input:checked {
    background: var(--gp-accent);
  }
  .switch-wrap input:checked::after {
    transform: translateX(14px);
  }

  /* Main Scrollable Content */
  .main-scroll {
    flex: 1;
    overflow-y: auto;
    padding: 18px;
  }

  .workbench {
    max-width: 1080px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: 320px minmax(0, 1fr);
    gap: 16px;
    align-items: start;
  }

  @media (max-width: 780px) {
    .workbench {
      grid-template-columns: 1fr;
    }
    .hide-compact {
      display: none !important;
    }
  }

  .col {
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
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin-bottom: 12px;
  }

  .card-title {
    font-size: 13.5px;
    font-weight: 650;
    letter-spacing: -0.01em;
  }

  .card-sub {
    font-size: 11.5px;
    color: var(--gp-muted);
    margin-top: 2px;
  }

  /* Metric Grid */
  .metric-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin-bottom: 12px;
  }

  .metric-box {
    background: var(--gp-field);
    border: 1px solid var(--gp-border);
    border-radius: 10px;
    corner-shape: squircle;
    padding: 9px 11px;
  }

  .metric-val {
    font-size: 16px;
    font-weight: 680;
    font-variant-numeric: tabular-nums;
  }

  .metric-lbl {
    font-size: 11px;
    color: var(--gp-muted);
    margin-top: 1px;
  }

  .tag-list {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 12px;
  }

  .style-tag {
    display: inline-flex;
    align-items: center;
    height: 23px;
    padding: 0 9px;
    border-radius: 7px;
    corner-shape: squircle;
    background: var(--gp-accent-soft);
    color: var(--gp-accent);
    font-size: 11.5px;
    font-weight: 550;
  }

  .sample-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
    max-height: 210px;
    overflow-y: auto;
    padding-right: 2px;
  }

  .sample-item {
    font-size: 12px;
    color: var(--gp-fg-2);
    background: var(--gp-field);
    border-radius: 8px;
    corner-shape: squircle;
    padding: 7px 10px;
    line-height: 1.42;
  }

  /* Interactive Composer Sandbox */
  .sandbox-stage {
    background: color-mix(in srgb, var(--gp-accent) 4%, var(--gp-field));
    border: 1px solid var(--gp-accent-border);
    border-radius: 12px;
    corner-shape: squircle;
    padding: 13px;
  }

  .mock-composer {
    position: relative;
    background: var(--gp-elevated);
    border: 1.5px solid var(--gp-border-strong);
    border-radius: 12px;
    corner-shape: squircle;
    padding: 10px 12px 34px;
    min-height: 76px;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .mock-composer:focus-within {
    border-color: var(--gp-accent);
    box-shadow: 0 0 0 3px var(--gp-accent-soft);
  }

  .mock-input {
    width: 100%;
    border: 0;
    outline: none;
    background: transparent;
    resize: none;
    font-size: 13.5px;
    line-height: 1.5;
    min-height: 24px;
    padding: 0;
    margin: 0;
    position: relative;
    z-index: 2;
  }

  .mock-ghost {
    position: absolute;
    left: 12px;
    right: 12px;
    top: 10px;
    pointer-events: none;
    color: var(--gp-ghost);
    font-size: 13.5px;
    line-height: 1.5;
    display: flex;
    align-items: center;
    gap: 7px;
    flex-wrap: wrap;
    z-index: 1;
  }

  .mock-ghost[hidden] {
    display: none;
  }

  .mock-footer {
    position: absolute;
    left: 12px;
    right: 12px;
    bottom: 8px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    color: var(--gp-muted);
    z-index: 3;
  }

  /* Form Controls */
  .form-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 0;
    border-bottom: 1px solid var(--gp-border);
  }
  .form-row:last-child {
    border-bottom: 0;
    padding-bottom: 0;
  }
  .form-row:first-child {
    padding-top: 0;
  }

  .form-label {
    font-size: 12.5px;
    font-weight: 560;
  }
  .form-hint {
    font-size: 11.5px;
    color: var(--gp-muted);
    margin-top: 2px;
  }

  .seg-group {
    display: inline-flex;
    padding: 3px;
    background: var(--gp-field);
    border: 1px solid var(--gp-border);
    border-radius: 9px;
    corner-shape: squircle;
    gap: 2px;
  }

  .seg-btn {
    border: 0;
    background: transparent;
    padding: 5px 10px;
    border-radius: 7px;
    corner-shape: squircle;
    font-size: 11.5px;
    font-weight: 550;
    color: var(--gp-muted);
    cursor: pointer;
    white-space: nowrap;
  }

  .seg-btn.active {
    background: var(--gp-surface);
    color: var(--gp-fg);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  }

  .field-input, .field-select {
    width: 100%;
    height: 32px;
    padding: 0 10px;
    border-radius: 8px;
    corner-shape: squircle;
    border: 1px solid var(--gp-border-strong);
    background: var(--gp-field);
    font-size: 12.5px;
    outline: none;
  }
  .field-input:focus, .field-select:focus, .field-textarea:focus {
    border-color: var(--gp-accent);
  }

  .field-textarea {
    width: 100%;
    min-height: 58px;
    padding: 8px 10px;
    border-radius: 9px;
    corner-shape: squircle;
    border: 1px solid var(--gp-border-strong);
    background: var(--gp-field);
    font-size: 12px;
    resize: vertical;
    outline: none;
  }

  .history-list {
    display: flex;
    flex-direction: column;
    gap: 7px;
    max-height: 220px;
    overflow-y: auto;
  }

  .history-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 8px 10px;
    border-radius: 9px;
    corner-shape: squircle;
    background: var(--gp-field);
    font-size: 12px;
  }

  .history-text {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 500;
  }

  .history-meta {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 11px;
    color: var(--gp-muted);
    flex: none;
  }

  .toast {
    font-size: 11.5px;
    color: var(--gp-accent);
    font-weight: 550;
  }
  `;
}

export function buildStudioBodyHtml() {
  return `
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <div class="brand-icon" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/>
            <path d="M5 19h14"/>
          </svg>
        </div>
        <span class="brand-name">Ghost Prompt</span>
        <div class="chips">
          <span id="bridge-chip" class="chip">检测壳层桥中</span>
          <span id="stats-chip" class="chip hide-compact">已采纳 0 次</span>
        </div>
      </div>
      <div class="top-actions">
        <span id="toast-msg" class="toast"></span>
        <button id="btn-refresh-profile" type="button" class="btn">刷新说话风格</button>
        <label class="switch-wrap" title="启用或暂停输入框跟进建议">
          <input id="toggle-enabled" type="checkbox" checked />
          <span>启用预测</span>
        </label>
      </div>
    </header>

    <main class="main-scroll">
      <div class="workbench">
        <!-- Left Column: User Speaking Style Persona -->
        <div class="col">
          <section class="card">
            <div class="card-hd">
              <div>
                <div class="card-title">我的说话风格画像</div>
                <div class="card-sub">结合近期对话与采纳反馈由轻量模型动态进化</div>
              </div>
            </div>

            <div class="metric-grid">
              <div class="metric-box">
                <div id="m-sessions" class="metric-val">--</div>
                <div class="metric-lbl">已扫描会话</div>
              </div>
              <div class="metric-box">
                <div id="m-samples" class="metric-val">--</div>
                <div class="metric-lbl">有效真实语料</div>
              </div>
              <div class="metric-box">
                <div id="m-len" class="metric-val">--</div>
                <div class="metric-lbl">典型句长</div>
              </div>
              <div class="metric-box">
                <div id="m-hit" class="metric-val">--</div>
                <div class="metric-lbl">平均生成耗时</div>
              </div>
            </div>

            <div id="style-tags" class="tag-list"></div>
            <div id="ai-persona-summary" style="font-size:11.5px;color:var(--gp-muted);margin:-4px 0 12px;line-height:1.45;"></div>

            <div style="font-size:11.5px;font-weight:600;margin-bottom:6px;color:var(--gp-muted);">
              近期真实语感参考样本
            </div>
            <div id="sample-list" class="sample-list"></div>

            <div style="margin-top:12px;">
              <div style="font-size:11.5px;font-weight:600;margin-bottom:5px;">补充口吻偏好（可选）</div>
              <textarea id="input-style-notes" class="field-textarea" placeholder="例如：偏向简短直接、不用句号收尾、代码改动后优先让我跑测试验收"></textarea>
              <div style="display:flex;justify-content:flex-end;margin-top:7px;">
                <button id="btn-save-notes" type="button" class="btn">保存口吻备注</button>
              </div>
            </div>
          </section>
        </div>

        <!-- Right Column: Sandbox + Controls + History -->
        <div class="col">
          <section class="card">
            <div class="card-hd">
              <div>
                <div class="card-title">实时交互体验沙盒</div>
                <div class="card-sub">点击右侧按钮按你的说话方式生成一条建议，直接在下方框内按 Tab、右方向键或 Enter 体验实装手感</div>
              </div>
              <button id="btn-demo-predict" type="button" class="btn primary">试生成一条建议</button>
            </div>

            <div class="sandbox-stage">
              <div class="mock-composer">
                <input id="sandbox-input" type="text" class="mock-input" autocomplete="off" placeholder="" />
                <div id="sandbox-ghost" class="mock-ghost">
                  <span id="sandbox-ghost-text">可以，就按推荐的方案直接开始做吧</span>
                </div>
                <div class="mock-footer">
                  <span id="sandbox-status">点击输入框后按 Tab / → / Enter 立即实装，按 Esc 忽略</span>
                  <span id="sandbox-model-tag">就绪</span>
                </div>
              </div>
            </div>
          </section>

          <section class="card">
            <div class="card-hd">
              <div>
                <div class="card-title">生成策略与快捷键</div>
                <div class="card-sub">支持按需克制出词、自定义最近 X 轮目标记忆与发送时即时结算</div>
              </div>
            </div>

            <div class="form-row">
              <div>
                <div class="form-label">出词克制策略（避免无意义打扰）</div>
                <div class="form-hint">智能按需会在纯解释已答透、任务已收尾或只能编出客套水词时自动静默不出</div>
              </div>
              <div class="seg-group" id="seg-policy">
                <button type="button" class="seg-btn active" data-val="smart">智能按需（推荐）</button>
                <button type="button" class="seg-btn" data-val="strict">仅强意图</button>
                <button type="button" class="seg-btn" data-val="always">每轮必出</button>
              </div>
            </div>

            <div class="form-row">
              <div>
                <div class="form-label">当前目标上下文轮数（最近 X 条）</div>
                <div class="form-hint">喂给预测模型的最近对话轮数（默认 10 条，范围 1 到 30 条）</div>
              </div>
              <div style="display:inline-flex;align-items:center;gap:6px;">
                <div class="seg-group" id="seg-history">
                  <button type="button" class="seg-btn" data-val="5">5</button>
                  <button type="button" class="seg-btn active" data-val="10">10</button>
                  <button type="button" class="seg-btn" data-val="15">15</button>
                  <button type="button" class="seg-btn" data-val="20">20</button>
                </div>
                <input id="input-history-count" type="number" min="1" max="30" value="10" class="field-input" style="width:62px;height:30px;text-align:center;padding:0 6px;" title="输入 1~30 自定义条数" />
              </div>
            </div>

            <div class="form-row">
              <div>
                <div class="form-label">空输入框按 Enter 回车键行为</div>
                <div class="form-hint">Tab 与 → 始终为“先实装进输入框可继续编辑”；此处控制空框直接按回车的效果</div>
              </div>
              <div class="seg-group" id="seg-enter">
                <button type="button" class="seg-btn active" data-val="materialize">先实装草稿（推荐）</button>
                <button type="button" class="seg-btn" data-val="send">实装并直接发送</button>
              </div>
            </div>

            <div class="form-row">
              <div>
                <div class="form-label">允许右方向键（→）实装</div>
                <div class="form-hint">输入框聚焦且为空时，按右方向键同样采纳建议文本</div>
              </div>
              <label class="switch-wrap">
                <input id="toggle-right-arrow" type="checkbox" checked />
              </label>
            </div>

            <div class="form-row">
              <div>
                <div class="form-label">回合结束后静默等待时间</div>
                <div class="form-hint">AI 消息输出完毕后等待一小会儿再浮现建议，贴合阅读节奏</div>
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
                <div class="card-sub">默认复用 Antigravity 内置轻量模型（免配 Key、不污染左侧对话列表）</div>
              </div>
              <div class="seg-group" id="seg-provider">
                <button type="button" class="seg-btn active" data-val="antigravity">内置零配置</button>
                <button type="button" class="seg-btn" data-val="openai_compatible">自定义极速 API</button>
              </div>
            </div>

            <div id="pane-ag-model">
              <div style="font-size:12px;font-weight:550;margin-bottom:6px;">内置轻量推理模型</div>
              <select id="select-ag-model" class="field-select">
                <option value="auto">自动优选极速轻量模型 (Gemini 3.5 Flash Lite)</option>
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

          <section class="card">
            <div class="card-hd">
              <div>
                <div class="card-title">最近生成与实装记录</div>
                <div class="card-sub">按会话回合自动缓存，避免重复消耗额度</div>
              </div>
            </div>
            <div id="history-list" class="history-list">
              <div style="color:var(--gp-muted);font-size:12px;">暂无历史记录，完成一轮对话或点击上方“试生成一条建议”即可查看</div>
            </div>
          </section>
        </div>
      </div>
    </main>
  </div>
  `;
}

export function buildSharedControllerScript() {
  // Returns a reusable UI binder function attachStudioUI(transport)
  // where transport = { getSnapshot(), updateSettings(patch), refreshProfile(), runDemoPredict() }
  return function attachStudioUI(transport) {
    const $ = (id) => document.getElementById(id);
    let currentSettings = null;
    let demoGhostText = '可以，就按推荐的方案直接开始做吧';

    function flashToast(text) {
      const el = $('toast-msg');
      if (!el) return;
      el.textContent = text;
      clearTimeout(el._timer);
      el._timer = setTimeout(() => {
        el.textContent = '';
      }, 2400);
    }

    function updateSandboxGhostVisibility() {
      const inp = $('sandbox-input');
      const ghost = $('sandbox-ghost');
      const textEl = $('sandbox-ghost-text');
      if (!inp || !ghost || !textEl) return;
      if (!inp.value && demoGhostText) {
        textEl.textContent = demoGhostText;
        ghost.hidden = false;
      } else {
        ghost.hidden = true;
      }
    }

    function renderSnapshot(snap) {
      if (!snap) return;
      const { settings, profile, stats, bridge, models } = snap;
      currentSettings = settings || {};

      // Bridge chip
      const bChip = $('bridge-chip');
      if (bridge?.shell_bridge_installed) {
        bChip.textContent = `壳层桥已激活 v${bridge.antigravity_version || ''}`;
        bChip.className = 'chip ok';
      } else {
        bChip.textContent = '待挂载壳层桥 (运行 install:bridge)';
        bChip.className = 'chip warn';
      }

      // Stats chip
      const sChip = $('stats-chip');
      if (sChip && stats) {
        const acc = stats.acceptedCount || 0;
        const ign = stats.ignoredCount || 0;
        const skp = stats.skippedCount || 0;
        const settled = acc + ign;
        const rateStr = settled > 0 ? ` (${Math.round((acc / settled) * 100)}% 采纳)` : '';
        const skpStr = skp > 0 ? ` / 静默跳过 ${skp}` : '';
        sChip.textContent = `已实装 ${acc} / 未采纳 ${ign}${skpStr}${rateStr}`;
      }

      // Metrics
      $('m-sessions').textContent = String(profile?.scannedSessions ?? 0);
      $('m-samples').textContent = String(profile?.sampleCount ?? 0);
      $('m-len').textContent = `${profile?.traits?.medianLength ?? 22} 字`;
      $('m-hit').textContent = stats?.avgLatencyMs ? `${(stats.avgLatencyMs / 1000).toFixed(1)}s` : '--';

      // Style tags & AI persona summary
      const tagsEl = $('style-tags');
      tagsEl.innerHTML = '';
      for (const t of profile?.traits?.styleTags || []) {
        const span = document.createElement('span');
        span.className = 'style-tag';
        span.textContent = t;
        tagsEl.appendChild(span);
      }
      const aiSumEl = $('ai-persona-summary');
      if (aiSumEl) {
        aiSumEl.textContent = profile?.traits?.aiSummary || '';
        aiSumEl.style.display = profile?.traits?.aiSummary ? 'block' : 'none';
      }

      // Samples
      const sList = $('sample-list');
      sList.innerHTML = '';
      for (const ex of (profile?.examples || []).slice(0, 8)) {
        const div = document.createElement('div');
        div.className = 'sample-item';
        div.textContent = ex;
        sList.appendChild(div);
      }

      // Controls sync
      $('toggle-enabled').checked = currentSettings.enabled !== false;
      $('toggle-right-arrow').checked = currentSettings.enableRightArrow !== false;
      if (document.activeElement !== $('input-style-notes')) {
        $('input-style-notes').value = currentSettings.customStyleNotes || '';
      }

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

      const curDelay = Number(currentSettings.delayMs ?? 900);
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

      // Models select
      const sel = $('select-ag-model');
      if (Array.isArray(models) && models.length > 0) {
        const prevVal = currentSettings.antigravityModel || 'auto';
        sel.innerHTML = '<option value="auto">自动优选最快轻量模型 (' + models[0].label + ')</option>';
        for (const m of models) {
          const opt = document.createElement('option');
          opt.value = m.enumModel;
          opt.textContent = m.label;
          if (m.enumModel === prevVal || m.modelId === prevVal) opt.selected = true;
          sel.appendChild(opt);
        }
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

      // History
      const hList = $('history-list');
      const items = stats?.recentHistory || [];
      if (items.length > 0) {
        hList.innerHTML = '';
        for (const h of items.slice(0, 10)) {
          const row = document.createElement('div');
          row.className = 'history-row';
          const txt = document.createElement('div');
          txt.className = 'history-text';
          txt.textContent = h.suggestion || '';
          const meta = document.createElement('div');
          meta.className = 'history-meta';
          const stLabel =
            h.status === 'accepted'
              ? `已实装 (${h.actedKey || 'Tab'})`
              : h.status === 'ignored' || h.status === 'dismissed'
                ? '未采纳'
                : '待实装';
          meta.textContent = `${stLabel} / ${((h.latencyMs || 0) / 1000).toFixed(1)}s`;
          row.appendChild(txt);
          row.appendChild(meta);
          hList.appendChild(row);
        }
      }

      updateSandboxGhostVisibility();
    }

    async function savePatch(patch, msg = '设置已生效') {
      const snap = await transport.updateSettings(patch);
      renderSnapshot(snap);
      flashToast(msg);
    }

    $('toggle-enabled').addEventListener('change', (e) => {
      savePatch({ enabled: e.target.checked }, e.target.checked ? '已开启跟进建议' : '已暂停跟进建议');
    });

    $('toggle-right-arrow').addEventListener('change', (e) => {
      savePatch({ enableRightArrow: e.target.checked });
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
        savePatch({ delayMs: Number(btn.dataset.val) });
      });
    });

    document.querySelectorAll('#seg-provider .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        savePatch({ provider: btn.dataset.val });
      });
    });

    $('select-ag-model').addEventListener('change', (e) => {
      savePatch({ antigravityModel: e.target.value });
    });

    $('btn-save-notes').addEventListener('click', () => {
      savePatch({ customStyleNotes: $('input-style-notes').value.trim() }, '已保存口吻偏好');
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
        '自定义极速接口已保存'
      );
    });

    $('btn-refresh-profile').addEventListener('click', async () => {
      const btn = $('btn-refresh-profile');
      btn.disabled = true;
      btn.textContent = '提炼中...';
      try {
        const snap = await transport.refreshProfile();
        renderSnapshot(snap);
        flashToast('个人说话风格画像已刷新');
      } finally {
        btn.disabled = false;
        btn.textContent = '刷新说话风格';
      }
    });

    // Sandbox interactive keyboard materialization demo
    const sbInput = $('sandbox-input');
    sbInput.addEventListener('input', updateSandboxGhostVisibility);
    sbInput.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if (!sbInput.value && demoGhostText) {
        if (e.key === 'Tab' || e.key === 'ArrowRight' || e.key === 'Enter') {
          e.preventDefault();
          sbInput.value = demoGhostText;
          updateSandboxGhostVisibility();
          const mode = currentSettings?.enterBehavior || 'materialize';
          if (e.key === 'Enter' && mode === 'send') {
            $('sandbox-status').textContent = `已通过 Enter 实装并触发发送: "${demoGhostText}"`;
          } else {
            $('sandbox-status').textContent = `已通过 ${e.key} 实装进输入框！可继续修改，或按 Backspace 清空再试`;
          }
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          demoGhostText = '';
          updateSandboxGhostVisibility();
          $('sandbox-status').textContent = '已按 Esc 忽略本条建议';
        }
      }
    });

    $('btn-demo-predict').addEventListener('click', async () => {
      const btn = $('btn-demo-predict');
      btn.disabled = true;
      btn.textContent = '按你的风格生成中...';
      $('sandbox-status').textContent = '正在结合你的历史语感推理下一句...';
      try {
        const res = await transport.runDemoPredict();
        if (res?.suggestion) {
          sbInput.value = '';
          demoGhostText = res.suggestion;
          updateSandboxGhostVisibility();
          $('sandbox-model-tag').textContent = `${res.modelUsed || '内置模型'} (${((res.latencyMs || 0) / 1000).toFixed(1)}s)`;
          $('sandbox-status').textContent = '生成完毕！请点击上方输入框并按 Tab / → / Enter 体验实装';
          sbInput.focus();
        }
        if (res?.snapshot) renderSnapshot(res.snapshot);
      } catch (err) {
        $('sandbox-status').textContent = '生成提示: ' + (err?.message || err);
      } finally {
        btn.disabled = false;
        btn.textContent = '试生成一条建议';
      }
    });

    transport.getSnapshot().then(renderSnapshot).catch(() => {});
    return { renderSnapshot };
  };
}
