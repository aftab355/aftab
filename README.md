# Calorie Tracker

Log meals, see whether you are in a deficit or surplus for the day and for the
week, and fold in your Samsung Health activity burn.

Static site, no build step. `index.html` + `styles.css` + `app.js`, plus one
Netlify Function for optional cross-device sync.

The same site also serves the **Break Notebook** at `/break/`: a separate,
encrypted, handwritten 28-day planner with its own sync function
(`/api/break`). See [break/README.md](break/README.md).

And **Snake charmer** at `/python/`: a playable three-day course in Python,
pandas and matplotlib. See [python/README.md](python/README.md).

## The calorie model

```
target  = 2550 kcal every day (editable in Settings)
left    = target − eaten
net     = eaten − (maintenance + 0.75 × activity)   (maintenance defaults to 2600)
```

The target is fixed: eat the same amount every day, whatever your activity.
Activity never changes it. The day's net deficit, including activity, is
shown in smaller type under the calories remaining, as context rather than
a number to eat back.

The Activity card has a **None / Legs / Upper** toggle for lifting days
(none by default). Leg day adds 250 kcal and upper body 175 kcal to that day's
activity, on top of the number in the box, so it gets the same 0.75 share as
the rest of activity. It is stored separately (`day.lift`), so a Samsung
import refreshing the box doesn't clear it.

The **Week** view tracks the same net. Only three quarters of activity
counts, to allow for wearables overestimating burn; the share is editable in
Settings. The dashed line on the chart is each day's allowance, so a bar
under its line is a deficit day. How close
you stayed to the daily target is shown under the average.
The weekly figures only count days you actually logged — otherwise every
not-yet-happened day in the current week would read as a full-target deficit
and the weekly number would be meaningless by Tuesday.

The **Month** view is a calendar of the same net, one ring per day: the ring
fills with eaten as a share of that day's allowance, green while under it and
red once over, with the day's net printed underneath. Above it are the
month's net (with a rough fat equivalent at 7700 kcal/kg — a rule of thumb,
not a prediction), deficit days out of logged days, and average net and
intake per logged day. Below it, tapping a day shows its breakdown, and a
running-balance line shows how the month's net built up. It follows the
Week rules: unlogged days count for nothing rather than as deficits, and
today stays out of the totals (and uncoloured) until it settles.

### Past days from notes

**Settings → Past days from notes** takes history kept elsewhere, pasted as
written: `June 3rd: 1390 calories burned (Deficit)`, `July 25: Maintenance`,
`August 9th - August 14th: assume 500 deficit` (a range; "assume" marks the
days as estimates). Positive numbers are deficits, negative surpluses. The
preview flags lines it skipped, dates that repeat (usually a month typo) and
dates out of order before anything is saved.

Only the net exists for these days, so they are stored as a recorded net,
not as food. They count toward net, deficit days and the running balance in
Week and Month; eaten, activity and allowance totals cover only days with
food logged, and the cards say how many that was. Logging food on an
imported day replaces its recorded net, and Today has a button to remove it.

## Weight

Type a weigh-in into the **Weight** box on Today (any day), or import your
Samsung Health weight history (below). Units are kg, lb, or stone and pounds
(Settings); in stone, type `13 4` for 13 st 4 lb. Weights are always stored
in kg, so switching unit never changes the data. A weigh-in does not make a
day count as logged: calorie totals ignore it.

The **Weight** tab shows, for 1 week / 30 days / 90 days / 1 year:

- **Latest** reading and **Deficits say**: the weight your logged deficits
  predict by the latest weigh-in, starting from the starting weight and date
  in Settings (113 kg on 26 Oct 2026 by default) at 7700 kcal/kg. The value
  for a morning counts the nets of the days before it. Unlogged days count
  as zero, so gaps make it read high rather than low.
- **Change** and **rate per week** from a straight line fitted through the
  readings. Needs at least
  three weigh-ins across a week (the 1-week view settles for four weigh-ins
  across four days, and labels its rate as rough: a week of readings is
  mostly water).
- A chart of the scale readings (solid line) against the deficits-say line
  (dashed), so you can see where the two drift apart.
- **Calories vs scale**: what your logged net predicted (at 7700 kcal/kg)
  against what the fitted line shows. A weigh-in on day D reflects eating up
  to the end of D−1, so the net counted runs from the first weigh-in's day to
  the day before the last one. Unlogged days are assumed to average the same
  as logged ones, and that assumption is the weak point: if they were your
  takeaway days, the prediction is too optimistic. It gives a verdict only
  when it has 21+ days, 80%+ of them logged and 8+ weigh-ins; otherwise it
  says why not. A persistent gap usually means food is under-logged, activity
  is overcounted, or maintenance is set wrong. It's a rough calibration, not
  a measurement.
- The weigh-ins, newest first; tap one to open that day, × to delete.

## Samsung Health

**Samsung Health has no public web API.** The current Samsung Health Data SDK is
Android-native and gated behind Samsung's partner approval — there is no OAuth
endpoint a website can call, so no hosted site can pull your activity calories
live. Anything claiming otherwise is describing Fitbit, Google Fit, or Health
Connect.

The supported route is the data export:

1. Samsung Health → **Settings** → **Personal data** → **Download personal data**
2. Unzip the archive
3. In this app: **Settings → Samsung Health import**, drop in a CSV

Files that work: `com.samsung.shealth.calories_burned.details.*.csv` (best),
`com.samsung.health.step_daily_trend.*.csv`, `com.samsung.shealth.exercise.*.csv`
for activity, and `com.samsung.health.weight.*.csv` for weight. The same drop
zone takes all of them and works out which kind it was given.

For weight there is also an automatic route: the Android app below. Without
it, export again and drop the new weight file in to bring in newer weigh-ins. Re-importing is safe: days already imported are
refreshed, a weight you typed in by hand is never overwritten, and unchanged
days are left untouched so they don't win a sync conflict against another
device. The import pulls from the sync server first, for the same reason.

Weight specifics: Samsung stores kg whatever unit its app shows. Timestamps are
UTC with the local offset in a `time_offset` column; the offset is applied
before picking the day, so a 00:30 weigh-in isn't filed under the previous
date. Several readings on one day (scale plus phone, or a re-weigh) collapse
to the latest. Readings outside 20–350 kg, or dated in the future, are
skipped and counted in the preview.

The parser sniffs rather than assumes, because Samsung moves columns between
app versions. It skips the metadata line those exports start with, matches the
date and active-calorie columns by name, and deliberately refuses `rest_`,
`bmr_` and `tef_` columns — that is baseline burn, not activity, and would inflate the
activity figure by roughly 1700 kcal.

Daily-summary files take the **highest** value per day, since a phone and a
watch each write their own row and summing them double-counts. Exercise files
**sum**, since those are one row per session. Either way you get an editable
preview before anything is saved, so a wrong guess costs you nothing.

You can also just type the number into the Activity field on any day.

## Automatic weight from the phone (Android app)

`android/` is a small Android app, **Weight Sync**, that reads weigh-ins from
Health Connect and posts them to this site's `/api/sync`. Samsung Health
writes weight into Health Connect when its sharing is on (Samsung Health →
Settings → Health Connect). The built, signed APK is
`android/calorie-weight-sync.apk`, linked from Settings on the site, so you
install it straight from your phone's browser.

- **Connect.** Enter the site address and the sync passphrase. The app
  derives the same key the website does (PBKDF2, same salt and rounds, unit
  tested against the browser's output) and keeps only the key. It refuses to
  connect unless the server already holds a log under that key, so a mistyped
  passphrase can't start a separate, empty log. It also refuses unless the
  server reports `merge: 1` (see Storage): the app uploads only the days it
  changed, and the old replace-on-write server would have taken that as the
  whole log.
- **Schedule.** Every 3 hours via WorkManager, and every time the app is
  opened. Background runs need Health Connect's "access data in the
  background" permission; without it the app syncs when opened. The first
  sync reads back a year (more than 30 days before the grant needs the
  "past data" permission), and later syncs read 45 days.
- **Rules.** It takes one reading per local day (the latest, from the
  record's own UTC offset). It never overwrites a weight typed on the website,
  and it keeps a ledger of what it sent, so deleting a weigh-in on the website
  sticks until that reading changes in Health Connect.
- **Reads only weight.** Nothing else is requested from Health Connect, and
  nothing goes anywhere but your site.

Build instructions are in `android/README.md`.

## Storage

Your log is written to `localStorage` immediately, so it survives refreshes,
closing the tab, and being offline. That copy lives in one browser.

**Settings → Sync across devices** adds a server copy, so the same log opens on
your phone and your laptop and survives clearing your browser data.

There are no accounts. You pick a passphrase; it is stretched on your device
with PBKDF2 (200k iterations, SHA-256) and only the derived 64-hex key is sent.
The server stores a document under that key and knows nothing else about you.

Consequences worth being clear about:

- **The passphrase cannot be reset.** Nobody holds a copy. Forget it and that
  server document is unreachable — keep an exported backup.
- The derived key *is* the credential. A weak passphrase is guessable by anyone
  who finds the endpoint, which is why 8 characters is the enforced floor and
  more is better.
- Merging is **per-day last-write-wins**, on the device *and on the server*:
  an upload is merged into what is stored, not written over it, and the
  merged result comes back so the uploader picks up other devices' changes.
  Two devices editing *different* days both keep their work; two devices
  editing *the same* day means the later write wins that day. Deletions use
  tombstones so they do not resurrect. Restoring a backup re-dates the
  restored days and empties the others, so a restore still replaces
  everything.
- **Weight has its own clock** (`wu`) and is merged separately from the
  day's food. The usual collision is a phone weigh-in in the morning and a
  meal logged on the laptop that afternoon, and with whole-day merging
  whichever came last would erase the other.
- Two uploads landing within the same few milliseconds can still race on the
  server (Netlify Blobs 8 has no conditional write). Merging on every later
  upload makes that a window nobody hits by hand.
- A failed upload is remembered across reloads and retried when you come back
  online, so an entry logged with no signal is not silently lost.

Local-only use is fully supported — leave sync off and nothing leaves the device.

## Deploying to Netlify

The repo is deploy-ready; `netlify.toml` publishes the root and registers the
function.

1. Netlify → **Add new site → Import an existing project** → GitHub → this repo
2. Build command: **empty**. Publish directory: **`.`**
3. Deploy

Sync needs nothing further — Netlify Blobs is provisioned automatically for
functions running on Netlify. No environment variables, no add-ons, no database.

There is no rate limiting on `/api/sync`. For a personal site that is fine; if
the URL ever gets shared around, put Netlify's rate limiting in front of it.

## Local development

```bash
npm install
npx netlify dev          # serves the site and the function together
```

Opening `index.html` from the filesystem works for everything except sync —
`crypto.subtle` requires a secure context, so use `localhost` or the deployed
site for that.
