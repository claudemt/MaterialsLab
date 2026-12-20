import {mountPanel} from './panel-studio.js';
import {PANEL_BY_ID} from './panel-registry.js';

const root = document.getElementById('panel-root');
const panelId = root?.dataset.panel || new URL(location.href).searchParams.get('panel') || '';
const panel = PANEL_BY_ID.get(panelId);

if (root && panel) {
  document.title = `${panel.title} · MaterialsLab`;
  const search = new URL(location.href).searchParams;
  const state = {};
  if (search.has('model')) state.model = search.get('model');
  if (search.has('active')) state.active = Number(search.get('active'));
  mountPanel(root, {
    embedded: false,
    state,
    onStateChange(snapshot) {
      const url = new URL(location.href);
      url.searchParams.delete('panel');
      url.searchParams.delete('active');
      url.searchParams.set('model', snapshot.model);
      history.replaceState(history.state, '', url);
    }
  }).catch(error => {
    root.replaceChildren();
    const message = document.createElement('p');
    message.className = 'ml-panel-error';
    message.textContent = error?.message || String(error);
    root.append(message);
    console.error(error);
  });
}
