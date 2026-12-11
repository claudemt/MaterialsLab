
const factorial=n=>{let f=1;for(let k=2;k<=n;k++)f*=k;return f;};
export const ORBITALS={
 s:{l:0,label:'s',m:[0]},px:{l:1,label:'pₓ',m:[-1,1]},py:{l:1,label:'pᵧ',m:[-1,1]},pz:{l:1,label:'p_z',m:[0]},
 dxy:{l:2,label:'d_xy',m:[-2,2]},dyz:{l:2,label:'d_yz',m:[-1,1]},dxz:{l:2,label:'d_xz',m:[-1,1]},dx2y2:{l:2,label:'d_x²−y²',m:[-2,2]},dz2:{l:2,label:'d_z²',m:[0]}
};
export function laguerre(order,alpha,x){
 if(order===0)return 1;
 let before=1,current=1+alpha-x;
 for(let k=1;k<order;k++){const next=((2*k+1+alpha-x)*current-(k+alpha)*before)/(k+1);before=current;current=next;}
 return current;
}
export function radial(n,l,r,Z=1){
 if(!Number.isInteger(n)||!Number.isInteger(l)||n<1||l<0||l>=n||!Number.isFinite(Z)||!(Z>0)||!Number.isFinite(r)||r<0)return 0;
 const rho=2*Z*r/n;
 const norm=(2*Z/n)**1.5*Math.sqrt(factorial(n-l-1)/(2*n*factorial(n+l)));
 return norm*Math.exp(-rho/2)*rho**l*laguerre(n-l-1,2*l+1,rho);
}

// Domain guards: an invalid (n,l) pair must fail loudly here instead of
// silently producing a zero radial function and a NaN-normalised CDF.
function assertQuantumNumbers(n,l){
 if(!Number.isInteger(n)||n<1)throw new RangeError(`径向量子数 n 必须是正整数（收到 ${n}）。`);
 if(!Number.isInteger(l)||l<0||l>=n)throw new RangeError(`角量子数 l 必须满足 0 ≤ l < n（收到 l=${l}，n=${n}）。`);
}
export function harmonic(orbital,x,y,z){
 const r2=x*x+y*y+z*z;
 if(orbital==='s')return 1/Math.sqrt(4*Math.PI);
 if(r2===0)return 0;
 const r=Math.sqrt(r2),p=Math.sqrt(3/(4*Math.PI));
 if(orbital==='px')return p*x/r;
 if(orbital==='py')return p*y/r;
 if(orbital==='pz')return p*z/r;
 const d=Math.sqrt(15/(4*Math.PI));
 if(orbital==='dxy')return d*x*y/r2;
 if(orbital==='dyz')return d*y*z/r2;
 if(orbital==='dxz')return d*x*z/r2;
 if(orbital==='dx2y2')return .5*d*(x*x-y*y)/r2;
 if(orbital==='dz2')return Math.sqrt(5/(16*Math.PI))*(3*z*z-r2)/r2;
 return 0;
}
export function wavefunction({n,orbital,Z=1},x,y,z){
 const l=ORBITALS[orbital]?.l;if(l===undefined)return 0;
 return radial(n,l,Math.hypot(x,y,z),Z)*harmonic(orbital,x,y,z);
}
export const radialProbability=(n,l,r,Z=1)=>r*r*radial(n,l,r,Z)**2;
export function radialDistribution(n,l,{steps=4096,max=8*n*n}={}){
 assertQuantumNumbers(n,l);
 const maxR=Number.isFinite(max)?max:NaN;
 if(!(maxR>0))throw new RangeError(`径向分布截断半径必须为有限正数（收到 ${max}）。`);
 if(!Number.isInteger(steps)||steps<2)throw new RangeError(`径向分布网格步数必须是 ≥2 的整数（收到 ${steps}）。`);
 const radii=new Float64Array(steps+1),cdf=new Float64Array(steps+1);let total=0,previous=0,maxP=0;
 for(let i=0;i<=steps;i++){
  const r=maxR*i/steps,p=radialProbability(n,l,r);radii[i]=r;maxP=Math.max(maxP,p);
  if(i)total+=(p+previous)*.5*maxR/steps;cdf[i]=total;previous=p;
 }
 if(!(total>0)||!Number.isFinite(total))throw new RangeError(`径向分布在给定定义域上概率为零或溢出（n=${n}, l=${l}, max=${maxR}）。`);
 for(let i=0;i<=steps;i++)cdf[i]/=total;
 function quantile(u){let lo=0,hi=steps;while(hi-lo>1){const mid=(lo+hi)>>1;if(cdf[mid]<u)lo=mid;else hi=mid;}const t=(u-cdf[lo])/(cdf[hi]-cdf[lo]||1);return radii[lo]+t*(radii[hi]-radii[lo]);}
 return {radii,cdf,total,maxP,quantile};
}
function halton(index,base){let fraction=1,value=0;while(index>0){fraction/=base;value+=fraction*(index%base);index=Math.floor(index/base);}return value;}
export function sampleOrbital(n,orbital,count=36000){
 const spec=ORBITALS[orbital];
 if(!spec)throw new RangeError(`未知轨道类型：${orbital}。`);
 const l=spec.l;
 assertQuantumNumbers(n,l);
 if(!Number.isInteger(count)||count<1)throw new RangeError(`采样点数必须是正整数（收到 ${count}）。`);
 const distribution=radialDistribution(n,l),positions=new Float32Array(count*3),signs=new Int8Array(count);
 const maxY2=(2*l+1)/(4*Math.PI);
 let found=0,index=1;
 while(found<count){
  const costheta=2*halton(index,3)-1,phi=2*Math.PI*halton(index,5),sintheta=Math.sqrt(1-costheta*costheta);
  const x=sintheta*Math.cos(phi),y=sintheta*Math.sin(phi),z=costheta,Y=harmonic(orbital,x,y,z);
  const accept=halton(index,7);const u=halton(index,2);index++;
  if(accept>Y*Y/maxY2)continue;
  const r=distribution.quantile(u);positions[3*found]=r*x;positions[3*found+1]=r*y;positions[3*found+2]=r*z;
  signs[found]=radial(n,l,r)*Y>=0?1:-1;found++;
 }
 return {positions,signs,distribution,radialNodes:n-l-1,angularNodes:l};
}
export function radialNodes(n,l){
 assertQuantumNumbers(n,l);
 const max=8*n*n,roots=[];let previous=laguerre(n-l-1,2*l+1,0),left=0;
 const add=root=>{if(!roots.length||root-roots.at(-1)>1e-7)roots.push(root);};
 for(let i=1;i<=4096;i++){
  const right=max*i/4096,value=laguerre(n-l-1,2*l+1,2*right/n);
  if(value===0)add(right);
  else if(previous*value<0){let a=left,b=right;for(let j=0;j<45;j++){const mid=(a+b)/2;if(laguerre(n-l-1,2*l+1,2*a/n)*laguerre(n-l-1,2*l+1,2*mid/n)<=0)b=mid;else a=mid;}add((a+b)/2);}
  previous=value;left=right;
 }
 return roots;
}
