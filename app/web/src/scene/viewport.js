import * as THREE from 'three';
import { ArcballControls } from '../../assets/arcball-controls.js';
import { addStudioLights, configureScientificRenderer } from '../../assets/atom-visuals.js';
import { state } from '../app/state.js';
import { disposeObject } from '../../assets/scene-runtime.js';


const FOG_BASE_DENSITY = 0.018;
const FOG_BASE_RADIUS = 1.8;

export class Viewport3D {
  constructor(element) {
    this.el = element;
    this.disposed = false; this.paused = false; this.contextLost = false;
    this.abort = new AbortController(); this.renderCount = 0; this.modelCenter = new THREE.Vector3();
    this.isDev = new URLSearchParams(location.search).get('dev') === '1';
    this.scene = new THREE.Scene();
    
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.01, 100);
    this.camera.up.set(0, 0, 1);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    configureScientificRenderer(this.renderer);
    this.renderer.setClearColor(0x000000, 0);
    element.appendChild(this.renderer.domElement);

    this.controls = new ArcballControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = false;
    this.controls.rotateSpeed = 1.12;
    this.controls.minDistance = 0.65;
    this.controls.maxDistance = 14;
    this.controls.enableZoom = true;
    this.controls.enableRotate = true;
    this.controls.enablePan = true;
    this.controls.screenSpacePanning = true;
    this.controls.touches.ONE = THREE.TOUCH.ROTATE;
    this.controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.pointerEvents = 'auto';
    this.renderer.domElement.setAttribute('aria-label', '晶体三维视图；拖动旋转，滚轮缩放，右键平移');
    this.invalidate = () => {};
    this.controlChange = () => this.invalidate();
    this.controls.addEventListener('change', this.controlChange);
    this.renderer.domElement.tabIndex = 0;
    this.controls.listenToKeyEvents(this.renderer.domElement);
    this.controls.addEventListener('start', () => this.renderer.domElement.focus({preventScroll:true}));
    this.renderer.domElement.addEventListener('dblclick', () => { this.resetCamera(); this.frame(this.lastFrameKey, state.spaceView, {force:true}); }, {signal:this.abort.signal});

    this.dynamic = new THREE.Group();
    this.scene.add(this.dynamic);
    addStudioLights(this.scene);

    this.lastFrameKey = '';
    this.fitRadius = 1;
    this.resetCamera();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(element);
    this.notice = document.createElement('div');
    this.notice.setAttribute('role','status');
    this.notice.style.cssText='position:absolute;left:12px;bottom:12px;right:12px;padding:9px 12px;background:#ffffffed;color:#142737;border:1px solid #b9cbd7;z-index:5;font:14px/1.5 system-ui;display:none';
    element.append(this.notice);
    this.renderer.domElement.addEventListener('webglcontextlost', event => {
      event.preventDefault();this.contextLost=true;this.pause();
      this.notice.textContent='图形上下文暂时中断；等待浏览器恢复。';this.notice.style.display='block';
    }, {signal:this.abort.signal});
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.contextLost=false;this.notice.style.display='none';this.resume();
    }, {signal:this.abort.signal});
    window.addEventListener('pagehide', event => { if(event.persisted)this.pause();else this.dispose(); }, {signal:this.abort.signal});
    window.addEventListener('pageshow', event => { if(event.persisted)this.resume(); }, {signal:this.abort.signal});
    this.api = {pause:()=>this.pause(),resume:()=>this.resume(),dispose:()=>this.dispose(),getState:()=>this.getState(),getMetrics:()=>this.getMetrics(),getKPathState:()=>this.getKPathState()};
    window.MaterialsLabWorkbench=this.api;
    this.resize();
  }

  resetCamera() {
    
    this.camera.up.set(0, 0, 1);
    this.camera.position.set(2.7, 1.5, 2.15);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  resize() {
    if(this.disposed)return;
    const width = this.el.clientWidth;
    const height = this.el.clientHeight;
    if (!width || !height) return;
    this.renderer.setPixelRatio(Math.max(.75,Math.min(window.devicePixelRatio||1,2,Math.sqrt(4500000/(width*height)))));
    this.renderer.setSize(width, height, false);
    if(this.measuredAspect){
      const compensation=Math.min(1,this.measuredAspect)/Math.min(1,width/height);
      this.camera.position.sub(this.controls.target).multiplyScalar(compensation).add(this.controls.target);
    }
    this.measuredAspect=width/height;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.controls.update();this.invalidate();
  }

  clear() {
    while (this.dynamic.children.length) disposeObject(this.dynamic.children[0]);
  }

  bounds() {
    this.dynamic.updateMatrixWorld(true);
    const box = new THREE.Box3();
    const tmp = new THREE.Box3();
    this.dynamic.traverse(object => {
      if (object.isSprite || object.userData?.frameExclude) return;
      if (object.isInstancedMesh) {
        object.computeBoundingBox?.();
        if (object.boundingBox) {
          tmp.copy(object.boundingBox).applyMatrix4(object.matrixWorld);
          box.union(tmp);
        }
        return;
      }
      if ((object.isMesh || object.isLine || object.isLineSegments) && object.geometry) {
        if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
        if (object.geometry.boundingBox) {
          tmp.copy(object.geometry.boundingBox).applyMatrix4(object.matrixWorld);
          box.union(tmp);
        }
      }
    });
    return box;
  }

  center() {
    const box = this.bounds();
    return box.isEmpty() ? new THREE.Vector3() : box.getCenter(new THREE.Vector3());
  }

  
  
  fitDistance(box, center, direction, spaceView) {
    const tanY = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    const tanX = tanY * Math.max(0.2, this.camera.aspect);
    const zAxis = direction.clone().negate();
    const upRef = Math.abs(this.camera.up.dot(zAxis)) > 0.98 ? (Math.abs(zAxis.z) < .98 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0)) : this.camera.up.clone();
    const xAxis = new THREE.Vector3().crossVectors(upRef, zAxis).normalize();
    const yAxis = new THREE.Vector3().crossVectors(zAxis, xAxis).normalize();
    const corner = new THREE.Vector3();
    let distance = 0;
    for (let i = 0; i < 8; i++) {
      corner.set(
        i & 1 ? box.max.x : box.min.x,
        i & 2 ? box.max.y : box.min.y,
        i & 4 ? box.max.z : box.min.z
      ).sub(center);
      const depth = corner.dot(zAxis);
      distance = Math.max(distance,
        Math.abs(corner.dot(yAxis)) / tanY - depth,
        Math.abs(corner.dot(xAxis)) / tanX - depth);
    }
    return Math.max(distance * (spaceView === 'overlay' ? 1.30 : 1.26), 0.25);
  }

  frame(frameKey, spaceView, { force = false, box = null } = {}) {
    const bounds = box && !box.isEmpty() ? box : this.bounds();
    if (bounds.isEmpty()) return;
    const center = bounds.getCenter(new THREE.Vector3());
    const oldOffset = this.camera.position.clone().sub(this.controls.target);
    const direction = oldOffset.lengthSq() > 1e-8 ? oldOffset.normalize() : new THREE.Vector3(1, 1, 1).normalize();
    const fit = force || frameKey !== this.lastFrameKey;

    if (fit) {
      const radius = Math.max(0.32, bounds.getBoundingSphere(new THREE.Sphere()).radius);
      this.fitRadius = radius;
      if (this.scene.fog) this.scene.fog.density = FOG_BASE_DENSITY * FOG_BASE_RADIUS / radius;
      const distance = this.fitDistance(bounds, center, direction, spaceView);
      this.camera.position.copy(center).addScaledVector(direction, distance);
      this.controls.target.copy(center);
      this.controls.minDistance = Math.max(0.08, radius * 0.16);
      this.controls.maxDistance = Math.max(distance * 7, radius * 18);
    } else {
      
      const shift = center.clone().sub(this.modelCenter);
      this.controls.target.add(shift);
      this.camera.position.add(shift);
    }

    this.modelCenter.copy(center);
    this.lastFrameKey = frameKey;
    this.controls.update();
    this.invalidate();
  }

  
  
  updateClipPlanes() {
    const radius = this.fitRadius;
    const distance = this.camera.position.distanceTo(this.controls.target);
    const near = Math.max(radius * 0.002, (distance - radius) * 0.5);
    const far = (distance + radius) * 2.5;
    if (near === this.camera.near && far === this.camera.far) return;
    this.camera.near = near;
    this.camera.far = Math.max(far, near * 1000);
    this.camera.updateProjectionMatrix();
  }

  setViewDirection(direction, distance = null) {
    const dir = direction.clone().normalize();
    if (dir.lengthSq() < 1e-12) return;
    const center = this.center();
    if (distance === null) distance = Math.max(0.5, this.camera.position.distanceTo(this.controls.target));
    const z = new THREE.Vector3(0, 0, 1);
    const y = new THREE.Vector3(0, 1, 0);
    this.camera.up.copy(Math.abs(dir.dot(z)) < 0.92 ? z : y);
    this.camera.position.copy(center).addScaledVector(dir, distance);
    this.controls.target.copy(center);
    this.controls.update();
  }

  updateLabelVisibility() {
    const labels = [];
    this.dynamic.traverse(object => {
      if ((object.userData?.kind === 'klabel' || object.userData?.kind === 'sym-label') && object.userData.desiredPixels) labels.push(object);
    });
    if (!labels.length) return;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const placed = [];
    labels.sort((a, b) => (a.userData.priority ?? 1) - (b.userData.priority ?? 1));
    for (const label of labels) {
      label.visible = true;
      label.updateWorldMatrix(true, false);
      const center = new THREE.Vector3().setFromMatrixPosition(label.matrixWorld);
      
      const parentScale = new THREE.Vector3();
      label.parent?.getWorldScale(parentScale);
      const distance = center.distanceTo(this.camera.position);
      const worldHeight = 2 * distance * Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2)
        * label.userData.desiredPixels / Math.max(1, this.renderer.domElement.clientHeight);
      const localHeight = worldHeight / Math.max(parentScale.y, 1e-6);
      label.scale.set(localHeight * label.userData.aspect, localHeight, 1);
      label.updateWorldMatrix(true, false);
      const ndc = center.clone().project(this.camera);
      if (ndc.z < -1 || ndc.z > 1) {
        label.visible = false;
        continue;
      }
      const scale = new THREE.Vector3();
      label.getWorldScale(scale);
      const rightEdge = center.clone().addScaledVector(right, Math.max(scale.x, 0.02) * 0.52).project(this.camera);
      const upperEdge = center.clone().addScaledVector(up, Math.max(scale.y, 0.02) * 0.58).project(this.camera);
      const halfW = Math.max(0.018, Math.abs(rightEdge.x - ndc.x));
      const halfH = Math.max(0.018, Math.abs(upperEdge.y - ndc.y));
      const rect = { l: ndc.x - halfW, r: ndc.x + halfW, b: ndc.y - halfH, t: ndc.y + halfH };
      const overlaps = placed.some(p => !(rect.r < p.l - 0.014 || rect.l > p.r + 0.014 || rect.t < p.b - 0.014 || rect.b > p.t + 0.014));
      label.visible = !overlaps;
      if (!overlaps) placed.push(rect);
    }
  }

  updateSymmetryAnimation(time = 0) {
    this.dynamic.traverse(group => {
      const animation = group.userData?.symmetryAnimation;
      if (!animation?.marker || animation.done) return;
      if (animation.startedAt === null) animation.startedAt = time;
      const raw = THREE.MathUtils.clamp((time - animation.startedAt) / animation.duration, 0, 1);
      const t = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
      
      
      const reveal = Math.min(1, raw / 0.4);
      if (animation.pathSegments) {
        animation.pathSegments.visible = true;
        const material = Array.isArray(animation.pathSegments.material) ? animation.pathSegments.material[0] : animation.pathSegments.material;
        if (material) material.opacity = 0.30 * reveal;
      }
      if (animation.endPoint) animation.endPoint.visible = true;
      if (animation.kind === 'rotation') {
        const q = new THREE.Quaternion().setFromAxisAngle(animation.axis, animation.angle * t);
        animation.marker.position.copy(animation.start).applyQuaternion(q);
      } else if (animation.kind === 'identity') {
        animation.marker.position.copy(animation.start);
      } else {
        animation.marker.position.copy(animation.start).lerp(animation.end, t);
      }
      if (raw >= 1) {
        animation.done = true;
        animation.marker.position.copy(animation.end);
        animation.marker.scale.setScalar(1);
      }
    });
  }

  hasActiveSymmetryAnimation() {
    if(this.disposed||this.paused||this.contextLost)return false;
    let active = false;
    this.dynamic.traverse(group => {
      if (group.userData?.symmetryAnimation && !group.userData.symmetryAnimation.done) active = true;
    });
    return active;
  }

  getState() {
    return {position:this.camera.position.toArray(),target:this.controls.target.toArray(),quaternion:this.camera.quaternion.toArray(),up:this.camera.up.toArray(),zoom:this.camera.zoom,paused:this.paused};
  }
  getKPathState(){
    const cursor=this.dynamic.getObjectByName('kpath-cursor');if(!cursor)return null;
    cursor.updateWorldMatrix(true,false);
    return {...cursor.userData.sample,position:cursor.position.toArray(),worldPosition:cursor.getWorldPosition(new THREE.Vector3()).toArray(),objectId:cursor.uuid,geometryId:cursor.geometry.uuid};
  }
  getMetrics() {
    let instances=0,instanceBufferBytes=0;
    this.dynamic.traverse(object=>{if(object.isInstancedMesh){instances+=object.count;instanceBufferBytes+=object.instanceMatrix.array.byteLength+(object.instanceColor?.array.byteLength||0);}});
    return {renderCount:this.renderCount,drawCalls:this.renderer.info.render.calls,triangles:this.renderer.info.render.triangles,geometries:this.renderer.info.memory.geometries,textures:this.renderer.info.memory.textures,instances,instanceBufferBytes,contextLost:this.contextLost,paused:this.paused,disposed:this.disposed};
  }
  pause() {
    if(this.disposed||this.paused)return;
    this.paused=true;this.pausedAt=performance.now();this.savedAutoRotate=state.autoRotate;state.autoRotate=false;
  }
  resume() {
    if(this.disposed)return;
    if(this.paused){
      const elapsed=performance.now()-this.pausedAt;
      this.dynamic.traverse(object=>{const a=object.userData?.symmetryAnimation;if(a&&!a.done&&a.startedAt!==null)a.startedAt+=elapsed;});
      state.autoRotate=this.savedAutoRotate;this.paused=false;
    }
    this.resize();this.invalidate();
  }
  dispose() {
    if(this.disposed)return;
    this.pause();this.disposed=true;this.abort.abort();this.resizeObserver.disconnect();
    this.controls.removeEventListener('change',this.controlChange);this.controls.dispose();
    disposeObject(this.scene,{remove:false});this.renderer.renderLists.dispose();this.renderer.dispose();this.renderer.forceContextLoss();
    this.renderer.domElement.remove();this.notice.remove();
    if(window.MaterialsLabWorkbench===this.api)delete window.MaterialsLabWorkbench;
  }

  render(time = 0) {
    if(this.disposed||this.paused||this.contextLost)return;
    this.controls.autoRotate = state.autoRotate;
    this.controls.autoRotateSpeed = 0.55;
    this.controls.update();
    this.updateClipPlanes();
    this.updateSymmetryAnimation(time);
    this.updateLabelVisibility();
    this.renderer.render(this.scene, this.camera);
    this.renderCount++;
    if(this.isDev){this.el.dataset.camera=JSON.stringify(this.getState());this.el.dataset.metrics=JSON.stringify(this.getMetrics());}
  }
}
