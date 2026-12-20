import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir, stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {assertCatalogue, DOMAINS} from '../app/web/assets/workspace-catalog.js';
import {assertExperiments, EXPERIMENT_PATHS, MATERIAL_STUDIES, STUDY_FOUNDATIONS, studyFoundations} from '../app/web/assets/experiment-paths.js';
import {STRUCTURES} from '../app/web/assets/crystal-core.mjs';
import {PANELS} from '../app/web/assets/panel-registry.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const web = path.join(root, 'app', 'web');
const registry = JSON.parse(await readFile(path.join(web, 'data/registry.json'), 'utf8'));
const index = JSON.parse(await readFile(path.join(web, 'data/document-index.json'), 'utf8'));
const models = new Map(registry.models.map(model => [model.id, model]));
const workspaces = new Map(registry.workspaces.map(workspace => [workspace.id, workspace]));
const lectures = new Map();

async function localFile(relative) {
  const url = new URL(relative, 'https://materials.local/');
  assert.equal(url.origin, 'https://materials.local');
  const filename = path.join(web, decodeURIComponent(url.pathname));
  assert((await stat(filename)).isFile(), relative);
  return {filename, anchor: decodeURIComponent(url.hash.slice(1))};
}

async function lecture(relative) {
  const {filename, anchor} = await localFile(relative);
  if (!lectures.has(filename)) lectures.set(filename, await readFile(filename, 'utf8'));
  const html = lectures.get(filename);
  if (anchor) {
    const ids = [...html.matchAll(/\bid\s*=\s*["']([^"']+)["']/g)].map(match => match[1]);
    assert(ids.includes(anchor), 'Missing lecture anchor: ' + relative);
  }
  return html;
}

function validRoute(route) {
  assert(['model', 'tool'].includes(route.type), 'Unknown route kind');
  assert((route.type === 'model' ? models : workspaces).has(route.id), 'Unknown destination: ' + route.id);
}

test('canonical catalogue covers every independent model exactly once', () => {
  assertCatalogue(registry);
  assertExperiments(registry);
  assert.equal(models.size, registry.models.length);
  assert.equal(workspaces.size, registry.workspaces.length);
  assert.equal(EXPERIMENT_PATHS.length, 27);
  assert.equal(registry.models.length, 123);
  assert.equal(new Set(EXPERIMENT_PATHS.map(experiment => experiment.id)).size, EXPERIMENT_PATHS.length);
  for (const experiment of EXPERIMENT_PATHS) assert(DOMAINS.some(domain => domain.id === experiment.domain));
  for (const entry of [...registry.models, ...registry.workspaces]) assert(!('integratedInto' in entry));
  assert(!workspaces.has('search'));
});

test('registered content, related destinations and lecture sections exist', async () => {
  const studies = new Set(MATERIAL_STUDIES.map(study => study.id));
  for (const entry of [...registry.models, ...registry.workspaces]) {
    await localFile(entry.path);
    if (entry.module) await localFile(entry.module);
    for (const css of entry.css ?? []) await localFile(css);
    if (entry.doc) await lecture(entry.doc);
    if (entry.docSectionId) {
      const base = entry.doc.split('#')[0];
      await lecture(base + '#' + entry.docSectionId);
      if (entry.doc.includes('#')) assert.equal(entry.doc.split('#')[1], entry.docSectionId, entry.id + ' lecture section mismatch');
    }
    if (entry.materialStudy) assert(studies.has(entry.materialStudy));
    for (const id of entry.related ?? []) assert(models.has(id), entry.id + ' refers to missing related model ' + id);
    for (const id of entry.sourceModels ?? []) assert(models.has(id), entry.id + ' has missing source model ' + id);
    for (const related of entry.relatedWorkspaces ?? []) {
      assert.equal(related.route.type, 'tool');
      validRoute(related.route);
      assert(related.label);
      if (related.state?.structure) assert(STRUCTURES[related.state.structure], related.label);
    }
  }
  for (const group of registry.groups) {
    for (const id of group.models) assert(models.has(id));
    for (const section of group.sections ?? []) for (const id of section.models) assert(group.models.includes(id));
  }
});

test('panel registry stays aligned with panel workspaces and pages', async () => {
  assert.equal(PANELS.length, 30);
  const panelWorkspaces = registry.workspaces.filter(workspace => workspace.panel);
  assert.equal(panelWorkspaces.length, PANELS.length);
  const files = (await readdir(path.join(web, 'panels'))).filter(name => name.endsWith('.html')).sort();
  assert.deepEqual(files, PANELS.map(panel => panel.id + '.html').sort());
  const workspaceIds = new Set();
  for (const panel of PANELS) {
    const workspace = workspaces.get(panel.workspace);
    assert(workspace?.panel, panel.id + ' workspace missing');
    assert.equal(workspaceIds.has(panel.workspace), false, 'duplicate panel workspace ' + panel.workspace);
    workspaceIds.add(panel.workspace);
    assert.equal(workspace.title, panel.title);
    assert.equal(workspace.path, 'panels/' + panel.id + '.html');
    assert.equal(workspace.module, 'assets/panel-studio.js');
    assert.equal(workspace.exportName, 'mountPanel');
    assert.deepEqual(workspace.topics, panel.chapters);
    assert.deepEqual(workspace.sourceModels, panel.models);
    assert.deepEqual(Object.keys(panel.cues), panel.models);
    assert.equal(new Set(panel.models).size, panel.models.length, panel.id + ' repeated model');
    for (const id of panel.models) {
      assert(models.has(id), panel.id + ' unknown model ' + id);
      assert(panel.cues[id], panel.id + ' missing cue for ' + id);
    }
  }
});

test('each material observable has a small, valid set of relevant principles', async () => {
  let viewCount = 0;
  for (const study of MATERIAL_STUDIES) {
    const source = await readFile(path.join(web, 'assets/materials-' + study.id + '.js'), 'utf8');
    const viewsBlock = source.match(/\bviews\s*:\s*\[([^\]]+)\]/)?.[1];
    assert(viewsBlock, study.id + ' views declaration missing');
    const views = [...viewsBlock.matchAll(/\bid\s*:\s*['"]([^'"]+)['"]/g)].map(match => match[1]);
    assert.deepEqual(new Set(Object.keys(STUDY_FOUNDATIONS[study.id])), new Set(views), study.id);
    for (const view of views) {
      viewCount++;
      const links = studyFoundations(study.id, view);
      assert(links.length >= 1 && links.length <= 3, study.id + ':' + view);
      assert.equal(new Set(links.map(link => link.id)).size, links.length);
      for (const link of links) {
        validRoute(link.route);
        assert(link.title && link.relation);
        const experiment = EXPERIMENT_PATHS.find(experiment => experiment.id === link.series);
        assert(experiment?.steps.some(step => step.route.type === link.route.type && step.route.id === link.route.id));
      }
    }
  }
  assert.equal(viewCount, 17);
  assert.deepEqual(studyFoundations('unknown', 'path'), []);
  assert.equal(studyFoundations('processing', 'grains')[1].route.id, '12-06');
  assert.equal(studyFoundations('transport', 'conductivity')[2].route.id, '11-17');
  assert.equal(studyFoundations('characterization', 'components')[0].route.id, 'diffraction');
});

test('foundation state objects can be changed without mutating navigation defaults', () => {
  const first = studyFoundations('characterization', 'crystal')[0];
  first.route.id = 'changed';
  first.state.structure = 'changed';
  const second = studyFoundations('characterization', 'crystal')[0];
  assert.equal(second.route.id, 'structures');
  assert.equal(second.state.structure, 'fcc');
});

test('document index includes every published lecture and only real sections', async () => {
  assert.equal(index.version, 1);
  assert(index.documents.length > 150);
  const files = (await readdir(path.join(web, 'docs'))).filter(name => name.endsWith('.html')).sort();
  assert.equal(files.length, 12);
  assert.equal(files.length, registry.groups.length);
  assert.deepEqual([...new Set(index.documents.map(document => document.path.split('#')[0].replace(/^docs\//, '')))].sort(), files);
  assert.equal(new Set(index.documents.map(document => document.path)).size, index.documents.length);
  for (const document of index.documents) {
    assert(document.title && document.text.trim());
    assert.equal(typeof document.section, 'string');
    assert(!/<(?:script|style|nav)\b/i.test(document.text));
    await lecture(document.path);
  }
});

test('full-text search finds scientific content, normalizes text and reuses the local index', async () => {
  const originalFetch = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async url => {
    requests++;
    assert.equal(path.basename(new URL(url).pathname), 'document-index.json');
    assert.equal(fileURLToPath(new URL(url)), path.join(web, 'data', 'document-index.json'));
    return {ok: true, json: async () => index};
  };
  try {
    const {searchDocuments} = await import('../app/web/assets/document-search.js');
    assert.deepEqual(await searchDocuments('  '), []);
    assert.equal(requests, 0);
    const fixtures = [
      ['Hall–Petch', '12-mechanics.html'],
      ['晶界', '08-interfaces.html'],
      ['Cahn', '10-transformations.html'],
      ['Scheil', '06-thermodynamics.html'],
      ['Debye', '04-diffraction.html'],
      ['Nernst', '11-crystal-chemistry.html'],
      ['氧空位', '11-crystal-chemistry.html'],
      ['单相退火', '10-transformations.html']
    ];
    for (const [query, filename] of fixtures) {
      const results = await searchDocuments(query);
      assert(results.some(result => result.path.startsWith('docs/' + filename)), query);
      assert(results.length <= 6);
      for (const result of results) {
        assert.deepEqual(Object.keys(result).sort(), ['excerpt', 'path', 'section', 'title']);
        assert(result.excerpt.length > 0 && result.excerpt.length <= 137);
        await lecture(result.path);
      }
    }
    const ordinary = await searchDocuments('hall-petch', {limit: 1});
    assert.deepEqual(await searchDocuments('ＨＡＬＬ－ＰＥＴＣＨ', {limit: 1}), ordinary);
    assert.equal((await searchDocuments('Hall Petch', {limit: 1}))[0].path, ordinary[0].path);
    assert.deepEqual(await searchDocuments('Hall unrelated-nonexistent-term'), []);
    assert.deepEqual(await searchDocuments('晶界', {limit: 0}), []);
    assert.equal(requests, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('a failed local index request can be retried', async () => {
  const originalFetch = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async () => ({ok: ++requests > 1, json: async () => index});
  try {
    const {searchDocuments} = await import('../app/web/assets/document-search.js?retry-test');
    await assert.rejects(searchDocuments('晶界'), /索引读取失败/);
    assert((await searchDocuments('晶界')).length > 0);
    assert.equal(requests, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
