/* Pen engine: drawing surfaces that work with a stylus, a finger or a mouse.
 *
 * Every surface has the same logical width (W). A device maps its own width
 * onto it, so a page written on the phone opens on the laptop with the same
 * layout, just larger. Heights are logical too, and grow as you write.
 *
 * Strokes are stored as a compact string: points are quantised to 1/4 of a
 * logical unit, delta-encoded and packed as zigzag varints in base64. A dense
 * handwritten page comes to tens of kilobytes, so syncing on mobile data is
 * fine.
 *
 * Palm rejection: the first time a pen touches any surface, "pen only" turns
 * on. From then on a finger or palm on a surface scrolls the page instead of
 * drawing. The toggle is in the toolbar for devices with no pen.
 *
 * Tablets: a Wacom on a Mac arrives as pointerType "pen" with pressure in
 * Chrome and Edge. Its side button (right-click by default) and an eraser
 * end both erase while held. Hovering moves are ignored; only contact draws.
 */

export const W = 1000;
const SIZES = [2.1, 3.3, 5.4];
const HL_W = 24;
const ERASE_R = 11;
const GROW_STEP = 320;

/* ───────────────── tools shared by every surface ───────────────── */

const PEN_ONLY_KEY = 'break/pen-only';
export const tools = {
  tool: 'pen',          // pen | hl | erase | stamp
  color: 0,             // index into the pen palette
  size: 1,
  stamp: null,
  penOnly: safeGet(PEN_ONLY_KEY) === '1'
};
const toolListeners = new Set();
export function onTools(fn) { toolListeners.add(fn); return () => toolListeners.delete(fn); }
export function setTool(patch) {
  Object.assign(tools, patch);
  if ('penOnly' in patch) safeSet(PEN_ONLY_KEY, tools.penOnly ? '1' : '0');
  toolListeners.forEach(f => f(patch));
}
function safeGet(k) { try { return localStorage.getItem(k); } catch { return null; } }
function safeSet(k, v) { try { localStorage.setItem(k, v); } catch { /* storage blocked */ } }

/* Stamp kinds are defined by the app: { kind: { label, color: '--css-var' } } */
let STAMPS = {};
export function registerStamps(map) { STAMPS = map; }

/* ───────────────── storage hooks (set by the app) ───────────────── */

const cache = new Map();          // id -> record (the same object every pad edits)
const loading = new Map();        // id -> Promise
let hooks = { load: async () => null, save: () => {}, change: () => {} };
export function configureInk(h) { hooks = { ...hooks, ...h }; }

export function getInk(id) {
  if (cache.has(id)) return Promise.resolve(cache.get(id));
  if (!loading.has(id)) {
    loading.set(id, hooks.load(id).then(rec => {
      const r = normalise(id, rec);
      if (!cache.has(id)) cache.set(id, r);
      loading.delete(id);
      return cache.get(id);
    }));
  }
  return loading.get(id);
}
export function peekInk(id) { return cache.get(id) || null; }

function normalise(id, rec) {
  return { id, h: 0, s: {}, m: {}, x: {}, ...(rec || {}) };
}

/* A merged copy arrived from another device: update in place so every pad
   and every pending undo still points at the same object. */
export function applyMergedInk(id, merged) {
  const rec = cache.get(id);
  if (!rec) return;
  rec.h = merged.h; rec.s = merged.s; rec.m = merged.m; rec.x = merged.x;
  for (const pad of padsById.get(id) || []) pad.layout();
}

/* ───────────────── codec ───────────────── */

const zz = n => (n >= 0 ? n * 2 : -n * 2 - 1);
const unzz = n => (n % 2 ? -(n + 1) / 2 : n / 2);

export function encodePoints(pts) {
  const out = [];
  let px = 0, py = 0, pp = 0;
  const push = v => {
    let n = zz(v);
    while (n >= 128) { out.push((n % 128) | 128); n = Math.floor(n / 128); }
    out.push(n);
  };
  for (const [x, y, p] of pts) {
    const X = Math.round(x * 4), Y = Math.round(y * 4), P = Math.round(p * 63);
    push(X - px); push(Y - py); push(P - pp);
    px = X; py = Y; pp = P;
  }
  let s = '';
  for (let i = 0; i < out.length; i += 4096) s += String.fromCharCode.apply(null, out.slice(i, i + 4096));
  return btoa(s);
}

export function decodePoints(str) {
  let bin;
  try { bin = atob(str || ''); } catch { return []; }
  const pts = [];
  let i = 0, px = 0, py = 0, pp = 0;
  const read = () => {
    let n = 0, mul = 1, b;
    do { b = bin.charCodeAt(i++); n += (b & 127) * mul; mul *= 128; } while (b & 128 && i < bin.length);
    return unzz(n);
  };
  while (i < bin.length) {
    px += read(); py += read(); pp += read();
    pts.push([px / 4, py / 4, pp / 63]);
  }
  return pts;
}

const geomCache = new WeakMap();   // stroke object -> { pts, box }
function geom(st) {
  let g = geomCache.get(st);
  if (!g) {
    const pts = decodePoints(st.p);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of pts) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    const pad = (st.t ? HL_W : st.w * 1.4) / 2;
    g = { pts, box: [x0 - pad, y0 - pad, x1 + pad, y1 + pad] };
    geomCache.set(st, g);
  }
  return g;
}

/* ───────────────── palette ───────────────── */

let pal = null;
function palette() {
  if (pal) return pal;
  const cs = getComputedStyle(document.documentElement);
  const v = n => cs.getPropertyValue(n).trim() || '#000';
  pal = {
    pens: [v('--pen-0'), v('--pen-1'), v('--pen-2'), v('--pen-3')],
    hl: v('--pen-hl'),
    hlAlpha: parseFloat(v('--pen-hl-alpha')) || 0.4,
    grid: v('--grid'),
    sheet: v('--sheet'),
    font: v('--font-ui') || 'system-ui, sans-serif',
    stamp: k => v((STAMPS[k] && STAMPS[k].color) || '--ink-2')
  };
  return pal;
}
export function refreshPalette() {
  pal = null;
  for (const set of padsById.values()) for (const pad of set) pad.redraw();
}
if (typeof matchMedia === 'function') {
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', refreshPalette);
}

/* ───────────────── rendering ───────────────── */

const widthAt = (w, p) => w * (0.35 + 1.05 * p);

function drawStroke(ctx, st, k, P) {
  const { pts } = geom(st);
  if (!pts.length) return;
  if (st.t === 1) {
    ctx.save();
    ctx.globalAlpha = P.hlAlpha;
    ctx.strokeStyle = P.hl;
    ctx.lineWidth = HL_W * k;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0] * k, pts[0][1] * k);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * k, pts[i][1] * k);
    if (pts.length === 1) ctx.lineTo(pts[0][0] * k + 0.1, pts[0][1] * k);
    ctx.stroke();
    ctx.restore();
    return;
  }
  const color = P.pens[st.c] || P.pens[0];
  ctx.strokeStyle = color; ctx.fillStyle = color;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (pts.length === 1) {
    const [x, y, p] = pts[0];
    ctx.beginPath();
    ctx.arc(x * k, y * k, Math.max(widthAt(st.w, p) * k / 2, 0.6), 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  let sx = pts[0][0], sy = pts[0][1], sp = pts[0][2];
  const n = pts.length;
  for (let i = 1; i < n; i++) {
    const [cx, cy, cp] = pts[i];
    const last = i === n - 1;
    const ex = last ? cx : (cx + pts[i + 1][0]) / 2;
    const ey = last ? cy : (cy + pts[i + 1][1]) / 2;
    ctx.lineWidth = Math.max(widthAt(st.w, (sp + cp) / 2) * k, 0.7);
    ctx.beginPath();
    ctx.moveTo(sx * k, sy * k);
    if (last) ctx.lineTo(ex * k, ey * k); else ctx.quadraticCurveTo(cx * k, cy * k, ex * k, ey * k);
    ctx.stroke();
    sx = ex; sy = ey; sp = cp;
  }
}

const STAMP_FS = 17;   // logical px
function stampBox(ctx, mark, k) {
  const def = STAMPS[mark.k] || { label: mark.k };
  ctx.font = `600 ${STAMP_FS * k}px ${palette().font}`;
  const tw = ctx.measureText(def.label).width / k;
  return { x: mark.x, y: mark.y - 14, w: tw + 20, h: 28, label: def.label };
}
function drawMark(ctx, mark, k, P) {
  const b = stampBox(ctx, mark, k);
  const color = P.stamp(mark.k);
  const r = 14 * k;
  ctx.save();
  ctx.fillStyle = P.sheet;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6 * k;
  ctx.beginPath();
  ctx.roundRect(b.x * k, b.y * k, b.w * k, b.h * k, r);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.fillText(b.label, (b.x + 10) * k, (b.y + b.h / 2 + 1) * k);
  ctx.restore();
}

function drawPaper(ctx, kind, wCss, hCss, k, P) {
  if (kind === 'plain') return;
  ctx.save();
  ctx.fillStyle = P.grid; ctx.strokeStyle = P.grid;
  if (kind === 'lines') {
    ctx.lineWidth = 1;
    const step = 56 * k;
    for (let y = step; y < hCss - 4; y += step) {
      ctx.beginPath(); ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(wCss, Math.round(y) + 0.5); ctx.stroke();
    }
  } else {
    const step = 40 * k, r = Math.max(1, 1.5 * k);
    for (let y = step; y < hCss; y += step) {
      for (let x = step / 2; x < wCss; x += step) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
    }
  }
  ctx.restore();
}

/* A small picture of a surface's ink, cropped to what was written. */
export function renderThumb(canvas, rec, cssH, maxCssW = 240) {
  const strokes = Object.values((rec && rec.s) || {}).filter(s => s.t !== 1);
  if (!strokes.length) return false;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const st of strokes) {
    const [a, b, c, d] = geom(st).box;
    if (a < x0) x0 = a; if (b < y0) y0 = b; if (c > x1) x1 = c; if (d > y1) y1 = d;
  }
  const bw = Math.max(x1 - x0, 1), bh = Math.max(y1 - y0, 1);
  let k = cssH / bh;
  if (bw * k > maxCssW) k = maxCssW / bw;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const wCss = Math.ceil(bw * k), hCss = Math.ceil(bh * k);
  canvas.style.width = wCss + 'px'; canvas.style.height = hCss + 'px';
  canvas.width = Math.ceil(wCss * dpr); canvas.height = Math.ceil(hCss * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, -x0 * k * dpr, -y0 * k * dpr);
  const P = palette();
  for (const st of strokes) drawStroke(ctx, { ...st, w: st.w * Math.max(1, 0.5 / k) }, k, P);
  return true;
}

export function hasInk(rec) {
  return !!rec && (Object.keys(rec.s || {}).length > 0 || Object.keys(rec.m || {}).length > 0);
}

/* ───────────────── undo / redo across surfaces ───────────────── */

const undoStack = [];
const redoStack = [];
const histListeners = new Set();
export function onHistory(fn) { histListeners.add(fn); }
const histChanged = () => histListeners.forEach(f => f(undoStack.length, redoStack.length));
function pushOp(op) {
  undoStack.push(op);
  if (undoStack.length > 300) undoStack.shift();
  redoStack.length = 0;
  histChanged();
}
/* An op is {pad, type:'add'|'del', items:[{bag:'s'|'m', id, data}]}. Applying
   the inverse flips its type, so undo and redo are the same move. */
function invert(op) {
  if (op.type === 'add') {
    op.pad.removeIds(op.items.map(i => i.id));
    op.type = 'del';
  } else {
    for (const it of op.items) it.id = op.pad.addItem(it.bag, it.data);
    op.type = 'add';
  }
  op.pad.layoutOrRedraw();
  op.pad.changed();
}
export function undo() { const op = undoStack.pop(); if (op) { invert(op); redoStack.push(op); histChanged(); } }
export function redo() { const op = redoStack.pop(); if (op) { invert(op); undoStack.push(op); histChanged(); } }
export function clearHistory() { undoStack.length = 0; redoStack.length = 0; histChanged(); }

/* ───────────────── the surface ───────────────── */

const padsById = new Map();
const rid = () => Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 7);

function scrollParent(el) {
  for (let n = el.parentElement; n; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight) return n;
  }
  return document.scrollingElement || document.documentElement;
}

export class InkPad {
  /* opts: id, h (logical min height), paper ('dots'|'lines'|'plain'),
     grow (show "more room" and extend while writing), label (aria) */
  constructor(opts) {
    this.id = opts.id;
    this.minH = opts.h || 400;
    this.paper = opts.paper || 'dots';
    this.grow = opts.grow !== false;
    this.rec = normalise(this.id, { h: this.minH });
    this.k = 0;

    this.el = document.createElement('div');
    this.el.className = 'inkpad is-loading';
    this.el.setAttribute('role', 'img');
    this.el.setAttribute('aria-label', opts.label || 'Drawing area');
    this.sheet = document.createElement('div');
    this.sheet.className = 'inkpad-sheet';
    this.base = document.createElement('canvas');
    this.live = document.createElement('canvas');
    this.live.className = 'inkpad-live';
    this.sheet.append(this.base, this.live);
    this.el.append(this.sheet);
    if (this.grow) {
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'inkpad-more';
      more.textContent = 'More room';
      more.onclick = () => this.extend(GROW_STEP);
      this.el.append(more);
    }

    this.ptr = null;
    this.live.addEventListener('pointerdown', e => this.down(e));
    this.live.addEventListener('pointermove', e => this.move(e));
    this.live.addEventListener('pointerup', e => this.up(e));
    this.live.addEventListener('pointercancel', e => this.up(e, true));
    this.live.addEventListener('contextmenu', e => e.preventDefault());

    this.ro = new ResizeObserver(() => this.layout());
    this.ro.observe(this.el);

    if (!padsById.has(this.id)) padsById.set(this.id, new Set());
    padsById.get(this.id).add(this);

    getInk(this.id).then(rec => {
      this.rec = rec;
      if (rec.h < this.minH) rec.h = this.minH;
      this.el.classList.remove('is-loading');
      this.layout();
    });
  }

  destroy() {
    this.ro.disconnect();
    const set = padsById.get(this.id);
    if (set) { set.delete(this); if (!set.size) padsById.delete(this.id); }
  }

  layout() {
    const wCss = this.sheet.clientWidth;
    if (!wCss) return;
    this.k = wCss / W;
    const hCss = Math.round(this.rec.h * this.k);
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    this.sheet.style.height = hCss + 'px';
    for (const c of [this.base, this.live]) {
      c.style.width = wCss + 'px';
      c.style.height = hCss + 'px';
      c.width = Math.round(wCss * dpr);
      c.height = Math.round(hCss * dpr);
    }
    this.dpr = dpr; this.wCss = wCss; this.hCss = hCss;
    this.redraw();
    if (this.cur) this.drawLive();
  }
  layoutOrRedraw() {
    if (Math.round(this.rec.h * this.k) !== this.hCss) this.layout(); else this.redraw();
  }

  redraw() {
    if (!this.k) return;
    const ctx = this.base.getContext('2d');
    const P = palette();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.wCss, this.hCss);
    drawPaper(ctx, this.paper, this.wCss, this.hCss, this.k, P);
    const strokes = Object.values(this.rec.s);
    for (const st of strokes) if (st.t === 1) drawStroke(ctx, st, this.k, P);
    for (const st of strokes) if (st.t !== 1) drawStroke(ctx, st, this.k, P);
    for (const mk of Object.values(this.rec.m)) drawMark(ctx, mk, this.k, P);
  }

  drawLive() {
    const ctx = this.live.getContext('2d');
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.wCss, this.hCss);
    if (!this.cur) return;
    geomCache.set(this.cur.st, { pts: this.cur.pts, box: [0, 0, 0, 0] });
    drawStroke(ctx, this.cur.st, this.k, palette());
  }

  point(e) {
    const r = this.live.getBoundingClientRect();
    const x = (e.clientX - r.left) / this.k, y = (e.clientY - r.top) / this.k;
    let p = 0.5;
    if (e.pointerType === 'pen') p = Math.max(Math.min(e.pressure || 0, 1), 0.06);
    // Some browsers report a tablet pen (a Wacom in Safari, say) as a mouse
    // but still pass its real pressure; a plain mouse always reports 0.5.
    else if (e.pointerType === 'mouse' && e.pressure > 0 && e.pressure !== 0.5) p = Math.min(e.pressure, 1);
    return [x, y, p];
  }

  down(e) {
    if (this.ptr !== null) return;
    if (e.pointerType === 'pen' && !tools.penOnly) setTool({ penOnly: true, penJustSeen: true });
    if (e.pointerType === 'touch' && tools.penOnly) {
      this.ptr = e.pointerId;
      this.mode = 'scroll';
      this.scrollY = e.clientY;
      this.scroller = scrollParent(this.el);
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    e.preventDefault();
    this.ptr = e.pointerId;
    try { this.live.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
    const pt = this.point(e);
    // Erase with the pen's eraser end (buttons 32), its side button (a Wacom's
    // default is right-click, buttons 2), or a right-drag with a mouse.
    const altEraser = (e.pointerType === 'pen' && (e.buttons & 32 || e.buttons & 2)) ||
      (e.pointerType === 'mouse' && e.button === 2);
    if (tools.tool === 'erase' || altEraser) {
      this.mode = 'erase';
      this.erased = [];
      this.eraseAt(pt[0], pt[1]);
      return;
    }
    if (tools.tool === 'stamp' && tools.stamp) {
      this.mode = 'stamp';
      this.stampStart = pt;
      return;
    }
    this.mode = 'draw';
    const hl = tools.tool === 'hl';
    this.cur = {
      st: { c: tools.color, w: SIZES[tools.size] || SIZES[1], t: hl ? 1 : 0 },
      pts: [pt],
      raw: pt,
      smooth: e.pointerType === 'pen' ? 0.22 : 0.42
    };
    this.drawLive();
  }

  move(e) {
    if (e.pointerId !== this.ptr) return;
    if (this.mode === 'scroll') {
      const dy = this.scrollY - e.clientY;
      this.scrollY = e.clientY;
      this.scroller.scrollBy(0, dy);
      return;
    }
    e.preventDefault();
    const evs = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
    const list = evs.length ? evs : [e];
    if (this.mode === 'erase') {
      for (const ev of list) { const [x, y] = this.point(ev); this.eraseAt(x, y); }
      return;
    }
    if (this.mode !== 'draw') return;
    const c = this.cur;
    for (const ev of list) {
      const [x, y, p] = this.point(ev);
      const [lx, ly] = c.raw;
      if (Math.hypot(x - lx, y - ly) < 0.9) continue;
      c.raw = [x, y, p];
      const last = c.pts[c.pts.length - 1];
      const s = c.smooth;
      c.pts.push([last[0] + (x - last[0]) * (1 - s), last[1] + (y - last[1]) * (1 - s), last[2] + (p - last[2]) * 0.5]);
    }
    if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.drawLive(); });
  }

  up(e, cancelled) {
    if (e.pointerId !== this.ptr) return;
    this.ptr = null;
    const mode = this.mode;
    this.mode = null;
    if (mode === 'scroll') return;
    if (mode === 'erase') {
      if (this.erased.length) pushOp({ pad: this, type: 'del', items: this.erased });
      this.erased = [];
      return;
    }
    if (mode === 'stamp') {
      const pt = this.point(e);
      const [sx, sy] = this.stampStart;
      if (!cancelled && Math.hypot(pt[0] - sx, pt[1] - sy) < 24) {
        const data = { k: tools.stamp, x: Math.round(Math.min(sx, W - 60)), y: Math.round(sy) };
        const id = this.addItem('m', data);
        pushOp({ pad: this, type: 'add', items: [{ bag: 'm', id, data }] });
        this.redraw();
        this.changed();
      }
      return;
    }
    if (mode !== 'draw' || !this.cur) return;
    const c = this.cur;
    this.cur = null;
    if (c.raw !== c.pts[c.pts.length - 1]) c.pts.push(c.raw);
    const data = { ...c.st, p: encodePoints(c.pts) };
    const id = this.addItem('s', data);
    pushOp({ pad: this, type: 'add', items: [{ bag: 's', id, data }] });
    this.drawLive();
    const maxY = Math.max(...c.pts.map(q => q[1]));
    if (this.grow && maxY > this.rec.h - 90) this.rec.h += GROW_STEP;
    this.layoutOrRedraw();
    this.changed();
  }

  eraseAt(x, y) {
    let hit = false;
    for (const [id, st] of Object.entries(this.rec.s)) {
      const { pts, box } = geom(st);
      const r = ERASE_R + (st.t === 1 ? HL_W / 2 : st.w);
      if (x < box[0] - r || x > box[2] + r || y < box[1] - r || y > box[3] + r) continue;
      if (nearPolyline(pts, x, y, r)) {
        this.erased.push({ bag: 's', id, data: st });
        delete this.rec.s[id];
        this.rec.x[id] = 1;
        hit = true;
      }
    }
    const ctx = this.base.getContext('2d');
    for (const [id, mk] of Object.entries(this.rec.m)) {
      const b = stampBox(ctx, mk, this.k);
      if (x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6) {
        this.erased.push({ bag: 'm', id, data: mk });
        delete this.rec.m[id];
        this.rec.x[id] = 1;
        hit = true;
      }
    }
    if (hit) { this.redraw(); this.changed(); }
  }

  addItem(bag, data) {
    const id = rid();
    this.rec[bag][id] = data;
    return id;
  }
  removeIds(ids) {
    for (const id of ids) { delete this.rec.s[id]; delete this.rec.m[id]; this.rec.x[id] = 1; }
  }
  extend(by) {
    this.rec.h += by;
    this.layout();
    this.changed();
  }
  clearAll() {
    const items = [
      ...Object.entries(this.rec.s).map(([id, data]) => ({ bag: 's', id, data })),
      ...Object.entries(this.rec.m).map(([id, data]) => ({ bag: 'm', id, data }))
    ];
    if (!items.length) return;
    this.removeIds(items.map(i => i.id));
    pushOp({ pad: this, type: 'del', items });
    this.redraw();
    this.changed();
  }
  changed() {
    hooks.save(this.rec);
    hooks.change(this.rec);
    for (const pad of padsById.get(this.id) || []) if (pad !== this) pad.layoutOrRedraw();
  }
}

function nearPolyline(pts, x, y, r) {
  const r2 = r * r;
  if (pts.length === 1) return (pts[0][0] - x) ** 2 + (pts[0][1] - y) ** 2 <= r2;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 ? ((x - ax) * dx + (y - ay) * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const qx = ax + t * dx - x, qy = ay + t * dy - y;
    if (qx * qx + qy * qy <= r2) return true;
  }
  return false;
}
