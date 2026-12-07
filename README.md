# Beast Mode

Goals, turned into a weekly plan you check off: **a goal → its habits (the weekly blocks that move it) → today → progress**. English and Arabic, one tap to switch.

- **Today**: the week as seven dials, what is on now with one big **Done**, then the day in order. Every goal and block is an emoji on a tile in its goal's colour, so the screen is read at a glance. A block with tasks counts as part done (1/2) until every task is ticked; from its sheet it can be pushed an hour or to tomorrow.
- **The +**: a habit (weekly), an event (once), a goal, or a number to log, from anywhere.
- **Goals**: a new goal first says what kind it is: a **habit or hobby** to keep doing, something to **level up**, a **number to reach**, or something to **quit**. Then a name and an icon. Saving a new goal goes straight on to its first habit: which days, what time. A goal's page shows where it stands, its habits with this week's seven squares, and, only when used, its levels (each with "done when" boxes and tasks that land inside its habits) and its extra numbers (waist, body fat…). Colour, deadline and the reason are under **More**.
- **Levels that move by themselves**: a level says what you do in each session (its tasks, which land inside the goal's blocks) and when you move up: after a number of finished sessions, and after things you tick or count ("3×10 push-ups", 3 times). A block that gets done counts as a session; the block's own sheet shows the count and the things to tick. With the last one the level is finished and the next level's tasks are what the coming blocks show. A past block keeps the tasks of the level it was done under.
- **Quit**: nothing to tick on a good day. A slip is logged in two taps, with what set it off. The goal shows the days in a row, the best run, how many of the last 30 days went without a slip, and the next milestone (1 day … 1 year). Its plan says when it happens and what to do instead.
- **A plan for a bad day**: any goal can hold one line, "if … then I will …"; it shows on the goal and on its blocks.
- **Calendar**: time blocks as in any calendar app (tap an hour, drag, resize, weekly repeat).
- **Progress**: one period for the whole page (4 weeks, 12 weeks, 6 months). A chart of weekly consistency; this week's best goal and the one that needs attention, with one line to write for next week; then one short card per goal: where it stands, a bar, and one word (On track, Uneven, Slipping, Behind, Done). A card opens the goal's own page: an estimate (the day a number reaches its target at the pace of the last eight weeks, with a dashed line to it; the day the next level starts), its number or its levels over time, its habits week by week, by weekday and by habit, and the weakest spot. Every chart has its axes and shows the value on hover or tap.
- **Settings**: language, calendar hours, your rules, backup.
- A first run starts from three steps (pick a goal, plan your week, check it off) and four ready-made goals.

Dark theme, left-to-right or right-to-left with the language. Installable on a phone (PWA) and works offline.

### Why it is built this way

- The app is centred on what you do each week, not on the outcome: in a 2022 meta-analysis of goal setting, process goals had by far the largest effect on performance (d = 1.36, against 0.44 for performance goals and 0.09 for outcome goals) — Williamson et al., *Int. Rev. Sport Exerc. Psychol.*
- Saving a new goal goes straight on to "When will you do it?": deciding the when and where in advance had a medium-to-large effect on reaching goals across 94 tests (d = .65) — Gollwitzer & Sheeran, 2006.
- Checking off and logging are one tap, and both the doing (habits) and the result (numbers) are tracked: monitoring progress raises the odds of reaching a goal, more so when it is recorded — Harkin et al., *Psychological Bulletin*, 2016.
- A missed day is never shown as a broken streak; weeks are shown as a share done. Missing one opportunity did not materially affect habit formation (Lally et al., 2010), and pointing at a broken streak makes people less likely to carry on (Silverman & Barasch, *J. Consumer Research*, 2023).
- Levels are near steps toward a far goal: children given near sub-goals progressed faster and gained more confidence than those given only the far goal (Bandura & Schunk, 1981).
- Something to quit asks for what you will do instead, not for a promise not to: an if-then plan that swaps the habit for another action can overrule it (Adriaanse et al., 2011), while a plan that only says "then I will not" strengthened the habit in the same lab's studies. A slip is logged with what set it off and dents a share instead of wiping a count: seeing a lapse as something to learn from, not as proof of failure, makes a full relapse less likely in the relapse-prevention model (Marlatt & Gordon).
- Any goal can hold a plan for its obstacle: naming the obstacle and the response in advance had a small to medium effect on reaching goals across 21 studies, which may be overstated by publication bias (Wang, Wang & Gai, 2021).
- "On track" means four weeks at 80% or more, so one missed block does not turn a goal: goals with a little slack built in kept people going after a miss in Sharif & Shu's studies (a small later replication did not find it).
- The Progress page asks for one line for next week: stopping to think over what was done improved later performance in ten studies with 4,340 people (Di Stefano, Gino, Pisano & Staats).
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

v4 added, and changed none: on a goal `q` (something to quit: `{from, slips:[[date, what set it off]]}`), `ob` and `pl` (the plan: if, then) and `ty` (`'up'` when it was made as a goal with levels); on a level `ses` (sessions needed), `ss` (the sessions counted, as `date:blockId`) and `by` (the session that finished it); on a "done when" line `n` (times needed) and `k` (times counted); on a week `rv` (`{t, at}`, the line written for the week after). v3 ignores all of them and keeps them when it saves.

The language is a choice kept on each device (`localStorage`, `bm:lang`), not in the data.

## Backup

Settings → **Download backup** saves every document as one JSON file. **Restore backup** writes a backup back.

## Setup (once)

1. Firebase project → Authentication → Google provider on, and add `hamzash10.github.io` to Authorized domains.
2. Firestore database (production mode), then paste `firestore.rules` into the Rules tab.
3. Put the web app config in `firebase-config.js`. It is not a secret; the rules protect the data.
4. GitHub → Settings → Pages → Deploy from a branch → `main` / root.
