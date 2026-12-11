import * as THREE from 'three';
import { atomMaterial, bondMaterial, ATOM_STYLE } from '../../assets/atom-visuals.js';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { LatticeError, columnsToMatrix, inverse3, reduceLatticeBasis, latticePointsWithin } from './lattice-math.js';


export const toV3=a=>a.isVector3?a.clone():new THREE.Vector3(a[0],a[1],a[2]);
export const fromV3=v=>[v.x,v.y,v.z];

export function cellVolume(vecs){
  const [a,b,c]=vecs.map(toV3);return Math.abs(a.dot(b.clone().cross(c)));
}

export function metricTensor(vecs){
  const a=vecs.map(toV3);return a.map(x=>a.map(y=>x.dot(y)));
}

export function latticeParameters(vecs){
  const [a,b,c]=vecs.map(toV3);const angle=(u,w)=>Math.acos(THREE.MathUtils.clamp(u.dot(w)/(u.length()*w.length()),-1,1))*180/Math.PI;
  return {a:a.length(),b:b.length(),c:c.length(),alpha:angle(b,c),beta:angle(a,c),gamma:angle(a,b)};
}

export function reciprocalVectors(vecs){
  const [a1,a2,a3]=vecs.map(toV3);const V=a1.dot(a2.clone().cross(a3));
  if(Math.abs(V)<1e-10)throw new Error('Degenerate lattice vectors');
  const f=2*Math.PI/V;
  return [a2.clone().cross(a3).multiplyScalar(f),a3.clone().cross(a1).multiplyScalar(f),a1.clone().cross(a2).multiplyScalar(f)];
}

export function latticePoints(vecs,range=2){
  const [a,b,c]=vecs.map(toV3),pts=[];
  for(let i=-range;i<=range;i++)for(let j=-range;j<=range;j++)for(let k=-range;k<=range;k++)pts.push(a.clone().multiplyScalar(i).addScaledVector(b,j).addScaledVector(c,k));
  return pts;
}

export function structureAtoms(lattice,structure,basisOffsetCartesian,range=2){
  const [a,b,c]=lattice.primitive.map(toV3),atoms=[];
  for(let i=-range;i<=range;i++)for(let j=-range;j<=range;j++)for(let k=-range;k<=range;k++){
    const R=a.clone().multiplyScalar(i).addScaledVector(b,j).addScaledVector(c,k);
    for(const basis of structure.basis){
      const off=toV3(basisOffsetCartesian(structure,basis));atoms.push({position:R.clone().add(off),...basis});
    }
  }
  return atoms;
}

export function coordinationShell(atoms,preferredLabel=null){
  if(!Array.isArray(atoms)||atoms.length===0)return null;
  const size=Math.max(...atoms.map(a=>a.position.length()));
  if(!(size>0))return null;
  const zeroTol=size*1e-9;
  // The coordination centre must be an atom of the preferred species sitting
  // at the origin. If there is none we return null instead of silently
  // borrowing the shell of a different element.
  const centers=atoms.filter(a=>a.position.length()<=zeroTol&&(preferredLabel===null||a.label===preferredLabel));
  if(!centers.length)return null;
  const center=centers[0];
  const ds=atoms.filter(a=>a!==center).map(a=>({a,d:a.position.distanceTo(center.position)})).filter(x=>x.d>zeroTol).sort((x,y)=>x.d-y.d);
  if(!ds.length)return null;const d0=ds[0].d,tol=d0*2e-3;
  return {center,neighbors:ds.filter(x=>Math.abs(x.d-d0)<tol).map(x=>x.a),distance:d0};
}

// First coordination shell of a Bravais lattice. The search radius is bounded
// by the shortest reduced basis vector (a lattice vector), so the enumeration
// is complete for sheared bases where the old fixed [-range,range]^3 box
// missed neighbours such as (-10,1,0).
export function nearestShell(vecs,_legacyRange=2){
  const A=columnsToMatrix(vecs.map(toV3));
  const reduced=reduceLatticeBasis(A).matrix;
  const shortestColumn=Math.min(...[0,1,2].map(j=>Math.hypot(reduced[0][j],reduced[1][j],reduced[2][j])));
  if(!(shortestColumn>0))return [new THREE.Vector3()];
  const points=latticePointsWithin(reduced,shortestColumn*(1+2e-3)).filter(p=>p.length>0);
  if(!points.length)return [new THREE.Vector3()];
  const d0=Math.min(...points.map(p=>p.length));
  const tol=Math.max(d0*2e-3,d0*Number.EPSILON*64);
  const shell=points.filter(p=>Math.abs(p.length-d0)<tol)
    .sort((p,q)=>p.vector[0]-q.vector[0]||p.vector[1]-q.vector[1]||p.vector[2]-q.vector[2])
    .map(p=>new THREE.Vector3(p.vector[0],p.vector[1],p.vector[2]));
  return [new THREE.Vector3(),...shell];
}













const planeSlack=(plane,size)=>plane.c*1e-9+Number.EPSILON*64*plane.distance*size;

function solvePlanes(p,q,r){
  const N=[p.n.toArray(),q.n.toArray(),r.n.toArray()];
  let inverse;
  try{inverse=inverse3(N);}catch{return null;}
  const rhs=[p.c,q.c,r.c];
  return new THREE.Vector3(...inverse.map(row=>row.reduce((s,x,j)=>s+x*rhs[j],0)));
}

// Voronoi cell of a finite point cloud. Tolerances scale with the cloud size
// and with the quadratic constraint values instead of using an absolute
// epsilon that breaks under uniform scaling.
export function voronoiCell(points,maxPlanes=54){
  const all=points.map(toV3);
  const size=Math.max(...all.map(p=>p.length()));
  if(!(size>0))throw new RangeError('voronoiCell requires at least one non-zero site.');
  const raw=all.filter(p=>p.length()>size*1e-9).sort((p,q)=>p.lengthSq()-q.lengthSq());
  const planes=raw.slice(0,Math.min(raw.length,maxPlanes)).map(R=>{const c=R.lengthSq()/2;return {R:R.clone(),n:R.clone(),c,distance:R.length()};});
  const relax=plane=>plane.c*1e-7+Number.EPSILON*64*plane.distance*size;
  const verts=[],tolSq=(size*1e-7)**2;
  for(let i=0;i<planes.length;i++)for(let j=i+1;j<planes.length;j++)for(let k=j+1;k<planes.length;k++){
    const x=solvePlanes(planes[i],planes[j],planes[k]);
    if(!x)continue;
    if(planes.every(pl=>pl.n.dot(x)<=pl.c+relax(pl))&&!verts.some(v=>v.distanceToSquared(x)<tolSq))verts.push(x);
  }
  const active=planes.filter(pl=>verts.filter(v=>Math.abs(pl.n.dot(v)-pl.c)<=relax(pl)*8).length>=3).sort((a,b)=>a.distance-b.distance);
  return {vertices:verts,activePlanes:active,candidatePlanes:planes};
}

// Certified Wigner-Seitz cell of a Bravais lattice.
//
//  * The WS cell is contained in the slab cell S = {x: |x.a_i| <= |a_i|^2/2},
//    whose 8 vertices give a vertex radius R with |x| <= R for all x in WS.
//  * If |g| > 2R then x.g <= |x||g| < |g|^2/2 for every x in WS, so the
//    half-space of g cannot cut the cell. Enumerating all lattice vectors
//    with |g| <= 2R (via the inverse-basis bounds) is therefore exhaustive.
//  * Every remaining half-space is applied by incremental clipping with
//    scale-relative tolerances; nothing depends on a fixed neighbour range.
export function wignerSeitzData(vecs,_legacyNeighborRange=3,maxPlanes=256){
  const A=columnsToMatrix(vecs.map(toV3));
  const reduced=reduceLatticeBasis(A).matrix;
  const inverse=inverse3(reduced);
  const columns=[0,1,2].map(j=>new THREE.Vector3(reduced[0][j],reduced[1][j],reduced[2][j]));
  const dual=[0,1,2].map(i=>new THREE.Vector3(inverse[i][0],inverse[i][1],inverse[i][2]));
  const slabPlanes=[],slabVertices=[];
  for(const a of columns)for(const sign of [1,-1]){
    const n=a.clone().multiplyScalar(sign);
    slabPlanes.push({R:n.clone(),n,c:n.lengthSq()/2,distance:a.length()});
  }
  for(const signs of [[1,1,1],[1,1,-1],[1,-1,1],[1,-1,-1],[-1,1,1],[-1,1,-1],[-1,-1,1],[-1,-1,-1]]){
    const x=new THREE.Vector3();
    for(let i=0;i<3;i++)x.addScaledVector(dual[i],signs[i]*columns[i].lengthSq()/2);
    slabVertices.push(x);
  }
  const radius=Math.max(...slabVertices.map(v=>v.length()));
  if(!(radius>0))throw new LatticeError('degenerate','Wigner-Seitz cell has zero radius.');
  const cutoff=2*radius*(1+1e-9);
  const planes=[];
  for(const point of latticePointsWithin(reduced,cutoff)){
    const g=new THREE.Vector3(...point.vector);
    if(!(g.length()>0))continue;
    if(columns.some(a=>g.distanceTo(a)<=g.length()*1e-9||g.distanceTo(a.clone().negate())<=g.length()*1e-9))continue;
    planes.push({R:g.clone(),n:g,c:g.lengthSq()/2,distance:g.length()});
  }
  if(planes.length>maxPlanes)throw new LatticeError('plane-limit',`Wigner-Seitz construction needs ${planes.length} candidate planes (limit ${maxPlanes}); the basis is too skewed.`);
  planes.sort((p,q)=>p.distance-q.distance);
  const active=slabPlanes.slice();
  let vertices=slabVertices.slice();
  const vertexTolSq=(radius*1e-7)**2;
  for(const plane of planes){
    const eps=planeSlack(plane,radius);
    const inside=x=>plane.n.dot(x)<=plane.c+eps;
    if(vertices.every(inside))continue;
    const kept=vertices.filter(inside);
    const created=[];
    for(let i=0;i<active.length;i++)for(let j=i+1;j<active.length;j++){
      const x=solvePlanes(plane,active[i],active[j]);
      if(!x)continue;
      if(!inside(x))continue;
      if(!active.every(pl=>pl.n.dot(x)<=pl.c+planeSlack(pl,radius)))continue;
      if(created.some(y=>y.distanceToSquared(x)<vertexTolSq))continue;
      created.push(x);
    }
    const merged=[];
    for(const x of [...kept,...created])if(!merged.some(y=>y.distanceToSquared(x)<vertexTolSq))merged.push(x);
    vertices=merged;
    active.push(plane);
  }
  const activePlanes=active.filter(pl=>vertices.filter(v=>Math.abs(pl.n.dot(v)-pl.c)<=planeSlack(pl,radius)*8).length>=3).sort((a,b)=>a.distance-b.distance);
  return {
    vertices,activePlanes,candidatePlanes:planes,
    certified:true,radius,cutoff,
    theorem:'WS ⊂ slab cell with vertex radius R; half-spaces with |g| > 2R are redundant.'
  };
}


export function makeCellMesh(vertices,color=0x8fa2ad,{opacity=.045,radius=0}={}){
  if(vertices.length<4)return new THREE.Group();
  const geom=new ConvexGeometry(vertices);
  const depthMat=new THREE.MeshBasicMaterial({side:THREE.FrontSide,colorWrite:false,depthWrite:true,depthTest:true});
  const depthMesh=new THREE.Mesh(geom,depthMat);depthMesh.renderOrder=0;
  const mat=new THREE.MeshStandardMaterial({color,transparent:true,opacity,side:THREE.FrontSide,depthWrite:false,depthTest:true,roughness:.78,metalness:0,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
  const mesh=new THREE.Mesh(geom,mat);mesh.renderOrder=1;
  const edges=makeSegments(edgesToSegments(geom),color,{opacity:.78,radius});edges.traverse(o=>{o.renderOrder=2});
  const group=new THREE.Group();group.add(depthMesh,mesh,edges);return group;
}












export function makeSegments(points,color=0xffffff,{opacity=.78,radius=0,depthTest=true,depthWrite=opacity>=.8,renderOrder=0}={}){
  const group=new THREE.Group(),count=Math.floor(points.length/2);
  if(!count)return group;
  let r=radius;
  if(!(r>0)){let sum=0;for(let i=0;i<count;i++)sum+=points[2*i].distanceTo(points[2*i+1]);r=sum/count*.045;}
  const geom=new THREE.CylinderGeometry(r,r,1,10,1,false);
  const mat=bondMaterial({color,transparent:opacity<1,opacity,depthTest,depthWrite});
  const inst=new THREE.InstancedMesh(geom,mat,count);inst.renderOrder=renderOrder;
  const up=new THREE.Vector3(0,1,0),m=new THREE.Matrix4(),q=new THREE.Quaternion(),scale=new THREE.Vector3(),mid=new THREE.Vector3(),dir=new THREE.Vector3();
  for(let i=0;i<count;i++){
    const a=points[2*i],b=points[2*i+1];
    dir.subVectors(b,a);const len=dir.length();
    if(len<1e-9){q.identity();scale.set(0,0,0);mid.copy(a);}
    else{q.setFromUnitVectors(up,dir.clone().normalize());scale.set(1,len,1);mid.addVectors(a,b).multiplyScalar(.5);}
    m.compose(mid,q,scale);inst.setMatrixAt(i,m);
  }
  inst.instanceMatrix.needsUpdate=true;group.add(inst);return group;
}

function edgesToSegments(geom){
  const edge=new THREE.EdgesGeometry(geom),pos=edge.getAttribute('position'),pts=[];
  for(let i=0;i<pos.count;i++)pts.push(new THREE.Vector3().fromBufferAttribute(pos,i));
  edge.dispose();return pts;
}

export function makeCellEdges(vecs,color=0xffffff,{opacity=.78,radius=0}={}){
  const [a,b,c]=vecs.map(toV3),pts=[];
  for(let i=0;i<2;i++)for(let j=0;j<2;j++)for(let k=0;k<2;k++)pts.push(a.clone().multiplyScalar(i).addScaledVector(b,j).addScaledVector(c,k));
  const idx=(i,j,k)=>i*4+j*2+k,pairs=[];
  for(let i=0;i<2;i++)for(let j=0;j<2;j++)for(let k=0;k<2;k++){
    if(i===0)pairs.push([idx(0,j,k),idx(1,j,k)]);if(j===0)pairs.push([idx(i,0,k),idx(i,1,k)]);if(k===0)pairs.push([idx(i,j,0),idx(i,j,1)]);
  }
  return makeSegments(pairs.flatMap(([u,w])=>[pts[u],pts[w]]),color,{opacity,radius});
}




export function makeArrow(origin,vec,color,{radius,headScale=.14,headWidthScale=.065}={}){
  if(!(radius>0))throw new Error('makeArrow: radius 必须是正数');
  const dir=vec.clone(),len=dir.length();if(len<1e-8)return new THREE.Group();
  dir.normalize();
  
  const headLength=len*headScale,headWidth=len*headWidthScale;
  const group=new THREE.Group();
  
  group.add(makeSegments([origin.clone(),origin.clone().addScaledVector(dir,Math.max(1e-9,len-headLength))],color,{opacity:1,radius}));
  
  
  const cone=new THREE.Mesh(
    new THREE.ConeGeometry(headWidth,headLength,20,1),
    new THREE.MeshStandardMaterial({color,roughness:.55,metalness:0})
  );
  cone.position.copy(origin).addScaledVector(dir,len);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir);
  group.add(cone);
  return group;
}

export function makePointCloud(points,color=0xc3c8cc,{radius=.055,opacity=1,shape='sphere',depthTest=true,depthWrite=opacity>=.8,renderOrder=0,emissiveIntensity=0}={}){
  const group=new THREE.Group();if(!points.length)return group;
  const geom=shape==='cube'?new THREE.BoxGeometry(radius*1.4,radius*1.4,radius*1.4):new THREE.SphereGeometry(radius,24,18);
  const mat=atomMaterial({color,emissive:color,emissiveIntensity,transparent:opacity<1,opacity,depthTest,depthWrite});
  const inst=new THREE.InstancedMesh(geom,mat,points.length),m=new THREE.Matrix4();inst.renderOrder=renderOrder;points.forEach((p,i)=>{m.makeTranslation(p.x,p.y,p.z);inst.setMatrixAt(i,m)});inst.instanceMatrix.needsUpdate=true;group.add(inst);return group;
}

export function makeAtoms(atoms,{radius=.09,opacity=1}={}){
  const group=new THREE.Group(),byColor=new Map();for(const atom of atoms){if(!byColor.has(atom.color))byColor.set(atom.color,[]);byColor.get(atom.color).push(atom)}
  for(const [color,list] of byColor){
    const geom=new THREE.SphereGeometry(radius,...ATOM_STYLE.sphereSegments),mat=atomMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity>.65});
    const inst=new THREE.InstancedMesh(geom,mat,list.length),m=new THREE.Matrix4();list.forEach((a,i)=>{m.makeTranslation(...a.position.toArray());inst.setMatrixAt(i,m)});inst.instanceMatrix.needsUpdate=true;group.add(inst)
  }return group;
}


export function makeCoordinationBonds(shell,color=0x8fa6b2,{centerRadius=.105,bondRadius=0,opacity=.58}={}){
  const g=new THREE.Group();if(!shell)return g;const pts=[];for(const n of shell.neighbors)pts.push(shell.center.position,n.position);g.add(makeSegments(pts,color,{opacity,radius:bondRadius}));
  return g;
}

export function millerPlanePolygon(convVecs,h,k,l,level=0){
  if(h===0&&k===0&&l===0)return [];
  const corners=[];for(const x of [0,1])for(const y of [0,1])for(const z of [0,1])corners.push([x,y,z]);
  const edges=[];for(let i=0;i<corners.length;i++)for(let j=i+1;j<corners.length;j++){const diff=corners[i].reduce((s,x,d)=>s+(Math.abs(x-corners[j][d])>1e-9?1:0),0);if(diff===1)edges.push([corners[i],corners[j]])}
  const f=p=>h*p[0]+k*p[1]+l*p[2]-level,verts=[];
  for(const [p,q] of edges){const fp=f(p),fq=f(q);if(Math.abs(fp)<1e-9)verts.push(p);if(fp*fq<0){const t=fp/(fp-fq);verts.push(p.map((x,d)=>x+t*(q[d]-x)))}}
  const unique=[];for(const p of verts)if(!unique.some(q=>p.reduce((s,x,d)=>s+(x-q[d])**2,0)<1e-12))unique.push(p);if(unique.length<3)return [];
  const [A,B,C]=convVecs.map(toV3),cart=unique.map(p=>A.clone().multiplyScalar(p[0]).addScaledVector(B,p[1]).addScaledVector(C,p[2]));const center=cart.reduce((s,p)=>s.add(p),new THREE.Vector3()).multiplyScalar(1/cart.length);
  const [b1,b2,b3]=reciprocalVectors(convVecs),normal=b1.multiplyScalar(h).addScaledVector(b2,k).addScaledVector(b3,l).normalize(),u=cart[0].clone().sub(center).normalize(),vv=normal.clone().cross(u).normalize();
  cart.sort((p,q)=>Math.atan2(p.clone().sub(center).dot(vv),p.clone().sub(center).dot(u))-Math.atan2(q.clone().sub(center).dot(vv),q.clone().sub(center).dot(u)));return cart;
}

export function planeThroughCellCenter(convVecs,normal){
  const n=normal.clone().normalize();if(n.lengthSq()<1e-12)return [];
  const [A,B,C]=convVecs.map(toV3),center=A.clone().add(B).add(C).multiplyScalar(.5);
  const corners=[];for(const x of [0,1])for(const y of [0,1])for(const z of [0,1])corners.push({f:[x,y,z],r:A.clone().multiplyScalar(x).addScaledVector(B,y).addScaledVector(C,z)});
  const edges=[];for(let i=0;i<corners.length;i++)for(let j=i+1;j<corners.length;j++){const diff=corners[i].f.reduce((sum,x,d)=>sum+(Math.abs(x-corners[j].f[d])>1e-9?1:0),0);if(diff===1)edges.push([corners[i].r,corners[j].r])}
  const verts=[],f=r=>n.dot(r.clone().sub(center));
  for(const [p,q] of edges){const fp=f(p),fq=f(q);if(Math.abs(fp)<1e-9)verts.push(p.clone());if(fp*fq<0){const t=fp/(fp-fq);verts.push(p.clone().lerp(q,t))}}
  const unique=[];for(const r of verts)if(!unique.some(q=>q.distanceToSquared(r)<1e-12))unique.push(r);if(unique.length<3)return [];
  const c=unique.reduce((sum,r)=>sum.add(r),new THREE.Vector3()).multiplyScalar(1/unique.length),u=unique[0].clone().sub(c).normalize(),v=n.clone().cross(u).normalize();
  unique.sort((p,q)=>Math.atan2(p.clone().sub(c).dot(v),p.clone().sub(c).dot(u))-Math.atan2(q.clone().sub(c).dot(v),q.clone().sub(c).dot(u)));return unique;
}

export function makePlaneMesh(points,color=0xf59e0b,{opacity=.18,outlineOpacity=1,outlineRadius=0}={}){
  if(points.length<3)return new THREE.Group();const pos=[];for(let i=1;i<points.length-1;i++)pos.push(...points[0].toArray(),...points[i].toArray(),...points[i+1].toArray());
  const geom=new THREE.BufferGeometry();geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geom.computeVertexNormals();const mesh=new THREE.Mesh(geom,new THREE.MeshStandardMaterial({color,transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false,depthTest:true,roughness:.72,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}));
  
  
  const pairs=[];for(let i=0;i<points.length;i++)pairs.push(points[i],points[(i+1)%points.length]);
  const outline=makeSegments(pairs,color,{opacity:outlineOpacity,radius:outlineRadius}),g=new THREE.Group();g.add(mesh,outline);return g;
}

export function makeSymmetryPlane(normal,color=0x34d399,{size=2.5,opacity=.035}={}){
  const n=toV3(normal).normalize(),mesh=new THREE.Mesh(new THREE.PlaneGeometry(size,size),new THREE.MeshBasicMaterial({color,transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false}));mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),n);return mesh;
}

export function makeTextSprite(text,{fontSize=52,textColor='#e9ebe8',strokeColor='rgba(17,19,21,.96)',scale=.32,alwaysOnTop=false}={}){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.minFilter=THREE.LinearFilter;
  const material=new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:!alwaysOnTop,depthWrite:false});
  const sprite=new THREE.Sprite(material);sprite.userData.texture=texture;
  const family=getComputedStyle(document.body).fontFamily||'system-ui, sans-serif',font=`700 ${fontSize}px ${family}`;
  ctx.font=font;
  const w=Math.max(1,Math.ceil(ctx.measureText(text).width+24)),h=Math.ceil(fontSize*1.5);
  canvas.width=w;canvas.height=h;
  ctx.font=font;ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=8;ctx.strokeStyle=strokeColor;ctx.strokeText(text,w/2,h/2);ctx.fillStyle=textColor;ctx.fillText(text,w/2,h/2);
  texture.needsUpdate=true;
  sprite.scale.set(scale*w/h,scale,1);
  return sprite;
}
