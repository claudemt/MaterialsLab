(function (host) {
  'use strict';
  // Molecular geometry kernels with explicit domain criteria.
  // Angles are returned in degrees; undefined configurations (coincident
  // atoms, zero bond vectors, collinear dihedral) return null instead of NaN
  // or a meaningless 0°/180°. All thresholds are relative to the local bond
  // lengths, so they behave identically after uniform rescaling.
  const RAD2DEG = 180 / Math.PI;
  const REL_TOL = 1e-8;

  const sub = (a, b) => a.map((x, i) => x - b[i]);
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = v => Math.hypot(...v);

  function requirePoints(name, points, count) {
    if (!Array.isArray(points) || points.length !== count) throw new TypeError(`${name} expects ${count} points.`);
    for (const p of points) {
      if (!Array.isArray(p) || p.length !== 3 || !p.every(Number.isFinite)) throw new RangeError(`${name} coordinates must be finite 3-vectors.`);
    }
  }

  function bondAngle(a, b, c) {
    requirePoints('bondAngle', [a, b, c], 3);
    const p = sub(a, b), q = sub(c, b);
    const np = norm(p), nq = norm(q), reference = Math.max(np, nq);
    if (!(reference > 0) || np <= reference * REL_TOL || nq <= reference * REL_TOL) return null;
    // atan2 form stays accurate for near-linear and near-zero angles where
    // acos(dot/(|p||q|)) loses half of the significant digits.
    return Math.atan2(norm(cross(p, q)), dot(p, q)) * RAD2DEG;
  }

  function dihedralAngle(p0, p1, p2, p3) {
    requirePoints('dihedralAngle', [p0, p1, p2, p3], 4);
    const b0 = sub(p0, p1), b1 = sub(p2, p1), b2 = sub(p3, p2);
    const n1 = norm(b1), reference = Math.max(norm(b0), n1, norm(b2));
    if (!(reference > 0)) return null;
    if (n1 <= reference * REL_TOL) return null;           // undefined rotation axis
    if (norm(b0) <= reference * REL_TOL || norm(b2) <= reference * REL_TOL) return null; // coincident neighbour
    const u = b1.map(v => v / n1);
    const v = b0.map((x, i) => x - dot(b0, u) * u[i]);
    const w = b2.map((x, i) => x - dot(b2, u) * u[i]);
    const nv = norm(v), nw = norm(w);
    // Collinear atoms leave the torsion plane undefined even though atan2(0,0)
    // would happily return 0°.
    if (nv <= norm(b0) * 1e-6 || nw <= norm(b2) * 1e-6) return null;
    return Math.atan2(dot(cross(u, v), w), dot(v, w)) * RAD2DEG;
  }

  function formatAngle(value, digits = 2) {
    return Number.isFinite(value) ? value.toFixed(digits) + '°' : '—';
  }

  const api = { bondAngle, dihedralAngle, formatAngle, RAD2DEG };
  host.MolecularGeometry = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
