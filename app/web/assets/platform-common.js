
let registryPromise;
let mathQueue = Promise.resolve();

export const element = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export function loadRegistry() {
  if (!registryPromise) registryPromise = fetch(new URL('../data/registry.json', import.meta.url))
    .then(response => {
      if (!response.ok) throw new Error(`模型目录载入失败（HTTP ${response.status}）`);
      return response.json();
    })
    .then(registry => {
      if (!Array.isArray(registry.groups) || !Array.isArray(registry.models) || !Array.isArray(registry.workspaces)) {
        throw new Error('模型目录格式不完整。');
      }
      return registry;
    });
  return registryPromise;
}

export function typesetMath(node) {
  if (!node) return Promise.resolve();
  mathQueue = (window.__materialsMathQueue || mathQueue).catch(() => {}).then(async () => {
    if (!window.MathJax?.typesetPromise && document.readyState !== 'complete') {
      await new Promise(resolve => window.addEventListener('load', resolve, {once: true}));
    }
    const math = window.MathJax;
    if (!math?.typesetPromise || !node.isConnected) return;
    await math.startup?.promise;
    if (!node.isConnected) return;
    math.typesetClear?.([node]);
    await math.typesetPromise([node]);
  }).catch(error => console.warn('公式排版失败', error));
  window.__materialsMathQueue = mathQueue;
  return mathQueue;
}

export function workspaceURL(id, state) {
  const url = new URL('index.html', document.baseURI);
  url.searchParams.set('tool', id);
  if (state && Object.keys(state).length) url.searchParams.set('lab', JSON.stringify(state));
  return url.pathname + url.search;
}

export function modelURL(model) {
  const url = new URL('index.html', document.baseURI);
  url.searchParams.set('model', typeof model === 'string' ? model : model.id);
  return url.pathname + url.search;
}

export function renderNavigation(registry, active, onNavigate) {
  const host = document.getElementById('platform-nav');
  if (!host) return;
  host.replaceChildren();
  const catalogue = element('a', '', '目录');
  catalogue.href = 'index.html';
  if (active === 'catalog') catalogue.setAttribute('aria-current', 'page');
  host.append(catalogue);
  for (const workspace of registry.workspaces.filter(item => item.nav)) {
    const anchor = element('a', '', workspace.navLabel || workspace.title);
    anchor.href = workspace.runtime === 'link' ? workspace.path : workspaceURL(workspace.id);
    if (active === workspace.id) anchor.setAttribute('aria-current', 'page');
    if (onNavigate && workspace.runtime !== 'link') anchor.addEventListener('click', event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      onNavigate(workspace.id);
    });
    host.append(anchor);
  }
}

export function matchesModel(model, query) {
  const words = query.toLocaleLowerCase('zh-CN').trim().split(/\s+/).filter(Boolean);
  const haystack = `${model.id} ${model.name} ${model.en || ''} ${model.summary || ''} ${(model.tags || []).join(' ')}`.toLocaleLowerCase('zh-CN');
  return words.every(word => haystack.includes(word));
}

export function modelSections(registry, group, rows) {
  const visible = new Set(rows.map(item => item.id));
  const indexed = new Map(registry.models.map(item => [item.id, item]));
  const used = new Set();
  const sections = (group?.sections || []).map(section => {
    const models = section.models.filter(id => visible.has(id)).map(id => {
      used.add(id);
      return indexed.get(id);
    });
    return {...section, models};
  }).filter(section => section.models.length);
  const remaining = rows.filter(model => !used.has(model.id));
  if (remaining.length) sections.push({title: sections.length ? '关联模型' : '', models: remaining});
  return sections;
}
