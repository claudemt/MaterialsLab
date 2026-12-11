(function (host) {
  'use strict';
  // Symmetric regular-solution coexistence kernel.
  //
  // ΔGm/(RT) = a x(1−x) + x ln x + (1−x) ln(1−x),  a = Ω/(RT).
  // The binodal tangent points satisfy dGm/dx = 0 with x_R = 1 − x_L. With
  // s = ln(x/(1−x)) and 1−2x = −tanh(s/2) this becomes s = a tanh(s/2), so a
  // bounded bisection on [0, a] replaces the old fixed-endpoint scan of g'(x).
  // For a > 2 the non-trivial root exists; a ≤ 2 means the mixture is stable.
  const DEFAULT_R = 8.314e-3; // kJ/(mol·K)

  function requireFinite(name, value) {
    const x = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(x)) throw new RangeError(`${name} must be finite (received ${String(value)}).`);
    return x;
  }

  function coexistenceOrderParameter(a, iterations = 120) {
    if (!Number.isFinite(a) || !(a > 2)) return null;
    const h = s => s - a * Math.tanh(s / 2);
    let lo = 0, hi = a;
    if (!(h(hi) > 0)) throw new RangeError('Failed to bracket the coexistence order parameter.');
    for (let i = 0; i < iterations; i++) {
      const mid = 0.5 * (lo + hi);
      if (h(mid) > 0) hi = mid; else lo = mid;
    }
    return 0.5 * (lo + hi);
  }

  function binodalLeftFromRatio(a) {
    const s = coexistenceOrderParameter(a);
    return s === null ? null : 0.5 * (1 - Math.tanh(s / 2));
  }

  function binodalFromRatio(a) {
    const left = binodalLeftFromRatio(a);
    return left === null ? null : { left, right: 1 - left, orderParameter: Math.log(left / (1 - left)) * -1 };
  }

  function binodalLeft(temperature, omega, gasConstant = DEFAULT_R) {
    const T = requireFinite('temperature', temperature), Om = requireFinite('omega', omega), R = requireFinite('gasConstant', gasConstant);
    if (!(T > 0)) throw new RangeError('temperature must be > 0.');
    if (!(Om > 0)) throw new RangeError('omega must be > 0.');
    if (!(R > 0)) throw new RangeError('gasConstant must be > 0.');
    if (!(Om > 2 * R * T)) return null;
    return binodalLeftFromRatio(Om / (R * T));
  }

  // θ = T/Tc with Tc = Ω/(2R) ⇒ a = Ω/(RT) = 2/θ.
  function binodalLeftFromTemperatureRatio(theta) {
    const t = requireFinite('temperatureRatio', theta);
    if (!(t > 0)) throw new RangeError('temperatureRatio must be > 0.');
    return binodalLeftFromRatio(2 / t);
  }

  const api = { DEFAULT_R, coexistenceOrderParameter, binodalLeftFromRatio, binodalFromRatio, binodalLeft, binodalLeftFromTemperatureRatio };
  host.RegularSolutionCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
