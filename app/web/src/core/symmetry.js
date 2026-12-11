import { det3, inverse3, reduceLatticeBasis } from './lattice-math.js';

export const SYMMETRY_OPERATIONS={
  identity:{name:'恒等 E',symbol:'E',kind:'identity',matrix:[[1,0,0],[0,1,0],[0,0,1]],latex:'I'},
  inversion:{name:'反演 i',symbol:'i',kind:'inversion',matrix:[[-1,0,0],[0,-1,0],[0,0,-1]],latex:'-I'},
  mirrorXY:{name:'镜面 m_xy',symbol:'m_{xy}',kind:'mirror',normal:[0,0,1],matrix:[[1,0,0],[0,1,0],[0,0,-1]]},
  mirrorXZ:{name:'镜面 m_xz',symbol:'m_{xz}',kind:'mirror',normal:[0,1,0],matrix:[[1,0,0],[0,-1,0],[0,0,1]]},
  mirrorYZ:{name:'镜面 m_yz',symbol:'m_{yz}',kind:'mirror',normal:[1,0,0],matrix:[[-1,0,0],[0,1,0],[0,0,1]]},
  c2x:{name:'二重旋转 C₂x',symbol:'C_{2x}',kind:'rotation',axis:[1,0,0],angle:Math.PI,matrix:[[1,0,0],[0,-1,0],[0,0,-1]]},
  c2y:{name:'二重旋转 C₂y',symbol:'C_{2y}',kind:'rotation',axis:[0,1,0],angle:Math.PI,matrix:[[-1,0,0],[0,1,0],[0,0,-1]]},
  c2z:{name:'二重旋转 C₂z',symbol:'C_{2z}',kind:'rotation',axis:[0,0,1],angle:Math.PI,matrix:[[-1,0,0],[0,-1,0],[0,0,1]]},
  c3z:{name:'三重旋转 C₃z',symbol:'C_{3z}',kind:'rotation',axis:[0,0,1],angle:2*Math.PI/3,matrix:[[-.5,-Math.sqrt(3)/2,0],[Math.sqrt(3)/2,-.5,0],[0,0,1]]},
  c4z:{name:'四重旋转 C₄z',symbol:'C_{4z}',kind:'rotation',axis:[0,0,1],angle:Math.PI/2,matrix:[[0,-1,0],[1,0,0],[0,0,1]]},
  c6z:{name:'六重旋转 C₆z',symbol:'C_{6z}',kind:'rotation',axis:[0,0,1],angle:Math.PI/3,matrix:[[.5,-Math.sqrt(3)/2,0],[Math.sqrt(3)/2,.5,0],[0,0,1]]},
  c3_111:{name:'三重旋转 C₃[111]',symbol:'C_{3,[111]}',kind:'rotation',axis:[1,1,1],angle:2*Math.PI/3,matrix:[[0,0,1],[1,0,0],[0,1,0]]}
};

export const POINT_GROUP_TABLE=[
  ['三斜','1','C_1'],['三斜','-1','C_i'],
  ['单斜','2','C_2'],['单斜','m','C_s'],['单斜','2/m','C_{2h}'],
  ['正交','222','D_2'],['正交','mm2','C_{2v}'],['正交','mmm','D_{2h}'],
  ['四方','4','C_4'],['四方','-4','S_4'],['四方','4/m','C_{4h}'],['四方','422','D_4'],['四方','4mm','C_{4v}'],['四方','-42m','D_{2d}'],['四方','4/mmm','D_{4h}'],
  ['三方','3','C_3'],['三方','-3','S_6\\;(C_{3i})'],['三方','32','D_3'],['三方','3m','C_{3v}'],['三方','-3m','D_{3d}'],
  ['六方','6','C_6'],['六方','-6','C_{3h}'],['六方','6/m','C_{6h}'],['六方','622','D_6'],['六方','6mm','C_{6v}'],['六方','-6m2','D_{3h}'],['六方','6/mmm','D_{6h}'],
  ['立方','23','T'],['立方','m-3','T_h'],['立方','432','O'],['立方','-43m','T_d'],['立方','m-3m','O_h']
];

export function applyMatrix(M,p){return M.map(row=>row[0]*p[0]+row[1]*p[1]+row[2]*p[2]);}

const POINT_GROUP_VERSION='basis-invariant-v2';
const POINT_GROUP_CACHE_LIMIT=64;
const pointGroupCache=new Map();
const matT=A=>A[0].map((_,j)=>A.map(r=>r[j]));
const matMul=(A,B)=>A.map(r=>B[0].map((_,j)=>r.reduce((s,x,k)=>s+x*B[k][j],0)));
const basisMatrix=vecs=>[[vecs[0][0],vecs[1][0],vecs[2][0]],[vecs[0][1],vecs[1][1],vecs[2][1]],[vecs[0][2],vecs[1][2],vecs[2][2]]];
const matrixClose=(A,B,tol)=>A.every((r,i)=>r.every((x,j)=>Math.abs(x-B[i][j])<tol));
const squaredNorm=(G,v)=>G[0][0]*v[0]*v[0]+G[1][1]*v[1]*v[1]+G[2][2]*v[2]*v[2]
  +2*(G[0][1]*v[0]*v[1]+G[0][2]*v[0]*v[2]+G[1][2]*v[1]*v[2]);

function normalizedMetricKey(g){
  const scale=Math.max(...g.flat().map(Math.abs))||1;
  return g.map(row=>row.map(x=>+(x/scale).toFixed(12)));
}

// Integer coefficient vectors v with v^T G v = target within the metric
// tolerance, searched in an expanding box until the candidate set is stable.
// This certifies completeness for the reduced basis instead of assuming a
// fixed [-1,1]^9 window.
function vectorsOfSquaredNorm(G,target,tolEff){
  const collect=bound=>{
    const out=[];
    for(let i=-bound;i<=bound;i++)for(let j=-bound;j<=bound;j++)for(let k=-bound;k<=bound;k++){
      if(i===0&&j===0&&k===0)continue;
      if(Math.abs(squaredNorm(G,[i,j,k])-target)<=tolEff)out.push([i,j,k]);
    }
    return out;
  };
  let bound=2,previous=collect(bound);
  for(;;){
    const nextBound=bound*2,next=collect(nextBound);
    if(next.length===previous.length)return next;
    if(nextBound>=64)throw new RangeError('Point-group enumeration could not be certified for this lattice basis.');
    previous=next;bound=nextBound;
  }
}

function frozenOperation(operation){
  return Object.freeze({M:Object.freeze(operation.M.map(row=>Object.freeze(row))),W:Object.freeze(operation.W.map(row=>Object.freeze(row))),det:operation.det});
}

// Lattice point group P(L)={W in O(3): W L = L}. Integer matrices are
// enumerated in a reduced basis (A_r = A U, M = U M_r U^{-1}), so the result
// is invariant under unimodular basis changes, and the cache key contains the
// scale-normalized metric, the tolerance and the algorithm version.
export function latticePointGroup(primitive,tol=2e-7){
  if(!Number.isFinite(tol)||tol<=0)throw new RangeError('latticePointGroup requires a finite positive tolerance.');
  const A=basisMatrix(primitive),Ai=inverse3(A),g=matMul(matT(A),A);
  const metricScale=Math.max(...g.flat().map(Math.abs));
  const tolEff=Math.max(tol,Number.EPSILON*64)*metricScale;
  const key=POINT_GROUP_VERSION+'|'+tol+'|'+JSON.stringify(normalizedMetricKey(g));
  let cached=pointGroupCache.get(key);
  if(!cached){
    const reduction=reduceLatticeBasis(A),U=reduction.U,Uinv=inverse3(U);
    const gr=matMul(matMul(matT(U),g),U);
    const columns=[0,1,2].map(j=>vectorsOfSquaredNorm(gr,gr[j][j],tolEff));
    const operations=[];
    const seen=new Set();
    for(const c0 of columns[0])for(const c1 of columns[1])for(const c2 of columns[2]){
      const Mr=[[c0[0],c1[0],c2[0]],[c0[1],c1[1],c2[1]],[c0[2],c1[2],c2[2]]];
      const d=det3(Mr);
      if(Math.abs(Math.abs(d)-1)>1e-9)continue;
      if(!matrixClose(matMul(matMul(matT(Mr),gr),Mr),gr,tolEff))continue;
      const Mfull=matMul(matMul(U,Mr),Uinv);
      const M=Mfull.map(row=>row.map(Math.round));
      if(!Mfull.every((row,i)=>row.every((x,j)=>Math.abs(x-M[i][j])<1e-6)))continue;
      if(Math.abs(Math.abs(det3(M))-1)>1e-9)continue;
      if(!matrixClose(matMul(matMul(matT(M),g),M),g,tolEff))continue;
      const signature=JSON.stringify(M);
      if(seen.has(signature))continue;
      seen.add(signature);
      const W=matMul(matMul(A,M),Ai);
      operations.push(frozenOperation({M,W,det:det3(M)>0?1:-1}));
    }
    operations.sort((a,b)=>b.det-a.det||JSON.stringify(a.M).localeCompare(JSON.stringify(b.M)));
    cached=Object.freeze({
      operations:Object.freeze(operations),
      order:operations.length,
      proper:operations.filter(o=>o.det>0).length,
      improper:operations.filter(o=>o.det<0).length
    });
    if(pointGroupCache.size>=POINT_GROUP_CACHE_LIMIT)pointGroupCache.delete(pointGroupCache.keys().next().value);
    pointGroupCache.set(key,cached);
  }
  return {...cached,metric:g};
}

export function orbitOfFractionalPoint(primitive,fractional=[0.173,0.287,0.361],tol=1e-8){
  const group=latticePointGroup(primitive),A=basisMatrix(primitive),pts=[];
  for(const op of group.operations){
    const x=op.M.map(r=>r.reduce((s,v,j)=>s+v*fractional[j],0));
    const p=A.map(r=>r.reduce((s,v,j)=>s+v*x[j],0));
    if(!pts.some(q=>q.reduce((s,v,j)=>s+(v-p[j])**2,0)<tol**2))pts.push(p);
  }
  return {points:pts,group};
}

export function littleGroupAtK(primitive,q,tol=1e-8){
  const group=latticePointGroup(primitive),operations=[];
  for(const op of group.operations){
    const MinvT=matT(inverse3(op.M));
    const qp=MinvT.map(r=>r.reduce((sum,x,j)=>sum+x*q[j],0));
    const delta=qp.map((x,j)=>x-q[j]);
    if(delta.every(x=>Math.abs(x-Math.round(x))<tol))operations.push(op);
  }
  return {operations,order:operations.length};
}
