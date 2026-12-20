from __future__ import annotations

import html
import json
import os
import re
import subprocess
import unicodedata
import urllib.parse
from pathlib import Path, PurePosixPath
from typing import Any

from app.vendor.shareagent.runtime.plugin import PluginBase
from app.vendor.shareagent.runtime.util import (
    atomic_write_bytes,
    is_readable_rel,
    is_writable_rel,
    normalize_rel,
    read_json,
    write_json,
)

IGNORED_PREFIXES = (
    'runtime',
    'content',
    'output',
    'app/ai',
    'app/dist',
    'app/web/deps',
)
PROTECTED_WRITE_PREFIXES = (
    'app/ai',
    'app/vendor',
    'app/scripts',
    'app/web/deps',
    'app/dist',
    'runtime',
    'content',
    'output',
    'config',
    '.shareagent',
)
PROTECTED_WRITE_FILES = {'app/package.json', 'app/package-lock.json'}
CORE_FILES = {
    'app/web/index.html',
    'app/web/data/registry.json',
    'app/web/data/document-index.json',
}
BINARY_EXTENSIONS = {
    '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.pdf', '.woff', '.woff2',
    '.ttf', '.otf', '.wasm', '.zip', '.gz', '.mp3', '.mp4', '.mov', '.wav',
}
MATERIAL_STUDIES = {'characterization', 'processing', 'strength', 'transport'}


def _normalize_text(value: Any) -> str:
    text = unicodedata.normalize('NFKC', str(value or '')).lower()
    text = re.sub(r'[\u2010-\u2015\u2212]', '-', text)
    return re.sub(r'\s+', ' ', text).strip()


def _plain_text(source: str) -> str:
    text = re.sub(r'<!--[\s\S]*?-->', ' ', source)
    text = re.sub(r'<(script|style|nav|footer)\b[^>]*>[\s\S]*?</\1>', ' ', text, flags=re.I)
    text = re.sub(r'<[^>]+>', ' ', text)
    text = re.sub(r'\\[()[\]]', ' ', text)
    return re.sub(r'\s+', ' ', html.unescape(text)).strip()


def _clip(text: str, limit: int) -> tuple[str, bool]:
    if len(text) <= limit:
        return text, False
    return text[:limit].rstrip(), True


class MaterialsLabPlugin(PluginBase):
    """MaterialsLab 材料科学工作台的 ShareAgent 适配插件。"""

    def __init__(self, root: str | Path, host: Any = None):
        super().__init__(root, host)
        self.runtime: Any = None
        self._index_cache: list[dict[str, Any]] | None = None
        self._index_stamp: tuple[int, int] = (-1, -1)

    # ---------------- project metadata ----------------
    def project(self) -> dict[str, Any]:
        return {
            'id': 'materialslab',
            'name': 'materialslab',
            'label': 'MaterialsLab 材料科学工作台',
            'description': '材料科学交互模型与理论讲义工作台；AI 结合本地讲义与模型答疑，并按项目架构提议新增模型或功能。',
            'version': '1.0.0',
            'root': str(self.root),
            'layout': 'app/web/{models,panels,assets,data,docs}, tests/',
            'skills': ['science-qa', 'model-dev'],
            'workflows': ['qa', 'model-dev'],
        }

    def instructions(self) -> str:
        return """项目：MaterialsLab 材料科学工作台。仓库根目录包含 `app/`（网页、脚本与 AI 适配层）和 `tests/`。

## 项目结构与约定
- 核心网页在 `app/web/`：`data/registry.json` 登记分组、模型与工作区；`models/` 为模型页；`panels/` 与 `assets/panel-registry.js` 定义主题面板；`assets/workspace-catalog.js`、`assets/experiment-paths.js` 定义目录与实验路径；`docs/*.html` 为 12 讲讲义，`data/document-index.json` 由 `app/scripts/build-search.mjs` 生成，不可手改。
- 写回仅限 `app/web/**`（不含 `deps`）、`tests/**`、`README.md`；`app/ai`、`app/vendor`、`app/scripts`、`config` 等只读。

## 工作方式
- 答疑以本地讲义与交互模型为依据，引用讲义路径、章节与模型编号；本地未覆盖时标明“平台外补充”。
- 只读工具：`lab.info`、`docs.search`、`docs.read`、`model.info`；按所选技能执行。
- 回复使用简洁中文：先给结论、依据与必要步骤；不粘贴整份文件、HTML 或原始 JSON。"""

    # ---------------- path safety ----------------
    def check_read_path(self, rel: str) -> str:
        raw = str(rel or '').strip()
        try:
            normalized = normalize_rel(raw)
        except ValueError as exc:
            raise ValueError(f'读取路径越界：{raw!r}') from exc
        parts = PurePosixPath(normalized).parts
        if any(part.startswith('.') for part in parts):
            raise ValueError(f'不允许读取隐藏/内部路径：{raw}')
        if not is_readable_rel(normalized, IGNORED_PREFIXES):
            raise ValueError(f'不允许读取敏感/内部路径：{raw}')
        return normalized

    def check_write_path(self, rel: str, action: str = 'write') -> str:
        raw = str(rel or '').strip()
        try:
            normalized = normalize_rel(raw)
        except ValueError as exc:
            raise ValueError(f'改动路径越界：{raw!r}') from exc
        parts = PurePosixPath(normalized).parts
        if any(part.startswith('.') for part in parts) or not is_writable_rel(normalized, IGNORED_PREFIXES):
            raise ValueError(f'不允许写入隐藏/内部路径：{raw}')
        if normalized in PROTECTED_WRITE_FILES:
            raise ValueError(f'不允许修改受保护文件：{raw}')
        for prefix in PROTECTED_WRITE_PREFIXES:
            if normalized == prefix or normalized.startswith(prefix + '/'):
                raise ValueError(f'不允许修改受保护路径：{raw}')
        if not (
            normalized == 'README.md'
            or normalized.startswith(('app/web/', 'tests/'))
        ):
            raise ValueError(f'只允许修改 app/web、tests 与 README.md：{raw}')
        suffix = PurePosixPath(normalized).suffix.lower()
        if suffix in BINARY_EXTENSIONS:
            raise ValueError(f'不允许修改二进制文件：{raw}')
        if normalized.startswith('app/web/models/') and suffix != '.html':
            raise ValueError(f'models 目录只允许 HTML 模型页面：{raw}')
        if str(action or '').lower() == 'delete' and normalized in CORE_FILES:
            raise ValueError(f'不允许删除核心文件：{raw}')
        return normalized

    # ---------------- change validation ----------------
    def _registry(self) -> dict[str, Any]:
        path = self.root / 'app' / 'web' / 'data' / 'registry.json'
        try:
            data = json.loads(path.read_text(encoding='utf-8'))
        except FileNotFoundError as exc:
            raise ValueError('缺少 app/web/data/registry.json') from exc
        except (OSError, ValueError) as exc:
            raise ValueError(f'registry.json 无法解析：{exc}') from exc
        if not isinstance(data, dict):
            raise ValueError('registry.json 顶层必须是对象')
        return data

    def validate_change(self, change: dict[str, Any]) -> None:
        if change.get('kind') != 'text_files':
            return
        files = [item for item in (change.get('files') or []) if isinstance(item, dict)]
        actions: dict[str, str] = {}
        proposed_text: dict[str, str] = {}
        for item in files:
            path = self.check_write_path(str(item.get('path') or ''), str(item.get('action') or 'write'))
            action = str(item.get('action') or 'write').lower()
            actions[path] = action
            content = item.get('content')
            if action != 'delete' and isinstance(content, str):
                proposed_text[path] = content
        self._validate_registry(actions, proposed_text)

    def _web_relative(self, repo_rel: str) -> str:
        return repo_rel[len('app/web/'):] if repo_rel.startswith('app/web/') else ''

    def _validate_registry(self, actions: dict[str, str], proposed_text: dict[str, str]) -> None:
        registry_rel = 'app/web/data/registry.json'
        if actions.get(registry_rel) == 'delete':
            raise ValueError('不能删除 registry.json')
        if registry_rel in proposed_text:
            raw = proposed_text[registry_rel]
        else:
            target = self.root / registry_rel
            if not target.is_file():
                raise ValueError('缺少 app/web/data/registry.json')
            raw = target.read_text(encoding='utf-8')
        try:
            registry = json.loads(raw)
        except ValueError as exc:
            raise ValueError(f'registry.json 不是有效 JSON：{exc}') from exc
        if not isinstance(registry, dict):
            raise ValueError('registry.json 顶层必须是对象')

        groups = registry.get('groups')
        models = registry.get('models')
        workspaces = registry.get('workspaces')
        if not isinstance(groups, list) or not isinstance(models, list) or not isinstance(workspaces, list):
            raise ValueError('registry.json 必须包含 groups、models、workspaces 数组')

        def final_exists(repo_rel: str) -> bool:
            if repo_rel in actions:
                return actions[repo_rel] != 'delete'
            return (self.root / repo_rel).is_file()

        def web_ref_exists(ref: Any) -> bool:
            value = str(ref or '').split('#', 1)[0].split('?', 1)[0].strip()
            if not value:
                return True
            try:
                clean = normalize_rel(value.lstrip('/'))
            except ValueError:
                return False
            return final_exists('app/web/' + clean)

        # workspaces first (models reference workspace ids)
        workspace_ids: set[str] = set()
        workspace_paths: set[str] = set()
        for index, workspace in enumerate(workspaces):
            if not isinstance(workspace, dict):
                raise ValueError(f'workspaces[{index}] 必须是对象')
            wid = str(workspace.get('id') or '').strip()
            if not wid:
                raise ValueError(f'workspaces[{index}] 缺少 id')
            if wid in workspace_ids:
                raise ValueError(f'工作区 id 重复：{wid}')
            workspace_ids.add(wid)
            path = str(workspace.get('path') or '').strip()
            if not path:
                raise ValueError(f'工作区 {wid} 缺少 path')
            if path in workspace_paths:
                raise ValueError(f'工作区 path 重复：{path}')
            workspace_paths.add(path)
            if not web_ref_exists(path):
                raise ValueError(f'工作区 {wid} 页面不存在：{path}')
            module = str(workspace.get('module') or '').strip()
            if module and not web_ref_exists(module):
                raise ValueError(f'工作区 {wid} 模块不存在：{module}')
            css = workspace.get('css') or []
            if isinstance(css, list):
                for item in css:
                    if not web_ref_exists(item):
                        raise ValueError(f'工作区 {wid} 样式不存在：{item}')
            doc = str(workspace.get('doc') or '').strip()
            if doc and not web_ref_exists(doc):
                raise ValueError(f'工作区 {wid} 讲义不存在：{doc}')
            for source_id in workspace.get('sourceModels') or []:
                if not isinstance(source_id, str):
                    raise ValueError(f'工作区 {wid} 的 sourceModels 必须是字符串数组')
            for related in workspace.get('relatedWorkspaces') or []:
                if not isinstance(related, dict):
                    raise ValueError(f'工作区 {wid} 的 relatedWorkspaces 项必须是对象')
                route = related.get('route')
                if not isinstance(route, dict) or route.get('type') != 'tool':
                    raise ValueError(f'工作区 {wid} 的 relatedWorkspaces 路由无效')

        model_ids: set[str] = set()
        model_paths: set[str] = set()
        for index, model in enumerate(models):
            if not isinstance(model, dict):
                raise ValueError(f'models[{index}] 必须是对象')
            mid = str(model.get('id') or '').strip()
            if not mid:
                raise ValueError(f'models[{index}] 缺少 id')
            if mid in model_ids:
                raise ValueError(f'模型 id 重复：{mid}')
            model_ids.add(mid)
            path = str(model.get('path') or '').strip()
            if not path:
                raise ValueError(f'模型 {mid} 缺少 path')
            if path in model_paths:
                raise ValueError(f'模型 path 重复：{path}')
            model_paths.add(path)
            if not (path.startswith('models/') and path.endswith('.html')):
                raise ValueError(f'模型 {mid} 的 path 必须位于 models/ 且为 .html：{path}')
            if not web_ref_exists(path):
                raise ValueError(f'模型 {mid} 页面不存在：{path}')
            doc = str(model.get('doc') or '').strip()
            if doc and not web_ref_exists(doc):
                raise ValueError(f'模型 {mid} 讲义不存在：{doc}')
            study = str(model.get('materialStudy') or '').strip()
            if study and study not in MATERIAL_STUDIES:
                raise ValueError(f'模型 {mid} 的 materialStudy 无效：{study}')
            for wid in model.get('workspaces') or []:
                if not isinstance(wid, str) or wid not in workspace_ids:
                    raise ValueError(f'模型 {mid} 引用了未知工作区：{wid}')

        for model in models:
            mid = str(model.get('id') or '')
            for related_id in model.get('related') or []:
                if not isinstance(related_id, str) or related_id not in model_ids:
                    raise ValueError(f'模型 {mid} 引用了未知关联模型：{related_id}')

        for workspace in workspaces:
            for source_id in workspace.get('sourceModels') or []:
                if source_id not in model_ids:
                    raise ValueError(f'工作区 {workspace.get("id")} 引用了未知 sourceModel：{source_id}')
            for related in workspace.get('relatedWorkspaces') or []:
                target_id = str(related.get('route', {}).get('id') or '')
                if target_id not in workspace_ids:
                    raise ValueError(f'工作区 {workspace.get("id")} 的关联工作区不存在：{target_id}')

        # models on disk must match registry exactly
        web_root = self.root / 'app' / 'web'
        models_dir = web_root / 'models'
        html_files: set[str] = set()
        if models_dir.is_dir():
            for path in models_dir.rglob('*.html'):
                if path.is_file():
                    html_files.add(path.relative_to(web_root).as_posix())
        for repo_rel, action in actions.items():
            web_rel = self._web_relative(repo_rel)
            if web_rel.startswith('models/') and web_rel.endswith('.html'):
                if action == 'delete':
                    html_files.discard(web_rel)
                else:
                    html_files.add(web_rel)
        missing_pages = sorted(model_paths - html_files)
        if missing_pages:
            raise ValueError('注册表模型缺少 HTML 页面：' + '、'.join(missing_pages[:6]))
        orphan_pages = sorted(html_files - model_paths)
        if orphan_pages:
            raise ValueError('存在未注册的模型页面：' + '、'.join(orphan_pages[:6]))

        # groups must cover every model exactly once
        group_ids: set[str] = set()
        covered: dict[str, str] = {}
        for index, group in enumerate(groups):
            if not isinstance(group, dict):
                raise ValueError(f'groups[{index}] 必须是对象')
            gid = str(group.get('id') or '').strip()
            if not gid:
                raise ValueError(f'groups[{index}] 缺少 id')
            if gid in group_ids:
                raise ValueError(f'分组 id 重复：{gid}')
            group_ids.add(gid)
            members = group.get('models')
            if not isinstance(members, list) or not members:
                raise ValueError(f'分组 {gid} 缺少 models 列表')
            seen_in_group: set[str] = set()
            for mid in members:
                if not isinstance(mid, str) or mid not in model_ids:
                    raise ValueError(f'分组 {gid} 引用了未知模型：{mid}')
                if mid in seen_in_group:
                    raise ValueError(f'分组 {gid} 重复列出模型：{mid}')
                seen_in_group.add(mid)
                if mid in covered:
                    raise ValueError(f'模型 {mid} 同时出现在分组 {covered[mid]} 与 {gid}')
                covered[mid] = gid
            for section in group.get('sections') or []:
                if not isinstance(section, dict):
                    raise ValueError(f'分组 {gid} 的 sections 项必须是对象')
                for mid in section.get('models') or []:
                    if not isinstance(mid, str) or mid not in seen_in_group:
                        raise ValueError(f'分组 {gid} 的小节引用了非本组模型：{mid}')
        missing = sorted(model_ids - set(covered))
        if missing:
            raise ValueError('以下模型未归入任何分组：' + '、'.join(missing[:8]))

    # ---------------- domain MCP tools ----------------
    def tools(self) -> list[dict[str, Any]]:
        def spec(name: str, title: str, description: str, schema: dict[str, Any]) -> dict[str, Any]:
            return {'name': name, 'title': title, 'description': description, 'inputSchema': schema}

        return [
            spec(
                'lab.info', '工作台概览',
                '返回 MaterialsLab 的模型/分组/工作区/讲义数量与清单，以及布局说明；开始任务时先调用。',
                {'type': 'object', 'properties': {}, 'additionalProperties': False},
            ),
            spec(
                'docs.search', '搜索讲义',
                '检索本地理论讲义全文，返回章节标题、路径与带上下文的摘录；多个关键词需同时命中。',
                {
                    'type': 'object',
                    'properties': {
                        'query': {'type': 'string', 'description': '检索关键词（可含英文术语或公式名）'},
                        'limit': {'type': 'integer', 'minimum': 1, 'maximum': 20, 'description': '返回条数，默认 6'},
                    },
                    'required': ['query'],
                },
            ),
            spec(
                'docs.read', '读取讲义',
                '读取讲义章节全文；path 可用本地索引路径（docs/file.html#anchor）、app/web/... 或 README.md。',
                {
                    'type': 'object',
                    'properties': {
                        'path': {'type': 'string', 'description': '讲义路径'},
                        'anchor': {'type': 'string', 'description': '可选章节锚点 id'},
                        'max_chars': {'type': 'integer', 'minimum': 500, 'maximum': 40000, 'description': '最大返回字符数，默认 12000'},
                    },
                    'required': ['path'],
                },
            ),
            spec(
                'model.info', '模型详情',
                '按模型 id（如 01-01）、页面路径或名称查看注册表条目、所属分组、关联模型、讲义观察要点与页面结构。',
                {
                    'type': 'object',
                    'properties': {
                        'id': {'type': 'string', 'description': '模型 id、名称或页面路径'},
                    },
                    'required': ['id'],
                },
            ),
        ]

    def call_tool(self, name: str, args: dict[str, Any], ctx: dict[str, Any]) -> Any:
        arguments = dict(args or {})
        if name == 'lab.info':
            return self._tool_lab_info()
        if name == 'docs.search':
            return self._tool_docs_search(arguments)
        if name == 'docs.read':
            return self._tool_docs_read(arguments)
        if name == 'model.info':
            return self._tool_model_info(arguments)
        raise KeyError(f'未知工具：{name}')

    def _load_index(self) -> list[dict[str, Any]]:
        path = self.root / 'app' / 'web' / 'data' / 'document-index.json'
        try:
            info = path.stat()
        except OSError as exc:
            raise ValueError('讲义索引不存在。') from exc
        stamp = (info.st_mtime_ns, info.st_size)
        if self._index_cache is not None and stamp == self._index_stamp:
            return self._index_cache
        try:
            data = json.loads(path.read_text(encoding='utf-8'))
        except (OSError, ValueError) as exc:
            raise ValueError(f'讲义索引无法读取：{exc}') from exc
        documents = data.get('documents') if isinstance(data, dict) else None
        if not isinstance(documents, list):
            raise ValueError('讲义索引格式不正确。')
        clean = [item for item in documents if isinstance(item, dict)]
        self._index_cache = clean
        self._index_stamp = stamp
        return clean

    def _tool_lab_info(self) -> dict[str, Any]:
        registry = self._registry()
        models = [item for item in registry.get('models') or [] if isinstance(item, dict)]
        groups = [item for item in registry.get('groups') or [] if isinstance(item, dict)]
        workspaces = [item for item in registry.get('workspaces') or [] if isinstance(item, dict)]
        documents = self._load_index()
        lectures: dict[str, dict[str, Any]] = {}
        for item in documents:
            base = str(item.get('path') or '').split('#', 1)[0]
            if not base:
                continue
            entry = lectures.setdefault(base, {'path': base, 'title': str(item.get('title') or ''), 'sections': 0})
            entry['sections'] += 1
        return {
            'project': self.project(),
            'counts': {
                'models': len(models),
                'groups': len(groups),
                'workspaces': len(workspaces),
                'lectures': len(lectures),
                'sections': len(documents),
            },
            'layout': {
                'models': 'app/web/models/**/*.html',
                'panels': 'app/web/panels/*.html + app/web/assets/panel-registry.js',
                'registry': 'app/web/data/registry.json',
                'catalogue': 'app/web/assets/workspace-catalog.js',
                'experiments': 'app/web/assets/experiment-paths.js',
                'lectures': 'app/web/docs/*.html',
                'document_index': 'app/web/data/document-index.json',
                'tests': 'tests/catalogue.test.mjs, tests/test_ai.py',
            },
            'groups': [
                {'id': item.get('id'), 'title': item.get('title'), 'models': len(item.get('models') or [])}
                for item in groups
            ],
            'workspaces': [
                {'id': item.get('id'), 'title': item.get('title'), 'path': item.get('path'), 'doc': item.get('doc') or ''}
                for item in workspaces
            ],
            'lectures': sorted(lectures.values(), key=lambda item: item['path']),
            'skills': ['science-qa', 'model-dev'],
            'workflows': ['qa', 'model-dev'],
        }

    def _excerpt(self, text: str, terms: list[str]) -> str:
        normalized = _normalize_text(text)
        hits = [normalized.find(term) for term in terms]
        hits = [index for index in hits if index >= 0]
        start = max(0, (min(hits) if hits else 0) - 35)
        end = min(len(text), start + 135)
        return ('…' if start else '') + text[start:end].strip() + ('…' if end < len(text) else '')

    def _tool_docs_search(self, args: dict[str, Any]) -> dict[str, Any]:
        query = str(args.get('query') or '').strip()
        phrase = _normalize_text(query)[:160]
        terms = list(dict.fromkeys(part for part in phrase.split(' ') if part))[:8]
        if not terms:
            return {'results': []}
        try:
            count = int(args.get('limit') or 6)
        except (TypeError, ValueError):
            count = 6
        count = max(1, min(20, count))
        matches: list[tuple[int, dict[str, Any]]] = []
        for document in self._load_index():
            title = _normalize_text(document.get('title'))
            section = _normalize_text(document.get('section'))
            text = _normalize_text(document.get('text'))
            if not all(term in title or term in section or term in text for term in terms):
                continue
            score = 0
            for term in terms:
                if term in title:
                    score += 5
                if term in section:
                    score += 12
                if term in text:
                    score += 3
            if phrase in section:
                score += 15
            if phrase in title:
                score += 8
            if phrase in text or phrase in title or phrase in section:
                score += 4
            matches.append((score, document))
        matches.sort(key=lambda item: item[0], reverse=True)
        return {
            'results': [
                {
                    'title': str(document.get('title') or ''),
                    'section': str(document.get('section') or ''),
                    'path': str(document.get('path') or ''),
                    'excerpt': self._excerpt(str(document.get('text') or ''), terms),
                }
                for _score, document in matches[:count]
            ]
        }

    def _tool_docs_read(self, args: dict[str, Any]) -> dict[str, Any]:
        raw = str(args.get('path') or '').strip()
        if not raw:
            raise ValueError('缺少 path')
        if re.match(r'^[A-Za-z][A-Za-z0-9+.-]*://', raw):
            raise ValueError('只支持本地讲义路径')
        anchor = str(args.get('anchor') or '').strip()
        if '#' in raw:
            raw, fragment = raw.split('#', 1)
            if not anchor:
                anchor = urllib.parse.unquote(fragment)
        try:
            max_chars = int(args.get('max_chars') or 12000)
        except (TypeError, ValueError):
            max_chars = 12000
        max_chars = max(500, min(40000, max_chars))

        candidate = raw.replace('\\', '/').strip()
        if candidate.startswith('./'):
            candidate = candidate[2:]
        web_rel = candidate
        if web_rel.startswith('app/web/'):
            web_rel = web_rel[len('app/web/'):]
        elif web_rel.startswith('web/'):
            web_rel = web_rel[len('web/'):]
        web_rel = web_rel.lstrip('/')

        documents = self._load_index()
        if web_rel.startswith('docs/'):
            targets = [item for item in documents if str(item.get('path') or '').split('#', 1)[0] == web_rel]
            if targets:
                if anchor:
                    match = None
                    for item in targets:
                        _base, sep, fragment = str(item.get('path') or '').partition('#')
                        if sep and urllib.parse.unquote(fragment) == anchor:
                            match = item
                            break
                    if match is None:
                        raise ValueError(f'讲义章节不存在：{raw}#{anchor}')
                    text, truncated = _clip(str(match.get('text') or ''), max_chars)
                    return {
                        'path': str(match.get('path') or ''),
                        'title': str(match.get('title') or ''),
                        'section': str(match.get('section') or ''),
                        'text': text,
                        'truncated': truncated,
                    }
                sections: list[dict[str, Any]] = []
                used = 0
                truncated = False
                for item in targets:
                    text = str(item.get('text') or '')
                    remaining = max_chars - used
                    if remaining <= 0:
                        truncated = True
                        break
                    piece, cut = _clip(text, remaining)
                    sections.append({
                        'path': str(item.get('path') or ''),
                        'section': str(item.get('section') or ''),
                        'text': piece,
                    })
                    used += len(piece)
                    if cut:
                        truncated = True
                        break
                return {
                    'path': 'docs/' + web_rel[len('docs/'):],
                    'title': str(targets[0].get('title') or ''),
                    'sections': sections,
                    'truncated': truncated,
                }

        # fallback: root markdown / README or direct web file
        candidates: list[str] = []
        if candidate.startswith('app/web/'):
            candidates.append(candidate)
        elif candidate == 'README.md':
            candidates.append(candidate)
        if not candidate.startswith('app/web/'):
            candidates.append('app/web/' + web_rel)
        if candidate.startswith('web/'):
            candidates.append('app/web/' + candidate[len('web/'):])
        for repo_rel in dict.fromkeys(candidates):
            try:
                normalized = self.check_read_path(repo_rel)
            except ValueError:
                continue
            target = self.root / normalized
            if not target.is_file():
                continue
            try:
                raw_text = target.read_text(encoding='utf-8')
            except (OSError, UnicodeDecodeError) as exc:
                raise ValueError(f'文件无法读取：{normalized}') from exc
            if normalized.endswith(('.html', '.htm')):
                raw_text = _plain_text(raw_text)
            text, truncated = _clip(raw_text, max_chars)
            return {'path': normalized, 'text': text, 'truncated': truncated}
        raise ValueError(f'未找到讲义：{raw}')

    def _tool_model_info(self, args: dict[str, Any]) -> dict[str, Any]:
        query = str(args.get('id') or args.get('query') or '').strip()
        if not query:
            raise ValueError('缺少模型 id')
        registry = self._registry()
        models = [item for item in registry.get('models') or [] if isinstance(item, dict)]
        needle = query.casefold()
        match = None
        for model in models:
            if str(model.get('id') or '').casefold() == needle:
                match = model
                break
        if match is None:
            for model in models:
                if str(model.get('path') or '').casefold() == needle.lstrip('./'):
                    match = model
                    break
        if match is None:
            exact = [
                model for model in models
                if needle in {str(model.get('name') or '').casefold(), str(model.get('en') or '').casefold()}
            ]
            if len(exact) == 1:
                match = exact[0]
            elif len(exact) > 1:
                raise ValueError('匹配到多个模型：' + '、'.join(str(item.get('id')) for item in exact[:8]))
        if match is None:
            partial = [
                model for model in models
                if needle in str(model.get('id') or '').casefold()
                or needle in str(model.get('name') or '').casefold()
                or needle in str(model.get('en') or '').casefold()
            ]
            if len(partial) == 1:
                match = partial[0]
            elif len(partial) > 1:
                raise ValueError('匹配到多个模型：' + '、'.join(str(item.get('id')) for item in partial[:8]))
        if match is None:
            raise ValueError(f'未找到模型：{query}')

        model_id = str(match.get('id') or '')
        model_by_id = {str(item.get('id') or ''): item for item in models}
        workspace_by_id = {
            str(item.get('id') or ''): item for item in registry.get('workspaces') or [] if isinstance(item, dict)
        }
        group = next(
            (item for item in registry.get('groups') or [] if isinstance(item, dict) and model_id in (item.get('models') or [])),
            {},
        )
        related = [
            {'id': rid, 'name': model_by_id[rid].get('name'), 'en': model_by_id[rid].get('en')}
            for rid in match.get('related') or []
            if rid in model_by_id
        ]
        workspaces = [
            {'id': wid, 'title': workspace_by_id[wid].get('title')}
            for wid in match.get('workspaces') or []
            if wid in workspace_by_id
        ]

        lecture_section: dict[str, Any] | None = None
        doc_ref = str(match.get('doc') or '').strip()
        if doc_ref:
            doc_base, _sep, doc_hash = doc_ref.partition('#')
            anchor = str(match.get('docSectionId') or doc_hash or '').strip()
            documents = self._load_index()
            entry = None
            if anchor:
                for item in documents:
                    base, sep, fragment = str(item.get('path') or '').partition('#')
                    if base == doc_base and sep and urllib.parse.unquote(fragment) == anchor:
                        entry = item
                        break
            if entry is None and match.get('docSection'):
                for item in documents:
                    base, _sep, _fragment = str(item.get('path') or '').partition('#')
                    if base == doc_base and str(item.get('section') or '') == str(match.get('docSection')):
                        entry = item
                        break
            if entry is not None:
                text, truncated = _clip(str(entry.get('text') or ''), 5000)
                lecture_section = {
                    'path': str(entry.get('path') or ''),
                    'section': str(entry.get('section') or ''),
                    'text': text,
                    'truncated': truncated,
                }

        page: dict[str, Any] = {}
        page_rel = 'app/web/' + str(match.get('path') or '')
        page_file = self.root / page_rel
        if page_file.is_file():
            try:
                source = page_file.read_text(encoding='utf-8')
                title_match = re.search(r'<title[^>]*>([\s\S]*?)</title>', source, re.I)
                headings = [
                    _plain_text(item[2])
                    for item in re.finditer(r'<h([1-3])\b[^>]*>([\s\S]*?)</h\1>', source, re.I)
                ]
                scripts = re.findall(r'<script\b[^>]*\bsrc\s*=\s*["\']([^"\']+)["\']', source, re.I)
                page = {
                    'path': page_rel,
                    'title': _plain_text(title_match.group(1)) if title_match else '',
                    'headings': [item for item in headings if item][:12],
                    'scripts': scripts[:12],
                    'bytes': len(source.encode('utf-8')),
                }
            except (OSError, UnicodeDecodeError):
                page = {'path': page_rel}

        return {
            'model': match,
            'group': {'id': group.get('id'), 'title': group.get('title')} if group else {},
            'related': related,
            'workspaces': workspaces,
            'lecture_section': lecture_section,
            'page': page,
        }

    # ---------------- workflows / skills ----------------
    def workflows(self) -> list[dict[str, Any]]:
        return [
            {
                'id': 'qa',
                'label': '科学答疑',
                'description': '结合本地讲义与模型解答材料科学概念、推导、近似与模型含义。',
                'kind': 'ai',
                'skill': 'science-qa',
                'inputSchema': {
                    'type': 'object',
                    'properties': {
                        'question': {'type': 'string', 'title': '问题', 'description': '要解答的材料科学问题'},
                    },
                    'required': ['question'],
                },
                'prompt_template': '请按「科学答疑」技能流程解答：{question}\n补充说明：{message}',
            },
            {
                'id': 'model-dev',
                'label': '新增模型',
                'description': '按平台架构提议新增交互模型、主题面板或扩展功能。',
                'kind': 'ai',
                'skill': 'model-dev',
                'inputSchema': {
                    'type': 'object',
                    'properties': {
                        'request': {'type': 'string', 'title': '需求', 'description': '新模型主题、物理量或功能需求'},
                    },
                    'required': ['request'],
                },
                'prompt_template': '请按「新增模型」技能流程处理：{request}\n补充说明：{message}',
            },
        ]

    # ---------------- run context ----------------
    def prepare_run(self, run: dict[str, Any], message: str, context: dict[str, Any],
                    skills: list[Any]) -> dict[str, Any]:
        parts: list[str] = [f'项目根目录：{self.root}']
        if skills:
            parts.append('本轮启用技能：' + '、'.join(str(getattr(spec, 'name', spec)) for spec in skills))
        ctx = context if isinstance(context, dict) else {}
        rendered: set[str] = {
            'route', 'chapter', 'document', 'quiz', 'model', 'workspace', 'experiment',
            'experiment_info', 'inspected_model', 'surface', 'title', 'page_title', 'url',
            'reading', 'model_count', 'group_count',
        }

        def chapter_line(group_id: Any) -> str:
            group = group_by_id.get(str(group_id or '').strip())
            if not group:
                return ''
            title = str(group.get('title') or '').strip()
            prefix = str(group.get('category') or '').strip()
            return f"{group.get('id', '')} {prefix + ' | ' if prefix else ''}{title}".strip()

        model_by_id: dict[str, dict[str, Any]] = {}
        workspace_by_id: dict[str, dict[str, Any]] = {}
        group_by_id: dict[str, dict[str, Any]] = {}
        try:
            registry = self._registry()
            model_by_id = {str(item.get('id')): item for item in registry.get('models') or [] if isinstance(item, dict)}
            workspace_by_id = {
                str(item.get('id')): item for item in registry.get('workspaces') or [] if isinstance(item, dict)
            }
            group_by_id = {str(item.get('id')): item for item in registry.get('groups') or [] if isinstance(item, dict)}
            parts.append(
                f"平台规模：{len(registry.get('models') or [])} 个模型 / "
                f"{len(registry.get('groups') or [])} 个分组 / "
                f"{len(registry.get('workspaces') or [])} 个工作区"
            )
            route = ctx.get('route') if isinstance(ctx.get('route'), dict) else None

            chapter_text = ''
            chapter_ctx = ctx.get('chapter')
            if isinstance(chapter_ctx, dict) and (chapter_ctx.get('id') or chapter_ctx.get('title')):
                cid = str(chapter_ctx.get('id') or '')
                label = chapter_line(cid)
                if not label:
                    title = str(chapter_ctx.get('title') or '').strip()
                    category = str(chapter_ctx.get('category') or '').strip()
                    label = f"{cid} {category + ' | ' if category else ''}{title}".strip()
                chapter_text = label
            elif route:
                route_type = str(route.get('type') or '')
                route_id = str(route.get('id') or '')
                if route_type == 'model':
                    fallback = model_by_id.get(route_id) or {}
                    chapter_text = chapter_line(fallback.get('chapter') or route_id[:2])
                elif route_type == 'tool':
                    workspace = workspace_by_id.get(route_id) or {}
                    topics = workspace.get('topics') or [workspace.get('topic')]
                    for topic in topics:
                        chapter_text = chapter_line(topic)
                        if chapter_text:
                            break
                if chapter_text:
                    rendered.add('chapter')
            if chapter_text:
                parts.append('当前专题：' + chapter_text)

            if route:
                route_type = str(route.get('type') or '')
                route_id = str(route.get('id') or '')
                if route_type == 'model' and route_id in model_by_id:
                    entry = model_by_id[route_id]
                    parts.append(
                        f"当前模型：{route_id} {entry.get('name', '')}（{entry.get('en', '')}）；"
                        f"页面：app/web/{entry.get('path', '')}；讲义：{entry.get('doc', '')}"
                        f"#{entry.get('docSectionId', '')}；摘要：{str(entry.get('summary') or '')[:400]}"
                    )
                elif route_type == 'tool' and route_id in workspace_by_id:
                    entry = workspace_by_id[route_id]
                    topics = [chapter_line(topic) for topic in (entry.get('topics') or [])]
                    topics = [item for item in topics if item]
                    related = ('；关联专题：' + '、'.join(topics[:6])) if topics else ''
                    parts.append(
                        f"当前工作区：{route_id} {entry.get('title', '')}；"
                        f"讲义：{entry.get('doc') or '（无）'}{related}"
                    )

            doc_ctx = ctx.get('document')
            if isinstance(doc_ctx, dict) and doc_ctx.get('path'):
                title = str(doc_ctx.get('title') or '').strip()
                path = str(doc_ctx.get('path') or '').strip()
                mode = str(doc_ctx.get('mode') or '')
                mode_label = {'reading': '全屏阅读', 'sidebar': '边栏阅读'}.get(mode, '')
                section = str(doc_ctx.get('section') or '').strip()
                line = f"当前讲义：{title}（{path}）" if title else f"当前讲义：{path}"
                if mode_label:
                    line += f"；方式：{mode_label}"
                if section:
                    line += f"；当前小节：{section}"
                parts.append(line)

            quiz_ctx = ctx.get('quiz')
            if isinstance(quiz_ctx, dict) and (quiz_ctx.get('topic') or quiz_ctx.get('chapter') or quiz_ctx.get('stage')):
                topic_title = str(quiz_ctx.get('topicTitle') or '').strip()
                if not topic_title:
                    topic_title = chapter_line(quiz_ctx.get('chapter')) or (
                        '全部专题' if str(quiz_ctx.get('topic') or '') == 'all' else str(quiz_ctx.get('topic') or '')
                    )
                stage = {'idle': '未开始', 'running': '答题中', 'finished': '已完成'}.get(
                    str(quiz_ctx.get('stage') or ''), str(quiz_ctx.get('stage') or '')
                )
                detail = str(quiz_ctx.get('type') or '全部')
                line = f"当前小测：{topic_title or '全部专题'}；题型：{detail}"
                if quiz_ctx.get('count'):
                    line += f"；题量：{quiz_ctx.get('count')}"
                if stage:
                    line += f"；状态：{stage}"
                if stage == '答题中':
                    line += f"；进度：{int(quiz_ctx.get('question') or 0) + 1}/{int(quiz_ctx.get('total') or 0)}"
                current = quiz_ctx.get('current')
                if isinstance(current, dict) and current.get('id'):
                    item_chapter = chapter_line(current.get('chapter'))
                    line += f"；当前题目：{current.get('id')}"
                    if item_chapter:
                        line += f"（{item_chapter}）"
                parts.append(line)

            inspected = ctx.get('inspected_model')
            if isinstance(inspected, dict) and inspected.get('id'):
                summary = str(inspected.get('summary') or '')[:200]
                parts.append(
                    f"首页当前关注模型：{inspected.get('id')} {inspected.get('name', '')}"
                    + (f"；摘要：{summary}" if summary else '')
                )

            experiment_ctx = ctx.get('experiment_info')
            if isinstance(experiment_ctx, dict) and experiment_ctx.get('id'):
                steps = [str(item) for item in (experiment_ctx.get('steps') or []) if item]
                line = f"当前实验路径：{experiment_ctx.get('title') or experiment_ctx.get('id')}"
                if steps:
                    line += '；步骤：' + ' → '.join(steps[:8])
                if experiment_ctx.get('step'):
                    line += f"；当前步骤：{experiment_ctx.get('step')}"
                parts.append(line)

            surface = ctx.get('surface')
            if isinstance(surface, dict) and surface:
                notes: list[str] = []
                if surface.get('catalogue'):
                    notes.append('目录面板打开')
                if surface.get('catalogue_query'):
                    notes.append(f"目录搜索：{surface.get('catalogue_query')}")
                if surface.get('picker_chapter'):
                    picked = chapter_line(surface.get('picker_chapter'))
                    if picked:
                        notes.append(f"浏览章节：{picked}")
                if surface.get('home_search'):
                    notes.append(f"首页搜索：{surface.get('home_search')}")
                if surface.get('home') and not notes:
                    notes.append('首页')
                if notes:
                    parts.append('界面状态：' + '；'.join(notes))
        except Exception:
            pass
        if ctx:
            brief: dict[str, Any] = {}
            for key, value in ctx.items():
                if key in rendered:
                    continue
                if isinstance(value, (str, int, float, bool)) or value is None:
                    brief[key] = (str(value) if value is not None else '')[:800]
                elif isinstance(value, (list, dict)):
                    try:
                        brief[key] = json.dumps(value, ensure_ascii=False)[:1500]
                    except Exception:
                        brief[key] = str(value)[:1500]
            if brief:
                parts.append('前端上下文：' + json.dumps(brief, ensure_ascii=False))
        return {
            'instructions': '用户说“这里 / 这个 / 当前”时，直接按以上最新上下文理解，不要反问。',
            'context': '\n'.join(parts),
        }

    # ---------------- post apply: rebuild lecture index with backup ----------------
    def _extra_backup_dir(self, change_id: str) -> Path:
        state_dir = getattr(self.runtime, 'state_dir', None) or (self.root / '.shareagent')
        return Path(state_dir) / 'backups' / change_id / 'extra'

    def post_apply(self, change: dict[str, Any], result: dict[str, Any]) -> dict[str, Any]:
        result = dict(result or {})
        if str(change.get('kind') or '') != 'text_files':
            return result
        files = [item for item in (change.get('files') or []) if isinstance(item, dict)]
        paths = [str(item.get('path') or '').replace('\\', '/') for item in files]
        docs_touched = any(path.startswith('app/web/docs/') and path.endswith('.html') for path in paths)
        index_touched = any(path == 'app/web/data/document-index.json' for path in paths)
        count = len(files)
        if not (docs_touched and not index_touched):
            result['message'] = f'已应用 {count} 个文件。'
            return result

        change_id = str(change.get('id') or '')
        index_path = self.root / 'app' / 'web' / 'data' / 'document-index.json'
        backup_dir = self._extra_backup_dir(change_id)
        backup_file = backup_dir / 'document-index.json'
        meta_file = backup_dir / 'document-index.meta.json'
        try:
            backup_dir.mkdir(parents=True, exist_ok=True)
            existed = index_path.is_file()
            if existed:
                atomic_write_bytes(backup_file, index_path.read_bytes())
            elif backup_file.exists():
                backup_file.unlink()
            write_json(meta_file, {'existed': existed, 'path': 'app/web/data/document-index.json'})
        except Exception as exc:
            result['document_index'] = {'rebuilt': False, 'error': f'索引备份失败：{exc}'}
            result['message'] = '已应用修改，讲义索引备份失败。'
            return result

        node = str(os.environ.get('MATERIALSLAB_NODE_PATH') or '').strip() or 'node'
        script = self.root / 'app' / 'scripts' / 'build-search.mjs'
        env = os.environ.copy()
        env.setdefault('PYTHONUTF8', '1')
        creationflags = getattr(subprocess, 'CREATE_NO_WINDOW', 0) if os.name == 'nt' else 0
        try:
            proc = subprocess.run(
                [node, str(script)],
                cwd=str(self.root / 'app'),
                capture_output=True,
                text=True,
                encoding='utf-8',
                errors='replace',
                timeout=30,
                env=env,
                creationflags=creationflags,
            )
        except Exception as exc:
            result['document_index'] = {'rebuilt': False, 'error': f'索引重建启动失败：{exc}'}
            result['message'] = '已应用修改，但讲义索引重建失败。'
            return result
        if proc.returncode != 0:
            lines = (proc.stderr or proc.stdout or '').strip().splitlines()
            message = lines[-1] if lines else f'退出码 {proc.returncode}'
            result['document_index'] = {'rebuilt': False, 'error': message[:500]}
            result['message'] = '已应用修改，但讲义索引重建失败。'
        else:
            result['document_index'] = {'rebuilt': True}
            result['message'] = f'已应用 {count} 个文件，并更新讲义索引。'
        return result

    def undo_change(self, change: dict[str, Any]) -> None:
        change_id = str(change.get('id') or '')
        if not change_id:
            return
        backup_dir = self._extra_backup_dir(change_id)
        meta = read_json(backup_dir / 'document-index.meta.json', None)
        if not isinstance(meta, dict):
            return
        index_path = self.root / 'app' / 'web' / 'data' / 'document-index.json'
        backup_file = backup_dir / 'document-index.json'
        try:
            if bool(meta.get('existed')) and backup_file.is_file():
                atomic_write_bytes(index_path, backup_file.read_bytes())
            elif not bool(meta.get('existed')) and index_path.exists():
                index_path.unlink()
        except OSError:
            pass


def create_plugin(root: str | Path, host: Any = None) -> MaterialsLabPlugin:
    return MaterialsLabPlugin(root, host=host)
