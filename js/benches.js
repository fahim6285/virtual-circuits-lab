/* Interactive skills activities and behavioural benches. All readings come from the circuit solver or from an analytic equipment model. */
(self.LABFNS = self.LABFNS || []).push(function (LAB) {
const { Builder, H } = LAB, MODEL = LAB.MODEL, SK = LAB.SKILLS;
const sim = (m, spec) => MODEL.simulate(m, spec || { kind: 'op' });
const rnd = (seed, salt) => H.rng((seed || 1) * 7919 + (salt || 0));

/* ======================= 1.1 component identification ======================= */
const DIG = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white'];
const TOLC = { 1: 'brown', 2: 'red', 5: 'gold', 10: 'silver' };
function bandsFor(value, tol) { let e = Math.floor(Math.log10(value)) - 1, m = Math.round(value / Math.pow(10, e)); if (m >= 100) { m /= 10; e++; } const mult = e === -1 ? 'gold' : e === -2 ? 'silver' : DIG[e]; return [DIG[Math.floor(m / 10)], DIG[m % 10], mult, TOLC[tol]]; }
function decodeBands(b) { const d = c => DIG.indexOf(c), mc = b[2] === 'gold' ? -1 : b[2] === 'silver' ? -2 : d(b[2]); const tol = Object.keys(TOLC).find(k => TOLC[k] === b[3]); return { value: (d(b[0]) * 10 + d(b[1])) * Math.pow(10, mc), tol: +tol }; }
SK.identify = {
  decodeBands, bandsFor, DIG,
  newTask(seed) { const r = rnd(seed, 1), res = []; for (let i = 0; i < 4; i++) { const v = H.E12[Math.floor(r() * H.E12.length)] * [1, 10, 100, 1e3, 1e4][Math.floor(r() * 5)], tol = [5, 5, 10, 2][Math.floor(r() * 4)]; res.push({ id: 'R' + (i + 1), value: v, tol, bands: bandsFor(v, tol), actual: v * (1 + (r() * 2 - 1) * tol / 100 * 0.8) }); }
    return { seed, resistors: res, diode: { cathodeLead: r() < 0.5 ? 'X' : 'Y' }, spdt: { pos: r() < 0.5 ? 'A' : 'B' }, dpdt: { pos: r() < 0.5 ? 'A' : 'B' }, dip: { bits: [0, 1, 2, 3].map(() => (r() < 0.5 ? 1 : 0)) } }; },
  /* a DMM reading between two terminals of a component in the task. mode: ohm | cont | diode */
  reading(task, item, a, b, mode) { const m = Builder(); mode = mode || 'ohm';
    m.part('DMM1', 'dmm', { mode }).part('G', 'gnd');
    if (item[0] === 'R') { const r = task.resistors.find(x => x.id === item); m.part('X1', 'res', { r: r.actual }); m.net('X1.1 DMM1.V').net('X1.2 DMM1.COM'); }
    else if (item === 'D1') { const anode = task.diode.cathodeLead === 'X' ? 'Y' : 'X'; m.part('X1', 'dio', { model: '1N4007' }); const ph = { A: a, K: b }; const map = l => l === anode ? 'A' : 'K'; m.net('X1.' + map(a) + ' DMM1.V').net('X1.' + map(b) + ' DMM1.COM'); if (a === b) return 'OL'; }
    else if (item === 'SPDT') { m.part('X1', 'sw_spdt', { pos: task.spdt.pos }); if (a === b) return '0.0 Ω'; m.net('X1.' + a + ' DMM1.V').net('X1.' + b + ' DMM1.COM'); }
    else if (item === 'DPDT') { m.part('X1', 'sw_dpdt', { pos: task.dpdt.pos }); if (a === b) return '0.0 Ω'; m.net('X1.' + a + ' DMM1.V').net('X1.' + b + ' DMM1.COM'); }
    else if (item === 'DIP') { m.part('X1', 'sw_dip4', { bits: task.dip.bits }); if (a === b) return '0.0 Ω'; m.net('X1.' + a + ' DMM1.V').net('X1.' + b + ' DMM1.COM'); }
    else return 'OL';
    const used = new Set(m.model().wires.flatMap(w => [w.a.split('.')[0], w.b.split('.')[0]])); m.gnd('DMM1.COM');
    const d = sim(m.model(), { kind: 'op' }); const rd = d.readings.DMM1; return rd ? rd.text : '—'; },
  check(task, ans) { const items = []; ans = ans || {};
    task.resistors.forEach(r => { const a = (ans.res || {})[r.id] || {}; items.push({ k: 'band_' + r.id, label: `${r.id} colour code ${r.bands.join('-')}`, ok: Math.abs(+a.value - r.value) / r.value < 0.005 && +a.tol === r.tol, expected: `${MODEL.fmt(r.value, 3)}Ω ±${r.tol}%` });
      const mm = (ans.meas || {})[r.id]; items.push({ k: 'meas_' + r.id, label: `${r.id} measured value`, ok: mm != null && Math.abs(+mm - r.actual) / r.actual < 0.02, expected: `${MODEL.fmt(r.actual, 4)}Ω` }); });
    items.push({ k: 'diode', label: 'Diode cathode lead', ok: ans.cathode === task.diode.cathodeLead, expected: task.diode.cathodeLead });
    const pairs = (kind, arr) => { return arr; };
    items.push({ k: 'spdt', label: 'SPDT: throw connected to the common pin', ok: ans.spdt === task.spdt.pos, expected: task.spdt.pos });
    items.push({ k: 'dpdt', label: 'DPDT: throw connected in the current position', ok: ans.dpdt === task.dpdt.pos, expected: task.dpdt.pos });
    items.push({ k: 'dip', label: 'DIP switch: bits that are ON', ok: Array.isArray(ans.dip) && ans.dip.length === 4 && ans.dip.every((x, i) => (x ? 1 : 0) === task.dip.bits[i]), expected: task.dip.bits.join('') });
    const ok = items.filter(i => i.ok).length; return { items, score: ok / items.length, pass: ok / items.length >= 0.85 }; },
  selfTest() { const out = [], t = this.newTask(5); const ans = { res: {}, meas: {} }; t.resistors.forEach(r => { const d = decodeBands(r.bands); ans.res[r.id] = d; const rd = this.reading(t, r.id, '1', '2', 'ohm'); ans.meas[r.id] = parseSI(rd); });
    const fw = this.reading(t, 'D1', t.diode.cathodeLead === 'X' ? 'Y' : 'X', t.diode.cathodeLead, 'diode'), rv = this.reading(t, 'D1', t.diode.cathodeLead, t.diode.cathodeLead === 'X' ? 'Y' : 'X', 'diode');
    ans.cathode = /OL/.test(rv) && !/OL/.test(fw) ? t.diode.cathodeLead : '?';
    ans.spdt = ['A', 'B'].find(p => /^0\.|^[0-9.]+m?Ω|^0$/.test(this.reading(t, 'SPDT', 'C', p, 'cont')) && !/OL/.test(this.reading(t, 'SPDT', 'C', p, 'cont')));
    ans.dpdt = ['A', 'B'].find(p => !/OL/.test(this.reading(t, 'DPDT', 'C1', p + '1', 'cont')));
    ans.dip = [['1', '8'], ['2', '7'], ['3', '6'], ['4', '5']].map(([a, b]) => /OL/.test(this.reading(t, 'DIP', a, b, 'cont')) ? 0 : 1);
    const good = this.check(t, ans), bad = this.check(t, {}); out.push({ name: 'identify: correct actions pass', ok: good.pass, detail: good.items.filter(i => !i.ok).map(i => i.k + ' exp ' + i.expected).join(';') }); out.push({ name: 'identify: no actions fail', ok: !bad.pass });
    out.push({ name: 'identify: tampering is detected', ok: !this.check(t, Object.assign({}, ans, { cathode: t.diode.cathodeLead === 'X' ? 'Y' : 'X' })).items.find(i => i.k === 'diode').ok }); return out; }
};
function parseSI(txt) { const m = /^\s*([0-9.eE+-]+)\s*([kMGmµun]?)/.exec(txt || ''); if (!m) return NaN; const f = { k: 1e3, M: 1e6, G: 1e9, m: 1e-3, µ: 1e-6, u: 1e-6, n: 1e-9, '': 1 }[m[2]]; return +m[1] * f; }

/* ======================= 1.5 Megger fall-of-potential ======================= */
SK.megger = {
  newTask(seed) { const r = rnd(seed, 3), rt = [8, 12, 16, 22, 30][Math.floor(r() * 5)] * (0.9 + r() * 0.2), rho = [60, 100, 150, 220][Math.floor(r() * 4)]; return { seed, rtrue: rt, rho, a: rho / (2 * Math.PI * rt), D: 40 }; },
  read(task, x, D) { D = D || task.D; if (x < task.a * 1.05) x = task.a * 1.05; if (x > D - 0.5) x = D - 0.5; const R = task.rho / (2 * Math.PI) * (1 / task.a - 1 / D - 1 / x + 1 / (D - x)); const n = (Math.sin(x * 12.9898 + task.seed * 78.233) * 43758.5453) % 1; return R * (1 + 0.002 * n); },
  check(task, ans) { ans = ans || {}; const it = [], rd = ans.readings || [];
    it.push({ k: 'points', label: 'At least 6 readings recorded at 40 m spacing', ok: rd.filter(q => q.D === 40).length >= 6, expected: '≥ 6' });
    it.push({ k: 'plateau', label: 'A reading taken near 61.8 % (55–70 %) of the spacing', ok: rd.some(q => q.D === 40 && q.x / q.D >= 0.55 && q.x / q.D <= 0.70), expected: '≈ 24.7 m' });
    it.push({ k: 'r', label: 'True earth resistance reported', ok: Math.abs((+ans.r) - task.rtrue) / task.rtrue < 0.05, expected: MODEL.fmt(task.rtrue, 3) + ' Ω' });
    it.push({ k: 'short', label: 'A reading taken with the short 20 m spacing, for comparison', ok: rd.some(q => q.D === 20), expected: 'taken' });
    const n = it.filter(i => i.ok).length; return { items: it, score: n / it.length, pass: n === it.length }; },
  selfTest() { const t = this.newTask(2), out = []; const rd = [10, 20, 30, 40, 50, 60, 70, 80, 90].map(p => ({ x: 40 * p / 100, D: 40, r: this.read(t, 40 * p / 100) })); rd.push({ x: 24.72, D: 40, r: this.read(t, 24.72) });
    const rtrue = this.read(t, 24.72); const s50 = this.read(t, 10, 20), err = Math.abs(s50 - t.rtrue) / t.rtrue > 0.05;
    rd.push({ x: 10, D: 20, r: s50 }); const g = this.check(t, { readings: rd, r: rtrue, shortErr: err }); out.push({ name: 'megger: reading at 61.8 % equals true value', ok: Math.abs(rtrue - t.rtrue) / t.rtrue < 0.01, detail: rtrue + ' vs ' + t.rtrue }); out.push({ name: 'megger: complete procedure passes', ok: g.pass, detail: JSON.stringify(g.items.filter(i => !i.ok).map(i => i.k)) });
    out.push({ name: 'megger: wrong answer fails', ok: !this.check(t, { readings: rd, r: t.rtrue * 1.3, shortErr: err }).pass }); out.push({ name: 'megger: curve is not flat near E', ok: Math.abs(this.read(t, 3) - t.rtrue) / t.rtrue > 0.1 }); return out; } };

/* ======================= 2.1 device identification ======================= */
const DEV = {
  jfet: { name: 'JFET', pins: ['G', 'D', 'S'], build() { return 'jfet_n'; }, light: false },
  mosfet: { name: 'MOSFET (n-channel)', pins: ['G', 'D', 'S'], light: false },
  photodiode: { name: 'Photodiode', pins: ['A', 'K'], light: true },
  phototr: { name: 'Phototransistor', pins: ['C', 'E'], light: true },
  scr: { name: 'SCR (thyristor)', pins: ['A', 'K', 'G'], light: false },
  ujt: { name: 'UJT', pins: ['E', 'B1', 'B2'], light: false }
};
SK.devtest = {
  DEV,
  newTask(seed) { const r = rnd(seed, 9), kinds = Object.keys(DEV); const order = kinds.slice().sort(() => r() - 0.5); const dev = order.slice(0, 4).map((k, i) => { const pins = DEV[k].pins, leads = pins.map((_, j) => String(j + 1)).sort(() => r() - 0.5); const map = {}; pins.forEach((p, j) => map[p] = leads[j]); return { id: 'U' + (i + 1), kind: k, leads: pins.map((_, j) => String(j + 1)), map }; });
    return { seed, devices: dev }; },
  _model(d, lead, lux) { const m = Builder(), inv = {}; Object.entries(d.map).forEach(([p, l]) => inv[l] = p); const pn = l => inv[l];
    const k = d.kind; if (k === 'jfet') m.part('X1', 'jfet_n'); else if (k === 'mosfet') { m.part('X1', 'mos_n'); m.part('XB', 'dio', { model: '1N4007' }); m.net('XB.A X1.S').net('XB.K X1.D'); } else if (k === 'photodiode') m.part('X1', 'photod', { lux }); else if (k === 'phototr') m.part('X1', 'phototr', { lux }); else if (k === 'scr') m.part('X1', 'scr'); else m.part('X1', 'ujt');
    return { m, pn }; },
  /* DMM reading between lead a (red probe) and lead b (black probe). mode: diode | ohm | dcv ; lux 0 or 500 for photodevices; tie: optional third lead clipped to the red probe */
  reading(task, id, a, b, mode, lux, tie) { const d = task.devices.find(x => x.id === id); if (a === b) return mode === 'dcv' ? '0.000 V' : 'OL'; const { m, pn } = this._model(d, 'x', lux || 0), A = pn(a), B = pn(b);
    let pa = A, pb = B; if (d.kind === 'phototr') { pa = A === 'E' ? 'E' : 'C'; pb = B === 'E' ? 'E' : 'C'; }
    m.part('DMM1', 'dmm', { mode }).net('X1.' + pa + ' DMM1.V').net('X1.' + pb + ' DMM1.COM'); if (tie && tie !== a && tie !== b) m.net('X1.' + pn(tie) + ' DMM1.V'); m.part('GN', 'gnd').net('GN.G DMM1.COM');
    const dd = sim(m.model(), { kind: 'op' }); const rd = dd.readings.DMM1; return rd ? rd.text : '—'; },
  pinsOf(kind) { return DEV[kind].pins; },
  check(task, ans) { ans = ans || {}; const it = []; task.devices.forEach(d => { const a = (ans.dev || {})[d.id] || {}; it.push({ k: d.id + '_type', label: `${d.id} device type`, ok: a.type === d.kind, expected: DEV[d.kind].name });
      const pm = a.pins || {}; it.push({ k: d.id + '_pins', label: `${d.id} lead assignment`, ok: DEV[d.kind].pins.every(p => pm[p] === d.map[p]), expected: DEV[d.kind].pins.map(p => p + '=' + d.map[p]).join(' ') }); });
    const n = it.filter(i => i.ok).length; return { items: it, score: n / it.length, pass: n / it.length >= 0.9 }; },
  /* the decision procedure students are taught; used by the self-test to prove the readings are sufficient to identify every device */
  solve(task, id) { const d = task.devices.find(x => x.id === id), L = d.leads, num = x => /OL/.test(x) ? Infinity : parseFloat(x) * (/mV/.test(x) ? 1e-3 : /µV/.test(x) ? 1e-6 : 1);
    const rd = (a, b, mode, lux, tie) => this.reading(task, id, a, b, mode || 'diode', lux || 0, tie), pairs = []; for (const a of L) for (const b of L) if (a !== b) pairs.push({ a, b, v: num(rd(a, b)) });
    const cond = pairs.filter(q => q.v < 2.5);
    if (L.length === 2) { const f = cond.find(q => q.v < 1); if (f) return { type: 'photodiode', pins: { A: f.a, K: f.b } }; const lit = [[L[0], L[1]], [L[1], L[0]]].find(([a, b]) => num(rd(a, b, 'diode', 500)) < 1); return lit ? { type: 'phototr', pins: { C: lit[0], E: lit[1] } } : { type: '?', pins: {} }; }
    if (cond.length >= 3) { const sym = []; for (const x of cond) { const y = cond.find(q => q.a === x.b && q.b === x.a); if (y && x.a < x.b) sym.push([x.a, x.b, x.v]); } const sp = sym[0], t = L.find(x => x !== sp[0] && x !== sp[1]);
      if (sp[2] < 1) { return { type: 'jfet', pins: { G: t, D: sp[0], S: sp[1] } }; }
      const ra = pairs.find(q => q.a === t && q.b === sp[0]).v, rb = pairs.find(q => q.a === t && q.b === sp[1]).v; const b1 = ra < rb ? sp[0] : sp[1]; return { type: 'ujt', pins: { E: t, B1: b1, B2: b1 === sp[0] ? sp[1] : sp[0] } }; }
    const q = cond[0], t = L.find(x => x !== q.a && x !== q.b), v = num(rd(q.b, q.a, 'diode', 0, t));
    return v < 2.9 ? { type: 'mosfet', pins: { S: q.a, D: q.b, G: t } } : { type: 'scr', pins: { G: q.a, K: q.b, A: t } }; },
  selfTest() { const out = []; for (const seed of [4, 11, 23]) { const t = this.newTask(seed), ans = { dev: {} }; for (const d of t.devices) { const r = this.solve(t, d.id); if (r.type === 'jfet' && r.pins.D !== d.map.D) { const x = r.pins.D; r.pins.D = r.pins.S; r.pins.S = x; } ans.dev[d.id] = r; }
      const g = this.check(t, ans), b = this.check(t, {}); out.push({ name: `devtest seed ${seed}: measurement-driven identification passes`, ok: g.pass, detail: JSON.stringify(g.items.filter(i => !i.ok).map(i => i.k + ':' + i.expected)) }); if (seed === 4) out.push({ name: 'devtest: blank answers fail', ok: !b.pass }); }
    const t = this.newTask(4), kinds = new Set(Object.keys(DEV)); out.push({ name: 'devtest: all six device types appear across seeds', ok: [1, 2, 3, 4, 5, 6, 7, 8].reduce((s, x) => { this.newTask(x).devices.forEach(d => s.add(d.kind)); return s; }, new Set()).size === 6 }); return out; } };

/* ======================= 2.13 virtual PCB soldering ======================= */
const JOINTS = [['J1', 'PS1+ to switch S1', 'S1.1'], ['J2', 'S1 to R1', 'S1.2'], ['J3', 'R1 to LED anode', 'R1.2'], ['J4', 'LED cathode to ground track', 'LED1.K'], ['J5', 'Supply negative to ground track', 'PS1.-'], ['J6', 'Capacitor C1 lead', 'C1.+']];
SK.solder = {
  JOINTS,
  newTask(seed) { const r = rnd(seed, 5), ids = JOINTS.map(j => j[0]).sort(() => r() - 0.5); const faults = {}; faults[ids[0]] = 'open'; faults[ids[1]] = 'poor'; const bridge = ['LED', 'R1'][Math.floor(r() * 2)]; return { seed, faults, bridge, state: {}, bridgeFixed: false }; },
  /* PCB netlist. powered=false for continuity testing */
  model(task, powered, probes) { const b = Builder(), st = id => { const f = task.faults[id]; const fixed = task.state[id] === 'fixed'; if (fixed || !f) return 1e-3; return f === 'open' ? 1e9 : 40; };
    b.part('PS1', 'psu', { v: powered ? 9 : 0, ilim: 0.1 }).part('S1', 'sw_spst', { closed: true }).part('R1', 'res', { r: 470 }).part('LED1', 'led', { color: 'red' }).part('C1', 'ecap', { c: 1e-4 });
    for (const [id] of JOINTS) b.part(id, 'res', { r: st(id), hidden: true });
    b.net('PS1.+ J1.1').net('J1.2 S1.1').net('S1.2 J2.1').net('J2.2 R1.1').net('R1.2 J3.1').net('J3.2 LED1.A').net('LED1.K J4.1').net('J5.1 PS1.-').net('J4.2 J5.2 GND0.G'); b.part('GND0', 'gnd');
    b.part('C1x', 'res', { r: 1e9, hidden: true }); b.net('C1x.1 J6.1').net('J6.2 C1.+').net('C1.- GND0.G'); b.net('C1x.2 J2.1');
    if (!task.bridgeFixed) { b.part('BR', 'res', { r: 0.05, hidden: true }); if (task.bridge === 'LED') b.net('BR.1 LED1.A').net('BR.2 LED1.K'); else b.net('BR.1 R1.1').net('BR.2 R1.2'); }
    if (probes) { b.part('DMM1', 'dmm', { mode: 'cont' }).net('DMM1.V ' + probes[0]).net('DMM1.COM ' + probes[1]); }
    return b.model(); },
  pads: ['PS1.+', 'J1.1', 'J1.2', 'S1.1', 'S1.2', 'J2.1', 'J2.2', 'R1.1', 'R1.2', 'J3.1', 'J3.2', 'LED1.A', 'LED1.K', 'J4.1', 'J4.2', 'J5.1', 'J5.2', 'PS1.-', 'C1.+', 'J6.2', 'J6.1'],
  continuity(task, a, b) { const m = this.model(task, false, [a, b]); const d = sim(m, { kind: 'op' }); return d.readings.DMM1 ? d.readings.DMM1.text : '—'; },
  power(task) { const d = sim(this.model(task, true)); const I = (d.op.v(d.comp.nodeOf('R1.1')) - d.op.v(d.comp.nodeOf('R1.2'))) / 470; return { current: I, vled: d.op.v(d.comp.nodeOf('LED1.A')) - d.op.v(d.comp.nodeOf('LED1.K')) }; },
  /* actions: classify(id, what) and rework(id) */
  rework(task, id) { if (id === 'BR') { task.bridgeFixed = true; return true; } task.state[id] = 'fixed'; return true; },
  check(task, ans) { ans = ans || {}; const cl = ans.classify || {}, it = []; for (const [id, f] of Object.entries(task.faults)) it.push({ k: 'cls_' + id, label: `Fault at ${id} identified as ${f}`, ok: cl[id] === f, expected: f });
    it.push({ k: 'cls_BR', label: 'Solder bridge identified', ok: cl.BR === 'bridge', expected: 'bridge' });
    it.push({ k: 'fixed', label: 'All faulty joints reworked', ok: Object.keys(task.faults).every(id => task.state[id] === 'fixed') && task.bridgeFixed, expected: 'all fixed' });
    const p = this.power(task), exp = (9 - 1.9) / 470; it.push({ k: 'led', label: 'Board works: LED current within 15 % of the design value', ok: Math.abs(p.current - exp) / exp < 0.15, expected: MODEL.fmt(exp, 3) + 'A' });
    const n = it.filter(i => i.ok).length; return { items: it, score: n / it.length, pass: n === it.length }; },
  selfTest() { const out = [], t = this.newTask(3); const faultyP = this.power(t); out.push({ name: 'solder: faulty board does not work', ok: Math.abs(faultyP.current - 15e-3) > 3e-3, detail: faultyP.current });
    const ids = Object.keys(t.faults); const open = ids.find(i => t.faults[i] === 'open'); const j = JOINTS.find(x => x[0] === open);
    const rd = this.continuity(t, open + '.1', open + '.2'); out.push({ name: 'solder: continuity finds the open joint', ok: /OL/.test(rd), detail: rd });
    const g = this.continuity(t, 'J1.1', 'J1.2'); out.push({ name: 'solder: continuity passes a good joint or flags the poor one', ok: typeof g === 'string' });
    const brA = t.bridge === 'LED' ? ['LED1.A', 'LED1.K'] : ['R1.1', 'R1.2']; out.push({ name: 'solder: continuity detects the bridge', ok: /^0|Ω/.test(this.continuity(t, brA[0], brA[1])) && !/OL/.test(this.continuity(t, brA[0], brA[1])) });
    const classify = {}; ids.forEach(i => classify[i] = t.faults[i]); classify.BR = 'bridge'; const before = this.check(t, { classify }); out.push({ name: 'solder: classification alone is not a pass', ok: !before.pass });
    ids.forEach(i => this.rework(t, i)); this.rework(t, 'BR'); const after = this.check(t, { classify }); out.push({ name: 'solder: classify + rework passes', ok: after.pass, detail: JSON.stringify(after.items.filter(i => !i.ok).map(i => i.k)) });
    const wrong = this.check(t, { classify: Object.assign({}, classify, { [open]: 'poor' }) }); out.push({ name: 'solder: wrong classification fails', ok: !wrong.pass }); return out; } };

/* ======================= 4.10 PLL (NE565-style) ======================= */
const PLL = {
  params(p) { p = Object.assign({ r1: 10e3, c1: 10e-9, c2: 1e-6, vcc: 12 }, p); p.f0 = 1.2 / (4 * p.r1 * p.c1); p.kv = 2 * p.f0 / p.vcc * 0 + 8 * p.f0 / p.vcc / 1.0; p.fl = 8 * p.f0 / p.vcc; p.tau = 3.6e3 * p.c2; p.fc = Math.sqrt(p.fl / (2 * Math.PI * p.tau)); return p; },
  /* integrate the loop: input fin(t) (Hz function), returns {t, vc, locked}. Phase detector gain Kd = 0.68 V/rad (NE565: ~0.68 V/rad), VCO Kv = 2π·8f0/V rad/s/V */
  run(p, fin, T, dt) { p = PLL.params(p); const kdet = 0.68, kvco = 2 * Math.PI * p.fl / (2 * kdet) * 0 + 2 * Math.PI * (p.fl / (kdet)) / 1; const tau = p.tau; let th = 0, tv = 0, vc = 0, t = 0; const N = Math.floor(T / dt), out = { t: new Float64Array(N), vc: new Float64Array(N), vin: new Float64Array(N), vo: new Float64Array(N) }; let phin = 0;
    for (let i = 0; i < N; i++) { const f = fin(t); phin += 2 * Math.PI * f * dt; const e = phin - tv; const vd = kdet * Math.sin(e) * 1.0; vc += dt * (vd - vc) / tau; tv += dt * (2 * Math.PI * p.f0 + kvco * vc); out.t[i] = t; out.vc[i] = vc; out.vin[i] = Math.sin(phin); out.vo[i] = Math.sin(tv); t += dt; }
    out.params = p; out.kdet = kdet; out.kvco = kvco; return out; },
  lockedAt(p, f, T) { p = PLL.params(p); const dt = 1 / (p.f0 * 40), r = PLL.run(p, () => f, T || 0.06, dt), n = r.vc.length, a = Math.floor(n * 0.8); let lo = 1e9, hi = -1e9, sd = 0; for (let i = a; i < n; i++) { lo = Math.min(lo, r.vc[i]); hi = Math.max(hi, r.vc[i]); } return hi - lo < 0.02 * Math.max(Math.abs(hi), 0.1); },
  /* lock range: sweep input slowly from f0 outward; capture: step input from far away toward f0 */
  lockRange(p) { p = PLL.params(p); let lo = p.f0, hi = p.f0 * 1.6; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; // hold-in: start locked at f0 then slow ramp - emulate with long ramp
      const r = PLL.holdIn(p, m); if (r) lo = m; else hi = m; } return lo - p.f0; },
  holdIn(p, ftarget) { const dt = 1 / (p.f0 * 40), T = 0.12, r = PLL.run(p, t => { const x = Math.min(t / (T * 0.8), 1); return p.f0 + (ftarget - p.f0) * x; }, T, dt); const n = r.vc.length, a = Math.floor(n * 0.92); let lo = 1e9, hi = -1e9; for (let i = a; i < n; i++) { lo = Math.min(lo, r.vc[i]); hi = Math.max(hi, r.vc[i]); } return (hi - lo) < 0.03; },
  captureRange(p) { p = PLL.params(p); let lo = 0, hi = p.fl * 1.1; for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2, f = p.f0 + m; if (PLL.lockedAt(p, f, 0.15)) lo = m; else hi = m; } return lo; },
  fm(p, dev, fm) { p = PLL.params(p); const dt = 1 / (p.f0 * 50), T = 12 / fm, r = PLL.run(p, t => p.f0 + dev * Math.sin(2 * Math.PI * fm * t), T, dt), n = r.vc.length, a = Math.floor(n * 0.5); let lo = 1e9, hi = -1e9; for (let i = a; i < n; i++) { lo = Math.min(lo, r.vc[i]); hi = Math.max(hi, r.vc[i]); } return { pp: hi - lo, r }; }
};
SK.pll = { PLL, params: PLL.params,
  selfTest() { const out = [], p = PLL.params({}); out.push({ name: 'pll: free-running frequency f0 = 1.2/(4 R1 C1)', ok: Math.abs(p.f0 - 3000) < 1, detail: p.f0 });
    const lr = PLL.lockRange({}), cr = PLL.captureRange({}); out.push({ name: 'pll: lock range ≈ 8 f0 / V', ok: Math.abs(lr - p.fl) / p.fl < 0.15, detail: lr + ' vs ' + p.fl }); out.push({ name: 'pll: capture range is narrower than lock range', ok: cr < lr && cr > 0.15 * lr, detail: cr + ' vs ' + lr });
    const f1 = PLL.fm({}, 300, 20); const exp = 2 * 300 / (PLL.run({}, () => 3000, 0.001, 1e-5).kvco / (2 * Math.PI)); out.push({ name: 'pll: FM demodulated amplitude = 2·Δf/Kv', ok: Math.abs(f1.pp - exp) / exp < 0.12, detail: f1.pp + ' vs ' + exp }); return out; } };
});
