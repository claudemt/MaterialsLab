import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {materialConnections,connectionParameters} from '../app/web/assets/materials-connections.mjs';
import {PROCESSING_DEFAULTS,computeProcessing} from '../app/web/assets/materials-processing-core.mjs';
import {STRENGTH_DEFAULTS,deriveStrength} from '../app/web/assets/materials-strength-core.mjs';
import {TRANSPORT_DEFAULTS,transportPoint} from '../app/web/assets/materials-transport-core.mjs';
import {CHARACTERIZATION_DEFAULTS,finiteCluster} from '../app/web/assets/materials-characterization-core.mjs';
import {createCrystal,interplanarSpacing,structureFactor} from '../app/web/assets/crystal-core.mjs';

const require=createRequire(import.meta.url),physics=require('../app/web/assets/lab_physics.js'),observables=require('../app/web/assets/lab-observables.js');
let assertions=0,transportCases=0,strengthCases=0,grainCases=0,geometryCases=0,extremeBVCases=0;
const check=(condition,message)=>{assertions++;assert.ok(condition,message);};
const close=(actual,expected,rtol=1e-10,atol=1e-20)=>check(Math.abs(actual-expected)<=atol+rtol*Math.abs(expected),`${actual} != ${expected}`);
const tool=id=>({type:'tool',id}),model=id=>({type:'model',id});
const paths={'11-07':'11-crystal-chemistry/butler_volmer','11-12':'11-crystal-chemistry/ion_transport','11-17':'11-crystal-chemistry/ysz_doping','12-06':'12-mechanics/hall_petch','12-08':'12-mechanics/irwin'};
const specs=Object.fromEntries(Object.entries(paths).map(([id,path])=>{
  const source=fs.readFileSync(new URL('../app/web/models/'+path+'.html',import.meta.url),'utf8');
  return [id,JSON.parse(source.match(/window\.LAB_SPEC\s*=\s*(\{.*?\});/s)[1])];
}));
function actualTargetRange(connection){
  check(connection.enabled,'connection must be valid in the advertised input domain');
  if(connection.route.type==='model')for(const param of specs[connection.route.id].params){
    const value=connection.patch[param.key];
    check(Number.isFinite(value)&&value>=param.min&&value<=param.max,`${connection.id}: ${param.key} uses the actual target range`);
  }
}
function one(route,state,id,data){
  const links=materialConnections(route,state,data),found=links.find(c=>c.id===id);
  check(!!found,`${id} exists`);check(links.length<=3,'the association popover stays small');return found;
}


const source=Object.freeze({parameters:Object.freeze({...PROCESSING_DEFAULTS}),view:'grains'});
assert.deepEqual(connectionParameters(source),{...PROCESSING_DEFAULTS,view:'grains'});assertions++;
const serialized=JSON.stringify(source),processing=computeProcessing(PROCESSING_DEFAULTS);
const initialLink=one(tool('processing'),source,'anneal-strength',processing);
close(initialLink.patch.d,processing.grain.diameter*1e6,0,0);
check(initialLink.patch.strain===0&&initialLink.patch.view==='grains','annealing initializes a fresh unstrained mechanical comparison');
check(!('state' in initialLink)&&!('parameters' in initialLink.patch),'descriptor uses a flat patch');
assert.deepEqual(materialConnections(tool('processing'),connectionParameters(source)),materialConnections(tool('processing'),source));assertions++;
check(JSON.stringify(source)===serialized,'adapters never mutate the input snapshot');
for(const view of ['path','fraction','microstructure','growth'])check(materialConnections(tool('processing'),{...PROCESSING_DEFAULTS,view}).length===0,'KJMA extension distance is never transferred as a grain diameter');

for(const temperature of [350,800,1090])for(const rate of [1,100,500])for(const grainActivation of [100,120,180])for(const logTime of [-2,1.35,3]){
  const s={...PROCESSING_DEFAULTS,temperature,rate,grainActivation,logTime,view:'grains'},d=computeProcessing(s),link=one(tool('processing'),s,'anneal-strength',d);
  close(link.patch.d,d.grain.diameter*1e6,0,0);
  check(link.enabled===(link.patch.d>=5&&link.patch.d<=100),'out-of-domain grain transfer is disabled rather than clamped');
  if(link.enabled){const target=deriveStrength(link.patch);close(target.state.d,link.patch.d,0,0);close(target.hardeningIncrement,0,0,0);}
  else check(link.reason.includes('100')&&link.patch.d>100,'unavailable transfer preserves the real large-grain result');
  grainCases++;
}



for(const d of [5,20,100])for(const strain of [0,3,8])for(const sigma0 of [20,60,160])for(const kHP of [.05,.45,.8]){
  const s={...STRENGTH_DEFAULTS,d,strain,sigma0,kHP,view:'curve'},from=deriveStrength(s),link=one(tool('strength'),s,'strength-hall-petch',from);
  actualTargetRange(link);
  const target=observables.derive('hall_petch',link.patch);
  close(target.yield*1e6,from.initialYield);close(target.d,from.state.d,0,0);
  close(link.quantity.value,target.yield);
  if(from.current.yielded)check(target.yield<from.current.flow/1e6,'initial Hall–Petch yield excludes subsequent hardening');
  const reverse=one(model('12-06'),{parameters:link.patch},'hall-petch-strength');
  check(reverse.enabled&&reverse.patch.strain===0,'reverse comparison starts at zero prestrain');
  const returned=deriveStrength(reverse.patch);
  close(returned.initialYield,from.initialYield);close(returned.state.d,from.state.d,0,0);
  strengthCases++;
}
for(const s of [{s0:500,k:.5,d:20},{s0:60,k:1,d:20},{s0:60,k:.5,d:200}]){
  const link=one(model('12-06'),s,'hall-petch-strength');
  check(!link.enabled&&link.reason,'reverse transfer explicitly rejects non-overlapping constitutive domains');
  close(link.patch.d,s.d,0,0);close(link.patch.sigma0,s.s0,0,0);close(link.patch.kHP,s.k,0,0);
}
const fractureSource={...STRENGTH_DEFAULTS,view:'tolerance'},fracture=deriveStrength(fractureSource);
const fractureLink=one(tool('strength'),fractureSource,'strength-irwin',fracture);
actualTargetRange(fractureLink);
const irwin=observables.derive('irwin',fractureLink.patch);
close(fractureLink.patch.a,fracture.a*1e3,0,0);
close(irwin.K,fracture.current.flow/1e6*Math.sqrt(Math.PI*fracture.a));
close(irwin.threshold,fracture.current.flow/fracture.sigmaK);
check(!one(tool('strength'),{...fractureSource,crackLog:2.3},'strength-irwin').enabled,'a 200 mm crack is not silently clamped to the 15 mm target range');



for(const temperature of [700,900,1200])for(const dopant of [1,8,16])for(const thickness of [10,250,2000])for(const voltage of [-.6,0,.6])for(const electrode of ['slow','reference','fast']){
  const s={...TRANSPORT_DEFAULTS,temperature,dopant,thickness,voltage,electrode,view:'potential'},point=transportPoint(s),links=materialConnections(tool('transport'),{parameters:s},point);
  check(links.length===3,'transport exposes exactly three quantities with matching target meaning');
  for(const link of links)actualTargetRange(link);
  const charge=links.find(c=>c.id==='transport-compensation'),ion=links.find(c=>c.id==='transport-conductivity'),bv=links.find(c=>c.id==='transport-interface');
  const chargeResult=observables.derive('ysz_doping',charge.patch),ionResult=observables.derive('ion_transport',ion.patch),bvResult=observables.derive('butler_volmer',bv.patch);
  close(chargeResult.cationFraction,point.x,0,0);close(chargeResult.anionVacancy,point.vacancyFraction,0,0);
  close(ionResult.n,point.n);close(ionResult.D,point.D,0,0);close(ionResult.sigma,point.sigma);
  close(bv.patch.eta,point.eta,0,0);close(bv.patch.j0,point.j0,0,0);close(bvResult.net,point.j,2e-9,1e-10);
  close(2*bv.patch.eta+point.bulkDrop,voltage,1e-12,1e-14);
  if(voltage!==0)check(Math.abs(bv.patch.eta)<Math.abs(voltage)/2,'a single interface never receives the full device bias');
  const curve=physics.compute('butler_volmer',bv.patch);
  check(curve.domain.x[0]<=bv.patch.eta&&curve.domain.x[1]>=bv.patch.eta,'the transferred interface point is visible on its actual plot axis');
  transportCases++;
}
check(materialConnections(tool('transport'),{...TRANSPORT_DEFAULTS,view:'conductivity'}).length===2,'bulk conductivity view avoids an unnecessary interface association');
for(const j0 of [1e-5,1e5])for(const T of [280,1300])for(const n of [1,2])for(const alpha of [.2,.8])for(const eta of [-.35,0,.35]){
  const p={j0,T,n,alpha,eta},d=observables.derive('butler_volmer',p),curve=physics.compute('butler_volmer',p);
  check([d.a,d.c,d.net,...curve.domain.y].every(Number.isFinite),'expanded interface parameters remain numerically finite');
  check(curve.xs[0]===-.35&&curve.xs.at(-1)===.35,'full expanded overpotential axis is drawn');
  check(curve.ys[1].every(Number.isFinite)&&curve.ys[2].every(Number.isFinite),'both logarithmic partial-current curves remain finite');
  extremeBVCases++;
}



for(const lattice of ['fcc','bcc'])for(const a of [.28,.4,.65]){
  const s={...CHARACTERIZATION_DEFAULTS,lattice,a,view:'crystal'},links=materialConnections(tool('characterization'),{parameters:s}),cluster=finiteCluster(lattice,5);
  check(links.length===2,'finite clusters connect only to supported matching crystal prototypes');
  const latticeLink=links.find(c=>c.id==='cluster-lattice'),diffractionLink=links.find(c=>c.id==='cluster-diffraction');
  check(latticeLink.enabled&&diffractionLink.enabled,'matching crystal geometry is in range');
  close(latticeLink.patch.aNm,a,0,0);close(diffractionLink.patch.a,a,0,0);
  const crystal=createCrystal(diffractionLink.patch.structure,{a:diffractionLink.patch.a*1e-9}),hkl=[diffractionLink.patch.h,diffractionLink.patch.k,diffractionLink.patch.l];
  close(interplanarSpacing(crystal,hkl),a*1e-9/Math.hypot(...hkl));
  check(structureFactor(crystal,hkl).intensity>0,'the representative transferred reflection is allowed');
  const geometricNeighbor=crystal.parameters.a*(lattice==='fcc'?1/Math.SQRT2:Math.sqrt(3)/2);
  close(geometricNeighbor,cluster.shells[0].distanceInA*a*1e-9);
  for(const [route,patch] of [[tool('structures'),latticeLink.patch],[tool('diffraction'),diffractionLink.patch]]){
    const reverse=one(route,{parameters:patch},'periodic-cluster');
    check(reverse.enabled&&reverse.patch.u===0&&reverse.patch.cells===5,'reverse geometric comparison resets to its declared finite reference');
    close(reverse.patch.a,a,0,0);check(reverse.patch.lattice===lattice,'lattice type is preserved');
  }
  check(links.every(link=>!['strength','12-06'].includes(link.route.id)),'nanometre finite-size scale is never mapped to micrometre Hall–Petch grains');
  geometryCases++;
}
const largeCrystal=one(tool('structures'),{structure:'fcc',aNm:.9},'periodic-cluster');
check(!largeCrystal.enabled&&largeCrystal.patch.a===.9,'incompatible target lattice range is reported without rescaling or clamping');
check(materialConnections(tool('structures'),{structure:'hcp',aNm:.4}).length===0,'no invented mapping from unsupported lattice prototypes');
check(materialConnections(tool('characterization'),{lattice:'hcp',a:.4}).length===0,'no hidden conversion of hcp to fcc');
check(materialConnections(tool('unknown'),{}).length===0&&materialConnections(null,{}).length===0,'unconnected routes remain unconnected');
console.log(JSON.stringify({status:'pass',assertions,grainCases,strengthCases,transportCases,extremeBVCases,geometryCases,contract:'flat parameter patches; explicit target domains; no inferred material identity'}));
