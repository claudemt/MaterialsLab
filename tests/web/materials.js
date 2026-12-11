
const $=id=>document.getElementById(id),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const report={method:'Production DOM handlers; scientific state; actual geometry; viewport bounds; lifecycle. Native pointer review recorded separately.',results:[],done:false};
window.MaterialsLabMaterialsReport=report;
const only=new URLSearchParams(location.search).get('only');
let frame,w,d,api;
const assert=(v,message)=>{if(!v)throw Error(message);};
const near=(a,b,t=1e-7)=>Math.abs(a-b)<=t*Math.max(Math.abs(b),1e-18);
async function until(fn,label,timeout=25000){const t=performance.now();while(performance.now()-t<timeout){const v=fn();if(v)return v;await sleep(40);}throw Error('Timed out: '+label);}
const frames=()=>Promise.race([new Promise(r=>w.requestAnimationFrame(()=>w.requestAnimationFrame(()=>w.requestAnimationFrame(r)))),sleep(18000).then(()=>{throw Error('No visible animation frames');})]);
const params=()=>{const state=api.getState().state;return (state.workspaceState||state).parameters;};
const physics=()=>api.getObservables();
const errors=()=>{const p=w?.__materialslabBrowserProbe;return [...(p?.errors||[]),...(p?.resources||[]),...(p?.rejections||[]),...(p?.consoleErrors||[])];};
function show(){report.passed=report.results.filter(r=>r.pass).length;$('report').textContent=JSON.stringify(report,null,2);}
async function test(name,fn){if(only&&!only.split(',').some(prefix=>name.startsWith(prefix)))return;$('status').textContent=name;try{const evidence=await fn();assert(!errors().length,JSON.stringify(errors()));report.results.push({name,pass:true,evidence});}catch(e){report.results.push({name,pass:false,error:String(e.stack||e),runtime:errors()});}show();}
async function open(path,size=[1024,768]){
 api?.dispose?.();frame?.remove();api=null;frame=document.createElement('iframe');frame.style.width=size[0]+'px';frame.style.height=size[1]+'px';$('preview').replaceChildren(frame);
 const u=new URL('browser.html',import.meta.url);u.searchParams.set('runner','1');u.searchParams.set('target',new URL('../'+path,import.meta.url));frame.src=u;
 w=await until(()=>frame.contentWindow?.__materialslabBrowserProbe?.loaded&&frame.contentWindow,'page loaded');d=w.document;
 api=await until(()=>w.MaterialsLabStudio?.getState().ready&&w.MaterialsLabStudio,'studio ready');await frames();
}
async function tool(id,state){assert(await api.selectTool(id,state),'Failed to mount '+id);await frames();}
async function click(sel){const el=d.querySelector(sel);assert(el&&el.getBoundingClientRect().width>0&&!el.closest('[hidden]'),'Invisible action '+sel);el.click();await frames();}
async function input(key,value){const el=d.querySelector('[data-parameter="'+key+'"]');assert(el&&!el.closest('[hidden]')&&el.getBoundingClientRect().width>0,'Invisible input '+key);el.value=String(value);el.dispatchEvent(new w.Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));await frames();return el;}
const geometry=()=>[...d.querySelectorAll('.material-visual path,.material-visual circle,.material-visual polygon,.material-visual rect,.material-visual line')].map(el=>['d','points','x','y','cx','cy','r','width','height','x1','x2','y1','y2','fill'].map(k=>el.getAttribute(k)||'').join(',')).join('|');
function box(sel){const el=typeof sel==='string'?d.querySelector(sel):sel,r=el?.getBoundingClientRect();assert(r&&r.width>0&&r.height>0,'Hidden '+sel);return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};}
function bounds(){
 assert(d.documentElement.scrollWidth<=w.innerWidth+1&&d.documentElement.scrollHeight<=w.innerHeight+1,'Page scrolls');
 const stage=box('.material-stage'),dock=box('.material-dock'),bar=box('.material-viewbar');assert(stage.height>=180,'Main stage too small');assert(stage.bottom<=dock.y+1,'Dock covers stage');
 const controls=[...d.querySelectorAll('.material-primary .material-control')].filter(el=>!el.hidden);assert(controls.length<=3,'More than three primary controls');
 for(const el of [...d.querySelectorAll('.material-viewbar button'),...controls])if(!el.closest('[hidden]')&&el.getBoundingClientRect().width){const r=box(el);assert(r.x>=-.5&&r.right<=w.innerWidth+.5&&r.bottom<=w.innerHeight+.5,'Control outside viewport '+el.textContent);}
 const svg=d.querySelector('.material-visual'),isCrystal=d.querySelector('.materials-study').dataset.view==='crystal';assert((w.getComputedStyle(svg).display==='none')===isCrystal,'Plot visibility does not match the actual view');if(!isCrystal){assert(!/NaN|Infinity/.test(svg.innerHTML),'Nonfinite drawing');for(const el of svg.querySelectorAll('text')){const r=el.getBoundingClientRect(),color=w.getComputedStyle(el).fill;assert(color!=='rgb(0, 0, 0)','Black plot label on dark stage: '+el.textContent);if(!el.closest('[clip-path]'))assert(r.left>=-1&&r.right<=w.innerWidth+1,'Clipped SVG text '+el.textContent+' '+JSON.stringify({left:r.left,right:r.right}));}}
 return {stage,dock,bar,primary:controls.map(el=>el.dataset.control)};
}
async function resize(width,height){frame.style.width=width+'px';frame.style.height=height+'px';await frames();await sleep(70);await frames();}
const defaults={processing:{temperature:800,rate:100,logTime:1.35,program:'hold',logDensity:14,activation:80,section:0,view:'microstructure'},strength:{d:20,strain:3,crackLog:.5,E:120,sigma0:60,kHP:.45,Kc:20,recovery:14,view:'grains'},transport:{temperature:900,dopant:8,thickness:250,voltage:.3,logFrequency:3,electrode:'reference',view:'conductivity'},characterization:{lattice:'fcc',cells:5,a:.4,u:.012,q:27.2,r:.55,view:'spectrum'}};
try{
 await open('index.html?tool=processing');
 await test('Processing: thermal history, radius, transformed volume and visible section agree',async()=>{
  await tool('processing',defaults.processing);const before={R:physics().radius,X:physics().fraction,area:physics().sectionFraction},g=geometry();await input('logTime',1.6);const after={R:physics().radius,X:physics().fraction,area:physics().sectionFraction};assert(after.R>before.R&&after.X>before.X,'History did not grow transformed volume');assert(g!==geometry(),'Section geometry unchanged');assert(near(Number(d.querySelector('[data-processing-volume-fraction]').dataset.processingVolumeFraction),physics().fraction),'Rendered X differs from physics');
  await input('logTime',1.35);await input('rate',20);const slow=physics().radius;await input('rate',200);assert(!near(physics().radius,slow),'Precooling rate is ineffective');return {before,after,slowCoolingRadius:slow,fastCoolingRadius:physics().radius};
 });
 await test('Processing: play, pause, reading suspension, resume and static-view stop',async()=>{
  await tool('processing',defaults.processing);await input('logTime',.3);await click('[data-action="play"]');await until(()=>params().logTime>.33,'animation progress');await api.showTheory(true);await frames();const held=params().logTime;await sleep(180);assert(params().logTime===held,'Reading did not pause animation');await api.showTheory(false);await frames();await until(()=>params().logTime>held+.02,'animation resumed');await click('[data-action="play"]');const paused=params().logTime;await sleep(180);assert(params().logTime===paused,'Pause button ineffective');await click('[data-action="play"]');api.setParameters({view:'growth'});await frames();const stopped=params().logTime;await sleep(180);assert(params().logTime===stopped,'Programmatic static view kept animation active');assert(d.querySelector('[data-action="play"]').hidden,'Static growth curve shows play');return {held,paused,stopped};
 });
 await test('Processing: suspended updates render on resume and reset restores the default view', async () => {
  await tool('processing', defaults.processing);
  const root = d.querySelector('.materials-study');
  const study = root.materialsAPI;
  const before = study.getPhysics();
  study.setParameters({temperature: 850, view: 'growth'});
  study.pause();
  study.setParameters({temperature: 950});
  study.resize();
  await frames();
  assert(study.getPhysics() === before, 'Paused workspace recalculated');
  study.resume();
  await frames();
  assert(study.getPhysics() !== before && JSON.parse(root.dataset.parameters).temperature === 950, 'Final state was not rendered after resume');
  await click('[data-action="reset"]');
  const restored = study.getState().parameters;
  assert(restored.view === 'path' && restored.temperature === 800, 'Reset did not restore the default view and parameters');
  assert(root.querySelector('[data-view="path"]').getAttribute('aria-selected') === 'true', 'Active tab was not reset');
  return {temperature: restored.temperature, view: restored.view};
 });
 await test('Processing: contextual growth controls and keyboard temperature probe',async()=>{
  await click('[data-view="growth"]');assert([...d.querySelectorAll('.material-primary .material-control')].filter(e=>!e.hidden).map(e=>e.dataset.control).join()==='temperature','Irrelevant growth controls visible');const svg=d.querySelector('.material-visual'),before=params().temperature;svg.dispatchEvent(new w.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));await frames();assert(params().temperature===before+5,'Wrong keyboard probe');await click('[data-action="parameters"]');await input('activation',90);await click('.material-drawer [data-action="close"]');return {temperature:params().temperature,activation:params().activation,velocity:Number(d.querySelector('[data-processing-velocity]').dataset.processingVelocity)};
 });
 await test('Strength: grain size changes geometry and initial flow threshold',async()=>{
  await tool('strength',defaults.strength);await input('d',80);const coarse={sy:physics().initialYield,grains:Number(d.querySelector('[data-grain-count]').dataset.grainCount)},g=geometry();await input('d',10);const fine={sy:physics().initialYield,grains:Number(d.querySelector('[data-grain-count]').dataset.grainCount)};assert(fine.sy>coarse.sy&&fine.grains>coarse.grains&&g!==geometry(),'Grain control does not affect organization and strength');return {coarse,fine};
 });
 await test('Strength: hardening, recovery, unload and fracture refer to the same state',async()=>{
  await click('[data-view="curve"]');await input('strain',5);const flow=physics().current.flow;assert(near(physics().current.strain,physics().current.elastic+physics().current.plastic),'Strain decomposition');await click('[data-view="mechanisms"]');await input('recovery',0);const noRecovery=physics().current.rho;await input('recovery',30);assert(physics().current.rho<noRecovery,'Recovery did not reduce dislocation density');await click('[data-view="tolerance"]');const stress=physics().sigmaK;await input('crackLog',1.3);assert(physics().sigmaK<stress,'Crack threshold unchanged');assert(near(Number(d.querySelector('[data-reload-yield]').dataset.reloadYield),physics().current.flow),'Fracture uses a different strength state');return {flow,noRecovery,withRecovery:physics().current.rho,threshold:physics().sigmaK,zoneRatio:physics().zoneRatio};
 });
 await test('Transport: conductivity controls are effective and irrelevant controls are hidden',async()=>{
  await tool('transport',defaults.transport);const sigma=physics().sigma;await input('temperature',1100);assert(physics().sigma>sigma,'Temperature did not change conductivity');const n=physics().n;await input('dopant',16);assert(near(physics().n/n,2),'Dopant density is not consistent');assert(d.querySelector('[data-control="thickness"]').hidden,'Inactive membrane control visible in conductivity view');await click('[data-action="parameters"]');assert(d.querySelector('[data-control="voltage"]').hidden&&d.querySelector('[data-control="electrode"]').hidden,'Inactive boundary parameters visible');await click('.material-drawer [data-action="close"]');return {sigmaBefore:sigma,sigmaAfter:physics().sigma,n:physics().n};
 });
 await test('Transport: thickness changes current, bias reverses it, frequency changes impedance',async()=>{
  await tool('transport',{...defaults.transport,view:'potential'});const before={j:physics().j,drop:physics().bulkDrop},g=geometry();await input('thickness',1500);assert(physics().j<before.j&&g!==geometry(),'Thickness leaves current/potential unchanged');await click('[data-view="current"]');const svg=d.querySelector('.material-visual');svg.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Home',bubbles:true}));await frames();assert(params().voltage===-.6&&physics().j<0,'Current keyboard probe does not set voltage');await click('[data-view="impedance"]');const oldZ=physics().Z.magnitude;d.querySelector('.material-visual').dispatchEvent(new w.KeyboardEvent('keydown',{key:'End',bubbles:true}));await frames();assert(params().logFrequency===7&&!near(oldZ,physics().Z.magnitude),'Frequency keyboard probe ineffective');return {before,current:physics().j,Z:physics().Z,residual:physics().residual};
 });
 await test('Characterization: finite cluster and displacement alter spectrum on fixed axes',async()=>{
  await tool('characterization',defaults.characterization);const before={N:physics().count,I:physics().selected.total},g=geometry();await input('cells',2);assert(physics().count===32&&g!==geometry(),'Finite fcc size ineffective');const actual=d.querySelector('[data-series="total"]').getAttribute('d');await input('u',.03);assert(actual!==d.querySelector('[data-series="total"]').getAttribute('d'),'Displacement leaves spectrum unchanged');await click('[data-view="components"]');assert(near(physics().selected.total,physics().selected.coherent+physics().selected.diffuse),'Coherent + diffuse identity');return {before,after:{N:physics().count,I:physics().selected.total}};
 });
 await test('Characterization: atomic pairs, zero-displacement sticks and probe are active',async()=>{
  await click('[data-view="pairs"]');await input('u',0);assert(d.querySelectorAll('[data-distance]').length>2,'Zero displacement shells missing');await input('u',.01);assert(d.querySelector('[data-pair-distribution]'),'Broadened pair distribution absent');d.querySelector('.material-visual').dispatchEvent(new w.KeyboardEvent('keydown',{key:'End',bubbles:true}));await frames();assert(params().r===2.4,'Pair keyboard probe changes wrong parameter');return {r:params().r,u:physics().u,nearest:physics().nearest};
 });
 await test('Characterization: real WebGL, projection and same-camera displacement changes',async()=>{
  await click('[data-view="crystal"]');await until(()=>w.__materialslabBrowserProbe.contexts.some(c=>c.type==='webgl2'&&c.draws>0),'WebGL draw');const svg=d.querySelector('.material-visual'),canvas=d.querySelector('.material-custom canvas'),b=canvas.getBoundingClientRect();assert(w.getComputedStyle(svg).display==='none'&&svg.getClientRects().length===0,'Stale SVG overlays the crystal');assert(d.elementFromPoint(b.x+b.width/2,b.y+b.height/2)===canvas,'Crystal drag is intercepted by another layer');const before=params().camera;assert(d.querySelector('.material-custom').dataset.atomCount==='32','Wrong rendered atom count');await input('u',.02);const after=params().camera;assert(before.position.every((x,i)=>near(x,after.position[i])),'Displacement refitted camera');await click('[aria-label="切换投影"]');assert(params().camera.projection!==before.projection,'Projection control ineffective');return {count:physics().count,before:before.projection,after:params().camera.projection,plotDisplay:w.getComputedStyle(svg).display,canvasReceivesPointer:true};
 });
 await test('Characterization: logarithmic clipping and integer external state are faithful',async()=>{
  await tool('characterization',{...defaults.characterization,cells:2.6});assert(params().cells===3&&physics().count===108,'External count is not canonicalized');api.setParameters({cells:7,a:.28,u:0,q:19.4,view:'components'});await frames();const value=physics().selected.total;assert(value>0&&value<.01,'Expected below-axis counterexample');const svg=d.querySelector('.material-visual'),cursor=svg.querySelector('circle[data-intensity]'),rect=svg.querySelector('#character-spectrum rect'),bottom=Number(rect.getAttribute('y'))+Number(rect.getAttribute('height'));assert(Number(cursor.getAttribute('cy'))>bottom&&cursor.getAttribute('clip-path')==='url(#character-spectrum)','Low intensity is lifted to a false floor or escapes clipping');const diffuse=svg.querySelector('[data-series="diffuse"]');assert(diffuse.getAttribute('clip-path')==='url(#character-spectrum)'&&svg.textContent.includes('弥散 0'),'Zero diffuse term is not explicit');return {countInput:2.6,canonicalCount:3,lowIntensity:value,cursorY:Number(cursor.getAttribute('cy')),axisBottom:bottom};
 });
 await test('Layout: all seventeen views fit 1440×900, 1024×768 and 390×844',async()=>{
  const layouts=[],views={processing:['path','microstructure','fraction','growth','grains'],strength:['grains','curve','mechanisms','tolerance'],transport:['conductivity','potential','current','impedance'],characterization:['spectrum','crystal','pairs','components']};
  for(const size of [[1440,900],[1024,768],[390,844]]){await resize(...size);for(const [id,list] of Object.entries(views)){await tool(id,defaults[id]);for(const view of list){await click('[data-view="'+view+'"]');layouts.push({size,id,view,...bounds()});}}}return layouts;
 });
 await test('State: integrated parameters and view survive navigation and URL reload',async()=>{
  await resize(1024,768);await tool('processing',{...defaults.processing,temperature:735,rate:65,logTime:1.62,view:'fraction'});const before=params();await tool('strength',defaults.strength);await tool('processing');assert(params().temperature===735&&params().view==='fraction'&&params().rate===65,'Navigation state lost');await sleep(200);const target=w.location.pathname+w.location.search;await open(target.startsWith('/')?target.slice(1):target);const after=params();assert(after.temperature===735&&after.view==='fraction'&&after.logTime===1.62,'URL state lost');return {before,after};
 });
 await test('Canonical workspaces: crystal presets use one current route',async()=>{
  const evidence=[];for(const structure of ['bcc','fcc','hcp','nacl','cscl','diamond','wurtzite','fluorite']){await tool('structures',{structure,mode:'lattice'});const state=api.getState();assert(state.runtime==='native'&&state.route.id==='structures','Wrong canonical route');assert(d.querySelector('canvas'),'No crystal scene');evidence.push({structure,state:state.state.structure||state.state.params?.structure});}
  for(const id of ['workbench','atlas']){await tool(id);const child=d.getElementById('studio-frame');assert(child?.contentDocument.querySelector('canvas,svg'),'No '+id+' scene');evidence.push({id,path:child.contentWindow.location.pathname});}return evidence;
 });
 await test('Connections: annealing grain size reaches strength and Hall–Petch without slider rounding',async()=>{
  await tool('processing',{...defaults.processing,view:'grains',temperature:850,rate:80,logTime:1.78});const diameter=physics().grain.diameter*1e6,g=geometry();await input('logTime',1.98);assert(geometry()!==g&&physics().grain.diameter*1e6>diameter,'Grain growth does not alter geometry');const transfer=api.getConnections().find(c=>c.id==='anneal-strength');assert(transfer?.enabled,'Valid grain transfer unavailable');
  await click('#studio-connections summary');await click('[data-connection="anneal-strength"]');await until(()=>api.getState().ready&&api.getState().route.id==='strength','strength handoff');await frames();assert(near(params().d,transfer.patch.d,1e-12),'Mechanical grain size rounded or changed');const yieldMPa=physics().initialYield/1e6;
  assert(await api.followConnection('strength-hall-petch'),'Hall–Petch handoff');await frames();assert(near(params().d,transfer.patch.d,1e-12),'Base experiment rounded grain size');assert(near(physics().yield,yieldMPa,1e-12),'Initial yield does not agree');
  assert(await api.followConnection('hall-petch-strength'),'Reverse handoff');await frames();assert(near(params().d,transfer.patch.d,1e-12)&&params().strain===0,'Reverse state differs');return {d:transfer.patch.d,yieldMPa};
 });
 await test('Connections: immediate state changes cannot send a previous frame',async()=>{
  await tool('strength',defaults.strength);api.setParameters({d:16.5730428065962,sigma0:83.123456789});const link=api.getConnections().find(c=>c.id==='strength-hall-petch');assert(link.patch.d===16.5730428065962&&link.patch.s0===83.123456789,'Stale render data used for transfer');assert(await api.followConnection(link.id),'Immediate transfer failed');await frames();assert(params().d===link.patch.d&&params().s0===link.patch.s0,'Exact state lost');return link.patch;
 });
 await test('Connections: extrapolation is disabled without silently clipping the physical value',async()=>{
  await tool('processing',{...defaults.processing,view:'grains',temperature:1090,logTime:3,grainInitial:60,grainActivation:100});const connection=api.getConnections()[0];assert(connection.quantity.value>100&&!connection.enabled,'Out-of-range grain transfer enabled');await click('#studio-connections summary');const button=d.querySelector('[data-connection="anneal-strength"]');assert(button.disabled&&button.textContent.includes('[5, 100]'),'Missing target range');assert(!await api.followConnection(connection.id),'Disabled transfer navigated');assert(api.getState().route.id==='processing','Source state was lost');await click('#studio-connections summary');return {diameter:connection.quantity.value,reason:connection.reason};
 });
 await test('Connections: carrier density and single-interface overpotential preserve current',async()=>{
  const state={...defaults.transport,temperature:1100,dopant:16,view:'potential'};await tool('transport',state);const before=physics();assert(await api.followConnection('transport-conductivity'),'Conductivity handoff');await frames();assert(near(physics().sigma,before.sigma,1e-12),'Conductivity differs after handoff');assert(near(params().conc,before.n/1e26,1e-12)&&near(params().D,before.D,1e-12),'Carrier state rounded');
  await tool('transport',state);const device=physics();assert(await api.followConnection('transport-interface'),'Interface handoff');await frames();assert(near(params().eta,device.eta,1e-12)&&near(params().j0,device.j0,1e-12),'Interface parameters rounded');assert(near(physics().net,device.j,1e-9),'BV current differs from device current');return {sigma:before.sigma,eta:device.eta,j:device.j};
 });
 await test('Connections: finite and periodic crystals keep lattice parameters, not coherent grain size',async()=>{
  await tool('characterization',{...defaults.characterization,a:.423,lattice:'fcc',cells:3});assert(await api.followConnection('cluster-lattice'),'Crystal handoff');await frames();const a=api.getState().state;assert(near(a.aNm||a.params?.aNm,.423,1e-12),'nm conversion differs');assert(await api.followConnection('periodic-cluster'),'Finite-cluster return');await frames();assert(params().lattice==='fcc'&&params().a===.423&&params().cells===5&&params().u===0,'Explicit finite-cluster initialization differs');assert(!api.getConnections().some(c=>c.route.id==='strength'),'Coherent domain converted to mechanical grain');assert(await api.followConnection('cluster-diffraction'),'Diffraction handoff');await frames();assert(api.getState().state.ui.presentation==='phase','Transferred reflection did not open phase view');await api.followConnection('periodic-cluster');await frames();return {a:params().a,cells:params().cells};
 });
 await test('Search: a lecture result opens the exact section and preserves the experiment',async()=>{
  await tool('strength',{...defaults.strength,d:27.5,view:'mechanisms'});api.openCatalogue();await frames();const search=d.getElementById('studio-search');search.value='Kocks';search.dispatchEvent(new w.Event('input',{bubbles:true}));await until(()=>d.querySelector('#studio-document-results a'),'local lecture search');const link=d.querySelector('#studio-document-results a'),href=link.href;link.click();await until(()=>api.getState().ui.reading&&d.querySelector('#studio-theory h2'),'lecture result loaded');await frames();assert(new URL(href).hash,'Search result has no section anchor');assert(d.getElementById('reading-'+decodeURIComponent(new URL(href).hash.slice(1))),'Section target missing');api.showTheory(false);await frames();assert(params().d===27.5&&params().view==='mechanisms','Lecture search discarded current experiment');return {href,d:params().d};
 });
 await test('Catalogue: four integrated studies and functional return to production',async()=>{
  await tool('processing',defaults.processing);api.openCatalogue();await frames();const cards=[...d.querySelectorAll('#studio-experiment-list a')];assert(cards.length===4,'Default catalogue is not four integrated studies');const r=box('#studio-picker');assert(r.bottom<=w.innerHeight&&r.right<=w.innerWidth,'Catalogue clipped');cards.find(a=>a.dataset.route==='tool:transport').click();await frames();await until(()=>api.getState().ready&&api.getState().route.id==='transport','catalogue navigation');return {titles:cards.map(a=>a.textContent),route:api.getState().route};
 });
 await test('Theory: all four derivations typeset without MathJax errors',async()=>{
  const evidence=[];for(const id of Object.keys(defaults)){await tool(id,defaults[id]);await api.showTheory(true);await until(()=>d.querySelector('#studio-reading mjx-container'),'formula '+id);await w.MathJax?.startup?.promise;await frames();assert(!d.querySelector('mjx-merror,[data-mml-node="merror"]'),'MathJax error '+id);evidence.push({id,formulas:d.querySelectorAll('#studio-reading mjx-container').length});await api.showTheory(false);}return evidence;
 });
}catch(error){report.fatal=String(error.stack||error);}
report.done=true;show();$('status').textContent=`完成 ${report.passed}/${report.results.length}`;$('status').dataset.state=report.fatal||report.passed!==report.results.length?'fail':'pass';
