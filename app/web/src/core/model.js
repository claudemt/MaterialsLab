import * as THREE from 'three';
import { BRAVAIS, STRUCTURES, basisOffsetCartesian, RECIPROCAL_CENTERING, conventionalFromPrimitive, centeringSites } from './lattices.js';
import { applyMatrix, latticePointGroup } from './symmetry.js';
import { reciprocalVectors, toV3, fromV3, wignerSeitzData, voronoiCell, structureAtoms, coordinationShell } from './geometry.js';
import { inverse3 } from './lattice-math.js';



const OVERLAY_RECIP_RATIO = 0.96;

const wsCache = new Map();
const structureWsCache = new Map();
const structurePointGroupCache = new Map();

export function fmt(value, digits = 3) {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) < 1e-10) return '0';
  return Number(value).toFixed(digits).replace(/\.0+$|(?<=\.[0-9]*?)0+$/, '');
}

export function currentLattice(state) {
  return state.mode === 'structure' ? BRAVAIS[STRUCTURES[state.structure].bravais] : BRAVAIS[state.bravais];
}

export function directVisible(state) {
  return state.spaceView !== 'reciprocal';
}

export function reciprocalVisible(state) {
  return state.spaceView !== 'direct';
}

export function characteristicLength(vectors) {
  const lengths = vectors.map(v => toV3(v).length());
  return Math.sqrt(lengths.reduce((sum, x) => sum + x * x, 0) / Math.max(1, lengths.length));
}

export function reciprocalDisplayScale(state, lattice = currentLattice(state)) {
  if (state.spaceView !== 'overlay') return 1;
  const directUnit = characteristicLength(lattice.primitive);
  const reciprocalUnit = characteristicLength(reciprocalVectors(lattice.primitive));
  return reciprocalUnit > 1e-10 ? OVERLAY_RECIP_RATIO * directUnit / reciprocalUnit : 1;
}

export function reciprocalSceneActive(state) {
  return reciprocalVisible(state) && (
    state.showReference || state.showBZ || state.showKPath || state.showMiller ||
    state.showReciprocalPrimitiveCell || state.showReciprocalConventionalCell || state.showSymmetry
  );
}

export function basisCell(lattice) {
  return lattice.conventional;
}




export function reciprocalConventionalCell(lattice) {
  const centering = RECIPROCAL_CENTERING[lattice.centering] || 'P';
  const vectors = conventionalFromPrimitive(reciprocalVectors(lattice.primitive).map(fromV3), centering);
  return { centering, vectors, sites: centeringSites(centering) };
}

export function repeatRange(state) {
  return state.globalRepeat ? 2 : 1;
}

export function vecLatex(values, digits = 3) {
  return `\\begin{bmatrix}${values.map(x => fmt(x, digits)).join('\\\\')}\\end{bmatrix}`;
}

export function matrixLatex(matrix, digits = 3) {
  return `\\begin{bmatrix}${matrix.map(row => row.map(x => fmt(x, digits)).join('&')).join('\\\\')}\\end{bmatrix}`;
}




export function basisMatrix(vectors) {
  const [a, b, c] = vectors.map(toV3);
  return [
    [a.x, b.x, c.x],
    [a.y, b.y, c.y],
    [a.z, b.z, c.z]
  ];
}

export function multiply3(A, B) {
  return A.map(row => B[0].map((_, j) => row.reduce((sum, x, k) => sum + x * B[k][j], 0)));
}

export function det3(A) {
  return A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1])
    - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0])
    + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
}

// Shared with the lattice kernels: singularity and conditioning use a
// scale-relative criterion (|det| <= 1e-12 * ||A||^3), not a fixed absolute
// determinant. Returns null (instead of NaN) for unusable matrices so the
// UI paths keep their existing null guards.
export function inv3(A) {
  try {
    return inverse3(A);
  } catch {
    return null;
  }
}

export function latticeSymmetryIntegerMatrix(lattice, W) {
  const A = basisMatrix(lattice.primitive);
  const inverse = inv3(A);
  if (!inverse) return { ok: false, M: null };
  const M = multiply3(multiply3(inverse, W), A);
  const ok = Math.abs(Math.abs(det3(M)) - 1) < 1e-6
    && M.every(row => row.every(x => Math.abs(x - Math.round(x)) < 2e-6));
  return { ok, M };
}

export function structureSymmetryWitness(lattice, structure, W, tolerance = 2e-6) {
  if (!latticeSymmetryIntegerMatrix(lattice, W).ok) return { ok: false, t: null };
  const A = basisMatrix(lattice.primitive);
  const inverse = inv3(A);
  if (!inverse) return { ok: false, t: null };
  const sites = structure.basis.map(site => ({ label: site.label, p: toV3(basisOffsetCartesian(structure, site)) }));
  if (!sites.length) return { ok: true, t: new THREE.Vector3() };
  const p0 = sites[0];
  const Wp0 = toV3(applyMatrix(W, p0.p.toArray()));
  for (const target of sites.filter(site => site.label === p0.label)) {
    const translation = target.p.clone().sub(Wp0);
    const ok = sites.every(site => {
      const mapped = toV3(applyMatrix(W, site.p.toArray())).add(translation);
      return sites.some(candidate => {
        if (candidate.label !== site.label) return false;
        const frac = applyMatrix(inverse, mapped.clone().sub(candidate.p).toArray());
        return frac.every(x => Math.abs(x - Math.round(x)) < tolerance);
      });
    });
    if (ok) return { ok: true, t: translation };
  }
  return { ok: false, t: null };
}

const structureBasisKey = structure => structure.basis
  .map(site => `${site.label}:${basisOffsetCartesian(structure, site).map(x => +x.toFixed(12)).join(',')}`)
  .join(';');
const latticeContentKey = lattice => lattice.primitive
  .map(v => toV3(v).toArray().map(x => +x.toFixed(12)).join(','))
  .join(';');

export function structurePointGroup(lattice, structureId, tolerance = 2e-6) {
  // Content-addressed key: structure identity AND basis offsets AND the actual
  // primitive vectors (not just lattice.id), plus the witness tolerance used
  // by structureSymmetryWitness. Two different cells sharing an id can no
  // longer collide.
  const key = `spg2|${structureId}|${lattice.id}|${latticeContentKey(lattice)}|${tolerance}`;
  if (structurePointGroupCache.has(key)) return structurePointGroupCache.get(key);
  const structure = STRUCTURES[structureId];
  const base = latticePointGroup(lattice.primitive);
  const operations = structure
    ? base.operations.filter(op => structureSymmetryWitness(lattice, structure, op.W, tolerance).ok)
    : [];
  const result = Object.freeze({
    operations: Object.freeze(operations),
    order: operations.length,
    proper: operations.filter(op => op.det > 0).length,
    improper: operations.filter(op => op.det < 0).length
  });
  if (structurePointGroupCache.size >= 64) structurePointGroupCache.delete(structurePointGroupCache.keys().next().value);
  structurePointGroupCache.set(key, result);
  return result;
}

export function currentPointGroup(state, lattice = currentLattice(state)) {
  return state.mode === 'structure'
    ? structurePointGroup(lattice, state.structure)
    : latticePointGroup(lattice.primitive);
}

export function namedSymmetryValid(state, lattice, op) {
  return latticeSymmetryIntegerMatrix(lattice, op.matrix).ok
    && (state.mode !== 'structure' || structureSymmetryWitness(lattice, STRUCTURES[state.structure], op.matrix).ok);
}

export function fracToCartesian(vectors, fractions, centered = false) {
  const [a, b, c] = vectors.map(toV3);
  const r = a.clone().multiplyScalar(fractions[0]).addScaledVector(b, fractions[1]).addScaledVector(c, fractions[2]);
  if (centered) r.sub(a.clone().add(b).add(c).multiplyScalar(0.5));
  return r;
}

export function millerFamilyData(state, lattice, h, k, l) {
  if (h === 0 && k === 0 && l === 0) return { normals: [], signedCount: 0 };
  const [b1, b2, b3] = reciprocalVectors(basisCell(lattice));
  const G = b1.clone().multiplyScalar(h).addScaledVector(b2, k).addScaledVector(b3, l);
  const normals = [];
  for (const op of currentPointGroup(state, lattice).operations) {
    const n = toV3(applyMatrix(op.W, G.toArray())).normalize();
    const first = [n.x, n.y, n.z].find(x => Math.abs(x) > 1e-8) ?? 1;
    if (first < 0) n.multiplyScalar(-1);
    if (!normals.some(q => Math.abs(q.dot(n)) > 1 - 1e-7)) normals.push(n);
  }
  return { normals, signedCount: normals.length * 2 };
}

export function wignerSeitzCached(vectors) {
  const v3 = vectors.map(toV3);
  const key = JSON.stringify(v3.map(v => v.toArray().map(x => +x.toFixed(8))));
  if (!wsCache.has(key)) wsCache.set(key, wignerSeitzData(v3, 3));
  return wsCache.get(key);
}






export function structureWignerSeitzCached(lattice, structure) {
  const key = `${lattice.id}|${latticeContentKey(lattice)}|${structure.short}|${structureBasisKey(structure)}`;
  if (!structureWsCache.has(key)) {
    const atoms = structureAtoms(lattice, structure, basisOffsetCartesian, 3);
    const label = structure.basis[0].label;
    const preferred = atoms.filter(a => a.label === label);
    if (!preferred.length) throw new RangeError(`Structure ${structure.short} has no atom labelled ${label}.`);
    // Voronoi centre must be an atom of the preferred species: otherwise a
    // different element's coordination shell could be visualised by accident.
    const shell = coordinationShell(atoms, label);
    const center = shell ? shell.center : preferred.reduce((best, a) => a.position.lengthSq() < best.position.lengthSq() ? a : best, preferred[0]);
    const relative = atoms.map(a => a.position.clone().sub(center.position));
    const result = Object.freeze({ ...voronoiCell(relative, 54), center: center.position.clone(), centerLabel: center.label });
    if (structureWsCache.size >= 32) structureWsCache.delete(structureWsCache.keys().next().value);
    structureWsCache.set(key, result);
  }
  return structureWsCache.get(key);
}


export function currentWignerSeitz(state, lattice = currentLattice(state)) {
  if (state.mode !== 'structure') return wignerSeitzCached(lattice.primitive);
  return structureWignerSeitzCached(lattice, STRUCTURES[state.structure]);
}

export function reflectionAllowed(lattice, h, k, l) {
  if (lattice.centering === 'I') return (h + k + l) % 2 === 0;
  if (lattice.centering === 'F') return Math.abs(h) % 2 === Math.abs(k) % 2 && Math.abs(k) % 2 === Math.abs(l) % 2;
  if (lattice.centering === 'C') return (h + k) % 2 === 0;
  return true;
}
