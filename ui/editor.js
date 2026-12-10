/* Circuit model operations and the pan/zoom schematic + bench editor. */
(function () {
'use strict';
const UI = window.UI, DEFS = PARTS.DEFS, h = UI.h, svgns = UI.svgns;
/* ---------- model operations (shared by every view) ---------- */
const Ops = UI.Ops = {
  nextId(model, type) { const pre = DEFS[type].ref; const used = new Set(model.parts.map(p => p.id)); for (let i = 1; ; i++) if (!used.has(pre + i)) return pre + i; },
  addPart(model, type, x, y, id, p, rot) { const part = { id: id || Ops.nextId(model, type), type, x: Math.round(x / 10) * 10, y: Math.round(y / 10) * 10, rot: rot || 0, p: Object.assign(PARTS.defaults(type), p || {}) }; model.parts.push(part); return part; },
  removePart(model, id) { model.parts = model.parts.filter(p => p.id !== id); model.wires = model.wires.filter(w => w.a.split('.')[0] !== id && w.b.split('.')[0] !== id); for (const k of ['ch1', 'ch2']) if (model.probes && model.probes[k] && model.probes[k].split('.')[0] === id) delete model.probes[k]; },
  rename(model, id, nid) { nid = nid.trim(); if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(nid)) return 'Designators use letters and digits, like R1 or Q2.'; if (model.parts.some(p => p.id === nid)) return 'Designator ' + nid + ' is already used.'; for (const w of model.wires) { for (const k of ['a', 'b']) { const [i, pn] = w[k].split('.'); if (i === id) w[k] = nid + '.' + w[k].slice(i.length + 1); } } if (model.probes) for (const k of ['ch1', 'ch2']) { const v = model.probes[k]; if (v && v.split('.')[0] === id) model.probes[k] = nid + v.slice(id.length); } model.parts.find(p => p.id === id).id = nid; return null; },
  addWire(model, a, b, color) { if (a === b) return null; const A = a.split('.')[0], B = b.split('.')[0]; if (A === B && false) return null; if (model.wires.some(w => (w.a === a && w.b === b) || (w.a === b && w.b === a))) return null; let n = 1; const ids = new Set(model.wires.map(w => w.id)); while (ids.has('w' + n)) n++; const w = { id: 'w' + n, a, b, color: color || 'auto', route: 'auto' }; model.wires.push(w); return w; },
  removeWire(model, id) { model.wires = model.wires.filter(w => w.id !== id); },
  pinPos(model, addr) { const [id, ...r] = addr.split('.'); const pt = model.parts.find(p => p.id === id); if (!pt) return null; return LAB_pinWorld(pt, r.join('.')); },
  pinDir(part, pn) { const pin = DEFS[part.type].pins.find(p => p.n === pn); let dx = 0, dy = 1; if (pin) { if (pin.x === 0 && pin.y === 0) { dx = 0; dy = 1; } else if (Math.abs(pin.x) >= Math.abs(pin.y)) { dx = Math.sign(pin.x); dy = 0; } else { dx = 0; dy = Math.sign(pin.y); } } const [rx, ry] = rot(dx, dy, part.rot || 0); return [rx, ry]; },
  snapshot(model) { return JSON.stringify({ parts: model.parts, wires: model.wires, probes: model.probes || {}, notes: model.notes || [], railNets: model.railNets || [], bb: model.bb }); },
  restore(model, s) { const o = JSON.parse(s); model.parts = o.parts; model.wires = o.wires; model.probes = o.probes; model.notes = o.notes; model.railNets = o.railNets; if (o.bb) model.bb = o.bb; else delete model.bb; },
  /* give every part of a freshly built reference circuit a tidy position: grounds sit under their pin */
  tidy(model) { model.probes = model.probes || {}; return model; }
};
function rot(x, y, r) { const a = r * Math.PI / 180, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)); return [x * c - y * s, x * s + y * c]; }
function LAB_pinWorld(part, pn) { const p = DEFS[part.type].pins.find(q => q.n === pn); if (!p) return [part.x, part.y]; const [dx, dy] = rot(p.x, p.y, part.rot || 0); return [part.x + dx, part.y + dy]; }
UI.rotPt = rot; UI.pinWorld = LAB_pinWorld;
const WIRE_COL = { red: '#d9262c', black: '#23272e', blue: '#2563eb', green: '#16a34a', yellow: '#e0a800', orange: '#ea6a0a', white: '#9aa3ad', purple: '#7c3aed' };
UI.WIRE_COLORS = Object.keys(WIRE_COL); UI.wireHex = c => WIRE_COL[c] || '#2563eb';
const SIDE = new Set(['bjt_n', 'bjt_p', 'phototr', 'jfet_n', 'mos_n', 'mos_p', 'scr', 'ujt', 'psu', 'dcsup', 'fg', 'acsrc', 'isrc', 'dcm', 'pot']);
const ROUTE_PAL = ['#2563eb', '#16a34a', '#7c3aed', '#0891b2', '#ea6a0a', '#be185d'];

/* ---------- the editor ---------- */
UI.Editor = function (host, opts) {
  const E = this; opts = opts || {}; E.mode = opts.mode || 'sch'; E.readOnly = !!opts.readOnly; E.model = opts.model; E.onChange = opts.onChange || (() => { }); E.onSelect = opts.onSelect || (() => { }); E.onProbe = opts.onProbe || (() => { });
  E.sel = { parts: new Set(), wire: null }; E.view = { x: 40, y: 40, k: 1 }; E.live = null; E.undo = []; E.redo = []; E.tool = null; E.pending = null; E.hoverNet = null; E.pinLabels = false; E.showV = true;
  const svg = E.svg = document.createElementNS(svgns, 'svg'); svg.setAttribute('class', 'editor ' + E.mode); svg.setAttribute('tabindex', '0'); svg.setAttribute('role', 'application'); svg.setAttribute('aria-label', 'Circuit editor. Arrow keys move the selected part, R rotates it, Delete removes it.');
  svg.innerHTML = `<defs><pattern id="grid${E.mode}" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="0" cy="0" r="1" class="gdot"/></pattern><filter id="glow"><feGaussianBlur stdDeviation="3"/></filter></defs><rect class="bg" width="100%" height="100%"/><g class="vp"><rect class="gridrect" x="-4000" y="-4000" width="8000" height="8000" fill="url(#grid${E.mode})"/><g class="layer-w"></g><g class="layer-p"></g><g class="layer-l"></g><g class="layer-x"></g></g>`;
  host.append(svg); const vp = svg.querySelector('.vp'), Lw = svg.querySelector('.layer-w'), Lp = svg.querySelector('.layer-p'), Ll = svg.querySelector('.layer-l'), Lx = svg.querySelector('.layer-x');
  const tip = h('div', { class: 'ed-tip', style: { display: 'none' } }); host.style.position = 'relative'; host.append(tip);
  const applyView = () => vp.setAttribute('transform', `translate(${E.view.x} ${E.view.y}) scale(${E.view.k})`);
  const toModel = (cx, cy) => { const r = svg.getBoundingClientRect(); return [(cx - r.left - E.view.x) / E.view.k, (cy - r.top - E.view.y) / E.view.k]; };
  E.toModel = toModel;
  /* ----- history ----- */
  E.push = () => { E.undo.push(Ops.snapshot(E.model)); if (E.undo.length > 120) E.undo.shift(); E.redo.length = 0; };
  E.doUndo = () => { if (!E.undo.length) return; E.redo.push(Ops.snapshot(E.model)); Ops.restore(E.model, E.undo.pop()); E.sel.parts.clear(); E.sel.wire = null; E.render(); E.changed(true); };
  E.doRedo = () => { if (!E.redo.length) return; E.undo.push(Ops.snapshot(E.model)); Ops.restore(E.model, E.redo.pop()); E.sel.parts.clear(); E.sel.wire = null; E.render(); E.changed(true); };
  E.changed = (structural) => { E.onChange(structural); };
  /* ----- geometry of wires ----- */
  const isG = (w) => w.route === 'gnd' || E.model.parts.some(p => p.type === 'gnd' && (w.a.startsWith(p.id + '.') || w.b.startsWith(p.id + '.')));
  const hiddenGnd = () => { const s = new Set(); for (const p of E.model.parts) if (p.type === 'gnd' && E.model.wires.some(w => (w.a.startsWith(p.id + '.') || w.b.startsWith(p.id + '.')))) s.add(p.id); return s; };
  const netTop = () => { const N = MODEL.netsOf(E.model), top = {}; for (const n of N.nets) { let y = 1e9; for (const a of n.pins) { const q = Ops.pinPos(E.model, a); if (q) y = Math.min(y, q[1]); } top[n.name] = y - 62; } return { N, top }; };
  const route = (w, ctx) => {
    const pa = E.model.parts.find(p => p.id === w.a.split('.')[0]), pb = E.model.parts.find(p => p.id === w.b.split('.')[0]); if (!pa || !pb) return null;
    const A = LAB_pinWorld(pa, w.a.split('.').slice(1).join('.')), B = LAB_pinWorld(pb, w.b.split('.').slice(1).join('.')), dA = Ops.pinDir(pa, w.a.split('.').slice(1).join('.')), dB = Ops.pinDir(pb, w.b.split('.').slice(1).join('.'));
    const S = 12; const A1 = [A[0] + dA[0] * S, A[1] + dA[1] * S], B1 = [B[0] + dB[0] * S, B[1] + dB[1] * S]; let pts;
    if (w.route === 'top') { const net = ctx.N.netIndex.get(w.a), y = ctx.top[net ? net.name : ''] != null ? ctx.top[net.name] : Math.min(A[1], B[1]) - 62; pts = [A, [A[0], y], [B[0], y], B]; }
    else if (Math.abs(A[0] - B[0]) < 0.5 || Math.abs(A[1] - B[1]) < 0.5) { pts = [A, B]; if ((Math.abs(A[0] - B[0]) < 0.5 && dA[0] !== 0 && dB[0] !== 0) || (Math.abs(A[1] - B[1]) < 0.5 && dA[1] !== 0 && dB[1] !== 0)) pts = [A, B]; }
    else {
      const horizA = dA[0] !== 0, horizB = dB[0] !== 0; pts = [A];
      if (horizA && horizB) { let mx = (A1[0] + B1[0]) / 2; if (dA[0] * dB[0] < 0 && dA[0] * (B1[0] - A1[0]) > 0) { /* facing, simple Z */ } else { mx = dA[0] > 0 ? Math.max(A1[0], B1[0]) : Math.min(A1[0], B1[0]); } pts.push([mx, A[1]], [mx, B[1]]); }
      else if (!horizA && !horizB) { let my = (A1[1] + B1[1]) / 2; if (!(dA[1] * dB[1] < 0 && dA[1] * (B1[1] - A1[1]) > 0)) my = dA[1] > 0 ? Math.max(A1[1], B1[1]) : Math.min(A1[1], B1[1]); pts.push([A[0], my], [B[0], my]); }
      else if (horizA) pts.push([B[0], A[1]]); else pts.push([A[0], B[1]]);
      pts.push(B);
    }
    return pts;
  };
  const pathOf = pts => { let d = 'M' + pts[0][0] + ' ' + pts[0][1]; for (let i = 1; i < pts.length; i++) d += 'L' + pts[i][0] + ' ' + pts[i][1]; return d; };
  const sagPath = pts => { /* patch-lead style (bench view): drooping curve between the ends */ const a = pts[0], b = pts[pts.length - 1], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + Math.min(60, 12 + Math.hypot(a[0] - b[0], a[1] - b[1]) * 0.18); return `M${a[0]} ${a[1]}Q${mx} ${my} ${b[0]} ${b[1]}`; };
  /* ----- render ----- */
  E.render = () => {
    const m = E.model, gh = hiddenGnd(), ctx = netTop(), N = ctx.N, st = E.live; const R = UI[E.mode === 'bench' ? 'REAL' : 'SYM']; const hl = E.hoverNet ? new Set(E.hoverNet.pins) : null;
    const wiredPins = new Map(); for (const w of m.wires) { wiredPins.set(w.a, (wiredPins.get(w.a) || 0) + 1); wiredPins.set(w.b, (wiredPins.get(w.b) || 0) + 1); }
    let sw = '', gsym = '';
    for (const w of m.wires) {
      const col = wireColor(w, N), sel = E.sel.wire === w.id, lit = hl && hl.has(w.a);
      if (isG(w)) { for (const k of ['a', 'b']) { const addr = w[k], id = addr.split('.')[0], pt = m.parts.find(p => p.id === id); if (!pt || pt.type === 'gnd') continue; const pn = addr.slice(id.length + 1), P = LAB_pinWorld(pt, pn), d = Ops.pinDir(pt, pn); const ex = [P[0] + d[0] * 14, P[1] + d[1] * 14]; const ang = Math.atan2(d[1], d[0]) * 180 / Math.PI - 90; gsym += `<g class="gsym ${lit ? 'hl' : ''}" data-wire="${w.id}"><path class="wire ${sel ? 'sel' : ''}" stroke="${col}" d="M${P[0]} ${P[1]}L${ex[0]} ${ex[1]}"/><g class="sym" transform="translate(${ex[0]} ${ex[1]}) rotate(${ang})">${UI.SYM.gnd()}</g></g>`; } continue; }
      const pts = route(w, ctx); if (!pts) continue; const d = E.mode === 'bench' ? sagPath(pts) : pathOf(pts);
      if (E.mode === 'bench') sw += `<g data-wire="${w.id}" class="wiregrp ${lit ? 'hl' : ''}"><path class="wire-hit" d="${d}"/>${sel ? `<path class="wire-sel" d="${d}"/>` : ''}<path class="lead-shadow" d="${d}"/><path class="wire lead-wire" stroke="${col}" d="${d}"/></g>`;
      else sw += `<g data-wire="${w.id}" class="wiregrp ${lit ? 'hl' : ''}"><path class="wire-hit" d="${d}"/>${sel ? `<path class="wire-sel" d="${d}"/>` : ''}<path class="wire ${lit ? 'lit' : ''}" stroke="${col}" d="${d}"/></g>`;
    }
    Lw.innerHTML = sw + gsym;
    let ps = '', ls = '';
    for (const pt of m.parts) {
      if (gh.has(pt.id)) continue; const def = DEFS[pt.type], p = Object.assign(PARTS.defaults(pt.type), pt.p || {}); const sel = E.sel.parts.has(pt.id);
      const art = (R[pt.type] || UI.SYM[pt.type] || (() => ''))(pt, p, st); const b = UI.partBox(pt.type);
      let pins = ''; for (const pin of def.pins) { const addr = pt.id + '.' + pin.n, wired = wiredPins.has(addr), lit = hl && hl.has(addr); pins += `<g class="pin ${wired ? 'wired' : ''} ${lit ? 'lit' : ''} ${pin.role || ''}" data-pin="${addr}"><circle class="pin-hit" cx="${pin.x}" cy="${pin.y}" r="8"/><circle class="pin-dot" cx="${pin.x}" cy="${pin.y}" r="${wired ? 2.6 : 3.4}"/></g>`; }
      ps += `<g class="part ${sel ? 'sel' : ''} t-${pt.type}" data-id="${pt.id}" transform="translate(${pt.x} ${pt.y}) rotate(${pt.rot || 0})"><rect class="hit" x="${b.x0}" y="${b.y0}" width="${b.x1 - b.x0}" height="${b.y1 - b.y0}" rx="4"/>${sel ? `<rect class="selbox" x="${b.x0 - 3}" y="${b.y0 - 3}" width="${b.x1 - b.x0 + 6}" height="${b.y1 - b.y0 + 6}" rx="6"/>` : ''}<g class="sym">${art}</g>${pins}</g>`;
      /* labels: upright, above the rotated box */
      const cs = [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]].map(([x, y]) => rot(x, y, pt.rot || 0)); const top = Math.min(...cs.map(c => c[1])), bot = Math.max(...cs.map(c => c[1])), left = Math.min(...cs.map(c => c[0])), right = Math.max(...cs.map(c => c[0]));
      if (pt.type !== 'gnd') { const val = UI.valueLabel(pt), meter = st && st.read && st.read[pt.id]; const side = SIDE.has(pt.type) || (def.pins.length === 2 && def.pins[0].y === 0 && def.pins[1].y === 0 && (pt.rot || 0) % 180 === 90); ls += side ? `<g class="plabel" transform="translate(${pt.x + right + 6} ${pt.y + (top + bot) / 2})"><text class="ref" text-anchor="start" y="-1">${UI.esc(pt.id)}</text>${val ? `<text class="val" text-anchor="start" y="11">${UI.esc(val)}</text>` : ''}</g>` : `<g class="plabel" transform="translate(${pt.x + (left + right) / 2} ${pt.y + top - 5})"><text class="ref" text-anchor="middle" y="-1">${UI.esc(pt.id)}</text>${val ? `<text class="val" text-anchor="middle" y="-13">${UI.esc(val)}</text>` : ''}</g>`; if (meter && E.mode === 'sch' && ['ammeter', 'voltmeter', 'dmm', 'wattmeter'].includes(pt.type)) ls += `<g class="plabel" transform="translate(${pt.x + (left + right) / 2} ${pt.y + bot + 13})"><rect class="rd-bg" x="-34" y="-11" width="68" height="15" rx="3"/><text class="rd" text-anchor="middle" y="1">${UI.esc(meter.text)}</text></g>`; }
      if (E.pinLabels) for (const pin of def.pins) { const [dx, dy] = rot(pin.x, pin.y, pt.rot || 0), d = Ops.pinDir(pt, pin.n); ls += `<text class="pinlbl" x="${pt.x + dx + d[0] * 11}" y="${pt.y + dy + d[1] * 11 + 3}" text-anchor="${d[0] > 0 ? 'start' : d[0] < 0 ? 'end' : 'middle'}">${UI.esc(pin.label)}</text>`; }
    }
    Lp.innerHTML = ps; Ll.innerHTML = ls;
    /* junction dots */
    let jd = ''; for (const [addr, n] of wiredPins) if (n >= 3) { const q = Ops.pinPos(m, addr); if (q) jd += `<circle class="junction" cx="${q[0]}" cy="${q[1]}" r="4.2"/>`; } Lw.insertAdjacentHTML('beforeend', jd);
    /* probes */
    let px = ''; const pr = m.probes || {}; [['ch1', '#e0a800', 'CH1'], ['ch2', '#0891b2', 'CH2']].forEach(([k, c, t], i) => { const a = pr[k]; if (!a) return; const q = Ops.pinPos(m, a); if (!q) return; px += `<g class="probe" data-probe="${k}" transform="translate(${q[0]} ${q[1] - 8 - i * 0})"><path d="M0 0L-7 -16H7Z" fill="${c}" stroke="#222" stroke-width="1"/><rect x="-14" y="-31" width="28" height="15" rx="3" fill="${c}" stroke="#222"/><text x="0" y="-20" text-anchor="middle" class="probe-t">${t}</text></g>`; });
    Lx.innerHTML = px + (E.ghost ? E.ghostSvg() : '') + (E.pending ? E.pendingSvg() : '') + (E.box ? `<rect class="rubber" x="${Math.min(E.box[0], E.box[2])}" y="${Math.min(E.box[1], E.box[3])}" width="${Math.abs(E.box[2] - E.box[0])}" height="${Math.abs(E.box[3] - E.box[1])}"/>` : '');
    applyView();
  };
  const wireColor = (w, N) => { if (w.color && w.color !== 'auto') return UI.wireHex(w.color); const net = N.netIndex.get(w.a); if (net && net.ground) return '#23272e'; if (E.model.railNets && net && E.model.railNets.includes(net.name)) return '#d9262c'; const idx = net ? net.name.replace(/\D/g, '') | 0 : 0; return ROUTE_PAL[idx % ROUTE_PAL.length]; };
  E.ghostSvg = () => { const g = E.ghost; return `<g class="ghost" transform="translate(${g.x} ${g.y}) rotate(${g.rot || 0})"><g class="sym">${((UI[E.mode === 'bench' ? 'REAL' : 'SYM'][g.type]) || UI.SYM[g.type] || (() => ''))({ id: '', type: g.type, p: {} }, PARTS.defaults(g.type), null)}</g></g>`; };
  E.pendingSvg = () => { const q = Ops.pinPos(E.model, E.pending.from); if (!q) return ''; const t = E.pending.to || q; return `<path class="wire pend" d="M${q[0]} ${q[1]}L${t[0]} ${t[1]}"/>`; };
  /* ----- actions ----- */
  E.select = (ids, wire) => { E.sel.parts = new Set(ids || []); E.sel.wire = wire || null; E.render(); E.onSelect(E.sel); };
  E.startGhost = type => { E.ghost = { type, x: -999, y: -999, rot: 0 }; E.tool = 'place'; svg.classList.add('placing'); };
  E.stopGhost = () => { E.ghost = null; E.tool = null; svg.classList.remove('placing'); E.render(); };
  E.add = (type, x, y) => { E.push(); const pt = Ops.addPart(E.model, type, x, y); E.select([pt.id]); E.changed(true); return pt; };
  E.addAtCenter = type => { const r = svg.getBoundingClientRect(), [x, y] = toModel(r.left + r.width / 2, r.top + r.height / 2); return E.add(type, x, y); };
  E.rotate = () => { if (!E.sel.parts.size) return; E.push(); for (const id of E.sel.parts) { const p = E.model.parts.find(q => q.id === id); p.rot = ((p.rot || 0) + 90) % 360; } E.render(); E.changed(true); };
  E.del = () => { if (E.readOnly) return; if (E.sel.wire) { E.push(); Ops.removeWire(E.model, E.sel.wire); E.sel.wire = null; E.render(); E.changed(true); E.onSelect(E.sel); return; } if (E.sel.parts.size) { E.push(); for (const id of E.sel.parts) Ops.removePart(E.model, id); E.sel.parts.clear(); E.render(); E.changed(true); E.onSelect(E.sel); } };
  E.dup = () => { if (!E.sel.parts.size) return; E.push(); const ids = []; for (const id of E.sel.parts) { const p = E.model.parts.find(q => q.id === id); const n = Ops.addPart(E.model, p.type, p.x + 40, p.y + 40, null, JSON.parse(JSON.stringify(p.p || {})), p.rot); ids.push(n.id); } E.select(ids); E.changed(true); };
  E.toggleSwitch = id => { const p = E.model.parts.find(q => q.id === id); if (!p) return false; if (p.type === 'sw_spst' || p.type === 'push') { E.push(); p.p = p.p || {}; p.p.closed = !(p.p.closed != null ? p.p.closed : false); } else if (p.type === 'sw_spdt' || p.type === 'sw_dpdt') { E.push(); p.p = p.p || {}; p.p.pos = (p.p.pos || 'A') === 'A' ? 'B' : 'A'; } else return false; E.render(); E.changed(false); return true; };
  E.fit = () => { const m = E.model; if (!m.parts.length) { E.view = { x: 40, y: 40, k: 1 }; applyView(); return; } let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const gh = hiddenGnd(); for (const p of m.parts) { if (gh.has(p.id)) continue; const b = UI.partBox(p.type); for (const [cx, cy] of [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]]) { const [rx, ry] = rot(cx, cy, p.rot || 0); x0 = Math.min(x0, p.x + rx); x1 = Math.max(x1, p.x + rx); y0 = Math.min(y0, p.y + ry - 20); y1 = Math.max(y1, p.y + ry + 30); } } const r = svg.getBoundingClientRect(), W = r.width || 800, H = r.height || 500; const k = Math.max(0.25, Math.min(2, Math.min((W - 60) / (x1 - x0 + 40), (H - 60) / (y1 - y0 + 40)))); E.view = { k, x: (W - (x1 - x0) * k) / 2 - x0 * k, y: (H - (y1 - y0) * k) / 2 - y0 * k }; applyView(); };
  E.zoom = (f, cx, cy) => { const r = svg.getBoundingClientRect(); cx = cx == null ? r.width / 2 : cx; cy = cy == null ? r.height / 2 : cy; const k0 = E.view.k, k1 = Math.max(0.2, Math.min(3, k0 * f)); E.view.x = cx - (cx - E.view.x) * k1 / k0; E.view.y = cy - (cy - E.view.y) * k1 / k0; E.view.k = k1; applyView(); };
  E.setModel = (m) => { E.model = m; E.undo = []; E.redo = []; E.sel = { parts: new Set(), wire: null }; E.render(); };
  E.setLive = l => { E.live = l; E.render(); };
  /* ----- pointer handling ----- */
  let drag = null; const pinAt = el => el.closest && el.closest('[data-pin]');
  const nearestPin = (x, y, max) => { let best = null, bd = max * max; for (const p of E.model.parts) for (const pin of DEFS[p.type].pins) { const q = LAB_pinWorld(p, pin.n), d = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d < bd) { bd = d; best = p.id + '.' + pin.n; } } return best; };
  svg.addEventListener('pointerdown', e => {
    svg.focus({ preventScroll: true }); const [mx, my] = toModel(e.clientX, e.clientY); const t = e.target;
    if (E.tool === 'place' && E.ghost && !E.readOnly) { E.add(E.ghost.type, mx, my).rot = E.ghost.rot || 0; E.render(); if (!e.shiftKey) E.stopGhost(); return; }
    const probe = t.closest('[data-probe]'); if (probe && !E.readOnly !== false) { drag = { kind: 'probe', k: probe.dataset.probe }; svg.setPointerCapture(e.pointerId); return; }
    const pin = pinAt(t);
    if (pin && !E.readOnly) { const addr = pin.dataset.pin; if (E.pending) { const a = E.pending.from; E.pending = null; if (a !== addr) { E.push(); Ops.addWire(E.model, a, addr); E.render(); E.changed(true); } else E.render(); return; } E.pending = { from: addr, to: null, dragged: false }; drag = { kind: 'wire', sx: e.clientX, sy: e.clientY }; svg.setPointerCapture(e.pointerId); E.render(); return; }
    if (E.pending) { E.pending = null; E.render(); }
    const wg = t.closest('[data-wire]'); if (wg) { E.select([], wg.dataset.wire); return; }
    const part = t.closest('[data-id]');
    if (part) { const id = part.dataset.id; if (!E.sel.parts.has(id)) E.select(e.shiftKey ? [...E.sel.parts, id] : [id]); else if (e.shiftKey) { const s = new Set(E.sel.parts); s.delete(id); E.select([...s]); } if (!E.readOnly || true) { drag = { kind: 'part', mx, my, moved: false, orig: new Map([...E.sel.parts].map(i => { const p = E.model.parts.find(q => q.id === i); return [i, [p.x, p.y]]; })), id, sx: e.clientX, sy: e.clientY }; svg.setPointerCapture(e.pointerId); } return; }
    if (e.shiftKey && !E.readOnly) { drag = { kind: 'box', x0: mx, y0: my }; E.box = [mx, my, mx, my]; svg.setPointerCapture(e.pointerId); return; }
    E.select([]); drag = { kind: 'pan', sx: e.clientX, sy: e.clientY, vx: E.view.x, vy: E.view.y }; svg.setPointerCapture(e.pointerId); svg.classList.add('panning');
  });
  svg.addEventListener('pointermove', e => {
    const [mx, my] = toModel(e.clientX, e.clientY);
    if (E.ghost && E.tool === 'place') { E.ghost.x = Math.round(mx / 10) * 10; E.ghost.y = Math.round(my / 10) * 10; E.render(); return; }
    if (!drag) { hover(e, mx, my); return; }
    if (drag.kind === 'pan') { E.view.x = drag.vx + e.clientX - drag.sx; E.view.y = drag.vy + e.clientY - drag.sy; applyView(); }
    else if (drag.kind === 'part') { if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 4) return; if (!drag.moved) { if (E.readOnly) return; E.push(); drag.moved = true; } const dx = Math.round((mx - drag.mx) / 10) * 10, dy = Math.round((my - drag.my) / 10) * 10; for (const [id, o] of drag.orig) { const p = E.model.parts.find(q => q.id === id); p.x = o[0] + dx; p.y = o[1] + dy; } E.render(); }
    else if (drag.kind === 'wire') { if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 5) E.pending.dragged = true; const np = nearestPin(mx, my, 14); E.pending.to = np ? Ops.pinPos(E.model, np) : [mx, my]; E.render(); }
    else if (drag.kind === 'probe') { const np = nearestPin(mx, my, 22); if (np) { E.model.probes = E.model.probes || {}; E.model.probes[drag.k] = np; E.render(); } }
    else if (drag.kind === 'box') { E.box = [drag.x0, drag.y0, mx, my]; E.render(); }
  });
  svg.addEventListener('pointerup', e => {
    const [mx, my] = toModel(e.clientX, e.clientY); svg.classList.remove('panning'); const d = drag; drag = null; if (!d) return;
    if (d.kind === 'part') { if (d.moved) { E.changed(true); } else if (E.mode && !E.readOnly !== false) { /* simple click: toggle switches */ if (E.lastClick && E.lastClick.id === d.id && Date.now() - E.lastClick.t < 400 && E.toggleSwitch(d.id)) { } E.lastClick = { id: d.id, t: Date.now() }; } }
    else if (d.kind === 'wire') { const np = nearestPin(mx, my, 12); if (E.pending && E.pending.dragged && np && np !== E.pending.from) { E.push(); Ops.addWire(E.model, E.pending.from, np); E.pending = null; E.render(); E.changed(true); } else if (E.pending && E.pending.dragged) { E.pending = null; E.render(); } else E.render(); }
    else if (d.kind === 'probe') { E.onProbe(E.model.probes); E.changed(false); }
    else if (d.kind === 'box') { const [x0, x1] = [Math.min(d.x0, mx), Math.max(d.x0, mx)], [y0, y1] = [Math.min(d.y0, my), Math.max(d.y0, my)]; E.box = null; E.select(E.model.parts.filter(p => p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 && p.type !== 'gnd').map(p => p.id)); }
  });
  svg.addEventListener('dblclick', e => { const part = e.target.closest('[data-id]'); if (part) E.toggleSwitch(part.dataset.id); });
  svg.addEventListener('wheel', e => { e.preventDefault(); const r = svg.getBoundingClientRect(); E.zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  svg.addEventListener('keydown', e => {
    const k = e.key, ctrl = e.ctrlKey || e.metaKey; const step = e.shiftKey ? 40 : 10;
    if (k === 'Escape') { if (E.pending) { E.pending = null; E.render(); } if (E.ghost) E.stopGhost(); return; }
    if (ctrl && (k === 'z' || k === 'Z')) { e.preventDefault(); e.shiftKey ? E.doRedo() : E.doUndo(); return; } if (ctrl && (k === 'y' || k === 'Y')) { e.preventDefault(); E.doRedo(); return; }
    if (E.readOnly) return;
    if ((k === 'r' || k === 'R') && !ctrl) { if (E.ghost) { E.ghost.rot = ((E.ghost.rot || 0) + 90) % 360; E.render(); } else E.rotate(); }
    else if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); E.del(); }
    else if ((k === 'd' || k === 'D') && ctrl) { e.preventDefault(); E.dup(); }
    else if (k.startsWith('Arrow') && E.sel.parts.size) { e.preventDefault(); E.push(); const dx = k === 'ArrowLeft' ? -step : k === 'ArrowRight' ? step : 0, dy = k === 'ArrowUp' ? -step : k === 'ArrowDown' ? step : 0; for (const id of E.sel.parts) { const p = E.model.parts.find(q => q.id === id); p.x += dx; p.y += dy; } E.render(); E.changed(true); }
    else if ((k === ' ' || k === 'Enter') && E.sel.parts.size === 1) { const id = [...E.sel.parts][0]; if (E.toggleSwitch(id)) e.preventDefault(); }
    else if (k === '+' || k === '=') E.zoom(1.2); else if (k === '-') E.zoom(1 / 1.2); else if (k === '0') E.fit();
    else if ((k === 'a' || k === 'A') && ctrl) { e.preventDefault(); E.select(E.model.parts.filter(p => p.type !== 'gnd').map(p => p.id)); }
  });
  /* hover: highlight the net, show node voltage */
  const hover = (e, mx, my) => {
    const pin = pinAt(e.target), wg = e.target.closest && e.target.closest('[data-wire]'); let addr = pin ? pin.dataset.pin : wg ? E.model.wires.find(w => w.id === wg.dataset.wire).a : null;
    if (addr) { const N = MODEL.netsOf(E.model), net = N.netIndex.get(addr); if (net && E.hoverNet !== net) { E.hoverNet = net; E.render(); } else if (!net && E.hoverNet) { E.hoverNet = null; E.render(); } if (net) { const lv = E.live && E.live.volt ? E.live.volt(addr) : null; const r = host.getBoundingClientRect(); tip.style.display = ''; tip.style.left = (e.clientX - r.left + 14) + 'px'; tip.style.top = (e.clientY - r.top + 12) + 'px'; tip.innerHTML = `<b>${UI.esc(pin ? addr : 'wire ' + wg.dataset.wire)}</b> · net ${net.ground ? 'GND' : net.name}<br>${net.pins.length} pins${lv != null && isFinite(lv) ? ' · <b>' + UI.fmt(lv, 4) + ' V</b>' : ''}`; } }
    else { if (E.hoverNet) { E.hoverNet = null; E.render(); } tip.style.display = 'none'; }
    if (E.pending) { E.pending.to = [mx, my]; E.render(); }
  };
  svg.addEventListener('pointerleave', () => { tip.style.display = 'none'; if (E.hoverNet) { E.hoverNet = null; E.render(); } });
  new ResizeObserver(() => { if (!E.__fitted && svg.getBoundingClientRect().width > 50) { E.__fitted = true; E.fit(); } }).observe(svg);
  E.render();
};
})();
