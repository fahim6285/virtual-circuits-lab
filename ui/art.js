/* Part artwork: schematic symbols and realistic bench graphics, drawn in part-local coordinates (pins at PARTS.DEFS positions). */
(function () {
'use strict';
const UI = window.UI, DEFS = PARTS.DEFS;
const f = n => +n.toFixed(2);
/* ---------- value labels ---------- */
const sf = (x, u) => UI.fmt(x) + u;
UI.valueLabel = (part) => {
  const p = Object.assign(PARTS.defaults(part.type), part.p || {});
  switch (part.type) {
    case 'res': return sf(p.r, 'Ω'); case 'rheo': return sf(p.r, 'Ω') + ' / ' + sf(p.rmax, 'Ω'); case 'pot': return sf(p.r, 'Ω'); case 'cap': case 'ecap': case 'vcap': return sf(p.c, 'F'); case 'ind': return sf(p.l, 'H');
    case 'psu': case 'dcsup': return sf(p.v, 'V'); case 'acsrc': return sf(p.v, 'V ') + p.f + 'Hz'; case 'isrc': return sf(p.i, 'A');
    case 'fg': return p.wave + ' ' + sf(p.f, 'Hz') + ' ' + sf(p.vpp, 'Vpp'); case 'dio': case 'bjt_n': case 'bjt_p': case 'opamp': return p.model; case 'zener': return sf(p.vz, 'V'); case 'led': return p.color;
    case 'sw_spst': case 'push': return p.closed ? 'closed' : 'open'; case 'sw_spdt': case 'sw_dpdt': return 'pos ' + p.pos;
    case 'photod': case 'phototr': return p.lux + ' lux'; case 'dcm': return 'load ' + p.load + ' kg'; case 'ic555': return 'NE555'; case 'xfmr': case 'xfmr_ct': return p.v1 + '/' + p.v2 + ' V';
    case 'mos_n': case 'mos_p': return 'VT ' + p.vt + 'V'; case 'jfet_n': return 'IDSS ' + sf(p.idss, 'A'); case 'ammeter': case 'voltmeter': return '';
    default: return '';
  }
};
/* ---------- schematic symbols ---------- */
const arrow = (x, y, ang, s) => { s = s || 6; const a = ang * Math.PI / 180, c = Math.cos(a), si = Math.sin(a); const P = (dx, dy) => f(x + dx * c - dy * si) + ' ' + f(y + dx * si + dy * c); return `<path class="fill" d="M${P(0, 0)}L${P(-s, -s * 0.55)}L${P(-s, s * 0.55)}Z"/>`; };
const lightArrows = (x, y, inward) => { const a = (dx, dy) => inward ? `<path d="M${x + dx} ${y + dy}l-7 7m0 0h5m-5 0v-5"/>` : `<path d="M${x} ${y}l7 -7m0 0h-5m5 0v5"/>`; return a(0, 0) + (inward ? a(8, -5) : `<path d="M${x + 8} ${y + 5}l7 -7m0 0h-5m5 0v5"/>`); };
const circle = (r, cx, cy) => `<circle cx="${cx || 0}" cy="${cy || 0}" r="${r}"/>`;
const txt = (s, x, y, size, cls) => `<text class="sym-t ${cls || ''}" x="${x}" y="${y}" font-size="${size || 11}">${UI.esc(s)}</text>`;
const mark = (x, y) => `<circle class="fill" cx="${x}" cy="${y}" r="2.2"/>`;
const coilV = (x, y0, n, dir) => { let d = `M${x} ${y0}`; for (let i = 0; i < n; i++) d += `a7.5 7.5 0 0 ${dir} 0 15`; return d; };
const SYM = {
  gnd: () => `<path d="M0 0V8M-12 8H12M-8 13H8M-4 18H4"/>`,
  res: () => `<path d="M-40 0H-24L-18 -8L-6 8L6 -8L18 8L24 0H40"/>`,
  rheo: () => `<path d="M-40 0H-24L-18 -8L-6 8L6 -8L18 8L24 0H40"/><path d="M-22 14L20 -14"/>${arrow(20, -14, -34)}`,
  pot: () => `<path d="M-40 0H-24L-18 -8L-6 8L6 -8L18 8L24 0H40M0 -30V-8"/>${arrow(0, -6, 90)}`,
  cap: () => `<path d="M-40 0H-5M5 0H40M-5 -14V14M5 -14V14"/>`,
  ecap: () => `<path d="M-40 0H-5M7 0H40M-5 -14V14M10 -14Q2 0 10 14"/>${txt('+', -16, -8, 10)}`,
  vcap: () => `<path d="M-40 0H-5M5 0H40M-5 -14V14M5 -14V14M-14 12L14 -14"/>${arrow(14, -14, -42)}`,
  ind: () => `<path d="M-40 0H-24a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0a6 6 0 0 1 12 0H40"/>`,
  psu: () => `<path d="M0 -30V-20M0 20V30"/><rect x="-24" y="-20" width="48" height="40" rx="4"/><path d="M-10 -5H10M-6 5H6"/>${txt('+', 15, -10, 11)}${txt('−', 15, 16, 11)}`,
  dcsup: () => SYM.psu(),
  fg: () => `<path d="M0 -30V-20M0 20V30"/>${circle(20)}<path d="M-12 0q6 -12 12 0t12 0"/>`,
  acsrc: (pt) => `<path d="M0 -30V-20M0 20V30"/>${circle(20)}<path d="M-12 0q6 -12 12 0t12 0"/>${txt('L', 24, -20, 9)}${txt('N', 24, 26, 9)}`,
  isrc: () => `<path d="M0 -30V-20M0 20V30"/>${circle(20)}<path d="M0 10V-10"/>${arrow(0, -12, -90)}`,
  sw_spst: (pt, p) => `<path d="M-30 0H-14M14 0H30"/><circle cx="-14" cy="0" r="2.5"/><circle cx="14" cy="0" r="2.5"/><path d="${p.closed ? 'M-14 0H14' : 'M-14 0L10 -14'}"/>`,
  push: (pt, p) => `<path d="M-30 0H-12M12 0H30"/><circle cx="-12" cy="0" r="2.5"/><circle cx="12" cy="0" r="2.5"/><path d="M-14 ${p.closed ? 0 : -6}H14M0 ${p.closed ? 0 : -6}V-18M-7 -18H7"/>`,
  sw_spdt: (pt, p) => `<path d="M-30 0H-14M14 -10H30M14 10H30"/><circle cx="-14" cy="0" r="2.5"/><circle cx="14" cy="-10" r="2.5"/><circle cx="14" cy="10" r="2.5"/><path d="M-14 0L${p.pos === 'A' ? '11 -9' : '11 9'}"/>`,
  sw_dpdt: (pt, p) => `<path d="M-30 -20H-14M14 -30H30M14 -10H30M-30 20H-14M14 10H30M14 30H30"/>${[[-20, -30, -10], [20, 10, 30]].map(([c, a, b]) => `<circle cx="-14" cy="${c}" r="2.5"/><circle cx="14" cy="${a}" r="2.5"/><circle cx="14" cy="${b}" r="2.5"/><path d="M-14 ${c}L11 ${p.pos === 'A' ? a + 1 : b - 1}"/>`).join('')}<path class="dash" d="M-2 -10V10"/>`,
  sw_dip4: (pt, p) => { let s = `<rect x="-26" y="-40" width="52" height="80" rx="3"/>`; for (let k = 0; k < 4; k++) { const y = -30 + 20 * k; s += `<path d="M-40 ${y}H-26M26 ${y}H40"/><rect class="fillsoft" x="-14" y="${y - 5}" width="28" height="10" rx="2"/><rect class="fill" x="${p.bits[k] ? 2 : -14}" y="${y - 5}" width="12" height="10" rx="2"/>`; } return s; },
  relay: () => `<path d="M-40 -20H-24M-40 20H-24M40 0H30M40 -20H30M40 20H30"/><rect x="-24" y="-24" width="20" height="48"/><path d="M-14 -24V-30"/><path class="dash" d="M-4 0H10"/><circle cx="30" cy="-20" r="2.5"/><circle cx="30" cy="20" r="2.5"/><path d="M30 0L12 12"/><circle cx="30" cy="0" r="2.5"/>`,
  xfmr: () => `<path d="M-40 -30H-14${coilV(-14, -30, 4, 1)}H-40M-14 30H-40M40 -30H14${coilV(14, -30, 4, 0)}M14 30H40M-4 -30V30M4 -30V30"/>${mark(-30, -26)}${mark(30, -26)}`,
  xfmr_ct: () => `<path d="M-40 -30H-14${coilV(-14, -30, 4, 1)}M-14 30H-40M40 -30H14${coilV(14, -30, 4, 0)}M14 30H40M-4 -30V30M4 -30V30M14 0H40"/>${mark(-30, -26)}${mark(30, -26)}`,
  dio: () => `<path d="M-30 0H-10M10 0H30M-10 -10V10L10 0ZM10 -10V10"/>`,
  zener: () => `<path d="M-30 0H-10M10 0H30M-10 -10V10L10 0ZM6 -13L10 -10V10L14 13"/>`,
  led: () => `<path d="M-30 0H-10M10 0H30M-10 -10V10L10 0ZM10 -10V10"/><path d="M-2 -13l7 -7m0 0h-5m5 0v5M6 -9l7 -7m0 0h-5m5 0v5"/>`,
  photod: () => `<path d="M-30 0H-10M10 0H30M-10 -10V10L10 0ZM10 -10V10"/><path d="M-12 -20l7 7m0 0h-5m5 0v-5M-3 -24l7 7m0 0h-5m5 0v-5"/>`,
  bjt_n: () => `<circle class="soft" cx="0" cy="0" r="26"/><path d="M-30 0H-8M-8 -16V16M-8 -6L10 -18V-30M-8 6L10 18V30"/>${arrow(10, 18, 33.7, 7)}`,
  bjt_p: () => `<circle class="soft" cx="0" cy="0" r="26"/><path d="M-30 0H-8M-8 -16V16M-8 -6L10 -18V-30M-8 6L10 18V30"/>${arrow(-4, 3.4, 213.7, 7)}`,
  phototr: () => `<circle class="soft" cx="0" cy="0" r="26"/><path class="dash" d="M-30 0H-8"/><path d="M-8 -16V16M-8 -6L10 -18V-30M-8 6L10 18V30"/>${arrow(10, 18, 33.7, 7)}${lightArrows(-34, -22, true).replace(/l-7 7/g, 'l7 7')}`,
  jfet_n: () => `<circle class="soft" cx="0" cy="0" r="26"/><path d="M-30 0H-6M0 -18V18M0 -12H10V-30M0 12H10V30"/>${arrow(-1, 0, 0, 7)}`,
  mos_n: () => `<circle class="soft" cx="0" cy="0" r="26"/><path d="M-30 0H-12M-12 -14V14M-4 -16V-8M-4 -4V4M-4 8V16M-4 -12H10V-30M-4 12H10V30M-4 0H10V12"/>${arrow(-3, 0, 0, 7)}`,
  mos_p: () => `<circle class="soft" cx="0" cy="0" r="26"/><path d="M-30 0H-12M-12 -14V14M-4 -16V-8M-4 -4V4M-4 8V16M-4 -12H10V-30M-4 12H10V30M-4 0H10V-12"/>${arrow(8, 0, 180, 7)}`.replace('V-12"', 'V-12"'),
  scr: () => `<path d="M0 -30V-10M0 10V30M-12 -10H12L0 10ZM-12 10H12M-30 10H-14L-4 10"/>`.replace('M-30 10H-14L-4 10', 'M-30 10H-12L-5 4'),
  ujt: () => `<path d="M-30 0H-10L0 8M0 -16V16M0 -10L10 -18V-30M0 12L10 18V30"/>${arrow(0, 8, 40, 6)}`,
  opamp: () => `<path d="M-30 -30L50 0L-30 30ZM-40 -10H-30M-40 10H-30M0 -30V-19M0 30V19"/>${txt('−', -25, -6, 13)}${txt('+', -25, 15, 13)}`,
  ic555: () => { let s = `<rect x="-40" y="-50" width="80" height="100" rx="3"/><path d="M-50 -30H-40M-50 0H-40M-50 30H-40M50 -20H40M50 20H40M-10 -60V-50M10 -60V-50M0 60V50"/>`; const L = [['TRIG', -34, -26], ['THR', -34, 4], ['CTRL', -34, 34]], R = [['OUT', 34, -16], ['DIS', 34, 24]]; L.forEach(([t, x, y]) => s += txt(t, x, y, 9, 'l')); R.forEach(([t, x, y]) => s += txt(t, x, y, 9, 'r')); return s + txt('VCC', -10, -42, 8) + txt('RST', 12, -42, 8) + txt('GND', 0, 44, 8) + txt('555', 0, 4, 14); },
  ammeter: () => `<path d="M-30 0H-14M14 0H30"/>${circle(14)}${txt('A', 0, 5, 14)}`,
  voltmeter: () => `<path d="M-30 0H-14M14 0H30"/>${circle(14)}${txt('V', 0, 5, 14)}`,
  dmm: () => `<path d="M-40 -10H-28M-40 10H-28"/><rect x="-28" y="-22" width="56" height="44" rx="4"/><rect class="fillsoft" x="-22" y="-16" width="44" height="14" rx="2"/>${txt('DMM', 0, 14, 10)}`,
  wattmeter: () => `<path d="M-40 -10H-26M40 -10H26M-40 10H-26M40 10H26"/>${circle(22)}${txt('W', 0, 5, 14)}<path d="M-14 -10H14" /><path d="M-10 10q3 -6 5 0t5 0t5 0t5 0" />`,
  dcm: () => `<path d="M-20 -40V-28M20 -40V-28M-20 40V28M20 40V28"/>${circle(28)}${txt('M', 0, 5, 16)}<path d="M-10 -22H10M-10 22H10" class="dash"/>`,
  breadboard: () => `<rect x="-30" y="-20" width="60" height="40"/>`,
  pcb: () => `<rect x="-30" y="-20" width="60" height="40"/>`
};
UI.SYM = SYM;
/* ---------- realistic bench art ---------- */
const BAND = ['#111', '#7a3b0f', '#d22', '#f80', '#ee0', '#2a2', '#24d', '#a3a', '#888', '#fff'];
const bandsOf = r => { if (!(r > 0)) return [0, 0, 0]; let e = Math.floor(Math.log10(r)) - 1, m = Math.round(r / Math.pow(10, e)); if (m >= 100) { m = Math.round(m / 10); e++; } if (e < -2) return [0, 0, 0]; return [Math.floor(m / 10), m % 10, e]; };
const lead = (x1, y1, x2, y2) => `<path class="lead" d="M${x1} ${y1}L${x2} ${y2}"/>`;
const post = (x, y, c) => `<circle cx="${x}" cy="${y}" r="5.5" fill="${c}" stroke="#222" stroke-width="1.2"/><circle cx="${x}" cy="${y}" r="2" fill="#222"/>`;
const sock = (x, y, c) => `<circle cx="${x}" cy="${y}" r="5" fill="#222"/><circle cx="${x}" cy="${y}" r="3.2" fill="${c}"/>`;
const panel = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${c || '#cfd5da'}" stroke="#4b5560" stroke-width="1.4"/>`;
const ptxt = (s, x, y, sz, c, anchor) => `<text x="${x}" y="${y}" font-size="${sz || 9}" fill="${c || '#222'}" text-anchor="${anchor || 'middle'}" font-family="system-ui,sans-serif" font-weight="600">${UI.esc(s)}</text>`;
const dial = (cx, cy, r, frac, label) => { const a0 = -150, a1 = -30, a = (a0 + (a1 - a0) * Math.max(0, Math.min(1, frac))) * Math.PI / 180; let ticks = ''; for (let i = 0; i <= 10; i++) { const t = (a0 + (a1 - a0) * i / 10) * Math.PI / 180; ticks += `<path d="M${f(cx + Math.cos(t) * (r - 6))} ${f(cy + Math.sin(t) * (r - 6))}L${f(cx + Math.cos(t) * (r - (i % 5 ? 9 : 12)))} ${f(cy + Math.sin(t) * (r - (i % 5 ? 9 : 12)))}" stroke="#333" stroke-width="1"/>`; } return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#f5f0dc" stroke="#333" stroke-width="1.5"/>${ticks}<path d="M${cx} ${cy + 4}L${f(cx + Math.cos(a) * (r - 8))} ${f(cy + Math.sin(a) * (r - 8))}" stroke="#b00" stroke-width="1.6" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="3" fill="#333"/>${ptxt(label, cx, cy + r * 0.55, 13, '#222')}`; };
const body = (cx, cy, w, h, c, rx) => `<rect x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" rx="${rx == null ? 3 : rx}" fill="${c}" stroke="rgba(0,0,0,.45)" stroke-width="1"/>`;
const to92 = (pt, name, col) => { const c = col || '#2b2b30'; return `<path class="lead" d="M-30 0H-12M10 -30V-12M10 30V12"/><path d="M-14 -14A20 20 0 1 1 -14 14Z" transform="translate(0 0)" fill="${c}" stroke="#000" stroke-width="1"/><path d="M-14 -14V14" stroke="#555" stroke-width="2"/>${ptxt(name, 0, 4, 7, '#ddd')}`; };
const REAL = {
  res: (pt, p) => { const b = bandsOf(p.r), tol = { 1: '#a52', 2: '#c33', 5: '#cb2', 10: '#aaa' }[p.tol] || '#cb2'; return `${lead(-40, 0, -17, 0)}${lead(17, 0, 40, 0)}<rect x="-18" y="-7" width="36" height="14" rx="6" fill="#e3c590" stroke="#7a5b25" stroke-width="1"/>` + [[-11, BAND[b[0]]], [-5, BAND[b[1]]], [1, b[2] >= 0 ? BAND[b[2]] : (b[2] === -1 ? '#cb2' : '#ccc')], [11, tol]].map(([x, c]) => `<rect x="${x}" y="-7" width="3.2" height="14" fill="${c}"/>`).join(''); },
  rheo: (pt, p) => `${lead(-40, 0, -26, 0)}${lead(26, 0, 40, 0)}<rect x="-28" y="-12" width="56" height="24" rx="12" fill="#8a5a3a" stroke="#4a2a1a"/><path d="M-20 -6V6M-14 -6V6M-8 -6V6M-2 -6V6M4 -6V6M10 -6V6M16 -6V6" stroke="#c9a47a" stroke-width="2"/><rect x="-6" y="-17" width="12" height="8" fill="#333"/>`,
  pot: (pt, p) => `${lead(-40, 0, -22, 0)}${lead(22, 0, 40, 0)}${lead(0, -30, 0, -14)}<circle r="20" fill="#2a5db0" stroke="#123" stroke-width="1.2"/><circle r="11" fill="#ddd" stroke="#555"/><path d="M0 0L${f(Math.cos((-225 + 270 * p.pos) * Math.PI / 180) * 10)} ${f(Math.sin((-225 + 270 * p.pos) * Math.PI / 180) * 10)}" stroke="#222" stroke-width="2.4" stroke-linecap="round"/>`,
  cap: () => `${lead(-40, 0, -4, 0)}${lead(4, 0, 40, 0)}<path d="M-14 8V-4a14 14 0 0 1 28 0V8Z" transform="translate(0 2)" fill="#e8a33a" stroke="#8a5a10"/><rect x="-14" y="8" width="28" height="3" fill="#e8a33a"/>`,
  vcap: () => REAL.cap(),
  ecap: (pt, p) => `${lead(-40, 0, -16, 0)}${lead(16, 0, 40, 0)}<rect x="-18" y="-12" width="36" height="24" rx="4" fill="#1b3a8a" stroke="#000"/><rect x="-18" y="-12" width="9" height="24" fill="#c8ccd2"/>${ptxt('−', -13.5, 4, 12, '#222')}${ptxt(UI.fmt(p.c * 1e6, 3) + 'µ', 4, 3, 8, '#fff')}`,
  ind: () => `${lead(-40, 0, -22, 0)}${lead(22, 0, 40, 0)}<rect x="-22" y="-9" width="44" height="18" rx="9" fill="#b66" stroke="#622"/>` + [-14, -7, 0, 7, 14].map(x => `<path d="M${x} -9Q${x + 3} 0 ${x} 9" stroke="#fbb" stroke-width="1.4" fill="none"/>`).join(''),
  dio: () => `${lead(-30, 0, -14, 0)}${lead(14, 0, 30, 0)}<rect x="-15" y="-6" width="30" height="12" rx="3" fill="#222" stroke="#000"/><rect x="7" y="-6" width="4" height="12" fill="#ccc"/>`,
  zener: () => `${lead(-30, 0, -14, 0)}${lead(14, 0, 30, 0)}<rect x="-15" y="-6" width="30" height="12" rx="5" fill="#d6c27a" stroke="#6a5a1a"/><rect x="8" y="-6" width="3.5" height="12" fill="#111"/>`,
  photod: () => REAL.dio(),
  led: (pt, p, st) => { const c = { red: '#e33', green: '#3c5', blue: '#38f' }[p.color] || '#e33', I = st && st.cur && st.cur[pt.id] || 0, g = Math.min(1, Math.max(0, I / 0.012)); return `${lead(-30, 6, -8, 6)}${lead(8, 6, 30, 6)}${g > 0.02 ? `<circle cx="0" cy="-4" r="${16 + 8 * g}" fill="${c}" opacity="${0.18 + 0.4 * g}"/>` : ''}<path d="M-9 8V-4a9 9 0 0 1 18 0V8Z" fill="${c}" opacity="${0.55 + 0.45 * g}" stroke="#000" stroke-opacity=".5"/><rect x="-11" y="8" width="22" height="3" fill="${c}" opacity=".7"/>`; },
  bjt_n: (pt, p) => to92(pt, p.model), bjt_p: (pt, p) => to92(pt, p.model), phototr: () => to92(null, 'PT', '#7a6a2a'), jfet_n: () => to92(null, 'BFW10'), mos_n: (pt, p) => to92(pt, '2N7000'), mos_p: () => to92(null, 'BS250'),
  scr: () => `<path class="lead" d="M0 -30V-14M0 30V14M-30 10H-10"/><rect x="-14" y="-14" width="28" height="28" rx="3" fill="#333" stroke="#000"/><rect x="-14" y="-14" width="28" height="7" fill="#999"/>${ptxt('SCR', 0, 8, 8, '#ddd')}`,
  ujt: () => `<path class="lead" d="M-30 0H-8M10 -30V-10M10 30V10"/><circle r="14" fill="#a9afb5" stroke="#444"/><circle r="10" fill="#777"/>${ptxt('UJT', 0, 3, 7, '#fff')}`,
  sw_spst: (pt, p) => `${lead(-30, 0, -14, 0)}${lead(14, 0, 30, 0)}${panel(-16, -12, 32, 24, '#2f3b45')}<rect x="-8" y="${p.closed ? -4 : -12}" width="16" height="16" rx="2" fill="#d9dde1"/><circle cx="-14" cy="0" r="2" fill="#bbb"/><circle cx="14" cy="0" r="2" fill="#bbb"/>${ptxt(p.closed ? 'ON' : 'OFF', 0, 22, 8, '#444')}`,
  push: (pt, p) => `${lead(-30, 0, -12, 0)}${lead(12, 0, 30, 0)}${panel(-14, -12, 28, 24, '#2f3b45')}<circle r="8" cy="${p.closed ? 1 : -1}" fill="#c33" stroke="#600"/>`,
  sw_spdt: (pt, p) => `<path class="lead" d="M-30 0H-14M14 -10H30M14 10H30"/>${panel(-16, -18, 32, 36, '#2f3b45')}<rect x="-12" y="-6" width="24" height="12" rx="2" fill="#111"/><rect x="${p.pos === 'A' ? 0 : -12}" y="-6" width="12" height="12" rx="2" fill="#e5e8eb"/>${ptxt('A', 22, -14, 8, '#444')}${ptxt('B', 22, 22, 8, '#444')}`,
  sw_dpdt: (pt, p) => `<path class="lead" d="M-30 -20H-14M14 -30H30M14 -10H30M-30 20H-14M14 10H30M14 30H30"/>${panel(-16, -36, 32, 72, '#2f3b45')}<rect x="-12" y="-8" width="24" height="16" rx="2" fill="#111"/><rect x="${p.pos === 'A' ? 0 : -12}" y="-8" width="12" height="16" rx="2" fill="#e5e8eb"/>`,
  sw_dip4: (pt, p) => { let s = `<path class="lead" d="M-40 -30H-24M-40 -10H-24M-40 10H-24M-40 30H-24M40 -30H24M40 -10H24M40 10H24M40 30H24"/>${panel(-24, -38, 48, 76, '#b3201e')}`; for (let k = 0; k < 4; k++) { const y = -30 + 20 * k; s += `<rect x="-14" y="${y - 6}" width="28" height="12" rx="2" fill="#eee"/><rect x="${p.bits[k] ? 0 : -14}" y="${y - 6}" width="14" height="12" rx="2" fill="#222"/>`; } return s; },
  relay: () => `<path class="lead" d="M-40 -20H-26M-40 20H-26M40 0H26M40 -20H26M40 20H26"/>${panel(-26, -28, 52, 56, '#27487a')}${ptxt('RELAY', 0, -8, 9, '#fff')}${ptxt('12 V SPDT', 0, 6, 8, '#cfe')}${ptxt('NO', 17, -16, 7, '#fff')}${ptxt('NC', 17, 24, 7, '#fff')}`,
  xfmr: () => `<path class="lead" d="M-40 -30H-26M-40 30H-26M40 -30H26M40 30H26"/>${panel(-26, -40, 52, 80, '#4a5560')}<rect x="-18" y="-30" width="36" height="60" rx="3" fill="#2b323a"/><path d="M-12 -24V24M12 -24V24" stroke="#c8873a" stroke-width="7" stroke-linecap="round"/>${ptxt('PRI', -34, -2, 7, '#333', 'end')}${ptxt('SEC', 34, -2, 7, '#333', 'start')}`,
  xfmr_ct: () => REAL.xfmr().replace('</svg>', '') + `<path class="lead" d="M40 0H26"/>`,
  dcsup: (pt, p) => REAL.psu(pt, p, null, 'DC 0-250 V'),
  psu: (pt, p, st, title) => `${panel(-34, -32, 68, 64, '#d7dce0')}<rect x="-26" y="-24" width="52" height="20" rx="2" fill="#10261a"/>${ptxt(UI.fmt(p.v, 3) + ' V', 0, -9, 11, '#5f9')}${ptxt(title || 'DC SUPPLY', 0, 6, 7, '#456')}<circle cx="-12" cy="10" r="6" fill="#444" stroke="#111"/><circle cx="12" cy="10" r="6" fill="#444" stroke="#111"/>${ptxt('V', -12, 13, 6, '#fff')}${ptxt('I', 12, 13, 6, '#fff')}<path class="lead" d="M0 -32V-30M0 32V30"/>${post(0, -30, '#d33')}${post(0, 30, '#222')}`,
  fg: (pt, p) => `${panel(-34, -32, 68, 64, '#2b4a6a')}<rect x="-26" y="-24" width="52" height="20" rx="2" fill="#0b1c2c"/>${ptxt(UI.fmt(p.f, 4) + 'Hz', 0, -9, 10, '#7df')}<path d="M-14 8q7 -12 14 0t14 0" stroke="#fff" stroke-width="1.6" fill="none"/>${ptxt('FUNCTION GEN', 0, 24, 6.5, '#cde')}${post(0, -30, '#d33')}${post(0, 30, '#222')}`,
  acsrc: (pt, p) => `${panel(-34, -32, 68, 64, '#556')}<rect x="-26" y="-24" width="52" height="20" rx="2" fill="#221"/>${ptxt(UI.fmt(p.v, 3) + ' V~', 0, -9, 10, '#fc6')}${ptxt('VARIAC', 0, 12, 8, '#dde')}${post(0, -30, '#d33')}${post(0, 30, '#222')}`,
  isrc: (pt, p) => `${panel(-34, -32, 68, 64, '#6a5a8a')}<rect x="-26" y="-24" width="52" height="20" rx="2" fill="#12121e"/>${ptxt(UI.fmt(p.i, 3) + ' A', 0, -9, 10, '#9cf')}${ptxt('CURRENT SRC', 0, 12, 7, '#dde')}${post(0, -30, '#d33')}${post(0, 30, '#222')}`,
  ammeter: (pt, p, st) => { const v = st && st.read && st.read[pt.id]; return `${lead(-30, 0, -22, 0)}${lead(22, 0, 30, 0)}${panel(-24, -22, 48, 44, '#dfe3e6')}${dial(0, 4, 17, v ? Math.abs(v.val) / p.range : 0, 'A')}${sock(-24, 0, '#d33')}${sock(24, 0, '#222')}`; },
  voltmeter: (pt, p, st) => { const v = st && st.read && st.read[pt.id]; return `${lead(-30, 0, -22, 0)}${lead(22, 0, 30, 0)}${panel(-24, -22, 48, 44, '#dfe3e6')}${dial(0, 4, 17, v ? Math.abs(v.val) / p.range : 0, 'V')}${sock(-24, 0, '#d33')}${sock(24, 0, '#222')}`; },
  dmm: (pt, p, st) => { const v = st && st.read && st.read[pt.id]; return `<path class="lead" d="M-40 -10H-30M-40 10H-30"/>${panel(-30, -28, 60, 56, '#e8c334')}<rect x="-24" y="-23" width="48" height="18" rx="2" fill="#9ab88c"/>${ptxt(v ? v.text : '----', 0, -9, 10, '#1d2a17')}<circle cx="0" cy="12" r="8" fill="#222"/><path d="M0 12L5 8" stroke="#fff" stroke-width="1.6"/>${ptxt(p.mode.toUpperCase(), 0, 25, 6, '#333')}${sock(-30, -10, '#d33')}${sock(-30, 10, '#222')}`; },
  wattmeter: (pt, p, st) => { const v = st && st.read && st.read[pt.id]; return `<path class="lead" d="M-40 -10H-30M40 -10H30M-40 10H-30M40 10H30"/>${panel(-30, -26, 60, 52, '#dfe3e6')}${dial(0, 6, 18, v ? Math.abs(v.val) / 500 : 0, 'W')}${sock(-30, -10, '#d33')}${sock(30, -10, '#d33')}${sock(-30, 10, '#222')}${sock(30, 10, '#222')}${ptxt('I', -22, -16, 7)}${ptxt('V', -22, 24, 7)}`; },
  dcm: (pt, p, st) => `<path class="lead" d="M-20 -40V-30M20 -40V-30M-20 40V30M20 40V30"/><rect x="-34" y="-24" width="68" height="48" rx="12" fill="#2f6a52" stroke="#123"/><rect x="-42" y="-8" width="10" height="16" fill="#8a949c"/><circle r="14" fill="#999" stroke="#333"/><circle r="5" fill="#333"/>${ptxt('DC SHUNT MOTOR', 0, 22, 6.5, '#dfd')}${ptxt('A', -20, -22, 8, '#fff')}${ptxt('F', -20, 31, 8, '#fff')}${post(-20, -40, '#d33')}${post(20, -40, '#222')}${post(-20, 40, '#d33')}${post(20, 40, '#222')}`,
  opamp: (pt, p) => `<path class="lead" d="M-40 -10H-14M-40 10H-14M0 -30V-14M0 30V14M50 0H26"/><path d="M-14 -22L26 0L-14 22Z" fill="#232a33" stroke="#000"/>${ptxt(p.model, 2, 3, 6.5, '#9bd')}`,
  ic555: () => `<path class="lead" d="M-50 -30H-30M-50 0H-30M-50 30H-30M50 -20H30M50 20H30M-10 -60V-40M10 -60V-40M0 60V40"/><rect x="-30" y="-40" width="60" height="80" rx="3" fill="#1d1d22" stroke="#000"/><path d="M-6 -40a6 6 0 0 0 12 0" fill="#444"/>${ptxt('NE555', 0, 4, 10, '#ccc')}`
};
UI.REAL = REAL;
/* part bounding box in local coords (for selection / label placement) */
UI.partBox = type => { const pins = DEFS[type].pins; if (!pins.length) return { x0: -30, y0: -20, x1: 30, y1: 20 }; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of pins) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); } const pad = type === 'gnd' ? 0 : 14; if (type === 'gnd') return { x0: -14, y0: 0, x1: 14, y1: 20 }; const w = { ic555: [-42, -52, 42, 52], dcm: [-36, -34, 36, 34], opamp: [-40, -30, 52, 30] }[type]; if (w) return { x0: w[0], y0: w[1], x1: w[2], y1: w[3] }; return { x0: x0 - (x0 === x1 ? 14 : 4), y0: y0 - (y0 === y1 ? 14 : 4), x1: x1 + (x0 === x1 ? 14 : 4), y1: y1 + (y0 === y1 ? 14 : 4) }; };
/* a part drawn on its own (for the parts drawer) */
UI.partThumb = (type, mode) => { const part = { id: 'X', type, p: PARTS.defaults(type) }, p = part.p, b = UI.partBox(type); const w = b.x1 - b.x0 + 20, h = b.y1 - b.y0 + 20; const inner = mode === 'real' && REAL[type] ? REAL[type](part, p, null) : (SYM[type] ? SYM[type](part, p) : ''); return `<svg viewBox="${b.x0 - 10} ${b.y0 - 10} ${w} ${h}" class="thumb ${mode === 'real' ? 'real' : 'sch'}" aria-hidden="true"><g class="sym">${inner}</g></svg>`; };
})();
