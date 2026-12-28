# P.S. 0

## Hosted district

With `SCHOOL_PUBLIC_HOST` set, P.S. 0 starts unassigned. No preview flag, local key, name, school claim, private invitation, or platform Admin cookie admits anyone. Use the normal authenticated `/admin` home → **Chief Admins**. Select **P.S. 0 district** and a registered Eville player by stable numeric ID, not by the displayed nickname. Verify the ID with the player (tap the username in Eville after acknowledging registration). **Appoint Chief** sets or replaces the current appointment. **Revoke Chief** removes it. Refresh appointments before retrying a stale change. The first appointment remains recorded as founder; only the current appointment grants access. Keep your game session: an ID is not a login or a recovery method. Do not enroll again to obtain access.

The appointed player opens **Phone → Schoolverse** (reopen the phone or refresh after appointment). Switch to Middle, then **Phone → Schoolverse → God Mode**. High is observation-only from either school. Neither school accepts an independent appointment. All other players lack both cards and are refused by the server, including already-open tabs on their next request. Previously seen or saved screen contents cannot be recalled; background tabs recheck on return. This enforces one player account, not physical possession of the device. Never share a session.

The hosted district uses one SQLite journal (`district:PS0`), separate from per-account local previews. Its own sixth grader starts as River. The avatar, district choices, writing, relationships, NPCs, saves and timelines pass to the next Chief. **Do not put personal information in the district.** No Eville profile, preferences or questionnaire are copied in or out. Disposable practice is scoped to the appointment and timeline. No district is created for unassigned players. Revocation retains existing saves and stops pumping them while vacant; a running clock catches up from its retained anchor when assigned again. New districts start paused. The single-process pump only schedules this district on the host and yields between batches; synchronous SQLite saves and individual simulation steps can still block. Budget disk space and backups for growing histories. This is not a multi-replica scheduler or production load guarantee.

Other scopes are appointment records only. A district Chief is effective at each member school alongside any direct school Chief. The two independent private schools are keyed by school identity (a reset creates a different school). Titles do not change admission, billing, rosters, school verification, or platform permissions. Only P.S. 0 consumes an appointment for gameplay. The Admin dashboard enrollment totals do not count the district avatar.

Run `node --test chief.test.mjs` and `node chief-browser.cjs` (Playwright + Chrome) for synthetic public-host checks. The browser routes its test HTTPS origin to a disposable local server, not through a real TLS deployment.

## Local preview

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

[NCES CCD 2024–25 Table 4](https://nces.ed.gov/ccd/tables/202425_summary_4.asp) reports U.S. average sizes of 561 middle and 825 high school students. The grade allocation is a game choice: middle 187 per grade including the player, high 207/206/206/206. Only the local preview gives each account its own district. The cast uses existing school geometry replicated across six middle and nine high wings, with separate sections sharing a door, up to twelve NPC seats per section and the regular avatar seat. The avatar attends its home section; observation can follow other sections. There are no filler commuters or cross-school encounters. Teachers are not counted as students.

The 1,385 NPCs have individual questionnaire results, goals, recent memories (last 12) and long-term relationship counts. They use the shared planner on all 48 school ticks, not once per rendered frame. Timetables, passing lanes, locker stops and seating are scheduled; local social decisions and club destinations use the planner. Activities are simulated actions, not a generative dialogue service. The district clock does not change billing or real-time answer deadlines. NPC profiles and relationship histories are not sent to observers.

Use `node ps0-benchmark.mjs` for a fresh temporary file, a complete 07:30-to-next-07:30 day, and measured setup, CPU, wall time, peak process RSS, file size and turn counts. This drives the actual scheduler without HTTP or UI pacing. The server yields between batches. SQLite saves are synchronous; full social snapshots, player frames and retained timelines consume increasing disk space. There is no automatic pruning. The benchmark is local, not a hosted load test.

`node --test population.test.mjs ps0.test.mjs ps0-http.test.mjs` checks enrollment, proximity, histories, clocks, migration and privacy. `node schoolverse-browser.cjs` needs Chrome and Playwright; set `PS_SHOTS` to an existing scratch directory for screenshots. The broader legacy `browser.cjs` requires `SCHOOL_REALTIME=0` and normally writes screenshots under `data/screens`.
