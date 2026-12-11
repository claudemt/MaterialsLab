import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const P=require('../app/web/assets/lab_physics.js'),O=require('../app/web/assets/lab-observables.js');
const root=fileURLToPath(new URL('../app/web/models/',import.meta.url));
const specs=['11-crystal-chemistry','12-mechanics'].flatMap(dir=>fs.readdirSync(path.join(root,dir)).filter(f=>f.endsWith('.html')).map(file=>{const text=fs.readFileSync(path.join(root,dir,file),'utf8'),match=text.match(/window.LAB_SPEC=(.*?);<\/script>/s);return match?JSON.parse(match[1]):null;})).filter(Boolean);
const defaults=s=>Object.fromEntries(s.params.map(p=>[p.key,p.value]));
const get=id=>defaults(specs.find(s=>s.id===id));
let checks=0;const near=(actual,expected,tol=1e-10,label='')=>{checks++;assert.ok(Math.abs(actual-expected)<=tol*Math.max(1,Math.abs(expected)),`${label}: ${actual} ≠ ${expected}`);};
function metric(id,p,index,mode){return Number(P.compute(id,p,mode).metrics[index].value);}
function collect(value,out=[]){if(typeof value==='number'&&Number.isFinite(value))out.push(value);else if(Array.isArray(value))value.forEach(v=>collect(v,out));else if(value&&typeof value==='object')Object.values(value).forEach(v=>collect(v,out));return out;}
function physicalVector(id,p,mode){const d=O.derive(id,p,mode),r=P.compute(id,p,mode),out=collect(d);out.push(...r.ys.flat().filter(Number.isFinite),...(r.marks||[]));if(d.at){if(d.kind==='field'){for(const x of[d.domain.x[0],(d.domain.x[0]+d.domain.x[1])/2,d.domain.x[1]])for(const y of[d.domain.y[0],(d.domain.y[0]+d.domain.y[1])/2,d.domain.y[1]]){const z=d.at(x,y);if(Number.isFinite(z))out.push(z);}}else for(const x of[0,.3,.7,1])out.push(d.at(d.kind==='beam'?x*d.L:x));}return out;}
const semantics={ionicity:'dchi',radius_ratio:'rplus',born_lande:'r0',vacancies:'T',nernst:'logQ',butler_volmer:'eta',regular_solution:'x',contact_angle:'sl',ion_transport:'T',scheil:'fs',bond_valence:'r',cfse_d6:'delta',perovskite_tolerance:'ra',ysz_doping:'x',ellingham:'T',langmuir_adsorption:'p',elastic_plastic:'eps',poisson:'eps',cubic_E:'angle',mohr:'theta',schmid:'phi',hall_petch:'d',griffith:'a',irwin:'a',creep:'T',kirsch:'theta',buckling:'L',composites:'v',thermal_stress:'dt'};
const audit=[];
for(const spec of specs){
 const p=get(spec.id),modes=spec.modes?.map(m=>m.k)||[''];
 assert.ok(O.derive(spec.id,p,modes[0]),spec.id+' missing scene');
 for(const mode of modes){
  const base=physicalVector(spec.id,p,mode);assert.ok(base.length>20,spec.id+' no quantitative data');
  const abscissa=spec.id==='diffusivity'?(mode==='len'?'t':'T'):semantics[spec.id]||null;
  const params=[];
  for(const control of spec.params.filter(c=>!c.modes||!mode||c.modes.includes(mode))){
   const candidates=[control.min,control.max,(control.min+control.max)/2].filter(v=>v!==p[control.key]);let changed=false,valid=0;
   for(const value of candidates){
    const q={...p,[control.key]:value};let vector;
    try{vector=physicalVector(spec.id,q,mode);}catch(error){assert.equal(spec.id,'cubic_E');continue;}
    valid++;if(vector.length!==base.length||vector.some((v,i)=>Math.abs(v-base[i])>1e-13*Math.max(1,Math.abs(v),Math.abs(base[i]))))changed=true;
   }
   assert.ok(valid&&changed,`${spec.id}/${mode}: ${control.key} does not change a physical observable`);params.push(control.key);checks++;
  }
  
  
  if(abscissa){
   const ctl=spec.params.find(c=>c.key===abscissa),q={...p,[abscissa]:ctl.max};const a=P.compute(spec.id,p,mode),b=P.compute(spec.id,q,mode);
   assert.deepEqual(b.xs,a.xs,spec.id+' selection changes x domain');assert.deepEqual(b.ys,a.ys,spec.id+' selection changes law');checks++;
  }
  audit.push({id:spec.id,mode,scene:O.derive(spec.id,p,mode).kind,abscissa,physicalParameters:params});
 }
}
assert.equal(specs.length,35);

for(const z of[1,2,3]){const p={...get('ion_transport'),z},d=O.derive('ion_transport',p);near(d.sigma,d.n*Math.abs(d.q)*d.mu,1e-13,'σ=n|q|μ');near(d.mu,p.D*z*1.602176634e-19/(1.380649e-23*p.T),1e-14);near(metric('ion_transport',p,1),d.mu,5e-4);}

{const p=get('creep'),rate=p.A*p.sigma**p.n*Math.exp(-p.Q*1000/(8.314462618*p.T));near(metric('creep',p,2),rate*1e4*3600*100,5e-4,'creep percent');}

for(const k of[.1,.35,1])for(const fs0 of[0,1e-12,.2,.7,.95]){const p={...get('scheil'),k,fs:fs0},d=O.derive('scheil',p);near(d.solidMass+d.liquidMass,p.c0,1e-13);near(fs0*d.mean+(1-fs0)*d.liquid,p.c0,1e-13);if(!fs0)near(d.mean,k*p.c0,1e-13);}

for(const Et of[0,3,15]){const p={...get('elastic_plastic'),Et},d=O.derive('elastic_plastic',p),r=P.compute('elastic_plastic',p),f=r.features.find(f=>f.kind==='segment');near(d.terms[1][1]+d.terms[2][1],p.eps,1e-13);near(d.terms[2][1],p.eps-d.stress/(p.E*1000),1e-13);near((f.y2-f.y1)/(f.x2-f.x1),p.E*1000,1e-12);}

for(const m of[2,2+1e-8,2.3,3,4.5,5]){const a0=.0005,a=.02,C=1e-12,B=80*Math.sqrt(Math.PI),n=20000,h=(a-a0)/n;let sum=0;for(let i=0;i<=n;i++){const x=a0+i*h;sum+=(i===0||i===n?1:i%2?4:2)/(C*(B*Math.sqrt(x))**m);}const integral=h*sum/3;near(P.parisCycles(a,a0,C,B,m),integral,2e-9,'Paris m='+m);if(m===2)near(P.parisCycles(a,a0,C,B,m),Math.log(a/a0)/(C*B*B),1e-13);}

for(const fraction of[.25,.7,.95,.999]){const omega=15,Tc=omega*1000/(2*8.314462618),T=Tc*fraction,state=P.regularCoexistence(T,omega),[a,b]=state.binodal;near(a+b,1,1e-14);for(const x of[a,b])near(8.314462618*T*Math.log(x/(1-x))+omega*1000*(1-2*x),0,1e-6);for(const x of state.spinodal)near(8.314462618*T/(x*(1-x))-2*omega*1000,0,1e-8);const f=.31,x=(1-f)*a+f*b,d=O.derive('regular_solution',{T,omega,x});near(d.fraction,f,1e-12);}
assert.equal(P.regularCoexistence(1000,15).binodal,null);assert.equal(P.regularCoexistence(500,0).binodal,null);

{const p={T:750,omega:15,x:.5},state=P.regularCoexistence(p.T,p.omega);near(state.binodal[0],.169140901973331191,1e-14);near(state.binodal[1],.830859098026668809,1e-14);for(const[x,phase,fraction]of[[.02,'alpha',0],[.2,'coexistence',.04663480347181116],[.5,'coexistence',.5],[.8,'coexistence',.9533651965281888],[.98,'beta',1]]){const d=O.derive('regular_solution',{...p,x});assert.equal(d.phase,phase);near(d.fraction,fraction,1e-13);}const supercritical=O.derive('regular_solution',{...p,T:1000});assert.equal(supercritical.phase,'single');assert.equal(supercritical.fraction,null);const low={T:300,omega:25,x:.5},r=P.compute('regular_solution',low),c=P.regularCoexistence(low.T,low.omega);near(c.binodal[0],.0000444186876796920464,1e-15);assert.deepEqual(r.domain.x,[0,1]);near(r.xs[0],0);near(r.xs.at(-1),1);near(r.ys[0][0],0);near(r.ys[0].at(-1),0);for(const x of c.binodal)assert.ok(r.xs.includes(x),'common tangent endpoint absent from sampled curve');}

for(let i=0;i<=36;i++){const angle=i*Math.PI/18,d=O.kirsch(1,angle,137);near(d.rr,0,1e-12);near(d.rt,0,1e-12);near(d.tt,137*(1-2*Math.cos(2*angle)),1e-12);const far=O.kirsch(1e8,angle,137);near(far.rr,137*Math.cos(angle)**2,1e-12);near(far.rt,-137*Math.sin(angle)*Math.cos(angle),1e-12);}
near(O.kirsch(1,Math.PI/2,137).tt,3*137);near(O.kirsch(1,0,137).tt,-137);
for(const n of[2,3,4,5,6,7,8,12]){const directions=O.coordinationDirections(n);assert.equal(directions.length,n);assert.equal(new Set(directions.map(v=>v.join(','))).size,n);directions.forEach(v=>near(Math.hypot(...v),1,1e-14));}

{const p=get('mohr'),theta=.5*Math.atan2(2*p.tau,p.sx-p.sy)*180/Math.PI;for(const angle of[0,17,45,90,theta]){const d=O.derive('mohr',{...p,theta:angle});near(d.sx+d.sy,p.sx+p.sy,1e-12);near(d.sx*d.sy-d.tau*d.tau,p.sx*p.sy-p.tau*p.tau,1e-12);}near(O.derive('mohr',{...p,theta}).tau,0,1e-12);}

{const p=get('beam'),d=O.derive('beam',p);near(d.at(0),0);near(d.at(p.L),0);near(d.max,p.F*p.L**3/(48*p.E*1e9*d.I),1e-12);near(O.derive('beam',{...p,h:2*p.h}).max,d.max/8,1e-12);}

{const p=get('torsion'),d=O.derive('torsion',p,'twist'),twice=O.derive('torsion',{...p,d:2*p.d},'twist');near(twice.twist,d.twist/16,1e-13);near(twice.max,d.max/8,1e-13);}
for(const [x,cdf] of [[0,.5],[1,.8413447460685429],[-1,.15865525393145707],[2,.9772498680518208],[3,.9986501019683699]])near(O.normalCDF(x),cdf,8e-8,'normal CDF');
console.log(JSON.stringify({models:specs.length,views:audit.length,checks,status:'pass'}));
