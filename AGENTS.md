# 《霜渡 · 枫隐台》多 AI 协同开发规范（AGENTS.md）

本仓库由 **Antigravity、Codex、DeepSeek** 协同开发，所有 AI 在修改代码前必须遵守以下规范。

## 1. 目录结构
- `src/`：全部游戏源码与构建/测试脚本（Three.js `0.180.0` + esbuild）
  - `world.js`：场景与 `100m×100m` 无缝开放探索地图
  - `effects.js`：墨霜横渡单通道 GLSL 刀光与音效
  - `ui.html`：主界面、枫隐山河图大地图选关、HUD 与小罗盘样式/结构
  - `main.js`：渲染管线、镜头、大地图状态机、HUD 刷新与输入绑定
  - `battle.js`：战斗循环、单关/全卷/开放探索模式、AI 与命中判定
  - `warrior.js` / `motion.js` / `rig.js` / `mechanics.js` / `regions.js` / `combat*.js` / `impact-curves.js` / `kinetics.js` / `contact.js` / `edge.js` / `weight.js`：人物建模、骨骼动画与部位受击系统
  - `mesh.js`：轻量材质（Lambert/Phong）与合批几何体工具
  - `compat.js`：Canvas 软件兼容渲染器
  - `build.cjs` / `export.js` / `check.js`：单文件 HTML 打包、GLB 导出与自动化校验
- `outputs/`（不入 Git）：执行 `npm run build` 自动生成 `霜渡.html`、`霜渡-兼容版.html`、`沈砚.glb`

## 2. 推荐模块分工（减少冲突）
- **Antigravity**：场景开放地图、刀光 VFX、UI/舆图界面（`world.js`、`effects.js`、`ui.html`）
- **Codex**：战斗逻辑、动作骨骼、部位受击与自动化测试（`battle.js`、`motion.js`、`warrior.js`、`mechanics.js`、`regions.js`、`check.js`）
- **DeepSeek**：数值平衡、新关卡/新敌人/新技能配置（建议拆分为独立模块如 `stages.js`、`config.js`）与 PR Code Review

## 3. 分支与提交铁律
1. **禁止多个 AI 同时直接在 `main` 分支修改文件**。每个 AI 在自己的分支（或独立 `git worktree`）开发：
   - `feat/agy-*`（Antigravity）
   - `feat/codex-*`（Codex）
   - `feat/deepseek-*`（DeepSeek）
2. 每次开工前先同步最新主干：`git fetch origin && git merge origin/main`（或 `rebase`）。
3. 严禁提交 `node_modules/`、`outputs/`、临时截图、视频或压缩包。

## 4. 合并前必过门禁（Gate）
每次提交或提 PR 前，**必须在仓库根目录运行并通过**：
```bash
npm run build
npm test
```
必须保证 `outputs/霜渡.html`、`outputs/沈砚.glb` 构建成功且 `node check.js` 全部断言 100% 通过后才可合入 `main`。
