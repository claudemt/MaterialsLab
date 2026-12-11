
export const TAU = 2 * Math.PI;
export const IDEAL_HEX_RATIO = Math.sqrt(8 / 3);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = a => Math.hypot(...a);
export const add = (a, b) => a.map((v, i) => v + b[i]);
export const subtract = (a, b) => a.map((v, i) => v - b[i]);
export const scale = (a, s) => a.map(v => v * s);
const mod1 = v => ((v % 1) + 1) % 1;
const FCC = [[0, 0, 0], [0, .5, .5], [.5, 0, .5], [.5, .5, 0]];
const shifted = (coordinates, shift) => coordinates.map(p => p.map((x, i) => mod1(x + shift[i])));
const atomList = (points, element) => points.map(p => ({ p: [...p], element }));
const TETRA = Array.from({ length: 8 }, (_, i) => [0, 1, 2].map(j => i & (1 << j) ? .75 : .25));
const elemental = (label, color, radiusScale = 1) => ({ label, color, radiusScale });
const M = { M: elemental('原子', '#82c5de') };
const ZnS = { Zn: elemental('Zn', '#89bddb', .9), S: elemental('S', '#e4bd69') };
const parameterA = { key: 'a', symbolTeX: 'a', label: '晶格尺度', unit: 'm', default: 1, minExclusive: 0, step: null, dependsOn: ['geometry', 'distances', 'reciprocal'] };
const parameterRatio = { key: 'cOverA', symbolTeX: 'c/a', label: '六方轴比', unit: '1', default: IDEAL_HEX_RATIO, min: 1.3, max: 2.1, step: .005, dependsOn: ['geometry', 'neighbors', 'reciprocal'] };
const parameterU = { key: 'u', symbolTeX: 'u', label: '内部位移', unit: '1', default: .375, min: .28, max: .46, step: .001, dependsOn: ['basis', 'neighbors', 'structureFactor'] };


export const STRUCTURES = {
  bcc: {
    name: '体心立方', shortName: 'bcc', english: 'Body-centred cubic', bravais: '立方 I', bravaisSymbol: 'cI', spaceGroup: 'Im−3m', spaceGroupTeX: 'Im\\overline{3}m', spaceGroupNumber: 229,
    cellDescription: '常规立方晶胞', formulaUnits: 2, primitiveAtoms: 1, formula: 'M', hexagonal: false,
    species: M, referenceCoordination: { M: 8 }, coordinationTargets: { M: ['M'] }, bondPairs: [['M', 'M']],
    positions: [...atomList([[0, 0, 0], [.5, .5, .5]], 'M')],
    description: '角点与体心化学等价；体心平移属于点阵平移群。', parameters: [parameterA],
    sourceURL: 'https://aflow.org/prototype-encyclopedia/A_cI2_229_a-001/'
  },
  fcc: {
    name: '面心立方', shortName: 'fcc', english: 'Face-centred cubic', bravais: '立方 F', bravaisSymbol: 'cF', spaceGroup: 'Fm−3m', spaceGroupTeX: 'Fm\\overline{3}m', spaceGroupNumber: 225,
    cellDescription: '常规立方晶胞', formulaUnits: 4, primitiveAtoms: 1, formula: 'M', hexagonal: false,
    species: M, referenceCoordination: { M: 12 }, coordinationTargets: { M: ['M'] }, bondPairs: [['M', 'M']], positions: atomList(FCC, 'M'),
    description: '沿 [111] 的密排原子层构成 ABCABC 堆垛。', parameters: [parameterA],
    sourceURL: 'https://aflow.org/prototype-encyclopedia/A_cF4_225_a-001/'
  },
  hcp: {
    name: '六方密堆', shortName: 'hcp', english: 'Hexagonal close-packed', bravais: '六方 P', bravaisSymbol: 'hP', spaceGroup: 'P6₃/mmc', spaceGroupTeX: 'P6_3/mmc', spaceGroupNumber: 194,
    cellDescription: '六方原胞（两原子）', formulaUnits: 2, primitiveAtoms: 2, formula: 'M', hexagonal: true,
    species: M, referenceCoordination: { M: 12 }, coordinationTargets: { M: ['M'] }, bondPairs: [['M', 'M']], positions: atomList([[0, 0, 0], [2 / 3, 1 / 3, .5]], 'M'),
    description: '六方点阵加两原子基元；沿 c 轴为 ABAB 堆垛。改变轴比会使等距近邻壳层分裂。', parameters: [parameterA, parameterRatio],
    sourceURL: 'https://www.aflow.org/prototype-encyclopedia/A_hP2_194_c-001/'
  },
  nacl: {
    name: '岩盐', shortName: 'NaCl', english: 'Rock salt', bravais: '立方 F', bravaisSymbol: 'cF', spaceGroup: 'Fm−3m', spaceGroupTeX: 'Fm\\overline{3}m', spaceGroupNumber: 225,
    cellDescription: '常规立方晶胞', formulaUnits: 4, primitiveAtoms: 2, formula: 'NaCl', hexagonal: false,
    species: { Cl: elemental('Cl⁻', '#d8b574'), Na: elemental('Na⁺', '#81b9df', .78) },
    referenceCoordination: { Na: 6, Cl: 6 }, coordinationTargets: { Na: ['Cl'], Cl: ['Na'] }, bondPairs: [['Na', 'Cl']],
    positions: [...atomList(FCC, 'Cl'), ...atomList(shifted(FCC, [.5, 0, 0]), 'Na')],
    description: '两套错开半条立方棱的 fcc 子晶格；异种离子互为八面体配位。', parameters: [parameterA],
    sourceURL: 'https://www.aflow.org/prototype-encyclopedia/AB_cF8_225_a_b-001/'
  },
  cscl: {
    name: '氯化铯', shortName: 'CsCl', english: 'Caesium chloride', bravais: '立方 P', bravaisSymbol: 'cP', spaceGroup: 'Pm−3m', spaceGroupTeX: 'Pm\\overline{3}m', spaceGroupNumber: 221,
    cellDescription: '原胞（简单立方）', formulaUnits: 1, primitiveAtoms: 2, formula: 'CsCl', hexagonal: false,
    species: { Cl: elemental('Cl⁻', '#d8b574'), Cs: elemental('Cs⁺', '#8bb9e1', .95) },
    referenceCoordination: { Cs: 8, Cl: 8 }, coordinationTargets: { Cs: ['Cl'], Cl: ['Cs'] }, bondPairs: [['Cs', 'Cl']],
    positions: [...atomList([[0, 0, 0]], 'Cl'), ...atomList([[.5, .5, .5]], 'Cs')],
    description: '体心与角点化学不等价，体心位移不是点阵平移，Bravais 点阵为 P。', parameters: [parameterA],
    sourceURL: 'https://aflow.org/p/QM6B/'
  },
  diamond: {
    name: '金刚石', shortName: 'C', english: 'Diamond', bravais: '立方 F', bravaisSymbol: 'cF', spaceGroup: 'Fd−3m', spaceGroupTeX: 'Fd\\overline{3}m', spaceGroupNumber: 227,
    cellDescription: '常规立方晶胞', formulaUnits: 8, primitiveAtoms: 2, formula: 'C', hexagonal: false,
    species: { C: elemental('C', '#91c6d0') }, referenceCoordination: { C: 4 }, coordinationTargets: { C: ['C'] }, bondPairs: [['C', 'C']],
    positions: [...atomList(FCC, 'C'), ...atomList(shifted(FCC, [.25, .25, .25]), 'C')],
    description: '两套相差四分之一体对角线的 fcc 子晶格；四面体近邻夹角为 arccos(−1/3)。', parameters: [parameterA],
    sourceURL: 'https://aflow.org/p/A_cF8_227_a-001/'
  },
  zns: {
    name: '闪锌矿', shortName: 'ZnS', english: 'Zinc blende', bravais: '立方 F', bravaisSymbol: 'cF', spaceGroup: 'F−43m', spaceGroupTeX: 'F\\overline{4}3m', spaceGroupNumber: 216,
    cellDescription: '常规立方晶胞', formulaUnits: 4, primitiveAtoms: 2, formula: 'ZnS', hexagonal: false,
    species: ZnS, referenceCoordination: { Zn: 4, S: 4 }, coordinationTargets: { Zn: ['S'], S: ['Zn'] }, bondPairs: [['Zn', 'S']],
    positions: [...atomList(FCC, 'Zn'), ...atomList(shifted(FCC, [.25, .25, .25]), 'S')],
    description: '与金刚石同为四面体连接网络；两子晶格的化学有序性降低空间群对称性。', parameters: [parameterA],
    sourceURL: 'https://www.aflow.org/prototype-encyclopedia/AB_cF8_216_a_c-001/'
  },
  wurtzite: {
    name: '纤锌矿', shortName: 'w-ZnS', english: 'Wurtzite', bravais: '六方 P', bravaisSymbol: 'hP', spaceGroup: 'P6₃mc', spaceGroupTeX: 'P6_3mc', spaceGroupNumber: 186,
    cellDescription: '六方原胞（四原子）', formulaUnits: 2, primitiveAtoms: 4, formula: 'ZnS', hexagonal: true,
    species: ZnS, referenceCoordination: { Zn: 4, S: 4 }, coordinationTargets: { Zn: ['S'], S: ['Zn'] }, bondPairs: [['Zn', 'S']],
    description: '轴向键长为 uc，三条倾斜键长为 √[a²/3+c²(u−1/2)²]；相等时 u=1/4+a²/(3c²)。', parameters: [parameterA, parameterRatio, parameterU],
    sourceURL: 'https://www.aflow.org/prototype-encyclopedia/AB_hP4_186_b_b-001/'
  },
  fluorite: {
    name: '萤石', shortName: 'CaF₂', english: 'Fluorite', bravais: '立方 F', bravaisSymbol: 'cF', spaceGroup: 'Fm−3m', spaceGroupTeX: 'Fm\\overline{3}m', spaceGroupNumber: 225,
    cellDescription: '常规立方晶胞', formulaUnits: 4, primitiveAtoms: 3, formula: 'CaF₂', hexagonal: false,
    species: { Ca: elemental('Ca²⁺', '#8abbdc'), F: elemental('F⁻', '#d8c58b', .75) }, referenceCoordination: { Ca: 8, F: 4 }, coordinationTargets: { Ca: ['F'], F: ['Ca'] }, bondPairs: [['Ca', 'F']],
    positions: [...atomList(FCC, 'Ca'), ...atomList(TETRA, 'F')], description: 'fcc 阳离子子晶格的全部四面体间隙由阴离子占据；Ca–F 为 8:4 配位。', parameters: [parameterA],
    sourceURL: 'https://aflow.org/prototype-encyclopedia/AB2_cF12_225_a_c-001/'
  },
  perovskite: {
    name: '立方钙钛矿', shortName: 'ABO₃', english: 'Cubic perovskite', bravais: '立方 P', bravaisSymbol: 'cP', spaceGroup: 'Pm−3m', spaceGroupTeX: 'Pm\\overline{3}m', spaceGroupNumber: 221,
    cellDescription: '原胞（简单立方）', formulaUnits: 1, primitiveAtoms: 5, formula: 'ABO₃', hexagonal: false,
    species: { A: elemental('A 位', '#83b5da', 1.05), B: elemental('B 位', '#e0a778', .8), O: elemental('O', '#c4cf95', .72) }, referenceCoordination: { A: 12, B: 6, O: 2 }, coordinationTargets: { A: ['O'], B: ['O'], O: ['B'] }, coordinationPairs: { 'A:O': 12, 'B:O': 6, 'O:B': 2, 'O:A': 4 }, bondPairs: [['B', 'O']],
    positions: [...atomList([[0, 0, 0]], 'A'), ...atomList([[.5, .5, .5]], 'B'), ...atomList([[.5, .5, 0], [.5, 0, .5], [0, .5, .5]], 'O')],
    description: 'A 在角点，B 在体心，O 在面心；共顶点 BO₆ 八面体构成三维网络。此原型固定为理想立方相。', parameters: [parameterA],
    sourceURL: 'https://www.aflow.org/p/AB3C_cP5_221_a_c_b-001/'
  }
};

function vector3(value, name = 'vector') {
  if (!Array.isArray(value) || value.length !== 3 || !value.every(Number.isFinite)) throw new TypeError(`${name} must contain three finite numbers`);
  return value;
}
export function signedCellVolume(lattice) {
  if (!Array.isArray(lattice) || lattice.length !== 3) throw new TypeError('Three lattice vectors are required');
  lattice.forEach((v, i) => vector3(v, `a${i + 1}`));
  return dot(lattice[0], cross(lattice[1], lattice[2]));
}
function validateLattice(lattice) {
  const volume = signedCellVolume(lattice);
  const size = lattice.map(norm).reduce((a, b) => a * b, 1);
  if (!(size > 0) || !Number.isFinite(size) || Math.abs(volume) / size < 1e-12) throw new RangeError('The lattice must be non-singular and numerically resolved');
  return volume;
}
export function cellVolume(lattice) { return Math.abs(validateLattice(lattice)); }
export function fractionalToCartesian(frac, lattice) {
  vector3(frac, 'fractional coordinate');
  return [0, 1, 2].map(j => frac[0] * lattice[0][j] + frac[1] * lattice[1][j] + frac[2] * lattice[2][j]);
}
export function reciprocalBasis(lattice) {
  const volume = validateLattice(lattice);
  return [cross(lattice[1], lattice[2]), cross(lattice[2], lattice[0]), cross(lattice[0], lattice[1])].map(v => scale(v, TAU / volume));
}
export function cartesianToFractional(position, lattice) {
  vector3(position, 'Cartesian coordinate');
  return reciprocalBasis(lattice).map(b => dot(b, position) / TAU);
}
export function metricTensor(lattice) { return lattice.map(a => lattice.map(b => dot(a, b))); }

export function createCustomCrystal(lattice, basis, metadata = {}) {
  const vectors = lattice.map(v => [...v]);
  validateLattice(vectors);
  if (!Array.isArray(basis) || !basis.length) throw new TypeError('A nonempty basis is required');
  const atoms = basis.map((atom, index) => {
    const p = vector3(atom.p ?? atom.fractional, 'basis coordinate').map(mod1);
    const element = String(atom.element ?? atom.species ?? 'M');
    return { p, fractional: p, element, species: element, index };
  });
  const seen = new Set();
  for (const atom of atoms) {
    const key = atom.p.map(v => Math.round(v * 1e10)).join(',');
    if (seen.has(key)) throw new RangeError('Distinct basis atoms may not occupy the same site');
    seen.add(key);
  }
  const species = metadata.species ?? Object.fromEntries([...new Set(atoms.map(a => a.element))].map(e => [e, elemental(e, '#82c5de')]));
  return { id: metadata.id ?? 'custom', definition: metadata, lattice: vectors, basis: atoms, atoms, parameters: metadata.parametersValues ?? {}, species, volume: cellVolume(vectors), reciprocal: reciprocalBasis(vectors), metric: metricTensor(vectors) };
}
export function createCrystal(id = 'fcc', parameters = {}) {
  const definition = STRUCTURES[id];
  if (!definition) throw new RangeError(`Unknown crystal prototype: ${id}`);
  const a = parameters.a ?? 1, cOverA = parameters.cOverA ?? IDEAL_HEX_RATIO, u = parameters.u ?? .375;
  if (!Number.isFinite(a) || a <= 0) throw new RangeError('a must be positive');
  if (!Number.isFinite(cOverA) || cOverA <= 0) throw new RangeError('c/a must be positive');
  if (!Number.isFinite(u) || u <= 0 || u >= .5) throw new RangeError('Wurtzite u must lie strictly between 0 and 1/2');
  const lattice = definition.hexagonal ? [[a, 0, 0], [-a / 2, Math.sqrt(3) * a / 2, 0], [0, 0, a * cOverA]] : [[a, 0, 0], [0, a, 0], [0, 0, a]];
  const positions = id === 'wurtzite' ? [...atomList([[0, 0, 0], [2 / 3, 1 / 3, .5]], 'Zn'), ...atomList([[0, 0, u], [2 / 3, 1 / 3, .5 + u]], 'S')] : definition.positions;
  const crystal = createCustomCrystal(lattice, positions, definition);
  crystal.id = id;
  crystal.parameters = { a, cOverA, u };
  return crystal;
}


function neighborsWithin(crystal, centerFractional, radius, options = {}) {
  const reciprocal = crystal.reciprocal ?? reciprocalBasis(crystal.lattice);
  const componentBounds = reciprocal.map(b => radius * norm(b) / TAU);
  const wanted = options.species == null ? null : new Set(Array.isArray(options.species) ? options.species : [options.species]);
  const candidates = [];
  let examined = 0;
  const maximum = options.maxCandidates ?? 500000;
  const scaleLength = Math.min(...crystal.lattice.map(norm));
  const zeroTolerance = scaleLength * 1e-10;
  for (const atom of crystal.basis) {
    if (wanted && !wanted.has(atom.element)) continue;
    const offset = subtract(atom.p, centerFractional);
    const lower = offset.map((x, i) => Math.ceil(-componentBounds[i] - x - 1e-10));
    const upper = offset.map((x, i) => Math.floor(componentBounds[i] - x + 1e-10));
    const number = upper.reduce((n, v, i) => n * Math.max(0, v - lower[i] + 1), 1);
    examined += number;
    if (examined > maximum) throw new RangeError('Neighbor query exceeds the candidate limit; reduce radius or use a better-conditioned lattice basis');
    for (let i = lower[0]; i <= upper[0]; i++) for (let j = lower[1]; j <= upper[1]; j++) for (let k = lower[2]; k <= upper[2]; k++) {
      const translation = [i, j, k], deltaFractional = add(offset, translation);
      const vector = fractionalToCartesian(deltaFractional, crystal.lattice), distance = norm(vector);
      if (distance <= zeroTolerance || distance > radius * (1 + 1e-10)) continue;
      const fractional = add(atom.p, translation);
      candidates.push({ basisIndex: atom.index, element: atom.element, species: atom.element, translation, deltaFractional, vector, fractional, position: fractionalToCartesian(fractional, crystal.lattice), distance });
    }
  }
  return candidates.sort((a, b) => a.distance - b.distance || a.basisIndex - b.basisIndex || a.translation[0] - b.translation[0] || a.translation[1] - b.translation[1] || a.translation[2] - b.translation[2]);
}
function groupShells(neighbors, tolerance = 1e-7) {
  const shells = [];
  for (const neighbor of neighbors) {
    let shell = shells[shells.length - 1];
    if (!shell || Math.abs(neighbor.distance - shell.distance) > shell.distance * tolerance) {
      shell = { distance: neighbor.distance, count: 0, neighbors: [] };
      shells.push(shell);
    }
    shell.neighbors.push(neighbor);
    shell.count++;
  }
  return shells;
}
export function neighborShellsAt(crystal, centerFractional, options = {}) {
  vector3(centerFractional, 'center');
  const maxShells = options.maxShells ?? 4;
  if (!Number.isInteger(maxShells) || maxShells < 1 || maxShells > 100) throw new RangeError('maxShells must be an integer from 1 to 100');
  if (options.species != null) {
    const names = Array.isArray(options.species) ? options.species : [options.species];
    if (!names.some(name => crystal.basis.some(a => a.element === name))) return [];
  }
  let radius = options.maxDistance ?? Math.min(...crystal.lattice.map(norm)) * 1.01;
  if (!Number.isFinite(radius) || radius <= 0) throw new RangeError('Neighbor radius must be positive');
  for (let attempt = 0; attempt < 24; attempt++) {
    const shells = groupShells(neighborsWithin(crystal, centerFractional, radius, options), options.tolerance ?? 1e-7);
    if (shells.length >= maxShells || options.maxDistance != null) return shells.slice(0, maxShells);
    radius *= 1.6;
  }
  throw new RangeError('Unable to complete the requested periodic neighbor shells');
}
export function neighborShells(crystal, basisIndex = 0, options = {}) {
  if (!Number.isInteger(basisIndex) || !crystal.basis[basisIndex]) throw new RangeError('Invalid basis index');
  return neighborShellsAt(crystal, crystal.basis[basisIndex].p, options);
}
export function coordination(crystal, basisIndex = 0, options = {}) {
  const atom = crystal.basis[basisIndex];
  if (!atom) throw new RangeError('Invalid basis index');
  const targetSpecies = options.species ?? crystal.definition.coordinationTargets?.[atom.element] ?? [atom.element];
  const targetList = Array.isArray(targetSpecies) ? targetSpecies : [targetSpecies];
  const standardTargets = crystal.definition.coordinationTargets?.[atom.element] ?? [atom.element];
  const sameTargets = targetList.length === standardTargets.length && targetList.every(x => standardTargets.includes(x));
  const pairReference = targetList.length === 1 ? crystal.definition.coordinationPairs?.[`${atom.element}:${targetList[0]}`] : null;
  const referenceCount = pairReference ?? (sameTargets ? crystal.definition.referenceCoordination?.[atom.element] ?? null : null);
  const shellCount = options.shellCount ?? 1;
  const available = neighborShells(crystal, basisIndex, { ...options, species: targetSpecies, maxShells: options.reference ? Math.max(4, shellCount) : shellCount });
  let shells = available.slice(0, shellCount);
  if (options.reference && referenceCount) {
    shells = [];
    let count = 0;
    for (const shell of available) { shells.push(shell); count += shell.count; if (count >= referenceCount) break; }
  }
  const neighbors = shells.flatMap(shell => shell.neighbors);
  return { element: atom.element, targetSpecies, count: neighbors.length, nearestCount: available[0]?.count ?? 0, referenceCount, distance: available[0]?.distance ?? null, shells, neighbors };
}
function repeats(value) {
  const result = Array.isArray(value) ? [...value] : [value, value, value];
  if (result.length !== 3 || !result.every(x => Number.isInteger(x) && x > 0 && x <= 32)) throw new RangeError('Repeat counts must be integers from 1 to 32');
  return result;
}
export function buildSupercell(crystal, options = {}) {
  if (options.boundary != null && !['closed', 'half-open'].includes(options.boundary)) throw new RangeError('Boundary must be closed or half-open');
  const repeat = repeats(options.repeat ?? 2), closed = (options.boundary ?? 'closed') === 'closed';
  const estimate = repeat.reduce((p, n) => p * (n + (closed ? 1 : 0)), crystal.basis.length);
  if (estimate > (options.maxAtoms ?? 50000)) throw new RangeError('Supercell exceeds the display atom limit');
  const atoms = [];
  for (const basis of crystal.basis) {
    const upper = repeat.map((n, axis) => n - 1 + (closed && Math.abs(basis.p[axis]) < 1e-10 ? 1 : 0));
    for (let i = 0; i <= upper[0]; i++) for (let j = 0; j <= upper[1]; j++) for (let k = 0; k <= upper[2]; k++) {
      const translation = [i, j, k], fractional = add(basis.p, translation);
      const boundaryAxes = closed ? fractional.filter((f, axis) => Math.abs(f) < 1e-10 || Math.abs(f - repeat[axis]) < 1e-10).length : 0;
      atoms.push({ id: `${basis.index}:${i},${j},${k}`, basisIndex: basis.index, element: basis.element, species: basis.element, fractional, p: fractional, translation, position: fractionalToCartesian(fractional, crystal.lattice), boundaryWeight: 2 ** (-boundaryAxes) });
    }
  }
  const corners = Array.from({ length: 8 }, (_, mask) => fractionalToCartesian(repeat.map((n, i) => mask & (1 << i) ? n : 0), crystal.lattice));
  const bounds = { min: [0, 1, 2].map(j => Math.min(...corners.map(p => p[j]))), max: [0, 1, 2].map(j => Math.max(...corners.map(p => p[j]))) };
  return { atoms, lattice: crystal.lattice, repeat, boundary: closed ? 'closed' : 'half-open', center: fractionalToCartesian(repeat.map(n => n / 2), crystal.lattice), bounds, corners, weightedCount: atoms.reduce((n, a) => n + a.boundaryWeight, 0), bulkCount: repeat.reduce((p, n) => p * n, crystal.basis.length) };
}
export function buildPeriodicBonds(crystal, supercell, options = {}) {
  const pairs = options.pairs ?? crystal.definition.bondPairs ?? [];
  const shellCount = options.shells ?? 1;
  const recipes = new Map();
  for (const atom of crystal.basis) {
    const targets = [...new Set(pairs.flatMap(([a, b]) => a === atom.element ? [b] : b === atom.element ? [a] : []))];
    if (!targets.length) { recipes.set(atom.index, []); continue; }
    const neighbors = targets.flatMap(species => coordination(crystal, atom.index, { species, shellCount, reference: options.reference ?? false }).neighbors);
    recipes.set(atom.index, neighbors);
  }
  const index = new Map(supercell.atoms.map((atom, i) => [atom.id, i])), seen = new Set(), result = [];
  for (let a = 0; a < supercell.atoms.length; a++) {
    const atom = supercell.atoms[a];
    for (const neighbor of recipes.get(atom.basisIndex)) {
      const translation = add(atom.translation, neighbor.translation), id = `${neighbor.basisIndex}:${translation.join(',')}`;
      const b = index.get(id);
      if (b == null || b === a) continue;
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      if (seen.has(key)) continue;
      seen.add(key);
      result.push({ a, b, from: atom.position, to: supercell.atoms[b].position, distance: neighbor.distance, pair: [atom.element, neighbor.element] });
    }
  }
  return result;
}
export function equalSpherePacking(crystal) {
  if (new Set(crystal.basis.map(a => a.element)).size !== 1) return null;
  const minimumDistance = Math.min(...crystal.basis.map(a => neighborShells(crystal, a.index, { maxShells: 1 })[0].distance));
  const radius = minimumDistance / 2;
  return { fraction: crystal.basis.length * 4 * Math.PI * radius ** 3 / (3 * crystal.volume), radius, minimumDistance, assumption: '等径刚性球；半径取全体最近距离的一半；不含电子密度或真实原子半径模型。' };
}
export function packingFraction(crystal) { return equalSpherePacking(crystal)?.fraction ?? null; }

export function reciprocalVector(crystalOrLattice, hkl) {
  vector3(hkl, 'Miller indices');
  const lattice = Array.isArray(crystalOrLattice) ? crystalOrLattice : crystalOrLattice.lattice;
  return fractionalToCartesian(hkl, reciprocalBasis(lattice));
}
export function interplanarSpacing(crystalOrLattice, hkl) {
  const length = norm(reciprocalVector(crystalOrLattice, hkl));
  if (!(length > 0)) throw new RangeError('(000) does not define a plane spacing');
  return TAU / length;
}
export function braggAngle(crystalOrLattice, hkl, wavelength) {
  if (!(wavelength > 0) || !Number.isFinite(wavelength)) throw new RangeError('Wavelength must be positive');
  const sine = wavelength / (2 * interplanarSpacing(crystalOrLattice, hkl));
  return sine <= 1 + 1e-12 ? Math.asin(Math.min(1, sine)) : null;
}
export function structureFactor(crystal, hkl, weights = {}) {
  vector3(hkl, 'Miller indices');
  let real = 0, imag = 0, absoluteSum = 0;
  const terms = crystal.basis.map(atom => {
    const weight = typeof weights === 'function' ? weights(atom, hkl) : weights[atom.element] ?? 1;
    const re = typeof weight === 'number' ? weight : weight.real ?? 0, im = typeof weight === 'number' ? 0 : weight.imag ?? 0;
    if (!Number.isFinite(re) || !Number.isFinite(im)) throw new RangeError('Scattering weights must be finite');
    const phase = TAU * dot(hkl, atom.p), r = re * Math.cos(phase) - im * Math.sin(phase), i = re * Math.sin(phase) + im * Math.cos(phase);
    real += r; imag += i; absoluteSum += Math.hypot(re, im);
    return { basisIndex: atom.index, element: atom.element, phase, real: r, imag: i };
  });
  
  if (Math.abs(real) < absoluteSum * 1e-13) real = 0;
  if (Math.abs(imag) < absoluteSum * 1e-13) imag = 0;
  const intensity = real * real + imag * imag;
  return { real, imag, intensity, amplitude: Math.sqrt(intensity), normalizedIntensity: absoluteSum ? intensity / absoluteSum ** 2 : 0, terms };
}


export function planeSection(crystalOrLattice, hkl, options = {}) {
  vector3(hkl, 'Miller indices');
  const lattice = Array.isArray(crystalOrLattice) ? crystalOrLattice : crystalOrLattice.lattice;
  const repeat = repeats(options.repeat ?? 1), offset = options.offset ?? 1;
  if (!Number.isFinite(offset) || norm(hkl) === 0) throw new RangeError('A plane requires finite offset and nonzero indices');
  const vertices = Array.from({ length: 8 }, (_, mask) => repeat.map((n, i) => mask & (1 << i) ? n : 0));
  const pointsFractional = [], tolerance = 1e-10 * Math.max(1, ...hkl.map(Math.abs), Math.abs(offset));
  const collect = p => { if (!pointsFractional.some(q => norm(subtract(p, q)) < 1e-9)) pointsFractional.push(p); };
  for (let mask = 0; mask < 8; mask++) for (let axis = 0; axis < 3; axis++) {
    if (mask & (1 << axis)) continue;
    const a = vertices[mask], b = vertices[mask | (1 << axis)], da = dot(hkl, a) - offset, db = dot(hkl, b) - offset;
    if (Math.abs(da) <= tolerance) collect([...a]);
    if (Math.abs(db) <= tolerance) collect([...b]);
    if (da * db < 0) collect(add(a, scale(subtract(b, a), da / (da - db))));
  }
  const normal = scale(reciprocalVector(lattice, hkl), 1 / norm(reciprocalVector(lattice, hkl)));
  const centerFractional = pointsFractional.length ? pointsFractional.reduce((p, q) => add(p, q), [0, 0, 0]).map(v => v / pointsFractional.length) : [0, 0, 0];
  const center = fractionalToCartesian(centerFractional, lattice);
  const reference = Math.abs(normal[2]) < .9 ? [0, 0, 1] : [0, 1, 0], e1 = scale(cross(reference, normal), 1 / norm(cross(reference, normal))), e2 = cross(normal, e1);
  pointsFractional.sort((a, b) => {
    const pa = subtract(fractionalToCartesian(a, lattice), center), pb = subtract(fractionalToCartesian(b, lattice), center);
    return Math.atan2(dot(pa, e2), dot(pa, e1)) - Math.atan2(dot(pb, e2), dot(pb, e1));
  });
  const points = pointsFractional.map(p => fractionalToCartesian(p, lattice));
  let twiceArea = [0, 0, 0];
  for (let i = 0; i < points.length; i++) twiceArea = add(twiceArea, cross(subtract(points[i], center), subtract(points[(i + 1) % points.length], center)));
  return { points, fractional: pointsFractional, normal, center, centerFractional, spacing: interplanarSpacing(lattice, hkl), area: norm(twiceArea) / 2, offset };
}

export function hexPlaneIndices(hkl) { vector3(hkl, 'three plane indices'); return [hkl[0], hkl[1], -hkl[0] - hkl[1], hkl[2]]; }
const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
const reduceIndices = values => { const divisor = values.reduce((d, n) => gcd(d, n), 0) || 1; return values.map(n => n / divisor); };
export function hexDirectionIndices(uvw) {
  vector3(uvw, 'direction indices');
  if (!uvw.every(Number.isInteger) || uvw.every(v => v === 0)) throw new RangeError('Direction indices must be nonzero integers');
  const [u, v, w] = uvw;
  return reduceIndices([2 * u - v, 2 * v - u, -u - v, 3 * w]);
}
export function threeDirectionIndices(uvtw) {
  if (!Array.isArray(uvtw) || uvtw.length !== 4 || !uvtw.every(Number.isInteger) || uvtw.every(v => v === 0) || uvtw[0] + uvtw[1] + uvtw[2] !== 0) throw new RangeError('Four direction indices require u+v+t=0');
  return reduceIndices([uvtw[0] - uvtw[2], uvtw[1] - uvtw[2], uvtw[3]]);
}

export const RADIUS_RATIO_LIMITS = {
  tetrahedral: { coordination: 4, ratio: Math.sqrt(3 / 2) - 1, symbolTeX: '\\sqrt{3/2}-1', label: '正四面体空隙' },
  octahedral: { coordination: 6, ratio: Math.sqrt(2) - 1, symbolTeX: '\\sqrt{2}-1', label: '正八面体空隙' },
  cubic: { coordination: 8, ratio: Math.sqrt(3) - 1, symbolTeX: '\\sqrt{3}-1', label: '立方空隙' }
};
export function interstitialSites(crystal, kind = 'tetrahedral') {
  if (!['tetrahedral', 'octahedral'].includes(kind)) throw new RangeError('Unknown interstitial site type');
  if (!['fcc', 'bcc', 'hcp'].includes(crystal.id)) return [];
  let positions;
  if (crystal.id === 'fcc') positions = kind === 'tetrahedral' ? TETRA : [[.5, .5, .5], [.5, 0, 0], [0, .5, 0], [0, 0, .5]];
  if (crystal.id === 'bcc') {
    if (kind === 'octahedral') positions = [[.5, 0, 0], [0, .5, 0], [0, 0, .5], [.5, .5, 0], [.5, 0, .5], [0, .5, .5]];
    else {
      positions = [];
      for (let half = 0; half < 3; half++) for (let quarter = 0; quarter < 3; quarter++) {
        if (half === quarter) continue;
        for (const q of [.25, .75]) { const p = [0, 0, 0]; p[half] = .5; p[quarter] = q; positions.push(p); }
      }
    }
  }
  if (crystal.id === 'hcp') positions = kind === 'octahedral' ? [[1 / 3, 2 / 3, .25], [1 / 3, 2 / 3, .75]] : [[2 / 3, 1 / 3, .125], [2 / 3, 1 / 3, .875], [0, 0, .375], [0, 0, .625]];
  const hostRadius = equalSpherePacking(crystal).radius;
  return positions.map((p, index) => {
    const shells = neighborShellsAt(crystal, p, { maxShells: 3 });
    const clearanceRadius = shells[0].distance - hostRadius;
    return { index, kind, p: [...p], fractional: [...p], position: fractionalToCartesian(p, crystal.lattice), shells, nearestCount: shells[0].count, referenceCoordination: kind === 'tetrahedral' ? 4 : 6, hostRadius, clearanceRadius, radiusRatio: clearanceRadius / hostRadius, referenceSite: crystal.id === 'hcp' && Math.abs(crystal.parameters.cOverA - IDEAL_HEX_RATIO) > 1e-7 };
  });
}
