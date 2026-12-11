
const query = new URLSearchParams(location.search);
const siteRoot = new URL('../', import.meta.url);
const delay = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

function installProbe() {
  const probe = window.__materialslabBrowserProbe = {
    errors: [], rejections: [], consoleErrors: [], resources: [], contexts: [],
    contextLosses: 0, failedContextRequests: [], loaded: false, started: performance.now()
  };
  const describe = value => {
    try { return value instanceof Error ? value.stack || value.message : typeof value === 'string' ? value : JSON.stringify(value); }
    catch { return String(value); }
  };
  window.addEventListener('error', event => {
    if (event.target !== window && event.target?.tagName) {
      const url = event.target.currentSrc || event.target.src || event.target.href;
      if (url) probe.resources.push({ type: event.target.tagName, url });
    } else probe.errors.push({ message: event.message, filename: event.filename, line: event.lineno, column: event.colno });
  }, true);
  window.addEventListener('unhandledrejection', event => probe.rejections.push(describe(event.reason)));
  window.addEventListener('load', () => { probe.loaded = true; probe.loadedAt = performance.now(); }, { once: true });
  const originalError = console.error;
  console.error = function (...args) { probe.consoleErrors.push(args.map(describe).join(' ')); return originalError.apply(this, args); };
  const originalFetch = window.fetch;
  window.fetch = async function (...args) {
    try {
      const response = await originalFetch.apply(this, args);
      if (!response.ok) probe.resources.push({ type: 'fetch', url: response.url, status: response.status });
      return response;
    } catch (error) { probe.resources.push({ type: 'fetch', url: String(args[0]), error: describe(error) }); throw error; }
  };
  const originalOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.addEventListener('loadend', () => {
      if (this.status >= 400 || this.status === 0 && !String(url).startsWith('data:')) probe.resources.push({ type: 'xhr', url: String(url), status: this.status });
    }, { once: true });
    return originalOpen.call(this, method, url, ...rest);
  };
  const originalContext = HTMLCanvasElement.prototype.getContext;
  const seen = new WeakSet();
  HTMLCanvasElement.prototype.getContext = function (type, ...args) {
    const context = originalContext.call(this, type, ...args);
    if (context && !seen.has(context)) {
      seen.add(context);
      const record = { canvas: this, context, type, draws: 0 };
      probe.contexts.push(record);
      const methods = type === '2d'
        ? ['fill', 'stroke', 'fillRect', 'strokeRect', 'drawImage', 'fillText', 'strokeText', 'putImageData']
        : ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced'];
      for (const name of methods) if (typeof context[name] === 'function') {
        const original = context[name];
        try { context[name] = function (...values) { record.draws++; return original.apply(this, values); }; } catch {}
      }
      this.addEventListener('webglcontextlost', () => { probe.contextLosses++; });
    }
    if (!context && ['webgl', 'webgl2', 'experimental-webgl'].includes(type)) probe.failedContextRequests.push(type);
    return context;
  };
}

function projectURL(value) {
  const url = new URL(value, siteRoot);
  if (url.origin !== location.origin || !url.pathname.startsWith(siteRoot.pathname)) throw new Error('只能检查当前项目的同源页面');
  return url;
}

if (query.get('runner') === '1') {
  document.body.classList.add('runner');
  try {
    const target = projectURL(query.get('target') || 'index.html');
    const response = await fetch(target, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}: ${target.pathname}`);
    let source = await response.text();
    if (!/<head\b[^>]*>/i.test(source)) throw new Error('页面缺少 head，无法在脚本之前安装检查探针');
    const base = `<base href="${target.href.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}">`;
    const probe = `<script>(${installProbe.toString()})();<\/script>`;
    source = source.replace(/<head\b[^>]*>/i, head => head + base + probe);
    history.replaceState({}, '', target.pathname + target.search + target.hash);
    document.open(); document.write(source); document.close();
  } catch (error) {
    document.body.textContent = String(error);
    window.__materialslabBrowserProbe = { loaded: true, errors: [{ message: String(error) }], resources: [], rejections: [], consoleErrors: [], contexts: [], contextLosses: 0 };
  }
} else {
  const $ = id => document.getElementById(id);
  const viewport = [Math.max(320, Math.min(2400, Number(query.get('w')) || 1440)), Math.max(360, Math.min(1600, Number(query.get('h')) || 900))];
  const results = [];
  const environment = { userAgent: navigator.userAgent, devicePixelRatio, viewport, renderers: [] };
  let active = false, cancelled = false, frame = null, planned = 0, state = 'idle', scope = 'all', startedAt = null, finishedAt = null;

  function counts() {
    return results.reduce((sum, result) => { sum[result.status]++; return sum; }, { total: planned, checked: results.length, pass: 0, fail: 0, warn: 0 });
  }
  function report() {
    return { schema: 1, state, scope, startedAt, finishedAt, summary: counts(), environment, results: [...results] };
  }
  function setStatus(value, text) { state = value; $('status').dataset.state = value; $('status').textContent = text; }
  function updateSummary() {
    const value = counts();
    $('summary').textContent = `通过 ${value.pass} · 失败 ${value.fail} · 待复核 ${value.warn} · ${value.checked}/${value.total}`;
  }
  function record(page, status, detail, evidence) {
    const item = { path: page.path, name: page.name, status, detail, evidence };
    results.push(item);
    const row = document.createElement('tr');
    const title = document.createElement('td'), link = document.createElement('a');
    link.href = projectURL(page.path).href; link.target = '_blank'; link.rel = 'noopener'; link.textContent = page.name; title.append(link);
    const result = document.createElement('td'); result.className = status; result.textContent = { pass: '通过', fail: '失败', warn: '待复核' }[status];
    const body = document.createElement('td'); body.textContent = detail;
    if (evidence) {
      const details = document.createElement('details'), summary = document.createElement('summary'), data = document.createElement('pre');
      summary.textContent = '详情'; data.textContent = JSON.stringify(evidence, null, 2); details.append(summary, data); body.append(details);
    }
    row.append(title, result, body); $('results').append(row); $('export').disabled = false; updateSummary();
    window.dispatchEvent(new CustomEvent('materialslab:browser-check', { detail: item }));
  }
  function checkCancellation() { if (cancelled) throw new Error('检查已停止'); }
  async function until(predicate, label, timeout = 15000) {
    const started = performance.now();
    while (performance.now() - started < timeout) {
      checkCancellation();
      try { const value = predicate(); if (value) return value; } catch {}
      await delay(40);
    }
    throw new Error(`等待超时：${label}`);
  }
  function fitPreview() {
    if (!frame) return;
    const scale = Math.min(1, $('preview').clientWidth / viewport[0], 360 / viewport[1]);
    frame.style.transform = `scale(${scale})`; $('preview').style.height = `${Math.ceil(viewport[1] * scale)}px`;
  }
  function closePage() { frame?.remove(); frame = null; }
  async function openPage(page) {
    closePage();
    frame = document.createElement('iframe'); frame.width = viewport[0]; frame.height = viewport[1];
    frame.style.width = `${viewport[0]}px`; frame.style.height = `${viewport[1]}px`; frame.title = page.name;
    const url = new URL('browser.html', import.meta.url);
    url.searchParams.set('runner', '1'); url.searchParams.set('target', projectURL(page.path).href);
    frame.src = url.href; $('preview').replaceChildren(frame); fitPreview();
    const target = await until(() => frame.contentWindow?.__materialslabBrowserProbe?.loaded && frame.contentWindow, page.path);
    if (target.MathJax?.startup?.promise) {
      let finished = false, failure = null;
      target.MathJax.startup.promise.then(() => { finished = true; }, error => { failure = String(error); finished = true; });
      await until(() => finished, 'MathJax', 8000);
      if (failure) throw new Error(`MathJax: ${failure}`);
    }
    await delay(400);
    return target;
  }
  function visibleCanvases(target) {
    return [...target.document.querySelectorAll('canvas')].filter(canvas => {
      const bounds = canvas.getBoundingClientRect(), style = target.getComputedStyle(canvas);
      return canvas.isConnected && bounds.width > 1 && bounds.height > 1 && style.visibility !== 'hidden' && style.display !== 'none';
    });
  }
  async function awaitDrawing(target) {
    const started = performance.now();
    while (performance.now() - started < 3000) {
      checkCancellation();
      if (visibleCanvases(target).every(canvas => target.__materialslabBrowserProbe.contexts.some(item => item.canvas === canvas && item.draws > 0))) return;
      await delay(50);
    }
  }
  function collect(target) {
    const probe = target.__materialslabBrowserProbe, doc = target.document;
    const canvases = visibleCanvases(target).map(canvas => {
      const context = probe.contexts.find(item => item.canvas === canvas);
      return { type: context?.type || 'uninitialized', draws: context?.draws || 0, pixels: [canvas.width, canvas.height], css: [canvas.clientWidth, canvas.clientHeight] };
    });
    for (const record of probe.contexts) if (record.type !== '2d') {
      try {
        const gl = record.context, extension = gl.getExtension('WEBGL_debug_renderer_info');
        const renderer = gl.getParameter(extension ? extension.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
        if (!environment.renderers.includes(renderer)) environment.renderers.push(renderer);
      } catch {}
    }
    return {
      url: target.location.href, title: doc.title, errors: probe.errors, rejections: probe.rejections,
      consoleErrors: probe.consoleErrors, resources: probe.resources, contextLosses: probe.contextLosses,
      failedContextRequests: probe.failedContextRequests || [],
      mathErrors: [...doc.querySelectorAll('mjx-merror,[data-mml-node="merror"]')].map(node => node.textContent),
      canvases, contentLength: doc.body.textContent.trim().length,
      horizontalOverflow: doc.documentElement.scrollWidth > target.innerWidth + 2,
      loadMilliseconds: Math.round((probe.loadedAt || performance.now()) - (probe.started || 0))
    };
  }
  async function pagesFor(selectedScope) {
    const response = await fetch(new URL('data/registry.json', siteRoot), { cache: 'no-store' });
    if (!response.ok) throw new Error(`注册表 HTTP ${response.status}`);
    const registry = await response.json();
    const models = registry.models.map(model => ({ path: model.path, name: `${model.id} · ${model.name}` }));
    const workspaces = registry.workspaces.map(workspace => ({ path: workspace.path, name: workspace.title }));
    const docs = [];
    if (selectedScope === 'all' || selectedScope === 'docs') {
      const response = await fetch(new URL('data/document-index.json', siteRoot), { cache: 'no-store' });
      if (!response.ok) throw new Error(`讲义索引 HTTP ${response.status}`);
      const index = await response.json(), documents = new Map();
      for (const section of index.documents) {
        const path = section.path.split('#')[0];
        if (!documents.has(path)) documents.set(path, { path, name: section.title });
      }
      docs.push(...documents.values());
    }
    let pages = selectedScope === 'models' ? models : selectedScope === 'workspaces' ? workspaces : selectedScope === 'docs' ? docs : [{ path: 'index.html', name: 'MaterialsLab' }, ...workspaces, ...models, ...docs];
    if (query.has('paths')) pages = query.get('paths').split(';').filter(Boolean).map(path => ({ path, name: path }));
    if (query.has('models')) {
      const selected = new Set(query.get('models').split(',').filter(Boolean));
      pages = models.filter(page => selected.has(page.name.split(' · ')[0]));
    }
    const seen = new Set();
    pages = pages.filter(page => { const key = projectURL(page.path).href; if (seen.has(key)) return false; seen.add(key); return true; });
    if (!pages.length) throw new Error('没有可检查的页面');
    return pages;
  }
  async function run(selectedScope = $('scope').value) {
    if (active) return report();
    if (!['all', 'workspaces', 'models', 'docs'].includes(selectedScope)) throw new Error('未知检查范围');
    scope = selectedScope; active = true; cancelled = false; planned = 0; results.length = 0;
    startedAt = new Date().toISOString(); finishedAt = null; environment.renderers.length = 0;
    $('results').replaceChildren(); $('run').disabled = $('scope').disabled = true; $('stop').disabled = false; $('export').disabled = true;
    $('scope').value = scope; setStatus('running', '正在读取页面列表'); updateSummary();
    try {
      const pages = await pagesFor(scope); planned = pages.length;
      $('progress').max = planned; $('progress').value = 0; updateSummary();
      for (let index = 0; index < pages.length; index++) {
        checkCancellation(); const page = pages[index];
        setStatus('running', `${index + 1}/${planned} · ${page.name}`);
        try {
          const target = await openPage(page); await awaitDrawing(target); checkCancellation();
          const data = collect(target);
          const errors = data.errors.length + data.rejections.length + data.consoleErrors.length + data.resources.length + data.mathErrors.length + data.contextLosses;
          const empty = !data.contentLength && !data.canvases.length;
          const warnings = [];
          if (data.canvases.some(canvas => canvas.draws === 0)) warnings.push('可见画布未观测到绘制');
          if (data.horizontalOverflow) warnings.push('页面存在水平溢出');
          record(page, errors || empty ? 'fail' : warnings.length ? 'warn' : 'pass', errors ? `${errors} 项错误` : empty ? '页面为空' : warnings.length ? warnings.join('；') : '脚本、资源与公式通过', data);
        } catch (error) {
          if (cancelled) throw error;
          let evidence = null;
          try { if (frame.contentWindow?.__materialslabBrowserProbe) evidence = collect(frame.contentWindow); } catch {}
          record(page, 'fail', error.message || String(error), evidence);
        }
        $('progress').value = index + 1;
      }
      setStatus('complete', `检查完成 · ${counts().fail ? `${counts().fail} 页失败` : '无执行或资源错误'}`);
    } catch (error) {
      setStatus(cancelled ? 'stopped' : 'failed', cancelled ? '检查已停止' : `检查中断：${error.message}`);
      if (!cancelled) record({ path: 'data/registry.json', name: '检查程序' }, 'fail', error.message || String(error));
    } finally {
      active = false; finishedAt = new Date().toISOString(); $('run').disabled = $('scope').disabled = false; $('stop').disabled = true; updateSummary();
      window.dispatchEvent(new CustomEvent('materialslab:browser-complete', { detail: report() }));
    }
    return report();
  }
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(report(), null, 2)], { type: 'application/json' }));
    const link = document.createElement('a'); link.href = url; link.download = 'materialslab-browser-check.json'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  $('run').addEventListener('click', () => run());
  $('stop').addEventListener('click', () => { cancelled = true; });
  $('export').addEventListener('click', download);
  addEventListener('resize', fitPreview);
  window.MaterialsLabBrowserChecks = Object.freeze({ run, stop: () => { cancelled = true; }, getReport: report });
  if (['all', 'workspaces', 'models', 'docs'].includes(query.get('run'))) run(query.get('run'));
}
