# AG Ghost Prompt

面向 Google Antigravity（`v2.36+` / `v2.37+`）的 **仿 OpenAI Codex 输入框跟进建议（Composer Predictions）** 插件：在对话回合结束后结合你本人的真实说话风格，按需在空输入框内生成下一句建议 placeholder，支持 `Tab`、右方向键 `→` 或 `Enter` 一键实装。

## 核心特性

1. **千人千面：本地离线提炼 + 动态进化的个人说话风格**
   - 自动扫描本机 `~/.gemini/antigravity/brain/` 历史会话中的用户真实提问（自动脱敏 API Key 与 Token，零第三方上传），提炼句长、标点习惯（如口语免句号）、连句节奏、常用起手词与中英术语混排习惯。
   - **发送瞬间即时结算反馈闭环**：通过 `PreInvocation` 钩子与前端提交捕获，在每次发送消息瞬间比对最终发出文本与原建议相似度（即使按了 `Tab` 后全删改写也能精准识别为未采纳），持续优化后续预测风格。
2. **宁缺毋滥：三档智能按需出词 + 原生内联手动触发**
   - 默认开启 **智能按需（Smart）**：在纯解释问答已闭环、任务已彻底收尾或只能凑出“好的明白了”等水词时自动静默跳过，拒绝视觉噪音；同时支持切换 **仅强意图（Strict）** 与 **每轮必出（Always）**。
   - 当输入框为空且无自动建议时，在原生占位符末尾无缝追加符合 Antigravity Onyx 设计规范的胶囊入口 `... / 执行操作，✨ 生成建议`，悬停可点、不挡正常输入，点击即刻强制生成或换新切入点。
3. **可配置多轮目标上下文（默认最近 10 轮）**
   - 默认注入最近 `10` 轮完整问答脉络（可在插件 Studio 面板在 `1 ~ 30` 轮间自由调整），准确承接跨轮次指代与前置约束。
4. **零外部配置开箱即用 + 可选自定义极速 API**
   - 默认复用本机 Antigravity 内置 `LanguageServerService/GetModelResponse` 无状态轻量推理通道，免配 API Key、不污染左侧历史会话栏；亦可在面板切换任意 OpenAI 兼容接口。
5. **原生级 Lexical 编辑器实装与多插件无损共存**
   - 专为 Antigravity 底部 Lexical 富文本输入框定制 Shadow DOM 隔离层（免疫 React 重绘与中文汉化包误译），按 `Tab`、`→` 或 `Enter` 即可实装草稿（支持切换 `Enter` 直接发送），完整保留 `Cmd + Z` 撤销栈与中文输入法合成保护。
   - 采用 **99% 官方原生插件体系（`Hooks` + `Sidecar` + `MCP App` + `Skills`）+ 1% 通用多插件壳层加载器（`~/.gemini/config/shell-bridge/loader.cjs`）**，单装或多插件同装均互不覆盖，免重签保留官方 `TeamIdentifier=EQHXZ8M8AV` 与 `app.asar.bak` 纯净备份。

## 快速安装与使用

```bash
# 1. 安装依赖并构建可视化 Studio 面板
npm install
npm run build

# 2. 安装官方插件并生成本机个人说话风格画像
npm run install:plugin

# 3. 挂载 1 行通用壳层引导（加 -- --detached-restart 可自动平滑重启客户端生效）
npm run install:bridge

# 4. 运行端到端自动化验收测试套件（含跨机路径可移植性、多插件共存与无损回滚校验）
npm test
```

## License

[MIT](./LICENSE)
