export const CHARACTERIZATION_DEFAULTS=Object.freeze({lattice:'fcc',cells:5,a:.4,u:.012,q:27.2,r:.55});
export const Q_DOMAIN=Object.freeze([8,110]);
const LATTICE_TYPES=Object.freeze(['fcc','bcc']);
const CELLS_DOMAIN=Object.freeze([1,7]);
const cache=new Map(),shapeCache=new Map();
export const sinc=x=>Math.abs(x)<1e-4?1-x*x/6+x**4/120:Math.sin(x)/x;

const deepFreeze=value=>{
  if(value&&typeof value==='object'&&!Object.isFrozen(value)&&!ArrayBuffer.isView(value)){
    Object.freeze(value);
    for(const key of Object.keys(value))deepFreeze(value[key]);
  }
  return value;
};
const numeric=(name,value)=>{
  const x=typeof value==='number'?value:typeof value==='string'&&value.trim()!==''?Number(value):NaN;
  if(!Number.isFinite(x))throw new RangeError(`${name} 必须是有限数值（收到 ${String(value)}）。`);
  return x;
};
const requireLattice=lattice=>{
  if(!LATTICE_TYPES.includes(lattice))throw new RangeError(`未知晶格类型 ${String(lattice)}；仅支持 ${LATTICE_TYPES.join('/')}。`);
  return lattice;
};
const requireCells=cells=>{
  const value=numeric('cells',cells);
  if(!Number.isInteger(value)||value<CELLS_DOMAIN[0]||value>CELLS_DOMAIN[1])throw new RangeError(`晶胞边长数必须是 [${CELLS_DOMAIN[0]}, ${CELLS_DOMAIN[1]}] 内的整数（收到 ${String(cells)}）。`);
  return value;
};
const requireRange=(name,value,{min=-Infinity,max=Infinity,minExclusive=false}={})=>{
  const x=numeric(name,value);
  if(minExclusive?!(x>min):!(x>=min))throw new RangeError(`${name} 必须${minExclusive?'大于':'不小于'} ${min}（收到 ${x}）。`);
  if(!(x<=max))throw new RangeError(`${name} 必须不大于 ${max}（收到 ${x}）。`);
  return x;
};
function requireCluster(cluster){
  if(!cluster||!Array.isArray(cluster.shells)||!Array.isArray(cluster.points)||!(cluster.count>0))throw new RangeError('The finite cluster is empty or malformed.');
  return cluster;
}

export function finiteCluster(lattice='fcc',cells=5){
  const type=requireLattice(lattice),n=requireCells(cells),key=type+':'+n;
  if(cache.has(key))return cache.get(key);
  const basis=type==='fcc'?[[0,0,0],[1,1,0],[1,0,1],[0,1,1]]:[[0,0,0],[1,1,1]],points=[];
  for(let i=0;i<n;i++)for(let j=0;j<n;j++)for(let k=0;k<n;k++)for(const b of basis)points.push([2*i+b[0],2*j+b[1],2*k+b[2]]);
  const counts=new Map();
  for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
    const p=points[i],q=points[j],d2=(p[0]-q[0])**2+(p[1]-q[1])**2+(p[2]-q[2])**2;
    counts.set(d2,(counts.get(d2)||0)+1);
  }
  const shells=[...counts].sort((a,b)=>a[0]-b[0]).map(([d2,count])=>({d2,distanceInA:Math.sqrt(d2)/2,count}));
  if(!points.length||!shells.length)throw new RangeError('Finite cluster generation produced no atoms.');
  const result=deepFreeze({lattice:type,cells:n,count:points.length,points,shells,pairCount:points.length*(points.length-1)/2});
  cache.set(key,result);return result;
}

export function debyeIntensity(cluster,q,a=.4,u=0){
  requireCluster(cluster);
  const qq=requireRange('q',q,{min:0}),aa=requireRange('a',a,{min:0,minExclusive:true}),uu=requireRange('u',u,{min:0});
  let pair=0;
  for(const shell of cluster.shells)pair+=2*shell.count*sinc(qq*aa*shell.distanceInA)/cluster.count;
  const attenuation=Math.exp(-((qq*uu)**2)),ideal=1+pair;
  return {total:1+attenuation*pair,ideal,coherent:attenuation*ideal,diffuse:1-attenuation,attenuation};
}

// Returns 0 (a valid density value) for points outside the physical domain
// instead of propagating NaN.
export function radialPairDensity(r,R,u){
  if(![r,R,u].every(Number.isFinite)||!(r>0&&R>0&&u>0))return 0;
  const s=Math.SQRT2*u,delta=(r-R)/s;
  return r/R*Math.exp(-.5*delta*delta)*(-Math.expm1(-2*r*R/(s*s)))/(Math.sqrt(2*Math.PI)*s);
}
export function pairDensity(cluster,r,a,u){
  requireCluster(cluster);
  const rr=requireRange('r',r,{min:0}),aa=requireRange('a',a,{min:0,minExclusive:true}),uu=requireRange('u',u,{min:0});
  if(!(uu>0))return 0;
  let value=0;
  for(const s of cluster.shells){const R=aa*s.distanceInA;if(Math.abs(rr-R)<12*uu)value+=2*s.count/cluster.count*radialPairDensity(rr,R,uu);}
  return value;
}
function normals(count){let seed=734912;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed+.5)/4294967296;};const out=[];for(let i=0;i<count;i++){const rad=Math.sqrt(-2*Math.log(rand())),phi=2*Math.PI*rand();out.push(rad*Math.cos(phi));}return out;}
export function displacedPoints(cluster,a,u){
  requireCluster(cluster);
  const aa=requireRange('a',a,{min:0,minExclusive:true}),uu=requireRange('u',u,{min:0});
  const noise=normals(cluster.count*3),center=(2*cluster.cells-1)/4;
  return cluster.points.map((p,i)=>p.map((v,k)=>(v/2-center)*aa+uu*noise[3*i+k]));
}
export function computeCharacterization(input={}){
  const s={...CHARACTERIZATION_DEFAULTS,...(input||{})};
  const cluster=finiteCluster(s.lattice,s.cells);
  const a=requireRange('a',s.a,{min:0,minExclusive:true}),u=requireRange('u',s.u,{min:0});
  const q=requireRange('q',s.q,{min:0}),r=requireRange('r',s.r,{min:0});
  const shapeKey=[cluster.lattice,cluster.cells,a,u].join(':');
  let shape=shapeCache.get(shapeKey);
  if(!shape){
    const spectrum=Array.from({length:681},(_,i)=>{const qv=Q_DOMAIN[0]+i*(Q_DOMAIN[1]-Q_DOMAIN[0])/680;return {q:qv,...debyeIntensity(cluster,qv,a,u)};});
    const rMax=2.4,samples=new Set(Array.from({length:601},(_,i)=>i*rMax/600));
    if(u>0)for(const shell of cluster.shells)for(let j=-6;j<=6;j++){const rv=a*shell.distanceInA+j*u;if(rv>0&&rv<rMax)samples.add(rv);}
    const distribution=u>0?[...samples].sort((a2,b2)=>a2-b2).map(rv=>({r:rv,value:pairDensity(cluster,rv,a,u)})):[];
    shape=deepFreeze({cluster,a,u,extent:cluster.cells*a,count:cluster.count,points:displacedPoints(cluster,a,u),spectrum,distribution,rMax,nearest:a*cluster.shells[0].distanceInA,pairWeight:cluster.count-1});
    shapeCache.set(shapeKey,shape);if(shapeCache.size>8)shapeCache.delete(shapeCache.keys().next().value);
  }
  return {...shape,selected:debyeIntensity(cluster,q,a,u),selectedPair:pairDensity(cluster,r,a,u)};
}
