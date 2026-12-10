/* Breadboard view: parts sit in real holes, strips conduct, jumper wires and leads are drawn from the shared circuit model. */
(function () {
'use strict';
const UI = window.UI, DEFS = PARTS.DEFS, h = UI.h, svgns = UI.svgns;
const P = 14, X0 = 34, YR = { tm: 22, tp: 36, B: 0 };
const rowY = r => r < 5 ? 66 + r * P : 150 + (r - 5) * P; // a..e, f..j
const YCH = 136, RAIL_Y = { tneg: 22, tpos: 36, bpos: 238, bneg: 252 };
const colX = c => X0 + c * P;
/* footprints: pin -> [dcol,row]; w = width in columns */
const E = 4, F = 5;
const FP = {
  res: { w: 1, pins: { '1': [0, E], '2': [0, F] } }, cap: { w: 1, pins: { '1': [0, E], '2': [0, F] } }, vcap: { w: 1, pins: { '1': [0, E], '2': [0, F] } }, ecap: { w: 1, pins: { '+': [0, E], '-': [0, F] } }, ind: { w: 1, pins: { '1': [0, E], '2': [0, F] } },
  dio: { w: 1, pins: { A: [0, E], K: [0, F] } }, zener: { w: 1, pins: { A: [0, E], K: [0, F] } }, led: { w: 1, pins: { A: [0, E], K: [0, F] } }, photod: { w: 1, pins: { A: [0, E], K: [0, F] } },
  sw_spst: { w: 1, pins: { '1': [0, E], '2': [0, F] } }, push: { w: 1, pins: { '1': [0, E], '2': [0, F] } },
  bjt_n: { w: 3, pins: { E: [0, E], B: [1, E], C: [2, E] } }, bjt_p: { w: 3, pins: { E: [0, E], B: [1, E], C: [2, E] } }, phototr: { w: 3, pins: { E: [0, E], B: [1, E], C: [2, E] } },
  jfet_n: { w: 3, pins: { D: [0, E], G: [1, E], S: [2, E] } }, mos_n: { w: 3, pins: { S: [0, E], G: [1, E], D: [2, E] } }, mos_p: { w: 3, pins: { S: [0, E], G: [1, E], D: [2, E] } },
  scr: { w: 3, pins: { K: [0, E], G: [1, E], A: [2, E] } }, ujt: { w: 3, pins: { E: [0, E], B1: [1, E], B2: [2, E] } }, pot: { w: 3, pins: { A: [0, E], W: [1, E], B: [2, E] } }, sw_spdt: { w: 3, pins: { C: [0, E], A: [1, E], B: [2, E] } },
  opamp: { w: 4, dip: true, map: { '2': 'IN-', '3': 'IN+', '4': 'V-', '6': 'OUT', '7': 'V+' } }, ic555: { w: 4, dip: true, map: { '1': 'GND', '2': 'TRIG', '3': 'OUT', '4': 'RST', '5': 'CTRL', '6': 'THR', '7': 'DIS', '8': 'VCC' } }, sw_dip4: { w: 4, dip: true, map: { '1': '1', '2': '2', '3': '3', '4': '4', '5': '5', '6': '6', '7': '7', '8': '8' } }
};
for (const k of ['opamp', 'ic555', 'sw_dip4']) { const fp = FP[k]; fp.pins = {}; for (let n = 1; n <= 8; n++) { const pn = fp.map[n]; if (!pn) continue; fp.pins[pn] = n <= 4 ? [n - 1, F] : [8 - n, E]; } }
const EQUIP = new Set(['psu', 'dcsup', 'fg', 'acsrc', 'isrc', 'ammeter', 'voltmeter', 'dmm', 'wattmeter', 'dcm', 'xfmr', 'xfmr_ct', 'relay', 'rheo', 'sw_dpdt']);
const NOBOARD = new Set(['gnd', 'breadboard', 'pcb']);
const JCOL = ['#ea6a0a', '#16a34a', '#2563eb', '#e0a800', '#7c3aed', '#0891b2', '#be185d', '#8a5a3a'];
const BB = UI.BB = { P, FP, EQUIP };
/* ---------- layout ---------- */
BB.layout = function (model) {
  model.bb = model.bb || { cols: {} }; const cols = model.bb.cols; const N = MODEL.netsOf(model); const L = { parts: {}, jumpers: [], leads: [], warn: [], strips: new Map(), nodeOfPin: {}, nets: N };
  /* column allocation */
  const used = []; const occ = (c, w) => { for (let i = 0; i < w; i++) if (used[c + i]) return true; return false }; const mark = (c, w) => { for (let i = 0; i < w; i++) used[c + i] = true; };
  const mountable = model.parts.filter(p => FP[p.type]); for (const p of mountable) if (cols[p.id] != null && !occ(cols[p.id], FP[p.type].w)) mark(cols[p.id], FP[p.type].w); else delete cols[p.id];
  for (const p of mountable) if (cols[p.id] == null) { let c = 2; while (occ(c, FP[p.type].w + 2)) c++; cols[p.id] = c; mark(c, FP[p.type].w + 1); }
  let maxCol = 28; for (const p of mountable) maxCol = Math.max(maxCol, cols[p.id] + FP[p.type].w + 2); L.ncols = maxCol;
  const strip = (c, r) => 'S' + c + (r < 5 ? 't' : 'b'); const free = new Map(); const take = key => { const top = key.endsWith('t'), c = +key.slice(1, -1); const order = top ? [0, 1, 2, 3] : [9, 8, 7, 6]; const u = free.get(key) || new Set(); free.set(key, u); const lim = L.parts && L.stripLimit && L.stripLimit[key]; for (const r of order) { if (L.occupied && L.occupied.has(c + ',' + r)) continue; if (!u.has(r)) { u.add(r); return { c, r }; } } L.warn.push('Strip ' + key + ' is full'); return { c, r: order[order.length - 1] }; };
  L.occupied = new Set();
  for (const p of mountable) { const fp = FP[p.type], c0 = cols[p.id]; const rec = { id: p.id, kind: 'mount', c0, pins: {} }; for (const [pn, [dc, r]] of Object.entries(fp.pins)) { const c = c0 + dc; rec.pins[pn] = { c, r, node: strip(c, r), x: colX(c), y: rowY(r) }; L.occupied.add(c + ',' + r); L.nodeOfPin[p.id + '.' + pn] = strip(c, r); }
    /* body keep-out for TO-92 style: rows c,d (2,3) of the covered columns; DIP: rows 2 (c) and 7 (h) free */
    if (['bjt_n', 'bjt_p', 'phototr', 'jfet_n', 'mos_n', 'mos_p', 'scr', 'ujt'].includes(p.type)) for (let k = 0; k < fp.w; k++) L.occupied.add((c0 + k) + ',3'); if (['pot', 'sw_spdt'].includes(p.type)) for (let k = 0; k < fp.w; k++) { L.occupied.add((c0 + k) + ',2'); L.occupied.add((c0 + k) + ',3'); }
    if (fp.dip) for (let k = 0; k < fp.w; k++) { L.occupied.add((c0 + k) + ',3'); L.occupied.add((c0 + k) + ',6'); }
    L.parts[p.id] = rec; }
  /* equipment shelf */
  let ex = 40; const ey = 395; const equip = model.parts.filter(p => EQUIP.has(p.type) || (!FP[p.type] && !NOBOARD.has(p.type)));
  for (const p of equip) { const b = UI.partBox(p.type), w = (b.x1 - b.x0) * 1.5 + 60; const rec = { id: p.id, kind: 'equip', x: ex + (-b.x0) * 1.5 + 16, y: ey, w, pins: {} }; for (const pin of DEFS[p.type].pins) { rec.pins[pin.n] = { x: rec.x + pin.x * 1.5, y: rec.y + pin.y * 1.5, node: 'T:' + p.id + '.' + pin.n, role: pin.role, term: true }; L.nodeOfPin[p.id + '.' + pin.n] = 'T:' + p.id + '.' + pin.n; } L.parts[p.id] = rec; ex += w; }
  L.width = Math.max(colX(L.ncols) + 30, ex + 20); L.height = equip.length ? 540 : 290;
  /* rails: ground on both blue rails, one supply on both red rails (two supplies: one each) */
  const gndNet = N.nets.find(n => n.ground); L.railNet = {}; const supply = N.nets.filter(n => !n.ground && (n.pins.some(a => /^(PS|DC)\d*\.\+$/.test(a)) && n.pins.length >= 2 || (model.railNets || []).includes(n.name)));
  L.railOf = new Map(); if (gndNet) { L.railNet.tneg = gndNet; L.railNet.bneg = gndNet; L.railOf.set(gndNet.name, ['tneg', 'bneg']); }
  supply.slice(0, 2).forEach((n, i) => { const cp = supply.length > 1 ? [i ? 'bpos' : 'tpos'] : ['tpos', 'bpos']; cp.forEach(r => L.railNet[r] = n); L.railOf.set(n.name, cp); });
  const railUsed = {}; const linkCol = L.ncols - 1; const railHole = (rail, x) => { const u = railUsed[rail] = railUsed[rail] || new Set(); let c = Math.round((x - X0) / P); c = Math.max(0, Math.min(L.ncols - 2, c)); for (let d = 0; d < L.ncols; d++) for (const cc of [c + d, c - d]) { if (cc >= 0 && cc < L.ncols - 1 && !u.has(cc) && !((cc % 6) === 5)) { u.add(cc); return { x: colX(cc), y: RAIL_Y[rail], node: 'R:' + rail }; } } return { x: colX(c), y: RAIL_Y[rail], node: 'R:' + rail }; };
  for (const [nm, cp] of L.railOf) if (cp.length > 1) L.jumpers.push({ a: { x: colX(linkCol), y: RAIL_Y[cp[0]], node: 'R:' + cp[0] }, b: { x: colX(linkCol), y: RAIL_Y[cp[1]], node: 'R:' + cp[1] }, color: nm === (gndNet && gndNet.name) ? '#23272e' : '#d9262c', link: true, net: nm });
  const pickRail = (cp, e) => { const wantTop = !e.term && e.node && e.node.endsWith('t'); return cp.length === 1 ? cp[0] : cp.find(r => r[0] === (wantTop ? 't' : 'b')); };
  /* connection endpoints for each pin */
  const endpoint = (addr, towards) => { const id = addr.split('.')[0], pn = addr.slice(id.length + 1); const rec = L.parts[id]; if (!rec) return null; const pin = rec.pins[pn]; if (!pin) return null; if (rec.kind === 'equip') return { x: pin.x, y: pin.y, node: pin.node, term: true, role: pin.role }; const t = take(pin.node); return { x: colX(t.c), y: rowY(t.r), node: pin.node }; };
  const netJumps = [];
  for (const net of N.nets) {
    const pins = net.pins.filter(a => L.nodeOfPin[a] != null);
    if (net.pins.length < 2 && !net.ground) continue;
    const rail = L.railOf.get(net.name); const col = net.ground ? '#23272e' : rail ? '#d9262c' : JCOL[(+net.name.slice(1) || 0) % JCOL.length];
    if (rail) { for (const a of pins) { const e = endpoint(a); if (!e) continue; const rh = railHole(pickRail(rail, e), e.x); L[e.term ? 'leads' : 'jumpers'].push({ a: e, b: rh, color: e.term ? (e.role === 'red' ? '#d9262c' : e.role === 'black' ? '#23272e' : col) : col, net: net.name, rail: true, pin: a }); }
      for (const a of net.pins) if (L.nodeOfPin[a] == null && a.endsWith('.G')) L.nodeOfPin[a] = 'R:' + rail[0]; continue; }
    /* ordinary net: mounted strips chained left->right, equipment terminals hooked to the nearest strip */
    const mounted = [...new Set(pins.filter(a => !L.nodeOfPin[a].startsWith('T:')).map(a => L.nodeOfPin[a]))], terms = pins.filter(a => L.nodeOfPin[a].startsWith('T:'));
    const sx = k => +k.slice(1, -1); mounted.sort((a, b) => sx(a) - sx(b) || (a.endsWith('t') ? -1 : 1));
    const firstPin = k => pins.find(a => L.nodeOfPin[a] === k);
    const wires = model.wires.filter(w => N.netIndex.get(w.a) === net && w.route !== 'gnd');
    for (let i = 1; i < mounted.length; i++) { const A = endpoint(firstPin(mounted[i - 1])), B = endpoint(firstPin(mounted[i])); if (A && B) L.jumpers.push({ a: A, b: B, color: col, net: net.name, wire: (wires[i - 1] || {}).id }); }
    const hooked = {}, done = []; for (const a of terms) { const e = endpoint(a); const lc = e.role === 'red' ? '#d9262c' : e.role === 'black' ? '#23272e' : col; let tgt = null, bd = 1e9; if (mounted.length) for (const k of mounted) { if ((hooked[k] || 0) >= 2) continue; const d = Math.abs(colX(sx(k)) - e.x); if (d < bd) { bd = d; tgt = k; } }
      if (tgt) { hooked[tgt] = (hooked[tgt] || 0) + 1; L.leads.push({ a: e, b: endpoint(firstPin(tgt)), color: lc, net: net.name }); } else if (done.length) { let best = done[0]; for (const q of done) if (Math.abs(q.x - e.x) < Math.abs(best.x - e.x)) best = q; L.leads.push({ a: e, b: { x: best.x, y: best.y, node: best.node, term: true }, color: lc, net: net.name }); } else if (mounted.length) { L.warn.push('Strip full for ' + a); L.leads.push({ a: e, b: endpoint(firstPin(mounted[0])), color: lc, net: net.name }); }
      done.push({ x: e.x, y: e.y, node: e.node }); }
  }
  return L;
};
/* does the board wiring give exactly the schematic's nets? */
BB.verify = function (model, L) {
  L = L || BB.layout(model); const par = new Map(); const f = a => { if (!par.has(a)) par.set(a, a); while (par.get(a) !== a) { par.set(a, par.get(par.get(a))); a = par.get(a); } return a; }; const un = (a, b) => par.set(f(a), f(b));
  for (const j of [...L.jumpers, ...L.leads]) un(j.a.node, j.b.node);
  const problems = []; const N = L.nets;
  const compOf = a => { const n = L.nodeOfPin[a]; return n == null ? null : f(n); };
  for (const net of N.nets) { const cs = new Set(net.pins.map(compOf).filter(x => x != null)); if (cs.size > 1) problems.push(`net ${net.name} is split across ${cs.size} breadboard groups`); }
  const owner = new Map(); for (const net of N.nets) for (const a of net.pins) { const c = compOf(a); if (c == null) continue; if (owner.has(c) && owner.get(c) !== net.name) problems.push(`nets ${owner.get(c)} and ${net.name} are shorted on the board`); else owner.set(c, net.name); }
  return problems;
};
/* ---------- art ---------- */
const txt = (s, x, y, sz, c, a) => `<text x="${x}" y="${y}" font-size="${sz}" fill="${c || '#222'}" text-anchor="${a || 'middle'}" font-family="system-ui,sans-serif" font-weight="600">${UI.esc(s)}</text>`;
const leg = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#b8bec6" stroke-width="2" stroke-linecap="round"/>`;
const BAND = ['#111', '#7a3b0f', '#d22', '#f80', '#ee0', '#2a2', '#24d', '#a3a', '#888', '#fff'];
const bandsOf = r => { if (!(r > 0)) return [0, 0, 0]; let e = Math.floor(Math.log10(r)) - 1, m = Math.round(r / Math.pow(10, e)); if (m >= 100) { m = Math.round(m / 10); e++; } if (e < -1) return [0, 0, 0]; return [Math.floor(m / 10), m % 10, e]; };
const MOUNT_ART = {
  res: (rec, p) => { const x = rec.pins['1'].x, y1 = rec.pins['1'].y, y2 = rec.pins['2'].y, b = bandsOf(p.r); const t = { 1: '#a52', 2: '#c33', 5: '#cb2', 10: '#aaa' }[p.tol] || '#cb2'; const yc = (y1 + y2) / 2; return leg(x, y1, x, y2) + `<rect x="${x - 5}" y="${yc - 13}" width="10" height="26" rx="4.5" fill="#e3c590" stroke="#7a5b25"/>` + [[-9, BAND[b[0]]], [-4, BAND[b[1]]], [1, BAND[Math.max(0, b[2])]], [8, t]].map(([o, c]) => `<rect x="${x - 5}" y="${yc + o - 1}" width="10" height="3" fill="${c}"/>`).join(''); },
  cap: (rec) => { const x = rec.pins['1'].x, y1 = rec.pins['1'].y, y2 = rec.pins['2'].y, yc = (y1 + y2) / 2; return leg(x, y1, x, y2) + `<circle cx="${x}" cy="${yc}" r="8" fill="#e8a33a" stroke="#8a5a10"/>`; },
  ecap: (rec, p) => { const x = rec.pins['+'].x, y1 = rec.pins['+'].y, y2 = rec.pins['-'].y, yc = (y1 + y2) / 2; return leg(x, y1, x, y2) + `<rect x="${x - 7}" y="${yc - 15}" width="14" height="30" rx="3" fill="#1b3a8a" stroke="#000"/><rect x="${x - 7}" y="${yc + 3}" width="14" height="12" fill="#c8ccd2"/>${txt('−', x, yc + 12, 10, '#222')}${txt('+', x, yc - 6, 9, '#fff')}`; },
  ind: (rec) => { const x = rec.pins['1'].x, y1 = rec.pins['1'].y, y2 = rec.pins['2'].y, yc = (y1 + y2) / 2; return leg(x, y1, x, y2) + `<rect x="${x - 6}" y="${yc - 13}" width="12" height="26" rx="5" fill="#b66" stroke="#622"/>` + [-8, -3, 2, 7].map(o => `<path d="M${x - 6} ${yc + o}H${x + 6}" stroke="#fbb" stroke-width="1.2"/>`).join(''); },
  dio: (rec, p, st, zen) => { const x = rec.pins.A.x, y1 = rec.pins.A.y, y2 = rec.pins.K.y, yc = (y1 + y2) / 2; return leg(x, y1, x, y2) + `<rect x="${x - 4.5}" y="${yc - 12}" width="9" height="24" rx="${zen ? 4 : 2}" fill="${zen ? '#d6c27a' : '#222'}" stroke="#000"/><rect x="${x - 4.5}" y="${yc + 6}" width="9" height="4" fill="${zen ? '#111' : '#ccc'}"/>`; },
  zener: (rec, p, st) => MOUNT_ART.dio(rec, p, st, true), photod: (rec, p, st) => MOUNT_ART.dio(rec, p, st),
  led: (rec, p, st) => { const x = rec.pins.A.x, y1 = rec.pins.A.y, y2 = rec.pins.K.y, yc = (y1 + y2) / 2, c = { red: '#e33', green: '#3c5', blue: '#38f' }[p.color] || '#e33', I = st && st.cur && st.cur[rec.id] || 0, g = Math.min(1, Math.max(0, I / 0.012)); return leg(x, y1, x, y2) + (g > 0.02 ? `<circle cx="${x}" cy="${yc}" r="${14 + 10 * g}" fill="${c}" opacity="${0.15 + 0.4 * g}"/>` : '') + `<path d="M${x - 8} ${yc + 8}V${yc - 2}a8 8 0 0 1 16 0V${yc + 8}Z" fill="${c}" opacity="${0.55 + 0.45 * g}" stroke="#000" stroke-opacity=".5"/><rect x="${x - 10}" y="${yc + 8}" width="20" height="3" fill="${c}" opacity=".7"/>`; },
  sw_spst: (rec, p) => { const x = rec.pins['1'].x, y1 = rec.pins['1'].y, y2 = rec.pins['2'].y, yc = (y1 + y2) / 2; return leg(x, y1, x, y2) + `<rect x="${x - 7}" y="${yc - 12}" width="14" height="24" rx="2" fill="#2f3b45"/><rect x="${x - 5}" y="${p.closed ? yc - 1 : yc - 11}" width="10" height="11" rx="2" fill="#e5e8eb"/>` + txt(p.closed ? 'ON' : 'OFF', x, yc + 22, 6, '#444'); },
  push: (rec, p) => { const x = rec.pins['1'].x, y1 = rec.pins['1'].y, y2 = rec.pins['2'].y, yc = (y1 + y2) / 2; return leg(x, y1, x, y2) + `<rect x="${x - 7}" y="${yc - 11}" width="14" height="22" rx="2" fill="#2f3b45"/><circle cx="${x}" cy="${yc}" r="${p.closed ? 4 : 5.5}" fill="#c33" stroke="#600"/>`; },
  to92: (rec, p, st, name, col) => { const ps = Object.values(rec.pins), x0 = ps[0].x, x2 = ps[2].x, xm = ps[1].x, y = ps[0].y; let s = ''; for (const q of ps) s += leg(q.x, q.y, q.x, y - 4); return s + `<path d="M${xm - 14} ${y - 4}V${y - 10}a14 12 0 0 1 28 0V${y - 4}Z" fill="${col || '#2b2b30'}" stroke="#000"/><path d="M${xm - 14} ${y - 6}H${xm + 14}" stroke="#666" stroke-width="1.5"/>` + txt(name, xm, y - 13, 6, '#ddd'); },
  pot: (rec, p) => { const ps = Object.values(rec.pins), xm = ps[1].x, y = ps[0].y; let s = ''; for (const q of ps) s += leg(q.x, q.y, q.x, y - 12); const ang = (-225 + 270 * p.pos) * Math.PI / 180; return s + `<rect x="${xm - 21}" y="${y - 32}" width="42" height="20" rx="3" fill="#2a5db0" stroke="#123"/><circle cx="${xm}" cy="${y - 22}" r="7" fill="#d9c36a" stroke="#555"/><path d="M${xm} ${y - 22}L${xm + Math.cos(ang) * 6.5} ${y - 22 + Math.sin(ang) * 6.5}" stroke="#222" stroke-width="1.8"/>`; },
  sw_spdt: (rec, p) => { const ps = Object.values(rec.pins), xm = ps[1].x, y = ps[0].y; let s = ''; for (const q of ps) s += leg(q.x, q.y, q.x, y - 12); return s + `<rect x="${xm - 21}" y="${y - 30}" width="42" height="18" rx="2" fill="#2f3b45"/><rect x="${p.pos === 'A' ? xm : xm - 18}" y="${y - 27}" width="18" height="12" rx="2" fill="#e5e8eb"/>` + txt('C  A  B', xm, y - 33, 6, '#444'); },
  dip: (rec, p, st, name) => { const ps = Object.values(rec.pins); const xs = ps.map(q => q.x), xl = Math.min(...xs) - 7, xr = Math.max(...xs) + 7; const pin = (x, y, up) => `<rect x="${x - 2}" y="${y - 3}" width="4" height="6" fill="#c8ccd2"/>`; let s = ''; for (let k = 0; k < 4; k++) s += pin(colX(rec.c0 + k), rowY(F)) + pin(colX(rec.c0 + k), rowY(E)); return s + `<rect x="${xl}" y="${YCH - 12}" width="${xr - xl}" height="24" rx="3" fill="#1d1d22" stroke="#000"/><path d="M${xl} ${YCH - 4}a4 4 0 0 1 0 8" fill="#444"/>` + txt(name, (xl + xr) / 2 + 2, YCH + 4, 8, '#ccc'); },
  dip4: (rec, p) => { const xl = colX(rec.c0) - 7, xr = colX(rec.c0 + 3) + 7; let s = `<rect x="${xl}" y="${YCH - 12}" width="${xr - xl}" height="24" rx="3" fill="#b3201e" stroke="#000"/>`; for (let k = 0; k < 4; k++) { const x = colX(rec.c0 + k); s += `<rect x="${x - 4.5}" y="${YCH - 8}" width="9" height="16" rx="1" fill="#eee"/><rect x="${x - 4.5}" y="${p.bits[3 - k] ? YCH - 8 : YCH}" width="9" height="8" fill="#222"/>`; } return s; }
};
MOUNT_ART.bjt_n = (r, p, st) => MOUNT_ART.to92(r, p, st, p.model); MOUNT_ART.bjt_p = MOUNT_ART.bjt_n; MOUNT_ART.phototr = (r, p, st) => MOUNT_ART.to92(r, p, st, 'PT', '#7a6a2a'); MOUNT_ART.jfet_n = (r, p, st) => MOUNT_ART.to92(r, p, st, 'BFW10'); MOUNT_ART.mos_n = (r, p, st) => MOUNT_ART.to92(r, p, st, '2N7000'); MOUNT_ART.mos_p = (r, p, st) => MOUNT_ART.to92(r, p, st, 'BS250'); MOUNT_ART.scr = (r, p, st) => MOUNT_ART.to92(r, p, st, 'SCR', '#444'); MOUNT_ART.ujt = (r, p, st) => MOUNT_ART.to92(r, p, st, 'UJT', '#8a8f95');
MOUNT_ART.vcap = MOUNT_ART.cap; MOUNT_ART.opamp = (r, p, st) => MOUNT_ART.dip(r, p, st, p.model); MOUNT_ART.ic555 = (r, p, st) => MOUNT_ART.dip(r, p, st, 'NE555'); MOUNT_ART.sw_dip4 = MOUNT_ART.dip4;
/* ---------- the view ---------- */
UI.BreadboardView = function (host, opts) {
  const V = this; V.model = opts.model; V.onChange = opts.onChange || (() => { }); V.onSelect = opts.onSelect || (() => { }); V.readOnly = !!opts.readOnly; V.live = null; V.sel = { parts: new Set(), wire: null }; V.view = { x: 20, y: 10, k: 1 }; V.undo = []; V.redo = []; V.pending = null; V.hoverNet = null; V.mode = 'bb';
  const svg = V.svg = document.createElementNS(svgns, 'svg'); svg.setAttribute('class', 'editor bbv'); svg.setAttribute('tabindex', '0'); svg.setAttribute('role', 'application'); svg.setAttribute('aria-label', 'Breadboard view. Click two component legs to add a jumper wire.');
  svg.innerHTML = '<rect class="bg" width="100%" height="100%"/><g class="vp"><g class="lb"></g></g>'; host.append(svg); host.style.position = 'relative'; const vp = svg.querySelector('.vp'), lb = svg.querySelector('.lb');
  const tip = h('div', { class: 'ed-tip', style: { display: 'none' } }); host.append(tip);
  const apply = () => vp.setAttribute('transform', `translate(${V.view.x} ${V.view.y}) scale(${V.view.k})`);
  const toModel = (cx, cy) => { const r = svg.getBoundingClientRect(); return [(cx - r.left - V.view.x) / V.view.k, (cy - r.top - V.view.y) / V.view.k]; };
  V.push = () => { V.undo.push(UI.Ops.snapshot(V.model)); if (V.undo.length > 120) V.undo.shift(); V.redo.length = 0; };
  V.doUndo = () => { if (!V.undo.length) return; V.redo.push(UI.Ops.snapshot(V.model)); UI.Ops.restore(V.model, V.undo.pop()); V.sel = { parts: new Set(), wire: null }; V.render(); V.onChange(true); };
  V.doRedo = () => { if (!V.redo.length) return; V.undo.push(UI.Ops.snapshot(V.model)); UI.Ops.restore(V.model, V.redo.pop()); V.render(); V.onChange(true); };
  V.render = () => {
    const halo = t => t.replace('<text ', '<text style="paint-order:stroke;stroke:#efe4c8;stroke-width:3px" '), stag = x => (Math.round(x / 16) % 2) * 20; const m = V.model, L = V.L = BB.layout(m), st = V.live, W = L.width, Hh = L.height; let s = ''; if (V.__lh !== L.height) { V.__lh = L.height; if (V.__f) setTimeout(() => V.fit(), 0); }
    /* board */
    const bw = colX(L.ncols) - X0 + 40; s += `<rect x="${X0 - 24}" y="2" width="${bw}" height="270" rx="10" fill="#f4f1e8" stroke="#b9b29c" stroke-width="2"/><rect x="${X0 - 14}" y="${YCH - 9}" width="${bw - 20}" height="18" rx="3" fill="#e2dccb"/>`;
    const hlStrips = new Set(), hlPins = V.hoverNet ? new Set(V.hoverNet.pins) : null; if (hlPins) for (const a of hlPins) if (L.nodeOfPin[a]) hlStrips.add(L.nodeOfPin[a]);
    for (let c = 0; c < L.ncols; c++) { const x = colX(c); for (let r = 0; r < 10; r++) { const key = 'S' + c + (r < 5 ? 't' : 'b'); s += `<rect class="hole ${hlStrips.has(key) ? 'hl' : ''}" x="${x - 3}" y="${rowY(r) - 3}" width="6" height="6" rx="1.2"/>`; } if (c % 5 === 4 || c === 0) s += txt(String(c + 1), x, 58, 6.5, '#8a846f') + txt(String(c + 1), x, 214, 6.5, '#8a846f'); }
    for (let r = 0; r < 10; r++) s += txt('abcdejfghi'.charAt(r) === 'j' ? 'f' : 'abcdefghij'.charAt(r), X0 - 16, rowY(r) + 2.5, 6.5, '#8a846f');
    for (const [rail, col] of [['tneg', '#2563eb'], ['tpos', '#d9262c'], ['bpos', '#d9262c'], ['bneg', '#2563eb']]) { const y = RAIL_Y[rail], hl = hlPins && V.L.railNet[rail] && V.L.railNet[rail].pins.some(a => hlPins.has(a)); s += `<rect x="${X0 - 18}" y="${y - 6}" width="${bw - 12}" height="12" rx="3" fill="${hl ? '#ffe9a8' : '#efe9d6'}"/><path d="M${X0 - 14} ${y - 8}H${X0 + bw - 38}" stroke="${col}" stroke-width="1.2"/>` + txt(rail.endsWith('neg') ? '−' : '+', X0 - 24, y + 3, 10, col); for (let c = 0; c < L.ncols; c++) if (c % 6 !== 5 || c === L.ncols - 1) s += `<rect class="hole" x="${colX(c) - 2.6}" y="${y - 2.6}" width="5.2" height="5.2" rx="1"/>`; const net = L.railNet[rail]; if (net) s += txt(net.ground ? 'GND' : 'supply', X0 + bw - 56, y + 2.5, 6, col, 'end'); }
    /* parts */
    let ps = '', pins = '';
    for (const pt of m.parts) { const rec = L.parts[pt.id]; if (!rec) continue; const p = Object.assign(PARTS.defaults(pt.type), pt.p || {}); const sel = V.sel.parts.has(pt.id);
      if (rec.kind === 'mount') { const art = (MOUNT_ART[pt.type] || (() => ''))(rec, p, st && Object.assign({}, st, { cur: st.cur }), null); const first = Object.values(rec.pins)[0]; const xs = Object.values(rec.pins).map(q => q.x), ys = Object.values(rec.pins).map(q => q.y); const bx0 = Math.min(...xs) - 12, bx1 = Math.max(...xs) + 12, by0 = Math.min(...ys) - 54, by1 = Math.max(...ys) + 16; const lab = UI.valueLabel(pt);
        ps += `<g class="bpart ${sel ? 'sel' : ''}" data-id="${pt.id}"><rect class="hit" x="${bx0}" y="${rec.pins && Object.values(rec.pins).every(q => q.r === E || q.r === F) && FP[pt.type].dip ? YCH - 14 : by0}" width="${bx1 - bx0}" height="${FP[pt.type].dip ? 28 : by1 - by0}"/>${sel ? `<rect class="selbox" x="${bx0}" y="${by0}" width="${bx1 - bx0}" height="${by1 - by0}" rx="5"/>` : ''}${art}${halo(txt(pt.id, (bx0 + bx1) / 2, by0 - 3 - stag(bx0), 9, '#223'))}</g>`;
        for (const [pn, q] of Object.entries(rec.pins)) { const addr = pt.id + '.' + pn; pins += `<circle class="bpin ${hlPins && hlPins.has(addr) ? 'lit' : ''}" data-pin="${addr}" cx="${q.x}" cy="${q.y}" r="6"><title>${UI.esc(addr)}</title></circle>`; } }
      else { const R = UI.REAL[pt.type] || UI.SYM[pt.type]; const b = UI.partBox(pt.type); ps += `<g class="bpart equip ${sel ? 'sel' : ''}" data-id="${pt.id}" transform="translate(${rec.x} ${rec.y}) scale(1.5)"><rect class="hit" x="${b.x0}" y="${b.y0}" width="${b.x1 - b.x0}" height="${b.y1 - b.y0}"/>${sel ? `<rect class="selbox" x="${b.x0 - 3}" y="${b.y0 - 3}" width="${b.x1 - b.x0 + 6}" height="${b.y1 - b.y0 + 6}" rx="5"/>` : ''}<g class="sym">${R(pt, p, st)}</g></g>${txt(pt.id, rec.x, rec.y + (b.y1) * 1.5 + 20, 10, '#334')}${txt(UI.valueLabel(pt), rec.x, rec.y + (b.y1) * 1.5 + 32, 8, '#667')}`;
        for (const [pn, q] of Object.entries(rec.pins)) pins += `<circle class="bpin term ${hlPins && hlPins.has(pt.id + '.' + pn) ? 'lit' : ''}" data-pin="${pt.id}.${pn}" cx="${q.x}" cy="${q.y}" r="9"><title>${UI.esc(pt.id + '.' + pn)}</title></circle>`; } }
    /* wires */
    let ws = '', ls = ''; const jpath = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), lift = Math.min(70, 14 + d * 0.3); const cx = (a.x + b.x) / 2, cy = Math.min(a.y, b.y) - lift * (Math.abs(dy) > 90 ? 0.4 : 1); return `M${a.x} ${a.y}Q${cx} ${cy} ${b.x} ${b.y}`; };
    L.jumpers.forEach((j, i) => { const d = j.link ? `M${j.a.x} ${j.a.y}C${j.a.x + 30} ${j.a.y} ${j.b.x + 30} ${j.b.y} ${j.b.x} ${j.b.y}` : jpath(j.a, j.b), sel = j.wire && V.sel.wire === j.wire; ws += `<g class="jumper ${sel ? 'sel' : ''}" ${j.wire ? `data-wire="${j.wire}"` : ''}><path class="wire-hit" d="${d}"/><path d="${d}" fill="none" stroke="#0004" stroke-width="5.2" transform="translate(1.5 2)"/><path d="${d}" fill="none" stroke="${j.color}" stroke-width="3.6" stroke-linecap="round"/>${[j.a, j.b].map(q => `<circle cx="${q.x}" cy="${q.y}" r="3.4" fill="#222"/>`).join('')}</g>`; });
    L.leads.forEach(j => { const a = j.a, b = j.b; const d = `M${a.x} ${a.y}C${a.x} ${a.y - 90} ${b.x} ${b.y + 90} ${b.x} ${b.y}`; ls += `<path d="${d}" fill="none" stroke="#0003" stroke-width="6" transform="translate(2 3)"/><path d="${d}" fill="none" stroke="${j.color}" stroke-width="4" stroke-linecap="round"/><circle cx="${b.x}" cy="${b.y}" r="3.6" fill="#222"/>`; });
    for (const j of L.jumpers.concat(L.leads)) { /* rail jumpers draw their end plug */ }
    let probes = ''; const pr = m.probes || {}; [['ch1', '#e0a800', 'CH1'], ['ch2', '#0891b2', 'CH2']].forEach(([k, c, t]) => { const a = pr[k]; if (!a) return; const id = a.split('.')[0], rec = L.parts[id], pin = rec && rec.pins[a.slice(id.length + 1)]; if (!pin) return; probes += `<g class="probe" data-probe="${k}" transform="translate(${pin.x} ${pin.y - 4})"><path d="M0 0L-6 -14H6Z" fill="${c}" stroke="#222"/><rect x="-13" y="-28" width="26" height="14" rx="3" fill="${c}" stroke="#222"/><text x="0" y="-18" text-anchor="middle" class="probe-t">${t}</text></g>`; });
    const pend = V.pending ? (() => { const id = V.pending.from.split('.')[0], rec = L.parts[id], pin = rec && rec.pins[V.pending.from.slice(id.length + 1)]; if (!pin) return ''; const t = V.pending.to || pin; return `<path d="M${pin.x} ${pin.y}L${t.x != null ? t.x : t[0]} ${t.y != null ? t.y : t[1]}" stroke="#ff7a00" stroke-width="3" stroke-dasharray="6 4" fill="none"/>`; })() : '';
    lb.innerHTML = s + ls + ps + ws + pins + probes + pend + (Hh > 300 ? txt('Bench equipment: leads plug into the board or its rails', X0, 312, 11, '#667', 'start') : '');
    apply(); const warn = V.warnEl; if (warn) warn.textContent = L.warn.length ? 'Some strips are full: ' + [...new Set(L.warn)].join(', ') : '';
  };
  V.select = (ids, wire) => { V.sel = { parts: new Set(ids || []), wire: wire || null }; V.render(); V.onSelect(V.sel); };
  V.setLive = l => { V.live = l; V.render(); }; V.setModel = m => { V.model = m; V.undo = []; V.redo = []; V.sel = { parts: new Set(), wire: null }; V.render(); V.fit(); };
  V.fit = () => { const r = svg.getBoundingClientRect(), W = r.width || 800, Hh = r.height || 500, L = V.L || BB.layout(V.model); const k = Math.max(0.3, Math.min(1.6, Math.min((W - 20) / L.width, (Hh - 20) / L.height))); V.view = { k, x: 10, y: 10 }; apply(); };
  V.zoom = (f, cx, cy) => { const r = svg.getBoundingClientRect(); cx = cx == null ? r.width / 2 : cx; cy = cy == null ? r.height / 2 : cy; const k0 = V.view.k, k1 = Math.max(0.25, Math.min(3, k0 * f)); V.view.x = cx - (cx - V.view.x) * k1 / k0; V.view.y = cy - (cy - V.view.y) * k1 / k0; V.view.k = k1; apply(); };
  V.startGhost = type => { V.ghostType = type; svg.classList.add('placing'); }; V.stopGhost = () => { V.ghostType = null; svg.classList.remove('placing'); };
  V.add = type => { V.push(); const pt = UI.Ops.addPart(V.model, type, 0, 0); V.select([pt.id]); V.onChange(true); return pt; }; V.addAtCenter = V.add;
  V.rotate = () => { }; V.del = () => { if (V.readOnly) return; if (V.sel.wire) { V.push(); UI.Ops.removeWire(V.model, V.sel.wire); V.sel.wire = null; V.render(); V.onChange(true); } else if (V.sel.parts.size) { V.push(); for (const id of V.sel.parts) { UI.Ops.removePart(V.model, id); delete (V.model.bb || { cols: {} }).cols[id]; } V.sel.parts.clear(); V.render(); V.onChange(true); V.onSelect(V.sel); } };
  V.dup = () => { }; V.toggleSwitch = id => { const p = V.model.parts.find(q => q.id === id); if (!p) return false; if (p.type === 'sw_spst' || p.type === 'push') { V.push(); p.p = p.p || {}; p.p.closed = !p.p.closed; } else if (p.type === 'sw_spdt' || p.type === 'sw_dpdt') { V.push(); p.p = p.p || {}; p.p.pos = (p.p.pos || 'A') === 'A' ? 'B' : 'A'; } else return false; V.render(); V.onChange(false); return true; };
  /* pointer */
  let drag = null; const near = (x, y, r) => { let best = null, bd = r * r; for (const [id, rec] of Object.entries(V.L.parts)) for (const [pn, q] of Object.entries(rec.pins)) { const d = (q.x - x) ** 2 + (q.y - y) ** 2; if (d < bd) { bd = d; best = id + '.' + pn; } } return best; };
  svg.addEventListener('pointerdown', e => { svg.focus({ preventScroll: true }); const [mx, my] = toModel(e.clientX, e.clientY), t = e.target;
    if (V.ghostType && !V.readOnly) { const ty = V.ghostType; V.stopGhost(); V.add(ty); return; }
    const probe = t.closest('[data-probe]'); if (probe) { drag = { kind: 'probe', k: probe.dataset.probe }; svg.setPointerCapture(e.pointerId); return; }
    const pin = t.closest('[data-pin]'); if (pin && !V.readOnly) { const addr = pin.dataset.pin; if (V.pending) { const a = V.pending.from; V.pending = null; if (a !== addr) { V.push(); UI.Ops.addWire(V.model, a, addr); V.render(); V.onChange(true); } else V.render(); return; } V.pending = { from: addr, to: null }; drag = { kind: 'wire', sx: e.clientX, sy: e.clientY }; svg.setPointerCapture(e.pointerId); V.render(); return; }
    if (V.pending) { V.pending = null; V.render(); }
    const w = t.closest('[data-wire]'); if (w) { V.select([], w.dataset.wire); return; }
    const part = t.closest('[data-id]'); if (part) { const id = part.dataset.id; V.select([id]); const rec = V.L.parts[id]; if (rec && rec.kind === 'mount' && !V.readOnly) { drag = { kind: 'part', id, mx, c0: V.model.bb.cols[id], moved: false }; svg.setPointerCapture(e.pointerId); } return; }
    V.select([]); drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, vx: V.view.x, vy: V.view.y }; svg.setPointerCapture(e.pointerId); });
  svg.addEventListener('pointermove', e => { const [mx, my] = toModel(e.clientX, e.clientY);
    if (!drag) { const pin = e.target.closest && e.target.closest('[data-pin]'); if (pin) { const net = V.L.nets.netIndex.get(pin.dataset.pin); if (net && V.hoverNet !== net) { V.hoverNet = net; V.render(); } if (net) { const lv = V.live && V.live.volt ? V.live.volt(pin.dataset.pin) : null; const r = host.getBoundingClientRect(); tip.style.display = ''; tip.style.left = (e.clientX - r.left + 14) + 'px'; tip.style.top = (e.clientY - r.top + 12) + 'px'; tip.innerHTML = `<b>${UI.esc(pin.dataset.pin)}</b> · net ${net.ground ? 'GND' : net.name}${lv != null && isFinite(lv) ? '<br><b>' + UI.fmt(lv, 4) + ' V</b>' : ''}`; } } else { if (V.hoverNet) { V.hoverNet = null; V.render(); } tip.style.display = 'none'; } if (V.pending) { V.pending.to = [mx, my]; V.render(); } return; }
    if (drag.kind === 'pan') { V.view.x = drag.vx + e.clientX - drag.sx; V.view.y = drag.vy + e.clientY - drag.sy; apply(); }
    else if (drag.kind === 'part') { const dc = Math.round((mx - drag.mx) / P); const nc = Math.max(1, drag.c0 + dc); if (nc !== V.model.bb.cols[drag.id]) { const w = FP[V.model.parts.find(p => p.id === drag.id).type].w; let clash = false; for (const q of V.model.parts) if (q.id !== drag.id && FP[q.type]) { const c = V.model.bb.cols[q.id], qw = FP[q.type].w; if (nc < c + qw && c < nc + w) clash = true; } if (!clash) { if (!drag.moved) { V.push(); drag.moved = true; } V.model.bb.cols[drag.id] = nc; V.render(); } } }
    else if (drag.kind === 'wire') { V.pending.to = [mx, my]; V.render(); }
    else if (drag.kind === 'probe') { const np = near(mx, my, 22); if (np) { V.model.probes = V.model.probes || {}; V.model.probes[drag.k] = np; V.render(); } } });
  svg.addEventListener('pointerup', e => { const d = drag; drag = null; if (!d) return; const [mx, my] = toModel(e.clientX, e.clientY);
    if (d.kind === 'wire') { const np = near(mx, my, 12); if (V.pending && np && np !== V.pending.from && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 5) { V.push(); UI.Ops.addWire(V.model, V.pending.from, np); V.pending = null; V.render(); V.onChange(true); } else if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 5) { V.pending = null; V.render(); } }
    else if (d.kind === 'part' && d.moved) V.onChange(false); else if (d.kind === 'probe') V.onChange(false); });
  svg.addEventListener('dblclick', e => { const part = e.target.closest('[data-id]'); if (part) V.toggleSwitch(part.dataset.id); });
  svg.addEventListener('wheel', e => { e.preventDefault(); const r = svg.getBoundingClientRect(); V.zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  svg.addEventListener('keydown', e => { const k = e.key, ctrl = e.ctrlKey || e.metaKey; if (k === 'Escape') { V.pending = null; V.stopGhost(); V.render(); } else if (ctrl && (k === 'z' || k === 'Z')) { e.preventDefault(); e.shiftKey ? V.doRedo() : V.doUndo(); } else if (ctrl && k === 'y') { e.preventDefault(); V.doRedo(); } else if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); V.del(); } else if (k === '+' || k === '=') V.zoom(1.2); else if (k === '-') V.zoom(1 / 1.2); else if (k === '0') V.fit(); else if ((k === ' ' || k === 'Enter') && V.sel.parts.size === 1) { if (V.toggleSwitch([...V.sel.parts][0])) e.preventDefault(); } else if (k.startsWith('Arrow') && V.sel.parts.size === 1) { const id = [...V.sel.parts][0], rec = V.L.parts[id]; if (rec && rec.kind === 'mount' && (k === 'ArrowLeft' || k === 'ArrowRight')) { e.preventDefault(); const nc = V.model.bb.cols[id] + (k === 'ArrowLeft' ? -1 : 1); const w = FP[V.model.parts.find(p => p.id === id).type].w; if (nc >= 1 && !V.model.parts.some(q => q.id !== id && FP[q.type] && nc < V.model.bb.cols[q.id] + FP[q.type].w && V.model.bb.cols[q.id] < nc + w)) { V.push(); V.model.bb.cols[id] = nc; V.render(); V.onChange(false); } } } });
  svg.addEventListener('pointerleave', () => { tip.style.display = 'none'; if (V.hoverNet) { V.hoverNet = null; V.render(); } });
  new ResizeObserver(() => { if (!V.__f && svg.getBoundingClientRect().width > 50) { V.__f = true; V.fit(); } }).observe(svg);
  V.render();
};
})();
