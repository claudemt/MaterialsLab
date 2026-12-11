import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const P=require('../app/web/assets/lab_physics.js');
const O=require('../app/web/assets/lab-observables.js');
const R=8.314462618;
let checks=0;
function near(a,b,tolerance=1e-9,label=''){
  checks++;assert.ok(Number.isFinite(a)&&Math.abs(a-b)<=tolerance,`${label}: ${a} != ${b}`);
}


near(O.regularPhaseTemperatures(.5,15).binodal,902.042662837070440239);
near(O.regularPhaseTemperatures(.5,25).binodal,1503.404438061784067065);
for(const {T,omega,a,b,u,v} of[
  {T:750,omega:15,a:.169140901973331190565,b:.830859098026668809435,u:.294723516812080980156,v:.705276483187919019844},
  {T:300,omega:25,a:.0000444186876796920464,b:.999955581312320307954}
]){
  for(const x of[a,b])near(O.regularPhaseTemperatures(x,omega).binodal,T,3e-9,'independent common tangent');
  if(u!==undefined)for(const x of[u,v])near(O.regularPhaseTemperatures(x,omega).spinodal,T,1e-9,'independent spinodal');
}



for(const omega of[.1,5,15,25]){
  const W=1000*omega,Tc=W/(2*R),envelope=O.regularPhaseEnvelope(omega);
  assert.deepEqual(envelope.domain,{x:[0,1],T:[0,1600]});
  for(const end of[0,1])assert.deepEqual(O.regularPhaseTemperatures(end,omega),{binodal:0,spinodal:0});
  for(const x of[1e-6,.000044418687679692,.02,.1,.3,.4995,.5,.5005,.7,.98,1-1e-6]){
    const {binodal:Tb,spinodal:Ts}=O.regularPhaseTemperatures(x,omega);
    near(R*Tb*Math.log(x/(1-x))+W*(1-2*x),0,3e-9,'G′ at Tb');
    near(R*Ts/(x*(1-x))-2*W,0,3e-9,'G″ at Ts');
    assert.ok(Ts<=Tb+1e-9&&Tb<=Tc+1e-9,'unstable region must lie inside coexistence region');
    near(O.regularPhaseTemperatures(1-x,omega).binodal,Tb,3e-8,'x reflection');
  }
  for(const key of['binodal','spinodal']){
    const points=envelope[key];assert.deepEqual(points[0],[0,0]);assert.deepEqual(points.at(-1),[1,0]);
    points.forEach(([x,T],i)=>{assert.ok(Number.isFinite(T)&&T>=0&&T<=1600);if(i)assert.ok(x>points[i-1][0]);});
  }
  for(const T of[300,750,900,1600]){
    const d=O.derive('regular_solution',{T,omega,x:.5}),coexistence=P.regularCoexistence(T,omega);
    assert.deepEqual(d.diagram.point,[.5,T]);
    assert.deepEqual(d.diagram.domain,{x:[0,1],T:[0,1600]});
    if(coexistence.binodal){
      for(const x of coexistence.binodal){
        near(O.regularPhaseTemperatures(x,omega).binodal,T,3e-8,'isotherm/binodal intersection');
        assert.ok(d.diagram.binodal.some(([xx])=>xx===x),'isotherm endpoint must be sampled exactly');
      }
      const plot=P.compute('regular_solution',{T,omega,x:.5}),band=plot.features.find(f=>f.kind==='band');
      assert.deepEqual(d.diagram.unstableSection.map(([x])=>x),[band.x0,band.x1]);
      for(const x of coexistence.spinodal)near(O.regularPhaseTemperatures(x,omega).spinodal,T,3e-9,'isotherm/spinodal intersection');
    }else{assert.deepEqual(d.diagram.tieLine,[]);assert.deepEqual(d.diagram.unstableSection,[]);}
  }
}


{
  const p={T:750,omega:15,x:.5},base=O.derive('regular_solution',p);
  for(const x of[.02,.2,.5,.8,.98]){
    const d=O.derive('regular_solution',{...p,x});
    assert.deepEqual(d.diagram.binodal,base.diagram.binodal);
    assert.deepEqual(d.diagram.spinodal,base.diagram.spinodal);
    assert.deepEqual(d.diagram.point,[x,p.T]);
    if(d.split)near((1-d.fraction)*d.binodal[0]+d.fraction*d.binodal[1],x,1e-14,'lever rule');
    else assert.equal(d.fraction,x<.5?0:1);
  }
}


for(const omega of[0,-1,-25]){
  assert.equal(O.regularPhaseTemperatures(.5,omega),null);
  const d=O.derive('regular_solution',{T:300,omega,x:.5});
  assert.equal(d.phase,'single');assert.equal(d.fraction,null);assert.equal(d.diagram.critical,null);
  assert.deepEqual(d.diagram.binodal,[]);assert.deepEqual(d.diagram.spinodal,[]);
}
console.log(JSON.stringify({model:'regular_solution',status:'pass',numericChecks:checks,domain:{x:[0,1],T:[0,1600]},independentCommonTangentCases:2}));
