import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {STRENGTH_DEFAULTS,STRENGTH_CONSTANTS,STORAGE,strengthState,initialYield,rootDensity,density,flowStress,hardeningModulus,tensileState,fractureThreshold,crossoverCrack,planeStrainPlasticZone,deriveStrength,grainMesh,lowAngleBoundary} from '../app/web/assets/materials-strength-core.mjs';
import {strengthStudy} from '../app/web/assets/materials-strength.js';
const require=createRequire(import.meta.url);
const quantitative=require('../app/web/assets/lab_physics.js');
let checks=0;
const ok=(condition,msg)=>{checks++;assert.ok(condition,msg);};
const close=(a,b,relative=1e-8,absolute=1e-10)=>ok(Math.abs(a-b)<=Math.max(absolute,relative*Math.max(Math.abs(a),Math.abs(b))),`${a} differs from ${b}`);
const s={...STRENGTH_DEFAULTS};
close(initialYield(s),160623058.98749053,1e-12);
close(flowStress(0,s),initialYield(s),1e-14);
close(tensileState(0,s).stress,0);
close(tensileState(.0001,s).stress,12e6);
ok(!tensileState(.0001,s).yielded,'elastic loading must not produce plastic strain');
for(const recovery of [0,.001,4,14,30]){
 close(rootDensity(0,recovery),1e6,1e-13);
 let rho=1e12,step=.08/4000;
 const rhs=v=>STORAGE*Math.sqrt(v)-recovery*v;
 
 for(let i=0;i<4000;i++){
  const k1=rhs(rho),k2=rhs(rho+step*k1/2),k3=rhs(rho+step*k2/2),k4=rhs(rho+step*k3);
  rho+=step*(k1+2*k2+2*k3+k4)/6;
  if((i+1)%1000===0)close(rho,density((i+1)*step,recovery),2e-8);
 }
 const st={...s,recovery};
 for(const ep of [.001,.02,.06])close((flowStress(ep+1e-6,st)-flowStress(ep-1e-6,st))/(2e-6),hardeningModulus(ep,st),2e-8);
}
close(rootDensity(.04,0),1e6+.5*STORAGE*.04,1e-14);
for(const d of [5,20,100])for(const E of [80,120,220])for(const recovery of [0,14,30]){
 const st={...s,d,E,recovery};let prev=0;
 for(const e of [0,.001,.005,.02,.05,.08]){
  const q=tensileState(e,st);close(q.elastic+q.plastic,e,1e-11);
  close(q.elastic*E*1e9,q.stress,1e-11);
  ok(q.stress>=prev,'monotone loading');prev=q.stress;
  ok(q.plastic>=0&&q.plastic<=e,'nonnegative plastic strain');
  ok(q.rho>=1e12&&q.tangent>0&&q.tangent<=E*1e9,'positive tangent and nonnegative stored density');
  if(q.yielded)close(q.stress,flowStress(q.plastic,st),1e-11);
 }
 
 const ey=initialYield(st)/(E*1e9),h=(.04-ey)/6000;let ep=0;
 const f=p=>E*1e9/(E*1e9+hardeningModulus(p,st));
 for(let i=0;i<6000;i++){const a=f(ep),b=f(ep+h*a/2),c=f(ep+h*b/2),dd=f(ep+h*c);ep+=h*(a+2*b+2*c+dd)/6;}
 close(ep,tensileState(.04,st).plastic,2e-10);
}
ok(tensileState(.03,{...s,d:5}).stress>tensileState(.03,{...s,d:100}).stress,'finer grains increase flow stress at fixed total strain');
ok(density(.03,30)<density(.03,0),'recovery lowers stored density');
for(const Kc of [5,20,100])for(const yieldStress of [50e6,200e6,700e6]){
 const ac=crossoverCrack(yieldStress,Kc);close(fractureThreshold(ac,Kc),yieldStress,1e-13);
 close(crossoverCrack(yieldStress,2*Kc),4*ac,1e-13);
 close(crossoverCrack(2*yieldStress,Kc),ac/4,1e-13);
 close(planeStrainPlasticZone(Kc*1e6,yieldStress)/ac,1/6,1e-13);
}
for(const d of [5,13,50,100])for(const height of [52,150]){
 const cells=grainMesh(d,100,height);let area=0;
 for(const cell of cells){let a=0;for(let i=0;i<cell.poly.length;i++){const q=cell.poly[i],r=cell.poly[(i+1)%cell.poly.length];a+=q[0]*r[1]-q[1]*r[0];}area+=Math.abs(a)/2;}
 close(area,100*height,2e-10);ok(cells.every(c=>c.poly.flat().every(Number.isFinite)),'finite Voronoi geometry');
}
ok(grainMesh(5).length>grainMesh(50).length,'fixed physical window resolves grain refinement');
for(const state of [s,{...s,strain:0},{...s,d:5,strain:8,crackLog:-1.7},{...s,d:100,Kc:100,crackLog:2.3,recovery:0}]){
 const data=deriveStrength(state);ok(data.curve.every(q=>Number.isFinite(q.stress)&&q.rho>=1e12),'finite physical curve');
 for(const [width,height] of [[1024,650],[390,590],[320,450]])for(const view of strengthStudy.views){
  const svg=strengthStudy.render({state,data,view:view.id,width,height,palette:{}});
  ok(!/NaN|Infinity|undefined/.test(svg),'finite SVG output');
  ok(svg.includes('data-strength-view="'+view.id+'"'),'observable scene semantics');
  ok(strengthStudy.controls.filter(c=>c.primary&&(!c.when||c.when(state,view.id))).length<=3,'at most three primary controls');
 }
}
const data=deriveStrength(s);
close(deriveStrength({...s,d:5,strain:8,crackLog:-1}).stressMax,data.stressMax,0,0);
close(strengthStudy.pick({x:62+(390-86)/2,y:100,state:s,data,view:'curve',width:390,height:590}).strain,4);
close(strengthStudy.pick({x:62+(390-86)/2,y:100,state:s,data,view:'tolerance',width:390,height:590}).crackLog,.3);
ok(strengthState({d:NaN,E:Infinity,strain:-10}).strain===0,'invalid input normalization');
for(const A of [.1,.3,1]){let old=0;for(const theta of [.00001,.5,1,5,10,15]){const q=lowAngleBoundary(theta,A);close(2*q.spacing*Math.sin(theta*Math.PI/360),q.b,1e-12);ok(q.gamma>old,'Read–Shockley is increasing over the restricted range');old=q.gamma;ok(q.spacing>=q.spacingSmallAngle,'exact spacing exceeds the small-angle approximation');}}
close(lowAngleBoundary(0).gamma,0);close(lowAngleBoundary(.00001).spacing/lowAngleBoundary(.00001).spacingSmallAngle,1,1e-12);
checks++;assert.throws(()=>lowAngleBoundary(15.01),RangeError);


for(const [Ef,Em] of [[230,3],[40,130],[100,100]]){
 let domain;
 for(const v of [0,.2,.5,.85,1]){
  const q=quantitative.compute('composites',{Ef,Em,v});
  close(q.xs[0],0);close(q.xs.at(-1),1);
  close(q.ys[0][0],Em);close(q.ys[1][0],Em);
  close(q.ys[0].at(-1),Ef);close(q.ys[1].at(-1),Ef);
  ok(q.ys.flat().every(y=>y>=q.domain.y[0]&&y<=q.domain.y[1]),'both phases fit inside the visible modulus domain');
  ok(q.domain.x[0]===0&&q.domain.x[1]===1,'complete volume-fraction axis');
  if(domain)ok(JSON.stringify(q.domain)===domain,'selected volume fraction must not rescale constitutive axes');
  domain=JSON.stringify(q.domain);
  for(const i of [0,36,90,153,180]){
   const fraction=q.xs[i],upper=q.ys[0][i],lower=q.ys[1][i];
   close(upper-lower,fraction*(1-fraction)*(Ef-Em)**2/((1-fraction)*Ef+fraction*Em),2e-13);
   ok(upper>=lower-1e-10&&lower>0,'positive ordered scalar bounds');
  }
  const slope=q.ys[0].at(-1)-q.ys[0][0];
  ok(Math.sign(slope)===Math.sign(Ef-Em),'volume-fraction trend follows stiffness contrast');
 }
}
console.log(JSON.stringify({study:'strength',status:'pass',checks,independentMethods:['RK4 on density ODE','incremental total-strain loading','Voronoi area conservation','LEFM threshold scaling','exact low-angle geometry','composite gap identity and pure-phase limits'],views:4}));
