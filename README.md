# Mega School • Eville Middle

A non-canonical school RPG for invited adult developers. Invent a sixth grader, meet classmates and see what your representative makes of the instructions you give it. No payment, hosted service, API key, build step or runtime package installation.

## Administrator-controlled private playtests

The normal `/` game is unchanged and still adult-only. In `/admin`, select a private school. The two preconfigured schools have separate sessions, rosters, invitations, simulated economies and progress in `private_schools` on the existing SQLite volume (single server process). They are not Schoolverse entries. Names are not secrets. Billing and player-issued public invites are unavailable inside them. The registration balance uses fictional school dollars.

- Choose **Invite 13+** for independent play or **Invite guardian** for an adult parent. Show the QR, share or copy the same one-use link immediately. It expires after 24 hours, and is consumed by the admission request, not by a scan. Treat an unredeemed link as sensitive. A forwarded link can be claimed by someone else: check the intended person and the device in front of you before approving. Revoke incorrect requests. Refresh the dashboard and reselect the school to see changes.
- To join as the operator, redeem a 13+ link in another tab and approve the request. Bookmark the private landing page after requesting admission. Use **Check admission → Enter school**. The browser cookie lasts 30 days; there is no recovery or device transfer. Use different browser profiles for different people. Never give a child a browser with adult, guardian or admin sessions. A separate public account is not a private-school credential.
- For the under-13 workflow, use synthetic accounts until applicable notice, verification, retention and deletion obligations have been reviewed. **Phone → My Children** is for approved guardians. They sign the versioned disclosure in person, then the administrator reviews and attests to witnessing consent before the guardian can generate a child link. A second decision admits the child. This records a human check, not automatic proof of age, identity, parentage or legal compliance. The administrator role uses a single password and does not distinguish multiple operators.
- Guardians can suspend, resume or permanently withdraw access. Review and deletion requests appear in the dashboard for manual handling; a deletion request also stops access, not automatic erasure. Stored records, shared historical events and backups require separate handling. Resetting a school by typing its exact name replaces its active records and invalidates all its links and sessions; it does not erase external backups.
- `node --test private.test.mjs` covers isolated server behavior and restart. `node private-browser.mjs` uses Playwright, Chrome and disposable local identities for the two-stage guardian journey. Do not use real child information for tests.

## Play locally

Install Node.js 26 (tested with 26.13.1), then:

```sh
git clone https://github.com/GuyWhoKnowsTheGuy/MegaSchool.git
cd MegaSchool
node server.mjs
```

Open http://localhost:4173 in Chrome. Use the invite printed in your terminal, a fictional nickname and the adult confirmation. Click the portrait to cycle looks. Use the browser install command for a standalone window where supported. Keep this browser profile: the 30-day HttpOnly cookie is the only key. Clearing it loses access; no recovery yet. Ctrl+C stops the process. Restart in the same directory. Existing cookies still work even though the invitation rotates.

1. Talk to Pico (E), help test the chime and look in Notebook. Tap the floor to walk, a classmate to approach and interact, or a door to change rooms. Hold to walk continuously, drag to steer, then release to stop. The action beside Phone (or E) reflects nearby people, doors, boards and exits. Use Nearby when several are in reach. Tap HALL to return. Arrow keys and WASD still work and cancel a tap route. Tap the board for schedules or clubs. Return through the bottom center.
   Tap your username to change it, your grade to learn what it means, or Live / Auto to review who controls your character and change instructions.
2. In Art, walk toward Tansy. Start Auto → choose Art and Help, type Kindness, allow travel, chat and help, then Save & start Auto. Close the tab for 30 seconds with the server running. Reopen and review the reasons and result. Try Solo instead. Go Live to take the controls back.
3. Tap **Phone** to open Money, Clubs, Notebook, Soul, Auto or Schedule. Swipe or drag to scroll without a scrollbar. **All apps** returns to the launcher; × returns to school. Open **Clubs** to explore STEAM Punks, The Fourth Estate and The Side Hustlers or create a club immediately. Join, paint a tile, open **Election**, run before nominations close or rank candidates. Watch **How voting works** before your first vote. Refresh results after a minute and try **Follow My Vote**. Another invited adult can vote in a separate browser profile. Avatars show Live, Auto or Away; untagged classmates are scripted NPCs.
4. **General Co-op** is independent of clubs. Enroll for dividends or pitch a business. Try team shirts for athletes at 12 FED. Sell a batch, then review an optional equity offer. Earnings offset registration automatically. See **Who controls the money?** for the two trusts.

## School universes · independent adult simulations

**Product rule: payment is always voluntary.** No access, participation, progress, rights, suspension, penalties or loss of data depend on paying. This includes unpaid and overdue notices. There is no checkout, card, wallet, transfer, contract with a district or receipt for a real donation. The separate Eville registration balance is a fictional game goal.

From **Phone → Schoolverse → School universes** choose GCHS-v2005 (Grayslake Community High School, fall 2001), ETHS-v1975 (Evanston Township High School, fall 1971), or ETHS-v2026 (fall 2022). These are fictionalized, unaffiliated interpretations for the adult playtest, not school services, real student directories or accurate floor plans. NPCs, clubs, school policies, economic simulations and events are fictional. The themed postcards and play spaces are original artwork. Historical inspiration: [ETHS campus](https://www.eths202.org/about/campus), [school history](https://www.eths202.org/about/school-history) and [Grayslake North student newspaper on the 2004 transition](https://knightsmedia.d127.org/1390/news/north-celebrates-ten-years-of-instruction/).

The planner, flip phone and smartphone provide player controls. In the 1970s use the office landline and post individual letters at the locker instead of texting a group. The 2000s use SMS-style dialogue. Keep your present-day knowledge. Tap the school banner or grade for Yearbook. Each year is compressed into at least one full simulated day plus helping a classmate. Progress is individual and voluntary; a long absence does not skip years. Graduation keeps the world playable. Use Schoolverse → School universes to change worlds or return to Eville. The selected world is per browser tab; worlds are saved on the server.

**Four Souls, separate lives.** Eville preserves who you aspire to be. Historical schools share who you remember being. Mom and Dad each reflect your recollection of that actual parent; use Later if unsure. Existing answers are kept. When both self portraits are complete, Soul → My reflections compares the choices. No real names or family records are needed. Temperament and question progress follow the account; avatars, finances, calls, memories, family experiences, inventories, businesses, clubs and votes stay in their own worlds. Each community starts its own clock on first entry. Previously enrolled Eville players keep their existing session and save.

### Founders and verification

1. Every participant still needs an adult playtest account with the current eligibility statement; the fictional role is not proof of age. Choose a simulated role once per school (the two ETHS years share one cohort). No affiliation documents are requested. Operator access to the private SQLite world includes role claims and endorsements.
2. Each intended founder selects their role, opens **Founding cohort** and privately provides the displayed reference to the administrator. The administrator verifies four distinct participants per school independently. **Only the operator** sets `SCHOOL_FOUNDERS` to a JSON object keyed by `ETHS` and/or `GCHS`, each with an array of exactly four distinct 36-character lowercase hexadecimal references, in the environment of that same world. No shared invitation code or session belongs in this setting. Restart the service and reopen School universes. All four must match before that school's founding cohort is recorded. After checking all four, remove the setting; the saved designation is one-time and cannot be replaced by changing the environment. Never commit real references or the database. No founders are assigned by default.
3. Other applicants show three distinct verified members a fresh two-minute QR each, in person. Scan with the device camera and open in the signed-in browser. The member sees the game name, school and role and must explicitly confirm. Issuing another code replaces the last. Check endorsements after each scan. Codes are school-specific, single-use and not proof of physical proximity, real identity, unique people or institutional approval. The campus list is not populated by a nomination or a player payment. Localhost links work only on the same device.

**Billing (simulation only):** Phone → Billing (also in the planner and flip phone). One account-wide $1 USD or 1 USDC per Chicago calendar month, starting at enrollment or first server sync after upgrade. No real money, wallet, processor, penalties or access restrictions. With Auto-Pay off (the default), expand Payment history for previous unpaid months; with it on, a previous balance appears first. Confirm previous months individually or together. Pay ahead covers the next 1–12 future months, separate from this month. Simulated Auto-Pay covers an unpaid current month on activation and each new current month on server sync, skips prepaid months, never catches up after downtime and never includes virtual-school charges. Turn it off anytime. School fees remain in their own section, outside the monthly total.

**Registration and reporting:** Each universe starts a separate simulated $1 or 1 USDC honor notice due in 30 real days; it never touches game balances. Players can only simulate their own payments. Annual reports use real Chicago calendar years and simulated receipts, zero modeled processing costs, net and a 50% internal allocation. Actual remittances are zero. No future donation is promised.

Run `node --test`, `node browser.cjs`, `node campus-browser.cjs` and the existing focused browser suites. Campus browser tests exercise synthetic accounts and isolated temporary saves. `QR_TEST_DECODER` also enables independent decoding of the peer codes. No production founders are needed for these tests.

## School nominations

Phone → Schoolverse is an interest poll for invited adult playtesters, not a directory of verified students. Search submitted names, cities or regions. Live players may propose up to five schools and vote once per account per nomination. No fee, automatic vote, affiliation claim, official endorsement, or campus access. Use public institution details only. Names and places are user-submitted and unverified. Other players see counts and their own vote, not a roster. The private world stores nominator and voter IDs. No operator approval or payment flow is enabled.

Share nomination includes the player's reusable adult invitation plus a school identifier. It opens the nomination after registration or on a signed-in visit. Forward only to invited adults. Replacing the invitation disables future enrollment through that link. The poll is not evidence of identity or attendance.

## Student market

Phone → Money → Business → Student market. Pitch to Maple (demand), Pico (margin) and Kit (affordability). New funded stalls are listed automatically; older ventures remain private until listed by their owners. Listed game names, prices, grants, equity buyer, stock and shifts are visible to other students. Buy one item per stall with available school dollars; it goes into your backpack. A posted shift pays another student 20% of the remaining batch margin to sell it to simulated buyers. A competing sale changes the quote. Wages are paid before equity splits. No real payments or cash-outs.

The Fourth Estate and Fund screens offer a report of simulated market activity. In Fund → Vote on payouts, enrolled youth may cast one daily vote for 25%, 50% or 75% of lease income to go to dividends. The median (average of the middle two for even turnout) applies from the next school day until changed. Remaining income stays in the shared reserve for grants and equity.

## Family Souls

Phone → Soul → Me, Mom or Dad. Each parent answers to their own temperament, not the student’s Auto instructions. The parents share a bank of 30 adult situations in different orders. Shape them separately: each answer is final, Later keeps the current question, and the portrait appears only after completion. Parent questions are voluntary and do not change the student's daily prompt.

Married parents share fictional household finances. Employment, cash, assets, debt and daily bills are generated once, including for returning players. Both parents make daily budgeting decisions; older skipped days beyond 30 use baseline cash flow. Household accounts, private memories and answers stay on the server. In **Phone → Money → Home**, you can choose to disclose an outstanding registration balance and ask each parent once. A parent may pay some or all of the balance or suggest challenging it. Their response depends on temperament and cash available after reserving bills. This is not a real payment. `node family-browser.cjs` checks the mobile flow.

## Family calls and messages

Phone → Family opens separate Mom and Dad conversations and a group thread. Pick a message to send it; replies arrive on the next ten-second tick. In-game calls use immediate dialogue, not a microphone. Personal disclosures stay with their recipient unless you ask them to pass along your venture idea. Both parents hear group messages. They remember what you tell them and can follow up later. Asking for space pauses that parent's check-ins for a school day.

Check-ins alternate between parents, starting eight ticks after activation. Answer or decline from the map or Family. Unanswered calls leave a voicemail transcript after three ticks. An active call ends after six idle ticks. The latest 80 family events are kept per household, not shared with other players. These are fictional family conversations, not a messaging service between users.

## Sharing the adult playtest

The footer share icon opens a locally generated QR code (tap to enlarge), Copy link and native Share where available. Before enrollment this is only a public address; after enrollment it includes a personal invitation. Share privately with adults only. A loopback URL is only usable on that device; use the hosted game to invite someone on a different phone.

The invitation fragment substitutes for the code, not adult confirmation. Successful enrollments record the inviter’s player ID in the private world; the inviter sees only a total, not the recipient list. Failed attempts and clicks do not count. Links are reusable until replaced in Share. Replacement invalidates the previous link without affecting sessions or attribution. Rotating the operator code does not rotate personal invitations. Protect shared links and the database like invite codes. The QR encoder runs locally (`QR-LICENSE.md`); no remote QR service receives the link. Run `node share-browser.cjs` to exercise two independent player profiles; optionally set `QR_TEST_DECODER` to an absolute path to jsQR 1.4.0 for independent decoding.

## Explore Eville Middle

Hold left from Sunbeam Hall for the academic and athletics wings, or right for the creative wing and student plaza. Follow the floor signs and tap a door. The camera tracks your student; rooms open back onto the same corridor. Every new room has a classmate with a task. Boards in the makerspace, newsroom and commons lead to Clubs; the market opens student stalls and the venture center opens General Co-op. The other new boards display the schedule. Reload after an update to receive the new map and controls. `node movement-browser.cjs` checks touch steering, contextual actions, scrolling and doors on a phone-sized viewport.

### Maps, Backpack and personal lockers

New students start beside Pico at the four-way intersection of Cross Hall and Center Hall. Walk up to Sunbeam Hall, down to South Hall or across to the other wings. Returning students resume where they left off. Five north–south corridors link the main and south halls. Some rooms have a second entrance; you leave through the door you used.

Phone → Maps shows your private, saved exploration in this school. Walk up to a doorway to discover it. Areas you haven’t explored stay dark. Auto uses the same discovery rules when allowed to walk. Earlier visits count even if the old save has no hallway history. Drag the map, zoom, use Overview or Find me, then tap a pin and confirm or choose a discovered destination below. In Live mode your avatar walks there one step at a time. Tap the floor, use a movement key or open another screen to interrupt travel. Find your numbered locker via Maps or Backpack. Tap its gold tag, or stand directly in front to open it. Banks can serve multiple students; each has a private compartment. Store supplies, decorate the door, and read notes from classmates you have helped. Help June to collect a school store tote. Only simulated objects, preset notes and a pixel-art class photo are used; there is no player upload or free-text messaging.

## Development and Railway

Use one active checkout for all changes. The Railway development service deploys from GitHub `GuyWhoKnowsTheGuy/MegaSchool` on `main`, not from a separate deployment folder. Run `node --test` and `node browser.cjs` before publishing. Verify the deployed commit and served assets after a push. Keep local and hosted worlds separate; never commit a database, an invite or a deployment snapshot.

The hosted playtest uses the Dockerfile, HTTPS, an operator-supplied invite and a persistent volume at `/app/data`. Keep the service restricted to invited adults. The following loopback guidance applies to local play.

## Private deployment & tests

Use one unprivileged process per world, loopback only, on a trusted machine. Keep the working directory and `data/world.sqlite` on persistent private storage. Stop before copying for backup. Optional environment: `PORT`, `SCHOOL_DB` (path), `SCHOOL_INVITE` (override the generated test invite). Treat console output as private. Do not reverse proxy to the public internet. To test a connected Android development device privately, use `adb reverse tcp:4173 tcp:4173` and open localhost:4173 on that device. Remove forwarding after testing. Installation caches shell assets, never game responses. Play requires connectivity to the server; offline **representatives** do not need a connected browser.

- `node --test` runs domain, persistence and HTTP cases; leave port 4288 free.
- Optional browser check: install Google Chrome, `npm install --no-save --package-lock=false playwright@1.66.0`, then `node browser.cjs` (port 4287). Uses an isolated in-memory world, checks manifest and service worker, exercises keyboard, touch emulation, a club, ballot, closed-tab Auto and return, and saves screenshots under `data/screens/`.

This is not age assurance. The operator must invite adults only. Real cohort gates interaction; the simulated age never grants real access. A shared test invite does not enforce one account per person. Do not use sensitive data. Nicknames, club names and descriptions, historical candidate names and portraits, presence and aggregate outcomes are shared. Profiles, NPC interactions and ledgers are private to the player through the API, not encrypted against the operator. Rankings are stored server-side; small results can reveal choices. No minor access or public launch before age assurance, applicable parental consent, moderation, reporting, privacy and retention controls, secure authentication, abuse prevention, legal review and security testing.

## What would your student do?

Open **Soul** anytime to see progress and answer questions. The first **Question of the Day** waits for about a minute on the visible Live map in a session. The intro, conversations, dialogs and hidden tabs don’t count. Automatic questions wait for a pause in movement. Answering an automatic question returns you to play; answering from Soul returns you to Soul. After answering or choosing **Later**, the next automatic prompt is due in 24 real hours. Postponing leaves the same question available. Each student has 30 different situations. The final answer unlocks **How [name] Shows Up to Others** in Soul. Configure goals and permissions separately through **Phone → Auto** or the Live/Auto status.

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

NPCs speak on the map. Tap the text or press Enter to reveal the line immediately, then choose a response below the map. Escape or Goodbye ends the conversation. If a classmate walks out of range, approach them again. Reloading goes directly to the outstanding notice. Neither watching nor skipping acknowledges it. The opening uses local panel crops from [Commonwealth issue 1](https://guywhoknowstheguy.github.io/commonwealth/) (page 14 and pages 17–22); see ASSETS-LICENSE.md. The story gives the player a goal; fictional earnings now offset the balance.

## Registration notice

New students start at −200 FED in fictional school currency. OK acknowledges receipt, not agreement to pay. The private balance and due day remain on screen. The fee is due 30 school days after assessment. Returning Eville students never charged receive the same one-time fee on the next server sync, with existing earnings credited. Other campuses are unaffected. No real payment or exchange is possible.

Open design question: what happens on day 31 if the balance is unpaid? No penalties, restrictions or automatic payments are implemented.

## Simulation notes

- Browser Canvas 2D and JavaScript keep this small tile world build-free. Phaser would add a scene/physics runtime we do not need yet. A single Node authority serves the allowlisted shell and serialized JSON commands (`POST /play`, same origin, empty object = snapshot). SQLite atomically replaces one world snapshot per mutation. No multi-writer support. Polling every 1.5s, not synchronized action combat. Future clients can share command rules; version the transport and replace browser-specific auth before adding native clients. No Unreal components.
- Server clock: 10 seconds per step, eight steps per period, six periods per school day. A board year lasts one school day for testing; avatars stay sixth graders. Periods affect planning and Maple's location. On restart the clock and succession advance fully; agents replay at most 96 recent steps. Activity keeps 100 entries and public news 60; ledgers grow, so this snapshot design is for small worlds. No client clock control. A future separate human meta-ballot could propose a jump with notice, quorum, absent-player protection and a veto for unresolved commitments or open elections. No representative voting on time.
- `planner.mjs` implements a deterministic utility-based game AI, not a language model. The server prefilters actions using opt-in flags, social boundaries, proximity, the excluded room and prior work. A planner supplied to `open` gets a copy and may select an option key only. Invalid choices or exceptions fall back locally. No spending, outside contacts, commitments or voting tools. Memory includes encounters, daily completed tasks, goal progress and reflections. Values use limited keyword matching; notes are for review, not interpreted commands. Set explicit permissions. NPCs have authored lines, not generated dialogue. Membership approval means personally joining in Live mode.
- `society.mjs`: Each club elects its own president. The three founding clubs have seven scripted classmates and rotating nominees. Custom clubs start with the creator; members can nominate themselves. First Live ballot locks the slate and triggers scripted votes in founding clubs. The poll closes after six ticks or at day end. One vote per member; leaving cannot revoke it. More than half of active ballots wins. Skip exhausted ballots and eliminate the last-listed minimum on ties. Results retain candidate snapshots, totals and private ballot paths across school days and restarts, without a rolling history cutoff. No new election means the incumbent stays. Old Lantern membership and mural carry into STEAM Punks; old board votes are not presidential elections.
- **Phone → Money → Fund → Silver**: Each world starts with 5,000 endowed troy oz and new funds receive 100 FED operating cash. Existing funds retain their cash, investments and balances without retroactive earnings. Endowed ounces have no purchase price; gain, average cost and percentage yield are for purchased silver only. The calculator runs on a copy. No player can commit a trust purchase. No real assets, rights, payouts or investment offers are involved.
- `silver.mjs`: one shared SQLite history. The server samples XAG hourly, retries a failed reading after five minutes, and shows the last 720 verified observations, with gaps rather than invented history. With no verified quote, spot and valuation stay blank. No player data goes to the provider.
- `public/lease.js` and `coop.mjs`: provisional playtest terms, not representations of an outside program. New contracts default to 12 simulated months (`SCHOOL_LEASE_MONTHS`: 6 or 12) and 0.02 FED per oz per school day (`SCHOOL_LEASE_DAILY_CENTS`: positive integer, default 2). Each month is 30 school days. Daily payments are in arrears and the simulation repeats the terms at expiration. The rate stays fixed when the market moves. Additional whole ounces in the practice model participate from the next payment until the original expiration. With each payment a member-selected percentage (initially half) of each installment is divided equally among enrolled students aged 11–18; rounding and unallocated cash remain in the fund. Age 19 ends benefits, not ownership. Avatars do not yet age automatically. Each separate five-seat administrative roster rotates at the accelerated board-year clock; this does not accelerate the lease. Trust roles and the youth panel are a simulation, not legal or financial advice.
- The scripted youth panel requires a customer match, positive margin and affordable price. One approved venture per product per player. Its grant covers initial inventory, not personal expenses. Sell up to five units per stall per day; only the first five units are grant-covered. The optional first 10% sale matches a simulated 25 FED third-party offer if the asset fund can pay, otherwise the outside buyer purchases. Future profit shares follow ownership. No real funds, blockchain, deposits or withdrawals.
- The local and hosted RCV tutorial uses slides 20–24 from the supplied FairVote Illinois presentation (`public/rcv/20.png` through `24.png`; see ASSETS-LICENSE.md). Captions remain available if an image fails to load. `node clubs-browser.cjs` checks illustrated playback at phone and desktop widths. For an isolated PowerShell preview use `$env:SCHOOL_PREVIEW='1'; $env:SCHOOL_DB='data/clubs-preview.sqlite'; $env:PORT='4294'; node server.mjs` in a fresh shell at the project root, then open http://127.0.0.1:4294/. This uses a separate cookie.

## Jev and provenance

https://jevai.net/features/ identifies itself as a community resource. It describes structured decisions with confidence scores, not a durable school simulation. https://github.com/jev-ai/jev-agent-skill documents a typed API, account key and Choice/Score/Noul integration. GitHub reported no detected license for that skill; no redistribution grant or hosted data-processing terms were established in this review. No skill code was adopted, no service called with player data. A hosted decision classifier would still need local memory, time and authorization. A future consented adapter could rank permitted options outside the synchronous game loop.

Copyright 2026 Mega School contributors. Code: AGPL-3.0-only, no warranty; see LICENSE. Modified hosts must offer corresponding source to remote users; update the in-game source link to the actual version. Node.js (MIT with bundled notices) and built-in SQLite (public domain) are not vendored. Playwright (Apache-2.0) is optional test tooling. Original Canvas graphics, dialogue and locally drawn PNG icons; no external asset pack. See ASSETS-LICENSE.md, CONTRIBUTING.md and USER-CONTENT.md.

## Economics and stewardship status

Free play is the intention. Possible support: entirely optional $1/month or $12/year, never paid power, votes, or ledger credit. No payments implemented. The founder intends to transfer IP and economic ownership to a permanently youth-operated organization, with a proposed founder interest of approximately 10% of profits subject to legal and financial structuring. No transfer, profit entitlement or binding instrument is established here. The intended permanent model protects executive control by ages 11–18 and administration only by successive 18-year-olds against direct or indirect dilution.
