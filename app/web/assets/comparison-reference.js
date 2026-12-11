
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';

export function cellReferencePoints(lattice,{min=0,max=1,scale=1}={}){
  const center=(min+max)/2;
  return Array.from({length:8},(_,mask)=>{
    const point=new THREE.Vector3();
    lattice.forEach((axis,i)=>point.addScaledVector(new THREE.Vector3(...axis),((mask>>i)&1?max:min)-center));
    return point.multiplyScalar(scale).toArray();
  });
}

export function addComparisonReference(parent,reference){
  if(!reference?.points?.length)return null;
  const points=reference.points.map(point=>new THREE.Vector3(...point));
  let geometry;
  if(reference.kind==='cell'){
    const vertices=[];
    for(let mask=0;mask<8;mask++)for(let axis=0;axis<3;axis++)if(!(mask&(1<<axis)))vertices.push(points[mask],points[mask|(1<<axis)]);
    geometry=new THREE.BufferGeometry().setFromPoints(vertices);
  }else{
    if(points.length<4)return null;
    try{const hull=new ConvexGeometry(points);geometry=new THREE.EdgesGeometry(hull,2);hull.dispose();}catch{return null;}
  }
  const bounds=new THREE.Box3().setFromPoints(points),size=bounds.getSize(new THREE.Vector3()).length();
  const guide=new THREE.LineSegments(geometry,new THREE.LineDashedMaterial({color:'#e6c99b',transparent:true,opacity:.65,depthWrite:false,depthTest:false,dashSize:size*.025,gapSize:size*.018}));
  guide.name='parameter-reference';guide.userData={kind:'parameter-reference',referenceA:reference.a};
  guide.computeLineDistances();guide.renderOrder=8;parent.add(guide);
  return bounds;
}

export function readComparisonReference(value){
  if(!value||!Number.isFinite(value.a)||value.a<.2||value.a>.9||!['cell','hull'].includes(value.kind)||!Array.isArray(value.points))return null;
  if(value.points.length<(value.kind==='cell'?8:4)||value.points.length>128||value.kind==='cell'&&value.points.length!==8)return null;
  if(value.points.some(point=>!Array.isArray(point)||point.length!==3||!point.every(Number.isFinite)))return null;
  return {a:value.a,kind:value.kind,points:value.points.map(point=>point.slice())};
}

// Reference comparison must cover the whole crystallographic state, not just a:
// the same a with a different structure, c/a or internal coordinate u is a
// different lattice and must not be drawn as a comparable outline.
const REFERENCE_FIELDS=['a','cOverA','u'];
const nearlyEqual=(x,y,tolerance=1e-9)=>Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<=tolerance*Math.max(1,Math.abs(x),Math.abs(y));
export function referenceMatches(state,reference){
  if(!reference||!state)return false;
  if(reference.structure!==undefined&&state.structure!==undefined&&reference.structure!==state.structure)return false;
  return REFERENCE_FIELDS.every(key=>nearlyEqual(state[key],reference[key]));
}
export function deriveComparisonReference(previous,next,reference){
  if(reference&&reference.structure!==undefined&&reference.structure!==next.structure)return null;
  if(reference)return referenceMatches(next,reference)?null:reference;
  if(previous.structure!==next.structure)return null;
  const changed=REFERENCE_FIELDS.some(key=>!nearlyEqual(previous[key],next[key]));
  return changed?{structure:previous.structure,a:previous.a,cOverA:previous.cOverA,u:previous.u}:null;
}

export function referenceLegend(a,metadata={}){
  const detail=[metadata.structure&&`结构 ${metadata.structure}`,Number.isFinite(metadata.cOverA)&&`c/a ${Number(metadata.cOverA.toPrecision(3))}`,Number.isFinite(metadata.u)&&`u ${Number(metadata.u.toPrecision(3))}`].filter(Boolean).join(' · ');
  return `<span title="初始晶格轮廓 · a₀ = ${Number(a.toPrecision(5))} nm${detail?' · '+detail:''}"><svg aria-hidden="true" width="18" height="12" viewBox="0 0 18 12" style="vertical-align:middle"><path d="M0 6H18" stroke="#e6c99b" stroke-width="1.5" stroke-dasharray="4 3"/></svg> a₀</span>`;
}
