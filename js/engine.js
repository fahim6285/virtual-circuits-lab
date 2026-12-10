/* Virtual Circuits Lab engine (VCE): modified nodal analysis, Newton iteration,
   DC operating point, DC sweep, AC small-signal and transient analysis.
   Original code. SPICE-compatible device equations (Shichman-Hodges, Ebers-Moll with Early effect,
   Shockley diode with breakdown). Validated against analytic results and ngspice (see tests/). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VCE = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';
const VT = 0.025852, GMIN = 1e-12, TWO_PI = 2 * Math.PI;
const VNTOL = 1e-6, ABSTOL = 1e-9, RELTOL = 1e-4;
function lexp(x) { return x > 60 ? Math.exp(60) * (1 + x - 60) : Math.exp(x); }
function pnjlim(vnew, vold, vt, vcrit) {
  if (vnew > vcrit && Math.abs(vnew - vold) > 2 * vt) {
    if (vold > 0) { const arg = 1 + (vnew - vold) / vt; vnew = arg > 0 ? vold + vt * Math.log(arg) : vcrit; }
    else vnew = vt * Math.log(vnew / vt);
  }
  return vnew;
}
const smax = (a, b, e) => 0.5 * (a + b + Math.sqrt((a - b) * (a - b) + e * e));
function clampv(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }

/* dense Gaussian elimination with partial pivoting, in place. returns x or null */
function solveLinear(A, b, n) {
  for (let k = 0; k < n; k++) {
    let p = k, mx = Math.abs(A[k * n + k]);
    for (let i = k + 1; i < n; i++) { const v = Math.abs(A[i * n + k]); if (v > mx) { mx = v; p = i; } }
    if (mx < 1e-30) return null;
    if (p !== k) {
      for (let j = k; j < n; j++) { const t = A[k * n + j]; A[k * n + j] = A[p * n + j]; A[p * n + j] = t; }
      const t = b[k]; b[k] = b[p]; b[p] = t;
    }
    const piv = A[k * n + k];
    for (let i = k + 1; i < n; i++) {
      const f = A[i * n + k] / piv;
      if (f === 0) continue;
      for (let j = k + 1; j < n; j++) A[i * n + j] -= f * A[k * n + j];
      b[i] -= f * b[k]; A[i * n + k] = 0;
    }
  }
  const x = new Float64Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let j = i + 1; j < n; j++) s -= A[i * n + j] * x[j];
    x[i] = s / A[i * n + i];
  }
  return x;
}

/* waveform description: {type:'dc',v} {type:'sine',off,amp,f,ph,delay} {type:'square',off,amp,f,duty}
   {type:'tri',off,amp,f,sym} {type:'pulse',v1,v2,delay,tr,tf,pw,per}  ac: optional {ac:mag,acph} */
function waveValue(w, t) {
  switch (w.type) {
    case 'dc': return w.v;
    case 'sine': { if (t < (w.delay || 0)) return (w.off || 0) + (w.amp || 0) * Math.sin((w.ph || 0) * Math.PI / 180); return (w.off || 0) + w.amp * Math.sin(TWO_PI * w.f * (t - (w.delay || 0)) + (w.ph || 0) * Math.PI / 180); }
    case 'square': {
      const T = 1 / w.f, d = w.duty == null ? 0.5 : w.duty, tr = Math.max(T * 0.002, 1e-9);
      let ph = ((t % T) + T) % T;
      let lvl;
      if (ph < tr) lvl = -1 + 2 * ph / tr;
      else if (ph < d * T) lvl = 1;
      else if (ph < d * T + tr) lvl = 1 - 2 * (ph - d * T) / tr;
      else lvl = -1;
      return (w.off || 0) + w.amp * lvl;
    }
    case 'tri': {
      const T = 1 / w.f, s = w.sym == null ? 0.5 : w.sym; const ph = (((t % T) + T) % T) / T;
      const lvl = ph < s ? -1 + 2 * ph / s : 1 - 2 * (ph - s) / (1 - s);
      return (w.off || 0) + w.amp * lvl;
    }
    case 'pulse': {
      const per = w.per || 1e9, tt = t - (w.delay || 0); if (tt < 0) return w.v1;
      const ph = tt % per, tr = Math.max(w.tr || 1e-9, 1e-12), tf = Math.max(w.tf || 1e-9, 1e-12);
      if (ph < tr) return w.v1 + (w.v2 - w.v1) * ph / tr;
      if (ph < tr + w.pw) return w.v2;
      if (ph < tr + w.pw + tf) return w.v2 + (w.v1 - w.v2) * (ph - tr - w.pw) / tf;
      return w.v1;
    }
  }
  return 0;
}
function waveBreaks(w, t) { // next time > t where waveform slope changes abruptly
  const eps = 1e-15; let best = Infinity;
  const per = (P, offs) => { const k = Math.floor(t / P + eps); for (let j = k - 1; j <= k + 1; j++) for (const o of offs) { const tb = j * P + o; if (tb > t + eps && tb < best) best = tb; } };
  if (w.type === 'square') { const T = 1 / w.f, d = w.duty == null ? 0.5 : w.duty, tr = Math.max(T * 0.002, 1e-9); per(T, [0, tr, d * T, d * T + tr]); }
  else if (w.type === 'tri') { const T = 1 / w.f, s = w.sym == null ? 0.5 : w.sym; per(T, [0, s * T]); }
  else if (w.type === 'pulse') { const tr = w.tr || 1e-9, tf = w.tf || 1e-9, pw = w.pw, P = w.per || 1e9, d = w.delay || 0; const k = Math.floor((t - d) / P); for (let j = Math.max(0, k - 1); j <= k + 1; j++) for (const o of [0, tr, tr + pw, tr + pw + tf]) { const tb = d + j * P + o; if (tb > t + eps && tb < best) best = tb; } if (t < d && d < best) best = d; }
  return best;
}
function acPhasor(w) {
  if (w.ac != null) return [w.ac * Math.cos((w.acph || 0) * Math.PI / 180), w.ac * Math.sin((w.acph || 0) * Math.PI / 180)];
  if (w.type === 'sine' || w.type === 'square' || w.type === 'tri') return [w.amp || 0, 0];
  return [0, 0];
}

class Netlist {
  constructor() { this.names = new Map([['0', 0], ['gnd', 0]]); this.nn = 1; this.nodeNames = ['0']; this.els = []; this.byName = new Map(); }
  node(name) {
    if (name === 0 || name === '0' || name === 'gnd' || name === 'GND') return 0;
    if (typeof name === 'number') return name;
    if (!this.names.has(name)) { this.names.set(name, this.nn++); this.nodeNames.push(name); }
    return this.names.get(name);
  }
  internal(base) { const nm = base + '#' + this.nn; this.names.set(nm, this.nn); this.nodeNames.push(nm); return this.nn++; }
  add(el) { this.els.push(el); this.byName.set(el.name, el); return el; }
  get(name) { return this.byName.get(name); }
}

class Ctx {
  constructor(n, n0) { this.n = n; this.n0 = n0; this.A = new Float64Array(n * n); this.b = new Float64Array(n); this.x = new Float64Array(n); this.srcScale = 1; this.mode = 'op'; this.t = 0; this.dt = 0; this.method = 'trap'; this.noncon = false; }
  clear() { this.A.fill(0); this.b.fill(0); }
  ix(node) { return node > 0 ? node - 1 : -1; }
  v(node) { return node > 0 ? this.x[node - 1] : 0; }
  addA(r, c, val) { if (r >= 0 && c >= 0) this.A[r * this.n + c] += val; }
  addB(r, val) { if (r >= 0) this.b[r] += val; }
  g(a, b, g) { const ia = this.ix(a), ib = this.ix(b); this.addA(ia, ia, g); this.addA(ib, ib, g); this.addA(ia, ib, -g); this.addA(ib, ia, -g); }
  cur(a, b, i) { this.addB(this.ix(a), -i); this.addB(this.ix(b), i); }
  vccs(a, b, cp, cn, gm) { const ia = this.ix(a), ib = this.ix(b), p = this.ix(cp), q = this.ix(cn); this.addA(ia, p, gm); this.addA(ia, q, -gm); this.addA(ib, p, -gm); this.addA(ib, q, gm); }
  /* linearise residual f(x)=0 on a row: derivs = [[unknownIndex, df/dx], ...] */
  nlRow(row, f0, derivs) { if (row < 0) return; let s = 0; for (const [c, d] of derivs) { if (c < 0) continue; this.A[row * this.n + c] += d; s += d * this.x[c]; } this.b[row] += s - f0; }
}
/* complex AC context: real 2n x 2n block system */
class ACtx {
  constructor(n, n0) { this.n = n; this.n0 = n0; this.N = 2 * n; this.A = new Float64Array(4 * n * n); this.b = new Float64Array(2 * n); this.w = 0; }
  clear() { this.A.fill(0); this.b.fill(0); }
  ix(node) { return node > 0 ? node - 1 : -1; }
  addC(r, c, re, im) { if (r < 0 || c < 0) return; const n = this.n, N = this.N, A = this.A; A[r * N + c] += re; A[r * N + c + n] -= im; A[(r + n) * N + c] += im; A[(r + n) * N + c + n] += re; }
  addBC(r, re, im) { if (r < 0) return; this.b[r] += re; this.b[r + this.n] += im; }
  y(a, b, gr, gi) { const ia = this.ix(a), ib = this.ix(b); this.addC(ia, ia, gr, gi); this.addC(ib, ib, gr, gi); this.addC(ia, ib, -gr, -gi); this.addC(ib, ia, -gr, -gi); }
  vccs(a, b, cp, cn, gr, gi) { const ia = this.ix(a), ib = this.ix(b), p = this.ix(cp), q = this.ix(cn); this.addC(ia, p, gr, gi); this.addC(ia, q, -gr, -gi); this.addC(ib, p, -gr, -gi); this.addC(ib, q, gr, gi); }
}

/* ---------------- passive elements ---------------- */
class R {
  constructor(name, a, b, r) { this.type = 'R'; this.name = name; this.a = a; this.b = b; this.r = Math.max(r, 1e-6); }
  stamp(c) { c.g(this.a, this.b, 1 / this.r); }
  ac(c) { c.y(this.a, this.b, 1 / this.r, 0); }
  current(s) { return (s.v(this.a) - s.v(this.b)) / this.r; }
}
class C {
  constructor(name, a, b, cap, ic) { this.type = 'C'; this.name = name; this.a = a; this.b = b; this.c = cap; this.ic = ic == null ? 0 : ic; this.vp = 0; this.ip = 0; this.i = 0; }
  coef(c) { const f = c.method === 'be' ? 1 : 2, geq = f * this.c / c.dt; return [geq, geq * this.vp + (c.method === 'be' ? 0 : this.ip)]; }
  stamp(c) { if (c.mode !== 'tran') return; const [g, h] = this.coef(c); c.g(this.a, this.b, g); c.cur(this.a, this.b, -h); }
  ac(c, w) { c.y(this.a, this.b, 0, w * this.c); }
  initTran(c, uic) { this.vp = uic ? this.ic : c.v(this.a) - c.v(this.b); this.ip = 0; this.i = 0; }
  accept(c) { const [g, h] = this.coef(c), v = c.v(this.a) - c.v(this.b); this.i = g * v - h; this.vp = v; this.ip = this.i; }
  current(s) { return s.mode === 'tran' ? this.i : 0; }
}
class L {
  constructor(name, a, b, l) { this.type = 'L'; this.name = name; this.a = a; this.b = b; this.l = Math.max(l, 1e-12); this.nbr = 1; this.ip = 0; this.vp = 0; }
  stamp(c) {
    const ia = c.ix(this.a), ib = c.ix(this.b), br = this.br[0];
    c.addA(ia, br, 1); c.addA(ib, br, -1); c.addA(br, ia, 1); c.addA(br, ib, -1);
    if (c.mode === 'tran') { const Req = (c.method === 'be' ? 1 : 2) * this.l / c.dt; c.addA(br, br, -Req); c.addB(br, -Req * this.ip - (c.method === 'be' ? 0 : this.vp)); }
  }
  ac(c, w) { const ia = c.ix(this.a), ib = c.ix(this.b), br = this.br[0]; c.addC(ia, br, 1, 0); c.addC(ib, br, -1, 0); c.addC(br, ia, 1, 0); c.addC(br, ib, -1, 0); c.addC(br, br, 0, -w * this.l); }
  initTran(c, uic) { this.ip = uic ? 0 : c.x[this.br[0]]; this.vp = 0; }
  accept(c) { this.ip = c.x[this.br[0]]; this.vp = c.v(this.a) - c.v(this.b); }
  current(s) { return s.x[this.br[0]]; }
}
/* multi-winding transformer. windings: [{a,b,n}], lm = magnetising inductance of winding 0, k coupling */
class Xfmr {
  constructor(name, windings, lm, k) {
    this.type = 'T'; this.name = name; this.w = windings; this.nbr = windings.length; const n0 = windings[0].n;
    const Ls = windings.map(w => lm * (w.n / n0) * (w.n / n0)); k = Math.min(k, 0.9999999);
    this.M = windings.map((wi, i) => windings.map((wj, j) => i === j ? Ls[i] : k * Math.sqrt(Ls[i] * Ls[j])));
    this.ip = windings.map(() => 0); this.vp = windings.map(() => 0);
  }
  stamp(c) {
    const m = this.w.length;
    for (let k = 0; k < m; k++) {
      const ia = c.ix(this.w[k].a), ib = c.ix(this.w[k].b), br = this.br[k];
      c.addA(ia, br, 1); c.addA(ib, br, -1); c.addA(br, ia, 1); c.addA(br, ib, -1);
      if (c.mode === 'tran') {
        const f = (c.method === 'be' ? 1 : 2) / c.dt; let rhs = c.method === 'be' ? 0 : -this.vp[k];
        for (let j = 0; j < m; j++) { c.addA(br, this.br[j], -f * this.M[k][j]); rhs -= f * this.M[k][j] * this.ip[j]; }
        c.addB(br, rhs);
      }
    }
  }
  ac(c, w) {
    const m = this.w.length;
    for (let k = 0; k < m; k++) {
      const ia = c.ix(this.w[k].a), ib = c.ix(this.w[k].b), br = this.br[k];
      c.addC(ia, br, 1, 0); c.addC(ib, br, -1, 0); c.addC(br, ia, 1, 0); c.addC(br, ib, -1, 0);
      for (let j = 0; j < m; j++) c.addC(br, this.br[j], 0, -w * this.M[k][j]);
    }
  }
  initTran(c, uic) { this.w.forEach((w, k) => { this.ip[k] = uic ? 0 : c.x[this.br[k]]; this.vp[k] = 0; }); }
  accept(c) { this.w.forEach((w, k) => { this.ip[k] = c.x[this.br[k]]; this.vp[k] = c.v(w.a) - c.v(w.b); }); }
  current(s, k) { return s.x[this.br[k || 0]]; }
}

/* ---------------- sources ---------------- */
class Vsrc {
  constructor(name, a, b, w, rout) { this.type = 'V'; this.name = name; this.a = a; this.b = b; this.w = w; this.rout = rout || 0; this.nbr = 1; }
  value(c) { return waveValue(this.w, c.t) * c.srcScale; }
  stamp(c) {
    const ia = c.ix(this.a), ib = c.ix(this.b), br = this.br[0];
    c.addA(ia, br, 1); c.addA(ib, br, -1); c.addA(br, ia, 1); c.addA(br, ib, -1); c.addA(br, br, -this.rout);
    c.addB(br, this.value(c));
  }
  ac(c) { const ia = c.ix(this.a), ib = c.ix(this.b), br = this.br[0]; c.addC(ia, br, 1, 0); c.addC(ib, br, -1, 0); c.addC(br, ia, 1, 0); c.addC(br, ib, -1, 0); c.addC(br, br, -this.rout, 0); const [re, im] = acPhasor(this.w); c.addBC(br, re, im); }
  current(s) { return -s.x[this.br[0]]; } /* delivered out of + terminal */
  nextBreak(t) { return waveBreaks(this.w, t); }
}
class Isrc {
  constructor(name, a, b, w) { this.type = 'I'; this.name = name; this.a = a; this.b = b; this.w = w; }
  stamp(c) { c.cur(this.a, this.b, waveValue(this.w, c.t) * c.srcScale); }
  ac(c) { const [re, im] = acPhasor(this.w); c.addBC(c.ix(this.a), -re, -im); c.addBC(c.ix(this.b), re, im); }
  current(s) { return waveValue(this.w, s.t || 0); }
  nextBreak(t) { return waveBreaks(this.w, t); }
}
/* bench supply: constant-voltage / constant-current limiting */
class Psu extends Vsrc {
  constructor(name, a, b, v, ilim, rout) { super(name, a, b, { type: 'dc', v }, rout == null ? 0.02 : rout); this.type = 'PSU'; this.ilim = ilim; this.cc = false; }
  stamp(c) {
    if (!this.cc) return super.stamp(c);
    const ia = c.ix(this.a), ib = c.ix(this.b), br = this.br[0];
    c.addA(ia, br, 1); c.addA(ib, br, -1); c.addA(br, br, 1); c.addB(br, -this.ilim * c.srcScale);
  }
  commit(c) {
    const iout = -c.x[this.br[0]], vt = c.v(this.a) - c.v(this.b);
    if (!this.cc && iout > this.ilim * 1.0005) { this.cc = true; return true; }
    if (this.cc && vt > this.w.v * 1.0005) { this.cc = false; return true; }
    return false;
  }
  reset() { this.cc = false; }
}
/* ---------------- semiconductor devices ---------------- */
function junc(v, cj0, vj, m) { /* depletion charge/capacitance, SPICE form with linear extension beyond fc*vj */
  const fc = 0.5, vf = fc * vj;
  if (v < vf) { const a = 1 - v / vj; return [cj0 * vj / (1 - m) * (1 - Math.pow(a, 1 - m)), cj0 * Math.pow(a, -m)]; }
  const f1 = vj / (1 - m) * (1 - Math.pow(1 - fc, 1 - m)), f2 = Math.pow(1 - fc, 1 + m), f3 = 1 - fc * (1 + m);
  const q = cj0 * (f1 + (f3 * (v - vf) + m / (2 * vj) * (v * v - vf * vf)) / f2), C = cj0 / f2 * (f3 + m * v / vj);
  return [q, C];
}
class QCap { constructor() { this.q = 0; this.i = 0; } }
function stampQ(c, st, a, b, qfn) { /* nonlinear charge between a,b; qfn(v)->[q,C] */
  if (c.mode !== 'tran') return;
  const v = c.v(a) - c.v(b), [q, C] = qfn(v), f = c.method === 'be' ? 1 : 2, k = f / c.dt;
  const ieqHist = k * st.q + (c.method === 'be' ? 0 : st.i);
  /* i = k*(q(v)-qn) - in  ~ k*(q0 + C(v-v0) - qn) */
  c.g(a, b, k * C); c.cur(a, b, k * (q - C * v) - ieqHist);
}
function acceptQ(c, st, a, b, qfn) {
  const v = c.v(a) - c.v(b), [q] = qfn(v), f = c.method === 'be' ? 1 : 2, k = f / c.dt;
  st.i = k * (q - st.q) - (c.method === 'be' ? 0 : st.i); st.q = q;
}
function initQ(c, st, a, b, qfn, uic) { st.q = qfn(uic ? 0 : c.v(a) - c.v(b))[0]; st.i = 0; }

class Diode {
  constructor(name, a, k, p) { this.type = 'D'; this.name = name; this.a = a; this.k = k; this.p = Object.assign({ is: 1e-14, n: 1, rs: 0, bv: Infinity, ibv: 1e-3, nbv: 1.2, iph: 0 }, p); this.vl = 0; this.vcrit = this.p.n * VT * Math.log(this.p.n * VT / (Math.SQRT2 * this.p.is)); }
  iv(vj) {
    const p = this.p, nvt = p.n * VT, e = lexp(vj / nvt);
    let i = p.is * (e - 1) + GMIN * vj - p.iph, g = p.is * e / nvt + GMIN;
    if (p.bv < Infinity) { const nb = p.nbv * VT, x = -(vj + p.bv) / nb, eb = x > 700 ? Math.exp(700) : Math.exp(x); i -= p.ibv * eb; g += p.ibv * eb / nb; }
    return [i, g];
  }
  solve(vext) {
    const rs = this.p.rs; if (rs <= 0) { const [i, g] = this.iv(vext); return [i, g, vext]; }
    let vj = Math.min(vext, 0.9);
    for (let it = 0; it < 60; it++) { const [i, g] = this.iv(vj); const f = vj + rs * i - vext, d = 1 + rs * g; let dv = f / d; if (dv > 0.2) dv = 0.2; if (dv < -0.5) dv = -0.5; vj -= dv; if (Math.abs(f) < 1e-12 + 1e-9 * Math.abs(vext)) break; }
    const [i, g] = this.iv(vj); return [i, g / (1 + rs * g), vj];
  }
  stamp(c) {
    let v = c.v(this.a) - c.v(this.k); const p = this.p, nvt = p.n * VT;
    let vl = pnjlim(v, this.vl, nvt, this.vcrit);
    if (p.bv < Infinity) { const nb = p.nbv * VT, vcb = nb * Math.log(nb / (Math.SQRT2 * p.ibv)), r = pnjlim(-vl - p.bv, -this.vl - p.bv, nb, vcb); if (r !== -vl - p.bv) vl = -(r + p.bv); }
    if (vl !== v) c.noncon = true; this.vl = vl;
    const [i, g] = this.solve(vl); c.g(this.a, this.k, g); c.cur(this.a, this.k, i - g * vl);
  }
  ac(c) { const [, g] = this.solve(this.vl); c.y(this.a, this.k, g, 0); }
  current(s) { return this.solve(s.v(this.a) - s.v(this.k))[0]; }
}

class BJT {
  constructor(name, cn, bn, en, p) { this.type = 'Q'; this.name = name; this.c = cn; this.b = bn; this.e = en; this.p = Object.assign({ pol: 1, is: 1e-14, bf: 200, br: 4, vaf: 100, nf: 1, nr: 1, cje: 10e-12, cjc: 3e-12, tf: 0.35e-9, iph: 0, bvc: 60, ibvc: 1e-5 }, p); this.vbe = 0; this.vbc = 0; this.qbe = new QCap(); this.qbc = new QCap(); this.vcrit = VT * Math.log(VT / (Math.SQRT2 * this.p.is)); this.nbd = 1.5 * VT; this.vcbd = this.nbd * Math.log(this.nbd / (Math.SQRT2 * this.p.ibvc)); this.ubd = -this.p.bvc; }
  eval(vbe, vbc) {
    const p = this.p, e1 = lexp(vbe / (p.nf * VT)), e2 = lexp(vbc / (p.nr * VT));
    const ifw = p.is * (e1 - 1), irv = p.is * (e2 - 1), gf = p.is * e1 / (p.nf * VT), gr = p.is * e2 / (p.nr * VT);
    let ear = 1 - vbc / p.vaf, dear = -1 / p.vaf; if (ear < 0.1) { ear = 0.1; dear = 0; }
    const ict = (ifw - irv) * ear, dctbe = gf * ear, dctbc = -gr * ear + (ifw - irv) * dear;
    const nb = 1.5 * VT, xb = -(vbc + p.bvc) / nb, ebd = Math.exp(Math.min(xb, 60)), ibd = p.ibvc * ebd, dibd = -ibd / nb; // collector-base avalanche
    return { ic: ict - irv / p.br + ibd, ib: ifw / p.bf + irv / p.br + GMIN * (vbe + vbc) - ibd, gcbe: dctbe, gcbc: dctbc - gr / p.br + dibd, gbbe: gf / p.bf + GMIN, gbbc: gr / p.br + GMIN - dibd, ifw };
  }
  qbeF(s) { const p = this.p; return v => { const vv = s * v, ex = lexp(Math.min(vv, 0.9) / (p.nf * VT)); const [qj, cj] = junc(vv, p.cje, 0.75, 0.33); const q = qj + p.tf * p.is * (ex - 1); return [s * q, cj + p.tf * p.is * ex / (p.nf * VT)]; }; }
  qbcF(s) { const p = this.p, sg = s || p.pol; return v => { const [q, C] = junc(sg * v, p.cjc, 0.75, 0.33); return [sg * q, C]; }; }
  stamp(c) {
    const p = this.p, s = p.pol;
    let vbe = s * (c.v(this.b) - c.v(this.e)), vbc = s * (c.v(this.b) - c.v(this.c));
    const a = pnjlim(vbe, this.vbe, p.nf * VT, this.vcrit), b = pnjlim(vbc, this.vbc, p.nr * VT, this.vcrit);
    vbe = a; vbc = b;
    { const ub = -(vbc + p.bvc), ul = pnjlim(ub, this.ubd, this.nbd, this.vcbd); if (ul !== ub) { vbc = -(ul + p.bvc); c.noncon = true; } this.ubd = ul; }
    if (a !== s * (c.v(this.b) - c.v(this.e)) || vbc !== s * (c.v(this.b) - c.v(this.c))) c.noncon = true; this.vbe = vbe; this.vbc = vbc;
    const d = this.eval(vbe, vbc), vbea = s * vbe, vbca = s * vbc;
    const ceq = s * d.ic - d.gcbe * vbea - d.gcbc * vbca, beq = s * d.ib - d.gbbe * vbea - d.gbbc * vbca;
    const ic = c.ix(this.c), ib = c.ix(this.b), ie = c.ix(this.e);
    // collector row
    c.addA(ic, ib, d.gcbe + d.gcbc); c.addA(ic, ie, -d.gcbe); c.addA(ic, ic, -d.gcbc); c.addB(ic, -ceq - (p.iph ? s * p.iph : 0));
    // base row
    c.addA(ib, ib, d.gbbe + d.gbbc); c.addA(ib, ie, -d.gbbe); c.addA(ib, ic, -d.gbbc); c.addB(ib, -beq + (p.iph ? s * p.iph : 0));
    // emitter row = -(collector + base)
    c.addA(ie, ib, -(d.gcbe + d.gcbc + d.gbbe + d.gbbc)); c.addA(ie, ie, d.gcbe + d.gbbe); c.addA(ie, ic, d.gcbc + d.gbbc); c.addB(ie, ceq + beq);
    stampQ(c, this.qbe, this.b, this.e, this.qbeF(s)); stampQ(c, this.qbc, this.b, this.c, this.qbcF(s));
  }
  ac(c, w) {
    const d = this.eval(this.vbe, this.vbc), ic = c.ix(this.c), ib = c.ix(this.b), ie = c.ix(this.e), s = this.p.pol;
    c.addC(ic, ib, d.gcbe + d.gcbc, 0); c.addC(ic, ie, -d.gcbe, 0); c.addC(ic, ic, -d.gcbc, 0);
    c.addC(ib, ib, d.gbbe + d.gbbc, 0); c.addC(ib, ie, -d.gbbe, 0); c.addC(ib, ic, -d.gbbc, 0);
    c.addC(ie, ib, -(d.gcbe + d.gcbc + d.gbbe + d.gbbc), 0); c.addC(ie, ie, d.gcbe + d.gbbe, 0); c.addC(ie, ic, d.gcbc + d.gbbc, 0);
    const [, cbe] = this.qbeF(s)(s * this.vbe), [, cbc] = this.qbcF(s)(s * this.vbc); c.y(this.b, this.e, 0, w * cbe); c.y(this.b, this.c, 0, w * cbc);
  }
  initTran(c, uic) { initQ(c, this.qbe, this.b, this.e, this.qbeF(this.p.pol), uic); initQ(c, this.qbc, this.b, this.c, this.qbcF(this.p.pol), uic); }
  accept(c) { acceptQ(c, this.qbe, this.b, this.e, this.qbeF(this.p.pol)); acceptQ(c, this.qbc, this.b, this.c, this.qbcF(this.p.pol)); }
  currents(s) {
    const p = this.p, sg = p.pol, vbe = sg * (s.v(this.b) - s.v(this.e)), vbc = sg * (s.v(this.b) - s.v(this.c)), d = this.eval(vbe, vbc);
    const ib = sg * d.ib + (p.iph ? 0 : 0), ic = sg * d.ic; return { ic, ib, ie: -(ic + ib), vbe: sg * vbe, vce: s.v(this.c) - s.v(this.e) };
  }
}

/* JFET / MOSFET channel (Shichman-Hodges). p: {pol, vto, beta, lambda, kind:'jfet'|'mos'} (n-convention) */
function chan(vgs, vds, p) {
  const vgst = vgs - p.vto; if (vgst <= 0) return [0, 0, 0];
  const lam = p.lambda, b = p.beta;
  if (vds < vgst) { const f = 1 + lam * vds; return [b * vds * (2 * vgst - vds) * f, 2 * b * vds * f, b * (2 * vgst - 2 * vds) * f + b * vds * (2 * vgst - vds) * lam]; }
  const f = 1 + lam * vds; return [b * vgst * vgst * f, 2 * b * vgst * f, b * vgst * vgst * lam];
}
class FET {
  constructor(name, d, g, s, p) { this.type = 'FET'; this.name = name; this.d = d; this.g = g; this.s = s; this.p = Object.assign({ pol: 1, vto: -3, beta: 1.1e-3, lambda: 0.01, kind: 'jfet' }, p); this.vgsl = 0; this.vdsl = 0; this.gd1 = new Diode(name + '.gs', 0, 0, { is: 1e-14, n: 1 }); this.gd2 = new Diode(name + '.gd', 0, 0, { is: 1e-14, n: 1 }); }
  orient(c) { const sg = this.p.pol; let nd = this.d, ns = this.s; if (sg * (c.v(nd) - c.v(ns)) < 0) { nd = this.s; ns = this.d; } return [nd, ns, sg]; }
  stamp(c) {
    const [nd, ns, sg] = this.orient(c), p = this.p;
    let vgs = sg * (c.v(this.g) - c.v(ns)), vds = sg * (c.v(nd) - c.v(ns));
    const dg = vgs - this.vgsl; if (Math.abs(dg) > 1.5) { vgs = this.vgsl + Math.sign(dg) * 1.5; c.noncon = true; }
    const dd = vds - this.vdsl; if (Math.abs(dd) > 5) { vds = this.vdsl + Math.sign(dd) * 5; c.noncon = true; }
    this.vgsl = vgs; this.vdsl = vds; this.nd = nd; this.ns = ns;
    const [id, gm, gds] = chan(vgs, vds, p);
    c.vccs(nd, ns, this.g, ns, gm); c.g(nd, ns, gds + GMIN); c.cur(nd, ns, sg * id - gm * sg * vgs - gds * sg * vds);
    if (p.kind === 'jfet') { /* gate junction diodes (conduct when gate forward biased) */
      const fwd = (dio, a, k) => { const vv = sg === 1 ? c.v(a) - c.v(k) : c.v(k) - c.v(a); const vl = pnjlim(vv, dio.vl, VT, dio.vcrit); if (vl !== vv) c.noncon = true; dio.vl = vl; const [i, g] = dio.iv(vl); if (sg === 1) { c.g(a, k, g); c.cur(a, k, i - g * vl); } else { c.g(a, k, g); c.cur(a, k, -(i - g * vl)); } };
      fwd(this.gd1, this.g, this.s); fwd(this.gd2, this.g, this.d);
    }
  }
  ac(c) {
    const sg = this.p.pol, [id, gm, gds] = chan(this.vgsl, this.vdsl, this.p), nd = this.nd == null ? this.d : this.nd, ns = this.ns == null ? this.s : this.ns;
    c.vccs(nd, ns, this.g, ns, gm, 0); c.y(nd, ns, gds, 0);
  }
  currents(s) { const sg = this.p.pol; let nd = this.d, ns = this.s; if (sg * (s.v(nd) - s.v(ns)) < 0) { nd = this.s; ns = this.d; } const [id] = chan(sg * (s.v(this.g) - s.v(ns)), sg * (s.v(nd) - s.v(ns)), this.p); return { id: nd === this.d ? sg * id : -sg * id, vgs: s.v(this.g) - s.v(this.s), vds: s.v(this.d) - s.v(this.s) }; }
}

/* op-amp macro-model: gm stage -> dominant pole (A0,GBW) with slew limit, soft rail clamp, Rin, Rout */
class Opamp {
  constructor(name, inp, inn, out, vp, vn, x, p) {
    this.type = 'OA'; this.name = name; this.inp = inp; this.inn = inn; this.out = out; this.vp = vp; this.vn = vn; this.x = x;
    this.p = Object.assign({ a0: 2e5, gbw: 1e6, sr: 0.5e6, drop: 1.5, rin: 2e6, rout: 75, vos: 0 }, p);
    this.gm = 1e-3; this.rx = this.p.a0 / this.gm; this.cc = this.gm / (TWO_PI * this.p.gbw); this.imax = this.p.sr * this.cc;
    this.vxp = 0; this.ixp = 0; this.eps = 0.05; this.op = {}; this.vdl = 0;
  }
  rails(c) { const vh = c.v(this.vp) - this.p.drop, vl = c.v(this.vn) + this.p.drop; return [vh, vl]; }
  stage(vx, vh, vl) {
    if (vh - vl < 0.4) return [(vh + vl) / 2, 0];
    const e = this.eps, r1 = Math.sqrt((vx - vl) * (vx - vl) + e * e), f1 = 0.5 * (vx + vl + r1), d1 = 0.5 * (1 + (vx - vl) / r1);
    const r2 = Math.sqrt((f1 - vh) * (f1 - vh) + e * e), f = 0.5 * (f1 + vh - r2), d2 = 0.5 * (1 - (f1 - vh) / r2);
    return [f, d1 * d2];
  }
  stamp(c) {
    const p = this.p, vx = c.v(this.x), [vh, vl] = this.rails(c); let vd = c.v(this.inp) - c.v(this.inn) + (p.vos || 0);
    c.g(this.inp, this.inn, 1 / p.rin); c.g(this.inp, 0, 1e-9); c.g(this.inn, 0, 1e-9);
    c.g(this.vp, this.vn, 1 / 6000);
    { const sc = this.imax / this.gm, dv = vd - this.vdl; if (Math.abs(dv) > 3 * sc) { vd = this.vdl + Math.sign(dv) * 3 * sc; c.noncon = true; } this.vdl = vd; } // limit the Newton step on the input stage (tanh) to keep high-gain loops from ringing
    const th = Math.tanh(this.gm * vd / this.imax), Ix = this.imax * th, Jd = this.gm * (1 - th * th);
    const ix = c.ix(this.x), ip = c.ix(this.inp), im = c.ix(this.inn);
    c.addA(ix, ip, -Jd); c.addA(ix, im, Jd); c.addB(ix, Ix - Jd * vd);
    c.g(this.x, 0, 1 / this.rx);
    const Vc = Math.max(vh, -vl, 1) + 2, eps = 0.2, gc = 1e-2;
    const kn = z => z > eps ? [z, 1] : z < -eps ? [0, 0] : [(z + eps) * (z + eps) / (4 * eps), (z + eps) / (2 * eps)];
    const [k1, d1k] = kn(vx - Vc), [k2, d2k] = kn(-vx - Vc);
    const icl = gc * (k1 - k2), gcl = gc * (d1k + d2k);
    c.g(this.x, 0, gcl); c.cur(this.x, 0, icl - gcl * vx);
    if (c.mode === 'tran') { const f = c.method === 'be' ? 1 : 2, k = f * this.cc / c.dt; c.g(this.x, 0, k); c.cur(this.x, 0, -(k * this.vxp + (c.method === 'be' ? 0 : this.ixp))); }
    const [f, fp] = this.stage(vx, vh, vl), io = c.ix(this.out);
    c.g(this.out, 0, 1 / p.rout); c.addA(io, ix, -fp / p.rout); c.addB(io, (f - fp * vx) / p.rout);
    this.op = { th, gcl, fp, vh, vl };
  }
  ac(c, w) {
    const p = this.p, o = this.op, ix = c.ix(this.x), ip = c.ix(this.inp), im = c.ix(this.inn), io = c.ix(this.out);
    c.y(this.inp, this.inn, 1 / p.rin, 0); c.y(this.inp, 0, 1e-9, 0); c.y(this.inn, 0, 1e-9, 0); c.y(this.vp, this.vn, 1 / 6000, 0);
    const Jd = this.gm * (1 - o.th * o.th); c.addC(ix, ip, -Jd, 0); c.addC(ix, im, Jd, 0);
    c.y(this.x, 0, 1 / this.rx + o.gcl, w * this.cc);
    c.y(this.out, 0, 1 / p.rout, 0); c.addC(io, ix, -o.fp / p.rout, 0);
  }
  initTran(c) { this.vxp = c.v(this.x); this.ixp = 0; }
  accept(c) { const f = c.method === 'be' ? 1 : 2, k = f * this.cc / c.dt, vx = c.v(this.x); this.ixp = k * (vx - this.vxp) - (c.method === 'be' ? 0 : this.ixp); this.vxp = vx; }
  currents(s) { return { vd: s.v(this.inp) - s.v(this.inn) }; }
}

/* SCR: latching behavioural model (state: off/on) */
class SCR {
  constructor(name, a, k, g, p) { this.type = 'SCR'; this.name = name; this.a = a; this.k = k; this.g = g; this.p = Object.assign({ vt: 0.9, rt: 0.08, roff: 1e8, igt: 0.2e-3, ih: 5e-3, vbo: 400, rg: 60 }, p); this.on = false; this.gd = new Diode(name + '.g', g, k, { is: 2e-9, n: 1.6, rs: this.p.rg }); }
  stamp(c) {
    const p = this.p;
    if (this.on) { c.g(this.a, this.k, 1 / p.rt); c.cur(this.a, this.k, -p.vt / p.rt); } else c.g(this.a, this.k, 1 / p.roff);
    this.gd.stamp(c);
  }
  ac(c) { c.y(this.a, this.k, this.on ? 1 / this.p.rt : 1 / this.p.roff, 0); this.gd.ac(c); }
  gateI(c) { return this.gd.solve(c.v(this.g) - c.v(this.k))[0]; }
  anodeI(c) { const vak = c.v(this.a) - c.v(this.k); return this.on ? (vak - this.p.vt) / this.p.rt : vak / this.p.roff; }
  commit(c) {
    const p = this.p, vak = c.v(this.a) - c.v(this.k), ia = this.anodeI(c);
    if (!this.on) { if ((this.gateI(c) > p.igt && vak > 1.2) || vak > p.vbo) { this.on = true; return true; } }
    else if (ia < p.ih) { this.on = false; return true; }
    return false;
  }
  reset() { this.on = false; }
  currents(s) { const vak = s.v(this.a) - s.v(this.k); return { ia: this.on ? (vak - this.p.vt) / this.p.rt : vak / this.p.roff, vak, on: this.on }; }
}
/* UJT: emitter diode into the RB1/RB2 divider; RB1 collapses when Ie exceeds Ip, restores below Iv */
class UJT {
  constructor(name, e, b1, b2, x, p) { this.type = 'UJT'; this.name = name; this.e = e; this.b1 = b1; this.b2 = b2; this.x = x; this.p = Object.assign({ rbb: 5000, eta: 0.6, ip: 5e-6, iv: 5e-3, r1on: 100 }, p); this.on = false; this.last = 0; this.d = new Diode(name + '.e', e, x, { is: 1e-14, n: 1, rs: 5 }); }
  rb1() { return this.on ? this.p.r1on : this.p.eta * this.p.rbb; }
  stamp(c) { c.g(this.x, this.b1, 1 / this.rb1()); c.g(this.b2, this.x, 1 / (this.p.rbb * (1 - this.p.eta))); this.d.stamp(c); }
  ac(c) { c.y(this.x, this.b1, 1 / this.rb1(), 0); c.y(this.b2, this.x, 1 / (this.p.rbb * (1 - this.p.eta)), 0); this.d.ac(c); }
  ie(c) { return this.d.solve(c.v(this.e) - c.v(this.x))[0]; }
  /* off->on above the peak current while the emitter current is rising; on->off below the valley current while it is falling: a current-source sweep then follows the hysteresis loop without chatter */
  commit(c) { const ie = this.ie(c), dec = ie < this.last - 1e-12, inc = ie > this.last + 1e-12; this.last = ie; if (!this.on && ie > this.p.ip && inc) { this.on = true; return true; } if (this.on && ie < this.p.iv && dec) { this.on = false; return true; } return false; }
  reset() { this.on = false; this.last = 0; }
  currents(s) { return { ie: this.d.solve(s.v(this.e) - s.v(this.x))[0], ve: s.v(this.e) - s.v(this.b1), on: this.on }; }
}
/* ---------------- relay contacts, 555 timer, DC shunt machine ---------------- */
class RelayC { /* contacts driven by a coil inductor element */
  constructor(name, com, no, nc, coil, p) { this.type = 'RLY'; this.name = name; this.com = com; this.no = no; this.nc = nc; this.coil = coil; this.p = Object.assign({ ipull: 0.04, irel: 0.015, ron: 0.05, roff: 1e9 }, p); this.pulled = false; }
  stamp(c) { const p = this.p; c.g(this.com, this.no, 1 / (this.pulled ? p.ron : p.roff)); c.g(this.com, this.nc, 1 / (this.pulled ? p.roff : p.ron)); }
  ac(c) { const p = this.p; c.y(this.com, this.no, 1 / (this.pulled ? p.ron : p.roff), 0); c.y(this.com, this.nc, 1 / (this.pulled ? p.roff : p.ron), 0); }
  commit(c) { const i = Math.abs(c.x[this.coil.br[0]]); if (!this.pulled && i >= this.p.ipull) { this.pulled = true; return true; } if (this.pulled && i < this.p.irel) { this.pulled = false; return true; } return false; }
  reset() { this.pulled = false; }
}
class Timer555 {
  /* nodes: gnd trig out reset ctrl thr dis vcc n1(internal lower-threshold node). Divider resistors are added by the compiler */
  constructor(name, n, p) { this.type = 'T555'; this.name = name; Object.assign(this, n); this.p = Object.assign({ voh: 1.7, vol: 0.1, rout: 40, rdis: 12 }, p); this.q = 0; this.init = false; }
  stamp(c) {
    const p = this.p, vg = c.v(this.gnd), vcc = c.v(this.vcc);
    const target = this.q ? vcc - p.voh : vg + p.vol, ro = this.q ? p.rout : 10;
    c.g(this.out, 0, 1 / ro); c.cur(0, this.out, target / ro);
    c.g(this.dis, this.gnd, 1 / (this.q ? 1e9 : p.rdis));
    c.g(this.vcc, this.gnd, 1 / 4000); // quiescent current
  }
  ac(c) { c.y(this.out, 0, 1 / (this.q ? this.p.rout : 10), 0); c.y(this.dis, this.gnd, 1 / (this.q ? 1e9 : this.p.rdis), 0); c.y(this.vcc, this.gnd, 1 / 4000, 0); }
  commit(c) {
    const vg = c.v(this.gnd), rst = c.v(this.rst) - vg < 0.7, thr = c.v(this.thr) - vg > c.v(this.ctrl) - vg, trg = c.v(this.trig) - vg < c.v(this.n1) - vg;
    const powered = c.v(this.vcc) - vg > 3;
    const nq = !powered ? 0 : rst ? 0 : trg ? 1 : thr ? 0 : this.q;
    if (nq !== this.q) { this.q = nq; return true; } return false;
  }
  reset() { this.q = 0; }
}
class Machine {
  /* DC shunt machine, steady-state educational model. nodes a1 a2 f1 f2.  p: ra rf km ik t0 b tl (load torque N.m) */
  constructor(name, a1, a2, f1, f2, p) { this.type = 'M'; this.name = name; this.a1 = a1; this.a2 = a2; this.f1 = f1; this.f2 = f2; this.nbr = 2; this.p = Object.assign({ ra: 1.2, rf: 220, km: 1.636, ik: 0.25, t0: 0.5, b: 0.01, tl: 0, gen: false }, p); this.stalled = false; }
  kphi(vf) { const p = this.p, If = Math.max(vf / p.rf, 0), den = If + p.ik; return [p.km * If / den, p.km * p.ik / (p.rf * den * den)]; }
  fric(w) { const p = this.p, w0 = 2; return [p.t0 * Math.tanh(w / w0) + p.b * w, p.t0 * (1 - Math.pow(Math.tanh(w / w0), 2)) / w0 + p.b]; }
  stamp(c) {
    const p = this.p, ia = c.ix(this.a1), ib = c.ix(this.a2), fa = c.ix(this.f1), fb = c.ix(this.f2), bi = this.br[0], bw = this.br[1];
    c.g(this.f1, this.f2, 1 / p.rf); c.addA(ia, bi, 1); c.addA(ib, bi, -1);
    const vf = c.v(this.f1) - c.v(this.f2), Ia = c.x[bi], w = c.x[bw], [K, dK] = this.kphi(vf);
    c.nlRow(bi, c.v(this.a1) - c.v(this.a2) - p.ra * Ia - K * w, [[ia, 1], [ib, -1], [bi, -p.ra], [bw, -K], [fa, -w * dK], [fb, w * dK]]);
    if (this.stalled) { c.addA(bw, bw, 1); }
    else { const [fr, dfr] = this.fric(w); c.nlRow(bw, K * Ia - fr - p.tl, [[bi, K], [bw, -dfr], [fa, Ia * dK], [fb, -Ia * dK]]); }
  }
  commit(c) {
    const p = this.p, bi = this.br[0], bw = this.br[1], w = c.x[bw];
    if (!this.stalled && w < -1e-3) { this.stalled = true; return true; }
    if (this.stalled) { const [K] = this.kphi(c.v(this.f1) - c.v(this.f2)); if (K * c.x[bi] > p.tl + p.t0 * 1.02) { this.stalled = false; return true; } }
    return false;
  }
  reset() { this.stalled = false; }
  info(s) { const p = this.p, Ia = s.x[this.br[0]], w = s.x[this.br[1]], vf = s.v(this.f1) - s.v(this.f2), [K] = this.kphi(vf); return { ia: Ia, w, rpm: w * 60 / TWO_PI, if_: vf / p.rf, ea: K * w, te: K * Ia, k: K, tfric: this.fric(w)[0] }; }
}

/* ---------------- simulator ---------------- */
class Sim {
  constructor(net) {
    this.net = net; const n0 = net.nn - 1; let nb = 0;
    for (const el of net.els) { el.br = []; for (let k = 0; k < (el.nbr || 0); k++) el.br.push(n0 + nb++); }
    this.n0 = n0; this.n = n0 + nb; this.ctx = new Ctx(this.n, n0); this.x = this.ctx.x;
    this.stateful = net.els.filter(e => e.commit); this.flags = { ccLimit: [], singular: false, noconv: false };
  }
  resetStates() { for (const e of this.net.els) if (e.reset) e.reset(); this.ctx.x.fill(0); }
  _newton(mode, t, dt, method, maxIter, gx, scale) {
    const c = this.ctx, n = this.n, n0 = this.n0, els = this.net.els; c.mode = mode; c.t = t; c.dt = dt; c.method = method; c.srcScale = scale == null ? 1 : scale;
    for (let it = 0; it < maxIter; it++) {
      c.clear(); c.noncon = false;
      for (let k = 0; k < els.length; k++) els[k].stamp(c);
      for (let i = 0; i < n0; i++) c.A[i * n + i] += GMIN + (gx || 0);
      const xn = solveLinear(c.A, c.b, n);
      if (!xn) { this.flags.singular = true; return { ok: false, singular: true }; }
      let conv = true;
      for (let i = 0; i < n; i++) { if (!isFinite(xn[i])) return { ok: false }; const d = Math.abs(xn[i] - c.x[i]); if (d > (i < n0 ? VNTOL : ABSTOL) + RELTOL * Math.max(Math.abs(xn[i]), Math.abs(c.x[i]))) conv = false; }
      if (it > 40) { for (let i = 0; i < n; i++) xn[i] = c.x[i] + 0.5 * (xn[i] - c.x[i]); }
      c.x.set(xn);
      if (conv && !c.noncon && it > 0) return { ok: true, iter: it };
    }
    return { ok: false };
  }
  _stable(mode, t, dt, method, maxIter, gx, scale) {
    let r = this._newton(mode, t, dt, method, maxIter, gx, scale), flips = false;
    for (let k = 0; k < 10 && this.stateful.length; k++) {
      let ch = false; for (const e of this.stateful) if (e.commit(this.ctx)) ch = true;
      if (!ch) break; flips = true; r = this._newton(mode, t, dt, method, maxIter, gx, scale);
    }
    r.flips = flips; return r;
  }
  op(opts) {
    opts = opts || {}; const c = this.ctx; if (!opts.keep) this.x.fill(0);
    let r = this._stable('op', 0, 0, 'be', 120, 0, 1);
    if (!r.ok) { // gmin stepping
      this.x.fill(0); let g = 1e-2; r = { ok: true };
      for (; g >= 1e-13 && r.ok; g /= 10) r = this._stable('op', 0, 0, 'be', 100, g, 1);
      if (r.ok) r = this._stable('op', 0, 0, 'be', 100, 0, 1);
    }
    if (!r.ok) { // source stepping
      this.x.fill(0);
      for (let s = 0.05; s <= 1.0001; s += 0.05) { r = this._stable('op', 0, 0, 'be', 100, 1e-9, s); if (!r.ok) break; }
      if (r.ok) r = this._stable('op', 0, 0, 'be', 100, 0, 1);
    }
    this.flags.noconv = !r.ok; return this.solution();
  }
  solution() { const s = { x: Float64Array.from(this.x), ok: !this.flags.noconv, flags: this.flags, mode: this.ctx.mode, t: this.ctx.t }; s.v = k => k > 0 ? s.x[k - 1] : 0; s.vn = nm => s.v(this.net.node(nm)); s.sim = this; s.ccLimit = this.net.els.filter(e => e.type === 'PSU' && e.cc).map(e => e.name); return s; }
  sweep(setter, values, opts) {
    const out = []; this.x.fill(0); this.resetStates();
    for (const v of values) { setter(v); const first = out.length === 0; if (first) this.x.fill(0); const r = this._stable('op', 0, 0, 'be', 80, 0, 1); let ok = r.ok; if (!ok) { const keep = Float64Array.from(this.x); this.x.fill(0); const r2 = this._stable('op', 0, 0, 'be', 120, 0, 1); ok = r2.ok; if (!ok) this.x.set(keep); } const s = this.solution(); s.ok = ok; s.sweepValue = v; out.push(s); }
    return out;
  }
  ac(freqs, opts) {
    opts = opts || {}; if (!opts.noop) this.op();
    const n = this.n, n0 = this.n0, ac = new ACtx(n, n0), els = this.net.els, res = { f: freqs, X: [], n, n0 };
    for (const f of freqs) {
      const w = TWO_PI * f; ac.clear(); ac.w = w;
      for (const e of els) if (e.ac) e.ac(ac, w);
      for (let i = 0; i < n0; i++) ac.addC(i, i, GMIN, 0);
      const x = solveLinear(ac.A, ac.b, 2 * n); res.X.push(x || new Float64Array(2 * n));
    }
    res.v = (node, k) => { if (node === 0) return [0, 0]; const x = res.X[k]; return [x[node - 1], x[node - 1 + n]]; };
    res.mag = (node) => res.X.map((x, k) => { const [a, b] = res.v(node, k); return Math.hypot(a, b); });
    res.ph = (node) => res.X.map((x, k) => { const [a, b] = res.v(node, k); return Math.atan2(b, a) * 180 / Math.PI; });
    res.br = (el, k) => { const x = res.X[k]; return [x[el.br[0]], x[el.br[0] + n]]; };
    return res;
  }
  tran(o) {
    const c = this.ctx, els = this.net.els, n = this.n, tstop = o.tstop, dtmax = o.dtmax, dtmin = o.dtmin || dtmax / 200;
    if (o.uic) { this.resetStates(); } else this.op();
    for (const e of els) if (e.initTran) e.initTran(c, !!o.uic);
    for (const e of els) if (e.reset && o.uic) e.reset();
    c.mode = 'tran';
    const T = [0], X = [Float64Array.from(c.x)], srcs = els.filter(e => e.nextBreak);
    let t = 0, dt = o.uic ? Math.min(dtmax, dtmin * 4) : dtmax, steps = 0, be = 3, fail = 0, maxSteps = o.maxSteps || 400000;
    while (t < tstop - 1e-12 * tstop && steps < maxSteps) {
      let h = Math.min(dt, tstop - t), nb = Infinity;
      for (const s of srcs) { const b = s.nextBreak(t); if (b < nb) nb = b; }
      let landed = false; if (nb < t + h * 1.0001) { h = Math.max(nb - t, dtmin * 0.01); landed = true; }
      const save = Float64Array.from(c.x); let r, tries = 0, hh = h;
      for (; tries < 8; tries++) { r = this._stable('tran', t + hh, hh, be > 0 ? 'be' : 'trap', 60, 0, 1); if (r.ok) break; c.x.set(save); hh /= 4; }
      if (!r.ok) { this.flags.noconv = true; break; }
      for (const e of els) if (e.accept) e.accept(c);
      t += hh; steps++; T.push(t); X.push(Float64Array.from(c.x));
      if (be > 0) be--; if (landed || tries > 0) be = Math.max(be, 2);
      if (r.flips) { dt = dtmin; be = Math.max(be, 1); } else dt = Math.min(dtmax, dt * 1.6);
    }
    const res = { t: T, X, n, n0: this.n0, steps };
    res.node = k => { const a = new Float64Array(T.length); if (k > 0) for (let i = 0; i < T.length; i++) a[i] = X[i][k - 1]; return a; };
    res.branch = (el, j) => { const a = new Float64Array(T.length), b = el.br[j || 0]; for (let i = 0; i < T.length; i++) a[i] = X[i][b]; return a; };
    return res;
  }
}

/* ---------------- measurement helpers on (t,y) arrays ---------------- */
const M = {
  resample(t, y, t0, t1, N) { const out = new Float64Array(N); let j = 0; for (let i = 0; i < N; i++) { const tt = t0 + (t1 - t0) * i / (N - 1); while (j < t.length - 2 && t[j + 1] < tt) j++; const f = (tt - t[j]) / ((t[j + 1] - t[j]) || 1); out[i] = y[j] + (y[Math.min(j + 1, t.length - 1)] - y[j]) * clampv(f, 0, 1); } return out; },
  window(t, y, t0, t1) { const ts = [], ys = []; for (let i = 0; i < t.length; i++) if (t[i] >= t0 && t[i] <= t1) { ts.push(t[i]); ys.push(y[i]); } return [ts, ys]; },
  mean(t, y, t0, t1) { let s = 0, d = 0; for (let i = 1; i < t.length; i++) { if (t[i] < t0 || t[i - 1] > t1) continue; const h = t[i] - t[i - 1]; s += 0.5 * (y[i] + y[i - 1]) * h; d += h; } return d ? s / d : 0; },
  rms(t, y, t0, t1, ac) { const m = ac ? M.mean(t, y, t0, t1) : 0; let s = 0, d = 0; for (let i = 1; i < t.length; i++) { if (t[i] < t0 || t[i - 1] > t1) continue; const h = t[i] - t[i - 1], a = y[i] - m, b = y[i - 1] - m; s += (a * a + a * b + b * b) / 3 * h; d += h; } return d ? Math.sqrt(s / d) : 0; },
  minmax(t, y, t0, t1) { let lo = Infinity, hi = -Infinity; for (let i = 0; i < t.length; i++) if (t[i] >= t0 && t[i] <= t1) { if (y[i] < lo) lo = y[i]; if (y[i] > hi) hi = y[i]; } return [lo, hi]; },
  crossings(t, y, level, rising) { const out = []; for (let i = 1; i < t.length; i++) { const a = y[i - 1] - level, b = y[i] - level; if ((rising && a < 0 && b >= 0) || (!rising && a > 0 && b <= 0)) out.push(t[i - 1] + (t[i] - t[i - 1]) * (-a) / ((b - a) || 1)); } return out; },
  freq(t, y, t0, t1) { const [lo, hi] = M.minmax(t, y, t0, t1), mid = (lo + hi) / 2; const [ts, ys] = M.window(t, y, t0, t1); const cr = M.crossings(ts, ys, mid, true); if (cr.length < 2) return 0; return (cr.length - 1) / (cr[cr.length - 1] - cr[0]); },
  interp(xs, ys, x) { for (let i = 1; i < xs.length; i++) if ((xs[i - 1] - x) * (xs[i] - x) <= 0) { const f = (x - xs[i - 1]) / ((xs[i] - xs[i - 1]) || 1); return ys[i - 1] + f * (ys[i] - ys[i - 1]); } return NaN; },
  /* harmonic amplitudes (peak) of y at fundamental f over whole periods inside [w0,w1]; returns {a:[dc,h1..hK], thd} */
  harm(t, y, f, w0, w1, K) { K = K || 9; const n = Math.max(1, Math.floor((w1 - w0) * f + 1e-9)), T = n / f, N = 2048, ys = M.resample(t, y, w1 - T, w1, N + 1), a = [0]; for (let i = 0; i < N; i++) a[0] += ys[i] / N; for (let k = 1; k <= K; k++) { let c = 0, s = 0; for (let i = 0; i < N; i++) { const ph = 2 * Math.PI * k * n * i / N; c += ys[i] * Math.cos(ph); s += ys[i] * Math.sin(ph); } a.push(2 * Math.hypot(c, s) / N); } let h2 = 0; for (let k = 2; k <= K; k++) h2 += a[k] * a[k]; return { a, thd: Math.sqrt(h2) / (a[1] || 1e-30) }; }
};
function logspace(f1, f2, ppd) { const n = Math.max(2, Math.round(Math.log10(f2 / f1) * ppd) + 1), out = []; for (let i = 0; i < n; i++) out.push(f1 * Math.pow(f2 / f1, i / (n - 1))); return out; }
function linspace(a, b, n) { const o = []; for (let i = 0; i < n; i++) o.push(a + (b - a) * i / (n - 1)); return o; }

return { VT, Netlist, Sim, Ctx, R, C, L, Xfmr, Vsrc, Isrc, Psu, Diode, BJT, FET, Opamp, SCR, UJT, RelayC, Timer555, Machine, waveValue, chan, M, logspace, linspace, solveLinear, version: '1.0.0' };
});
