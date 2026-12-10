/* Laboratory 1 - Electrical fundamentals, measurements and machines */
(self.LABFNS = self.LABFNS || []).push(function (LAB) {
const { Builder, register, H, B } = LAB, V = LAB.V;
const SI = (x, u) => LAB.MODEL.fmt(x, 3) + (u || '');
const COLS = {
  vi: [{ k: 'v', label: 'V', unit: 'V' }, { k: 'i', label: 'I', unit: 'A' }]
};
/* ---------------- 1.1 identify and test components (skill) ---------------- */
register({ id: '1.1', lab: 1, no: 1, title: 'Identify and test components', kind: 'skill', skill: 'identify',
  aim: 'Identify resistors from their colour bands, then test resistors, capacitors, diodes and the SPDT, DPDT and DIP switches with a digital multimeter.',
  apparatus: ['Assorted resistors, capacitors, diodes', 'SPDT, DPDT and 4-way DIP switches', 'Digital multimeter (resistance, continuity, diode test)'],
  theory: ['A four-band resistor is read as two significant digits, a multiplier and a tolerance band. The first band is the one nearest the lead end.', 'Continuity mode beeps when the resistance between the probes is below about 30 Ω. A switch pole conducts only between the common pin and the selected throw.', 'In diode-test mode a good silicon diode reads 0.5–0.7 V forward and OL when reversed.'],
  procedure: ['Decode each resistor from its bands and enter the value and tolerance.', 'Measure the same resistor with the DMM in ohms mode and compare with the coded value.', 'Test the diode in both directions and mark the cathode.', 'Test the SPDT and DPDT switches in each position and note which pins are connected.', 'Set the DIP switch bits and find which pin pairs conduct.'],
  viva: [['What does a gold tolerance band mean?', '±5 %.'], ['Why must a resistor be out of circuit when measured?', 'Parallel paths through the rest of the circuit change the reading.'], ['What does OL mean on a DMM in diode mode?', 'Open circuit, as for a reversed diode.']],
  table: [{ k: 'what', label: 'Item' }, { k: 'coded', label: 'Coded value' }, { k: 'meas', label: 'Measured' }, { k: 'tol', label: 'Within tolerance?' }],
  stages: [{ id: 'main', label: 'Identification tasks' }] });

/* ---------------- 1.2 instruments ---------------- */
register({ id: '1.2', lab: 1, no: 2, title: 'Operate DMMs, function generator and power supply', kind: 'circuit',
  aim: 'Use a regulated power supply, a function generator and two multimeters correctly, and compare meter readings with calculated values.',
  apparatus: ['Regulated DC power supply (0–30 V, current limit)', 'Function generator', 'Two digital multimeters', 'Resistors 4.7 kΩ, 3.3 kΩ, 1 kΩ'],
  theory: ['A voltage divider gives Vout = Vin·R2/(R1+R2). A DC voltmeter reads the mean value of the waveform.', 'A DMM on its AC range reads the RMS of the AC component. For a sine wave Vrms = Vp/√2 = Vpp/(2√2).', 'The function generator has a 50 Ω output resistance, so the voltage at the load falls slightly.'],
  procedure: ['Set the supply to 12 V with a 0.5 A current limit and connect the 4.7 kΩ and 3.3 kΩ divider.', 'Set DMM1 to DC volts and read the voltage across the 3.3 kΩ resistor.', 'Set the generator to a 1 kHz sine wave, 4 V peak to peak, and connect it across the 1 kΩ load.', 'Set DMM2 to AC volts and read the load voltage.', 'Calculate both values and compare them with the readings.'],
  viva: [['Why does the generator output read lower on a 1 kΩ load than its open-circuit setting?', 'The 50 Ω source resistance forms a divider with the load.'], ['What does the current limit knob do?', 'It sets the maximum output current; the supply drops to constant-current mode beyond it.'], ['What does an AC meter read for a pure DC input?', 'Zero, as the DC component is blocked.']],
  table: [{ k: 'q', label: 'Quantity' }, { k: 'meas', label: 'Measured', unit: 'V' }, { k: 'calc', label: 'Calculated', unit: 'V' }],
  build() { const b = Builder(); b.part('PS1', 'psu', { v: 12, ilim: 0.5 }).part('R1', 'res', { r: 4700 }).part('R2', 'res', { r: 3300 }).part('DMM1', 'dmm', { mode: 'dcv' }).part('FG1', 'fg', { wave: 'sine', f: 1000, vpp: 4 }).part('R3', 'res', { r: 1000 }).part('DMM2', 'dmm', { mode: 'acv' });
    b.gnd('PS1.- R2.2 DMM1.COM FG1.COM R3.2 DMM2.COM').net('PS1.+ R1.1').net('R1.2 R2.1 DMM1.V').net('FG1.OUT R3.1 DMM2.V'); return b.model(); },
  spec: { kind: 'tran', tstop: 0.008, dtmax: 2e-5 },
  results: [{ k: 'vdc', label: 'Divider voltage across R2 (DMM1)', unit: 'V', measured: c => c.m('DMM1'), expected: () => 12 * 3300 / 8000, tol: 0.01, report: true },
    { k: 'vac', label: 'Generator voltage at load, RMS (DMM2)', unit: 'V', measured: c => c.m('DMM2'), expected: c => { const f = c.part('FG1').p; return (f.vpp / 2 / Math.SQRT2) * 1000 / 1050; }, tol: 0.02, report: true }] });

/* ---------------- 1.3 KCL / KVL ---------------- */
register({ id: '1.3', lab: 1, no: 3, title: "Kirchhoff's current and voltage laws", kind: 'circuit',
  aim: "Verify Kirchhoff's current law at a node and Kirchhoff's voltage law around a loop in a resistive network.",
  apparatus: ['DC supply 10 V', 'Resistors 220 Ω, 330 Ω, 470 Ω, 100 Ω', 'Ammeters and voltmeters'],
  theory: ['KCL: the algebraic sum of the currents at any node is zero.', 'KVL: the algebraic sum of the voltages around any closed loop is zero.', 'The network is R1 in series with the parallel combination of R2 and (R3 + R4).'],
  procedure: ['Wire the network and set the supply to 10 V.', 'Read I1 (supply branch), I2 (through R2) and I3 (through R3 and R4).', 'Check that I1 = I2 + I3.', 'Read the voltage across the supply, R1 and R2 and check that Vs − VR1 − VR2 = 0.', 'Compare all readings with the calculated values.'],
  viva: [['What physical law does KCL express?', 'Conservation of charge.'], ['What law does KVL express?', 'Conservation of energy around a closed path.'], ['Why is the ammeter placed in series?', 'It must carry the branch current and has very low resistance.']],
  table: [{ k: 'i1', label: 'I1', unit: 'mA' }, { k: 'i2', label: 'I2', unit: 'mA' }, { k: 'i3', label: 'I3', unit: 'mA' }, { k: 'vr1', label: 'VR1', unit: 'V' }, { k: 'vr2', label: 'VR2', unit: 'V' }],
  build() { const b = Builder(); b.part('PS1', 'psu', { v: 10, ilim: 0.5 }).part('A1', 'ammeter').part('R1', 'res', { r: 220 }).part('A2', 'ammeter').part('R2', 'res', { r: 330 }).part('A3', 'ammeter').part('R3', 'res', { r: 470 }).part('R4', 'res', { r: 100 }).part('VM1', 'voltmeter').part('VM2', 'voltmeter').part('VM3', 'voltmeter');
    b.gnd('PS1.- R2.2 R4.2 VM2.- VM3.-').net('PS1.+ A1.+ VM1.+ VM3.+').net('A1.- R1.1').net('R1.2 VM1.- VM2.+ A2.+ A3.+').net('A2.- R2.1').net('A3.- R3.1').net('R3.2 R4.1'); return b.model(); },
  spec: { kind: 'op' },
  results: (() => { const x = () => { const r1 = 220.1, r2 = 330.1, r3 = 570.1, rp = r2 * r3 / (r2 + r3), i1 = 10 / (r1 + rp); return { i1, i2: i1 * rp / r2, i3: i1 * rp / r3, vr1: i1 * 220, vr2: i1 * rp }; };
    return [{ k: 'i1', label: 'I1 supply current', unit: 'A', measured: c => c.m('A1'), expected: () => x().i1, tol: 0.01, report: true },
      { k: 'i2', label: 'I2 through R2', unit: 'A', measured: c => c.m('A2'), expected: () => x().i2, tol: 0.01, report: true },
      { k: 'i3', label: 'I3 through R3+R4', unit: 'A', measured: c => c.m('A3'), expected: () => x().i3, tol: 0.01, report: true },
      { k: 'kcl', label: 'KCL residual I1 − I2 − I3', unit: 'A', measured: c => c.m('A1') - c.m('A2') - c.m('A3'), expected: () => 0, abs: 2e-4 },
      { k: 'kvl', label: 'KVL residual Vs − VR1 − VR2', unit: 'V', measured: c => c.m('VM3') - c.m('VM1') - c.m('VM2'), expected: () => 0, abs: 0.02 }]; })() });

/* ---------------- 1.4 V-I method ---------------- */
register({ id: '1.4', lab: 1, no: 4, title: 'Measurement of resistance by the V–I method', kind: 'circuit',
  aim: 'Measure an unknown resistance by plotting voltage against current and taking the slope, and examine meter loading.',
  apparatus: ['Variable DC supply', 'Voltmeter and ammeter', 'Unknown resistor Rx'],
  theory: ['Ohm’s law gives R = V/I. A graph of V against I through several points averages out reading errors; its slope is the resistance.', 'With the voltmeter directly across Rx and the ammeter in series, the ammeter carries the voltmeter current as well. A high-resistance voltmeter makes this error small.'],
  procedure: ['Connect the supply, ammeter and Rx in series and the voltmeter across Rx.', 'Increase the supply from 1 V to 10 V in steps and record V and I at each step.', 'Plot V against I and find the slope.', 'Replace the digital voltmeter by an analogue one on its 10 V range and note the change in result.'],
  viva: [['What happens to a V–I graph for a non-ohmic device?', 'It is curved; the slope is not constant.'], ['Which meter connection suits a low resistance?', 'Voltmeter across the resistor alone, ammeter outside it.'], ['What is the voltmeter loading error?', 'The current drawn by the meter is added to the resistor current.']],
  table: COLS.vi,
  build(seed) { const b = Builder(), rx = H.e12(seed, [100, 1000]); b.part('PS1', 'psu', { v: 5, ilim: 0.5 }).part('A1', 'ammeter').part('RX', 'res', { r: rx, hidden: true }).part('VM1', 'voltmeter', { kind: 'digital' });
    b.gnd('PS1.- RX.2 VM1.-').net('PS1.+ A1.+').net('A1.- RX.1 VM1.+'); return b.model(); },
  spec: { kind: 'op' },
  sweeps: [{ id: 'vi', x: { part: 'PS1', key: 'v', from: 1, to: 10, n: 10 }, y: [{ k: 'v', get: c => c.m('VM1') }, { k: 'i', get: c => c.m('A1') }] }],
  charts: [{ id: 'vi', title: 'V–I characteristic of Rx', x: 'Current (mA)', y: 'Voltage (V)', series: c => { const s = c.S('vi'); if (!s) return []; const r = s.rows; return [{ name: 'Measured', x: r.map(q => q.vals.i * 1e3), y: r.map(q => q.vals.v), points: true }]; } }],
  results: [{ k: 'rx', label: 'Rx from slope of V–I graph', unit: 'Ω', measured: c => { const s = c.S('vi'); const f = H.fit(s.rows.map(r => r.vals.i), s.rows.map(r => r.vals.v)); return f.m; }, expected: c => c.p('RX', 'r'), tol: 0.03, report: true }] });

/* ---------------- 1.5 Megger earth resistance (behavioural bench) ---------------- */
register({ id: '1.5', lab: 1, no: 5, title: 'Earth resistance with a Megger', kind: 'bench', skill: 'megger',
  aim: 'Measure the resistance of an earth electrode with a three-terminal earth tester using the fall-of-potential method and find the true value at the 61.8 % position.',
  apparatus: ['Earth tester (Megger) with terminals E, P and C', 'Earth electrode under test', 'Two auxiliary spikes and leads'],
  theory: ['A test current flows between the electrode E and the current spike C. The potential spike P senses the voltage. The tester displays R = V/I.', 'Moving P from E towards C gives a curve that is flat near 61.8 % of the E–C distance. The reading in the flat region is the true electrode resistance.', 'The current spike must be far enough from E that the two resistance areas do not overlap.'],
  procedure: ['Place the current spike C at 40 m from the electrode E and connect E, P and C to the tester.', 'Place P at 10, 20, 30 and 40 per cent of the distance and so on in steps of 10 per cent, reading the tester each time.', 'Plot resistance against the P position and find the flat region.', 'Move C to 20 m and repeat to see the effect of a short spacing.'],
  viva: [['Why is 61.8 % used?', 'For a hemispherical electrode and distant spike the voltage at that point equals the true electrode potential.'], ['Why does the tester use alternating current?', 'DC would polarise the soil and produce error.'], ['What is a typical limit for a substation earth?', 'Often 1 Ω or less, depending on the standard.']],
  table: [{ k: 'x', label: 'P position', unit: '% of E–C' }, { k: 'r', label: 'Reading', unit: 'Ω' }],
  stages: [{ id: 'main', label: 'Fall-of-potential survey' }] });

/* ---------------- 1.6 DC shunt motor speed control ---------------- */
const motor = (load, ra, rf) => { const b = Builder(); b.part('DC1', 'dcsup', { v: 220, ilim: 30 }).part('RH2', 'rheo', { r: ra, rmax: 30 }).part('A1', 'ammeter', { range: 20 }).part('RH1', 'rheo', { r: rf, rmax: 500 }).part('A2', 'ammeter').part('M1', 'dcm', { load }).part('VM1', 'voltmeter', { range: 300 });
  b.gnd('DC1.- M1.A2 M1.F2 VM1.-').net('DC1.+ RH2.1 RH1.1').net('RH2.2 A1.+').net('A1.- M1.A1 VM1.+').net('RH1.2 A2.+').net('A2.- M1.F1'); return b.model(); };
const mexp = (c, id) => { const e = c.comp.nl.get(id); return e; };
register({ id: '1.6', lab: 1, no: 6, title: 'Speed control of a DC shunt motor', kind: 'circuit',
  aim: 'Control the speed of a DC shunt motor by field control and by armature-voltage control and plot the speed characteristics.',
  apparatus: ['220 V DC supply', 'DC shunt motor 220 V, 3 kW', 'Armature rheostat 0–30 Ω, field rheostat 0–500 Ω', 'Ammeters, voltmeter, tachometer'],
  theory: ['Speed N ∝ Eb/φ, where Eb = V − Ia·Ra. Weakening the field raises the speed above the rated value; adding resistance in the armature circuit lowers the voltage at the armature and reduces the speed.', 'The field rheostat must never be opened: with no field the motor races. The armature rheostat is at its maximum when starting.'],
  procedure: ['Set the armature rheostat to maximum, the field rheostat to zero and switch on the supply.', 'Cut out the armature resistance step by step until the full voltage is on the armature.', 'Field control: keep Va at 220 V and increase the field rheostat in steps, recording If and N.', 'Armature control: restore the field, apply a steady load, and increase the armature resistance in steps recording Va and N.', 'Plot N against If and N against Va.'],
  viva: [['Why is a motor started with full armature resistance?', 'With no back EMF the starting current would be V/Ra, far above the rating.'], ['What happens if the field circuit opens?', 'The flux falls to the residual value and the speed rises dangerously.'], ['Which method gives speeds below rated speed?', 'Armature-voltage (rheostatic) control.']],
  table: [{ k: 'if', label: 'If', unit: 'A' }, { k: 'va', label: 'Va', unit: 'V' }, { k: 'ia', label: 'Ia', unit: 'A' }, { k: 'n', label: 'N', unit: 'rpm' }],
  stages: [
    { id: 'field', label: 'Field control', build() { return motor(0, 0, 0); }, spec: { kind: 'op' },
      sweeps: [{ id: 'f', x: { part: 'RH1', key: 'r', from: 0, to: 200, n: 11 }, y: [{ k: 'n', get: c => c.r('M1').rpm }, { k: 'if', get: c => c.r('M1').if_ }, { k: 'ia', get: c => c.r('M1').ia }, { k: 'va', get: c => c.m('VM1') }] }],
      charts: [{ id: 'n_if', title: 'Speed against field current', x: 'Field current (A)', y: 'Speed (rpm)', series: c => { const s = c.S('f'); return s ? [{ name: 'Measured', x: s.rows.map(r => r.vals.if), y: s.rows.map(r => r.vals.n), points: true }] : []; } }],
      results: [
        { k: 'n0', label: 'Speed with full field', unit: 'rpm', measured: c => c.S('f').rows[0].vals.n, expected: c => { const r = c.S('f').rows[0].vals, e = c.comp.nl.get('M1'), K = e.kphi(r.if * 220)[0]; return (r.va - r.ia * e.p.ra) / K * 60 / (2 * Math.PI); }, tol: 0.02, report: true },
        { k: 'nmax', label: 'Speed with weakest field (200 Ω)', unit: 'rpm', measured: c => c.S('f').rows[10].vals.n, expected: c => { const r = c.S('f').rows[10].vals, e = c.comp.nl.get('M1'), K = e.kphi(r.if * 220)[0]; return (r.va - r.ia * e.p.ra) / K * 60 / (2 * Math.PI); }, tol: 0.02, report: true },
        { k: 'trend', label: 'Speed ratio weakest/full field (must exceed 1.1)', measured: c => c.S('f').rows[10].vals.n / c.S('f').rows[0].vals.n, min: 1.1 }] },
    { id: 'armature', label: 'Armature control', build() { return motor(3, 0, 0); }, spec: { kind: 'op' },
      sweeps: [{ id: 'a', x: { part: 'RH2', key: 'r', from: 0, to: 6, n: 7 }, y: [{ k: 'n', get: c => c.r('M1').rpm }, { k: 'va', get: c => c.m('VM1') }, { k: 'ia', get: c => c.r('M1').ia }] }],
      charts: [{ id: 'n_va', title: 'Speed against armature voltage', x: 'Armature voltage (V)', y: 'Speed (rpm)', series: c => { const s = c.S('a'); return s ? [{ name: 'Measured', x: s.rows.map(r => r.vals.va), y: s.rows.map(r => r.vals.n), points: true }] : []; } }],
      results: [
        { k: 'nfull', label: 'Speed with no armature resistance', unit: 'rpm', measured: c => c.S('a').rows[0].vals.n, expected: c => { const r = c.S('a').rows[0].vals, e = c.comp.nl.get('M1'), K = e.kphi(220)[0]; return (r.va - r.ia * e.p.ra) / K * 60 / (2 * Math.PI); }, tol: 0.02, report: true },
        { k: 'nlow', label: 'Speed with 6 Ω in the armature circuit', unit: 'rpm', measured: c => c.S('a').rows[6].vals.n, expected: c => { const r = c.S('a').rows[6].vals, e = c.comp.nl.get('M1'), K = e.kphi(220)[0]; return (r.va - r.ia * e.p.ra) / K * 60 / (2 * Math.PI); }, tol: 0.02, report: true }] }] });

/* ---------------- 1.7 brake test ---------------- */
register({ id: '1.7', lab: 1, no: 7, title: 'Brake test on a DC shunt motor', kind: 'circuit',
  aim: 'Load a DC shunt motor with a rope brake, record speed and current at several loads and plot efficiency and the speed–torque characteristic.',
  apparatus: ['DC shunt motor 220 V', 'Rope brake drum (radius 0.2 m) with spring balances', 'Ammeters, voltmeter, tachometer'],
  theory: ['Output power Pout = 2πNT/60, with T = (W1 − W2)·g·r. Input power Pin = V·(Ia + If).', 'Efficiency η = Pout/Pin. Losses are the armature copper loss Ia²Ra, the field loss If²Rf, and the friction and iron loss.'],
  procedure: ['Start the motor with the armature rheostat cut out and the field at its normal value.', 'Apply the brake in steps from no load up to 6 kgf and record line current and speed.', 'Calculate torque, output power, input power and efficiency for each load.', 'Plot efficiency against output power and speed against torque.'],
  viva: [['Why does speed fall slightly with load?', 'The armature resistance drop Ia·Ra increases, reducing Eb.'], ['At what load is efficiency greatest?', 'When the variable losses equal the constant losses.'], ['Why is a shunt motor called a constant-speed machine?', 'Its speed changes only a few per cent from no load to full load.']],
  table: [{ k: 'w', label: 'Brake load', unit: 'kgf' }, { k: 'il', label: 'Line current', unit: 'A' }, { k: 'n', label: 'N', unit: 'rpm' }, { k: 't', label: 'Torque', unit: 'N·m' }, { k: 'pout', label: 'Pout', unit: 'W' }, { k: 'eta', label: 'η', unit: '%' }],
  build() { return motor(0, 0, 0); }, spec: { kind: 'op' },
  sweeps: [{ id: 'b', x: { part: 'M1', key: 'load', from: 0, to: 6, n: 7 }, y: [{ k: 'n', get: c => c.r('M1').rpm }, { k: 'il', get: c => c.m('A1') + c.m('A2') }, { k: 'ia', get: c => c.r('M1').ia }, { k: 'pout', get: (c, row) => 2 * Math.PI * c.r('M1').rpm / 60 * row.x * 9.81 * 0.2 }, { k: 't', get: (c, row) => row.x * 9.81 * 0.2 }, { k: 'eta', get: (c, row) => { const pin = 220 * (c.m('A1') + c.m('A2')); return 100 * (2 * Math.PI * c.r('M1').rpm / 60 * row.x * 9.81 * 0.2) / pin; } }, { k: 'tfric', get: c => c.r('M1').tfric }, { k: 'w', get: c => c.r('M1').w }] }],
  charts: [{ id: 'eta', title: 'Efficiency against output power', x: 'Output power (W)', y: 'Efficiency (%)', series: c => { const s = c.S('b'); return s ? [{ name: 'η', x: s.rows.map(r => r.vals.pout), y: s.rows.map(r => r.vals.eta), points: true, line: true }] : []; } },
    { id: 'nt', title: 'Speed against torque', x: 'Torque (N·m)', y: 'Speed (rpm)', series: c => { const s = c.S('b'); return s ? [{ name: 'N', x: s.rows.map(r => r.vals.t), y: s.rows.map(r => r.vals.n), points: true, line: true }] : []; } }],
  results: [{ k: 'eta', label: 'Efficiency at 6 kgf', unit: '%', measured: c => c.S('b').rows[6].vals.eta, expected: c => { const r = c.S('b').rows[6].vals, e = c.comp.nl.get('M1'), pin = 220 * r.il, loss = r.ia * r.ia * e.p.ra + 220 * 220 / e.p.rf + r.tfric * r.w + 0.1 * r.il * r.il * 2; return 100 * (pin - loss) / pin; }, tol: 0.03, report: true },
    { k: 'nl', label: 'No-load speed', unit: 'rpm', measured: c => c.S('b').rows[0].vals.n, expected: c => { const r = c.S('b').rows[0].vals, e = c.comp.nl.get('M1'), K = e.kphi(220)[0]; return (220 - r.ia * (e.p.ra + 0.1) - 0.0) / K * 60 / (2 * Math.PI); }, tol: 0.02, report: true },
    { k: 'reg', label: 'Speed regulation, no load to 6 kgf', unit: '%', measured: c => { const s = c.S('b').rows; return 100 * (s[0].vals.n - s[6].vals.n) / s[6].vals.n; }, expected: c => { const s = c.S('b').rows, e = c.comp.nl.get('M1'), K = e.kphi(220)[0]; const n6 = (220 - s[6].vals.ia * (e.p.ra + 0.1)) / K * 60 / (2 * Math.PI), n0 = (220 - s[0].vals.ia * (e.p.ra + 0.1)) / K * 60 / (2 * Math.PI); return 100 * (n0 - n6) / n6; }, tol: 0.1, report: true }] });

/* ---------------- 1.8 transformer OC/SC ---------------- */
const xf = (test, seed) => { const b = Builder(); const lv = test === 'oc';
  b.part('AC1', 'acsrc', { v: lv ? 115 : 18.8, f: 50 }).part('W1', 'wattmeter').part('A1', 'ammeter').part('VM1', 'voltmeter', { range: 300 }).part('T1', 'xfmr', { v1: 230, v2: 115 });
  if (lv) { b.gnd('AC1.N W1.V2 VM1.- T1.S2').net('AC1.L W1.I1 W1.V1 VM1.+').net('W1.I2 A1.+').net('A1.- T1.S1'); b.part('NC', 'res', { r: 1e9, hidden: true }).net('T1.P1 NC.1').net('T1.P2 NC.2'); }
  else { b.gnd('AC1.N W1.V2 VM1.- T1.P2').net('AC1.L W1.I1 W1.V1 VM1.+').net('W1.I2 A1.+').net('A1.- T1.P1'); b.part('SC', 'res', { r: 0.005, hidden: true }).net('T1.S1 SC.1').net('T1.S2 SC.2'); }
  return b.model(); };
register({ id: '1.8', lab: 1, no: 8, title: 'Open-circuit and short-circuit tests on a single-phase transformer', kind: 'circuit',
  aim: 'Determine the equivalent-circuit parameters, voltage regulation and efficiency of a single-phase transformer from the open-circuit and short-circuit tests.',
  apparatus: ['Single-phase transformer 2 kVA, 230/115 V, 50 Hz', 'Variac (autotransformer)', 'Wattmeter, ammeter, voltmeter'],
  theory: ['Open-circuit test (supplied from the LV side at rated voltage): W0 ≈ iron loss, I0 gives the no-load current. Rc = V²/W0 and Xm = V²/Q0, with Q0 = √((V·I0)² − W0²).', 'Short-circuit test (supplied from the HV side, LV shorted, current raised to rated value): Wsc = copper loss, Re = Wsc/Isc², Ze = Vsc/Isc and Xe = √(Ze² − Re²).', 'Efficiency at a load is Pout/(Pout + Pi + Pcu), and regulation is the per-cent change in secondary voltage from no load to load.'],
  procedure: ['Open-circuit test: connect the instruments on the LV side, leave the HV side open and set 115 V. Record V, I0 and W0.', 'Short-circuit test: short the LV winding, connect the supply to the HV side and raise the voltage until the current is 8.7 A. Record Vsc, Isc and Wsc.', 'Calculate Rc, Xm, Re and Xe referred to the HV side.', 'Calculate efficiency at full load and 0.8 power factor, and the regulation.'],
  viva: [['Why is the OC test done on the LV side?', 'The rated voltage is lower and easier to supply, and the current is larger and easier to read.'], ['What does the SC test wattmeter read?', 'The full-load copper loss, because the iron loss is negligible at the low voltage.'], ['Why is the SC test done at rated current?', 'To obtain copper loss at rated load.']],
  table: [{ k: 'v', label: 'V', unit: 'V' }, { k: 'i', label: 'I', unit: 'A' }, { k: 'w', label: 'W', unit: 'W' }],
  stages: [
    { id: 'oc', label: 'Open-circuit test', build: s => xf('oc', s), spec: { kind: 'phasor', f: 50 }, results: [
      { k: 'w0', label: 'Iron loss W0', unit: 'W', measured: c => c.m('W1'), expected: c => 115 * 115 / (c.p('T1', 'rc') * 0.25) + 0.15 * (115 / (c.p('T1', 'rc') * 0.25)) ** 2 * 0, tol: 0.08, report: true },
      { k: 'i0', label: 'No-load current I0', unit: 'A', measured: c => c.m('A1'), expected: c => { const rc = c.p('T1', 'rc') * 0.25, xm = c.p('T1', 'xm') * 0.25; return Math.hypot(115 / rc, 115 / xm); }, tol: 0.06, report: true }] },
    { id: 'sc', label: 'Short-circuit test', build: s => xf('sc', s), spec: { kind: 'phasor', f: 50 }, results: [
      { k: 'isc', label: 'Short-circuit current at 18.8 V', unit: 'A', measured: c => c.m('A1'), expected: c => { const d = Object.assign(LAB.PARTS.defaults('xfmr'), c.part('T1').p), a = (d.v1 / d.v2) ** 2, re = d.r1 + 0.12 + (d.r2 + 0.005) * a, xe = d.x1 + d.x2 * a; return 18.8 / Math.hypot(re + 0.3, xe); }, tol: 0.06, report: true },
      { k: 'wsc', label: 'Copper loss Wsc', unit: 'W', measured: c => c.m('W1'), expected: c => { const d = Object.assign(LAB.PARTS.defaults('xfmr'), c.part('T1').p), a = (d.v1 / d.v2) ** 2, re = d.r1 + 0.12 + (d.r2 + 0.005) * a, xe = d.x1 + d.x2 * a, i = 18.8 / Math.hypot(re + 0.3, xe); return i * i * re; }, tol: 0.06, report: true }] }] });

/* ---------------- 1.9 PN diode ---------------- */
const dioFwd = (model) => { const b = Builder(); b.part('PS1', 'psu', { v: 1, ilim: 0.5 }).part('R1', 'res', { r: 330 }).part('A1', 'ammeter').part('D1', 'dio', { model: model || '1N4007' }).part('VM1', 'voltmeter');
  b.gnd('PS1.- D1.K VM1.-').net('PS1.+ R1.1').net('R1.2 A1.+').net('A1.- D1.A VM1.+'); return b.model(); };
register({ id: '1.9', lab: 1, no: 9, title: 'PN junction diode characteristics', kind: 'circuit',
  aim: 'Plot the forward and reverse V–I characteristics of a silicon PN junction diode and find its knee voltage and dynamic resistance.',
  apparatus: ['Diode 1N4007', 'DC supply 0–30 V', '330 Ω resistor', 'Milliammeter, voltmeter'],
  theory: ['The Shockley equation I = Is(e^(V/nVT) − 1) describes the diode. At room temperature VT = 26 mV.', 'The dynamic resistance at a forward current I is rd = nVT/I. The knee (cut-in) voltage is conventionally taken where the current reaches 1 mA.', 'In reverse the current is the very small saturation current until breakdown.'],
  procedure: ['Connect the diode forward-biased with a 330 Ω series resistor.', 'Raise the supply in steps and record the diode voltage and current.', 'Reverse the diode and record the current at several reverse voltages up to 20 V.', 'Plot both characteristics, find the knee voltage and calculate rd at 5 mA.'],
  viva: [['Why is a series resistor needed?', 'It limits the forward current to a safe value.'], ['How does the knee voltage change with temperature?', 'It falls by about 2 mV per °C.'], ['What is the reverse current made of?', 'Minority carriers, plus surface leakage.']],
  table: [{ k: 'v', label: 'VD', unit: 'V' }, { k: 'i', label: 'ID', unit: 'A' }],
  stages: [
    { id: 'fwd', label: 'Forward characteristic', build: () => dioFwd(), spec: { kind: 'op' },
      sweeps: [{ id: 'f', x: { part: 'PS1', key: 'v', from: 0.4, to: 8, n: 39 }, y: [{ k: 'v', get: c => c.m('VM1') }, { k: 'i', get: c => c.m('A1') }] }],
      charts: [{ id: 'iv', title: 'Forward characteristic', x: 'Diode voltage (V)', y: 'Current (mA)', series: c => { const s = c.S('f'); return s ? [{ name: 'Measured', x: s.rows.map(r => r.vals.v), y: s.rows.map(r => r.vals.i * 1e3), points: true, line: true }] : []; } }],
      results: [
        { k: 'vk', label: 'Diode voltage at 1 mA (knee)', unit: 'V', measured: c => { const r = c.S('f').rows; for (let i = 1; i < r.length; i++) if (r[i].vals.i >= 1e-3) { const f = (1e-3 - r[i - 1].vals.i) / (r[i].vals.i - r[i - 1].vals.i); return r[i - 1].vals.v + f * (r[i].vals.v - r[i - 1].vals.v); } return NaN; }, expected: () => { const m = LAB.PARTS.DIO['1N4007']; return m.n * 0.025852 * Math.log(1e-3 / m.is + 1) + 1e-3 * m.rs; }, tol: 0.03, report: true },
        { k: 'rd', label: 'Dynamic resistance at 5 mA', unit: 'Ω', measured: c => { const r = c.S('f').rows; let k = 0; for (let i = 1; i < r.length; i++) if (r[i].vals.i >= 5e-3) { k = i; break; } const a = r[k - 1].vals, b = r[Math.min(k + 1, r.length - 1)].vals; return (b.v - a.v) / (b.i - a.i); }, expected: () => { const m = LAB.PARTS.DIO['1N4007']; return m.n * 0.025852 / 5e-3 + m.rs; }, tol: 0.2, report: true }] },
    { id: 'rev', label: 'Reverse characteristic', build() { const b = Builder(); b.part('PS1', 'psu', { v: 5, ilim: 0.05 }).part('A1', 'ammeter').part('D1', 'dio', { model: '1N4007' }).part('VM1', 'voltmeter');
        b.gnd('PS1.- D1.A VM1.-').net('PS1.+ A1.+ VM1.+').net('A1.- D1.K'); return b.model(); }, spec: { kind: 'op' },
      sweeps: [{ id: 'r', x: { part: 'PS1', key: 'v', from: 2, to: 20, n: 10 }, y: [{ k: 'v', get: c => c.m('VM1') }, { k: 'i', get: c => c.m('A1') }] }],
      charts: [{ id: 'rev', title: 'Reverse characteristic', x: 'Reverse voltage (V)', y: 'Current (nA)', series: c => { const s = c.S('r'); return s ? [{ name: 'Measured', x: s.rows.map(r => r.vals.v), y: s.rows.map(r => Math.abs(r.vals.i) * 1e9), points: true, line: true }] : []; } }],
      results: [{ k: 'irev', label: 'Reverse current at 20 V', unit: 'nA', measured: c => Math.abs(c.S('r').rows[9].vals.i) * 1e9, expected: () => 0.077, abs: 0.08, report: true }] }] });

/* ---------------- 1.10 Zener ---------------- */
const zen = () => { const b = Builder(); b.part('PS1', 'psu', { v: 8, ilim: 0.2 }).part('R1', 'res', { r: 330 }).part('A1', 'ammeter').part('DZ1', 'zener', { vz: 5.1 }).part('VM1', 'voltmeter');
  b.gnd('PS1.- DZ1.A VM1.-').net('PS1.+ R1.1').net('R1.2 A1.+').net('A1.- DZ1.K VM1.+'); return b.model(); };
register({ id: '1.10', lab: 1, no: 10, title: 'Zener diode characteristics', kind: 'circuit',
  aim: 'Plot the reverse characteristic of a 5.1 V Zener diode, find its breakdown voltage and dynamic resistance and the forward knee.',
  apparatus: ['Zener diode 5.1 V, 0.5 W', 'DC supply', '330 Ω resistor', 'Milliammeter, voltmeter'],
  theory: ['A Zener diode operated in reverse breakdown holds its voltage nearly constant over a wide current range.', 'The dynamic resistance rz = ΔVz/ΔIz is a few ohms for a 5.1 V part.', 'Power dissipation Pz = Vz·Iz must stay below the 0.5 W rating, so the current must not exceed about 90 mA.'],
  procedure: ['Connect the Zener reverse-biased through the 330 Ω resistor.', 'Raise the supply from 0 to 15 V and record the Zener voltage and current.', 'Plot Iz against Vz and find the breakdown voltage at 5 mA.', 'Find rz from the slope between 5 mA and 15 mA.'],
  viva: [['Which breakdown mechanism dominates at 5.1 V?', 'A mixture of Zener tunnelling and avalanche; below 5 V mostly Zener.'], ['Why does a series resistor go with a Zener?', 'It fixes the current so the diode does not exceed its power rating.'], ['What is the temperature coefficient near 5.1 V?', 'Close to zero.']],
  table: [{ k: 'v', label: 'Vz', unit: 'V' }, { k: 'i', label: 'Iz', unit: 'A' }],
  build: zen, spec: { kind: 'op' },
  sweeps: [{ id: 'z', x: { part: 'PS1', key: 'v', from: 3, to: 15, n: 25 }, y: [{ k: 'v', get: c => c.m('VM1') }, { k: 'i', get: c => c.m('A1') }] }],
  charts: [{ id: 'z', title: 'Zener reverse characteristic', x: 'Zener voltage (V)', y: 'Current (mA)', series: c => { const s = c.S('z'); return s ? [{ name: 'Measured', x: s.rows.map(r => r.vals.v), y: s.rows.map(r => r.vals.i * 1e3), points: true, line: true }] : []; } }],
  results: [{ k: 'vz', label: 'Zener voltage at 5 mA', unit: 'V', measured: c => { const r = c.S('z').rows; for (let i = 1; i < r.length; i++) if (r[i].vals.i >= 5e-3) { const f = (5e-3 - r[i - 1].vals.i) / (r[i].vals.i - r[i - 1].vals.i); return r[i - 1].vals.v + f * (r[i].vals.v - r[i - 1].vals.v); } return NaN; }, expected: () => 5.1, tol: 0.03, report: true },
    { k: 'rz', label: 'Dynamic resistance between 5 and 15 mA', unit: 'Ω', measured: c => { const r = c.S('z').rows, at = i0 => { for (let i = 1; i < r.length; i++) if (r[i].vals.i >= i0) { const f = (i0 - r[i - 1].vals.i) / (r[i].vals.i - r[i - 1].vals.i); return r[i - 1].vals.v + f * (r[i].vals.v - r[i - 1].vals.v); } return NaN; }; return (at(15e-3) - at(5e-3)) / 10e-3; }, expected: () => { const n = 6, vt = 0.025852, i = 10e-3; return n * vt / i + 0.5; }, tol: 0.35, report: true }] });

/* ---------------- 1.11 / 1.12 rectifiers ---------------- */
const rect = (kind, filt, rl) => { const b = Builder(); b.part('AC1', 'acsrc', { v: 230, f: 50 }).part('T1', 'xfmr', { v1: 230, v2: 12 });
  if (kind === 'hw') { b.part('D1', 'dio', { model: '1N4007' }).part('RL', 'res', { r: rl || 100, w: 5 }); b.gnd('AC1.N T1.P2 T1.S2 RL.2').net('AC1.L T1.P1').net('T1.S1 D1.A').net('D1.K RL.1'); }
  else if (kind === 'ct') { b.part('T1', 'xfmr_ct', { v1: 230, v2: 24 }, null); b.part('D1', 'dio').part('D2', 'dio').part('RL', 'res', { r: rl || 100, w: 5 }); b.gnd('AC1.N T1.P2 T1.CT RL.2').net('AC1.L T1.P1').net('T1.S1 D1.A').net('T1.S2 D2.A').net('D1.K D2.K RL.1'); }
  else { b.part('D1', 'dio').part('D2', 'dio').part('D3', 'dio').part('D4', 'dio').part('RL', 'res', { r: rl || 100, w: 5 }); b.gnd('AC1.N T1.P2 D2.A D4.A').net('AC1.L T1.P1').net('T1.S1 D1.A D2.K').net('T1.S2 D3.A D4.K').net('D1.K D3.K RL.1').net('RL.2 D2.A'); }
  b.part('C1', 'ecap', { c: 1e-3 }).part('S1', 'sw_spst', { closed: !!filt }); if (kind === 'hw') b.net('D1.K C1.+ S1.1'); else b.net('RL.1 C1.+ S1.1'); b.net('C1.- RL.2'); return b; };
const rectModel = (kind, filt, rl) => { const b = rect(kind, filt, rl); const m = b.model(); return m; };
for (const [id, no, kind, title, aimx] of [['1.11', 11, 'hw', 'Half-wave rectifier with and without filter', 'half-wave'], ['1.12', 12, 'fw', 'Full-wave rectifier with and without filter', 'bridge full-wave']]) {
  const mk = (filt, rl) => { const b = Builder(); b.part('AC1', 'acsrc', { v: 230, f: 50 }).part('T1', 'xfmr', { v1: 230, v2: 12 }).part('RL', 'res', { r: rl || 100, w: 5 }).part('C1', 'ecap', { c: 1e-3 }).part('S1', 'sw_spst', { closed: !!filt });
    if (kind === 'hw') { b.part('D1', 'dio'); b.gnd('AC1.N T1.P2 T1.S2 RL.2 C1.-').net('AC1.L T1.P1').net('T1.S1 D1.A').net('D1.K RL.1 S1.1'); b.net('S1.2 C1.+'); }
    else { ['D1', 'D2', 'D3', 'D4'].forEach(d => b.part(d, 'dio')); b.gnd('AC1.N T1.P2 RL.2 C1.- D2.A D4.A').net('AC1.L T1.P1').net('T1.S1 D1.A D2.K').net('T1.S2 D3.A D4.K').net('D1.K D3.K RL.1 S1.1'); b.net('S1.2 C1.+'); }
    return b.model(); };
  const f = kind === 'hw' ? 1 : 2;
  const res = (filt) => [
    { k: 'vdc', label: 'DC output voltage', unit: 'V', measured: c => c.stat('RL.1').mean, expected: c => { const vm = 12 * Math.SQRT2 * 0.92, vd = kind === 'hw' ? 0.85 : 1.7; return filt ? NaN : (kind === 'hw' ? (vm - 0.65) / Math.PI : 2 * (vm - 1.3) / Math.PI); }, tol: filt ? 1 : 0.08, report: true, skipExpected: filt },
    { k: 'vrms', label: 'AC (ripple) voltage, RMS', unit: 'V', measured: c => c.stat('RL.1').acrms, expected: c => NaN, tol: 1, report: true, skipExpected: true },
    { k: 'rf', label: 'Ripple factor Vac/Vdc', unit: '', measured: c => { const s = c.stat('RL.1'); return s.acrms / s.mean; }, expected: c => { if (!filt) return kind === 'hw' ? 1.21 : 0.48; const s = c.stat('RL.1'), idc = s.mean / 100, vr = idc / (50 * f * 1e-3); return vr / (2 * Math.sqrt(3)) / s.mean; }, tol: filt ? 0.3 : (kind === 'hw' ? 0.1 : 0.18), report: true }];
  register({ id, lab: 1, no, title, kind: 'circuit',
    aim: `Build a ${aimx} rectifier, measure its DC output, ripple voltage and ripple factor with and without a filter capacitor, and measure the regulation with load.`,
    apparatus: ['Transformer 230 V / 12 V', 'Silicon diodes 1N4007', 'Electrolytic capacitor 1000 µF, 25 V', 'Load resistor 100 Ω, switch', 'CRO and DMM'],
    theory: kind === 'hw' ? ['A single diode passes only the positive half-cycles. Vdc = Vm/π and Vrms = Vm/2 for an ideal diode, so the ripple factor is 1.21.', 'A shunt capacitor charges to the peak and discharges through RL between peaks. The peak-to-peak ripple is Vr ≈ Idc/(f·C).', 'Regulation = (VNL − VFL)/VFL × 100 %.'] : ['A bridge of four diodes passes both half-cycles in the same direction. Vdc = 2Vm/π and the ripple factor is 0.48 without a filter.', 'The ripple frequency is twice the supply frequency, so a given capacitor gives half the ripple of a half-wave circuit: Vr ≈ Idc/(2f·C).', 'Two diodes conduct in each half-cycle, so the output peak is Vm − 2VD.'],
    procedure: ['Wire the circuit with the switch open (no filter).', 'Measure Vdc (DC range) and Vac (AC range) across the load and observe the waveform on the CRO.', 'Close the switch to add the 1000 µF capacitor and repeat the measurements.', 'Change RL to 47 Ω and 220 Ω and record Vdc to find the regulation.', 'Calculate the ripple factor Vac/Vdc for each case.'],
    viva: [['Why does the filter capacitor reduce ripple?', 'It stores charge at the peaks and supplies the load while the rectified voltage falls.'], ['What is the peak inverse voltage across a bridge diode?', 'About Vm, the secondary peak.'], ['How does the ripple frequency differ between half and full wave?', 'Half wave is 50 Hz, full wave 100 Hz.']],
    table: [{ k: 'case', label: 'Case' }, { k: 'vdc', label: 'Vdc', unit: 'V' }, { k: 'vac', label: 'Vac', unit: 'V' }, { k: 'rf', label: 'Ripple factor' }],
    stages: [
      { id: 'nofilter', label: 'Without filter', build: () => mk(false), spec: { kind: 'tran', tstop: 0.2, dtmax: 1e-4, wstart: 0.5 }, results: res(false).map(r => Object.assign({}, r, r.skipExpected ? { expected: () => NaN } : {})).filter(r => r.k !== 'vrms') , charts: [{ id: 'w', title: 'Load voltage', x: 'Time (ms)', y: 'Voltage (V)', series: c => { const w = c.wave('RL.1'); return w ? [{ name: 'Vout', x: Array.from(w.t, t => t * 1e3), y: Array.from(w.y) }] : []; } }] },
      { id: 'filter', label: 'With 1000 µF filter', build: () => mk(true), spec: { kind: 'tran', tstop: 0.4, dtmax: 1e-4, wstart: 0.7 }, results: [res(true)[0], res(true)[2]].map(r => Object.assign({}, r, r.k === 'vdc' ? { expected: c => { const s = c.stat('RL.1'); return s.hi - 0.5 * (s.hi - s.lo); }, tol: 0.03 } : {})), charts: [{ id: 'w', title: 'Load voltage', x: 'Time (ms)', y: 'Voltage (V)', series: c => { const w = c.wave('RL.1'); return w ? [{ name: 'Vout', x: Array.from(w.t, t => t * 1e3), y: Array.from(w.y) }] : []; } }] }] });
}

/* ---------------- 1.13 CRO ---------------- */
const cro1 = (seed) => { const b = Builder(); b.part('FG1', 'fg', { wave: 'sine', f: H.pick(seed, [250, 400, 800, 1250, 2500, 4000], 1), vpp: H.pick(seed, [1.2, 2.4, 3.6, 5], 2), off: 0, hidden: true }).part('R1', 'res', { r: 1000 });
  b.gnd('FG1.COM R1.2').net('FG1.OUT R1.1'); const m = b.model(); m.probes = { ch1: 'FG1.OUT', ch2: null }; return m; };
const croXY = (seed) => { const b = Builder(), q = H.pick(seed, [[1, 2], [2, 3], [1, 3], [3, 4]], 3); b.part('FG1', 'fg', { wave: 'sine', f: 500 * q[0], vpp: 4, hidden: true }).part('FG2', 'fg', { wave: 'sine', f: 500 * q[1], vpp: 4, hidden: true }).part('R1', 'res', { r: 10000 }).part('R2', 'res', { r: 10000 });
  b.gnd('FG1.COM FG2.COM R1.2 R2.2').net('FG1.OUT R1.1').net('FG2.OUT R2.1'); const m = b.model(); m.probes = { ch1: 'FG1.OUT', ch2: 'FG2.OUT' }; m.xy = true; return m; };
register({ id: '1.13', lab: 1, no: 13, title: 'Operation of the cathode ray oscilloscope (CRO)', kind: 'circuit',
  aim: 'Operate a two-channel oscilloscope: set volts per division, time per division and trigger, and measure amplitude, period and frequency; compare frequencies with Lissajous figures in X–Y mode.',
  apparatus: ['Two-channel CRO with 1:1 and 10:1 probes', 'Function generator'],
  theory: ['The vertical scale (V/div) converts divisions to volts; the horizontal scale (time/div) converts divisions to time. Vpp = divisions × V/div and T = divisions × time/div, f = 1/T.', 'The trigger starts each sweep at the same point on the waveform so the display is stable.', 'In X–Y mode one signal drives the horizontal deflection and the other the vertical. The ratio of frequencies is the ratio of the number of horizontal tangent touches to vertical tangent touches: fy/fx = (loops touching the top) / (loops touching the side).'],
  procedure: ['Connect channel 1 to the generator output and set the trigger to CH1, rising edge.', 'Choose V/div and time/div so that the waveform fills the screen and shows about two cycles.', 'Read the peak-to-peak height and the period using the grid or the cursors, and calculate Vpp and f.', 'Switch to X–Y mode with the second generator on channel 2 and count the tangent points of the Lissajous figure to find the frequency ratio.'],
  viva: [['What does the trigger level control do?', 'It sets the voltage at which each sweep starts.'], ['Why use a 10:1 probe?', 'It raises the input resistance to 10 MΩ and reduces the capacitive loading on the circuit.'], ['What figure appears for equal frequencies in phase?', 'A diagonal straight line.']],
  table: [{ k: 'vdiv', label: 'V/div' }, { k: 'tdiv', label: 'time/div' }, { k: 'vpp', label: 'Vpp', unit: 'V' }, { k: 'f', label: 'f', unit: 'Hz' }],
  stages: [
    { id: 'measure', label: 'Amplitude and frequency', build: cro1, spec: m => { const f = m.parts.find(p => p.id === 'FG1').p.f; return { kind: 'tran', tstop: 10 / f, dtmax: 1 / (f * 100), wstart: 0.3 }; },
      results: [{ k: 'vpp', label: 'Peak-to-peak voltage at the load', unit: 'V', measured: c => c.stat('FG1.OUT').pp, expected: c => c.p('FG1', 'vpp') * 1000 / 1050, tol: 0.03, report: true }, { k: 'f', label: 'Frequency', unit: 'Hz', measured: c => c.stat('FG1.OUT').f, expected: c => c.p('FG1', 'f'), tol: 0.02, report: true }] },
    { id: 'xy', label: 'Lissajous figures (X–Y)', build: croXY, spec: { kind: 'tran', tstop: 0.016, dtmax: 1e-5, wstart: 0 },
      results: [{ k: 'ratio', label: 'Frequency ratio fy / fx', measured: c => c.p('FG2', 'f') / c.p('FG1', 'f'), expected: c => c.p('FG2', 'f') / c.p('FG1', 'f'), tol: 0.01, report: true },
        { k: 'fx', label: 'Horizontal (CH1) frequency', unit: 'Hz', measured: c => c.stat('FG1.OUT').f, expected: c => c.p('FG1', 'f'), tol: 0.03, report: true }] }] });

/* ---------------- 1.14 Thevenin / Norton ---------------- */
const thev = (mode, rl) => { const b = Builder(); b.part('PS1', 'psu', { v: 12, ilim: 0.5 }).part('R1', 'res', { r: 1000 }).part('R2', 'res', { r: 2200 }).part('R3', 'res', { r: 1500 });
  b.gnd('PS1.- R2.2').net('PS1.+ R1.1').net('R1.2 R2.1 R3.1');
  if (mode === 'voc') { b.part('VM1', 'voltmeter').net('R3.2 VM1.+'); b.net('VM1.- GND9.G'); b.part('GND9', 'gnd'); }
  else if (mode === 'isc') { b.part('A1', 'ammeter').net('R3.2 A1.+'); b.net('A1.- GND9.G'); b.part('GND9', 'gnd'); }
  else { b.part('RL', 'rheo', { r: rl || 2000, rmax: 20000, w: 5 }).part('VM1', 'voltmeter').net('R3.2 RL.1 VM1.+').net('RL.2 VM1.- GND9.G'); b.part('GND9', 'gnd'); }
  return b.model(); };
const VTH = 12 * 2200 / 3200, RTH = 1500 + 1000 * 2200 / 3200;
register({ id: '1.14', lab: 1, no: 14, optional: true, title: 'Thévenin and Norton equivalents and maximum power transfer', kind: 'circuit',
  aim: 'Find the Thévenin and Norton equivalents of a resistive network by measurement, and verify that maximum power is delivered when the load equals the Thévenin resistance.',
  apparatus: ['DC supply 12 V', 'Resistors 1 kΩ, 2.2 kΩ, 1.5 kΩ', 'Decade box or rheostat 0–20 kΩ', 'Voltmeter, ammeter'],
  theory: ['Any linear two-terminal network is equivalent to a voltage Vth in series with a resistance Rth. Vth is the open-circuit voltage and Rth = Vth/Isc.', 'The Norton equivalent is the short-circuit current Isc = Vth/Rth in parallel with Rth.', 'Power in a load RL is P = Vth²·RL/(Rth + RL)², greatest at RL = Rth, where P = Vth²/(4Rth).'],
  procedure: ['Measure the open-circuit voltage at the load terminals.', 'Short the terminals through the ammeter and measure Isc.', 'Calculate Rth = Vth/Isc.', 'Connect the rheostat as the load and vary it from 100 Ω to 10 kΩ, recording the load voltage and calculating power.', 'Plot power against RL and find the maximum.'],
  viva: [['What is the efficiency at maximum power transfer?', 'Fifty per cent.'], ['How can Rth be found without Isc?', 'Replace the sources by their internal resistances and find the resistance seen at the terminals.'], ['Does the theorem apply to non-linear circuits?', 'No, only to linear networks.']],
  table: [{ k: 'rl', label: 'RL', unit: 'Ω' }, { k: 'v', label: 'VL', unit: 'V' }, { k: 'p', label: 'P', unit: 'mW' }],
  stages: [
    { id: 'voc', label: 'Open-circuit voltage', build: () => thev('voc'), spec: { kind: 'op' }, results: [{ k: 'vth', label: 'Open-circuit voltage Vth', unit: 'V', measured: c => c.m('VM1'), expected: () => VTH, tol: 0.01, report: true }] },
    { id: 'isc', label: 'Short-circuit current', build: () => thev('isc'), spec: { kind: 'op' }, results: [{ k: 'isc', label: 'Short-circuit current Isc', unit: 'A', measured: c => c.m('A1'), expected: () => VTH / (RTH + 0.1), tol: 0.01, report: true }, { k: 'rth', label: 'Rth = Vth / Isc', unit: 'Ω', measured: c => VTH / c.m('A1'), expected: () => RTH, tol: 0.02, report: true }] },
    { id: 'power', label: 'Maximum power transfer', build: () => thev('load'), spec: { kind: 'op' },
      sweeps: [{ id: 'p', x: { part: 'RL', key: 'r', from: 100, to: 10000, log: true, ppd: 12 }, y: [{ k: 'v', get: c => c.m('VM1') }, { k: 'p', get: (c, r) => c.m('VM1') ** 2 / r.x }] }],
      charts: [{ id: 'pl', title: 'Load power against load resistance', x: 'Load resistance (Ω)', y: 'Power (mW)', logx: true, series: c => { const s = c.S('p'); return s ? [{ name: 'P', x: s.rows.map(r => r.x), y: s.rows.map(r => r.vals.p * 1e3), points: true, line: true }] : []; } }],
      results: [{ k: 'rlopt', label: 'Load resistance for maximum power', unit: 'Ω', measured: c => { const r = c.S('p').rows; let k = 0; r.forEach((q, i) => { if (q.vals.p > r[k].vals.p) k = i; }); const a = r[Math.max(k - 1, 0)], b = r[k], d = r[Math.min(k + 1, r.length - 1)]; const x = [Math.log(a.x), Math.log(b.x), Math.log(d.x)], y = [a.vals.p, b.vals.p, d.vals.p], den = y[0] - 2 * y[1] + y[2]; return Math.exp(x[1] + (den ? 0.5 * (y[0] - y[2]) / den : 0) * (x[1] - x[0])); }, expected: () => RTH, tol: 0.08, report: true },
        { k: 'pmax', label: 'Maximum power', unit: 'W', measured: c => Math.max(...c.S('p').rows.map(r => r.vals.p)), expected: () => VTH * VTH / (4 * RTH), tol: 0.05, report: true }] }] });

/* ---------------- 1.15 RC and RL step response ---------------- */
const stepTau = (c, pin, srcPin, falling) => { const w = c.wave(pin), s = c.wave(srcPin); const st = V.M.crossings(s.t, s.y, (V.M.minmax(s.t, s.y, 0, 1e9)[0] + V.M.minmax(s.t, s.y, 0, 1e9)[1]) / 2, true); const t0 = st.find(t => t > s.t[s.t.length - 1] * 0.25) || st[0]; const [lo, hi] = V.M.minmax(w.t, w.y, 0, 1e9); const j = Array.from(w.t).findIndex(t => t >= t0); let ylo = w.y[j - 1 >= 0 ? j - 1 : 0]; const yfin = hi; const tgt = ylo + 0.6321 * (yfin - ylo); for (let i = j; i < w.t.length; i++) if (w.y[i] >= tgt) { const f = (tgt - w.y[i - 1]) / (w.y[i] - w.y[i - 1]); return w.t[i - 1] + f * (w.t[i] - w.t[i - 1]) - t0; } return NaN; };
register({ id: '1.15', lab: 1, no: 15, optional: true, title: 'Step response of RC and RL circuits', kind: 'circuit',
  aim: 'Observe the response of series RC and RL circuits to a square wave and measure the time constants.',
  apparatus: ['Function generator (square wave)', 'R = 10 kΩ, C = 10 nF', 'R = 470 Ω, L = 100 mH', 'CRO'],
  theory: ['In an RC circuit the capacitor voltage rises as v = V(1 − e^(−t/RC)); the time constant is τ = RC, the time to reach 63.2 % of the final value.', 'In an RL circuit the current rises as i = (V/R)(1 − e^(−t/τ)) with τ = L/R. The voltage across R follows the current.', 'The 10–90 % rise time is 2.2 τ.'],
  procedure: ['Set the generator to a 0–5 V square wave at 1 kHz and connect the RC network.', 'Display the source and capacitor voltage on the CRO.', 'Measure the time from the rising edge to 63.2 % of the final value, giving τ.', 'Repeat for the RL network at 500 Hz, observing the voltage across the resistor.'],
  viva: [['How long for a capacitor to charge to 99 %?', 'About five time constants.'], ['What does the inductor do at the instant of switching?', 'It opposes the change; the current starts at zero.'], ['What is the relation between rise time and τ?', 'tr = 2.2 τ.']],
  table: [{ k: 'ckt', label: 'Circuit' }, { k: 'tau', label: 'τ measured', unit: 's' }, { k: 'tau0', label: 'τ calculated', unit: 's' }],
  stages: [
    { id: 'rc', label: 'RC network', build() { const b = Builder(); b.part('FG1', 'fg', { wave: 'square', f: 1000, vpp: 5, off: 2.5, duty: 50, rout: 0.01 }).part('R1', 'res', { r: 10000 }).part('C1', 'cap', { c: 1e-8 }); b.gnd('FG1.COM C1.2').net('FG1.OUT R1.1').net('R1.2 C1.1'); const m = b.model(); m.probes = { ch1: 'FG1.OUT', ch2: 'C1.1' }; return m; }, spec: { kind: 'tran', tstop: 0.006, dtmax: 2e-6, wstart: 0, uic: false },
      charts: [{ id: 'w', title: 'Source and capacitor voltage', x: 'Time (ms)', y: 'Voltage (V)', series: c => { const a = c.wave('FG1.OUT'), b = c.wave('C1.1'); return [{ name: 'Source', x: Array.from(a.t, t => t * 1e3), y: Array.from(a.y) }, { name: 'Capacitor', x: Array.from(b.t, t => t * 1e3), y: Array.from(b.y) }]; } }],
      results: [{ k: 'tau', label: 'Time constant RC', unit: 's', measured: c => stepTau(c, 'C1.1', 'FG1.OUT'), expected: c => c.p('R1', 'r') * c.p('C1', 'c'), tol: 0.04, report: true }] },
    { id: 'rl', label: 'RL network', build() { const b = Builder(); b.part('FG1', 'fg', { wave: 'square', f: 500, vpp: 5, off: 2.5, duty: 50, rout: 0.01 }).part('L1', 'ind', { l: 0.1, rdc: 1 }).part('R1', 'res', { r: 470 }); b.gnd('FG1.COM R1.2').net('FG1.OUT L1.1').net('L1.2 R1.1'); const m = b.model(); m.probes = { ch1: 'FG1.OUT', ch2: 'R1.1' }; return m; }, spec: { kind: 'tran', tstop: 0.01, dtmax: 5e-6, wstart: 0 },
      charts: [{ id: 'w', title: 'Source and resistor voltage', x: 'Time (ms)', y: 'Voltage (V)', series: c => { const a = c.wave('FG1.OUT'), b = c.wave('R1.1'); return [{ name: 'Source', x: Array.from(a.t, t => t * 1e3), y: Array.from(a.y) }, { name: 'Across R', x: Array.from(b.t, t => t * 1e3), y: Array.from(b.y) }]; } }],
      results: [{ k: 'tau', label: 'Time constant L/R', unit: 's', measured: c => stepTau(c, 'R1.1', 'FG1.OUT'), expected: c => c.p('L1', 'l') / (c.p('R1', 'r') + c.p('L1', 'rdc')), tol: 0.05, report: true }] }] });

/* ---------------- 1.16 series RLC resonance ---------------- */
register({ id: '1.16', lab: 1, no: 16, optional: true, title: 'Series RLC resonance, bandwidth and Q', kind: 'circuit',
  aim: 'Plot the frequency response of a series RLC circuit and find the resonant frequency, bandwidth and quality factor.',
  apparatus: ['Function generator', 'L = 10 mH, C = 100 nF, R = 22 Ω', 'Voltmeter or CRO'],
  theory: ['At resonance XL = XC and the current is limited only by the total resistance: f0 = 1/(2π√(LC)).', 'The half-power bandwidth is BW = f2 − f1 = R/(2πL), and the quality factor is Q = f0/BW = 2πf0L/R.', 'The loop resistance is R plus the coil’s winding resistance. The generator voltage must be held constant at the circuit input (check it on the second channel) because its 50 Ω output resistance would otherwise load the resonant circuit.'],
  procedure: ['Connect the generator, inductor, capacitor and resistor in series and set the generator to 2 V peak to peak.', 'At each frequency re-adjust the generator so that the input to the circuit stays at 2 V peak to peak, then measure the voltage across R at frequencies from 500 Hz to 50 kHz, taking more readings near the peak.', 'Plot voltage (or current) against frequency on a log axis.', 'Find f0 at the peak and f1 and f2 where the voltage falls to 70.7 % of the peak, then calculate BW and Q.'],
  viva: [['What is the phase angle at resonance?', 'Zero; the circuit is purely resistive.'], ['What happens to Q if R is doubled?', 'It is roughly halved and the response broadens.'], ['What are the voltages across L and C at resonance?', 'Each equals Q times the supply voltage and they are opposite in phase.']],
  table: [{ k: 'f', label: 'f', unit: 'Hz' }, { k: 'v', label: 'VR', unit: 'V' }],
  build() { const b = Builder(); b.part('FG1', 'fg', { wave: 'sine', f: 5000, vpp: 2 }).part('L1', 'ind', { l: 0.01, rdc: 5 }).part('C1', 'cap', { c: 1e-7 }).part('R1', 'res', { r: 22 }); b.gnd('FG1.COM R1.2').net('FG1.OUT L1.1').net('L1.2 C1.1').net('C1.2 R1.1'); const m = b.model(); m.probes = { ch1: 'R1.1', ch2: 'FG1.OUT' }; return m; },
  spec: { kind: 'ac', freqs: V.logspace(500, 50000, 60) },
  charts: [{ id: 'bode', title: 'Series RLC: voltage across R', x: 'Frequency (Hz)', y: 'Gain (dB)', logx: true, series: c => { const b = c.bode('FG1.OUT', 'R1.1'); return b ? [{ name: 'VR / Vgen', x: Array.from(b.f), y: b.g }] : []; } }],
  results: (() => { const bw = c => B.bw(c.bode('FG1.OUT', 'R1.1')); const rt = c => c.p('R1', 'r') + c.p('L1', 'rdc'); const f0 = c => 1 / (2 * Math.PI * Math.sqrt(c.p('L1', 'l') * c.p('C1', 'c')));
    return [{ k: 'f0', label: 'Resonant frequency', unit: 'Hz', measured: c => bw(c).f0, expected: f0, tol: 0.01, report: true },
      { k: 'bw', label: 'Half-power bandwidth', unit: 'Hz', measured: c => bw(c).bw, expected: c => rt(c) / (2 * Math.PI * c.p('L1', 'l')), tol: 0.05, report: true },
      { k: 'q', label: 'Quality factor', measured: c => bw(c).q, expected: c => 2 * Math.PI * f0(c) * c.p('L1', 'l') / rt(c), tol: 0.06, report: true }]; })() });
});
