/* Connected apps: read-only signals that departments show next to your goals.
 *
 * Each source turns another of your apps into one small fact per day, so the
 * evening check-in and the weekly review can lean on what actually happened
 * instead of memory. Nothing here ever writes to those apps.
 *
 *  calorie  The calorie tracker on this same site (/). Read from its sync
 *           server when its sync key is known, merged with this device's own
 *           copy, using the tracker's own model: net = eaten − (maintenance +
 *           activity factor × activity); negative is a deficit.
 *  fgta     The FGTA tennis ladder. Its match results are public, read with
 *           the same publishable key the ladder site uses. You pick which
 *           player is you.
 *
 * To add a source: give it a label, fetchDays(opts, from, to) returning
 * { 'YYYY-MM-DD': signal }, and day / week formatters.
 */

const pad2 = n => String(n).padStart(2, '0');
const isoLocal = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const round = n => Math.round(n);

const memo = new Map();
function cached(key, ttlMs, fn) {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.p;
  const p = fn().catch(err => { memo.delete(key); throw err; });
  memo.set(key, { at: Date.now(), p });
  return p;
}
export function clearConnectorCache() { memo.clear(); }

/* ───────── calorie tracker ───────── */

const CAL_LOCAL = 'calorie-tracker/v1';
const CAL_KEY = 'calorie-tracker/sync-key';
const CAL_DEFAULTS = { maintenance: 2600, activityFactor: 0.75 };
const LIFT_KCAL = { legs: 250, upper: 175 };

/* The tracker's sync key, if this device has it. The app stores it in the
   encrypted notebook so your other devices can read the tracker too. */
export function localCalorieKey() {
  try { return localStorage.getItem(CAL_KEY) || null; } catch { return null; }
}

async function calorieState(syncKey) {
  let local = null;
  try { local = JSON.parse(localStorage.getItem(CAL_LOCAL) || 'null'); } catch { /* unreadable */ }
  let server = null;
  if (syncKey) {
    try {
      const r = await fetch('/api/sync', { headers: { 'x-sync-key': syncKey }, cache: 'no-store' });
      if (r.ok) server = (await r.json()).doc;
    } catch { /* offline: fall back to this device */ }
  }
  if (!local && !server) return null;
  const days = { ...((server && server.days) || {}) };
  for (const [k, d] of Object.entries((local && local.days) || {})) {
    const s = days[k];
    if (!s || (Number(d.u) || 0) >= (Number(s.u) || 0)) days[k] = d;
  }
  const settings = { ...CAL_DEFAULTS, ...((server && server.settings) || {}), ...((local && local.settings) || {}) };
  return { days, settings, from: server ? 'sync' : 'device' };
}

function calorieDay(d, settings) {
  if (!d) return { logged: false };
  const entries = Array.isArray(d.entries) ? d.entries : [];
  const eaten = entries.reduce((s, e) => s + (Number(e.calories) || 0) * (Number(e.qty) || 1), 0);
  const tracked = d.activity && Number.isFinite(d.activity.calories) ? Math.max(0, d.activity.calories) : 0;
  const active = tracked + (LIFT_KCAL[d.lift] || 0);
  const maint = Number(settings.maintenance) > 0 ? Number(settings.maintenance) : CAL_DEFAULTS.maintenance;
  const factor = Number.isFinite(Number(settings.activityFactor)) ? Number(settings.activityFactor) : CAL_DEFAULTS.activityFactor;
  const rec = !entries.length && d.recorded && Number.isFinite(d.recorded.net) ? d.recorded : null;
  const logged = entries.length > 0 || !!rec;
  const out = { logged };
  if (logged) out.net = round(rec ? rec.net : eaten - (maint + factor * active));
  if (d.weight && Number.isFinite(d.weight.kg)) out.kg = d.weight.kg;
  return out;
}

/* ───────── FGTA ───────── */

const SB_URL = 'https://fzmuixlxnhervxzrinbh.supabase.co';
const SB_KEY = 'sb_publishable_7G4BHKqWSxbWjOWP5NB5KA_f2V3E6jE';
const sb = path => fetch(`${SB_URL}/rest/v1/${path}`, { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY } })
  .then(r => (r.ok ? r.json() : Promise.reject(new Error(`ladder answered ${r.status}`))));

/* Same-person aliases set by the ladder's admin, so two spellings count as one. */
function fgtaAliases() {
  return cached('fgta:alias', 30 * 60e3, async () => {
    const rows = await sb('site_config?select=config&id=eq.1');
    const players = (rows[0] && rows[0].config && rows[0].config.v27 && rows[0].config.v27.players) || {};
    return n => (players[n] && players[n].aliasOf) || n;
  });
}

export function fgtaPlayers() {
  return cached('fgta:players', 30 * 60e3, async () => {
    const [rows, alias] = await Promise.all([sb('matches?select=p1,p2&status=in.(approved,pending)&limit=5000'), fgtaAliases()]);
    const names = new Set();
    for (const m of rows) { if (m.p1) names.add(alias(m.p1)); if (m.p2) names.add(alias(m.p2)); }
    return [...names].sort((a, b) => a.localeCompare(b));
  });
}

/* ───────── sources ───────── */

const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export const SOURCES = {
  none: { label: 'Not connected' },

  calorie: {
    label: 'Calorie tracker',
    async fetchDays(opts) {
      const st = await cached('cal:' + (opts.key || 'local'), 60e3, () => calorieState(opts.key));
      if (!st) throw new Error('No calorie log on this device yet. Open the calorie tracker here once, or turn on its sync.');
      const out = {};
      for (const [k, d] of Object.entries(st.days)) out[k] = calorieDay(d, st.settings);
      out._from = st.from;
      return out;
    },
    day(s) {
      if (!s || !s.logged) return 'not logged';
      const n = s.net;
      return n === 0 ? 'at maintenance' : `${Math.abs(n).toLocaleString()} kcal ${n < 0 ? 'deficit' : 'surplus'}`;
    },
    good: s => !!s && s.logged && s.net <= 0,
    logged: s => !!s && s.logged,
    week(list) {
      const logged = list.filter(s => s && s.logged);
      if (!logged.length) return 'Nothing logged';
      const def = logged.filter(s => s.net <= 0).length;
      const avg = logged.reduce((a, s) => a + s.net, 0) / logged.length;
      const kgs = list.filter(s => s && Number.isFinite(s.kg));
      return `Deficit on ${def} of ${plural(logged.length, 'logged day')}, ${Math.abs(round(avg)).toLocaleString()} kcal a day ${avg <= 0 ? 'under' : 'over'} on average` +
        (kgs.length ? `. Latest weight ${kgs[kgs.length - 1].kg} kg` : '');
    }
  },

  fgta: {
    label: 'FGTA tennis ladder',
    needs: 'player',
    async fetchDays(opts, from) {
      if (!opts.player) throw new Error('Pick which player is you.');
      const since = new Date(from + 'T00:00:00');
      since.setDate(since.getDate() - 1);
      const [rows, alias] = await cached('fgta:m:' + from, 5 * 60e3, () => Promise.all([
        sb(`matches?select=p1,p2,outcome,status,created_at&status=in.(approved,pending)&created_at=gte.${since.toISOString()}&order=created_at.asc&limit=5000`),
        fgtaAliases()
      ]));
      const out = {};
      for (const m of rows) {
        const p1 = alias(m.p1), p2 = alias(m.p2);
        if (p1 !== opts.player && p2 !== opts.player) continue;
        const k = isoLocal(new Date(m.created_at));
        const d = out[k] || (out[k] = { played: 0, won: 0 });
        d.played++;
        const o = Number(m.outcome);
        if ((p1 === opts.player && o === 1) || (p2 === opts.player && o === 0)) d.won++;
      }
      return out;
    },
    day: s => (s && s.played ? `${plural(s.played, 'match', 'matches')}, ${plural(s.won, 'win')}` : 'no matches'),
    good: s => !!s && s.played > 0,
    logged: s => !!s && s.played > 0,
    week(list) {
      const played = list.reduce((a, s) => a + ((s && s.played) || 0), 0);
      const won = list.reduce((a, s) => a + ((s && s.won) || 0), 0);
      return played ? `${plural(played, 'match', 'matches')}, ${plural(won, 'win')}` : 'No matches';
    }
  }
};

export async function readSource(dept, from, to, ctx = {}) {
  const src = SOURCES[dept.source];
  if (!src || !src.fetchDays) return null;
  const opts = { ...dept, key: dept.source === 'calorie' ? (localCalorieKey() || ctx.calorieKey || null) : undefined };
  const all = await src.fetchDays(opts, from, to);
  const out = {};
  for (const [k, v] of Object.entries(all)) if (k >= from && k <= to) out[k] = v;
  return out;
}
