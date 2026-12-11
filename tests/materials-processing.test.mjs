import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {PROCESSING_CONSTANTS as C,PROCESSING_DEFAULTS as D,growthVelocity,growthDistance,
  transformedFraction,radiusAtFraction,isothermalTime,thermalTemperature,processingSeeds,
  sectionDistances,sampledSectionFraction,sphericalSections,computeProcessing,
  GRAIN_GROWTH_CONSTANTS,grainGrowthCoefficient,integratedGrainGrowth,annealedGrain} from '../app/web/assets/materials-processing-core.mjs';
import {processingStudy} from '../app/web/assets/materials-processing.js';
let assertions=0;
const check=(condition,message)=>{assertions++;assert.ok(condition,message);};
const close=(actual,expected,rtol=1e-8,atol=1e-15)=>check(Math.abs(actual-expected)<=atol+rtol*Math.abs(expected),`${actual} != ${expected}`);



const references=[
  [800,100,20,1.132382981296309131471377990317904758539046059774565495e-5],
  [350,1,1000,5.130560944958699327632190375133928586341222620897096629e-4],
  [1000,500,.1,2.673552294432131424188205077048619976082571535831323834e-7],
  [600,3,90,1.584206104166294516584849958193221127281422626754037171e-4],
  [1090,500,.01,2.659528777399092032813543681806910415984783896248869243e-8]
];
for(const [temperature,rate,t,expected] of references){
  close(growthDistance(t,{...D,temperature,rate}),expected,2e-7,2e-15);
  close(growthDistance(t,{...D,temperature,rate},512),expected,1e-9,2e-15);
}
check(growthVelocity(0)===0&&growthVelocity(1200)===0&&growthVelocity(1400)===0,'no forward growth above equilibrium');
close(growthVelocity(800),3.7845175306655779e-7,1e-14);
check(growthVelocity(1080)>growthVelocity(600)&&growthVelocity(1080)>growthVelocity(1199),'mobility and driving force compete');
for(const T of [350,600,800,1090])close(growthVelocity(T,90)/growthVelocity(T,80),Math.exp(-10000/(C.gasConstant*T)),1e-14);
for(const program of ['hold','cool'])for(const rate of [1,30,500]){
  let lastRadius=-1,lastFraction=-1;
  for(const time of [0,.01,.1,1,3,10,30,100,1000]){
    const s={...D,program,rate},r=growthDistance(time,s),x=transformedFraction(r,1e14);
    check(Number.isFinite(r)&&r>=lastRadius,'growth distance is nondecreasing');
    check(x>=0&&x<=1&&x>=lastFraction,'transformed volume is bounded and nondecreasing');
    lastRadius=r;lastFraction=x;
  }
}

for(const temperature of [400,800,1090]){
  const s={...D,temperature,rate:100},r1=growthDistance(20,s),r2=growthDistance(25,s);
  close(r2-r1,5*growthVelocity(temperature),2e-12,1e-17);
}
for(const density of [1e13,1e14,10**14.7])for(const fraction of [.01,.1,.5,.9,.99]){
  const r=radiusAtFraction(fraction,density),t=isothermalTime(fraction,800,density);
  close(transformedFraction(r,density),fraction,1e-13);
  close(growthVelocity(800)*t,r,1e-13);
}
const r=1e-5,n=1e14;
close(1-transformedFraction(r,2*n),(1-transformedFraction(r,n))**2,1e-13);
check(radiusAtFraction(1,n)===Infinity&&isothermalTime(.5,1200,n)===Infinity,'finite time cannot reach exactly complete transformation');
const cooled={...D,program:'cool',rate:100};
check(thermalTemperature(30,cooled)===300,'continuous cooling reaches its specified floor');
check(growthDistance(30,cooled)>100*growthVelocity(300)*30,'thermal history cannot be replaced by final velocity times elapsed time');



const grainReferences=[
  ['hold',800,100,20,120,1.71175567289868105155817815657954335562974219791381725872936e-10],
  ['hold',350,1,1000,180,1.44446621732918761786295000449542614904282569539448904609963e-11],
  ['hold',1090,500,1000,100,1.61408057732002169293107960422938077437652889984933837268749e-6],
  ['hold',600,3,90,150,1.50590391583466220260754328262106277093925697318075277639119e-10],
  ['cool',300,30,1000,120,4.89691079493471443044586399702514441426001877582031533361170e-10],
  ['hold',800,100,.01,120,1.99158023447091874721718578763628172632799556362393774482976e-12]
];
for(const [program,temperature,rate,t,grainActivation,expected] of grainReferences){
  const s={...D,program,temperature,rate,grainActivation};
  close(integratedGrainGrowth(t,s),expected,6e-7,1e-24);
  close(integratedGrainGrowth(t,s,512),expected,3e-9,1e-24);
  const g=annealedGrain(t,s,512);
  close(g.diameter,Math.sqrt((D.grainInitial*1e-6)**2+expected),3e-9,1e-20);
  close(g.rate,g.coefficient/(2*g.diameter),1e-14,1e-30);
  close(g.boundaryAreaRatio*g.diameter,D.grainInitial*1e-6,1e-14,1e-20);
}
check(GRAIN_GROWTH_CONSTANTS.exponent===2,'normal growth exponent explicitly fixed at two');
check(grainGrowthCoefficient(0)===0&&grainGrowthCoefficient(-1)===0,'non-positive absolute temperature gives no mobility');
for(const temperature of [350,800,1090]){
  const s={...D,temperature,rate:100};
  close(annealedGrain(0,s).diameter,D.grainInitial*1e-6,1e-14,1e-20);
  close(integratedGrainGrowth(25,s)-integratedGrainGrowth(20,s),5*grainGrowthCoefficient(temperature),2e-8,1e-24);
}
let grainStates=0;
for(const program of ['hold','cool'])for(const temperature of [350,800,1090])for(const rate of [1,100,500])for(const grainActivation of [100,120,180])for(const grainInitial of [5,60]){
  const s={...D,program,temperature,rate,grainActivation,grainInitial};
  let last=grainInitial*1e-6;
  for(const t of [0,.01,.1,1,3,10,100,1000]){
    const g=annealedGrain(t,s);
    check(Number.isFinite(g.diameter)&&g.diameter>=last,'grain size is finite and monotone');
    check(g.diameter>=5e-6*(1-1e-14)&&g.diameter<.002,'fixed 5–2000 μm grain axis covers the permitted inputs');
    check(g.boundaryAreaRatio>0&&g.boundaryAreaRatio<=1,'self-similar boundary area can only decrease');
    last=g.diameter;grainStates++;
  }
}
const phaseIndependent=annealedGrain(20,{...D,activation:65,logDensity:13,section:-30});
close(phaseIndependent.diameter,annealedGrain(20,{...D,activation:100,logDensity:14.7,section:30}).diameter,0,0);
check(Math.abs(phaseIndependent.diameter-2*growthDistance(20,D))>1e-6,'normal grain diameter is not the KJMA extended-sphere diameter');
const beforeGrain=computeProcessing(D),afterGrain=computeProcessing({...D,grainActivation:150});
close(beforeGrain.fraction,afterGrain.fraction,0,0);
check(afterGrain.grain.diameter<beforeGrain.grain.diameter,'grain barrier changes grain growth without changing phase transformation');

const small=processingSeeds(1e13),large=processingSeeds(1e14),all=processingSeeds(C.maxDensity);
const largeIds=new Set(large.map(p=>p.id)),allIds=new Set(all.map(p=>p.id));
check(small.every(p=>largeIds.has(p.id))&&large.every(p=>allIds.has(p.id)),'density thinning preserves previous seed positions');
check(JSON.stringify(large)===JSON.stringify(processingSeeds(1e14)),'microstructure seed is reproducible');
const section=sectionDistances(n,0,80),shifted=sectionDistances(n,80,80);
for(let i=0;i<section.samples.length;i+=211)close(section.samples[i],shifted.samples[i],1e-12,1e-23);
check(sampledSectionFraction(0,section)===0,'empty growth gives no transformed section');
check(sampledSectionFraction(2*C.cellLength,section)===1,'covered periodic cell gives a full section');
const sections=sphericalSections(1.3e-5,large);
for(const circle of sections)close(circle.r**2+circle.dz**2,(1.3e-5)**2,1e-13,1e-24);

let renderCases=0;
for(const [width,height] of [[1440,720],[1024,600],[390,560]])for(const view of processingStudy.views){
  const data=computeProcessing(D),markup=processingStudy.render({state:D,data,view:view.id,width,height});
  check(!/NaN|Infinity|undefined/.test(markup),`${view.id}: finite rendering`);
  check(markup.includes('data-processing-volume-fraction'),'render exposes computed physical state');
  renderCases++;
}


{
  const state={...D,temperature:350,activation:100};
  const markup=processingStudy.render({state,data:computeProcessing(state),view:'growth',width:1000,height:600});
  const clip=markup.match(/<clipPath id="processing-velocity-clip">(<rect[^>]+>)/)[1];
  const clippedGroup=markup.match(/<g clip-path="url\(#processing-velocity-clip\)">([\s\S]*?)<\/g>/)[1];
  const marker=clippedGroup.match(/<circle data-processing-velocity="[^"]+"[^>]+>/)[0];
  const attr=(tag,key)=>Number(tag.match(new RegExp(key+'="([^"]+)"'))[1]);
  const velocity=attr(marker,'data-processing-velocity')*1e6,cy=attr(marker,'cy');
  const bottom=attr(clip,'y')+attr(clip,'height');
  check(velocity<1e-5,'cold high-barrier velocity is below the fixed axis');
  check(cy-attr(marker,'r')>bottom,'out-of-range velocity marker lies fully outside the existing clip');
  close(-5+(bottom-cy)/attr(clip,'height')*7.5,Math.log10(velocity),1e-13);
}
const pick=processingStudy.pick({x:500,y:300,state:D,view:'path',width:1000,height:600});
check(pick.logTime>-2&&pick.logTime<3,'path pointer maps to a physical time');
const tempPick=processingStudy.pick({x:700,y:300,state:D,view:'growth',width:1000,height:600});
check(tempPick.temperature>=350&&tempPick.temperature<=1090,'growth pointer maps to temperature');
check(!processingStudy.animation.when(D,'growth'),'static growth curve has no inert play button');
const visibleGrowth=processingStudy.controls.filter(c=>!c.when||c.when(D,'growth')).map(c=>c.key);
check(JSON.stringify(visibleGrowth)===JSON.stringify(['temperature','activation']),'growth controls contain only relevant parameters');
check(processingStudy.probeKey('growth')==='temperature','growth keyboard changes the visible point');
const visibleGrains=processingStudy.controls.filter(c=>!c.when||c.when(D,'grains'));
check(visibleGrains.filter(c=>c.primary).length<=3,'grain workspace has at most three primary controls');
check(!visibleGrains.some(c=>['logDensity','activation','section'].includes(c.key)),'phase-transformation controls are absent in single-phase annealing');
check(['grainInitial','grainActivation'].every(key=>visibleGrains.some(c=>c.key===key)),'grain initial condition and mobility are editable');
check(processingStudy.probeKey('grains')==='logTime'&&processingStudy.animation.when(D,'grains'),'grain probe and playback both advance physical time');
{
  const data=computeProcessing(D),markup=processingStudy.render({state:D,data,view:'grains',width:1000,height:600});
  const curve=markup.match(/<clipPath id="processing-grain-curve"><rect[^>]+>/)[0];
  const point=markup.match(/<circle data-annealed-diameter="[^"]+"[^>]+>/)[0];
  const attr=(tag,key)=>Number(tag.match(new RegExp(key+'="([^"]+)"'))[1]);
  const plottedLogD=Math.log10(5)+(attr(curve,'y')+attr(curve,'height')-attr(point,'cy'))/attr(curve,'height')*Math.log10(400);
  close(plottedLogD,Math.log10(data.grain.diameter*1e6),1e-13);
  close(attr(point,'data-annealed-diameter'),data.grain.diameter,0,0);
  const later=processingStudy.render({state:{...D,logTime:3},data:computeProcessing({...D,logTime:3}),view:'grains',width:1000,height:600});
  check(markup.match(/data-annealed-grains="(\d+)"/)[1]!==later.match(/data-annealed-grains="(\d+)"/)[1],'grain morphology responds visibly to annealing time');
}




const root=fileURLToPath(new URL('../',import.meta.url));
const monotectic=fs.readFileSync(root+'app/web/models/06-thermodynamics/phase_diagram_monotectic.html','utf8');
const physical=monotectic.slice(monotectic.indexOf('var PD ='),monotectic.indexOf('// ---------- 状态变量 ----------'));
const context=vm.createContext({Math,Number,isFinite});vm.runInContext(physical,context);
check(context.regionOf(96,710)==='bL','right liquid + beta field must be reachable');
check(context.regionOf(0,500)==='alpha'&&context.regionOf(100,500)==='beta','pure endpoints survive the lower plot boundary');
let phaseStates=0;
for(const T of [500,500.1,600,699.9,700,700.1,705,710,719.9,720,800,949.9,950,950.1,980,1019.9,1020,1020.1,1050,1079.9,1080,1100])for(let x=0;x<=100;x++){
  const f=context.fractions(x,T),p=f.phase,sum=Object.values(p).reduce((a,b)=>a+b,0);
  close(sum,1,1e-12);check(Object.values(p).every(v=>Number.isFinite(v)&&v>=0&&v<=1),'phase fractions remain physical');
  if(f.tieLc!==null){
    const left={ab:'alpha',aL1:'alpha',L1L2:'L',aL2:'alpha',bL:'beta'}[f.region];
    const right={ab:'beta',aL1:'L',L1L2:'L2',aL2:'L2',bL:'L'}[f.region];
    close(p[left]*f.tieLc+p[right]*f.tieRc,x,1e-12,1e-10);
  }
  phaseStates++;
}
const gt=fs.readFileSync(root+'app/web/models/06-thermodynamics/g_vs_t_melting.html','utf8');
check(!gt.includes('axGaxDT:'),'undercooling axis typo removed');
check((gt.match(/axDT:/g)||[]).length===2,'both language dictionaries supply the used axis key');



const labs=vm.createContext({Math,Number,isFinite});
vm.runInContext(fs.readFileSync(root+'app/web/assets/lab_physics.js','utf8'),labs);
vm.runInContext(fs.readFileSync(root+'app/web/assets/lab-observables.js','utf8'),labs);
let scheilCases=0;
for(const k of [.1,.2,.35,.6,.9,.99,1])for(const c0 of [.1,5,12,20])for(const fraction of [0,.001,.1,.5,.7,.9,.95]){
  const p={k,c0,fs:fraction},d=labs.MaterialLabObservables.derive('scheil',p),r=labs.MaterialLabPhysics.compute('scheil',p);
  check(r.ys[0].every(v=>v===null||(Number.isFinite(v)&&v>=0&&v<=100)),'Scheil curve has no impossible composition');
  if(d.valid){
    check([d.liquid,d.solid,d.mean].every(v=>Number.isFinite(v)&&v>=0&&v<=100),'valid compositions stay in [0,100] wt.%');
    close(d.solid,k*d.liquid,1e-12);
    close(fraction*d.mean+(1-fraction)*d.liquid,c0,1e-12);
    close(d.solidMass+d.liquidMass,c0,1e-12);
    check(!r.warning,'valid Scheil state does not emit a domain warning');
  }else{
    check(d.liquid===null&&d.solid===null&&d.mean===null,'invalid composition is withheld, not clamped');
    check(!!r.warning&&r.metrics.slice(0,3).every(m=>m.value==='—'),'invalid state gives explicit unavailable readouts');
  }
  scheilCases++;
}
const invalidScheil=labs.MaterialLabObservables.derive('scheil',{k:.1,c0:20,fs:.95});
check(!invalidScheil.valid,'former 296 wt.% case must be invalid');
close(20*(1-invalidScheil.limit)**(-.9),100,1e-12);
const partitionBase={k:.1,c0:20,fs:.1};
const partitionCurve=labs.MaterialLabPhysics.compute('scheil',partitionBase);
const partitionSelected=labs.MaterialLabPhysics.compute('scheil',{...partitionBase,fs:.95});
check(JSON.stringify(partitionCurve.xs)===JSON.stringify(partitionSelected.xs),'Scheil probe selection preserves curve sampling');
check(JSON.stringify(partitionCurve.ys)===JSON.stringify(partitionSelected.ys),'Scheil probe selection preserves its constitutive curve');
check(partitionCurve.xs.includes(invalidScheil.limit),'Scheil retains the true composition boundary in the curve');
const labUISource=fs.readFileSync(root+'app/web/assets/labs_ui.js','utf8');
const labSelectionSource=labUISource.slice(labUISource.indexOf('function selectedValues(r,x)'),labUISource.indexOf('const SHORT='));
const selection=vm.createContext({window:{MaterialLabObservables:labs.MaterialLabObservables},S:{id:'scheil'},vals:{...partitionBase,fs:invalidScheil.limit},mode:''});
vm.runInContext(labSelectionSource,selection);
close(selection.selectedValues(partitionCurve,invalidScheil.limit)[0],10,1e-12);
selection.vals={...partitionBase,fs:.95};
check(Number.isNaN(selection.selectedValues(partitionCurve,.95)[0]),'Scheil invalid selected point is withheld independently of interpolation');
for(const fraction of [0,.5,.95,1]){
  const d=labs.MaterialLabObservables.derive('scheil',{k:1,c0:20,fs:fraction});
  check(d.valid,'k=1 has no composition divergence');
  close(d.liquid,20);close(d.solid,20);close(d.mean,20);
}



const scHTML=fs.readFileSync(root+'app/web/models/09-solidification/constitutional_undercooling.html','utf8');
const scCore=scHTML.slice(scHTML.indexOf('var ALLOYS ='),scHTML.indexOf('/* ==========================================================\n       6)'));
const sc=vm.createContext({Math,Number,isFinite});vm.runInContext(scCore,sc);
let supercoolingCases=0;
for(const alloy of ['alcu','fec','ni','b13'])for(const velocity of [1e-6,1e-4,.01])for(const ratio of [.2,1,3,100]){
  sc.alloyId=alloy;sc.C0=sc.ALLOYS[alloy].C0;sc.vv=velocity;sc.GL=1e5;sc.recompute();
  sc.GL=sc.Sliq/ratio;sc.recompute();
  close(sc.CL(0),sc.C0/sc.k0,1e-12);close(sc.Cs0(),sc.C0,1e-12);
  close(sc.CL(sc.delta),sc.C0*(1+(1-sc.k0)/(sc.k0*Math.E)),1e-12);
  close(sc.CL(60*sc.delta),sc.C0,1e-12);
  close(sc.boundG(sc.vv),sc.Sliq,1e-12);close(sc.rho,ratio,1e-12);
  if(ratio<=1)check(sc.isPlanar&&sc.xc===0&&sc.dTmax===0,'no supercooled region below criterion');
  else{
    check(!sc.isPlanar&&sc.xc>sc.xmax&&sc.dTmax>0,'supercooled zone has an interior maximum');
    close(sc.TLrel(sc.xc),sc.Trel(sc.xc),1e-10);
    close(sc.TLrel(sc.xmax)-sc.Trel(sc.xmax),sc.dTmax,1e-12);
  }
  supercoolingCases++;
}
sc.profileSpan=.001;const fixedSpan=sc.viewX();sc.vv*=2;sc.recompute();
close(sc.viewX(),fixedSpan,0);check(scHTML.includes('Math.max(C0, ALLOYS[alloyId].C0)'),'concentration uses a shared reference scale');
check(!/X_CELL|X_DEND|G_EQ|morphIdx|drawMorph|tabMorph/.test(scHTML),'static morphology and arbitrary thresholds are removed');
check((scHTML.match(/id="mtab-(?:conc|temp|map)"/g)||[]).length===3,'exactly three quantitative tabs remain');
sc.canvas={getBoundingClientRect:()=>({left:0,top:0})};sc.mapPlot=null;
sc.stopSweep=()=>{};sc.clearPreset=()=>{};sc.syncSliders=()=>{};sc.updateStatus=()=>sc.recompute();
const pickSource=scHTML.slice(scHTML.indexOf('function applyMapPointer(e)'),scHTML.indexOf('canvas.addEventListener("pointerdown"'));
vm.runInContext(pickSource,sc);
sc.profilePlot={kind:'conc',P:{x:0,y:0,w:100,h:100},x0:10,span:.001};
check(sc.applyMapPointer({clientX:55,clientY:50}),'concentration accepts a direct physical probe');close(sc.DL/sc.vv,.0005,1e-12);
sc.profilePlot={kind:'temp',P:{x:0,y:0,w:100,h:100},x0:10,span:.001,ymin:0,ymax:100};
check(sc.applyMapPointer({clientX:55,clientY:50}),'temperature accepts a gradient probe');close(sc.GL,100000,1e-12);
sc.mapPlot={P:{x:0,y:0,w:100,h:100}};
check(sc.applyMapPointer({clientX:50,clientY:50}),'G-v map accepts a process point');close(sc.GL,1e5,1e-12);close(sc.vv,Math.sqrt(sc.VMIN*sc.VMAX),1e-12);


const chHTML=fs.readFileSync(root+'app/web/models/10-transformations/spinodal_vs_nucleation.html','utf8');
const chSource=chHTML.slice(chHTML.indexOf('var N = 128'),chHTML.indexOf('/* ================= 结构因子 S(k)'));
const chFactory=new Function('Math','window','T',chSource+`;return {
  run(p,steps,seedRadius){
    theta=p.theta;kap=p.kap;c0=p.c0;noiseOn=p.perturbation;
    rebuildTable();resetField(false);
    var before=fieldMean(),dt=computeDt(),elapsed=0,stops=0,smallest=dt;
    if(seedRadius){cAlpha=binodalLeft();cBeta=1-cAlpha;plantNucleus(N/2,N/2,seedRadius);}
    var seedLimited=!!(lastSeed&&lastSeed.limited);
    for(var i=0;i<steps;i++){
      var accepted=stepOnce(dt);
      if(!(accepted>0)){stops++;break;}
      dt=Math.min(dt,accepted);smallest=Math.min(smallest,accepted);elapsed+=accepted;
    }
    var min=1,max=0,nonFinite=0;
    for(var value of c){if(!Number.isFinite(value))nonFinite++;min=Math.min(min,value);max=Math.max(max,value);}
    return {dt,smallest,elapsed,stops,min,max,nonFinite,massDrift:fieldMean()-before,initialMeanError:before-c0,seedLimited};
  },
  guard(){
    c.fill(.5);muF.fill(0);muF[0]=10000;muF[1]=-10000;
    var before=fieldMean(),scale=applyConservedIncrement(muF,1);
    var point=c[0];muF[0]=Infinity;
    return {scale,massDrift:fieldMean()-before,min:Math.min(...c),max:Math.max(...c),rejected:applyConservedIncrement(muF,1)===0,unchanged:c[0]===point};
  }
};`);
const chReports=[];
const setups=[
  {name:'default',theta:.55,kap:.6,c0:.5},
  {name:'dilute-stiff',theta:.92,kap:.3,c0:.02},
  {name:'rich-gradient',theta:.4,kap:2,c0:.98}
];
const makeCH=()=>{
  let seed=7321;const math=Object.create(Math);
  math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  return chFactory(math,{}, {seedLimited:'limited'});
};
for(const setup of setups)for(const perturbation of [false,true]){
  const report=makeCH().run({...setup,perturbation},500);
  check(report.nonFinite===0&&report.stops===0,'finite-step CH run advances without invalid values');
  check(report.min>0&&report.max<1,'CH concentration remains within its physical composition interval');
  close(report.massDrift,0,0,2e-12);close(report.initialMeanError,0,0,2e-12);
  check(report.elapsed>0,'CH elapsed time advances only by accepted steps');
  chReports.push({...setup,perturbation,steps:500,...report});
}
const seeded=makeCH().run({theta:.55,kap:.6,c0:.02,perturbation:false},500,30);
check(seeded.seedLimited,'large nuclei cannot consume more solute than the matrix contains');
check(seeded.nonFinite===0&&seeded.stops===0&&seeded.min>0&&seeded.max<1,'solute-limited seed remains bounded during evolution');
close(seeded.massDrift,0,0,2e-12);
chReports.push({name:'dilute-large-seed',theta:.55,kap:.6,c0:.02,perturbation:false,steps:500,...seeded});
const guarded=makeCH().guard();
check(guarded.scale>0&&guarded.scale<1&&guarded.min>0&&guarded.max<1,'a common reduced step keeps concentration physical');
close(guarded.massDrift,0,0,2e-12);
check(guarded.rejected&&guarded.unchanged,'non-finite increments are rejected without changing the state');
console.log(JSON.stringify({status:'pass',assertions,independentQuadratureCases:references.length,grainQuadratureCases:grainReferences.length,grainStates,renderCases,monotecticStates:phaseStates,scheilCases,supercoolingCases,cahnHilliardCases:chReports,finiteSection:{seeds:large.length,sampleGrid:80},model:'phase transformation and separate single-phase normal grain growth under a shared thermal history'}));
