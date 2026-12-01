# AG Ghost Prompt v1.0

面向 Google Antigravity 的 **仿 OpenAI Codex 输入框跟进建议（Composer Predictions）** 混合架构插件：在每轮会话消息结束后的一小会儿，自动结合你本人的真实说话风格，在空输入框内淡入下一句建议 placeholder，支持按 `Tab`、右方向键 `→` 或 `Enter` 一键实装。

## 核心特性

1. **千人千面：离线提炼你本人的说话风格**
   - 自动扫描本机 `~/.gemini/antigravity/brain/` 下的历史对话语料（敏感凭证自动脱敏，零外网上传），统计你的典型句长、句末标点习惯（如口语免句号）、逗号连句节奏、常用起手词（如“请你”、“帮我”）与中英技术词混排习惯。
   - 生成出来的建议像你自己敲出来的大白话，告别生硬死板的客服腔。
2. **零外部配置开箱即用 + 可选极速自定义 API**
   - 默认直接复用本机 Antigravity 内置 `LanguageServerService/GetModelResponse` 轻量无状态推理通道，无需填写任何 API Key，且绝不在左侧对话列表产生多余的幽灵会话。
   - 同时支持在可视化面板配置任意 OpenAI 兼容极速接口（`< 800ms`）。
3. **原生级 Lexical 编辑器实装交互**
   - 专为 Antigravity 聊天输入框底层的 Lexical 编辑器定制 Shadow DOM 幽灵占位层（自动免疫 React 重绘与汉化包误翻译）。
   - 输入框为空时：按 **`Tab`**、**`→`（右方向键）** 或 **`Enter`** 即可将 placeholder 实装进输入框（默认防误触先实装为可编辑草稿，亦可在面板一键切换为 `Enter` 直接发出），完整支持 `Cmd + Z` 原生撤销；一旦开始打字或按 `Esc` 立即零延迟退让。
4. **单装独立可用，多插件同装无缝共存**
   - 采用 **99% 官方原生插件体系（`Hooks` + `Sidecar` + `MCP App` + `Skills`）+ 1% 自包含通用多插件壳层插槽（`~/.gemini/config/shell-bridge/loader.cjs`）**。
   - 无论把本仓库单独分享给同事安装，还是与 `ag-computer-use` 等其他插件同时安装，均 100% 独立工作、互不覆盖；完整保留 `Antigravity-Chinese-Localization` 汉化补丁与官方 `app.asar.bak` 纯净备份。

## 快速安装与使用

```bash
# 1. 安装依赖并构建可视化 Studio 面板
npm install
npm run build

# 2. 安装官方插件并提炼本机个人说话风格画像（免重启即时加载插件面板与工具）
npm run install:plugin

# 3. 挂载 1 行通用壳层引导（下次重启或加 -- --detached-restart 自动重启后输入框幽灵建议生效）
npm run install:bridge

# 4. 运行自动化验收测试套件（含单插件独立挂载、多插件共存与 ASAR SHA-256 无损回滚校验）
npm test
```
