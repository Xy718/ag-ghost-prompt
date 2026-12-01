---
name: gp-repair-bridge
description: "检查、安装或修复 AG Ghost Prompt 在 Antigravity 客户端壳层 (app.asar) 中的 1 行通用多插件壳层引导器，完整保留汉化补丁、官方纯净备份及其他已装插件（如 ag-computer-use）。"
---

# Repair or Toggle AG Ghost Prompt Shell Bridge (`/gp-repair-bridge`)

当 Antigravity 客户端升级重置了 `app.asar`，或者用户希望查看、开启、卸载输入框幽灵 placeholder 壳层引导时，使用已安装插件目录下的自包含管理脚本（兼容任意 macOS 用户名，单独安装或多插件共存均适用）：

## 1. 检查当前插件与壳层引导状态（只读，免重启）

```bash
"$HOME/.gemini/config/plugins/ag-ghost-prompt/bin/run-node.sh" "$HOME/.gemini/config/plugins/ag-ghost-prompt/scripts/install.mjs" --status
```

## 2. 安装或修复 1 行通用壳层引导

特性说明：
- 在 `app.asar` 的 `dist/main.js` 末尾幂等维护唯一 1 行通用多插件加载器 `~/.gemini/config/shell-bridge/loader.cjs`，自动按需加载所有已安装插件的 `shell-bridge/main-entry.cjs`（单独装 `ag-ghost-prompt`、单独装 `ag-computer-use` 或同时安装两者均 100% 正常工作）。
- **完整保留** `Antigravity-Chinese-Localization` 汉化内容。
- **绝不覆盖** `/Applications/Antigravity.app/Contents/Resources/app.asar.bak` 官方纯净备份。
- **绝不重签** `/Applications/Antigravity.app`（保留官方 `TeamIdentifier=EQHXZ8M8AV` 与系统 TCC 权限）。

如需热切换 `app.asar` 并自动重启 Antigravity（会先征得用户同意）：

```bash
"$HOME/.gemini/config/plugins/ag-ghost-prompt/bin/run-node.sh" "$HOME/.gemini/config/plugins/ag-ghost-prompt/scripts/install.mjs" --install-bridge --detached-restart
```

如仅写入补丁文件、留待用户下次手动重启客户端生效：

```bash
"$HOME/.gemini/config/plugins/ag-ghost-prompt/bin/run-node.sh" "$HOME/.gemini/config/plugins/ag-ghost-prompt/scripts/install.mjs" --install-bridge
```
