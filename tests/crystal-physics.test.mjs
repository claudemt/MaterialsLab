
import assert from 'node:assert/strict';
import {
  STRUCTURES, IDEAL_HEX_RATIO, TAU, createCrystal, createCustomCrystal,
  fractionalToCartesian, cartesianToFractional, reciprocalBasis, cellVolume,
  signedCellVolume, metricTensor, neighborShells, coordination, buildSupercell,
  buildPeriodicBonds, packingFraction, interstitialSites, structureFactor,
  interplanarSpacing, braggAngle, planeSection, hexPlaneIndices,
  hexDirectionIndices, threeDirectionIndices, dot, norm, subtract
} from '../app/web/assets/crystal-core.mjs';
let assertions = 0;
const ok = (condition, message) => { assertions++; assert.ok(condition, message); };
const equal = (a, b, message) => { assertions++; assert.deepEqual(a, b, message); };
function near(actual, expected, message = '', tolerance = 1e-9) {
  assertions++;
  const error = Math.abs(actual - expected), allowed = tolerance * Math.max(Math.abs(expected), Number.MIN_VALUE);
  assert.ok(error <= allowed || expected === 0 && error < tolerance, `${message}: ${actual} != ${expected}, error ${error}`);
}
const cases = {
  bcc: { atoms: 2, counts: { M: 8 }, distance: Math.sqrt(3) / 2, packing: Math.sqrt(3) * Math.PI / 8 },
  fcc: { atoms: 4, counts: { M: 12 }, distance: 1 / Math.sqrt(2), packing: Math.PI / (3 * Math.sqrt(2)) },
  hcp: { atoms: 2, counts: { M: 12 }, distance: 1, packing: Math.PI / (3 * Math.sqrt(2)) },
  nacl: { atoms: 8, counts: { Na: 6, Cl: 6 }, distance: .5 },
  cscl: { atoms: 2, counts: { Cs: 8, Cl: 8 }, distance: Math.sqrt(3) / 2 },
  diamond: { atoms: 8, counts: { C: 4 }, distance: Math.sqrt(3) / 4, packing: Math.sqrt(3) * Math.PI / 16 },
  zns: { atoms: 8, counts: { Zn: 4, S: 4 }, distance: Math.sqrt(3) / 4 },
  wurtzite: { atoms: 4, counts: { Zn: 4, S: 4 }, distance: Math.sqrt(3 / 8) },
  fluorite: { atoms: 12, counts: { Ca: 8, F: 4 }, distance: Math.sqrt(3) / 4 },
  perovskite: { atoms: 5, counts: { A: 12, B: 6, O: 2 }, distances: { A: 1 / Math.sqrt(2), B: .5, O: .5 } }
};
for (const [id, expected] of Object.entries(cases)) {
  const crystal = createCrystal(id);
  equal(crystal.basis.length, expected.atoms, `${id} cell count`);
  for (const atom of crystal.basis) {
    const nearNeighbors = coordination(crystal, atom.index);
    equal(nearNeighbors.count, expected.counts[atom.element], `${id}/${atom.element} bulk coordination`);
    near(nearNeighbors.distance, expected.distances?.[atom.element] ?? expected.distance, `${id}/${atom.element} distance`);
    near(norm(nearNeighbors.neighbors.reduce((v, n) => v.map((x, i) => x + n.vector[i]), [0, 0, 0])), 0, `${id}/${atom.element} vector closure`);
  }
  for (const repeat of [1, 2, [2, 3, 1]]) {
    const n = Array.isArray(repeat) ? repeat.reduce((a, b) => a * b) : repeat ** 3;
    const closed = buildSupercell(crystal, { repeat, boundary: 'closed' });
    const open = buildSupercell(crystal, { repeat, boundary: 'half-open' });
    near(closed.weightedCount, expected.atoms * n, `${id} closed boundary weighting`);
    equal(open.atoms.length, expected.atoms * n, `${id} half-open bulk count`);
    equal(new Set(closed.atoms.map(a => a.position.map(v => Math.round(v * 1e9)).join(','))).size, closed.atoms.length, `${id} duplicate positions`);
  }
  if (expected.packing) near(packingFraction(crystal), expected.packing, `${id} hard-sphere packing`);
  else equal(packingFraction(crystal), null, `${id} mixed radii packing is unspecified`);
  const small = createCrystal(id, { a: 4.1e-10 });
  near(coordination(small).distance / 4.1e-10, coordination(crystal).distance, `${id} SI scale invariance`);
  near(small.volume / (4.1e-10) ** 3, crystal.volume, `${id} volume scaling`);
  const reciprocal = reciprocalBasis(small.lattice);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) near(dot(small.lattice[i], reciprocal[j]), i === j ? TAU : 0, `${id} reciprocal duality`);
}


equal(STRUCTURES.cscl.bravaisSymbol, 'cP');
equal(STRUCTURES.bcc.bravaisSymbol, 'cI');
equal(STRUCTURES.hcp.primitiveAtoms, 2);
equal(STRUCTURES.perovskite.formulaUnits, 1);
const pv = createCrystal('perovskite');
for (const atom of pv.basis.filter(a => a.element === 'O')) {
  equal(coordination(pv, atom.index, { species: 'A' }).count, 4, 'O has four A neighbors in its A shell');
  equal(coordination(pv, atom.index, { species: 'A' }).referenceCount, 4);
}


const skew = createCustomCrystal([[1, 0, 0], [10.1, .1, 0], [0, 0, 2]], [{ p: [0, 0, 0], element: 'X' }]);
const skewShell = neighborShells(skew, 0, { maxShells: 1 })[0];
near(skewShell.distance, Math.sqrt(.02), 'skew nearest distance');
equal(skewShell.count, 2, 'skew nearest degeneracy');
ok(skewShell.neighbors.some(n => Math.abs(n.translation[0]) === 10), 'search includes images beyond first translated cell');
let bruteMinimum = Infinity, bruteCount = 0;
for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) for (let k = -3; k <= 3; k++) {
  if (!i && !j && !k) continue;
  const d = Math.hypot(i + 10.1 * j, .1 * j, 2 * k);
  if (d < bruteMinimum - 1e-8) { bruteMinimum = d; bruteCount = 1; }
  else if (Math.abs(d - bruteMinimum) < 1e-8) bruteCount++;
}
near(skewShell.distance, bruteMinimum, 'independent Cartesian enumeration');
equal(skewShell.count, bruteCount, 'independent Cartesian degeneracy');
const triclinic = [[1.2, .1, -.2], [.3, 1.4, .15], [-.1, .2, .9]];
for (const lattice of [triclinic, [triclinic[1], triclinic[0], triclinic[2]]]) {
  const reciprocal = reciprocalBasis(lattice);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) near(dot(lattice[i], reciprocal[j]), i === j ? TAU : 0, 'signed reciprocal duality');
  near(Math.abs(signedCellVolume(reciprocal)), TAU ** 3 / cellVolume(lattice), 'reciprocal volume');
  const f = [.37, -.42, 1.18], roundTrip = cartesianToFractional(fractionalToCartesian(f, lattice), lattice);
  f.forEach((v, i) => near(roundTrip[i], v, 'coordinate round trip'));
  const g = metricTensor(lattice), length2 = f.reduce((s, v, i) => s + f.reduce((t, w, j) => t + v * g[i][j] * w, 0), 0);
  near(length2, norm(fractionalToCartesian(f, lattice)) ** 2, 'metric length');
}
assertions++; assert.throws(() => reciprocalBasis([[1, 0, 0], [2, 0, 0], [0, 0, 1]]), /non-singular/);
assertions++; assert.throws(() => buildSupercell(createCrystal(), { repeat: 0 }), /Repeat/);


for (const ratio of [1.45, 1.9]) {
  const hcp = createCrystal('hcp', { cOverA: ratio });
  const nearest = coordination(hcp), local = coordination(hcp, 0, { reference: true });
  equal(nearest.nearestCount, 6, 'distorted hcp strict first shell');
  equal(local.count, 12, 'distorted hcp 12-neighbor environment');
  equal(local.shells.length, 2, 'distorted hcp distance splitting');
  const inclined = Math.sqrt(1 / 3 + ratio * ratio / 4);
  const distances = local.shells.map(s => s.distance).sort((a, b) => a - b);
  near(distances[0], Math.min(1, inclined), 'hcp shorter shell');
  near(distances[1], Math.max(1, inclined), 'hcp longer shell');
}
for (const u of [.32, .42]) {
  const wz = createCrystal('wurtzite', { u }), local = coordination(wz, 0, { reference: true });
  equal(local.count, 4, 'distorted wurtzite tetrahedral neighborhood');
  equal(local.shells.length, 2, 'wurtzite axial and inclined split');
  equal(local.shells.map(s => s.count).sort(), [1, 3]);
  const expected = [u * IDEAL_HEX_RATIO, Math.sqrt(1 / 3 + IDEAL_HEX_RATIO ** 2 * (u - .5) ** 2)].sort((a, b) => a - b);
  local.shells.forEach((s, i) => near(s.distance, expected[i], 'wurtzite analytical bond lengths'));
}
for (const ratio of [1.5, 1.8]) {
  const u = .25 + 1 / (3 * ratio * ratio), wz = createCrystal('wurtzite', { cOverA: ratio, u });
  equal(coordination(wz).nearestCount, 4, 'equal-bond u(c/a) condition');
}


for (const id of Object.keys(cases)) {
  const crystal = createCrystal(id), cell = buildSupercell(crystal, { repeat: 2 });
  const bonds = buildPeriodicBonds(crystal, cell), unique = new Set();
  for (const bond of bonds) {
    const key = [bond.a, bond.b].sort((a, b) => a - b).join(',');
    ok(!unique.has(key), `${id}: duplicate visible bond`); unique.add(key);
    near(norm(subtract(bond.from, bond.to)), bond.distance, `${id}: visible edge has true length`);
    ok(bond.distance < 1.01, `${id}: no supercell-wrap artifact`);
  }
  const bulk = coordination(crystal, 0);
  equal(bulk.count, cases[id].counts[crystal.basis[0].element], `${id}: unchanged bulk coordination`);
}
const fccClosed = buildSupercell(createCrystal('fcc'), { repeat: 1 });
ok(buildPeriodicBonds(createCrystal('fcc'), fccClosed).filter(b => b.a === 0 || b.b === 0).length < 12, 'finite corner has fewer visible edges but bulk count is 12');


for (const [id, expectedCounts] of Object.entries({ fcc: [8, 4], bcc: [12, 6], hcp: [4, 2] })) {
  for (const [index, kind] of ['tetrahedral', 'octahedral'].entries()) {
    const sites = interstitialSites(createCrystal(id), kind);
    equal(sites.length, expectedCounts[index], `${id} interstitial multiplicity`);
    for (const site of sites) {
      const expectedRatio = id === 'bcc' ? kind === 'tetrahedral' ? Math.sqrt(5 / 3) - 1 : 2 / Math.sqrt(3) - 1 : kind === 'tetrahedral' ? Math.sqrt(3 / 2) - 1 : Math.sqrt(2) - 1;
      near(site.radiusRatio, expectedRatio, `${id}/${kind} exact clearance`);
      equal(site.nearestCount, id === 'bcc' && kind === 'octahedral' ? 2 : kind === 'tetrahedral' ? 4 : 6);
      if (id === 'bcc' && kind === 'octahedral') equal(site.shells[1].count, 4, 'bcc octahedral second shell');
    }
  }
}


for (let h = -3; h <= 3; h++) for (let k = -3; k <= 3; k++) for (let l = -3; l <= 3; l++) {
  const allSameParity = Math.abs(h % 2) === Math.abs(k % 2) && Math.abs(h % 2) === Math.abs(l % 2);
  const sum = h + k + l;
  near(structureFactor(createCrystal('bcc'), [h, k, l]).intensity, sum % 2 === 0 ? 4 : 0, 'bcc selection rule');
  near(structureFactor(createCrystal('fcc'), [h, k, l]).intensity, allSameParity ? 16 : 0, 'fcc selection rule');
  const diamondI = !allSameParity ? 0 : h % 2 !== 0 ? 32 : sum % 4 === 0 ? 64 : 0;
  near(structureFactor(createCrystal('diamond'), [h, k, l]).intensity, diamondI, 'diamond basis extinction');
}
near(structureFactor(createCrystal('cscl'), [1, 0, 0], { Cl: 2, Cs: 3 }).intensity, 1, 'CsCl is not body-centred translation symmetry');
near(structureFactor(createCrystal('cscl'), [1, 0, 0]).intensity, 0, 'equal weights give accidental CsCl cancellation');
near(structureFactor(createCrystal('nacl'), [1, 1, 1], { Cl: 3, Na: 1 }).intensity, 64, 'NaCl odd contrast');
near(structureFactor(createCrystal('nacl'), [2, 0, 0], { Cl: 3, Na: 1 }).intensity, 256, 'NaCl even sum');
const zp = structureFactor(createCrystal('zns'), [1, 1, 1], { Zn: 1.3, S: .7 });
const zm = structureFactor(createCrystal('zns'), [-1, -1, -1], { Zn: 1.3, S: .7 });
near(zp.real, zm.real, 'real scattering Friedel relation'); near(zp.imag, -zm.imag, 'real scattering Friedel relation');
ok(zp.normalizedIntensity >= 0 && zp.normalizedIntensity <= 1, 'normalized coherent intensity bound');


for (const hkl of [[1, 1, 1], [2, 1, 0], [-1, 2, 3]]) {
  near(interplanarSpacing(createCrystal('fcc', { a: 4e-10 }), hkl), 4e-10 / Math.hypot(...hkl), 'cubic d_hkl');
  const hcp = createCrystal('hcp', { a: 3e-10, cOverA: 1.7 }), [h, k, l] = hkl;
  const d = 3e-10 / Math.sqrt(4 * (h * h + h * k + k * k) / 3 + l * l / 1.7 ** 2);
  near(interplanarSpacing(hcp, hkl), d, 'hexagonal d_hkl');
}
const tri = planeSection(createCrystal('fcc'), [1, 1, 1]);
equal(tri.points.length, 3); near(tri.area, Math.sqrt(3) / 2, '(111) unit-cell triangle area');
const square = planeSection(createCrystal('bcc'), [0, 0, 1], { offset: .5 });
equal(square.points.length, 4); near(square.area, 1, '(001) section area');
const hexagon = planeSection(createCrystal('fcc'), [1, 1, 1], { offset: 1.5 });
equal(hexagon.points.length, 6); near(hexagon.area, 3 * Math.sqrt(3) / 4, 'central (111) hexagon area');
for (const hkl of [[1, -2, 1], [-1, 0, 0], [2, 3, -1]]) {
  const section = planeSection(triclinic, hkl, { offset: 0, repeat: [2, 1, 3] });
  section.fractional.forEach(f => near(dot(hkl, f), 0, 'general clipped plane equation'));
  section.points.forEach(p => near(dot(section.normal, subtract(p, section.center)), 0, 'general plane Cartesian normal'));
}
equal(planeSection(createCrystal(), [1, 0, 0], { offset: 3 }).points, [], 'out-of-box plane');
near(braggAngle(createCrystal('fcc', { a: 4e-10 }), [2, 0, 0], 2e-10), Math.PI / 6, 'Bragg theta in radians');
equal(braggAngle(createCrystal('fcc'), [2, 0, 0], 2), null, 'inaccessible reflection');
equal(hexPlaneIndices([1, 0, 2]), [1, 0, -1, 2]);
equal(hexDirectionIndices([1, 0, 0]), [2, -1, -1, 0]);
equal(hexDirectionIndices([1, 1, 1]), [1, 1, -2, 3]);
equal(threeDirectionIndices([2, -1, -1, 0]), [1, 0, 0]);
equal(threeDirectionIndices(hexDirectionIndices([2, -3, 4])), [2, -3, 4]);
console.log(`PASS: ${assertions} crystallographic assertions; ten prototypes, periodic skew-cell neighbors, shell splitting, interstitials, cell counting, reciprocal duality, structure factors, planes, SI scale invariance.`);
