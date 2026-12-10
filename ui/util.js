/* Shared helpers for the Virtual Circuits Lab interface */
(function () {
'use strict';
const UI = window.UI = window.UI || {};
const _app = Element.prototype.append; Element.prototype.append = function (...a) { return _app.apply(this, a.filter(x => x != null && x !== false)); };
UI.$ = (s, r) => (r || document).querySelector(s);
UI.$$ = (s, r) => Array.from((r || document).querySelectorAll(s));
UI.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
UI.h = (tag, attrs, ...kids) => { const e = document.createElement(tag); if (attrs) for (const k in attrs) { const v = attrs[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v); else e.setAttribute(k, v === true ? '' : v); } for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : document.createTextNode(kid)); return e; };
UI.svgns = 'http://www.w3.org/2000/svg';
UI.fmt = (x, d) => (window.MODEL ? window.MODEL.fmt(x, d || 4) : String(x));
UI.si = (x, unit, d) => { if (x == null || !isFinite(x)) return '—'; return UI.fmt(x, d || 4) + (unit || ''); };
UI.parseSI = t => { if (typeof t === 'number') return t; const m = /^\s*([+-]?[0-9]*\.?[0-9]+(?:[eE][+-]?[0-9]+)?)\s*(T|G|M|k|K|m|u|µ|n|p|f)?\s*([A-Za-zΩ°%/]*)\s*$/.exec(String(t == null ? '' : t)); if (!m) return NaN; const f = { T: 1e12, G: 1e9, M: 1e6, k: 1e3, K: 1e3, m: 1e-3, u: 1e-6, 'µ': 1e-6, n: 1e-9, p: 1e-12, f: 1e-15 }[m[2]] || 1; return +m[1] * f; };
UI.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
UI.clone = o => JSON.parse(JSON.stringify(o));
UI.toast = (msg, kind) => { let box = UI.$('#toasts'); if (!box) { box = UI.h('div', { id: 'toasts', 'aria-live': 'polite' }); document.body.append(box); } const t = UI.h('div', { class: 'toast ' + (kind || '') }, msg); box.append(t); setTimeout(() => t.classList.add('out'), 3200); setTimeout(() => t.remove(), 3700); };
UI.modal = (title, body, buttons) => { const back = UI.h('div', { class: 'modal-back', onclick: e => { if (e.target === back) close(); } }); const close = () => back.remove(); const box = UI.h('div', { class: 'modal', role: 'dialog', 'aria-label': title }, UI.h('div', { class: 'modal-h' }, UI.h('h3', null, title), UI.h('button', { class: 'icon-btn', 'aria-label': 'Close', onclick: close }, '✕')), UI.h('div', { class: 'modal-b' }, body), UI.h('div', { class: 'modal-f' }, (buttons || [{ label: 'Close' }]).map(b => UI.h('button', { class: 'btn ' + (b.primary ? 'primary' : ''), onclick: () => { if (!b.onclick || b.onclick() !== false) close(); } }, b.label)))); back.append(box); document.body.append(back); return { close, box }; };
UI.copyText = async txt => { try { await navigator.clipboard.writeText(txt); UI.toast('Copied to clipboard', 'ok'); } catch (e) { const ta = UI.h('textarea', { class: 'copybox', readonly: true }, txt); UI.modal('Copy text', ta, [{ label: 'Close' }]); ta.focus(); ta.select(); } };
UI.fmtDate = t => t ? new Date(t).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—';
UI.pct = x => isFinite(x) ? (100 * x).toFixed(1) + ' %' : '—';
UI.relErr = (m, e) => (isFinite(m) && isFinite(e) && Math.abs(e) > 1e-30) ? (m - e) / Math.abs(e) : NaN;
UI.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
})();
