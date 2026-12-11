
import fs from 'node:fs';
import assert from 'node:assert/strict';
const base=new URL('../app/web/',import.meta.url);
const local=relative=>new URL(relative,base);
const threeSource=fs.readFileSync(local('deps/three/three.module.min.js'),'utf8');
const threeURL='data:text/javascript;base64,'+Buffer.from(threeSource).toString('base64');
const THREE=await import(threeURL);
const source=fs.readFileSync(local('assets/arcball-controls.js'),'utf8').replace("'three'",JSON.stringify(threeURL));
const {ArcballControls}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
class Surface extends EventTarget { style={}; dataset={}; captured=new Set();getBoundingClientRect(){return {left:0,top:0,width:800,height:600};} focus(){} setPointerCapture(id){this.captured.add(id);}hasPointerCapture(id){return this.captured.has(id);}releasePointerCapture(id){this.captured.delete(id);} }
function event(type,p={}) { const e=new Event(type,{cancelable:true});Object.assign(e,{pointerId:1,pointerType:'mouse',button:0,clientX:400,clientY:300,...p});return e; }
let count=0;function check(ok,msg){assert.ok(ok,msg);count++;}
for(const orthographic of [false,true]){
 const camera=orthographic?new THREE.OrthographicCamera(-4,4,3,-3,.01,100):new THREE.PerspectiveCamera(42,800/600,.01,100);
 camera.position.set(0,0,10);camera.up.set(0,1,0);camera.lookAt(0,0,0);
 const surface=new Surface(),controls=new ArcballControls(camera,surface);controls.minDistance=1;controls.maxDistance=30;controls.minZoom=.1;controls.maxZoom=10;controls.update();
 const events={start:0,end:0,change:0};for(const type of Object.keys(events))controls.addEventListener(type,()=>events[type]++);
 const drag=(from,to,button=0)=>{surface.dispatchEvent(event('pointerdown',{clientX:from[0],clientY:from[1],button}));surface.dispatchEvent(event('pointermove',{clientX:to[0],clientY:to[1],button}));surface.dispatchEvent(event('pointerup',{clientX:to[0],clientY:to[1],button}));};
 const before=camera.position.clone();drag([400,300],[550,300]);
 check(camera.position.x < -4,'centre drag should immediately turn toward the pointer');
 check(Math.abs(camera.position.length()-10)<1e-10,'rotation preserves distance');
 check(Math.abs(camera.up.length()-1)<1e-12,'up remains normalized');
 check(controls.update()===false,'no inertial tail after release');
 drag([550,300],[400,300]);check(camera.position.distanceTo(before)<1e-9,'reversed drag restores pose');
 
 for(let i=0;i<8;i++)drag([400,300],[400,500]);
 const axis=camera.position.clone().normalize();check(Math.abs(axis.dot(camera.up))<1e-10,'pole crossing keeps a valid orthogonal frame');
 check(camera.position.distanceTo(before)>1,'repeated vertical movement is not stuck at a polar clamp');
 const offset=camera.position.clone().sub(controls.target);drag([400,300],[480,340],2);
 check(controls.target.length()>.1,'right button pans');
 check(camera.position.clone().sub(controls.target).distanceTo(offset)<1e-10,'pan preserves view offset');
 const target=controls.target.clone(),dist=controls.getDistance(),z=camera.zoom;
 surface.dispatchEvent(event('wheel',{deltaY:-200,deltaMode:0}));
 check(orthographic?camera.zoom>z:controls.getDistance()<dist,'wheel zooms the selected projection');
 check(controls.target.distanceTo(target)<1e-10,'zoom preserves target');
 controls.listenToKeyEvents(surface);surface.dispatchEvent(event('keydown',{key:'ArrowRight',code:'ArrowRight'}));
 check(controls.target.distanceTo(target)>0,'keyboard pan works');
 
 const startDist=controls.getDistance(),startZoom=camera.zoom;
 surface.dispatchEvent(event('pointerdown',{pointerType:'touch',pointerId:2,clientX:300}));
 surface.dispatchEvent(event('pointerdown',{pointerType:'touch',pointerId:3,clientX:500}));
 surface.dispatchEvent(event('pointermove',{pointerType:'touch',pointerId:2,clientX:250}));
 surface.dispatchEvent(event('pointermove',{pointerType:'touch',pointerId:3,clientX:550}));
 surface.dispatchEvent(event('pointerup',{pointerType:'touch',pointerId:2,clientX:250}));
 surface.dispatchEvent(event('pointerup',{pointerType:'touch',pointerId:3,clientX:550}));
 check(orthographic?camera.zoom>startZoom:controls.getDistance()<startDist,'pinch-out zooms in');
 check(events.start===events.end,'interaction lifecycle balanced');
 controls.enabled=false;const pose=camera.position.clone();drag([400,300],[600,450]);check(camera.position.equals(pose),'disabled controller does not move');
 controls.enabled=true;controls.dispose();drag([400,300],[600,450]);check(camera.position.equals(pose),'disposed controller does not move');
 check(surface.captured.size===0,'all pointer captures released');
}

{
 const p=new THREE.PerspectiveCamera(42,4/3,.01,100);p.position.set(0,0,10);p.lookAt(0,0,0);
 const surface=new Surface(),controls=new ArcballControls(p,surface),o=new THREE.OrthographicCamera(-4,4,3,-3,.01,100);
 o.position.copy(p.position);o.quaternion.copy(p.quaternion);o.up.copy(p.up);
 let changes=0;controls.addEventListener('change',()=>changes++);controls.object=o;
 check(controls.update()===true&&changes===1,'identical-pose camera replacement emits one change');
 check(JSON.parse(surface.dataset.camera).projection==='orthographic','camera replacement publishes the new projection');
 check(controls.update()===false&&changes===1,'unchanged projection has no spurious change loop');controls.dispose();
}


{
 const p=new THREE.PerspectiveCamera(35,4/3,.1,300);p.position.set(0,70,0);p.up.set(0,0,-1);p.lookAt(0,0,0);
 const surface=new Surface(),controls=new ArcballControls(p,surface),o=new THREE.OrthographicCamera(-25,25,18, -18,.1,300);
 controls.saveState();const initial=p.quaternion.clone();
 surface.dispatchEvent(event('pointerdown',{clientX:240,clientY:120}));
 surface.dispatchEvent(event('pointermove',{clientX:520,clientY:228}));
 surface.dispatchEvent(event('pointerup',{clientX:520,clientY:228}));
 check(Math.abs(p.position.clone().normalize().dot(p.up))<1e-12,'top-view drag keeps a nondegenerate orthogonal frame');
 const rotated=p.quaternion.clone();o.position.copy(p.position).multiplyScalar(.55);o.up.copy(p.up);o.quaternion.copy(p.quaternion);controls.object=o;controls.update();
 check(1-Math.abs(rotated.dot(o.quaternion))<1e-12,'top-view projection preserves the rolled quaternion');
 controls.reset();check(o.position.distanceTo(new THREE.Vector3(0,70,0))<1e-12&&o.up.equals(new THREE.Vector3(0,0,-1))&&1-Math.abs(initial.dot(o.quaternion))<1e-12,'reset restores top-view position up and orientation');controls.dispose();
}
console.log(JSON.stringify({checks:count,pass:true}));
