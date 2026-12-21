# Mega School • Eville Middle

A non-canonical school RPG for invited adult developers. Invent a sixth grader, meet classmates and see what your representative makes of the instructions you give it. No payment, hosted service, API key, build step or runtime package installation.

## Play locally

Install Node.js 26 (tested with 26.13.1), then:

```sh
git clone https://github.com/GuyWhoKnowsTheGuy/MegaSchool.git
cd MegaSchool
node server.mjs
```

Open http://localhost:4173 in Chrome. Use the invite printed in your terminal, a fictional nickname and the adult confirmation. Click the portrait to cycle looks. Use the browser install command for a standalone window where supported. Keep this browser profile: the 30-day HttpOnly cookie is the only key. Clearing it loses access; no recovery yet. Ctrl+C stops the process. Restart in the same directory. Existing cookies still work even though the invitation rotates.

1. Talk to Pico (E), help test the chime and look in Notebook. Tap the floor to walk, a classmate to approach and interact, or a door to change rooms. Tap HALL to return. Arrow keys and WASD still work and cancel a tap route. Tap the board for schedules or clubs. Return through the bottom center.
   Tap your username to change it, your grade to learn what it means, or Live / Auto to review who controls your character and change instructions.
2. In Art, walk toward Tansy. Start Auto → choose Art and Help, type Kindness, allow travel, chat and help, then Save & start Auto. Close the tab for 30 seconds with the server running. Reopen and review the reasons and result. Try Solo instead. Go Live to take the controls back.
3. Join Lantern Club in Clubs, add a mosaic tile, open Election, choose preferences in order and submit. Refresh results after a minute. Another invited adult can use a separate browser profile on the same machine to wave, collaborate or vote. Avatars show Live, Auto or Away; untagged classmates are scripted NPCs. Players can share tiles. No open text chat.

## Development and Railway

Use one active checkout for all changes. The Railway development service deploys from GitHub `GuyWhoKnowsTheGuy/MegaSchool` on `main`, not from a separate deployment folder. Run `node --test` and `node browser.cjs` before publishing. Verify the deployed commit and served assets after a push. Keep local and hosted worlds separate; never commit a database, an invite or a deployment snapshot.

The hosted playtest uses the Dockerfile, HTTPS, an operator-supplied invite and a persistent volume at `/app/data`. Keep the service restricted to invited adults. The following loopback guidance applies to local play.

## Private deployment & tests

Use one unprivileged process per world, loopback only, on a trusted machine. Keep the working directory and `data/world.sqlite` on persistent private storage. Stop before copying for backup. Optional environment: `PORT`, `SCHOOL_DB` (path), `SCHOOL_INVITE` (override the generated test invite). Treat console output as private. Do not reverse proxy to the public internet. To test a connected Android development device privately, use `adb reverse tcp:4173 tcp:4173` and open localhost:4173 on that device. Remove forwarding after testing. Installation caches shell assets, never game responses. Play requires connectivity to the server; offline **representatives** do not need a connected browser.

- `node --test` runs domain, persistence and HTTP cases; leave port 4288 free.
- Optional browser check: install Google Chrome, `npm install --no-save --package-lock=false playwright@1.66.0`, then `node browser.cjs` (port 4287). Uses an isolated in-memory world, checks manifest and service worker, exercises keyboard, touch emulation, a club, ballot, closed-tab Auto and return, and saves screenshots under `data/screens/`.

This is not age assurance. The operator must invite adults only. Real cohort gates interaction; the simulated age never grants real access. A shared test invite does not enforce one account per person. Do not use sensitive data. Nicknames, club names, presence and aggregate outcomes are shared. Profiles, NPC interactions and ledgers are private to the player through the API, not encrypted against the operator. Rankings are stored server-side; small results can reveal choices. No minor access or public launch before age assurance, applicable parental consent, moderation, reporting, privacy and retention controls, secure authentication, abuse prevention, legal review and security testing.

## What would your student do?

Open **Soul** anytime to see progress and answer questions. The first **Question of the Day** waits for about a minute on the visible Live map in a session. The intro, conversations, dialogs and hidden tabs don’t count. Automatic questions wait for a pause in movement. After answering or choosing **Later**, the next automatic prompt is due in 24 real hours. Postponing leaves the same question available. Each student has 30 different situations. The final answer unlocks **How [name] Shows Up to Others** in Soul. Configure goals and permissions separately through **Start Auto** or the Live/Auto status.

Answers are stored per student in the school database, not shared with other players. They gently influence Auto’s choice of activity and familiar or unfamiliar classmates from the first answer. They do not enable Auto, grant permissions, or substitute for human decisions. The portrait uses the two most frequently chosen motives and examples from your answers. It describes the fictional student, not a psychological assessment of the player.

## Commonwealth opening

Edit [public/intro.md](public/intro.md), save, then select **Notebook → Story → Watch again** on the local server. Every playback reads a fresh copy; edits never interrupt the current run. GitHub’s Markdown preview shows the illustrations. Run `node --test intro.test.mjs` to check spelling of scene and speaker names, image paths and timing syntax before publishing. Errors include the line number.

- `## Scene: Office` sets the environment. Use `**Johnson:** Your line here.` for each new speech. Wrapped text joins with spaces. Keep the speaker spelling and capitalization below.
- Put `[Duration: 3.5s]` after a shot to set its duration. Existing dialogue retains its original timing. Delete its duration for automatic reading time (15 characters/second, minimum two seconds). `[Hold: 2s]` creates a separate silent shot of the current scene.
- Use `---` between illustrations. Copy an existing `![Description](pilot/turn.webp)` and put the optional subtitle below, before any duration. Pictures and `[Card: One week later....]` (white text on black) default to three seconds. Only existing listed illustrations are available.
- Text is plain, not HTML. Movement and expressions remain in the existing artwork and animation.

| Scene | Speakers |
| --- | --- |
| Office | Principal, Johnson |
| Gym | Principal, Quarterback, Bleachers |
| Exit | Students |
| Lawn, Phones | Johnson, Quarterback, May, Tommy, Kid in the cap, Student, Allen |
| Walk | Behind Ashley |

Successful new enrollment starts the skippable pilot before the fee notice. Back and Next pause on the selected shot. Play gives it its full duration. Mute silences the score and typing sounds. RPG scenes use speech windows alongside subtitles. Ashley’s illustrated sequence holds each panel for three seconds. Notebook → Story → Watch again replays the prologue and returns to the Notebook without opening registration. The shared world clock keeps running.

NPCs speak on the map. Tap the text or press Enter to reveal the line immediately, then choose a response below the map. Escape or Goodbye ends the conversation. If a classmate walks out of range, approach them again. Reloading goes directly to the outstanding notice. Neither watching nor skipping acknowledges it. The opening uses local panel crops from [Commonwealth issue 1](https://guywhoknowstheguy.github.io/commonwealth/) (page 14 and pages 17–22); see ASSETS-LICENSE.md. The story gives the player a goal; earning and paying are not implemented yet.

## Registration notice

New students start at −$200.00 in fictional school currency. OK acknowledges receipt, not agreement to pay. The private balance and due day remain on screen. The due day is 30 school days after enrollment; older accounts are not retroactively charged. No real payment or exchange is possible.

Open design question: what happens on day 31 if the balance is unpaid? No penalties, restrictions or automatic payments are implemented.

## Simulation notes

- Browser Canvas 2D and JavaScript keep this small tile world build-free. Phaser would add a scene/physics runtime we do not need yet. A single Node authority serves the allowlisted shell and serialized JSON commands (`POST /play`, same origin, empty object = snapshot). SQLite atomically replaces one world snapshot per mutation. No multi-writer support. Polling every 1.5s, not synchronized action combat. Future clients can share command rules; version the transport and replace browser-specific auth before adding native clients. No Unreal components.
- Server clock: 10 seconds per step, eight steps per period, six periods per school day. A board year lasts one school day for testing; avatars stay sixth graders. Periods affect planning and Maple's location. On restart the clock and succession advance fully; agents replay at most 96 recent steps. Activity keeps 100 entries and public news 60; ledgers grow, so this snapshot design is for small worlds. No client clock control. A future separate human meta-ballot could propose a jump with notice, quorum, absent-player protection and a veto for unresolved commitments or open elections. No representative voting on time.
- `planner.mjs` implements a deterministic utility-based game AI, not a language model. The server prefilters actions using opt-in flags, social boundaries, proximity, the excluded room and prior work. A planner supplied to `open` gets a copy and may select an option key only. Invalid choices or exceptions fall back locally. No spending, outside contacts, commitments or voting tools. Memory includes encounters, daily completed tasks, goal progress and reflections. Values use limited keyword matching; notes are for review, not interpreted commands. Set explicit permissions. NPCs have authored lines, not generated dialogue. Membership approval means personally joining in Live mode.
- `society.mjs`: voluntary clubs share projects. Lantern alone runs the election. Simulated members 11–18 exercise executive choice. One live vote per member per election, valid at submission, even if they later leave. No NPC ballots. First ballot starts up to six steps of voting, capped at year end. Partial ranks accepted; exhausted ballots leave the denominator; majority of active ballots wins, last-listed minimum eliminated on ties. No votes means no elected replacement. Five initial founder seats; year 4/8/12/16/20 minimum exactly-18 seats: 1/2/3/4/5. Seat 1 can transfer early. Fictional nominees and reserve cohorts are generated yearly; outgoing 18-year-olds age out at 19 and are immediately replaced without reducing youth share. These are simulation choices, not legal authority. Amendable procedures, player candidacy and full institutional administration remain future work.

## Jev and provenance

https://jevai.net/features/ identifies itself as a community resource. It describes structured decisions with confidence scores, not a durable school simulation. https://github.com/jev-ai/jev-agent-skill documents a typed API, account key and Choice/Score/Noul integration. GitHub reported no detected license for that skill; no redistribution grant or hosted data-processing terms were established in this review. No skill code was adopted, no service called with player data. A hosted decision classifier would still need local memory, time and authorization. A future consented adapter could rank permitted options outside the synchronous game loop.

Copyright 2026 Mega School contributors. Code: AGPL-3.0-only, no warranty; see LICENSE. Modified hosts must offer corresponding source to remote users; update the in-game source link to the actual version. Node.js (MIT with bundled notices) and built-in SQLite (public domain) are not vendored. Playwright (Apache-2.0) is optional test tooling. Original Canvas graphics, dialogue and locally drawn PNG icons; no external asset pack. See ASSETS-LICENSE.md, CONTRIBUTING.md and USER-CONTENT.md.

## Economics and stewardship status

Free play is the intention. Possible support: entirely optional $1/month or $12/year, never paid power, votes, or ledger credit. No payments implemented. The founder intends to transfer IP and economic ownership to a permanently youth-operated organization, with a proposed founder interest of approximately 10% of profits subject to legal and financial structuring. No transfer, profit entitlement or binding instrument is established here. The intended permanent model protects executive control by ages 11–18 and administration only by successive 18-year-olds against direct or indirect dilution.