# Beast Mode

Goals, turned into a weekly plan you check off: **a goal → its habits (the weekly blocks that move it) → today → progress**. English and Arabic, one tap to switch.

- **Today**: the week as seven dials, what is on now with one big **Done**, then the day in order. Every goal and block is an emoji on a tile in its goal's colour, so the screen is read at a glance. A block with tasks counts as part done (1/2) until every task is ticked; from its sheet it can be pushed an hour or to tomorrow.
- **The +**: a habit (weekly), an event (once), a goal, or a number to log, from anywhere.
- **Goals**: a goal is a name and an icon, and a number to reach if it has one. Saving a new goal goes straight on to its first habit: which days, what time. A goal's page shows where it stands, its habits with this week's seven squares, and, only when used, its levels (each with "done when" boxes and tasks that land inside its habits) and its extra numbers (waist, body fat…). Colour, deadline and the reason are under **More**.
- **Calendar**: time blocks as in any calendar app (tap an hour, drag, resize, weekly repeat).
- **Progress**: one period for the whole page (4 weeks, 12 weeks, 6 months). A chart of weekly consistency, then one card per goal: its habits week by week, and its number against its target or its levels. Every chart has its axes, shows the value on hover or tap, and the same numbers are in the table under it.
- **Settings**: language, calendar hours, your rules, backup.
- A first run starts from three steps (pick a goal, plan your week, check it off) and four ready-made goals.

Dark theme, left-to-right or right-to-left with the language. Installable on a phone (PWA) and works offline.

### Why it is built this way

- The app is centred on what you do each week, not on the outcome: in a 2022 meta-analysis of goal setting, process goals had by far the largest effect on performance (d = 1.36, against 0.44 for performance goals and 0.09 for outcome goals) — Williamson et al., *Int. Rev. Sport Exerc. Psychol.*
- Saving a new goal goes straight on to "When will you do it?": deciding the when and where in advance had a medium-to-large effect on reaching goals across 94 tests (d = .65) — Gollwitzer & Sheeran, 2006.
- Checking off and logging are one tap, and both the doing (habits) and the result (numbers) are tracked: monitoring progress raises the odds of reaching a goal, more so when it is recorded — Harkin et al., *Psychological Bulletin*, 2016.
- A missed day is never shown as a broken streak; weeks are shown as a share done. Missing one opportunity did not materially affect habit formation (Lally et al., 2010), and pointing at a broken streak makes people less likely to carry on (Silverman & Barasch, *J. Consumer Research*, 2023).
- Few words, icons and numbers first; rarely used fields are folded away: people read about a fifth of the words on a page (Nielsen), and every extra unit of information competes with the ones that matter (Nielsen's usability heuristic 8).

## How it is built

- One static page: `index.html` (no build step needed to run it).
- Data: Firebase Firestore under `users/{uid}/bm/*`, signed in with Google. Firestore's local cache keeps it working offline and syncs when back online.
- `vendor/firebase.js`: the Firebase JS SDK (app, auth, firestore) bundled into one ES module with esbuild, so the app does not depend on a CDN.
- `sw.js`: service worker. Pages are fetched network-first (updates show up), other files cache-first. Firebase traffic is never cached.
- `firestore.rules`: each signed-in user can read and write only their own documents.

Updating the app never touches the data: the data lives in Firestore, the code lives here.

## Data model

| Document | Holds |
|---|---|
| `bm/core` | goals with their levels (boxes `ck`, tasks `tk`, notes `pg`) and extra numbers (`ms`), weekly blocks (`habits`, `series`), rules, settings, and the areas (`fronts`) older versions grouped goals by, which still give those goals their colour |
| `bm/w-YYYY-MM-DD` | one week (starting Sunday): one-time blocks, skipped and done repeats (and the old weekly review, kept) |
| `bm/c-YYYY-MM` | one month of check-marks: a block done that day, and which of its tasks were ticked (`t:<block id>`) |

v3 added two optional fields and changed none: `i` (an emoji picked for a goal or a block; when absent the app finds one from the name) and `col` (a goal's colour, 1-8). Older versions of the app ignore both and keep them when they save.

The language is a choice kept on each device (`localStorage`, `bm:lang`), not in the data.

## Backup

Settings → **Download backup** saves every document as one JSON file. **Restore backup** writes a backup back.

## Setup (once)

1. Firebase project → Authentication → Google provider on, and add `hamzash10.github.io` to Authorized domains.
2. Firestore database (production mode), then paste `firestore.rules` into the Rules tab.
3. Put the web app config in `firebase-config.js`. It is not a secret; the rules protect the data.
4. GitHub → Settings → Pages → Deploy from a branch → `main` / root.
