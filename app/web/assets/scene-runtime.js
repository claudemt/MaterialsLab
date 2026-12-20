
import * as THREE from 'three';
import { ArcballControls } from './arcball-controls.js';
import { addStudioLights, configureScientificRenderer } from './atom-visuals.js';


export function disposeObject(root, { remove = true } = {}) {
  if (!root) return;
  const geometries = new Set(), materials = new Set(), textures = new Set(), instances = new Set();
  root.traverse(object => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.isInstancedMesh) instances.add(object);
    for (const material of [].concat(object.material || [])) {
      materials.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    }
  });
  
  instances.forEach(mesh => mesh.dispose());
  textures.forEach(texture => texture.dispose());
  materials.forEach(material => material.dispose());
  geometries.forEach(geometry => geometry.dispose());
  if (remove) root.removeFromParent();
}

export function createSceneRuntime(host, options = {}) {
  if (!(host instanceof HTMLElement)) throw new TypeError('A viewport element is required.');
  const scene = new THREE.Scene();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  configureScientificRenderer(renderer, { exposure: options.exposure ?? 1 });
  renderer.setClearColor(options.background ?? 0x101820, options.transparent === false ? 1 : 0);
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', options.label || '三维视图；拖动旋转，滚轮缩放，右键平移；方向键平移，正负号缩放。');
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;outline-offset:-3px;';
  host.append(canvas);
  let perspective = new THREE.PerspectiveCamera(options.fov ?? 42, 1, 0.001, 1000);
  let orthographic = new THREE.OrthographicCamera(-3, 3, 3, -3, 0.001, 1000);
  const up = new THREE.Vector3(...(options.up ?? [0, 0, 1]));
  perspective.up.copy(up); orthographic.up.copy(up);
  const initialDirection = new THREE.Vector3(...(options.direction ?? [3.2, 4, 2.7])).normalize();
  perspective.position.copy(initialDirection).multiplyScalar(8);
  orthographic.position.copy(perspective.position);
  let projection = options.projection === 'orthographic' ? 'orthographic' : 'perspective';
  let camera = projection === 'orthographic' ? orthographic : perspective;
  let controls;
  const controlsUp = new THREE.Vector3();
  let disposed = false, paused = false, hidden = document.hidden, lost = false, queued = 0, inFrame = false;
  let width = 1, height = 1, boundsRadius = 1, animation = null, measured = false;
  let lastFrame = 0, renderCount = 0, drawCallsMax = 0, contextLosses = 0;
  const frameIntervals = [], renderTimes = [];
  const abort = new AbortController();
  const status = document.createElement('div');
  status.className = 'ml-viewport-status';
  status.setAttribute('role', 'status');
  status.style.cssText = 'position:absolute;left:12px;right:12px;bottom:12px;padding:10px 12px;background:#ffffffed;color:#142737;border:1px solid #b9cbd7;font:14px/1.5 system-ui;display:none;z-index:4;';
  host.append(status);
  if (options.lights !== false) addStudioLights(scene);
  function configureControls(target = new THREE.Vector3()) {
    const next = new ArcballControls(camera, canvas);
    controlsUp.copy(camera.up);
    next.target.copy(target);
    next.enableDamping = false;
    next.screenSpacePanning = true;
    next.rotateSpeed = options.rotateSpeed ?? 1.12;
    next.zoomSpeed = options.zoomSpeed ?? 1;
    next.panSpeed = 1;
    next.minDistance = Math.max(0.01, boundsRadius * 0.12);
    next.maxDistance = boundsRadius * 60;
    next.minZoom = 0.08; next.maxZoom = 40;
    next.listenToKeyEvents(canvas);
    next.addEventListener('change', invalidate);
    next.addEventListener('start', onInteractionStart);
    next.addEventListener('end', onInteractionEnd);
    return next;
  }
  function rebuildControls(target = controls.target) {
    
    
    const previous = controls, nextTarget = target.clone();
    previous.dispose();
    const next = configureControls(nextTarget);
    for (const key of [
      'enabled', 'minDistance', 'maxDistance', 'minZoom', 'maxZoom',
      'minTargetRadius', 'maxTargetRadius', 'minPolarAngle', 'maxPolarAngle',
      'minAzimuthAngle', 'maxAzimuthAngle', 'enableDamping', 'dampingFactor',
      'enableZoom', 'zoomSpeed', 'enableRotate', 'rotateSpeed', 'enablePan',
      'panSpeed', 'screenSpacePanning', 'keyPanSpeed', 'zoomToCursor',
      'autoRotate', 'autoRotateSpeed', 'zoom0'
    ]) next[key] = previous[key];
    for (const key of ['cursor', 'target0', 'position0']) next[key].copy(previous[key]);
    for (const key of ['keys', 'mouseButtons', 'touches']) next[key] = { ...previous[key] };
    controls = next;
  }
  function syncControls(target = controls.target) {
    if (!controlsUp.equals(camera.up)) rebuildControls(target);
    else controls.target.copy(target);
    controls.update();
  }
  function onInteractionStart() { canvas.focus({ preventScroll: true }); options.onInteractionStart?.(); }
  function onInteractionEnd() { options.onInteractionEnd?.(getState()); }
  controls = configureControls();

  function invalidate() {
    if (disposed || paused || hidden || lost || queued || inFrame) return;
    queued = requestAnimationFrame(tick);
  }
  function tick(time) {
    queued = 0;
    if (disposed || paused || hidden || lost) return;
    inFrame = true;
    const start = performance.now();
    let changed = false, animate = false;
    try {
      const dt = lastFrame ? Math.min((time - lastFrame) / 1000, 0.1) : 0;
      changed = controls.update();
      animate = animation?.(time / 1000, dt) === true;
      renderer.render(scene, camera);
      renderCount++;
      drawCallsMax = Math.max(drawCallsMax, renderer.info.render.calls);
      if (lastFrame) { frameIntervals.push(time - lastFrame); if (frameIntervals.length > 600) frameIntervals.shift(); }
      renderTimes.push(performance.now() - start); if (renderTimes.length > 600) renderTimes.shift();
      lastFrame = time;
    } finally { inFrame = false; }
    if (changed || animate || controls.autoRotate) invalidate();
    else lastFrame = 0;
    options.onAfterRender?.(getMetrics(), getState());
  }
  function resize() {
    if (disposed) return;
    const box = host.getBoundingClientRect();
    const nextW = Math.max(1, Math.round(box.width)), nextH = Math.max(1, Math.round(box.height));
    if (measured && (box.width < 2 || box.height < 2)) return;
    const ratio = Math.min(window.devicePixelRatio || 1, options.maxPixelRatio ?? 2,
      Math.sqrt((options.pixelBudget ?? 4500000) / (nextW * nextH)));
    renderer.setDrawingBufferSize(nextW, nextH, ratio);
    
    
    
    const previousAspect = width / height, nextAspect = nextW / nextH;
    const compensation = measured && nextW > 1 && nextH > 1 ? Math.min(1, previousAspect) / Math.min(1, nextAspect) : 1;
    if (Number.isFinite(compensation) && compensation !== 1) {
      for (const cam of [perspective, orthographic]) cam.position.sub(controls.target).multiplyScalar(compensation).add(controls.target);
      orthographic.top *= compensation; orthographic.bottom *= compensation;
    }
    if (nextW > 1 && nextH > 1) measured = true;
    width = nextW; height = nextH;
    perspective.aspect = width / height; perspective.updateProjectionMatrix();
    const halfHeight = (orthographic.top - orthographic.bottom) / 2;
    orthographic.left = -halfHeight * width / height;
    orthographic.right = halfHeight * width / height;
    orthographic.updateProjectionMatrix();
    invalidate();
  }
  function fit(bounds, { preserveDirection = true, preserveTarget = false, padding = 1.2 } = {}) {
    const sphere = bounds?.isBox3 ? bounds.getBoundingSphere(new THREE.Sphere()) :
      new THREE.Sphere(new THREE.Vector3(...(bounds?.center || [0, 0, 0])), bounds?.radius || 1);
    boundsRadius = Math.max(sphere.radius, 1e-4);
    const direction = preserveDirection ? camera.position.clone().sub(controls.target).normalize() : initialDirection.clone();
    if (!Number.isFinite(direction.x) || direction.lengthSq() < 0.5) direction.copy(initialDirection);
    const target = preserveTarget ? controls.target.clone() : sphere.center;
    const vertical = THREE.MathUtils.degToRad(perspective.fov / 2);
    const halfAngle = Math.min(vertical, Math.atan(Math.tan(vertical) * width / height));
    const distance = boundsRadius * padding / Math.sin(Math.max(0.01, halfAngle));
    perspective.position.copy(target).addScaledVector(direction, distance);
    orthographic.position.copy(perspective.position);
    const span = boundsRadius * padding / Math.min(1, width / height);
    orthographic.top = span; orthographic.bottom = -span;
    orthographic.left = -span * width / height; orthographic.right = span * width / height;
    orthographic.zoom = 1; perspective.zoom = 1;
    for (const cam of [perspective, orthographic]) {
      if (!preserveDirection) cam.up.copy(up);
      cam.near = Math.max(1e-5, boundsRadius / 1000);
      cam.far = Math.max(100, boundsRadius * 200);
      cam.lookAt(target); cam.updateProjectionMatrix();
    }
    controls.minDistance = boundsRadius * 0.12;
    controls.maxDistance = boundsRadius * 60;
    syncControls(target); invalidate();
  }
  function setProjection(type) {
    if (!['perspective', 'orthographic'].includes(type) || type === projection) return;
    const previous = camera, target = controls.target.clone();
    const direction = previous.position.clone().sub(target).normalize();
    const distance = previous.position.distanceTo(target);
    const halfVertical = THREE.MathUtils.degToRad(perspective.fov / 2);
    const visibleHeight = previous.isPerspectiveCamera ? 2 * distance * Math.tan(halfVertical) / previous.zoom :
      (previous.top - previous.bottom) / previous.zoom;
    projection = type;
    camera = type === 'orthographic' ? orthographic : perspective;
    if (camera.isOrthographicCamera) {
      camera.top = visibleHeight / 2; camera.bottom = -visibleHeight / 2;
      camera.left = -visibleHeight * width / height / 2; camera.right = -camera.left;
      camera.zoom = 1;
      camera.position.copy(previous.position);
    } else {
      camera.zoom = 1;
      camera.position.copy(target).addScaledVector(direction, visibleHeight / (2 * Math.tan(halfVertical)));
    }
    camera.up.copy(previous.up); camera.quaternion.copy(previous.quaternion); camera.updateProjectionMatrix();
    rebuildControls(target); controls.update(); invalidate();
    options.onProjectionChange?.(projection);
  }
  function setViewDirection(direction) {
    const v = Array.isArray(direction) ? new THREE.Vector3(...direction) : direction.clone();
    if (![v.x, v.y, v.z].every(Number.isFinite) || !(Math.hypot(v.x, v.y, v.z) > 0)) return;
    const distance = camera.position.distanceTo(controls.target);
    camera.position.copy(controls.target).addScaledVector(v.normalize(), distance);
    
    camera.up.copy(up);
    if (Math.abs(v.dot(up)) > 0.9999) camera.up.set(0, 1, 0);
    camera.lookAt(controls.target); syncControls(); invalidate();
  }
  function getState() {
    camera.updateMatrixWorld();
    return { projection, position: camera.position.toArray(), cameraPosition: camera.position.toArray(),
      target: controls.target.toArray(), quaternion: camera.quaternion.toArray(), cameraQuaternion: camera.quaternion.toArray(),
      zoom: camera.zoom, frustumHeight: orthographic.top - orthographic.bottom, up: camera.up.toArray(), matrix: camera.matrixWorld.elements.slice(), width, height, pixelRatio: renderer.getPixelRatio() };
  }
  function restoreState(saved = {}) {
    const validVector = value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite);
    const position = saved.position ?? saved.cameraPosition;
    if (!validVector(position) || !validVector(saved.target)) return false;
    if (!(Math.hypot(...position.map((value, i) => value - saved.target[i])) > 0)) return false;
    if (saved.projection) setProjection(saved.projection);
    camera.position.fromArray(position); controls.target.fromArray(saved.target);
    if (validVector(saved.up) && Math.hypot(...saved.up) > 1e-8) camera.up.fromArray(saved.up).normalize();
    if (Number.isFinite(saved.frustumHeight) && saved.frustumHeight > 0) {
      orthographic.top = saved.frustumHeight / 2; orthographic.bottom = -saved.frustumHeight / 2;
      orthographic.right = saved.frustumHeight * width / height / 2; orthographic.left = -orthographic.right;
      orthographic.updateProjectionMatrix();
    }
    if (Number.isFinite(saved.zoom)) camera.zoom = THREE.MathUtils.clamp(saved.zoom, .08, 40);
    camera.lookAt(controls.target); camera.updateProjectionMatrix(); syncControls(); invalidate();
    return true;
  }
  function getMetrics() {
    const percentile = (values, p) => { const a = [...values].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(p * a.length))] : null; };
    let objects = 0, instances = 0, instanceBufferBytes = 0;
    scene.traverse(object => { objects++; if (object.isInstancedMesh) { instances += object.count; instanceBufferBytes += object.instanceMatrix.array.byteLength + (object.instanceColor?.array.byteLength || 0); } });
    return { renderCount, drawCalls: renderer.info.render.calls, maxDrawCalls: drawCallsMax,
      triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures, programs: renderer.info.programs?.length ?? 0, objects, instances, instanceBufferBytes,
      frameIntervalMedianMs: percentile(frameIntervals, 0.5), frameIntervalP95Ms: percentile(frameIntervals, 0.95),
      cpuRenderMedianMs: percentile(renderTimes, 0.5), cpuRenderP95Ms: percentile(renderTimes, 0.95),
      frameSamples: frameIntervals.length, contextLosses, pendingFrame: !!queued, paused, hidden, lost,
      width, height, pixelRatio: renderer.getPixelRatio() };
  }
  function pause() { paused = true; if (queued) cancelAnimationFrame(queued); queued = 0; lastFrame = 0; }
  function resume() { if (disposed) return; paused = false; resize(); invalidate(); }
  function onVisibility() { hidden = document.hidden; if (hidden) { if (queued) cancelAnimationFrame(queued); queued = 0; lastFrame = 0; } else invalidate(); }
  function onKey(event) {
    if (!['+', '=', '-', '_', '0'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === '0') { options.onReset?.(); return; }
    const factor = event.key === '+' || event.key === '=' ? 0.85 : 1 / 0.85;
    if (camera.isPerspectiveCamera) {
      const displacement = camera.position.clone().sub(controls.target);
      displacement.setLength(THREE.MathUtils.clamp(displacement.length() * factor, controls.minDistance, controls.maxDistance));
      camera.position.copy(controls.target).add(displacement);
    } else camera.zoom = THREE.MathUtils.clamp(camera.zoom / factor, controls.minZoom, controls.maxZoom);
    camera.updateProjectionMatrix(); controls.update(); invalidate();
  }
  canvas.addEventListener('keydown', onKey, { signal: abort.signal });
  canvas.addEventListener('dblclick', () => options.onReset?.(), { signal: abort.signal });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault(); lost = true; contextLosses++;
    if (queued) cancelAnimationFrame(queued); queued = 0;
    status.textContent = '图形上下文暂时中断；正在等待浏览器恢复。'; status.style.display = 'block';
    options.onContextLost?.();
  }, { signal: abort.signal });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false; status.style.display = 'none'; resize(); invalidate(); options.onContextRestored?.();
  }, { signal: abort.signal });
  document.addEventListener('visibilitychange', onVisibility, { signal: abort.signal });
  const observer = new ResizeObserver(resize); observer.observe(host);
  function dispose() {
    if (disposed) return;
    disposed = true; if (queued) cancelAnimationFrame(queued); queued = 0;
    abort.abort(); observer.disconnect(); controls.dispose();
    disposeObject(scene, { remove: false });
    renderer.renderLists.dispose(); renderer.dispose(); renderer.forceContextLoss();
    canvas.remove(); status.remove();
  }
  resize(); invalidate();
  return { scene, renderer, get camera() { return camera; }, get controls() { return controls; },
    invalidate, resize, fit, setProjection, setViewDirection, restoreState, getState, getMetrics, metrics: getMetrics,
    setAnimation(callback) { animation = callback; invalidate(); }, pause, resume, dispose };
}
