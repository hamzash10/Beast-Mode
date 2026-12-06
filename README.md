# Beast Mode

A personal planner: **a goal → its system (the weekly blocks that move it) → the calendar → progress**, with a Today screen for running the day.

- **Today**: what is on now, with its tasks and one big button for done, and what comes after it. The week as seven dials (three days back, three ahead): any of them opens that day, to tick what was forgotten or to see what is coming. Then the day in time order and the blocks for any time. A block with tasks counts as part done (1 of 2) until every task is ticked. A block that isn't done can be pushed an hour or to tomorrow from its sheet, for that day only.
- **The +** (middle of the tab bar; in the top bar on desktop): a block for the day or goal on screen, a new goal, or a number to log, from anywhere.
- **Goals**: a new goal is made in two steps in one sheet: the goal (levels or a number), then its system, the weekly blocks, which land on the calendar the moment it is saved. A goal's card shows where it stands, the boxes of its current level, and how its system ran this week; a goal with no system says so. A goal's page: where it stands, its system (each weekly block with this week's days and the tasks the current level puts in it, added right there), its levels in order (the current one open with its boxes), and its sub-goal numbers. Ticking a level's last box finishes it and the next one starts by itself. Rules live at the bottom of the Goals page.
- **Calendar**: Google-Calendar-style time blocks (drag, resize, weekly repeat). Pressing a block shows that day's tasks to tick. One editor for every block: what, then when (one time or every week, start and a length, or any time of the day), then for which goals.
- **Progress**: per goal for a day, a week or a month, two measures that are each named: how much of its system got done (blocks, hours, a square per day) and how far the goal itself has come (levels, numbers).

Arabic (Levantine), right-to-left, dark theme. Installable on a phone (PWA) and works offline.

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
| `bm/core` | areas (fronts), goals with their levels (boxes `ck`, tasks `tk`, notes `pg`), weekly blocks (`habits`, `series`), rules, settings |
| `bm/w-YYYY-MM-DD` | one week (starting Sunday): one-time blocks, skipped and done repeats (and the old weekly review, kept) |
| `bm/c-YYYY-MM` | one month of check-marks: a block done that day, and which of its tasks were ticked (`t:<block id>`) |

## Backup

Settings → **نزّل نسخة احتياطية** downloads every document as one JSON file. **رجّع من نسخة** writes a backup back.

## Setup (once)

1. Firebase project → Authentication → Google provider on, and add `hamzash10.github.io` to Authorized domains.
2. Firestore database (production mode), then paste `firestore.rules` into the Rules tab.
3. Put the web app config in `firebase-config.js`. It is not a secret; the rules protect the data.
4. GitHub → Settings → Pages → Deploy from a branch → `main` / root.
