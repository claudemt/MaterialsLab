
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
