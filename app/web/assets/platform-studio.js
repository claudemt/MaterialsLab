
import {element, loadRegistry, modelURL, workspaceURL, typesetMath} from './platform-common.js';
import {DOMAINS, MODULE_GROUPS, MODULE_ORDER, TOOL_LABELS, MODEL_LABELS, domainFor, domainForChapter, assertCatalogue} from './workspace-catalog.js';
import {EXPERIMENT_PATHS, MATERIAL_STUDIES, experimentFor, sameRoute, assertExperiments} from './experiment-paths.js';
import {PANEL_BY_WORKSPACE, panelForModel, panelsForChapter, panelCue} from './panel-registry.js';
import {materialConnections} from './materials-connections.mjs';
import {searchDocuments, documentCatalog} from './document-search.js';

const $=id=>document.getElementById(id);
const content=$('studio-content');
const shell=$('studio-shell');
const documents=new Map();
const stylesheets=new Map();
let registry, modelByID, modelByPath, workspaceByID, workspaceByPath;
let active=null, currentRoute=null, currentEntry=null, currentModel=null;
let mountAbort=null, routeRevision=0, documentRevision=0;
let readingOpen=false, readingMode='side', documentOverride='', renderedDocument='', catalogueDomain='structures';
try{if(localStorage.getItem('materialslab:reading-mode')==='float')readingMode='float';}catch{}
let currentExperiment=null,catalogueMode='materials';
let homeSearchRevision=0, pickerSearchRevision=0;
let homeChapterId='', pickerChapterId='', homeDocPath='', homeDocRevision=0;
let homeDocTitle='', readingDocTitle='';
let categories=[], chapterByID=new Map();
const HOME_SIDE={min:300,max:720,fallback:440,key:'materialslab:home-side-width'};
let homeSideWidth=0;
const docTitles=new Map();
let lectureCatalog=[];
const pathMemory=new Map();
const sharedContext={};
let disposed=false;
const stateMemory=new Map();
let pendingNativeState=null,nativeStateTimer=0;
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
    }catch{throw new Error('链接参数无效');}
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
  if(document.hidden||$('studio-picker').open||readingOpen)active.api.pause?.();
  else active.api.resume?.();
}
function showCatalogue(show,{focus=true,domain,query}={}) {
  const picker=$('studio-picker');
  $('studio-menu').open=false;
  if(show) {
    if(domain){catalogueDomain=domain;catalogueMode='experiments';}
    if(query!==undefined)$('studio-search').value=query;
    renderResources();
    renderCatalogue();
    if(!picker.open)picker.showModal();
    $('studio-rail-toggle').setAttribute('aria-expanded','true');
    if(focus)$('studio-search').focus({preventScroll:true});
  }else if(picker.open)picker.close();
  syncActivity();
}
function applyReadingMode(){
  const side=readingOpen&&readingMode==='side',float=readingOpen&&readingMode==='float';
  shell.classList.toggle('is-reading-side',side);
  shell.classList.toggle('is-reading-float',float);
  $('studio-reading-side').setAttribute('aria-pressed',String(readingMode==='side'));
  $('studio-reading-float').setAttribute('aria-pressed',String(readingMode==='float'));
  try{localStorage.setItem('materialslab:reading-mode',readingMode);}catch{}
}
function setReadingMode(mode){
  if(!['side','float'].includes(mode)||!readingOpen||readingMode===mode)return;
  readingMode=mode;applyReadingMode();
  requestAnimationFrame(()=>active?.api.resize?.());
}
function focusReadingSource(){
  const title=$('studio-title-toggle');
  (title.disabled?$('studio-rail-toggle'):title).focus();
}
function setReading(show,{path,focus=false,mode}={}) {
  if(path)documentOverride=path;
  if(show&&!documentOverride&&!entryDoc())return;
  if(show&&mode)readingMode=mode;
  readingOpen=show;
  shell.classList.toggle('is-reading',show);
  applyReadingMode();
  $('studio-reading').hidden=!show;
  $('studio-title-toggle').setAttribute('aria-pressed',String(show&&!$('studio-title-toggle').disabled));
  $('studio-menu').open=false;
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
const CATEGORY_TONES=[['#4d6a78','#edf3f6','#c6d4dc'],['#3e6a9e','#e9f1f9','#bfd3e8'],['#8a6f33','#f7f1e2','#e3d3ab'],['#a04a5c','#f9ebef','#e8c3cc'],['#6b5aa6','#f0ecfa','#d3c9ee']];
function buildCatalogue(){
  categories=[];
  const byCategory=new Map();
  for(const group of registry.groups){
    const title=group.category||'其他';
    if(!byCategory.has(title)){const entry={id:'category-'+byCategory.size,title,groups:[]};byCategory.set(title,entry);categories.push(entry);}
    byCategory.get(title).groups.push(group);
  }
  categoryByID=new Map(categories.map(category=>[category.id,category]));
  chapterByID=new Map(registry.groups.map(group=>[group.id,group]));
}
let categoryByID=new Map();
function categoryForChapter(id){return categories.find(category=>category.groups.some(group=>group.id===id))||categories[0]||{id:'',title:'',groups:[]};}
function applyTone(node,category){
  const index=Math.max(0,categories.indexOf(category)),[tone,soft,line]=CATEGORY_TONES[index%CATEGORY_TONES.length];
  node.style.setProperty('--cat',tone);node.style.setProperty('--cat-soft',soft);node.style.setProperty('--cat-line',line);
  if(category.id)node.dataset.category=category.id;
  return node;
}
function orderedWorkspaces(){
  const rank=new Map(MODULE_ORDER.map((id,index)=>[id,index]));
  return [...registry.workspaces].sort((a,b)=>(rank.get(a.id)??MODULE_ORDER.length)-(rank.get(b.id)??MODULE_ORDER.length)||String(a.id).localeCompare(String(b.id)));
}
function workspacesForChapter(id){return orderedWorkspaces().filter(workspace=>(workspace.topics||[]).includes(id));}
function chapterForRoute(route){
  if(!route)return '';
  if(route.type==='model')return chapterByID.get(String(route.id).slice(0,2))?.id||'';
  if(route.type==='tool')return workspaceByID.get(route.id)?.topics?.[0]||'';
  return '';
}
function chapterForDoc(path){
  const base=String(path||'').split('#')[0];
  for(const group of orderedGroups()){
    for(const id of group.models){if(modelByID.get(id)?.doc?.split('#')[0]===base)return group.id;}
    for(const workspace of workspacesForChapter(group.id)){if(workspace.doc?.split('#')[0]===base)return group.id;}
  }
  return '';
}
function chapterDocs(group){
  const seen=new Set(),list=[];
  const add=path=>{
    if(!path)return;
    const base=String(path).split('#')[0];
    if(seen.has(base))return;
    seen.add(base);
    list.push({path:base,title:docTitles.get(base)||group.docTitle||base.split('/').pop().replace(/\.html?$/,'')});
  };
  for(const id of group.models)add(modelByID.get(id)?.doc);
  if(!list.length)for(const workspace of workspacesForChapter(group.id))add(workspace.doc);
  return list;
}
function chapterDoc(group){return chapterDocs(group)[0]?.path||'';}
function entryDoc(entry=currentEntry,route=currentRoute){
  if(!entry)return '';
  if(entry.doc)return entry.doc;
  if(!route)return '';
  const chapter=route.type==='tool'?(entry.topics?.[0]||''):String(route.id).slice(0,2);
  const group=chapterByID.get(chapter);
  return group?chapterDoc(group):'';
}
function modelLabel(model){return MODEL_LABELS[model.id]||model.name||model.id;}
function markDirectoryLink(link,route){link.setAttribute('aria-current',String(currentRoute?.type===route.type&&currentRoute.id===route.id));}
function searchTerms(query){return [...new Set(String(query||'').toLocaleLowerCase().split(/\s+/).filter(Boolean))];}
function highlightText(value,terms){
  const source=String(value??''),fragment=document.createDocumentFragment();
  const lower=source.toLocaleLowerCase(),ranges=[];
  for(const term of terms){
    if(!term)continue;
    let from=0;
    for(;;){const index=lower.indexOf(term,from);if(index<0)break;ranges.push([index,index+term.length]);from=index+term.length;}
  }
  if(!ranges.length){fragment.append(source);return fragment;}
  ranges.sort((a,b)=>a[0]-b[0]);
  const merged=[];
  for(const range of ranges){
    const last=merged[merged.length-1];
    if(last&&range[0]<=last[1])last[1]=Math.max(last[1],range[1]);else merged.push([range[0],range[1]]);
  }
  let cursor=0;
  for(const [begin,finish] of merged){
    if(begin>cursor)fragment.append(source.slice(cursor,begin));
    fragment.append(element('mark','',source.slice(begin,finish)));cursor=finish;
  }
  if(cursor<source.length)fragment.append(source.slice(cursor));
  return fragment;
}
function collectMatches(query){
  const terms=searchTerms(query);
  if(!terms.length)return {terms,chapters:[],workspaces:[],models:[]};
  const match=value=>terms.every(term=>String(value||'').toLocaleLowerCase().includes(term));
  const chapters=orderedGroups().filter(group=>match(`${group.id} ${group.title} ${group.category||''} ${group.overview||''} ${(group.sections||[]).map(section=>section.title).join(' ')}`));
  const workspaces=orderedWorkspaces().filter(workspace=>{
    const panel=workspace.panel?PANEL_BY_WORKSPACE.get(workspace.id):null;
    const panelTerms=panel?`${panel.title} ${panel.models.map(id=>`${id} ${MODEL_LABELS[id]||''}`).join(' ')} ${Object.values(panel.cues||{}).join(' ')}`:'';
    return match(`${TOOL_LABELS[workspace.id]||workspace.title} ${workspace.title||''} ${workspace.name||''} ${(workspace.tags||[]).join(' ')} ${panelTerms}`);
  });
  const models=registry.models.filter(model=>match(`${model.id} ${modelLabel(model)} ${model.name||''} ${model.title||''} ${model.summary||''}`)).map(model=>{
    const label=String(modelLabel(model)).toLocaleLowerCase(),name=String(model.name||'').toLocaleLowerCase(),id=String(model.id).toLocaleLowerCase(),summary=String(model.summary||'').toLocaleLowerCase();
    let score=0;
    for(const term of terms){
      if(id.includes(term))score+=3;
      if(label.includes(term))score+=8;
      if(name.includes(term))score+=5;
      if(summary.includes(term))score+=1;
    }
    return {model,score};
  }).sort((a,b)=>b.score-a.score||a.model.id.localeCompare(b.model.id,undefined,{numeric:true})).map(item=>item.model);
  return {terms,chapters,workspaces,models};
}
function homeNavLink(tag,className,route,{state,series}={}) {
  const link=element(tag,className);
  link.href=route.type==='tool'?workspaceURL(route.id,state):modelURL(route.id);
  link.dataset.route=stateKey(route);
  link.addEventListener('click',event=>{
    if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    navigate(route,{state,series});
  });
  return link;
}
function orderedGroups(){
  return [...registry.groups].sort((a,b)=>(Number(a.id)||0)-(Number(b.id)||0)||String(a.id).localeCompare(String(b.id)));
}
function renderChapterList(host,activeId,onSelect){
  host.replaceChildren();
  const list=element('div','chapter-list');
  for(const group of orderedGroups()){
    const category=categoryForChapter(group.id);
    const button=applyTone(element('button','chapter-item'),category);
    button.type='button';button.dataset.chapter=group.id;
    button.append(element('span','chapter-item-dot'),element('code','',group.id),element('span','',group.title));
    button.title=`${category.title} | ${group.title}`;
    button.setAttribute('aria-current',String(group.id===activeId));
    button.addEventListener('click',()=>onSelect(group.id));
    list.append(button);
  }
  host.append(list);
}
function chapterTitle(group,onOpen){
  const title=element('h2','chapter-title'),category=categoryForChapter(group.id);
  const prefix=category.title?element('span','chapter-prefix',category.title+' | '):null;
  const path=onOpen?chapterDoc(group):'';
  if(path){
    const button=element('button','chapter-title-link');button.type='button';button.title='打开讲义';
    if(prefix)button.append(prefix);
    button.append(group.title);
    button.addEventListener('click',()=>onOpen(path));
    title.append(button);
  }else{
    if(prefix)title.append(prefix);
    title.append(group.title);
  }
  return title;
}
function renderHomeCategories(){renderChapterList($('home-categories'),homeChapterId,selectHomeChapter);}
function panelCard(panel){
  const link=homeNavLink('a','panel-card',{type:'tool',id:panel.workspace});
  link.dataset.panel=panel.id;
  markDirectoryLink(link,{type:'tool',id:panel.workspace});
  link.append(element('strong','panel-card-title',panel.title));
  return link;
}
function renderHomeChapter(){
  const host=$('home-chapter'),group=chapterByID.get(homeChapterId)||registry.groups[0];
  if(!group)return;
  applyTone(host,categoryForChapter(group.id));
  host.replaceChildren();
  const hero=element('header','chapter-hero');
  hero.append(chapterTitle(group,path=>openHomeDoc(path)));
  host.append(hero);
  const panel=panelsForChapter(group.id);
  if(panel.length){
    const sections=element('div','chapter-sections');
    const block=element('section','chapter-section chapter-panels');
    const grid=element('div','panel-grid');
    for(const item of panel)grid.append(panelCard(item));
    block.append(grid);sections.append(block);
    host.append(sections);
  }
}
function renderHomeBrowse(){
  const group=chapterByID.get(homeChapterId)||registry.groups[0];if(!group)return;
  homeChapterId=group.id;
  renderHomeCategories();renderHomeChapter();
  const path=homeDocPath||chapterDoc(group);
  homeDocPath=path;
  renderHomeDoc(path);
  $('home-chapter').scrollTop=0;
}
function selectHomeChapter(id){
  const group=chapterByID.get(id);if(!group)return;
  const doc=chapterDoc(group);
  if(homeChapterId===id&&homeDocPath===doc)return;
  homeChapterId=id;homeDocPath='';
  renderHomeBrowse();
}
function openHomeDoc(path){
  if(!path)return;
  homeDocPath=path;
  renderHomeDoc(path);
  if(window.matchMedia('(max-width:1080px)').matches)$('home-side')?.scrollIntoView({block:'start'});
}
function renderHomeDoc(path){
  const side=$('home-side');if(!side)return;
  const revision=++homeDocRevision;
  side.replaceChildren();
  homeDocTitle='';
  if(!path)return;
  const view=element('article','home-doc-view');view.id='home-doc-view';view.tabIndex=-1;
  const head=element('header','home-doc-head');
  const base=String(path).split('#')[0],hash=String(path).includes('#')?String(path).slice(String(path).indexOf('#')):'';
  const title=element('strong','home-doc-title',docTitles.get(base)||'讲义');title.id='home-doc-title';
  const expand=element('button','home-doc-expand');expand.type='button';expand.title='浮窗打开';expand.setAttribute('aria-label','浮窗打开');
  expand.innerHTML='<svg aria-hidden="true" viewBox="0 0 20 20"><rect x="3" y="4" width="14" height="12" rx="1.8"/><rect x="9.5" y="8.5" width="7.5" height="7.5" rx="1.2"/></svg>';
  head.append(title,expand);
  const body=element('div','home-doc-body');body.id='home-doc-body';
  view.append(head,body);side.append(view);
  body.append(element('p','platform-muted','载入中…'));
  expand.addEventListener('click',()=>setReading(true,{path:homeDocPath||path,mode:'float',focus:true}));
  readDocument(base).then(doc=>{
    if(revision!==homeDocRevision||homeDocPath!==path||!view.isConnected)return;
    const source=doc.querySelector('main');
    if(!source)throw new Error('讲义为空');
    body.replaceChildren();
    const heading=source.querySelector('h1')?.textContent;
    for(const node of source.children){if(node.matches('script,style,nav,.toc,h1'))continue;body.append(importDocumentNode(node,base,'side'));}
    title.textContent=heading||docTitles.get(base)||'讲义';
    homeDocTitle=title.textContent;
    typesetMath(body);
    const target=hash?body.querySelector('#'+CSS.escape('side-'+decodeURIComponent(hash.slice(1)))):null;
    if(target)target.scrollIntoView({block:'start'});else body.scrollTop=0;
  }).catch(error=>{
    if(revision!==homeDocRevision)return;
    body.replaceChildren(element('p','platform-muted',error.message));console.error(error);
  });
}
function resultSection(host,title,items,className=''){
  if(!items.length)return;
  const block=element('section','home-result-group');block.append(element('h3','',title));
  const grid=element('div','home-result-grid '+className);
  for(const item of items)grid.append(item);
  block.append(grid);host.append(block);
}
function resultChapterButton(group,terms,onSelect){
  const button=element('button','home-result-chapter');button.type='button';
  const title=element('strong');title.append(highlightText(group.title,terms));
  button.append(element('code','',group.id),title);
  button.title=`${group.category?group.category+' · ':''}${group.title}`;
  button.addEventListener('click',onSelect);
  return button;
}
function resultPanelLink(workspace,terms,{home=false}={}){
  const panel=workspace.panel?PANEL_BY_WORKSPACE.get(workspace.id):null;
  const link=home?homeNavLink('a','home-result-panel',{type:'tool',id:workspace.id}):routeLink('',{type:'tool',id:workspace.id});
  if(!home)link.className='home-result-panel';
  const title=element('strong');title.append(highlightText(panel?.title||workspace.title||TOOL_LABELS[workspace.id]||workspace.id,terms));link.append(title);
  return link;
}
function resultDocs(results,limit=4){
  const seen=new Set(),items=[];
  for(const item of results){
    const base=String(item.path||'').split('#')[0];
    if(!base||seen.has(base))continue;
    seen.add(base);items.push(item);
    if(items.length>=limit)break;
  }
  return items;
}
function resultDocButton(item,terms,onOpen,{link=false}={}){
  const node=element(link?'a':'button','home-result-doc'+(link?' studio-document-result':''));
  if(link){node.href=new URL(item.path,document.baseURI).href;node.addEventListener('click',event=>{if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();onOpen();});}
  else{node.type='button';node.addEventListener('click',onOpen);}
  const head=element('span','home-result-doc-head');
  const title=element('strong');title.append(highlightText(item.title,terms));head.append(title);
  const section=String(item.section||'').trim();
  if(section&&section!==item.title){const label=element('span','home-result-doc-section');label.append(highlightText(section,terms));head.append(label);}
  node.append(head);
  if(item.excerpt){const small=element('small','');small.append(highlightText(item.excerpt,terms));node.append(small);}
  node.title=item.excerpt||item.title;
  return node;
}
function renderSearchMatches(host,raw,{home=false,revision,isCurrent,docsId='',emptyClass,linkDocs=false,resetScroll=false,onChapter,openDoc}){
  host.replaceChildren();
  const {terms,chapters,workspaces,models}=collectMatches(raw);
  const resultLink=route=>home?homeNavLink('a','',route):routeLink('',route);
  const chapterLinks=chapters.map(group=>resultChapterButton(group,terms,()=>onChapter(group)));
  const panelLinks=workspaces.filter(workspace=>workspace.panel).map(workspace=>resultPanelLink(workspace,terms,{home}));
  const toolLinks=workspaces.filter(workspace=>!workspace.panel).map(workspace=>{
    const link=resultLink({type:'tool',id:workspace.id});
    link.append(highlightText(TOOL_LABELS[workspace.id]||workspace.title,terms));return link;
  });
  const modelLinks=models.map(model=>{
    const link=resultLink({type:'model',id:model.id});
    link.append(element('code','',model.id),highlightText(modelLabel(model),terms));return link;
  });
  resultSection(host,'专题',chapterLinks,'is-chapters');
  resultSection(host,'面板',panelLinks,'is-panels');
  resultSection(host,'模块',toolLinks);
  resultSection(host,'模型',modelLinks);
  const docGroup=element('section','home-result-group');docGroup.append(element('h3','','讲义'));docGroup.hidden=true;
  const docs=element('div','home-result-docs');if(docsId)docs.id=docsId;docGroup.append(docs);host.append(docGroup);
  const empty=element('p',emptyClass,'无结果');empty.hidden=Boolean(chapters.length||workspaces.length||models.length);host.append(empty);
  searchDocuments(raw,{limit:8}).then(results=>{
    if(!isCurrent(revision))return;
    const unique=resultDocs(results);
    for(const item of unique)docs.append(resultDocButton(item,terms,()=>openDoc(item),{link:linkDocs}));
    docGroup.hidden=!unique.length;
    empty.hidden=Boolean(unique.length||chapters.length||workspaces.length||models.length);
  }).catch(error=>{if(isCurrent(revision))docGroup.hidden=true;console.error('讲义索引载入失败',error);});
  if(resetScroll)host.scrollTop=0;
}
function renderCatalogue(){
  if(!registry)return;
  const picker=$('studio-picker'),query=$('studio-search').value.trim(),host=$('studio-picker-results');
  picker.classList.toggle('is-searching',Boolean(query));
  if(!query){
    const group=chapterByID.get(pickerChapterId)||registry.groups[0];if(!group)return;
    pickerChapterId=group.id;
    renderChapterList($('picker-tree'),pickerChapterId,id=>{pickerChapterId=id;renderCatalogue();});
    renderPickerChapter(host,group);
    host.scrollTop=0;return;
  }
  const revision=++pickerSearchRevision;
  renderSearchMatches(host,query,{
    revision,isCurrent:r=>r===pickerSearchRevision,docsId:'studio-document-results',emptyClass:'studio-empty',linkDocs:true,resetScroll:true,
    onChapter:group=>{pickerChapterId=group.id;$('studio-search').value='';renderCatalogue();},
    openDoc:item=>{showCatalogue(false,{focus:false});setReading(true,{path:item.path,focus:true});}
  });
}
function renderPickerChapter(host,group){
  applyTone(host,categoryForChapter(group.id));
  host.replaceChildren();
  const hero=element('header','chapter-hero');
  hero.append(chapterTitle(group,path=>{
    showCatalogue(false,{focus:false});
    setReading(true,{path,focus:true,mode:currentRoute?readingMode:'float'});
  }));
  host.append(hero);
  const panels=panelsForChapter(group.id);
  if(panels.length){
    const block=element('section','chapter-section chapter-panels');
    const grid=element('div','panel-grid');
    for(const panel of panels)grid.append(panelCard(panel));
    block.append(grid);host.append(block);
  }
  if(catalogueMode==='materials'){
    const block=element('section','chapter-section chapter-experiments');
    block.append(element('h3','','综合实验'));
    const list=element('div','studio-experiment-list');list.id='studio-experiment-list';
    for(const study of MATERIAL_STUDIES){
      const link=routeLink(study.title,{type:'tool',id:study.id},undefined,{series:'materials'});
      link.dataset.experiment='materials';
      link.setAttribute('aria-current',String(currentRoute?.type==='tool'&&currentRoute.id===study.id));
      list.append(link);
    }
    block.append(list);host.append(block);
  }
}
function resourceGroups(){
  const groups=MODULE_GROUPS.map(group=>({id:group.id,title:group.title,items:group.tools.map(id=>workspaceByID.get(id)).filter(Boolean)})).filter(group=>group.items.length);
  const listed=new Set(MODULE_GROUPS.flatMap(group=>group.tools));
  const rest=orderedWorkspaces().filter(workspace=>!listed.has(workspace.id)&&!workspace.panel&&workspace.id!=='docs');
  if(rest.length)groups.push({id:'more',title:'其他',items:rest});
  return groups;
}
function renderResources() {
  const target=$('studio-resources');target.replaceChildren();
  for(const group of resourceGroups()){
    const segment=element('span','resource-group');segment.dataset.group=group.id;
    segment.append(element('span','module-group-label',group.title));
    for(const workspace of group.items){
      const id=workspace.id,label=TOOL_LABELS[id]||workspace.title||id;
      const link=routeLink(label,{type:'tool',id});
      link.className='module-link';link.dataset.module=id;link.title=workspace.title&&workspace.title!==label?workspace.title:label;
      segment.append(link);
    }
    target.append(segment);
  }
}
function renderExperimentNavigation(){
  const host=$('studio-experiment-steps'),select=$('studio-experiment-select');host.replaceChildren();select.replaceChildren();
  $('studio-experiment').hidden=readingOpen||!currentExperiment;
  if(!currentExperiment)return;
  const total=currentExperiment.steps.length;
  select.title=currentExperiment.title||'关联实验';
  for(const [index,step] of currentExperiment.steps.entries()){
    const selected=sameRoute(step.route,currentRoute);
    const link=routeLink(step.label,step.route,step.state,{series:currentExperiment.id});
    link.dataset.step=String(index);link.setAttribute('aria-current',selected?'step':'false');
    if(step.route.type==='tool'&&['structures','diffraction'].includes(step.route.id)&&currentRoute.type==='tool'&&['structures','diffraction'].includes(currentRoute.id)&&!selected)link.id='studio-peer';
    host.append(link);
    const option=element('option','',`${index+1}/${total} ${step.label}`);option.value=String(index);option.selected=selected;select.append(option);
  }
}
function updateHeader() {
  const entry=currentEntry;
  const label=currentRoute.type==='tool'?TOOL_LABELS[currentRoute.id]||entry.title:MODEL_LABELS[currentRoute.id]||entry.name;
  const heading=label;
  $('studio-model-title').textContent=heading;
  $('studio-rail-toggle').setAttribute('aria-label',heading+'，打开目录');
  document.title=label+' · MaterialsLab';
  catalogueDomain=currentExperiment?.id==='materials'?domainFor(currentRoute):currentExperiment?.domain||domainFor(currentRoute);
  $('studio-search').value='';documentOverride='';
  const doc=entryDoc(entry,currentRoute),titleButton=$('studio-title-toggle');
  titleButton.disabled=!doc;
  titleButton.title=doc?'打开讲义':'';
  titleButton.setAttribute('aria-pressed',String(Boolean(doc&&readingOpen)));
  $('studio-home-toggle').hidden=false;
  $('studio-menu').hidden=false;
  renderExperimentNavigation();
  setStandalone(entry);
  renderResources();
}
function renderHomeResources(){
  const host=$('home-modules');if(!host)return;host.replaceChildren();
  for(const group of resourceGroups()){
    const segment=element('div','module-group');segment.dataset.group=group.id;segment.setAttribute('role','group');segment.setAttribute('aria-label',group.title);
    segment.append(element('span','module-group-label',group.title));
    for(const workspace of group.items){
      const id=workspace.id,label=TOOL_LABELS[id]||workspace.title||id;
      const link=homeNavLink('a','module-link',{type:'tool',id});
      link.textContent=label;link.dataset.module=id;link.title=workspace.title&&workspace.title!==label?workspace.title:label;
      segment.append(link);
    }
    host.append(segment);
  }
}
function navigateHome({push=true}={}) {
  if(disposed)return false;
  if(readingOpen)setReading(false);
  showCatalogue(false,{focus:false});
  $('studio-menu').open=false;
  snapshotActive();
  mountAbort?.abort();mountAbort=null;
  if(active){active.api.pause?.();active.api.dispose?.();active=null;}
  const lastWorkspace=currentRoute?.type==='tool'?workspaceByID.get(currentRoute.id):null;
  const lastChapter=lastWorkspace?.topics?.includes(homeChapterId)?homeChapterId:chapterForRoute(currentRoute);
  if(lastChapter)homeChapterId=lastChapter;
  homeDocPath='';homeDocTitle='';homeDocRevision++;
  currentRoute=null;currentEntry=null;currentModel=null;currentExperiment=null;
  renderedDocument='';documentOverride='';
  content.replaceChildren();$('studio-error').hidden=true;$('studio-load').hidden=true;
  shell.classList.add('is-home');
  $('studio-home-toggle').hidden=true;
  $('studio-experiment').hidden=true;
  $('studio-menu').hidden=true;
  $('studio-model-title').textContent='MaterialsLab';
  $('studio-rail-toggle').setAttribute('aria-label','MaterialsLab，浏览目录');
  $('studio-title-toggle').disabled=true;
  $('studio-title-toggle').title='';
  $('studio-title-toggle').setAttribute('aria-pressed','false');
  document.title='MaterialsLab';
  $('home-search').value='';
  const url=new URL(location.href);url.search='';url.hash='';
  history[push?'pushState':'replaceState']({route:null},'',url);
  renderHome();
  syncActivity();
  return true;
}
function renderHome() {
  if(!registry)return;
  renderHomeResources();
  const raw=$('home-search').value.trim();
  const query=raw.toLocaleLowerCase();
  const browse=$('home-browse'),results=$('home-results');
  browse.hidden=Boolean(query);results.hidden=!query;
  if(query){renderHomeResults(raw);return;}
  renderHomeBrowse();
}
function renderHomeResults(raw) {
  const revision=++homeSearchRevision;
  renderSearchMatches($('home-results'),raw,{
    home:true,revision,isCurrent:r=>r===homeSearchRevision,emptyClass:'home-empty',
    onChapter:group=>{$('home-search').value='';selectHomeChapter(group.id);renderHome();},
    openDoc:item=>{
      $('home-search').value='';
      const chapter=chapterForDoc(item.path);
      if(chapter)homeChapterId=chapter;
      homeDocPath=item.path;
      renderHome();
      const view=document.querySelector('#home-side .home-doc-view');
      if(view){view.focus({preventScroll:true});if(window.matchMedia('(max-width:1080px)').matches)view.scrollIntoView({block:'start'});}
    }
  });
}
function connectionState() {
  const snapshot=active?.api.getState?.()||{};
  const raw=snapshot.workspaceState||snapshot;
  return {...parameterState(raw),...(raw.ui||{}),...(raw.view?{view:raw.view}:{}),...(raw.mode?{mode:raw.mode}:{})};
}
function getConnections() {
  
  
  return materialConnections(currentRoute,connectionState());
}
async function followConnection(id) {
  const connection=getConnections().find(item=>item.id===id);
  if(!connection?.enabled)return false;
  if(!await navigate(connection.route,{fresh:true}))return false;
  await active.api.setParameters(connection.patch);
  active.api.resize?.();
  snapshotActive();
  const snapshot=currentEntry.runtime==='native'?parameterState(active.api.getState()):active.api.getState();
  if(currentEntry.runtime==='native')updateURL(currentRoute,snapshot);
  setStandalone(currentEntry,snapshot);
  return true;
}


async function ensureStyle(path) {
  if(stylesheets.has(path))return stylesheets.get(path);
  const pending=new Promise((resolve,reject)=>{
    const link=document.createElement('link');link.rel='stylesheet';link.href=new URL(path,document.baseURI).href;
    link.onload=()=>resolve();link.onerror=()=>reject(new Error(`样式载入失败：${path}`));
    document.head.append(link);
  });
  stylesheets.set(path,pending);
  return pending;
}
function syncFrameTheme(frame) {
  try{
    const win=frame.contentWindow,doc=frame.contentDocument;
    doc.body?.classList.add('light-theme');
    doc.documentElement?.classList.add('light-theme');
    if(win.MSE3D&&win.MSE3D.theme!=='light')win.MSE3D.toggleTheme();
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
function openInternalTarget(target) {
  if(target.origin!==location.origin)return false;
  if([new URL('index.html',document.baseURI).pathname,new URL('.',document.baseURI).pathname].includes(target.pathname)) {
    const query=target.searchParams;
    const route=query.has('tool')?{type:'tool',id:query.get('tool')}:query.has('model')?{type:'model',id:query.get('model')}:null;
    if(route)navigate(route,{state:{...queryState(query),...(target.hash?{hash:target.hash}:{})},series:query.get('series')||undefined});
    else navigateHome({push:true});
    return true;
  }
  const model=modelByPath.get(target.pathname);
  if(model){navigate({type:'model',id:model.id},{state:target.hash?{hash:target.hash}:undefined,series:target.searchParams.get('series')||undefined});return true;}
  const workspace=workspaceByPath.get(target.pathname);
  if(workspace){navigate({type:'tool',id:workspace.id},{state:{...queryState(target.searchParams),...(target.hash?{hash:target.hash}:{})},series:target.searchParams.get('series')||undefined});return true;}
  if(target.pathname.startsWith(new URL('docs/',document.baseURI).pathname)) {
    setReading(true,{path:target.pathname+target.hash,focus:true});return true;
  }
  return false;
}
function interceptLocalLinks(event,base) {
  const anchor=event.target.closest?.('a[href]');
  if(!anchor||event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||anchor.target==='_blank'||anchor.hasAttribute('download'))return;
  let target;try{target=new URL(anchor.getAttribute('href'),base);}catch{return;}
  if(!openInternalTarget(target))return;
  event.preventDefault();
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
      if(entry.id==='quiz'&&win.MaterialsLabQuiz?.getState)return {workspace:'quiz',workspaceState:win.MaterialsLabQuiz.getState(),hash:win.location.hash};
      if(entry.id==='molecules'&&win.MaterialsLabMolecules)return {workspace:'molecules',workspaceState:win.MaterialsLabMolecules.getState(),hash:win.location.hash};
      if(win.MaterialsLabExperiment?.getState)return {workspace:'experiment',experiment:entry.id,workspaceState:win.MaterialsLabExperiment.getState(),hash:win.location.hash};
      return {inputs:formSnapshot(frame.contentDocument),hash:win.location.hash,scrollY:win.scrollY,pageTitle:win.document.title,path:win.location.pathname};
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
    const timer=setTimeout(()=>reject(new Error('页面载入超时')),45000);
    const abort=()=>{clearTimeout(timer);api.dispose();reject(new DOMException('Aborted','AbortError'));};
    signal.addEventListener('abort',abort,{once:true});
    frame.addEventListener('load',async()=>{
      if(closed)return;
      const revision=++loadRevision;ready=false;
      try{
        if(!frame.contentDocument?.body)throw new Error('页面无法访问');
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
    frame.addEventListener('error',()=>{clearTimeout(timer);reject(new Error('页面载入失败'));},{once:true});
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
  if(!source){showError(new Error('目标不存在'));return false;}
  shell.classList.remove('is-home');
  if(active&&sameRoute(route,currentRoute)&&!reset&&!fresh&&!fromURL&&!state){
    currentExperiment=experimentFor(route,series||currentExperiment?.id);updateHeader();
    const snapshot=currentEntry.runtime==='native'?parameterState(active.api.getState()):active.api.getState();
    remember(route,snapshot);updateURL(route,currentEntry.runtime==='native'?snapshot:null);showCatalogue(false,{focus:false});return true;
  }
  const linked=reset||fresh||fromURL?{}:linkedState(route);
  showCatalogue(false,{focus:false});
  if(readingOpen)setReading(false);
  $('studio-menu').open=false;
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
    if(!response.ok)throw new Error(`讲义载入失败：HTTP ${response.status}`);
    return response.text();
  }).then(text=>new DOMParser().parseFromString(text,'text/html')));
  return documents.get(url.href);
}
function internalTargetInfo(target) {
  if(target.origin!==location.origin)return null;
  if([new URL('index.html',document.baseURI).pathname,new URL('.',document.baseURI).pathname].includes(target.pathname)) {
    const query=target.searchParams;
    if(query.has('model')) {
      const model=modelByID.get(query.get('model'));
      if(model)return {type:'model',model};
    }
    if(query.has('tool')) {
      const workspace=workspaceByID.get(query.get('tool'));
      if(workspace)return {type:'tool',workspace};
    }
    return null;
  }
  const model=modelByPath.get(target.pathname);
  if(model)return {type:'model',model};
  const workspace=workspaceByPath.get(target.pathname);
  if(workspace)return {type:'tool',workspace};
  return null;
}
function importDocumentNode(source,path,prefix='reading') {
  const clone=document.importNode(source,true);
  const base=new URL(path,document.baseURI);
  for(const item of [clone,...clone.querySelectorAll('*')]) {
    if(item.matches?.('script,style,iframe,form')){item.remove();continue;}
    for(const attribute of [...(item.attributes||[])])if(/^on/i.test(attribute.name))item.removeAttribute(attribute.name);
    if(item.id)item.id=`${prefix}-${item.id}`;
    if(item.hasAttribute?.('src'))item.setAttribute('src',new URL(item.getAttribute('src'),base).href);
    if(item.tagName==='A'&&item.hasAttribute('href')) {
      const target=new URL(item.getAttribute('href'),base);
      if(!['http:','https:','mailto:'].includes(target.protocol)){item.removeAttribute('href');continue;}
      item.href=target.href;
      const internal=internalTargetInfo(target);
      if(internal?.type==='model') {
        item.dataset.docModel=internal.model.id;
        const url=new URL(modelURL(internal.model.id),document.baseURI);
        const series=target.searchParams.get('series');if(series)url.searchParams.set('series',series);
        if(target.hash)url.hash=target.hash;
        item.href=url.href;
      }else if(internal?.type==='tool') {
        item.dataset.docTool=internal.workspace.id;
        let state={};try{state=queryState(target.searchParams);}catch{}
        const url=new URL(workspaceURL(internal.workspace.id,state),document.baseURI);
        const series=target.searchParams.get('series');if(series)url.searchParams.set('series',series);
        if(target.hash)url.hash=target.hash;
        item.href=url.href;
      }
      item.addEventListener('click',event=>{
        if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
        if(target.origin===base.origin&&target.pathname===base.pathname&&target.hash) {
          const destination=$(`${prefix}-${decodeURIComponent(target.hash.slice(1))}`);
          if(destination){event.preventDefault();destination.scrollIntoView({block:'start'});return;}
        }
        if(openInternalTarget(target))event.preventDefault();
      });
    }
  }
  return clone;
}
function populateReadingDocs(){
  const select=$('studio-reading-doc');if(!select)return;
  select.replaceChildren();
  const placeholder=element('option','','选择讲义');placeholder.value='';select.append(placeholder);
  for(const [index,doc] of lectureCatalog.entries()){
    const number=/docs\/(\d{2})/.exec(doc.path)?.[1]||String(index+1).padStart(2,'0');
    const option=element('option','',`${number} ${doc.title}`);option.value=doc.path;select.append(option);
  }
}
function syncReadingDocSelect(path){
  const select=$('studio-reading-doc');if(!select)return;
  if(!path){select.value='';return;}
  const pathname=new URL(String(path).split('#')[0],document.baseURI).pathname;
  const match=[...select.options].find(option=>option.value&&new URL(option.value,document.baseURI).pathname===pathname);
  select.value=match?match.value:'';
}
function richDocumentAnchor(host,selector) {
  const links=[...host.querySelectorAll(selector)];
  const blockOf=link=>link.closest('p,li,tr');
  return links.find(link=>{const block=blockOf(link);return block&&block.textContent.trim()!==link.textContent.trim();})||links[0]||null;
}
function readingLocationTarget(path,host) {
  const hash=new URL(path,document.baseURI).hash.slice(1);
  if(hash) {
    const id='reading-'+decodeURIComponent(hash);
    const heading=document.getElementById(id);
    if(heading)return {target:heading,section:id};
  }
  if((documentOverride||currentEntry?.doc)===entryDoc()) {
    if(currentRoute?.type==='model') {
      const link=richDocumentAnchor(host,`a[data-doc-model="${CSS.escape(currentRoute.id)}"]`);
      if(link)return {target:link.closest('p,li,tr')||link,section:''};
      const fallback=modelByID.get(currentRoute.id)?.docSectionId;
      if(fallback) {
        const id='reading-'+fallback,heading=document.getElementById(id);
        if(heading)return {target:heading,section:id};
      }
    }else if(currentRoute?.type==='tool') {
      const link=richDocumentAnchor(host,`a[data-doc-tool="${CSS.escape(currentRoute.id)}"]`);
      if(link)return {target:link.closest('p,li,tr')||link,section:''};
    }
  }
  return null;
}
function applyReadingLocation(path,host) {
  $('studio-reading-scroll').scrollTop=0;
  const location=readingLocationTarget(path,host);
  if(!location)return;
  location.target.scrollIntoView({block:'start'});
  if(location.section) {
    const sections=$('studio-reading-section');
    if([...sections.options].some(option=>option.value===location.section))sections.value=location.section;
  }
}
async function renderTheory() {
  if(!readingOpen)return;
  const revision=++documentRevision,host=$('studio-theory');
  const path=documentOverride||currentEntry?.doc;
  syncReadingDocSelect(path);
  if(path===renderedDocument&&host.childElementCount){applyReadingLocation(path,host);return;}
  if(path!==renderedDocument)readingDocTitle='';
  window.MathJax?.typesetClear?.([host]);host.replaceChildren();
  const sections=$('studio-reading-section');sections.replaceChildren();
  if(!path){host.append(element('p','platform-muted','无独立讲义'));return;}
  host.append(element('p','platform-muted','载入中…'));
  try {
    const doc=await readDocument(path);
    if(revision!==documentRevision||!readingOpen)return;
    host.replaceChildren();
    const main=doc.querySelector('main');
    if(!main)throw new Error('讲义为空');
    for(const node of main.children) {
      if(node.matches('script,style,nav,.toc'))continue;
      host.append(importDocumentNode(node,path));
    }
    const heading=doc.querySelector('h1')?.textContent;
    readingDocTitle=heading||docTitles.get(String(path).split('#')[0])||'';
    const first=element('option','','全文');first.value='';sections.append(first);
    for(const [index,heading] of [...host.querySelectorAll('h2')].entries()) {
      if(!heading.id)heading.id='reading-section-'+index;
      const option=element('option','',heading.textContent);option.value=heading.id;sections.append(option);
    }
    renderedDocument=path;
    await typesetMath(host);
    if(revision!==documentRevision||!readingOpen)return;
    applyReadingLocation(path,host);
  }catch(error) {
    if(revision!==documentRevision)return;
    renderedDocument='';host.replaceChildren(element('p','platform-muted',error.message));console.error(error);
  }
}

function routeFromLocation() {
  const query=new URL(location.href).searchParams;
  if(query.has('tool'))return {type:'tool',id:query.get('tool')};
  if(query.has('model'))return {type:'model',id:query.get('model')};
  return null;
}
function handleHostKeydown(event) {
    if(event.key==='Escape') {
      if($('studio-picker').open)return; 
      if($('studio-menu').open){$('studio-menu').open=false;return;}
      if(readingOpen){setReading(false);focusReadingSource();}
    }else if(event.key==='/'&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!event.target.closest('input,textarea,select,[contenteditable]')) {
      event.preventDefault();
      if(currentRoute)showCatalogue(true);else $('home-search').focus();
    }
}

function homeSideBounds(browse){
  const width=browse?.clientWidth||0;
  const max=width?Math.max(HOME_SIDE.min,Math.min(HOME_SIDE.max,width-630)):HOME_SIDE.max;
  return {min:Math.min(HOME_SIDE.min,max),max};
}
function applyHomeSideWidth(width,{save=false}={}){
  const browse=$('home-browse'),splitter=$('home-splitter');if(!browse||!splitter)return;
  const bounds=homeSideBounds(browse),clamped=Math.round(Math.max(bounds.min,Math.min(bounds.max,width)));
  homeSideWidth=clamped;
  browse.style.setProperty('--home-side-width',`${clamped}px`);
  splitter.setAttribute('aria-valuemin',String(bounds.min));splitter.setAttribute('aria-valuemax',String(bounds.max));splitter.setAttribute('aria-valuenow',String(clamped));
  if(save)try{localStorage.setItem(HOME_SIDE.key,String(clamped));}catch{}
}
function setupHomeResize(){
  const browse=$('home-browse'),splitter=$('home-splitter');if(!browse||!splitter)return;
  let saved=NaN;try{saved=Number(localStorage.getItem(HOME_SIDE.key));}catch{}
  if(Number.isFinite(saved)&&saved>0)applyHomeSideWidth(saved);
  let activePointer=null;
  const end=event=>{
    if(activePointer===null||event.pointerId!==activePointer)return;
    activePointer=null;browse.classList.remove('is-resizing');
    if(splitter.hasPointerCapture?.(event.pointerId))splitter.releasePointerCapture(event.pointerId);
    if(homeSideWidth)applyHomeSideWidth(homeSideWidth,{save:true});
  };
  listen(splitter,'pointerdown',event=>{
    if(event.button!==0)return;
    activePointer=event.pointerId;splitter.setPointerCapture?.(event.pointerId);
    browse.classList.add('is-resizing');event.preventDefault();
  });
  listen(splitter,'pointermove',event=>{
    if(activePointer===null||event.pointerId!==activePointer)return;
    applyHomeSideWidth(browse.getBoundingClientRect().right-event.clientX-2);
  });
  listen(splitter,'pointerup',end);
  listen(splitter,'pointercancel',end);
  listen(splitter,'dblclick',()=>applyHomeSideWidth(HOME_SIDE.fallback,{save:true}));
  listen(splitter,'keydown',event=>{
    const step=event.shiftKey?48:24;
    const side=$('home-side');
    const current=homeSideWidth||Math.round(side?.getBoundingClientRect().width||HOME_SIDE.fallback);
    if(event.key==='ArrowLeft'){event.preventDefault();applyHomeSideWidth(current+step,{save:true});}
    else if(event.key==='ArrowRight'){event.preventDefault();applyHomeSideWidth(current-step,{save:true});}
    else if(event.key==='Home'){event.preventDefault();applyHomeSideWidth(HOME_SIDE.fallback,{save:true});}
  });
  listen(window,'resize',()=>{if(homeSideWidth&&browse.clientWidth)applyHomeSideWidth(homeSideWidth);});
}
function setupControls() {
  setupHomeResize();
  listen(content,'click',event=>interceptLocalLinks(event,document.baseURI));
  listen($('studio-home-toggle'),'click',()=>navigateHome());
  listen($('studio-title-toggle'),'click',()=>{
    const doc=entryDoc();if(!doc)return;
    if(readingOpen&&(documentOverride||doc)===doc)setReading(false);
    else setReading(true,{path:doc,focus:true});
  });
  listen($('studio-reading-back'),'click',()=>{setReading(false);focusReadingSource();});
  listen($('studio-reading-side'),'click',()=>setReadingMode('side'));
  listen($('studio-reading-float'),'click',()=>setReadingMode('float'));
  listen($('home-search'),'input',renderHome);
  listen($('home-search'),'keydown',event=>{
    if(event.key==='Escape'&&$('home-search').value){event.preventDefault();$('home-search').value='';renderHome();return;}
    if(event.key==='ArrowDown'){
      const first=$('home-results').querySelector('a,button');
      if(first){event.preventDefault();first.focus();}
    }else if(event.key==='Enter'&&!event.isComposing){
      const first=$('home-results').querySelector('a,button');
      if(first){event.preventDefault();first.click();}
    }
  });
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
  listen($('studio-reading-doc'),'change',event=>{
    const path=event.target.value;if(!path)return;
    const current=documentOverride||currentEntry?.doc||'';
    const same=current&&new URL(String(current).split('#')[0],document.baseURI).pathname===new URL(path,document.baseURI).pathname;
    if(same){
      $('studio-reading-scroll').scrollTop=0;
      $('studio-reading-section').value='';
      return;
    }
    setReading(true,{path});
  });
  listen($('studio-reading-section'),'change',event=>{
    const id=event.target.value;
    if(id)$(id)?.scrollIntoView({block:'start'});else $('studio-reading-scroll').scrollTop=0;
  });
  listen($('studio-reload'),'click',()=>currentRoute&&navigate(currentRoute,{push:false,reset:true}));
  listen($('studio-retry'),'click',()=>{const route=currentRoute||routeFromLocation();if(route)navigate(route,{push:false,fromURL:true});});
  listen($('studio-menu'),'click',event=>{if(event.target.closest('button,a'))$('studio-menu').open=false;});
  listen($('studio-menu'),'toggle',()=>{if($('studio-menu').open&&active)setStandalone(currentEntry,currentEntry.runtime==='native'?parameterState(active.api.getState()):active.api.getState());});
  listen(document,'pointerdown',event=>{if(!$('studio-menu').contains(event.target))$('studio-menu').open=false;});
  listen(window,'popstate',()=>{const route=routeFromLocation();if(route)navigate(route,{push:false,fromURL:true});else navigateHome({push:false});});
  listen(window,'ml:themechange',()=>{
    if(active?.api.frame)syncFrameTheme(active.api.frame);
    active?.api.resize?.();
  });
  listen(document,'visibilitychange',()=>{if(document.hidden)snapshotActive();syncActivity();});
  listen(window,'pagehide',()=>{snapshotActive();active?.api.pause?.();});
  listen(window,'pageshow',event=>{if(event.persisted)syncActivity();});
  listen(document,'keydown',handleHostKeydown);
}

function compactText(value,limit=240){const text=String(value??'').replace(/\s+/g,' ').trim();return text.length>limit?text.slice(0,limit)+'…':text;}
function chapterContext(id){
  const group=chapterByID.get(id);if(!group)return null;
  const category=categoryForChapter(group.id);
  return {id:group.id,title:group.title,category:category?.title||'',label:`${group.id} ${category?.title?category.title+' | ':''}${group.title}`};
}
function currentHeading(container,scroller,selector){
  if(!container||!scroller)return '';
  const headings=[...container.querySelectorAll(selector)];if(!headings.length)return '';
  const scrollerRect=scroller.getBoundingClientRect();
  const threshold=scrollerRect.top+Math.min(140,Math.max(52,scrollerRect.height*.28));
  let current=null;
  for(const heading of headings){if(heading.getBoundingClientRect().top<=threshold)current=heading;else break;}
  return current?compactText(current.textContent,120):'';
}
function documentContext(){
  let path='',mode='';
  if(readingOpen){path=documentOverride||currentEntry?.doc||'';mode='reading';}
  else if(!currentRoute&&homeDocPath){path=homeDocPath;mode='sidebar';}
  if(!path)return null;
  const base=String(path).split('#')[0];
  const title=(mode==='reading'?readingDocTitle:homeDocTitle)||docTitles.get(base)||base.split('/').pop().replace(/\.html?$/,'');
  const section=mode==='reading'
    ?currentHeading($('studio-theory'),$('studio-reading-scroll'),'h2')
    :currentHeading($('home-doc-body'),$('home-doc-body'),'h1,h2,h3');
  return {path:base,title:compactText(title,140),mode,section:section||''};
}
function modelContext(){
  if(currentRoute?.type!=='model'||!currentModel)return null;
  const panel=panelForModel(currentModel.id);
  const cue=panelCue(panel,currentModel.id);
  return {id:currentModel.id,name:currentModel.name||modelLabel(currentModel),label:modelLabel(currentModel),chapter:String(currentModel.id).slice(0,2),doc:currentModel.doc||'',summary:compactText(currentModel.summary,300),panel:panel?{id:panel.id,title:panel.title,workspace:panel.workspace,role:cue||'',active:true}:null};
}
function workspaceContext(){
  if(currentRoute?.type!=='tool')return null;
  const workspace=workspaceByID.get(currentRoute.id);if(!workspace)return null;
  const label=TOOL_LABELS[workspace.id]||workspace.title||workspace.id;
  const panel=workspace.panel?PANEL_BY_WORKSPACE.get(workspace.id):null;
  const base={id:workspace.id,title:label,registryTitle:workspace.title||label,doc:workspace.doc||'',topics:(workspace.topics||[]).map(id=>chapterContext(id)).filter(Boolean),experiment:currentExperiment?.id||null};
  if(!panel)return base;
  const snapshot=active?.api.getState?.()||{};
  return {...base,panel:{id:panel.id,models:panel.models.map(id=>({id,label:MODEL_LABELS[id]||id,role:panelCue(panel,id)})),active:snapshot.model||panel.models[0],activeRole:panelCue(panel,snapshot.model||panel.models[0])}};
}
function experimentContext(){
  if(!currentExperiment)return null;
  const steps=currentExperiment.steps.map(step=>step.label);
  const index=currentExperiment.steps.findIndex(step=>sameRoute(step.route,currentRoute));
  return {id:currentExperiment.id,title:currentExperiment.title||currentExperiment.id,steps,current:index>=0?index:0,step:index>=0?steps[index]:''};
}
function quizContext(snapshot){
  if(currentEntry?.id!=='quiz')return null;
  const raw=snapshot?.workspaceState;if(!raw||typeof raw!=='object')return null;
  const topic=raw.chapter?chapterContext(raw.chapter):null;
  return {workspace:'quiz',topic:raw.topic||'',topicTitle:raw.topicLabel||topic?.label||'',category:raw.categoryTitle||raw.category||topic?.category||'',chapter:raw.chapter||'',type:raw.typeLabel||raw.type||'',count:raw.count||0,stage:raw.stage||'',question:raw.question??0,total:raw.total??0,wrongCount:raw.wrongCount??0,current:raw.current?{id:raw.current.id||'',chapter:raw.current.chapter??null,chapters:(raw.current.chapters||[]).slice(0,4),kind:raw.current.kind||''}:null};
}
function studioState(){
  const snapshot=active?.api.getState?.();
  const pickerOpen=Boolean($('studio-picker')?.open),homeView=Boolean(!currentRoute);
  const pickerQuery=$('studio-search')?.value.trim()||'',homeSearch=$('home-search')?.value.trim()||'';
  const documentInfo=documentContext();
  const quiz=quizContext(snapshot);
  let chapterId=currentRoute?chapterForRoute(currentRoute):homeChapterId;
  if(documentInfo){const fromDoc=chapterForDoc(documentInfo.path);if(fromDoc&&(readingOpen||!currentRoute))chapterId=fromDoc;}
  if(quiz?.chapter&&chapterByID.has(quiz.chapter))chapterId=quiz.chapter;
  return {
    route:currentRoute,runtime:currentEntry?.runtime,ready:Boolean(active),state:snapshot,
    models:registry.models.length,topics:registry.groups.length,experiment:currentExperiment?.id,
    chapter:chapterContext(chapterId),model:modelContext(),workspace:workspaceContext(),
    document:documentInfo,quiz,experimentInfo:experimentContext(),inspectedModel:null,
    ui:{reading:readingOpen,catalogue:pickerOpen,domain:catalogueDomain,catalogueMode,homeChapter:homeChapterId,pickerChapter:pickerChapterId,home:homeView,pickerQuery:pickerOpen?pickerQuery:'',homeSearch}
  };
}
let resizeObserver;
try {
  registry=await loadRegistry();assertCatalogue(registry);assertExperiments(registry);
  modelByID=new Map(registry.models.map(model=>[model.id,model]));
  modelByPath=new Map(registry.models.map(model=>[new URL(model.path,document.baseURI).pathname,model]));
  workspaceByID=new Map(registry.workspaces.map(workspace=>[workspace.id,workspace]));
  workspaceByPath=new Map(registry.workspaces.map(workspace=>[new URL(workspace.path,document.baseURI).pathname,workspace]));
  buildCatalogue();
  homeChapterId=registry.groups[0]?.id||'';pickerChapterId=homeChapterId;
  try{lectureCatalog=await documentCatalog();for(const doc of lectureCatalog)docTitles.set(doc.path,doc.title);populateReadingDocs();}catch(error){console.warn('讲义目录载入失败',error);}
  setupControls();
  resizeObserver=new ResizeObserver(()=>active?.api.resize?.());resizeObserver.observe($('studio-viewport'));
  window.MaterialsLabStudio={
    selectModel:(id,state,options={})=>navigate({type:'model',id},{...options,state}),
    selectTool:(id,state,options={})=>navigate({type:'tool',id},{...options,state}),
    getState:studioState,
    setParameters:parameters=>active?.api.setParameters(parameters),
    getObservables:()=>active?.api.getPhysics?.(),
    getConnections,followConnection,
    pause:()=>active?.api.pause?.(),resume:()=>active?.api.resume?.(),
    openCatalogue:options=>showCatalogue(true,options),
    goHome:options=>navigateHome(options),
    showTheory:show=>setReading(show),
    dispose:()=>{
      if(disposed)return;disposed=true;snapshotActive();mountAbort?.abort();
      active?.api.dispose?.();active=null;resizeObserver.disconnect();hostEvents.abort();content.replaceChildren();
    }
  };
  const initialQuery=new URL(location.href).searchParams;
  const initialRoute=routeFromLocation();
  if(initialRoute)await navigate(initialRoute,{push:false,fromURL:true});else navigateHome({push:false});
  if(initialQuery.get('catalog')==='1')showCatalogue(true,{domain:domainForChapter(initialQuery.get('topic')),query:initialQuery.get('q')||''});
}catch(error){showError(error);console.error(error);}
