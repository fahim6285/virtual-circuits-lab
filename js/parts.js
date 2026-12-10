/* Part library: pins, parameters, ratings and circuit builders (shared by schematic, breadboard, bench and solver). */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js')); else root.PARTS = factory(root.VCE); })(typeof self !== 'undefined' ? self : this, function (V) {
'use strict';
const P = (n, x, y, label, role) => ({ n, x, y, label: label || n, role: role || '' });
const DIO = { '1N4007': { is: 7.69e-11, n: 1.45, rs: 0.0342 }, '1N4148': { is: 2.52e-9, n: 1.752, rs: 0.568 }, '1N5819': { is: 1.5e-6, n: 1.05, rs: 0.05 } };
const LED = { red: { is: 1.2e-18, n: 2, rs: 5, vf: 1.9 }, green: { is: 1.5e-19, n: 2, rs: 5, vf: 2.1 }, blue: { is: 1e-26, n: 2.6, rs: 5, vf: 3.0 } };
const NPN = { BC547: { is: 1.8e-14, bf: 300, br: 4, vaf: 80 }, '2N2222': { is: 1e-14, bf: 255, br: 6, vaf: 75 }, '2N3904': { is: 6.7e-15, bf: 416, br: 7, vaf: 74 }, SL100: { is: 1e-14, bf: 100, br: 4, vaf: 100 } };
const PNP = { BC557: { is: 2e-14, bf: 250, br: 4, vaf: 50 }, '2N2907': { is: 1e-14, bf: 200, br: 5, vaf: 60 } };
const OA = { LM741: { a0: 2e5, gbw: 1e6, sr: 0.5e6, drop: 1.5, rin: 2e6, rout: 75 }, TL081: { a0: 2e5, gbw: 3e6, sr: 13e6, drop: 1.5, rin: 1e9, rout: 100 }, LM358: { a0: 1e5, gbw: 1e6, sr: 0.3e6, drop: 1.5, rin: 2e6, rout: 75 } };
const N = (k, label, unit, o) => Object.assign({ k, label, type: 'num', unit }, o || {});
const S = (k, label, options, o) => Object.assign({ k, label, type: 'sel', options }, o || {});
const B = (k, label, o) => Object.assign({ k, label, type: 'bool' }, o || {});

const DEFS = {
  gnd: { name: 'Ground', cat: 'Sources', ref: 'GND', pins: [P('G', 0, 0)], defaults: {}, fields: [], pinout: ['Reference node (0 V)'], rating: 'Common return for supplies, generators and meters' },
  psu: { name: 'Regulated power supply', cat: 'Sources', ref: 'PS', pins: [P('+', 0, -30, '+', 'red'), P('-', 0, 30, '−', 'black')], defaults: { v: 12, ilim: 0.5 }, fields: [N('v', 'Output voltage', 'V', { min: 0, max: 30, step: 0.1 }), N('ilim', 'Current limit', 'A', { min: 0.01, max: 3, step: 0.01 })], pinout: ['+ red terminal', '− black terminal (floating output: connect to ground)'], rating: '0–30 V, 0–3 A, CV/CC. Current limit protects against shorts.' },
  dcsup: { name: 'DC supply 0-250 V', cat: 'Sources', ref: 'DC', pins: [P('+', 0, -30, '+', 'red'), P('-', 0, 30, '−', 'black')], defaults: { v: 220, ilim: 20 }, fields: [N('v', 'Output voltage', 'V', { min: 0, max: 250, step: 1 }), N('ilim', 'Current limit', 'A', { min: 0.1, max: 30 })], pinout: ['+ red', '− black'], rating: '0–250 V, 20 A, for machine experiments' },
  fg: { name: 'Function generator', cat: 'Sources', ref: 'FG', pins: [P('OUT', 0, -30, 'OUT', 'red'), P('COM', 0, 30, 'COM', 'black')], defaults: { wave: 'sine', f: 1000, vpp: 2, off: 0, duty: 50, rout: 50, acph: 0 }, fields: [S('wave', 'Waveform', ['sine', 'square', 'tri', 'trig']), N('f', 'Frequency', 'Hz', { min: 0.1, max: 2e6 }), N('vpp', 'Amplitude (peak-peak)', 'V', { min: 0, max: 20 }), N('off', 'DC offset', 'V', { min: -10, max: 10 }), N('duty', 'Duty / symmetry', '%', { min: 5, max: 95 })], pinout: ['OUT signal (50 Ω source)', 'COM floating return'], rating: '0.1 Hz–2 MHz, 20 Vpp open circuit, 50 Ω output' },
  acsrc: { name: 'AC mains variac', cat: 'Sources', ref: 'AC', pins: [P('L', 0, -30, 'L', 'red'), P('N', 0, 30, 'N', 'black')], defaults: { v: 230, f: 50 }, fields: [N('v', 'Output (RMS)', 'V', { min: 0, max: 270 }), N('f', 'Frequency', 'Hz', { min: 40, max: 70 })], pinout: ['L live', 'N neutral'], rating: '0–270 V, 50 Hz, isolated training source' },
  isrc: { name: 'DC current source', cat: 'Sources', ref: 'IS', pins: [P('+', 0, -30, '+', 'red'), P('-', 0, 30, '−', 'black')], defaults: { i: 0.001 }, fields: [N('i', 'Current', 'A', { min: 0, max: 1 })], pinout: ['+ current leaves here', '− return'], rating: 'Ideal source with 100 V compliance' },
  res: { name: 'Resistor', cat: 'Passive', ref: 'R', pins: [P('1', -40, 0), P('2', 40, 0)], defaults: { r: 1000, tol: 5, w: 0.25 }, fields: [N('r', 'Resistance', 'Ω', { min: 0.01 }), S('tol', 'Tolerance', [1, 2, 5, 10]), N('w', 'Power rating', 'W', { min: 0.05 })], pinout: ['Pins 1 and 2 are interchangeable'], rating: 'Carbon film, 0.25 W, ±5 %' },
  rheo: { name: 'Rheostat', cat: 'Passive', ref: 'RH', pins: [P('1', -40, 0), P('2', 40, 0)], defaults: { r: 10, rmax: 25, w: 100 }, fields: [N('r', 'Setting', 'Ω', { min: 0, max: 5000 }), N('rmax', 'Maximum', 'Ω', { min: 1 })], pinout: ['Sliding-contact rheostat'], rating: 'Wire-wound, 5 A' },
  pot: { name: 'Potentiometer', cat: 'Passive', ref: 'RV', pins: [P('A', -40, 0), P('W', 0, -30, 'W'), P('B', 40, 0)], defaults: { r: 10000, pos: 0.5 }, fields: [N('r', 'Total resistance', 'Ω', { min: 1 }), N('pos', 'Wiper position', '', { min: 0, max: 1, step: 0.01 })], pinout: ['A one end', 'W wiper', 'B other end'], rating: 'Linear taper, 0.5 W' },
  cap: { name: 'Capacitor', cat: 'Passive', ref: 'C', pins: [P('1', -40, 0), P('2', 40, 0)], defaults: { c: 1e-7 }, fields: [N('c', 'Capacitance', 'F', { min: 1e-12 })], pinout: ['Non-polarised'], rating: 'Ceramic / film, 50 V' },
  ecap: { name: 'Electrolytic capacitor', cat: 'Passive', ref: 'C', pins: [P('+', -40, 0, '+'), P('-', 40, 0, '−')], defaults: { c: 1e-4, vr: 25 }, fields: [N('c', 'Capacitance', 'F', { min: 1e-9 }), N('vr', 'Voltage rating', 'V', { min: 6 })], pinout: ['+ longer lead (anode)', '− stripe side'], rating: 'Polarised: reverse voltage over 1 V is a fault' },
  vcap: { name: 'Variable capacitor', cat: 'Passive', ref: 'VC', pins: [P('1', -40, 0), P('2', 40, 0)], defaults: { c: 1e-10, cmin: 1e-11, cmax: 4e-10 }, fields: [N('c', 'Capacitance', 'F', { min: 1e-12 })], pinout: ['Stator / rotor'], rating: 'Air-gang 10–400 pF' },
  ind: { name: 'Inductor / coil', cat: 'Passive', ref: 'L', pins: [P('1', -40, 0), P('2', 40, 0)], defaults: { l: 0.01, rdc: 1 }, fields: [N('l', 'Inductance', 'H', { min: 1e-9 }), N('rdc', 'Winding resistance', 'Ω', { min: 0 })], pinout: ['Pins interchangeable'], rating: 'Air or ferrite core wound coil' },
  sw_spst: { name: 'SPST switch', cat: 'Switches', ref: 'S', pins: [P('1', -30, 0), P('2', 30, 0)], defaults: { closed: false }, fields: [B('closed', 'Closed')], pinout: ['Single pole, single throw'], rating: '2 A / 250 V' },
  sw_spdt: { name: 'SPDT switch', cat: 'Switches', ref: 'S', pins: [P('C', -30, 0, 'C'), P('A', 30, -10, 'A'), P('B', 30, 10, 'B')], defaults: { pos: 'A' }, fields: [S('pos', 'Position', ['A', 'B'])], pinout: ['C common', 'A / B throws'], rating: '2 A / 250 V' },
  sw_dpdt: { name: 'DPDT switch', cat: 'Switches', ref: 'S', pins: [P('C1', -30, -20, 'C1'), P('A1', 30, -30, 'A1'), P('B1', 30, -10, 'B1'), P('C2', -30, 20, 'C2'), P('A2', 30, 10, 'A2'), P('B2', 30, 30, 'B2')], defaults: { pos: 'A' }, fields: [S('pos', 'Position', ['A', 'B'])], pinout: ['Two poles move together', 'C1/C2 commons'], rating: '2 A / 250 V' },
  sw_dip4: { name: 'DIP switch (4)', cat: 'Switches', ref: 'DS', pins: [P('1', -40, -30), P('2', -40, -10), P('3', -40, 10), P('4', -40, 30), P('8', 40, -30), P('7', 40, -10), P('6', 40, 10), P('5', 40, 30)], defaults: { bits: [0, 0, 0, 0] }, fields: [], pinout: ['Switch k joins pin k to pin 9−k'], rating: '25 mA, 24 V' },
  push: { name: 'Push button', cat: 'Switches', ref: 'PB', pins: [P('1', -30, 0), P('2', 30, 0)], defaults: { closed: false }, fields: [B('closed', 'Pressed')], pinout: ['Normally open'], rating: '50 mA' },
  relay: { name: 'Relay (SPDT, 12 V)', cat: 'Switches', ref: 'K', pins: [P('C1', -40, -20, 'Coil+'), P('C2', -40, 20, 'Coil−'), P('COM', 40, 0, 'COM'), P('NO', 40, -20, 'NO'), P('NC', 40, 20, 'NC')], defaults: { vc: 12, rc: 400, l: 0.5 }, fields: [N('vc', 'Coil voltage', 'V', { min: 3 }), N('rc', 'Coil resistance', 'Ω', { min: 10 }), N('l', 'Coil inductance', 'H', { min: 0.01 })], pinout: ['Coil 12 V / 400 Ω', 'COM / NO / NC contacts'], rating: 'Contacts 5 A / 250 V, pull-in 75 % of rated, drop-out 20 %' },
  xfmr: { name: 'Transformer 1φ', cat: 'Magnetics', ref: 'T', pins: [P('P1', -40, -30, 'P1'), P('P2', -40, 30, 'P2'), P('S1', 40, -30, 'S1'), P('S2', 40, 30, 'S2')], defaults: { v1: 230, v2: 115, r1: 0.6, x1: 0.9, r2: 0.15, x2: 0.225, rc: 1500, xm: 942, f0: 50, ct: false }, fields: [N('v1', 'Primary rating', 'V', { min: 1 }), N('v2', 'Secondary rating', 'V', { min: 1 })], pinout: ['P1–P2 primary 230 V', 'S1–S2 secondary 115 V'], rating: '1 kVA, 230/115 V, 50 Hz' },
  xfmr_ct: { name: 'Transformer, centre-tapped', cat: 'Magnetics', ref: 'T', pins: [P('P1', -40, -30, 'P1'), P('P2', -40, 30, 'P2'), P('S1', 40, -30, 'S1'), P('CT', 40, 0, 'CT'), P('S2', 40, 30, 'S2')], defaults: { v1: 230, v2: 24, r1: 6, x1: 6, r2: 0.4, x2: 0.4, rc: 8000, xm: 8000, f0: 50, ct: true }, fields: [N('v1', 'Primary rating', 'V', { min: 1 }), N('v2', 'Secondary rating (end to end)', 'V', { min: 1 })], pinout: ['S1–S2 full secondary, CT centre tap'], rating: '30 VA, 230 V / 12-0-12 V' },
  dio: { name: 'Diode', cat: 'Diodes', ref: 'D', pins: [P('A', -30, 0, 'A'), P('K', 30, 0, 'K')], defaults: { model: '1N4007' }, fields: [S('model', 'Type', Object.keys(DIO))], pinout: ['A anode', 'K cathode (band)'], rating: '1N4007: 1000 V, 1 A | 1N4148: 100 V, 200 mA | 1N5819: 40 V, 1 A' },
  zener: { name: 'Zener diode', cat: 'Diodes', ref: 'DZ', pins: [P('A', -30, 0, 'A'), P('K', 30, 0, 'K')], defaults: { vz: 5.1, izt: 5e-3, pz: 0.5 }, fields: [N('vz', 'Zener voltage', 'V', { min: 2.4, max: 30 }), N('izt', 'Test current', 'A', { min: 1e-4 })], pinout: ['A anode', 'K cathode (band)'], rating: 'BZX55 series, 500 mW' },
  led: { name: 'LED', cat: 'Diodes', ref: 'LED', pins: [P('A', -30, 0, 'A'), P('K', 30, 0, 'K')], defaults: { color: 'red' }, fields: [S('color', 'Colour', Object.keys(LED))], pinout: ['A anode (long lead)', 'K cathode (flat side)'], rating: '30 mA max, Vf about 2 V' },
  photod: { name: 'Photodiode', cat: 'Diodes', ref: 'PD', pins: [P('A', -30, 0, 'A'), P('K', 30, 0, 'K')], defaults: { lux: 500 }, fields: [N('lux', 'Illuminance', 'lux', { min: 0, max: 10000 })], pinout: ['A anode', 'K cathode (marked)'], rating: 'Reverse bias operation, 32 V' },
  bjt_n: { name: 'NPN transistor', cat: 'Transistors', ref: 'Q', pins: [P('C', 10, -30, 'C'), P('B', -30, 0, 'B'), P('E', 10, 30, 'E')], defaults: { model: 'BC547', bf: 300 }, fields: [S('model', 'Type', Object.keys(NPN)), N('bf', 'Current gain hFE', '', { min: 20, max: 800 })], pinout: ['TO-92 flat face toward you: E B C (left to right)', 'C collector, B base, E emitter'], rating: 'BC547: Vceo 45 V, Ic 100 mA, 500 mW' },
  bjt_p: { name: 'PNP transistor', cat: 'Transistors', ref: 'Q', pins: [P('C', 10, -30, 'C'), P('B', -30, 0, 'B'), P('E', 10, 30, 'E')], defaults: { model: 'BC557', bf: 250 }, fields: [S('model', 'Type', Object.keys(PNP)), N('bf', 'Current gain hFE', '', { min: 20, max: 800 })], pinout: ['TO-92 flat face toward you: E B C (left to right)'], rating: 'BC557: Vceo −45 V, Ic −100 mA, 500 mW' },
  phototr: { name: 'Phototransistor', cat: 'Transistors', ref: 'PT', pins: [P('C', 10, -30, 'C'), P('B', -30, 0, 'B'), P('E', 10, 30, 'E')], defaults: { lux: 500, bf: 300 }, fields: [N('lux', 'Illuminance', 'lux', { min: 0, max: 10000 }), N('bf', 'Current gain', '', { min: 50, max: 800 })], pinout: ['Two-lead use: C and E (base open)', 'Short lead: emitter'], rating: 'Vceo 30 V, Ic 20 mA' },
  jfet_n: { name: 'N-channel JFET', cat: 'Transistors', ref: 'J', pins: [P('D', 10, -30, 'D'), P('G', -30, 0, 'G'), P('S', 10, 30, 'S')], defaults: { idss: 8e-3, vp: -3.5, lambda: 0.01 }, fields: [N('idss', 'IDSS', 'A', { min: 1e-4 }), N('vp', 'Pinch-off VP', 'V', { min: -10, max: -0.5 }), N('lambda', 'λ', '1/V', { min: 0, max: 0.1 })], pinout: ['TO-92: D G S'], rating: 'BFW10-class: VDS 30 V, IDSS 8 mA' },
  mos_n: { name: 'N-channel MOSFET', cat: 'Transistors', ref: 'M', pins: [P('D', 10, -30, 'D'), P('G', -30, 0, 'G'), P('S', 10, 30, 'S')], defaults: { vt: 2, kp: 0.02, lambda: 0.02 }, fields: [N('vt', 'Threshold VT', 'V', { min: 0.3, max: 6 }), N('kp', 'K (mA/V² as A/V²)', 'A/V²', { min: 1e-4 }), N('lambda', 'λ', '1/V', { min: 0, max: 0.2 })], pinout: ['TO-92: S G D (check data sheet)', 'Static sensitive: gate can be damaged above ±20 V'], rating: 'Low-power enhancement, 60 V, 200 mA' },
  mos_p: { name: 'P-channel MOSFET', cat: 'Transistors', ref: 'M', pins: [P('D', 10, -30, 'D'), P('G', -30, 0, 'G'), P('S', 10, 30, 'S')], defaults: { vt: 2, kp: 0.02, lambda: 0.02 }, fields: [N('vt', 'Threshold |VT|', 'V', { min: 0.3, max: 6 }), N('kp', 'K', 'A/V²', { min: 1e-4 })], pinout: ['S at the most positive supply'], rating: '−60 V, −200 mA' },
  scr: { name: 'SCR (thyristor)', cat: 'Thyristors', ref: 'SCR', pins: [P('A', 0, -30, 'A'), P('K', 0, 30, 'K'), P('G', -30, 10, 'G')], defaults: { igt: 2e-4, ih: 5e-3 }, fields: [N('igt', 'Gate trigger IGT', 'A', { min: 1e-5 }), N('ih', 'Holding IH', 'A', { min: 1e-3 })], pinout: ['TO-92: K G A', 'A anode, K cathode, G gate'], rating: '0.8 A, 400 V, IGT 0.2 mA' },
  ujt: { name: 'UJT', cat: 'Thyristors', ref: 'UJT', pins: [P('E', -30, 0, 'E'), P('B2', 10, -30, 'B2'), P('B1', 10, 30, 'B1')], defaults: { eta: 0.6, rbb: 5000, ip: 5e-6, iv: 4e-3 }, fields: [N('eta', 'Intrinsic stand-off η', '', { min: 0.4, max: 0.85, step: 0.01 }), N('rbb', 'Interbase RBB', 'Ω', { min: 2000 })], pinout: ['TO-18: E B1 B2 (tab at B1)'], rating: '2N2646 class: η 0.56–0.75, RBB 4.7–9.1 kΩ' },
  opamp: { name: 'Op-amp', cat: 'ICs', ref: 'U', pins: [P('IN-', -40, -10, '−'), P('IN+', -40, 10, '+'), P('OUT', 50, 0, 'OUT'), P('V+', 0, -30, 'V+'), P('V-', 0, 30, 'V−')], defaults: { model: 'LM741', vos: 0 }, fields: [S('model', 'Type', Object.keys(OA)), N('vos', 'Input offset', 'V', { min: -0.01, max: 0.01 })], pinout: ['DIP-8 741: 2 IN−, 3 IN+, 6 OUT, 7 V+, 4 V−', 'Pins 1, 5, 8 are offset null / not used'], rating: '±18 V max supply, 741: GBW 1 MHz, SR 0.5 V/µs' },
  ic555: { name: '555 timer', cat: 'ICs', ref: 'U', pins: [P('TRIG', -50, -30, 'TRIG 2'), P('THR', -50, 0, 'THR 6'), P('CTRL', -50, 30, 'CTRL 5'), P('OUT', 50, -20, 'OUT 3'), P('DIS', 50, 20, 'DIS 7'), P('VCC', -10, -60, 'VCC 8'), P('RST', 10, -60, 'RST 4'), P('GND', 0, 60, 'GND 1')], defaults: {}, fields: [], pinout: ['DIP-8: 1 GND, 2 TRIG, 3 OUT, 4 RESET, 5 CTRL, 6 THR, 7 DIS, 8 VCC'], rating: 'NE555: 4.5–16 V, 200 mA output' },
  ammeter: { name: 'Ammeter', cat: 'Instruments', ref: 'A', pins: [P('+', -30, 0, '+', 'red'), P('-', 30, 0, '−', 'black')], defaults: { range: 1 }, fields: [N('range', 'Range', 'A', { min: 1e-6, max: 10 })], pinout: ['Connect in SERIES with the load', '+ toward the positive supply'], rating: 'Burden 0.1 Ω. Never connect across a supply' },
  voltmeter: { name: 'Voltmeter', cat: 'Instruments', ref: 'VM', pins: [P('+', -30, 0, '+', 'red'), P('-', 30, 0, '−', 'black')], defaults: { kind: 'digital', range: 30 }, fields: [S('kind', 'Type', ['digital', 'analog']), N('range', 'Range', 'V', { min: 0.1 })], pinout: ['Connect in PARALLEL across the element'], rating: 'Digital 10 MΩ, analog 20 kΩ/V' },
  dmm: { name: 'Digital multimeter', cat: 'Instruments', ref: 'DMM', pins: [P('V', -40, -10, 'V Ω', 'red'), P('COM', -40, 10, 'COM', 'black')], defaults: { mode: 'dcv' }, fields: [S('mode', 'Function', ['dcv', 'acv', 'dca', 'ohm', 'diode', 'cont'])], pinout: ['Red lead: V/Ω/A jack', 'Black lead: COM'], rating: '10 MΩ input (V), 0.1 Ω burden (A), 0.4 V test (Ω), 1 mA diode test' },
  wattmeter: { name: 'Wattmeter', cat: 'Instruments', ref: 'W', pins: [P('I1', -40, -10, 'I+'), P('I2', 40, -10, 'I−'), P('V1', -40, 10, 'V+'), P('V2', 40, 10, 'V−')], defaults: {}, fields: [], pinout: ['I+ / I− current coil in series', 'V+ / V− pressure coil across the load'], rating: '5 A, 300 V, 0.2 PF capable' },
  dcm: { name: 'DC shunt motor', cat: 'Machines', ref: 'M', pins: [P('A1', -20, -40, 'A1'), P('A2', 20, -40, 'A2'), P('F1', -20, 40, 'F1'), P('F2', 20, 40, 'F2')], defaults: { ra: 1.2, rf: 220, load: 0 }, fields: [N('load', 'Brake load S1−S2', 'kg', { min: 0, max: 15, step: 0.1 }), N('ra', 'Armature resistance', 'Ω', { min: 0.1 })], pinout: ['A1–A2 armature, F1–F2 shunt field'], rating: '3 HP, 220 V, 12 A, 1500 rpm, field 1 A' },
  breadboard: { name: 'Solderless breadboard', cat: 'Hardware', ref: 'BB', pins: [], defaults: {}, fields: [], pinout: ['Strips: five holes per column connected, rails run the full length', 'Centre channel isolates the two halves of every column'], rating: '830 tie points, 0.1 in pitch' },
  pcb: { name: 'Training PCB', cat: 'Hardware', ref: 'PCB', pins: [], defaults: {}, fields: [], pinout: ['Single-sided copper, plated through holes'], rating: 'FR4, 1.6 mm' }
};
const ORDER = ['Sources', 'Passive', 'Switches', 'Magnetics', 'Diodes', 'Transistors', 'Thyristors', 'ICs', 'Instruments', 'Machines', 'Hardware'];

function defaults(type) { const d = DEFS[type]; return JSON.parse(JSON.stringify(d.defaults)); }
function pinMap(type) { const m = {}; for (const p of DEFS[type].pins) m[p.n] = p; return m; }

/* ---- builders: c = {id,p,n(pin)->node,nl,V,internal(base),reg} ---- */
const SW_ON = 1e-3, SW_OFF = 1e9;
const BUILD = {
  gnd(c) { c.nl.add(new V.R(c.id + '.g', c.n('G'), 0, 1e-6)); },
  psu(c) { const e = new V.Psu(c.id, c.n('+'), c.n('-'), c.p.v, c.p.ilim); c.nl.add(e); c.reg.src = e; },
  dcsup(c) { c.nl.add(new V.Psu(c.id, c.n('+'), c.n('-'), c.p.v, c.p.ilim, 0.05)); },
  fg(c) { const p = c.p, per = 1 / p.f; let w = { type: p.wave === 'tri' ? 'tri' : p.wave, off: p.off, amp: p.vpp / 2, f: p.f, duty: p.duty / 100, sym: p.duty / 100, acph: p.acph }; if (p.wave === 'trig') w = { type: 'pulse', v1: p.off + p.vpp / 2, v2: p.off - p.vpp / 2, delay: per * 0.05, tr: per * 1e-3, tf: per * 1e-3, pw: per * p.duty / 100, per, ac: p.vpp / 2, acph: p.acph }; c.nl.add(new V.Vsrc(c.id, c.n('OUT'), c.n('COM'), w, p.rout)); },
  acsrc(c) { c.nl.add(new V.Vsrc(c.id, c.n('L'), c.n('N'), { type: 'sine', off: 0, amp: c.p.v * Math.SQRT2, f: c.p.f }, 0.3)); },
  isrc(c) { c.nl.add(new V.Isrc(c.id, c.n('+'), c.n('-'), { type: 'dc', v: -c.p.i })); },
  res(c) { c.nl.add(new V.R(c.id, c.n('1'), c.n('2'), c.p.r)); },
  rheo(c) { c.nl.add(new V.R(c.id, c.n('1'), c.n('2'), Math.max(c.p.r, 0.01))); },
  pot(c) { const r = c.p.r, x = Math.min(Math.max(c.p.pos, 0), 1); c.nl.add(new V.R(c.id + '.a', c.n('A'), c.n('W'), Math.max(r * x, 0.01))); c.nl.add(new V.R(c.id + '.b', c.n('W'), c.n('B'), Math.max(r * (1 - x), 0.01))); },
  cap(c) { c.nl.add(new V.C(c.id, c.n('1'), c.n('2'), c.p.c)); },
  ecap(c) { c.nl.add(new V.C(c.id, c.n('+'), c.n('-'), c.p.c)); },
  vcap(c) { c.nl.add(new V.C(c.id, c.n('1'), c.n('2'), c.p.c)); },
  ind(c) { const m = c.p.rdc > 0 ? c.internal(c.id) : c.n('2'); c.nl.add(new V.L(c.id, c.n('1'), m, c.p.l)); if (c.p.rdc > 0) c.nl.add(new V.R(c.id + '.r', m, c.n('2'), c.p.rdc)); },
  sw_spst(c) { c.nl.add(new V.R(c.id, c.n('1'), c.n('2'), c.p.closed ? SW_ON : SW_OFF)); },
  push(c) { c.nl.add(new V.R(c.id, c.n('1'), c.n('2'), c.p.closed ? SW_ON : SW_OFF)); },
  sw_spdt(c) { const a = c.p.pos === 'A'; c.nl.add(new V.R(c.id + '.a', c.n('C'), c.n('A'), a ? SW_ON : SW_OFF)); c.nl.add(new V.R(c.id + '.b', c.n('C'), c.n('B'), a ? SW_OFF : SW_ON)); },
  sw_dpdt(c) { const a = c.p.pos === 'A'; for (const k of ['1', '2']) { c.nl.add(new V.R(c.id + '.a' + k, c.n('C' + k), c.n('A' + k), a ? SW_ON : SW_OFF)); c.nl.add(new V.R(c.id + '.b' + k, c.n('C' + k), c.n('B' + k), a ? SW_OFF : SW_ON)); } },
  sw_dip4(c) { for (let k = 1; k <= 4; k++) c.nl.add(new V.R(c.id + '.s' + k, c.n(String(k)), c.n(String(9 - k)), c.p.bits[k - 1] ? SW_ON : SW_OFF)); },
  relay(c) { const m = c.internal(c.id), L = new V.L(c.id + '.L', c.n('C1'), m, c.p.l); c.nl.add(L); c.nl.add(new V.R(c.id + '.rc', m, c.n('C2'), c.p.rc)); const ir = c.p.vc / c.p.rc; c.nl.add(new V.RelayC(c.id, c.n('COM'), c.n('NO'), c.n('NC'), L, { ipull: 0.75 * ir, irel: 0.2 * ir })); },
  xfmr(c) {
    const p = c.p, w = 2 * Math.PI * p.f0, lm = p.xm / w, n1 = p.v1, n2 = p.v2;
    const m1 = c.internal(c.id + 'p'), m1b = c.internal(c.id + 'q');
    c.nl.add(new V.R(c.id + '.r1', c.n('P1'), m1, p.r1)); c.nl.add(new V.L(c.id + '.l1', m1, m1b, p.x1 / w)); c.nl.add(new V.R(c.id + '.rc', m1b, c.n('P2'), p.rc));
    const wd = [{ a: m1b, b: c.n('P2'), n: n1 }];
    if (p.ct) { const s1 = c.internal(c.id + 's'), s2 = c.internal(c.id + 't'); wd.push({ a: s1, b: c.n('CT'), n: n2 / 2 }, { a: c.n('CT'), b: s2, n: n2 / 2 });
      c.nl.add(new V.R(c.id + '.r2a', c.n('S1'), s1, p.r2 / 2)); c.nl.add(new V.R(c.id + '.r2b', s2, c.n('S2'), p.r2 / 2)); }
    else { const s1 = c.internal(c.id + 's'), s1b = c.internal(c.id + 't'); c.nl.add(new V.R(c.id + '.r2', c.n('S1'), s1, p.r2)); c.nl.add(new V.L(c.id + '.l2', s1, s1b, p.x2 / w)); wd.push({ a: s1b, b: c.n('S2'), n: n2 }); }
    c.nl.add(new V.Xfmr(c.id, wd, lm, 0.999999)); c.reg.xf = true;
  },
  dio(c) { c.nl.add(new V.Diode(c.id, c.n('A'), c.n('K'), DIO[c.p.model])); },
  zener(c) { const nbv = 6; c.nl.add(new V.Diode(c.id, c.n('A'), c.n('K'), { is: 1e-14, n: 1.1, rs: 0.5, bv: c.p.vz, ibv: c.p.izt, nbv })); },
  led(c) { const m = LED[c.p.color]; c.nl.add(new V.Diode(c.id, c.n('A'), c.n('K'), { is: m.is, n: m.n, rs: m.rs })); },
  photod(c) { c.nl.add(new V.Diode(c.id, c.n('A'), c.n('K'), { is: 2e-10, n: 1.5, rs: 5, iph: c.p.lux * 5e-8, bv: 60, ibv: 1e-3, nbv: 3 })); },
  bjt_n(c) { const m = NPN[c.p.model] || NPN.BC547; c.nl.add(new V.BJT(c.id, c.n('C'), c.n('B'), c.n('E'), Object.assign({ pol: 1 }, m, { bf: c.p.bf }))); },
  bjt_p(c) { const m = PNP[c.p.model] || PNP.BC557; c.nl.add(new V.BJT(c.id, c.n('C'), c.n('B'), c.n('E'), Object.assign({ pol: -1 }, m, { bf: c.p.bf }))); },
  phototr(c) { c.nl.add(new V.BJT(c.id, c.n('C'), c.n('B'), c.n('E'), Object.assign({ pol: 1 }, NPN.BC547, { bf: c.p.bf, iph: c.p.lux * 2e-8 }))); },
  jfet_n(c) { c.nl.add(new V.FET(c.id, c.n('D'), c.n('G'), c.n('S'), { pol: 1, vto: c.p.vp, beta: c.p.idss / (c.p.vp * c.p.vp), lambda: c.p.lambda, kind: 'jfet' })); c.nl.add(new V.C(c.id + '.cgs', c.n('G'), c.n('S'), 4e-12)); c.nl.add(new V.C(c.id + '.cgd', c.n('G'), c.n('D'), 1.5e-12)); },
  mos_n(c) { c.nl.add(new V.FET(c.id, c.n('D'), c.n('G'), c.n('S'), { pol: 1, vto: c.p.vt, beta: c.p.kp / 2, lambda: c.p.lambda, kind: 'mos' })); c.nl.add(new V.C(c.id + '.cgs', c.n('G'), c.n('S'), 30e-12)); c.nl.add(new V.C(c.id + '.cgd', c.n('G'), c.n('D'), 5e-12)); },
  mos_p(c) { c.nl.add(new V.FET(c.id, c.n('D'), c.n('G'), c.n('S'), { pol: -1, vto: c.p.vt, beta: c.p.kp / 2, lambda: 0.02, kind: 'mos' })); c.nl.add(new V.C(c.id + '.cgs', c.n('G'), c.n('S'), 30e-12)); },
  scr(c) { c.nl.add(new V.SCR(c.id, c.n('A'), c.n('K'), c.n('G'), { igt: c.p.igt, ih: c.p.ih })); },
  ujt(c) { c.nl.add(new V.UJT(c.id, c.n('E'), c.n('B1'), c.n('B2'), c.internal(c.id), { eta: c.p.eta, rbb: c.p.rbb, ip: c.p.ip, iv: c.p.iv })); },
  opamp(c) { c.nl.add(new V.Opamp(c.id, c.n('IN+'), c.n('IN-'), c.n('OUT'), c.n('V+'), c.n('V-'), c.internal(c.id), Object.assign({}, OA[c.p.model], { vos: +c.p.vos || 0 }))); },
  ic555(c) { const n1 = c.internal(c.id); const v = c.n('VCC'), g = c.n('GND'), ct = c.n('CTRL');
    c.nl.add(new V.R(c.id + '.ra', v, ct, 5000)); c.nl.add(new V.R(c.id + '.rb', ct, n1, 5000)); c.nl.add(new V.R(c.id + '.rc', n1, g, 5000));
    c.nl.add(new V.Timer555(c.id, { gnd: g, trig: c.n('TRIG'), out: c.n('OUT'), rst: c.n('RST'), ctrl: ct, thr: c.n('THR'), dis: c.n('DIS'), vcc: v, n1 }, {})); },
  ammeter(c) { c.nl.add(new V.R(c.id, c.n('+'), c.n('-'), 0.1)); c.meter = { kind: 'ammeter', el: c.id }; },
  voltmeter(c) { const rv = c.p.kind === 'analog' ? 20000 * c.p.range : 1e7; c.nl.add(new V.R(c.id, c.n('+'), c.n('-'), rv)); c.meter = { kind: 'voltmeter', el: c.id, a: c.n('+'), b: c.n('-') }; },
  dmm(c) { const m = c.p.mode, a = c.n('V'), b = c.n('COM');
    if (m === 'dcv' || m === 'acv') { c.nl.add(new V.R(c.id, a, b, 1e7)); }
    else if (m === 'dca') c.nl.add(new V.R(c.id, a, b, 0.1));
    else if (m === 'ohm') { const mid = c.internal(c.id); c.nl.add(new V.Vsrc(c.id + '.src', mid, b, { type: 'dc', v: 0.4 }, 0)); c.nl.add(new V.R(c.id, a, mid, 4000)); }
    else { const mid = c.internal(c.id); c.nl.add(new V.Vsrc(c.id + '.src', mid, b, { type: 'dc', v: m === 'cont' ? 0.4 : 3 }, 0)); c.nl.add(new V.R(c.id, a, mid, m === 'cont' ? 400 : 3000)); }
    c.meter = { kind: 'dmm', mode: m, el: c.id, a, b }; },
  wattmeter(c) { c.nl.add(new V.R(c.id + '.i', c.n('I1'), c.n('I2'), 0.02)); c.nl.add(new V.R(c.id + '.v', c.n('V1'), c.n('V2'), 5000)); c.meter = { kind: 'wattmeter', el: c.id }; },
  dcm(c) { c.nl.add(new V.Machine(c.id, c.n('A1'), c.n('A2'), c.n('F1'), c.n('F2'), { ra: c.p.ra, rf: c.p.rf, tl: c.p.load * 9.81 * 0.2 })); c.meter = { kind: 'machine', el: c.id }; },
  breadboard() {}, pcb() {}
};

/* components needing at least these pins connected for current to flow (used by the fault finder) */
const NEED = { res: ['1', '2'], cap: ['1', '2'], ecap: ['+', '-'], ind: ['1', '2'], rheo: ['1', '2'], dio: ['A', 'K'], zener: ['A', 'K'], led: ['A', 'K'], psu: ['+', '-'], dcsup: ['+', '-'], fg: ['OUT', 'COM'], ammeter: ['+', '-'], voltmeter: ['+', '-'], dmm: ['V', 'COM'], bjt_n: ['C', 'B', 'E'], bjt_p: ['C', 'B', 'E'], jfet_n: ['D', 'S'], mos_n: ['D', 'S'], mos_p: ['D', 'S'], opamp: ['IN-', 'IN+', 'OUT', 'V+', 'V-'], ic555: ['VCC', 'GND'], acsrc: ['L', 'N'], xfmr: ['P1', 'P2'], dcm: ['A1', 'A2', 'F1', 'F2'] };

return { DEFS, ORDER, DIO, LED, NPN, PNP, OA, BUILD, NEED, defaults, pinMap, SW_ON, SW_OFF };
});
