# P.S. 0 local district

This preview is loopback only. Use Node 26 and a **new**, private SQLite path. From the repository in Git Bash:

```sh
export SCHOOL_PREVIEW=1 SCHOOL_REALTIME=1 SCHOOL_PUBLIC_HOST='' PORT=4396
export SCHOOL_INVITE=fixture
export SCHOOL_DB="$(node -p "require('node:path').join(require('node:fs').mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'district-')),'preview.sqlite')")"
read -rs -p 'Choose a local operator key (at least 16 characters): ' SCHOOL_PS0_KEY
export SCHOOL_PS0_KEY
node --import 'data:text/javascript,globalThis.fetch=async()=>{throw Error(%22offline%22)}' server.mjs
```

The preload keeps server-side silver quote refresh offline. Reuse **the same** `SCHOOL_DB` and browser origin for restart checks. Do not point this at a production database. Open `http://127.0.0.1:4396/`, sign in and acknowledge registration. Phone → Schoolverse → Switch opens the regular game as a sixth grader. At the Cross Hall starting tile, Phone → Backpack → Campus wings changes wings. Classes and your locker are in Wing 1. The high school card is observation only, from either school.

In P.S. 0, Phone → Schoolverse → God Mode unlocks local controls for an hour. With a configured key, a new district starts paused at 07:30 Chicago time, August 24, 2026. Resume for 1:1, including when disconnected. Look up students by name, grade (`G8`) or locker (`#561`). Try 07:56:40 for locker visits, 08:00 for advisory and 08:16 for passing. Advancing runs the intervening school ticks and bell routines. Rewind, reset and restore start separate timelines. Existing futures stay saved. The forward limit is 31 days per trip. Existing P.S. 0 saves receive their population at first use; there are no fabricated memories for the time before this upgrade.

## Scale and limits

[NCES CCD 2024–25 Table 4](https://nces.ed.gov/ccd/tables/202425_summary_4.asp) reports U.S. average sizes of 561 middle and 825 high school students. The grade allocation is a game choice: middle 187 per grade including the player, high 207/206/206/206. Each account has its own district. The cast uses existing school geometry replicated across six middle and nine high wings, with separate sections sharing a door, up to twelve NPC seats per section and the regular avatar seat. The avatar attends its home section; observation can follow other sections. There are no filler commuters or cross-school encounters. Teachers are not counted as students.

The 1,385 NPCs have individual questionnaire results, goals, recent memories (last 12) and long-term relationship counts. They use the shared planner on all 48 school ticks, not once per rendered frame. Timetables, passing lanes, locker stops and seating are scheduled; local social decisions and club destinations use the planner. Activities are simulated actions, not a generative dialogue service. The district clock does not change billing or real-time answer deadlines. NPC profiles and relationship histories are not sent to observers.

Use `node ps0-benchmark.mjs` for a fresh temporary file, a complete 07:30-to-next-07:30 day, and measured setup, CPU, wall time, peak process RSS, file size and turn counts. This drives the actual scheduler without HTTP or UI pacing. The server yields between batches. SQLite saves are synchronous; full social snapshots, player frames and retained timelines consume increasing disk space. There is no automatic pruning. This is a local preview, not a hosted load test.

`node --test population.test.mjs ps0.test.mjs ps0-http.test.mjs` checks enrollment, proximity, histories, clocks, migration and privacy. `node schoolverse-browser.cjs` needs Chrome and Playwright; set `PS_SHOTS` to an existing scratch directory for screenshots. The broader legacy `browser.cjs` requires `SCHOOL_REALTIME=0` and normally writes screenshots under `data/screens`.
