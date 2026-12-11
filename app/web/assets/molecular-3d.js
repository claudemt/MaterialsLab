
import * as THREE from 'three';
import {ArcballControls} from './arcball-controls.js';
import {createMolecularPlayback, isIdentityOperation} from './molecular-playback.js';
import {ATOM_STYLE, ELEMENT_COLORS, atomDisplayRadius, atomMaterial, bondMaterial, addStudioLights, configureScientificRenderer} from './atom-visuals.js';


const host=document.getElementById('mol-webgl');
const fallback=document.getElementById('mol-stage');
let renderer,scene,camera,perspectiveCamera,orthoCamera,orthographic=false,controls,meshGroup,molecule=null,selection={tracked:0,target:0,bond:0,hydrogen:true,labels:false,op:0};
let atomMeshes=[],bondMeshes=[],raf=0,previousPointer=null,activePointers=new Map(),gestureDragged=false,initialized=false,animation=null,ghost=null,guide=null,displayKey=null,fitPending=false;
let studioSuspended=false;
const playback=createMolecularPlayback({invalidate:scheduleRender,onChange:state=>{
 if(!initialized)return;
 window.__molPlayback=state;window.dispatchEvent(new CustomEvent('ms:mol-playback',{detail:state}));
}});
const C=ELEMENT_COLORS;
const vec=p=>new THREE.Vector3(...p);
let bondScale=1.4,measuredAspect=0;
const elementScale=el=>el==='H'?.64:el==='S'||el==='I'||el==='Xe'?1.12:1;
const atomR=el=>atomDisplayRadius(bondScale,{elementScale:elementScale(el)});
function dispose(obj){obj.traverse(child=>{if(child.geometry)child.geometry.dispose();if(child.material){const mats=Array.isArray(child.material)?child.material:[child.material];mats.forEach(x=>{if(x.map)x.map.dispose();x.dispose();});}});}
function createCylinder(a,b,r,mat,metadata){const d=new THREE.Vector3().subVectors(b,a),geo=new THREE.CylinderGeometry(r,r,d.length(),10),mesh=new THREE.Mesh(geo,mat);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());mesh.userData=metadata;return mesh;}
const VDW={H:1.20,C:1.70,O:1.52,N:1.55,F:1.47,Cl:1.75,Br:1.85,I:1.98,S:1.80,P:1.80,Fe:1.80,B:1.92,Xe:2.16};
function build(){
 if(!initialized||!molecule)return;
 stopAction();
 if(meshGroup){scene.remove(meshGroup);dispose(meshGroup);}meshGroup=new THREE.Group();scene.add(meshGroup);atomMeshes=[];bondMeshes=[];
 const atoms=molecule.atoms,positions=atoms.map(a=>vec(a.p));
 const lengths=molecule.bonds.map(([a,b])=>positions[a].distanceTo(positions[b])).filter(d=>d>1e-6).sort((a,b)=>a-b);
 bondScale=lengths.length?lengths[Math.floor(lengths.length/2)]:1.4;
 if(selection.style!=='spacefill')molecule.bonds.forEach(([a,b],i)=>{
   if(!selection.hydrogen&&(atoms[a].el==='H'||atoms[b].el==='H'))return;
   const order=molecule.bondOrders?.[i]??1,kind=molecule.bondKinds?.[i];
   const v=positions[a],w=positions[b],t=w.clone().sub(v).normalize();
   const ref=Math.abs(t.z)<.87?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0);
   const n=new THREE.Vector3().crossVectors(t,ref).normalize();
   const offsets=kind==='haptic'?[0]:order>2.6?[-.12,0,.12]:order>1.7?[-.087,.087]:[0];
   const materialForBond=(hex)=>bondMaterial({color:hex,transparent:kind==='haptic',opacity:kind==='haptic'?.54:1});
   const selected=selection.bondFocused&&i===selection.bond;
   
   
   
   const ca=selected?'#f5bb6b':(C[atoms[a].el]||'#a2b2c0');
   const cb=selected?'#f5bb6b':(C[atoms[b].el]||'#a2b2c0');
   const pieces=kind==='haptic'?7:1;
   offsets.forEach(off=>{
     const u=v.clone().addScaledVector(n,off),z=w.clone().addScaledVector(n,off);
     for(let k=0;k<pieces;k++){
       const lo=kind==='haptic'?(k+.08)/pieces:0,hi=kind==='haptic'?(k+.65)/pieces:1;
       for(const [f1,f2,color] of [[lo,Math.min(hi,.5),ca],[Math.max(lo,.5),hi,cb]]){
         if(f2<=f1)continue;
         const p=u.clone().lerp(z,f1),q=u.clone().lerp(z,f2);
         const segment=createCylinder(p,q,kind==='haptic'?atomR('C')*.08:atomR('C')*ATOM_STYLE.bondRatio,materialForBond(color),{bond:i});
         segment.userData.baseColor=color;meshGroup.add(segment);bondMeshes.push(segment);
       }
     }
   });
   if(!kind&&order>1.05&&order<1.8){
     const shift=n.clone().multiplyScalar(.13);
     for(let k=0;k<6;k++){
       const p=v.clone().lerp(w,(k+.12)/6).add(shift),q=v.clone().lerp(w,(k+.60)/6).add(shift);
       const piece=createCylinder(p,q,.026,materialForBond(selected?'#f5bb6b':'#a6b5c4'),{bond:i});
       piece.userData.baseColor='#a6b5c4';meshGroup.add(piece);bondMeshes.push(piece);
     }
   }
 });
 atoms.forEach((atom,i)=>{
   if(!selection.hydrogen&&atom.el==='H')return;
   const material=atomMaterial({color:C[atom.el]||'#9fb1bd'});
   const atomRadius=selection.style==='spacefill'?(VDW[atom.el]||1.65):atomR(atom.el);
   const mesh=new THREE.Mesh(new THREE.SphereGeometry(atomRadius,...ATOM_STYLE.sphereSegments),material);
   mesh.position.copy(positions[i]);mesh.userData={atom:i};meshGroup.add(mesh);atomMeshes.push(mesh);
   if(selection.labels && (atoms.length<90||atom.el!=='H')){
     const label=document.createElement('canvas');label.width=96;label.height=56;
     const ctx=label.getContext('2d');ctx.fillStyle='#e8f1fa';ctx.font='bold 33px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.strokeStyle='#253340';ctx.lineWidth=4;
     const name=String(i+1);ctx.strokeText(name,48,28);ctx.fillText(name,48,28);
     const tex=new THREE.CanvasTexture(label),spr=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:false}));
     spr.position.copy(positions[i]).add(new THREE.Vector3(.26,.27,.32));spr.scale.set(.62,.38,1);spr.renderOrder=11;meshGroup.add(spr);
   }
 });
 const centroid=new THREE.Box3().setFromPoints(positions).getCenter(new THREE.Vector3());
 const radius=Math.max(1,...positions.map(p=>p.distanceTo(centroid)));
 controls.minDistance=Math.max(.8,radius*.85);controls.maxDistance=Math.max(25,radius*8);
 updateAtomSelection();
 refresh();
}
function updateAtomSelection(){
 for(const mesh of atomMeshes){
  const selected=mesh.userData.atom===selection.tracked;
  mesh.material.emissive?.set(selected?'#a85e18':'#000000');
  mesh.material.emissiveIntensity=selected ? .65 : 0;
  mesh.userData.selected=selected;
 }
}


function planeNormal(pts,center){
 const c=Array.from({length:3},()=>[0,0,0]);
 for(const p of pts){const r=[p.x-center.x,p.y-center.y,p.z-center.z];for(let i=0;i<3;i++)for(let j=0;j<3;j++)c[i][j]+=r[i]*r[j]/pts.length;}
 const v=[[1,0,0],[0,1,0],[0,0,1]];
 for(let k=0;k<28;k++){
  let a=0,b=1;for(const [i,j] of [[0,1],[0,2],[1,2]])if(Math.abs(c[i][j])>Math.abs(c[a][b])){a=i;b=j;}
  if(Math.abs(c[a][b])<1e-12)break;
  const angle=.5*Math.atan2(2*c[a][b],c[b][b]-c[a][a]);
  const sn=Math.sin(angle),cs=Math.cos(angle);
  
  const R=[[1,0,0],[0,1,0],[0,0,1]];R[a][a]=cs;R[a][b]=sn;R[b][a]=-sn;R[b][b]=cs;
  const prod=Array.from({length:3},(_,i)=>Array.from({length:3},(_,j)=>R.reduce((t,row,k)=>t+row[i]*c[k][j],0)));
  const next=Array.from({length:3},(_,i)=>Array.from({length:3},(_,j)=>prod[i].reduce((t,x,k)=>t+x*R[k][j],0)));
  const vv=Array.from({length:3},(_,i)=>Array.from({length:3},(_,j)=>v[i].reduce((t,x,k)=>t+x*R[k][j],0)));
  for(let i=0;i<3;i++){for(let j=0;j<3;j++){c[i][j]=next[i][j];v[i][j]=vv[i][j];}}
 }
 const diag=[c[0][0],c[1][1],c[2][2]];let min=diag.indexOf(Math.min(...diag));
 const normal=new THREE.Vector3(v[0][min],v[1][min],v[2][min]).normalize();
 return {normal,variance:Math.max(0,diag[min]),spread:Math.max(...diag)};
}
function fitView({preserveDirection=false,preserveTarget=false}={}){
 if(!molecule||!initialized)return;
 
 
 updateCameraBounds();
 const pts=molecule.atoms.map(a=>vec(a.p));
 const center=preserveTarget?controls.target.clone():new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3());
 const radius=Math.max(1,...pts.map(p=>p.distanceTo(center)));
 const plane=pts.length>=3?planeNormal(pts,center):null;
 
 
 const flat=!!plane&&plane.variance<.08*.08&&plane.spread>.05;
 const direction=preserveDirection?camera.position.clone().sub(controls.target).normalize():flat?plane.normal.clone():new THREE.Vector3(1.15,-.9,1.35).normalize();
 if(!preserveDirection&&flat&&direction.z<0)direction.negate();
 
 
 const up=preserveDirection?camera.up.clone():new THREE.Vector3(0,1,0);
 if(Math.abs(direction.dot(up))>.98)up.set(0,0,1);
 if(Math.abs(direction.dot(up))>.98)up.set(1,0,0);
 const box=new THREE.Box3().setFromPoints(pts);
 const atomPad=Math.max(...molecule.atoms.map(a=>selection.style==='spacefill'?(VDW[a.el]||1.65):atomR(a.el)));
 box.expandByScalar(atomPad);
 const vFov=THREE.MathUtils.degToRad(perspectiveCamera.fov);
 const tanY=Math.tan(vFov/2),tanX=tanY*Math.max(.25,perspectiveCamera.aspect);
 
 
 const zAxis=direction.clone().negate();
 const xAxis=new THREE.Vector3().crossVectors(up,zAxis).normalize();
 const yAxis=new THREE.Vector3().crossVectors(zAxis,xAxis).normalize();
 const corner=new THREE.Vector3();
 let distance=0;
 for(let i=0;i<8;i++){
  corner.set(i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z).sub(center);
  const depth=corner.dot(zAxis);
  distance=Math.max(distance,Math.abs(corner.dot(xAxis))/tanX-depth,Math.abs(corner.dot(yAxis))/tanY-depth);
 }
 distance=Math.max(1.25,distance*1.07);
 for(const cam of [perspectiveCamera,orthoCamera]){
  cam.position.copy(center).addScaledVector(direction,distance);cam.up.copy(up);cam.lookAt(center);
  cam.near=.03;cam.far=Math.max(150,distance*18);cam.updateProjectionMatrix();
 }
 const halfHeight=distance*Math.tan(vFov/2);
 orthoCamera.top=halfHeight;orthoCamera.bottom=-halfHeight;orthoCamera.right=halfHeight*perspectiveCamera.aspect;orthoCamera.left=-orthoCamera.right;
 perspectiveCamera.zoom=1;orthoCamera.zoom=1;orthoCamera.updateProjectionMatrix();
 controls.target.copy(center);
 controls.minDistance=Math.max(.45,radius*.3);
 controls.maxDistance=Math.max(70,radius*24);
 controls.update();refresh();
 
 
 const stageBox=host.getBoundingClientRect();fitPending=!(stageBox.width>2&&stageBox.height>2);
}
function updateCameraBounds(){
 if(!initialized)return;
 const box=host.getBoundingClientRect(),w=Math.max(1,box.width),h=Math.max(1,box.height);
 if(measuredAspect&&(box.width<2||box.height<2))return;
 const compensation=measuredAspect?Math.min(1,measuredAspect)/Math.min(1,w/h):1;
 if(Number.isFinite(compensation)&&compensation!==1){
  for(const cam of [perspectiveCamera,orthoCamera])cam.position.sub(controls.target).multiplyScalar(compensation).add(controls.target);
  orthoCamera.top*=compensation;orthoCamera.bottom*=compensation;
 }
 if(box.width>2&&box.height>2)measuredAspect=w/h;
 perspectiveCamera.aspect=w/h;perspectiveCamera.updateProjectionMatrix();
 const halfHeight=Math.max(.001,(orthoCamera.top-orthoCamera.bottom)/2);
 orthoCamera.left=-halfHeight*w/h;orthoCamera.right=halfHeight*w/h;orthoCamera.updateProjectionMatrix();
 renderer.setPixelRatio(Math.max(.75,Math.min(window.devicePixelRatio||1,2,Math.sqrt(4500000/(w*h)))));
 renderer.setSize(w,h,false);
}
function switchProjection(){
 if(!initialized)return;
 const old=camera,target=controls.target.clone(),distance=old.position.distanceTo(target);
 const tanY=Math.tan(THREE.MathUtils.degToRad(perspectiveCamera.fov)/2);
 const visibleHeight=old.isOrthographicCamera?(old.top-old.bottom)/old.zoom:2*distance*tanY/old.zoom;
 orthographic=!orthographic;camera=orthographic?orthoCamera:perspectiveCamera;
 const direction=old.position.clone().sub(target).normalize();
 camera.position.copy(target).addScaledVector(direction,orthographic?distance:visibleHeight/(2*tanY));
 camera.quaternion.copy(old.quaternion);camera.up.copy(old.up);camera.zoom=1;
 if(orthographic){camera.top=visibleHeight/2;camera.bottom=-visibleHeight/2;camera.right=visibleHeight*perspectiveCamera.aspect/2;camera.left=-camera.right;}
 camera.updateProjectionMatrix();controls.object=camera;controls.target.copy(target);controls.update();updateCameraBounds();
 const b=document.getElementById('mol-projection');
 b.textContent=orthographic?'正交':'透视';b.title=orthographic?'切换透视投影':'切换正交投影';b.setAttribute('aria-pressed',String(orthographic));
 refresh();
}

function releaseHelper(obj){if(obj){scene.remove(obj);dispose(obj);}}
function stopAction(){
 animation=null;playback.cancel();
 if(meshGroup){meshGroup.matrixAutoUpdate=true;meshGroup.matrix.identity();meshGroup.quaternion.identity();meshGroup.scale.set(1,1,1);meshGroup.updateMatrix();}
 if(ghost){scene.remove(ghost);ghost.traverse(o=>{if((o.isMesh||o.isSprite)&&o.material)o.material.dispose();});ghost=null;}
 releaseHelper(guide);guide=null;
}
function actionAxis(Q,eig){
 const rows=Q.map((row,i)=>row.map((x,j)=>x-(i===j?eig:0)));
 const v=[[0,1],[0,2],[1,2]].map(([a,b])=>new THREE.Vector3(...rows[a]).cross(new THREE.Vector3(...rows[b]))).sort((a,b)=>b.lengthSq()-a.lengthSq())[0];
 return v.lengthSq()>1e-10?v.normalize():null;
}
function startAction(Q){
 if(!initialized||!molecule||!meshGroup||!Array.isArray(Q)||Q.length!==3||!Q.every(row=>Array.isArray(row)&&row.length===3&&row.every(Number.isFinite)))return;
 stopAction();
 if(isIdentityOperation(Q))return;
 const det=Q[0][0]*(Q[1][1]*Q[2][2]-Q[1][2]*Q[2][1])-Q[0][1]*(Q[1][0]*Q[2][2]-Q[1][2]*Q[2][0])+Q[0][2]*(Q[1][0]*Q[2][1]-Q[1][1]*Q[2][0]);
 const proper=det>0;
 const matrix=new THREE.Matrix4().set(Q[0][0],Q[0][1],Q[0][2],0,Q[1][0],Q[1][1],Q[1][2],0,Q[2][0],Q[2][1],Q[2][2],0,0,0,0,1);
 const positions=molecule.atoms.map(a=>vec(a.p));
 const radius=Math.max(1,...positions.map(p=>p.length()));
 const centroid=new THREE.Box3().setFromPoints(positions).getCenter(new THREE.Vector3());
 const radiusFromCenter=Math.max(1,...positions.map(p=>p.distanceTo(centroid)));
 
 if(proper){ghost=meshGroup.clone(true);
 ghost.traverse(obj=>{
  if(!obj.isMesh&&!obj.isSprite)return;
  obj.material=obj.material.clone();
  obj.material.transparent=true;obj.material.opacity=.12;obj.material.depthWrite=false;
 });
 scene.add(ghost);}
 guide=new THREE.Group();scene.add(guide);
 const tr=Q[0][0]+Q[1][1]+Q[2][2];
 const inversion=!proper&&Math.abs(tr+3)<1e-5;
 const mirror=!proper&&Math.abs(tr-1)<1e-5;
 const axis=actionAxis(Q,proper?1:-1);
 
 const stationary=proper&&positions.every(p=>p.distanceTo(p.clone().applyMatrix4(matrix))<1e-5);
 let directionArrow=null,directionVector=null;
 if(stationary&&axis){
  const basis=Math.abs(axis.z)<.8?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0);
  directionVector=new THREE.Vector3().crossVectors(axis,basis).normalize();
  directionArrow=new THREE.ArrowHelper(directionVector,centroid,radiusFromCenter*.72,'#c18d53',radiusFromCenter*.13,radiusFromCenter*.075);
  guide.add(directionArrow);
 }
 if(mirror&&axis){
  const size=radiusFromCenter*1.9;
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(size,size),new THREE.MeshBasicMaterial({color:'#5daada',transparent:true,opacity:.17,depthWrite:false,side:THREE.DoubleSide}));
  plane.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),axis);plane.position.copy(centroid);guide.add(plane);
  const edge=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(size,size)),new THREE.LineBasicMaterial({color:'#8fd0f2',transparent:true,opacity:.42,depthWrite:false}));
  edge.quaternion.copy(plane.quaternion);edge.position.copy(centroid);guide.add(edge);
 }else if(inversion){
  
  const marker=new THREE.Mesh(new THREE.SphereGeometry(.1,16,12),new THREE.MeshBasicMaterial({color:'#c58b46',transparent:true,opacity:.9,depthTest:false}));
  marker.position.copy(centroid);marker.renderOrder=30;guide.add(marker);
 }else if(axis){
  const geom=new THREE.BufferGeometry().setFromPoints([centroid.clone().addScaledVector(axis,-radiusFromCenter*1.3),centroid.clone().addScaledVector(axis,radiusFromCenter*1.3)]);
  const axisLine=new THREE.Line(geom,new THREE.LineDashedMaterial({color:'#ba894f',transparent:true,opacity:.7,dashSize:.28,gapSize:.16}));
  axisLine.computeLineDistances();guide.add(axisLine);
 }
 const targetQuat=proper?new THREE.Quaternion().setFromRotationMatrix(matrix):null;
 let tracker=null,trackerStart=null,arcGeometry=null;
 if(proper&&targetQuat&&!stationary){
  const turnAxis=actionAxis(Q,1)||new THREE.Vector3(0,1,0);
  const trackedIndex=positions.findIndex((p,i)=>(!Number.isInteger(selection.tracked)||i===selection.tracked)&&
    (selection.hydrogen||molecule.atoms[i].el!=='H')&&p.distanceTo(p.clone().applyQuaternion(targetQuat))>1e-4);
  const ti=trackedIndex;
  if(ti>=0){
   trackerStart=positions[ti].clone();
   tracker=new THREE.Mesh(new THREE.SphereGeometry(Math.max(.052,radius*.032),18,12),
     new THREE.MeshBasicMaterial({color:'#f2c574',depthTest:false,depthWrite:false}));
   tracker.renderOrder=32;guide.add(tracker);
   
   
   const points=[];
   for(let i=0;i<=52;i++){
    const q=new THREE.Quaternion().slerp(targetQuat,i/52);
    points.push(trackerStart.clone().applyQuaternion(q));
   }
   arcGeometry=new THREE.BufferGeometry().setFromPoints(points);
   arcGeometry.setDrawRange(0,2);
   const arc=new THREE.Line(arcGeometry,new THREE.LineBasicMaterial({color:'#d9a45d',transparent:true,opacity:.52,depthTest:false}));
   arc.renderOrder=31;guide.add(arc);
  }
 }
 
 
 
 const tracks=[],carriers=[];
 if(!proper){
  const transform=v=>new THREE.Vector3(
   Q[0][0]*v.x+Q[0][1]*v.y+Q[0][2]*v.z,
   Q[1][0]*v.x+Q[1][1]*v.y+Q[1][2]*v.z,
   Q[2][0]*v.x+Q[2][1]*v.y+Q[2][2]*v.z);
  const used=new Set();
  const candidates=positions.map((p,i)=>({i,j:molecule.operations[selection.op]?.mapping[i]??i,
    length:p.distanceTo(transform(p))}))
   .filter(c=>(selection.hydrogen||molecule.atoms[c.i].el!=='H')&&c.length>1e-5)
   .sort((a,b)=>Number(b.i===selection.tracked)-Number(a.i===selection.tracked)||Number(molecule.atoms[a.i].el==='H')-Number(molecule.atoms[b.i].el==='H')||b.length-a.length);
  for(const c of candidates){
   if(used.has(c.i)||used.has(c.j))continue;
   used.add(c.i);used.add(c.j);
   const a=positions[c.i],b=transform(a),delta=b.clone().sub(a);
   if(delta.length()<1e-5)continue;
   const ref=Math.abs(delta.clone().normalize().z)<.87?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0);
   const normal=delta.clone().cross(ref).normalize();
   const control=a.clone().add(b).multiplyScalar(.5).addScaledVector(normal,Math.min(.35*radius,.2*delta.length()));
   const curve=new THREE.QuadraticBezierCurve3(a,control,b);
   const points=curve.getPoints(40);
   const geometry=new THREE.BufferGeometry().setFromPoints(points);geometry.setDrawRange(0,2);
   const line=new THREE.Line(geometry,new THREE.LineBasicMaterial({color:'#c18d53',transparent:true,opacity:.88,depthTest:true}));
   guide.add(line);tracks.push({geometry,pointCount:points.length});
   const carrier=new THREE.Mesh(new THREE.SphereGeometry(Math.max(.042,radius*.026),16,12),
     new THREE.MeshBasicMaterial({color:'#e8bd7e',depthTest:false,depthWrite:false}));
   carrier.renderOrder=33;carrier.position.copy(a);guide.add(carrier);carriers.push({carrier,curve});
   if(tracks.length===5)break;
  }
  
  
  
  if(!tracks.length){
   const n=axis?.clone()??new THREE.Vector3(0,0,1);
   const ref=Math.abs(n.x)<.9?new THREE.Vector3(1,0,0):new THREE.Vector3(0,1,0);
   const u=new THREE.Vector3().crossVectors(n,ref).normalize();
   const a=centroid.clone().addScaledVector(u,radiusFromCenter*.92).addScaledVector(n,radiusFromCenter*.55);
   const b=transform(a);
   const curve=new THREE.LineCurve3(a,b);
   const geometry=new THREE.BufferGeometry().setFromPoints([a,b]);geometry.setDrawRange(0,2);
   const line=new THREE.Line(geometry,new THREE.LineDashedMaterial({color:'#d9a45d',transparent:true,opacity:.85,dashSize:.14,gapSize:.09,depthTest:false}));
   line.computeLineDistances();line.renderOrder=29;guide.add(line);tracks.push({geometry,pointCount:2});
   for(const p of [a,b]){
    const marker=new THREE.Mesh(new THREE.SphereGeometry(Math.max(.05,radiusFromCenter*.032),16,12),
      new THREE.MeshBasicMaterial({color:'#a8d8f2',transparent:true,opacity:.55,depthTest:false}));
    marker.position.copy(p);marker.renderOrder=30;guide.add(marker);
   }
   const carrier=new THREE.Mesh(new THREE.SphereGeometry(Math.max(.058,radiusFromCenter*.038),16,12),
     new THREE.MeshBasicMaterial({color:'#f4cd8b',depthTest:false,depthWrite:false}));
   carrier.renderOrder=33;carrier.position.copy(a);guide.add(carrier);carriers.push({carrier,curve});
  }
 }
 guide.traverse(o=>{if(o.material){o.material.transparent=true;o.userData.initialOpacity=o.material.opacity;}});
 animation={Q,proper,target:targetQuat,tracks,directionArrow,directionVector,tracker,trackerStart,arcGeometry,carriers};
 playback.start();
 
 if(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)playback.seek(1);
}
function refresh(time=performance.now()){if(!initialized)return;
 if(animation&&meshGroup){
  const fraction=playback.step(time);
  const ease=fraction*fraction*(3-2*fraction);
  if(animation.proper){
   meshGroup.matrixAutoUpdate=true;
   meshGroup.quaternion.identity().slerp(animation.target,ease);
   if(animation.directionArrow){
    const rotated=animation.directionVector.clone().applyQuaternion(meshGroup.quaternion);
    animation.directionArrow.setDirection(rotated);
   }
   if(animation.tracker) animation.tracker.position.copy(animation.trackerStart).applyQuaternion(meshGroup.quaternion);
   if(animation.arcGeometry){
    const n=Math.max(2,Math.ceil(ease*52)+1);
    animation.arcGeometry.setDrawRange(0,Math.min(53,n));
   }
  }else{
   for(const track of animation.tracks){
    const n=Math.max(2,Math.min(track.pointCount,Math.ceil(ease*(track.pointCount-1))+1));
    track.geometry.setDrawRange(0,n);
   }
   for(const item of animation.carriers) item.carrier.position.copy(item.curve.getPoint(ease));
  }
 }
 controls.update();renderer.render(scene,camera);
 host.dataset.camera=JSON.stringify({projection:orthographic?'orthographic':'perspective',position:camera.position.toArray(),target:controls.target.toArray(),up:camera.up.toArray(),quaternion:camera.quaternion.toArray(),zoom:camera.zoom,frustumHeight:orthoCamera.top-orthoCamera.bottom});
 host.dataset.metrics=JSON.stringify({drawCalls:renderer.info.render.calls,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,atoms:atomMeshes.length,bonds:bondMeshes.length});
}

function scheduleRender(){
 if(!initialized||raf||document.hidden||studioSuspended)return;
 raf=requestAnimationFrame(time=>{
  raf=0;
  if(!initialized||document.hidden||studioSuspended)return;
  refresh(time);
  if(playback.active)scheduleRender();
 });
}
function loop(){scheduleRender();}
function resize(){if(!initialized)return;updateCameraBounds();refresh();
 if(fitPending){const box=host.getBoundingClientRect();if(box.width>2&&box.height>2)fitView();}}
function zoom(factor){if(!initialized||!molecule)return;
 if(orthographic){camera.zoom=THREE.MathUtils.clamp(camera.zoom/factor,.25,9);camera.updateProjectionMatrix();}
 else{const distance=camera.position.distanceTo(controls.target);const next=THREE.MathUtils.clamp(distance*factor,controls.minDistance,controls.maxDistance);camera.position.sub(controls.target).normalize().multiplyScalar(next).add(controls.target);}
 controls.update();refresh();}
function setViewState(state){
 if(!initialized||!state)return false;
 if(['perspective','orthographic'].includes(state.projection)&&(state.projection==='orthographic')!==orthographic)switchProjection();
 for(const [value,target] of [[state.position,camera.position],[state.target,controls.target],[state.up,camera.up]]){
  if(Array.isArray(value)&&value.length===3&&value.every(Number.isFinite))target.fromArray(value);
 }
 if(Number.isFinite(state.zoom)&&state.zoom>0)camera.zoom=state.zoom;
 if(orthographic&&Number.isFinite(state.frustumHeight)&&state.frustumHeight>0){orthoCamera.top=state.frustumHeight/2;orthoCamera.bottom=-state.frustumHeight/2;}
 camera.lookAt(controls.target);controls.update();updateCameraBounds();refresh();return true;
}
function update(event){
 const d=event.detail;if(!d?.molecule)return;
 const next=d.selection||selection;
 const changed=molecule?.id!==d.molecule.id;
 
 
 const key=[d.molecule.id,Number(next.hydrogen),Number(next.labels),next.style||'ball-stick'].join('|');
 const structuralChange=displayKey!==key;
 const styleChanged=(selection.style||'ball-stick')!==(next.style||'ball-stick');
 const bondChange=selection.bond!==next.bond||selection.bondFocused!==next.bondFocused;
 const trackChange=selection.tracked!==next.tracked;
 const opChange=changed||selection.op!==next.op;
 const previousAction=trackChange&&!opChange&&animation?{Q:animation.Q,state:playback.state}:null;
 if(opChange)stopAction();
 molecule=d.molecule;selection=next;
 if(structuralChange){displayKey=key;build();if(changed)fitView();else if(styleChanged)fitView({preserveDirection:true,preserveTarget:true});}
 else{
  if(bondChange)
  for(const bond of bondMeshes){
   const selected=selection.bondFocused&&bond.userData.bond===selection.bond;
   bond.material.color.set(selected?'#f5bb6b':bond.userData.baseColor);
  }
  if(trackChange){
   updateAtomSelection();
   if(previousAction){startAction(previousAction.Q);playback.seek(previousAction.state.progress);if(previousAction.state.playing)playback.toggle();}
  }
  refresh();
 }
}
function init(){try{
 scene=new THREE.Scene();scene.background=null;
 perspectiveCamera=new THREE.PerspectiveCamera(39,1,.05,300);orthoCamera=new THREE.OrthographicCamera(-1,1,1,-1,.05,300);camera=perspectiveCamera;
 renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));configureScientificRenderer(renderer);
 host.appendChild(renderer.domElement);
 addStudioLights(scene);
 controls=new ArcballControls(camera,renderer.domElement);controls.enableDamping=false;controls.rotateSpeed=1.12;controls.zoomSpeed=1;controls.panSpeed=1;
 controls.screenSpacePanning=true;controls.enablePan=true;controls.enableZoom=true;
 controls.addEventListener('change',scheduleRender);
 renderer.domElement.style.touchAction='none';
 renderer.domElement.style.pointerEvents='auto';
 document.addEventListener('visibilitychange',syncSuspension);
 window.addEventListener('ml:pause',()=>{studioSuspended=true;syncSuspension();});
 window.addEventListener('ml:resume',()=>{studioSuspended=false;syncSuspension();resize();});
 window.addEventListener('pagehide',()=>{studioSuspended=true;syncSuspension();});
 window.addEventListener('pageshow',()=>{studioSuspended=false;syncSuspension();});
 controls.touches.ONE=THREE.TOUCH.ROTATE;controls.touches.TWO=THREE.TOUCH.DOLLY_PAN;
 renderer.domElement.setAttribute('aria-label','三维分子模型；拖动旋转，滚轮缩放，右键平移，点击原子或化学键选择');
 renderer.domElement.tabIndex=0;controls.listenToKeyEvents(renderer.domElement);
 renderer.domElement.addEventListener('pointerdown',e=>{
  activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(activePointers.size===1){gestureDragged=false;previousPointer=e.button===0?{x:e.clientX,y:e.clientY}:null;}
  else{gestureDragged=true;previousPointer=null;}
 });
 renderer.domElement.addEventListener('pointermove',e=>{
  const origin=activePointers.get(e.pointerId);
  if(origin&&Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>5)gestureDragged=true;
 });
 renderer.domElement.addEventListener('pointerup',e=>{
  const multiple=activePointers.size>1,grab=previousPointer;
  activePointers.delete(e.pointerId);previousPointer=null;
  if(!grab||multiple||gestureDragged)return;
  const bounds=renderer.domElement.getBoundingClientRect();
  const ndc=new THREE.Vector2((e.clientX-bounds.left)/bounds.width*2-1,-(e.clientY-bounds.top)/bounds.height*2+1);
  const raycaster=new THREE.Raycaster();raycaster.setFromCamera(ndc,camera);
  const atoms=raycaster.intersectObjects(atomMeshes,false),bonds=raycaster.intersectObjects(bondMeshes,false);
  const hits=atoms.length&&(!bonds.length||atoms[0].distance<=bonds[0].distance+.25)?atoms:bonds;
  if(hits.length){const hit=hits[0].object.userData;
   if(Number.isInteger(hit.atom))window.dispatchEvent(new CustomEvent('ms:mol-pick',{detail:{atom:hit.atom}}));
   else if(Number.isInteger(hit.bond))window.dispatchEvent(new CustomEvent('ms:mol-pick',{detail:{bond:hit.bond}}));
  }
 });
 renderer.domElement.addEventListener('dblclick',e=>{e.preventDefault();fitView();});
 renderer.domElement.addEventListener('pointercancel',e=>{activePointers.delete(e.pointerId);previousPointer=null;gestureDragged=true;});
 renderer.domElement.addEventListener('webglcontextlost',e=>{
  e.preventDefault();stopAction();cancelAnimationFrame(raf);raf=0;initialized=false;
  activePointers.clear();previousPointer=null;animation=null;
  host.classList.remove('ready');host.closest('.mol-stage-section')?.classList.remove('mol-webgl-ready');
  fallback.classList.remove('mol-fallback-hidden');
  document.getElementById('mol-projection').hidden=true;
  window.__molNoGpu=true;
  console.warn('WebGL 上下文丢失，已切换至可操作的 SVG 分子视图');
 });
 const ro=new ResizeObserver(resize);ro.observe(host);
 const projectionButton=document.getElementById('mol-projection');projectionButton.textContent='透视';projectionButton.title='切换正交投影';projectionButton.hidden=false;projectionButton.addEventListener('click',switchProjection);
 initialized=true;window.__molNoGpu=false;window.dispatchEvent(new Event('ms:mol-renderer-ready'));host.classList.add('ready');fallback.classList.add('mol-fallback-hidden');host.closest('.mol-stage-section')?.classList.add('mol-webgl-ready');
 
 
 const latest=window.__molLatest;if(latest)update({detail:latest});
 resize();loop();window.Mol3D={ready:true,reset:fitView,zoom,update,switchProjection,getActionState,setState:setViewState,getState:()=>({projection:orthographic?'orthographic':'perspective',position:camera.position.toArray(),target:controls.target.toArray(),up:camera.up.toArray(),quaternion:camera.quaternion.toArray(),zoom:camera.zoom,frustumHeight:orthoCamera.top-orthoCamera.bottom}),getMetrics:()=>({drawCalls:renderer.info.render.calls,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,atoms:atomMeshes.length,bonds:bondMeshes.length})};
 }catch(err){console.warn('WebGL 不可用：保留 SVG 交互后备视图',err);host.classList.add('unavailable');document.getElementById('mol-projection').hidden=true;window.__molNoGpu=true;window.dispatchEvent(new Event('ms:mol-renderer-ready'));}
}
function syncSuspension(){
 playback.suspend(studioSuspended||document.hidden);
 if(studioSuspended||document.hidden){cancelAnimationFrame(raf);raf=0;}else scheduleRender();
}
function getActionState(){
 meshGroup?.updateMatrixWorld(true);
 return {...playback.state,renderer:'webgl',operation:selection.op,tracked:selection.tracked,Q:animation?.Q??null,
  atomPositions:atomMeshes.map(mesh=>({index:mesh.userData.atom,selected:mesh.userData.selected,emissive:mesh.material.emissive?.getHex(),radius:mesh.geometry.parameters.radius,p:mesh.getWorldPosition(new THREE.Vector3()).toArray()})),
  markerPositions:animation?[...(animation.tracker?[animation.tracker.position.toArray()]:[]),...animation.carriers.map(item=>item.carrier.position.toArray()),...(animation.directionArrow?[animation.directionArrow.quaternion.toArray()]:[])]:[]};
}
window.addEventListener('ms:mol-interrupt',()=>{if(initialized)stopAction();});
window.addEventListener('ms:mol-control',e=>{
 if(!initialized)return;
 if(e.detail?.action==='toggle')playback.toggle();
 if(e.detail?.action==='seek')playback.seek(Number(e.detail.value));
 if(e.detail?.action==='repeat')playback.setRepeat(e.detail.value);
});
window.addEventListener('ms:mol-play',e=>{
 const Q=e.detail?.Q;if(Array.isArray(Q)&&Q.length===3)startAction(Q);
});
window.addEventListener('ms:mol-state',update);
window.addEventListener('ms:mol-view',e=>{if(!initialized)return;if(e.detail?.reset)fitView();else if(e.detail?.zoom)zoom(e.detail.zoom)});
window.addEventListener('ms:mol-pick',e=>{ });
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
