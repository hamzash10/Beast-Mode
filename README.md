# Ascend

Called Beast Mode until v4.3.1. The repository keeps its old name, so the link and the app installed from it stay the same.

Goals, turned into a weekly plan you check off: **a goal → its habits (the weekly blocks that move it) → today → progress**. English and Arabic, one tap to switch.

- **Today**: the day as a mountain: a trail with one stop for every block, the last one on the summit, and a climber who walks one stop up with each block done, under the sky of the hour it is. Then the week as seven dials, what is on now with one big **Done**, then the day in order. Every goal and block is an emoji on a tile in its goal's colour, so the screen is read at a glance. A block with tasks counts as part done (1/2) until every task is ticked; from its sheet it can be pushed an hour or to tomorrow.
- **The +**: a goal, a habit (weekly), an event (once), something to quit, or a number to log, from anywhere.
- **Goals**: the page opens with your range, a peak for every goal in its colour, its trail lit as far as you have come (a peak opens its goal), and a goal's page opens with that mountain up close. A new goal is one short sheet: its name, the days and time you work on it (that puts its habit in the calendar) and what you do each time (its tasks). A number to reach is one switch; colour and deadline are under **More**. On a goal's page, **In your calendar** lists its weekly times in words ("Fri · 16:30–17:30", "This week: 0 of 1 done"), each with what you do in it, and **+ Time** adds another. A goal's page shows where it stands, each habit with this week's seven squares and its tasks right under it (type a task to add it, the cross removes it), its levels (optional) and its extra numbers (waist, body fat…).
- **Tasks**: one plain list per habit, shown on the goal's page and on the block, changed in one short sheet ("Change what you do" on the page, the pencil on the block). A goal with no levels keeps the list on its habit; once it has levels, each level has its own list, so the next level brings its own program.
- **Levels that move by themselves**: a level says what you do in each session (its tasks; a new level starts from the tasks of the one before) and when you move up: after a number of finished sessions, and after things you tick, each with one tap when it is all done ("Podcast episodes 1–52"). A block that gets done counts as a session; the block's own sheet shows the sessions and the things to tick. With the last one the level is finished: a sheet shows you walking on to the next stop, the new level and what it asks for, with Undo, and the next level's tasks are what the coming blocks show. A past block keeps the tasks of the level it was done under.
- **Quit**: nothing to tick on a good day. A slip is logged in two taps, with what set it off. The goal shows the days in a row, the best run, how many of the last 30 days went without a slip, and the next milestone (1 day … 1 year).
- **Didn't do it**: a block's sheet has it beside **Done**. The block then shows a cross on Today and is struck through in the calendar, with Undo; ticking it done later takes the mark away.
- **Calendar**: time blocks as in any calendar app (tap an hour, drag, resize, weekly repeat).
- **Progress**: one period for the whole page (4 weeks, 12 weeks, 6 months). It opens with everything done in it as one climb: each week is a stop, as high as the sessions done by then, and the flag is the next round number, so a slow week is a flat piece of trail and never a way down. Then a chart of weekly consistency; this week's best goal and the one that needs attention, with one line to write for next week; then one short card per goal: where it stands, a bar, and one word (On track, Uneven, Slipping, Behind, Done). A card opens the goal's own page: an estimate (the day a number reaches its target at the pace of the last eight weeks, with a dashed line to it; the day the next level starts, from the sessions it still needs or, for a level of counts, the pace of what is counted on it so far), its number or its levels over time, its habits week by week, by weekday and by habit, and the weakest spot. Every chart has its axes and shows the value on hover or tap.
- **Settings**: language, calendar hours, your rules, backup.
- A first run starts from three steps (pick a goal, plan your week, check it off) and four ready-made goals.

Dark theme, left-to-right or right-to-left with the language. Installable on a phone (PWA) and works offline.

### Why it is built this way

- The app is centred on what you do each week, not on the outcome: in a 2022 meta-analysis of goal setting, process goals had by far the largest effect on performance (d = 1.36, against 0.44 for performance goals and 0.09 for outcome goals) — Williamson et al., *Int. Rev. Sport Exerc. Psychol.*
- Saving a new goal goes straight on to "When will you do it?": deciding the when and where in advance had a medium-to-large effect on reaching goals across 94 tests (d = .65) — Gollwitzer & Sheeran, 2006.
- Checking off and logging are one tap, and both the doing (habits) and the result (numbers) are tracked: monitoring progress raises the odds of reaching a goal, more so when it is recorded — Harkin et al., *Psychological Bulletin*, 2016.
- A missed day is never shown as a broken streak; weeks are shown as a share done. Missing one opportunity did not materially affect habit formation (Lally et al., 2010), and pointing at a broken streak makes people less likely to carry on (Silverman & Barasch, *J. Consumer Research*, 2023).
- Levels are near steps toward a far goal: children given near sub-goals progressed faster and gained more confidence than those given only the far goal (Bandura & Schunk, 1981).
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

v4.5 adds, and changes none: on a block `dh` (its days over time, `[[from, days]]`; new days count from the day they are set, so earlier weeks keep theirs) and `opt` (extra: counted when done, never missed); on a number goal `keep` (kept between `a` and `b`, the lowest and the highest, instead of going from one to the other). The rest changes how things read, not what is stored: a goal's session missed yesterday waits at the top of Today (do it today, or skip it), Move puts one session on another day and time, a streak survives one missed session, each goal card is one line in words, the quit goal's slip button says so, and ready-made programs add a goal with its levels, lines and times in one go. v4.4 adds, and changes none: a task's text may carry a number written `{5-8}` (or `{10-30+5}`), and versions joined with ` > ` make a ladder (`Push-ups 3×{5-8} > Diamond push-ups 3×{5-8}`); on such a task `cl` (its moves, `[[day, version, number]]`) and `cd` (the sessions it was ticked in, `day:blockId`). Done never moves a number; ⬆ and ⬇ do, from today's session if it is not ticked yet, else from the next one. An older version shows such a task as typed, braces included, ignores `dh`, `opt` and `keep`, and drops `cl` and `cd` when it saves that task list. v4.3.3 keeps unsaved edits: a press that starts in a sheet and ends outside it no longer closes it, and a tap outside, pulling it down, Escape or Back ask before throwing away changes in a form (Cancel and Save don't ask); it changes no data. v4.3.2 shows each piece of written text in its own direction (English and numbers read left to right inside the Arabic app, Arabic right to left inside the English one; text boxes follow what is typed) and changes no data. v4.3.1 renames the app to Ascend (title, header, sign-in screen, icons, install name) and changes no data; a backup is still marked `app: "beast-mode"` inside, so old and new backups restore the same way. v4.3 adds nothing and stops using two fields: a "done when" line is ticked once, so its `n` and `k` are no longer shown or needed; the line is done when `done` is set, and ticking it or saving its level drops the old count. v4.2 added, and changed none: on a one-off block `miss: 1` and in a week `mx` (`{"id@date": 1}`) for "didn't do it"; a habit's day uses 3, which older versions already read as not done. Goals keep `why`, `ob` and `pl` when saved, though they are no longer shown. v4.1 added, and changed none: on a habit `tk` (its own tasks, `[{id, t}]`, used while none of its goals has a level; the first level takes them over). v4 added, and changed none: on a goal `q` (something to quit: `{from, slips:[[date, what set it off]]}`), `ob` and `pl` (the plan: if, then) and `ty` (`'up'` when it was made as a goal with levels); on a level `ses` (sessions needed), `ss` (the sessions counted, as `date:blockId`) and `by` (the session that finished it); on a "done when" line `n` (times needed) and `k` (times counted); on a week `rv` (`{t, at}`, the line written for the week after). v3 ignores all of them and keeps them when it saves.

v5.0 stores nothing new: it is a new look, and panels that read what is already kept. On a wide screen Today has three columns: your goals with a bar each, the day, and the week's numbers (this week as a ring, days in a row with at least one goal session done, the last four weeks a square a day, and the hours that went to each goal). On a phone the same panels follow the day. Goals opens with four key numbers and gives each goal a card with its bar, its times in the week and what comes next. The calendar has a chip per goal that fades the other blocks, a line of totals, and beside the grid the hours each goal takes and the blocks with no time. Progress opens with four key numbers, then the weeks as a line, the hours per goal, every day as a square, and the blocks kept most. Green is the colour of "do it" and of "done" (the app's red is gone, and so is the app icon's); a goal's colour stays on its marks, never on text.

v5.1 stores nothing new: it is a new look. The top of Today is the day as a mountain, drawn from the blocks already there: the trail has a stop for each one, a tick moves you a stop up, part of a block's tasks moves you part of the way, and the flag turns green on the summit. Its sky follows the hour on the device (dawn, day, sunset, night; sunrise and sunset move with the season by a general rule, no location is asked for or kept) and the moon has its real phase. A goal's levels are steps that rise to a flag, a number is its line toward the target, and something to quit is its last thirty days. The day is one list whose ticks are stops on a line, a block that ended without a tick has an amber circle, calendar blocks are tinted and give their name two lines, and long names are cut at their own end in either language.

v5.2 stores nothing new. Every day and every goal has a mountain of its own (its shape comes from the date or from the goal's id, so it is the same each time), with a climber who walks when a block, a task or a level is done, a light on his head after dark, mist between the ranges, more snow in winter, and layers that part as the page scrolls. The last block of the day brings the page up to the summit with him. The pictures rest while they are off the screen or under a sheet, and stand still for anyone whose device asks for less motion.

The language is a choice kept on each device (`localStorage`, `bm:lang`), not in the data.

## Backup

Settings → **Download backup** saves every document as one JSON file. **Restore backup** writes a backup back.

## Setup (once)

1. Firebase project → Authentication → Google provider on, and add `hamzash10.github.io` to Authorized domains.
2. Firestore database (production mode), then paste `firestore.rules` into the Rules tab.
3. Put the web app config in `firebase-config.js`. It is not a secret; the rules protect the data.
4. GitHub → Settings → Pages → Deploy from a branch → `main` / root.
