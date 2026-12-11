
import assert from 'node:assert/strict';
import {ORBITALS,radial,harmonic,wavefunction,radialProbability,radialDistribution,radialNodes,sampleOrbital} from '../app/web/assets/orbital-core.mjs';
import {KB_EV,occupation,holeOccupation,thermalWidth,bandEnergy,availableWaveNumbers} from '../app/web/assets/fermi-core.mjs';
const passed=[];
function test(name,run){run();passed.push(name);}
function near(actual,expected,tolerance=1e-10){assert.ok(Number.isFinite(actual)&&Math.abs(actual-expected)<=tolerance*Math.max(1,Math.abs(expected)),`${actual} differs from ${expected}`);}
function simpson(fn,max,steps=24000){let sum=fn(0)+fn(max);for(let i=1;i<steps;i++)sum+=(i%2?4:2)*fn(max*i/steps);return sum*max/(3*steps);}

test('analytic 1s, 2s and 2p radial functions',()=>{
 for(const r of [0,.2,1,2,3.7,8]){
  near(radial(1,0,r),2*Math.exp(-r));
  near(radial(2,0,r),(2-r)*Math.exp(-r/2)/(2*Math.sqrt(2)));
  near(radial(2,1,r),r*Math.exp(-r/2)/(2*Math.sqrt(6)));
  near(wavefunction({n:1,orbital:'s'},r,0,0),Math.exp(-r)/Math.sqrt(Math.PI));
 }
 assert.equal(radial(1,1,1),0);assert.equal(radial(2,-1,1),0);
});

test('radial normalization and independent mean-radius identity for every n/l in the UI',()=>{
 for(let n=1;n<=4;n++)for(let l=0;l<=Math.min(2,n-1);l++)for(const Z of [1,2.3]){
  const max=30*n*n/Z;
  near(simpson(r=>radialProbability(n,l,r,Z),max),1,2e-8);
  near(simpson(r=>r*radialProbability(n,l,r,Z),max),(3*n*n-l*(l+1))/(2*Z),2e-8);
 }
});

test('real spherical harmonics are mutually orthonormal, with correct angular nodes',()=>{
 const modes=Object.keys(ORBITALS),gram=modes.map(()=>modes.map(()=>0));const N=256,M=64;
 for(let i=0;i<=N;i++){
  const mu=-1+2*i/N,s=Math.sqrt(Math.max(0,1-mu*mu)),weight=(i===0||i===N?1:i%2?4:2)*(2/(3*N))*(2*Math.PI/M);
  for(let j=0;j<M;j++){
   const phi=2*Math.PI*j/M,values=modes.map(mode=>harmonic(mode,s*Math.cos(phi),s*Math.sin(phi),mu));
   for(let a=0;a<modes.length;a++)for(let b=0;b<=a;b++)gram[a][b]+=weight*values[a]*values[b];
  }
 }
 for(let a=0;a<modes.length;a++)for(let b=0;b<=a;b++)near(gram[a][b],a===b?1:0,4e-8);
 near(harmonic('pz',1,1,0),0);near(harmonic('dxy',0,1,1),0);near(harmonic('dx2y2',1,1,0),0);near(harmonic('dz2',1,1,1),0);
 assert.deepEqual(ORBITALS.py.m,[-1,1]);assert.deepEqual(ORBITALS.dxy.m,[-2,2]);assert.deepEqual(ORBITALS.pz.m,[0]);
});

test('radial nodes, including roots exactly on the numerical scan grid',()=>{
 near(radialNodes(2,0)[0],2);near(radialNodes(3,1)[0],6);
 const roots3s=radialNodes(3,0);near(roots3s[0],(9-3*Math.sqrt(3))/2);near(roots3s[1],(9+3*Math.sqrt(3))/2);
 for(let n=1;n<=4;n++)for(let l=0;l<=Math.min(2,n-1);l++){
  const nodes=radialNodes(n,l);assert.equal(nodes.length,n-l-1);
  for(const r of nodes){near(radial(n,l,r),0);assert.ok(radial(n,l,r-1e-4)*radial(n,l,r+1e-4)<0);}
 }
});

test('charge scaling of the full signed wavefunction and radial probability',()=>{
 const p=[1.2,-.4,.7];
 for(const [orbital,{l}]of Object.entries(ORBITALS))for(const n of [l+1,4])for(const Z of [1.25,3.4,6]){
  near(wavefunction({n,orbital,Z},...p),Z**1.5*wavefunction({n,orbital,Z:1},...p.map(v=>v*Z)));
  near(radialProbability(n,l,1.7,Z),Z*radialProbability(n,l,1.7*Z,1));
  for(const r of radialNodes(n,l))near(radial(n,l,r/Z,Z),0);
 }
});

test('finite sampling domain is quantified rather than confused with full normalization',()=>{
 const d=radialDistribution(1,0),analyticMass=1-Math.exp(-16)*(1+16+128);
 near(d.total,analyticMass,2e-10);assert.ok(d.total<1&&d.total>.99998);
 near(d.cdf.at(-1),1);assert.ok(d.quantile(.99)>d.quantile(.5));
});

test('deterministic Born samples preserve phase and radial/angular moments',()=>{
 const a=sampleOrbital(2,'pz',12000),b=sampleOrbital(2,'pz',12000);assert.deepEqual(a.positions,b.positions);assert.deepEqual(a.signs,b.signs);
 let meanR=0,meanCos2=0;
 for(let i=0;i<a.signs.length;i++){
  const p=Array.from(a.positions.slice(3*i,3*i+3)),r=Math.hypot(...p),psi=wavefunction({n:2,orbital:'pz'},...p);
  meanR+=r/a.signs.length;meanCos2+=p[2]*p[2]/(r*r*a.signs.length);assert.equal(a.signs[i],psi>=0?1:-1);
 }
 near(meanR,5,.008);near(meanCos2,3/5,.008);
 const s=sampleOrbital(3,'s',3000);assert.ok(s.signs.includes(1)&&s.signs.includes(-1));
});

test('Fermi zero-temperature limit, particle-hole symmetry and stable tails',()=>{
 assert.equal(occupation(-1,0,0),1);assert.equal(occupation(1,0,0),0);assert.equal(occupation(0,0,0),.5);
 for(const T of [1,300,1500])for(const d of [-100,-.4,0,.4,100]){const f=occupation(.7+d,.7,T);assert.ok(f>=0&&f<=1);near(f+occupation(.7-d,.7,T),1);}
 assert.ok(occupation(.1,0,1500)>occupation(.1,0,300));
 assert.ok(occupation(-.1,0,1500)<occupation(-.1,0,300));
 assert.ok(holeOccupation(-1,0,300)>0);near(Math.log(holeOccupation(-1,0,300)),-1/(KB_EV*300),1e-10);
});

test('10–90 percent thermal width is a physical energy width',()=>{
 assert.equal(thermalWidth(0),0);
 for(const T of [100,300,1500]){const d=thermalWidth(T)/2;near(occupation(-d,0,T),.9);near(occupation(d,0,T),.1);}
 near(thermalWidth(1500)/thermalWidth(300),5);
});

test('band availability is independent from the Fermi occupation function',()=>{
 assert.deepEqual(availableWaveNumbers(0,1),[]);assert.equal(occupation(0,0,300),.5);
 assert.equal(availableWaveNumbers(.5,1).length,1);assert.equal(availableWaveNumbers(0,-1).length,4);
 for(const Eg of [-1,0,1,4])for(const E of [-4,-.5,0,.5,4])for(const mode of availableWaveNumbers(E,Eg))near(bandEnergy(mode.k,Eg,mode.branch),E);
});

console.log(JSON.stringify({status:'passed',groups:passed.length,checks:passed},null,2));
