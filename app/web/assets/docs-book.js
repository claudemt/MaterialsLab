import {loadRegistry, modelURL, typesetMath, workspaceURL} from './platform-common.js';

const LECTURES = [
  {id: '01', path: 'docs/01-bonding.html', title: '原子与化学键合'},
  {id: '02', path: 'docs/02-crystallography.html', title: '几何晶体学基础'},
  {id: '03', path: 'docs/03-crystal-structures.html', title: '三维晶体结构与密堆积'},
  {id: '04', path: 'docs/04-diffraction.html', title: '晶体衍射与倒易空间'},
  {id: '05', path: 'docs/05-defects.html', title: '晶体缺陷与位错动力学'},
  {id: '06', path: 'docs/06-thermodynamics.html', title: '热力学和相图'},
  {id: '07', path: 'docs/07-diffusion.html', title: '点缺陷与原子扩散'},
  {id: '08', path: 'docs/08-interfaces.html', title: '界面、晶界与烧结'},
  {id: '09', path: 'docs/09-solidification.html', title: '凝固与结晶'},
  {id: '10', path: 'docs/10-transformations.html', title: '固态相变与热处理'},
  {id: '11', path: 'docs/11-crystal-chemistry.html', title: '晶体化学与电化学'},
  {id: '12', path: 'docs/12-mechanics.html', title: '材料力学与失效'}
];

const book = document.getElementById('docs-book');
const rail = document.getElementById('docs-rail');
const content = document.getElementById('docs-content');
if (book && rail && content) mountBook();

function mountBook() {
  const lectureByPath = new Map(LECTURES.map(lecture => [new URL(lecture.path, document.baseURI).pathname, lecture]));
  const railLinks = new Map();
  const articles = [];
  let modelByPath = new Map();
  let workspaceByPath = new Map();
  const registryReady = loadRegistry().then(registry => {
    modelByPath = new Map(registry.models.map(model => [new URL(model.path, document.baseURI).pathname, model]));
    workspaceByPath = new Map(registry.workspaces.map(workspace => [new URL(workspace.path, document.baseURI).pathname, workspace]));
  }).catch(error => console.warn('模型目录载入失败', error));

  for (const lecture of LECTURES) {
    const link = document.createElement('a');
    link.href = `#lec-${lecture.id}`;
    link.dataset.lecture = lecture.id;
    const num = document.createElement('span'); num.className = 'docs-rail-num'; num.textContent = lecture.id;
    const title = document.createElement('span'); title.className = 'docs-rail-title'; title.textContent = lecture.title;
    link.append(num, title);
    rail.append(link);
    railLinks.set(lecture.id, link);

    const article = document.createElement('article');
    article.className = 'lecture';
    article.id = `lec-${lecture.id}`;
    article.dataset.lecture = lecture.id;
    const head = document.createElement('header'); head.className = 'lecture-head';
    const label = document.createElement('span'); label.className = 'lecture-num'; label.textContent = lecture.id;
    const heading = document.createElement('h1'); heading.id = `lec-${lecture.id}-title`; heading.textContent = lecture.title;
    head.append(label, heading);
    const body = document.createElement('div'); body.className = 'lecture-body doc-body';
    article.append(head, body);
    content.append(article);
    articles.push({lecture, article, body, url: new URL(lecture.path, document.baseURI)});
  }

  function stateFromQuery(query) {
    let state = {};
    for (const [key, raw] of query) {
      if (['tool', 'model', 'series', 'lab'].includes(key)) continue;
      state[key] = raw === 'true' ? true : raw === 'false' ? false : /^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(raw) ? Number(raw) : raw;
    }
    if (query.has('lab')) {
      try {
        const parsed = JSON.parse(query.get('lab'));
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) state = {...state, ...parsed};
      } catch {}
    }
    return state;
  }
  function linkPlan(target) {
    if (target.origin !== location.origin) return null;
    if ([new URL('index.html', document.baseURI).pathname, new URL('.', document.baseURI).pathname].includes(target.pathname)) {
      const query = target.searchParams;
      const common = {state: stateFromQuery(query), series: query.get('series') || '', hash: target.hash};
      if (query.has('tool')) return {kind: 'tool', id: query.get('tool'), ...common};
      if (query.has('model')) return {kind: 'model', id: query.get('model'), ...common};
      return {kind: 'home'};
    }
    const model = modelByPath.get(target.pathname);
    if (model) return {kind: 'model', id: model.id, state: stateFromQuery(target.searchParams), series: target.searchParams.get('series') || '', hash: target.hash};
    const workspace = workspaceByPath.get(target.pathname);
    if (workspace) return {kind: 'tool', id: workspace.id, state: stateFromQuery(target.searchParams), series: target.searchParams.get('series') || '', hash: target.hash};
    return null;
  }
  function planURL(plan) {
    if (plan.kind === 'home') return new URL('index.html', document.baseURI);
    const url = plan.kind === 'model' ? new URL(modelURL(plan.id), document.baseURI) : new URL(workspaceURL(plan.id, plan.state), document.baseURI);
    if (plan.series) url.searchParams.set('series', plan.series);
    if (plan.hash) url.hash = plan.hash;
    return url;
  }
  function hostAPI() {
    try {
      if (window.parent !== window && window.parent.MaterialsLabStudio) return window.parent.MaterialsLabStudio;
    } catch {}
    return null;
  }
  function processDocument(doc, lecture, url) {
    const main = doc.querySelector('main');
    if (!main) throw new Error('讲义为空');
    const prefix = `lec-${lecture.id}-`;
    const fragment = document.createDocumentFragment();
    for (const source of [...main.children]) {
      if (source.matches('script,style,iframe,form,nav.doc-outline,h1')) continue;
      const node = document.importNode(source, true);
      for (const element of [node, ...node.querySelectorAll('*')]) {
        if (element.matches?.('script,style,iframe,form,.doc-outline')) { element.remove(); continue; }
        for (const attribute of [...(element.attributes || [])]) if (/^on/i.test(attribute.name)) element.removeAttribute(attribute.name);
        if (element.id) element.id = prefix + element.id;
        if (element.hasAttribute?.('src')) element.setAttribute('src', new URL(element.getAttribute('src'), url).href);
        if (element.tagName === 'A' && element.hasAttribute('href')) {
          const raw = element.getAttribute('href');
          if (raw.startsWith('#')) {
            element.setAttribute('href', `#${prefix}${decodeURIComponent(raw.slice(1))}`);
            continue;
          }
          let target;
          try { target = new URL(raw, url); } catch { element.removeAttribute('href'); continue; }
          if (target.origin === location.origin) {
            const destination = lectureByPath.get(target.pathname);
            if (destination) {
              const targetId = target.hash ? decodeURIComponent(target.hash.slice(1)) : '';
              element.setAttribute('href', `#lec-${destination.id}${targetId ? `-${targetId}` : ''}`);
              continue;
            }
            const plan = linkPlan(target);
            element.setAttribute('href', plan ? planURL(plan).href : target.href);
            element.addEventListener('click', event => {
              if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
              const host = hostAPI();
              if (!host) return;
              if (plan) {
                event.preventDefault();
                if (plan.kind === 'home') { host.goHome?.({push: true}); return; }
                const state = {...(plan.state || {}), ...(plan.hash ? {hash: plan.hash} : {})};
                const options = plan.series ? {series: plan.series} : undefined;
                if (plan.kind === 'model') host.selectModel?.(plan.id, state, options);
                else host.selectTool?.(plan.id, state, options);
                return;
              }
              if (target.pathname.endsWith('.html') || target.pathname.endsWith('/')) {
                event.preventDefault();
                window.parent.location.href = target.href;
              }
            });
          } else element.setAttribute('href', target.href);
        }
      }
      fragment.append(node);
    }
    return fragment;
  }

  async function loadLecture(entry, index) {
    const response = await fetch(entry.url, {cache: 'no-store'});
    if (!response.ok) throw new Error(`讲义载入失败：HTTP ${response.status}`);
    await registryReady;
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    entry.body.replaceChildren(processDocument(doc, entry.lecture, entry.url));
    await typesetMath(entry.body);
    if (index === 0) applyLocation();
    const hashLecture = /^lec-(\d+)(?:-|$)/.exec(decodeURIComponent(location.hash.replace(/^#/, '')))?.[1];
    if (hashLecture === entry.lecture.id) applyLocation();
  }

  let activeId = '';
  function setActive(id) {
    if (!id || id === activeId) return;
    activeId = id;
    for (const [lectureId, link] of railLinks) {
      if (lectureId === id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  function lectureForTarget(target) {
    if (!target) return '';
    const article = target.closest?.('.lecture') || target;
    const id = article?.dataset?.lecture;
    if (id) return id;
    const match = /^lec-(\d+)/.exec(target.id || '');
    return match ? match[1] : '';
  }
  function scrollToHash(hash, {smooth = false} = {}) {
    const id = decodeURIComponent(String(hash || '').replace(/^#/, ''));
    if (!id) return;
    let target = document.getElementById(id);
    if (!target) {
      const match = /^sec-(\d+)-/.exec(id) || /^sec-(\d+)$/.exec(id);
      if (match) target = document.getElementById(`lec-${match[1]}-${id}`);
    }
    if (!target) return;
    target.scrollIntoView({block: 'start', behavior: smooth && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto'});
    setActive(lectureForTarget(target));
  }
  function applyLocation(hash = location.hash) {
    scrollToHash(hash);
    if (!hash) setActive(articles[0]?.lecture.id || '');
  }

  let scrollFrame = 0;
  function updateActiveFromScroll() {
    scrollFrame = 0;
    const offset = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--toolbar-h')) || 42) + 76;
    let current = articles[0]?.lecture.id || '';
    for (const entry of articles) {
      if (entry.article.getBoundingClientRect().top <= offset) current = entry.lecture.id;
      else break;
    }
    setActive(current);
  }
  window.addEventListener('scroll', () => {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(updateActiveFromScroll);
  }, {passive: true});
  window.addEventListener('resize', () => {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(updateActiveFromScroll);
  }, {passive: true});

  book.addEventListener('click', event => {
    const anchor = event.target.closest?.('a[href^="#lec-"]');
    if (!anchor) return;
    const id = decodeURIComponent(anchor.getAttribute('href').slice(1));
    const target = document.getElementById(id);
    if (!target) return;
    event.preventDefault();
    scrollToHash(`#${id}`);
    history.replaceState(history.state, '', `#${id}`);
  });
  window.addEventListener('hashchange', () => applyLocation());

  articles.forEach((entry, index) => {
    loadLecture(entry, index).catch(error => {
      entry.body.replaceChildren();
      const message = document.createElement('p');
      message.className = 'docs-error';
      message.textContent = error?.message || String(error);
      entry.body.append(message);
    });
  });

  updateActiveFromScroll();
  if (location.hash) applyLocation();
}
