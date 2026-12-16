/* Break Notebook: a 28-day handwritten system for a winter break.
 *
 * The daily loop follows the guide the app was built from:
 *   morning  clear your head: dump, then filter and label the thoughts
 *            today's three: 1-3 actions, the hard one first, planned ahead
 *   day      log urges you caught, take an offline block
 *   evening  check each goal (missed / floor / full / rest), say why a miss
 *            happened and adjust, then plan tomorrow before bed
 *   weekly   review: what worked, what got in the way, keep / shrink / grow /
 *            change / drop each goal, recheck your environment
 *
 * Storage: everything is encrypted (see vault.js) and kept in IndexedDB.
 * Sync: /api/break, merged per record and per stroke (see merge.mjs).
 */
import { mergeDoc, mergeInk } from './merge.mjs';
import * as V from './vault.js';
import {
  InkPad, tools, setTool, onTools, undo, redo, clearHistory, onHistory,
  configureInk, applyMergedInk, peekInk, getInk, registerStamps, renderThumb, hasInk
} from './ink.js';
import { SOURCES, readSource, fgtaPlayers, localCalorieKey } from './connectors.js';

/* ═════════════════════════ content ═════════════════════════ */

const STAMPS = {
  act:      { label: 'Act on it',       color: '--ok',      group: 'verdict' },
  park:     { label: 'Park it',         color: '--park',    group: 'verdict' },
  noise:    { label: 'Noise',           color: '--noise',   group: 'verdict' },
  critic:   { label: 'Inner critic',    color: '--pattern', group: 'pattern' },
  catastro: { label: 'Catastrophizing', color: '--pattern', group: 'pattern' },
  allnone:  { label: 'All-or-nothing',  color: '--pattern', group: 'pattern' },
  sunk:     { label: 'Sunk cost',       color: '--pattern', group: 'pattern' },
  mind:     { label: 'Mind reading',    color: '--pattern', group: 'pattern' },
  should:   { label: '“Should” rule',   color: '--pattern', group: 'pattern' },
  compare:  { label: 'Comparison',      color: '--pattern', group: 'pattern' },
  fortune:  { label: 'Fortune telling', color: '--pattern', group: 'pattern' }
};
registerStamps(STAMPS);

const MISS_REASONS = {
  big:    { label: 'Plan too big',        fix: 'Tomorrow, schedule only the floor. Grow it back once the floor feels easy.' },
  time:   { label: 'Wrong time',          fix: 'Move it to a different slot tomorrow and write the new time into tomorrow’s three.' },
  env:    { label: 'Environment',         fix: 'Change one thing tonight: phone in another room, materials out, the tab already open.' },
  energy: { label: 'Low energy or mood',  fix: 'Do the floor first thing tomorrow, before energy dips. If this keeps happening, look at sleep first.' },
  event:  { label: 'Something came up',   fix: 'That’s variance. No change needed.' },
  want:   { label: 'Didn’t want to',      fix: 'Once is noise. If it’s most days this week, take it to the weekly review: the facts may have changed.' }
};

const STATES = [
  ['miss', 'Missed'], ['floor', 'Floor'], ['full', 'Full'], ['rest', 'Planned rest']
];

const ENV_PRESETS = [
  { id: 'home',    text: 'Social apps moved off the phone’s home screen', why: 'Most scrolling starts with a habit tap. Every extra step is friction.' },
  { id: 'limits',  text: 'App limits on the 2–3 worst apps (Screen Time or Digital Wellbeing)', why: 'In a large field study, limit tools cut use by about a fifth.' },
  { id: 'notif',   text: 'Notifications off, except calls and messages from people', why: 'Each ping is an input you didn’t choose.' },
  { id: 'bed',     text: 'Phone charges outside the bedroom', why: 'Removes the first and last scroll of the day.' },
  { id: 'setup',   text: 'The hardest task is set up the night before', why: 'Materials out and the tab open means starting costs nothing.' },
  { id: 'offline', text: 'One offline block every day', why: 'Real detachment, not a break spent on another screen.' },
  { id: 'partner', text: 'Someone gets a weekly progress report from you', why: 'Progress you report to someone moves more than progress you keep to yourself.' }
];

const DECISIONS = [
  ['keep', 'Keep'], ['shrink', 'Shrink the floor'], ['grow', 'Grow it'], ['change', 'Change the method'], ['drop', 'Drop it']
];

/* ═════════════════════════ tiny DOM helpers ═════════════════════════ */

const $ = (s, r = document) => r.querySelector(s);
function el(tag, props, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'style') n.style.cssText = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'hidden' || k === 'disabled') n[k] = v;
    else if (v === true) n.setAttribute(k, '');
    else n.setAttribute(k, v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false) continue;
    n.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return n;
}
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

function seg(options, value, onPick, cls = '') {
  return el('div', { class: 'seg ' + cls, role: 'group' },
    options.map(([v, label]) => el('button', {
      type: 'button', class: 'seg-btn', 'aria-pressed': String(v === value),
      onclick: () => onPick(v === value ? null : v)
    }, label)));
}

let toastTimer;
function toast(msg, ms = 3200) {
  let t = $('#toast');
  if (!t) { t = el('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms);
}

/* ═════════════════════════ dates ═════════════════════════ */

const pad2 = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const todayIso = () => iso(new Date());
const dnum = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5; };
const fromDnum = n => { const d = new Date(n * 864e5); return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`; };
const addDays = (s, k) => fromDnum(dnum(s) + k);
const fmt = (s, o = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  new Date(dnum(s) * 864e5).toLocaleDateString(undefined, { timeZone: 'UTC', ...o });
const localMidnight = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); };
const days = n => `${n} day${n === 1 ? '' : 's'}`;
const minStr = m => (m >= 60 ? `${Math.floor(m / 60)}h ${pad2(Math.round(m % 60))}m` : `${Math.round(m)}m`);

/* ═════════════════════════ state ═════════════════════════ */

const S = {
  enc: { v: 1, records: {} },   // the stored and synced form: every record sealed
  plain: {},                    // decrypted records, k -> { ...data, u }
  seq: {},
  docDirty: false,
  syncKey: null,
  syncing: false,
  lastSync: 0,
  pads: [],
  sheetPads: [],
  hiddenAt: 0,
  lastActive: Date.now()
};

const settings = () => S.plain.settings || {};

/* Pen or keyboard, chosen per device (no stylus to hand on the laptop, say). */
const INPUT_KEY = 'break/input';
const keyboardMode = () => { try { return localStorage.getItem(INPUT_KEY) === 'keys'; } catch { return false; } };
function setKeyboardMode(on) {
  try { localStorage.setItem(INPUT_KEY, on ? 'keys' : 'pen'); } catch { /* storage blocked */ }
  paintInputBtn();
  route();
  toast(on ? 'Keyboard mode: every page takes typing.' : 'Pen mode: write by hand.');
}
function paintInputBtn() {
  const b = $('#inputMode');
  if (b) { b.textContent = keyboardMode() ? 'Use pen' : 'Use keyboard'; b.setAttribute('aria-pressed', String(keyboardMode())); }
}
/* Labels from the drawn dump plus any counted by tapping in keyboard mode. */
const tagsOf = d => {
  const out = { ...(d.tags || {}) };
  for (const [k, v] of Object.entries(d.ktags || {})) out[k] = (out[k] || 0) + v;
  return out;
};
const breakStart = () => settings().start || todayIso();
const breakLen = () => settings().len || 28;
const breakEnd = () => addDays(breakStart(), breakLen() - 1);
const dayNo = s => dnum(s) - dnum(breakStart()) + 1;
const weeks = () => Math.ceil(breakLen() / 7);
const weekOf = s => Math.min(Math.max(Math.ceil(dayNo(s) / 7), 1), weeks());
const weekRange = n => {
  const a = addDays(breakStart(), 7 * (n - 1));
  const b = addDays(a, 6);
  return [a, b > breakEnd() ? breakEnd() : b];
};
const clampToBreak = s => (s < breakStart() ? breakStart() : s > breakEnd() ? breakEnd() : s);
const dayRec = s => S.plain['day.' + s] || {};

/* ── records: put() updates memory now and seals in the background ── */

function put(k, patch) {
  const next = { ...(S.plain[k] || {}), ...patch, u: Date.now() };
  S.plain[k] = next;
  const seq = (S.seq[k] = (S.seq[k] || 0) + 1);
  const { u, ...body } = next;
  V.sealJSON(body).then(e => {
    if (S.seq[k] !== seq) return;
    S.enc.records[k] = { u, e };
    S.docDirty = true;
    persistDoc();
    queueSync();
  });
  return next;
}

/* ═════════════════════════ IndexedDB ═════════════════════════ */

let dbp;
function db() {
  return dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('break-notebook', 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('kv');
      r.result.createObjectStore('ink', { keyPath: 'id' });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
}
async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => res(req && req.result);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error);
  });
}
const idbGet = (store, key) => tx(store, 'readonly', s => s.get(key));
const idbPut = (store, val, key) => tx(store, 'readwrite', s => (key === undefined ? s.put(val) : s.put(val, key)));
const idbAll = store => tx(store, 'readonly', s => s.getAll());

const persistDoc = debounce(() => idbPut('kv', S.enc, 'doc').catch(err => toast('Could not save on this device: ' + err.message)), 250);
async function flushDoc() { await idbPut('kv', S.enc, 'doc'); }

/* ═════════════════════════ ink storage (encrypted per stroke) ═════════════════════════ */

const encInk = new Map();
const inkLocks = new Map();
const inkTimers = new Map();
const pendingInk = new Map();

function withInkLock(id, fn) {
  const prev = inkLocks.get(id) || Promise.resolve();
  const p = prev.then(fn, fn);
  inkLocks.set(id, p.catch(() => {}));
  return p;
}
async function loadEncInk(id) {
  if (encInk.has(id)) return encInk.get(id);
  const r = await idbGet('ink', id);
  if (r && !encInk.has(id)) encInk.set(id, r);
  return encInk.get(id) || null;
}
async function openInk(enc) {
  const out = { h: enc.h || 0, s: {}, m: {}, x: { ...(enc.x || {}) } };
  const jobs = [];
  for (const bag of ['s', 'm']) {
    for (const [id, v] of Object.entries(enc[bag] || {})) {
      jobs.push(V.openJSON(v.e).then(d => { out[bag][id] = d; }, () => {}));
    }
  }
  await Promise.all(jobs);
  return out;
}
async function sealInk(rec) {
  const cur = (await loadEncInk(rec.id)) || { id: rec.id, h: 0, s: {}, m: {}, x: {}, sv: 0, dirty: 0 };
  const next = { ...cur, s: { ...cur.s }, m: { ...cur.m }, x: { ...cur.x, ...rec.x }, h: Math.max(cur.h || 0, rec.h || 0) };
  let changed = next.h !== cur.h || Object.keys(next.x).length !== Object.keys(cur.x || {}).length;
  for (const bag of ['s', 'm']) {
    for (const [id, d] of Object.entries(rec[bag])) {
      if (!next[bag][id] && !next.x[id]) { next[bag][id] = { e: await V.sealJSON(d) }; changed = true; }
    }
    for (const id of Object.keys(next[bag])) if (next.x[id]) delete next[bag][id];
  }
  if (!changed) return;
  next.dirty = (cur.dirty || 0) + 1;
  encInk.set(rec.id, next);
  await idbPut('ink', next);
  queueSync();
}
function queueInkSave(rec) {
  clearTimeout(inkTimers.get(rec.id));
  pendingInk.set(rec.id, rec);
  inkTimers.set(rec.id, setTimeout(() => {
    pendingInk.delete(rec.id);
    withInkLock(rec.id, () => sealInk(rec)).catch(err => toast('Could not save ink: ' + err.message));
  }, 250));
}
async function flushInk() {
  for (const [id, rec] of pendingInk) {
    clearTimeout(inkTimers.get(id));
    pendingInk.delete(id);
    withInkLock(id, () => sealInk(rec));
  }
  await Promise.all([...inkLocks.values()]);
}

configureInk({
  load: async id => { const e = await loadEncInk(id); return e ? openInk(e) : null; },
  save: rec => queueInkSave(rec),
  change: rec => onInkChange(rec)
});

/* Stamps on a brain dump feed that day's tally (kept in the day record so
   the month view doesn't have to open every page). */
function onInkChange(rec) {
  const m = /^d\.(\d{4}-\d{2}-\d{2})\.dump$/.exec(rec.id);
  if (!m) return;
  const tags = {};
  for (const mk of Object.values(rec.m)) tags[mk.k] = (tags[mk.k] || 0) + 1;
  if (JSON.stringify(tags) !== JSON.stringify(dayRec(m[1]).tags || {})) put('day.' + m[1], { tags });
  const t = $('#dumpTally');
  if (t) t.replaceWith(tallyLine(m[1]));
}

/* ═════════════════════════ sync ═════════════════════════ */

const API = '/api/break';
const syncPossible = () => /^https?:$/.test(location.protocol);

async function api(method, q, body) {
  const res = await fetch(`${API}?${q}`, {
    method,
    headers: { 'x-sync-key': S.syncKey, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store'
  });
  let j = {};
  try { j = await res.json(); } catch { /* not JSON */ }
  if (!res.ok) throw new Error(j.error || `server answered ${res.status}`);
  return j;
}

let syncTimer;
function queueSync(ms = 3000) {
  if (!S.syncKey) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncNow, ms);
}

async function absorbDoc(serverDoc) {
  if (!serverDoc) return [];
  const merged = mergeDoc(S.enc, serverDoc);
  const changed = [];
  for (const [k, r] of Object.entries(merged.records)) {
    const cur = S.enc.records[k];
    if (cur && cur.u === r.u && cur.e === r.e) continue;
    changed.push(k);
  }
  for (const k of Object.keys(S.enc.records)) {
    if (!merged.records[k]) merged.records[k] = S.enc.records[k];
  }
  S.enc = merged;
  for (const k of changed) {
    if (k === 'keys') continue;
    const r = merged.records[k];
    try { S.plain[k] = { ...(await V.openJSON(r.e)), u: r.u }; } catch { /* sealed with another key */ }
  }
  if (changed.length) await flushDoc();
  return changed.filter(k => k !== 'keys');
}

async function absorbInk(id, serverInk, v, pushedMark) {
  return withInkLock(id, async () => {
    const cur = await loadEncInk(id);
    const merged = mergeInk(cur, serverInk);
    let dirty = cur ? cur.dirty || 0 : 0;
    if (pushedMark !== undefined && dirty === pushedMark) dirty = 0;
    const next = { id, ...merged, sv: v || 0, dirty };
    encInk.set(id, next);
    await idbPut('ink', next);
    const plain = peekInk(id);
    if (plain) {
      const p = { h: merged.h, s: {}, m: {}, x: merged.x };
      for (const bag of ['s', 'm']) {
        for (const [iid, env] of Object.entries(merged[bag])) {
          const known = plain[bag][iid];
          if (known) p[bag][iid] = known;
          else { try { p[bag][iid] = await V.openJSON(env.e); } catch { /* other key */ } }
        }
      }
      applyMergedInk(id, p);
      onInkChange(plain);
    }
  });
}

async function pool(items, n, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: Math.min(n, queue.length) }, async () => {
    while (queue.length) await fn(queue.shift());
  }));
}

async function syncNow() {
  if (!S.syncKey || S.syncing || !V.isUnlocked()) return;
  if (!navigator.onLine) { setSync('off', 'Offline. Changes are saved here and will sync later.'); return; }
  S.syncing = true;
  setSync('busy', 'Syncing…');
  let docWasDirty = false;
  try {
    await flushInk();
    docWasDirty = S.docDirty;
    S.docDirty = false;
    const r = docWasDirty ? await api('PUT', 'op=doc', S.enc) : await api('GET', 'op=doc');
    const changed = await absorbDoc(r.doc);

    for (const e of await idbAll('ink')) if (!encInk.has(e.id)) encInk.set(e.id, e);
    const pushed = new Set();
    const dirty = [...encInk.values()].filter(e => e.dirty);
    await pool(dirty, 3, async e => {
      const mark = e.dirty;
      const res = await api('PUT', `op=ink&id=${encodeURIComponent(e.id)}`, { h: e.h, s: e.s, m: e.m, x: e.x });
      await absorbInk(e.id, res.ink, res.v, mark);
      pushed.add(e.id);
    });
    const stale = Object.entries(r.idx || {}).filter(([id, v]) => !pushed.has(id) && ((encInk.get(id) || {}).sv || 0) < v);
    await pool(stale, 4, async ([id]) => {
      const res = await api('GET', `op=ink&id=${encodeURIComponent(id)}`);
      if (res.ink) await absorbInk(id, res.ink, res.v);
    });
    S.lastSync = Date.now();
    setSync('ok', 'Synced at ' + new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
    if (changed.length) softRerender();
  } catch (err) {
    if (docWasDirty) S.docDirty = true;
    setSync('err', 'Sync failed: ' + err.message + '. Your notes are safe on this device.');
  } finally {
    S.syncing = false;
    if (S.docDirty || [...encInk.values()].some(e => e.dirty)) queueSync(8000);
  }
}

function setSync(kind, text) {
  const n = $('#syncDot');
  if (n) { n.dataset.kind = kind; n.title = text; n.setAttribute('aria-label', text); }
  const t = $('#syncText');
  if (t) t.textContent = text;
}

/* Re-render after another device changed something, unless you're mid-edit. */
let rerenderWanted = false;
function softRerender() {
  const a = document.activeElement;
  const typing = a && (a.tagName === 'TEXTAREA' || a.tagName === 'INPUT');
  const drawing = S.pads.some(p => p.ptr !== null) || $('.sheet');
  if (typing || drawing) { rerenderWanted = true; return; }
  const y = window.scrollY;
  route();
  window.scrollTo(0, y);
}
document.addEventListener('focusout', () => {
  if (rerenderWanted) setTimeout(() => { if (rerenderWanted) { rerenderWanted = false; softRerender(); } }, 300);
});

/* ═════════════════════════ locking ═════════════════════════ */

const lockAfterMin = () => settings().lockAfter || 5;

async function lockNow() {
  try { await flushInk(); await flushDoc(); } catch { /* best effort */ }
  location.hash = '';
  location.reload();
}
function armAutoLock() {
  const touch = () => { S.lastActive = Date.now(); };
  ['pointerdown', 'keydown', 'wheel'].forEach(t => addEventListener(t, touch, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      S.hiddenAt = Date.now();
      flushInk().then(flushDoc).then(() => S.syncKey && syncNow());
    } else {
      if (S.hiddenAt && Date.now() - S.hiddenAt > lockAfterMin() * 60000) return lockNow();
      S.lastActive = Date.now();
      syncNow();
    }
  });
  setInterval(() => {
    if (!document.hidden && Date.now() - S.lastActive > lockAfterMin() * 60000) lockNow();
  }, 15000);
  addEventListener('pagehide', () => { flushInk(); flushDoc(); });
}

/* ═════════════════════════ boot, welcome, unlock ═════════════════════════ */

const app = () => $('#app');

async function boot() {
  if ('serviceWorker' in navigator && syncPossible()) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  if (!V.cryptoAvailable()) return renderGate(el('div', {},
    el('h1', { class: 'gate-title' }, 'Open this from the website'),
    el('p', {}, 'The notebook is encrypted, and browsers only allow encryption on https pages. Open the site address, not a saved file.')));
  S.enc = (await idbGet('kv', 'doc')) || { v: 1, records: {} };
  if (!S.enc.records) S.enc.records = {};
  if (!S.enc.records.keys) return renderWelcome();
  return renderUnlock();
}

function renderGate(content) {
  document.body.classList.add('locked');
  app().replaceChildren(el('main', { class: 'gate' }, el('div', { class: 'gate-card' }, content)));
}

function passField(id, label, autocomplete) {
  return el('label', { class: 'pass' },
    el('span', {}, label),
    el('input', { id, type: 'password', autocomplete, spellcheck: 'false', minlength: String(V.MIN_PASSPHRASE) }));
}

function renderWelcome(mode = 'new') {
  const lock = V.deviceLockName();
  const msg = el('p', { class: 'gate-msg', role: 'alert' });
  const busy = b => { for (const x of app().querySelectorAll('button,input')) x.disabled = b; };

  const createForm = el('form', { class: 'gate-form', onsubmit: async e => {
    e.preventDefault();
    const p1 = $('#p1').value, p2 = $('#p2').value;
    if (p1.length < V.MIN_PASSPHRASE) { msg.textContent = `Use at least ${V.MIN_PASSPHRASE} characters. A few unrelated words work well.`; return; }
    if (p1 !== p2) { msg.textContent = 'The two passphrases don’t match.'; return; }
    busy(true); msg.textContent = 'Creating your notebook…';
    try {
      const sync = $('#syncOn').checked && syncPossible();
      let linked = false;
      if (sync) {
        S.syncKey = await V.deriveSyncKey(p1);
        try {
          const r = await api('GET', 'op=doc');
          if (r.doc && r.doc.records && r.doc.records.keys) {
            await V.unlockWithPassphrase(r.doc.records.keys, p1);
            S.enc = mergeDoc(S.enc, r.doc);
            linked = true;
          }
        } catch (err) {
          if (err.message === 'WRONG_PASSPHRASE') throw err;
          /* server unreachable: carry on locally, sync retries later */
        }
      }
      if (!linked) {
        const keys = await V.createVault(p1);
        S.enc.records.keys = { ...keys, u: Date.now() };
        S.docDirty = true;
      }
      await flushDoc();
      if (S.syncKey) await V.sealLocal('sync', S.syncKey);
      if (linked) toast('Found your notebook on the server and opened it.');
      await offerDeviceUnlock();
    } catch (err) {
      busy(false);
      S.syncKey = null;
      msg.textContent = err.message === 'WRONG_PASSPHRASE'
        ? 'A notebook already exists on the server under this passphrase, but it would not open. Try again.'
        : 'Could not create the notebook: ' + err.message;
    }
  } },
    passField('p1', 'Choose a passphrase', 'new-password'),
    passField('p2', 'Type it again', 'new-password'),
    el('label', { class: 'check' }, el('input', { id: 'syncOn', type: 'checkbox', checked: syncPossible(), disabled: !syncPossible() }),
      el('span', {}, 'Sync with my other devices')),
    el('button', { class: 'btn primary', type: 'submit' }, 'Create notebook'),
    msg);

  const linkForm = el('form', { class: 'gate-form', onsubmit: async e => {
    e.preventDefault();
    const p = $('#pl').value;
    busy(true); msg.textContent = 'Looking for your notebook…';
    try {
      S.syncKey = await V.deriveSyncKey(p);
      const r = await api('GET', 'op=doc');
      if (!r.doc || !r.doc.records || !r.doc.records.keys) throw new Error('NOT_FOUND');
      await V.unlockWithPassphrase(r.doc.records.keys, p);
      S.enc = mergeDoc(S.enc, r.doc);
      await flushDoc();
      await V.sealLocal('sync', S.syncKey);
      await offerDeviceUnlock();
    } catch (err) {
      busy(false);
      S.syncKey = null;
      msg.textContent = err.message === 'NOT_FOUND' ? 'No notebook is stored under that passphrase. Check it, or create a new notebook.'
        : err.message === 'WRONG_PASSPHRASE' ? 'That passphrase didn’t open the notebook.'
        : 'Could not reach the server: ' + err.message;
    }
  } },
    passField('pl', 'Your notebook passphrase', 'current-password'),
    el('button', { class: 'btn primary', type: 'submit', disabled: !syncPossible() }, 'Open notebook'),
    msg);

  const restore = el('input', { type: 'file', accept: 'application/json,.json', class: 'visually-hidden', id: 'restoreFile', onchange: e => restoreBackup(e.target.files[0]) });

  renderGate(el('div', {},
    el('h1', { class: 'gate-title' }, 'Break Notebook'),
    el('p', { class: 'gate-lede' }, '28 days, written by hand. One plan, a few minutes a day, and a review every week.'),
    el('div', { class: 'gate-tabs', role: 'tablist' },
      el('button', { type: 'button', role: 'tab', 'aria-selected': String(mode === 'new'), onclick: () => renderWelcome('new') }, 'New notebook'),
      el('button', { type: 'button', role: 'tab', 'aria-selected': String(mode === 'link'), onclick: () => renderWelcome('link') }, 'I already have one')),
    mode === 'new'
      ? el('div', {},
        el('p', {}, `Your passphrase encrypts the notebook and links your devices. Day to day you unlock with ${lock}. You need the passphrase only to set up another device, or to recover.`),
        el('p', { class: 'hint' }, 'Nobody can reset it. If you lose the passphrase and your devices, the notebook can’t be opened, including by you.'),
        createForm)
      : el('div', {},
        el('p', {}, 'Enter the passphrase you chose on your other device. The notebook downloads and opens here.'),
        linkForm,
        el('p', { class: 'hint' }, 'No sync? ', el('label', { for: 'restoreFile', class: 'link' }, 'Restore a backup file'), ' instead.'),
        restore)
  ));
  setTimeout(() => (mode === 'new' ? $('#p1') : $('#pl'))?.focus(), 50);
}

async function offerDeviceUnlock() {
  const lock = V.deviceLockName();
  const available = await V.deviceUnlockAvailable();
  if (!available || V.deviceInfo()) return afterUnlock();
  const msg = el('p', { class: 'gate-msg', role: 'alert' });
  const step2 = el('button', { class: 'btn primary', type: 'button', hidden: true, onclick: async () => {
    try { await V.enrollStep2(); afterUnlock(); }
    catch (err) { msg.textContent = enrollError(err); }
  } }, `Confirm with ${lock}`);
  renderGate(el('div', {},
    el('h1', { class: 'gate-title' }, `Unlock with ${lock}?`),
    el('p', {}, `This device can open the notebook with ${lock} instead of the passphrase. The key stays on this device.`),
    el('div', { class: 'gate-actions' },
      el('button', { class: 'btn primary', type: 'button', onclick: async e => {
        e.target.disabled = true;
        try {
          const r = await V.enrollDevice();
          if (r === 'step2') { msg.textContent = 'One more check to finish.'; e.target.hidden = true; step2.hidden = false; return; }
          afterUnlock();
        } catch (err) { e.target.disabled = false; msg.textContent = enrollError(err); }
      } }, `Use ${lock}`),
      step2,
      el('button', { class: 'btn', type: 'button', onclick: () => afterUnlock() }, 'Not now')),
    msg));
}
function enrollError(err) {
  if (err && err.message === 'NO_PRF') return 'This browser can’t release an encryption key from the device lock yet (it needs the WebAuthn PRF extension). Keep using the passphrase here, or try an up-to-date Safari or Chrome.';
  if (err && err.name === 'NotAllowedError') return 'Cancelled, or the request timed out. Try again.';
  return 'Couldn’t set it up: ' + ((err && err.message) || err);
}

function renderUnlock(usePass = false) {
  const info = V.deviceInfo();
  const lock = V.deviceLockName();
  const msg = el('p', { class: 'gate-msg', role: 'alert' });
  const showPass = usePass || !info;
  const passForm = el('form', { class: 'gate-form', onsubmit: async e => {
    e.preventDefault();
    const p = $('#pu').value;
    const b = e.target.querySelector('button'); b.disabled = true; msg.textContent = 'Unlocking…';
    try {
      await V.unlockWithPassphrase(S.enc.records.keys, p);
      if (syncPossible() && (await V.openLocal('sync') || localStorage.getItem('break/sync-wanted') !== '0')) {
        S.syncKey = await V.deriveSyncKey(p);
        await V.sealLocal('sync', S.syncKey);
      }
      if (!info) return offerDeviceUnlock();
      afterUnlock();
    } catch (err) {
      b.disabled = false;
      msg.textContent = err.message === 'WRONG_PASSPHRASE' ? 'That passphrase didn’t open the notebook.' : 'Couldn’t unlock: ' + err.message;
    }
  } },
    passField('pu', 'Passphrase', 'current-password'),
    el('button', { class: 'btn primary', type: 'submit' }, 'Unlock'),
    msg);

  renderGate(el('div', {},
    el('h1', { class: 'gate-title' }, 'Break Notebook is locked'),
    !showPass && el('div', { class: 'gate-actions' },
      el('button', { class: 'btn primary big', type: 'button', id: 'deviceUnlock', onclick: async e => {
        e.target.disabled = true; msg.textContent = '';
        try { await V.unlockWithDevice(); afterUnlock(); }
        catch (err) {
          e.target.disabled = false;
          msg.textContent = err && err.name === 'NotAllowedError' ? 'Cancelled. Try again, or use your passphrase.'
            : 'Couldn’t unlock with ' + lock + '. Use your passphrase.';
        }
      } }, `Unlock with ${lock}`),
      el('button', { class: 'link', type: 'button', onclick: () => renderUnlock(true) }, 'Use passphrase instead'),
      msg),
    showPass && passForm,
    showPass && info && el('button', { class: 'link', type: 'button', onclick: () => renderUnlock(false) }, `Use ${lock} instead`)
  ));
  if (showPass) setTimeout(() => $('#pu')?.focus(), 50);
}

async function afterUnlock() {
  for (const [k, r] of Object.entries(S.enc.records)) {
    if (k === 'keys') continue;
    try { S.plain[k] = { ...(await V.openJSON(r.e)), u: r.u }; } catch { /* sealed with another key */ }
  }
  if (!S.syncKey && syncPossible()) S.syncKey = await V.openLocal('sync');
  const calKey = localCalorieKey();
  if (calKey && (S.plain.links || {}).calorieKey !== calKey) put('links', { calorieKey: calKey });
  document.body.classList.remove('locked');
  buildShell();
  paintInputBtn();
  armAutoLock();
  addEventListener('hashchange', route);
  addEventListener('online', () => syncNow());
  setInterval(() => { if (!document.hidden) syncNow(); }, 60000);
  if (!settings().start) location.hash = '#/setup';
  route();
  if (S.syncKey) syncNow(); else setSync('off', syncPossible() ? 'Sync is off on this device.' : 'Sync needs the website.');
}

/* ═════════════════════════ shell ═════════════════════════ */

const ICON = {
  pen: '<path d="M4 20l4-1 11-11-3-3L5 16l-1 4z"/><path d="M14 6l3 3"/>',
  hl: '<path d="M5 19h6"/><path d="M9 15l-2 2 2 2 2-2"/><path d="M9 15l7-11 4 3-7 11z"/>',
  erase: '<path d="M8 20h12"/><path d="M5 15l9-10 6 5-8 9H9z"/><path d="M9 11l6 5"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/>',
  hand: '<path d="M8 13V5.5a1.5 1.5 0 013 0V11"/><path d="M11 10.5V4a1.5 1.5 0 013 0v6.5"/><path d="M14 10.5V6a1.5 1.5 0 013 0v7c0 4-2.5 7-6 7-2.5 0-4-1-5.5-3L3 13.5a1.5 1.5 0 012.3-1.9L8 14"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  zoom: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/><path d="M8 11h6"/>'
};
const icon = (name, label) => {
  const s = el('span', { class: 'ico', 'aria-hidden': 'true' });
  s.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg>`;
  return label ? [s, el('span', { class: 'visually-hidden' }, label)] : s;
};

const NAV = [
  ['today', 'Today'], ['depts', 'Departments', 'Depts'], ['goals', 'Goals'], ['week', 'Review'], ['month', 'Month'], ['method', 'Method'], ['settings', 'Settings']
];

function buildShell() {
  const nav = cls => el('nav', { class: cls, 'aria-label': 'Sections' },
    NAV.map(([k, label, short]) => el('a', { href: '#/' + k, 'data-nav': k, class: k === 'method' || k === 'settings' ? 'minor' : '' },
      short ? [el('span', { class: 'nav-long' }, label), el('span', { class: 'nav-short' }, short)] : label)));
  app().replaceChildren(
    el('header', { class: 'bar' },
      el('a', { class: 'brand', href: '#/today' }, 'Break Notebook'),
      nav('nav-top'),
      el('div', { class: 'bar-tools' },
        el('span', { id: 'syncDot', class: 'sync-dot', role: 'img', 'data-kind': 'off' }),
        el('button', { id: 'inputMode', class: 'btn small input-mode', type: 'button', onclick: () => setKeyboardMode(!keyboardMode()) }),
        el('button', { class: 'icon-btn', type: 'button', title: 'Zoom out', onclick: () => openZoom(clampToBreak(todayIso())) }, icon('zoom', 'Zoom out')),
        el('button', { class: 'icon-btn', type: 'button', title: 'Lock now', onclick: lockNow }, icon('lock', 'Lock now')))),
    el('main', { id: 'view', tabindex: '-1' }),
    buildToolbar(),
    nav('nav-bottom'));
}

function buildToolbar() {
  const tb = el('div', { class: 'toolbar', role: 'toolbar', 'aria-label': 'Pen' });
  const btn = (key, props, ...kids) => el('button', { type: 'button', class: 'tool', 'data-key': key, ...props }, ...kids);
  const pens = [0, 1, 2, 3].map(c => btn('pen' + c, {
    title: ['Ink', 'Blue', 'Red', 'Green'][c], 'aria-label': ['Ink pen', 'Blue pen', 'Red pen', 'Green pen'][c],
    onclick: () => setTool({ tool: 'pen', color: c, stamp: null })
  }, el('span', { class: 'swatch', style: `--c: var(--pen-${c})` })));
  const size = btn('size', { title: 'Pen size', 'aria-label': 'Pen size', onclick: () => setTool({ size: (tools.size + 1) % 3 }) }, el('span', { class: 'size-dot' }));
  const hl = btn('hl', { title: 'Highlighter', onclick: () => setTool({ tool: 'hl', stamp: null }) }, icon('hl', 'Highlighter'));
  const er = btn('erase', { title: 'Eraser (or the pen’s button)', onclick: () => setTool({ tool: 'erase', stamp: null }) }, icon('erase', 'Eraser'));
  const un = btn('undo', { title: 'Undo', onclick: undo, disabled: true }, icon('undo', 'Undo'));
  const re = btn('redo', { title: 'Redo', onclick: redo, disabled: true }, icon('redo', 'Redo'));
  const po = btn('penonly', { title: 'Pen only: fingers scroll', onclick: () => {
    setTool({ penOnly: !tools.penOnly });
    toast(tools.penOnly ? 'Pen only: the pen writes, fingers scroll.' : 'Fingers write too.');
  } }, icon('hand', 'Pen only'));
  const stampChip = el('span', { class: 'tool-stamp', hidden: true });
  tb.append(...pens, size, hl, er, el('span', { class: 'tool-sep' }), un, re, el('span', { class: 'tool-sep' }), po, stampChip);

  const paint = () => {
    for (const b of tb.querySelectorAll('.tool')) {
      const k = b.dataset.key;
      let on = false;
      if (k.startsWith('pen') && k !== 'penonly') on = tools.tool === 'pen' && tools.color === +k.slice(3);
      if (k === 'hl') on = tools.tool === 'hl';
      if (k === 'erase') on = tools.tool === 'erase';
      if (k === 'penonly') on = tools.penOnly;
      if (b.hasAttribute('aria-pressed') || k !== 'undo') b.setAttribute('aria-pressed', String(on));
    }
    size.dataset.size = String(tools.size);
    stampChip.hidden = tools.tool !== 'stamp';
    if (tools.tool === 'stamp') stampChip.textContent = 'Tap a thought: ' + STAMPS[tools.stamp].label;
    for (const b of document.querySelectorAll('[data-stamp]')) b.setAttribute('aria-pressed', String(tools.tool === 'stamp' && tools.stamp === b.dataset.stamp));
  };
  onTools(patch => {
    paint();
    if (patch.penJustSeen && navigator.maxTouchPoints > 0) toast('Pen detected. The pen writes and fingers scroll. Change this with the hand button.', 5000);
  });
  onHistory((u, r) => { un.disabled = !u; re.disabled = !r; });
  paint();
  return tb;
}

addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey)) return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
  const k = e.key.toLowerCase();
  if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
  else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); redo(); }
});

/* ═════════════════════════ routing ═════════════════════════ */

function route() {
  if (!V.isUnlocked()) return;
  const view = $('#view');
  if (!view) return;
  for (const p of S.pads) p.destroy();
  S.pads = [];
  clearHistory();
  if (tools.tool === 'stamp') setTool({ tool: 'pen', stamp: null });

  const [, name = 'today', arg] = (location.hash || '#/today').split('/');
  let content;
  if (name === 'setup') content = viewSetup();
  else if (!settings().start) { location.hash = '#/setup'; return; }
  else if (name === 'day' && /^\d{4}-\d{2}-\d{2}$/.test(arg || '')) content = viewDay(arg);
  else if (name === 'goals') content = viewGoals();
  else if (name === 'depts') content = viewDepts();
  else if (name === 'week') content = viewWeek(arg ? Math.min(Math.max(+arg || 1, 1), weeks()) : weekOf(clampToBreak(todayIso())));
  else if (name === 'month') content = viewMonth();
  else if (name === 'method') content = viewMethod();
  else if (name === 'settings') content = viewSettings();
  else content = viewDay(todayIso());

  view.replaceChildren(content);
  const active = name === 'day' ? 'today' : name;
  for (const a of document.querySelectorAll('[data-nav]')) {
    if (a.dataset.nav === active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  document.body.classList.toggle('has-ink', S.pads.length > 0 && !keyboardMode());
  if (!rerenderWanted) window.scrollTo(0, 0);
}

/* ═════════════════════════ shared pieces ═════════════════════════ */

/* A handwriting box with an optional typed alternative stored in the owning
   record's `text` map. */
function inkField({ id, h = 220, paper = 'dots', title, hint, rk, field, grow = true, cls = '', list = S.pads }) {
  const pad = new InkPad({ id, h, paper, grow, label: title || 'Writing area' });
  list.push(pad);
  const rec = () => S.plain[rk] || {};
  const typed = (rec().text || {})[field] || '';
  const ta = el('textarea', {
    class: 'typed', rows: '2', placeholder: 'Type here instead', value: typed,
    oninput: debounce(e => put(rk, { text: { ...(rec().text || {}), [field]: e.target.value } }), 400)
  });
  const keys = keyboardMode();
  const wrap = el('div', { class: 'typed-wrap', hidden: !typed && !keys }, ta);
  if (keys) { ta.rows = String(Math.max(2, Math.min(10, Math.round(h / 70)))); ta.placeholder = 'Type here'; }
  const padBox = el('div', { hidden: keys && !hasInk(peekInk(id)) }, pad.el);
  if (keys) getInk(id).then(r => { if (hasInk(r)) padBox.hidden = false; });
  const toggle = keys
    ? el('button', { class: 'link small', type: 'button', onclick: () => { padBox.hidden = !padBox.hidden; } }, 'Write by hand')
    : el('button', { class: 'link small', type: 'button', onclick: () => { wrap.hidden = !wrap.hidden; if (!wrap.hidden) ta.focus(); } }, 'Type instead');
  if (keys) { wrap.classList.add('first'); }
  return el('div', { class: 'field ' + cls + (keys ? ' keys' : '') },
    (title || hint) && el('div', { class: 'field-head' },
      el('div', {}, title && el('div', { class: 'field-title' }, title), hint && el('p', { class: 'hint' }, hint)),
      toggle),
    !title && !hint && el('div', { class: 'field-head bare' }, toggle),
    keys ? [wrap, padBox] : [padBox, wrap]);
}

const goalKey = id => 'goal.' + id;
function allGoals() {
  return Object.entries(S.plain)
    .filter(([k, v]) => k.startsWith('goal.') && v && !v.deleted)
    .map(([k, v]) => ({ ...v, id: k.slice(5) }))
    .sort((a, b) => (a.created || 0) - (b.created || 0));
}
const activeGoals = () => allGoals().filter(g => g.status === 'active');
const activeOn = (g, s) => (g.periods || []).some(([a, b]) => a <= s && (!b || s < b));
const goalsOn = s => allGoals().filter(g => activeOn(g, s));
const goalName = g => (g.label && g.label.trim()) || `Goal ${(g.color ?? 0) + 1}`;

function goalTag(g, { small = false } = {}) {
  const tag = el('span', { class: 'goal-tag' + (small ? ' small' : ''), style: `--g: var(--goal-${g.color ?? 0})` },
    el('span', { class: 'goal-swatch', 'aria-hidden': 'true' }));
  const label = el('span', { class: 'goal-label' }, goalName(g));
  tag.append(label);
  if (!(g.label && g.label.trim())) {
    getInk(`g.${g.id}.title`).then(rec => {
      if (!hasInk(rec)) return;
      const c = el('canvas', { class: 'goal-thumb', role: 'img', 'aria-label': goalName(g) });
      if (renderThumb(c, rec, small ? 16 : 20, small ? 110 : 160)) { label.classList.add('visually-hidden'); tag.append(c); }
    });
  }
  return tag;
}

function goalStats(g, from, to) {
  const st = { full: 0, floor: 0, miss: 0, rest: 0, unlogged: 0, days: 0, reasons: {} };
  const end = to < todayIso() ? to : todayIso();
  for (let s = from; s <= end; s = addDays(s, 1)) {
    if (!activeOn(g, s)) continue;
    st.days++;
    const d = dayRec(s);
    const v = (d.g || {})[g.id];
    if (v === 'full') st.full++;
    else if (v === 'floor') st.floor++;
    else if (v === 'rest') st.rest++;
    else if (v === 'miss') { st.miss++; const r = (d.why || {})[g.id]; if (r) st.reasons[r] = (st.reasons[r] || 0) + 1; }
    else st.unlogged++;
  }
  st.hit = st.full + st.floor;
  st.counted = st.days - st.rest;
  return st;
}

function dayScore(s) {
  const gs = goalsOn(s);
  if (!gs.length) return null;
  const d = dayRec(s).g || {};
  let hit = 0, logged = 0;
  for (const g of gs) {
    const v = d[g.id];
    if (v === 'rest') continue;
    if (v) logged++;
    if (v === 'full' || v === 'floor') hit++;
  }
  const counted = gs.filter(g => d[g.id] !== 'rest').length;
  return { hit, logged, counted };
}

/* The memorable bit: the whole break as a ruler, so it's always finite. */
function ruler(current) {
  const today = todayIso();
  const wrap = el('div', { class: 'ruler', role: 'navigation', 'aria-label': 'Days of the break' });
  for (let i = 0; i < breakLen(); i++) {
    const s = addDays(breakStart(), i);
    const sc = dayScore(s);
    const frac = sc && sc.counted ? sc.hit / sc.counted : 0;
    const label = `Day ${i + 1}, ${fmt(s)}` + (sc && sc.logged ? `: ${sc.hit} of ${sc.counted} goals at floor or better` : '');
    wrap.append(el('a', {
      href: '#/day/' + s, class: 'tick' + (s === today ? ' today' : '') + (s === current ? ' current' : '') + (s > today ? ' future' : '') + (i % 7 === 0 ? ' week-start' : ''),
      title: label, 'aria-label': label, style: `--fill:${frac}`
    }, el('span', { class: 'tick-bar' })));
  }
  return wrap;
}

function section(title, sub, ...kids) {
  return el('section', { class: 'sect' },
    el('div', { class: 'sect-head' }, el('h2', {}, title), sub && el('p', { class: 'sect-sub' }, sub)),
    ...kids);
}

function openSheet(title, build, onClose) {
  const close = () => {
    for (const p of S.sheetPads) p.destroy();
    S.sheetPads = [];
    sheet.remove();
    document.body.classList.toggle('has-ink', S.pads.length > 0);
    document.removeEventListener('keydown', esc);
    if (onClose) onClose();
  };
  const esc = e => { if (e.key === 'Escape') close(); };
  const body = el('div', { class: 'sheet-body' });
  const sheet = el('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    el('div', { class: 'sheet-panel' },
      el('div', { class: 'sheet-head' }, el('h2', {}, title), el('button', { class: 'btn', type: 'button', onclick: close }, 'Close')),
      body));
  sheet.addEventListener('click', e => { if (e.target === sheet) close(); });
  document.addEventListener('keydown', esc);
  document.body.append(sheet);
  body.append(build(close));
  document.body.classList.toggle('has-ink', S.pads.length + S.sheetPads.length > 0);
  return close;
}

/* ═════════════════════════ setup ═════════════════════════ */

function viewSetup() {
  const st = settings();
  const start = el('input', { type: 'date', value: st.start || todayIso(), required: true });
  const len = el('input', { type: 'number', min: '7', max: '56', value: String(st.len || 28), inputmode: 'numeric' });
  const name = el('input', { type: 'text', value: st.name || '', autocomplete: 'given-name', placeholder: 'First name' });
  return el('div', { class: 'page narrow' },
    el('h1', { class: 'page-title' }, 'Set up your break'),
    el('p', { class: 'lede' }, 'Two minutes now. Then you’ll set up to three goals, and the notebook takes it from there.'),
    el('form', { class: 'form', onsubmit: e => {
      e.preventDefault();
      put('settings', { start: start.value, len: Math.min(Math.max(+len.value || 28, 7), 56), name: name.value.trim() });
      location.hash = '#/goals';
    } },
      el('label', {}, el('span', {}, 'First day of the break'), start),
      el('label', {}, el('span', {}, 'How many days'), len),
      el('label', {}, el('span', {}, 'Your first name'), name,
        el('small', {}, 'Used in “zoom out” prompts: asking what Sam should do works better than asking what I should do.')),
      el('button', { class: 'btn primary', type: 'submit' }, 'Continue to goals')));
}

/* ═════════════════════════ the day ═════════════════════════ */

function viewDay(date) {
  const n = dayNo(date);
  const before = date < breakStart(), after = date > breakEnd();
  const today = todayIso();
  const page = el('div', { class: 'page day' });

  const prev = addDays(date, -1), next = addDays(date, 1);
  page.append(el('header', { class: 'day-head' },
    el('div', { class: 'day-num' },
      before ? el('span', { class: 'big' }, `${dayNo(breakStart()) - n}`) : el('span', { class: 'big' }, `Day ${Math.min(n, breakLen())}`),
      before ? el('span', { class: 'of' }, ' days to go') : el('span', { class: 'of' }, ` of ${breakLen()}`)),
    el('div', { class: 'day-meta' },
      el('div', { class: 'day-date' }, fmt(date, { weekday: 'long', day: 'numeric', month: 'long' }) + (date === today ? ' (today)' : '')),
      !before && !after && el('div', { class: 'day-week' }, `Week ${weekOf(date)}`),
      el('div', { class: 'day-step' },
        el('a', { class: 'btn small', href: '#/day/' + prev, 'aria-label': 'Previous day' }, '‹ ' + fmt(prev, { weekday: 'short' })),
        date !== today && el('a', { class: 'btn small', href: '#/today' }, 'Today'),
        el('a', { class: 'btn small', href: '#/day/' + next, 'aria-label': 'Next day' }, fmt(next, { weekday: 'short' }) + ' ›')))),
    ruler(date));

  if (!activeGoals().length) {
    page.append(el('div', { class: 'callout' },
      el('p', {}, 'No goals yet. The daily page works without them, but the check-in has nothing to check.'),
      el('a', { class: 'btn primary', href: '#/goals' }, 'Set up goals')));
  }
  if (before) page.append(el('p', { class: 'callout' }, `The break starts ${fmt(breakStart(), { weekday: 'long', day: 'numeric', month: 'long' })}. Use the time to set goals and your systems; you can plan day 1 below.`));
  if (after) page.append(el('div', { class: 'callout' }, el('p', {}, 'The break is over. Your last review has the carry-over plan.'), el('a', { class: 'btn', href: '#/week/' + weeks() }, 'Open the final review')));

  const wk = weekOf(date);
  if (!before && !after && date === weekRange(wk)[1]) {
    page.append(el('div', { class: 'callout hl' }, el('p', {}, `Last day of week ${wk}. Do the weekly review tonight instead of a normal evening.`), el('a', { class: 'btn primary', href: '#/week/' + wk }, `Week ${wk} review`)));
  }

  page.append(sectionDump(date), sectionSlate(date), sectionDuring(date), sectionEvening(date));
  return page;
}

/* ── morning: clear your head ── */

function tallyLine(date) {
  const tags = tagsOf(dayRec(date));
  const parts = Object.entries(tags).filter(([, n]) => n).sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `${n} × ${STAMPS[k] ? STAMPS[k].label : k}`);
  const typed = Object.keys(dayRec(date).ktags || {}).length;
  return el('p', { id: 'dumpTally', class: 'tally' }, parts.length ? 'Labelled today: ' + parts.join(', ') : 'Nothing labelled yet.',
    typed ? [' ', el('button', { type: 'button', class: 'link small', onclick: () => { put('day.' + date, { ktags: {} }); $('#dumpTally').replaceWith(tallyLine(date)); } }, 'Clear tapped labels')] : null);
}

function sectionDump(date) {
  const timer = el('div', { class: 'timer', 'aria-live': 'polite' });
  let iv = null;
  const run = () => {
    clearInterval(iv);
    const t0 = Date.now();
    const tick = () => {
      const s = Math.floor((Date.now() - t0) / 1000);
      if (s < 60) { timer.dataset.phase = 'dump'; timer.textContent = `Dump: write whatever is looping. ${60 - s}s`; }
      else if (s < 120) {
        if (timer.dataset.phase !== 'filter' && !keyboardMode()) setTool({ tool: 'stamp', stamp: 'noise' });
        timer.dataset.phase = 'filter';
        timer.textContent = keyboardMode() ? `Filter: true? useful? or just habit? Tap a label for each thought. ${120 - s}s` : `Filter: true? useful? or just habit? Stamp each line. ${120 - s}s`;
      } else { clearInterval(iv); timer.dataset.phase = 'done'; timer.textContent = 'Done. Anything stamped “Act on it” can go in today’s three.'; }
    };
    tick();
    iv = setInterval(() => { if (!document.body.contains(timer)) return clearInterval(iv); tick(); }, 1000);
  };
  const stampBtn = k => el('button', { type: 'button', class: 'stamp-btn', 'data-stamp': k, style: `--s: var(${STAMPS[k].color})`, 'aria-pressed': 'false',
    onclick: () => {
      if (keyboardMode()) {
        const kt = { ...(dayRec(date).ktags || {}) };
        kt[k] = (kt[k] || 0) + 1;
        put('day.' + date, { ktags: kt });
        $('#dumpTally').replaceWith(tallyLine(date));
        return;
      }
      setTool(tools.tool === 'stamp' && tools.stamp === k ? { tool: 'pen', stamp: null } : { tool: 'stamp', stamp: k });
    } }, STAMPS[k].label);

  return section('Clear your head', 'Two minutes. One minute to dump what’s looping, one minute to filter it. Thoughts are data, not orders.',
    el('div', { class: 'row gap' },
      el('button', { class: 'btn primary', type: 'button', onclick: run }, 'Start the 2-minute dump'),
      el('button', { class: 'btn', type: 'button', onclick: () => openZoom(date) }, 'Zoom out on one thought')),
    timer,
    el('div', { class: 'stamps' },
      el('div', { class: 'stamp-group' }, el('span', { class: 'stamp-group-label' }, 'Verdict'),
        Object.keys(STAMPS).filter(k => STAMPS[k].group === 'verdict').map(stampBtn)),
      el('div', { class: 'stamp-group' }, el('span', { class: 'stamp-group-label' }, 'Pattern'),
        Object.keys(STAMPS).filter(k => STAMPS[k].group === 'pattern').map(stampBtn))),
    inkField({ id: `d.${date}.dump`, h: 760, rk: 'day.' + date, field: 'dump' }),
    tallyLine(date));
}

/* ── today's three ── */

function slateItems(date) {
  const sl = [...(dayRec(date).slate || [])];
  while (sl.length < 3) sl.push({});
  return sl;
}
function setSlate(date, i, patch) {
  const sl = slateItems(date).map((x, j) => (j === i ? { ...x, ...patch } : patch.first ? { ...x, first: false } : x));
  const d = dayRec(date);
  const extra = d.plannedAt ? {} : { plannedAt: Date.now() };
  // Ticking an action off fills in that goal's check-in, so evening is quicker.
  if (patch.state && sl[i].g && !sl[i].g.startsWith('_')) {
    const g = { ...(d.g || {}) };
    const cur = g[sl[i].g];
    if (patch.state === 'full') g[sl[i].g] = 'full';
    else if (patch.state === 'floor' && cur !== 'full') g[sl[i].g] = 'floor';
    extra.g = g;
  }
  put('day.' + date, { slate: sl, ...extra });
}

function slateRow(date, i, { planning = false, repaintBlock = () => {} } = {}) {
  const controls = el('div', { class: 'slate-controls' });
  const paint = () => {
    const it = slateItems(date)[i];
    const gs = goalsOn(date).length ? goalsOn(date) : activeGoals();
    controls.replaceChildren(...[
      el('div', { class: 'slate-goal' },
        gs.map(g => el('button', { type: 'button', class: 'chip', 'aria-pressed': String(it.g === g.id), onclick: () => { setSlate(date, i, { g: it.g === g.id ? null : g.id }); paint(); } }, goalTag(g, { small: true }))),
        el('button', { type: 'button', class: 'chip', 'aria-pressed': String(it.g === '_other'), onclick: () => { setSlate(date, i, { g: it.g === '_other' ? null : '_other' }); paint(); } }, 'Other')),
      el('label', { class: 'when' }, el('span', {}, 'When'),
        el('input', { type: 'time', value: it.when || '', onchange: e => setSlate(date, i, { when: e.target.value }) })),
      el('button', { type: 'button', class: 'chip first', 'aria-pressed': String(!!it.first), title: 'Do this one first: the hard one, in your best hours',
        onclick: () => { setSlate(date, i, { first: !it.first }); repaintBlock(); } }, it.first ? '★ First' : '☆ First'),
      !planning && date <= todayIso() && seg([['floor', 'Floor'], ['full', 'Done'], ['skip', 'Skipped']], it.state || null, v => { setSlate(date, i, { state: v }); paint(); }, 'slate-state')
    ].filter(Boolean));
  };
  const row = el('div', { class: 'slate-row', 'data-i': String(i) },
    el('div', { class: 'slate-n', 'aria-hidden': 'true' }, String(i + 1)),
    el('div', { class: 'slate-main' },
      inkField({ id: `d.${date}.s${i + 1}`, h: 150, paper: 'plain', grow: false, rk: 'day.' + date, field: 's' + (i + 1), cls: 'compact' }),
      controls));
  row.paint = paint;
  paint();
  return row;
}
function slateBlock(date, opts = {}) {
  const repaintBlock = () => rows.forEach(r => r.paint());
  const rows = [0, 1, 2].map(i => slateRow(date, i, { ...opts, repaintBlock }));
  return el('div', { class: 'slate' }, rows);
}

function sectionSlate(date) {
  const d = dayRec(date);
  const ahead = d.plannedAt && d.plannedAt < localMidnight(date);
  const note = !d.plannedAt ? null
    : ahead ? el('p', { class: 'badge ok' }, 'Planned the night before.')
    : el('p', { class: 'badge' }, 'Planned on the day. Fine, but tonight, plan tomorrow before bed.');
  return section('Today’s three', 'Up to three actions. Star the hard one and do it first, in your best hours. Anything else goes to the parking lot.',
    note, slateBlock(date),
    el('p', { class: 'hint' }, 'Three is the cap. ', el('a', { href: '#/goals#park' }, 'Parking lot')));
}

/* ── during the day ── */

function sectionDuring(date) {
  const box = el('div', { class: 'during' });
  const paint = () => {
    const d = dayRec(date);
    const offline = (d.offline || []).reduce((a, [s, e]) => a + (e - s), 0) / 60000;
    const running = d.offlineOn;
    box.replaceChildren(
      el('div', { class: 'during-item' },
        el('div', { class: 'during-n' }, String(d.urges || 0)),
        el('div', {}, el('div', { class: 'during-label' }, 'Urges caught'),
          el('button', { class: 'btn', type: 'button', onclick: () => { put('day.' + date, { urges: (dayRec(date).urges || 0) + 1 }); paint(); openUrge(); } }, 'I caught an urge'))),
      el('div', { class: 'during-item' },
        el('div', { class: 'during-n' }, minStr(offline)),
        el('div', {}, el('div', { class: 'during-label' }, running ? `Offline since ${new Date(running).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'Offline today'),
          el('button', { class: 'btn' + (running ? ' primary' : ''), type: 'button', onclick: () => {
            const dd = dayRec(date);
            if (dd.offlineOn) put('day.' + date, { offline: [...(dd.offline || []), [dd.offlineOn, Date.now()]], offlineOn: null });
            else put('day.' + date, { offlineOn: Date.now() });
            paint();
          } }, running ? 'End offline block' : 'Start offline block'))));
  };
  paint();
  return section('During the day', 'Catching an urge counts as a win: it’s the moment you noticed. An offline block means the phone is in another room.', box);
}

function openUrge() {
  openSheet('Ride it out: 90 seconds', close => {
    const ring = el('div', { class: 'urge-count' }, '90');
    const t0 = Date.now();
    const iv = setInterval(() => {
      if (!document.body.contains(ring)) return clearInterval(iv);
      const left = 90 - Math.floor((Date.now() - t0) / 1000);
      ring.textContent = left > 0 ? String(left) : '✓';
      if (left <= 0) { clearInterval(iv); after.hidden = false; }
    }, 250);
    const after = el('div', { hidden: true },
      el('p', {}, 'Still want it? Then choose it on purpose: set a 10-minute timer first, and stop when it rings.'),
      el('button', { class: 'btn primary', type: 'button', onclick: close }, 'Back to the notebook'));
    return el('div', { class: 'urge' },
      el('p', {}, 'Name it to yourself: “I’m having the urge to scroll.” Don’t argue with it and don’t act on it. Watch it rise, peak and fade.'),
      ring, after);
  });
}

function openZoom(date) {
  const name = settings().name;
  const prompts = [
    ['friend', 'If a friend told you this exact thought, what would you tell them?'],
    ['third', name ? `What does ${name} need to do next? Write it about ${name}, not “I”.` : 'What does this person need to do next? Write it in the third person.'],
    ['ten', 'How much will this matter in 10 minutes? In 10 months? In 10 years?'],
    ['evidence', 'What’s the evidence for it? Against it? What would a fair judge say?']
  ];
  openSheet('Zoom out', () => {
    const q = el('p', { class: 'zoom-q' });
    let pick = 'friend';
    const chips = el('div', { class: 'row wrap gap' });
    const paint = () => {
      q.textContent = prompts.find(p => p[0] === pick)[1];
      chips.replaceChildren(...prompts.map(([k]) => el('button', { type: 'button', class: 'chip', 'aria-pressed': String(k === pick), onclick: () => { pick = k; paint(); } },
        { friend: 'A friend', third: 'Third person', ten: '10 / 10 / 10', evidence: 'Evidence' }[k])));
    };
    paint();
    return el('div', {},
      el('p', { class: 'hint' }, 'Step outside the thought before you decide anything. Write the answer, not the problem.'),
      chips, q,
      inkField({ id: `d.${clampToBreak(date)}.zoom`, h: 620, rk: 'day.' + clampToBreak(date), field: 'zoom', list: S.sheetPads }));
  });
}

/* ── evening ── */

function sectionEvening(date) {
  const key = 'day.' + date;
  const checks = el('div', { class: 'checks' });
  const paintChecks = () => {
    const d = dayRec(date);
    const gs = goalsOn(date);
    checks.replaceChildren(...(gs.length ? gs.map(g => {
      const v = (d.g || {})[g.id] || null;
      const why = (d.why || {})[g.id] || null;
      return el('div', { class: 'check-row' },
        el('div', { class: 'check-goal' }, goalTag(g), evidenceLine(g, date)),
        seg(STATES, v, nv => { put(key, { g: { ...(dayRec(date).g || {}), [g.id]: nv } }); paintChecks(); }),
        v === 'miss' && el('div', { class: 'why' },
          el('p', { class: 'why-lede' }, 'A miss is data, not a verdict. What got in the way?'),
          el('div', { class: 'row wrap gap-s' }, Object.entries(MISS_REASONS).map(([k, r]) =>
            el('button', { type: 'button', class: 'chip', 'aria-pressed': String(why === k), onclick: () => { put(key, { why: { ...(dayRec(date).why || {}), [g.id]: why === k ? null : k } }); paintChecks(); } }, r.label))),
          why && el('p', { class: 'fix' }, MISS_REASONS[why].fix)));
    }) : [el('p', { class: 'hint' }, 'Add goals to check them off here.')]));
  };
  paintChecks();

  const d = dayRec(date);
  const num = (field, max, label) => el('label', { class: 'num' },
    el('input', { type: 'number', min: '0', max: String(max), inputmode: 'numeric', value: d[field] ?? '', 'aria-label': label,
      onchange: e => put(key, { [field]: e.target.value === '' ? null : Math.min(Math.max(+e.target.value, 0), max) }) }),
    el('span', {}, label));
  const scale = (field, label) => el('div', { class: 'scale' },
    el('span', { class: 'scale-label' }, label),
    seg([1, 2, 3, 4, 5].map(n => [n, String(n)]), d[field] ?? null, v => { put(key, { [field]: v }); scaleBox.replaceWith(scaleBox = scales()); }, 'scale-seg'));
  const scales = () => el('div', { class: 'row wrap gap' }, scale('mood', 'Mood, 1 low to 5 high'), scale('energy', 'Energy'));
  let scaleBox = scales();

  const tomorrow = addDays(date, 1);
  return section('Evening check-in', 'Three minutes. Facts first, then tomorrow.',
    checks,
    el('div', { class: 'numbers' },
      el('div', { class: 'screen' },
        el('div', { class: 'field-title' }, 'Screen time today'),
        el('p', { class: 'hint' }, 'Copy it from your phone’s own report (Digital Wellbeing or Screen Time). Your guess will be low.'),
        el('div', { class: 'row gap' }, num('screenH', 24, 'h'), num('screenM', 59, 'min'))),
      scaleBox),
    inkField({ id: `d.${date}.note`, h: 240, rk: key, field: 'note', title: 'One line on today', hint: 'What happened? Facts, not verdicts.' }),
    tomorrow <= breakEnd() && el('div', { class: 'tomorrow' },
      el('h3', {}, `Plan tomorrow: ${fmt(tomorrow, { weekday: 'long' })}`),
      el('p', { class: 'hint' }, 'Decide now, so tomorrow-you doesn’t negotiate. Writing tomorrow’s list before bed also helps you fall asleep.'),
      slateBlock(tomorrow, { planning: true })));
}

/* ═════════════════════════ goals ═════════════════════════ */

const GOAL_FIELDS = [
  ['title',   'Name it', 'A few words.', 150],
  ['problem', 'The real problem this solves', 'Not the fantasy. What’s missing or broken right now, and why does it matter to you?', 320],
  ['outcome', 'By the last day, what will be measurably true?', 'Something you could check. If you don’t know enough to set a number yet, make it a learning goal: “try three ways and pick one.”', 220],
  ['target',  'A normal day: the input', 'What you’ll do, not what you hope happens. “Write 300 words”, not “finish the essay”.', 160],
  ['floor',   'A bad day: the floor', 'The version you can do in 10 minutes or less, tired and unmotivated. Hitting the floor counts.', 160],
  ['when',    'When and where', '“After ___ at ___, I will ___.” Tie it to something that already happens every day.', 160],
  ['ifthen',  'The likely obstacle, and your plan', '“If ___ happens, then I will ___.” Picture the obstacle honestly first.', 220]
];
const SMART = [
  ['s', 'Specific: someone else could tell whether you did it'],
  ['m', 'Measurable: you’ll know the number on the last day'],
  ['a', 'The floor is doable on your worst day'],
  ['r', 'It solves the problem you wrote down'],
  ['t', 'It ends with the break']
];

function newGoal() {
  if (activeGoals().length >= 3) return toast('Three goals is the cap. Finish, pause or drop one first.');
  const used = new Set(activeGoals().map(g => g.color));
  const color = [0, 1, 2].find(c => !used.has(c)) ?? 0;
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const from = todayIso() < breakStart() ? breakStart() : todayIso();
  put(goalKey(id), { status: 'active', color, created: Date.now(), periods: [[from, null]], smart: {}, text: {} });
  location.hash = '#/goals/' + id;
  route();
}

function setGoalStatus(g, status) {
  const today = todayIso();
  const periods = [...(g.periods || [])].map(p => [...p]);
  if (status === 'active') {
    if (activeGoals().length >= 3) return toast('Three goals is the cap. Finish, pause or drop one first.');
    periods.push([today < breakStart() ? breakStart() : today, null]);
  } else {
    const last = periods[periods.length - 1];
    if (last && !last[1]) last[1] = today > last[0] ? today : addDays(last[0], 0);
  }
  put(goalKey(g.id), { status, periods });
  route();
}

function askBeforeStopping(g, status) {
  openSheet(status === 'dropped' ? 'Before you drop it' : 'Before you pause it', close => el('div', { class: 'gatekeep' },
    el('p', { class: 'lede' }, 'Did the facts change, or did it just get hard?'),
    el('p', {}, 'Facts changing: you learned you hate the process, the constraint moved, or something more important came up. That’s a good reason to stop.'),
    el('p', {}, 'Getting hard: that’s normal mid-week. Shrink the floor instead and decide at the weekly review.'),
    el('div', { class: 'row wrap gap' },
      el('button', { class: 'btn primary', type: 'button', onclick: () => { close(); setGoalStatus(g, status); } }, 'The facts changed'),
      el('button', { class: 'btn', type: 'button', onclick: () => { close(); toast('Kept. Shrink the floor if you need to.'); } }, 'It got hard: keep it'))));
}

function goalCard(g, open) {
  const details = el('details', { class: 'goal', style: `--g: var(--goal-${g.color ?? 0})`, open: open || null, id: 'goal-' + g.id });
  const st = goalStats(g, breakStart(), breakEnd());
  const body = el('div', { class: 'goal-body' });
  const summaryTag = goalTag(g);
  details.append(el('summary', {},
    summaryTag,
    el('span', { class: 'goal-sum' }, g.status !== 'active' ? { paused: 'Paused', done: 'Done', dropped: 'Dropped' }[g.status]
      : st.counted ? `Floor or better on ${st.hit} of ${days(st.counted)}` : 'Not started')));
  const build = () => {
    if (body.childElementCount) return;
    const rk = goalKey(g.id);
    const smartBox = el('div', { class: 'smart' });
    const paintSmart = () => {
      const sm = (S.plain[rk] || {}).smart || {};
      smartBox.replaceChildren(el('div', { class: 'field-title' }, 'Check it'),
        ...SMART.map(([k, label]) => el('label', { class: 'check' },
          el('input', { type: 'checkbox', checked: !!sm[k], onchange: e => { put(rk, { smart: { ...((S.plain[rk] || {}).smart || {}), [k]: e.target.checked } }); } }),
          el('span', {}, label))),
        el('p', { class: 'hint' }, 'SMART is a checklist, not a law. For something new, “learn which approach works” is a legitimate goal.'));
    };
    paintSmart();
    body.append(
      el('label', { class: 'short-label' }, el('span', {}, 'Short label (optional, used in summaries you share)'),
        el('input', { type: 'text', maxlength: '40', value: g.label || '', placeholder: 'e.g. Spanish', oninput: debounce(e => {
          put(rk, { label: e.target.value });
          const t = details.querySelector('summary .goal-tag');
          if (t) t.replaceWith(goalTag({ ...g, label: e.target.value }));
        }, 400) })),
      deptPicker(rk),
      ...GOAL_FIELDS.map(([f, title, hint, h]) => inkField({ id: `g.${g.id}.${f}`, h, title, hint, rk, field: f, grow: f !== 'title' })),
      smartBox,
      el('div', { class: 'row wrap gap goal-actions' },
        g.status === 'active'
          ? [el('button', { class: 'btn', type: 'button', onclick: () => setGoalStatus(g, 'done') }, 'Mark done'),
            el('button', { class: 'btn', type: 'button', onclick: () => askBeforeStopping(g, 'paused') }, 'Pause'),
            el('button', { class: 'btn danger', type: 'button', onclick: () => askBeforeStopping(g, 'dropped') }, 'Drop')]
          : el('button', { class: 'btn', type: 'button', onclick: () => setGoalStatus(g, 'active') }, 'Make active again')));
    document.body.classList.toggle('has-ink', S.pads.length > 0);
  };
  details.addEventListener('toggle', () => { if (details.open) build(); });
  if (open) build();
  details.append(body);
  return details;
}

function viewGoals() {
  const focus = (location.hash.split('/')[2] || '');
  const act = activeGoals();
  const rest = allGoals().filter(g => g.status !== 'active');
  const page = el('div', { class: 'page' },
    el('h1', { class: 'page-title' }, 'Goals and systems'),
    el('p', { class: 'lede' }, 'Three goals at most. Each one is a real problem, an input you control every day, and a floor you can hit on a bad day.'));

  page.append(section('Goals', `${act.length} of 3 in use.`,
    act.map(g => goalCard(g, g.id === focus || act.length === 1)),
    act.length < 3
      ? el('button', { class: 'btn primary', type: 'button', onclick: newGoal }, act.length ? 'Add another goal' : 'Add your first goal')
      : el('p', { class: 'hint' }, 'That’s the cap. New ideas go in the parking lot until a slot opens at a weekly review.'),
    rest.length && el('div', { class: 'past-goals' }, el('h3', {}, 'Paused, done and dropped'), rest.map(g => goalCard(g, g.id === focus)))));

  page.append(el('div', { id: 'park' }, section('Parking lot', 'Everything else you want from the break. Parked, not lost. Look at it at the weekly review, and promote something only when a slot is free.',
    inkField({ id: 'park', h: 600, rk: 'park', field: 'park' }))));

  page.append(section('Your systems', 'Friction beats willpower. Set these up once, then recheck them every week.', envChecklist()));

  const st = settings();
  page.append(section('Accountability', 'One person who gets a short report each week.',
    el('div', { class: 'row wrap gap' },
      el('label', { class: 'inline' }, el('span', {}, 'Who'),
        el('input', { type: 'text', value: st.partner || '', placeholder: 'Name', oninput: debounce(e => put('settings', { partner: e.target.value }), 400) })),
      el('button', { class: 'btn', type: 'button', onclick: () => shareWeek(weekOf(clampToBreak(todayIso()))) }, 'Send this week’s report'))));
  if (location.hash.endsWith('#park')) setTimeout(() => $('#park')?.scrollIntoView(), 60);
  return page;
}

function envChecklist() {
  const box = el('div', { class: 'env' });
  const paint = () => {
    const env = S.plain.env || {};
    const done = env.done || {};
    const custom = env.custom || [];
    const items = [...ENV_PRESETS, ...custom];
    box.replaceChildren(
      ...items.map(it => el('label', { class: 'check env-item' },
        el('input', { type: 'checkbox', checked: !!done[it.id], onchange: e => { put('env', { done: { ...((S.plain.env || {}).done || {}), [it.id]: e.target.checked } }); } }),
        el('span', {}, el('span', { class: 'env-text' }, it.text), it.why && el('small', {}, it.why)),
        it.custom && el('button', { type: 'button', class: 'link small', onclick: e => { e.preventDefault(); put('env', { custom: custom.filter(c => c.id !== it.id) }); paint(); } }, 'Remove'))),
      el('form', { class: 'row gap env-add', onsubmit: e => {
        e.preventDefault();
        const v = e.target.elements.t.value.trim();
        if (!v) return;
        put('env', { custom: [...custom, { id: 'c' + Date.now().toString(36), text: v, custom: true }] });
        paint();
      } }, el('input', { name: 't', type: 'text', placeholder: 'Add your own rule' }), el('button', { class: 'btn', type: 'submit' }, 'Add')));
  };
  paint();
  return box;
}

/* ═════════════════════════ weekly review ═════════════════════════ */

function weekNumbers(n) {
  const [a, b] = weekRange(n);
  const out = { screen: [], mood: [], urges: 0, offline: 0, tags: {} };
  for (let s = a; s <= b && s <= todayIso(); s = addDays(s, 1)) {
    const d = dayRec(s);
    if (d.screenH != null || d.screenM != null) out.screen.push((d.screenH || 0) * 60 + (d.screenM || 0));
    if (d.mood) out.mood.push(d.mood);
    out.urges += d.urges || 0;
    out.offline += (d.offline || []).reduce((x, [p, q]) => x + (q - p), 0) / 60000;
    for (const [k, v] of Object.entries(tagsOf(d))) out.tags[k] = (out.tags[k] || 0) + v;
  }
  const avg = xs => (xs.length ? xs.reduce((x, y) => x + y, 0) / xs.length : null);
  out.screenAvg = avg(out.screen);
  out.moodAvg = avg(out.mood);
  return out;
}

function viewWeek(n) {
  const [a, b] = weekRange(n);
  const rk = 'week.' + n;
  const today = todayIso();
  const early = today < b;
  const nums = weekNumbers(n);
  const prevNums = n > 1 ? weekNumbers(n - 1) : null;
  const gs = allGoals().filter(g => { for (let s = a; s <= b; s = addDays(s, 1)) if (activeOn(g, s)) return true; return false; });

  const page = el('div', { class: 'page' },
    el('div', { class: 'week-nav row gap' },
      Array.from({ length: weeks() }, (_, i) => el('a', { class: 'chip', href: '#/week/' + (i + 1), 'aria-pressed': String(i + 1 === n) }, `Week ${i + 1}`))),
    el('h1', { class: 'page-title' }, `Week ${n} review`),
    el('p', { class: 'lede' }, `${fmt(a)} to ${fmt(b)}. ` + (early ? 'The week isn’t over yet. You can look early; do the review on the last day.' : 'Twenty minutes. Look at the numbers, then decide.')));

  const goalRows = gs.map(g => {
    const st = goalStats(g, a, b);
    const cells = [];
    for (let s = a; s <= b; s = addDays(s, 1)) {
      const v = activeOn(g, s) ? ((dayRec(s).g || {})[g.id] || (s <= today ? 'none' : 'future')) : 'off';
      cells.push(el('span', { class: 'cell ' + v, title: `${fmt(s)}: ${{ full: 'Full', floor: 'Floor', miss: 'Missed', rest: 'Planned rest', none: 'Not logged', future: 'Ahead', off: 'Not active' }[v]}` }));
    }
    const reasons = Object.entries(st.reasons).sort((x, y) => y[1] - x[1]).map(([k, c]) => `${MISS_REASONS[k].label} ×${c}`).join(', ');
    return el('div', { class: 'wk-goal', style: `--g: var(--goal-${g.color ?? 0})` },
      goalTag(g),
      el('div', { class: 'cells' }, cells),
      el('p', { class: 'wk-line' }, st.counted ? `Floor or better on ${st.hit} of ${days(st.counted)} (${st.full} full).` : 'No days yet.',
        st.unlogged ? ` ${st.unlogged} not logged.` : '', reasons ? ` Misses: ${reasons}.` : ''));
  });

  const delta = (cur, prev, fmtFn, lowerBetter) => {
    if (cur == null) return '—';
    let s = fmtFn(cur);
    if (prev != null) {
      const d = cur - prev;
      if (Math.abs(d) >= 1) s += ` (${d > 0 ? 'up' : 'down'} ${fmtFn(Math.abs(d))} on last week${lowerBetter ? (d < 0 ? ', good' : '') : ''})`;
    }
    return s;
  };
  const topTags = Object.entries(nums.tags).filter(([k]) => STAMPS[k] && STAMPS[k].group === 'pattern').sort((x, y) => y[1] - x[1]).slice(0, 3)
    .map(([k, c]) => `${STAMPS[k].label} ×${c}`).join(', ');

  page.append(section('The numbers', 'Consistency, not streaks: a missed day changes the count by one and nothing else.',
    goalRows.length ? goalRows : el('p', { class: 'hint' }, 'No goals were active this week.'),
    deptWeekLines(a, b),
    el('dl', { class: 'facts' },
      el('dt', {}, 'Screen time, daily average'), el('dd', {}, delta(nums.screenAvg, prevNums && prevNums.screenAvg, minStr, true)),
      el('dt', {}, 'Mood, average'), el('dd', {}, nums.moodAvg == null ? '—' : nums.moodAvg.toFixed(1) + ' of 5'),
      el('dt', {}, 'Urges caught'), el('dd', {}, String(nums.urges)),
      el('dt', {}, 'Offline time'), el('dd', {}, minStr(nums.offline)),
      el('dt', {}, 'Thought patterns you labelled most'), el('dd', {}, topTags || '—'))));

  page.append(section('What happened', null,
    inkField({ id: `w.${n}.worked`, h: 360, rk, field: 'worked', title: 'What worked?', hint: 'Keep doing it. Be specific about why it worked.' }),
    inkField({ id: `w.${n}.blocked`, h: 360, rk, field: 'blocked', title: 'What got in the way?', hint: 'Facts, not judgements. Look at the miss reasons above.' }),
    inkField({ id: `w.${n}.learned`, h: 300, rk, field: 'learned', title: 'What did you learn about the goals themselves?', hint: 'Do you still want this? Is the input actually moving the outcome?' })));

  const decBox = el('div', { class: 'decisions' });
  const paintDec = () => {
    const dec = (S.plain[rk] || {}).dec || {};
    decBox.replaceChildren(...gs.filter(g => g.status === 'active').map(g => {
      const cur = dec[g.id] || {};
      const set = patch => { put(rk, { dec: { ...((S.plain[rk] || {}).dec || {}), [g.id]: { ...cur, ...patch } } }); paintDec(); };
      return el('div', { class: 'dec-row' },
        goalTag(g),
        el('p', { class: 'dec-q' }, 'If you were starting today, would you pick this goal?'),
        seg([['yes', 'Yes'], ['no', 'No']], cur.fresh || null, v => set({ fresh: v })),
        cur.fresh === 'no' && el('p', { class: 'fix' }, 'Then what you’ve already put in is a sunk cost. Dropping or changing it is a decision, not a failure.'),
        seg(DECISIONS, cur.choice || null, v => set({ choice: v }), 'dec-seg'),
        cur.choice === 'drop' && el('button', { class: 'btn danger', type: 'button', onclick: () => setGoalStatus(g, 'dropped') }, 'Drop it now'),
        (cur.choice === 'shrink' || cur.choice === 'change' || cur.choice === 'grow') && el('a', { class: 'btn', href: '#/goals/' + g.id }, 'Edit the goal'));
    }));
    if (!decBox.childElementCount) decBox.append(el('p', { class: 'hint' }, 'No active goals.'));
  };
  paintDec();
  page.append(section('Decide', 'Decide here, once a week, not in the middle of a bad day.', decBox));

  page.append(section('Recheck your systems', 'Anything that slipped? Fix the environment before blaming yourself.', envChecklist()));

  page.append(section('Parking lot', 'Promote something only if a goal slot is free.',
    el('a', { class: 'btn', href: '#/goals#park' }, 'Open the parking lot'), ' ',
    activeGoals().length < 3 && el('button', { class: 'btn', type: 'button', onclick: newGoal }, 'Promote one to a goal')));

  if (n === weeks()) {
    page.append(section('Carry-over', 'The break ends; the system doesn’t have to. A month is shorter than most habits take to stick, so pick what survives.',
      inkField({ id: `w.${n}.carry`, h: 360, rk, field: 'carry', title: 'Which one system continues when term starts?', hint: 'Its floor, and its when-and-where on a normal term week.' })));
  }

  page.append(section('Report it', settings().partner ? `Send ${settings().partner} the summary.` : 'Send the summary to someone. Add who in Goals.',
    el('button', { class: 'btn primary', type: 'button', onclick: () => shareWeek(n) }, 'Share this week’s report')));
  return page;
}

async function weekSummary(n) {
  const [a, b] = weekRange(n);
  const nums = weekNumbers(n);
  const dec = (S.plain['week.' + n] || {}).dec || {};
  const lines = [`Break week ${n} of ${weeks()} (${fmt(a)} to ${fmt(b)})`];
  for (const g of allGoals()) {
    const st = goalStats(g, a, b);
    if (!st.days) continue;
    lines.push(`• ${goalName(g)}: floor or better on ${st.hit} of ${days(st.counted)}, ${st.full} full` + (st.unlogged ? `, ${st.unlogged} not logged` : ''));
    const d = dec[g.id];
    if (d && d.choice) lines.push(`  Next week: ${DECISIONS.find(x => x[0] === d.choice)[1].toLowerCase()}`);
  }
  if (nums.screenAvg != null) lines.push(`Screen time: ${minStr(nums.screenAvg)} a day on average`);
  lines.push(`Urges caught: ${nums.urges}. Offline: ${minStr(nums.offline)}.`);
  for (const d of allDepts()) {
    if (!SOURCES[d.source] || !SOURCES[d.source].fetchDays) continue;
    try { lines.push(`${d.name}: ${await deptWeekText(d, a, b)}`); } catch { /* source unreachable: leave it out */ }
  }
  return lines.join('\n');
}
async function shareWeek(n) {
  const text = await weekSummary(n);
  try {
    if (navigator.share) { await navigator.share({ text }); return; }
  } catch (err) { if (err && err.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); toast('Report copied. Paste it into a message.'); }
  catch { openSheet('Your report', () => el('pre', { class: 'report' }, text)); }
}

/* ═════════════════════════ departments ═════════════════════════ */

/* Each part of life is a department. Goals belong to one; a department can
   be connected to one of your apps, which reports in on its own. */

const DEPT_PRESETS = [
  ['Health', 'calorie'], ['Tennis', 'fgta'], ['Writing', 'none'], ['Study', 'none'], ['Work', 'none'], ['People', 'none']
];
const deptKey = id => 'dept.' + id;
function allDepts() {
  return Object.entries(S.plain)
    .filter(([k, v]) => k.startsWith('dept.') && v && !v.archived)
    .map(([k, v]) => ({ ...v, id: k.slice(5) }))
    .sort((a, b) => (a.created || 0) - (b.created || 0));
}
const deptById = id => { const v = id && S.plain[deptKey(id)]; return v && !v.archived ? { ...v, id } : null; };
const connected = d => !!(d && SOURCES[d.source] && SOURCES[d.source].fetchDays);
const signals = (d, from, to) => readSource(d, from, to, { calorieKey: (S.plain.links || {}).calorieKey });

function addDept(name, source = 'none') {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  put(deptKey(id), { name, source, created: Date.now() });
  return id;
}

function deptPicker(rk) {
  const box = el('div', { class: 'dept-picker' });
  const paint = () => {
    const cur = (S.plain[rk] || {}).dept || null;
    const ds = allDepts();
    box.replaceChildren(
      el('div', { class: 'field-title' }, 'Department'),
      ds.length
        ? el('div', { class: 'row wrap gap-s' }, ds.map(d => el('button', { type: 'button', class: 'chip', 'aria-pressed': String(cur === d.id),
          onclick: () => { put(rk, { dept: cur === d.id ? null : d.id }); paint(); } }, d.name)))
        : el('p', { class: 'hint' }, 'No departments yet. ', el('a', { href: '#/depts' }, 'Set them up'), ' to see this goal next to the rest of your life.'));
  };
  paint();
  return box;
}

/* "Calorie tracker: 480 kcal deficit" under a goal in the evening check-in. */
function evidenceLine(g, date) {
  const d = deptById(g.dept);
  if (!connected(d)) return null;
  const line = el('p', { class: 'evidence-line' }, `${SOURCES[d.source].label}: checking…`);
  signals(d, date, date)
    .then(sig => { line.textContent = `${SOURCES[d.source].label}: ${SOURCES[d.source].day(sig[date])}`; })
    .catch(err => { line.textContent = `${SOURCES[d.source].label}: ${err.message}`; line.classList.add('err'); });
  return line;
}

async function deptWeekText(d, a, b) {
  const sig = await signals(d, a, b);
  const list = [];
  for (let s = a; s <= b && s <= todayIso(); s = addDays(s, 1)) list.push(sig[s]);
  return SOURCES[d.source].week(list);
}

function deptWeekLines(a, b) {
  const ds = allDepts().filter(connected);
  if (!ds.length) return null;
  const box = el('dl', { class: 'facts dept-facts' });
  for (const d of ds) {
    const dd = el('dd', {}, 'Checking…');
    box.append(el('dt', {}, `${d.name} (${SOURCES[d.source].label})`), dd);
    deptWeekText(d, a, b).then(t => { dd.textContent = t; }, err => { dd.textContent = err.message; dd.classList.add('err'); });
  }
  return box;
}

function deptStrip(d) {
  const strip = el('div', { class: 'dept-strip', role: 'img', 'aria-label': `${d.name}, each day of the break` });
  const today = todayIso();
  const cells = [];
  for (let i = 0; i < breakLen(); i++) {
    const s = addDays(breakStart(), i);
    const c = el('span', { class: 'ds-cell' + (s > today ? ' future' : '') + (s === today ? ' today' : '') + (i % 7 === 0 ? ' wk' : ''), title: `Day ${i + 1}, ${fmt(s)}` });
    cells.push([s, c]);
    strip.append(c);
  }
  const goals = activeGoals().filter(g => g.dept === d.id);
  // Without a connected app, the strip shows the department's goal check-ins.
  if (!connected(d)) {
    for (const [s, c] of cells) {
      if (s > today || !goals.length) continue;
      const v = goals.map(g => (dayRec(s).g || {})[g.id]);
      if (v.some(x => x === 'full' || x === 'floor')) c.classList.add('good');
      else if (v.some(x => x)) c.classList.add('logged');
      c.title += v.some(x => x) ? '' : ': not checked in';
    }
    return strip;
  }
  signals(d, breakStart(), breakEnd()).then(sig => {
    const src = SOURCES[d.source];
    for (const [s, c] of cells) {
      const v = sig[s];
      if (src.good(v)) c.classList.add('good'); else if (src.logged(v)) c.classList.add('logged');
      c.title += ': ' + src.day(v);
    }
  }, err => { strip.after(el('p', { class: 'hint err' }, err.message)); });
  return strip;
}

/* The few things worth a look, across every department. */
async function attentionItems() {
  const today = todayIso();
  const items = [];
  const [wa, wb] = weekRange(weekOf(clampToBreak(today)));
  for (const g of activeGoals()) {
    const st = goalStats(g, wa, wb);
    if (st.counted >= 3 && st.hit / st.counted < 0.5) items.push(`${goalName(g)}: floor or better on ${st.hit} of ${days(st.counted)} this week. Shrink the floor, or check what keeps getting in the way.`);
    let gap = 0;
    for (let i = 1; i <= 3; i++) { const s = addDays(today, -i); if (s < breakStart() || !activeOn(g, s)) break; if (!(dayRec(s).g || {})[g.id]) gap++; else break; }
    if (gap >= 2) items.push(`${goalName(g)}: no check-in for ${days(gap)}. Missing days aren’t failures, but unlogged ones are blind spots.`);
  }
  for (const d of allDepts().filter(connected)) {
    if (!activeGoals().some(g => g.dept === d.id)) continue;
    const look = d.source === 'fgta' ? 10 : 3;
    try {
      const from = addDays(today, -look);
      const sig = await signals(d, from, today);
      const src = SOURCES[d.source];
      const any = Object.entries(sig).some(([k, v]) => k < today && src.logged(v));
      if (!any) items.push(d.source === 'fgta' ? `${d.name}: no matches on the ladder in ${look} days.` : `${d.name}: nothing logged in the calorie tracker for ${look} days.`);
    } catch { /* unreachable: shown on the card */ }
  }
  return items;
}

function viewDepts() {
  const ds = allDepts();
  const page = el('div', { class: 'page' },
    el('h1', { class: 'page-title' }, 'Departments'),
    el('p', { class: 'lede' }, 'Each part of your life, one line each. Goals belong to a department, and a connected app reports in on its own, so you see what happened instead of what you remember.'));

  const attention = el('div', { class: 'attention' }, el('p', { class: 'hint' }, 'Checking…'));
  page.append(section('Needs attention', 'Only what’s off track. Everything else is noise for today.', attention));
  attentionItems().then(items => {
    attention.replaceChildren(items.length
      ? el('ul', { class: 'attn-list' }, items.slice(0, 5).map(t => el('li', {}, t)))
      : el('p', { class: 'calm' }, 'Nothing needs attention.'));
  });

  const have = new Set(ds.map(d => d.name.toLowerCase()));
  const presets = DEPT_PRESETS.filter(([name]) => !have.has(name.toLowerCase()));
  const presetRow = presets.length && el('div', { class: 'row wrap gap' }, presets.map(([name, src]) => el('button', { class: 'btn', type: 'button', onclick: () => { addDept(name, src); route(); } },
    src === 'none' ? name : `${name}: ${SOURCES[src].label}`)));
  if (!ds.length) {
    page.append(section('Start with a few', 'Pick the parts of your life you want in view. You can rename them, connect them to your apps, or add your own.', presetRow));
  }

  const [wa, wb] = weekRange(weekOf(clampToBreak(todayIso())));
  const list = el('div', { class: 'depts' });
  for (const d of ds) {
    const goals = activeGoals().filter(g => g.dept === d.id);
    const editor = el('div', { class: 'dept-edit', hidden: true });
    const card = el('article', { class: 'dept' },
      el('header', { class: 'dept-head' },
        el('h2', {}, d.name),
        el('span', { class: 'dept-src' + (connected(d) ? ' on' : '') }, connected(d) ? SOURCES[d.source].label : 'No app connected'),
        el('button', { class: 'link small', type: 'button', onclick: () => { editor.hidden = !editor.hidden; if (!editor.hidden && !editor.childElementCount) buildDeptEditor(d, editor); } }, 'Edit')),
      el('div', { class: 'dept-goals' },
        goals.length
          ? goals.map(g => { const st = goalStats(g, wa, wb); return el('div', { class: 'dept-goal' }, goalTag(g, { small: true }), el('span', {}, st.counted ? `${st.hit} of ${days(st.counted)} at floor or better this week` : 'no days yet this week')); })
          : el('p', { class: 'hint' }, 'No active goal here. That’s fine: not every department needs one this month.')),
      connected(d) && (() => { const p = el('p', { class: 'dept-week' }, 'This week: checking…'); deptWeekText(d, wa, wb).then(t => { p.textContent = 'This week: ' + t; }, err => { p.textContent = err.message; p.classList.add('err'); }); return p; })(),
      deptStrip(d),
      editor);
    list.append(card);
  }
  if (ds.length) page.append(section('Your departments', `${ds.length} in view. The strip is the whole break: filled where it went well, outlined where something was logged.`, list));

  const name = el('input', { type: 'text', placeholder: 'e.g. Music', maxlength: '30' });
  const src = el('select', {}, Object.entries(SOURCES).map(([k, v]) => el('option', { value: k }, k === 'none' ? 'No app' : v.label)));
  page.append(section('Add a department', null,
    ds.length ? presetRow : null,
    el('form', { class: 'row wrap gap', onsubmit: e => { e.preventDefault(); if (!name.value.trim()) return; addDept(name.value.trim(), src.value); route(); } },
      name, src, el('button', { class: 'btn', type: 'submit' }, 'Add')),
    el('p', { class: 'hint' }, 'Your script-writing app isn’t connected yet. Until it is, a Writing department works from your goal check-ins.')));
  return page;
}

function buildDeptEditor(d, box) {
  const rk = deptKey(d.id);
  const name = el('input', { type: 'text', value: d.name, maxlength: '30' });
  const src = el('select', {}, Object.entries(SOURCES).map(([k, v]) => el('option', { value: k, selected: k === (d.source || 'none') ? true : null }, k === 'none' ? 'No app' : v.label)));
  const player = el('select', { hidden: d.source !== 'fgta' }, el('option', { value: '' }, 'Loading players…'));
  const loadPlayers = () => fgtaPlayers().then(names => {
    player.replaceChildren(el('option', { value: '' }, 'Which player are you?'), ...names.map(n => el('option', { value: n, selected: n === d.player ? true : null }, n)));
  }, err => { player.replaceChildren(el('option', { value: '' }, err.message)); });
  if (d.source === 'fgta') loadPlayers();
  src.onchange = () => { player.hidden = src.value !== 'fgta'; if (src.value === 'fgta') loadPlayers(); };
  box.append(
    el('form', { class: 'row wrap gap', onsubmit: e => {
      e.preventDefault();
      put(rk, { name: name.value.trim() || d.name, source: src.value, player: src.value === 'fgta' ? player.value || null : null });
      route();
    } }, name, src, player, el('button', { class: 'btn primary', type: 'submit' }, 'Save')),
    el('button', { class: 'link small', type: 'button', onclick: () => {
      if (!confirm(`Remove ${d.name}? Its goals stay; they just lose the department.`)) return;
      put(rk, { archived: true });
      route();
    } }, 'Remove department'));
}

/* ═════════════════════════ month ═════════════════════════ */

function viewMonth() {
  const today = todayIso();
  const gs = allGoals();
  const page = el('div', { class: 'page' },
    el('h1', { class: 'page-title' }, 'The whole break'),
    el('p', { class: 'lede' }, 'Each square is a goal on a day: filled is full, half is the floor, an open ring is a miss, a dash is planned rest.'));

  const legend = el('div', { class: 'legend' }, gs.filter(g => g.status === 'active' || goalStats(g, breakStart(), breakEnd()).days).map(g => goalTag(g, { small: true })));
  const grid = el('div', { class: 'month', role: 'grid', 'aria-label': 'Days of the break' });
  const dows = Array.from({ length: 7 }, (_, i) => fmt(addDays(breakStart(), i), { weekday: 'short' }));
  grid.append(el('div', { class: 'month-row head', role: 'row' }, el('span', { class: 'month-wk' }), dows.map(d => el('span', { class: 'month-dow', role: 'columnheader' }, d))));
  for (let w = 1; w <= weeks(); w++) {
    const row = el('div', { class: 'month-row', role: 'row' }, el('a', { class: 'month-wk', href: '#/week/' + w }, `Week ${w}`));
    for (let i = 0; i < 7; i++) {
      const idx = (w - 1) * 7 + i;
      if (idx >= breakLen()) { row.append(el('span', { class: 'month-cell empty' })); continue; }
      const s = addDays(breakStart(), idx);
      const d = dayRec(s);
      const marks = goalsOn(s).sort((x, y) => (x.color ?? 0) - (y.color ?? 0)).map(g => {
        const v = (d.g || {})[g.id] || (s <= today ? 'none' : 'future');
        return el('span', { class: 'mark ' + v, style: `--g: var(--goal-${g.color ?? 0})` });
      });
      const label = `${fmt(s)}, day ${idx + 1}` + goalsOn(s).map(g => `. ${goalName(g)}: ${{ full: 'full', floor: 'floor', miss: 'missed', rest: 'planned rest' }[(d.g || {})[g.id]] || 'not logged'}`).join('');
      row.append(el('a', { class: 'month-cell' + (s === today ? ' today' : '') + (s > today ? ' future' : ''), href: '#/day/' + s, role: 'gridcell', 'aria-label': label, title: label },
        el('span', { class: 'month-date' }, String(idx + 1)),
        el('span', { class: 'month-day' }, fmt(s, { day: 'numeric', month: 'short' })),
        el('span', { class: 'marks' }, marks)));
    }
    grid.append(row);
  }
  page.append(legend, grid);

  page.append(section('Consistency', 'Out of days that counted (planned rest left out).',
    el('div', { class: 'consist' }, gs.map(g => {
      const st = goalStats(g, breakStart(), breakEnd());
      if (!st.days) return null;
      const pct = st.counted ? Math.round((st.hit / st.counted) * 100) : 0;
      return el('div', { class: 'consist-row', style: `--g: var(--goal-${g.color ?? 0})` },
        goalTag(g),
        el('div', { class: 'consist-bar', role: 'img', 'aria-label': `${pct}%` }, el('span', { style: `width:${pct}%` })),
        el('span', { class: 'consist-n' }, `${st.hit} of ${st.counted}`));
    }))));

  page.append(screenChart(), patternChart());
  return page;
}

function screenChart() {
  const days = [];
  for (let i = 0; i < breakLen(); i++) {
    const s = addDays(breakStart(), i);
    const d = dayRec(s);
    const v = d.screenH != null || d.screenM != null ? (d.screenH || 0) * 60 + (d.screenM || 0) : null;
    days.push({ s, i, v });
  }
  const vals = days.filter(d => d.v != null);
  if (!vals.length) return section('Screen time', null, el('p', { class: 'hint' }, 'Log screen time in the evening check-in and the chart appears here.'));
  const max = Math.max(60, ...vals.map(d => d.v));
  const top = Math.ceil(max / 60) * 60;
  const Wd = 700, Hd = 180, padL = 40, padB = 22, bw = (Wd - padL) / breakLen();
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${Wd} ${Hd}`);
  svg.setAttribute('class', 'chart');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Daily screen time across the break');
  const add = (tag, attrs, text) => { const n = document.createElementNS(svgNS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); if (text) n.textContent = text; svg.append(n); return n; };
  const y = v => (Hd - padB) - (v / top) * (Hd - padB - 8);
  for (let h = 0; h <= top; h += 60 * Math.max(1, Math.round(top / 60 / 4))) {
    add('line', { x1: padL, x2: Wd, y1: y(h), y2: y(h), class: 'grid-line' });
    add('text', { x: padL - 6, y: y(h) + 4, class: 'axis', 'text-anchor': 'end' }, `${h / 60}h`);
  }
  const tip = el('div', { class: 'chart-tip', hidden: true });
  for (const d of days) {
    if (d.i % 7 === 0) add('text', { x: padL + d.i * bw + 2, y: Hd - 6, class: 'axis' }, `Day ${d.i + 1}`);
    if (d.v == null) continue;
    const x = padL + d.i * bw + 1, w = Math.max(bw - 2, 2), top_ = y(d.v), hgt = Math.max((Hd - padB) - top_, 1);
    const r = Math.min(4, w / 2, hgt);
    add('path', { d: `M${x},${Hd - padB} V${top_ + r} Q${x},${top_} ${x + r},${top_} H${x + w - r} Q${x + w},${top_} ${x + w},${top_ + r} V${Hd - padB} Z`, class: 'bar' });
    const hit = add('rect', { x: padL + d.i * bw, y: 0, width: bw, height: Hd - padB, class: 'hit', tabindex: '0', 'aria-label': `Day ${d.i + 1}: ${minStr(d.v)}` });
    const show = () => { tip.hidden = false; tip.textContent = `Day ${d.i + 1}, ${fmt(d.s)}: ${minStr(d.v)}`; tip.style.left = `${((padL + d.i * bw + bw / 2) / Wd) * 100}%`; };
    hit.addEventListener('pointerenter', show); hit.addEventListener('focus', show);
    hit.addEventListener('pointerleave', () => { tip.hidden = true; }); hit.addEventListener('blur', () => { tip.hidden = true; });
  }
  const table = el('details', { class: 'table-view' }, el('summary', {}, 'Show as a table'),
    el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Day'), el('th', {}, 'Date'), el('th', {}, 'Screen time'))),
      el('tbody', {}, vals.map(d => el('tr', {}, el('td', {}, String(d.i + 1)), el('td', {}, fmt(d.s)), el('td', {}, minStr(d.v)))))));
  return section('Screen time', 'From your evening check-ins.', el('div', { class: 'chart-wrap' }, svg, tip), table);
}

function patternChart() {
  const tot = {};
  for (let i = 0; i < breakLen(); i++) for (const [k, v] of Object.entries(tagsOf(dayRec(addDays(breakStart(), i))))) tot[k] = (tot[k] || 0) + v;
  const rows = Object.entries(tot).filter(([k, v]) => v && STAMPS[k]).sort((a, b) => b[1] - a[1]);
  if (!rows.length) return section('Thought labels', null, el('p', { class: 'hint' }, 'Stamp thoughts in the morning dump and the totals appear here.'));
  const max = rows[0][1];
  return section('Thought labels', 'Every stamp from your morning dumps. The patterns that top this list are the ones worth a closer look.',
    el('div', { class: 'hbars' }, rows.map(([k, v]) => el('div', { class: 'hbar', title: `${STAMPS[k].label}: ${v}` },
      el('span', { class: 'hbar-label' }, STAMPS[k].label),
      el('span', { class: 'hbar-track' }, el('span', { class: 'hbar-fill', style: `width:${(v / max) * 100}%; --s: var(${STAMPS[k].color})` })),
      el('span', { class: 'hbar-n' }, String(v))))));
}

/* ═════════════════════════ method ═════════════════════════ */

const EVIDENCE = [
  ['Plans with a when and where', 'strong',
    'Deciding in advance exactly when and where you’ll act (“implementation intentions”) had a medium-to-large effect on reaching goals across 94 studies.',
    'Every goal has a when-and-where. Tomorrow’s three are planned the night before.',
    'Gollwitzer & Sheeran (2006), Advances in Experimental Social Psychology 38'],
  ['Recording progress', 'strong',
    'Monitoring progress improved goal attainment across 138 experiments, and more so when progress was written down or reported to someone.',
    'The evening check-in, the weekly numbers, and the report you send your partner.',
    'Harkin et al. (2016), Psychological Bulletin 142(2)'],
  ['Picture the obstacle, then plan for it', 'moderate',
    'Contrasting the goal with the real obstacle, then making an if-then plan (WOOP), had a small-to-medium effect in a meta-analysis.',
    'The “likely obstacle” field on each goal.',
    'Wang, Wang & Gai (2021), Frontiers in Psychology 12'],
  ['A missed day doesn’t reset you', 'moderate',
    'In a study of 96 people building a daily habit, it took a median of 66 days to become automatic (range 18–254), and missing a single day didn’t materially set it back.',
    'No streaks anywhere. Counts read “X of Y days”. Week 4 ends with a carry-over plan, because 28 days is short of 66.',
    'Lally et al. (2010), European Journal of Social Psychology 40(6)'],
  ['All-or-nothing collapse', 'moderate',
    'After a single lapse, people who read it as total failure are more likely to abandon the effort (the “abstinence violation effect” from relapse research).',
    'A miss asks “what got in the way?” and suggests a change instead of a verdict.',
    'Marlatt & Gordon (1985), Relapse Prevention'],
  ['Labelling thoughts', 'moderate',
    'Putting feelings into words dampened the brain’s threat response in the lab, and “defusion” exercises reduced how believable negative self-talk felt. Short-term effects; it’s a skill you practise.',
    'Morning dump stamps: Inner critic, Catastrophizing, Sunk cost and the rest, with monthly totals.',
    'Lieberman et al. (2007), Psychological Science 18(5); Masuda et al. (2004), Behaviour Research and Therapy 42(4)'],
  ['Zooming out', 'moderate',
    'People reason more wisely about a friend’s problem than their own, and talking to yourself by name instead of “I” reduced distress before stressful tasks.',
    'The Zoom out sheet: a friend, third person with your name, 10/10/10, and evidence.',
    'Grossmann & Kross (2014), Psychological Science 25(8); Kross et al. (2014), JPSP 106(2)'],
  ['Writing down unfinished goals', 'moderate',
    'Making a specific plan for an unfinished goal reduced intrusive thoughts about it. In a small sleep-lab study (57 people), writing tomorrow’s to-do list before bed helped people fall asleep faster than writing about what they had already done.',
    'The brain dump, and planning tomorrow in the evening check-in.',
    'Masicampo & Baumeister (2011), JPSP 101(4); Scullin et al. (2018), JEP: General 147(1)'],
  ['Friction beats willpower for scrolling', 'moderate',
    'In a large field experiment, a tool for setting app limits cut use by about 22%. Capping social media at 10 minutes per app per day for three weeks reduced loneliness and depression in 143 students. Deactivating Facebook for four weeks modestly improved well-being.',
    'Your systems checklist, the screen-time number each night, and the urge log.',
    'Allcott, Gentzkow & Song (2022), American Economic Review 112(7); Hunt et al. (2018), Journal of Social and Clinical Psychology 37(10); Allcott et al. (2020), AER 110(3)'],
  ['Real detachment', 'moderate',
    'Mentally switching off in free time is consistently linked with better recovery and well-being. The evidence is mostly correlational.',
    'The offline block.',
    'Sonnentag & Fritz (2015), Journal of Organizational Behavior 36(S1)'],
  ['Weeks as fresh starts', 'moderate',
    'People are more likely to take on goals right after temporal landmarks such as a new week or month.',
    'Decisions happen at the weekly review, at the start of each new week.',
    'Dai, Milkman & Riis (2014), Management Science 60(10)']
];

const CAVEATS = [
  ['“Do the hardest thing first”', 'There’s no solid evidence for this as a universal rule. The usual reason given, that willpower runs out over the day (“ego depletion”), failed a 23-lab replication. The notebook asks you to put the hard one in your best hours, which for most people means before the phone and the day’s inputs pile up.', 'Hagger et al. (2016), Perspectives on Psychological Science 11(4)'],
  ['SMART goals', 'A useful checklist, but the acronym itself was never tested as a package. For new or complex goals, a hard specific number can backfire, and a learning goal (“find which approach works”) can do better. The goal form allows both.', 'Swann et al. (2023), Health Psychology Review 17(2)'],
  ['Handwriting', 'The famous “the pen is mightier than the keyboard” note-taking result shrank in a direct replication. The notebook is handwritten because you prefer it, and a method you’ll actually use beats a better one you won’t. That’s the whole argument.', 'Morehead, Dunlosky & Rawson (2019), Educational Psychology Review 31'],
  ['A month is short', 'Most habits take longer than 28 days to run on autopilot. Treat the break as building a system and producing output, not as becoming a new person by January. That’s what the carry-over plan is for.', 'Lally et al. (2010)'],
  ['When structure isn’t enough', 'If low mood, chronic stress or burnout keep overriding the plan, that’s not a discipline problem. Working with a therapist (CBT or ACT, for example) is the evidence-based next step.', '']
];

function viewMethod() {
  return el('div', { class: 'page prose' },
    el('h1', { class: 'page-title' }, 'Why the notebook works this way'),
    el('p', { class: 'lede' }, 'Control here means separating noise from signal and building defaults that don’t depend on your mood. Each feature is tied to the evidence behind it, and to how strong that evidence is.'),
    el('h2', {}, 'The loop'),
    el('ol', { class: 'loop' },
      el('li', {}, el('strong', {}, 'Morning.'), ' Dump what’s looping for a minute. Filter it for a minute: true, useful, or habit? Stamp the patterns.'),
      el('li', {}, el('strong', {}, 'Today’s three.'), ' One to three actions, the hard one starred, each with a time. Ideally written the night before.'),
      el('li', {}, el('strong', {}, 'During the day.'), ' Log an urge when you catch one. Take one offline block.'),
      el('li', {}, el('strong', {}, 'Evening.'), ' For each goal: missed, floor, full, or planned rest. Say why a miss happened, then adjust. Plan tomorrow.'),
      el('li', {}, el('strong', {}, 'Every seventh day.'), ' Review the numbers, then keep, shrink, grow, change or drop each goal.')),
    el('h2', {}, 'The evidence'),
    el('div', { class: 'evidence' }, EVIDENCE.map(([t, strength, claim, use, cite]) => el('article', { class: 'ev' },
      el('h3', {}, t, ' ', el('span', { class: 'strength ' + strength }, strength === 'strong' ? 'Strong evidence' : 'Moderate evidence')),
      el('p', {}, claim),
      el('p', { class: 'ev-use' }, el('strong', {}, 'In the notebook: '), use),
      el('p', { class: 'cite' }, cite)))),
    el('h2', {}, 'Where the popular advice overreaches'),
    el('div', { class: 'evidence' }, CAVEATS.map(([t, body, cite]) => el('article', { class: 'ev caveat' },
      el('h3', {}, t), el('p', {}, body), cite && el('p', { class: 'cite' }, cite)))));
}

/* ═════════════════════════ settings ═════════════════════════ */

function viewSettings() {
  const st = settings();
  const lock = V.deviceLockName();
  const info = V.deviceInfo();
  const devMsg = el('p', { class: 'hint', role: 'status' });
  const syncText = el('p', { id: 'syncText', class: 'hint' }, S.syncKey ? (S.lastSync ? 'Synced at ' + new Date(S.lastSync).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'Sync is on.') : 'Sync is off on this device.');
  return el('div', { class: 'page narrow' },
    el('h1', { class: 'page-title' }, 'Settings'),
    section('The break', null,
      el('form', { class: 'form', onsubmit: e => {
        e.preventDefault();
        const f = e.target.elements;
        put('settings', { start: f.start.value, len: Math.min(Math.max(+f.len.value || 28, 7), 56), name: f.name.value.trim() });
        toast('Saved.');
      } },
        el('label', {}, el('span', {}, 'First day'), el('input', { name: 'start', type: 'date', value: st.start || todayIso() })),
        el('label', {}, el('span', {}, 'Number of days'), el('input', { name: 'len', type: 'number', min: '7', max: '56', value: String(st.len || 28) })),
        el('label', {}, el('span', {}, 'Your first name'), el('input', { name: 'name', type: 'text', value: st.name || '' })),
        el('button', { class: 'btn primary', type: 'submit' }, 'Save'))),
    section('Lock', 'The notebook is encrypted on this device and on the server. It locks itself when you leave it.',
      el('div', { class: 'row wrap gap' },
        info
          ? el('button', { class: 'btn', type: 'button', onclick: () => { V.forgetDevice(); route(); toast(`${lock} removed. Use the passphrase on this device.`); } }, `Stop using ${lock}`)
          : el('button', { class: 'btn primary', type: 'button', onclick: async () => {
            try {
              if (!(await V.deviceUnlockAvailable())) { devMsg.textContent = `This browser doesn’t offer ${lock} for websites.`; return; }
              const r = await V.enrollDevice();
              if (r === 'step2') { devMsg.textContent = 'One more check to finish.'; await V.enrollStep2(); }
              toast(`${lock} is set up.`); route();
            } catch (err) { devMsg.textContent = enrollError(err); }
          } }, `Unlock with ${lock}`),
        el('label', { class: 'inline' }, el('span', {}, 'Lock after'),
          el('select', { onchange: e => put('settings', { lockAfter: +e.target.value }) },
            [1, 5, 15, 60].map(m => el('option', { value: String(m), selected: (st.lockAfter || 5) === m ? true : null }, `${m} min away`)))),
        el('button', { class: 'btn', type: 'button', onclick: lockNow }, 'Lock now')),
      devMsg,
      el('p', { class: 'hint' }, 'Your passphrase still opens the notebook on any device. Keep it long, and don’t reuse it.')),
    section('Sync', 'Encrypted before it leaves this device. The server stores ciphertext and can’t read your notebook.',
      syncText,
      el('div', { class: 'row wrap gap' },
        S.syncKey
          ? [el('button', { class: 'btn', type: 'button', onclick: () => syncNow() }, 'Sync now'),
            el('button', { class: 'btn', type: 'button', onclick: () => { V.dropLocal('sync'); localStorage.setItem('break/sync-wanted', '0'); S.syncKey = null; setSync('off', 'Sync is off on this device.'); route(); } }, 'Turn off on this device'),
            el('button', { class: 'btn danger', type: 'button', onclick: async () => {
              if (!confirm('Delete the server copy? Your devices keep their own copies, and the next sync from any device uploads it again unless sync is off there.')) return;
              try { const r = await api('DELETE', 'op=all'); toast(`Deleted ${r.deleted} items from the server.`); } catch (err) { toast('Delete failed: ' + err.message); }
            } }, 'Delete server copy')]
          : el('p', { class: 'hint' }, syncPossible() ? 'To turn sync on, lock the notebook and unlock it with your passphrase.' : 'Sync needs the website, not a saved file.')),
      syncPossible() && !S.syncKey && el('button', { class: 'btn', type: 'button', onclick: () => { localStorage.setItem('break/sync-wanted', '1'); lockNow(); } }, 'Lock and turn sync on')),
    el('p', { class: 'hint' }, 'Why each part works the way it does: ', el('a', { href: '#/method' }, 'Method and evidence'), '.'),
    section('Input on this device', 'Keyboard mode turns every page into typing, for when the stylus isn’t with you. The switch is also in the top bar.',
      el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: keyboardMode(), onchange: e => setKeyboardMode(e.target.checked) }), el('span', {}, 'Keyboard mode'))),
    section('Pen', 'When a pen touches the page, fingers switch to scrolling so your palm doesn’t draw. The hand button in the toolbar switches it.',
      el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: tools.penOnly, onchange: e => setTool({ penOnly: e.target.checked }) }), el('span', {}, 'Pen only: fingers scroll'))),
    section('Backup', 'The file is encrypted, so it’s safe to keep anywhere. Opening it needs your passphrase.',
      el('div', { class: 'row wrap gap' },
        el('button', { class: 'btn', type: 'button', onclick: exportBackup }, 'Download a backup'),
        el('label', { class: 'btn' }, 'Merge a backup in', el('input', { type: 'file', accept: 'application/json,.json', class: 'visually-hidden', onchange: e => importBackup(e.target.files[0]) })))),
    section('This device', null,
      el('button', { class: 'btn danger', type: 'button', onclick: async () => {
        if (!confirm('Erase the notebook from this device? Anything not synced or backed up is lost.')) return;
        indexedDB.deleteDatabase('break-notebook');
        for (const k of Object.keys(localStorage)) if (k.startsWith('break/')) localStorage.removeItem(k);
        location.hash = ''; location.reload();
      } }, 'Erase from this device')));
}

async function exportBackup() {
  await flushInk(); await flushDoc();
  const inks = (await idbAll('ink')).map(({ id, h, s, m, x }) => ({ id, h, s, m, x }));
  const blob = new Blob([JSON.stringify({ app: 'break-notebook', v: 1, at: Date.now(), doc: S.enc, inks })], { type: 'application/json' });
  const a = el('a', { href: URL.createObjectURL(blob), download: `break-notebook-${todayIso()}.json` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function readBackup(file) {
  const data = JSON.parse(await file.text());
  if (!data || data.app !== 'break-notebook' || !data.doc || !Array.isArray(data.inks)) throw new Error('Not a Break Notebook backup.');
  return data;
}
async function importBackup(file) {
  if (!file) return;
  try {
    const data = await readBackup(file);
    if (data.doc.records.keys && S.enc.records.keys && data.doc.records.keys.wrap !== S.enc.records.keys.wrap) {
      throw new Error('That backup belongs to a different notebook.');
    }
    await absorbDoc(data.doc);
    S.docDirty = true;
    for (const ink of data.inks) {
      const cur = await loadEncInk(ink.id);
      const merged = mergeInk(cur, ink);
      const next = { id: ink.id, ...merged, sv: cur ? cur.sv || 0 : 0, dirty: (cur ? cur.dirty || 0 : 0) + 1 };
      encInk.set(ink.id, next);
      await idbPut('ink', next);
    }
    toast('Backup merged in.');
    queueSync(500);
    route();
  } catch (err) { toast('Couldn’t merge that file: ' + err.message); }
}
async function restoreBackup(file) {
  if (!file) return;
  try {
    const data = await readBackup(file);
    await idbPut('kv', data.doc, 'doc');
    for (const ink of data.inks) await idbPut('ink', { ...ink, sv: 0, dirty: 1 });
    location.reload();
  } catch (err) { toast('Couldn’t restore that file: ' + err.message); }
}

boot().catch(err => {
  console.error(err);
  renderGate(el('div', {}, el('h1', { class: 'gate-title' }, 'Something went wrong'), el('p', {}, String(err && err.message || err))));
});
