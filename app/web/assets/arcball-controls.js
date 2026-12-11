
import * as THREE from 'three';

const EPS = 1e-12;
const ROTATE = THREE.MOUSE.ROTATE, DOLLY = THREE.MOUSE.DOLLY, PAN = THREE.MOUSE.PAN;

export class ArcballControls extends THREE.EventDispatcher {
  constructor(object, domElement) {
    super();
    this.object = object; this.domElement = domElement;
    this.enabled = true; this.target = new THREE.Vector3(); this.cursor = new THREE.Vector3();
    this.minDistance = 0; this.maxDistance = Infinity; this.minZoom = 0; this.maxZoom = Infinity;
    this.minTargetRadius = 0; this.maxTargetRadius = Infinity;
    
    
    this.minPolarAngle = 0; this.maxPolarAngle = Math.PI;
    this.minAzimuthAngle = -Infinity; this.maxAzimuthAngle = Infinity;
    this.enableDamping = false; this.dampingFactor = 1;
    this.enableRotate = true; this.rotateSpeed = 1.12;
    this.enableZoom = true; this.zoomSpeed = 1;
    this.enablePan = true; this.panSpeed = 1; this.screenSpacePanning = true;
    this.keyPanSpeed = 16; this.zoomToCursor = false;
    const motionPreference=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
    this._autoRotate=false;
    Object.defineProperty(this,'autoRotate',{enumerable:true,get:()=>this._autoRotate&&!motionPreference?.matches,set:value=>{this._autoRotate=!!value;}});
    this.autoRotateSpeed = 2;
    this.keys = { LEFT: 'ArrowLeft', UP: 'ArrowUp', RIGHT: 'ArrowRight', BOTTOM: 'ArrowDown' };
    this.mouseButtons = { LEFT: ROTATE, MIDDLE: DOLLY, RIGHT: PAN };
    this.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    this.target0 = this.target.clone(); this.position0 = object.position.clone(); this.zoom0 = object.zoom;
    this.up0 = object.up.clone();
    this._lastObject = object;
    this._lastPosition = object.position.clone(); this._lastQuaternion = object.quaternion.clone();
    this._lastTarget = this.target.clone(); this._lastZoom = object.zoom;
    this._pointers = new Map(); this._keyElement = null; this._lastTime = 0;
    this._abort = new AbortController();
    this._onKey = event => this._key(event);
    domElement.style.touchAction = 'none';
    if(domElement.dataset)domElement.dataset.controller='arcball';
    const signal = this._abort.signal;
    domElement.addEventListener('pointerdown', event => this._pointerDown(event), { signal });
    domElement.addEventListener('pointermove', event => this._pointerMove(event), { signal });
    domElement.addEventListener('pointerup', event => this._pointerEnd(event), { signal });
    domElement.addEventListener('pointercancel', event => this._pointerEnd(event), { signal });
    domElement.addEventListener('lostpointercapture', event => this._pointerEnd(event), { signal });
    domElement.addEventListener('wheel', event => this._wheel(event), { signal, passive: false });
    domElement.addEventListener('contextmenu', event => { if (this.enabled) event.preventDefault(); }, { signal });
  }

  _rect() { return this.domElement.getBoundingClientRect(); }
  _ball(point) {
    const rect = this._rect(), radius = Math.max(1, Math.min(rect.width, rect.height) * .5);
    const x = (point.x - rect.left - rect.width * .5) / radius;
    const y = (rect.top + rect.height * .5 - point.y) / radius;
    const r2 = x * x + y * y;
    
    
    const z = r2 <= .5 ? Math.sqrt(1 - r2) : .5 / Math.sqrt(r2);
    return new THREE.Vector3(x, y, z).normalize();
  }
  _rotate(from, to) {
    if (!this.enableRotate) return;
    const before = this._ball(from), after = this._ball(to);
    const local = new THREE.Quaternion().setFromUnitVectors(after, before);
    if (this.rotateSpeed !== 1) {
      const angle = 2 * Math.acos(THREE.MathUtils.clamp(local.w, -1, 1));
      const axis = new THREE.Vector3(local.x, local.y, local.z);
      if (axis.lengthSq() < EPS) return;
      local.setFromAxisAngle(axis.normalize(), angle * this.rotateSpeed);
    }
    const basis = this.object.quaternion.clone();
    const world = basis.clone().multiply(local).multiply(basis.invert()).normalize();
    this.object.position.sub(this.target).applyQuaternion(world).add(this.target);
    this.object.up.applyQuaternion(world).normalize();
  }
  _pan(dx, dy) {
    if (!this.enablePan) return;
    const cam = this.object, rect = this._rect();
    const height = Math.max(1, rect.height), width = Math.max(1, rect.width);
    let sx, sy;
    if (cam.isOrthographicCamera) {
      sx = (cam.right - cam.left) / cam.zoom / width;
      sy = (cam.top - cam.bottom) / cam.zoom / height;
    } else {
      const span = 2 * cam.position.distanceTo(this.target) * Math.tan(THREE.MathUtils.degToRad(cam.fov * .5)) / cam.zoom;
      sx = sy = span / height;
    }
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
    const delta = right.multiplyScalar(-dx * sx * this.panSpeed).addScaledVector(up, dy * sy * this.panSpeed);
    this.target.add(delta); cam.position.add(delta);
  }
  _dolly(factor) {
    if (!this.enableZoom || !(factor > 0)) return;
    const cam = this.object;
    if (cam.isOrthographicCamera) {
      cam.zoom = THREE.MathUtils.clamp(cam.zoom / factor, Math.max(this.minZoom, 1e-6), this.maxZoom);
      cam.updateProjectionMatrix();
    } else {
      const offset = cam.position.clone().sub(this.target), distance = offset.length();
      if (distance > 0) cam.position.copy(this.target).addScaledVector(offset, THREE.MathUtils.clamp(distance * factor, Math.max(this.minDistance, 1e-6), this.maxDistance) / distance);
    }
  }
  _pointerDown(event) {
    if (!this.enabled || (event.pointerType !== 'touch' && event.button > 2)) return;
    if (event.pointerType !== 'touch') event.preventDefault();
    const first = this._pointers.size === 0;
    this._pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, button: event.button, type: event.pointerType,
      pan: event.shiftKey || event.ctrlKey || event.metaKey });
    try { this.domElement.setPointerCapture(event.pointerId); } catch (_) {  }
    this.domElement.focus?.({ preventScroll: true });
    if (first) { this._lastTime = 0; this.dispatchEvent({ type: 'start' }); }
  }
  _pointerMove(event) {
    if (!this.enabled || !this._pointers.has(event.pointerId)) return;
    event.preventDefault();
    const before = [...this._pointers.values()].map(p => ({ ...p }));
    const previous = this._pointers.get(event.pointerId), next = { ...previous, x: event.clientX, y: event.clientY };
    this._pointers.set(event.pointerId, next);
    const after = [...this._pointers.values()];
    if (after.length >= 2) {
      const centre = ps => ({ x: (ps[0].x + ps[1].x) / 2, y: (ps[0].y + ps[1].y) / 2 });
      const distance = ps => Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y);
      const a = centre(before), b = centre(after), da = distance(before), db = distance(after);
      if (da > 2 && db > 2) this._dolly(Math.pow(da / db, this.zoomSpeed));
      if (this.touches.TWO === THREE.TOUCH.DOLLY_ROTATE) this._rotate(a, b);
      else this._pan(b.x - a.x, b.y - a.y);
    } else {
      let action = previous.type === 'touch' ? (this.touches.ONE === THREE.TOUCH.PAN ? PAN : ROTATE) :
        this.mouseButtons[['LEFT', 'MIDDLE', 'RIGHT'][previous.button]];
      if (previous.pan && action === ROTATE) action = PAN;
      if (action === ROTATE) this._rotate(previous, next);
      else if (action === PAN) this._pan(next.x - previous.x, next.y - previous.y);
      else if (action === DOLLY) this._dolly(Math.exp((next.y - previous.y) * .006 * this.zoomSpeed));
    }
    this.update();
  }
  _pointerEnd(event) {
    if (!this._pointers.has(event.pointerId)) return;
    this._pointers.delete(event.pointerId);
    try { if (this.domElement.hasPointerCapture?.(event.pointerId)) this.domElement.releasePointerCapture(event.pointerId); } catch (_) {  }
    if (!this._pointers.size) { this._lastTime = 0; this.dispatchEvent({ type: 'end' }); }
  }
  _wheel(event) {
    if (!this.enabled || !this.enableZoom) return;
    event.preventDefault();
    this.dispatchEvent({ type: 'start' });
    const px = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? this._rect().height : 1);
    this._dolly(Math.exp(THREE.MathUtils.clamp(px * .0015 * this.zoomSpeed, -1.2, 1.2)));
    this.update(); this.dispatchEvent({ type: 'end' });
  }
  _key(event) {
    if (!this.enabled || !this.enablePan) return;
    const code = event.code || event.key;
    const delta = code === this.keys.LEFT ? [this.keyPanSpeed, 0] : code === this.keys.RIGHT ? [-this.keyPanSpeed, 0] :
      code === this.keys.UP ? [0, this.keyPanSpeed] : code === this.keys.BOTTOM ? [0, -this.keyPanSpeed] : null;
    if (!delta) return;
    event.preventDefault(); this.dispatchEvent({ type: 'start' });
    this._pan(...delta); this.update(); this.dispatchEvent({ type: 'end' });
  }
  update(deltaTime) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (this.autoRotate && this.enabled && !this._pointers.size) {
      const dt = Number.isFinite(deltaTime) ? deltaTime : this._lastTime ? Math.min((now - this._lastTime) / 1000, .1) : 1 / 60;
      const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(this.object.quaternion);
      const q = new THREE.Quaternion().setFromAxisAngle(axis, this.autoRotateSpeed * Math.PI / 30 * dt);
      this.object.position.sub(this.target).applyQuaternion(q).add(this.target);
      this.object.up.applyQuaternion(q).normalize();
    }
    this._lastTime = this.autoRotate ? now : 0;
    this.object.lookAt(this.target); this.object.updateMatrixWorld();
    const changed = this._lastObject !== this.object || this._lastPosition.distanceToSquared(this.object.position) > EPS ||
      this._lastTarget.distanceToSquared(this.target) > EPS ||
      8 * (1 - Math.abs(this._lastQuaternion.dot(this.object.quaternion))) > EPS || this._lastZoom !== this.object.zoom;
    if (changed) {
      this._lastObject = this.object;
      this._lastPosition.copy(this.object.position); this._lastQuaternion.copy(this.object.quaternion);
      this._lastTarget.copy(this.target); this._lastZoom = this.object.zoom;
      if(this.domElement.dataset)this.domElement.dataset.camera=JSON.stringify({position:this.object.position.toArray(),target:this.target.toArray(),up:this.object.up.toArray(),quaternion:this.object.quaternion.toArray(),zoom:this.object.zoom,projection:this.object.isOrthographicCamera?'orthographic':'perspective'});
      this.dispatchEvent({ type: 'change' });
    }
    return changed;
  }
  saveState() { this.target0.copy(this.target); this.position0.copy(this.object.position); this.zoom0 = this.object.zoom; this.up0.copy(this.object.up); }
  resetUp() { this.object.up.copy(this.up0); this.update(); }
  reset() { this.target.copy(this.target0); this.object.position.copy(this.position0); this.object.up.copy(this.up0); this.object.zoom = this.zoom0; this.object.updateProjectionMatrix(); this.update(); }
  getDistance() { return this.object.position.distanceTo(this.target); }
  getPolarAngle() { return new THREE.Spherical().setFromVector3(this.object.position.clone().sub(this.target)).phi; }
  getAzimuthalAngle() { return new THREE.Spherical().setFromVector3(this.object.position.clone().sub(this.target)).theta; }
  listenToKeyEvents(element) { this.stopListenToKeyEvents(); this._keyElement = element; element.addEventListener('keydown', this._onKey); }
  stopListenToKeyEvents() { this._keyElement?.removeEventListener('keydown', this._onKey); this._keyElement = null; }
  dispose() { this._abort.abort(); this.stopListenToKeyEvents(); for (const id of this._pointers.keys()) { try { if (this.domElement.hasPointerCapture?.(id)) this.domElement.releasePointerCapture(id); } catch (_) {} } this._pointers.clear(); }
}
