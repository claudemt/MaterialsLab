
import * as THREE from 'three';

export const ATOM_STYLE = Object.freeze({
  ballScale: .58, roughness: .44, metalness: .02, bondRatio: .22,
  sphereSegments: Object.freeze([48, 32])
});
export const ELEMENT_COLORS = Object.freeze({
  H: '#e9edf2', C: '#75899f', N: '#629ce1', O: '#e8736d', S: '#dfc256',
  P: '#dca471', F: '#84c78c', Cl: '#65ba82', Br: '#b57b65', I: '#a58ac9',
  Fe: '#bb916b', Xe: '#89c5d2', B: '#dda28f'
});
export function atomDisplayRadius(nearestDistance, { scale = ATOM_STYLE.ballScale, elementScale = 1 } = {}) {
  if (!(nearestDistance > 0) || !(scale > 0) || !(elementScale > 0)) throw new RangeError('Atom display radii require positive distances and scales.');
  return nearestDistance * .5 * scale * elementScale;
}
export function atomMaterial(options = {}) {
  return new THREE.MeshStandardMaterial({ roughness: ATOM_STYLE.roughness, metalness: ATOM_STYLE.metalness, ...options });
}
export function bondMaterial(options = {}) {
  return new THREE.MeshStandardMaterial({ roughness: .48, metalness: .02, ...options });
}
export function configureScientificRenderer(renderer, { exposure = 1 } = {}) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposure;
}
export function addStudioLights(scene) {
  const rig = new THREE.Group(); rig.name = 'scientific-light-rig';
  const ambient = new THREE.HemisphereLight(0xe7f0ff, 0x28343f, 1.35);
  const key = new THREE.DirectionalLight(0xffffff, 2.0); key.position.set(4, -3, 8);
  
  
  rig.add(ambient, key); scene.add(rig); return rig;
}
