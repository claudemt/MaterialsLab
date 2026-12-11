import assert from 'node:assert/strict';
import {finiteCluster,debyeIntensity,radialPairDensity,displacedPoints,computeCharacterization} from '../app/web/assets/materials-characterization-core.mjs';
let checks=0;const near=(x,y,tol=1e-9)=>{checks++;assert.ok(Math.abs(x-y)<tol*Math.max(1,Math.abs(y)),`${x} != ${y}`);};
function direct(points,q,a){let sum=points.length;for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){const z=q*a/2*Math.hypot(...points[i].map((x,k)=>x-points[j][k]));sum+=2*(z===0?1:Math.sin(z)/z);}return sum/points.length;}
function integrate(fn,l,h,n=4000){const d=(h-l)/n;let sum=fn(l)+fn(h);for(let i=1;i<n;i++)sum+=(i%2?4:2)*fn(l+i*d);return sum*d/3;}
for(const type of ['bcc','fcc'])for(const n of [1,2,3,5,7]){
 const c=finiteCluster(type,n);near(c.count,(type==='bcc'?2:4)*n**3);near(c.shells.reduce((s,x)=>s+x.count,0),c.count*(c.count-1)/2);near(debyeIntensity(c,0,.4,.04).total,c.count);
 for(const q of [0,.1,8,20,27.2,50,90,110]){
  const ideal=debyeIntensity(c,q,.4,0),d=debyeIntensity(c,q,.4,.023);near(d.coherent+d.diffuse,d.total);near(d.total,1+Math.exp(-q*q*.023*.023)*(ideal.total-1));checks++;assert.ok(d.total>=-1e-10);
  if(n<=3)near(ideal.total,direct(c.points,q,.4),2e-11);
 }
 const points=displacedPoints(c,.4,.02);near(points.length,c.count);assert.deepEqual(points,displacedPoints(c,.4,.02));checks++;
}
for(const R of [.22,.5,1.5])for(const u of [.0005,.012,.035]){
 const lo=Math.max(0,R-14*u),hi=R+14*u;
 near(integrate(r=>radialPairDensity(r,R,u),lo,hi),1,2e-9);
 near(integrate(r=>r*r*radialPairDensity(r,R,u),lo,hi),R*R+6*u*u,3e-9);
 for(const q of [0,8,40,110])near(integrate(r=>radialPairDensity(r,R,u)*(q*r===0?1:Math.sin(q*r)/(q*r)),lo,hi),Math.exp(-q*q*u*u)*(q*R===0?1:Math.sin(q*R)/(q*R)),2e-9);
}
for(const lattice of ['bcc','fcc'])for(const cells of [2,5,7])for(const a of [.28,.4,.65])for(const u of [0,.0005,.012,.035]){
 const d=computeCharacterization({lattice,cells,a,u});
 for(const row of d.spectrum){checks++;assert.ok(Number.isFinite(row.total)&&row.total>=-1e-10&&row.total<50);}
 for(const row of d.distribution){checks++;assert.ok(Number.isFinite(row.value)&&row.value>=0&&row.value<=100000);}
}
const base=computeCharacterization({}),probe=computeCharacterization({q:42});checks++;assert.equal(base.spectrum,probe.spectrum);checks++;assert.notEqual(base.selected.total,probe.selected.total);
console.log(JSON.stringify({status:'pass',checks,scope:'Exact pair multiplicities, independent all-pairs sum, displaced-pair normalization and second moment, sinc transform, full control range and cursor cache'}));
