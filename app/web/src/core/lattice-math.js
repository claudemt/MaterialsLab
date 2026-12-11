// Shared linear-algebra helpers for lattice geometry.
//
// All validity checks are finite-input checks plus tolerances that scale with
// the natural size of the input (relative determinant / condition estimates),
// so a uniformly scaled lattice is accepted or rejected consistently.

export class LatticeError extends RangeError {
  constructor(code, message) {
    super(message || code);
    this.name = 'LatticeError';
    this.code = code;
  }
}

export function det3(A) {
  return A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1])
    - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0])
    + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
}

export function multiply3(A, B) {
  return A.map(row => B[0].map((_, j) => row.reduce((sum, x, k) => sum + x * B[k][j], 0)));
}

// Inverse of a 3x3 matrix with finite-input, singularity and conditioning
// checks. Throws LatticeError with code 'non-finite' | 'singular' |
// 'ill-conditioned' instead of returning NaN/Infinity entries.
export function inverse3(A) {
  if (!Array.isArray(A) || A.length !== 3 || A.some(row => !Array.isArray(row) || row.length !== 3)) {
    throw new TypeError('inverse3 expects a 3x3 matrix of numbers.');
  }
  if (!A.every(row => row.every(Number.isFinite))) {
    throw new LatticeError('non-finite', 'Lattice basis contains non-finite entries.');
  }
  const norm = Math.hypot(...A.flat());
  if (!(norm > 0)) throw new LatticeError('singular', 'Lattice basis is the zero matrix.');
  const d = det3(A);
  if (!(Math.abs(d) > 1e-12 * norm ** 3)) {
    throw new LatticeError('singular', 'Lattice basis is singular or numerically degenerate.');
  }
  const inverse = [
    [A[1][1] * A[2][2] - A[1][2] * A[2][1], A[0][2] * A[2][1] - A[0][1] * A[2][2], A[0][1] * A[1][2] - A[0][2] * A[1][1]],
    [A[1][2] * A[2][0] - A[1][0] * A[2][2], A[0][0] * A[2][2] - A[0][2] * A[2][0], A[0][2] * A[1][0] - A[0][0] * A[1][2]],
    [A[1][0] * A[2][1] - A[1][1] * A[2][0], A[0][1] * A[2][0] - A[0][0] * A[2][1], A[0][0] * A[1][1] - A[0][1] * A[1][0]]
  ].map(row => row.map(x => x / d));
  const kappa = norm * Math.hypot(...inverse.flat());
  if (!(kappa < 1e12) || !Number.isFinite(kappa)) {
    throw new LatticeError('ill-conditioned', 'Lattice basis is too ill-conditioned for reliable geometry.');
  }
  return inverse;
}

export function columnsToMatrix(vectors) {
  const v = vectors.map(x => Array.isArray(x) ? x : [x.x, x.y, x.z]);
  return [[v[0][0], v[1][0], v[2][0]], [v[0][1], v[1][1], v[2][1]], [v[0][2], v[1][2], v[2][2]]];
}

function dot(u, v) { return u[0] * v[0] + u[1] * v[1] + u[2] * v[2]; }

function gramSchmidt(vectors) {
  const star = [], mu = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], norm = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const w = vectors[i].slice();
    for (let j = 0; j < i; j++) {
      mu[i][j] = dot(vectors[i], star[j]) / norm[j];
      for (let k = 0; k < 3; k++) w[k] -= mu[i][j] * star[j][k];
    }
    star[i] = w;
    norm[i] = dot(w, w);
    if (!(norm[i] > 0) || !Number.isFinite(norm[i])) {
      throw new LatticeError('singular', 'Lattice basis vectors are linearly dependent.');
    }
  }
  return { star, mu, norm };
}

// LLL-style reduction of the three basis columns. Returns the unimodular
// integer matrix U with A_reduced = A U. If the integer reconstruction cannot
// be certified the original basis is returned unchanged (U = I).
export function reduceLatticeBasis(A) {
  const identity = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const columns = [0, 1, 2].map(j => [A[0][j], A[1][j], A[2][j]]);
  const U = identity.map(row => row.slice());
  let gs = gramSchmidt(columns);
  const delta = 0.75;
  let k = 1, guard = 0;
  while (k < 3) {
    if (++guard > 512) {
      return { matrix: A.map(row => row.slice()), U: identity.map(row => row.slice()), reduced: false };
    }
    for (let j = k - 1; j >= 0; j--) {
      const q = Math.round(gs.mu[k][j]);
      if (q !== 0) {
        for (let i = 0; i < 3; i++) {
          columns[k][i] -= q * columns[j][i];
          U[i][k] -= q * U[i][j];
        }
        gs = gramSchmidt(columns);
      }
    }
    const lhs = gs.norm[k];
    const rhs = (delta - gs.mu[k][k - 1] ** 2) * gs.norm[k - 1];
    if (lhs >= rhs) { k++; continue; }
    [columns[k], columns[k - 1]] = [columns[k - 1], columns[k]];
    for (let i = 0; i < 3; i++) { const t = U[i][k]; U[i][k] = U[i][k - 1]; U[i][k - 1] = t; }
    gs = gramSchmidt(columns);
    k = Math.max(k - 1, 1);
  }
  const rounded = U.map(row => row.map(Math.round));
  let residual = 0;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) residual = Math.max(residual, Math.abs(U[r][c] - rounded[r][c]));
  if (residual > 1e-6 || Math.abs(Math.abs(det3(rounded)) - 1) > 1e-9) {
    return { matrix: A.map(row => row.slice()), U: identity.map(row => row.slice()), reduced: false };
  }
  return { matrix: multiply3(A, rounded), U: rounded, reduced: true };
}

// All lattice vectors A·m with 0 < |A·m| <= maxLength (plus the zero vector).
// The integer coefficient box is derived from the rows of A^{-1}, so the
// enumeration is complete for the requested physical radius regardless of how
// sheared the basis is. Throws instead of silently truncating when the
// enumeration would exceed `limit` candidates.
export function latticePointsWithin(A, maxLength, options = {}) {
  if (!Number.isFinite(maxLength) || maxLength <= 0) throw new RangeError('latticePointsWithin requires a finite positive maximum length.');
  const limit = options.limit ?? 2000000;
  const tolerance = options.tolerance ?? 1e-10;
  const inverse = inverse3(A);
  const radius = maxLength * (1 + tolerance);
  const bounds = inverse.map(row => Math.hypot(...row) * radius);
  const extents = bounds.map(b => Math.ceil(b + 1e-12));
  let estimate = 1;
  for (const e of extents) { estimate *= 2 * e + 1; if (estimate > limit) break; }
  if (estimate > limit) {
    throw new LatticeError('enumeration-limit', `Lattice enumeration would exceed ${limit} candidates; the basis is too skewed for this radius.`);
  }
  const [a0, a1, a2] = [0, 1, 2].map(j => [A[0][j], A[1][j], A[2][j]]);
  const points = [];
  for (let i = -extents[0]; i <= extents[0]; i++) {
    for (let j = -extents[1]; j <= extents[1]; j++) {
      for (let k = -extents[2]; k <= extents[2]; k++) {
        const vector = [
          a0[0] * i + a1[0] * j + a2[0] * k,
          a0[1] * i + a1[1] * j + a2[1] * k,
          a0[2] * i + a1[2] * j + a2[2] * k
        ];
        const length = Math.hypot(vector[0], vector[1], vector[2]);
        if (length > radius) continue;
        points.push({ coefficients: [i, j, k], vector, length });
      }
    }
  }
  return points;
}
