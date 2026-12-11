
const $=id=>document.getElementById(id),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const report={scope:'Quantitative experiments, current data panels and camera reset; DOM input, numerical readouts and viewport bounds. Separate numerical suites validate equations.',results:[],done:false};
const only=new URLSearchParams(location.search).get('only');
let frame,w,d;
const assert=(v,s)=>{if(!v)throw Error(s);};
const near=(a,b,t=1e-7)=>Math.abs(a-b)<=t*Math.max(Math.abs(b),1e-18);
async function until(fn,s,timeout=25000){const start=performance.now();while(performance.now()-start<timeout){const r=fn();if(r)return r;await sleep(40);}throw Error('Timeout: '+s);}
const frames=()=>Promise.race([new Promise(r=>w.requestAnimationFrame(()=>w.requestAnimationFrame(()=>w.requestAnimationFrame(r)))),sleep(18000).then(()=>{throw Error('No drawing frames');})]);
function errors(){const p=w?.__materialslabBrowserProbe;return [...(p?.errors||[]),...(p?.resources||[]),...(p?.rejections||[]),...(p?.consoleErrors||[])];}
async function open(path){frame?.remove();frame=document.createElement('iframe');frame.style.width='1024px';frame.style.height='768px';$('preview').replaceChildren(frame);const u=new URL('browser.html',import.meta.url);u.searchParams.set('runner','1');u.searchParams.set('target',new URL('../'+path+'?studio=1',import.meta.url));frame.src=u;w=await until(()=>frame.contentWindow?.__materialslabBrowserProbe?.loaded&&frame.contentWindow,'load');d=w.document;await w.MLCompactReady;await w.MathJax?.startup?.promise;await frames();await until(()=>!d.getElementById('loading')||w.getComputedStyle(d.getElementById('loading')).display==='none','loading indicator');}
function show(){report.passed=report.results.filter(r=>r.pass).length;$('report').textContent=JSON.stringify(report,null,2);}
async function test(name,fn){if(only&&!only.split(',').some(prefix=>name.startsWith(prefix)))return;$('status').textContent=name;try{const evidence=await fn();assert(!errors().length,JSON.stringify(errors()));report.results.push({name,pass:true,evidence});}catch(e){report.results.push({name,pass:false,error:String(e.stack||e),runtime:errors()});}show();}
async function reveal(el){const chain=[];for(let p=el?.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS'&&!p.open)chain.unshift(p);for(const p of chain){p.querySelector('summary').click();await frames();}}
const visible=e=>e&&e.getBoundingClientRect().width>0&&!e.closest('[hidden]')&&!e.closest('[inert]');
async function input(id,value){let el=d.getElementById('ml-context-'+id);if(!visible(el)){w.MaterialsLabCompact?.select('parameters');await frames();el=d.getElementById(id);await reveal(el);}assert(visible(el),'Input not accessible '+id);el.value=String(value);el.dispatchEvent(new w.Event('input',{bubbles:true}));await frames();return el;}
async function action(id){let el=d.getElementById(id);if(!visible(el)){w.MaterialsLabCompact?.select('parameters');await frames();el=d.getElementById(id);await reveal(el);}assert(visible(el),'Action not accessible '+id);el.click();await frames();}
function close(){const e=d.querySelector('.ml-compact-close');if(e)e.click();else if(w.MaterialsLabCompact?.getLayout().open)d.querySelector('.ml-compact-inspector-toggle')?.click();}
async function layout(){close();await frames();const evidence=[];for(const [width,height]of [[1024,768],[390,844]]){frame.style.width=width+'px';frame.style.height=height+'px';await frames();await sleep(70);await frames();assert(d.documentElement.scrollWidth<=width+1&&d.documentElement.scrollHeight<=height+1,'Page overflow '+width);const main=d.querySelector('#ml-primary-viewport,#boundary-figure,.lab-chart-inner'),r=main.getBoundingClientRect();assert(r.width>250&&r.height>180,'Tiny main figure');const strip=d.querySelector('.ml-experiment-strip');if(strip){const b=strip.getBoundingClientRect();assert(b.x>=0&&b.right<=width+1&&b.bottom<=height+1,'Clipped controls');}assert(!d.querySelector('mjx-merror,[data-mml-node="merror"]'),'Math error');evidence.push({width,height,main:[r.x,r.y,r.width,r.height]});}return evidence;}
function scene(){return JSON.parse(d.querySelector('#lab-figure').dataset.sceneValue);}
try{
 await test('01-13: energy view, band gap and exact budget remain linked',async()=>{
  await open('models/01-bonding/band_gap_optics.html');await action('chip-pv');await input('slider-eg',.8);const a=JSON.parse(d.querySelector('#render-canvas').dataset.energyBudget);await input('slider-eg',2.4);const b=JSON.parse(d.querySelector('#render-canvas').dataset.energyBudget);assert(b.transmitted>a.transmitted&&a.gap!==b.gap,'Energy budget unchanged');assert(near(b.incident,b.gap+b.thermal+b.transmitted),'Energy not conserved');assert(d.querySelector('.ml-context-menu').textContent.includes('能量'),'Stale photovoltaic label');return {a,b,layouts:await layout()};
 });
 await test('01-11: orbital coupling alters actual pair energies and chain state',async()=>{
  await open('models/01-bonding/lcao_to_band.html');await input('slider-r',1.1);const a=JSON.parse(d.querySelector('#render-canvas').dataset.lcaoState);await input('slider-r',3.2);const b=JSON.parse(d.querySelector('#render-canvas').dataset.lcaoState);assert(a.R!==b.R&&a.S!==b.S&&a.pair[0]!==b.pair[0],'Coupling control ineffective');await action('chip-v2');await input('slider-n',40);const c=JSON.parse(d.querySelector('#render-canvas').dataset.lcaoState);assert(c.N===40,'Chain count does not update');return {a,b,chain:c.N,layouts:await layout()};
 });
 await test('08-01: angle changes spacing and energy; all three views are accessible',async()=>{
  await open('models/08-interfaces/read_shockley_wall.html');await input('slider-th',.5);const a={...d.getElementById('boundary-svg').dataset};await input('slider-th',15);const b={...d.getElementById('boundary-svg').dataset};assert(+b.spacingMetres<+a.spacingMetres&&+b.energy>+a.energy,'Read–Shockley inputs ineffective');const views=[];for(const view of ['wall','energy','linked']){d.querySelector('[data-view="'+view+'"]').click();await frames();assert(w.MaterialsLabExperiment.getState().view===view,'View did not switch');views.push(view);}await action('boundary-theory');await input('slider-a',.7);await action('boundary-close');return {a,b,views,layouts:await layout()};
 });
 await test('09-02: concentration, undercooling and G–v views react to their own inputs',async()=>{
  await open('models/09-solidification/constitutional_undercooling.html');await action('mtab-conc');await input('slider-v',300);const a={...d.getElementById('render-canvas').dataset};await input('slider-v',650);const b={...d.getElementById('render-canvas').dataset};assert(+b.boundaryLayer<+a.boundaryLayer,'Boundary-layer width unchanged');await action('mtab-temp');await input('slider-g',800);const c={...d.getElementById('render-canvas').dataset};assert(c.criticalRatio!==b.criticalRatio,'Undercooling criterion unchanged');await action('mtab-map');close();await frames();assert(d.getElementById('render-canvas').dataset.modelView==='map','G–v selection failed');return {a,b,c,layouts:await layout()};
 });
 await test('11-13: physical domain excludes impossible Scheil compositions',async()=>{
  await open('models/11-crystal-chemistry/scheil.html');await input('p-c0',20);await input('p-k',.1);await input('p-fs',.95);const bad=scene();assert(bad.valid===false,'Composition over 100 wt.% treated as valid');assert(!/NaN|Infinity/.test(d.querySelector('#lab-chart').innerHTML),'Invalid plot coordinates');await input('p-k',1);const good=scene();assert(good.valid===true,'k=1 should be valid');return {bad,good,layouts:await layout()};
 });
 await test('Parameters: controls, readouts and model share the same range value', async () => {
  await open('models/11-crystal-chemistry/scheil.html');
  let model = w.MaterialsLabExperiment;
  const readMetric = () => d.querySelector('#lab-metrics .lab-metric-number').textContent;
  const before = readMetric();
  model.pause();
  model.setParameters({fs: .536});
  await frames();
  assert(readMetric() === before, 'Paused model rendered a queued change');
  model.resume();
  await frames();
  const fraction = d.getElementById('p-fs').valueAsNumber;
  assert(fraction === .54 && model.getState().parameters.fs === fraction, 'Programmatic value was not quantized');
  assert(d.getElementById('v-fs').textContent === '0.54', 'Readout differs from the selected value');
  assert(readMetric() !== before, 'Resuming did not render the updated calculation');
  await action('lab-reset');
  assert(d.getElementById('p-fs').valueAsNumber === model.getState().parameters.fs, 'Reset left the control out of sync');

  await open('models/11-crystal-chemistry/diffusivity.html');
  model = w.MaterialsLabExperiment;
  model.selectMode('len');
  model.setParameters({D0: .000027414});
  assert(!d.getElementById('p-D0'), 'Inactive input is still mounted');
  model.selectMode('arr');
  const logarithmic = 10 ** d.getElementById('p-D0').valueAsNumber;
  assert(near(model.getState().parameters.D0, logarithmic, 1e-12), 'Logarithmic input differs after a mode switch');
  return {fraction, logarithmic};
 });
 await test('Rendering budget: resized drawing buffers stay within the configured pixel count', async () => {
  await open('models/03-crystal-structures/perovskite.html');
  const {createSceneRuntime} = await w.eval("import('/assets/scene-runtime.js')");
  const host = d.createElement('div');
  host.style.cssText = 'position:fixed;left:-10000px;width:960px;height:480px';
  d.body.append(host);
  const pixelBudget = 120000;
  const runtime = createSceneRuntime(host, {pixelBudget});
  const canvas = runtime.renderer.domElement;
  const sizes = [];
  try {
    for (const [width, height] of [[960, 480], [240, 160], [1300, 520]]) {
      host.style.width = width + 'px';
      host.style.height = height + 'px';
      runtime.resize();
      assert(canvas.width > 0 && canvas.height > 0 && canvas.width * canvas.height <= pixelBudget, 'Drawing buffer exceeded its budget');
      sizes.push([canvas.width, canvas.height]);
    }
  } finally {
    runtime.dispose();
    host.remove();
  }
  return {pixelBudget, sizes};
 });
 await test('12-15: reverse stiffness contrast and pure phases remain visible',async()=>{
  await open('models/12-mechanics/composites.html');await input('p-Ef',40);await input('p-Em',120);await input('p-v',0);const a=scene();await input('p-v',1);const b=scene(),domain=JSON.parse(d.querySelector('#lab-chart').dataset.axisDomain);assert(domain.x[1]===1&&domain.y[1]>=120,'Composite plot excludes a pure phase');assert(a.EV>b.EV&&near(a.EV,120)&&near(b.EV,40),'Reverse stiffness endpoints incorrect');return {a,b,domain,layouts:await layout()};
 });
 await test('06-07: B-rich liquid + beta region is reachable',async()=>{
  await open('models/06-thermodynamics/phase_diagram_monotectic.html');await input('slider-c',96);await input('slider-t',710);const phase=d.getElementById('s-stage').textContent,tie=d.getElementById('s-tie').textContent;assert(/β/.test(phase)||/β/.test(d.getElementById('s-badge').textContent),'B-rich beta branch unreachable: '+phase+' / '+tie);return {temperature:Number(d.getElementById('slider-t').value),composition:Number(d.getElementById('slider-c').value),phase,tie,layouts:await layout()};
 });
 await test('04-10: lithium fraction drives weighted phase intensities',async()=>{
  await open('models/04-diffraction/operando_xrd.html');await action('chip-two');await input('slider-x',.2);const a={fraction:d.getElementById('s-frac').textContent,truth:d.getElementById('s-true').textContent};await input('slider-x',.8);const b={fraction:d.getElementById('s-frac').textContent,truth:d.getElementById('s-true').textContent};assert(+b.fraction>+a.fraction&&near(+a.truth,.2)&&near(+b.truth,.8),'Weighted areas did not follow lithium fraction');await action('chip-ss');const high=d.getElementById('s-p3').textContent;await input('slider-x',.5);const low=d.getElementById('s-p3').textContent;assert(high!==low,'Solid-solution lattice peak did not move');return {a,b,peakAtHighX:high,peakAtLowX:low,layouts:await layout()};
 });
 await test('10-03: actual conserved field evolves, pauses and stays bounded with perturbation',async()=>{
  await open('models/10-transformations/spinodal_vs_nucleation.html');const cv=d.getElementById('field-canvas');await until(()=>cv.dataset.acceptedTime,'field diagnostics');const initial={...cv.dataset};await until(()=>+cv.dataset.acceptedTime>+initial.acceptedTime+.03,'field time advancement');await action('chip-run');assert(cv.dataset.running==='false','Pause did not stop solver');const held=+cv.dataset.acceptedTime;await frames();assert(+cv.dataset.acceptedTime===held,'Paused field is advancing');await input('sl-c0',.02);await input('sl-T',.92);await action('chip-noise');assert(cv.dataset.perturbation==='true','Perturbation toggle ineffective');await action('chip-run');const start=+cv.dataset.acceptedTime;await until(()=>+cv.dataset.acceptedTime>start+.02||cv.dataset.numericalIssue==='true','bounded update');await action('chip-run');const after={...cv.dataset};assert(after.nonFinite==='0'&&+after.min>0&&+after.max<1,'Concentration left physical interval');assert(Math.abs(+after.massError)<1e-10,'Mass is not conserved');assert(after.numericalIssue==='false','Solver halted on valid fixture');return {initial,after,layouts:await layout()};
 });
 await test('Data panels: readings remain accessible after layout consolidation',async()=>{
  const cases=[
   ['07-diffusion/random_walk_diffusion.html',['s-n','s-rms']],
   ['07-diffusion/vacancy_equilibrium.html',['s-card1','s-card2','s-cv']],
   ['07-diffusion/kroger_vink_builder.html',['s-charge','s-mass','s-conc']],
   ['07-diffusion/kirkendall_marker.html',['s-dint','s-v','s-dx']],
   ['08-interfaces/sintering_neck_source.html',['s-stage','s-x','s-dl','s-rd']],
   ['08-interfaces/young_wetting_triangle.html',['v0-th']],
   ['10-transformations/steel_four_routes.html',['s-struct','s-hrc','s-sy','s-el']]
  ],evidence=[];
  for(const [path,ids]of cases){await open('models/'+path);w.MaterialsLabCompact.select('data');await frames();const readings=ids.map(id=>{const el=d.getElementById(id);assert(el?.closest('#ml-panel-data'),'Reading outside data panel: '+path+' '+id);assert(visible(el),'Reading inaccessible: '+path+' '+id);assert(el.textContent.trim(),'Empty reading: '+id);return {id,text:el.textContent.trim()};});assert(!errors().length,JSON.stringify(errors()));evidence.push({path,readings});}
  return evidence;
 });
 await test('Camera reset: orthographic zoom returns to the saved specimen view',async()=>{
  await open('models/03-crystal-structures/perovskite.html');const controls=w.__mse3dSpin;assert(controls,'Missing camera controls');const initial={position:controls.object.position.toArray(),target:controls.target.toArray(),up:controls.object.up.toArray(),zoom:controls.object.zoom};await action('btn-ortho');assert(w.isOrthoView,'Projection button ineffective');close();await frames();const canvas=d.querySelector('#ml-primary-viewport canvas'),b=canvas.getBoundingClientRect(),before=controls.object.zoom;
  canvas.dispatchEvent(new w.WheelEvent('wheel',{deltaY:-180,clientX:b.x+b.width/2,clientY:b.y+b.height/2,bubbles:true,cancelable:true}));await frames();assert(controls.object.zoom!==before,'Wheel did not zoom');await action('btn-reset-view');assert(!w.isOrthoView,'Reset did not restore perspective');const after={position:controls.object.position.toArray(),target:controls.target.toArray(),up:controls.object.up.toArray(),zoom:controls.object.zoom};for(const key of ['position','target','up'])assert(initial[key].every((v,i)=>Math.abs(v-after[key][i])<1e-8),'Reset changed '+key);assert(initial.zoom===after.zoom,'Reset changed zoom');return {initial,after,layouts:await layout()};
 });
}catch(e){report.fatal=String(e.stack||e);}
report.done=true;show();$('status').textContent=`完成 ${report.passed}/${report.results.length}`;$('status').dataset.state=report.fatal||report.passed!==report.results.length?'fail':'pass';
