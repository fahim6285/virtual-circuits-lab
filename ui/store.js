/* Persistence: in-memory + localStorage (this browser), mirrored to the shared `db` capability when the page is served with it. */
(function () {
'use strict';
const UI = window.UI, KEY = 'vcl.v1';
const S = UI.Store = { data: { attempts: {}, assignments: {}, users: {}, settings: {} }, db: null, ready: false, listeners: new Set(), shared: false };
const COLL = ['attempts', 'assignments'];
S.load = () => { try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j) { for (const k of COLL) Object.assign(S.data[k], j[k] || {}); S.data.settings = j.settings || {}; } } catch (e) { } };
S.persist = UI.debounce(() => { try { localStorage.setItem(KEY, JSON.stringify(S.data)); } catch (e) { } }, 200);
S.emit = () => S.listeners.forEach(f => { try { f(); } catch (e) { } });
S.on = f => { S.listeners.add(f); return () => S.listeners.delete(f); };
S.put = (coll, obj) => { obj.updated = Date.now(); S.data[coll][obj.id] = obj; S.persist(); if (S.db) { try { S.db.doc(coll + '/' + obj.id).set(JSON.parse(JSON.stringify(obj))).catch(() => { }); } catch (e) { } } S.emit(); return obj; };
S.del = (coll, id) => { delete S.data[coll][id]; S.persist(); if (S.db) { try { S.db.doc(coll + '/' + id).delete().catch(() => { }); } catch (e) { } } S.emit(); };
S.list = coll => Object.values(S.data[coll]);
S.setting = (k, v) => { if (v === undefined) return S.data.settings[k]; S.data.settings[k] = v; S.persist(); };
/* Optional shared store for a classroom: `node server.js` serves the app and a small JSON API (api/data, api/<collection>/<id>). */
S.connectRest = async () => {
  try {
    const first = await fetch('api/data', { cache: 'no-store' }); if (!first.ok) return; const seen = new Set();
    const merge = j => { let ch = false; for (const coll of COLL) { const srv = j[coll] || {}; for (const id of Object.keys(srv)) { seen.add(coll + '/' + id); const cur = S.data[coll][id]; if (!cur || (cur.updated || 0) < (srv[id].updated || 0)) { S.data[coll][id] = srv[id]; ch = true; } } for (const id of Object.keys(S.data[coll])) if (!srv[id] && seen.has(coll + '/' + id)) { delete S.data[coll][id]; seen.delete(coll + '/' + id); ch = true; } } if (ch) { S.persist(); S.emit(); } };
    const send = (m, path, body) => fetch('api/' + path, { method: m, headers: { 'content-type': 'application/json' }, body }).catch(() => { });
    merge(await first.json()); S.db = { doc: path => ({ set: o => send('PUT', path, JSON.stringify(o)), delete: () => send('DELETE', path) }) }; S.shared = true;
    for (const coll of COLL) for (const o of Object.values(S.data[coll])) if (!seen.has(coll + '/' + o.id)) send('PUT', coll + '/' + o.id, JSON.stringify(o));
    setInterval(async () => { if (document.hidden) return; try { const r = await fetch('api/data', { cache: 'no-store' }); if (r.ok) merge(await r.json()); } catch (e) { } }, 4000);
  } catch (e) { }
};
/* connect the shared database if the runtime offers it (returns null when it does not) */
S.connect = async () => {
  try {
    if (!window.claude || !window.claude.use) { if (location.protocol.startsWith('http')) await S.connectRest(); return; }
    const db = await Promise.race([window.claude.use('db'), new Promise(r => setTimeout(() => r(null), 6000))]); if (!db) return;
    S.db = db; S.shared = true;
    for (const coll of COLL) { db.collection(coll).onSnapshot(snap => { let ch = false; snap.forEach ? snap.forEach(d => { const v = typeof d.data === 'function' ? d.data() : d; if (v && v.id && (!S.data[coll][v.id] || (S.data[coll][v.id].updated || 0) < (v.updated || 0))) { S.data[coll][v.id] = v; ch = true; } }) : (snap.docs || []).forEach(d => { const v = d.data(); if (v && v.id && (!S.data[coll][v.id] || (S.data[coll][v.id].updated || 0) < (v.updated || 0))) { S.data[coll][v.id] = v; ch = true; } }); if (ch) { S.persist(); S.emit(); } }, () => { }); }
    // push local records that the shared copy lacks
    for (const coll of COLL) for (const o of Object.values(S.data[coll])) { try { db.doc(coll + '/' + o.id).set(JSON.parse(JSON.stringify(o))).catch(() => { }); } catch (e) { } }
  } catch (e) { }
};
/* The app is open: there is no login. Evaluation (assignments, grading) is parked for later; its code stays in ui/teach.js behind UI.OPEN. */
UI.OPEN = true;
UI.USERS = [{ id: 'guest', name: 'Student', role: 'student', initials: 'S', group: 'All' }];
UI.userById = id => UI.USERS.find(u => u.id === id);
})();
