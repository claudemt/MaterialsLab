import {loadRegistry} from './platform-common.js';
import {MODEL_LABELS} from './workspace-catalog.js';
import {PANELS, PANEL_BY_ID, PANEL_BY_WORKSPACE, panelForModel, panelsForChapter, panelCue} from './panel-registry.js';

export {PANELS, panelForModel, panelsForChapter, panelCue};

const TILE_STYLE = `
html.ml-panel-tile-doc #loading { pointer-events: none !important; }
html.ml-panel-tile-doc :is(#hint, .hint-overlay) { display: none !important; }
html.ml-panel-tile-doc .ml-experiment-strip { flex: 0 0 60px !important; min-height: 60px !important; gap: 10px !important; padding: 6px 12px !important; justify-content: flex-start !important; }
html.ml-panel-tile-doc .ml-context-controls { gap: 14px !important; justify-content: flex-start !important; max-width: 100% !important; }
html.ml-panel-tile-doc .ml-context-range { flex: 1 1 90px !important; min-width: 72px !important; max-width: 190px !important; }
html.ml-panel-tile-doc .ml-context-range-head { font-size: 13px !important; line-height: 17px !important; gap: 6px !important; }
html.ml-panel-tile-doc .ml-context-range label { color: var(--muted) !important; }
html.ml-panel-tile-doc .ml-context-range output { font-size: 13px !important; }
html.ml-panel-tile-doc .ml-context-range input[type=range] { height: 26px !important; min-height: 26px !important; }
html.ml-panel-tile-doc .ml-context-actions { flex: 0 1 150px !important; min-width: 72px !important; max-width: 170px !important; }
html.ml-panel-tile-doc .ml-context-actions > summary,
html.ml-panel-tile-doc .ml-context-select { height: 34px !important; min-height: 34px !important; padding: 5px 9px !important; font-size: 13px !important; line-height: 1.25 !important; gap: 8px !important; }
html.ml-panel-tile-doc .ml-context-select { flex: 0 1 150px !important; }
html.ml-panel-tile-doc .ml-context-actions.ml-single-action { flex: 0 1 112px !important; }
html.ml-panel-tile-doc .ml-context-menu { bottom: calc(100% + 8px) !important; max-height: min(300px, 55vh) !important; padding: 5px !important; }
html.ml-panel-tile-doc .ml-context-menu button { min-height: 34px !important; padding: 7px 9px !important; font-size: 13px !important; }
html.ml-panel-tile-doc .ml-context-reading { gap: 6px !important; }
html.ml-panel-tile-doc .ml-context-reading-label { font-size: 13px !important; }
html.ml-panel-tile-doc .ml-context-reading strong { font-size: 13.5px !important; }
html.ml-panel-tile-doc .ml-compact-inspector-toggle { flex: 0 0 36px !important; width: 36px !important; height: 36px !important; min-height: 36px !important; font-size: 22px !important; }
@media (min-width: 400px) and (max-width: 760px) and (max-height: 520px) {
  html.ml-panel-tile-doc .ml-linked-stage { grid-template-columns: minmax(0,1fr) minmax(145px,42%) !important; grid-template-rows: minmax(0,1fr) !important; }
  html.ml-panel-tile-doc .band-experiment .ml-linked-stage { grid-template-columns: minmax(0,1.3fr) minmax(160px,1fr) !important; }
  html.ml-panel-tile-doc .ml-linked-heading { inset: 8px 10px auto !important; font-size: 13px !important; gap: 5px !important; }
  html.ml-panel-tile-doc .orbital-experiment .ml-linked-main > .ml-linked-heading { right: 52px !important; }
  html.ml-panel-tile-doc .ml-linked-heading select,
  html.ml-panel-tile-doc .ml-linked-heading button { min-height: 28px !important; padding: 3px 7px !important; font-size: 12.5px !important; border-radius: 5px !important; }
  html.ml-panel-tile-doc .ml-linked-legend { gap: 7px !important; font-size: 12px !important; }
  html.ml-panel-tile-doc .ml-linked-readout { left: 10px !important; right: 10px !important; bottom: 7px !important; gap: 6px !important; font-size: 12px !important; line-height: 1.35 !important; }
  html.ml-panel-tile-doc .ml-linked-readout strong { font-size: 13px !important; }
  html.ml-panel-tile-doc .orbital-experiment .orbital-nodes { font-size: 11.5px !important; gap: 6px !important; }
  html.ml-panel-tile-doc .orbital-experiment .ml-orbital-reference { left: 10px !important; bottom: 26px !important; font-size: 11.5px !important; }
  html.ml-panel-tile-doc .ml-linked-slice-control { left: 10px !important; right: 10px !important; bottom: 7px !important; gap: 5px !important; font-size: 11.5px !important; }
  html.ml-panel-tile-doc .ml-linked-slice-control label { min-width: 58px !important; }
  html.ml-panel-tile-doc .ml-linked-view { right: 8px !important; top: 8px !important; }
  html.ml-panel-tile-doc .ml-linked-view button { width: 28px !important; height: 28px !important; min-height: 28px !important; font-size: 15px !important; }
}
html.ml-panel-tile-doc .ml-compact-root > .ml-compact-inspector { top: 8px !important; left: auto !important; right: 8px !important; bottom: 68px !important; width: min(340px, calc(100% - 16px)) !important; max-height: none !important; height: auto !important; border-radius: 8px !important; }
html.ml-panel-tile-doc .ml-compact-inspector-head { flex-basis: 42px !important; padding: 0 8px !important; }
html.ml-panel-tile-doc .ml-compact-section-select { min-height: 32px !important; min-width: 84px !important; font-size: 14px !important; }
html.ml-panel-tile-doc .ml-compact-tab,
html.ml-panel-tile-doc .ml-compact-close { min-height: 32px !important; padding: 5px 9px !important; font-size: 13.5px !important; }
html.ml-panel-tile-doc .ml-compact-close { min-width: 34px !important; padding: 2px 8px !important; font-size: 20px !important; }
html.ml-panel-tile-doc .ml-compact-pane { padding: 10px !important; gap: 10px !important; }
html.ml-panel-tile-doc .ml-compact-pane :is(.status-value,.stage-name) { font-size: 16px !important; }
html.ml-panel-tile-doc .ml-compact-pane :is(.status-desc,.goal,.teach,.hint,.note) { font-size: 13.5px !important; line-height: 1.6 !important; }
html.ml-panel-tile-doc .ml-compact-view-tabs { position: relative !important; top: auto !important; left: auto !important; flex: 0 0 auto !important; align-self: flex-start !important; margin: 8px 10px 0 !important; padding: 2px !important; gap: 2px !important; max-width: calc(100% - 20px) !important; overflow-x: auto !important; scrollbar-width: none !important; }
html.ml-panel-tile-doc .ml-compact-view-tabs::-webkit-scrollbar { display: none; }
html.ml-panel-tile-doc .ml-compact-view-tabs .ml-compact-tab { min-height: 30px !important; padding: 4px 9px !important; font-size: 13px !important; }
@media (max-width: 760px) {
  html.ml-panel-tile-doc .ml-context-reading { position: static !important; max-width: 150px !important; padding: 0 !important; border: 0 !important; background: transparent !important; box-shadow: none !important; justify-content: flex-end !important; }
  html.ml-panel-tile-doc .ml-experiment-strip:has(.ml-context-controls:not(:empty)) .ml-context-reading { display: none !important; }
}
@media (max-width: 560px) {
  html.ml-panel-tile-doc .ml-experiment-strip { padding-inline: 8px !important; gap: 8px !important; }
  html.ml-panel-tile-doc .ml-context-controls { gap: 8px !important; }
  html.ml-panel-tile-doc .ml-context-actions > summary,
  html.ml-panel-tile-doc .ml-context-select { padding-inline: 7px !important; font-size: 12.5px !important; }
}
html.ml-panel-raw-doc,
html.ml-panel-raw-doc body { height: auto !important; min-height: 100% !important; overflow: auto !important; }
html.ml-panel-raw-doc #loading { display: none !important; }
html.ml-panel-raw-doc #site-bar,
html.ml-panel-raw-doc header.site-bar { display: none !important; }
`;

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

export async function mountPanel(container, {embedded = false, state = {}, onStateChange} = {}) {
  const search = new URL(location.href).searchParams;
  const panel = PANEL_BY_WORKSPACE.get(container.dataset.workspace)
    || PANEL_BY_ID.get(container.dataset.panel || search.get('panel') || '');
  if (!panel) throw new Error('未找到面板');
  const registry = await loadRegistry();
  const modelByID = new Map(registry.models.map(model => [model.id, model]));
  const entries = panel.models.map(id => {
    const model = modelByID.get(id);
    if (!model) throw new Error(`面板引用了未知模型：${id}`);
    return {
      id,
      label: MODEL_LABELS[id] || model.name || id,
      path: model.path
    };
  });
  if (!entries.length) throw new Error('面板没有子图');

  const mobileQuery = window.matchMedia('(max-width: 900px)');
  let activeIndex = Math.max(0, Math.min(entries.length - 1, Number(state?.active ?? state?.modelIndex ?? 0) || 0));
  if (typeof state?.model === 'string') {
    const found = entries.findIndex(entry => entry.id === state.model);
    if (found >= 0) activeIndex = found;
  }
  let paused = false;
  let disposed = false;

  const root = node('section', 'ml-panel');
  root.dataset.panel = panel.id;
  root.dataset.count = String(entries.length);
  root.setAttribute('aria-label', panel.title);

  const tabs = node('div', 'ml-panel-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', '子图');

  const grid = node('div', 'ml-panel-grid');
  root.append(tabs, grid);

  const tiles = [];
  const frames = [];
  const tabButtons = [];
  const loadQueue = [];
  const queued = new Set();
  let pumping = false;
  let resizeFrameId = 0;

  function snapshot() {
    return {panel: panel.id, active: activeIndex, model: entries[activeIndex].id};
  }
  function emit() {
    if (disposed) return;
    onStateChange?.(snapshot());
  }
  function isMobile() {
    return mobileQuery.matches;
  }
  function visibleSet() {
    if (isMobile()) return new Set([activeIndex]);
    return new Set(entries.map((_, index) => index));
  }
  function tileVisible(index) {
    return visibleSet().has(index);
  }
  function frameURL(entry) {
    const url = new URL('../' + entry.path, import.meta.url);
    url.searchParams.set('studio', '1');
    return url.href;
  }
  function standaloneModelURL(entry) {
    const url = new URL('../index.html', import.meta.url);
    url.searchParams.set('model', entry.id);
    return url.href;
  }
  function resizeFrame(index) {
    const frame = frames[index];
    if (!frame?.contentWindow || disposed) return;
    try {
      const win = frame.contentWindow;
      win.requestAnimationFrame(() => {
        if (disposed || frames[index] !== frame) return;
        try { win.dispatchEvent(new win.Event('resize')); } catch {}
        try { win.__msRequestSceneRender?.(); } catch {}
      });
    } catch {}
  }
  function scheduleResize() {
    if (resizeFrameId || disposed) return;
    resizeFrameId = requestAnimationFrame(() => {
      resizeFrameId = 0;
      for (const index of visibleSet()) resizeFrame(index);
    });
  }
  function setRunning(index, running) {
    const frame = frames[index];
    if (!frame?.contentWindow) return;
    const want = running && !paused;
    if (frame.dataset.running === String(want)) return;
    frame.dataset.running = String(want);
    try {
      const win = frame.contentWindow;
      if (want) {
        win.MaterialsLabExperiment?.resume?.();
        win.__mlRenderLoop?.resume?.();
        win.dispatchEvent(new win.CustomEvent('ml:resume'));
        resizeFrame(index);
      } else {
        win.MaterialsLabExperiment?.pause?.();
        win.__mlRenderLoop?.pause?.();
        win.dispatchEvent(new win.CustomEvent('ml:pause'));
      }
    } catch {}
  }
  function applyTileDocument(index) {
    const frame = frames[index];
    const tile = tiles[index];
    if (!frame || !tile || disposed) return;
    let doc, win;
    try { doc = frame.contentDocument; win = frame.contentWindow; } catch { return; }
    if (!doc?.documentElement || !win) return;
    if (!win.location.href || win.location.href === 'about:blank') return;
    doc.documentElement.classList.add('ml-panel-tile-doc');
    let style = doc.getElementById('ml-panel-embed-style');
    if (!style) {
      style = doc.createElement('style');
      style.id = 'ml-panel-embed-style';
      style.textContent = TILE_STYLE;
      (doc.head || doc.documentElement).appendChild(style);
    }
    const compact = Boolean(win.MaterialsLabCompact);
    if (!compact) doc.documentElement.classList.add('ml-panel-raw-doc');
    frame.dataset.compact = String(compact);
    tile.classList.add('is-ready');
    resizeFrame(index);
    setRunning(index, tileVisible(index));
  }
  function ensureFrame(index) {
    if (frames[index] || disposed) return frames[index];
    const entry = entries[index];
    const tile = tiles[index];
    const body = tile.body;
    const frame = document.createElement('iframe');
    frame.className = 'ml-panel-frame';
    frame.title = entry.label;
    frame.loading = 'lazy';
    frame.allow = 'fullscreen';
    frame.dataset.model = entry.id;
    frame.addEventListener('load', () => {
      if (disposed) return;
      try {
        const href = frame.contentWindow?.location?.href;
        if (!href || href === 'about:blank') return;
      } catch { return; }
      let win = null;
      try { win = frame.contentWindow; } catch {}
      const ready = win?.MLCompactReady;
      if (ready && typeof ready.then === 'function') {
        Promise.resolve(ready).catch(() => {}).then(() => { if (!disposed) applyTileDocument(index); });
      } else {
        applyTileDocument(index);
      }
    });
    frame.addEventListener('error', () => {
      if (disposed) return;
      tile.classList.add('is-error');
      if (tile.skeleton) tile.skeleton.textContent = '载入失败';
    });
    frames[index] = frame;
    frame.src = frameURL(entry);
    body.append(frame);
    return frame;
  }
  function pumpQueue() {
    if (pumping || !loadQueue.length || disposed) return;
    pumping = true;
    const index = loadQueue.shift();
    queued.delete(index);
    if (tileVisible(index)) ensureFrame(index);
    setTimeout(() => { pumping = false; pumpQueue(); }, 80);
  }
  function requestFrame(index) {
    if (frames[index] || queued.has(index) || disposed) return;
    queued.add(index);
    loadQueue.push(index);
    pumpQueue();
  }
  function syncView({emitState = false} = {}) {
    const visible = visibleSet();
    root.dataset.mobile = String(isMobile());
    tiles.forEach((tile, index) => {
      const active = index === activeIndex;
      const show = visible.has(index);
      tile.classList.toggle('is-active', active);
      tile.classList.toggle('is-hidden', !show);
      tile.hidden = !show;
      tile.inert = !show;
      tile.body?.setAttribute('aria-hidden', String(!show));
      if (index < tabButtons.length) {
        const tab = tabButtons[index];
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
      }
      if (show) tile.removeAttribute('aria-hidden');
    });
    if (visible.has(activeIndex)) ensureFrame(activeIndex);
    for (const index of visible) if (index !== activeIndex) requestFrame(index);
    frames.forEach((frame, index) => { if (frame) setRunning(index, visible.has(index)); });
    scheduleResize();
    if (emitState) emit();
  }
  function selectActive(index, {emitState = true} = {}) {
    const next = Math.max(0, Math.min(entries.length - 1, Number(index) || 0));
    activeIndex = next;
    syncView({emitState});
    const tab = tabButtons[activeIndex];
    if (tab && isMobile()) tab.scrollIntoView({block: 'nearest', inline: 'nearest'});
  }

  entries.forEach((entry, index) => {
    const tile = node('section', 'ml-panel-tile');
    tile.dataset.index = String(index);
    tile.setAttribute('aria-label', entry.label);
    tile.id = `ml-panel-tile-${panel.id}-${index}`;

    const tileHead = node('header', 'ml-panel-tile-head');
    const openLink = node('a', 'ml-panel-name', entry.label);
    openLink.href = standaloneModelURL(entry);
    tileHead.append(openLink);

    const body = node('div', 'ml-panel-tile-body');
    const skeleton = node('div', 'ml-panel-skeleton');
    skeleton.setAttribute('aria-hidden', 'true');
    skeleton.append(node('span', 'ml-panel-spinner'));
    body.append(skeleton);
    tile.append(tileHead, body);
    tile.body = body;
    tile.skeleton = skeleton;
    tile.label = entry.label;
    tiles.push(tile);
    grid.append(tile);

    const tab = node('button', 'ml-panel-tab');
    tab.type = 'button';
    tab.id = `ml-panel-tab-${panel.id}-${index}`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', tile.id);
    tab.setAttribute('aria-label', entry.label);
    tab.append(node('span', 'ml-panel-tab-label', entry.label));
    tab.addEventListener('click', () => selectActive(index));
    tab.addEventListener('keydown', event => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Home' && event.key !== 'End') return;
      event.preventDefault();
      let target = activeIndex;
      if (event.key === 'ArrowRight') target = (activeIndex + 1) % entries.length;
      else if (event.key === 'ArrowLeft') target = (activeIndex - 1 + entries.length) % entries.length;
      else if (event.key === 'Home') target = 0;
      else target = entries.length - 1;
      selectActive(target);
      tabButtons[target]?.focus();
    });
    tabButtons.push(tab);
    tabs.append(tab);
    tile.setAttribute('role', 'tabpanel');
    tile.setAttribute('aria-labelledby', tab.id);
  });

  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(scheduleResize) : null;
  resizeObserver?.observe(grid);
  window.addEventListener('resize', scheduleResize);
  const onModeChange = () => {
    if (disposed) return;
    syncView();
  };
  if (typeof mobileQuery.addEventListener === 'function') mobileQuery.addEventListener('change', onModeChange);
  else if (typeof mobileQuery.addListener === 'function') mobileQuery.addListener(onModeChange);

  container.replaceChildren(root);
  root.dataset.panel = panel.id;
  root.dataset.count = String(entries.length);
  syncView();

  const api = {
    getState: snapshot,
    setParameters(parameters) {
      const value = parameters?.workspaceState && typeof parameters.workspaceState === 'object' ? parameters.workspaceState : parameters;
      if (!value || typeof value !== 'object') return snapshot();
      let changed = false;
      if (typeof value.model === 'string') {
        const found = entries.findIndex(entry => entry.id === value.model);
        if (found >= 0 && found !== activeIndex) { activeIndex = found; changed = true; }
      }
      if (Number.isInteger(value.active) && value.active >= 0 && value.active < entries.length && value.active !== activeIndex) {
        activeIndex = value.active; changed = true;
      }
      if (changed) syncView({emitState: true});
      return snapshot();
    },
    resize: scheduleResize,
    pause() {
      if (paused || disposed) return;
      paused = true;
      frames.forEach((frame, index) => { if (frame) setRunning(index, false); });
    },
    resume() {
      if (!paused || disposed) return;
      paused = false;
      syncView();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (resizeFrameId) cancelAnimationFrame(resizeFrameId);
      resizeFrameId = 0;
      resizeObserver?.disconnect();
      window.removeEventListener('resize', scheduleResize);
      if (typeof mobileQuery.removeEventListener === 'function') mobileQuery.removeEventListener('change', onModeChange);
      else if (typeof mobileQuery.removeListener === 'function') mobileQuery.removeListener(onModeChange);
      frames.forEach(frame => {
        if (!frame) return;
        try {
          const win = frame.contentWindow;
          win?.MaterialsLabExperiment?.dispose?.();
          win?.__mlRenderLoop?.dispose?.();
        } catch {}
        try { frame.src = 'about:blank'; } catch {}
        frame.remove();
      });
      frames.length = 0;
      root.remove();
    }
  };
  return api;
}
