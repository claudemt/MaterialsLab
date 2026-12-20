
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { createSceneRuntime, disposeObject } from './scene-runtime.js';
import { ATOM_STYLE, ELEMENT_COLORS, atomDisplayRadius, atomMaterial, bondMaterial } from './atom-visuals.js';
import { STRUCTURES, IDEAL_HEX_RATIO, createCrystal, fractionalToCartesian,
  buildSupercell, buildPeriodicBonds, coordination, neighborShells, packingFraction,
  planeSection, interplanarSpacing, reciprocalVector, interstitialSites, hexPlaneIndices } from './crystal-core.mjs';
import { structureDigest } from './structure-theory.js';
import { cellReferencePoints, addComparisonReference, readComparisonReference, referenceLegend } from './comparison-reference.js';
import { createSceneControls, pointerFraction, bindTabKeys } from './scene-controls.js';

const SCALE = 1e9; 
const MODES = { lattice:'晶胞', coordination:'配位', planes:'晶面', interstitials:'间隙', stacking:'堆垛' };
const STRUCTURE_PARAMETERS = {
  aNm:{symbolTeX:'a',label:'晶格常数',unit:'nm',min:.2,max:.9,step:.005,default:.4,dependsOn:['geometry','distance','reciprocal']},
  repeat:{symbolTeX:'N',label:'晶胞重复',unit:'1',min:1,max:4,step:1,default:1,dependsOn:['display']},
  radius:{symbolTeX:'s',label:'示意球径',unit:'%',min:25,max:100,step:1,default:58,dependsOn:['display']},
  cOverA:{symbolTeX:'c/a',label:'六方轴比',unit:'1',min:1.3,max:2.1,step:'any',default:IDEAL_HEX_RATIO,dependsOn:['geometry','neighbors']},
  u:{symbolTeX:'u',label:'内部位移',unit:'1',min:.28,max:.46,step:'any',default:.375,dependsOn:['basis','neighbors']},
  probeRadius:{symbolTeX:'r/d_1',label:'邻域半径',unit:'1',min:.1,max:3.5,step:.005,default:1.02,dependsOn:['neighbors']},
  guestRatio:{symbolTeX:'r/R',label:'填隙球半径比',unit:'1',min:.02,max:.55,step:.005,default:.2,dependsOn:['display','overlap']}
};
const DEFAULTS = Object.freeze({structure:'fcc',mode:'lattice',aNm:.4,repeat:1,radius:58,cOverA:IDEAL_HEX_RATIO,u:.375,
  projection:'perspective',cell:true,bonds:true,axes:true,polyhedron:true,boundary:'closed',selected:0,
  shellPolicy:'reference',h:1,k:1,l:1,offset:1.5,planeFamily:false,siteKind:'tetrahedral',siteIndex:0,
  siteLocal:false,guestRatio:.2,stackLayer:3,probeRadius:1.02,analysis:false});
const numericKeys = Object.keys(DEFAULTS).filter(k => typeof DEFAULTS[k] === 'number');
const booleanKeys = Object.keys(DEFAULTS).filter(k => typeof DEFAULTS[k] === 'boolean');
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const format = (n, digits=4) => Number.isFinite(n) ? Number(n.toPrecision(digits)).toString() : '—';
const point = a => new THREE.Vector3(...a);
const scenePoint = a => point(a).multiplyScalar(SCALE);
const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
const fraction = x => {
  for (const d of [1,2,3,4,6,8,12]) {const n=Math.round(x*d);if(Math.abs(n/d-x)<1e-7)return d===1?String(n):n+'/'+d;}
  return format(x,4);
};
const triple = a => '('+a.map(fraction).join(', ')+')';

function sanitize(input={}) {
  const out={...DEFAULTS};
  for(const key of Object.keys(DEFAULTS)) if(input[key]!=null) out[key]=input[key];
  if(!STRUCTURES[out.structure])out.structure='fcc';
  if(!MODES[out.mode])out.mode='lattice';
  for(const key of numericKeys){out[key]=Number(out[key]);if(!Number.isFinite(out[key]))out[key]=DEFAULTS[key];}
  for(const [key,p] of Object.entries(STRUCTURE_PARAMETERS))out[key]=clamp(out[key],p.min,p.max);
  for(const key of booleanKeys)out[key]=typeof out[key]==='string'?out[key]==='true'||out[key]==='1':!!out[key];
  out.repeat=Math.round(out.repeat);out.selected=Math.max(0,Math.round(out.selected));out.siteIndex=Math.max(0,Math.round(out.siteIndex));
  out.radius=Math.round(out.radius);out.stackLayer=clamp(Math.round(out.stackLayer),0,out.repeat*(out.structure==='fcc'?3:2));
  for(const k of ['h','k','l'])out[k]=clamp(Math.round(out[k]),-5,5);
  if(!out.h&&!out.k&&!out.l)out.l=1;
  out.offset=clamp(out.offset,out.repeat*[out.h,out.k,out.l].reduce((s,x)=>s+Math.min(0,x),0),out.repeat*[out.h,out.k,out.l].reduce((s,x)=>s+Math.max(0,x),0));
  out.projection=out.projection==='orthographic'?'orthographic':'perspective';
  out.boundary=out.boundary==='half-open'?'half-open':'closed';
  out.shellPolicy=out.shellPolicy==='nearest'?'nearest':'reference';
  out.siteKind=out.siteKind==='octahedral'?'octahedral':'tetrahedral';
  return out;
}
export function stateFromURL(url=location.href) {
  const params=new URL(url,location.href).searchParams, values={};
  for(const key of Object.keys(DEFAULTS))if(params.has(key))values[key]=params.get(key);
  if(params.has('cells'))values.repeat=params.get('cells');
  if(params.has('a')&&!params.has('aNm'))values.aNm=params.get('a');
  return sanitize(values);
}
function field(key,id) {
  const p=STRUCTURE_PARAMETERS[key];
  return '<div class="s-field"><div class="s-field-head"><label for="'+id+'" title="'+p.label+'">\\('+p.symbolTeX+'\\)</label><output data-output="'+key+'"></output></div><input id="'+id+'" data-param="'+key+'" type="range" min="'+p.min+'" max="'+p.max+'" step="'+p.step+'" aria-label="'+p.label+'" title="'+p.label+'"></div>';
}
let mountNumber=0;
export function mountStructureLab(container, options={}) {
  if(!(container instanceof HTMLElement))throw new TypeError('A workspace container is required.');
  const prefix='crystal-'+(++mountNumber)+'-', id=k=>prefix+k;
  const saved=options.state?.parameters??options.state??{};
  let state=sanitize(saved), crystal, supercell, coord, shells=[], nextShellDistance=Infinity, sites=[], selectedSite=null, currentPlane=null;
  let crystalKey='',cellKey='',neighborhoodKey='',sitesKey='',packing=null;
  const compactMedia=window.matchMedia('(max-width:760px)');
  let inspectorPanel=['parameters','appearance','data','theory'].includes(saved.ui?.panel)?saved.ui.panel:(state.analysis?'theory':'parameters');
  let dataPanel=['facts','shells','comparison','basis'].includes(saved.ui?.data)?saved.ui.data:'facts';
  let inspectorOpen=typeof saved.ui?.open==='boolean'?saved.ui.open:false;
  let inspectorPinned=!!saved.ui?.pinned,menuOpen=false;
  let comparisonReference=readComparisonReference(saved.ui?.reference);
  const hasReference=()=>comparisonReference&&Math.abs(state.aNm-comparisonReference.a)>1e-9;
  state.analysis=inspectorPanel==='theory';
  let group=null, atomsGroup=null, bondsGroup=null, cellGroup=null, axesGroup=null, polyGroup=null;
  let atomMeshes=[], activeAtoms=[], sceneBounds=null, disposed=false, scheduled=0, pendingFit=false, mathSequence=Promise.resolve();
  const abort=new AbortController(), root=document.createElement('section');
  root.className='crystal-lab';root.setAttribute('aria-label','晶体结构实验室');root.dataset.embedded=String(!!options.embedded||new URLSearchParams(location.search).get('studio')==='1');
  root.innerHTML=[
    '<div class="s-workspace-bar"><select class="s-structure-select" id="'+id('structure')+'" data-param="structure" aria-label="晶体原型">',
    ...Object.entries(STRUCTURES).map(([key,m])=>'<option value="'+key+'" title="'+esc(m.name)+'">'+esc(m.shortName)+'</option>'),
    '</select><nav class="s-mode-tabs" role="tablist" aria-label="结构研究模式">',
    ...Object.entries(MODES).map(([key,label])=>'<button type="button" role="tab" data-mode="'+key+'" aria-selected="false">'+label+'</button>'),
    '</nav><select class="s-mode-select" data-param="mode" aria-label="结构研究模式">',...Object.entries(MODES).map(([key,label])=>'<option value="'+key+'">'+label+'</option>'),
    '</select><div class="s-workspace-tools"><button type="button" data-action="inspector" aria-expanded="false" aria-controls="'+id('inspector')+'">参数</button><button class="s-icon-button" type="button" data-action="menu" aria-label="更多选项" aria-expanded="false" aria-controls="'+id('menu')+'">⋯</button></div>',
    '<div class="s-menu" id="'+id('menu')+'" aria-label="更多选项" hidden>',... [['appearance','显示'],['data','数据'],['theory','推导']].map(([key,label])=>'<button type="button" data-panel="'+key+'">'+label+'<span aria-hidden="true">›</span></button>'),
    '<div class="s-menu-tools"><button type="button" data-action="projection" title="切换透视 / 正交投影"></button><button type="button" data-action="reset" title="复位 · 0" aria-label="复位">↺</button></div></div></div>',
    '<div class="s-body"><div class="s-main"><section class="s-stage" aria-label="三维晶体画布"><strong class="s-sr-only" data-role="title"></strong>',
    '<div class="s-canvas" data-role="canvas"></div><div class="s-stage-overlay"><div class="s-legend" data-role="legend"></div><span class="s-phase" data-role="phase"></span></div>',
    '<div class="s-probe-lens" data-role="probe-lens" hidden><svg data-role="probe-plot" viewBox="0 0 280 158" role="slider" tabindex="0" aria-label="邻域半径，拖动查看累积配位数"></svg></div>',
    '<div class="ui-scene-dock"><div class="s-readouts" data-role="readouts" aria-live="polite"></div><div data-role="primary-controls"></div></div></section></div>',
    '<aside class="s-compare" data-role="compare" aria-label="模式对比"></aside>',
    '<button type="button" class="s-drawer-backdrop" data-action="close-inspector" aria-label="关闭面板" tabindex="-1" hidden></button>',
    '<aside class="s-control" id="'+id('inspector')+'" aria-label="结构参数与数值"><div class="s-inspector-head"><strong data-role="panel-title">参数</strong><button class="s-icon-button s-pin" type="button" data-action="pin" aria-label="固定面板" title="固定面板" aria-pressed="false"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M9 3h6l-1 7 4 4v2H6v-2l4-4zM12 16v6"/></svg></button><button class="s-drawer-close s-icon-button" type="button" data-action="close-inspector" aria-label="关闭面板">×</button></div>',
    '<div class="s-control-inner" data-pane="parameters" id="'+id('panel-parameters')+'" role="region" aria-label="参数">',
    '<section class="s-section" data-role="mode-controls"></section>',
    '<section class="s-section">',
    field('aNm',id('a')), '<div data-role="hex-fields">',field('cOverA',id('ca')),
    '<div data-role="u-field">',field('u',id('u')),'</div><div class="s-inline-actions"><button type="button" data-action="ideal" title="恢复理想六方轴比及内部参数">理想值</button><button type="button" data-action="equal-bonds" data-role="equal-bonds">等键长</button></div></div></section>',
    '<section class="s-section" data-role="repeat-field">',field('repeat',id('repeat')),'</section></div>',
    '<div class="s-control-inner" data-pane="appearance" id="'+id('panel-appearance')+'" role="region" aria-label="显示" hidden>',
    '<section class="s-section">',field('radius',id('radius')),
    '<div class="s-quick" role="group" aria-label="显示球径预设"><button type="button" data-radius="35">骨架</button><button type="button" data-radius="58">球棍</button><button type="button" data-radius="100">大球</button></div></section><section class="s-section">',
    '<div class="s-switches">',
    ...[['cell','晶胞'],['bonds','键'],['axes','晶轴'],['polyhedron','多面体']].map(([key,label])=>'<label><input type="checkbox" data-param="'+key+'">'+label+'</label>'),
    '</div></section><div class="s-viewbar s-section" role="group" aria-label="晶向视角"><button type="button" data-view="iso" title="等轴测视向">3D</button><button type="button" data-view="100">[100]</button><button type="button" data-view="110">[110]</button><button type="button" data-view="001">[001]</button></div><p class="s-small-note" data-role="radius-note"></p><details class="s-section"><summary>操作</summary><dl class="s-mini-facts"><dt>旋转</dt><dd>拖动</dd><dt>平移</dt><dd>右键 / Shift + 拖动</dd><dt>缩放</dt><dd>滚轮 / 双指</dd><dt>选择</dt><dd>单击原子</dd><dt>复位</dt><dd>双击 / 0</dd></dl></details>',
    '<details class="s-section" data-role="dev" hidden><summary>诊断</summary><button type="button" data-action="metrics">刷新</button><pre class="s-dev-output" data-role="metrics"></pre></details></div>',
    '<div class="s-control-inner s-data-panel" data-pane="data" id="'+id('panel-data')+'" role="region" aria-label="数据" hidden><select class="s-data-select" data-role="data-select" aria-label="结构数据视图">',
    ...[['facts','晶胞'],['shells','N(r)'],['comparison','对照'],['basis','坐标']].map(([key,label])=>'<option value="'+key+'">'+label+'</option>'),
    '</select><section data-data-pane="facts" id="'+id('data-pane-facts')+'" aria-label="晶胞数据"><dl class="s-mini-facts" data-role="facts"></dl><p class="s-small-note" data-role="boundary-note"></p></section>',
    '<section data-data-pane="shells" id="'+id('data-pane-shells')+'" aria-label="距离壳层" hidden><div class="s-chart-label" data-role="shell-label"></div><div data-role="shell-chart"></div><details class="s-section"><summary>数值</summary><div data-role="shell-table"></div></details></section>',
    '<section data-data-pane="comparison" id="'+id('data-pane-comparison')+'" aria-label="原型对照" hidden><div data-role="comparison"></div></section>',
    '<section data-data-pane="basis" id="'+id('data-pane-basis')+'" aria-label="原子坐标" hidden><div data-role="basis"></div><button class="s-export" type="button" data-action="export">CSV</button></section></div>',
    '<section class="s-control-inner s-analysis" data-pane="theory" data-role="analysis" id="'+id('panel-theory')+'" role="region" aria-label="推导" hidden><h2 class="s-sr-only" data-role="theory-title"></h2><div class="s-theory" data-role="theory"></div><div class="s-links"><a href="index.html?tool=diffraction">倒空间</a></div></section>',
    '<div class="s-status" data-role="status" role="status"></div></aside></div>'
  ].join('');
  container.replaceChildren(root);
  const $=role=>root.querySelector('[data-role="'+role+'"]');
  const param=key=>root.querySelector('[data-param="'+key+'"]');
  const dev=new URLSearchParams(location.search).get('dev')==='1';
  $('dev').hidden=!dev;
  const runtime=createSceneRuntime($('canvas'),{
    projection:state.projection,label:'晶体三维画布，拖动旋转，滚轮缩放，右键平移，单击选择原子，双击复位。',
    onReset:()=>resetView(),
    onInteractionEnd:()=>{if(!disposed){saveState(false);updateDiagnostics();}},
    onAfterRender:()=>{updateOrientation();if(dev)updateDiagnostics();}
  });
  const sceneControls=createSceneControls($('primary-controls'),{signal:abort.signal,onChange:(key,value)=>{
    if(key==='plane'){const [h,k,l]=value.split(',').map(Number);setParameters({h,k,l});}
    else if(key==='center')setParameters({selected:crystal.basis.findIndex(atom=>atom.element===value)});
    else setParameters({[key]:value});
  }});
  function syncInspector(){
    root.dataset.inspector=inspectorOpen?'open':'closed';root.dataset.panel=inspectorPanel;
    root.dataset.pinned=String(inspectorPinned);
    root.dataset.reading=String(inspectorOpen&&inspectorPanel==='theory'&&!!$('theory').querySelector('.s-full-theory')?.open);
    $('panel-title').textContent={parameters:'参数',appearance:'显示',data:'数据',theory:'推导'}[inspectorPanel];
    root.querySelectorAll('[data-pane]').forEach(pane=>pane.hidden=pane.dataset.pane!==inspectorPanel);
    $('data-select').value=dataPanel;
    root.querySelectorAll('[data-data-pane]').forEach(pane=>pane.hidden=pane.dataset.dataPane!==dataPanel);
    const control=root.querySelector('.s-control');control.hidden=!inspectorOpen;
    root.querySelector('.s-drawer-backdrop').hidden=!(inspectorOpen&&compactMedia.matches&&!inspectorPinned);
    root.querySelector('[data-action="inspector"]').setAttribute('aria-expanded',String(inspectorOpen&&inspectorPanel==='parameters'));
    root.querySelector('[data-action="pin"]').setAttribute('aria-pressed',String(inspectorPinned));
    root.querySelector('[data-action="menu"]').setAttribute('aria-expanded',String(menuOpen));
    root.querySelector('.s-menu').hidden=!menuOpen;
  }
  function showPanel(panel){
    if(!['parameters','appearance','data','theory'].includes(panel))return;
    inspectorPanel=panel;inspectorOpen=true;menuOpen=false;state.analysis=panel==='theory';
    if(state.analysis)renderTheory();syncInspector();runtime.resize();saveState(false);
  }
  function closeInspector(restoreFocus=true){inspectorOpen=false;syncInspector();runtime.resize();saveState(false);if(restoreFocus)root.querySelector('[data-action="inspector"]').focus({preventScroll:true});}
  compactMedia.addEventListener('change',()=>{syncInspector();runtime.resize();},{signal:abort.signal});
  const orientation=document.createElementNS('http://www.w3.org/2000/svg','svg');
  orientation.setAttribute('class','s-orientation');orientation.setAttribute('viewBox','0 0 112 112');orientation.setAttribute('aria-label','晶轴视向');
  orientation.innerHTML='<circle cx="56" cy="57" r="2.4" fill="#6f8796"/>'+['#c05a52','#3f8057','#3f72b5'].map((color,i)=>'<line data-axis-line="'+i+'" x1="56" y1="57" stroke="'+color+'" stroke-width="1.7"/><circle data-axis-end="'+i+'" r="2.6" fill="'+color+'"/><g data-axis="'+i+'" role="button" tabindex="0" aria-label="沿晶轴 a'+(i+1)+' 观察"><title>沿 a'+(i+1)+' 观察</title><circle class="s-axis-hit" r="15" fill="transparent"/><text fill="'+color+'" font-size="15" font-weight="700" text-anchor="middle" dominant-baseline="middle">'+['a₁','a₂','a₃'][i]+'</text></g>').join('');
  $('canvas').append(orientation);
  function orientFromAxis(event){
    if(event.type==='keydown'&&!['Enter',' '].includes(event.key))return;
    const axis=event.target.closest('[data-axis]');if(!axis||!crystal)return;
    event.preventDefault();runtime.setViewDirection(crystal.lattice[Number(axis.dataset.axis)]);updateDiagnostics();saveState(false);
  }
  orientation.addEventListener('click',orientFromAxis,{signal:abort.signal});
  orientation.addEventListener('keydown',orientFromAxis,{signal:abort.signal});
  function updateOrientation(){
    if(!crystal||disposed)return;
    orientation.toggleAttribute('hidden',!state.axes);
    const inverse=runtime.camera.quaternion.clone().invert(),placed=[];
    crystal.lattice.forEach((a,i)=>{
      const d=point(a).normalize().applyQuaternion(inverse),x=56+d.x*24,y=57-d.y*24;
      let lx=56+d.x*37,ly=57-d.y*37;
      if(Math.hypot(lx-56,ly-57)<13){lx=56+(i-1)*17;ly=58;}
      for(const q of placed){ if(Math.hypot(lx-q[0],ly-q[1])<20)ly=clamp(ly+(ly>=q[1]?17:-17),17,95); }
      lx=clamp(lx,17,95);ly=clamp(ly,17,95);
      placed.push([lx,ly]);
      const g=orientation.querySelector('[data-axis="'+i+'"]'),line=orientation.querySelector('[data-axis-line="'+i+'"]'),circle=orientation.querySelector('[data-axis-end="'+i+'"]'),text=g.querySelector('text'),hit=g.querySelector('.s-axis-hit');
      line.setAttribute('x2',x);line.setAttribute('y2',y);line.setAttribute('opacity',String(.65+.35*(d.z+1)/2));
      circle.setAttribute('cx',x);circle.setAttribute('cy',y);text.setAttribute('x',lx);text.setAttribute('y',ly);
      hit.setAttribute('cx',lx);hit.setAttribute('cy',ly);
    });
  }
  const raycaster=new THREE.Raycaster(), pointer=new THREE.Vector2();
  let down=null;
  runtime.renderer.domElement.addEventListener('pointerdown',event=>{down=event.isPrimary?[event.clientX,event.clientY,event.pointerId]:null;},{signal:abort.signal});
  runtime.renderer.domElement.addEventListener('pointerup',event=>{
    if(!down||event.pointerId!==down[2]||Math.hypot(event.clientX-down[0],event.clientY-down[1])>5||event.button!==0)return;
    down=null;const box=runtime.renderer.domElement.getBoundingClientRect();
    pointer.set(2*(event.clientX-box.left)/box.width-1,1-2*(event.clientY-box.top)/box.height);
    raycaster.setFromCamera(pointer,runtime.camera);
    const hit=raycaster.intersectObjects(atomMeshes,false)[0];
    if(hit?.instanceId!=null){const atom=hit.object.userData.atoms[hit.instanceId];if(Number.isInteger(atom.basisIndex))setParameters({selected:atom.basisIndex,mode:'coordination'},{immediate:true});}
  },{signal:abort.signal});

  function typeset(nodes=[root]) {
    mathSequence=(window.__materialsMathQueue||mathSequence).catch(()=>{}).then(async()=>{
      if(disposed)return;
      if(window.MathJax?.startup?.promise)await window.MathJax.startup.promise;
      if(disposed||!window.MathJax?.typesetPromise)return;
      const live=nodes.filter(n=>n?.isConnected);
      if(live.length)await window.MathJax.typesetPromise(live);
    }).catch(error=>{if(!disposed){console.error('Crystal math:',error);$('status').textContent='公式排版未完成；数值计算与三维操作仍可使用。';}});
    window.__materialsMathQueue=mathSequence;
  }
  function clearMath(node){window.MathJax?.typesetClear?.([node]);}
  function fittedBounds(){
    if(state.mode==='coordination'&&coord)return {center:[0,0,0],radius:(maxProbeRadius()+.3)*coord.distance*SCALE};
    return sceneBounds;
  }
  function resetView(){if(sceneBounds){runtime.fit(fittedBounds(),{preserveDirection:false,padding:1.22});saveState(false);}}
  function saveState(push=false) {
    if(disposed)return;
    if(options.embedded){options.onStateChange?.(getState());return;}
    const url=new URL(location.href);
    for(const key of Object.keys(DEFAULTS)){
      if(key==='analysis')continue;
      if(state[key]===DEFAULTS[key]&&key!=='structure')url.searchParams.delete(key);
      else url.searchParams.set(key,String(state[key]));
    }
    if(url.href!==location.href)history[push?'pushState':'replaceState']({},'',url);
    options.onStateChange?.(getState());
  }
  function rebuildPhysics(){
    const nextKey=[state.structure,state.aNm,state.cOverA,state.u].join('|');
    if(crystalKey!==nextKey){
      crystal=createCrystal(state.structure,{a:state.aNm*1e-9,cOverA:state.cOverA,u:state.u});
      crystalKey=nextKey;packing=packingFraction(crystal);
    }
    state.selected=Math.min(state.selected,crystal.basis.length-1);
    const nextCellKey=[crystalKey,state.repeat,state.boundary].join('|');
    if(cellKey!==nextCellKey){supercell=buildSupercell(crystal,{repeat:state.repeat,boundary:state.boundary});cellKey=nextCellKey;}
    const nextNeighborhoodKey=[crystalKey,state.selected,state.shellPolicy].join('|');
    if(neighborhoodKey!==nextNeighborhoodKey){
      coord=coordination(crystal,state.selected,{reference:state.shellPolicy==='reference'});
      const neighborhood=neighborShells(crystal,state.selected,{species:coord.targetSpecies,maxShells:5});
      shells=neighborhood.slice(0,4);nextShellDistance=neighborhood[4]?.distance??Infinity;
      neighborhoodKey=nextNeighborhoodKey;
    }
    state.probeRadius=clamp(state.probeRadius,.1,maxProbeRadius());
    const nextSitesKey=state.mode==='interstitials'?[crystalKey,state.siteKind].join('|'):'';
    if(sitesKey!==nextSitesKey){sites=nextSitesKey?interstitialSites(crystal,state.siteKind):[];sitesKey=nextSitesKey;}
    state.siteIndex=sites.length?state.siteIndex%sites.length:0;selectedSite=sites[state.siteIndex]??null;
  }
  function maxProbeRadius(){
    if(!shells.length)return 2;
    const last=shells.at(-1).distance;
    
    
    return Math.min(3.5,1.06*last/coord.distance,(last+nextShellDistance)/(2*coord.distance));
  }
  function probeNeighbors(){return shells.filter(shell=>shell.distance<=state.probeRadius*coord.distance*(1+1e-8)).flatMap(shell=>shell.neighbors);}
  const speciesColor=element=>ELEMENT_COLORS[element]??crystal.species[element]?.color??'#7dbdd8';
  function atomColor(atom){
    if(atom.color)return atom.color;
    if(state.mode==='stacking'&&['fcc','hcp'].includes(state.structure)){
      const f=atom.fractional??atom.p;
      const layer=state.structure==='fcc'?Math.round(f[0]+f[1]+f[2]):Math.round(2*f[2]);
      return ['#7dbdd8','#e3b16b','#b2c78e'][((layer%(state.structure==='fcc'?3:2))+(state.structure==='fcc'?3:2))%(state.structure==='fcc'?3:2)];
    }
    return speciesColor(atom.element);
  }
  function drawAtoms(items, parent, {opacity=1}={}){
    if(!items.length)return;
    const geometry=new THREE.SphereGeometry(1,...ATOM_STYLE.sphereSegments), groups=new Map();
    for(const item of items){const key=item.element+'|'+(item.ghost?'ghost':'solid');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item);}
    for(const entries of groups.values()){
      const material=atomMaterial({color:0xffffff,transparent:opacity<1,opacity,depthWrite:opacity>.8});
      const mesh=new THREE.InstancedMesh(geometry,material,entries.length);
      mesh.userData.atoms=entries;mesh.userData.opacity=opacity;mesh.userData.kind='atoms';
      const matrix=new THREE.Matrix4(), color=new THREE.Color();
      entries.forEach((atom,i)=>{
        const radius=atom.radius??atomDisplayRadius(coord.distance*SCALE,{scale:state.radius/100,elementScale:crystal.species[atom.element]?.radiusScale??1});
        matrix.makeScale(radius,radius,radius);matrix.setPosition(atom.scenePosition??scenePoint(atom.position).sub(scenePoint(supercell.center)));
        mesh.setMatrixAt(i,matrix);color.set(atomColor(atom));mesh.setColorAt(i,color);
      });
      mesh.computeBoundingSphere();mesh.frustumCulled=false;parent.add(mesh);atomMeshes.push(mesh);
    }
  }
  function drawBonds(pairs,parent,thickness){
    if(!pairs.length)return;
    const geometry=new THREE.CylinderGeometry(1,1,1,16,1), material=bondMaterial({color:0xffffff});
    const mesh=new THREE.InstancedMesh(geometry,material,pairs.length*2), temp=new THREE.Object3D(), axis=new THREE.Vector3(0,1,0), c=new THREE.Color();
    let i=0;
    for(const pair of pairs){
      const from=pair.from.clone(),to=pair.to.clone(),middle=from.clone().add(to).multiplyScalar(.5);
      for(const half of [[from,middle,pair.colorA],[middle,to,pair.colorB]]){
        const delta=half[1].clone().sub(half[0]);temp.position.copy(half[0]).add(half[1]).multiplyScalar(.5);temp.quaternion.setFromUnitVectors(axis,delta.clone().normalize());temp.scale.set(thickness,delta.length(),thickness);temp.updateMatrix();mesh.setMatrixAt(i,temp.matrix);
        c.set(half[2]??'#8da3b0').multiplyScalar(.88);mesh.setColorAt(i,c);i++;
      }
    }
    mesh.computeBoundingSphere();parent.add(mesh);
  }
  function drawPolyhedron(vertices,parent,color='#83c4df'){
    if(vertices.length<4)return;
    let geometry;
    try{geometry=new ConvexGeometry(vertices);}catch{return;}
    if(!geometry.getAttribute('position')?.count){geometry.dispose();return;}
    const face=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color,transparent:true,opacity:.16,roughness:.7,side:THREE.DoubleSide,depthWrite:false}));
    face.renderOrder=1;parent.add(face);
    const edge=new THREE.LineSegments(new THREE.EdgesGeometry(geometry,8),new THREE.LineBasicMaterial({color,transparent:true,opacity:.85}));parent.add(edge);
  }
  function drawCell(){
    const coordinates=[],n=state.repeat,center=scenePoint(supercell.center);
    for(let axis=0;axis<3;axis++)for(let p=0;p<=n;p++)for(let q=0;q<=n;q++){
      const others=[0,1,2].filter(i=>i!==axis),f=[0,0,0];f[others[0]]=p;f[others[1]]=q;
      const from=scenePoint(fractionalToCartesian(f,crystal.lattice)).sub(center);f[axis]=n;
      const to=scenePoint(fractionalToCartesian(f,crystal.lattice)).sub(center);coordinates.push(...from.toArray(),...to.toArray());
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(coordinates,3));
    cellGroup.add(new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:'#698393',transparent:true,opacity:.32,depthWrite:false})));
  }
  function labelSprite(text,color,size){
    const canvas=document.createElement('canvas');canvas.width=128;canvas.height=64;
    const context=canvas.getContext('2d');context.font='42px Georgia, serif';context.textAlign='center';context.textBaseline='middle';context.fillStyle=color;context.fillText(text,64,34);
    const texture=new THREE.CanvasTexture(canvas), sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthWrite:false,depthTest:false}));
    sprite.scale.set(size*2,size,1);return sprite;
  }
  function drawAxes(){updateOrientation();}
  function captureReference(previous){
    const local=previous.mode==='coordination'||previous.mode==='interstitials'&&previous.siteLocal&&selectedSite;
    return {a:previous.aNm,kind:local?'hull':'cell',points:local?activeAtoms.map(atom=>(atom.scenePosition??scenePoint(atom.position).sub(scenePoint(supercell.center))).toArray()):cellReferencePoints(crystal.lattice,{max:previous.repeat,scale:SCALE})};
  }
  function addPlane(section,center,opacity=.24){
    if(section.points.length<3)return;
    const vertices=section.points.map(p=>scenePoint(p).sub(center)),indices=[];
    for(let i=1;i<vertices.length-1;i++)indices.push(0,i,i+1);
    const geometry=new THREE.BufferGeometry().setFromPoints(vertices);geometry.setIndex(indices);geometry.computeVertexNormals();
    const face=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:'#e8b164',transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false,roughness:.8}));face.renderOrder=2;group.add(face);
    const lineGeometry=new THREE.BufferGeometry().setFromPoints([...vertices,vertices[0]]);
    group.add(new THREE.Line(lineGeometry,new THREE.LineBasicMaterial({color:'#ebc78c',transparent:true,opacity:.9})));
  }
  function buildScene(fit=false){
    if(group)disposeObject(group);
    group=new THREE.Group();runtime.scene.add(group);
    atomsGroup=new THREE.Group();bondsGroup=new THREE.Group();cellGroup=new THREE.Group();axesGroup=new THREE.Group();polyGroup=new THREE.Group();
    group.add(atomsGroup,bondsGroup,cellGroup,axesGroup,polyGroup);atomMeshes=[];activeAtoms=[];currentPlane=null;
    const center=scenePoint(supercell.center),nearest=coord.distance*SCALE,pairs=[];
    if(state.mode==='coordination'){
      const middle=crystal.basis[state.selected];
      activeAtoms=[{...middle,basisIndex:state.selected,position:[0,0,0],scenePosition:new THREE.Vector3()}];
      const included=probeNeighbors(),cutoff=state.probeRadius*coord.distance;
      const context=shells.filter(shell=>shell.distance>cutoff*(1+1e-8)).flatMap(shell=>shell.neighbors).map(n=>({...n,scenePosition:scenePoint(n.vector)}));
      drawAtoms(context,atomsGroup,{opacity:.10});
      for(const neighbor of included){
        const p=scenePoint(neighbor.vector);
        activeAtoms.push({...neighbor,scenePosition:p});
        pairs.push({from:new THREE.Vector3(),to:p,colorA:speciesColor(middle.element),colorB:speciesColor(neighbor.element)});
      }
      drawAtoms(activeAtoms,atomsGroup);
      drawBonds(pairs,bondsGroup,atomDisplayRadius(nearest)*ATOM_STYLE.bondRatio);
      drawPolyhedron(included.map(n=>scenePoint(n.vector)),polyGroup);
      const probe=cutoff*SCALE;
      for(let axis=0;axis<3;axis++){
        const ring=Array.from({length:97},(_,i)=>{const angle=i/96*Math.PI*2,p=[probe*Math.cos(angle),probe*Math.sin(angle),0];return new THREE.Vector3(...(axis===0?p:axis===1?[p[0],0,p[1]]:[0,p[0],p[1]]));});
        const ringGeometry=new THREE.BufferGeometry().setFromPoints(ring);
        group.add(new THREE.Line(ringGeometry,new THREE.LineBasicMaterial({color:'#9cddd9',transparent:true,opacity:.42,depthWrite:false})));
      }
      drawAxes(new THREE.Vector3(-nearest*1.05,-nearest*1.05,-nearest*.9));
      const extent=maxProbeRadius()*nearest;
      sceneBounds=new THREE.Box3(new THREE.Vector3(-extent,-extent,-extent),new THREE.Vector3(extent,extent,extent));
      root.dataset.probeCount=String(included.length);
    }else if(state.mode==='interstitials'&&state.siteLocal&&selectedSite){
      let neighbors=[],total=0;for(const shell of selectedSite.shells){neighbors.push(...shell.neighbors);total+=shell.count;if(total>=selectedSite.referenceCoordination)break;}
      const hostAtoms=neighbors.map(n=>({...n,scenePosition:scenePoint(n.vector),radius:selectedSite.hostRadius*SCALE}));
      drawAtoms(hostAtoms,atomsGroup,{opacity:.38});
      drawAtoms([{element:'site',scenePosition:new THREE.Vector3(),color:'#e9b96e',radius:selectedSite.hostRadius*SCALE*state.guestRatio}],atomsGroup);
      drawPolyhedron(neighbors.map(n=>scenePoint(n.vector)),polyGroup,'#e9b96e');
      pairs.push(...neighbors.map(n=>({from:new THREE.Vector3(),to:scenePoint(n.vector),colorA:'#e9b96e',colorB:speciesColor(n.element)})));
      drawBonds(pairs,bondsGroup,nearest*.022);drawAxes(new THREE.Vector3(-nearest,-nearest,-nearest));
      activeAtoms=hostAtoms;sceneBounds=new THREE.Box3().setFromObject(atomsGroup);
    }else{
      activeAtoms=supercell.atoms;
      if(state.mode==='stacking'&&['fcc','hcp'].includes(state.structure)){
        activeAtoms=activeAtoms.filter(atom=>(state.structure==='fcc'?Math.round(atom.fractional.reduce((s,x)=>s+x,0)):Math.round(2*atom.fractional[2]))<=state.stackLayer);
      }
      if(state.mode==='interstitials'&&selectedSite)activeAtoms=activeAtoms.map(atom=>({...atom,radius:selectedSite.hostRadius*SCALE}));
      drawAtoms(activeAtoms,atomsGroup,{opacity:state.mode==='interstitials'&&selectedSite? .36:1});
      const visible=new Set(activeAtoms.map(a=>a.id));
      const bonds=buildPeriodicBonds(crystal,supercell,{reference:state.shellPolicy==='reference'});
      for(const bond of bonds)if(visible.has(supercell.atoms[bond.a].id)&&visible.has(supercell.atoms[bond.b].id)){
        pairs.push({from:scenePoint(bond.from).sub(center),to:scenePoint(bond.to).sub(center),colorA:atomColor(supercell.atoms[bond.a]),colorB:atomColor(supercell.atoms[bond.b])});
      }
      drawBonds(pairs,bondsGroup,atomDisplayRadius(nearest)*ATOM_STYLE.bondRatio);drawCell();drawAxes();
      if(state.mode==='planes'){
        currentPlane=planeSection(crystal,[state.h,state.k,state.l],{offset:state.offset,repeat:state.repeat});addPlane(currentPlane,center);
        if(state.planeFamily){
          const min=state.repeat*[state.h,state.k,state.l].reduce((s,x)=>s+Math.min(x,0),0),max=state.repeat*[state.h,state.k,state.l].reduce((s,x)=>s+Math.max(x,0),0);
          for(let offset=Math.ceil(min);offset<=max;offset++)if(Math.abs(offset-state.offset)>.15)addPlane(planeSection(crystal,[state.h,state.k,state.l],{offset,repeat:state.repeat}),center,.07);
        }
        if(currentPlane.points.length){
          const o=scenePoint(currentPlane.center).sub(center),normal=point(currentPlane.normal),arrow=new THREE.ArrowHelper(normal,o,state.aNm*.9,'#e9b96e',state.aNm*.1,state.aNm*.05);group.add(arrow);
          const lab=labelSprite('G', '#e9b96e',state.aNm*.13);lab.position.copy(o).addScaledVector(normal,state.aNm*1.05);group.add(lab);
        }
      }
      if(state.mode==='interstitials'&&selectedSite){
        const markers=[];
        for(let i=0;i<state.repeat;i++)for(let j=0;j<state.repeat;j++)for(let k=0;k<state.repeat;k++)for(const site of sites){
          const fractional=site.p.map((v,axis)=>v+[i,j,k][axis]);
          markers.push({element:'site',fractional,position:fractionalToCartesian(fractional,crystal.lattice),color:'#e9b96e',radius:selectedSite.hostRadius*SCALE*state.guestRatio});
        }
        drawAtoms(markers,atomsGroup);
      }
      sceneBounds=new THREE.Box3(scenePoint(supercell.bounds.min).sub(center),scenePoint(supercell.bounds.max).sub(center));sceneBounds.expandByScalar(nearest*.32);
    }
    cellGroup.visible=state.cell;bondsGroup.visible=state.bonds;axesGroup.visible=state.axes;polyGroup.visible=state.polyhedron;
    if(hasReference()){
      const referenceBounds=addComparisonReference(group,comparisonReference);
      if(referenceBounds)sceneBounds.union(referenceBounds);
    }
    root.dataset.referenceVisible=String(!!hasReference());
    if(fit||!Number.isFinite(runtime.camera.position.x)){
      const sphere=sceneBounds.getBoundingSphere(new THREE.Sphere()),target=runtime.controls.target;
      if(state.mode==='coordination')sphere.radius=(maxProbeRadius()+.3)*nearest;
      runtime.fit({center:target.toArray(),radius:sphere.radius+sphere.center.distanceTo(target)},{preserveDirection:true,preserveTarget:true,padding:1.22});
    }
    runtime.invalidate();
    root.dataset.atomCount=String(activeAtoms.length);root.dataset.bondCount=String(pairs.length);
  }
  function updateAtomRadii(){
    if(state.mode==='interstitials'&&state.siteLocal){buildScene(false);return;}
    const matrix=new THREE.Matrix4();
    for(const mesh of atomMeshes)for(let i=0;i<mesh.count;i++){
      const atom=mesh.userData.atoms[i];
      if(atom.element==='site')continue;
      const r=atom.radius??atomDisplayRadius(coord.distance*SCALE,{scale:state.radius/100,elementScale:crystal.species[atom.element]?.radiusScale??1});
      matrix.makeScale(r,r,r);matrix.setPosition(atom.scenePosition??scenePoint(atom.position).sub(scenePoint(supercell.center)));mesh.setMatrixAt(i,matrix);mesh.instanceMatrix.needsUpdate=true;
    }
    for(const mesh of atomMeshes)mesh.computeBoundingSphere();
    runtime.invalidate();
  }
  function modeControls(){
    const node=$('mode-controls');clearMath(node);
    let html='';
    if(state.mode==='coordination'){
      html='<label class="s-label" for="'+id('selected')+'">中心</label><select id="'+id('selected')+'" data-param="selected">'+crystal.basis.map((atom,i)=>'<option value="'+i+'">'+esc(crystal.species[atom.element].label)+' '+triple(atom.p)+'</option>').join('')+'</select>';
    }else if(state.mode==='planes'){
      html='<div class="s-hkl">'+['h','k','l'].map(key=>'<label for="'+id(key)+'">'+key+'<input id="'+id(key)+'" data-param="'+key+'" type="number" min="-5" max="5" step="1" aria-label="Miller '+key+'"></label>').join('')+'</div><div class="s-field"><div class="s-field-head"><label for="'+id('offset')+'" title="h f₁ + k f₂ + l f₃ = t">t</label><output data-output="offset"></output></div><input id="'+id('offset')+'" data-param="offset" type="range" step=".02" aria-label="截面位置"></div><div class="s-switches"><label><input type="checkbox" data-param="planeFamily">面族</label></div><div class="s-inline-actions"><button type="button" data-plane="100">(100)</button><button type="button" data-plane="110">(110)</button><button type="button" data-plane="111">(111)</button><button type="button" data-action="normal" title="沿倒易矢量 G 观察">⊥</button></div><p class="s-small-note" data-role="plane-note"></p>';
    }else if(state.mode==='interstitials'){
      if(sites.length){
        html='<label class="s-label" for="'+id('siteKind')+'">间隙</label><select id="'+id('siteKind')+'" data-param="siteKind"><option value="tetrahedral">四面体</option><option value="octahedral">八面体</option></select><div class="s-field"><label class="s-label" for="'+id('siteIndex')+'">位置</label><select id="'+id('siteIndex')+'" data-param="siteIndex">'+sites.map((site,i)=>'<option value="'+i+'">'+triple(site.p)+'</option>').join('')+'</select></div>'+field('guestRatio',id('guestRatio'))+'<div class="s-switches"><label><input type="checkbox" data-param="siteLocal">局域</label></div><p class="s-small-note" data-role="site-note"></p>';
      }else html+='<div class="s-inline-actions"><button type="button" data-structure="fcc">fcc</button><button type="button" data-structure="bcc">bcc</button><button type="button" data-structure="hcp">hcp</button></div><p class="s-small-note">选择单元素宿主。</p>';
    }else if(state.mode==='stacking'){
      if(['fcc','hcp'].includes(state.structure))html='<div class="s-field"><div class="s-field-head"><label for="'+id('stackLayer')+'" title="保留至层序">n</label><output data-output="stackLayer"></output></div><input id="'+id('stackLayer')+'" data-param="stackLayer" type="range" min="0" max="'+(state.structure==='fcc'?state.repeat*3:state.repeat*2)+'" step="1" aria-label="保留至层序"></div><div class="s-inline-actions"><button type="button" data-action="stack-normal" title="沿堆垛轴观察">轴向</button><button type="button" data-action="stack-side" title="侧视层间位移">侧向</button></div>';
      else html='<div class="s-inline-actions"><button type="button" data-structure="fcc">fcc · ABC</button><button type="button" data-structure="hcp">hcp · AB</button></div>';
    }else{
      html='<label class="s-label" for="'+id('boundary')+'">边界</label><select id="'+id('boundary')+'" data-param="boundary" title="闭区间补全表面原子；半开区间不重复计数"><option value="closed">[0, N]</option><option value="half-open">[0, N)</option></select>';
    }
    node.innerHTML=html;typeset([node]);
  }
  function syncControls(){
    root.querySelectorAll('[data-param]').forEach(input=>{
      const key=input.dataset.param;
      if(input.type==='checkbox')input.checked=state[key];else input.value=String(state[key]);
    });
    root.querySelectorAll('[data-output]').forEach(output=>{
      const key=output.dataset.output;
      output.textContent=key==='repeat'?state.repeat+' × '+state.repeat+' × '+state.repeat:
        key==='radius'?state.radius+'%':key==='aNm'?format(state.aNm)+' nm':key==='stackLayer'?String(state.stackLayer):format(state[key],5);
    });
    root.querySelectorAll('[data-mode]').forEach(button=>{const active=button.dataset.mode===state.mode;button.setAttribute('aria-selected',String(active));button.tabIndex=active?0:-1;});
    root.querySelectorAll('[data-structure]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.structure===state.structure)));
    root.querySelector('[data-action="projection"]').textContent=state.projection==='perspective'?'透视':'正交';
    if(state.analysis)inspectorPanel='theory';else if(inspectorPanel==='theory')inspectorPanel='parameters';
    syncInspector();$('hex-fields').hidden=!crystal.definition.hexagonal;$('u-field').hidden=state.structure!=='wurtzite';$('equal-bonds').hidden=state.structure!=='wurtzite';
    const local=state.mode==='coordination'||state.mode==='interstitials'&&state.siteLocal&&!!selectedSite;
    param('polyhedron').disabled=!local||state.mode==='coordination'&&probeNeighbors().length<4;param('cell').disabled=local;param('repeat').disabled=local;
    param('polyhedron').closest('label').hidden=!local;param('cell').closest('label').hidden=local;$('repeat-field').hidden=local;
    param('radius').disabled=state.mode==='interstitials'&&!!selectedSite;
    $('radius-note').textContent=state.mode==='interstitials'&&selectedSite?'R：接触半径；r：填隙半径。':'s 为显示比例。';
    root.querySelectorAll('[data-radius]').forEach(button=>{button.disabled=param('radius').disabled;button.setAttribute('aria-pressed',String(Number(button.dataset.radius)===state.radius));});
    if(param('offset')){
      const hkl=[state.h,state.k,state.l],min=state.repeat*hkl.reduce((s,x)=>s+Math.min(0,x),0),max=state.repeat*hkl.reduce((s,x)=>s+Math.max(0,x),0);
      param('offset').min=min;param('offset').max=max;param('offset').value=state.offset;
    }
    if(param('stackLayer'))param('stackLayer').value=Math.min(state.stackLayer,Number(param('stackLayer').max));
    syncSceneControls();
  }
  function syncSceneControls(){
    const range=(key,label,title,min,max,step,display)=>({key,label,title,type:'range',min,max,step,value:state[key],display});
    const a=range('aNm','a','晶格常数',.2,.9,.005,format(state.aNm,4)+' nm');
    let controls=[a,range('repeat','N','晶胞重复',1,4,1,state.repeat+'³')];
    if(state.mode==='coordination'){
      const elements=[...new Set(crystal.basis.map(atom=>atom.element))];
      controls=[elements.length>1?{key:'center',label:'A',title:'中心原子',type:'select',value:crystal.basis[state.selected].element,options:elements.map(element=>({value:element,label:crystal.species[element].label}))}:null,
        range('probeRadius','r/d₁','邻域半径',.1,maxProbeRadius(),'any',format(state.probeRadius,3))];
    }
    else if(state.mode==='planes'){
      const hkl=[state.h,state.k,state.l],value=hkl.join(','),presets=[[1,0,0],[1,1,0],[1,1,1],[2,1,0]];
      if(!presets.some(p=>p.join(',')===value))presets.push(hkl);
      controls=[{key:'plane',label:'hkl',title:'晶面指数',type:'select',value,options:presets.map(p=>({value:p.join(','),label:'('+p.join(' ')+')'}))},
        range('offset','t','截面位置',state.repeat*hkl.reduce((s,x)=>s+Math.min(0,x),0),state.repeat*hkl.reduce((s,x)=>s+Math.max(0,x),0),.01,format(state.offset,3))];
    }else if(state.mode==='interstitials'&&selectedSite)controls=[
      {key:'siteKind',label:'CN',title:'间隙类型',type:'select',value:state.siteKind,options:[{value:'tetrahedral',label:'四面体'},{value:'octahedral',label:'八面体'}]},
      range('guestRatio','r/R','填隙球半径比',.02,.55,.005,format(state.guestRatio,3))
    ];
    else if(state.mode==='stacking'&&['fcc','hcp'].includes(state.structure))controls=[
      {key:'structure',label:'',title:'堆垛结构',type:'select',value:state.structure,options:[{value:'fcc',label:'ABC · fcc'},{value:'hcp',label:'AB · hcp'}]},
      range('stackLayer','n','保留至层序',0,state.repeat*(state.structure==='fcc'?3:2),1,String(state.stackLayer))
    ];
    sceneControls.update(controls);
    $('probe-lens').hidden=state.mode!=='coordination';
    renderProbe();
  }
  function renderProbe(){
    const svg=$('probe-plot');if(state.mode!=='coordination'||!shells.length||!svg.clientWidth)return;
    const w=svg.clientWidth,h=svg.clientHeight||152,left=32,right=w-14,top=38,bottom=h-30,maxR=maxProbeRadius();
    const reachable=shells.filter(shell=>shell.distance<=maxR*coord.distance*(1+1e-8));
    const count=probeNeighbors().length,total=reachable.reduce((sum,shell)=>sum+shell.count,0);
    const x=r=>left+(right-left)*r/maxR,y=n=>bottom-(bottom-top)*n/total;
    let n=0,path=`M${left} ${bottom}`,markers='';
    for(const shell of reachable){const r=shell.distance/coord.distance;path+=`H${x(r)}V${y(n+=shell.count)}`;markers+=`<circle cx="${x(r)}" cy="${y(n)}" r="3.5" fill="${r<=state.probeRadius?'#176d70':'#6f8796'}"/>`;}
    path+=`H${right}`;
    const species=[].concat(coord.targetSpecies).join('/'),notation=Object.keys(crystal.species).length>1?`N<tspan baseline-shift="sub" font-size="11">${esc(species)}</tspan>(r)`:'N(r)';
    svg.setAttribute('aria-label',`${coord.element} 中心 → ${species} 邻居；拖动查看累积数；d₁ 为最近 ${species} 距离`);
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.setAttribute('aria-valuemin','.1');svg.setAttribute('aria-valuemax',String(maxR));svg.setAttribute('aria-valuenow',String(state.probeRadius));svg.setAttribute('aria-valuetext',`r/d₁ = ${format(state.probeRadius,3)}，N = ${count}`);
    svg.innerHTML=`<text x="10" y="18" class="s-probe-title">${notation} <tspan class="s-probe-total">${count}</tspan></text><path d="M${left} ${top}V${bottom}H${right}" fill="none" stroke="#52697a"/><path d="${path}" fill="none" stroke="#176d70" stroke-width="2"/>${markers}<line x1="${x(state.probeRadius)}" x2="${x(state.probeRadius)}" y1="${top-5}" y2="${bottom+5}" stroke="#b07a22" stroke-width="1.5"/><circle cx="${x(state.probeRadius)}" cy="${y(count)}" r="5" fill="#b07a22"/><text x="${left-7}" y="${top+4}" text-anchor="end">${total}</text><text x="${left-7}" y="${bottom+4}" text-anchor="end">0</text><text x="${left}" y="${h-10}">0</text><text x="${x(1)}" y="${h-10}" text-anchor="middle">1</text><text x="${right}" y="${h-10}" text-anchor="end">r/d₁</text>`;
  }
  const probePlot=$('probe-plot');let probePointer=null,probeResizeFrame=0;
  const moveProbe=event=>setParameters({probeRadius:pointerFraction(event,probePlot,32/probePlot.clientWidth,(probePlot.clientWidth-14)/probePlot.clientWidth)*maxProbeRadius()});
  probePlot.addEventListener('pointerdown',event=>{if(event.button!==0)return;event.preventDefault();probePointer=event.pointerId;probePlot.setPointerCapture(event.pointerId);moveProbe(event);},{signal:abort.signal});
  probePlot.addEventListener('pointermove',event=>{if(event.pointerId===probePointer)moveProbe(event);},{signal:abort.signal});
  const endProbe=()=>{probePointer=null;};
  probePlot.addEventListener('pointerup',endProbe,{signal:abort.signal});probePlot.addEventListener('pointercancel',endProbe,{signal:abort.signal});
  probePlot.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();setParameters({probeRadius:event.key==='Home'?.1:event.key==='End'?maxProbeRadius():state.probeRadius+(event.key==='ArrowRight'?.05:-.05)});},{signal:abort.signal});
  const probeObserver=new ResizeObserver(()=>{if(probeResizeFrame)return;probeResizeFrame=requestAnimationFrame(()=>{probeResizeFrame=0;if(!disposed)renderProbe();});});
  probeObserver.observe(probePlot);
  function renderShells(){
    const plot=$('shell-chart'),current=state.mode==='interstitials'&&selectedSite?selectedSite.shells:shells;
    if(!current.length){plot.replaceChildren();return;}
    const maxR=current.at(-1).distance/crystal.parameters.a*1.1,maxN=Math.max(...current.map(s=>s.count)),width=258,height=100;
    const x=r=>24+(width-37)*r/maxR,y=n=>70-45*n/maxN;
    let svg='<svg class="s-shell-chart" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="周期距离壳层，横轴距离除以晶格常数，纵轴壳层原子数"><path d="M24 17V70H247" fill="none" stroke="#52697a"/><text x="2" y="14">N</text>';
    for(const shell of current){
      const xx=x(shell.distance/crystal.parameters.a),yy=y(shell.count);
      svg+='<line x1="'+xx+'" y1="70" x2="'+xx+'" y2="'+yy+'" stroke="#3f7d96" stroke-width="2"/><circle cx="'+xx+'" cy="'+yy+'" r="3" fill="#b07a22"/><text x="'+xx+'" y="'+(yy-6)+'" text-anchor="middle">'+shell.count+'</text>';
    }
    for(let i=0;i<4;i++){const r=maxR*i/3;svg+='<text x="'+x(r)+'" y="86" text-anchor="middle">'+format(r,3)+'</text>';}
    svg+='<text x="247" y="99" text-anchor="end">d/a</text></svg>';plot.innerHTML=svg;
    $('shell-label').textContent=state.mode==='interstitials'?'间隙中心':coord.element+'–'+[].concat(coord.targetSpecies).join('/');
    $('shell-table').innerHTML='<table class="s-table"><thead><tr><th>n</th><th>d/a</th><th>N</th></tr></thead><tbody>'+current.map((shell,i)=>'<tr><td>'+(i+1)+'</td><td>'+format(shell.distance/crystal.parameters.a,5)+'</td><td>'+shell.count+'</td></tr>').join('')+'</tbody></table>';
  }
  function renderCompare(){
    const host=$('compare');if(!host)return;
    const placeholder=text=>'<svg class="s-compare-svg" viewBox="0 0 260 104" role="img" aria-label="'+esc(text)+'"><text x="130" y="56" text-anchor="middle" class="s-compare-label">'+esc(text)+'</text></svg>';
    const panels={
      lattice(){
        const m=crystal.definition,phi=packing,boxX=14,boxY=12,box=80;
        let svg='<svg class="s-compare-svg" viewBox="0 0 260 104" role="img" aria-label="晶胞二维投影"><rect x="'+boxX+'" y="'+boxY+'" width="'+box+'" height="'+box+'" fill="#f4f8fb" stroke="#52697a"/>';
        for(const atom of crystal.basis){const px=boxX+clamp(atom.p[0],0,1)*box,py=boxY+(1-clamp(atom.p[1],0,1))*box;svg+='<circle cx="'+px.toFixed(1)+'" cy="'+py.toFixed(1)+'" r="5" fill="'+speciesColor(atom.element)+'" stroke="#ffffff" stroke-width="1.2"/>';}
        svg+='<text x="'+(boxX+2)+'" y="'+(boxY+box+10)+'" class="s-compare-axis">a</text><text x="'+(boxX+box-2)+'" y="'+(boxY+box+10)+'" class="s-compare-axis" text-anchor="end">b</text>';
        const rows=[['晶格常数',format(state.aNm,4)+' nm'],['晶胞原子',String(crystal.basis.length)],['参考配位',String(coord.count)],['硬球堆积',phi===null?'未定义':format(phi,4)]];
        rows.forEach((row,i)=>{const y=24+i*22;svg+='<text x="120" y="'+y+'" class="s-compare-label">'+row[0]+'</text><text x="246" y="'+y+'" class="s-compare-value" text-anchor="end">'+esc(row[1])+'</text>';});
        return {metric:m.shortName+' · a='+format(state.aNm,4)+' nm · η '+(phi===null?'—':format(phi,3)),svg:svg+'</svg>'};
      },
      coordination(){
        const reachable=shells.filter(shell=>shell.distance<=maxProbeRadius()*coord.distance*(1+1e-8));
        if(!reachable.length)return {metric:coord.element+' → '+[].concat(coord.targetSpecies).join('/'),svg:placeholder('无邻居数据')};
        const left=28,right=246,top=18,bottom=78,maxR=maxProbeRadius(),total=reachable.reduce((sum,shell)=>sum+shell.count,0),count=probeNeighbors().length;
        const x=r=>left+(right-left)*r/maxR,y=n=>bottom-(bottom-top)*n/Math.max(1,total);
        let n=0,path='M'+left+' '+bottom;
        for(const shell of reachable){const r=shell.distance/coord.distance;n+=shell.count;path+='H'+x(r).toFixed(1)+'V'+y(n).toFixed(1);}
        path+='H'+right;
        const species=[].concat(coord.targetSpecies).join('/');
        const svg='<svg class="s-compare-svg" viewBox="0 0 260 104" role="img" aria-label="配位累积曲线"><path d="M'+left+' '+top+'V'+bottom+'H'+right+'" fill="none" stroke="#52697a"/><path d="'+path+'" fill="none" stroke="#176d70" stroke-width="2"/><line x1="'+x(state.probeRadius).toFixed(1)+'" x2="'+x(state.probeRadius).toFixed(1)+'" y1="'+(top-4)+'" y2="'+(bottom+4)+'" stroke="#b07a22" stroke-width="1.5"/><circle cx="'+x(state.probeRadius).toFixed(1)+'" cy="'+y(count).toFixed(1)+'" r="4.5" fill="#b07a22"/><text x="'+left+'" y="96">0</text><text x="'+x(1).toFixed(1)+'" y="96" text-anchor="middle">1</text><text x="'+right+'" y="96" text-anchor="end">r/d₁</text><text x="'+right+'" y="13" text-anchor="end">N '+total+'</text></svg>';
        return {metric:coord.element+' → '+species+' · N='+count,svg};
      },
      planes(){
        const preset=[[1,0,0],[1,1,0],[1,1,1],[2,1,0]],cur=[state.h,state.k,state.l],curKey=cur.join(',');
        if(!preset.some(p=>p.join(',')===curKey))preset.push(cur);
        const rows=preset.map(hkl=>({hkl,key:hkl.join(','),d:interplanarSpacing(crystal,hkl)/crystal.parameters.a})),maxD=Math.max(...rows.map(r=>r.d)),top=10,rowH=(104-top)/rows.length,left=54,right=196;
        let svg='<svg class="s-compare-svg" viewBox="0 0 260 104" role="img" aria-label="低指数晶面间距对照"><text x="256" y="8" text-anchor="end">d/a</text>';
        rows.forEach((r,i)=>{const y=top+rowH*(i+.55),len=Math.max(2,(right-left)*r.d/maxD),active=r.key===curKey;svg+='<text x="'+(left-6)+'" y="'+(y+4).toFixed(1)+'" text-anchor="end">('+r.hkl.join(' ')+')</text><rect x="'+left+'" y="'+(y-5).toFixed(1)+'" width="'+len.toFixed(1)+'" height="10" rx="4" fill="'+(active?'#0f8f88':'#9fc3d3')+'"/><text x="'+(right+8)+'" y="'+(y+4).toFixed(1)+'" class="s-compare-value">'+format(r.d,3)+'</text>';});
        svg+='</svg>';
        return {metric:'('+cur.join(' ')+') · d='+format(interplanarSpacing(crystal,cur)*SCALE,4)+' nm',svg};
      },
      interstitials(){
        const list=[['tetrahedral','四面体'],['octahedral','八面体']].map(([kind,label])=>({kind,label,limit:interstitialSites(crystal,kind)[0]?.radiusRatio??null})).filter(item=>item.limit!==null);
        if(!list.length)return {metric:'需单元素宿主',svg:placeholder('间隙模式需单元素宿主')};
        const guest=state.guestRatio,maxV=Math.max(.55,...list.map(item=>item.limit),guest)*1.12,left=58,right=238;
        let svg='<svg class="s-compare-svg" viewBox="0 0 260 104" role="img" aria-label="四面体与八面体间隙半径比对照">';
        list.forEach((r,i)=>{const y=26+i*34,len=Math.max(2,(right-left)*r.limit/maxV),on=r.kind===state.siteKind;svg+='<text x="'+(left-6)+'" y="'+(y+4)+'" text-anchor="end">'+r.label+'</text><line x1="'+left+'" x2="'+right+'" y1="'+y+'" y2="'+y+'" stroke="#c6d6e0" stroke-dasharray="2 3"/><rect x="'+left+'" y="'+(y-6)+'" width="'+len.toFixed(1)+'" height="12" rx="5" fill="'+(on?'#b07a22':'#e3c391')+'"/><text x="'+(left+len+6).toFixed(1)+'" y="'+(y+4)+'" class="s-compare-value">'+format(r.limit,3)+'</text>';});
        const gx=left+(right-left)*Math.min(guest,maxV)/maxV,labelX=clamp(gx,34,226);
        svg+='<line x1="'+gx.toFixed(1)+'" x2="'+gx.toFixed(1)+'" y1="10" y2="82" stroke="#142737" stroke-width="1.6"/><text x="'+labelX.toFixed(1)+'" y="96" text-anchor="middle">r/R '+format(guest,3)+'</text></svg>';
        const current=list.find(item=>item.kind===state.siteKind)??list[0];
        return {metric:current.label+' · r/R ≤ '+format(current.limit,3),svg};
      },
      stacking(){
        if(!['fcc','hcp'].includes(state.structure))return {metric:'fcc / hcp',svg:placeholder('密排层序：fcc 为 ABC，hcp 为 AB')};
        const layers=state.structure==='fcc'?['A','B','C']:['A','B'],colors={A:'#7dbdd8',B:'#e3b16b',C:'#b2c78e'};
        let svg='<svg class="s-compare-svg" viewBox="0 0 260 104" role="img" aria-label="密排层堆垛示意">';
        layers.forEach((name,i)=>{const y=26+i*26,drop=i*10;for(let c=0;c<4;c++){const x=46+drop+c*42;svg+='<circle cx="'+x+'" cy="'+y+'" r="7" fill="'+colors[name]+'" stroke="#ffffff" stroke-width="1.2"/>';}svg+='<text x="'+(28+drop)+'" y="'+(y+4)+'" text-anchor="end" class="s-compare-value">'+name+'</text>';});
        svg+='<text x="248" y="96" text-anchor="end">'+(state.structure==='fcc'?'ABC · [111]':'AB · [001]')+'</text></svg>';
        return {metric:(state.structure==='fcc'?'ABC':'AB')+' · n='+state.stackLayer,svg};
      }
    };
    host.innerHTML=Object.keys(MODES).filter(mode=>mode!==state.mode).map(mode=>{
      const panel=panels[mode]();
      return '<article class="s-compare-card" data-s-compare-pane="'+mode+'"><button type="button" class="s-compare-head" data-compare-mode="'+mode+'" aria-label="切换到'+MODES[mode]+'模式"><strong>'+MODES[mode]+'</strong><span class="s-compare-metric">'+esc(panel.metric)+'</span></button><div class="s-compare-stage">'+panel.svg+'</div></article>';
    }).join('');
  }
  function factRows(rows){return rows.map(([a,b])=>'<dt>'+esc(a)+'</dt><dd>'+esc(b)+'</dd>').join('');}
  function renderInfo(){
    const m=crystal.definition,phi=packing;
    $('title').textContent=m.name+' · '+m.shortName;
    let phase='';
    if(state.mode==='coordination')phase=coord.element+' → '+[].concat(coord.targetSpecies).join('/');
    if(state.mode==='planes')phase='('+[state.h,state.k,state.l].join(' ') +') · t = '+format(state.offset,3);
    if(state.mode==='stacking'&&['fcc','hcp'].includes(state.structure))phase=state.structure==='fcc'?'[111] · ABCABC':'[001] · ABAB';
    $('phase').textContent=phase;
    let legend=Object.entries(crystal.species).map(([element,s])=>[s.label,speciesColor(element)]);
    if(state.mode==='coordination')legend=Object.entries(crystal.species).filter(([element])=>element===coord.element||[].concat(coord.targetSpecies).includes(element)).map(([element,s])=>[s.label,speciesColor(element)]);
    if(state.mode==='stacking'&&['fcc','hcp'].includes(state.structure))legend=[['A','#7dbdd8'],['B','#e3b16b'],...(state.structure==='fcc'?[['C','#b2c78e']]:[])];
    if(state.mode==='interstitials'&&sites.length)legend.push(['r','#e9b96e']);
    $('legend').innerHTML=legend.map(([label,color])=>'<span class="s-legend-item"><i class="s-swatch" style="background:'+color+'"></i>'+esc(label)+'</span>').join('')+(hasReference()?referenceLegend(comparisonReference.a):'');
    const countString=Object.entries(m.referenceCoordination).map(([element,n])=>element+': '+n).join('；');
    $('facts').innerHTML=factRows([['Bravais 点阵',m.bravais],['空间群',m.spaceGroup+' · '+m.spaceGroupNumber],['晶胞原子数',crystal.basis.length],['原胞原子数',m.primitiveAtoms],['参考配位',countString],['示意硬球 η',phi===null?'多元素体系未定义':format(phi,5)]]);
    $('boundary-note').textContent=state.boundary==='closed'?'闭边界球数 '+supercell.atoms.length+'；边界分摊后的晶胞计数 '+format(supercell.weightedCount)+ '。体相配位由无限周期邻域计算。':'半开边界球数 '+supercell.atoms.length+'；截断边界不改变体相配位。';
    root.querySelector('a[href^="index.html?tool=diffraction"]').href='index.html?tool=diffraction&structure='+encodeURIComponent(state.structure)+'&a='+state.aNm+'&cOverA='+state.cOverA+'&u='+state.u+'&h='+state.h+'&k='+state.k+'&l='+state.l;
    let values=[['最近邻距离',format(coord.distance*SCALE,5),'nm'],['严格最近邻',coord.nearestCount,''],['晶胞体积',format(crystal.volume*1e27,5),'nm³'],['硬球堆积率',phi===null?'未定义':format(phi,5),'']];
    if(state.mode==='coordination')values=[['当前配位邻域',probeNeighbors().length,''],['最近等距壳层',coord.nearestCount,''],['最近邻距离',format(coord.distance*SCALE,5),'nm'],['邻域半径',format(state.probeRadius*coord.distance*SCALE,4),'nm']];
    if(state.mode==='planes'){
      const d=interplanarSpacing(crystal,[state.h,state.k,state.l]);
      values=[['面间距',format(d*SCALE,5),'nm'],['倒易矢量模',format(2*Math.PI/d/SCALE,5),'nm⁻¹'],['截面面积',format((currentPlane?.area??0)*1e18,5),'nm²'],['截面位置 t',format(state.offset,4),'']];
      if($('plane-note'))$('plane-note').textContent=m.hexagonal?'('+hexPlaneIndices([state.h,state.k,state.l]).join(' ')+')':'';
    }
    if(state.mode==='interstitials'&&selectedSite){
      const overlap=state.guestRatio>selectedSite.radiusRatio+1e-8;
      values=[['每晶胞间隙',sites.length,''],['最近等距邻居',selectedSite.nearestCount,''],['无重叠 r/R 上限',format(selectedSite.radiusRatio,5),''],['设定 r/R',format(state.guestRatio,4),overlap?'重叠':'可容纳']];
      if($('site-note'))$('site-note').textContent=(state.structure==='bcc'&&state.siteKind==='octahedral'?'CN = 2 + 4。':'')+(selectedSite.referenceSite?'未优化间隙中心。':'')+(overlap?'r > rₘₐₓ':'');
    }
    const symbols={'最近邻距离':'d₁','严格最近邻':'CN₁','晶胞体积':'V','硬球堆积率':'η','中心 / 配体':'A / B','最近等距壳层':'CN₁','当前配位邻域':'N(r)','邻域半径':'r','面间距':'dₕₖₗ','倒易矢量模':'|G|','截面面积':'A','截面位置 t':'t','每晶胞间隙':'Nᵢ','最近等距邻居':'CN₁','无重叠 r/R 上限':'rₘₐₓ/R','设定 r/R':'r/R'};
    $('readouts').innerHTML=values.map(([label,value,unit])=>'<div class="s-readout" title="'+esc(label)+'" aria-label="'+esc(label+': '+value+' '+unit)+'"><span>'+esc(symbols[label]||label)+'</span><strong>'+esc(value)+(unit?'<small>'+esc(unit)+'</small>':'')+'</strong></div>').join('');
    renderShells();
    renderCompare();
    $('basis').innerHTML='<table class="s-table"><thead><tr><th>元素</th><th>分数坐标</th></tr></thead><tbody>'+crystal.basis.map(a=>'<tr><td>'+esc(a.element)+'</td><td>'+triple(a.p)+'</td></tr>').join('')+'</tbody></table>';
    if(state.analysis)renderTheory();
    root.dataset.structure=state.structure;root.dataset.mode=state.mode;root.dataset.coordination=String(coord.count);
    root.dataset.physics=JSON.stringify({structure:state.structure,coordination:coord.count,nearestCount:coord.nearestCount,nearestDistance:coord.distance,cellAtoms:crystal.basis.length,displayAtoms:activeAtoms.length,weightedCount:supercell.weightedCount,packing:phi,cellVolume:crystal.volume});
  }
  function renderComparison(){
    const rows=Object.entries(STRUCTURES).map(([key,m])=>{
      const c=createCrystal(key),n=coordination(c,0);
      return '<tr><td><button type="button" data-structure="'+key+'">'+esc(m.shortName)+'</button></td><td>'+c.basis.length+'</td><td>'+n.count+'</td><td>'+format(n.distance,3)+'</td><td>'+(packingFraction(c)==null?'—':format(packingFraction(c),3))+'</td></tr>';
    });
    $('comparison').innerHTML='<table class="s-table"><thead><tr><th>原型</th><th>原子</th><th>CN₁</th><th>d/a</th><th>η</th></tr></thead><tbody>'+rows.join('')+'</tbody></table><p class="s-small-note">CN₁ 对应表中基元的第一个原子；异种配位详见当前结构数值。</p>';
  }
  function renderTheory(){
    clearMath($('theory'));$('theory').innerHTML=structureDigest(state,crystal,{coord,sites,selectedSite});
    $('theory-title').textContent={lattice:'晶格、基元与计数',coordination:'从周期距离到配位',planes:'从倒易基矢到晶面',interstitials:'间隙几何与半径比',stacking:'密排层的三维几何'}[state.mode];
    typeset([$('theory')]);syncInspector();
  }
  function updateDiagnostics(){
    if(disposed)return;
    root.dataset.camera=JSON.stringify(runtime.getState());root.dataset.metrics=JSON.stringify(runtime.getMetrics());
    if(dev&&$('dev').open)$('metrics').textContent=JSON.stringify(runtime.getMetrics(),null,2);
  }
  function refresh(fit=false,rebuildControls=false){
    if(disposed)return;
    rebuildPhysics();if(rebuildControls)modeControls();buildScene(fit);syncControls();renderInfo();updateDiagnostics();
  }
  function schedule(fit=false,rebuildControls=false){
    pendingFit=pendingFit||fit;
    if(rebuildControls)root.dataset.controlsDirty='1';
    if(scheduled)return;
    scheduled=requestAnimationFrame(()=>{
      scheduled=0;const needFit=pendingFit;pendingFit=false;const controlsDirty=root.dataset.controlsDirty==='1';delete root.dataset.controlsDirty;
      refresh(needFit,controlsDirty);saveState(false);
    });
  }
  function setParameters(values={},flags={}){
    if(disposed)return;
    const previous=state;
    if(values.structure&&values.structure!==state.structure)values={selected:0,siteIndex:0,...values};
    if(values.mode==='planes'&&state.mode!=='planes'&&values.offset==null)values={...values,offset:state.repeat*(state.h+state.k+state.l)/2};
    if(values.mode==='stacking'&&state.mode!=='stacking')values={...values,stackLayer:state.repeat*(state.structure==='fcc'?3:2)};
    if(['h','k','l','repeat'].some(k=>k in values)&&state.mode==='planes'&&values.offset==null){
      const next={...state,...values};values={...values,offset:next.repeat*(next.h+next.k+next.l)/2};
    }
    state=sanitize({...state,...values});
    const changed=Object.keys(DEFAULTS).filter(k=>state[k]!==previous[k]);
    if(!changed.length)return;
    if(changed.some(key=>['structure','mode','repeat','selected','siteKind','siteIndex','siteLocal','shellPolicy'].includes(key)))comparisonReference=null;
    else if(changed.includes('aNm')&&!comparisonReference)comparisonReference=captureReference(previous);
    const controlsDirty=changed.some(k=>['structure','mode','siteKind','repeat'].includes(k));
    const fit=changed.some(k=>['structure','mode','repeat','siteLocal','aNm','cOverA','u'].includes(k));
    if(changed.includes('projection'))runtime.setProjection(state.projection);
    if(changed.includes('analysis')&&state.analysis){inspectorPanel='theory';inspectorOpen=true;}
    if(changed.every(k=>['cell','bonds','axes','polyhedron','analysis','projection','radius'].includes(k))){
      if(changed.includes('radius'))updateAtomRadii();
      if(cellGroup)cellGroup.visible=state.cell;if(bondsGroup)bondsGroup.visible=state.bonds;if(axesGroup)axesGroup.visible=state.axes;if(polyGroup)polyGroup.visible=state.polyhedron;
      syncControls();if(state.analysis&&changed.includes('analysis'))renderTheory();runtime.resize();runtime.invalidate();saveState(!!flags.push);return;
    }
    if(flags.immediate){refresh(fit,controlsDirty);saveState(!!flags.push);}else schedule(fit,controlsDirty);
  }
  root.addEventListener('input',event=>{
    const input=event.target;if(!input.matches('[data-param]')||input.tagName==='SELECT'||input.type==='checkbox')return;
    const key=input.dataset.param;
    if(input.type==='number'&&input.value==='')return;
    const value=Number(input.value);
    if(['h','k','l'].includes(key)&&![state.h,state.k,state.l].map((v,i)=>['h','k','l'][i]===key?value:v).some(Boolean)){
      input.setAttribute('aria-invalid','true');$('status').textContent='(000) 不定义晶面；至少一个指数须非零。';return;
    }
    input.removeAttribute('aria-invalid');$('status').textContent='';setParameters({[key]:value});
  },{signal:abort.signal});
  root.addEventListener('change',event=>{
    const input=event.target;
    if(input.matches('[data-role="data-select"]')){dataPanel=input.value;syncInspector();saveState(false);return;}
    if(!input.matches('[data-param]'))return;
    if(input.type==='checkbox')setParameters({[input.dataset.param]:input.checked});
    else if(input.tagName==='SELECT')setParameters({[input.dataset.param]:input.value},{immediate:true,push:true});
  },{signal:abort.signal});
  root.addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button)return;
    if(button.dataset.panel){showPanel(button.dataset.panel);return;}
    if(button.dataset.radius){setParameters({radius:Number(button.dataset.radius)});return;}
    if(button.dataset.compareMode){setParameters({mode:button.dataset.compareMode},{immediate:true,push:true});return;}
    if(button.dataset.mode){setParameters({mode:button.dataset.mode},{immediate:true,push:true});return;}
    if(button.dataset.structure){setParameters({structure:button.dataset.structure},{immediate:true,push:true});return;}
    if(button.dataset.plane){const values=button.dataset.plane.split('').map(Number);setParameters({h:values[0],k:values[1],l:values[2]});return;}
    if(button.dataset.view){
      if(button.dataset.view==='iso')runtime.setViewDirection([3.2,4,2.7]);
      else runtime.setViewDirection(fractionalToCartesian(button.dataset.view.split('').map(Number),crystal.lattice));
      return;
    }
    switch(button.dataset.action){
      case 'projection':setParameters({projection:state.projection==='perspective'?'orthographic':'perspective'});break;
      case 'reset':resetView();break;
      case 'analysis':showPanel('theory');break;
      case 'inspector':if(inspectorOpen&&inspectorPanel==='parameters')closeInspector();else showPanel('parameters');break;
      case 'menu':menuOpen=!menuOpen;if(menuOpen&&!inspectorPinned)inspectorOpen=false;syncInspector();break;
      case 'pin':inspectorPinned=!inspectorPinned;syncInspector();saveState(false);break;
      case 'close-inspector':closeInspector();break;
      case 'ideal':setParameters({cOverA:IDEAL_HEX_RATIO,u:.375});break;
      case 'equal-bonds':setParameters({u:.25+1/(3*state.cOverA**2)});break;
      case 'normal':runtime.setViewDirection(reciprocalVector(crystal,[state.h,state.k,state.l]));break;
      case 'stack-normal':runtime.setViewDirection(state.structure==='fcc'?[1,1,1]:[0,0,1]);break;
      case 'stack-side':runtime.setViewDirection(state.structure==='fcc'?[1,-1,.12]:[1,.15,.12]);break;
      case 'metrics':updateDiagnostics();$('metrics').textContent=JSON.stringify(runtime.getMetrics(),null,2);break;
      case 'export':exportCSV();break;
    }
  },{signal:abort.signal});
  bindTabKeys(root.querySelector('.s-mode-tabs'),()=>[...root.querySelectorAll('[data-mode]')],{signal:abort.signal});
  root.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    if(menuOpen){event.preventDefault();menuOpen=false;syncInspector();root.querySelector('[data-action="menu"]').focus({preventScroll:true});}
    else if(inspectorOpen){event.preventDefault();const detail=$('theory').querySelector('.s-full-theory');if(inspectorPanel==='theory'&&detail?.open){detail.open=false;syncInspector();}else closeInspector();}
  },{signal:abort.signal});
  root.addEventListener('pointerdown',event=>{
    if(menuOpen&&!event.target.closest('.s-menu,[data-action="menu"]')){menuOpen=false;syncInspector();}
    if(inspectorOpen&&!inspectorPinned&&event.target.closest('.s-stage'))closeInspector(false);
  },{signal:abort.signal});
  $('theory').addEventListener('toggle',event=>{if(event.target.matches('.s-full-theory'))syncInspector();},{signal:abort.signal,capture:true});
  if(!options.embedded)window.addEventListener('popstate',()=>{state=stateFromURL();refresh(true,true);runtime.setProjection(state.projection);},{signal:abort.signal});
  function exportCSV(){
    const rows=['element,f1,f2,f3,x_m,y_m,z_m,boundary_weight',...supercell.atoms.map(a=>[a.element,...a.fractional,...a.position,a.boundaryWeight].join(','))];
    const blob=new Blob(['\ufeff'+rows.join('\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download=state.structure+'-coordinates.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function getState(){return {...state,ui:{panel:inspectorPanel,data:dataPanel,open:inspectorOpen,pinned:inspectorPinned,reference:comparisonReference},camera:runtime.getState()};}
  function getPhysics(){return {crystal,coordination:coord,supercell,shells,sites,probe:{radius:state.probeRadius*coord.distance,maxRadius:maxProbeRadius()*coord.distance,species:coord.targetSpecies,neighbors:probeNeighbors()}};}
  function dispose(){
    if(disposed)return;disposed=true;if(scheduled)cancelAnimationFrame(scheduled);scheduled=0;
    if(probeResizeFrame)cancelAnimationFrame(probeResizeFrame);probeObserver.disconnect();
    abort.abort();clearMath(root);runtime.dispose();root.remove();atomMeshes=[];group=null;
    if(window.MaterialsLabStructure===api)delete window.MaterialsLabStructure;
  }
  const api={setParameters,getState,getPhysics,getMetrics:runtime.getMetrics,resize:runtime.resize,pause:runtime.pause,resume:runtime.resume,dispose,
    select:structure=>setParameters({structure},{immediate:true}),root,runtime};
  refresh(true,true);renderComparison();typeset();
  if(saved.camera)runtime.restoreState(saved.camera);
  saveState(false);
  window.MaterialsLabStructure=api;
  return api;
}
