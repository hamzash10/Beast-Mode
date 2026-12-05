# Beast Mode

A personal planner: **goals with levels → blocks in the calendar → progress**, with a Today screen for running the day.

- **Today**: only what there is to do today. The day's ring, what is on now or next (with its tasks to tick), the day's blocks in time order, and the blocks for any time of the day. A block with tasks counts as part done (e.g. 1 of 2) until every task is ticked.
- **Goals**: each goal is split into levels. A level holds a program: the boxes that finish it (shown on the goal's card), the tasks that repeat in the goal's blocks, and notes. Ticking the last box finishes the level and the next one starts by itself. Number goals (weight, say) track a number instead. Each goal's page shows the current program, all levels, its weekly blocks and its sub-goal numbers. Rules live at the bottom of the Goals page.
- **Calendar**: Google-Calendar-style time blocks (drag, resize, weekly repeat). Pressing a block shows that day's tasks to tick. One editor for every block: one time or every week, at a set time or any time of the day, for goals or not.
- **Progress**: a briefing per goal for a day, a week or a month, picked in one place: how much of its blocks got done, hours, a square per day, levels finished, and how its numbers moved.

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
