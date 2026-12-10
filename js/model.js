/* Shared circuit model -> netlist compiler, fault finder, instrument readouts, SPICE export. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./parts.js')); else root.MODEL = factory(root.VCE, root.PARTS); })(typeof self !== 'undefined' ? self : this, function (V, PARTS) {
'use strict';
const { DEFS, BUILD } = PARTS;
const fmt = (x, d) => { if (!isFinite(x)) return '—'; const a = Math.abs(x); if (a === 0) return '0'; const u = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']]; for (const [s, p] of u) if (a >= s * 0.9995) { const v = x / s; return (Math.abs(v) >= 100 ? v.toFixed(Math.max(0, (d || 3) - 3)) : Math.abs(v) >= 10 ? v.toFixed(Math.max(0, (d || 3) - 2)) : v.toFixed((d || 3) - 1)) + p; } return x.toExponential(2); };
function parseSI(str) { if (typeof str === 'number') return str; const m = String(str).trim().replace(/[ΩΩohms]+$/i, '').replace(/µ/g, 'u').match(/^([+-]?[0-9]*\.?[0-9]+(?:e[+-]?\d+)?)\s*([a-zA-Z]*)$/); if (!m) return NaN; const mult = { T: 1e12, G: 1e9, M: 1e6, MEG: 1e6, K: 1e3, k: 1e3, m: 1e-3, u: 1e-6, n: 1e-9, p: 1e-12, f: 1e-15, '': 1, F: 1, H: 1, V: 1, A: 1, s: 1, S: 1, Hz: 1 }; const sfx = m[2]; let k = 1; if (sfx) { const key = sfx.length > 1 && /^(meg)/i.test(sfx) ? 'MEG' : sfx[0]; k = mult[key] != null ? mult[key] : (mult[key.toLowerCase()] != null ? mult[key.toLowerCase()] : 1); if (sfx === 'F' || sfx === 'H' || sfx === 'V' || sfx === 'A' || sfx === 'Hz' || sfx === 's' || sfx === 'S') k = 1; } return parseFloat(m[1]) * k; }

function netsOf(model) {
  const parent = new Map(); const find = a => { if (!parent.has(a)) parent.set(a, a); let r = a; while (parent.get(r) !== r) r = parent.get(r); while (parent.get(a) !== r) { const n = parent.get(a); parent.set(a, r); a = n; } return r; };
  const union = (a, b) => { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); };
  const pinsAll = [];
  for (const part of model.parts) for (const pin of DEFS[part.type].pins) { const a = part.id + '.' + pin.n; pinsAll.push(a); find(a); }
  for (const w of model.wires) { if (parent.has(w.a) && parent.has(w.b)) union(w.a, w.b); }
  let gref = null;
  for (const part of model.parts) if (part.type === 'gnd') { const a = part.id + '.G'; if (gref) union(gref, a); else gref = a; }
  const groups = new Map();
  for (const a of pinsAll) { const r = find(a); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(a); }
  const gr = gref ? find(gref) : null; let k = 0; const nets = [], netIndex = new Map();
  for (const [r, pins] of groups) { const name = r === gr ? '0' : 'N' + (++k); const net = { name, pins, ground: r === gr }; nets.push(net); for (const a of pins) netIndex.set(a, net); }
  return { nets, netIndex, hasGround: !!gref };
}

function compile(model) {
  const nl = new V.Netlist(), N = netsOf(model), meters = [], parts = {}; const lint = [];
  for (const part of model.parts) {
    parts[part.id] = part; const def = DEFS[part.type];
    const c = { id: part.id, p: Object.assign(PARTS.defaults(part.type), part.p || {}), nl, V, reg: {}, internal: b => nl.internal(b), n: pin => { const net = N.netIndex.get(part.id + '.' + pin); if (!net) throw new Error('bad pin ' + part.id + '.' + pin); const alone = net.pins.length === 1 && !net.ground; return nl.node(alone ? 'NC.' + part.id + '.' + pin : net.name); } };
    BUILD[part.type](c);
    if (c.meter) meters.push(Object.assign({ id: part.id, type: part.type, part }, c.meter));
  }
  const nodeOf = addr => { const net = N.netIndex.get(addr); if (!net) return -1; const alone = net.pins.length === 1 && !net.ground; return nl.node(alone ? 'NC.' + addr : net.name); };
  const comp = { nl, nets: N.nets, netIndex: N.netIndex, hasGround: N.hasGround, meters, nodeOf, parts, model, lint };
  comp.lint = staticLint(model, comp);
  return comp;
}

function staticLint(model, comp) {
  const out = [], wiredPins = new Set(); for (const w of model.wires) { wiredPins.add(w.a); wiredPins.add(w.b); }
  const active = model.parts.some(p => ['psu', 'dcsup', 'fg', 'acsrc', 'isrc'].includes(p.type));
  if (active && !comp.hasGround) out.push({ sev: 'error', code: 'noground', msg: 'No ground reference. Place a Ground symbol on the common return (usually the supply − terminal) so voltages can be measured.' });
  for (const part of model.parts) {
    const need = PARTS.NEED[part.type]; if (!need) continue;
    for (const pn of need) { const a = part.id + '.' + pn, net = comp.netIndex.get(a); if (net && net.pins.length === 1 && !net.ground) out.push({ sev: 'warn', code: 'dangling', part: part.id, pin: pn, msg: `${part.id} pin ${DEFS[part.type].pins.find(p => p.n === pn).label} is not connected. No current can flow through ${part.id} until both ends are wired.` }); }
  }
  for (const part of model.parts) { if (['psu', 'dcsup', 'fg', 'acsrc', 'isrc'].includes(part.type)) { const pins = DEFS[part.type].pins, a = comp.netIndex.get(part.id + '.' + pins[0].n), b = comp.netIndex.get(part.id + '.' + pins[1].n); if (a && a === b) out.push({ sev: 'error', code: 'srcshort', part: part.id, msg: `${part.id} has both terminals on the same net: a wire shorts the source. Remove the wire between its + and − terminals.` }); } }
  // DC connectivity to ground for floating nets
  const nl = comp.nl, nn = nl.nn, par = Array.from({ length: nn }, (_, i) => i), f = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; }, un = (a, b) => { a = f(a); b = f(b); if (a !== b) par[a] = b; };
  for (const e of nl.els) {
    switch (e.type) {
      case 'R': case 'L': case 'V': case 'PSU': un(e.a, e.b); break; case 'D': un(e.a, e.k); break;
      case 'Q': un(e.c, e.e); un(e.b, e.e); break;
      case 'FET': un(e.d, e.s); if (e.p.kind === 'jfet') un(e.g, e.s); break;
      case 'OA': un(e.out, 0); un(e.vp, e.vn); un(e.inp, e.inn); break;
      case 'SCR': un(e.a, e.k); un(e.g, e.k); break; case 'UJT': un(e.e, e.x); un(e.x, e.b1); un(e.b2, e.x); break;
      case 'T': for (const w of e.w) un(w.a, w.b); break; case 'M': un(e.a1, e.a2); un(e.f1, e.f2); break;
      case 'T555': un(e.vcc, e.gnd); un(e.out, 0); un(e.dis, e.gnd); break; case 'RLY': un(e.com, e.no); un(e.com, e.nc); break; case 'I': break;
    }
  }
  const g0 = f(0);
  for (const net of comp.nets) { if (net.ground || net.pins.length === 0) continue; const node = nl.names.get(net.name); if (node == null) continue; if (f(node) !== g0 && net.pins.length >= 1 && !nl.els.some(e => e.type === 'L' && f(e.a) === f(node)) && !net.pins.some(a => /^T\d*\./.test(a) || (comp.model.parts.find(q => q.id === a.split('.')[0]) || {}).type === 'xfmr' || (comp.model.parts.find(q => q.id === a.split('.')[0]) || {}).type === 'xfmr_ct')) { const alone = net.pins.length === 1; if (!alone) out.push({ sev: 'warn', code: 'floating', net: net.name, pins: net.pins, msg: `Net ${net.name} (${net.pins.slice(0, 4).join(', ')}) has no DC path to ground: it is a floating node, so its voltage is undefined. Connect it to the circuit's return or to a ground symbol.` }); } }
  return out;
}

function waveWindow(res, o) { const T = res.t, t1 = T[T.length - 1], t0 = o && o.t0 != null ? o.t0 : t1 * 0.5; return [t0, t1]; }
/* readout for each meter. data = {op, tran, ac, win:[t0,t1]} */
function readMeter(m, comp, data) {
  const sol = data.op, tr = data.tran, win = data.win;
  const vOf = (a, b) => { if (tr) { const A = tr.node(a), Bn = tr.node(b), d = A.map((x, i) => x - Bn[i]); return d; } return null; };
  const ov = (a, b) => (sol ? sol.v(a) - sol.v(b) : 0);
  const elR = id => comp.nl.get(id);
  const res = { kind: m.kind, id: m.id, val: 0, text: '—', unit: '' }; const ph = data.phasor ? data.ac : null;
  if (ph && (m.kind === 'ammeter' || m.kind === 'voltmeter' || (m.kind === 'dmm' && ['dcv', 'acv', 'dca'].includes(m.mode)))) { const e = elR(m.el), cur = m.kind === 'ammeter' || m.mode === 'dca'; const [ar, ai] = ph.v(cur ? e.a : m.a, 0), [br, bi] = ph.v(cur ? e.b : m.b, 0); let v = Math.hypot(ar - br, ai - bi) / Math.SQRT2; if (cur) v /= e.r; res.val = v; res.unit = cur ? 'A' : 'V'; res.text = fmt(v, 4) + res.unit; res.drop = 0; return res; }
  const meanTr = arr => V.M.mean(tr.t, arr, win[0], win[1]), rmsTr = (arr, ac) => V.M.rms(tr.t, arr, win[0], win[1], ac);
  if (m.kind === 'ammeter' || (m.kind === 'dmm' && m.mode === 'dca')) {
    const e = elR(m.el), a = e.a, b = e.b; let v;
    if (tr) { const d = vOf(a, b).map(x => x / e.r); v = meanTr(d); res.rms = rmsTr(d, false); } else v = ov(a, b) / e.r;
    res.val = v; res.unit = 'A'; res.drop = tr ? meanTr(vOf(a, b)) : ov(a, b); res.text = fmt(v, 4) + 'A';
  } else if (m.kind === 'voltmeter' || (m.kind === 'dmm' && (m.mode === 'dcv' || m.mode === 'acv'))) {
    let v; if (m.kind === 'dmm' && m.mode === 'acv') { v = tr ? rmsTr(vOf(m.a, m.b), true) : 0; if (!tr && data.ac) v = 0; } else v = tr ? meanTr(vOf(m.a, m.b)) : ov(m.a, m.b);
    res.val = v; res.unit = 'V'; res.text = fmt(v, 4) + 'V';
  } else if (m.kind === 'dmm') {
    const e = elR(m.el), src = elR(m.el + '.src'), vm = ov(m.a, m.b); let i;
    const mid = src.a, vmid = sol.v(mid) - sol.v(m.b); i = (vmid - vm) / e.r;
    if (m.mode === 'ohm' || m.mode === 'cont') { const R = i > 1e-12 ? vm / i : Infinity; res.val = R; res.unit = 'Ω'; res.text = R > 4e7 || !isFinite(R) ? 'OL' : fmt(R, 4) + 'Ω'; res.beep = m.mode === 'cont' && R < 30; res.live = Math.abs(vm) > 0.45 && i < 0; }
    else { res.val = vm; res.unit = 'V'; res.text = vm > 2.95 ? 'OL' : fmt(vm, 3) + 'V'; }
  } else if (m.kind === 'wattmeter') {
    const ac = data.acr; if (ac) { const ei = elR(m.el + '.i'), ev = elR(m.el + '.v'); const [i1r, i1i] = ac.v(ei.a, 0), [i2r, i2i] = ac.v(ei.b, 0), [v1r, v1i] = ac.v(ev.a, 0), [v2r, v2i] = ac.v(ev.b, 0); const Ir = (i1r - i2r) / ei.r, Ii = (i1i - i2i) / ei.r, Vr = v1r - v2r, Vi = v1i - v2i; res.val = 0.5 * (Vr * Ir + Vi * Ii); res.unit = 'W'; res.text = fmt(res.val, 4) + 'W'; res.q = 0.5 * (Vi * Ir - Vr * Ii); } else res.text = '—';
  } else if (m.kind === 'machine') { const mac = elR(m.el); const info = mac.info(sol); Object.assign(res, info); res.text = Math.round(info.rpm) + ' rpm'; }
  return res;
}

function elementCurrent(comp, id, data) { const e = comp.nl.get(id); if (!e) return NaN; const tr = data.tran, sol = data.op; if (e.type === 'R') { if (tr) { const A = tr.node(e.a), B = tr.node(e.b); return V.M.mean(tr.t, A.map((x, i) => (x - B[i]) / e.r), data.win[0], data.win[1]); } return (sol.v(e.a) - sol.v(e.b)) / e.r; } return e.current(sol); }

function diagnose(comp, data) {
  const out = comp.lint.slice(), sol = data.op, nl = comp.nl;
  if (data.err) out.push({ sev: 'error', code: 'solver', msg: data.err });
  if (sol && sol.ccLimit && sol.ccLimit.length) for (const n of sol.ccLimit) out.push({ sev: 'error', code: 'cc', part: n, msg: `Power supply ${n} is in current limit and its voltage has collapsed. Its output is shorted or overloaded: look for a wire or ammeter placed directly across the supply, or a missing series resistor.` });
  if (!sol) return out;
  const tr = data.tran;
  for (const m of comp.meters) {
    if (m.kind === 'ammeter' || (m.kind === 'dmm' && m.mode === 'dca')) { const r = readMeter(m, comp, data), rng = (m.part.p && m.part.p.range) || 1; if (Math.abs(r.drop) > Math.max(0.5, 0.2 * rng)) out.push({ sev: 'error', code: 'ammpar', part: m.id, msg: `${m.id} has ${fmt(Math.abs(r.drop), 3)}V across it: it is connected in parallel with a source or load. An ammeter must be connected in series so the circuit current flows through it.` }); else if (r.val < -1e-9) out.push({ sev: 'info', code: 'neg', part: m.id, msg: `${m.id} reads negative: the current enters its − terminal. Swap its leads to read a positive value.` }); }
    if (m.kind === 'voltmeter' || (m.kind === 'dmm' && (m.mode === 'dcv'))) { const a = comp.netIndex.get(m.id + '.' + (m.type === 'dmm' ? 'V' : '+')), b = comp.netIndex.get(m.id + '.' + (m.type === 'dmm' ? 'COM' : '-')); const r = readMeter(m, comp, data); if (a && b && a !== b && a.pins.length === 2 && b.pins.length === 2 && !a.ground && !b.ground && Math.abs(r.val) > 1) out.push({ sev: 'warn', code: 'vmser', part: m.id, msg: `${m.id} looks like it is in series with the circuit (each lead shares a net with only one other part). A voltmeter has very high resistance, so it blocks the current and reads almost the full supply. Connect it in parallel across the element to be measured.` }); if (r.val < -1e-6 && Math.abs(r.val) > 0.01) out.push({ sev: 'info', code: 'neg', part: m.id, msg: `${m.id} reads negative: its + lead is at the lower potential. Swap the leads to read a positive value.` }); }
    if (m.kind === 'dmm' && (m.mode === 'ohm' || m.mode === 'cont')) { const r = readMeter(m, comp, data); if (r.live) out.push({ sev: 'warn', code: 'ohmlive', part: m.id, msg: `${m.id} is measuring resistance in a circuit that has voltage across the leads. Switch the circuit supply off or disconnect the part first, otherwise the reading is meaningless.` }); }
  }
  for (const part of comp.model.parts) {
    const p = Object.assign(PARTS.defaults(part.type), part.p || {});
    if (part.type === 'ecap') { const net1 = comp.nodeOf(part.id + '.+'), net2 = comp.nodeOf(part.id + '.-'); const v = sol.v(net1) - sol.v(net2); if (v < -1) out.push({ sev: 'warn', code: 'ecaprev', part: part.id, msg: `${part.id} is reverse-biased by ${fmt(-v, 3)}V. Electrolytic capacitors are polarised: connect + to the more positive side or the part can vent.` }); }
    if (part.type === 'res') { const e = nl.get(part.id), I = (sol.v(e.a) - sol.v(e.b)) / e.r, pw = I * I * e.r; if (pw > p.w * 1.2) out.push({ sev: 'warn', code: 'overpower', part: part.id, msg: `${part.id} dissipates ${fmt(pw, 3)}W but is rated ${p.w}W: it would overheat. Increase its resistance or use a higher power resistor.` }); }
    if (part.type === 'led') { const e = nl.get(part.id), I = e.current(sol); if (I > 0.03) out.push({ sev: 'warn', code: 'ledover', part: part.id, msg: `${part.id} carries ${fmt(I, 3)}A, above its 30 mA limit. Add a series resistor.` }); }
    if (part.type === 'opamp') { const e = nl.get(part.id), vo = sol.v(e.out), vh = sol.v(e.vp) - e.p.drop, vl = sol.v(e.vn) + e.p.drop; if (sol.v(e.vp) - sol.v(e.vn) < 3) out.push({ sev: 'warn', code: 'oapower', part: part.id, msg: `${part.id} is not powered (V+ and V− are not connected to the supplies). Connect +12 V to V+ and −12 V to V−.` }); else if (Math.abs(vo - vh) < 0.4 || Math.abs(vo - vl) < 0.4) out.push({ sev: 'info', code: 'oasat', part: part.id, msg: `${part.id} output is saturated at ${fmt(vo, 3)}V (about 1.5 V below the supply rail). With no negative feedback an op-amp behaves as a comparator.` }); }
    if (part.type === 'dcm') { const e = nl.get(part.id), I = e.info(sol); if (Math.abs(I.ia) > 40) out.push({ sev: 'warn', code: 'starter', part: part.id, msg: `Armature current is ${fmt(Math.abs(I.ia), 3)}A (rated 12 A). Put the starter or armature rheostat in series with the armature before applying full voltage.` }); }
  }
  const seen = new Set(); return out.filter(d => { const k = d.code + (d.part || d.net || ''); if (seen.has(k)) return false; seen.add(k); return true; });
}

/* ---- run an analysis on a model ----
   spec: {kind:'op'|'tran'|'ac'|'sweep', ...}.  returns {comp, op, tran, ac, acr, win, diag, readings} */
function simulate(model, spec) {
  spec = spec || { kind: 'op' }; const comp = compile(model); const sim = new V.Sim(comp.nl); const data = { comp, sim, spec };
  try {
    if (spec.kind === 'tran') {
      const tr = sim.tran({ tstop: spec.tstop, dtmax: spec.dtmax, uic: spec.uic, dtmin: spec.dtmin }); data.tran = tr; data.op = sim.solution(); data.op.x = tr.X[tr.X.length - 1]; data.win = spec.win || [spec.tstop * (spec.wstart != null ? spec.wstart : 0.5), spec.tstop];
      data.op.ok = !sim.flags.noconv;
    } else if (spec.kind === 'phasor') { data.op = sim.op(); data.ac = sim.ac([spec.f || 50], { noop: true }); data.acr = data.ac; data.phasor = true; data.win = [0, 0];
    } else if (spec.kind === 'ac') { data.op = sim.op(); data.ac = sim.ac(spec.freqs, { noop: true }); data.acr = data.ac; data.win = [0, 0]; }
    else { data.op = sim.op(); data.win = [0, 0]; }
    if (spec.kind !== 'ac' && comp.model.parts.some(p => p.type === 'wattmeter' || p.type === 'xfmr')) { /* AC phasor for wattmeters at the source frequency */ const acs = comp.model.parts.find(p => p.type === 'acsrc'); if (acs && spec.kind !== 'tran') { const f = (acs.p && acs.p.f) || 50; data.acr = sim.ac([f], { noop: false }); data.op = sim.solution(); } }
  } catch (e) { data.err = 'Solver error: ' + e.message; data.op = null; }
  if (data.op && !data.op.ok && !data.err) data.err = 'The solver did not converge. Check for a voltage-source loop, missing ground or a floating node.';
  if (data.err && data.op == null) data.op = sim.solution();
  data.readings = {}; if (data.op) for (const m of comp.meters) { try { data.readings[m.id] = readMeter(m, comp, data); } catch (e) { data.readings[m.id] = { text: '—', val: NaN }; } }
  data.diag = diagnose(comp, data); return data;
}

function toSpice(model, title) {
  const comp = compile(model), nl = comp.nl, nm = i => i === 0 ? '0' : String(nl.nodeNames[i]).replace(/[^A-Za-z0-9_.#]/g, '_'); const L = ['* ' + (title || 'Virtual Circuits Lab export') + ' (ngspice compatible, approximate macro models for op-amp, SCR, UJT, 555, machine)'], mods = [];
  const wave = w => w.type === 'dc' ? 'DC ' + w.v : w.type === 'sine' ? `SIN(${w.off || 0} ${w.amp} ${w.f})` : w.type === 'square' ? `PULSE(${(w.off || 0) - w.amp} ${(w.off || 0) + w.amp} 0 ${1 / w.f * 0.002} ${1 / w.f * 0.002} ${(w.duty == null ? 0.5 : w.duty) / w.f} ${1 / w.f})` : w.type === 'pulse' ? `PULSE(${w.v1} ${w.v2} ${w.delay || 0} ${w.tr} ${w.tf} ${w.pw} ${w.per})` : `SIN(0 ${w.amp || 0} ${w.f || 1})`;
  for (const e of nl.els) {
    const n = e.name.replace(/[^A-Za-z0-9_.]/g, '_');
    switch (e.type) {
      case 'R': L.push(`R${n} ${nm(e.a)} ${nm(e.b)} ${e.r}`); break; case 'C': L.push(`C${n} ${nm(e.a)} ${nm(e.b)} ${e.c}`); break; case 'L': L.push(`L${n} ${nm(e.a)} ${nm(e.b)} ${e.l}`); break;
      case 'V': case 'PSU': if (e.rout) { const mid = 'src_' + n; L.push(`V${n} ${mid} ${nm(e.b)} ${wave(e.w)}`); L.push(`Rout_${n} ${nm(e.a)} ${mid} ${e.rout}`); } else L.push(`V${n} ${nm(e.a)} ${nm(e.b)} ${wave(e.w)}`); break;
      case 'I': L.push(`I${n} ${nm(e.a)} ${nm(e.b)} ${wave(e.w)}`); break;
      case 'D': { const p = e.p; mods.push(`.model M_${n} D(IS=${p.is} N=${p.n} RS=${p.rs}${p.bv < Infinity ? ` BV=${p.bv} IBV=${p.ibv} NBV=${p.nbv}` : ''})`); L.push(`D${n} ${nm(e.a)} ${nm(e.k)} M_${n}`); break; }
      case 'Q': { const p = e.p; mods.push(`.model M_${n} ${p.pol > 0 ? 'NPN' : 'PNP'}(IS=${p.is} BF=${p.bf} BR=${p.br} VAF=${p.vaf} CJE=${p.cje} CJC=${p.cjc} TF=${p.tf})`); L.push(`Q${n} ${nm(e.c)} ${nm(e.b)} ${nm(e.e)} M_${n}`); break; }
      case 'FET': { const p = e.p; if (p.kind === 'jfet') { mods.push(`.model M_${n} ${p.pol > 0 ? 'NJF' : 'PJF'}(VTO=${p.vto} BETA=${p.beta} LAMBDA=${p.lambda})`); L.push(`J${n} ${nm(e.d)} ${nm(e.g)} ${nm(e.s)} M_${n}`); } else { mods.push(`.model M_${n} ${p.pol > 0 ? 'NMOS' : 'PMOS'}(LEVEL=1 VTO=${p.pol > 0 ? p.vto : -p.vto} KP=${2 * p.beta} LAMBDA=${p.lambda})`); L.push(`M${n} ${nm(e.d)} ${nm(e.g)} ${nm(e.s)} ${nm(e.s)} M_${n}`); } break; }
      case 'OA': L.push(`* op-amp ${n}: behavioural macro (gm stage, dominant pole, slew limit, rail clamp)`); L.push(`B${n}_g 0 ${nm(e.x)} I={${e.imax}*tanh(${e.gm}*(v(${nm(e.inp)})-v(${nm(e.inn)}))/${e.imax})}`); L.push(`R${n}_x ${nm(e.x)} 0 ${e.rx}`); L.push(`C${n}_x ${nm(e.x)} 0 ${e.cc}`); L.push(`B${n}_o ${nm(e.out)} 0 I={(v(${nm(e.out)})-max(min(v(${nm(e.x)}),v(${nm(e.vp)})-${e.p.drop}),v(${nm(e.vn)})+${e.p.drop}))/${e.p.rout}}`); L.push(`R${n}_in ${nm(e.inp)} ${nm(e.inn)} ${e.p.rin}`); break;
      default: L.push(`* ${e.type} ${n}: behavioural device, no direct SPICE primitive (see experiment notes)`);
    }
  }
  L.push(...mods); return L.join('\n') + '\n.end\n';
}

return { compile, simulate, diagnose, readMeter, elementCurrent, netsOf, toSpice, fmt, parseSI, staticLint };
});
