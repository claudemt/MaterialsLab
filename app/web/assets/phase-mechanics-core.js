/* =========================================================================
   phase-mechanics-core.js
   Shared, DOM-free numerical kernels for the phase-diagram / transformation /
   mechanics teaching models.  Every kernel here is also exercised by
   tests/test_p1_phase_mechanics.mjs with synthetic data.

   Contract notes (P1 fixes):
   - phase fractions are physical state: never zeroed or clipped for display;
     invalid ties are reported with modelInvalid instead of being hidden;
   - scans contain all stationary points of the underlying polynomial and
     solve on analytic monotone intervals;
   - threshold criteria (Born, K_max, triple point) are shared by compute,
     observables and drawing;
   - integration never moves volume beyond the requested time interval.
   ========================================================================= */
(function (host) {
  'use strict';

  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function clamp01(x) { x = isFinite(x) ? x : 0; return Math.max(0, Math.min(1, x)); }
  function near(a, b, tol) { return Math.abs(a - b) <= tol; }

  /* -----------------------------------------------------------------------
     ML-28  integer helpers: gcd(0,0) = 0, so a (0,0,n) normal reduces fully.
     ----------------------------------------------------------------------- */
  function gcd(a, b) {
    a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b));
    while (b) { var t = b; b = a % b; a = t; }
    return a;                       // 0 only when both inputs are 0
  }
  function lcm(a, b) {
    a = Math.abs(Math.round(a)); b = Math.abs(Math.round(b));
    if (a === 0 || b === 0) return 0;
    return a / gcd(a, b) * b;
  }
  /* rx/ry/rz are rationals [num, den]; returns primitive orientation + the
     unreduced integer reflection indices + the equation constant mult
     (h X' + k Y' + l Z' = mult, e.g. 2z = 1 -> z = 1/2). */
  function reduceRecip(rx, ry, rz) {
    var dens = [rx[1], ry[1], rz[1]];
    var L = lcm(lcm(dens[0], dens[1]), dens[2]);
    if (!(L > 0)) return null;
    var H = rx[0] * L / rx[1], K = ry[0] * L / ry[1], Lz = rz[0] * L / rz[1];
    if (!isFinite(H) || !isFinite(K) || !isFinite(Lz)) return null;
    if (H === 0 && K === 0 && Lz === 0) return null;       // reject zero normal
    var g = gcd(gcd(H, K), Lz);
    if (!(g > 0)) return null;
    return {
      h: H / g, k: K / g, l: Lz / g, mult: L / g,
      diffraction: [H, K, Lz], reflection: [H, K, Lz],
      coplanarLevel: L / g
    };
  }

  /* -----------------------------------------------------------------------
     ML-27  N-slit array factor and its first sidelobe (same kernel as curve)
     ----------------------------------------------------------------------- */
  function gratingArrayFactor(q, N) {
    if (!(N >= 1)) return NaN;
    var s = Math.sin(N * q / 2), t = Math.sin(q / 2);
    var ratio = Math.abs(t) < 1e-14 ? 1 : s / (N * t);
    return ratio * ratio;
  }
  function gratingSidelobe(N) {
    N = Math.round(N);
    if (!(N >= 2)) return { ratio: 0, q: NaN, x: NaN };
    // first sidelobe lies between the 1st and 2nd zeros q = 2π/N, 4π/N
    var lo = 2 * Math.PI / N, hi = 4 * Math.PI / N;
    var bestQ = lo, best = -1, i;
    for (i = 1; i < 120; i++) {
      var q = lo + (hi - lo) * i / 120;
      var v = gratingArrayFactor(q, N);
      if (v > best) { best = v; bestQ = q; }
    }
    // golden-section refinement on the bracket around the scan maximum
    var dq = (hi - lo) / 120, a = Math.max(lo, bestQ - dq), b = Math.min(hi, bestQ + dq);
    var gr = (Math.sqrt(5) - 1) / 2;
    var c = b - gr * (b - a), d = a + gr * (b - a);
    var fc = gratingArrayFactor(c, N), fd = gratingArrayFactor(d, N);
    for (i = 0; i < 90; i++) {
      if (fc > fd) { b = d; d = c; fd = fc; c = b - gr * (b - a); fc = gratingArrayFactor(c, N); }
      else { a = c; c = d; fc = fd; d = a + gr * (b - a); fd = gratingArrayFactor(d, N); }
    }
    var qm = 0.5 * (a + b);
    return { ratio: gratingArrayFactor(qm, N), q: qm, x: qm / 2 };
  }

  /* -----------------------------------------------------------------------
     ML-20  Ternary eutectic liquidus + corner-ray lever rule
     ----------------------------------------------------------------------- */
  function triBary(x0, y0, T0, x1, y1, T1, x2, y2, T2, px, py) {
    var denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
    if (Math.abs(denom) < 1e-12) return null;
    var l0 = ((y1 - y2) * (px - x2) + (x2 - x1) * (py - y2)) / denom;
    var l1 = ((y2 - y0) * (px - x2) + (x0 - x2) * (py - y2)) / denom;
    var l2 = 1 - l0 - l1;
    if (l0 < -1e-9 || l1 < -1e-9 || l2 < -1e-9) return null;
    return l0 * T0 + l1 * T1 + l2 * T2;
  }
  function ternaryLiquidusTemp(PD, cA, cB, cC) {
    var t = ternarySubTriangle(PD, cA, cB, cC);
    if (t) return t.T;
    return (cA / 100) * PD.T_A + (cB / 100) * PD.T_B + (cC / 100) * PD.T_C;
  }
  function ternarySubTriangle(PD, cA, cB, cC) {
    var E = PD.E, eAB = PD.eAB, eBC = PD.eBC, eCA = PD.eCA;
    var tris = [
      [PD.T_A, { A: 100, B: 0 }, eAB.T, eAB, E.T, E, 'alpha'],
      [PD.T_A, { A: 100, B: 0 }, E.T, E, eCA.T, eCA, 'alpha'],
      [PD.T_B, { A: 0, B: 100 }, eAB.T, eAB, E.T, E, 'beta'],
      [PD.T_B, { A: 0, B: 100 }, E.T, E, eBC.T, eBC, 'beta'],
      [PD.T_C, { A: 0, B: 0 }, eCA.T, eCA, E.T, E, 'gamma'],
      [PD.T_C, { A: 0, B: 0 }, E.T, E, eBC.T, eBC, 'gamma']
    ];
    for (var i = 0; i < tris.length; i++) {
      var tr = tris[i];
      var t = triBary(tr[1].A, tr[1].B, tr[0], tr[3].A, tr[3].B, tr[2], tr[5].A, tr[5].B, tr[4], cA, cB);
      if (t !== null) return { T: t, primary: tr[6], index: i };
    }
    return null;
  }
  function ternaryCorner(PD, cA, cB, cC) {
    var sub = ternarySubTriangle(PD, cA, cB, cC);
    if (sub) return sub.primary;
    return ternaryMaxCorner(cA, cB, cC);
  }
  function ternaryMaxCorner(cA, cB, cC) {
    var m = Math.max(cA, cB, cC);
    if (m === cA) return 'alpha';
    if (m === cB) return 'beta';
    return 'gamma';
  }
  function ternarySolidRegion(PD, cA, cB, cC) {
    if (cA < 55 && cB < 55 && cC < 55) return 'abg';
    var maxC = Math.max(cA, cB, cC);
    if (maxC === cA) {
      if (cB > cC && cA < 75) return 'ab';
      if (cC > cB && cA < 75) return 'ga';
      return 'alpha';
    }
    if (maxC === cB) {
      if (cA > cC && cB < 75) return 'ab';
      if (cC > cA && cB < 75) return 'bg';
      return 'beta';
    }
    if (cA > cB && cC < 75) return 'ga';
    if (cB > cA && cC < 75) return 'bg';
    return 'gamma';
  }
  /* Lever rule on the ray from the primary corner through the alloy.
     Solid end = pure corner; liquid end = composition where liquidus = T.
     fL = u_P / u_T (0 at a pure corner, 1 at the liquidus). */
  function ternaryLiquidState(PD, cA, cB, cC, T) {
    var tL = ternaryLiquidusTemp(PD, cA, cB, cC);
    var out = { tL: tL, fL: 1, uP: 0, uT: NaN, liquidComp: null, limit: null };
    if (!(T < tL)) { out.limit = 'liquid'; return out; }
    if (T <= PD.E.T) { out.fL = 0; out.limit = 'below-eutectic'; return out; }
    var corner = ternaryCorner(PD, cA, cB, cC);
    var cCorner = corner === 'alpha' ? cA : corner === 'beta' ? cB : cC;
    var uP = 1 - cCorner / 100;
    out.uP = uP;
    out.primary = corner;
    if (uP <= 1e-12) { out.fL = 0; out.limit = 'pure-component'; return out; }
    var qA, qB, qC;
    if (corner === 'alpha') {
      qA = 0; qB = cB / (cB + cC) * 100; qC = cC / (cB + cC) * 100;
    } else if (corner === 'beta') {
      qB = 0; qA = cA / (cA + cC) * 100; qC = cC / (cA + cC) * 100;
    } else {
      qC = 0; qA = cA / (cA + cB) * 100; qB = cB / (cA + cB) * 100;
    }
    var cA0 = corner === 'alpha' ? 100 : 0;
    var cB0 = corner === 'beta' ? 100 : 0;
    var cC0 = corner === 'gamma' ? 100 : 0;
    function at(u) { return { A: cA0 + u * (qA - cA0), B: cB0 + u * (qB - cB0), C: cC0 + u * (qC - cC0) }; }
    var N = 512, i, prevU = 0, prevV = ternaryLiquidusTemp(PD, cA0, cB0, cC0) - T;
    var uHit = NaN;
    for (i = 1; i <= N; i++) {
      var u = i / N, cp = at(u);
      var v = ternaryLiquidusTemp(PD, cp.A, cp.B, cp.C) - T;
      if (v <= 0) {
        var lo = prevU, hi = u, k, mid, cm, vm;
        for (k = 0; k < 90; k++) {
          mid = 0.5 * (lo + hi); cm = at(mid);
          vm = ternaryLiquidusTemp(PD, cm.A, cm.B, cm.C) - T;
          if (vm > 0) lo = mid; else hi = mid;
        }
        uHit = 0.5 * (lo + hi);
        break;
      }
      prevU = u; prevV = v;
    }
    if (!isFinite(uHit) || uHit <= 1e-12) { out.fL = 0; out.limit = 'no-liquid-end'; return out; }
    out.uT = uHit;
    out.fL = clamp01(uP / uHit);
    out.liquidComp = at(uHit);
    return out;
  }
  function ternaryRegion(PD, cA, cB, cC, T) {
    var tmax = Math.max(PD.T_A, PD.T_B, PD.T_C);
    if (T > tmax) return 'L';
    var tL = ternaryLiquidusTemp(PD, cA, cB, cC);
    if (T > tL) return 'L';
    if (T <= PD.E.T) return ternarySolidRegion(PD, cA, cB, cC);
    var st = ternaryLiquidState(PD, cA, cB, cC, T);
    if (st.fL >= 1 - 1e-9) return 'L';
    if (st.fL <= 1e-12) {
      var maxC0 = Math.max(cA, cB, cC);
      return maxC0 >= 100 - 1e-9 ? ternaryCorner(PD, cA, cB, cC) : 'abg';
    }
    var c = st.primary || ternaryCorner(PD, cA, cB, cC);
    return c === 'alpha' ? 'La' : c === 'beta' ? 'Lb' : 'Lg';
  }
  function ternaryFractions(PD, cA, cB, cC, T) {
    var reg = ternaryRegion(PD, cA, cB, cC, T);
    var r = { region: reg, phase: { L: 0, alpha: 0, beta: 0, gamma: 0 }, compEnds: null };
    var cornerName = { alpha: { A: 100, B: 0, C: 0 }, beta: { A: 0, B: 100, C: 0 }, gamma: { A: 0, B: 0, C: 100 } };
    if (reg === 'L') r.phase.L = 1;
    else if (reg === 'alpha' || reg === 'beta' || reg === 'gamma') r.phase[reg] = 1;
    else if (reg === 'La' || reg === 'Lb' || reg === 'Lg') {
      var prim = reg === 'La' ? 'alpha' : reg === 'Lb' ? 'beta' : 'gamma';
      var st = ternaryLiquidState(PD, cA, cB, cC, T);
      var fL = st.fL;
      r.phase[prim] = 1 - fL; r.phase.L = fL;
      r.compEnds = {}; r.compEnds[prim] = cornerName[prim];
      if (fL > 1e-12 && st.liquidComp) r.compEnds.L = st.liquidComp;
      r.lever = { uP: st.uP, uT: st.uT, fL: fL };
    } else if (reg === 'abg') {
      r.compEnds = { alpha: cornerName.alpha, beta: cornerName.beta, gamma: cornerName.gamma };
      r.phase.alpha = cA / 100; r.phase.beta = cB / 100; r.phase.gamma = cC / 100;
    } else if (reg === 'ab' || reg === 'bg' || reg === 'ga') {
      var p1, p2, c1, c2, f1;
      if (reg === 'ab') {
        p1 = 'alpha'; p2 = 'beta';
        c1 = { A: 100 - cC, B: 0, C: cC }; c2 = { A: 0, B: 100 - cC, C: cC };
        f1 = (cA + cB > 0) ? cA / (cA + cB) : 0.5;
      } else if (reg === 'bg') {
        p1 = 'beta'; p2 = 'gamma';
        c1 = { A: cA, B: 100 - cA, C: 0 }; c2 = { A: cA, B: 0, C: 100 - cA };
        f1 = (cB + cC > 0) ? cB / (cB + cC) : 0.5;
      } else {
        p1 = 'gamma'; p2 = 'alpha';
        c1 = { A: 0, B: cB, C: 100 - cB }; c2 = { A: 100 - cB, B: cB, C: 0 };
        f1 = (cC + cA > 0) ? cC / (cC + cA) : 0.5;
      }
      r.compEnds = {}; r.compEnds[p1] = c1; r.compEnds[p2] = c2;
      r.phase[p1] = clamp01(f1); r.phase[p2] = 1 - r.phase[p1];
    }
    ['L', 'alpha', 'beta', 'gamma'].forEach(function (k) { r.phase[k] = clamp01(r.phase[k]); });
    return r;
  }

  /* -----------------------------------------------------------------------
     ML-22  Binary eutectic: minimum temperature is inside the solvus domain
     ----------------------------------------------------------------------- */
  function binaryLinterp(T, T0, C0, T1, C1) { return C0 + (C1 - C0) * (T - T0) / (T1 - T0); }
  function binaryBoundaries(PD) {
    return {
      liquidusL: function (T) { return binaryLinterp(T, PD.T_E, PD.C_E, PD.T_A, 0); },
      liquidusR: function (T) { return binaryLinterp(T, PD.T_E, PD.C_E, PD.T_B, 100); },
      solidusL: function (T) { return binaryLinterp(T, PD.T_E, PD.Ca, PD.T_A, 0); },
      solidusR: function (T) { return binaryLinterp(T, PD.T_E, PD.Cb, PD.T_B, 100); },
      solvusA: function (T) { return binaryLinterp(T, PD.Tmin, PD.Ca_low, PD.T_E, PD.Ca); },
      solvusB: function (T) { return binaryLinterp(T, PD.Tmin, PD.Cb_high, PD.T_E, PD.Cb); }
    };
  }
  function binaryRegion(PD, C0, T) {
    if (T > PD.Tmax) return 'L';
    if (T < PD.Tmin) return null;                                   // outside model domain
    T = clamp(T, PD.Tmin, PD.Tmax);
    var B = binaryBoundaries(PD);
    if (T >= PD.T_A) return 'L';
    if (T > PD.T_E) {
      if (C0 <= B.solidusL(T)) return 'alpha';
      if (C0 < B.liquidusL(T)) return 'La';
      if (T <= PD.T_B) {
        if (C0 < B.liquidusR(T)) return 'L';
        if (C0 < B.solidusR(T)) return 'Lb';
        return 'beta';
      }
      return 'L';
    }
    if (T >= PD.Tmin) {
      var svA = B.solvusA(T), svB = B.solvusB(T);
      if (C0 <= svA) return 'alpha';
      if (C0 < svB) return 'ab';
      return 'beta';
    }
    return null;
  }
  function binaryFractions(PD, C0, T) {
    var reg = binaryRegion(PD, C0, T);
    var r = {
      region: reg, phase: { L: 0, alpha: 0, beta: 0 }, primary: 0, eutectic: 0,
      tieL: null, tieR: null, tieLc: null, tieRc: null, primType: null,
      modelInvalid: reg === null, invalidReason: reg === null ? 'temperature outside model domain' : ''
    };
    if (reg === null) return r;
    var B = binaryBoundaries(PD);
    var ca, cb, cl;
    if (reg === 'L') r.phase.L = 1;
    else if (reg === 'alpha') r.phase.alpha = 1;
    else if (reg === 'beta') r.phase.beta = 1;
    else if (reg === 'La') {
      ca = B.solidusL(T); cl = B.liquidusL(T);
      r.phase.alpha = (cl - C0) / (cl - ca); r.phase.L = (C0 - ca) / (cl - ca);
      r.tieLc = ca; r.tieRc = cl; r.primType = 'alpha';
      if (!(C0 >= ca - 1e-9 && C0 <= cl + 1e-9)) r.modelInvalid = true;
    } else if (reg === 'Lb') {
      cl = B.liquidusR(T); cb = B.solidusR(T);
      r.phase.L = (cb - C0) / (cb - cl); r.phase.beta = (C0 - cl) / (cb - cl);
      r.tieLc = cl; r.tieRc = cb; r.primType = 'beta';
      if (!(C0 >= cl - 1e-9 && C0 <= cb + 1e-9)) r.modelInvalid = true;
    } else if (reg === 'ab') {
      ca = B.solvusA(T); cb = B.solvusB(T);
      r.phase.alpha = (cb - C0) / (cb - ca); r.phase.beta = (C0 - ca) / (cb - ca);
      r.tieLc = ca; r.tieRc = cb;
      if (!(C0 >= ca - 1e-9 && C0 <= cb + 1e-9)) r.modelInvalid = true;
      if (C0 < PD.C_E) { r.primary = (PD.C_E - C0) / (PD.C_E - PD.Ca); r.primType = 'alpha'; }
      else if (C0 > PD.C_E) { r.primary = (C0 - PD.C_E) / (PD.Cb - PD.C_E); r.primType = 'beta'; }
      r.eutectic = 1 - r.primary;
    }
    ['L', 'alpha', 'beta'].forEach(function (k) { r.phase[k] = clamp01(r.phase[k]); });
    r.primary = clamp01(r.primary); r.eutectic = clamp01(r.eutectic);
    return r;
  }

  /* -----------------------------------------------------------------------
     ML-31  Compound phase diagram: one piecewise boundary table for hit
     testing, fills and lever fractions.
     ----------------------------------------------------------------------- */
  function compoundBoundaries(PD) {
    function li(T, T0, C0, T1, C1) { return binaryLinterp(T, T0, C0, T1, C1); }
    return {
      liquidusLA: function (T) { return li(T, PD.T_E1, PD.C_E1, PD.T_A, 0); },
      liquidusLC: function (T) { return li(T, PD.T_E1, PD.C_E1, PD.Tm, PD.Cm); },
      liquidusRC: function (T) { return li(T, PD.T_E2, PD.C_E2, PD.Tm, PD.Cm); },
      liquidusRB: function (T) { return li(T, PD.T_E2, PD.C_E2, PD.T_B, 100); },
      solidusA: function (T) { return li(T, PD.T_E1, PD.Ca, PD.T_A, 0); },
      solidusB: function (T) { return li(T, PD.T_E2, PD.Cb, PD.T_B, 100); },
      solidusCmL: function (T) { return li(T, PD.T_E1, PD.Ccm1, PD.Tm, PD.Cm); },
      solidusCmR: function (T) { return li(T, PD.T_E2, PD.Ccm2, PD.Tm, PD.Cm); },
      solvusA: function (T) { return li(T, PD.Tmin, PD.Caleft, PD.T_E1, PD.Ca); },
      solvusB: function (T) { return li(T, PD.Tmin, PD.Cbright, PD.T_E2, PD.Cb); },
      /* below the eutectic the compound field is bounded by the line the
         drawing actually uses: (Cm,Tmin)-(Ccm1,T_E1) / (Cm,Tmin)-(Ccm2,T_E2) */
      compoundLeftBelow: function (T) { return li(T, PD.Tmin, PD.Cm, PD.T_E1, PD.Ccm1); },
      compoundRightBelow: function (T) { return li(T, PD.Tmin, PD.Cm, PD.T_E2, PD.Ccm2); }
    };
  }
  function compoundRegion(PD, C0, T) {
    if (T > PD.Tmax) return 'L';
    if (T < PD.Tmin) return null;
    var B = compoundBoundaries(PD);
    var tmax = Math.max(PD.T_A, PD.Tm, PD.T_B);
    if (T >= tmax) return 'L';
    if (C0 < PD.Cm) {
      if (T > PD.T_E1) {
        var sl = B.solidusA(T);
        if (T <= PD.Tm) {
          var cmL = B.solidusCmL(T);
          if (C0 >= cmL && C0 < PD.Cm) return 'comp';
        }
        if (C0 <= sl) return 'alpha';
        var llA = (T <= PD.T_A) ? B.liquidusLA(T) : -1;
        var llC = (T <= PD.Tm) ? B.liquidusLC(T) : -1;
        if (llA > 0 && C0 < llA) return 'aC';
        if (llC > 0 && C0 < llC) return 'L';
        if (T <= PD.Tm && C0 < B.solidusCmL(T)) return 'cC';
        return 'L';
      }
      var sa = B.solvusA(T), aCm = B.compoundLeftBelow(T);
      if (C0 <= sa) return 'alpha';
      if (C0 < aCm) return 'aCo';
      return 'comp';
    }
    if (T > PD.T_E2) {
      var cmR = B.solidusCmR(T);
      if (T <= PD.Tm && C0 <= cmR && C0 >= PD.Cm) return 'comp';
      var llRC = (T <= PD.Tm) ? B.liquidusRC(T) : -1;
      if (llRC > 0 && C0 < llRC) return 'cC';
      var llRB = (T <= PD.T_B) ? B.liquidusRB(T) : 200;
      if (C0 < llRB) return 'L';
      if (C0 < B.solidusB(T)) return 'bC';
      return 'beta';
    }
    var cmR2 = B.compoundRightBelow(T), sb = B.solvusB(T);
    if (C0 <= cmR2 && C0 >= PD.Cm) return 'comp';
    if (C0 < sb) return 'bCo';
    return 'beta';
  }
  function compoundFractions(PD, C0, T) {
    var reg = compoundRegion(PD, C0, T);
    var r = {
      region: reg, phase: { L: 0, alpha: 0, beta: 0, comp: 0 },
      tieLc: null, tieRc: null,
      modelInvalid: reg === null, invalidReason: reg === null ? 'temperature outside model domain' : ''
    };
    if (reg === null) return r;
    var B = compoundBoundaries(PD), ca, cb, cl, scm;
    if (reg === 'L') r.phase.L = 1;
    else if (reg === 'alpha') r.phase.alpha = 1;
    else if (reg === 'beta') r.phase.beta = 1;
    else if (reg === 'comp') r.phase.comp = 1;
    else if (reg === 'aC') {
      ca = B.solidusA(T); cl = (T <= PD.T_A) ? B.liquidusLA(T) : B.liquidusLA(PD.T_A);
      r.phase.alpha = (cl - C0) / (cl - ca); r.phase.L = (C0 - ca) / (cl - ca);
      r.tieLc = ca; r.tieRc = cl;
      if (!(C0 >= ca - 1e-9 && C0 <= cl + 1e-9)) r.modelInvalid = true;
    } else if (reg === 'bC') {
      cl = (T <= PD.T_B) ? B.liquidusRB(T) : B.liquidusRB(PD.T_B);
      cb = B.solidusB(T);
      r.phase.L = (cb - C0) / (cb - cl); r.phase.beta = (C0 - cl) / (cb - cl);
      r.tieLc = cl; r.tieRc = cb;
      if (!(C0 >= cl - 1e-9 && C0 <= cb + 1e-9)) r.modelInvalid = true;
    } else if (reg === 'aCo') {
      var sa = B.solvusA(T), aCm = B.compoundLeftBelow(T);
      r.phase.alpha = (aCm - C0) / (aCm - sa); r.phase.comp = (C0 - sa) / (aCm - sa);
      r.tieLc = sa; r.tieRc = aCm;
      if (!(C0 >= sa - 1e-9 && C0 <= aCm + 1e-9)) r.modelInvalid = true;
    } else if (reg === 'bCo') {
      var cmR2 = B.compoundRightBelow(T), sb = B.solvusB(T);
      r.phase.comp = (sb - C0) / (sb - cmR2); r.phase.beta = (C0 - cmR2) / (sb - cmR2);
      r.tieLc = cmR2; r.tieRc = sb;
      if (!(C0 >= cmR2 - 1e-9 && C0 <= sb + 1e-9)) r.modelInvalid = true;
    } else if (reg === 'cC') {
      if (C0 < PD.Cm) {
        cl = B.liquidusLC(T); scm = B.solidusCmL(T);
        r.phase.L = (scm - C0) / (scm - cl); r.phase.comp = (C0 - cl) / (scm - cl);
        r.tieLc = cl; r.tieRc = scm;
        if (!(C0 >= cl - 1e-9 && C0 <= scm + 1e-9)) r.modelInvalid = true;
      } else {
        scm = B.solidusCmR(T); cl = B.liquidusRC(T);
        r.phase.comp = (cl - C0) / (cl - scm); r.phase.L = (C0 - scm) / (cl - scm);
        r.tieLc = scm; r.tieRc = cl;
        if (!(C0 >= scm - 1e-9 && C0 <= cl + 1e-9)) r.modelInvalid = true;
      }
    }
    ['L', 'alpha', 'beta', 'comp'].forEach(function (k) { r.phase[k] = clamp01(r.phase[k]); });
    return r;
  }

  /* -----------------------------------------------------------------------
     ML-23  Landau stationary points: analytic monotone intervals of G',
     including tangential / triple roots near criticality.
     ----------------------------------------------------------------------- */
  function landauStationary(o) {
    var A = o.A || 0, B = o.B || 0, C = o.C || 0, E = o.E || 0;
    var pmin = o.pmin != null ? o.pmin : -1.6, pmax = o.pmax != null ? o.pmax : 1.6;
    var scale = Math.max(1, Math.abs(A), Math.abs(B), Math.abs(C), Math.abs(E));
    var tol = (o.tol != null ? o.tol : 1e-11) * scale;
    function dG(p) { var p2 = p * p; return A * p + B * p2 * p + C * p2 * p2 * p - E; }
    function d2G(p) { var p2 = p * p; return A + 3 * B * p2 + 5 * C * p2 * p2; }
    function d3G(p) { var p2 = p * p; return 6 * B * p + 20 * C * p2 * p; }
    function G(p) { var p2 = p * p; return 0.5 * A * p2 + 0.25 * B * p2 * p2 + (C / 6) * p2 * p2 * p2 - E * p; }
    var knots = [pmin, pmax, 0], i;
    if (Math.abs(C) > 1e-15) {
      var disc = 9 * B * B - 20 * C * A;
      if (disc >= 0) {
        var sq = Math.sqrt(disc);
        var q1 = (-3 * B + sq) / (10 * C), q2 = (-3 * B - sq) / (10 * C);
        if (q1 > 0) { knots.push(Math.sqrt(q1)); knots.push(-Math.sqrt(q1)); }
        if (q2 > 0) { knots.push(Math.sqrt(q2)); knots.push(-Math.sqrt(q2)); }
      }
    } else if (Math.abs(B) > 1e-15) {
      var q = -A / (3 * B);
      if (q > 0) { knots.push(Math.sqrt(q)); knots.push(-Math.sqrt(q)); }
    }
    knots = knots.filter(function (p) { return p >= pmin - 1e-12 && p <= pmax + 1e-12; });
    knots.sort(function (a, b) { return a - b; });
    var uniq = [];
    for (i = 0; i < knots.length; i++) {
      if (!uniq.length || Math.abs(knots[i] - uniq[uniq.length - 1]) > 1e-10) uniq.push(knots[i]);
    }
    var roots = [];
    function addRoot(p, how) {
      if (p < pmin - 1e-9 || p > pmax + 1e-9) return;
      p = clamp(p, pmin, pmax);
      for (var j = 0; j < roots.length; j++) if (Math.abs(roots[j].p - p) < 1e-9) return;
      var g2 = d2G(p), g3 = d3G(p), type;
      if (g2 > 1e-10 * scale) type = 'min';
      else if (g2 < -1e-10 * scale) type = 'max';
      else {
        var delta = 1e-3 * (pmax - pmin), g0 = G(p);
        var gp = G(clamp(p + delta, pmin, pmax)), gm = G(clamp(p - delta, pmin, pmax));
        var tolG = 1e-12 * scale;
        if (gp > g0 + tolG && gm > g0 + tolG) type = 'min';
        else if (gp < g0 - tolG && gm < g0 - tolG) type = 'max';
        else if (Math.abs(g3) > 1e-10 * scale) type = 'inflection';
        else type = 'degenerate';
      }
      roots.push({ p: p, type: type, dG: dG(p), d2G: g2, d3G: g3, kind: how });
    }
    for (i = 0; i < uniq.length; i++) {
      if (Math.abs(dG(uniq[i])) <= tol) addRoot(uniq[i], 'knot');
    }
    // tangential stationary point of G' where G' == 0 and G'' == 0
    for (i = 0; i < uniq.length; i++) {
      if (Math.abs(d2G(uniq[i])) <= 1e-9 * scale && Math.abs(dG(uniq[i])) <= tol) addRoot(uniq[i], 'tangent');
    }
    for (i = 0; i + 1 < uniq.length; i++) {
      var a = uniq[i], b = uniq[i + 1];
      var fa = dG(a), fb = dG(b);
      if (fa === 0 || fb === 0) continue;
      if ((fa < 0) !== (fb < 0)) {
        var lo = a, hi = b, flo = fa, k;
        for (k = 0; k < 220; k++) {
          var mid = 0.5 * (lo + hi), fm = dG(mid);
          if (fm === 0) { lo = hi = mid; break; }
          if ((flo < 0) === (fm < 0)) { lo = mid; flo = fm; } else hi = mid;
          if (hi - lo <= 4e-16 * (1 + Math.abs(mid))) break;
        }
        addRoot(0.5 * (lo + hi), 'bisection');
      }
    }
    roots.sort(function (a, b) { return a.p - b.p; });
    var mins = [], maxs = [];
    for (i = 0; i < roots.length; i++) {
      if (roots[i].type === 'min') mins.push(roots[i].p);
      else if (roots[i].type === 'max') maxs.push(roots[i].p);
    }
    return { mins: mins, maxs: maxs, roots: roots, knots: uniq, tol: tol };
  }

  /* -----------------------------------------------------------------------
     ML-24 / ML-25  TTT/CCT progress and tiny-transformation continuity
     ----------------------------------------------------------------------- */
  function tttCutIndex(n, frac) {
    if (!(n > 0)) return 0;
    var f = clamp01(isFinite(frac) ? frac : 0);
    return Math.round(f * (n - 1));                 // may be 0 at zero progress
  }
  function tttIntegrate(path, frac, opts) {
    opts = opts || {};
    var n = path.length, cut = tttCutIndex(n, frac);
    var u = 0, X = 0, fP = 0, fB = 0, sumT = 0;
    var t0 = path[0] ? path[0].t : 0, T0 = path[0] ? path[0].T : 0;
    var Tstart = null, tStart = null, Tmin = T0, tEnd = t0, Tend = T0;
    var tsOf = opts.tsOf, nose = opts.noseTemp != null ? opts.noseTemp : 550;
    var av = opts.avramiC != null ? opts.avramiC : 0.01005;
    var i;
    for (i = 1; i <= cut; i++) {
      var T = 0.5 * (path[i].T + path[i - 1].T);
      var dt = path[i].t - path[i - 1].t;
      tEnd = path[i].t; Tend = path[i].T;
      if (path[i].T < Tmin) Tmin = path[i].T;
      if (dt <= 0 || X >= 0.9999) continue;
      var ts = tsOf(T);
      if (!isFinite(ts) || ts <= 0) continue;
      u += dt / ts;
      var Xn = 1 - Math.exp(-av * u * u * u);
      if (Xn > 1) Xn = 1;
      var dX = Xn - X;
      if (dX > 0) {
        if (T > nose) fP += dX; else fB += dX;
        sumT += dX * T;
        if (Tstart === null && Xn >= 0.01) { Tstart = T; tStart = path[i].t; }
      }
      X = Xn;
    }
    return {
      cut: cut, u: u, X: X, fP: fP, fB: fB, sumT: sumT,
      Tstart: Tstart, tStart: tStart, Tmin: Tmin, tEnd: tEnd, Tend: Tend,
      meanT: X > 1e-12 ? sumT / X : NaN
    };
  }

  /* -----------------------------------------------------------------------
     ML-30  Clapeyron triple point with explicit validity and residual
     ----------------------------------------------------------------------- */
  function clausiusPressure(T, anchorT, anchorP, H_kJ, Rgas) {
    if (!(T > 0) || !(anchorT > 0) || !(anchorP > 0)) return NaN;
    return anchorP * Math.exp(-(H_kJ * 1000 / Rgas) * (1 / T - 1 / anchorT));
  }
  function clapeyronTriple(cfg) {
    var Rgas = cfg.R || 8.314;
    var pAtm = cfg.pAtm != null ? cfg.pAtm : 101325;
    var dHv = cfg.dHv, dHsub = cfg.dHsub, dHm = cfg.dHm, dVm = cfg.dVm;
    var out = {
      valid: false, status: '', Tt: NaN, pt: NaN, residual: NaN, iterations: 0,
      singularMelting: Math.abs(dVm) < (cfg.meltEps != null ? cfg.meltEps : 0.005),
      vapAnchor: null, subAnchor: null
    };
    if (!(dHv > 0) || !(dHsub > dHv) || !(dHm > 0) || !isFinite(dVm)) {
      out.status = 'invalid_parameters';
      return out;
    }
    var Hv = dHv * 1000 / Rgas, Hs = dHsub * 1000 / Rgas;
    if (cfg.mode === 'atm') {
      if (!(cfg.Tm > 0) || !(cfg.Tb > 0)) { out.status = 'invalid_anchors'; return out; }
      var Kv = out.singularMelting ? (dVm < 0 ? -1 : 1) * Infinity : dHm * 1000 / (dVm * 1e-6);
      var vapA = { T: cfg.Tb, p: pAtm };
      var subA0 = { T: cfg.Tm, p: pAtm };
      out.vapAnchor = vapA; out.subAnchor = subA0;
      var T = cfg.Tm, converged = false, Tn = T, i;
      var maxIter = cfg.maxIter || 120;
      var tolT = cfg.tolT || 1e-10;
      for (i = 0; i < maxIter; i++) {
        var pv = clausiusPressure(T, cfg.Tb, pAtm, dHv, Rgas);
        Tn = cfg.Tm * Math.exp((pv - pAtm) / Kv);
        out.iterations = i + 1;
        if (!isFinite(Tn) || !(Tn > 0)) { out.status = 'nonconverged'; return out; }
        if (Math.abs(Tn - T) <= tolT * (1 + Math.abs(T))) { T = Tn; converged = true; break; }
        T = Tn;
      }
      if (!converged) { out.status = 'nonconverged'; return out; }
      var pt = clausiusPressure(T, cfg.Tb, pAtm, dHv, Rgas);
      if (!(T > 0) || !(pt > 0) || !isFinite(T) || !isFinite(pt)) { out.status = 'out_of_domain'; return out; }
      if (cfg.Tc != null && T > cfg.Tc) { out.status = 'out_of_domain'; return out; }
      out.Tt = T; out.pt = pt;
      out.residual = Math.abs(Tn - T) / (1 + Math.abs(T));
      out.subAnchor = { T: T, p: pt };           // sublimation through the solved triple point
      out.valid = true; out.status = 'ok';
      return out;
    }
    // triple mode: plain intersection of independently anchored lines
    if (!(cfg.Tc > 0) || !(cfg.pc > 0) || !(cfg.Tsa > 0)) { out.status = 'invalid_anchors'; return out; }
    var vapT = { T: cfg.Tc, p: cfg.pc }, subT = { T: cfg.Tsa, p: pAtm };
    out.vapAnchor = vapT; out.subAnchor = subT;
    var num = Math.log(cfg.pc / pAtm) + Hv / cfg.Tc - Hs / cfg.Tsa;
    var den = Hv - Hs;
    var u = Math.abs(den) < 1e-12 ? 1 / cfg.Tsa : num / den;
    if (!(u > 0) || !isFinite(u)) { out.status = 'no_positive_root'; return out; }
    var Tt = 1 / u;
    if (!(Tt > 0) || !(Tt < cfg.Tc)) { out.status = 'out_of_domain'; return out; }
    var ptT = clausiusPressure(Tt, cfg.Tsa, pAtm, dHsub, Rgas);
    var pvT = clausiusPressure(Tt, cfg.Tc, cfg.pc, dHv, Rgas);
    if (!(ptT > 0) || !(ptT < cfg.pc) || !isFinite(ptT)) { out.status = 'out_of_domain'; return out; }
    out.residual = Math.abs(Math.log(pvT / ptT));
    if (out.residual > 1e-6) { out.status = 'nonconverged'; return out; }
    out.Tt = Tt; out.pt = ptT;
    out.valid = true; out.status = 'ok';
    return out;
  }

  /* -----------------------------------------------------------------------
     ML-32  Melting free energy: analytic stationary split, all roots
     G(T) = dHm + dCp (T-Tref) - T [dSm + dCp ln(T/Tref)]
     G'(T) = -dS(T), G''(T) = -dCp/T
     ----------------------------------------------------------------------- */
  function meltingRoots(cfg) {
    var Tref = cfg.Tref, dHm = cfg.dHm, dSm = cfg.dSm, dCp = cfg.dCp || 0;
    var out = {
      status: '', roots: [], normal: null, stationary: NaN,
      intervals: [], dHm: dHm, dSm: dSm, dCp: dCp, Tref: Tref
    };
    if (!(Tref > 0) || !isFinite(dHm) || !isFinite(dSm) || !isFinite(dCp)) { out.status = 'invalid_parameters'; return out; }
    var lo = cfg.Tmin != null ? cfg.Tmin : Math.max(1e-6, Tref * 0.02);
    var hi = cfg.Tmax != null ? cfg.Tmax : Tref * 4;
    if (!(hi > lo)) { out.status = 'invalid_domain'; return out; }
    function dH(T) { return dHm + dCp * (T - Tref); }
    function dS(T) { return dSm + dCp * Math.log(T / Tref); }
    function G(T) { return dH(T) - T * dS(T); }
    var scale = Math.max(1, Math.abs(dHm), Math.abs(dSm * Tref), Math.abs(dCp * Tref));
    var tolG = 1e-12 * scale;
    var roots = [];
    function addRoot(T, kind) {
      if (!(T >= lo - 1e-9 && T <= hi + 1e-9)) return;
      T = clamp(T, lo, hi);
      for (var j = 0; j < roots.length; j++) if (Math.abs(roots[j].T - T) <= 1e-8 * (1 + Math.abs(T))) return;
      roots.push({
        T: T, kind: kind, residual: G(T), dH: dH(T), dS: dS(T),
        latentSign: dH(T) >= 0 ? 'positive' : 'negative',
        entropySign: dS(T) > 0 ? 'positive' : dS(T) < 0 ? 'negative' : 'zero'
      });
    }
    if (Math.abs(dCp) < 1e-14) {
      out.intervals = [[lo, hi]];
      if (!(dSm > 1e-14)) { out.status = roots.length ? 'no_normal_root' : 'no_root'; return out; }
      var tlin = dHm / dSm;
      if (tlin > 0) addRoot(tlin, 'linear');
      out.roots = roots;
      out.normal = roots.length ? roots[0].T : null;
      out.status = roots.length ? 'ok' : 'out_of_domain';
      return out;
    }
    var Tstar = Tref * Math.exp(-dSm / dCp);
    out.stationary = Tstar;
    if (Tstar > lo && Tstar < hi) out.intervals = [[lo, Tstar], [Tstar, hi]];
    else out.intervals = [[lo, hi]];
    if (Math.abs(G(Tstar)) <= tolG) addRoot(Tstar, 'tangent');
    var i, k;
    for (i = 0; i < out.intervals.length; i++) {
      var a = out.intervals[i][0], b = out.intervals[i][1];
      var ga = G(a), gb = G(b);
      if (Math.abs(ga) <= tolG) addRoot(a, 'boundary');
      if (Math.abs(gb) <= tolG) addRoot(b, 'boundary');
      if (!(ga * gb < 0)) continue;
      var lo2 = a, hi2 = b, glo = ga;
      for (k = 0; k < 240; k++) {
        var mid = 0.5 * (lo2 + hi2), gm = G(mid);
        if (gm === 0 || hi2 - lo2 <= 4e-15 * (1 + Math.abs(mid))) { lo2 = hi2 = mid; break; }
        if ((glo < 0) === (gm < 0)) { lo2 = mid; glo = gm; } else hi2 = mid;
      }
      addRoot(0.5 * (lo2 + hi2), 'bisection');
    }
    roots.sort(function (a, b) { return a.T - b.T; });
    out.roots = roots;
    var normal = null;
    for (i = 0; i < roots.length; i++) {
      if (roots[i].dS > 1e-10 && roots[i].T > (normal || 0)) normal = roots[i].T;
    }
    out.normal = normal;
    out.status = roots.length === 0 ? 'no_root' : normal === null ? 'no_normal_root' : 'ok';
    return out;
  }

  /* -----------------------------------------------------------------------
     ML-34  Time integration to a hard limit: segment list never exceeds
     [tau, tau+dt] ∩ [0, tauMax]; temperature-ramp knots split segments.
     ----------------------------------------------------------------------- */
  function integrationSegments(tau, dt, tauMax, breakpoints) {
    var out = [];
    if (!(dt > 0) || !(tauMax > 0)) return out;
    var t0 = Math.max(0, tau), t1 = Math.min(tau + dt, tauMax);
    if (!(t1 > t0)) return out;
    var knots = [t0, t1], i;
    if (breakpoints) {
      for (i = 0; i < breakpoints.length; i++) {
        var b = breakpoints[i];
        if (b > t0 && b < t1) knots.push(b);
      }
    }
    knots.sort(function (a, b) { return a - b; });
    for (i = 0; i + 1 < knots.length; i++) {
      var h = knots[i + 1] - knots[i];
      if (h > 0) out.push({ t0: knots[i], t1: knots[i + 1], h: h, mid: 0.5 * (knots[i] + knots[i + 1]) });
    }
    return out;
  }
  function integrateToLimit(tau, dt, tauMax, rateFn, breakpoints) {
    var segs = integrationSegments(tau, dt, tauMax, breakpoints);
    var acc = 0, i;
    for (i = 0; i < segs.length; i++) acc += rateFn(segs[i].mid, segs[i].h);
    return { tau: Math.min(tau + dt, tauMax), end: tau >= tauMax, segments: segs, increment: acc };
  }

  /* -----------------------------------------------------------------------
     ML-40  Parameter quantisation shared by UI and programmatic updates
     ----------------------------------------------------------------------- */
  function quantizeParameter(spec, value) {
    if (!spec || !Number.isFinite(value)) return NaN;
    var lo = spec.min, hi = spec.max;
    if (!(hi > lo)) return NaN;
    if (spec.log) {
      if (!(lo > 0)) return NaN;
      var l0 = Math.log10(lo), l1 = Math.log10(hi), step = 0.002;
      var v = clamp(Math.log10(value), l0, l1);
      var q = l0 + Math.round((v - l0) / step) * step;
      q = clamp(q, l0, l1);
      return Math.pow(10, q);
    }
    var st = spec.step > 0 ? spec.step : 1e-9;
    var vm = clamp(value, lo, hi);
    var n = Math.round((vm - lo) / st);
    var out = lo + n * st;
    if (out < lo) out = lo;
    if (out > hi) out = hi;
    // remove binary tail from decimal steps (0.1 + 4*0.05 -> 0.30000000000000004)
    var dec = 0, probe = st;
    while (dec < 12 && Math.abs(probe - Math.round(probe)) > 1e-10) { probe *= 10; dec++; }
    return +out.toFixed(dec);
  }

  /* -----------------------------------------------------------------------
     ML-37  Cubic elastic compliance with one Born-stability gate
     ----------------------------------------------------------------------- */
  function cubicElastic(c11, c12, c44) {
    var valid = isFinite(c11) && isFinite(c12) && isFinite(c44) &&
      (c11 - c12) > 0 && (c11 + 2 * c12) > 0 && c44 > 0;
    if (!valid) {
      var reason = !isFinite(c11) || !isFinite(c12) || !isFinite(c44)
        ? '弹性常数不是有限数'
        : (c11 - c12) <= 0 ? 'C11 − C12 ≤ 0（Born 剪切稳定性失效）'
          : (c11 + 2 * c12) <= 0 ? 'C11 + 2C12 ≤ 0（Born 体积稳定性失效）'
            : 'C44 ≤ 0（Born 剪切稳定性失效）';
      return {
        valid: false, reason: reason,
        s11: NaN, s12: NaN, s44: NaN,
        E100: NaN, E110: NaN, zener: NaN,
        at: function () { return NaN; }
      };
    }
    var den = (c11 - c12) * (c11 + 2 * c12);
    var s11 = (c11 + c12) / den, s12 = -c12 / den, s44 = 1 / c44;
    function E(deg) {
      var th = deg * Math.PI / 180, c = Math.cos(th), sn = Math.sin(th);
      return 1 / (s11 - 2 * (s11 - s12 - s44 / 2) * c * c * sn * sn);
    }
    return {
      valid: true, reason: '', s11: s11, s12: s12, s44: s44,
      E100: E(0), E110: E(45), zener: 2 * c44 / (c11 - c12), at: E
    };
  }

  /* -----------------------------------------------------------------------
     ML-36  Fatigue crack: separate Delta-K growth from K_max fracture
     ----------------------------------------------------------------------- */
  function fatigueCrack(cfg) {
    var Y = cfg.Y, ds = cfg.ds, Kc = cfg.Kc, R = cfg.R || 0;
    var B = Y * ds * Math.sqrt(Math.PI);
    var ac = (Kc * (1 - R) / B) * (Kc * (1 - R) / B);
    var Kd = function (a) { return B * Math.sqrt(a); };              // Delta K
    var Kmax = function (a) { return B * Math.sqrt(a) / (1 - R); };  // peak K
    var valid = isFinite(ac) && ac > 0 && R >= 0 && R < 1 && Kc > 0 && ds > 0 && Y > 0;
    return {
      valid: valid, B: B, ac: ac, aRange: ac,
      deltaK: Kd, kmax: Kmax,
      threshold: function (a) { return Kmax(a) / Kc; },
      cycles: function (a, a0, C, m) {
        return cfg.parisCycles ? cfg.parisCycles(a, a0, C, B, m) : NaN;
      }
    };
  }

  var api = {
    gcd: gcd, lcm: lcm, reduceRecip: reduceRecip,
    gratingArrayFactor: gratingArrayFactor, gratingSidelobe: gratingSidelobe,
    ternaryLiquidusTemp: ternaryLiquidusTemp, ternaryLiquidState: ternaryLiquidState,
    ternaryRegion: ternaryRegion, ternaryFractions: ternaryFractions,
    binaryBoundaries: binaryBoundaries, binaryRegion: binaryRegion, binaryFractions: binaryFractions,
    compoundBoundaries: compoundBoundaries, compoundRegion: compoundRegion, compoundFractions: compoundFractions,
    landauStationary: landauStationary,
    tttCutIndex: tttCutIndex, tttIntegrate: tttIntegrate,
    clausiusPressure: clausiusPressure, clapeyronTriple: clapeyronTriple,
    meltingRoots: meltingRoots,
    integrationSegments: integrationSegments, integrateToLimit: integrateToLimit,
    quantizeParameter: quantizeParameter,
    cubicElastic: cubicElastic, fatigueCrack: fatigueCrack
  };

  host.PhaseMechanicsCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
