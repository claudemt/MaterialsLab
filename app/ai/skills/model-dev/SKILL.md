---
name: model-dev
label: 新增模型
description: 按 MaterialsLab 架构新增交互模型、主题面板或工作台功能，先读现有实现再整理完整改动。
allowed-tools: Read, Glob, Grep, mcp_list, mcp_get, mcp_call
---

# 新增模型与功能

用于补模型、整理主题面板或新增工作区与交互功能；先读同类实现，再整理完整改动。

## 步骤

1. 用 `lab.info`、`model.info`、`docs.read` 了解注册表、分组、讲义、关联工作区与目标上下文。
2. 读取同类模型/面板、`registry.json`、`workspace-catalog.js`、`experiment-paths.js`、`panel-registry.js`、目标讲义、`tests/catalogue.test.mjs` 与相关模块。
3. 主题相近的模型优先组织成多模型面板（`app/web/panels/*.html` + `panel-registry.js`），不增孤立单页。

## 文件约定

- 模型页 `app/web/models/<方向>/<Name>.html`：`models/` 只允许 `.html`，目录名与 `registry.json` 的 `chapter` 前缀一致（如 `05-defects/`）；样式放 `app/web/assets/`。复用 `../../assets/theme.js`、`theme.css`、`math-ui.css`、`math-ui.js`、`model-surface.css` 与 MathJax；交互自包含、标签可访问、读数清晰，符号与讲义一致，无外链。
- `registry.json`：补 `id`、`chapter`、`name`、`en`、`path`、`doc`、`summary`、`docSection`、`docSectionId`、`materialStudy`、`workspaces` 与按需的 `related`；加入对应 `groups[].models` 与 `groups[].sections[].models`；HTML 集合与 `models` 严格一致。
- `workspace-catalog.js`：新 id 加入 `DOMAINS[].models`，`MODEL_LABELS` 加中文标签；新工作区同步 `TOOL_LABELS`、`MODULE_GROUPS`。
- `experiment-paths.js`：加入已有 `EXPERIMENT_PATHS` 步骤（`model(id,label)`），每个模型恰好一次；新工作区同步路径与 `STUDY_FOUNDATIONS`。
- 面板同时登记 `panel-registry.js` 的 `PANELS`（`id/workspace/title/chapters/models/cues`）与 `registry.json.workspaces` 的 `panel-*`（`path`、`module`、`sourceModels`、`topics`、`panel: true`）；独立页由 `app/web/panels/*.html` 引入 `panel-standalone.js`，交互在 `panel-studio.js` 扩展。其他工作区参照 `platform-studio.js` 与现有模块。
- 在对应 `app/web/docs/*.html` 的“各模型观察要点”补条目与锚点；`document-index.json` 应用后自动重建，不要手改。
- `tests/catalogue.test.mjs`：更新精确数量（`models.length`、`EXPERIMENT_PATHS.length`、`viewCount` 等）。
- JS 保持 ESM 与现有风格，不新增依赖或改动 `app/package.json`、离线依赖；只导出被外部或测试引用的接口。

## 交付

- 改完运行 `node app/scripts/build-search.mjs`（若讲义有变）、`node app/scripts/check.mjs`、`node app/scripts/test.mjs`、`PYTHONDONTWRITEBYTECODE=1 python -m pytest -p no:cacheprovider tests/test_ai.py -q`，并在浏览器检查受影响页面。
- 回复用简洁中文说明新增或修改内容、影响的页面与模型编号及实际校验结果；不粘贴整份 HTML、JSON 或脚本。
