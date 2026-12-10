/* Laboratory 4 - Op-amps, timers, filters and linear ICs */
(self.LABFNS = self.LABFNS || []).push(function (LAB) {
const { Builder, register, H, B, makeCtx } = LAB, V = LAB.V, MODEL = LAB.MODEL, PARTS = LAB.PARTS;
const { par, interpAt, sweepRows } = LAB.AMP;
const aux = (c, fn, spec) => { const m = JSON.parse(JSON.stringify(c.model)); fn(m); const d = MODEL.simulate(m, spec || c.spec); return makeCtx(m, d); };
const setP = (m, id, k, v) => { m.parts.find(p => p.id === id).p[k] = v; };
const wavesChart = (id, title, pins, names, unit) => ({ id, title, x: 'Time (ms)', y: unit || 'Voltage (V)', series: c => pins.map((p, i) => { const w = c.wave(p), t0 = c.data.win[0]; const k0 = Array.from(w.t).findIndex(t => t >= t0); return { name: names[i], x: Array.from(w.t).slice(k0).map(t => t * 1e3), y: Array.from(w.y).slice(k0) }; }) });
const dB = x => 20 * Math.log10(Math.abs(x));
const VSAT = 10.5; // LM741 with ±12 V supplies swings to ±(12 − 1.5) V
/* ±12 V supplies and the op-amp U1; the builder is returned for the rest of the circuit */
const withOA = (b, model, vos) => { b.part('VP', 'psu', { v: 12, ilim: 0.1 }).part('VN', 'psu', { v: 12, ilim: 0.1 }).part('U1', 'opamp', { model: model || 'LM741', vos: vos || 0 }); b.gnd('VP.- VN.+').net('VP.+ U1.V+').net('VN.- U1.V-'); return b; };
const duty = (c, pin, lvl) => { const w = c.wave(pin), t0 = c.data.win[0]; let on = 0, tot = 0; for (let i = 1; i < w.t.length; i++) { if (w.t[i] < t0) continue; const dt = w.t[i] - w.t[i - 1]; tot += dt; if ((w.y[i] + w.y[i - 1]) / 2 > lvl) on += dt; } return on / tot; };
const opSweep = (id, steps, y) => ({ id, steps: () => steps, y });

/* ---------------- 4.1 op-amp adder ---------------- */
const adderCkt = () => { const b = Builder(); withOA(b, 'LM741').part('PS1', 'psu', { v: 1, ilim: 0.1 }).part('PS2', 'psu', { v: 1, ilim: 0.1 }).part('R1', 'res', { r: 10000 }).part('R2', 'res', { r: 22000 }).part('RF', 'res', { r: 22000 }).part('VM1', 'voltmeter', { range: 30 }).part('RL', 'res', { r: 10000 });
  b.gnd('PS1.- PS2.- U1.IN+ VM1.- RL.2').net('PS1.+ R1.1').net('PS2.+ R2.1').net('R1.2 R2.2 RF.1 U1.IN-').net('RF.2 U1.OUT VM1.+ RL.1'); return b.model(); };
const addCases = [[1, 1], [1, 2], [2, 0.5], [-1, 1.5], [0, 2], [8, 3]];
const addSteps = addCases.map(([a, b2], i) => ({ x: i, tag: a + ',' + b2, set: [['PS1', 'v', a], ['PS2', 'v', b2]] }));
register({ id: '4.1', lab: 4, no: 1, title: 'Op-amp adder (inverting summing amplifier)', kind: 'circuit',
  aim: 'Build an inverting summing amplifier with an LM741, verify Vo = −(RF/R1·V1 + RF/R2·V2) and observe saturation when the sum exceeds the supply.',
  apparatus: ['LM741 op-amp with ±12 V supplies', 'R1 = 10 kΩ, R2 = 22 kΩ, RF = 22 kΩ, load 10 kΩ', 'Two adjustable DC sources, DMM or voltmeter'],
  theory: ['The inverting input is a virtual ground, so the input currents V1/R1 and V2/R2 add and flow through RF: Vo = −RF(V1/R1 + V2/R2).', 'With R1 = R2 = RF the output is the inverted sum. With different input resistors the inputs are weighted (the basis of a D/A converter).', 'The output cannot exceed the supply less about 1.5 V; beyond that the op-amp saturates and the equation fails.'],
  procedure: ['Wire the circuit and set V1 and V2 to each pair of values in the table.', 'Measure Vo and compare with the calculated value.', 'Choose V1 so that the calculated output exceeds −12 V and observe saturation.'],
  viva: [['Why is the inverting input a virtual ground?', 'The very high open-loop gain forces the differential input voltage to almost zero.'], ['How do you get a weighted sum?', 'Use different values of input resistor for each input.'], ['What limits the output swing?', 'The supply voltages less the output-stage saturation drop.']],
  table: [{ k: 'v1', label: 'V1', unit: 'V' }, { k: 'v2', label: 'V2', unit: 'V' }, { k: 'vo', label: 'Vo', unit: 'V' }, { k: 'vc', label: 'Vo calculated', unit: 'V' }],
  stages: [{ id: 'dc', label: 'Summing amplifier', build: adderCkt, spec: { kind: 'op' }, sweeps: [opSweep('s', addSteps, [{ k: 'vo', get: c => c.m('VM1') }])],
    charts: [{ id: 'c', title: 'Measured and calculated output', x: 'Case', y: 'Vo (V)', series: c => { const r = sweepRows(c, 's'); return [{ name: 'Measured', x: r.map(q => q.x), y: r.map(q => q.vals.vo), points: true, line: true }, { name: 'Calculated (unsaturated)', x: r.map(q => q.x), y: addCases.map(([a, b2]) => -(2.2 * a + b2)), points: true, line: true, dash: true }]; } }],
    results: addCases.slice(0, 5).map(([a, b2], i) => ({ k: 'v' + i, label: `Vo for V1 = ${a} V, V2 = ${b2} V`, unit: 'V', measured: c => sweepRows(c, 's')[i].vals.vo, expected: c => -(c.p('RF', 'r') / c.p('R1', 'r') * a + c.p('RF', 'r') / c.p('R2', 'r') * b2), abs: 0.03, report: true })).concat([{ k: 'sat', label: 'Output with V1 = 8 V, V2 = 3 V (saturates)', unit: 'V', measured: c => sweepRows(c, 's')[5].vals.vo, expected: () => -VSAT, abs: 0.4, report: true }]) }] });

/* ---------------- 4.2 subtractor ---------------- */
const subCkt = () => { const b = Builder(); withOA(b, 'LM741').part('PS1', 'psu', { v: 1, ilim: 0.1 }).part('PS2', 'psu', { v: 1, ilim: 0.1 }).part('R1', 'res', { r: 10000 }).part('R3', 'res', { r: 10000 }).part('RF', 'res', { r: 47000 }).part('R4', 'res', { r: 47000 }).part('VM1', 'voltmeter', { range: 30 }).part('RL', 'res', { r: 10000 });
  b.gnd('PS1.- PS2.- R4.2 VM1.- RL.2').net('PS1.+ R1.1').net('PS2.+ R3.1').net('R1.2 RF.1 U1.IN-').net('R3.2 R4.1 U1.IN+').net('RF.2 U1.OUT VM1.+ RL.1'); return b.model(); };
const subCases = [[0.5, 1], [1, 0.5], [1.2, 1.2], [0.3, 2], [-1, 1]];
register({ id: '4.2', lab: 4, no: 2, title: 'Op-amp subtractor (difference amplifier)', kind: 'circuit',
  aim: 'Build a difference amplifier and verify Vo = (RF/R1)(V2 − V1); show that equal inputs give almost zero output.',
  apparatus: ['LM741 op-amp with ±12 V supplies', 'R1 = R3 = 10 kΩ, RF = R4 = 47 kΩ, load 10 kΩ', 'Two adjustable DC sources, DMM'],
  theory: ['By superposition, V1 sees an inverting amplifier of gain −RF/R1 and V2 sees a non-inverting amplifier of gain (1 + RF/R1)·R4/(R3 + R4). When RF/R1 = R4/R3 the sum is Vo = (RF/R1)(V2 − V1).', 'The common-mode gain is zero only if the resistor ratios match exactly. In practice 1 % resistors give a CMRR of about 40 dB.', 'The input resistance seen by each source is finite (R1 and R3 + R4), unlike an instrumentation amplifier.'],
  procedure: ['Wire the circuit and apply each (V1, V2) pair from the table.', 'Measure Vo and compare with (RF/R1)(V2 − V1).', 'Set V1 = V2 and read the common-mode output.'],
  viva: [['What condition makes the circuit a true subtractor?', 'RF/R1 = R4/R3.'], ['What happens to common-mode signals?', 'They cancel if the ratios are matched.'], ['Why is it not ideal for sensors?', 'Its input resistance is low and unequal for the two inputs.']],
  table: [{ k: 'v1', label: 'V1', unit: 'V' }, { k: 'v2', label: 'V2', unit: 'V' }, { k: 'vo', label: 'Vo', unit: 'V' }, { k: 'vc', label: 'Vo calculated', unit: 'V' }],
  stages: [{ id: 'dc', label: 'Difference amplifier', build: subCkt, spec: { kind: 'op' }, sweeps: [opSweep('s', subCases.map(([a, b2], i) => ({ x: i, tag: a + ',' + b2, set: [['PS1', 'v', a], ['PS2', 'v', b2]] })), [{ k: 'vo', get: c => c.m('VM1') }])],
    charts: [{ id: 'c', title: 'Measured and calculated output', x: 'Case', y: 'Vo (V)', series: c => { const r = sweepRows(c, 's'); return [{ name: 'Measured', x: r.map(q => q.x), y: r.map(q => q.vals.vo), points: true, line: true }, { name: 'Calculated', x: r.map(q => q.x), y: subCases.map(([a, b2]) => 4.7 * (b2 - a)), points: true, line: true, dash: true }]; } }],
    results: subCases.map(([a, b2], i) => ({ k: 'v' + i, label: `Vo for V1 = ${a} V, V2 = ${b2} V`, unit: 'V', measured: c => sweepRows(c, 's')[i].vals.vo, expected: c => c.p('RF', 'r') / c.p('R1', 'r') * (b2 - a), abs: 0.04, report: true })) }] });

/* ---------------- 4.3 first-order active filters ---------------- */
const filtCkt = (hp) => { const b = Builder(); withOA(b, 'LM741').part('R1', 'res', { r: 10000 }).part('C1', 'cap', { c: 1e-8 }).part('RG', 'res', { r: 10000 }).part('RF', 'res', { r: 10000 }).part('FG1', 'fg', { wave: 'sine', f: 1000, vpp: 1, rout: 0.01 }).part('RL', 'res', { r: 10000 });
  if (!hp) b.gnd('VP.- VN.+ FG1.COM C1.2 RG.2 RL.2').net('FG1.OUT R1.1').net('R1.2 C1.1 U1.IN+'); else b.gnd('VP.- VN.+ FG1.COM R1.2 RG.2 RL.2').net('FG1.OUT C1.1').net('C1.2 R1.1 U1.IN+');
  b.net('U1.IN- RG.1 RF.1').net('RF.2 U1.OUT RL.1'); const m = b.model(); m.probes = { ch1: 'FG1.OUT', ch2: 'U1.OUT' }; return m; };
const bodeC = (title, lines) => ({ id: 'bode', title, x: 'Frequency (Hz)', y: 'Gain (dB)', logx: true, series: c => lines(c).map(([n, a, b]) => { const bd = c.bode(a, b); return { name: n, x: Array.from(bd.f), y: bd.g }; }) });
const afSpec = { kind: 'ac', freqs: V.logspace(10, 1e6, 30) };
const filtRes = (hp) => [{ k: 'gain', label: 'Pass-band gain', unit: 'dB', measured: c => B.at(c.bode('FG1.OUT', 'U1.OUT'), hp ? 1e5 : 30), expected: c => dB(1 + c.p('RF', 'r') / c.p('RG', 'r')), abs: 0.3, report: true },
  { k: 'fc', label: 'Cut-off frequency (3 dB below pass band)', unit: 'Hz', measured: c => { const b = c.bode('FG1.OUT', 'U1.OUT'); return B.f3(b, B.at(b, hp ? 1e5 : 30), hp ? 'low' : 'high'); }, expected: c => 1 / (2 * Math.PI * c.p('R1', 'r') * c.p('C1', 'c')), tol: 0.05, report: true },
  { k: 'slope', label: 'Roll-off per decade in the stop band', unit: 'dB', measured: c => { const b = c.bode('FG1.OUT', 'U1.OUT'); return hp ? B.at(b, 100) - B.at(b, 10) : B.at(b, 30000) - B.at(b, 3000); }, expected: () => hp ? 20 : -20, abs: 1.5, report: true }];
register({ id: '4.3', lab: 4, no: 3, title: 'First-order active low-pass and high-pass filters', kind: 'circuit',
  aim: 'Design, build and test first-order active low-pass and high-pass filters; measure the pass-band gain, the cut-off frequency and the roll-off rate.',
  apparatus: ['LM741 op-amp with ±12 V supplies', 'R = 10 kΩ, C = 10 nF, RG = RF = 10 kΩ', 'Function generator, CRO or AC voltmeter'],
  theory: ['Non-inverting configuration: a passive RC network feeds the non-inverting input and RF, RG set the gain Af = 1 + RF/RG.', 'Low-pass: the RC network R in series, C to ground; fc = 1/(2πRC). High-pass: C in series, R to ground; same fc.', 'Above fc (low-pass) the gain falls at 20 dB per decade; the 741’s own gain–bandwidth limit (1 MHz) restricts the high-frequency response of the circuit.'],
  procedure: ['Wire the low-pass filter. Apply 1 V peak to peak and vary the frequency from 10 Hz to 1 MHz, recording the output.', 'Plot gain in dB against log frequency; find the pass-band gain, fc and the roll-off.', 'Repeat for the high-pass filter.'],
  viva: [['What sets the pass-band gain?', '1 + RF/RG.'], ['How would you obtain a steeper roll-off?', 'Use a second-order (Sallen–Key) or cascaded sections.'], ['What is the cut-off frequency?', 'The frequency at which the gain is 3 dB below the pass-band value, 1/(2πRC).']],
  table: [{ k: 'f', label: 'f', unit: 'Hz' }, { k: 'vo', label: 'Vo', unit: 'V' }, { k: 'av', label: 'Gain', unit: 'dB' }],
  stages: [{ id: 'lpf', label: 'Low-pass filter', build: () => filtCkt(false), spec: afSpec, charts: [bodeC('Low-pass response', () => [['Vo / Vin', 'FG1.OUT', 'U1.OUT']])], results: filtRes(false) },
    { id: 'hpf', label: 'High-pass filter', build: () => filtCkt(true), spec: afSpec, charts: [bodeC('High-pass response', () => [['Vo / Vin', 'FG1.OUT', 'U1.OUT']])], results: filtRes(true) }] });

/* ---------------- 4.4 function generator (square and triangle) ---------------- */
const fgenCkt = (o) => { o = Object.assign({ r: 100000, c: 4.7e-8, r1: 10000, r2: 40000 }, o); const b = Builder();
  b.part('VP', 'psu', { v: 12, ilim: 0.1 }).part('VN', 'psu', { v: 12, ilim: 0.1 }).part('U1', 'opamp', { model: 'LM741', vos: 0.001 }).part('U2', 'opamp', { model: 'LM741', vos: 0 }).part('R1', 'res', { r: o.r1 }).part('R2', 'res', { r: o.r2 }).part('R', 'res', { r: o.r }).part('C', 'cap', { c: o.c }).part('RZ', 'res', { r: 1e6 });
  b.gnd('VP.- VN.+ U1.IN- U2.IN+').net('VP.+ U1.V+ U2.V+').net('VN.- U1.V- U2.V-').net('U1.OUT R2.1 R.1').net('R2.2 R1.1 U1.IN+').net('R1.2 U2.OUT C.2 RZ.1').net('R.2 C.1 U2.IN-').net('RZ.2 U2.IN-'); const m = b.model(); m.probes = { ch1: 'U1.OUT', ch2: 'U2.OUT' }; return m; };
const fgSpec = { kind: 'tran', tstop: 0.04, dtmax: 1e-5, uic: true, wstart: 0.5 };
register({ id: '4.4', lab: 4, no: 4, title: 'Op-amp function generator (square and triangular waves)', kind: 'circuit',
  aim: 'Build a square/triangular wave generator from a Schmitt trigger and an integrator and verify f = (R2/R1)/(4RC) and the triangle amplitude ±Vsat·R1/R2.',
  apparatus: ['Two LM741 op-amps with ±12 V supplies', 'R1 = 10 kΩ, R2 = 40 kΩ, R = 100 kΩ, C = 47 nF, 1 MΩ resistor across C', 'CRO'],
  theory: ['The first op-amp is a comparator with positive feedback (R1, R2): its output switches between ±Vsat when its non-inverting input crosses zero. The second is an integrator that turns the square wave into a triangle.', 'The triangle must reach ±Vsat·R1/R2 before the comparator flips, so its peak-to-peak value is 2·Vsat·R1/R2.', 'The slope of the triangle is Vsat/RC, so a half period is 2RC·R1/R2 and f = R2/(4R1RC).'],
  procedure: ['Wire the circuit and switch on. Observe the square (first output) and triangle (second output) on the CRO.', 'Measure the frequency and the amplitudes.', 'Change R to 50 kΩ and note that the frequency doubles.'],
  viva: [['Why does the circuit oscillate?', 'The comparator’s positive feedback is driven by the integrator, which ramps until it flips the comparator.'], ['How can the amplitude and frequency be set independently?', 'R1/R2 sets the amplitude; R and C then set the frequency.'], ['Why add a resistor across C?', 'It supplies DC feedback so the integrator does not drift into saturation.']],
  table: [{ k: 'sig', label: 'Signal' }, { k: 'f', label: 'f', unit: 'Hz' }, { k: 'vpp', label: 'Vpp', unit: 'V' }],
  stages: [{ id: 'gen', label: 'Square / triangle generator', build: () => fgenCkt({}), spec: fgSpec, charts: [wavesChart('w', 'Square and triangular outputs', ['U1.OUT', 'U2.OUT'], ['Square', 'Triangle'])],
    results: [{ k: 'f', label: 'Frequency', unit: 'Hz', measured: c => c.stat('U1.OUT').f, expected: c => c.p('R2', 'r') / c.p('R1', 'r') / (4 * c.p('R', 'r') * c.p('C', 'c')), tol: 0.06, report: true },
      { k: 'vsq', label: 'Square-wave amplitude (peak to peak)', unit: 'V', measured: c => c.stat('U1.OUT').pp, expected: () => 2 * VSAT, tol: 0.05, report: true },
      { k: 'vtri', label: 'Triangle amplitude (peak to peak)', unit: 'V', measured: c => c.stat('U2.OUT').pp, expected: c => c.stat('U1.OUT').pp * c.p('R1', 'r') / c.p('R2', 'r'), tol: 0.06, report: true },
      { k: 'f2', label: 'Frequency with R = 50 kΩ', unit: 'Hz', measured: c => aux(c, m => setP(m, 'R', 'r', 50000)).stat('U1.OUT').f, expected: c => 2 * c.p('R2', 'r') / c.p('R1', 'r') / (4 * c.p('R', 'r') * c.p('C', 'c')), tol: 0.07, report: true }] }] });

/* ---------------- 4.5 741 comparator ---------------- */
const cmpCkt = (vref) => { const b = Builder(); withOA(b, 'LM741').part('FG1', 'fg', { wave: 'sine', f: 1000, vpp: 4, rout: 0.01 }).part('RL', 'res', { r: 10000 });
  b.gnd('VP.- VN.+ FG1.COM RL.2').net('FG1.OUT U1.IN+').net('U1.OUT RL.1'); if (vref) { b.part('PS1', 'psu', { v: vref, ilim: 0.1 }); b.gnd('PS1.-').net('PS1.+ U1.IN-'); } else b.gnd('U1.IN-'); const m = b.model(); m.probes = { ch1: 'FG1.OUT', ch2: 'U1.OUT' }; return m; };
const cmpSpec = { kind: 'tran', tstop: 0.01, dtmax: 5e-6, wstart: 0.4 };
register({ id: '4.5', lab: 4, no: 5, title: '741 as a comparator: zero-crossing and level detector', kind: 'circuit',
  aim: 'Use an LM741 as an open-loop comparator: measure the output levels, the switching point and the duty cycle for a zero-crossing detector and for a level detector with a reference voltage.',
  apparatus: ['LM741 op-amp with ±12 V supplies', 'Function generator (4 V peak to peak, 1 kHz)', 'DC reference source, 10 kΩ load, CRO'],
  theory: ['With no feedback the high open-loop gain drives the output to saturation: about +10.5 V when V+ > V− and −10.5 V when V+ < V−.', 'Zero-crossing detector: reference 0 V; the output is a square wave of 50 % duty cycle. Level detector: the output is high while the input exceeds the reference Vref, so for a sine of peak Vm the high time fraction is 1/2 − arcsin(Vref/Vm)/π.', 'A 741 has a slew-rate of 0.5 V/µs, so the output edges are not instantaneous.'],
  procedure: ['Ground the inverting input and apply the 4 V peak-to-peak sine to the non-inverting input; measure the output levels and the duty cycle.', 'Apply a +1 V reference to the inverting input; measure the duty cycle.', 'Compare with calculation.'],
  viva: [['Why is a 741 not a good comparator for high speed?', 'It is slow (slew rate 0.5 V/µs) and recovery from saturation is slow.'], ['What is hysteresis?', 'A different threshold for rising and falling inputs, obtained with positive feedback.'], ['What is the output when V+ is greater than V−?', 'The positive saturation voltage.']],
  table: [{ k: 'case', label: 'Case' }, { k: 'voh', label: 'VOH', unit: 'V' }, { k: 'vol', label: 'VOL', unit: 'V' }, { k: 'duty', label: 'Duty', unit: '%' }],
  stages: [{ id: 'zcd', label: 'Zero-crossing detector', build: () => cmpCkt(0), spec: cmpSpec, charts: [wavesChart('w', 'Zero-crossing detector', ['FG1.OUT', 'U1.OUT'], ['Input', 'Output'])],
    results: [{ k: 'voh', label: 'High output level', unit: 'V', measured: c => c.stat('U1.OUT').hi, expected: () => VSAT, abs: 0.4, report: true }, { k: 'vol', label: 'Low output level', unit: 'V', measured: c => c.stat('U1.OUT').lo, expected: () => -VSAT, abs: 0.4, report: true }, { k: 'duty', label: 'Duty cycle', unit: '', measured: c => duty(c, 'U1.OUT', 0), expected: () => 0.5, abs: 0.02, report: true }] },
    { id: 'lvl', label: 'Level detector (Vref = +1 V)', build: () => cmpCkt(1), spec: cmpSpec, charts: [wavesChart('w', 'Level detector', ['FG1.OUT', 'U1.OUT'], ['Input', 'Output'])],
      results: [{ k: 'duty', label: 'Duty cycle of the output', unit: '', measured: c => duty(c, 'U1.OUT', 0), expected: c => 0.5 - Math.asin(1 / 2) / Math.PI, abs: 0.02, report: true }, { k: 'voh', label: 'High output level', unit: 'V', measured: c => c.stat('U1.OUT').hi, expected: () => VSAT, abs: 0.4, report: true }] }] });

/* ---------------- 4.6 555 monostable ---------------- */
const monoCkt = (r, cap) => { const b = Builder(); b.part('PS1', 'psu', { v: 12, ilim: 0.2 }).part('U1', 'ic555').part('RA', 'res', { r: r || 10000 }).part('C1', 'cap', { c: cap || 1e-6 }).part('C2', 'cap', { c: 1e-8 }).part('FG1', 'fg', { wave: 'trig', f: 50, vpp: 12, off: 6, duty: 5, rout: 50 }).part('RL', 'res', { r: 1000 });
  b.gnd('PS1.- U1.GND C1.2 C2.2 FG1.COM RL.2').net('PS1.+ U1.VCC U1.RST RA.1').net('RA.2 U1.THR U1.DIS C1.1').net('U1.CTRL C2.1').net('FG1.OUT U1.TRIG').net('U1.OUT RL.1'); const m = b.model(); m.probes = { ch1: 'FG1.OUT', ch2: 'U1.OUT' }; return m; };
const pulseWidth = (c, pin) => { const w = c.wave(pin), t0 = c.data.win[0], up = V.M.crossings(w.t, w.y, 6, true).filter(t => t > t0), dn = V.M.crossings(w.t, w.y, 6, false); const a = up[0], b2 = dn.find(t => t > a); return b2 - a; };
register({ id: '4.6', lab: 4, no: 6, title: '555 timer as a monostable multivibrator', kind: 'circuit',
  aim: 'Build a 555 monostable multivibrator, measure the output pulse width and verify T = 1.1RC; change R and C and observe the effect.',
  apparatus: ['NE555 timer, VCC = 12 V', 'R = 10 kΩ, C = 1 µF, 10 nF on the control pin, 1 kΩ load', 'Trigger source: function generator (50 Hz, negative pulse 1 ms)', 'CRO'],
  theory: ['A negative trigger pulse below VCC/3 sets the flip-flop; the output goes high and C charges through R from VCC.', 'When the capacitor voltage reaches 2VCC/3 the comparator resets the flip-flop, the output falls and C is discharged. The pulse width is T = RC·ln 3 = 1.1RC.', 'The trigger pulse must be shorter than T. The result is independent of the supply voltage.'],
  procedure: ['Wire the circuit and apply the trigger. Display trigger, capacitor voltage and output.', 'Measure the width of the output pulse.', 'Change R to 22 kΩ and C to 100 nF and repeat.'],
  viva: [['What triggers the monostable?', 'A falling edge on pin 2 below VCC/3.'], ['Why is the pulse width independent of VCC?', 'Both thresholds are proportional to VCC, as is the charging voltage.'], ['What happens if the trigger pulse is longer than T?', 'The output stays high until the trigger returns high.']],
  table: [{ k: 'r', label: 'R', unit: 'Ω' }, { k: 'c', label: 'C', unit: 'F' }, { k: 't', label: 'T measured', unit: 's' }, { k: 'tc', label: 'T calculated', unit: 's' }],
  stages: [{ id: 'mono', label: 'Monostable', build: () => monoCkt(10000, 1e-6), spec: { kind: 'tran', tstop: 0.1, dtmax: 5e-5, dtmin: 1e-9, uic: true, wstart: 0.2 }, charts: [wavesChart('w', 'Trigger, capacitor and output', ['FG1.OUT', 'C1.1', 'U1.OUT'], ['Trigger', 'Capacitor', 'Output'])],
    results: [{ k: 't', label: 'Output pulse width (R = 10 kΩ, C = 1 µF)', unit: 's', measured: c => pulseWidth(c, 'U1.OUT'), expected: c => 1.1 * c.p('RA', 'r') * c.p('C1', 'c'), tol: 0.05, report: true },
      { k: 't2', label: 'Pulse width with R = 22 kΩ, C = 100 nF', unit: 's', measured: c => pulseWidth(aux(c, m => { setP(m, 'RA', 'r', 22000); setP(m, 'C1', 'c', 1e-7); }, { kind: 'tran', tstop: 0.1, dtmax: 1e-5, dtmin: 1e-9, uic: true, wstart: 0.2 }), 'U1.OUT'), expected: () => 1.1 * 22000 * 1e-7, tol: 0.06, report: true },
      { k: 'vc', label: 'Peak capacitor voltage (2/3 VCC)', unit: 'V', measured: c => c.stat('C1.1').hi, expected: c => 2 / 3 * c.p('PS1', 'v'), tol: 0.04, report: true }] }] });

/* ---------------- 4.7 555 astable ---------------- */
const astCkt = (ra, rb, cap) => { const b = Builder(); b.part('PS1', 'psu', { v: 12, ilim: 0.2 }).part('U1', 'ic555').part('RA', 'res', { r: ra || 1000 }).part('RB', 'res', { r: rb || 10000 }).part('C1', 'cap', { c: cap || 1e-7 }).part('C2', 'cap', { c: 1e-8 }).part('RL', 'res', { r: 1000 });
  b.gnd('PS1.- U1.GND C1.2 C2.2 RL.2').net('PS1.+ U1.VCC U1.RST RA.1').net('RA.2 U1.DIS RB.1').net('RB.2 U1.THR U1.TRIG C1.1').net('U1.CTRL C2.1').net('U1.OUT RL.1'); const m = b.model(); m.probes = { ch1: 'C1.1', ch2: 'U1.OUT' }; return m; };
const astSpec = { kind: 'tran', tstop: 0.02, dtmax: 5e-6, dtmin: 1e-9, uic: true, wstart: 0.4 };
register({ id: '4.7', lab: 4, no: 7, title: '555 timer as an astable multivibrator', kind: 'circuit',
  aim: 'Build a 555 astable multivibrator, measure the frequency and duty cycle and compare with f = 1.44/((RA + 2RB)C) and D = (RA + RB)/(RA + 2RB).',
  apparatus: ['NE555 timer, VCC = 12 V', 'RA = 1 kΩ, RB = 10 kΩ, C = 100 nF, 10 nF on the control pin, 1 kΩ load', 'CRO, frequency counter'],
  theory: ['The capacitor charges through RA + RB towards VCC until it reaches 2VCC/3, then discharges through RB until it reaches VCC/3, where the cycle repeats.', 'High time tH = 0.693(RA + RB)C; low time tL = 0.693·RB·C; f = 1/(tH + tL) = 1.44/((RA + 2RB)C); duty cycle D = tH/T = (RA + RB)/(RA + 2RB).', 'The duty cycle is always above 50 %; a diode across RB makes it adjustable below 50 %.'],
  procedure: ['Wire the circuit; display the capacitor voltage and the output together.', 'Measure the frequency, the high time and the duty cycle.', 'Change RB to 22 kΩ and repeat.'],
  viva: [['Why can a simple astable not give a duty cycle below 50 %?', 'The capacitor charges through RA + RB but discharges through RB only.'], ['Between which voltages does the capacitor swing?', 'VCC/3 and 2VCC/3.'], ['How would you obtain 50 %?', 'Add a diode across RB with RA ≪ RB, or use a different topology.']],
  table: [{ k: 'rb', label: 'RB', unit: 'Ω' }, { k: 'f', label: 'f', unit: 'Hz' }, { k: 'th', label: 'tH', unit: 's' }, { k: 'd', label: 'Duty', unit: '%' }],
  stages: [{ id: 'ast', label: 'Astable', build: () => astCkt(1000, 10000, 1e-7), spec: astSpec, charts: [wavesChart('w', 'Capacitor voltage and output', ['C1.1', 'U1.OUT'], ['Capacitor', 'Output'])],
    results: [{ k: 'f', label: 'Frequency', unit: 'Hz', measured: c => c.stat('U1.OUT').f, expected: c => 1.44 / ((c.p('RA', 'r') + 2 * c.p('RB', 'r')) * c.p('C1', 'c')), tol: 0.04, report: true },
      { k: 'd', label: 'Duty cycle', unit: '', measured: c => duty(c, 'U1.OUT', 6), expected: c => (c.p('RA', 'r') + c.p('RB', 'r')) / (c.p('RA', 'r') + 2 * c.p('RB', 'r')), abs: 0.015, report: true },
      { k: 'vlo', label: 'Capacitor lower threshold (VCC/3)', unit: 'V', measured: c => c.stat('C1.1').lo, expected: c => c.p('PS1', 'v') / 3, tol: 0.04, report: true },
      { k: 'vhi', label: 'Capacitor upper threshold (2VCC/3)', unit: 'V', measured: c => c.stat('C1.1').hi, expected: c => 2 * c.p('PS1', 'v') / 3, tol: 0.04, report: true },
      { k: 'f2', label: 'Frequency with RB = 22 kΩ', unit: 'Hz', measured: c => aux(c, m => setP(m, 'RB', 'r', 22000), { kind: 'tran', tstop: 0.03, dtmax: 5e-6, dtmin: 1e-9, uic: true, wstart: 0.4 }).stat('U1.OUT').f, expected: c => 1.44 / ((c.p('RA', 'r') + 44000) * c.p('C1', 'c')), tol: 0.05, report: true }] }] });

/* ---------------- 4.8 Schmitt trigger ---------------- */
const schmittCkt = () => { const b = Builder(); withOA(b, 'LM741').part('FG1', 'fg', { wave: 'tri', f: 100, vpp: 8, rout: 0.01 }).part('R1', 'res', { r: 10000 }).part('R2', 'res', { r: 47000 }).part('RL', 'res', { r: 10000 });
  b.gnd('VP.- VN.+ FG1.COM R1.2 RL.2').net('FG1.OUT U1.IN-').net('U1.IN+ R1.1 R2.1').net('R2.2 U1.OUT RL.1'); const m = b.model(); m.probes = { ch1: 'FG1.OUT', ch2: 'U1.OUT' }; return m; };
const thresholds = c => { const o = c.wave('U1.OUT'), i = c.wave('FG1.OUT'), t0 = c.data.win[0], up = V.M.crossings(o.t, o.y, 0, true).filter(t => t > t0)[0], dn = V.M.crossings(o.t, o.y, 0, false).filter(t => t > t0)[0]; return { utp: V.M.interp(i.t, i.y, dn), ltp: V.M.interp(i.t, i.y, up) }; };
register({ id: '4.8', lab: 4, no: 8, title: 'Op-amp Schmitt trigger', kind: 'circuit',
  aim: 'Build an inverting Schmitt trigger, measure its upper and lower threshold voltages and hysteresis and compare them with ±Vsat·R1/(R1 + R2).',
  apparatus: ['LM741 op-amp with ±12 V supplies', 'R1 = 10 kΩ, R2 = 47 kΩ, load 10 kΩ', 'Function generator (triangular wave, 8 V peak to peak, 100 Hz), CRO in X–Y mode'],
  theory: ['Positive feedback through R2 to the non-inverting input makes the reference depend on the output: V+ = ±Vsat·R1/(R1 + R2).', 'The output switches high when the input falls below the lower threshold VLT = −Vsat·R1/(R1 + R2) and low when it rises above the upper threshold VUT = +Vsat·R1/(R1 + R2). The hysteresis is VH = VUT − VLT.', 'A Schmitt trigger squares up slowly varying or noisy signals without chatter.'],
  procedure: ['Wire the circuit and apply the triangular wave.', 'Observe the output and the X–Y plot (output against input).', 'Measure the input voltages at which the output switches.', 'Compare the thresholds with calculation.'],
  viva: [['What is hysteresis?', 'The difference between the upper and lower thresholds.'], ['How does hysteresis prevent chatter?', 'Noise smaller than VH cannot cause a second transition.'], ['How would you move both thresholds up?', 'Return R1 to a positive reference instead of ground.']],
  table: [{ k: 'vut', label: 'VUT', unit: 'V' }, { k: 'vlt', label: 'VLT', unit: 'V' }, { k: 'vh', label: 'VH', unit: 'V' }],
  stages: [{ id: 'sch', label: 'Schmitt trigger', build: schmittCkt, spec: { kind: 'tran', tstop: 0.03, dtmax: 1e-5, wstart: 0.4 }, charts: [wavesChart('w', 'Input and output', ['FG1.OUT', 'U1.OUT'], ['Input', 'Output']), { id: 'xy', title: 'Transfer characteristic (X–Y)', x: 'Input (V)', y: 'Output (V)', series: c => { const a = c.wave('FG1.OUT'), b2 = c.wave('U1.OUT'), t0 = c.data.win[0], k0 = Array.from(a.t).findIndex(t => t >= t0); return [{ name: 'Vout vs Vin', x: Array.from(a.y).slice(k0), y: Array.from(b2.y).slice(k0) }]; } }],
    results: [{ k: 'vut', label: 'Upper threshold VUT', unit: 'V', measured: c => thresholds(c).utp, expected: c => VSAT * c.p('R1', 'r') / (c.p('R1', 'r') + c.p('R2', 'r')), tol: 0.05, report: true },
      { k: 'vlt', label: 'Lower threshold VLT', unit: 'V', measured: c => thresholds(c).ltp, expected: c => -VSAT * c.p('R1', 'r') / (c.p('R1', 'r') + c.p('R2', 'r')), tol: 0.05, report: true },
      { k: 'vh', label: 'Hysteresis VH', unit: 'V', measured: c => { const t = thresholds(c); return t.utp - t.ltp; }, expected: c => 2 * VSAT * c.p('R1', 'r') / (c.p('R1', 'r') + c.p('R2', 'r')), tol: 0.05, report: true }] }] });

/* ---------------- 4.9 4-bit DAC ---------------- */
const dacCkt = () => { const b = Builder(); withOA(b, 'LM741').part('PS1', 'psu', { v: 5, ilim: 0.1 }).part('RF', 'res', { r: 10000 }).part('VM1', 'voltmeter', { range: 30 }).part('RL', 'res', { r: 10000 });
  const rs = [10000, 20000, 40000, 80000]; rs.forEach((r, i) => { b.part('S' + (i + 1), 'sw_spst', { closed: false }).part('RB' + (i + 1), 'res', { r }); });
  b.gnd('PS1.- U1.IN+ VM1.- RL.2').net('PS1.+ S1.1 S2.1 S3.1 S4.1'); rs.forEach((r, i) => b.net(`S${i + 1}.2 RB${i + 1}.1`)); b.net('RB1.2 RB2.2 RB3.2 RB4.2 RF.1 U1.IN-').net('RF.2 U1.OUT VM1.+ RL.1'); return b.model(); };
const dacSteps = Array.from({ length: 16 }, (_, k) => ({ x: k, tag: k.toString(2).padStart(4, '0'), set: [['S1', 'closed', !!(k & 8)], ['S2', 'closed', !!(k & 4)], ['S3', 'closed', !!(k & 2)], ['S4', 'closed', !!(k & 1)]] }));
const dacIdeal = (c, k) => -c.p('PS1', 'v') * c.p('RF', 'r') / 10000 * (k / 8);
register({ id: '4.9', lab: 4, no: 9, title: '4-bit digital-to-analog converter using an op-amp', kind: 'circuit',
  aim: 'Build a 4-bit binary-weighted DAC with an inverting summing amplifier, record the output for all 16 input codes and find the step size, full-scale output and linearity error.',
  apparatus: ['LM741 op-amp with ±12 V supplies', 'Binary-weighted resistors 10 kΩ, 20 kΩ, 40 kΩ, 80 kΩ, RF = 10 kΩ', 'Four switches (bits D3 to D0), 5 V reference', 'Voltmeter'],
  theory: ['Each closed switch connects the reference Vref through its weighted resistor to the summing junction. Vo = −Vref·RF·(D3/R + D2/2R + D1/4R + D0/8R) = −Vref(RF/R)·(code/8).', 'The step size (1 LSB) is Vref·RF/(8R) = 0.625 V for the values used; full scale (code 15) is 15 LSB.', 'Accuracy depends on the tolerance of the weighted resistors; the largest error is at the major carry (0111 → 1000).'],
  procedure: ['Wire the circuit with all switches open (code 0000).', 'Step through all 16 codes and measure the output.', 'Plot output against code (a staircase) and calculate the step size.', 'Find the largest deviation from the ideal straight line.'],
  viva: [['Why is the output negative?', 'The summing amplifier is inverting.'], ['What is the main disadvantage of the binary-weighted DAC?', 'A wide range of resistor values that must be matched; the R-2R ladder needs only two values.'], ['What is the resolution?', 'One part in 16: 6.25 % of full scale.']],
  table: [{ k: 'code', label: 'Code D3D2D1D0' }, { k: 'vo', label: 'Vo', unit: 'V' }, { k: 'vc', label: 'Vo ideal', unit: 'V' }],
  stages: [{ id: 'dac', label: 'DAC transfer', build: dacCkt, spec: { kind: 'op' }, sweeps: [opSweep('s', dacSteps, [{ k: 'vo', get: c => c.m('VM1') }])],
    charts: [{ id: 'c', title: 'DAC output against input code', x: 'Code', y: 'Vo (V)', series: c => { const r = sweepRows(c, 's'); return [{ name: 'Measured', x: r.map(q => q.x), y: r.map(q => q.vals.vo), points: true, line: true }, { name: 'Ideal', x: r.map(q => q.x), y: r.map(q => dacIdeal(c, q.x)), line: true, dash: true }]; } }],
    results: [{ k: 'lsb', label: 'Step size (code 1 − code 0)', unit: 'V', measured: c => { const r = sweepRows(c, 's'); return r[1].vals.vo - r[0].vals.vo; }, expected: c => dacIdeal(c, 1), tol: 0.02, report: true },
      { k: 'fs', label: 'Full-scale output (code 1111)', unit: 'V', measured: c => sweepRows(c, 's')[15].vals.vo, expected: c => dacIdeal(c, 15), tol: 0.02, report: true },
      { k: 'c10', label: 'Output for code 1010', unit: 'V', measured: c => sweepRows(c, 's')[10].vals.vo, expected: c => dacIdeal(c, 10), tol: 0.02, report: true },
      { k: 'inl', label: 'Largest deviation from the ideal line', unit: 'V', measured: c => Math.max(...sweepRows(c, 's').map(q => Math.abs(q.vals.vo - dacIdeal(c, q.x)))), max: 0.03, report: false }] }] });

/* ---------------- 4.10 PLL (behavioural bench) ---------------- */
register({ id: '4.10', lab: 4, no: 10, title: 'Phase-locked loop: lock range, capture range, AM and FM detection', kind: 'skill', skill: 'pll',
  aim: 'Use a PLL (LM565-type) to find the free-running frequency, lock range and capture range, and demodulate frequency-modulated and amplitude-modulated signals.',
  apparatus: ['PLL with external timing R1 = 10 kΩ, C1 = 10 nF (f0 = 1.2/(4R1C1) ≈ 3 kHz)', 'Function generator for the reference input, FM source', 'CRO, frequency counter, DC voltmeter'],
  theory: ['A PLL contains a phase detector, a low-pass loop filter and a voltage-controlled oscillator (VCO). When locked the VCO frequency equals the input frequency and the phase detector output is a DC voltage proportional to the frequency offset.', 'The lock range is the band of input frequencies over which the loop stays locked once it has captured: ≈ ±8f0/V. The capture range, over which a free-running loop can lock, is narrower and is set by the loop-filter time constant.', 'FM demodulation: the control voltage follows the instantaneous frequency of the input and is therefore the recovered message. For AM, the loop locks to the carrier and the phase-detector DC level is subtracted from the AM envelope.'],
  procedure: ['With no input, measure the free-running frequency.', 'Apply a 3 kHz input and slowly raise it until lock is lost; then lower it until lock is lost again. These two frequencies define the lock range.', 'Start well outside the range and move the input towards f0 until the loop captures: this is the capture range.', 'Apply an FM signal and display the demodulated output.'],
  viva: [['What is the difference between lock range and capture range?', 'The lock range is how far the input can move from f0 while staying locked; the capture range is how close it must be for a free-running PLL to lock. Capture is narrower.'], ['How does a PLL demodulate FM?', 'The control voltage must track the input frequency to keep lock, so it equals the modulating signal.'], ['Name two other applications.', 'Frequency synthesis and clock recovery; tone decoding.']],
  table: [{ k: 'quantity', label: 'Quantity' }, { k: 'f', label: 'Frequency', unit: 'Hz' }],
  stages: [{ id: 'main', label: 'PLL bench' }] });

/* ---------------- 4.11 (optional) slew rate ---------------- */
const slewCkt = (model) => { const b = Builder(); withOA(b, model || 'LM741').part('FG1', 'fg', { wave: 'square', f: 10000, vpp: 10, rout: 0.01 }).part('RL', 'res', { r: 10000 });
  b.gnd('VP.- VN.+ FG1.COM RL.2').net('FG1.OUT U1.IN+').net('U1.IN- U1.OUT RL.1'); const m = b.model(); m.probes = { ch1: 'FG1.OUT', ch2: 'U1.OUT' }; return m; };
const slewOf = (c, pin) => { const w = c.wave(pin), s = c.stat(pin), lo = s.lo + 0.2 * s.pp, hi = s.lo + 0.8 * s.pp, t0 = c.data.win[0], a = V.M.crossings(w.t, w.y, lo, true).find(t => t > t0), b2 = V.M.crossings(w.t, w.y, hi, true).find(t => t > a); return (hi - lo) / (b2 - a) / 1e6; };
register({ id: '4.11', lab: 4, no: 11, optional: true, title: 'Slew rate of an op-amp', kind: 'circuit',
  aim: 'Measure the slew rate of an LM741 connected as a voltage follower with a large square-wave input and compare it with the data-sheet value of 0.5 V/µs.',
  apparatus: ['LM741 op-amp as a unity-gain follower, ±12 V supplies', 'Function generator (10 V peak to peak square wave, 10 kHz)', 'CRO with cursors'],
  theory: ['The slew rate SR = dVo/dt (max) is limited by the current available to charge the internal compensation capacitor: SR = I/Cc = 0.5 V/µs for the 741.', 'A large step makes the output ramp linearly at SR instead of rising exponentially with the closed-loop bandwidth. Measure ΔV/Δt between the 20 % and 80 % points.', 'For a sine of peak Vp the full-power bandwidth is fmax = SR/(2πVp): above it the output is distorted into a triangle.'],
  procedure: ['Wire the follower and apply the 10 V peak-to-peak square wave.', 'Measure the time for the output to rise from 20 % to 80 % of its swing.', 'Calculate the slew rate and compare it with 0.5 V/µs.', 'Calculate the full-power bandwidth for a 5 V peak output.'],
  viva: [['What limits the slew rate?', 'The charging current of the internal compensation capacitor.'], ['Why does a small signal not show slew limiting?', 'Its rate of change is below SR.'], ['What is the full-power bandwidth?', 'The highest frequency at which a full-amplitude sine can be reproduced without slew distortion.']],
  table: [{ k: 'dv', label: 'ΔV', unit: 'V' }, { k: 'dt', label: 'Δt', unit: 's' }, { k: 'sr', label: 'SR', unit: 'V/µs' }],
  stages: [{ id: 'sr', label: 'Slew rate', build: () => slewCkt('LM741'), spec: { kind: 'tran', tstop: 0.0004, dtmax: 5e-8, wstart: 0.5 }, charts: [wavesChart('w', 'Square-wave input and slew-limited output', ['FG1.OUT', 'U1.OUT'], ['Input', 'Output'])],
    results: [{ k: 'sr', label: 'Slew rate (20 % to 80 %)', unit: 'V/µs', measured: c => slewOf(c, 'U1.OUT'), expected: c => PARTS.OA[c.p('U1', 'model')].sr / 1e6, tol: 0.06, report: true },
      { k: 'fp', label: 'Full-power bandwidth for 5 V peak, SR/(2πVp)', unit: 'Hz', measured: c => slewOf(c, 'U1.OUT') * 1e6 / (2 * Math.PI * 5), expected: c => PARTS.OA[c.p('U1', 'model')].sr / (2 * Math.PI * 5), tol: 0.06, report: true }] }] });

/* ---------------- 4.12 (optional) active band-pass filter ---------------- */
const bpfCkt = () => { const b = Builder(); withOA(b, 'LM741').part('R1', 'res', { r: 8200 }).part('R2', 'res', { r: 2000 }).part('R3', 'res', { r: 160000 }).part('C1', 'cap', { c: 1e-8 }).part('C2', 'cap', { c: 1e-8 }).part('FG1', 'fg', { wave: 'sine', f: 1000, vpp: 0.2, rout: 0.01 }).part('RL', 'res', { r: 10000 });
  b.gnd('VP.- VN.+ FG1.COM R2.2 U1.IN+ RL.2').net('FG1.OUT R1.1').net('R1.2 R2.1 C1.1 C2.1').net('C1.2 U1.IN- R3.1').net('C2.2 R3.2 U1.OUT RL.1'); const m = b.model(); m.probes = { ch1: 'FG1.OUT', ch2: 'U1.OUT' }; return m; };
const bpfT = c => { const r1 = c.p('R1', 'r'), r2 = c.p('R2', 'r'), r3 = c.p('R3', 'r'), cc = c.p('C1', 'c'); const fo = Math.sqrt((r1 + r2) / (r1 * r2 * r3)) / (2 * Math.PI * cc); return { fo, q: Math.PI * fo * r3 * cc, ao: r3 / (2 * r1) }; };
register({ id: '4.12', lab: 4, no: 12, optional: true, title: 'Active band-pass filter (multiple feedback)', kind: 'circuit',
  aim: 'Build a single-op-amp multiple-feedback band-pass filter and measure its centre frequency, gain, bandwidth and Q.',
  apparatus: ['LM741 op-amp with ±12 V supplies', 'R1 = 8.2 kΩ, R2 = 2 kΩ, R3 = 160 kΩ, C1 = C2 = 10 nF', 'Function generator, CRO'],
  theory: ['For equal capacitors C: f0 = (1/2πC)·√[(R1 + R2)/(R1R2R3)], Q = πf0R3C and the gain at f0 is A0 = −R3/(2R1).', 'The bandwidth is BW = f0/Q = 1/(πR3C). A narrower band needs a larger R3.', 'The 741 gain–bandwidth product limits the Q·f0 that can be obtained.'],
  procedure: ['Wire the filter and apply 0.2 V peak to peak. Sweep the frequency from 10 Hz to 100 kHz.', 'Plot the gain in dB against log frequency.', 'Find f0, the gain at f0 and the −3 dB frequencies, and calculate Q.'],
  viva: [['What is Q?', 'The ratio of centre frequency to bandwidth.'], ['Why does this circuit invert?', 'The input is applied to the inverting side through C1 and the feedback is via R3 and C2.'], ['How would you tune f0 without changing Q?', 'Vary R2 (which affects f0 more than Q).']],
  table: [{ k: 'f', label: 'f', unit: 'Hz' }, { k: 'vo', label: 'Vo', unit: 'V' }, { k: 'av', label: 'Gain', unit: 'dB' }],
  stages: [{ id: 'bpf', label: 'Band-pass response', build: bpfCkt, spec: { kind: 'ac', freqs: V.logspace(10, 1e5, 60) }, charts: [bodeC('Band-pass response', () => [['Vo / Vin', 'FG1.OUT', 'U1.OUT']])],
    results: [{ k: 'f0', label: 'Centre frequency', unit: 'Hz', measured: c => B.peak(c.bode('FG1.OUT', 'U1.OUT')).f, expected: c => bpfT(c).fo, tol: 0.04, report: true },
      { k: 'a0', label: 'Gain at f0', unit: 'dB', measured: c => B.peak(c.bode('FG1.OUT', 'U1.OUT')).g, expected: c => dB(bpfT(c).ao), abs: 0.6, report: true },
      { k: 'q', label: 'Quality factor Q = f0/BW', measured: c => { const b = c.bode('FG1.OUT', 'U1.OUT'), w = B.bw(b); return B.peak(b).f / (w.fh - w.fl); }, expected: c => bpfT(c).q, tol: 0.1, report: true }] }] });

/* ---------------- 4.13 (optional) precision rectifier ---------------- */
const rectCkt = (vpp) => { const b = Builder(); withOA(b, 'LM741').part('FG1', 'fg', { wave: 'sine', f: 1000, vpp: vpp || 2, rout: 0.01 }).part('R1', 'res', { r: 10000 }).part('RF', 'res', { r: 10000 }).part('D1', 'dio', { model: '1N4148' }).part('D2', 'dio', { model: '1N4148' }).part('RL', 'res', { r: 10000 });
  b.gnd('VP.- VN.+ FG1.COM U1.IN+ RL.2').net('FG1.OUT R1.1').net('R1.2 U1.IN- RF.1 D1.A').net('U1.OUT D1.K D2.A').net('D2.K RF.2 RL.1'); const m = b.model(); m.probes = { ch1: 'FG1.OUT', ch2: 'RL.1' }; return m; };
register({ id: '4.13', lab: 4, no: 13, optional: true, title: 'Precision half-wave rectifier', kind: 'circuit',
  aim: 'Build an op-amp precision half-wave rectifier and show that it rectifies signals far smaller than the diode drop, with gain −RF/R1 for one polarity of input.',
  apparatus: ['LM741 op-amp with ±12 V supplies', 'R1 = RF = 10 kΩ, two 1N4148 diodes, load 10 kΩ', 'Function generator (1 kHz, 2 V and 0.4 V peak to peak), CRO'],
  theory: ['The diodes are inside the feedback loop. For negative input half cycles the op-amp output goes positive, D2 conducts and the circuit is an inverting amplifier of gain −RF/R1. For positive input half cycles D1 conducts, the loop is closed through D1 and the output sits at zero.', 'The diode forward drop is divided by the open-loop gain, so the effective threshold is a few microvolts: small signals are rectified without error.', 'Compare with a simple diode rectifier whose output is cut by 0.6 V.'],
  procedure: ['Apply 2 V peak to peak at 1 kHz and display input and output.', 'Measure the output peak and compare with |Vin|·RF/R1.', 'Reduce the input to 0.4 V peak to peak and repeat to show that there is no diode-drop loss.'],
  viva: [['Why does a precision rectifier work for small signals?', 'The diode is within the feedback loop so its drop is divided by the open-loop gain.'], ['What is the output for positive input?', 'Zero.'], ['How can it be converted to full-wave?', 'Add a summing amplifier combining the half-wave output with the input at twice the weight.']],
  table: [{ k: 'vin', label: 'Vin(pk)', unit: 'V' }, { k: 'vo', label: 'Vo(pk)', unit: 'V' }],
  stages: [{ id: 'big', label: '2 V peak-to-peak input', build: () => rectCkt(2), spec: { kind: 'tran', tstop: 0.01, dtmax: 5e-6, wstart: 0.4 }, charts: [wavesChart('w', 'Precision rectifier', ['FG1.OUT', 'RL.1'], ['Input', 'Output'])],
    results: [{ k: 'pk', label: 'Output peak', unit: 'V', measured: c => c.stat('RL.1').hi, expected: c => c.stat('FG1.OUT').hi * c.p('RF', 'r') / c.p('R1', 'r'), tol: 0.03, report: true }, { k: 'lo', label: 'Output during the other half cycle', unit: 'V', measured: c => c.stat('RL.1').lo, expected: () => 0, abs: 0.03, report: true }] },
    { id: 'small', label: '0.4 V peak-to-peak input', build: () => rectCkt(0.4), spec: { kind: 'tran', tstop: 0.01, dtmax: 5e-6, wstart: 0.4 }, charts: [wavesChart('w', 'Small-signal rectification', ['FG1.OUT', 'RL.1'], ['Input', 'Output'])],
      results: [{ k: 'pk', label: 'Output peak (a diode rectifier would give less than 0.1 V)', unit: 'V', measured: c => c.stat('RL.1').hi, expected: c => c.stat('FG1.OUT').hi * c.p('RF', 'r') / c.p('R1', 'r'), tol: 0.05, report: true }] }] });
});
