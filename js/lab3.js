/* Laboratory 3 - Analog amplifiers, oscillators and wave-shaping circuits */
(self.LABFNS = self.LABFNS || []).push(function (LAB) {
const { Builder, register, H, B, BYID, makeCtx } = LAB, V = LAB.V, MODEL = LAB.MODEL, PARTS = LAB.PARTS;
const { bjtBias, par, ceAmp, ceTheory, freqs, freqsW, tranAmp, interpAt, sweepRows, VT } = LAB.AMP;
const NPN = PARTS.NPN, DIO = PARTS.DIO;

/* ---------- helpers ---------- */
/* run an auxiliary simulation of a modified copy of the circuit (e.g. "the same amplifier without the load") */
const aux = (c, fn, spec) => { const m = JSON.parse(JSON.stringify(c.model)); fn(m); const d = MODEL.simulate(m, spec || c.spec); return makeCtx(m, d); };
const dropParts = (m, ids) => { m.parts = m.parts.filter(p => !ids.includes(p.id)); m.wires = m.wires.filter(w => !ids.includes(w.a.split('.')[0]) && !ids.includes(w.b.split('.')[0])); };
const setP = (m, id, k, v) => { m.parts.find(p => p.id === id).p[k] = v; };
const vdAt = (name, i) => { const m = DIO[name]; let v = 0.6; for (let k = 0; k < 60; k++) v = m.n * VT * Math.log(i / m.is + 1) + i * m.rs; return v; };
const wavesChart = (id, title, pins, names, unit) => ({ id, title, x: 'Time (ms)', y: unit || 'Voltage (V)', series: c => pins.map((p, i) => { const w = c.wave(p), t0 = c.data.win[0]; const k0 = Array.from(w.t).findIndex(t => t >= t0); return { name: names[i], x: Array.from(w.t).slice(k0).map(t => t * 1e3), y: Array.from(w.y).slice(k0) }; }) });
const bodeChart = (pin, name) => ({ id: 'bode', title: 'Frequency response', x: 'Frequency (Hz)', y: 'Gain (dB)', logx: true, series: c => { const b = c.bode('FG1.OUT', pin); return b ? [{ name: name || 'Vo / Vin', x: Array.from(b.f), y: b.g }] : []; } });
const midG = (c, pin) => B.at(c.bode('FG1.OUT', pin), 3000);
const fLow = (c, pin) => { const b = c.bode('FG1.OUT', pin); return B.f3(b, B.at(b, 3000), 'low'); };
const fHigh = (c, pin) => { const b = c.bode('FG1.OUT', pin); return B.f3(b, B.at(b, 3000), 'high'); };
const dB = x => 20 * Math.log10(Math.abs(x));

/* ---------------- 3.1 UJT characteristics ---------------- */
const e211 = BYID['2.11'], e25 = BYID['2.5'], e27 = BYID['2.7'], e29 = BYID['2.9'], e214 = BYID['2.14'];
register(Object.assign({}, e211, { id: '3.1', lab: 3, no: 1, title: 'UJT characteristics',
  aim: 'Plot the emitter characteristic of a unijunction transistor, identify its negative-resistance region and find η, VP, IP, VV and IV, which set the frequency of a UJT relaxation oscillator.',
  theory: e211.theory.concat(['In a relaxation oscillator with a timing capacitor C charged through R from VBB the period is T = RC·ln[(VBB − VV)/(VBB − VP)]. R must be small enough to supply IP and large enough that the current at the valley is below IV.']),
  viva: e211.viva.concat([['How does a UJT oscillator use the negative resistance?', 'The capacitor charges until VE reaches VP, the UJT fires and discharges it quickly, then turns off again at the valley.']]) }));

/* ---------------- 3.2 FET drain and transfer ---------------- */
register(Object.assign({}, e25, { id: '3.2', lab: 3, no: 2, title: 'FET drain and transfer characteristics',
  aim: 'Plot the drain and transfer characteristics of an n-channel JFET and find IDSS, VP, gm and rd, the parameters needed to design a FET amplifier.',
  viva: e25.viva.concat([['Why are FET amplifiers biased with a source resistor rather than a divider alone?', 'A source resistor stabilises the bias point against the large spread in IDSS and VP between devices.']]) }));

/* ---------------- 3.3 CE amplifier ---------------- */
const zinStage = e214.stages.find(s => s.id === 'zin');
const ceZout = { id: 'zout', label: 'Output resistance', build: () => ceAmp({ vin: 0.01, cl: 0 }), spec: tranAmp,
  results: [{ k: 'rout', label: 'Output resistance Ro = (Vo,no-load/Vo,load − 1)·RL', unit: 'Ω', measured: c => { const nl = aux(c, m => setP(m, 'RL', 'r', 1e9)); return (nl.stat('C2.2').pp / c.stat('C2.2').pp - 1) * c.p('RL', 'r'); }, expected: c => { const q = ceTheory(c); return par(c.p('RC', 'r'), q.ro); }, tol: 0.1, report: true }] };
register({ id: '3.3', lab: 3, no: 3, title: 'Common-emitter amplifier: gain, bandwidth, input and output resistance', kind: 'circuit',
  aim: 'Measure the mid-band gain, bandwidth, input resistance and output resistance of a voltage-divider-biased common-emitter amplifier and compare them with the hybrid-π calculation.',
  apparatus: ['Transistor BC547, VCC = 12 V', 'R1 = 56 kΩ, R2 = 12 kΩ, RC = 3.3 kΩ, RE = 1 kΩ, RL = 10 kΩ', 'C1 = C2 = 10 µF, CE = 100 µF, load capacitance 100 pF', 'Function generator, CRO, DMM'],
  theory: ['DC bias: IC ≈ (VTH − VBE)/(RE + RTH/β) with VTH = VCC·R2/(R1 + R2) and RTH = R1 ∥ R2.', 'Small-signal model: gm = IC/VT, rπ = β/gm, ro = (VA + VCE)/IC. Mid-band gain Av = −gm(RC ∥ RL ∥ ro). Input resistance Rin = R1 ∥ R2 ∥ rπ with the emitter bypassed; output resistance Ro = RC ∥ ro.', 'Rin is found by inserting a known series resistor and comparing the voltages on its two sides. Ro is found from the change in output voltage when the load is removed.', 'The lower cut-off is set by C1, C2 and CE; the upper cut-off by the load capacitance and the transistor capacitances.'],
  procedure: ['Wire the circuit and measure the DC bias voltages.', 'Apply 1 kHz at a level that keeps the output undistorted; calculate the gain.', 'Vary the frequency from 10 Hz to 10 MHz and plot gain in dB against log frequency; find fL and fH.', 'Measure Rin with a 1 kΩ series resistor.', 'Measure Vo with and without the 10 kΩ load and calculate Ro.'],
  viva: [['Why does the voltage gain change when the load changes?', 'The output resistance forms a divider with the load: Av = −gm(RC ∥ RL ∥ ro).'], ['How would you raise the input resistance?', 'Leave part of RE unbypassed or use an emitter follower first.'], ['What is the maximum undistorted swing set by?', 'The Q point on the AC load line: saturation on one side, cut-off on the other.']],
  table: [{ k: 'f', label: 'f', unit: 'Hz' }, { k: 'vo', label: 'Vo', unit: 'V' }, { k: 'av', label: 'Gain', unit: 'dB' }],
  stages: [Object.assign({}, e27.stages ? e27.stages[0] : e27, { id: 'bode', label: 'Frequency response', build: e27.build || e27.stages[0].build, spec: e27.spec || e27.stages[0].spec, results: e27.results || e27.stages[0].results, charts: e27.charts || e27.stages[0].charts }), zinStage, ceZout] });

/* ---------------- 3.4 CS amplifier ---------------- */
const csAmpB = e29.build || e29.stages[0].build;
const csZout = { id: 'zout', label: 'Output resistance', build: () => { const m = csAmpB(); m.parts.find(p => p.id === 'FG1').p.vpp = 0.1; return m; }, spec: { kind: 'tran', tstop: 0.02, dtmax: 1e-5, wstart: 0.5 },
  results: [{ k: 'rout', label: 'Output resistance Ro = (Vo,no-load/Vo,load − 1)·RL', unit: 'Ω', measured: c => { const nl = aux(c, m => setP(m, 'RL', 'r', 1e9)); return (nl.stat('C2.2').pp / c.stat('C2.2').pp - 1) * c.p('RL', 'r'); }, expected: c => { const lam = c.p('J1', 'lambda'), idss = c.p('J1', 'idss'), vp = c.p('J1', 'vp'), rs = c.p('RS', 'r'), rd = c.p('RD', 'r'), vdd = c.p('PS1', 'v'); let id = 3e-3; for (let i = 0; i < 80; i++) { const vgs = -id * rs, nid = idss * (1 - vgs / vp) ** 2 * (1 + lam * (vdd - id * (rd + rs))); id = 0.5 * id + 0.5 * nid; } return par(rd, 1 / (lam * id / (1 + lam * (vdd - id * (rd + rs))))); }, tol: 0.06, report: true }] };
register({ id: '3.4', lab: 3, no: 4, title: 'Common-source FET amplifier', kind: 'circuit',
  aim: 'Measure the drain current, mid-band gain, bandwidth and output resistance of a self-biased JFET common-source amplifier and compare them with calculation.',
  apparatus: ['n-channel JFET (IDSS = 8 mA, VP = −3.5 V), VDD = 15 V', 'RG = 1 MΩ, RD = 2.2 kΩ, RS = 470 Ω, RL = 10 kΩ', 'C1 = 1 µF, C2 = 10 µF, CS = 100 µF, load capacitance 100 pF', 'Function generator, CRO'],
  theory: e29.theory || e29.stages[0].theory, procedure: e29.procedure || e29.stages[0].procedure,
  viva: e29.viva.concat([['How would you measure the output resistance of the amplifier?', 'Compare the output voltage with and without the load: Ro = (Vnl/VL − 1)·RL.']]),
  table: e29.table,
  stages: [Object.assign({}, e29.stages ? e29.stages[0] : { build: e29.build, spec: e29.spec, results: e29.results, charts: e29.charts }, { id: 'bode', label: 'Frequency response' }), csZout] });

/* ---------------- 3.5 two-stage RC-coupled amplifier ---------------- */
function twoStage(o) { o = Object.assign({ cl: 1e-10, rl: 10000, vin: 0.00015, f: 1000 }, o); const b = Builder();
  b.part('PS1', 'psu', { v: 12, ilim: 0.2 }).part('R1', 'res', { r: 56000 }).part('R2', 'res', { r: 12000 }).part('RC1', 'res', { r: 3300 }).part('RE1', 'res', { r: 1000 }).part('Q1', 'bjt_n', { model: 'BC547' }).part('CE1', 'ecap', { c: 1e-4, vr: 25 })
    .part('R3', 'res', { r: 56000 }).part('R4', 'res', { r: 12000 }).part('RC2', 'res', { r: 3300 }).part('RE2', 'res', { r: 1000 }).part('Q2', 'bjt_n', { model: 'BC547' }).part('CE2', 'ecap', { c: 1e-4, vr: 25 })
    .part('C1', 'cap', { c: 1e-5 }).part('C2', 'cap', { c: 1e-5 }).part('C3', 'cap', { c: 1e-5 }).part('RL', 'res', { r: o.rl }).part('FG1', 'fg', { wave: 'sine', f: o.f, vpp: o.vin * 2, rout: 50 });
  if (o.cl) b.part('CL', 'cap', { c: o.cl });
  b.gnd('PS1.- R2.2 RE1.2 R4.2 RE2.2 RL.2 FG1.COM CE1.- CE2.-' + (o.cl ? ' CL.2' : '')).net('PS1.+ R1.1 RC1.1 R3.1 RC2.1').net('R1.2 R2.1 C1.2 Q1.B').net('RC1.2 Q1.C C2.1').net('Q1.E RE1.1 CE1.+').net('C2.2 R3.2 R4.1 Q2.B').net('RC2.2 Q2.C C3.1').net('Q2.E RE2.1 CE2.+').net('FG1.OUT C1.1').net('C3.2 RL.1' + (o.cl ? ' CL.1' : ''));
  const m = b.model(); m.probes = { ch1: 'C1.1', ch2: 'C3.2' }; return m; }
const twoTheory = c => { const bf = c.p('Q1', 'bf'), m = NPN[c.p('Q1', 'model')], q = bjtBias(m, c.p('PS1', 'v'), c.p('R1', 'r'), c.p('R2', 'r'), c.p('RC1', 'r'), c.p('RE1', 'r'), bf), rl = c.p('RL', 'r');
  const rin2 = par(c.p('R3', 'r'), c.p('R4', 'r'), q.rpi), rin1 = par(c.p('R1', 'r'), c.p('R2', 'r'), q.rpi), a1 = -q.gm * par(c.p('RC1', 'r'), rin2, q.ro) * rin1 / (rin1 + 50), a2 = -q.gm * par(c.p('RC2', 'r'), rl, q.ro); return Object.assign(q, { a1, a2, av: a1 * a2, rin2 }); };
register({ id: '3.5', lab: 3, no: 5, title: 'Two-stage RC-coupled amplifier', kind: 'circuit',
  aim: 'Build a two-stage RC-coupled CE amplifier, measure the gain of each stage and of the cascade, and show how cascading raises the gain but narrows the bandwidth.',
  apparatus: ['Two BC547 transistors, VCC = 12 V', 'Each stage: R1 = 56 kΩ, R2 = 12 kΩ, RC = 3.3 kΩ, RE = 1 kΩ, CE = 100 µF', 'C1 = C2 = C3 = 10 µF, RL = 10 kΩ, load capacitance 100 pF', 'Function generator, CRO'],
  theory: ['The overall gain of a cascade is the product of the stage gains, with each stage loaded by the input resistance of the next: Av = Av1·Av2 (in dB the gains add).', 'Stage 1 has load RC1 ∥ Rin2 with Rin2 = R3 ∥ R4 ∥ rπ, so its gain is lower than that of a single stage driving a 10 kΩ load.', 'Each stage adds a low-frequency pole and a high-frequency pole: the lower cut-off rises and the upper cut-off falls, so the bandwidth of the cascade is narrower than that of one stage.'],
  procedure: ['Wire both stages and check the DC voltages of each (VC ≈ 7.3 V).', 'Apply a very small input (0.3 mV peak to peak at 1 kHz) so that neither stage clips.', 'Measure the output of stage 1 and of stage 2 and calculate the gains.', 'Plot the frequency response of the cascade and find fL and fH.', 'Compare the bandwidth with that of a single stage.'],
  viva: [['Why is the overall gain less than the product of the two stage gains measured separately?', 'Loading: stage 2 presents a finite input resistance to stage 1.'], ['Why does the bandwidth of a cascade shrink?', 'Each stage contributes its own cut-off frequencies, so the overall 3 dB points move inwards.'], ['What is the phase shift of two CE stages?', '360° (180° each) so the output is in phase with the input.']],
  table: [{ k: 'f', label: 'f', unit: 'Hz' }, { k: 'v1', label: 'V1 (stage 1 out)', unit: 'V' }, { k: 'vo', label: 'Vo', unit: 'V' }, { k: 'av', label: 'Gain', unit: 'dB' }],
  stages: [
    { id: 'gain', label: 'Stage and overall gain', build: () => twoStage({ cl: 0 }), spec: { kind: 'tran', tstop: 0.02, dtmax: 1e-5, wstart: 0.5 },
      charts: [wavesChart('w', 'Input, stage 1 and output', ['C1.1', 'C2.1', 'C3.2'], ['Input', 'Stage 1 output', 'Output'])],
      results: [{ k: 'a1', label: 'Gain of stage 1 (loaded by stage 2)', measured: c => c.stat('C2.1').pp / c.stat('C1.1').pp, expected: c => Math.abs(twoTheory(c).a1), tol: 0.06, report: true },
        { k: 'a2', label: 'Gain of stage 2', measured: c => c.stat('C3.2').pp / c.stat('C2.1').pp, expected: c => Math.abs(twoTheory(c).a2), tol: 0.06, report: true },
        { k: 'av', label: 'Overall gain Vo / Vi', measured: c => c.stat('C3.2').pp / c.stat('C1.1').pp, expected: c => Math.abs(twoTheory(c).av), tol: 0.08, report: true }] },
    { id: 'bode', label: 'Bandwidth', build: () => twoStage({}), spec: { kind: 'ac', freqs: freqs },
      charts: [Object.assign(bodeChart('C3.2', 'Two-stage'), { series: c => { const b = c.bode('FG1.OUT', 'C3.2'), s = aux({ model: ceAmp({}), spec: { kind: 'ac', freqs } }, () => { }, { kind: 'ac', freqs }), b1 = s.bode('FG1.OUT', 'C2.2'); return [{ name: 'Two stages', x: Array.from(b.f), y: b.g }, { name: 'Single stage', x: Array.from(b1.f), y: b1.g }]; } })],
      results: [{ k: 'amid', label: 'Mid-band gain of the cascade', unit: 'dB', measured: c => midG(c, 'C3.2'), expected: c => dB(twoTheory(c).av), abs: 1.5, report: true },
        { k: 'fl', label: 'Lower cut-off frequency', unit: 'Hz', measured: c => fLow(c, 'C3.2'), expected: c => { const q = twoTheory(c), bf = c.p('Q1', 'bf'), rs2 = par(50, c.p('R1', 'r'), c.p('R2', 'r')), ce = 1 / (2 * Math.PI * c.p('CE1', 'c') * par(c.p('RE1', 'r'), (q.rpi + rs2) / (bf + 1))), ce2 = 1 / (2 * Math.PI * c.p('CE2', 'c') * par(c.p('RE2', 'r'), (q.rpi + par(c.p('RC1', 'r'), q.ro)) / (bf + 1))); const f1 = 1 / (2 * Math.PI * c.p('C1', 'c') * (50 + par(c.p('R1', 'r'), c.p('R2', 'r'), q.rpi))), f2 = 1 / (2 * Math.PI * c.p('C2', 'c') * (c.p('RC1', 'r') + q.rin2)), f3 = 1 / (2 * Math.PI * c.p('C3', 'c') * (c.p('RC2', 'r') + c.p('RL', 'r'))); return Math.sqrt(ce * ce + ce2 * ce2 + f1 * f1 + f2 * f2 + f3 * f3) * 1.15; }, tol: 0.35, report: true, note: 'sum of the corner frequencies of the five capacitors' },
        { k: 'bwr', label: 'Upper cut-off of the cascade divided by that of one stage', measured: c => { const s = aux({ model: ceAmp({}), spec: {} }, () => { }, { kind: 'ac', freqs }); return fHigh(c, 'C3.2') / fHigh(s, 'C2.2'); }, max: 0.6 }] }] });

/* ---------------- 3.6 feedback amplifiers ---------------- */
function vsFb(o) { o = Object.assign({ rf: 4700, re1a: 100, cl: 1e-10, rl: 10000, vin: 0.0003, f: 1000 }, o); const b = Builder();
  b.part('PS1', 'psu', { v: 12, ilim: 0.2 }).part('R1', 'res', { r: 56000 }).part('R2', 'res', { r: 12000 }).part('RC1', 'res', { r: 3300 }).part('RE1A', 'res', { r: o.re1a }).part('RE1B', 'res', { r: 1000 - o.re1a }).part('Q1', 'bjt_n', { model: 'BC547' }).part('CE1', 'ecap', { c: 1e-4, vr: 25 })
    .part('R3', 'res', { r: 56000 }).part('R4', 'res', { r: 12000 }).part('RC2', 'res', { r: 3300 }).part('RE2', 'res', { r: 1000 }).part('Q2', 'bjt_n', { model: 'BC547' }).part('CE2', 'ecap', { c: 1e-4, vr: 25 })
    .part('C1', 'cap', { c: 1e-5 }).part('C2', 'cap', { c: 1e-5 }).part('C3', 'cap', { c: 1e-5 }).part('RL', 'res', { r: o.rl }).part('FG1', 'fg', { wave: 'sine', f: o.f, vpp: o.vin * 2, rout: 50 });
  if (o.cl) b.part('CL', 'cap', { c: o.cl }); if (o.rf) b.part('RF', 'res', { r: o.rf }).part('CF', 'cap', { c: 1e-5 });
  b.gnd('PS1.- R2.2 RE1B.2 CE1.- RE2.2 R4.2 CE2.- RL.2 FG1.COM' + (o.cl ? ' CL.2' : '')).net('PS1.+ R1.1 RC1.1 R3.1 RC2.1').net('R1.2 R2.1 C1.2 Q1.B').net('RC1.2 Q1.C C2.1').net('Q1.E RE1A.1' + (o.rf ? ' CF.2' : '')).net('RE1A.2 RE1B.1 CE1.+').net('C2.2 R3.2 R4.1 Q2.B').net('RC2.2 Q2.C C3.1' + (o.rf ? ' RF.1' : '')).net('Q2.E RE2.1 CE2.+').net('FG1.OUT C1.1').net('C3.2 RL.1' + (o.cl ? ' CL.1' : ''));
  if (o.rf) b.net('RF.2 CF.1'); const m = b.model(); m.probes = { ch1: 'C1.1', ch2: 'C3.2' }; return m; }
const fbBeta = c => c.p('RE1A', 'r') / (c.p('RE1A', 'r') + c.p('RF', 'r'));
const noFb = c => aux(c, m => dropParts(m, ['RF', 'CF']), { kind: 'ac', freqs: freqsW });
register({ id: '3.6', lab: 3, no: 6, title: 'Current-series and voltage-series feedback amplifiers', kind: 'circuit',
  aim: 'Study the effect of negative feedback on gain, bandwidth and stability: current-series feedback (an unbypassed emitter resistor) and voltage-series feedback (output voltage fed back to the emitter of the first stage).',
  apparatus: ['BC547 transistors, VCC = 12 V', 'Current-series: single CE stage with RE = 1 kΩ with and without CE', 'Voltage-series: two-stage amplifier with RE1 = 100 Ω + 900 Ω, feedback resistor RF = 4.7 kΩ and 10 µF blocking capacitor', 'Function generator, CRO'],
  theory: ['Negative feedback with gain A and feedback fraction β gives Af = A/(1 + Aβ). If Aβ ≫ 1, Af ≈ 1/β and the gain depends only on the feedback network.', 'Current-series feedback samples the output current and mixes in series: the unbypassed emitter resistor gives Av ≈ −(RC ∥ RL)/(RE + re), higher input resistance and higher output resistance.', 'Voltage-series feedback samples the output voltage and mixes in series: with RF from the output to the emitter of the first stage, β = RE1/(RE1 + RF) and Af ≈ 1 + RF/RE1, input resistance rises and output resistance falls by (1 + Aβ).', 'Feedback trades gain for bandwidth: the cut-off frequencies move outwards by about (1 + Aβ) and distortion falls by the same factor.'],
  procedure: ['Current-series: measure the gain of the CE stage with CE connected, then without CE; compare with calculation.', 'Voltage-series: first open RF and measure the gain of the two-stage amplifier A.', 'Connect RF and measure the gain with feedback Af. Compare with A/(1 + Aβ) and with 1 + RF/RE1.', 'Plot both frequency responses and compare the bandwidths.'],
  viva: [['What type of feedback does an unbypassed RE give?', 'Current-series negative feedback.'], ['How does voltage-series feedback change the input and output resistance?', 'It raises the input resistance and lowers the output resistance by (1 + Aβ).'], ['What is the price of the improvements?', 'Reduced gain.']],
  table: [{ k: 'case', label: 'Case' }, { k: 'vi', label: 'Vi', unit: 'V pp' }, { k: 'vo', label: 'Vo', unit: 'V pp' }, { k: 'av', label: 'Gain' }],
  stages: [
    { id: 'cs', label: 'Current-series feedback', build: () => ceAmp({ vin: 0.05, ce: 0, cl: 0 }), spec: { kind: 'ac', freqs: freqsW },
      charts: [Object.assign(bodeChart('C2.2', 'RE unbypassed'), { series: c => { const s = aux(c, m => { }, { kind: 'ac', freqs: freqsW }), w = aux({ model: ceAmp({ cl: 0 }), spec: {} }, () => { }, { kind: 'ac', freqs: freqsW }), a = s.bode('FG1.OUT', 'C2.2'), b = w.bode('FG1.OUT', 'C2.2'); return [{ name: 'With feedback (CE removed)', x: Array.from(a.f), y: a.g }, { name: 'Without feedback (CE fitted)', x: Array.from(b.f), y: b.g }]; } })],
      results: [{ k: 'av', label: 'Mid-band gain with feedback', unit: 'dB', measured: c => midG(c, 'C2.2'), expected: c => ceTheory(c).avdb, abs: 0.8, report: true },
        { k: 'drop', label: 'Gain reduction compared with the bypassed amplifier', unit: 'dB', measured: c => { const w = aux({ model: ceAmp({ cl: 0 }), spec: {} }, () => { }, { kind: 'ac', freqs: freqsW }); return midG(w, 'C2.2') - midG(c, 'C2.2'); }, expected: c => { const w = aux({ model: ceAmp({ cl: 0 }), spec: {} }, () => { }, { kind: 'ac', freqs: freqsW }); return midG(w, 'C2.2') - ceTheory(c).avdb; }, abs: 1.0, report: true },
        { k: 'bw', label: 'Upper cut-off with feedback divided by that without', measured: c => { const w = aux({ model: ceAmp({ cl: 0 }), spec: {} }, () => { }, { kind: 'ac', freqs: freqsW }); return fHigh(c, 'C2.2') / fHigh(w, 'C2.2'); }, min: 1.2, note: 'the output pole RC ∥ RL with the transistor capacitances is not changed by emitter feedback, so the gain in bandwidth is modest here' }] },
    { id: 'vs', label: 'Voltage-series feedback', build: () => vsFb({}), spec: { kind: 'ac', freqs: freqsW },
      charts: [Object.assign(bodeChart('C3.2', 'With feedback'), { series: c => { const a = c.bode('FG1.OUT', 'C3.2'), n = noFb(c).bode('FG1.OUT', 'C3.2'); return [{ name: 'With feedback', x: Array.from(a.f), y: a.g }, { name: 'Without feedback (RF removed)', x: Array.from(n.f), y: n.g }]; } })],
      results: [{ k: 'a', label: 'Gain without feedback A (RF removed)', unit: 'dB', measured: c => midG(noFb(c), 'C3.2'), expected: c => dB(twoTheoryFb(c)), abs: 4, report: true, note: 'calculated with the first-stage emitter resistor RE1A unbypassed' },
        { k: 'af', label: 'Gain with feedback Af', unit: 'dB', measured: c => midG(c, 'C3.2'), expected: c => { const A = Math.pow(10, midG(noFb(c), 'C3.2') / 20), be = fbBeta(c); return dB(A / (1 + A * be)); }, abs: 0.6, report: true },
        { k: 'ideal', label: 'Closed-loop gain compared with 1 + RF/RE1A', unit: 'dB', measured: c => midG(c, 'C3.2'), expected: c => dB(1 + c.p('RF', 'r') / c.p('RE1A', 'r')), abs: 1.2 },
        { k: 'bw', label: 'Upper cut-off with feedback divided by that without', measured: c => fHigh(c, 'C3.2') / fHigh(noFb(c), 'C3.2'), min: 5 }] }] });
/* approximate open-loop gain of the voltage-series amplifier from the transistor parameters */
function twoTheoryFb(c) { const bf = c.p('Q1', 'bf'), m = NPN[c.p('Q1', 'model')], q = bjtBias(m, c.p('PS1', 'v'), c.p('R1', 'r'), c.p('R2', 'r'), c.p('RC1', 'r'), c.p('RE1A', 'r') + c.p('RE1B', 'r'), bf), rl = c.p('RL', 'r'), re1 = c.p('RE1A', 'r'), ree = 1 / q.gm, rin2 = par(c.p('R3', 'r'), c.p('R4', 'r'), q.rpi);
  const a1 = par(c.p('RC1', 'r'), rin2) / (re1 + ree + par(50, c.p('R1', 'r'), c.p('R2', 'r')) / (bf + 1)), a2 = q.gm * par(c.p('RC2', 'r'), rl, q.ro); return a1 * a2 * 0.9; }

/* ---------------- 3.7 RC phase-shift oscillator ---------------- */
function phaseOsc(o) { o = Object.assign({ r: 10000, c: 1e-8, rc: 2200, r3: 7000 }, o); const b = Builder();
  b.part('PS1', 'psu', { v: 12, ilim: 0.2 }).part('R1', 'res', { r: 56000 }).part('R2', 'res', { r: 12000 }).part('RC', 'res', { r: o.rc }).part('RE', 'res', { r: 1000 }).part('CE', 'ecap', { c: 1e-4, vr: 25 }).part('Q1', 'bjt_n', { model: 'BC547' })
    .part('CA', 'cap', { c: o.c }).part('CB', 'cap', { c: o.c }).part('CC', 'cap', { c: o.c }).part('RA', 'res', { r: o.r }).part('RB', 'res', { r: o.r }).part('R3', 'res', { r: o.r3 }).part('CO', 'cap', { c: 1e-6 }).part('RL', 'res', { r: 47000 });
  b.gnd('PS1.- R2.2 RE.2 CE.- RA.2 RB.2 RL.2').net('PS1.+ R1.1 RC.1').net('R1.2 R2.1 R3.2 Q1.B').net('RC.2 Q1.C CA.1 CO.1').net('CA.2 RA.1 CB.1').net('CB.2 RB.1 CC.1').net('CC.2 R3.1').net('Q1.E RE.1 CE.+').net('CO.2 RL.1');
  const m = b.model(); m.probes = { ch1: 'Q1.C', ch2: 'CO.2' }; return m; }
const oscSpec = { kind: 'tran', tstop: 0.15, dtmax: 5e-5, uic: true, wstart: 0.7 };
register({ id: '3.7', lab: 3, no: 7, title: 'RC phase-shift oscillator', kind: 'circuit',
  aim: 'Build a transistor RC phase-shift oscillator, measure its frequency and amplitude, and verify f = 1/[2πRC√(6 + 4RC/R)].',
  apparatus: ['Transistor BC547, VCC = 12 V', 'Three-section RC network: R = 10 kΩ (last section 7 kΩ + the 2.8 kΩ input resistance of the stage), C = 10 nF', 'RC = 2.2 kΩ, RE = 1 kΩ with CE = 100 µF', 'CRO, frequency counter'],
  theory: ['A CE stage inverts (180°). A three-section RC ladder adds a further 180° at one frequency, f = 1/[2πRC√(6 + 4RC/R)] where RC is the collector resistor. At this frequency the ladder attenuates by 29 − 4(RC/R)… so the amplifier needs |Av| > 29 + 23 RC/R + 4 R/RC.', 'The oscillation starts from supply switch-on noise and grows until the transistor non-linearity reduces the gain to the value that makes the loop gain exactly one.', 'The output is a nearly sinusoidal wave of a few volts peak to peak.'],
  procedure: ['Build the circuit and switch on the supply.', 'Observe the collector waveform on the CRO and measure its frequency and peak-to-peak amplitude.', 'Change C to 20 nF and measure the frequency again.', 'Compare with the formula.'],
  viva: [['Why must the amplifier gain exceed 29?', 'The three-section RC ladder attenuates the signal by at least 29 at the frequency of 180° phase shift.'], ['What fixes the amplitude of oscillation?', 'The non-linearity of the transistor: the gain falls until the loop gain is unity.'], ['How would you change the frequency?', 'Change R or C in all three sections together.']],
  table: [{ k: 'case', label: 'Case' }, { k: 'f', label: 'Frequency', unit: 'Hz' }, { k: 'vpp', label: 'Amplitude', unit: 'V pp' }],
  stages: [{ id: 'osc', label: 'Oscillation', build: () => phaseOsc({}), spec: oscSpec, charts: [wavesChart('w', 'Collector and output waveforms', ['Q1.C', 'CO.2'], ['Collector', 'Output'])],
    results: [{ k: 'f', label: 'Oscillation frequency', unit: 'Hz', measured: c => c.stat('Q1.C').f, expected: c => { const r = c.p('RA', 'r'), cc = c.p('CA', 'c'); return 1 / (2 * Math.PI * r * cc * Math.sqrt(6 + 4 * c.p('RC', 'r') / r)); }, tol: 0.05, report: true },
      { k: 'vpp', label: 'Collector amplitude', unit: 'V', measured: c => c.stat('Q1.C').pp, min: 1.5, report: true },
      { k: 'f2', label: 'Frequency with C doubled (20 nF)', unit: 'Hz', measured: c => aux(c, m => ['CA', 'CB', 'CC'].forEach(i => setP(m, i, 'c', 2e-8))).stat('Q1.C').f, expected: c => 0.5 * 1 / (2 * Math.PI * c.p('RA', 'r') * c.p('CA', 'c') * Math.sqrt(6 + 4 * c.p('RC', 'r') / c.p('RA', 'r'))), tol: 0.06, report: true }] }] });

/* ---------------- 3.8 Hartley and Colpitts oscillators ---------------- */
function lcOsc(kind, o) { o = Object.assign({ l: 5e-4, c: 1e-8, re: 220, lc: 1e-3, ca: 1e-8, cc: 1e-8 }, o); const b = Builder();
  b.part('PS1', 'psu', { v: 12, ilim: 0.2 }).part('R1', 'res', { r: 56000 }).part('R2', 'res', { r: 12000 }).part('RE', 'res', { r: o.re }).part('Q1', 'bjt_n', { model: 'BC547' }).part('RFC', 'ind', { l: 0.01 }).part('CB', 'cap', { c: 1e-7 }).part('CBB', 'cap', { c: 1e-7 });
  if (kind === 'hartley') { b.part('L1', 'ind', { l: o.l }).part('L2', 'ind', { l: o.l }).part('C1', 'cap', { c: o.c });
    b.gnd('PS1.- R2.2 RE.2 L1.2 L2.1').net('PS1.+ R1.1 RFC.1').net('RFC.2 Q1.C CB.1').net('CB.2 L1.1 C1.1').net('L2.2 C1.2 CBB.1').net('CBB.2 R1.2 R2.1 Q1.B').net('Q1.E RE.1'); const m = b.model(); m.probes = { ch1: 'Q1.C', ch2: 'L2.2' }; return m; }
  b.part('L1', 'ind', { l: o.lc }).part('CA', 'cap', { c: o.ca }).part('CC', 'cap', { c: o.cc });
  b.gnd('PS1.- R2.2 RE.2 CA.2 CC.2').net('PS1.+ R1.1 RFC.1').net('RFC.2 Q1.C CB.1').net('CB.2 L1.1 CA.1').net('L1.2 CC.1 CBB.1').net('CBB.2 R1.2 R2.1 Q1.B').net('Q1.E RE.1'); const m = b.model(); m.probes = { ch1: 'Q1.C', ch2: 'CC.1' }; return m; }
const lcSpec = { kind: 'tran', tstop: 0.004, dtmax: 2e-7, uic: true, wstart: 0.75 };
const fHart = (l1, l2, c) => 1 / (2 * Math.PI * Math.sqrt((l1 + l2) * c)), fColp = (l, a, cc) => 1 / (2 * Math.PI * Math.sqrt(l * a * cc / (a + cc)));
register({ id: '3.8', lab: 3, no: 8, title: 'Hartley and Colpitts oscillators', kind: 'circuit',
  aim: 'Build Hartley and Colpitts LC oscillators with a BC547, measure their frequencies, and compare with f = 1/(2π√(LeqCeq)).',
  apparatus: ['Transistor BC547, VCC = 12 V', 'Hartley: L1 = L2 = 0.5 mH, C = 10 nF', 'Colpitts: L = 1 mH, C1 = C2 = 10 nF', 'Collector choke 10 mH, coupling capacitors 100 nF, RE = 220 Ω', 'CRO, frequency counter'],
  theory: ['An LC oscillator is a CE amplifier whose collector tank feeds back a fraction of its voltage to the base with a 180° phase shift (the tank tap provides the inversion).', 'Hartley: two inductors and one capacitor, f = 1/(2π√((L1 + L2)C)), feedback ratio L2/L1 (here taken equal). Colpitts: one inductor and two capacitors, f = 1/(2π√(L·C1C2/(C1 + C2))), feedback ratio C1/C2.', 'The gain condition is hfe > L1/L2 (Hartley) or C2/C1 (Colpitts). The unbypassed emitter resistor limits the amplitude and keeps the waveform clean.'],
  procedure: ['Build the Hartley circuit and observe the output on the CRO. Measure its frequency.', 'Change C to 20 nF and measure again.', 'Build the Colpitts circuit and measure its frequency; then change both capacitors to 20 nF.', 'Compare all four frequencies with calculation.'],
  viva: [['What is the feedback network of a Hartley oscillator?', 'A tapped inductor (two inductors) in parallel with a capacitor.'], ['Which oscillator is better at high frequency and why?', 'The Colpitts: capacitive dividers are easier to implement than tapped coils and the stray capacitances are absorbed in C1 and C2.'], ['What is the function of the RF choke?', 'It supplies DC to the collector while blocking the signal from the supply.']],
  table: [{ k: 'osc', label: 'Oscillator' }, { k: 'c', label: 'C', unit: 'F' }, { k: 'f', label: 'f', unit: 'Hz' }],
  stages: [
    { id: 'hartley', label: 'Hartley oscillator', build: () => lcOsc('hartley'), spec: lcSpec, charts: [wavesChart('w', 'Hartley oscillator waveforms', ['Q1.C', 'L2.2'], ['Collector', 'Base-side tank'])],
      results: [{ k: 'f', label: 'Frequency (C = 10 nF)', unit: 'Hz', measured: c => c.stat('L2.2').f, expected: c => fHart(c.p('L1', 'l'), c.p('L2', 'l'), c.p('C1', 'c')), tol: 0.04, report: true },
        { k: 'f2', label: 'Frequency with C = 20 nF', unit: 'Hz', measured: c => aux(c, m => setP(m, 'C1', 'c', 2e-8)).stat('L2.2').f, expected: c => fHart(c.p('L1', 'l'), c.p('L2', 'l'), 2e-8), tol: 0.05, report: true },
        { k: 'vpp', label: 'Amplitude at the tank', unit: 'V', measured: c => c.stat('L2.2').pp, min: 2 }] },
    { id: 'colpitts', label: 'Colpitts oscillator', build: () => lcOsc('colpitts'), spec: lcSpec, charts: [wavesChart('w', 'Colpitts oscillator waveforms', ['Q1.C', 'CC.1'], ['Collector', 'Base-side tank'])],
      results: [{ k: 'f', label: 'Frequency (C1 = C2 = 10 nF)', unit: 'Hz', measured: c => c.stat('CC.1').f, expected: c => fColp(c.p('L1', 'l'), c.p('CA', 'c'), c.p('CC', 'c')), tol: 0.03, report: true },
        { k: 'f2', label: 'Frequency with C1 = C2 = 20 nF', unit: 'Hz', measured: c => aux(c, m => { setP(m, 'CA', 'c', 2e-8); setP(m, 'CC', 'c', 2e-8); }).stat('CC.1').f, expected: c => fColp(c.p('L1', 'l'), 2e-8, 2e-8), tol: 0.04, report: true },
        { k: 'vpp', label: 'Amplitude at the tank', unit: 'V', measured: c => c.stat('CC.1').pp, min: 2 }] }] });

/* ---------------- 3.9 Class A and Class B power amplifiers ---------------- */
function classA(o) { o = Object.assign({ vin: 0.045, rl: 100 }, o); const b = Builder();
  b.part('PS1', 'psu', { v: 12, ilim: 0.5 }).part('A1', 'ammeter', { range: 0.5 }).part('L1', 'ind', { l: 0.5 }).part('Q1', 'bjt_n', { model: '2N2222' }).part('R1', 'res', { r: 2700 }).part('R2', 'res', { r: 330 }).part('RE', 'res', { r: 10 }).part('CE', 'ecap', { c: 1e-3, vr: 25 }).part('C1', 'cap', { c: 1e-5 }).part('C2', 'cap', { c: 1e-4 }).part('RL', 'res', { r: o.rl }).part('FG1', 'fg', { wave: 'sine', f: 1000, vpp: o.vin * 2, rout: 50 });
  b.gnd('PS1.- R2.2 RE.2 CE.- RL.2 FG1.COM').net('PS1.+ A1.+').net('A1.- L1.1 R1.1').net('L1.2 Q1.C C2.1').net('R1.2 R2.1 C1.2 Q1.B').net('Q1.E RE.1 CE.+').net('FG1.OUT C1.1').net('C2.2 RL.1'); const m = b.model(); m.probes = { ch1: 'C1.1', ch2: 'RL.1' }; return m; }
function classB(o) { o = Object.assign({ vin: 8, rl: 100, bias: 0 }, o); const b = Builder();
  b.part('PS1', 'psu', { v: 9, ilim: 0.5 }).part('PS2', 'psu', { v: 9, ilim: 0.5 }).part('A1', 'ammeter', { range: 0.5 }).part('A2', 'ammeter', { range: 0.5 }).part('Q1', 'bjt_n', { model: '2N2222' }).part('Q2', 'bjt_p', { model: '2N2907' }).part('RL', 'res', { r: o.rl }).part('FG1', 'fg', { wave: 'sine', f: 1000, vpp: o.vin * 2, rout: 50 });
  if (o.bias) b.part('D1', 'dio', { model: '1N4148' }).part('D2', 'dio', { model: '1N4148' }).part('RB1', 'res', { r: o.bias }).part('RB2', 'res', { r: o.bias });
  b.gnd('PS1.- PS2.+ RL.2 FG1.COM').net('PS1.+ A1.+').net('PS2.- A2.-').net('A1.- Q1.C').net('A2.+ Q2.C').net('Q1.E Q2.E RL.1');
  if (o.bias) b.net('PS1.+ RB1.1').net('RB1.2 Q1.B D1.A').net('D1.K D2.A').net('D2.K Q2.B RB2.2').net('RB2.1 PS2.-').part('CIN', 'cap', { c: 1e-5 }).net('FG1.OUT CIN.1').net('CIN.2 D1.K'); else b.net('FG1.OUT Q1.B Q2.B');
  const m = b.model(); m.probes = { ch1: 'FG1.OUT', ch2: 'RL.1' }; return m; }
const powSpec = { kind: 'tran', tstop: 0.04, dtmax: 1e-5, wstart: 0.5 };
register({ id: '3.9', lab: 3, no: 9, title: 'Class A and Class B power amplifiers: output power and efficiency', kind: 'circuit',
  aim: 'Measure the output power, supply power and efficiency of a series-fed Class A amplifier and a Class B push-pull amplifier, and compare with η = Pout/Pdc and η(B) = (π/4)(Vm/VCC).',
  apparatus: ['Class A: 2N2222, VCC = 12 V, 0.5 H choke, RL = 100 Ω, Icq ≈ 55 mA', 'Class B: 2N2222 / 2N2907 complementary pair, ±9 V supplies, RL = 100 Ω', 'Function generator, CRO, DC milliammeters, AC voltmeter'],
  theory: ['Class A: the transistor conducts for the full cycle. The supply current is constant (Icq), so Pdc = VCC·Icq. With a choke-fed collector and capacitively coupled load the output Pout = Vm²/(2RL) and the efficiency can approach 25 % (at most 50 % with ideal bias).', 'Class B push-pull: each transistor conducts for half a cycle. The average supply current is 2Vm/(πRL) from each supply so Pdc = 2·VCC·(2Vm/πRL)/2 = 2VCC·Vm/(πRL)…, giving η = (π/4)·(Vm/VCC), maximum 78.5 % when Vm = VCC.', 'Efficiency in Class A is independent of the signal only at the maximum swing; in Class A the supply power is the same with no signal, in Class B it is proportional to the signal.'],
  procedure: ['Class A: set the bias, apply 1 kHz and raise the input until the output is just undistorted. Read the DC supply current and the AC output voltage across RL.', 'Calculate Pout = Vrms²/RL, Pdc = VCC·Idc and η.', 'Class B: remove the bias, apply 1 kHz and set the output to about 7 V peak. Read both supply currents and the output voltage.', 'Calculate Pdc = VCC(I1 + I2), Pout and η and compare with (π/4)(Vm/VCC).'],
  viva: [['Why is the efficiency of a Class A amplifier so low?', 'The transistor draws full bias current even with no signal; the supply power is almost constant while the output is small.'], ['What is the main disadvantage of Class B?', 'Crossover distortion where the transistors both are off for |vin| < 0.6 V.'], ['Why can Class B use two supplies and no coupling capacitor?', 'The load is connected directly to the emitters, which sit at zero DC.']],
  table: [{ k: 'cls', label: 'Class' }, { k: 'vo', label: 'Vo(rms)', unit: 'V' }, { k: 'idc', label: 'Idc', unit: 'A' }, { k: 'pout', label: 'Pout', unit: 'W' }, { k: 'pdc', label: 'Pdc', unit: 'W' }, { k: 'eta', label: 'η', unit: '%' }],
  stages: [
    { id: 'a', label: 'Class A', build: () => classA({}), spec: powSpec, charts: [wavesChart('w', 'Class A: input and output', ['C1.1', 'RL.1'], ['Input (at base)', 'Load voltage'])],
      results: [{ k: 'idc', label: 'DC supply current (bias + divider)', unit: 'A', measured: c => c.m('A1'), expected: c => { const q = bjtBias(PARTS.NPN['2N2222'], 12, 2700, 330, 0, 10, c.p('Q1', 'bf')); return q.ic * (1 + 1 / c.p('Q1', 'bf')) + 12 / 3030; }, tol: 0.08, report: true },
        { k: 'pout', label: 'Output power Vrms²/RL', unit: 'W', measured: c => c.stat('RL.1').acrms ** 2 / c.p('RL', 'r'), expected: c => ((c.stat('RL.1').pp / 2) ** 2) / (2 * c.p('RL', 'r')), tol: 0.06, report: true },
        { k: 'eta', label: 'Efficiency Pout/(VCC·Idc)', unit: '', measured: c => c.stat('RL.1').acrms ** 2 / c.p('RL', 'r') / (12 * c.m('A1')), expected: c => ((c.stat('RL.1').pp / 2) ** 2) / (2 * c.p('RL', 'r')) / (12 * c.m('A1')), tol: 0.06, report: true },
        { k: 'lim', label: 'Efficiency below the Class A limit of 25 %', measured: c => c.stat('RL.1').acrms ** 2 / c.p('RL', 'r') / (12 * c.m('A1')), max: 0.25 }] },
    { id: 'b', label: 'Class B push-pull', build: () => classB({}), spec: powSpec, charts: [wavesChart('w', 'Class B: input and output', ['FG1.OUT', 'RL.1'], ['Input', 'Load voltage'])],
      results: [{ k: 'idc', label: 'Total supply current I1 + I2', unit: 'A', measured: c => c.m('A1') + c.m('A2'), expected: c => 2 * (c.stat('RL.1').pp / 2) / (Math.PI * c.p('RL', 'r')), tol: 0.1, report: true },
        { k: 'pout', label: 'Output power Vrms²/RL', unit: 'W', measured: c => c.stat('RL.1').acrms ** 2 / c.p('RL', 'r'), expected: c => ((c.stat('RL.1').pp / 2) ** 2) / (2 * c.p('RL', 'r')), tol: 0.08, report: true },
        { k: 'eta', label: 'Efficiency Pout/Pdc', unit: '', measured: c => c.stat('RL.1').acrms ** 2 / c.p('RL', 'r') / (9 * (c.m('A1') + c.m('A2'))), expected: c => Math.PI / 4 * (c.stat('RL.1').pp / 2) / 9, tol: 0.06, report: true }] }] });

/* ---------------- 3.10 RC wave-shaping ---------------- */
const rcSq = (hp, r, cap) => { const b = Builder(); b.part('FG1', 'fg', { wave: 'square', f: 1000, vpp: 5, off: 0, duty: 50, rout: 0.01 });
  if (hp) { b.part('C1', 'cap', { c: cap }).part('R1', 'res', { r }); b.gnd('FG1.COM R1.2').net('FG1.OUT C1.1').net('C1.2 R1.1'); } else { b.part('R1', 'res', { r }).part('C1', 'cap', { c: cap }); b.gnd('FG1.COM C1.2').net('FG1.OUT R1.1').net('R1.2 C1.1'); }
  const m = b.model(); m.probes = { ch1: 'FG1.OUT', ch2: hp ? 'C1.2' : 'C1.1' }; return m; };
const rcAc = () => { const b = Builder(); b.part('FG1', 'fg', { wave: 'sine', f: 1000, vpp: 2, rout: 0.01 }).part('C1', 'cap', { c: 1e-7 }).part('R1', 'res', { r: 1000 }).part('R2', 'res', { r: 1000 }).part('C2', 'cap', { c: 1e-7 });
  b.gnd('FG1.COM R1.2 C2.2').net('FG1.OUT C1.1 R2.1').net('C1.2 R1.1').net('R2.2 C2.1'); const m = b.model(); m.probes = { ch1: 'FG1.OUT', ch2: 'C1.2' }; return m; };
const phAt = (b, f) => V.M.interp(b.f.map(Math.log10), b.ph, Math.log10(f));
register({ id: '3.10', lab: 3, no: 10, title: 'RC high-pass and low-pass wave-shaping circuits', kind: 'circuit',
  aim: 'Study the response of RC high-pass and low-pass circuits to square and sine inputs: tilt with a long time constant, rise time with a short one, and the cut-off frequency fc = 1/(2πRC).',
  apparatus: ['Function generator (5 V peak-to-peak square wave, 1 kHz; sine 2 V peak to peak)', 'High-pass: C = 1 µF, R = 10 kΩ (τ = 10 ms)', 'Low-pass: R = 1 kΩ, C = 20 nF (τ = 20 µs)', 'R = 1 kΩ with C = 100 nF for the frequency response', 'CRO'],
  theory: ['High-pass with RC ≫ T (a coupling circuit): the output reproduces the square wave with a small tilt; the fall in each half cycle is e^(−T/2RC) of its initial value.', 'Low-pass with RC ≪ T: the output edges are exponential with rise time (10 % to 90 %) tr = 2.2RC = 0.35/f2, where f2 = 1/(2πRC) is the upper 3 dB frequency.', 'For sine inputs both circuits have a 3 dB point at fc = 1/(2πRC) where the phase is +45° (high-pass) or −45° (low-pass).'],
  procedure: ['Wire the high-pass circuit and measure the tilt of the output over one half cycle.', 'Wire the low-pass circuit and measure the rise time from 10 % to 90 % of the final value.', 'Apply the sine and vary the frequency; find fc and the phase at fc for both circuits.'],
  viva: [['What determines whether an RC circuit passes a square wave without distortion?', 'High-pass: RC much larger than the period. Low-pass: RC much smaller than the period.'], ['What is the relation between rise time and bandwidth?', 'tr = 0.35/f2.'], ['Give a use of the high-pass RC circuit.', 'Coupling between amplifier stages, or differentiation.']],
  table: [{ k: 'ckt', label: 'Circuit' }, { k: 'x', label: 'Measurement' }, { k: 'v', label: 'Value' }],
  stages: [
    { id: 'hp', label: 'High-pass, long time constant', build: () => rcSq(true, 10000, 1e-6), spec: { kind: 'tran', tstop: 0.02, dtmax: 5e-6, wstart: 0.5 }, charts: [wavesChart('w', 'High-pass with RC ≫ T', ['FG1.OUT', 'C1.2'], ['Input', 'Output'])],
      results: [{ k: 'tilt', label: 'Output at the end of the half cycle divided by output just after the edge', measured: c => { const w = c.wave('C1.2'), t0 = c.data.win[0]; let k = -1, pk = -1e9; for (let i = 0; i < w.t.length; i++) if (w.t[i] >= t0 && w.t[i] < t0 + 1.5e-3 && w.y[i] > pk) { pk = w.y[i]; k = i; } const te = w.t[k] + 0.48e-3; return V.M.interp(w.t, w.y, te) / pk; }, expected: c => Math.exp(-0.48e-3 / (c.p('R1', 'r') * c.p('C1', 'c'))), abs: 0.01, report: true }] },
    { id: 'lp', label: 'Low-pass, short time constant', build: () => rcSq(false, 1000, 2e-8), spec: { kind: 'tran', tstop: 0.01, dtmax: 5e-7, wstart: 0.5 }, charts: [wavesChart('w', 'Low-pass with RC ≪ T', ['FG1.OUT', 'C1.1'], ['Input', 'Output'])],
      results: [{ k: 'tr', label: 'Rise time (10 % to 90 %)', unit: 's', measured: c => { const w = c.wave('C1.1'), s = c.stat('C1.1'), lo = s.lo + 0.1 * s.pp, hi = s.lo + 0.9 * s.pp, t0 = c.data.win[0], a = V.M.crossings(w.t, w.y, lo, true).find(t => t > t0), b = V.M.crossings(w.t, w.y, hi, true).find(t => t > a); return b - a; }, expected: c => 2.2 * c.p('R1', 'r') * c.p('C1', 'c'), tol: 0.06, report: true },
        { k: 'f2', label: 'Bandwidth from the rise time, 0.35/tr', unit: 'Hz', measured: c => { const w = c.wave('C1.1'), s = c.stat('C1.1'), lo = s.lo + 0.1 * s.pp, hi = s.lo + 0.9 * s.pp, t0 = c.data.win[0], a = V.M.crossings(w.t, w.y, lo, true).find(t => t > t0), b = V.M.crossings(w.t, w.y, hi, true).find(t => t > a); return 0.35 / (b - a); }, expected: c => 1 / (2 * Math.PI * c.p('R1', 'r') * c.p('C1', 'c')), tol: 0.08, report: true }] },
    { id: 'ac', label: 'Cut-off frequency and phase', build: rcAc, spec: { kind: 'ac', freqs: V.logspace(10, 1e6, 40) }, charts: [{ id: 'bode', title: 'High-pass and low-pass frequency response', x: 'Frequency (Hz)', y: 'Gain (dB)', logx: true, series: c => { const h = c.bode('FG1.OUT', 'C1.2'), l = c.bode('FG1.OUT', 'C2.1'); return [{ name: 'High-pass', x: Array.from(h.f), y: h.g }, { name: 'Low-pass', x: Array.from(l.f), y: l.g }]; } }],
      results: [{ k: 'fhp', label: 'High-pass 3 dB frequency', unit: 'Hz', measured: c => { const b = c.bode('FG1.OUT', 'C1.2'); return B.f3(b, 0, 'low'); }, expected: c => 1 / (2 * Math.PI * c.p('R1', 'r') * c.p('C1', 'c')), tol: 0.03, report: true },
        { k: 'flp', label: 'Low-pass 3 dB frequency', unit: 'Hz', measured: c => { const b = c.bode('FG1.OUT', 'C2.1'); return B.f3(b, 0, 'high'); }, expected: c => 1 / (2 * Math.PI * c.p('R2', 'r') * c.p('C2', 'c')), tol: 0.03, report: true },
        { k: 'phhp', label: 'High-pass phase at fc', unit: '°', measured: c => phAt(c.bode('FG1.OUT', 'C1.2'), 1591.5), expected: () => 45, abs: 2, report: true },
        { k: 'phlp', label: 'Low-pass phase at fc', unit: '°', measured: c => phAt(c.bode('FG1.OUT', 'C2.1'), 1591.5), expected: () => -45, abs: 2, report: true }] }] });

/* ---------------- 3.11 clippers ---------------- */
const clipCkt = (kind) => { const b = Builder(); b.part('FG1', 'fg', { wave: 'sine', f: 1000, vpp: 10, off: 0, rout: 0.01 }).part('R1', 'res', { r: 1000 });
  b.net('FG1.OUT R1.1'); b.gnd('FG1.COM');
  if (kind === 'pos') { b.part('D1', 'dio', { model: '1N4148' }).net('R1.2 D1.A').gnd('D1.K'); }
  if (kind === 'neg') { b.part('D1', 'dio', { model: '1N4148' }).net('R1.2 D1.K').gnd('D1.A'); }
  if (kind === 'bias') { b.part('D1', 'dio', { model: '1N4148' }).part('PS1', 'psu', { v: 2, ilim: 0.1 }).net('R1.2 D1.A').net('D1.K PS1.+').gnd('PS1.-'); }
  if (kind === 'both') { b.part('DZ1', 'zener', { vz: 3.3 }).part('DZ2', 'zener', { vz: 3.3 }).net('R1.2 DZ1.K').net('DZ1.A DZ2.A').gnd('DZ2.K'); }
  b.part('RL', 'res', { r: 100000 }).net('R1.2 RL.1').gnd('RL.2'); const m = b.model(); m.probes = { ch1: 'FG1.OUT', ch2: 'R1.2' }; return m; };
const clipSpec = { kind: 'tran', tstop: 0.01, dtmax: 5e-6, wstart: 0.5 };
const clipVd = (c, extra) => { const hi = 5; let vd = 0.6; for (let k = 0; k < 6; k++) vd = vdAt('1N4148', Math.max((hi - vd - (extra || 0)) / 1000, 1e-5)); return vd; };
register({ id: '3.11', lab: 3, no: 11, title: 'Diode clippers', kind: 'circuit',
  aim: 'Observe the output of positive, negative, biased and two-level (Zener) clipping circuits for a 10 V peak-to-peak sine wave and measure the clipping levels.',
  apparatus: ['Function generator (10 V peak to peak, 1 kHz)', '1N4148 diode, 3.3 V Zener diodes, DC supply for biasing', 'R = 1 kΩ series resistor, load 100 kΩ', 'CRO'],
  theory: ['A shunt diode clipper conducts when the diode is forward biased, holding the output at VD (about 0.65 V) plus any bias voltage. The series resistor limits the diode current.', 'A positive clipper has the diode anode at the output; a negative clipper has the diode reversed. A bias source VR in series with the diode moves the clipping level to VR + VD.', 'Two back-to-back Zener diodes limit the output to ±(VZ + VD).'],
  procedure: ['Apply the 10 V peak-to-peak sine wave and observe input and output for each circuit.', 'Measure the positive and negative peak voltages of the output for each circuit.', 'Compare with the calculated clipping levels.'],
  viva: [['Why is a series resistor needed?', 'To limit the current through the diode (and to drop the excess input voltage).'], ['How do you clip at +3 V?', 'Place a +3 V bias in series with the diode: the output is limited to 3 V + VD.'], ['Name a use of a clipper.', 'Protection of an input against overvoltage; waveform shaping; removing noise peaks.']],
  table: [{ k: 'ckt', label: 'Circuit' }, { k: 'vpos', label: 'Positive peak', unit: 'V' }, { k: 'vneg', label: 'Negative peak', unit: 'V' }],
  stages: [
    { id: 'pos', label: 'Positive clipper', build: () => clipCkt('pos'), spec: clipSpec, charts: [wavesChart('w', 'Positive clipper', ['FG1.OUT', 'R1.2'], ['Input', 'Output'])],
      results: [{ k: 'hi', label: 'Positive clipping level', unit: 'V', measured: c => c.stat('R1.2').hi, expected: c => clipVd(c), abs: 0.06, report: true }, { k: 'lo', label: 'Negative peak (unclipped)', unit: 'V', measured: c => c.stat('R1.2').lo, expected: () => -5, abs: 0.08, report: true }] },
    { id: 'neg', label: 'Negative clipper', build: () => clipCkt('neg'), spec: clipSpec, charts: [wavesChart('w', 'Negative clipper', ['FG1.OUT', 'R1.2'], ['Input', 'Output'])],
      results: [{ k: 'lo', label: 'Negative clipping level', unit: 'V', measured: c => c.stat('R1.2').lo, expected: c => -clipVd(c), abs: 0.06, report: true }, { k: 'hi', label: 'Positive peak (unclipped)', unit: 'V', measured: c => c.stat('R1.2').hi, expected: () => 5, abs: 0.08, report: true }] },
    { id: 'bias', label: 'Biased clipper (+2 V)', build: () => clipCkt('bias'), spec: clipSpec, charts: [wavesChart('w', 'Biased positive clipper', ['FG1.OUT', 'R1.2'], ['Input', 'Output'])],
      results: [{ k: 'hi', label: 'Positive clipping level (VR + VD)', unit: 'V', measured: c => c.stat('R1.2').hi, expected: c => 2 + clipVd(c, 2), abs: 0.08, report: true }, { k: 'lo', label: 'Negative peak (unclipped)', unit: 'V', measured: c => c.stat('R1.2').lo, expected: () => -5, abs: 0.08, report: true }] },
    { id: 'both', label: 'Two-level clipper (back-to-back Zeners)', build: () => clipCkt('both'), spec: clipSpec, charts: [wavesChart('w', 'Two-level clipper', ['FG1.OUT', 'R1.2'], ['Input', 'Output'])],
      results: [{ k: 'hi', label: 'Positive limit VZ + VD', unit: 'V', measured: c => c.stat('R1.2').hi, expected: c => c.p('DZ1', 'vz') + 0.7, abs: 0.4, report: true }, { k: 'lo', label: 'Negative limit −(VZ + VD)', unit: 'V', measured: c => c.stat('R1.2').lo, expected: c => -(c.p('DZ1', 'vz') + 0.7), abs: 0.4, report: true }] }] });

/* ---------------- 3.12 clampers ---------------- */
const clampCkt = (kind) => { const b = Builder(); b.part('FG1', 'fg', { wave: kind === 'sq' ? 'square' : 'sine', f: 1000, vpp: 10, off: 0, rout: 0.01 }).part('C1', 'cap', { c: 1e-6 }).part('RL', 'res', { r: 100000 }).part('D1', 'dio', { model: '1N4148' });
  b.net('FG1.OUT C1.1'); b.gnd('FG1.COM RL.2');
  if (kind === 'pos' || kind === 'sq') b.net('C1.2 D1.K RL.1').gnd('D1.A');
  if (kind === 'neg') b.net('C1.2 D1.A RL.1').gnd('D1.K');
  if (kind === 'bias') { b.part('PS1', 'psu', { v: 2, ilim: 0.1 }).net('C1.2 D1.K RL.1').net('D1.A PS1.+').gnd('PS1.-'); }
  const m = b.model(); m.probes = { ch1: 'FG1.OUT', ch2: 'C1.2' }; return m; };
const clampSpec = { kind: 'tran', tstop: 0.03, dtmax: 5e-6, wstart: 0.5 };
register({ id: '3.12', lab: 3, no: 12, title: 'Diode clampers', kind: 'circuit',
  aim: 'Observe positive, negative and biased clamping circuits, measure the DC level added to the waveform and show that the peak-to-peak value is unchanged.',
  apparatus: ['Function generator (10 V peak to peak, 1 kHz sine or square)', 'C = 1 µF, 1N4148 diode, load R = 100 kΩ', 'DC supply for the biased clamper', 'CRO (DC coupled), DMM'],
  theory: ['A clamper adds a DC level to a waveform without changing its shape. The capacitor charges through the diode on the peaks that forward bias it and then holds the charge because RLC ≫ T.', 'Positive clamper (diode cathode at the output): the negative peak is held at −VD and the output swings between −VD and 2Vm − VD. Negative clamper (diode reversed): the positive peak is held at +VD.', 'A bias source in series with the diode moves the clamping level to VR ∓ VD. The peak-to-peak output equals the peak-to-peak input.'],
  procedure: ['Apply the sine wave and observe input and output with the CRO input set to DC.', 'Measure the maximum, minimum and mean output voltage.', 'Repeat for the negative clamper, the biased clamper and a square-wave input.'],
  viva: [['What is the condition on the time constant?', 'RLC must be much larger than the period so that the capacitor voltage hardly changes between peaks.'], ['What is the difference between a clipper and a clamper?', 'A clipper removes part of the waveform; a clamper shifts its DC level and keeps the shape.'], ['Where are clampers used?', 'DC restoration in video circuits, voltage doublers and level shifting.']],
  table: [{ k: 'ckt', label: 'Circuit' }, { k: 'vmax', label: 'Vmax', unit: 'V' }, { k: 'vmin', label: 'Vmin', unit: 'V' }, { k: 'vmean', label: 'Mean', unit: 'V' }],
  stages: [
    { id: 'pos', label: 'Positive clamper', build: () => clampCkt('pos'), spec: clampSpec, charts: [wavesChart('w', 'Positive clamper', ['FG1.OUT', 'C1.2'], ['Input', 'Output'])],
      results: [{ k: 'lo', label: 'Minimum output (−VD)', unit: 'V', measured: c => c.stat('C1.2').lo, expected: () => -0.75, abs: 0.25, report: true }, { k: 'pp', label: 'Peak-to-peak output equals input', unit: 'V', measured: c => c.stat('C1.2').pp, expected: c => c.stat('FG1.OUT').pp, tol: 0.03, report: true }, { k: 'mean', label: 'Mean output ≈ Vm − VD', unit: 'V', measured: c => c.stat('C1.2').mean, expected: () => 4.25, abs: 0.3, report: true }] },
    { id: 'neg', label: 'Negative clamper', build: () => clampCkt('neg'), spec: clampSpec, charts: [wavesChart('w', 'Negative clamper', ['FG1.OUT', 'C1.2'], ['Input', 'Output'])],
      results: [{ k: 'hi', label: 'Maximum output (+VD)', unit: 'V', measured: c => c.stat('C1.2').hi, expected: () => 0.75, abs: 0.25, report: true }, { k: 'pp', label: 'Peak-to-peak output equals input', unit: 'V', measured: c => c.stat('C1.2').pp, expected: c => c.stat('FG1.OUT').pp, tol: 0.03, report: true }, { k: 'mean', label: 'Mean output ≈ −(Vm − VD)', unit: 'V', measured: c => c.stat('C1.2').mean, expected: () => -4.25, abs: 0.3, report: true }] },
    { id: 'bias', label: 'Biased clamper (+2 V)', build: () => clampCkt('bias'), spec: clampSpec, charts: [wavesChart('w', 'Biased positive clamper', ['FG1.OUT', 'C1.2'], ['Input', 'Output'])],
      results: [{ k: 'lo', label: 'Minimum output (VR − VD)', unit: 'V', measured: c => c.stat('C1.2').lo, expected: () => 2 - 0.75, abs: 0.25, report: true }, { k: 'pp', label: 'Peak-to-peak output equals input', unit: 'V', measured: c => c.stat('C1.2').pp, expected: c => c.stat('FG1.OUT').pp, tol: 0.03, report: true }] },
    { id: 'sq', label: 'Square-wave input', build: () => clampCkt('sq'), spec: clampSpec, charts: [wavesChart('w', 'Positive clamper with a square wave', ['FG1.OUT', 'C1.2'], ['Input', 'Output'])],
      results: [{ k: 'lo', label: 'Bottom of the square wave (−VD)', unit: 'V', measured: c => c.stat('C1.2').lo, expected: () => -0.7, abs: 0.25, report: true }, { k: 'hi', label: 'Top of the square wave (Vpp − VD)', unit: 'V', measured: c => c.stat('C1.2').hi, expected: () => 9.3, abs: 0.4, report: true }] }] });

/* ---------------- 3.13 (optional) Wien bridge oscillator ---------------- */
function wienCkt(rf1) { const b = Builder(); b.part('VP', 'psu', { v: 12, ilim: 0.1 }).part('VN', 'psu', { v: 12, ilim: 0.1 }).part('U1', 'opamp', { model: 'LM741', vos: 0.0005 }).part('R1', 'res', { r: 10000 }).part('C1', 'cap', { c: 1e-8 }).part('R2', 'res', { r: 10000 }).part('C2', 'cap', { c: 1e-8 }).part('RG', 'res', { r: 10000 }).part('RF1', 'res', { r: rf1 || 12000 }).part('RF2', 'res', { r: 10000 }).part('D1', 'dio', { model: '1N4148' }).part('D2', 'dio', { model: '1N4148' });
  b.gnd('VP.- VN.+ R2.2 C2.2 RG.2').net('VP.+ U1.V+').net('VN.- U1.V-').net('U1.OUT R1.1 RF1.1').net('R1.2 C1.1').net('C1.2 U1.IN+ R2.1 C2.1').net('RF1.2 RF2.1 D1.A D2.K').net('RF2.2 D1.K D2.A U1.IN- RG.1'); const m = b.model(); m.probes = { ch1: 'U1.OUT', ch2: 'U1.IN+' }; return m; }
const wienSpec = { kind: 'tran', tstop: 0.08, dtmax: 2e-6, uic: true, wstart: 0.75 };
register({ id: '3.13', lab: 3, no: 13, optional: true, title: 'Wien bridge oscillator', kind: 'circuit',
  aim: 'Build an op-amp Wien bridge oscillator with diode amplitude control, measure its frequency and show that oscillation needs a gain of at least three.',
  apparatus: ['Op-amp LM741 with ±12 V supplies', 'R1 = R2 = 10 kΩ, C1 = C2 = 10 nF', 'RG = 10 kΩ, RF1 = 12 kΩ, RF2 = 10 kΩ with two 1N4148 diodes in anti-parallel across RF2', 'CRO'],
  theory: ['The Wien network (series RC to the non-inverting input, parallel RC to ground) has a transfer ratio of 1/3 and zero phase at f = 1/(2πRC). The amplifier must therefore provide a gain of exactly 3: 1 + RF/RG = 3.', 'A gain slightly above 3 makes the oscillation grow; the diodes shunt RF2 as the amplitude rises and reduce the gain to 3, stabilising the amplitude (about 1 V peak).', 'With a gain below 3 the oscillation decays.'],
  procedure: ['Wire the bridge and amplifier. Switch on and observe the output.', 'Measure the frequency and amplitude.', 'Reduce RF1 to 8 kΩ (gain 2.8) and show that the oscillation dies away.', 'Compare the frequency with 1/(2πRC).'],
  viva: [['Why must the amplifier gain be 3?', 'The Wien network attenuates by 3 at its resonant frequency, so the loop gain is unity only for A = 3.'], ['What does the diode network do?', 'It reduces the gain as the amplitude grows, so the amplitude stabilises without clipping.'], ['How is the frequency changed continuously?', 'A ganged potentiometer in place of R1 and R2.']],
  table: [{ k: 'case', label: 'Case' }, { k: 'f', label: 'f', unit: 'Hz' }, { k: 'vpp', label: 'Output', unit: 'V pp' }],
  stages: [{ id: 'osc', label: 'Oscillation', build: () => wienCkt(12000), spec: wienSpec, charts: [wavesChart('w', 'Wien bridge output', ['U1.OUT', 'U1.IN+'], ['Output', 'Non-inverting input'])],
    results: [{ k: 'f', label: 'Oscillation frequency', unit: 'Hz', measured: c => c.stat('U1.OUT').f, expected: c => 1 / (2 * Math.PI * c.p('R1', 'r') * c.p('C1', 'c')), tol: 0.03, report: true },
      { k: 'vpp', label: 'Output amplitude', unit: 'V', measured: c => c.stat('U1.OUT').pp, min: 1, report: true },
      { k: 'dead', label: 'Output amplitude with RF1 = 8 kΩ (gain below 3)', unit: 'V', measured: c => aux(c, m => setP(m, 'RF1', 'r', 8000)).stat('U1.OUT').pp, max: 0.05 }] }] });

/* ---------------- 3.14 (optional) Class B crossover distortion and Class AB bias ---------------- */
const thdOf = (c, pin, f) => { const w = c.wave(pin); return V.M.harm(w.t, w.y, f, c.data.win[0], w.t[w.t.length - 1], 9).thd; };
register({ id: '3.14', lab: 3, no: 14, optional: true, title: 'Class B crossover distortion and Class AB biasing', kind: 'circuit',
  aim: 'Observe crossover distortion in a Class B push-pull stage and remove it by biasing the transistors just on (Class AB) with a pair of diodes.',
  apparatus: ['2N2222 / 2N2907 complementary pair, ±9 V supplies, RL = 100 Ω', 'Two 1N4148 diodes and two 2.2 kΩ bias resistors', 'Function generator (4 V peak to peak, 1 kHz), CRO'],
  theory: ['In an unbiased Class B stage neither transistor conducts while |vin| < VBE ≈ 0.6 V, so the output has a dead zone around zero: crossover distortion. It is most serious at small signals.', 'Two forward-biased diodes between the bases drop about 1.3 V and bias both transistors just into conduction (Class AB). The quiescent current is a few milliamperes and the dead zone disappears.', 'Total harmonic distortion THD = √(V2² + V3² + …)/V1.'],
  procedure: ['Apply a 4 V peak-to-peak 1 kHz sine to the Class B stage and measure the output waveform and its distortion.', 'Add the diode bias network and repeat.', 'Compare the quiescent supply current and the distortion in the two cases.'],
  viva: [['What causes crossover distortion?', 'The base–emitter junctions need about 0.6 V before they conduct.'], ['Why use diodes rather than resistors for bias?', 'The diode drops track the transistor VBE with temperature, keeping the quiescent current stable.'], ['What is the price of Class AB compared with Class B?', 'A small quiescent current, so efficiency is slightly lower.']],
  table: [{ k: 'case', label: 'Case' }, { k: 'idq', label: 'Quiescent current', unit: 'A' }, { k: 'thd', label: 'THD', unit: '%' }],
  stages: [
    { id: 'b', label: 'Class B (no bias)', build: () => classB({ vin: 2 }), spec: powSpec, charts: [wavesChart('w', 'Class B with crossover distortion', ['FG1.OUT', 'RL.1'], ['Input', 'Output'])],
      results: [{ k: 'thd', label: 'Total harmonic distortion', unit: '', measured: c => thdOf(c, 'RL.1', 1000), min: 0.05, report: true }, { k: 'gain', label: 'Output peak divided by input peak', measured: c => c.stat('RL.1').pp / c.stat('FG1.OUT').pp, expected: () => 0.7, abs: 0.2 }] },
    { id: 'ab', label: 'Class AB (diode bias)', build: () => classB({ vin: 2, bias: 2200 }), spec: powSpec, charts: [wavesChart('w', 'Class AB output', ['FG1.OUT', 'RL.1'], ['Input', 'Output'])],
      results: [{ k: 'thd', label: 'Total harmonic distortion', unit: '', measured: c => thdOf(c, 'RL.1', 1000), max: 0.02, report: true }, { k: 'idq', label: 'Supply current with the signal (mean)', unit: 'A', measured: c => c.m('A1'), min: 0.0005, report: true }] }] });

/* ---------------- 3.15 (optional) Differential amplifier ---------------- */
function diffAmp(cm) { const b = Builder(); b.part('PS1', 'psu', { v: 12, ilim: 0.1 }).part('PS2', 'psu', { v: 12, ilim: 0.1 }).part('Q1', 'bjt_n', { model: 'BC547' }).part('Q2', 'bjt_n', { model: 'BC547' }).part('RC1', 'res', { r: 4700 }).part('RC2', 'res', { r: 4700 }).part('RE', 'res', { r: 4700 }).part('RB1', 'res', { r: 1000 }).part('RB2', 'res', { r: 1000 }).part('FG1', 'fg', { wave: 'sine', f: 1000, vpp: cm ? 2 : 0.01, rout: 50 });
  b.gnd('PS1.- PS2.+ FG1.COM').net('PS1.+ RC1.1 RC2.1').net('RC1.2 Q1.C').net('RC2.2 Q2.C').net('Q1.E Q2.E RE.1').net('RE.2 PS2.-').net('FG1.OUT RB1.1');
  b.net('RB1.2 Q1.B'); if (cm) b.net('FG1.OUT RB2.1'); else b.gnd('RB2.1'); b.net('RB2.2 Q2.B'); const m = b.model(); m.probes = { ch1: 'FG1.OUT', ch2: 'Q2.C' }; return m; }
const diffTheory = c => { const bf = c.p('Q1', 'bf'), m = NPN[c.p('Q1', 'model')], re = c.p('RE', 'r'), rc = c.p('RC1', 'r'); let ic = 1e-3; for (let i = 0; i < 30; i++) { const vbe = VT * Math.log(ic / m.is + 1); ic = ((12 - vbe) / (2 * re)) * (bf / (bf + 1)); } const gm = ic / VT, rpi = bf / gm, rin = rpi + 1000; return { ic, gm, rpi, ad: gm * rc / 2 * (rpi / (rpi + 1000)) * 1.0, acm: bf * rc / (rpi + 1000 + 2 * (bf + 1) * re) }; };
register({ id: '3.15', lab: 3, no: 15, optional: true, title: 'Differential amplifier: Ad, Acm and CMRR', kind: 'circuit',
  aim: 'Measure the differential gain Ad, the common-mode gain Acm and the common-mode rejection ratio of a BJT differential pair with a resistive tail.',
  apparatus: ['Two BC547 transistors, ±12 V supplies', 'RC1 = RC2 = 4.7 kΩ, tail resistor RE = 4.7 kΩ, base resistors 1 kΩ', 'Function generator, CRO'],
  theory: ['The tail current splits equally: IC = (VEE − VBE)/2RE. For a differential input the emitters stay at a virtual ground and each output is Ad = gm·RC/2 (single-ended, with respect to the full differential input).', 'For a common-mode input the tail resistor gives local feedback: Acm = −RC/(2RE) approximately.', 'CMRR = |Ad/Acm| ≈ gm·RE (single-ended) and is usually expressed in dB. A constant-current tail raises it greatly.'],
  procedure: ['Ground one input and apply 10 mV peak to peak at 1 kHz to the other: measure the output of each collector and calculate Ad.', 'Join the two inputs and apply 2 V peak to peak: measure the output and calculate Acm.', 'Calculate CMRR = 20 log(Ad/Acm).'],
  viva: [['What is common-mode rejection?', 'The ability to amplify the difference of the inputs while rejecting the voltage common to both.'], ['How can the CMRR be increased?', 'Replace the tail resistor with a current source.'], ['Why are the two collector outputs in antiphase for a differential input?', 'When Q1 conducts more, Q2 conducts less.']],
  table: [{ k: 'mode', label: 'Mode' }, { k: 'vi', label: 'Vi', unit: 'V pp' }, { k: 'vo', label: 'Vo', unit: 'V pp' }, { k: 'a', label: 'Gain' }],
  stages: [
    { id: 'dm', label: 'Differential mode', build: () => diffAmp(false), spec: { kind: 'tran', tstop: 0.02, dtmax: 1e-5, wstart: 0.5 }, charts: [wavesChart('w', 'Differential input: collector voltages', ['FG1.OUT', 'Q1.C', 'Q2.C'], ['Input', 'Collector 1', 'Collector 2'])],
      results: [{ k: 'ic', label: 'Collector current', unit: 'A', measured: c => c.cur('RC1'), expected: c => diffTheory(c).ic, tol: 0.05, report: true }, { k: 'ad', label: 'Differential gain Ad (single-ended output, one input driven)', measured: c => c.stat('Q2.C').pp / c.stat('FG1.OUT').pp, expected: c => diffTheory(c).ad, tol: 0.1, report: true }] },
    { id: 'cm', label: 'Common mode', build: () => diffAmp(true), spec: { kind: 'tran', tstop: 0.02, dtmax: 1e-5, wstart: 0.5 }, charts: [wavesChart('w', 'Common-mode input: collector voltages', ['FG1.OUT', 'Q2.C'], ['Input', 'Collector 2'])],
      results: [{ k: 'acm', label: 'Common-mode gain Acm', measured: c => c.stat('Q2.C').pp / c.stat('FG1.OUT').pp, expected: c => diffTheory(c).acm, tol: 0.1, report: true },
        { k: 'cmrr', label: 'CMRR = 20 log(Ad/Acm)', unit: 'dB', measured: c => { const dm = aux({ model: diffAmp(false), spec: {} }, () => { }, { kind: 'tran', tstop: 0.02, dtmax: 1e-5, wstart: 0.5 }); return 20 * Math.log10((dm.stat('Q2.C').pp / dm.stat('FG1.OUT').pp) / (c.stat('Q2.C').pp / c.stat('FG1.OUT').pp)); }, expected: c => { const t = diffTheory(c); return 20 * Math.log10(t.ad / t.acm); }, abs: 1.5, report: true }] }] });

});
