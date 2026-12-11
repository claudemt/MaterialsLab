// Cell-metric classification shared by the crystallography pages.
//
// The classification depends only on the metric (lengths + angles) modulo the
// signed permutation group of the three axes:
//   * axis permutations must not matter (the old code only ever compared a=b,
//     b=c and γ=120, i.e. one fixed axis order),
//   * choosing −a instead of a flips two angles to 180°−θ, which is the same
//     lattice and must classify identically,
//   * accidental equalities (c == a for a hexagonal cell, a == b == c for a
//     rhombohedral cell) must not demote the cell to a lower system.
// Length equality is relative (fraction of the larger length), so a uniformly
// scaled cell classifies the same way. Angle tolerance is in degrees.

export const METRIC_DEFAULTS = Object.freeze({ lengthTolerance: 0.015, angleTolerance: 1.5 });
export const METRIC_SYSTEMS = Object.freeze(['invalid', 'triclinic', 'monoclinic', 'orthorhombic', 'tetragonal', 'hexagonal', 'trigonal', 'cubic']);

export function metricDeterminant(alpha, beta, gamma) {
  const d = Math.PI / 180, ca = Math.cos(alpha * d), cb = Math.cos(beta * d), cg = Math.cos(gamma * d);
  return 1 + 2 * ca * cb * cg - ca * ca - cb * cb - cg * cg;
}

export function validCellMetric(a, b, c, alpha, beta, gamma) {
  return [a, b, c, alpha, beta, gamma].every(Number.isFinite) && a > 0 && b > 0 && c > 0 &&
    alpha > 0 && alpha < 180 && beta > 0 && beta < 180 && gamma > 0 && gamma < 180 &&
    metricDeterminant(alpha, beta, gamma) > 1e-10;
}

export function classifyCellMetric(a, b, c, alpha, beta, gamma, options = {}) {
  const lengthTolerance = options.lengthTolerance ?? METRIC_DEFAULTS.lengthTolerance;
  const angleTolerance = options.angleTolerance ?? METRIC_DEFAULTS.angleTolerance;
  if (!(Number.isFinite(lengthTolerance) && lengthTolerance >= 0)) throw new RangeError('lengthTolerance must be finite and ≥ 0.');
  if (!(Number.isFinite(angleTolerance) && angleTolerance >= 0)) throw new RangeError('angleTolerance must be finite and ≥ 0.');
  if (!validCellMetric(a, b, c, alpha, beta, gamma)) return 'invalid';

  const lengths = [a, b, c], angles = [alpha, beta, gamma];
  const sameLength = (x, y) => Math.abs(x - y) <= lengthTolerance * Math.max(x, y);
  const right = angles.map(x => Math.abs(x - 90) <= angleTolerance);
  const anglesAgree = (x, y) => Math.abs(x - y) <= angleTolerance || Math.abs(x + y - 180) <= angleTolerance;
  const allRight = right.every(Boolean);
  const allEqualLengths = sameLength(a, b) && sameLength(b, c);

  if (allRight) {
    if (allEqualLengths) return 'cubic';
    if (sameLength(a, b) || sameLength(a, c) || sameLength(b, c)) return 'tetragonal';
    return 'orthorhombic';
  }

  // Hexagonal setting: exactly two right angles; the oblique angle is 120° (or
  // the equivalent 60° after reversing one basis vector) and the two axes that
  // form it have equal lengths. This is permutation invariant by construction.
  const rightCount = right.filter(Boolean).length;
  if (rightCount === 2) {
    const oblique = right.indexOf(false);
    const others = [0, 1, 2].filter(index => index !== oblique);
    const hexAngle = Math.abs(angles[oblique] - 120) <= angleTolerance || Math.abs(angles[oblique] - 60) <= angleTolerance;
    if (hexAngle && sameLength(lengths[others[0]], lengths[others[1]])) return 'hexagonal';
  }

  // Rhombohedral: three equal lengths and three angles equal up to 180°−θ
  // (the sign-flip equivalent descriptions of the same cell).
  if (allEqualLengths && anglesAgree(alpha, beta) && anglesAgree(beta, gamma)) return 'trigonal';

  if (rightCount === 2) return 'monoclinic';
  return 'triclinic';
}
