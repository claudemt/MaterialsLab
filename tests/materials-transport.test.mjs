import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {carrierTransport,computeTransport,transportPoint,solveCurrent,voltageForCurrent,impedanceAt,TRANSPORT_CONSTANTS as C} from '../app/web/assets/materials-transport-core.mjs';
import {transportStudy} from '../app/web/assets/materials-transport.js';
let checks=0;
const near=(a,b,tol=1e-10)=>{assert.ok(Math.abs(a-b)<=tol*Math.max(1e-18,Math.abs(a),Math.abs(b)),`${a} != ${b}`);checks++;};
const ok=(v,msg)=>{assert.ok(v,msg);checks++;};

for(const x of [.01,.08,.16])for(const T of [700,900,1200]){
 const p=carrierTransport(T,x);
 near(2*p.n,x*C.Nc);near(p.vacancyFraction,x/4);near(p.sigma,p.n*p.q*p.q*p.D/(C.kB*T));
 near(p.D,p.mobility*C.kB*T/p.q);
}
const cold=carrierTransport(700,.08),hot=carrierTransport(1200,.08);
near(Math.log(hot.sigma*hot.T/(cold.sigma*cold.T)),-C.EmEV*C.e/C.kB*(1/hot.T-1/cold.T));

for(const T of [700,900,1200])for(const V of [-.6,-.1,0,.1,.6]){
 const a=transportPoint({temperature:T,dopant:4,voltage:V}),b=transportPoint({temperature:T,dopant:8,voltage:V});
 near(b.j,2*a.j);near(a.eta,b.eta);near(a.bulkDrop,b.bulkDrop);near(a.bulkFraction,b.bulkFraction);near(a.Rct,2*b.Rct);
}

for(const temperature of [700,900,1200])for(const dopant of [1,8,16])for(const thickness of [10,250,2000])for(const voltage of [-.6,-.001,0,.3,.6])for(const electrode of ['slow','reference','fast']){
 const p=transportPoint({temperature,dopant,thickness,voltage,electrode});
 ok(Number.isFinite(p.j)&&Number.isFinite(p.sigma)&&Number.isFinite(p.Rct),'finite state');
 ok(Math.abs(p.residual)<2e-14,'current balance residual');
 near(p.bulkDrop+2*p.eta,voltage,1e-11);
 ok(p.bulkFraction>=0&&p.bulkFraction<=1,'loss partition');
 ok(p.j*voltage>=0,'passive DC');
 near(p.j*voltage,p.j*p.j*p.Rb+2*p.j*p.eta,1e-10);
 const negative=solveCurrent(-voltage,p.Rb,p.j0,p.T);near(negative.j,-p.j);
 if(voltage){ok(Math.abs(p.j)<=Math.abs(voltage/p.Rb)*(1+1e-12),'bulk upper bound');}
 const h=Math.max(1e-7,Math.abs(p.j)*1e-5),derivative=(voltageForCurrent(p.j+h,p.Rb,p.j0,p.T)-voltageForCurrent(p.j-h,p.Rb,p.j0,p.T))/(2*h);
 near(derivative,p.differentialResistance,1e-7);ok(derivative>0,'unique monotone root');
}
const small=transportPoint({voltage:1e-9});near(small.j/1e-9,1/(small.Rb+2*small.RctZero),1e-8);
const base=transportPoint({}),thick=transportPoint({thickness:1000}),fast=transportPoint({electrode:'fast'});
ok(thick.j<base.j&&thick.bulkFraction>base.bulkFraction,'thickness changes the limiting mechanism');
ok(fast.j>base.j&&fast.bulkFraction>base.bulkFraction,'faster interfaces reveal the bulk drop');

for(const p of [base,thick,fast,transportPoint({voltage:0}),transportPoint({temperature:700,dopant:1})]){
 const zero=impedanceAt(0,p.Rb,p.Rct),high=impedanceAt(1e20,p.Rb,p.Rct);
 near(zero.real,p.differentialResistance);near(zero.imag,0);near(high.real,p.Rb,1e-12);
 for(const frequency of [0,.01,1,100,1e4,1e7]){
  const z=impedanceAt(frequency,p.Rb,p.Rct),cx=p.Rb+p.Rct;
  near((z.real-cx)**2+z.imag**2,p.Rct**2,1e-8);
  ok(z.real>0&&z.imag<=0&&z.phase<=0&&z.phase>=-90,'passive capacitive response');
 }
}

for(const voltage of [.04,.2,.6]){
 const p=transportPoint({voltage}),a=4*C.kB*p.T/p.q,b=2*p.j0*p.Rb;
 let y=voltage/(a+b);
 for(let i=0;i<20;i++)y-=(b*y+a*Math.asinh(y)-voltage)/(b+a/Math.hypot(1,y));
 near(p.j,2*p.j0*y,1e-12);
}

for(const [width,height] of [[1200,700],[390,600]])for(const {id:view} of transportStudy.views){
 const data=computeTransport({}),markup=transportStudy.render({state:data.state,data,view,width,height,palette:{}});
 ok(!/NaN|undefined|Infinity/.test(markup),'finite SVG');
 ok(markup.includes(`data-transport-view="${view}"`),'physical view marker');
 const patch=transportStudy.pick({x:width*.55,y:height*.5,state:data.state,data,view,width,height});
 ok(patch&&Object.values(patch).every(Number.isFinite),'direct figure gesture produces physical parameters');
 ok(transportStudy.readouts(data,data.state,view).length<=3,'compact readouts');
}
const transportChecks=checks;

const opticsSource=fs.readFileSync(new URL('../app/web/models/01-bonding/band_gap_optics.html',import.meta.url),'utf8');
const optics=vm.createContext({window:{}});
vm.runInContext(opticsSource.slice(opticsSource.indexOf('    var HC ='),opticsSource.indexOf('    // 3. 颜色')),optics);
const raw=Array.from(optics.SPEC_RAW),hc=optics.HC;
function independentSpectrumIntegral(limit,moment=false){
 let value=0;
 for(let k=0;k<raw.length-2;k+=2){
  const left=raw[k],right=raw[k+2],a=raw[k+1],slope=(raw[k+3]-a)/(right-left),d=Math.max(0,Math.min(limit,right)-left);
  if(moment)value+=a*left*d+(a+slope*left)*d*d/2+slope*d*d*d/3;
  else value+=a*d+slope*d*d/2;
 }
 return value;
}
const incidentRaw=independentSpectrumIntegral(2500),norm=1000/incidentRaw;
near(optics.PIN,1000,2e-14);
const gaps=[.1,.3,.496,1.12,1.5,3.4,4.5,5.5,8.8,...raw.filter((_,i)=>i%2===0).flatMap(l=>[hc/l,hc/(l+.137)])];
for(const eg of gaps){
 const b=optics.budget(eg),cut=Math.max(280,Math.min(2500,hc/eg));
 const absorbed=norm*independentSpectrumIntegral(cut),moment=norm*independentSpectrumIntegral(cut,true),gapEnergy=eg*moment/hc;
 near(b.abs,absorbed,3e-11);near(b.use,gapEnergy,3e-11);ok(Math.abs(b.th-(absorbed-gapEnergy))<3e-8,'independent thermal integral');
 ok(Math.abs(b.tr-(1000-absorbed))<3e-8,'independent transmission integral');near(b.abs,b.th+b.use,2e-14);near(b.use+b.th+b.tr,1000,2e-14);
 near(b.jsc,optics.QE*moment/(hc*optics.QE),1e-12);
 ok([b.abs,b.use,b.th,b.tr,b.jsc].every(v=>v>=-1e-10&&Number.isFinite(v)),'nonnegative finite spectral budget');
}

for(const eg of [.3,.6,1.12,2.2,3.4,4.5,8.8])for(let l=280;l<=2500;l+=17){
 const input=optics.window.MaterialsLabOpticalBudget.irradiance(l),absorbed=hc/l>=eg;
 const band=absorbed?input*eg*l/hc:0,thermal=absorbed?input-band:0,transmitted=absorbed?0:input;
 near(band+thermal+transmitted,input,2e-14);ok(thermal>=-1e-14,'pointwise thermal energy remains nonnegative');
}
ok(!/SQ_TAB|sqLookup|33%/.test(opticsSource),'unreproducible photovoltaic lookup removed');
const opticalChecks=checks-transportChecks;

const lcaoSource=fs.readFileSync(new URL('../app/web/models/01-bonding/lcao_to_band.html',import.meta.url),'utf8');
const lcao=vm.createContext({});
vm.runInContext(lcaoSource.slice(lcaoSource.indexOf('    var A0 ='),lcaoSource.indexOf('    /* ============ 波函数采样缓冲')),lcao);
for(const S of [.02,.2,.5,.75])for(const B of [.2,3,9]){
 Object.assign(lcao.st,{src:'SB',Sman:S,Bman:B});const p=lcao.phys();
 for(const [E,sign] of [[p.Eabs_p,1],[p.Eabs_m,-1]]){
  near(lcao.ALPHA_H+sign*p.beta,E*(1+sign*S),2e-14);
  const c=1/Math.sqrt(2*(1+sign*S));near(2*c*c*(1+sign*S),1,1e-14);
 }
 near(p.net2,2*Math.min(p.dEp,p.dEm));near(lcao.netOf(p,4),2*(p.dEp+p.dEm));
 ok(Math.abs(p.dEp)<=45&&Math.abs(p.dEm)<=45,'fixed pair axis includes manual parameter limits');
 near(lcao.overlapS(p.R),S,1e-13);
}
for(let i=0;i<=40;i++){
 const R=.7+3.3*i/40;Object.assign(lcao.st,{src:'R',R});const p=lcao.phys();
 ok(Math.abs(p.dEp)<=45&&Math.abs(p.dEm)<=45&&2*Math.abs(p.beta)<=40,'fixed axes include R sweep');
}
for(const N of [2,3,12,61,200])for(const beta of [-.2,-3,-9]){
 const energies=Array.from({length:N},(_,k)=>lcao.chainE(k+1,N,beta));
 ok(Math.abs(energies.reduce((a,b)=>a+b,0))<2e-11,'tight-binding trace');
 near(energies.reduce((a,b)=>a+b*b,0),2*(N-1)*beta*beta,2e-13);
 for(let i=0;i<N;i++)ok(Math.abs(energies[i]+energies[N-1-i])<5e-12,'symmetric tight-binding spectrum');
}
for(let k=0;k<lcao.ER_N;k++){
 Object.assign(lcao.st,{src:'R',R:lcao.erR[k]});const p=lcao.phys();
 near(lcao.erEl[k],2*p.dEp,1e-14);near(lcao.erTot[k],2*p.dEp+lcao.KE2/p.R,1e-14);
}
ok(lcaoSource.includes('if(erMinI>0 && erMinI<ER_N-1)'),'endpoint minimum is not labelled as a stationary point');
ok(lcaoSource.includes('if (erEl[i] < lo) lo = erEl[i];'),'electronic energy curve is included in the plotted range');
for(const source of [opticsSource,lcaoSource])for(const script of source.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){
 if(!/\bsrc=/.test(script[1])){new vm.Script(script[2]);checks++;}
}
console.log(JSON.stringify({study:'transport-and-bonding',status:'passed',checks,transportChecks,opticalChecks,lcaoChecks:checks-transportChecks-opticalChecks,model:'ideal dilute acceptor oxide + two symmetric kinetic interfaces',browserValidation:false}));
