/* SVG line/scatter charts with hover read-out, and the two-channel oscilloscope. */
(function () {
'use strict';
const UI = window.UI, h = UI.h, esc = UI.esc;
const PAL = ['#2563eb', '#dc2626', '#059669', '#d97706', '#7c3aed', '#0891b2', '#be185d', '#4d7c0f'];
const niceStep = (span, n) => { const raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p; return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p; };
const tickFmt = v => { const a = Math.abs(v); if (a === 0) return '0'; if (a >= 1e6 || a < 1e-3) return v.toExponential(0).replace('e+', 'e'); return String(+v.toPrecision(4)); };
/* chart: def {title,x,y,logx,logy}, series [{name,x[],y[],points,line,dash,color}] */
UI.chart = function (def, series, opts) {
  opts = opts || {}; const W = opts.w || 560, H = opts.h || 330, m = { l: 62, r: 16, t: def.title ? 34 : 14, b: 50 };
  series = (series || []).filter(s => s && s.x && s.x.length); const root = h('div', { class: 'chart' });
  if (!series.length) { root.append(h('div', { class: 'chart-empty' }, h('b', null, def.title || 'Chart'), h('span', null, 'Run the analysis to draw this chart.'))); return root; }
  const lx = !!def.logx, ly = !!def.logy; const tx = v => lx ? Math.log10(Math.max(v, 1e-30)) : v, ty = v => ly ? Math.log10(Math.max(v, 1e-30)) : v;
  let x0 = 1e300, x1 = -1e300, y0 = 1e300, y1 = -1e300;
  for (const s of series) for (let i = 0; i < s.x.length; i++) { const a = s.x[i], b = s.y[i]; if (!isFinite(a) || !isFinite(b) || (lx && a <= 0) || (ly && b <= 0)) continue; const X = tx(a), Y = ty(b); x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
  if (!(x1 > x0)) { x0 -= 1; x1 += 1; } if (!(y1 > y0)) { y0 -= 1; y1 += 1; }
  const padY = (y1 - y0) * 0.06; if (!ly) { y0 -= padY; y1 += padY; if (def.y0zero && y0 > 0) y0 = 0; }
  let xt = [], yt = [];
  if (lx) { for (let d = Math.floor(x0); d <= Math.ceil(x1); d++) { xt.push({ v: d, major: true }); for (let k = 2; k < 10; k++) { const v = d + Math.log10(k); if (v > x0 && v < x1) xt.push({ v, major: false }); } } xt = xt.filter(t => t.v >= x0 - 1e-9 && t.v <= x1 + 1e-9); } else { const st = niceStep(x1 - x0, 7); for (let v = Math.ceil(x0 / st - 1e-9) * st; v <= x1 + st * 1e-9; v += st) xt.push({ v: +v.toPrecision(12), major: true }); }
  if (ly) { for (let d = Math.floor(y0); d <= Math.ceil(y1); d++) yt.push({ v: d, major: true }); yt = yt.filter(t => t.v >= y0 - 1e-9 && t.v <= y1 + 1e-9); } else { const st = niceStep(y1 - y0, 6); for (let v = Math.ceil(y0 / st - 1e-9) * st; v <= y1 + st * 1e-9; v += st) yt.push({ v: +v.toPrecision(12), major: true }); }
  const X = v => m.l + (tx(v) - x0) / (x1 - x0) * (W - m.l - m.r), Y = v => H - m.b - (ty(v) - y0) / (y1 - y0) * (H - m.t - m.b);
  const unlog = (t, lg) => lg ? Math.pow(10, t) : t; const lab = t => tickFmt(unlog(t.v, lx));
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(def.title || 'chart')}" class="chart-svg">`;
  if (def.title) s += `<text class="c-title" x="${m.l}" y="20">${esc(def.title)}</text>`;
  for (const t of xt) { const px = m.l + (t.v - x0) / (x1 - x0) * (W - m.l - m.r); s += `<line class="${t.major ? 'c-grid' : 'c-grid minor'}" x1="${px}" x2="${px}" y1="${m.t}" y2="${H - m.b}"/>`; if (t.major) s += `<text class="c-tick" x="${px}" y="${H - m.b + 16}" text-anchor="middle">${lx ? tickFmt(Math.pow(10, t.v)) : tickFmt(t.v)}</text>`; }
  for (const t of yt) { const py = H - m.b - (t.v - y0) / (y1 - y0) * (H - m.t - m.b); s += `<line class="c-grid" x1="${m.l}" x2="${W - m.r}" y1="${py}" y2="${py}"/><text class="c-tick" x="${m.l - 8}" y="${py + 4}" text-anchor="end">${ly ? tickFmt(Math.pow(10, t.v)) : tickFmt(t.v)}</text>`; }
  s += `<rect class="c-frame" x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}"/>`;
  s += `<text class="c-axis" x="${(m.l + W - m.r) / 2}" y="${H - 8}" text-anchor="middle">${esc(def.x || '')}</text><text class="c-axis" transform="translate(14 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">${esc(def.y || '')}</text>`;
  s += `<clipPath id="cp${root.__id = UI.uid()}"><rect x="${m.l}" y="${m.t}" width="${W - m.l - m.r}" height="${H - m.t - m.b}"/></clipPath><g clip-path="url(#cp${root.__id})">`;
  series.forEach((sr, k) => { const col = sr.color || PAL[k % PAL.length]; sr.__c = col; const showLine = sr.line !== false && (!sr.points || sr.line); let d = ''; let pen = false; for (let i = 0; i < sr.x.length; i++) { const a = sr.x[i], b = sr.y[i]; if (!isFinite(a) || !isFinite(b) || (lx && a <= 0) || (ly && b <= 0)) { pen = false; continue; } d += (pen ? 'L' : 'M') + X(a).toFixed(1) + ' ' + Y(b).toFixed(1); pen = true; }
    if (showLine || !sr.points) s += `<path d="${d}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round" ${sr.dash ? 'stroke-dasharray="6 4"' : ''}/>`;
    if (sr.points && sr.x.length <= 400) for (let i = 0; i < sr.x.length; i++) { const a = sr.x[i], b = sr.y[i]; if (!isFinite(a) || !isFinite(b) || (lx && a <= 0) || (ly && b <= 0)) continue; s += `<circle cx="${X(a).toFixed(1)}" cy="${Y(b).toFixed(1)}" r="${sr.x.length > 120 ? 1.8 : 3.4}" fill="${col}" stroke="#fff" stroke-width="1"/>`; } });
  s += `</g><g class="c-hover" style="display:none"><line class="c-cross" y1="${m.t}" y2="${H - m.b}"/><circle r="5" class="c-dot"/></g></svg>`;
  const wrap = h('div', { class: 'chart-plot', html: s }); root.append(wrap);
  if (series.length > 1 || (series[0] && series[0].name)) root.append(h('div', { class: 'chart-legend' }, series.map((sr, k) => h('span', { class: 'leg' }, h('i', { style: { background: sr.__c, borderTop: sr.dash ? '2px dashed ' + sr.__c : '' } }), sr.name || ('Series ' + (k + 1))))));
  const tip = h('div', { class: 'chart-tip', style: { display: 'none' } }); wrap.append(tip); const svg = wrap.querySelector('svg'), hov = svg.querySelector('.c-hover'), cross = hov.querySelector('.c-cross'), dot = hov.querySelector('.c-dot');
  svg.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) * W / r.width, py = (e.clientY - r.top) * H / r.height; let best = null, bd = 1e9; series.forEach((sr, k) => { for (let i = 0; i < sr.x.length; i++) { const a = sr.x[i], b = sr.y[i]; if (!isFinite(a) || !isFinite(b) || (lx && a <= 0) || (ly && b <= 0)) continue; const dx = X(a) - px, dy = Y(b) - py, d = dx * dx + dy * dy * 0.25; if (d < bd) { bd = d; best = { sr, k, i, a, b }; } } }); if (!best || bd > 2500) { hov.style.display = 'none'; tip.style.display = 'none'; return; } const cx = X(best.a), cy = Y(best.b); hov.style.display = ''; cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); dot.setAttribute('cx', cx); dot.setAttribute('cy', cy); dot.setAttribute('fill', best.sr.__c); tip.style.display = ''; tip.style.left = (cx / W * 100) + '%'; tip.style.top = (cy / H * 100) + '%'; tip.innerHTML = `<b>${esc(best.sr.name || '')}</b><br>${esc(def.x ? def.x.split('(')[0].trim() : 'x')}: ${UI.fmt(best.a, 4)}<br>${esc(def.y ? def.y.split('(')[0].trim() : 'y')}: ${UI.fmt(best.b, 4)}`; });
  svg.addEventListener('pointerleave', () => { hov.style.display = 'none'; tip.style.display = 'none'; });
  return root;
};
/* ---------- oscilloscope ---------- */
const VDIV = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20], TDIV = [];
for (const d of [1e-7, 1e-6, 1e-5, 1e-4, 1e-3, 1e-2, 1e-1, 1]) for (const m of [1, 2, 5]) TDIV.push(d * m);
UI.VDIV = VDIV; UI.TDIV = TDIV;
UI.Scope = function (opts) {
  opts = opts || {}; const S = this; S.set = Object.assign({ v1: 1, v2: 1, p1: 0, p2: 0, c1: 'dc', c2: 'dc', on1: true, on2: true, tdiv: 1e-3, hpos: 0, trigSrc: 1, level: 0, slope: 1, mode: 'auto', xy: false, cur: false, cx1: 2, cx2: 6, cy1: 2, cy2: -2 }, opts.settings || {});
  S.data = null; S.onChange = opts.onChange || (() => { });
  const cv = h('canvas', { class: 'scope-cv', width: 760, height: 560, tabindex: 0, 'aria-label': 'Oscilloscope screen' });
  const el = S.el = h('div', { class: 'scope' }); const meas = h('div', { class: 'scope-meas' });
  const sel = (key, arr, fmtf) => { const s = h('select', { 'aria-label': key, onchange: () => { S.set[key] = +s.value; S.draw(); S.onChange(key); } }, arr.map(v => h('option', { value: v }, fmtf(v)))); s.value = S.set[key]; if (s.value != S.set[key]) { s.value = arr.reduce((b, v) => Math.abs(Math.log(v / S.set[key])) < Math.abs(Math.log(b / S.set[key])) ? v : b); S.set[key] = +s.value; } return s; };
  const vf = v => v >= 1 ? v + ' V' : (v * 1000) + ' mV', tf = t => t >= 1 ? t + ' s' : t >= 1e-3 ? +(t * 1e3).toPrecision(2) + ' ms' : +(t * 1e6).toPrecision(2) + ' µs';
  const rng = (key, min, max, step, lbl) => { const r = h('input', { type: 'range', min, max, step, value: S.set[key], 'aria-label': lbl, oninput: () => { S.set[key] = +r.value; S.draw(); S.onChange(key); } }); S.__r = S.__r || {}; S.__r[key] = r; return r; };
  const chk = (key, lbl) => { const c = h('input', { type: 'checkbox', onchange: () => { S.set[key] = c.checked; S.draw(); S.onChange(key); } }); c.checked = !!S.set[key]; return h('label', { class: 'chk' }, c, lbl); };
  const cpl = key => { const s = h('select', { 'aria-label': 'coupling', onchange: () => { S.set[key] = s.value; S.draw(); S.onChange(key); } }, ['dc', 'ac', 'gnd'].map(v => h('option', { value: v }, v.toUpperCase()))); s.value = S.set[key]; return s; };
  S.tdivSel = sel('tdiv', TDIV, tf); S.v1Sel = sel('v1', VDIV, vf); S.v2Sel = sel('v2', VDIV, vf);
  const trigSrc = h('select', { 'aria-label': 'trigger source', onchange: () => { S.set.trigSrc = +trigSrc.value; S.draw(); S.onChange('trig'); } }, h('option', { value: 1 }, 'CH1'), h('option', { value: 2 }, 'CH2')); trigSrc.value = S.set.trigSrc;
  const slope = h('select', { 'aria-label': 'trigger slope', onchange: () => { S.set.slope = +slope.value; S.draw(); S.onChange('trig'); } }, h('option', { value: 1 }, 'Rising ↗'), h('option', { value: -1 }, 'Falling ↘')); slope.value = S.set.slope;
  const mode = h('select', { 'aria-label': 'trigger mode', onchange: () => { S.set.mode = mode.value; S.draw(); } }, h('option', { value: 'auto' }, 'Auto'), h('option', { value: 'norm' }, 'Normal')); mode.value = S.set.mode;
  const xy = chk('xy', 'X–Y'), cur = chk('cur', 'Cursors');
  const ctl = h('div', { class: 'scope-ctl' },
    h('div', { class: 'sc-col ch1' }, h('b', null, 'CH1'), chk('on1', 'On'), S.v1Sel, cpl('c1'), h('label', null, 'Pos', rng('p1', -4, 4, 0.05, 'CH1 position'))),
    h('div', { class: 'sc-col ch2' }, h('b', null, 'CH2'), chk('on2', 'On'), S.v2Sel, cpl('c2'), h('label', null, 'Pos', rng('p2', -4, 4, 0.05, 'CH2 position'))),
    h('div', { class: 'sc-col tb' }, h('b', null, 'Time base'), S.tdivSel, h('label', null, 'H-pos', rng('hpos', 0, 5, 0.05, 'Horizontal position')), xy, cur),
    h('div', { class: 'sc-col tg' }, h('b', null, 'Trigger'), trigSrc, slope, mode, h('label', null, 'Level', rng('level', -4, 4, 0.05, 'Trigger level'))));
  el.append(h('div', { class: 'scope-body' }, cv, meas), ctl); S.cv = cv; S.meas = meas; S.sync = () => { S.tdivSel.value = S.set.tdiv; S.v1Sel.value = S.set.v1; S.v2Sel.value = S.set.v2; };
  /* cursor dragging */
  let drag = null; const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 10, 4 - (e.clientY - r.top) / r.height * 8]; };
  cv.addEventListener('pointerdown', e => { if (!S.set.cur) return; const [x, y] = pos(e), c = S.set; const cand = [['cx1', Math.abs(x - c.cx1) * 0.8], ['cx2', Math.abs(x - c.cx2) * 0.8], ['cy1', Math.abs(y - c.cy1)], ['cy2', Math.abs(y - c.cy2)]].sort((a, b) => a[1] - b[1])[0]; if (cand[1] < 0.5) { drag = cand[0]; cv.setPointerCapture(e.pointerId); } });
  cv.addEventListener('pointermove', e => { if (!drag) return; const [x, y] = pos(e); S.set[drag] = drag[1] === 'x' ? Math.max(0, Math.min(10, x)) : Math.max(-4, Math.min(4, y)); S.draw(); });
  cv.addEventListener('pointerup', () => drag = null);
  cv.addEventListener('keydown', e => { const k = e.key; if (k === '+' || k === '=') { const i = TDIV.indexOf(S.set.tdiv); if (i > 0) { S.set.tdiv = TDIV[i - 1]; S.sync(); S.draw(); S.onChange('tdiv'); } } if (k === '-') { const i = TDIV.indexOf(S.set.tdiv); if (i < TDIV.length - 1) { S.set.tdiv = TDIV[i + 1]; S.sync(); S.draw(); S.onChange('tdiv'); } } });
  S.setData = d => { S.data = d; S.draw(); };
  /* auto-set from the data */
  S.autoset = () => { const d = S.data; if (!d) return; const stats = y => { let lo = 1e300, hi = -1e300; for (const v of y) { if (v < lo) lo = v; if (v > hi) hi = v; } return [lo, hi]; }; const pick = (pp) => VDIV.find(v => v * 6.4 >= pp) || 20; for (const [k, key, pk] of [[0, 'v1', 'p1'], [1, 'v2', 'p2']]) { const y = d.y[k]; if (!y) continue; const [lo, hi] = stats(y); S.set[key] = pick(Math.max(hi - lo, 1e-4)); S.set[pk] = -((hi + lo) / 2) / S.set[key]; } const f = S.freqOf(d, 0) || S.freqOf(d, 1); if (f) { S.set.tdiv = TDIV.find(t => t * 10 >= 3 / f) || TDIV[TDIV.length - 1]; } S.set.level = 0; S.sync(); S.__r.p1.value = S.set.p1; S.__r.p2.value = S.set.p2; S.draw(); S.onChange('auto'); };
  S.freqOf = (d, k) => { const y = d.y[k]; if (!y || !d.t) return 0; let lo = 1e300, hi = -1e300; for (const v of y) { lo = Math.min(lo, v); hi = Math.max(hi, v); } if (hi - lo < 1e-6) return 0; const mid = (hi + lo) / 2, hy = (hi - lo) * 0.05; let first = -1, last = -1, n = 0, st = 0; for (let i = 1; i < y.length; i++) { if (st <= 0 && y[i - 1] < mid - hy && y[i] >= mid) { const tt = d.t[i - 1] + (mid - y[i - 1]) / (y[i] - y[i - 1]) * (d.t[i] - d.t[i - 1]); if (first < 0) first = tt; last = tt; n++; st = 1; } if (y[i] < mid - hy) st = 0; } return n > 1 ? (n - 1) / (last - first) : 0; };
  /* sample a record at time t (linear interpolation, forward-moving pointer) */
  const sampler = (t, y) => { let j = 0; return tt => { while (j < t.length - 2 && t[j + 1] < tt) j++; const a = t[j], b = t[j + 1]; if (tt < a || tt > b + (b - a) * 1.5) return NaN; const u = b > a ? (tt - a) / (b - a) : 0; return y[j] + (y[j + 1] - y[j]) * Math.min(1, Math.max(0, u)); }; };
  S.draw = () => {
    const c = cv.getContext('2d'), W = cv.width, H = cv.height, d = S.data, st = S.set; c.clearRect(0, 0, W, H); c.fillStyle = '#04100a'; c.fillRect(0, 0, W, H);
    const gx = W / 10, gy = H / 8; c.lineWidth = 1; c.strokeStyle = 'rgba(70,200,120,.22)'; c.beginPath(); for (let i = 0; i <= 10; i++) { c.moveTo(i * gx, 0); c.lineTo(i * gx, H); } for (let j = 0; j <= 8; j++) { c.moveTo(0, j * gy); c.lineTo(W, j * gy); } c.stroke(); c.strokeStyle = 'rgba(90,230,150,.5)'; c.beginPath(); c.moveTo(0, H / 2); c.lineTo(W, H / 2); c.moveTo(W / 2, 0); c.lineTo(W / 2, H); c.stroke(); c.strokeStyle = 'rgba(70,200,120,.35)'; c.beginPath(); for (let i = 0; i < 50; i++) { const x = i * gx / 5; c.moveTo(x, H / 2 - 4); c.lineTo(x, H / 2 + 4); } for (let j = 0; j < 40; j++) { const y = j * gy / 5; c.moveTo(W / 2 - 4, y); c.lineTo(W / 2 + 4, y); } c.stroke();
    const out = { }; const cols = ['#ffd400', '#2ee6ff'];
    const txtLine = (s, x, y, col) => { c.fillStyle = col; c.font = '600 15px "Ubuntu Mono",monospace'; c.fillText(s, x, y); };
    if (!d || !d.t || d.t.length < 3 || !(d.y[0] || d.y[1])) { txtLine('NO SIGNAL: press Run', W / 2 - 100, H / 2 - 20, '#6fdc9a'); meas.textContent = ''; return; }
    const coup = (k, y) => { const cp = st['c' + (k + 1)]; if (cp === 'gnd') return y.map(() => 0); if (cp === 'ac') { let m = 0; for (const v of y) m += v; m /= y.length; return y.map(v => v - m); } return y; };
    const ys = [0, 1].map(k => d.y[k] ? coup(k, d.y[k]) : null);
    if (st.xy) { if (!ys[0] || !ys[1]) { txtLine('X–Y needs both channels', 20, 30, '#6fdc9a'); return; } c.strokeStyle = '#7dff9e'; c.shadowColor = '#4dff88'; c.shadowBlur = 8; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < ys[0].length; i++) { const x = W / 2 + (ys[0][i] / st.v1 + st.p1) * gx, y = H / 2 - (ys[1][i] / st.v2 + st.p2) * gy; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.shadowBlur = 0; txtLine(`X: CH1 ${vf(st.v1)}/div   Y: CH2 ${vf(st.v2)}/div`, 12, 22, '#6fdc9a'); meas.textContent = ''; return; }
    const T = d.t, tstart = T[0], tend = T[T.length - 1], span = st.tdiv * 10;
    /* trigger */
    const ts = ys[st.trigSrc - 1] || ys[0] || ys[1]; let tt = null, trigged = false;
    if (ts) { const lvl = st.level * (st.trigSrc === 1 ? st.v1 : st.v2) - 0; const lv = lvl - (st.trigSrc === 1 ? st.p1 * st.v1 : st.p2 * st.v2) * 0 ; const t0 = Math.max(tstart, d.tmin == null ? tstart : d.tmin); const hist = (st.slope > 0 ? 1 : -1) * 0; for (let i = 1; i < T.length; i++) { if (T[i] < t0) continue; const a = ts[i - 1] - lv, b = ts[i] - lv; if (st.slope > 0 ? (a < 0 && b >= 0) : (a > 0 && b <= 0)) { tt = T[i - 1] + (0 - a) / (b - a) * (T[i] - T[i - 1]); if (tt + span * 0.98 <= tend + 1e-12 || true) { trigged = true; break; } } } }
    let tl; if (trigged) tl = tt - st.hpos * st.tdiv; else if (st.mode === 'auto') tl = Math.max(tstart, d.tmin == null ? tstart : d.tmin); else { txtLine('WAITING FOR TRIGGER', W / 2 - 110, H / 2 - 20, '#ff9b6f'); meas.textContent = ''; return; }
    if (d.fixed) tl = d.tmin == null ? tstart : d.tmin;
    const N = 720; const traces = [];
    [0, 1].forEach(k => { if (!ys[k] || !st['on' + (k + 1)]) return; const sm = sampler(T, ys[k]), vdiv = k ? st.v2 : st.v1, pp = k ? st.p2 : st.p1; const pts = []; for (let i = 0; i <= N; i++) { const tm = tl + span * i / N, v = sm(tm); pts.push(v); } traces.push({ k, pts, vdiv, pp }); c.strokeStyle = cols[k]; c.shadowColor = cols[k]; c.shadowBlur = 7; c.lineWidth = 2.2; c.lineJoin = 'round'; c.beginPath(); let pen = false; for (let i = 0; i <= N; i++) { const v = pts[i]; if (isNaN(v)) { pen = false; continue; } const x = i / N * W, y = Math.max(-6, Math.min(H + 6, H / 2 - (v / vdiv + pp) * gy)); pen ? c.lineTo(x, y) : c.moveTo(x, y); pen = true; } c.stroke(); c.shadowBlur = 0; c.fillStyle = cols[k]; const gyp = H / 2 - pp * gy; c.fillRect(0, gyp - 6, 9, 12); c.font = '700 10px "PT Sans",sans-serif'; c.fillStyle = '#000'; c.fillText(String(k + 1), 2, gyp + 4); });
    if (trigged || d.fixed) { const lvY = H / 2 - (st.level + ((st.trigSrc === 1) ? st.p1 : st.p2)) * gy; c.fillStyle = '#ff9b6f'; c.fillRect(W - 10, lvY - 4, 10, 8); }
    txtLine(`CH1 ${vf(st.v1)}${st.c1 === 'ac' ? '~' : ''}  CH2 ${vf(st.v2)}${st.c2 === 'ac' ? '~' : ''}  ${tf(st.tdiv)}/div  ${trigged ? 'TRIG' : 'AUTO'}`, 10, H - 10, '#8be8b0');
    /* cursors */
    if (st.cur) { c.setLineDash([6, 5]); c.lineWidth = 1.4; c.strokeStyle = '#ffffff'; c.beginPath(); for (const k of ['cx1', 'cx2']) { c.moveTo(st[k] * gx, 0); c.lineTo(st[k] * gx, H); } for (const k of ['cy1', 'cy2']) { c.moveTo(0, H / 2 - st[k] * gy); c.lineTo(W, H / 2 - st[k] * gy); } c.stroke(); c.setLineDash([]); }
    /* measurements */
    const lines = []; for (const tr of traces) { const v = tr.pts.filter(x => !isNaN(x)); if (!v.length) continue; let lo = 1e300, hi = -1e300, sm = 0, sq = 0; for (const x of v) { lo = Math.min(lo, x); hi = Math.max(hi, x); sm += x; sq += x * x; } const mean = sm / v.length, rms = Math.sqrt(sq / v.length); const f = S.freqOf({ t: T, y: [tr.k === 0 ? d.y[0] : null, tr.k === 1 ? d.y[1] : null] }, tr.k); lines.push(`<div class="m ch${tr.k + 1}"><b>CH${tr.k + 1}</b> Vpp ${UI.fmt(hi - lo, 4)}V · Vmax ${UI.fmt(hi, 4)}V · Vmin ${UI.fmt(lo, 4)}V · mean ${UI.fmt(mean, 3)}V · rms ${UI.fmt(rms, 4)}V${f ? ' · f ' + UI.fmt(f, 4) + 'Hz · T ' + UI.fmt(1 / f, 4) + 's' : ''}</div>`); }
    if (st.cur) { const dt = (st.cx2 - st.cx1) * st.tdiv; lines.push(`<div class="m cur"><b>Cursors</b> ΔT ${UI.fmt(Math.abs(dt), 4)}s${dt ? ' · 1/ΔT ' + UI.fmt(1 / Math.abs(dt), 4) + 'Hz' : ''} · ΔV(CH1) ${UI.fmt(Math.abs(st.cy1 - st.cy2) * st.v1, 4)}V · ΔV(CH2) ${UI.fmt(Math.abs(st.cy1 - st.cy2) * st.v2, 4)}V</div>`); }
    meas.innerHTML = lines.join('');
  };
  S.draw();
};
})();
