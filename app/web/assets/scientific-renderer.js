
import * as THREE from 'three';
import { ATOM_STYLE, addStudioLights, configureScientificRenderer } from './atom-visuals.js';

const contextFinishes=new WeakMap();

export function setContextGhost(materials,active,opacity=.24){
  for(const material of materials){
    if(!contextFinishes.has(material))contextFinishes.set(material,{opacity:material.opacity,transparent:material.transparent,depthWrite:material.depthWrite});
    const original=contextFinishes.get(material);
    const nextTransparent=active||original.transparent;
    if(material.transparent!==nextTransparent){material.transparent=nextTransparent;material.needsUpdate=true;}
    material.opacity=active?opacity:original.opacity;
    material.depthWrite=active?false:original.depthWrite;
  }
}

export function ScientificRenderer(options = {}) {
  
  THREE.ColorManagement.enabled = true;
  const renderer = new THREE.WebGLRenderer(options);
  configureScientificRenderer(renderer);
  const nativeRender = renderer.render.bind(renderer);
  const policies = new WeakMap(), scans = new WeakMap(), finishedMaterials = new WeakSet();
  let revision=0;
  const invalidateMaterials=()=>{revision++;};
  for(const event of ['input','change','click'])document.addEventListener(event,invalidateMaterials,true);
  renderer.invalidateScientificMaterials=invalidateMaterials;
  const nativeDispose=renderer.dispose.bind(renderer);
  renderer.dispose=()=>{for(const event of ['input','change','click'])document.removeEventListener(event,invalidateMaterials,true);nativeDispose();};
  renderer.render = function (scene, camera) {
    let policy = policies.get(scene), scan=scans.get(scene);
    const now=performance.now();
    
    
    
    const needsScan=!scan||scan.revision!==revision||now-scan.lastFrame>80||now-scan.time>250;
    if(needsScan){
    let atomCount = 0;
    scene.traverse(object => {
      if (!object.isMesh || object.geometry?.type !== 'SphereGeometry') return;
      for (const material of [].concat(object.material || [])) {
        
        
        if (!material || material.transparent || material.opacity < .999 || material.transmission > 0 || material.alphaTest > 0 || material.alphaMap || material.map || material.wireframe || material.isShaderMaterial ||
            !(material.isMeshStandardMaterial || material.isMeshPhysicalMaterial || material.isMeshPhongMaterial)) continue;
        atomCount++;
        if (finishedMaterials.has(material)) continue;
        if (material.isMeshPhongMaterial) {
          material.shininess = 45; material.specular.setRGB(.18, .18, .18);
        } else {
          material.roughness = ATOM_STYLE.roughness; material.metalness = ATOM_STYLE.metalness;
          material.envMapIntensity = 0;
          if (material.isMeshPhysicalMaterial) { material.clearcoat = 0; material.clearcoatRoughness = .38; }
        }
        material.needsUpdate = true; finishedMaterials.add(material);
      }
    });
    scan={atomCount,time:now,lastFrame:now,revision};scans.set(scene,scan);
    }else scan.lastFrame=now;
    const atomCount=scan.atomCount;
    if (atomCount && !policy) {
      
      
      const originalLights = [];
      scene.traverse(object => { if (object.isLight) { originalLights.push(object); object.visible = false; } });
      policy = { rig: addStudioLights(scene), originalLights }; policies.set(scene, policy);
    }
    if (policy) {
      
      
      policy.originalLights.forEach(light => { light.visible = false; });
      configureScientificRenderer(renderer);
    }
    renderer.domElement.dataset.visualPolicy = policy ? 'scientific-atoms' : 'source';
    renderer.domElement.dataset.litAtomMaterials = String(atomCount);
    return nativeRender(scene, camera);
  };
  return renderer;
}
ScientificRenderer.prototype = THREE.WebGLRenderer.prototype;
