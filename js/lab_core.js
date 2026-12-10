/* Experiment framework: circuit builder with auto-layout, sweep runner, result evaluation. */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./parts.js'), require('./model.js')); else root.LAB = factory(root.VCE, root.PARTS, root.MODEL); })(typeof self !== 'undefined' ? self : this, function (V, PARTS, MODEL) {
'use strict';
const { DEFS } = PARTS, EXPS = [], BYID = {};
function rotPt(x, y, rot) { const a = rot * Math.PI / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); return [x * c - y * s, x * s + y * c]; }
function pinWorld(part, pn) { const p = DEFS[part.type].pins.find(q => q.n === pn); const [dx, dy] = rotPt(p.x, p.y, part.rot || 0); return [part.x + dx, part.y + dy]; }

/* ---------- circuit builder ---------- */
function Builder() {
  const parts = [], wires = []; let wid = 0; const at = {};
  const api = {
    part(id, type, p, pos) { parts.push({ id, type, x: 0, y: 0, rot: 0, p: Object.assign({}, p || {}) }); if (pos) at[id] = pos; return api; },
    net(str, route) { const pins = str.trim().split(/\s+/); for (let i = 1; i < pins.length; i++) wires.push({ id: 'w' + (++wid), a: pins[i - 1], b: pins[i], color: 'auto', route: route || 'auto' }); return api; },
    gnd(str) { const id = 'GND' + (parts.filter(p => p.type === 'gnd').length + 1); api.part(id, 'gnd'); return api.net(id + '.G ' + str, 'gnd'); },
    rail(str) { return api.net(str, 'top'); },
    place(id, x, y, rot) { at[id] = [x, y, rot || 0]; return api; },
    model(extra) { const m = { parts: JSON.parse(JSON.stringify(parts)), wires: wires.slice(), probes: {}, notes: [] }; layout(m, at); return Object.assign(m, extra || {}); }
  };
  return api;
}
function layout(model, at) {
  const nets = MODEL.netsOf(model), partOf = a => a.split('.')[0];
  const groundNet = nets.nets.find(n => n.ground), railNets = new Set();
  for (const n of nets.nets) { if (n.ground) continue; const hasSrcPlus = n.pins.some(a => { const pt = model.parts.find(p => p.id === partOf(a)); return pt && (pt.type === 'psu' || pt.type === 'dcsup') && a.endsWith('.+'); }); if (hasSrcPlus && n.pins.length >= 3) railNets.add(n); }
  const adj = new Map(); const ids = model.parts.filter(p => p.type !== 'gnd' && p.type !== 'breadboard' && p.type !== 'pcb').map(p => p.id);
  for (const id of ids) adj.set(id, new Set());
  for (const n of nets.nets) { if (n.ground || railNets.has(n)) continue; const ps = [...new Set(n.pins.map(partOf))].filter(x => adj.has(x)); for (const a of ps) for (const b of ps) if (a !== b) adj.get(a).add(b); }
  const rank = new Map(), isSig = id => { const t = model.parts.find(p => p.id === id).type; return t === 'fg' || t === 'acsrc' || t === 'isrc'; };
  let frontier = ids.filter(isSig); if (!frontier.length) frontier = ids.filter(i => ['psu', 'dcsup'].includes(model.parts.find(p => p.id === i).type)).slice(0, 1); if (!frontier.length) frontier = [ids[0]];
  frontier.forEach(i => rank.set(i, 0));
  for (let q = frontier.slice(); q.length;) { const c = q.shift(); for (const nb of adj.get(c)) if (!rank.has(nb)) { rank.set(nb, rank.get(c) + 1); q.push(nb); } }
  for (const id of ids) if (!rank.has(id)) { // unreachable (rail-only): place next to its rail neighbours
    const t = model.parts.find(p => p.id === id).type; rank.set(id, t === 'psu' || t === 'dcsup' ? 0 : (rank.size % 4) + 1); }
  const cols = new Map(); for (const id of ids) { const r = rank.get(id); if (!cols.has(r)) cols.set(r, []); cols.get(r).push(id); }
  const gN = new Set(groundNet ? groundNet.pins : []);
  const railPins = new Set(); railNets.forEach(n => n.pins.forEach(a => railPins.add(a)));
  const xs = [...cols.keys()].sort((a, b) => a - b); let x = 0;
  for (const r of xs) { const list = cols.get(r); let colW = 100, y = 0;
    for (const id of list) {
      const part = model.parts.find(p => p.id === id), def = DEFS[part.type]; let rot = 0;
      if (at[id]) { part.x = at[id][0] * 20; part.y = at[id][1] * 20; part.rot = at[id][2] || 0; continue; }
      if (def.pins.length === 2 && def.pins[0].y === 0 && def.pins[1].y === 0) { const g1 = gN.has(id + '.' + def.pins[0].n), g2 = gN.has(id + '.' + def.pins[1].n), r1 = railPins.has(id + '.' + def.pins[0].n), r2 = railPins.has(id + '.' + def.pins[1].n); if (g2 || r1) rot = 90; else if (g1 || r2) rot = 270; }
      const h = def.pins.reduce((m, p) => Math.max(m, Math.abs(p.y)), 20) * 2 + 40; part.rot = rot; part.x = Math.round((x + 60) / 20) * 20; part.y = Math.round((y + h / 2) / 20) * 20; y += h + 20; if (rot) colW = Math.max(colW, 100);
    }
    x += colW + 50; }
  model.railNets = [...railNets].map(n => n.name);
}

/* ---------- parameter mutation without recompiling (for sweeps) ---------- */
function setParam(comp, id, key, val) {
  const part = comp.parts[id], nl = comp.nl, t = part.type, e = nl.get(id); part.p = part.p || {}; part.p[key] = val;
  if ((t === 'psu' || t === 'dcsup') && key === 'v') { e.w.v = val; return true; } if ((t === 'psu' || t === 'dcsup') && key === 'ilim') { e.ilim = val; return true; }
  if (t === 'isrc' && key === 'i') { e.w.v = -val; return true; } if ((t === 'res' || t === 'rheo') && key === 'r') { e.r = Math.max(val, 1e-6); return true; }
  if (t === 'pot' && key === 'pos') { const r = Object.assign(PARTS.defaults('pot'), part.p).r, x = Math.min(Math.max(val, 0), 1); nl.get(id + '.a').r = Math.max(r * x, 0.01); nl.get(id + '.b').r = Math.max(r * (1 - x), 0.01); return true; }
  if ((t === 'cap' || t === 'ecap' || t === 'vcap') && key === 'c') { e.c = val; return true; } if (t === 'ind' && key === 'l') { e.l = val; return true; }
  if (t === 'photod' && key === 'lux') { e.p.iph = val * 5e-8; return true; } if (t === 'phototr' && key === 'lux') { e.p.iph = val * 2e-8; return true; }
  if ((t === 'bjt_n' || t === 'bjt_p' || t === 'phototr') && key === 'bf') { e.p.bf = val; return true; }
  if (t === 'dcm' && key === 'load') { e.p.tl = val * 9.81 * 0.2; return true; }
  if (t === 'sw_spst' && key === 'closed') { e.r = val ? PARTS.SW_ON : PARTS.SW_OFF; return true; }
  if (t === 'acsrc' && key === 'v') { e.w.amp = val * Math.SQRT2; return true; }
  return false;
}

/* ---------- evaluation context ---------- */
function makeCtx(model, data, extra) {
  const comp = data.comp, tr = data.tran, sol = data.op, win = data.win || [0, 0], ctx = { model, data, comp };
  ctx.part = id => comp.parts[id]; ctx.p = (id, k) => { const pt = comp.parts[id]; return Object.assign(PARTS.defaults(pt.type), pt.p || {})[k]; };
  ctx.m = id => data.readings[id] ? data.readings[id].val : NaN; ctx.r = id => data.readings[id];
  ctx.v = pin => { const k = comp.nodeOf(pin); if (k < 0) return NaN; return tr ? V.M.mean(tr.t, tr.node(k), win[0], win[1]) : (sol ? sol.v(k) : NaN); };
  ctx.wave = pin => { const k = comp.nodeOf(pin); return tr ? { t: tr.t, y: tr.node(k) } : null; };
  ctx.stat = (pin, w2) => { const k = comp.nodeOf(pin), w = w2 || win; if (!tr || k < 0) return null; const y = tr.node(k), t = tr.t, [lo, hi] = V.M.minmax(t, y, w[0], w[1]); return { mean: V.M.mean(t, y, w[0], w[1]), rms: V.M.rms(t, y, w[0], w[1], false), acrms: V.M.rms(t, y, w[0], w[1], true), lo, hi, pp: hi - lo, f: V.M.freq(t, y, w[0], w[1]) }; };
  ctx.cur = id => MODEL.elementCurrent(comp, id, data);
  ctx.dev = id => { const e = comp.nl.get(id); return e && e.currents ? e.currents(sol) : null; };
  ctx.bode = (inPin, outPin) => { const ac = data.ac; if (!ac) return null; const ki = comp.nodeOf(inPin), ko = comp.nodeOf(outPin), mi = ac.mag(ki), mo = ac.mag(ko), pi = ac.ph(ki), po = ac.ph(ko); const g = [], ph = []; for (let i = 0; i < ac.f.length; i++) { g.push(20 * Math.log10((mo[i] + 1e-30) / (mi[i] + 1e-30))); let d = po[i] - pi[i]; while (d > 180) d -= 360; while (d <= -180) d += 360; ph.push(d); } return { f: ac.f, g, ph }; };
  ctx.S = extra && extra.S || (() => null);
  return ctx;
}
/* helpers on bode data */
const B = {
  mid(b) { let m = -1e9; b.g.forEach(x => { if (x > m) m = x; }); return m; },
  f3(b, level, dir) { const pk = level == null ? B.mid(b) : level, i0 = b.g.indexOf(B.mid(b)); if (dir === 'high') { for (let i = i0; i < b.f.length; i++) if (b.g[i] <= pk - 3.0103) { const f = (pk - 3.0103 - b.g[i - 1]) / (b.g[i] - b.g[i - 1]); return b.f[i - 1] * Math.pow(b.f[i] / b.f[i - 1], f); } return NaN; } for (let i = i0; i > 0; i--) if (b.g[i] <= pk - 3.0103) { const f = (pk - 3.0103 - b.g[i + 1]) / (b.g[i] - b.g[i + 1]); return b.f[i + 1] * Math.pow(b.f[i] / b.f[i + 1], f); } return NaN; },
  peak(b) { let k = 0; b.g.forEach((x, i) => { if (x > b.g[k]) k = i; }); if (k === 0 || k === b.g.length - 1) return { f: b.f[k], g: b.g[k] }; const x = [Math.log(b.f[k - 1]), Math.log(b.f[k]), Math.log(b.f[k + 1])], y = [b.g[k - 1], b.g[k], b.g[k + 1]]; const d = (y[0] - 2 * y[1] + y[2]); const h = x[1] - x[0], off = d !== 0 ? 0.5 * (y[0] - y[2]) / d : 0; return { f: Math.exp(x[1] + off * h), g: y[1] - 0.25 * (y[0] - y[2]) * off }; },
  bw(b) { const pk = B.peak(b), lvl = pk.g - 3.0103; let fl = NaN, fh = NaN, k = b.g.indexOf(Math.max(...b.g)); for (let i = k; i > 0; i--) if (b.g[i - 1] <= lvl) { const t = (lvl - b.g[i - 1]) / (b.g[i] - b.g[i - 1]); fl = b.f[i - 1] * Math.pow(b.f[i] / b.f[i - 1], t); break; } for (let i = k; i < b.g.length - 1; i++) if (b.g[i + 1] <= lvl) { const t = (lvl - b.g[i + 1]) / (b.g[i] - b.g[i + 1]); fh = b.f[i + 1] * Math.pow(b.f[i] / b.f[i + 1], t); break; } return { fl, fh, bw: fh - fl, f0: pk.f, q: pk.f / (fh - fl) }; },
  at(b, f) { return V.M.interp(b.f.map(Math.log10), b.g, Math.log10(f)); }
};

/* ---------- sweeps ---------- */
function runSweep(model0, sw) {
  const model = JSON.parse(JSON.stringify(model0)), comp = MODEL.compile(model), sim = new V.Sim(comp.nl); sim.resetStates(); const pts = [], rowsOut = [];
  let steps = sw.steps ? sw.steps(model) : null;
  if (!steps) { steps = []; const fam = sw.family ? sw.family.values : [null], xs = sw.x.log ? V.logspace(sw.x.from, sw.x.to, sw.x.ppd || 10) : V.linspace(sw.x.from, sw.x.to, sw.x.n || 51); for (const fv of fam) { if (sw.family) sim.fresh = true; for (const xv of xs) steps.push({ fam: fv, x: xv, set: [].concat(sw.family ? [[sw.family.part, sw.family.key, fv]] : [], [[sw.x.part, sw.x.key, xv]]), fresh: sw.family && xv === xs[0] }); } }
  let ok = true;
  for (const st of steps) {
    for (const [id, k, v] of st.set) if (!setParam(comp, id, k, v)) ok = false;
    if (st.fresh) { sim.x.fill(0); sim.resetStates(); }
    const r = sim._stable('op', 0, 0, 'be', 80, 0, 1); let s = sim.solution(); if (!r.ok) { const keep = Float64Array.from(sim.x); s = sim.op(); if (!s.ok) { sim.x.set(keep); s.x = keep; } }
    const data = { comp, op: s, win: [0, 0], readings: {} }; for (const m of comp.meters) data.readings[m.id] = MODEL.readMeter(m, comp, data);
    const ctx = makeCtx(model, data); const row = { fam: st.fam, x: st.x, tag: st.tag, vals: {}, ok: s.ok }; for (const y of sw.y) row.vals[y.k] = y.get(ctx, row); rowsOut.push(row);
  }
  return { id: sw.id, rows: rowsOut, series: groupSeries(sw, rowsOut) };
}
function groupSeries(sw, rows) { const out = new Map(); for (const r of rows) { const k = r.fam == null ? '_' : r.fam; if (!out.has(k)) out.set(k, []); out.get(k).push(r); } return [...out.entries()].map(([k, rs]) => ({ fam: k === '_' ? null : +k, label: k === '_' ? '' : (sw.family.label ? sw.family.label(+k) : String(k)), rows: rs })); }

/* ---------- running an experiment ---------- */
function specFor(st, model) { const s = typeof st.spec === 'function' ? st.spec(model) : st.spec; return s || { kind: 'op' }; }
function runExperiment(st, model, opts) {
  opts = opts || {}; const spec = opts.spec || specFor(st, model), data = MODEL.simulate(model, spec); const sweeps = opts.sweeps || {};
  const ctx = makeCtx(model, data, { S: id => { if (!sweeps[id]) { const sw = (st.sweeps || []).find(s => s.id === id); if (sw) sweeps[id] = runSweep(model, sw); } return sweeps[id] || null; } });
  ctx.stage = st; ctx.spec = spec; ctx.seed = opts.seed || 1; return { ctx, data, sweeps, spec };
}
function evalResults(st, ctx, reports) {
  const out = [];
  for (const r of st.results || []) {
    let measured = NaN, expected = NaN, err = null; try { measured = r.measured ? r.measured(ctx) : NaN; expected = r.expected ? r.expected(ctx) : NaN; } catch (e) { err = e.message; }
    const tol = r.tol == null ? 0.05 : r.tol; const rep = reports ? reports[r.k] : undefined;
    const rel = (a, b) => Math.abs(a - b) / (Math.abs(b) > 1e-12 ? Math.abs(b) : 1);
    const simOk = r.min != null ? (isFinite(measured) && measured >= r.min) : r.max != null ? (isFinite(measured) && measured <= r.max) : isFinite(measured) && isFinite(expected) && (r.abs != null ? Math.abs(measured - expected) <= r.abs : rel(measured, expected) <= tol);
    if (r.min != null) expected = r.min; if (r.max != null) expected = r.max;
    let repOk = null; if (r.report) repOk = rep != null && rep !== '' && isFinite(+rep) && (r.abs != null ? Math.abs(+rep - measured) <= r.abs * 1.5 : rel(+rep, measured) <= Math.max(tol, 0.08));
    out.push({ k: r.k, label: r.label, unit: r.unit || '', measured, expected, report: rep, tol, simOk, repOk, pass: simOk && (r.report ? !!repOk : true), reportable: !!r.report, note: r.note, err });
  }
  return out;
}
function mulberry(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const E12 = [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2], E24 = [1, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2, 2.2, 2.4, 2.7, 3, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1];
const H = { rng: mulberry, pick: (seed, arr, salt) => arr[Math.floor(mulberry((seed || 1) * 7919 + (salt || 0))() * arr.length)], e12: (seed, decades, salt) => { const r = mulberry((seed || 1) * 104729 + (salt || 0)); return E12[Math.floor(r() * E12.length)] * decades[Math.floor(r() * decades.length)]; }, E12, E24,
  fit: (xs, ys) => { const n = xs.length; let sx = 0, sy = 0, sxx = 0, sxy = 0; for (let i = 0; i < n; i++) { sx += xs[i]; sy += ys[i]; sxx += xs[i] * xs[i]; sxy += xs[i] * ys[i]; } const m = (n * sxy - sx * sy) / (n * sxx - sx * sx); return { m, c: (sy - m * sx) / n }; },
  rel: (a, b) => Math.abs(a - b) / (Math.abs(b) > 1e-30 ? Math.abs(b) : 1), pm: (x, p) => x * (1 + p) };
function normalize(exp) {
  if (!exp.stages) exp.stages = [{ id: 'main', label: 'Experiment', build: exp.build, spec: exp.spec, sweeps: exp.sweeps, results: exp.results, charts: exp.charts, table: exp.table, notes: exp.stageNotes }];
  exp.stages.forEach(st => { st.sweeps = st.sweeps || []; st.results = st.results || []; st.charts = st.charts || []; });
  exp.kind = exp.kind || 'circuit'; return exp;
}
function register(exp) { normalize(exp); EXPS.push(exp); BYID[exp.id] = exp; return exp; }
function buildStage(exp, stage, mode, seed) { const st = typeof stage === 'string' ? exp.stages.find(x => x.id === stage) : stage; if (!st.build) return { parts: [], wires: [] }; const full = st.build(seed || 1); if (mode === 'blank') return { parts: [], wires: [], probes: {}, notes: [], railNets: [] }; if (mode === 'wire') return Object.assign({}, full, { wires: [] }); return full; }

return { H, mulberry, buildStage, normalize, Builder, layout, setParam, makeCtx, B, runSweep, runExperiment, evalResults, register, specFor, EXPS, BYID, SKILLS: {}, pinWorld, rotPt, V, PARTS, MODEL };
});
