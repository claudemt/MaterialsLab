
import {element, loadRegistry, modelURL, workspaceURL, typesetMath} from './platform-common.js';
import {DOMAINS, TOOL_LABELS, MODEL_LABELS, domainFor, domainForChapter, assertCatalogue} from './workspace-catalog.js';
import {EXPERIMENT_PATHS, MATERIAL_STUDIES, experimentFor, studyFoundations, sameRoute, assertExperiments} from './experiment-paths.js';
import {materialConnections} from './materials-connections.mjs';
import {searchDocuments} from './document-search.js';

const $=id=>document.getElementById(id);
const content=$('studio-content');
const shell=$('studio-shell');
const documents=new Map();
const stylesheets=new Map();
let registry, modelByID, modelByPath, workspaceByID, workspaceByPath;
let active=null, currentRoute=null, currentEntry=null, currentModel=null;
let mountAbort=null, routeRevision=0, documentRevision=0;
let readingOpen=false, documentOverride='', renderedDocument='', catalogueDomain='structures';
let currentExperiment=null,catalogueMode='materials';
const pathMemory=new Map();
const sharedContext={};
let disposed=false;
const stateMemory=new Map();
let pendingNativeState=null,nativeStateTimer=0;
let searchRevision=0;
const hostEvents=new AbortController();
const listen=(target,name,fn,options={})=>target.addEventListener(name,fn,{...options,signal:hostEvents.signal});
const parameterKeys=['structure','repeat','radius','radiusFactor','a','aNm','cOverA','u','wavelength','h','k','l','order','contrast','contrast3','rotation','view','projection','panel','mode','showForbidden','showEwald','showCell','showBonds','showAxes','cell','bonds','axes','polyhedron','boundary','selected','shellPolicy','probeRadius','offset','planeFamily','siteKind','siteIndex','siteLocal','guestRatio','stackLayer','analysis','presentation','partialCount'];

function jsonClone(value) { try{return JSON.parse(JSON.stringify(value));}catch{return null;} }
function parameterState(snapshot) {
  if(!snapshot||typeof snapshot!=='object'||Array.isArray(snapshot))return {};
  const result=jsonClone(snapshot.params||snapshot.parameters||snapshot)||{};
  for(const key of ['metrics','physics','renderer','diagnostics','renderCount'])delete result[key];
  
  
  const camera=snapshot.camera||result.camera;
  if(camera) {
    result.camera={};
    for(const key of ['projection','position','target','zoom','frustumHeight','up'])if(camera[key]!==undefined)result.camera[key]=jsonClone(camera[key]);
  }
  if(snapshot.ui)result.ui=jsonClone(snapshot.ui);
  return result;
}
function stateKey(route) {return `${route.type}:${route.id}`;}
function remember(route,state) {
  if(!route)return;
  const data=jsonClone(state)||{};
  stateMemory.set(stateKey(route),data);
  try {
    sessionStorage.setItem(`materialslab:state:${stateKey(route)}`,JSON.stringify(data));
    sessionStorage.setItem('materialslab:last-workspace',JSON.stringify({...route,series:currentExperiment?.id}));
  }catch{}
}
function recall(route) {
  if(stateMemory.has(stateKey(route)))return jsonClone(stateMemory.get(stateKey(route)));
  try{return JSON.parse(sessionStorage.getItem(`materialslab:state:${stateKey(route)}`)||'{}');}catch{return {};}
}
function flushNativeState(){
  if(nativeStateTimer)clearTimeout(nativeStateTimer);nativeStateTimer=0;
  const pending=pendingNativeState;pendingNativeState=null;
  if(!pending||pending.revision!==routeRevision)return;
  remember(pending.route,pending.state);updateURL(pending.route,pending.state,{push:pending.push});setStandalone(pending.entry,pending.state);
}
function queueNativeState(route,entry,state,meta={}){
  
  
  stateMemory.set(stateKey(route),state);
  if(meta.push){flushNativeState();remember(route,state);updateURL(route,state,{push:true});setStandalone(entry,state);return;}
  pendingNativeState={route:{...route},entry,state,revision:routeRevision,push:false};
  if(!nativeStateTimer)nativeStateTimer=setTimeout(flushNativeState,160);
}
function snapshotActive() {
  flushNativeState();
  if(!active)return;
  try{remember(active.route,active.entry.runtime==='native'?parameterState(active.api.getState()):active.api.getState());}catch(error){console.warn('工作区状态未能保留',error);}
}
function queryState(query=new URL(location.href).searchParams) {
  let state={};
  for(const key of parameterKeys)if(query.has(key)) {
    const raw=query.get(key);
    state[key]=raw==='true'?true:raw==='false'?false:/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(raw)?Number(raw):raw;
  }
  if(query.has('lab')) {
    try{
      const parsed=JSON.parse(query.get('lab'));
      if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))state={...state,...parsed};
    }catch{throw new Error('链接中的工作区参数不是有效的 JSON。');}
  }
  return state;
}
function updateURL(route,state,{push=false}={}) {
  const url=new URL(location.href);
  url.searchParams.delete(route.type==='tool'?'model':'tool');
  url.searchParams.set(route.type==='tool'?'tool':'model',route.id);
  if(currentExperiment)url.searchParams.set('series',currentExperiment.id);else url.searchParams.delete('series');
  
  
  for(const key of ['lab',...parameterKeys])url.searchParams.delete(key);
  if(currentEntry?.runtime==='native'&&sameRoute(route,currentRoute)&&state&&Object.keys(state).length)url.searchParams.set('lab',JSON.stringify(state));
  history[push?'pushState':'replaceState']({route},'',url);
}
function setStandalone(entry,state={}) {
  const url=new URL(entry.path,document.baseURI);
  if(entry.runtime==='native') {
    for(const [key,value] of Object.entries(state)) {
      if(value!==null&&['string','number','boolean'].includes(typeof value))url.searchParams.set(key,String(value));
    }
  }
  if(entry.runtime==='native'&&state.ui?.presentation){url.searchParams.set('presentation',state.ui.presentation);if(Number.isFinite(state.ui.partialCount))url.searchParams.set('partialCount',state.ui.partialCount);}
  if(typeof state.hash==='string'&&state.hash.startsWith('#'))url.hash=state.hash;
  $('studio-standalone').href=url.href;
}
function syncActivity() {
  if(!active)return;
  if(document.hidden||readingOpen||$('studio-picker').open||$('studio-connections').open)active.api.pause?.();
  else active.api.resume?.();
}
function showCatalogue(show,{focus=true,domain,query}={}) {
  const picker=$('studio-picker');
  $('studio-menu').open=false;
  $('studio-connections').open=false;
  if(show) {
    if(domain){catalogueDomain=domain;catalogueMode='experiments';}
    if(query!==undefined)$('studio-search').value=query;
    renderCatalogue();
    if(!picker.open)picker.showModal();
    $('studio-rail-toggle').setAttribute('aria-expanded','true');
    if(focus)$('studio-search').focus({preventScroll:true});
  }else if(picker.open)picker.close();
  syncActivity();
}
function setReading(show,{path,focus=false}={}) {
  if(path)documentOverride=path;
  if(show&&!documentOverride&&!currentEntry?.doc)return;
  readingOpen=show;
  shell.classList.toggle('is-reading',show);
  $('studio-reading').hidden=!show;
  $('studio-stage').inert=show;
  $('studio-theory-toggle').setAttribute('aria-label',show?'返回场景':'讲义');
  $('studio-theory-toggle').title=show?'返回场景':'讲义';
  $('studio-theory-toggle').setAttribute('aria-pressed',String(show));
  $('studio-experiment').hidden=show||!currentExperiment;
  $('studio-menu').open=false;
  $('studio-connections').open=false;
  if(show) {
    showCatalogue(false,{focus:false});
    renderTheory();
    if(focus)$('studio-reading-section').focus();
  }else {
    documentRevision++;
    requestAnimationFrame(()=>active?.api.resize?.());
  }
  syncActivity();
}
function routeLink(title,route,state,{series}={}) {
  const link=element('a','',title);
  link.href=route.type==='tool'?workspaceURL(route.id,state):modelURL(route.id);
  if(series){const url=new URL(link.href);url.searchParams.set('series',series);link.href=url.href;}
  link.dataset.route=stateKey(route);
  link.setAttribute('aria-current',String(currentRoute?.type===route.type&&currentRoute.id===route.id));
  link.addEventListener('click',event=>{
    if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    showCatalogue(false,{focus:false});
    navigate(route,{state,series});
  });
  return link;
}
function searchMatches(entry,query,label) {
  const haystack=[entry.id,entry.title,entry.name,entry.en,entry.summary,label,...(entry.tags||[])].join(' ').toLocaleLowerCase();
  return query.toLocaleLowerCase().split(/\s+/).filter(Boolean).every(part=>haystack.includes(part));
}
function renderDomains() {
  const target=$('studio-domains');target.replaceChildren();
  for(const domain of [{id:'all',title:'全部'},...DOMAINS]) {
    const button=element('button','',domain.title);button.type='button';button.dataset.domain=domain.id;
    button.setAttribute('aria-pressed',String(!($('studio-search').value.trim())&&catalogueDomain===domain.id));
    button.addEventListener('click',()=>{
      catalogueDomain=domain.id;$('studio-search').value='';renderCatalogue();
      $('studio-domains').querySelector('[data-domain="'+domain.id+'"]')?.focus({preventScroll:true});
    });
    target.append(button);
  }
}
function renderCatalogue() {
  if(!registry)return;
  renderDomains();
  const materialMode=catalogueMode==='materials'&&!$('studio-search').value.trim();
  $('studio-domains').hidden=materialMode;
  $('studio-picker').classList.toggle('is-material-catalogue',materialMode);
  const query=$('studio-search').value.trim(),domain=DOMAINS.find(d=>d.id===catalogueDomain);
  const toolIDs=query?registry.workspaces.map(w=>w.id):domain?.tools||['structures','diffraction','workbench','molecules','atlas'];
  const workspaces=toolIDs.map(id=>workspaceByID.get(id)).filter(w=>w&&(!query||searchMatches(w,query,TOOL_LABELS[w.id])));
  const models=query?registry.models.filter(m=>searchMatches(m,query,MODEL_LABELS[m.id])):domain?domain.models.map(id=>modelByID.get(id)):registry.models;
  const workspaceHost=$('studio-workspaces'),modelHost=$('studio-model-list'),experimentHost=$('studio-experiment-list');
  workspaceHost.replaceChildren();modelHost.replaceChildren();experimentHost.replaceChildren();
  const showModels=Boolean(query)||catalogueMode==='models';
  modelHost.hidden=!showModels;experimentHost.hidden=showModels;workspaceHost.hidden=!showModels;
  experimentHost.classList.toggle('is-materials',materialMode);
  for(const button of document.querySelectorAll('[data-catalogue-mode]')){
    const selected=button.dataset.catalogueMode===catalogueMode;button.setAttribute('aria-selected',String(selected));button.tabIndex=selected?0:-1;
  }
  const paths=materialMode?MATERIAL_STUDIES.map(study=>({id:'materials',title:study.title,steps:[{route:{type:'tool',id:study.id},label:study.title}]})):EXPERIMENT_PATHS.filter(path=>!domain||path.domain===domain.id);
  for(const path of paths){
    const remembered=pathMemory.get(path.id),step=path.steps.find(step=>sameRoute(step.route,remembered))||path.steps[0];
    const link=routeLink(path.title,step.route,step.state,{series:path.id});
    link.dataset.experiment=path.id;link.title=path.steps.map(step=>step.label).join(' · ');
    link.setAttribute('aria-current',String(materialMode?currentRoute?.id===step.route.id:currentExperiment?.id===path.id));experimentHost.append(link);
  }
  for(const workspace of workspaces) {
    const link=routeLink(TOOL_LABELS[workspace.id]||workspace.title,{type:'tool',id:workspace.id});
    link.title=workspace.title;workspaceHost.append(link);
  }
  for(const model of models) {
    const link=routeLink(MODEL_LABELS[model.id]||model.name,{type:'model',id:model.id});
    link.title=model.id+' · '+model.name;link.setAttribute('aria-label',model.name);
    link.dataset.model=model.id;modelHost.append(link);
  }
  $('studio-search-empty').hidden=showModels?Boolean(workspaces.length||models.length):Boolean(paths.length);
  const revision=++searchRevision,documentHost=$('studio-document-results');
  documentHost.replaceChildren();documentHost.hidden=true;
  if(query)searchDocuments(query,{limit:6}).then(results=>{
    if(revision!==searchRevision)return;
    for(const item of results){
      const link=element('a','studio-document-result');link.href=new URL(item.path,document.baseURI).href;
      link.append(element('strong','',item.section||item.title),element('span','',item.title));link.title=item.excerpt;
      link.addEventListener('click',event=>{if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();showCatalogue(false,{focus:false});setReading(true,{path:item.path,focus:true});});
      documentHost.append(link);
    }
    documentHost.hidden=!results.length;
    $('studio-search-empty').hidden=Boolean(results.length||workspaces.length||models.length);
  }).catch(error=>{console.error('讲义索引载入失败',error);});
  $('studio-picker-results').scrollTop=0;
}
function renderResources() {
  const target=$('studio-resources');target.replaceChildren();
  for(const id of ['docs','quiz'])target.append(routeLink(TOOL_LABELS[id],{type:'tool',id}));
}
function renderExperimentNavigation(){
  const host=$('studio-experiment-steps'),select=$('studio-experiment-select');host.replaceChildren();select.replaceChildren();
  $('studio-experiment').hidden=readingOpen||!currentExperiment;
  if(!currentExperiment)return;
  for(const [index,step] of currentExperiment.steps.entries()){
    const selected=sameRoute(step.route,currentRoute);
    const link=routeLink(step.label,step.route,step.state,{series:currentExperiment.id});
    link.dataset.step=String(index);link.setAttribute('aria-current',selected?'step':'false');
    if(step.route.type==='tool'&&['structures','diffraction'].includes(step.route.id)&&currentRoute.type==='tool'&&['structures','diffraction'].includes(currentRoute.id)&&!selected)link.id='studio-peer';
    host.append(link);
    const option=element('option','',step.label);option.value=String(index);option.selected=selected;select.append(option);
  }
}
function updateHeader() {
  const entry=currentEntry;
  const title=currentRoute.type==='tool'?TOOL_LABELS[currentRoute.id]||entry.title:MODEL_LABELS[currentRoute.id]||entry.name;
  $('studio-model-title').textContent=currentExperiment?.title||title;
  $('studio-rail-toggle').setAttribute('aria-label',(currentExperiment?.title||title)+'，选择实验');
  document.title=(entry.title||entry.name)+' · MaterialsLab';
  catalogueDomain=currentExperiment?.id==='materials'?domainFor(currentRoute):currentExperiment?.domain||domainFor(currentRoute);
  $('studio-search').value='';documentOverride='';
  $('studio-theory-toggle').hidden=!entry.doc;
  const integrated=$('studio-integrated');if(integrated){const isStudy=currentRoute.type==='tool'&&MATERIAL_STUDIES.some(s=>s.id===currentRoute.id);integrated.hidden=!currentModel?.materialStudy&&!isStudy;integrated.textContent=currentModel?.materialStudy?TOOL_LABELS[currentModel.materialStudy]:'基础模型';}
  renderExperimentNavigation();
  setStandalone(entry);
  renderResources();
}
function switchCrystalView() {
  if(!active||currentRoute?.type!=='tool'||!['structures','diffraction'].includes(currentRoute.id))return;
  return navigate({type:'tool',id:currentRoute.id==='structures'?'diffraction':'structures'},{series:currentExperiment?.id});
}

function connectionState() {
  const snapshot=active?.api.getState?.()||{};
  const raw=snapshot.workspaceState||snapshot;
  return {...parameterState(raw),...(raw.ui||{}),...(raw.view?{view:raw.view}:{}),...(raw.mode?{mode:raw.mode}:{})};
}
function getConnections() {
  
  
  return materialConnections(currentRoute,connectionState());
}
function quantityLabel(quantity) {
  if(!quantity||!Number.isFinite(quantity.value))return '';
  const {value,symbol,unit}=quantity;
  const number=value===0?'0':Math.abs(value)>=1e4||Math.abs(value)<.001?value.toExponential(2):Number(value.toPrecision(4)).toString();
  return `${symbol} = ${number}${unit?' '+unit:''}`;
}
async function followConnection(id) {
  const connection=getConnections().find(item=>item.id===id);
  if(!connection?.enabled)return false;
  $('studio-connections').open=false;
  if(!await navigate(connection.route,{fresh:true}))return false;
  await active.api.setParameters(connection.patch);
  active.api.resize?.();
  snapshotActive();
  const snapshot=currentEntry.runtime==='native'?parameterState(active.api.getState()):active.api.getState();
  if(currentEntry.runtime==='native')updateURL(currentRoute,snapshot);
  setStandalone(currentEntry,snapshot);
  return true;
}
function renderConnections() {
  const host=$('studio-connections-list');host.replaceChildren();
  const transfers=getConnections(),seen=new Set([stateKey(currentRoute)]);
  if(transfers.length) {
    const group=element('div','studio-connection-group');group.setAttribute('aria-label','携带当前物理参数');
    for(const item of transfers) {
      seen.add(stateKey(item.route));
      const button=element('button','studio-connection');button.type='button';button.dataset.connection=item.id;
      button.disabled=!item.enabled;button.title=[item.scope,item.enabled?'':item.reason].filter(Boolean).join(' ');
      const label=element('span','studio-connection-label',item.label);
      label.append(element('span','studio-connection-arrow','→'));
      button.append(label,element('span','studio-connection-value',quantityLabel(item.quantity)));
      if(!item.enabled)button.append(element('span','studio-connection-limit',item.reason));
      button.addEventListener('click',()=>followConnection(item.id).catch(error=>{showError(error);console.error(error);}));group.append(button);
    }
    host.append(group);
  }
  const state=connectionState();
  const study=currentModel?.materialStudy||(MATERIAL_STUDIES.some(s=>s.id===currentRoute.id)?currentRoute.id:['structures','diffraction','molecules','atlas','workbench'].includes(currentRoute.id)?'characterization':null);
  const related=[...(currentModel?.materialStudy?[{title:TOOL_LABELS[study],route:{type:'tool',id:study},relation:'返回材料工作区'}]:[]),...(currentModel?.relatedWorkspaces||[]),...studyFoundations(study,state.view)];
  const group=element('div','studio-connection-group');group.setAttribute('aria-label','相关物理与实验');
  for(const item of related) {
    const key=stateKey(item.route);if(seen.has(key))continue;seen.add(key);
    const link=routeLink(item.title||item.label,item.route,item.state,{series:item.series});
    link.className='studio-connection studio-foundation';link.title=item.relation||'';
    link.append(element('span','studio-connection-arrow','↗'));group.append(link);
  }
  if(group.childElementCount)host.append(group);
  if(!host.childElementCount)host.append(element('p','studio-connection-empty','从模型目录继续探索'));
}

async function ensureStyle(path) {
  if(stylesheets.has(path))return stylesheets.get(path);
  const pending=new Promise((resolve,reject)=>{
    const link=document.createElement('link');link.rel='stylesheet';link.href=new URL(path,document.baseURI).href;
    link.onload=()=>resolve();link.onerror=()=>reject(new Error(`样式未能载入：${path}`));
    document.head.append(link);
  });
  stylesheets.set(path,pending);
  return pending;
}
function syncFrameTheme(frame) {
  try{
    const win=frame.contentWindow,doc=frame.contentDocument;
    const theme=document.body.classList.contains('light-theme')?'light':'dark';
    if(win.MSE3D&&win.MSE3D.theme!==theme)win.MSE3D.toggleTheme();
    else doc.body?.classList.toggle('light-theme',theme==='light');
  }catch{}
}
async function adaptIndependentDocument(frame) {
  const doc=frame.contentDocument;
  doc.documentElement.classList.add('ms-studio-embedded');
  doc.body.style.setProperty('--toolbar-h','0px');
  for(const node of doc.querySelectorAll('#site-bar,header.site-bar,#header'))node.dataset.mlChrome='';
  await frame.contentWindow.MLCompactReady;
  if(frame.contentWindow.MaterialsLabCompact){syncFrameTheme(frame);return;}
  const link=doc.createElement('link');link.rel='stylesheet';link.href=new URL('assets/studio-embed.css',document.baseURI).href;
  link.addEventListener('load',()=>frame.contentWindow?.dispatchEvent(new Event('resize')),{once:true});
  doc.head.append(link);
  syncFrameTheme(frame);
}
function formInputs(doc) {
  
  
  return [...doc.querySelectorAll('input,select,textarea')].filter(node=>node.type!=='password'&&node.type!=='file'&&!node.closest('.ml-experiment-strip'));
}
function formSnapshot(doc) {
  return formInputs(doc).map((node,index)=>({index,id:node.id,name:node.name,type:node.type,value:node.value,checked:node.checked}));
}
const crystalPointGroups=new Set(['C1','Ci','C2','Cs','C2h','D2','C2v','D2h','C4','S4','C4h','D4','C4v','D2d','D4h','C3','C3i','D3','C3v','D3d','C6','C3h','C6h','D6','C6v','D3h','D6h','T','Th','O','Td','Oh']);
function linkedState(route){
  if(!active)return {};
  const win=active.api.frame?.contentWindow;
  if(currentRoute?.id==='molecules'&&win?.__molLatest?.molecule){
    const molecule=win.__molLatest.molecule;
    sharedContext.molecule=molecule.id;sharedContext.pointGroup=molecule.group;
  }
  if(route.type==='tool'&&route.id==='atlas'&&currentExperiment?.id==='group-action'&&crystalPointGroups.has(sharedContext.pointGroup))return {hash:'#'+sharedContext.pointGroup};
  if(route.type!=='tool'||!['structures','diffraction'].includes(route.id)||currentRoute?.type!=='tool'||!['structures','diffraction'].includes(currentRoute.id))return {};
  const current=parameterState(active.api.getState()),next={};
  for(const key of ['structure','cOverA','u','h','k','l'])if(current[key]!==undefined)next[key]=current[key];
  next[route.id==='structures'?'aNm':'a']=currentRoute.id==='structures'?current.aNm:current.a;
  return next;
}
function restoreForm(frame,state) {
  if(!Array.isArray(state?.inputs))return;
  const doc=frame.contentDocument,win=frame.contentWindow;
  for(const item of state.inputs) {
    let node=item.id?doc.getElementById(item.id):null;
    if(!item.id) {
      const inputs=formInputs(doc);
      const named=item.name?inputs.filter(input=>input.name===item.name&&input.type===item.type):[];
      node=named.length===1?named[0]:inputs[item.index];
    }
    if(!node||node.type!==item.type||node.closest('.ml-experiment-strip'))continue;
    if(node.type==='checkbox'||node.type==='radio') {
      if(node.checked===item.checked)continue;
      node.checked=Boolean(item.checked);
    }else {
      if(node.value===item.value)continue;
      node.value=item.value;
    }
    node.dispatchEvent(new win.Event('input',{bubbles:true}));
    node.dispatchEvent(new win.Event('change',{bubbles:true}));
  }
}
function interceptLocalLinks(event,base) {
  const anchor=event.target.closest?.('a[href]');
  if(!anchor||event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||anchor.target==='_blank'||anchor.hasAttribute('download'))return;
  let target;try{target=new URL(anchor.getAttribute('href'),base);}catch{return;}
  if(target.origin!==location.origin)return;
  if([new URL('index.html',document.baseURI).pathname,new URL('.',document.baseURI).pathname].includes(target.pathname)) {
    const query=target.searchParams;
    const route=query.has('tool')?{type:'tool',id:query.get('tool')}:query.has('model')?{type:'model',id:query.get('model')}:null;
    event.preventDefault();
    if(route)navigate(route,{state:{...queryState(query),...(target.hash?{hash:target.hash}:{})},series:query.get('series')||undefined});
    else showCatalogue(true,{domain:query.has('topic')?domainForChapter(query.get('topic')):catalogueDomain,query:query.get('q')||''});
    return;
  }
  const model=modelByPath.get(target.pathname);
  if(model){event.preventDefault();navigate({type:'model',id:model.id},{series:target.searchParams.get('series')||undefined});return;}
  const workspace=workspaceByPath.get(target.pathname);
  if(workspace){event.preventDefault();navigate({type:'tool',id:workspace.id},{state:{...queryState(target.searchParams),...(target.hash?{hash:target.hash}:{})},series:target.searchParams.get('series')||undefined});return;}
  if(target.pathname.startsWith(new URL('docs/',document.baseURI).pathname)) {
    event.preventDefault();setReading(true,{path:target.pathname+target.hash,focus:true});
  }
}
async function mountFrame(entry,state,signal) {
  const frame=document.createElement('iframe');
  frame.id='studio-frame';frame.title=entry.title||entry.name;frame.allow='fullscreen';
  let closed=false,ready=false,initialSettled=false,loadRevision=0;
  const adaptedDocuments=new WeakSet();
  const resize=()=>{
    if(closed||!ready)return;
    try{const win=frame.contentWindow;win.requestAnimationFrame(()=>{if(!closed)win.dispatchEvent(new win.Event('resize'));});}catch{}
  };
  const api={
    getState:()=>{try{
      const win=frame.contentWindow;
      if(entry.id==='molecules'&&win.MaterialsLabMolecules)return {workspace:'molecules',workspaceState:win.MaterialsLabMolecules.getState(),hash:win.location.hash};
      if(win.MaterialsLabExperiment?.getState)return {workspace:'experiment',experiment:entry.id,workspaceState:win.MaterialsLabExperiment.getState(),hash:win.location.hash};
      return {inputs:formSnapshot(frame.contentDocument),hash:win.location.hash,scrollY:win.scrollY};
    }catch{return state||{};}},
    setParameters:parameters=>{const win=frame.contentWindow;
      if(entry.id==='molecules'&&win.MaterialsLabMolecules)return win.MaterialsLabMolecules.setState(parameters.workspaceState||parameters);
      if(win.MaterialsLabExperiment?.setState)return win.MaterialsLabExperiment.setState(parameters.workspaceState||parameters);
      return restoreForm(frame,parameters);
    },getPhysics:()=>frame.contentWindow.MaterialsLabExperiment?.getPhysics?.(),resize,
    pause:()=>{try{const win=frame.contentWindow;win.MaterialsLabExperiment?.pause?.();win.__mlRenderLoop?.pause?.();win.dispatchEvent(new win.CustomEvent('ml:pause'));}catch{}},
    resume:()=>{try{const win=frame.contentWindow;win.MaterialsLabExperiment?.resume?.();win.__mlRenderLoop?.resume?.();win.dispatchEvent(new win.CustomEvent('ml:resume'));resize();}catch{}},
    dispose:()=>{if(closed)return;closed=true;try{const win=frame.contentWindow;win.MaterialsLabExperiment?.dispose?.();win.__mlRenderLoop?.dispose?.();}catch{}frame.src='about:blank';frame.remove();}
  };
  try {await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(new Error('独立模型载入超时。请检查本地资源与浏览器控制台。')),45000);
    const abort=()=>{clearTimeout(timer);api.dispose();reject(new DOMException('Aborted','AbortError'));};
    signal.addEventListener('abort',abort,{once:true});
    frame.addEventListener('load',async()=>{
      if(closed)return;
      const revision=++loadRevision;ready=false;
      try{
        if(!frame.contentDocument?.body)throw new Error('模型文档不可访问。');
        await adaptIndependentDocument(frame);
        if(entry.id==='molecules')await frame.contentWindow.MaterialsLabMolecules?.ready;
        await frame.contentWindow.MaterialsLabExperiment?.ready;
        if(closed||signal.aborted||revision!==loadRevision)return;
        const doc=frame.contentDocument;
        if(!adaptedDocuments.has(doc)) {
          doc.addEventListener('click',event=>interceptLocalLinks(event,doc.baseURI));
          doc.addEventListener('keydown',handleHostKeydown);
          adaptedDocuments.add(doc);
        }
        
        
        if(!initialSettled) {
          if(state?.workspace==='molecules'&&frame.contentWindow.MaterialsLabMolecules)await frame.contentWindow.MaterialsLabMolecules.setState(state.workspaceState);
          else if(state?.workspace==='experiment'&&state.experiment===entry.id&&frame.contentWindow.MaterialsLabExperiment?.setState)await frame.contentWindow.MaterialsLabExperiment.setState(state.workspaceState);
          else restoreForm(frame,state);
          if(Number.isFinite(state?.scrollY))frame.contentWindow.scrollTo(0,state.scrollY);
        }
        ready=true;resize();
        clearTimeout(timer);signal.removeEventListener('abort',abort);
        if(!initialSettled){initialSettled=true;resolve();}
        else if(active?.api.frame===frame){$('studio-error').hidden=true;syncActivity();}
      }catch(error){
        clearTimeout(timer);signal.removeEventListener('abort',abort);
        if(closed||signal.aborted||revision!==loadRevision)return;
        if(!initialSettled)reject(error);
        else if(active?.api.frame===frame){showError(error);console.error(error);}
      }
    },{signal});
    frame.addEventListener('error',()=>{clearTimeout(timer);reject(new Error('模型页面未能载入。'));},{once:true});
    const url=new URL(entry.path,document.baseURI);url.searchParams.set('studio','1');
    if(typeof state?.hash==='string'&&state.hash.startsWith('#'))url.hash=state.hash;
    frame.src=url.href;content.append(frame);
  });}catch(error){api.dispose();throw error;}
  api.frame=frame;
  return api;
}

async function navigate(route,{push=true,state,fromURL=false,reset=false,fresh=false,series}={}) {
  if(disposed)return false;
  const source=route.type==='tool'?workspaceByID.get(route.id):modelByID.get(route.id);
  if(!source){showError(new Error('链接指向的模型或工作区不存在。'));return false;}
  if(active&&sameRoute(route,currentRoute)&&!reset&&!fresh&&!fromURL&&!state){
    currentExperiment=experimentFor(route,series||currentExperiment?.id);updateHeader();
    const snapshot=currentEntry.runtime==='native'?parameterState(active.api.getState()):active.api.getState();
    remember(route,snapshot);updateURL(route,currentEntry.runtime==='native'?snapshot:null);showCatalogue(false,{focus:false});return true;
  }
  const linked=reset||fresh||fromURL?{}:linkedState(route);
  showCatalogue(false,{focus:false});
  if(readingOpen)setReading(false);
  $('studio-menu').open=false;
  $('studio-connections').open=false;
  renderedDocument='';
  snapshotActive();
  mountAbort?.abort();
  if(active){active.api.pause?.();active.api.dispose?.();active=null;}
  const revision=++routeRevision;
  mountAbort=new AbortController();const signal=mountAbort.signal;
  content.replaceChildren();$('studio-error').hidden=true;$('studio-load').hidden=false;
  currentRoute={...route};currentModel=route.type==='model'?source:null;
  currentExperiment=experimentFor(route,series||(fromURL?new URL(location.href).searchParams.get('series'):currentExperiment?.id));
  if(currentExperiment)pathMemory.set(currentExperiment.id,{...route});
  currentEntry=route.type==='tool'?source:{...source,title:source.name,runtime:'frame'};
  updateHeader();
  let parameters,api;
  try {
    parameters={...currentEntry.defaultState,...(reset||fresh?{}:recall(route)),...linked,...(state||{})};
    
    
    if(currentEntry.id==='molecules'&&state?.hash){
      delete parameters.workspace;delete parameters.workspaceState;delete parameters.inputs;
    }
    if(fromURL&&currentEntry.runtime==='native')parameters={...parameters,...queryState()};
    if(reset)parameters={...currentEntry.defaultState};
    if(push)updateURL(route,currentEntry.runtime==='native'?parameters:null,{push:true});
    else if(reset)updateURL(route,currentEntry.runtime==='native'?parameters:null);
    const entry=currentEntry;
    if(entry.runtime==='native') {
      await Promise.all((entry.css||[]).map(ensureStyle));
      if(signal.aborted||revision!==routeRevision)return false;
      const module=await import(new URL(entry.module,document.baseURI).href);
      if(signal.aborted||revision!==routeRevision)return false;
      const mount=module[entry.exportName];if(typeof mount!=='function')throw new Error('工作区缺少可调用的挂载接口。');
      const container=element('div','studio-native');container.dataset.workspace=entry.id;content.append(container);
      api=await mount(container,{
        embedded:true,state:parameters,
        onStateChange:(snapshot,meta={})=>{
          if(revision!==routeRevision||signal.aborted||disposed)return;
          const next=parameterState(snapshot);queueNativeState(route,entry,next,meta);
        }
      });
      for(const method of ['getState','setParameters','resize','pause','resume','dispose'])if(typeof api?.[method]!=='function')throw new Error(`工作区生命周期接口不完整：${method}`);
    }else api=await mountFrame(entry,parameters,signal);
    if(signal.aborted||revision!==routeRevision){api?.dispose?.();return false;}
    active={route:{...route},entry,api};
    $('studio-load').hidden=true;
    remember(route,entry.runtime==='native'?parameterState(api.getState()):api.getState());
    if(entry.runtime==='native')updateURL(route,parameterState(api.getState()));
    setStandalone(entry,entry.runtime==='native'?parameterState(api.getState()):api.getState());
    syncActivity();
    api.resize();
    if(readingOpen)renderTheory();
    return true;
  }catch(error) {
    api?.dispose?.();
    if(error.name==='AbortError'||revision!==routeRevision)return false;
    content.replaceChildren();showError(error);console.error(error);return false;
  }
}
function showError(error) {
  $('studio-load').hidden=true;$('studio-error').hidden=false;$('studio-error-text').textContent=error.message||String(error);
}

async function readDocument(path) {
  const url=new URL(path,document.baseURI);url.hash='';
  if(!documents.has(url.href))documents.set(url.href,fetch(url).then(response=>{
    if(!response.ok)throw new Error(`讲义载入失败（HTTP ${response.status}）`);
    return response.text();
  }).then(text=>new DOMParser().parseFromString(text,'text/html')));
  return documents.get(url.href);
}
function importDocumentNode(source,path) {
  const clone=document.importNode(source,true);
  const base=new URL(path,document.baseURI);
  for(const item of [clone,...clone.querySelectorAll('*')]) {
    if(item.matches?.('script,style,iframe,form')){item.remove();continue;}
    for(const attribute of [...(item.attributes||[])])if(/^on/i.test(attribute.name))item.removeAttribute(attribute.name);
    if(item.id)item.id=`reading-${item.id}`;
    if(item.hasAttribute?.('src'))item.setAttribute('src',new URL(item.getAttribute('src'),base).href);
    if(item.tagName==='A'&&item.hasAttribute('href')) {
      const target=new URL(item.getAttribute('href'),base);
      if(!['http:','https:','mailto:'].includes(target.protocol)){item.removeAttribute('href');continue;}
      item.href=target.href;
      item.addEventListener('click',event=>{
        if(target.origin===base.origin&&target.pathname===base.pathname&&target.hash) {
          const destination=$(`reading-${decodeURIComponent(target.hash.slice(1))}`);
          if(destination){event.preventDefault();destination.scrollIntoView({block:'start'});return;}
        }
        interceptLocalLinks(event,base.href);
      });
    }
  }
  return clone;
}
async function renderTheory() {
  if(!readingOpen||!currentEntry)return;
  const revision=++documentRevision,host=$('studio-theory');
  const path=documentOverride||currentEntry.doc;
  if(path===renderedDocument&&host.childElementCount)return;
  window.MathJax?.typesetClear?.([host]);host.replaceChildren();
  const sections=$('studio-reading-section');sections.replaceChildren();
  $('studio-doc-link').hidden=!path;$('studio-doc-link').href=path||'docs.html';
  if(!path){host.append(element('p','platform-muted','此工具没有独立讲义。'));return;}
  host.append(element('p','platform-muted','读取讲义…'));
  try {
    const doc=await readDocument(path);
    if(revision!==documentRevision||!readingOpen)return;
    host.replaceChildren();
    const main=doc.querySelector('main');
    if(!main)throw new Error('讲义正文不可用。');
    for(const node of main.children) {
      if(node.matches('script,style,nav,.toc'))continue;
      host.append(importDocumentNode(node,path));
    }
    const first=element('option','',doc.querySelector('h1')?.textContent||'全文');first.value='';sections.append(first);
    for(const [index,heading] of [...host.querySelectorAll('h2')].entries()) {
      if(!heading.id)heading.id='reading-section-'+index;
      const option=element('option','',heading.textContent);option.value=heading.id;sections.append(option);
    }
    renderedDocument=path;
    await typesetMath(host);
    if(revision!==documentRevision||!readingOpen)return;
    $('studio-reading-scroll').scrollTop=0;
    const hash=new URL(path,document.baseURI).hash.slice(1);
    if(hash) {
      const id='reading-'+decodeURIComponent(hash);
      document.getElementById(id)?.scrollIntoView({block:'start'});
      if([...sections.options].some(option=>option.value===id))sections.value=id;
    }
  }catch(error) {
    if(revision!==documentRevision)return;
    renderedDocument='';host.replaceChildren(element('p','platform-muted',error.message));console.error(error);
  }
}

function routeFromLocation() {
  const query=new URL(location.href).searchParams;
  if(query.has('tool'))return {type:'tool',id:query.get('tool')};
  if(query.has('model'))return {type:'model',id:query.get('model')};
  return {type:'tool',id:'processing'};
}
function handleHostKeydown(event) {
    if(event.key==='Escape') {
      if($('studio-picker').open)return; 
      if($('studio-connections').open){$('studio-connections').open=false;$('studio-connections').querySelector('summary').focus();return;}
      if($('studio-menu').open){$('studio-menu').open=false;return;}
      if(readingOpen){setReading(false);$('studio-theory-toggle').focus();}
    }else if(event.key==='/'&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.target.closest('input,textarea,select,[contenteditable]')) {
      event.preventDefault();showCatalogue(true);
    }
}

function setupControls() {
  listen(content,'click',event=>interceptLocalLinks(event,document.baseURI));
  listen($('studio-rail-toggle'),'click',()=>showCatalogue(true));
  listen($('studio-picker-close'),'click',()=>showCatalogue(false));
  listen($('studio-picker'),'close',()=>{
    $('studio-rail-toggle').setAttribute('aria-expanded','false');syncActivity();
    
    const url=new URL(location.href);
    for(const key of ['catalog','q','topic','section','page'])url.searchParams.delete(key);
    if(url.searchParams.get('view')==='models'||url.searchParams.get('view')==='workspaces')url.searchParams.delete('view');
    history.replaceState(history.state,'',url);
  });
  listen($('studio-picker'),'click',event=>{
    if(event.target!==$('studio-picker'))return;
    const rect=$('studio-picker').getBoundingClientRect();
    if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)showCatalogue(false);
  });
  listen($('studio-search'),'input',renderCatalogue);
  const catalogueModes=document.querySelector('.studio-picker-modes');
  const selectMode=button=>{catalogueMode=button.dataset.catalogueMode;renderCatalogue();button.focus();};
  listen(catalogueModes,'click',event=>{const button=event.target.closest('[data-catalogue-mode]');if(button)selectMode(button);});
  listen(catalogueModes,'keydown',event=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    event.preventDefault();const buttons=[...catalogueModes.querySelectorAll('button')],index=buttons.findIndex(button=>button===document.activeElement);
    selectMode(buttons[event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length]);
  });
  listen($('studio-experiment-select'),'change',event=>{const step=currentExperiment?.steps[Number(event.target.value)];if(step)navigate(step.route,{state:step.state,series:currentExperiment.id});});
  listen($('studio-search'),'keydown',event=>{
    if(event.key==='ArrowDown') {
      event.preventDefault();[...$('studio-picker-results').querySelectorAll('a')].find(link=>!link.closest('[hidden]'))?.focus();
    }else if(event.key==='Enter') {
      const results=[...$('studio-picker-results').querySelectorAll('a')].filter(link=>!link.closest('[hidden]'));
      if(results.length===1){event.preventDefault();results[0].click();}
    }
  });
  listen($('studio-picker-results'),'keydown',event=>{
    if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
    const links=[...$('studio-picker-results').querySelectorAll('a')].filter(link=>!link.closest('[hidden]'));
    const index=links.indexOf(document.activeElement);if(index<0)return;
    event.preventDefault();
    const next=event.key==='Home'?0:event.key==='End'?links.length-1:event.key==='ArrowDown'?Math.min(links.length-1,index+1):Math.max(0,index-1);
    links[next]?.focus();
  });
  listen($('studio-theory-toggle'),'click',()=>setReading(!readingOpen,{focus:true}));
  listen($('studio-reading-section'),'change',event=>{
    const id=event.target.value;
    if(id)$(id)?.scrollIntoView({block:'start'});else $('studio-reading-scroll').scrollTop=0;
  });
  listen($('studio-integrated'),'click',()=>{if(currentModel?.materialStudy)navigate({type:'tool',id:currentModel.materialStudy});else{ $('studio-menu').open=false;showCatalogue(true,{domain:domainFor(currentRoute)}); }});
  listen($('studio-reload'),'click',()=>currentRoute&&navigate(currentRoute,{push:false,reset:true}));
  listen($('studio-retry'),'click',()=>navigate(currentRoute||routeFromLocation(),{push:false,fromURL:true}));
  listen($('studio-menu'),'click',event=>{if(event.target.closest('button,a'))$('studio-menu').open=false;});
  listen($('studio-menu'),'toggle',()=>{if($('studio-menu').open&&active)setStandalone(currentEntry,currentEntry.runtime==='native'?parameterState(active.api.getState()):active.api.getState());});
  listen($('studio-connections'),'toggle',()=>{if($('studio-connections').open){$('studio-menu').open=false;renderConnections();}syncActivity();});
  listen(document,'pointerdown',event=>{if(!$('studio-menu').contains(event.target))$('studio-menu').open=false;if(!$('studio-connections').contains(event.target))$('studio-connections').open=false;});
  listen(window,'popstate',()=>navigate(routeFromLocation(),{push:false,fromURL:true}));
  listen(window,'ml:themechange',()=>{
    if(active?.api.frame)syncFrameTheme(active.api.frame);
    active?.api.resize?.();
  });
  listen(document,'visibilitychange',()=>{if(document.hidden)snapshotActive();syncActivity();});
  listen(window,'pagehide',()=>{snapshotActive();active?.api.pause?.();});
  listen(window,'pageshow',event=>{if(event.persisted)syncActivity();});
  listen(document,'keydown',handleHostKeydown);
}

let resizeObserver;
try {
  registry=await loadRegistry();assertCatalogue(registry);assertExperiments(registry);
  modelByID=new Map(registry.models.map(model=>[model.id,model]));
  modelByPath=new Map(registry.models.map(model=>[new URL(model.path,document.baseURI).pathname,model]));
  workspaceByID=new Map(registry.workspaces.map(workspace=>[workspace.id,workspace]));
  workspaceByPath=new Map(registry.workspaces.map(workspace=>[new URL(workspace.path,document.baseURI).pathname,workspace]));
  setupControls();
  resizeObserver=new ResizeObserver(()=>active?.api.resize?.());resizeObserver.observe($('studio-viewport'));
  window.MaterialsLabStudio={
    selectModel:id=>navigate({type:'model',id}),
    selectTool:(id,state)=>navigate({type:'tool',id},{state}),
    getState:()=>({route:currentRoute,runtime:currentEntry?.runtime,ready:Boolean(active),state:active?.api.getState?.(),models:registry.models.length,topics:registry.groups.length,experiment:currentExperiment?.id,ui:{reading:readingOpen,catalogue:$('studio-picker').open,domain:catalogueDomain,catalogueMode}}),
    setParameters:parameters=>active?.api.setParameters(parameters),
    getObservables:()=>active?.api.getPhysics?.(),
    getConnections,followConnection,
    pause:()=>active?.api.pause?.(),resume:()=>active?.api.resume?.(),
    openCatalogue:options=>showCatalogue(true,options),
    showTheory:show=>setReading(show),
    switchCrystalView,
    dispose:()=>{
      if(disposed)return;disposed=true;snapshotActive();mountAbort?.abort();
      active?.api.dispose?.();active=null;resizeObserver.disconnect();hostEvents.abort();content.replaceChildren();
    }
  };
  const initialQuery=new URL(location.href).searchParams;
  await navigate(routeFromLocation(),{push:false,fromURL:true});
  if(initialQuery.get('catalog')==='1')showCatalogue(true,{domain:domainForChapter(initialQuery.get('topic')),query:initialQuery.get('q')||''});
}catch(error){showError(error);console.error(error);}
