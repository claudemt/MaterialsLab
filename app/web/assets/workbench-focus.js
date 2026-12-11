
import { state } from '../src/app/state.js';
const $=selector=>document.querySelector(selector);

function mount(){
 const shell=$('#appShell'),workspace=$('.workspace'),stage=$('.stage-shell'),inspector=$('.inspector');
 if(!shell||!workspace||!stage||!inspector)return;
 document.body.classList.add('wb-focus');
 const media=matchMedia('(max-width:760px)');
 let task='cell',drawerOpen=false,appearanceOpen=false,detail='data',syncQueued=false,kPathLayers=null;
 const oldScroll=$('.inspector-scroll'),oldMode=$('.mode-switch'),toolbar=$('.toolbar');
 const source=document.createElement('div');source.hidden=true;source.className='wf-source';
 const kinds=document.createElement('select');kinds.className='wf-kind';kinds.setAttribute('aria-label','晶体对象类别');
 kinds.innerHTML='<option value="structure">结构</option><option value="bravais">Bravais</option>';
 const object=document.createElement('div');object.className='wf-object';object.append($('#structureField'),$('#bravaisField'));
 const appearanceButton=document.createElement('button');appearanceButton.type='button';appearanceButton.className='wf-icon wf-appearance-toggle';appearanceButton.innerHTML='◈';appearanceButton.title='显示设置';appearanceButton.setAttribute('aria-label','显示设置');appearanceButton.setAttribute('aria-controls','wf-appearance');
 const drawerButton=document.createElement('button');drawerButton.type='button';drawerButton.className='wf-icon wf-toggle';drawerButton.textContent='数据';drawerButton.title='数据与推导';drawerButton.setAttribute('aria-label','数据与推导');drawerButton.setAttribute('aria-controls','wf-inspector');
 const catalog=$('#catalogToggleBtn');catalog.textContent='索引';catalog.title='230 空间群 · 32 点群 · 14 Bravais 点阵';catalog.setAttribute('aria-label','晶体学索引');
 const tools=document.createElement('div');tools.className='wf-tools';tools.append(catalog,appearanceButton,drawerButton);
 const space=$('.space-switch');space.classList.add('wf-space');
 const spaceLabels={direct:['r','实空间'],reciprocal:['k','倒空间'],overlay:['r+k','正倒空间叠加']};
 for(const button of space.querySelectorAll('button')){const [symbol,label]=spaceLabels[button.dataset.spaceView];button.textContent=symbol;button.title=label;button.setAttribute('aria-label',label);}
 stage.append(space);
 const viewMenu=$('#viewMenu'),repeat=$('#repeatToggleBtn'),auto=$('#autoRotateBtn'),theoryToggle=$('#theoryToggleBtn');
 viewMenu.querySelector('summary').textContent='视向';repeat.innerHTML='周期重复';auto.innerHTML='自动旋转';
 const appearance=document.createElement('section');appearance.id='wf-appearance';appearance.className='wf-appearance';appearance.setAttribute('aria-label','显示设置');appearance.hidden=true;
 const visualRow=document.createElement('div');visualRow.className='wf-view-options';visualRow.append(viewMenu,repeat,auto);
 const layerDock=$('#layerDock');
 const cell=document.createElement('div');cell.className='wf-task-pane wf-cell';cell.dataset.wbTaskPane='cell';
 for(const [className,layers]of [['direct-layer-row',['primitive','conventional','ws']],['reciprocal-layer-row',['recipPrim','recipConv','bz']]]){
  const row=document.createElement('div');row.className='wf-cell-row '+className;
  for(const layer of layers){const button=layerDock.querySelector('[data-layer="'+layer+'"]');if(button)row.append(button);}
  cell.append(row);
 }
 const extraLayers=[...layerDock.querySelectorAll('[data-layer]')];layerDock.replaceChildren(...extraLayers);
 const overlayControls=document.createElement('div');overlayControls.className='wf-overlay-controls';
 for(const id of ['millerLayerToggle','symmetryLayerToggle','kPathLayerToggle','groupOrbitToggle'])overlayControls.append($('#'+id).closest('label'));
 appearance.append(visualRow,layerDock,overlayControls);shell.append(appearance);
 const taskDock=document.createElement('section');taskDock.className='wf-task-dock';taskDock.setAttribute('aria-label','当前几何任务');
 const taskSelect=document.createElement('select');taskSelect.id='wf-task';taskSelect.setAttribute('aria-label','几何任务');taskSelect.innerHTML='<option value="cell">晶胞</option><option value="miller">(hkl)</option><option value="symmetry">对称</option><option value="kpath">k 路径</option>';
 const miller=document.createElement('div');miller.className='wf-task-pane';miller.dataset.wbTaskPane='miller';miller.append($('#millerControls'));
 const symmetry=document.createElement('div');symmetry.className='wf-task-pane';symmetry.dataset.wbTaskPane='symmetry';symmetry.append($('#symmetryControls'));
 const symmetryPlay=symmetry.querySelector('#symmetryApplyBtn');symmetryPlay.textContent='▷';symmetryPlay.setAttribute('aria-label','播放对称操作');symmetryPlay.title='播放对称操作';symmetry.querySelector('#symmetrySelect').setAttribute('aria-label','对称操作');
 const kpath=document.createElement('div');kpath.className='wf-task-pane wf-kpath';kpath.dataset.wbTaskPane='kpath';kpath.append($('#kpathGuide'),$('#kpathNote'));
 taskDock.append(taskSelect,cell,miller,symmetry,kpath);stage.append(taskDock);
 const head=document.createElement('div');head.className='wf-panel-head';
 const detailSelect=document.createElement('select');detailSelect.id='wf-detail-view';detailSelect.setAttribute('aria-label','数据与推导内容');detailSelect.innerHTML='<option value="data">数据</option><option value="overview">定义</option><option value="derivation">推导</option>';
 const close=document.createElement('button');close.type='button';close.className='wf-icon wf-close';close.textContent='×';close.setAttribute('aria-label','关闭数据与推导');head.append(detailSelect,close);
 const data=document.createElement('div');data.className='wf-pane wf-data';data.dataset.wbPane='data';data.append($('#objectIdentity'),$('#stageReadout'));
 const theory=$('#theoryPanel');theory.classList.add('wf-pane');
 inspector.id='wf-inspector';inspector.classList.add('wf-inspector');inspector.setAttribute('aria-label','数据与推导');inspector.replaceChildren(head,data,theory);
 source.append(oldMode,oldScroll,theoryToggle);shell.append(source);toolbar.replaceChildren(kinds,object,tools);
 const backdrop=document.createElement('button');backdrop.type='button';backdrop.className='wf-backdrop';backdrop.setAttribute('aria-label','关闭数据与推导');backdrop.hidden=true;workspace.append(backdrop);
 function apply(){
  shell.dataset.inspector=drawerOpen?'open':'closed';shell.dataset.panel=detail;shell.dataset.task=task;
  inspector.hidden=!drawerOpen;data.hidden=detail!=='data';theory.hidden=detail==='data';detailSelect.value=detail;
  appearance.hidden=!appearanceOpen;appearanceButton.setAttribute('aria-expanded',String(appearanceOpen));drawerButton.setAttribute('aria-expanded',String(drawerOpen));
  backdrop.hidden=!(drawerOpen&&media.matches);taskSelect.value=task;
  for(const pane of taskDock.querySelectorAll('[data-wb-task-pane]'))pane.hidden=pane.dataset.wbTaskPane!==task;
 }
 function showDetail(value,open=true){
  detail=value;drawerOpen=open;appearanceOpen=false;
  if(value!=='data'&&open){if(!state.theoryOpen)theoryToggle.click();if(state.theoryTab!==value)$('[data-theory-tab="'+value+'"]').click();}
  else if(state.theoryOpen)$('#closeTheoryBtn').click();
  apply();
 }
 function setLayer(id,enabled){const input=$('#'+id);if(input&&input.checked!==enabled&&!input.disabled){input.checked=enabled;input.dispatchEvent(new Event('change',{bubbles:true}));}}
 function setTask(value){
  if(value==='kpath'&&task!=='kpath'){
   kPathLayers=Object.fromEntries(['showReference','showBZ','showReciprocalConventionalCell','showReciprocalPrimitiveCell'].map(key=>[key,state[key]]));
   Object.assign(state,{showReference:false,showBZ:true,showReciprocalConventionalCell:false,showReciprocalPrimitiveCell:false});
  }else if(task==='kpath'&&value!=='kpath'&&kPathLayers){Object.assign(state,kPathLayers);kPathLayers=null;}
  task=value;setLayer('millerLayerToggle',value==='miller');setLayer('symmetryLayerToggle',value==='symmetry');setLayer('kPathLayerToggle',value==='kpath');appearanceOpen=false;apply();queueSync();
 }
 function sync(){
  syncQueued=false;if(state.mode!=='catalog')kinds.value=state.mode;
  taskSelect.querySelector('[value="kpath"]').disabled=$('#kPathLayerToggle').disabled;
  const active={miller:state.showMiller,symmetry:state.showSymmetry,kpath:state.showKPath};
  if(task!=='cell'&&!active[task])task=Object.keys(active).find(key=>active[key])||'cell';
  if(task==='cell'&&Object.values(active).some(Boolean))task=Object.keys(active).find(key=>active[key]);
  const inCatalog=state.mode==='catalog';if(inCatalog){drawerOpen=false;appearanceOpen=false;}
  object.hidden=inCatalog;appearanceButton.hidden=inCatalog;drawerButton.hidden=inCatalog;
  catalog.textContent=inCatalog?'返回 3D':'索引';catalog.setAttribute('aria-label',inCatalog?'返回三维视图':'晶体学索引');
  for(const button of space.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.spaceView===state.spaceView));apply();
 }
 function queueSync(){if(!syncQueued){syncQueued=true;requestAnimationFrame(sync);}}
 kinds.addEventListener('change',()=>{oldMode.querySelector('[data-mode="'+kinds.value+'"]').click();queueSync();});
 catalog.addEventListener('click',event=>{if(state.mode==='catalog'){event.stopPropagation();oldMode.querySelector('[data-mode="'+kinds.value+'"]').click();queueSync();}});
 taskSelect.addEventListener('change',()=>setTask(taskSelect.value));detailSelect.addEventListener('change',()=>showDetail(detailSelect.value));
 appearanceButton.addEventListener('click',()=>{appearanceOpen=!appearanceOpen;drawerOpen=false;if(state.theoryOpen)$('#closeTheoryBtn').click();apply();});drawerButton.addEventListener('click',()=>showDetail(detail,!drawerOpen));
 close.addEventListener('click',()=>{showDetail(detail,false);drawerButton.focus();});backdrop.addEventListener('click',()=>showDetail(detail,false));
 document.addEventListener('pointerdown',event=>{if(appearanceOpen&&!appearance.contains(event.target)&&!appearanceButton.contains(event.target)){appearanceOpen=false;apply();}});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'){if(appearanceOpen){appearanceOpen=false;apply();appearanceButton.focus();}else if(drawerOpen){showDetail(detail,false);drawerButton.focus();}}});
 document.addEventListener('click',queueSync);document.addEventListener('change',queueSync);media.addEventListener('change',apply);
 window.addEventListener('workbench-theory-toggle',event=>{if(event.detail){drawerOpen=true;appearanceOpen=false;if(detail==='data')detail=state.theoryTab;}apply();});
 const theoryContent=$('#theoryContent');let lastTopic='';
 const organiseTheory=()=>{
  if(theoryContent.querySelector('.wf-theory-sections'))return;
  const sections=[...theoryContent.children].filter(node=>node.tagName==='SECTION');if(sections.length<2)return;
  const select=document.createElement('select');select.className='wf-theory-sections';select.setAttribute('aria-label','推导主题');
  sections.forEach((section,i)=>{const title=section.querySelector('h3');const option=document.createElement('option');option.value=String(i);option.textContent=title?.textContent||String(i+1);select.append(option);if(title)title.hidden=true;});
  const previous=[...select.options].find(option=>option.textContent===lastTopic);if(previous)select.value=previous.value;
  const change=()=>{sections.forEach((section,i)=>section.hidden=i!==Number(select.value));lastTopic=select.selectedOptions[0]?.textContent||'';};select.addEventListener('change',change);theoryContent.prepend(select);change();
 };
 new MutationObserver(organiseTheory).observe(theoryContent,{childList:true});organiseTheory();sync();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount);else mount();
