---
name: ag-ghost-prompt
description: "管理与配置 AG Ghost Prompt（仿 Codex 输入框跟进建议插件）：查看或刷新用户的个人说话风格画像、切换 Enter 回车键实装行为、试生成建议 placeholder 或打开 Ghost Prompt 面板。"
---

# AG Ghost Prompt (`/ag-ghost-prompt`)

当用户询问输入框跟进建议、个人说话风格提取、切换 `Tab` / `→` / `Enter` 实装模式或管理 Ghost Prompt 时：

1. **打开可视化配置面板**：
   - 调用 `ag-ghost-prompt` MCP 服务的 `gp_open_studio` 工具，或向用户提供右侧面板入口 `[Ghost Prompt](sidecar://ag-ghost-prompt/ghost_predictor/)` 及插件设置页 `[ag-ghost-prompt](customization://ag-ghost-prompt)`。
2. **查看状态或刷新说话风格画像**：
   - 调用 `gp_status` 查看当前扫描会话数、说话特征标签、壳层桥接状态与采纳次数；
   - 调用 `gp_refresh_style` 重新提炼本机历史对话语感样本。
3. **调整快捷键或触发时机**：
   - 调用 `gp_configure`（例如 `enterBehavior: "materialize"` 表示空框按回车先实装草稿，`enterBehavior: "send"` 表示实装并直接发送；`delayMs` 调整回合结束后的等待时间）。
