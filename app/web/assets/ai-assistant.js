const ASSET_BASE = '/vendor/shareagent';
const STYLE_ID = 'materialslab-shareagent-style';
const SCRIPT_ID = 'materialslab-shareagent-script';
const REOPEN_KEY = 'materialslab:ai:reopen';
const PARAM_KEYS = [
  'structure', 'repeat', 'radius', 'radiusFactor', 'a', 'aNm', 'cOverA', 'u', 'wavelength',
  'h', 'k', 'l', 'order', 'contrast', 'rotation', 'view', 'projection', 'mode', 'selected',
  'probeRadius', 'temperature', 'time', 'fraction', 'presentation', 'boundary', 'guestRatio',
  'stackLayer', 'analysis', 'planeFamily', 'siteKind', 'siteIndex', 'siteLocal', 'partialCount'
];

let loadPromise = null;
let panel = null;
let panelPromise = null;
let opening = false;

function syncTrigger(open) {
  const trigger = document.getElementById('studio-ai-toggle');
  if (trigger) trigger.setAttribute('aria-pressed', open ? 'true' : 'false');
}

function ensureLink(id, href) {
  return new Promise(resolve => {
    const existing = document.getElementById(id);
    if (existing) {
      resolve(existing);
      return;
    }
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = () => resolve(link);
    link.onerror = () => resolve(null);
    (document.head || document.documentElement).appendChild(link);
  });
}

function ensureScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(SCRIPT_ID);
    if (existing && window.ShareAgent) {
      resolve(window.ShareAgent);
      return;
    }
    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.src = src;
    script.async = true;
    script.onload = () => {
      if (window.ShareAgent) resolve(window.ShareAgent);
      else reject(new Error('组件脚本异常'));
    };
    script.onerror = () => reject(new Error('组件加载失败'));
    (document.head || document.documentElement).appendChild(script);
  });
}

function ensureShareAgent() {
  if (window.ShareAgent && typeof window.ShareAgent.mount === 'function') {
    return Promise.resolve(window.ShareAgent);
  }
  if (!loadPromise) {
    loadPromise = ensureLink(STYLE_ID, `${ASSET_BASE}/shareagent.css`)
      .then(() => ensureScript(`${ASSET_BASE}/shareagent.js`))
      .catch(error => {
        loadPromise = null;
        throw error;
      });
  }
  return loadPromise;
}

function clean(value) {
  return String(value == null ? '' : value).trim();
}

function compactParams(raw) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const container = source.params && typeof source.params === 'object'
    ? source.params
    : source.workspaceState && typeof source.workspaceState === 'object'
      ? source.workspaceState
      : source;
  const picked = {};
  for (const key of PARAM_KEYS) {
    const value = container[key];
    if (value === undefined) continue;
    if (typeof value === 'string') picked[key] = value.slice(0, 80);
    else if (typeof value === 'number' || typeof value === 'boolean') picked[key] = value;
  }
  return picked;
}

function buildContext() {
  const studio = window.MaterialsLabStudio;
  let snapshot = null;
  try {
    snapshot = studio && typeof studio.getState === 'function' ? studio.getState() : null;
  } catch {
    snapshot = null;
  }
  const pick = value => value && typeof value === 'object' && !Array.isArray(value) ? value : undefined;
  const route = snapshot && snapshot.route
    ? { type: clean(snapshot.route.type), id: clean(snapshot.route.id) }
    : undefined;
  const title = clean(document.getElementById('studio-model-title')?.textContent)
    || clean(document.title)
    || 'MaterialsLab';
  const ui = snapshot?.ui || {};
  const surface = {};
  if (ui.home) surface.home = true;
  if (ui.catalogue) surface.catalogue = true;
  if (clean(ui.pickerQuery)) surface.catalogue_query = clean(ui.pickerQuery).slice(0, 120);
  if (clean(ui.pickerChapter)) surface.picker_chapter = clean(ui.pickerChapter);
  if (clean(ui.homeChapter)) surface.home_chapter = clean(ui.homeChapter);
  if (clean(ui.homeSearch)) surface.home_search = clean(ui.homeSearch).slice(0, 120);
  const context = {
    route,
    title,
    page_title: clean(document.title),
    url: location.pathname + location.search,
    reading: Boolean(ui.reading),
    chapter: pick(snapshot?.chapter),
    model: pick(snapshot?.model),
    workspace: pick(snapshot?.workspace),
    document: pick(snapshot?.document),
    quiz: pick(snapshot?.quiz),
    experiment: snapshot?.experiment || undefined,
    experiment_info: pick(snapshot?.experimentInfo),
    inspected_model: pick(snapshot?.inspectedModel),
    surface: Object.keys(surface).length ? surface : undefined,
    model_count: snapshot?.models,
    group_count: snapshot?.topics,
    state: compactParams(snapshot?.state)
  };
  return context;
}

function webPathsFromChange(change) {
  const files = Array.isArray(change?.files) ? change.files : [];
  return files.map(file => clean(file?.path)).filter(Boolean);
}

function shouldReload(paths) {
  return paths.some(value => value.startsWith('app/web/'));
}

function reloadWithPanel(paths) {
  if (!shouldReload(paths)) return;
  try {
    sessionStorage.setItem(REOPEN_KEY, '1');
  } catch {
    // ignore storage failures
  }
  setTimeout(() => {
    try {
      location.reload();
    } catch {
      // ignore reload failures
    }
  }, 800);
}

async function ensurePanel() {
  if (panel) return panel;
  if (panelPromise) return panelPromise;
  panelPromise = (async () => {
    const ShareAgent = await ensureShareAgent();
    panel = ShareAgent.mount(null, {
      title: 'AI助手',
      className: 'materialslab-ai',
      apiBase: '/api/ai',
      floating: {
        defaultOpen: false,
        launcher: false,
        bounds: '#studio-shell',
        width: 400,
        height: 640,
        minWidth: 320,
        minHeight: 420,
        storageKey: 'materialslab:ai:float',
        resizable: true
      },
      hooks: {
        onFloatOpen() {
          syncTrigger(true);
        },
        onFloatClose() {
          syncTrigger(false);
        },
        getContext() {
          return buildContext();
        },
        onApplied(change) {
          reloadWithPanel(webPathsFromChange(change));
        },
        onUndo(data) {
          const restored = Array.isArray(data?.restored) ? data.restored.map(clean) : [];
          reloadWithPanel(restored);
        }
      }
    });
    syncTrigger(Boolean(panel.isOpen && panel.isOpen()));
    return panel;
  })().catch(error => {
    panelPromise = null;
    throw error;
  });
  return panelPromise;
}

async function togglePanel() {
  if (opening) return;
  opening = true;
  try {
    const current = await ensurePanel();
    if (current.isOpen && current.isOpen()) current.close();
    else current.open();
  } catch (error) {
    syncTrigger(false);
    console.warn('[MaterialsLab] AI助手加载失败：', error);
  } finally {
    opening = false;
  }
}

function init() {
  const trigger = document.getElementById('studio-ai-toggle');
  if (trigger) {
    trigger.addEventListener('click', event => {
      event.preventDefault();
      togglePanel();
    });
    syncTrigger(false);
  }
  let reopen = false;
  try {
    reopen = sessionStorage.getItem(REOPEN_KEY) === '1';
    if (reopen) sessionStorage.removeItem(REOPEN_KEY);
  } catch {
    reopen = false;
  }
  if (reopen) togglePanel();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
