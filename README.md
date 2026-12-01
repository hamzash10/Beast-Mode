# Beast Mode

A personal planner in one flow: **goal → system → calendar → progress**, with a Today screen for running the day.

- **Today**: the day's score ring, what is on now or next, the day's plan in time order, habits without a set time, and each goal's next step.
- **Goals**: each goal has its own page with four parts: result (steps or a number), system (the habits that serve it), its time in the calendar, and progress.
- **System**: daily habits grouped by goal, with a minimum version and streaks.
- **Calendar**: Google-Calendar-style time blocks (drag, resize, weekly repeat). Habits with a set time appear here by themselves, and ticking a block ticks the habit.
- **Progress**: weekly scores, per-goal table, hours by area, 8-week trend, and a weekly review.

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
| `bm/core` | areas (fronts), goals, habits, rules, recurring blocks, settings |
| `bm/w-YYYY-MM-DD` | one week (starting Sunday): single blocks, skipped and done repeats, the weekly review |
| `bm/c-YYYY-MM` | one month of habit check-marks |

## Backup

Settings → **نزّل نسخة احتياطية** downloads every document as one JSON file. **رجّع من نسخة** writes a backup back.

## Setup (once)

1. Firebase project → Authentication → Google provider on, and add `hamzash10.github.io` to Authorized domains.
2. Firestore database (production mode), then paste `firestore.rules` into the Rules tab.
3. Put the web app config in `firebase-config.js`. It is not a secret; the rules protect the data.
4. GitHub → Settings → Pages → Deploy from a branch → `main` / root.
