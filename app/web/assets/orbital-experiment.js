import * as THREE from 'three';
import {createSceneRuntime,disposeObject} from './scene-runtime.js';
import {ORBITALS,sampleOrbital,wavefunction,radialProbability,radialNodes} from './orbital-core.mjs';
import {createCanvasView,axes,curve,point,bindPointer,palette} from './scientific-canvas.js';

const $=s=>document.querySelector(s),state={n:2,orbital:'pz',Z:1,plane:'xz',offset:0,probe:[0,0,2],aux:'slice'},lifecycle=new AbortController();
const runtime=createSceneRuntime($('#orbital-webgl'),{direction:[3.2,5,2.7],label:'氢原子概率云；拖动旋转，滚轮缩放，右键平移'});
const cloudRoot=new THREE.Group(),guides=new THREE.Group();runtime.scene.add(cloudRoot,guides);
const positive=new THREE.Color(palette.positive),negative=new THREE.Color(palette.negative);
const spriteCanvas=document.createElement('canvas');spriteCanvas.width=spriteCanvas.height=48;
const spriteContext=spriteCanvas.getContext('2d'),gradient=spriteContext.createRadialGradient(24,24,0,24,24,24);
gradient.addColorStop(0,'rgba(255,255,255,1)');gradient.addColorStop(.25,'rgba(255,255,255,.8)');gradient.addColorStop(.7,'rgba(255,255,255,.15)');gradient.addColorStop(1,'rgba(255,255,255,0)');spriteContext.fillStyle=gradient;spriteContext.fillRect(0,0,48,48);
const sprite=new THREE.CanvasTexture(spriteCanvas);let sample,cloud,extent=12,radialMap,sliceBox,drawRevision=0,rasterSignature='',disposed=false;
const probe=new THREE.Mesh(new THREE.SphereGeometry(1,20,16),new THREE.MeshBasicMaterial({color:palette.yellow}));guides.add(probe);
const shell=new THREE.Group();guides.add(shell);
for(let normal=0;normal<3;normal++){const vertices=[];for(let i=0;i<128;i++){const p=[0,0,0],angle=2*Math.PI*i/128;p[(normal+1)%3]=Math.cos(angle);p[(normal+2)%3]=Math.sin(angle);vertices.push(new THREE.Vector3(...p));}shell.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(vertices),new THREE.LineBasicMaterial({color:palette.yellow,transparent:true,opacity:.4,depthWrite:false})));}
const plane=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:0x7db8c4,transparent:true,opacity:.055,side:THREE.DoubleSide,depthWrite:false}));guides.add(plane);
const axisGroup=new THREE.Group();guides.add(axisGroup);
const sliceImage=document.createElement('canvas');sliceImage.width=sliceImage.height=160;const sliceContext=sliceImage.getContext('2d');
const sliceView=createCanvasView($('#orbital-slice'),drawSlice),radialView=createCanvasView($('#orbital-radial'),drawRadial);
function makeCloud(){
 if(cloud){cloud.geometry.dispose();cloud.material.dispose();cloudRoot.remove(cloud);}
 sample=sampleOrbital(state.n,state.orbital);extent=sample.distribution.quantile(.995)*1.08;
 const colors=new Float32Array(sample.signs.length*3);for(let i=0;i<sample.signs.length;i++)(sample.signs[i]>0?positive:negative).toArray(colors,i*3);
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(sample.positions,3));geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
 cloud=new THREE.Points(geometry,new THREE.PointsMaterial({size:extent*.012,map:sprite,vertexColors:true,transparent:true,opacity:.36,depthWrite:false,sizeAttenuation:true}));cloudRoot.add(cloud);
 for(const child of [...axisGroup.children])disposeObject(child);
 const end=extent*.55;
 for(let d=0;d<3;d++){
  const a=[0,0,0],b=[0,0,0];a[d]=-end;b[d]=end;const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...a),new THREE.Vector3(...b)]),new THREE.LineBasicMaterial({color:0x728d9d,transparent:true,opacity:.35}));axisGroup.add(line);
  const labelCanvas=document.createElement('canvas');labelCanvas.width=labelCanvas.height=64;const c=labelCanvas.getContext('2d');c.font='42px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillStyle=['#ef9b83','#80d6dc','#d2ddeb'][d];c.fillText('xyz'[d],32,31);
  const label=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(labelCanvas),transparent:true,depthWrite:false,depthTest:false}));label.position.set(...b).multiplyScalar(1.1);label.scale.setScalar(extent*.045);axisGroup.add(label);
 }
 const slice=$('#slice-offset');slice.min=String(-extent);slice.max=String(extent);slice.step='any';slice.value=0;state.offset=0;
 const direction={px:[1,0,0],py:[0,1,0],dxy:[1,1,0],dyz:[0,1,1],dxz:[1,0,1],dx2y2:[1,0,0]}[state.orbital]||[0,0,1],length=Math.hypot(...direction);
 state.probe=direction.map(v=>v/length*sample.distribution.quantile(.5)/state.Z);
 runtime.fit({center:[0,0,0],radius:sample.distribution.quantile(.975)},{padding:1.08});
 update();
}
function update(){
 const orbital=ORBITALS[state.orbital],symbol=state.n+orbital.label;
 cloudRoot.scale.setScalar(1/state.Z);cloud.material.size=extent*.012/state.Z;
 probe.position.set(...state.probe);probe.scale.setScalar(extent*.016);shell.scale.setScalar(Math.max(.001,Math.hypot(...state.probe)));shell.visible=Math.hypot(...state.probe)>extent*.025;
 plane.scale.set(extent*1.8,extent*1.8,1);plane.rotation.set(0,0,0);plane.position.set(0,0,0);
 if(state.plane==='xz'){plane.rotation.x=Math.PI/2;plane.position.y=state.offset;}else if(state.plane==='yz'){plane.rotation.y=Math.PI/2;plane.position.x=state.offset;}else plane.position.z=state.offset;
 $('#orbital-state').textContent=symbol;$('#n-value').textContent=state.n;$('#z-value').textContent=state.Z.toFixed(2);
 $('#radial-node-count').textContent=state.n-orbital.l-1;$('#angular-node-count').textContent=orbital.l;$('#orbital-energy').textContent=(-13.605693122994*state.Z**2/state.n**2).toFixed(2)+' eV';
 const rho=wavefunction(state,...state.probe)**2,r=Math.hypot(...state.probe);
 $('#orbital-radius').textContent='r = '+r.toFixed(2)+' a₀';$('#orbital-value').textContent='|ψ|² = '+(rho===0?'0':rho.toExponential(2))+' a₀⁻³';
 const normal={xz:'y',yz:'x',xy:'z'}[state.plane];$('#slice-coordinate').textContent=normal+' = '+state.offset.toFixed(2)+' a₀';
 $('#orbital-facts').textContent=`${symbol} · Z=${state.Z.toFixed(2)} · ∫P(r)dr=1 · ${state.n-orbital.l-1} 径向节点 · ${orbital.l} 角节点`;
 updateSliceRaster();drawRevision++;runtime.invalidate();sliceView.invalidate();radialView.invalidate();
}
function coordinates(a,b){if(state.plane==='xz')return[a,state.offset,b];if(state.plane==='yz')return[state.offset,a,b];return[a,b,state.offset];}
function updateSliceRaster(){
 const signature=[state.n,state.orbital,state.Z,state.plane,state.offset,extent].join('|');if(signature===rasterSignature)return;rasterSignature=signature;
 const n=sliceImage.width,values=new Float32Array(n*n);let max=0;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const a=(i/(n-1)*2-1)*extent,b=(1-j/(n-1)*2)*extent,v=wavefunction(state,...coordinates(a,b));values[j*n+i]=v;max=Math.max(max,Math.abs(v));}
 const image=sliceContext.createImageData(n,n);for(let i=0;i<values.length;i++){const v=values[i],brightness=max?Math.sqrt(Math.abs(v)/max):0,color=v>=0?[239,155,131]:[128,214,220],off=i*4;for(let c=0;c<3;c++)image.data[off+c]=16+(color[c]-16)*brightness;image.data[off+3]=255;}sliceContext.putImageData(image,0,0);sliceImage.dataset.zero=String(max<1e-13);
}
function drawSlice({ctx,width:W,height:H}){
 const room=Math.min(W-92,H-104),side=Math.max(50,room);sliceBox={x:(W-side)/2,y:50+(H-104-side)/2,w:side,h:side};
 ctx.imageSmoothingEnabled=true;ctx.drawImage(sliceImage,sliceBox.x,sliceBox.y,side,side);ctx.strokeStyle=palette.muted;ctx.lineWidth=1;ctx.strokeRect(sliceBox.x,sliceBox.y,side,side);
 const centerX=sliceBox.x+side/2,centerY=sliceBox.y+side/2;ctx.strokeStyle='#9ab7c148';ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(centerX,sliceBox.y);ctx.lineTo(centerX,sliceBox.y+side);ctx.moveTo(sliceBox.x,centerY);ctx.lineTo(sliceBox.x+side,centerY);ctx.stroke();ctx.setLineDash([]);
 const u=state.plane==='yz'?state.probe[1]:state.probe[0],v=state.plane==='xy'?state.probe[1]:state.probe[2],normal=state.probe[{xz:1,yz:0,xy:2}[state.plane]];
 if(Math.abs(normal-state.offset)<1e-6&&Math.abs(u)<=extent&&Math.abs(v)<=extent)point(ctx,centerX+u/extent*side/2,centerY-v/extent*side/2,palette.yellow,4);
 ctx.font='14px system-ui';ctx.fillStyle=palette.sub;ctx.textAlign='center';ctx.fillText('−'+extent.toFixed(1),sliceBox.x,sliceBox.y+side+19);ctx.fillText('0',centerX,sliceBox.y+side+19);ctx.fillText(extent.toFixed(1),sliceBox.x+side,sliceBox.y+side+19);
 ctx.textAlign='left';ctx.fillText((state.plane==='yz'?'y':'x')+'/a₀',sliceBox.x+side+8,centerY+4);ctx.fillText((state.plane==='xy'?'y':'z')+'/a₀',centerX+8,sliceBox.y-10);
 if(sliceImage.dataset.zero==='true'){ctx.fillStyle=palette.text;ctx.font='18px system-ui';ctx.textAlign='center';ctx.fillText('ψ = 0',centerX,centerY-13);}
}
function drawRadial({ctx,width:W,height:H}){
 if(!sample)return;const l=ORBITALS[state.orbital].l,xmax=extent,ymax=sample.distribution.maxP*Math.max(1,state.Z)*1.12;
 radialMap=axes(ctx,{x:52,y:62,w:Math.max(80,W-73),h:Math.max(45,H-157)},{xmin:0,xmax,ymin:0,ymax},{xLabel:'r/a₀',yLabel:'a₀ P(r)',xTicks:3,yTicks:2});
 const trace=Z=>Array.from({length:321},(_,i)=>{const r=xmax*i/320;return[radialMap.X(r),radialMap.Y(radialProbability(state.n,l,r,Z))];});
 if(Math.abs(state.Z-1)>.005)curve(ctx,trace(1),{color:palette.muted,dash:[5,4],width:1.4});
 curve(ctx,trace(state.Z));
 for(const node of radialNodes(state.n,l)){const r=node/state.Z;if(r<=xmax)point(ctx,radialMap.X(r),radialMap.Y(0),palette.positive,3.5);}
 const r=Math.hypot(...state.probe);if(r<=xmax){ctx.strokeStyle=palette.yellow;ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(radialMap.X(r),radialMap.y);ctx.lineTo(radialMap.X(r),radialMap.y+radialMap.h);ctx.stroke();ctx.setLineDash([]);point(ctx,radialMap.X(r),radialMap.Y(radialProbability(state.n,l,r,state.Z)));}
}
bindPointer($('#orbital-slice'),(x,y)=>{if(!sliceBox)return;const a=(Math.max(0,Math.min(1,(x-sliceBox.x)/sliceBox.w))*2-1)*extent,b=(1-Math.max(0,Math.min(1,(y-sliceBox.y)/sliceBox.h))*2)*extent;state.probe=coordinates(a,b);update();});
function selectRadius(r){const old=Math.hypot(...state.probe);state.probe=old>1e-6?state.probe.map(v=>v*r/old):state.plane==='xy'?[r,0,0]:[0,0,r];state.offset=state.probe[{xz:1,yz:0,xy:2}[state.plane]];$('#slice-offset').value=state.offset;update();}
bindPointer($('#orbital-radial'),x=>{if(radialMap)selectRadius(Math.max(0,Math.min(extent,radialMap.unX(x))));});
$('#orbital-select').addEventListener('change',e=>{state.orbital=e.target.value;const l=ORBITALS[state.orbital].l;state.n=Math.max(state.n,l+1);$('#orbital-n').min=l+1;$('#orbital-n').value=state.n;state.plane={py:'yz',dyz:'yz',dxy:'xy'}[state.orbital]||'xz';$('#slice-plane').value=state.plane;makeCloud();});
$('#orbital-n').addEventListener('input',e=>{state.n=Math.max(ORBITALS[state.orbital].l+1,Math.min(4,Number(e.target.value)));e.target.value=state.n;makeCloud();});
$('#orbital-z').addEventListener('input',e=>{state.Z=Number(e.target.value);update();});
$('#slice-plane').addEventListener('change',e=>{state.plane=e.target.value;state.probe[{xz:1,yz:0,xy:2}[state.plane]]=state.offset;update();});
$('#slice-offset').addEventListener('input',e=>{state.offset=Number(e.target.value);state.probe[{xz:1,yz:0,xy:2}[state.plane]]=state.offset;update();});
$('#orbital-reset').addEventListener('click',()=>runtime.fit({center:[0,0,0],radius:sample.distribution.quantile(.975)},{preserveDirection:false,padding:1.08}));
function setAux(value){state.aux=value;for(const b of document.querySelectorAll('.ml-linked-aux-tabs button'))b.setAttribute('aria-selected',String(b.dataset.pane===value));for(const pane of document.querySelectorAll('.ml-linked-aux .ml-linked-pane'))pane.dataset.active=String(pane.dataset.pane===value);sliceView.invalidate();radialView.invalidate();}
for(const button of document.querySelectorAll('.ml-linked-aux-tabs button'))button.addEventListener('click',()=>setAux(button.dataset.pane));
$('#orbital-slice').addEventListener('keydown',event=>{const step=extent*(event.shiftKey ? .1 : .025),u=state.plane==='yz'?1:0,v=state.plane==='xy'?1:2;let index,delta;if(event.key==='ArrowLeft'){index=u;delta=-step;}else if(event.key==='ArrowRight'){index=u;delta=step;}else if(event.key==='ArrowUp'){index=v;delta=step;}else if(event.key==='ArrowDown'){index=v;delta=-step;}else return;event.preventDefault();state.probe[index]=Math.max(-extent,Math.min(extent,state.probe[index]+delta));state.probe[{xz:1,yz:0,xy:2}[state.plane]]=state.offset;update();});
$('#orbital-radial').addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;event.preventDefault();const old=Math.hypot(...state.probe),r=event.key==='Home'?0:event.key==='End'?extent:Math.max(0,Math.min(extent,old+(event.key==='ArrowLeft'?-1:1)*extent*(event.shiftKey ? .1 : .025)));selectRadius(r);});
function getState(){const orbital=ORBITALS[state.orbital];return {...state,probe:[...state.probe],basis:'real',l:orbital.l,m:orbital.m.length===1?orbital.m[0]:null,mComponents:[...orbital.m],radialNodes:state.n-orbital.l-1,angularNodes:orbital.l,samples:sample?.signs.length,cloudScale:cloudRoot.scale.x,drawRevision,point:probe.position.toArray(),camera:runtime.getState()};}
function setState(saved={}){
 if(disposed)return false;
 if(Object.hasOwn(ORBITALS,saved.orbital))state.orbital=saved.orbital;
 const min=ORBITALS[state.orbital].l+1;state.n=Math.max(min,Math.min(4,Math.round(Number.isFinite(saved.n)?saved.n:state.n)));
 if(Number.isFinite(saved.Z))state.Z=Math.max(1,Math.min(6,saved.Z));if(['xz','yz','xy'].includes(saved.plane))state.plane=saved.plane;
 $('#orbital-select').value=state.orbital;$('#orbital-n').min=min;$('#orbital-n').value=state.n;$('#orbital-z').value=state.Z;$('#slice-plane').value=state.plane;
 makeCloud();if(Number.isFinite(saved.offset))state.offset=Math.max(-extent,Math.min(extent,saved.offset));$('#slice-offset').value=state.offset;
 if(Array.isArray(saved.probe)&&saved.probe.length===3&&saved.probe.every(Number.isFinite))state.probe=[...saved.probe];state.probe[{xz:1,yz:0,xy:2}[state.plane]]=state.offset;
 setAux(saved.aux==='radial'?'radial':'slice');if(saved.camera)runtime.restoreState(saved.camera);update();return true;
}
function pause(){runtime.pause();sliceView.pause();radialView.pause();}
function resume(){if(disposed)return;runtime.resume();sliceView.resume();radialView.resume();}
function dispose(){if(disposed)return;disposed=true;lifecycle.abort();sliceView.dispose();radialView.dispose();runtime.dispose();}
window.addEventListener('ml:pause',pause,{signal:lifecycle.signal});window.addEventListener('ml:resume',resume,{signal:lifecycle.signal});
window.addEventListener('pagehide',event=>{if(!event.persisted)dispose();},{signal:lifecycle.signal});
makeCloud();
window.MaterialsLabExperiment={ready:Promise.resolve(),getState,setState,pause,resume,dispose};
window.MLOrbital={getState,setState,wavefunction:(x,y,z)=>wavefunction(state,x,y,z),runtime};
