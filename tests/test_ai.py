from __future__ import annotations

import copy
import json
import shutil
import sys
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[1]
if str(REPO) not in sys.path:
    sys.path.insert(0, str(REPO))

from app.ai.plugin import create_plugin  # noqa: E402
from app.ai.server import SidecarApp, build_runtime  # noqa: E402
from app.vendor.shareagent.runtime import Runtime  # noqa: E402


def _registry() -> dict:
    return {
        'schemaVersion': 1,
        'groups': [
            {
                'id': '01',
                'title': '演示分组',
                'en': 'Demo Group',
                'models': ['01-01'],
                'sections': [{'title': '观察', 'models': ['01-01']}],
            }
        ],
        'models': [
            {
                'id': '01-01',
                'chapter': '01',
                'name': '演示模型',
                'en': 'Demo Model',
                'path': 'models/01-demo/Demo.html',
                'doc': 'docs/lecture.html',
                'summary': 'Demo Model 满足 E=mc2。',
                'docSection': '演示模型',
                'docSectionId': 'sec-demo',
                'materialStudy': 'processing',
                'related': [],
                'workspaces': ['work1'],
            }
        ],
        'workspaces': [
            {
                'id': 'work1',
                'title': '演示工作区',
                'path': 'structures.html',
                'module': 'assets/demo.js',
                'css': ['assets/demo.css'],
                'doc': 'docs/lecture.html',
                'sourceModels': ['01-01'],
                'relatedWorkspaces': [],
            }
        ],
    }


def _write(root: Path, rel: str, content: str) -> None:
    target = root / rel
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content, encoding='utf-8')


@pytest.fixture
def project(tmp_path: Path) -> Path:
    root = tmp_path / 'repo'
    _write(root, 'README.md', '# Fixture\n')
    _write(
        root,
        'app/web/models/01-demo/Demo.html',
        '<!doctype html><html><head><title>Demo Model</title>'
        '<script type="module" src="../../assets/demo.js"></script></head>'
        '<body><main><h1>演示模型</h1><h2>观察要点</h2>'
        '<p>Demo Model 满足 E=mc2。</p></main></body></html>',
    )
    _write(
        root,
        'app/web/docs/lecture.html',
        '<!doctype html><html><head><title>演示讲义</title></head><body><main>'
        '<h1>演示讲义</h1><h2 id="sec-demo">演示模型</h2>'
        '<p>Demo Model 满足 E=mc2，Hall–Petch 关系说明晶界强化。</p>'
        '</main></body></html>',
    )
    _write(
        root,
        'app/web/data/document-index.json',
        json.dumps(
            {
                'version': 1,
                'documents': [
                    {
                        'title': '演示讲义',
                        'section': '演示模型',
                        'path': 'docs/lecture.html#sec-demo',
                        'text': 'Demo Model 满足 E=mc2，Hall–Petch 关系说明晶界强化。',
                    }
                ],
            },
            ensure_ascii=False,
        ),
    )
    _write(root, 'app/web/structures.html', '<main>workspace</main>')
    _write(root, 'app/web/assets/demo.js', 'export const demo = 1;\n')
    _write(root, 'app/web/assets/demo.css', 'body{}\n')
    _write(root, 'app/web/data/registry.json', json.dumps(_registry(), ensure_ascii=False, indent=2))
    (root / 'app/scripts').mkdir(parents=True, exist_ok=True)
    shutil.copy2(REPO / 'app/scripts/build-search.mjs', root / 'app/scripts/build-search.mjs')
    _write(
        root,
        'app/ai/project.yaml',
        'api: 1\n'
        'name: fixturelab\n'
        'label: Fixture Lab\n'
        'runtime_dir: .shareagent\n'
        'skills: app/ai/skills\n'
        'ignored_paths:\n'
        '  - app/ai\n',
    )
    return root


@pytest.fixture
def runtime(project: Path):
    plugin = create_plugin(project)
    rt = Runtime(project, plugin=plugin, state_dir=project / '.shareagent')
    plugin.runtime = rt
    return rt


def test_path_safety(project: Path) -> None:
    plugin = create_plugin(project)
    assert plugin.check_read_path('app/web/data/registry.json') == 'app/web/data/registry.json'
    for raw in ['../secret.txt', 'app/ai/plugin.py', 'app/web/deps/three.js', '.shareagent/server.json', '/abs/path', 'C:/x']:
        with pytest.raises(ValueError):
            plugin.check_read_path(raw)
    assert plugin.check_write_path('app/web/models/01-demo/Demo.html') == 'app/web/models/01-demo/Demo.html'
    assert plugin.check_write_path('README.md', 'delete') == 'README.md'
    for raw, action in [
        ('app/ai/plugin.py', 'write'),
        ('app/vendor/shareagent/runtime.py', 'write'),
        ('app/scripts/server.mjs', 'write'),
        ('app/web/deps/mathjax/tex.svg', 'write'),
        ('app/package.json', 'write'),
        ('.gitignore', 'write'),
        ('config/server.json', 'write'),
        ('tools/other.py', 'write'),
        ('docs/usage.md', 'write'),
        ('app/web/models/01-demo/data.json', 'write'),
        ('app/web/assets/icon.png', 'write'),
        ('app/web/data/document-index.json', 'delete'),
        ('app/web/index.html', 'delete'),
        ('app/web/data/registry.json', 'delete'),
        ('../escape.txt', 'write'),
    ]:
        with pytest.raises(ValueError):
            plugin.check_write_path(raw, action)


def test_registry_validation_rejects_inconsistent_changes(runtime: Runtime, project: Path) -> None:
    base = _registry()
    reg_path = 'app/web/data/registry.json'
    html_path = 'app/web/models/01-demo/Extra.html'

    missing = copy.deepcopy(base)
    missing['models'].append({**missing['models'][0], 'id': '01-02', 'path': 'models/01-demo/Missing.html'})
    with pytest.raises(ValueError, match='页面不存在'):
        runtime.propose_change({'files': [{'path': reg_path, 'content': json.dumps(missing, ensure_ascii=False)}]})

    with pytest.raises(ValueError, match='未注册的模型页面'):
        runtime.propose_change({'files': [{'path': html_path, 'content': '<main>extra</main>'}]})

    uncovered = copy.deepcopy(base)
    uncovered['models'].append({**uncovered['models'][0], 'id': '01-02', 'path': 'models/01-demo/Extra.html'})
    with pytest.raises(ValueError, match='未归入任何分组'):
        runtime.propose_change(
            {
                'files': [
                    {'path': html_path, 'content': '<main>extra</main>'},
                    {'path': reg_path, 'content': json.dumps(uncovered, ensure_ascii=False)},
                ]
            }
        )

    duplicate = copy.deepcopy(base)
    duplicate['models'].append({**duplicate['models'][0], 'path': 'models/01-demo/Other.html'})
    with pytest.raises(ValueError, match='模型 id 重复'):
        runtime.propose_change({'files': [{'path': reg_path, 'content': json.dumps(duplicate, ensure_ascii=False)}]})

    related = copy.deepcopy(base)
    related['models'][0]['related'] = ['99-99']
    with pytest.raises(ValueError, match='未知关联模型'):
        runtime.propose_change({'files': [{'path': reg_path, 'content': json.dumps(related, ensure_ascii=False)}]})

    study = copy.deepcopy(base)
    study['models'][0]['materialStudy'] = 'unknown'
    with pytest.raises(ValueError, match='materialStudy'):
        runtime.propose_change({'files': [{'path': reg_path, 'content': json.dumps(study, ensure_ascii=False)}]})

    module = copy.deepcopy(base)
    module['workspaces'][0]['module'] = 'assets/missing.js'
    with pytest.raises(ValueError, match='模块不存在'):
        runtime.propose_change({'files': [{'path': reg_path, 'content': json.dumps(module, ensure_ascii=False)}]})

    linked = copy.deepcopy(base)
    linked['workspaces'][0]['relatedWorkspaces'] = [{'route': {'type': 'tool', 'id': 'missing'}}]
    with pytest.raises(ValueError, match='关联工作区不存在'):
        runtime.propose_change({'files': [{'path': reg_path, 'content': json.dumps(linked, ensure_ascii=False)}]})

    with pytest.raises(ValueError, match='不允许删除核心文件'):
        runtime.propose_change({'delete': [reg_path]})


def test_tools_workflows_and_context(runtime: Runtime) -> None:
    info = runtime.call_tool('lab.info', {})
    assert info['counts'] == {'models': 1, 'groups': 1, 'workspaces': 1, 'lectures': 1, 'sections': 1}
    assert info['lectures'][0]['path'] == 'docs/lecture.html'

    results = runtime.call_tool('docs.search', {'query': 'hall-petch', 'limit': 5})['results']
    assert len(results) == 1
    assert results[0]['path'] == 'docs/lecture.html#sec-demo'
    assert 'Hall–Petch' in results[0]['excerpt']
    assert runtime.call_tool('docs.search', {'query': '演示 不存在'})['results'] == []

    section = runtime.call_tool('docs.read', {'path': 'docs/lecture.html#sec-demo'})
    assert section['section'] == '演示模型'
    assert 'Hall–Petch' in section['text']
    whole = runtime.call_tool('docs.read', {'path': 'docs/lecture.html'})
    assert whole['sections'][0]['path'] == 'docs/lecture.html#sec-demo'
    assert 'Fixture' in runtime.call_tool('docs.read', {'path': 'README.md'})['text']
    with pytest.raises(ValueError):
        runtime.call_tool('docs.read', {'path': 'docs/usage.md'})
    with pytest.raises(ValueError, match='讲义章节不存在'):
        runtime.call_tool('docs.read', {'path': 'docs/lecture.html#missing'})
    with pytest.raises(ValueError):
        runtime.call_tool('docs.read', {'path': 'docs/../../app/web/data/registry.json'})

    model = runtime.call_tool('model.info', {'id': '01-01'})
    assert model['model']['name'] == '演示模型'
    assert model['group'] == {'id': '01', 'title': '演示分组'}
    assert model['workspaces'] == [{'id': 'work1', 'title': '演示工作区'}]
    assert model['lecture_section']['path'] == 'docs/lecture.html#sec-demo'
    assert '观察要点' in model['page']['headings']
    assert runtime.call_tool('model.info', {'id': 'Demo Model'})['model']['id'] == '01-01'
    with pytest.raises(ValueError, match='未找到模型'):
        runtime.call_tool('model.info', {'id': 'none'})

    tools = {item['name']: item for item in runtime.tool_definitions()}
    for name in ['lab.info', 'docs.search', 'docs.read', 'model.info']:
        assert name in tools
        assert tools[name]['annotations']['readOnlyHint'] is True
        assert 'handler' not in tools[name]
    assert tools['changes.propose']['annotations']['readOnlyHint'] is False

    workflows = {item['id']: item for item in runtime.list_workflows()}
    assert set(workflows) == {'qa', 'model-dev'}
    assert workflows['qa']['skill'] == 'science-qa'
    assert workflows['model-dev']['skill'] == 'model-dev'
    assert workflows['qa']['inputSchema']['required'] == ['question']
    assert workflows['model-dev']['prompt_template'].startswith('请按「新增模型」技能流程处理')

    prepared = runtime.plugin.prepare_run(
        {'id': 'run'},
        'question',
        {'route': {'type': 'model', 'id': '01-01'}, 'state': 'x' * 1200, 'ui': {'reading': True}},
        [],
    )
    assert '当前模型：01-01 演示模型' in prepared['context']
    assert '前端上下文' in prepared['context']
    assert len(prepared['context']) < 3000


def _mcp(runtime: Runtime, payload: dict, token: str | None = None) -> dict:
    headers = {'authorization': f'Bearer {runtime.token if token is None else token}'}
    return runtime.handle_mcp_http(payload, headers)


def test_mcp_and_change_apply_undo_rebuilds_index(runtime: Runtime, project: Path) -> None:
    init = _mcp(runtime, {'jsonrpc': '2.0', 'id': 1, 'method': 'initialize', 'params': {'protocolVersion': '2025-03-26'}})
    assert init['result']['protocolVersion'] == '2025-03-26'
    listed = _mcp(runtime, {'jsonrpc': '2.0', 'id': 2, 'method': 'tools/list'})
    names = {item['name'] for item in listed['result']['tools']}
    assert {'lab.info', 'docs.search', 'docs.read', 'model.info', 'changes.propose'}.issubset(names)
    called = _mcp(runtime, {
        'jsonrpc': '2.0', 'id': 3, 'method': 'tools/call',
        'params': {'name': 'lab.info', 'arguments': {}},
    })
    assert called['result']['isError'] is False
    assert called['result']['structuredContent']['counts']['models'] == 1

    invalid = _mcp(runtime, {
        'jsonrpc': '2.0', 'id': 4, 'method': 'tools/call',
        'params': {'name': 'changes.propose', 'arguments': {'files': [{'path': 'app/ai/plugin.py', 'content': 'x'}]}},
    })
    assert invalid['result']['isError'] is True
    with pytest.raises(PermissionError):
        _mcp(runtime, {'jsonrpc': '2.0', 'id': 5, 'method': 'ping'}, token='wrong')

    doc_path = project / 'app/web/docs/lecture.html'
    index_path = project / 'app/web/data/document-index.json'
    old_doc = doc_path.read_bytes()
    old_index = index_path.read_bytes()
    updated = old_doc.decode('utf-8').replace(
        '</main>',
        '<h2 id="sec-new">新增章节</h2><p>新的术语 Scheil 偏析与退火。</p></main>',
    )
    change = runtime.call_tool('changes.propose', {
        'title': '更新讲义',
        'summary': '补一节',
        'files': [{'path': 'app/web/docs/lecture.html', 'content': updated, 'reason': '新增章节'}],
    }, {'run_id': 'run-1'})
    assert change['status'] == 'proposed'
    assert change['files'][0]['path'] == 'app/web/docs/lecture.html'

    applied = runtime.handle_api('POST', f"/api/ai/changes/{change['id']}/apply", body={})
    assert applied['ok'] is True
    assert '更新讲义索引' in applied['message']
    assert applied['result']['document_index'] == {'rebuilt': True}
    assert doc_path.read_text(encoding='utf-8') == updated
    rebuilt = json.loads(index_path.read_text(encoding='utf-8'))
    paths = {item['path']: item for item in rebuilt['documents']}
    assert 'docs/lecture.html#sec-new' in paths
    assert 'Scheil' in paths['docs/lecture.html#sec-new']['text']
    assert runtime.undo_state()['available'] is True
    backup = project / '.shareagent' / 'backups' / change['id'] / 'extra' / 'document-index.json'
    assert backup.is_file()
    assert backup.read_bytes() == old_index

    undone = runtime.handle_api('POST', '/api/ai/undo', body={})
    assert undone['ok'] is True
    assert 'app/web/docs/lecture.html' in undone['restored']
    assert doc_path.read_bytes() == old_doc
    assert index_path.read_bytes() == old_index
    assert runtime.undo_state()['available'] is False


def test_sidecar_auth_and_routing(runtime: Runtime) -> None:
    sidecar = SidecarApp(runtime, 'internal-secret')
    assert sidecar.process('GET', '/api/ai/status')[0] == 403
    assert sidecar.process('GET', '/api/ai/status', headers={'x-materiallab-ai-internal': 'wrong'})[0] == 403
    assert sidecar.process('OPTIONS', '/api/ai/status', headers={'x-materiallab-ai-internal': 'internal-secret'}) == (204, None)
    status, payload = sidecar.process('GET', '/api/ai/status', headers={'x-materiallab-ai-internal': 'internal-secret'})
    assert status == 200
    assert payload['ok'] is True
    assert payload['project']['id'] == 'materialslab'
    assert {item['id'] for item in payload['workflows']} == {'qa', 'model-dev'}
    assert sidecar.process('GET', '/unknown', headers={'x-materiallab-ai-internal': 'internal-secret'})[0] == 404
    assert sidecar.process(
        'GET', '/api/ai/status', body=b'{bad', headers={'x-materiallab-ai-internal': 'internal-secret'}
    )[0] == 400

    internal = {'x-materiallab-ai-internal': 'internal-secret'}
    init_body = json.dumps({'jsonrpc': '2.0', 'id': 1, 'method': 'initialize', 'params': {}}).encode('utf-8')
    assert sidecar.process('POST', '/api/ai/mcp', init_body, internal)[0] == 403
    status, init = sidecar.process(
        'POST', '/api/ai/mcp', init_body, {**internal, 'authorization': f'Bearer {runtime.token}'}
    )
    assert status == 200
    assert init['result']['serverInfo']['name'] == 'shareagent'
    assert sidecar.process('GET', '/api/ai/mcp', b'', {**internal, 'authorization': f'Bearer {runtime.token}'})[0] == 405


def test_repository_contract() -> None:
    runtime = build_runtime(REPO)
    assert runtime.plugin.runtime is runtime
    assert {item.name for item in runtime.skills()} == {'science-qa', 'model-dev'}
    runtime.plugin.validate_change({'kind': 'text_files', 'files': []})
    info = runtime.call_tool('lab.info', {})
    assert info['counts'] == {
        'models': 123,
        'groups': 12,
        'workspaces': 41,
        'lectures': 12,
        'sections': 220,
    }
    for query in ['Hall–Petch', '晶界', 'Cahn', 'Scheil', 'Debye', 'Nernst', '氧空位', '单相退火']:
        results = runtime.call_tool('docs.search', {'query': query, 'limit': 3})['results']
        assert results, query
        assert results[0]['path'].startswith('docs/'), query
        assert results[0]['excerpt'], query
    model = runtime.call_tool('model.info', {'id': '01-01'})
    assert model['model']['name'] == '波尔原子模型'
    assert model['lecture_section']['path'].startswith('docs/')
    assert model['page']['scripts']
    read = runtime.call_tool('docs.read', {'path': 'docs/01-bonding.html', 'anchor': 'sec-models', 'max_chars': 800})
    assert read['section'] == '各模型观察要点'
    assert '波尔原子模型' in read['text']
    usage = runtime.call_tool('docs.read', {'path': 'guide.html', 'max_chars': 800})
    assert usage['path'] == 'app/web/guide.html'
    usage_text = usage.get('text') or ' '.join(item.get('text', '') for item in usage.get('sections', []))
    assert 'MaterialsLab' in usage_text or '模型' in usage_text
    assert {item['id'] for item in runtime.list_workflows()} == {'qa', 'model-dev'}
