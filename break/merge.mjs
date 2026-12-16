/* Merge rules for the break notebook, shared by the browser (./app.js) and
 * the sync function (../netlify/lib/break-sync.mjs), so both sides can never
 * disagree about what "merged" means.
 *
 * Two kinds of data:
 *
 *  - The document: small structured records (settings, goals, each day's
 *    check-in, each week's review). Each record carries `u`, the time it was
 *    last edited, and the newer record wins. Ties are broken by content so
 *    two devices that merge in opposite orders still end up identical.
 *
 *  - Ink: one record per drawing surface. Strokes and stamps are immutable
 *    and have random ids, so a merge is a union. Erasing adds the id to `x`
 *    (a tombstone) and a tombstone always wins. Drawing on the phone and the
 *    laptop on the same page while offline therefore keeps both sides' ink
 *    instead of one device overwriting the other. Undoing an erase re-adds
 *    the stroke under a new id, so tombstones never need to be lifted.
 */

export const INK_ID_RE = /^[a-z0-9][a-z0-9._-]{0,95}$/;

const num = v => (Number.isFinite(+v) ? +v : 0);
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);

function newer(a, b) {
  const ua = num(a.u), ub = num(b.u);
  if (ua !== ub) return ua > ub ? a : b;
  return JSON.stringify(a) >= JSON.stringify(b) ? a : b;
}

export function mergeDoc(a, b) {
  const ra = isObj(a) && isObj(a.records) ? a.records : {};
  const rb = isObj(b) && isObj(b.records) ? b.records : {};
  const records = {};
  for (const [k, v] of Object.entries(ra)) if (isObj(v)) records[k] = v;
  for (const [k, v] of Object.entries(rb)) {
    if (!isObj(v)) continue;
    records[k] = records[k] ? newer(records[k], v) : v;
  }
  return { v: 1, records };
}

export function mergeInk(a, b) {
  a = isObj(a) ? a : {};
  b = isObj(b) ? b : {};
  const x = {};
  for (const src of [a.x, b.x]) if (isObj(src)) for (const k of Object.keys(src)) x[k] = 1;
  const pick = (sa, sb) => {
    const out = {};
    for (const src of [sa, sb]) {
      if (!isObj(src)) continue;
      for (const [k, v] of Object.entries(src)) if (!x[k] && isObj(v)) out[k] = v;
    }
    return out;
  };
  return {
    h: Math.max(num(a.h), num(b.h)),
    s: pick(a.s, b.s),
    m: pick(a.m, b.m),
    x
  };
}

/* True when `b` holds nothing that `a` lacks: lets the client skip writes. */
export function inkCovers(a, b) {
  const m = mergeInk(a, b);
  return Object.keys(m.s).length === Object.keys((a && a.s) || {}).length &&
    Object.keys(m.m).length === Object.keys((a && a.m) || {}).length &&
    Object.keys(m.x).length === Object.keys((a && a.x) || {}).length &&
    m.h === num(a && a.h);
}
