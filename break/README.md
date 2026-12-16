# Break Notebook

A 28-day handwritten notebook for a winter break: up to three goals, a short
daily loop, and a review every seventh day. Written with a pen (a Wacom on the
Mac, the stylus or a finger on the phone), encrypted, and synced between
devices. It lives at `/break/` on the same Netlify site as the calorie
tracker, with no build step, like the rest of the repo.

## The daily loop

| When | What you do | Why it's there |
|---|---|---|
| Morning | **Clear your head**: one minute dumping what's looping, one minute filtering it. Stamp each thought: *Act on it / Park it / Noise*, and the pattern (*Inner critic, Catastrophizing, Sunk cost…*). | Labelling a thought loosens its grip; the stamps are counted, so you see which patterns recur. |
| Morning | **Today's three**: at most three actions, each tied to a goal, with a time; star the hard one to do first. | Plans with a when and where are among the best-supported findings in goal research. |
| Day | **I caught an urge** (opens a 90-second ride-it-out timer) and **offline block**. | Catching the urge is the win; detachment is scheduled, not hoped for. |
| Evening | For each goal: *Missed / Floor / Full / Planned rest*. A miss asks what got in the way and suggests an adjustment. Screen time from the phone's own report, mood, energy, one line on the day. **Plan tomorrow.** | Recording progress improves follow-through; a miss is data, not a verdict; planning before bed separates deciding from doing. |
| Every 7th day | **Weekly review**: the numbers (as "X of Y days", never streaks), what worked, what got in the way, then keep / shrink / grow / change / drop each goal, with a sunk-cost check. Recheck the environment checklist. Send a report to your accountability partner. Week 4 adds a carry-over plan for term. | Goals change at reviews, not on bad days. |

## Departments: the macro view

Each part of your life is a department (Health, Tennis, Writing, Study…).
Goals belong to one. The **Departments** page shows one line per department:
its goals' consistency this week, a strip of the whole break, and, when a
department is connected to one of your apps, what that app recorded. At the
top, **Needs attention** lists only what's off track: a goal under half its
floor this week, two or more days without a check-in, a connected app gone
quiet. Everything else stays out of the way.

Connected apps are read-only, and they also feed the evening check-in (an
evidence line under each goal) and the weekly review and report.

| Source | What it reads | Notes |
|---|---|---|
| Calorie tracker (this site, `/`) | Each day's net from the tracker's own model (eaten − maintenance − activity share), deficit or surplus, and weigh-ins. | Reads the tracker's sync server when its sync key is known, merged with this device's own log. The key is kept inside the encrypted notebook, so a phone that has never opened the tracker can still read it. |
| FGTA tennis ladder | Matches you played and won, by day. You pick which player is you. | Public results, read with the ladder's publishable key. The ladder is in its offseason until March, so expect it to be quiet unless matches get logged. |

Adding a source means one entry in `connectors.js`: a `fetchDays` that
returns `{ "YYYY-MM-DD": signal }`, plus day and week wording. The
script-writing app isn't connected yet; until it is, a Writing department
runs on your goal check-ins.

Goals are capped at three. Each one has: the real problem it solves, what will
be measurably true on the last day, the daily input, the bad-day floor (10
minutes or less), when and where, and the likely obstacle with an if-then
plan. Pausing or dropping mid-week asks whether the facts changed or it just
got hard. The **Method** page in the app lists the evidence behind each
feature, how strong it is, and where popular advice overreaches.

## Pen

- **Wacom on a Mac**: use **Chrome or Edge**, which report the pen's pressure.
  Safari works too, but may draw at a fixed width. Hold the pen's side button
  (right-click by default) to erase, or use the eraser end if your pen has
  one. The writing areas scale with the window, so `Cmd +` makes them bigger
  if the tablet's mapping feels cramped.
- **Phone or tablet**: the first time a stylus touches a page, *pen only* turns
  on: the pen writes and fingers scroll, so your palm doesn't draw. The hand
  button in the toolbar switches it. Without a stylus, fingers write, and the
  strip on the right of each writing area scrolls.
- **No stylus to hand?** Tap **Use keyboard** in the top bar (or Settings → Input). Every page becomes typing on that device, thought labels are counted with a tap, and **Write by hand** brings a pen area back. In pen mode, each area still has **Type instead**.
- Undo and redo: toolbar, or `Cmd/Ctrl+Z` and `Cmd/Ctrl+Shift+Z`.

## Lock and encryption

- One **passphrase** encrypts the notebook and links your devices. Nobody can
  reset it.
- Day to day, each device unlocks with its own lock: **Touch ID or your Mac
  password** on a Mac, fingerprint or screen lock on Android, Windows Hello on
  Windows. This uses a passkey with the WebAuthn PRF extension. If a browser
  doesn't support that yet, the app says so and you use the passphrase there.
- The notebook locks itself after 5 minutes away (1, 5, 15 or 60 in
  Settings), and from the lock button.

How it works: a random 256-bit key encrypts every record, stroke and stamp
separately (AES-GCM). That key is stored wrapped twice: with a key stretched
from the passphrase (PBKDF2, 600,000 rounds), which syncs so any device that
knows the passphrase can open the notebook, and with a secret released by the
device lock, which never leaves the device. The sync address is derived from
the passphrase with a different salt, so the server never holds anything
that decrypts the notebook.

What the server can see: which days and pages exist, when they changed, and
how many strokes each has. Not what any of them say. What this doesn't
protect against: someone who knows your passphrase, or malware on an unlocked
device.

## Sync

`/api/break` (`../netlify/functions/break.mts`, logic in
`../netlify/lib/break-sync.mjs`) stores the encrypted notebook in Netlify
Blobs under a separate store from the calorie tracker's. Merging happens on
encrypted data:

- Records (settings, goals, each day's check-in, each week's review): the
  newer edit wins, per record.
- Handwriting: each page is a set of strokes with random ids, so merging is a
  union. Writing on the same page on the phone and the laptop while offline
  keeps both. Erasing leaves a tombstone, which wins.

The rules are in `merge.mjs`, shared by the browser and the server.

## Install it like an app

- **Mac, Chrome or Edge**: open `https://<your site>/break/`, then use the
  install icon in the address bar (or menu → *Cast, save and share → Install
  page as app*). **Safari**: File → *Add to Dock*.
- **Android, Chrome**: menu → *Add to Home screen* → *Install*.

## Develop

```bash
node break/dev-server.mjs
```

Open http://localhost:8787/break/. It serves the repo and answers
`/api/break` (and the calorie tracker's `/api/sync`) from memory, so sync and
the calorie connection work between browsers on this machine until the
server stops. `localhost` counts as a secure page, so encryption and
device unlock work.

```bash
node --test break/test/*.test.mjs
```

Bump `CACHE` in `sw.js` when you change the app's files.
