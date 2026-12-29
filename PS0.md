# P.S. 0

## Hosted district

With `SCHOOL_PUBLIC_HOST` set, P.S. 0 starts unassigned. No preview flag, local key, name, school claim, private invitation, or platform Admin cookie admits anyone. Use the normal authenticated `/admin` home → **Chief Admins**. Select **P.S. 0 district** and a registered Eville player by stable numeric ID, not by the displayed nickname. Verify the ID with the player (tap the username in Eville after acknowledging registration). **Appoint Chief** sets or replaces the current appointment. **Revoke Chief** removes it. Refresh appointments before retrying a stale change. The first appointment remains recorded as founder; only the current appointment grants access. Keep your game session: an ID is not a login or a recovery method. Do not enroll again to obtain access.

The appointed player opens **Phone → Schoolverse** (reopen the phone or refresh after appointment). Switch to the avatar’s current school, then **Phone → Schoolverse → God Mode**. The separate High camera is observation-only. Neither school accepts an independent appointment. All other players lack both cards and are refused by the server, including already-open tabs on their next request. Previously seen or saved screen contents cannot be recalled; background tabs recheck on return. This enforces one player account, not physical possession of the device. Never share a session.

The hosted district uses one SQLite journal (`district:PS0`), separate from per-account local previews. Its own sixth grader starts as River. The avatar, district choices, writing, relationships, NPCs, saves and timelines pass to the next Chief. **Do not put personal information in the district.** No Eville profile, preferences or questionnaire are copied in or out. Disposable practice is scoped to the appointment and timeline. No district is created for unassigned players. Revocation retains existing saves and stops pumping them while vacant; a running clock catches up from its retained anchor when assigned again. New districts start live (see below). The single-process pump only schedules this district on the host and yields between batches; synchronous SQLite saves and individual simulation steps can still block. Budget disk space and backups for growing histories. This is not a multi-replica scheduler or production load guarantee.

Other scopes are appointment records only. A district Chief is effective at each member school alongside any direct school Chief. The two independent private schools are keyed by school identity (a reset creates a different school). Titles do not change admission, billing, rosters, school verification, or platform permissions. Only P.S. 0 consumes an appointment for gameplay. The Admin dashboard enrollment totals do not count the district avatar.

Run `node --test chief.test.mjs` and `node chief-browser.cjs` (Playwright + Chrome) for synthetic public-host checks. The browser routes its test HTTPS origin to a disposable local server, not through a real TLS deployment.

## One district clock

Middle and High start together at the current Chicago second on first district access (including the Schoolverse summary). Like Eville they follow the school calendar, including closures and daylight saving time. A new district starts with no earlier student turns or memories. After that, the server processes intervening decisions even with no browser open. On restart it catches up from the saved clock; wait for simulation to finish before making changes.

In God Mode, **Pause** lasts until you resume that timeline, including across sign-out, loss of operator access and server restarts. **Resume 1:1** continues from the displayed time, not today's date. A running jump resumes at the destination on arrival; paused jumps stay paused. Travel before enrollment (as far back as August 24, 2026 at 7:30 AM Chicago) starts a fresh branch there, not an invented earlier history. **Reset** still starts paused at that August opening. Switching and restoring select frozen snapshots. These controls do not change Eville, private schools or real-world deadlines.

**Existing saves:** Old default pauses and deliberate pauses can have identical journal entries. Neither is silently resumed. To start today, choose **New live timeline** in God Mode. This starts a fresh avatar and student history at Chicago time and preserves the previous timeline and checkpoints. To keep playing the existing story from where it stopped, choose **Resume 1:1** instead.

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

In P.S. 0, Phone → Schoolverse → God Mode unlocks local controls for an hour. The key enables controls; the clock runs by default with or without it. Look up students by name, grade (`G8`) or locker (`#561`). Try 07:56:40 for locker visits, 08:00 for advisory and 08:16 for passing. Advancing runs the intervening school ticks and bell routines. Rewind, reset and restore start separate timelines. Existing futures stay saved. The forward limit is 31 days per trip. Existing P.S. 0 saves receive their population at first use; there are no fabricated memories for the time before this upgrade.

## The next school year

The broadcast calendar defines closures and bells but not a summer break or promotion date. P.S. 0 uses the anniversary of its August 24 opening: **07:30 Chicago time on the first school day on or after August 24**, before student decisions. A fresh timeline enrolls today; only subsequent crossings count. No extra holidays, retention, transfers or automatic graduation before that bell. The same rule runs on both sides of a comparison, through clock jumps, catch-up and rewinds.

Everyone advances together. Follow the same student by **name**, not by last year’s locker. At grade 9, switch to High through Schoolverse, with the same avatar and locker contents. After grade 12 the avatar graduates; school actions end, but the district continues. Search **God Mode → Follow high school** by name or `graduated` for alumni episodes. Dates before a move still belong to that student. Current memories can fade even when episodes remain.

Each year brings 187 new sixth graders with fresh personal histories and separate Soul draws. Some join a randomly selected older sibling’s household, some enter together as siblings, and others start as only children. Siblings share parents, budget and family history. They can meet at supper only while both are enrolled. The suffix on each incoming name identifies the intake. No outside intake tops up High: as larger opening cohorts graduate, High settles at four cohorts of 187. Comparisons reuse the intake’s family assignments and starting profiles, not later experiences.

Only the opening High cohort starts verified. Changing Middle grades or entering High clears verification, confirmations and founding places. Joined students keep their alias, fictional sex and history, update their band and become **Pending**. Promotion alone never teaches anyone about Tau. Look for invitations in **Phone → Inbox**, even at High. An unopened invitation still works after promotion and leads to your current community. Incoming ninth graders need the same three distinct verified High peers as any unverified tenth grader. Within High, verification and valid peer confirmations persist; graduates can no longer vouch. A year change cancels outstanding verification QR requests and replies.

`node --test ps0-years.test.mjs` exercises opening bells through graduation and beyond. `node ps0-years-browser.cjs` uses disposable Chrome and SQLite, skips the intervening terms in the fixture and runs the actual scheduler at each boundary. The final school meeting uses controlled positions and preferences.

## Scale and limits

[NCES CCD 2024–25 Table 4](https://nces.ed.gov/ccd/tables/202425_summary_4.asp) reports U.S. average sizes of 561 middle and 825 high school students. The grade allocation is a game choice: middle 187 per grade including the player, high 207/206/206/206. Only the local preview gives each account its own district. The cast uses existing school geometry replicated across six middle and nine high wings, with separate sections sharing a door, up to twelve NPC seats per section and the regular avatar seat. The avatar attends its home section; observation can follow other sections. There are no filler commuters or visits between campuses. Siblings can meet at home. Teachers are not counted as students.

The 1,385 NPCs have individual questionnaire results, goals, fading memories and long-term relationship counts. They use the shared planner on all 48 school ticks, not once per rendered frame. Timetables, passing lanes, locker stops and seating are scheduled; local social decisions and club destinations use the planner. Activities are simulated actions, not a generative dialogue service. The district clock does not change billing or real-time answer deadlines. Ordinary observation does not include NPC profiles or relationship histories.

In God Mode, search under **Observe middle school** or **Follow high school**, select a student, then tap **Inspect student**. Tap again for a fresh snapshot, even off air. Expand Soul answers, tendencies, acquaintances or memories. Encounter counts measure familiarity, not friendship. The displayed goal count is the number of matching actions, not a completion percentage. **Student episodes** → choose a date → **Recorded decisions** jumps to an earlier action. Reasons are exactly what the planner recorded, not every scoring input. Missing reasons or dates are not reconstructed from current preferences.

### Watch a recorded day

Off air, the avatar’s TV includes school and kitchen moments. For an earlier date, open **Phone → Schoolverse → My episodes**. In God Mode, select a student in either school and open **Student episodes**. Choose a date, play **My Episode**, or use **View original event** to find that exact moment in **Full Day**. The counter measures playback time; the screen shows the recorded clock. Gaps are skipped.

Scroll below or beside the TV and tap a timestamp in **My thoughts** to pause Full Day there. Chapters include titled conversations as well as private reactions. Lavender text is private, not dialogue. The event number distinguishes moments recorded in the same second. The event slider and **Recorded decisions** below the chapters use the same player. No words are filled in for silent encounters. Reopen dated episodes after a disconnect or timeline change. Locking God Mode closes student episodes, not your own.

### Families across the district

Open **Phone → Schoolverse → My family** in Middle. Your avatar has one or two randomly selected siblings. Some other students are only children. Find siblings in **God Mode → Inspect student** by school and locker number, not surname. Expand **Family**, then Mom or Dad to compare their jobs and individual Soul answers. Only an authorized inspector sees other households. Following someone on camera does not reveal their family.

Use **Phone → Soul** for your parents’ choices and **Phone → Family** for calls and messages. Your siblings share those same parents, not generated replacements. Their family history shows contact, not your words. Check the budget again after advancing one school day: parents’ answers influence spending and saving. The latest eight family events are shown. Old saves keep existing choices, finances and conversations without invented earlier events.

Sibling assignments stay fixed across timelines. New timelines start new households; rewinds and restores keep their earlier state. NPC-only households store two completed Souls and a starting budget once per fresh timeline; daily changes are calculated through the selected day when inspected. Run `node ps0-families-browser.cjs` for a disposable restart and two-school check.

### Supper at home

On school days, try **6:30 PM Chicago** (in God Mode set `2026-08-24T18:30`). Open **Phone → Schoolverse → Kitchen table**. Both campuses have been closed for 90 minutes. Travel home is off screen; the family sits together in one room, not at their last classroom positions. There’s another chance to talk while clearing up at **6:45 PM**. Supper ends at 7. There’s no supper scene on weekends or school holidays.

In Live, **Talk to** a sibling, **Answer** one who spoke to you, or just listen. Each child may speak once per course. You can accept or decline a homework invitation. Making a plan together can come up the following evening; it doesn't complete homework. In Auto, allow chat and try Connect. A preference for quiet, whom you trust, a question waiting for an answer and parents who encourage talking things over can all affect the choice. Siblings can stay silent. A person’s reasons are private. There are no calls to other households, classroom reports, contributions or school turns at the table.

Check **My episodes → Spoke at supper** or **Heard at supper**. In God Mode, use a sibling’s school and locker to **Inspect student** and open **Student episodes**, even off air. The recording shows only that student’s side, at the kitchen table. Names, portraits and words are recorded at the time. School and home share acquaintances, memories and relationships. Old saves don’t gain earlier meetings. `node ps0-supper-browser.cjs` runs a disposable Live/Auto example with a High sibling, including restart. `node --test --test-name-pattern=supper ps0.test.mjs` compares accelerated and one-second play. The benchmark counts actual NPC lines, not households expected to talk.

### What stays with you

Open **Phone → Schoolverse → Recent memories** in Middle for your avatar’s own snapshot, including Live and Auto actions. In God Mode, use **Inspect student** in either school. Expand **Lasting impressions** to see how someone feels about a classmate, even after the encounter itself is gone. Episodes are separate historical records. Watching them never refreshes a memory.

Try helping Pico at opening, then jump to 16:50. The place fades before the event itself. Routine activities normally last 6 school turns, familiar chats 14, introductions 36 and help 60. Another encounter reinforces the latest memory of that person; repeating a routine in the same remembered place can reinforce it too. No number of unrelated chats pushes an event out. A sense of trust can break a tie in favor of a permitted chat once the particular encounters are forgotten. Check **Recorded reason** or **My episodes**. Old snapshots keep their existing memories and counts, without reconstructing missing experiences or feelings. Run `node ps0-replay-browser.cjs` for the disposable browser check.

### When two encounters run together

If the last thing you remember doing with someone was helping or getting help, a later conversation can change how you remember that earlier meeting. Once the setting has faded, someone focused on **Connect** or **Familiar faces** can recall two chats instead. Another favor with that person can make them question the first memory, not recover its missing details. While both chats come to mind, that sense of familiarity can break a tie between permitted Auto choices. Live control stays yours. Neither the contribution ledger nor daily limits change.

Try **Familiar faces** and **Explore**, with chat and help enabled and walking off. Help Pico at opening, return to Cross Hall before closing, and talk to Pico at the next opening. Other encounters may change the result. Look in **Recent memories** for “I think…”. In **God Mode → Inspect avatar** or **Inspect student** at either school, expand **Recent memories** to compare a changed belief with the dated **Recorded** action. A missing recording (including older saves without a match) stays unavailable. Looking never teaches anyone what happened. `node ps0-recall-browser.cjs` runs a disposable example with fixed preferences and real encounters.

### When a first hello lingers

Try **Familiar faces** and introduce yourself to Pico at the August opening. Open **Phone → Schoolverse** for your own current concern, or use God Mode to follow and inspect a student in either school. A concern is separate from the latest thought: someone can be happy about help from one classmate while still worrying about how they sounded to another. A quiet student caught off guard by a first greeting can also worry. Only one first impression stays active at a time.

If still unresolved after four school turns, it can interrupt another activity in a room (**Still on my mind**, at most once per school day for that concern). On Auto it can tip a close choice toward talking again, but only among already permitted options. **Recorded reason** mentions the awkward hello only when it changed the winner. Another conversation or help with the same person can ease it (**Less worried now**). Missing someone is not a rejection; a worry fades after 96 school turns without a follow-up. Live control never initiates an action for you.

Use **My episodes** or **Student episodes** to follow the original introduction, distraction and any later decision and response by date. These are recorded moments, not a guaranteed sequence. `node ps0-concern-browser.cjs` exercises both schools with fixed preferences and a disposable database, including closed-tab advancement and restart. Set `PS_SHOTS` to an existing scratch directory to capture the views.

### Who I make time for

Open **Phone → Schoolverse → Relationships** in Middle, or use **Inspect avatar** or **Inspect student** in God Mode. Each entry is one person's view, with the reason and date of the change. Check **My episodes** or **Student episodes** for the original thought. A friend's opinion can be different. A name on an acquaintance list, repeated greetings in one direction or time apart alone cannot settle a relationship.

Try **Connect** and listen for a nearby student saying hello. Choosing to talk to or help someone you remember reaching out can start a friendship. Later support and a return visit can bring you closer. Choosing a close friend again on another day can make them your best friend. On Auto this draws you toward them more strongly than an ordinary friend, but only among permitted choices. Making time for two friends together can start a personal circle. Someone focused on connecting may then include the other friend rather than keep talking to the same person. That doesn't say how the other two feel about one another.

Repeated interruptions can grate on someone who wants time alone. A helper keen to meet new people may take an immediate return favor as competition. Someone who prefers to step away may avoid approaching them. Others may try talking instead of competing. One overture is not forgiveness: watch for a response, or for the same behavior to wear down trust. Reconciliation means a fresh start, not automatic friendship. Live decisions remain yours. No relationship grants new actions or changes daily limits.

`node --test relationships.test.mjs` checks these choices in local groups. `node ps0-relationships-browser.cjs` uses fixed preferences, not planted memories, in a disposable district. It plays a Live conversation and checks private perspectives and dated episodes across both schools, including a server restart.

### Butterflies

Try talking with a classmate at arrival, then catch up on a later school turn. In Middle, look under **Phone → Schoolverse → Private feelings** if someone has caught your eye. Noticing someone isn't a crush. Repeated meetings can change that, and a crush can grow, shift to someone else or fade. Only same-grade classmates outside your family are eligible. Each fictional cast has a hidden random draw for general appeal and separate personal impressions. These are unrelated to names, portraits, account information or real traits. The same cast carries across branches; what happens depends on the encounters on that timeline.

In Live, talk during arrival, lunch or after school and choose **Ask to play rock, paper, scissors** or just say goodbye. You don't need a crush to ask. If someone asks you, talk to them nearby that turn and choose **Play a round** or **No thanks**. Ignoring an invitation isn't an answer. A no ends further invitations from that person to you on this timeline. A yes is just a game. On Auto, looking forward to seeing someone can tip a permitted chat, while nerves or seeing them talking to someone else can make you hold back. Playing together can make the next hello easier.

**My episodes** records your own perspective. In God Mode use **Inspect avatar** or **Inspect student** and **Student episodes** to compare individual perspectives, including at High. Nobody learns a classmate's feelings by asking, playing or watching. `node --test ps0-crushes.test.mjs` checks both directions. `node ps0-crushes-browser.cjs` uses a disposable fixed cast and preferences to try an invitation, restart, branch and compare both schools.

### How I’m changing

Open **Phone → Schoolverse → How I’m changing**, or use **God Mode → Inspect avatar** or **Inspect student** in either school. Compare the Soul baseline with current tendencies and the chosen goal with a developing aspiration. The dated examples come from that person’s experiences, not a lookup in Replay. Existing saves start without assumed earlier influences.

The first conversation, favor or exploration someone chooses and the first conversation or favor they receive each day can count, including at supper. Patterns must recur on different days. Feeling caught off guard can draw someone toward exploring independently instead. Familiar and new company matter too. Only the latest five days with evidence count. A clear leading activity adds an aspiration bonus; a tie removes it. Different experiences can reverse the change. New grades carry it forward, but incoming students start fresh.

Try talking in Live on two school days, then allowing chat and help on Auto. In **My episodes** or **Student episodes → Recorded decisions**, look for **Changed choice**. Only when the same permitted options would have produced a different decision without these influences does the recording compare both choices. No particular outcome is guaranteed. Live stays manual; Soul answers, settings, permissions and daily limits don’t change. `node ps0-growth-browser.cjs` runs this example with controlled preferences and a restart.

### Hearing about Tau

Fresh Tau timelines have one established, verified community at High. Seventh and eighth graders have used Tau before, but their standing reset. Sixth graders start unaware. Traditional timelines have no Tau register or memberships. Older comparisons that shared Tau’s opening register get separate Traditional snapshots on load, leaving Tau records intact. Older saves without a scenario continue as Traditional; no one gains an invented history. This is fictional P.S. 0 only.

Try **Phone → Backpack → Campus wings → Wing 3** from Cross Hall at arrival. Talk to someone nearby or just listen. An outgoing seventh grader might mention last year’s projects. Eighth graders wait for someone familiar. At the **Kitchen table**, a sibling might bring it up, even one from High. They might criticize it, send an invitation or talk about something else entirely. Ordinary Auto need not be on. Hearing a comment does not give you an invitation.

Look under **Phone → Schoolverse → My episodes** for what was said and your own private reaction. **Phone → Inbox** holds only invitations actually received, as in-game links or QR codes. Viewing the inbox does not open an invitation, install anything, identify you or sign you up. Tau Auto is off. No external account or camera is needed.

In **God Mode → Start comparison**, two paused timelines share the August opening, students, households and starting preferences. Switch by pair number between **Tau** and **Traditional**. Each keeps its own clock, choices, episodes and Soul edits. Use the same locker number and time in **Inspect student**, or **Inspect avatar**, to compare lives. There’s no adoption goal. `node ps0-tau-browser.cjs` exercises both sources and restart with fixed preferences and sibling seats; `node ps0-benchmark.mjs` counts actual conversations by source and distinct sixth graders by experience in a fresh cast.

### Considering Tau

In Live, use **Phone → Inbox → Open Tau from …** on an actual invitation. You can also choose **Not now** or **Decline Tau**. Return through **Phone → Tau** to reconsider. All your invitations lead to your own grade community. **Read how Tau works** before choosing **Accept terms**. Check the generated character alias, grade community and fictional biological sex, then **Confirm character and join** or back out. Never provide personal details. No real app, account or camera is involved.

Pending means joined but unverified, even before a Middle community forms. It gives no standing, attendance, RSVP, organizing or voting rights. Talk to a nearby student in Live and choose **Share Tau invitation** for a follow-up chat (once a day, never twice to the same classmate). The confirmation means the invitation reached their inbox. Their decision is private. At the August opening you can return to Wing 1 to try this with Pico.

**Phone → Auto → Allow Tau Auto** is separate, off by default and reversible even during Auto. It lets the avatar weigh choices independently during discretionary Auto turns, not during Live, observation or class routines. Sharing still requires a permitted chat. **Turn off Tau Auto** stops future decisions without undoing any. Students can decline, hold off or join over several turns. Only the opening seventh and eighth graders start with prior Middle experience. Inspect a character’s Tau history in God Mode or use dated episodes for their reasons. `node ps0-tau-browser.cjs` exercises both invitation types, reconsideration, identity confirmation, permission changes, sharing and restart on a disposable fixture.

### Verifying a character

In a Tau timeline, P.S. 0 grades 6, 7 and 8 are separate communities. Grades 9–12 start together in one established High community. The first four distinct members of each Middle grade can be verified by any verified member just above them: High → 8 → 7 → 6. Even the first verified member can help the next grade. Scans don’t reserve places. After the fourth confirmation, all other applicants need three different verified members of their own community. Those confirmations never time out, but the members must still be eligible. There’s no special role for the first four.

Try **Phone → Tau → Show QR to …** in Live. This is a new verification QR, not an Inbox invitation. Meet someone who knows you. Wait together for 15 simulated seconds for their decision. Students passing through Cross Hall can move away too quickly; try a locker stop around **07:56:20** or a sibling at **18:30**. Use **Resume 1:1** if paused. A new code replaces the previous one. The code expires exactly 300 simulated seconds after showing, even if scanned later.

When a student shows you a QR, open **Phone → Tau → Scan QR from …**. Only the intended verifier can scan while nearby. Check the three fictional facts individually and choose **Confirm all three facts**, **Refuse verification**, or let the code expire. No real camera, external account or automatic sharing. A student may hesitate or refuse. **Allow Tau Auto** also permits these choices during discretionary Auto time. Verification does not grant voting, RSVP or event controls.

Check progress in **Phone → Tau** or **God Mode → Inspect student**. Episodes record actions and reasons, not verification facts. `node ps0-membership-browser.cjs` uses fixed preferences and sibling seats for the kitchen cascade and school QR, then adds three fixture members to isolate Live peer checks. `node --test ps0-membership.test.mjs ps0.test.mjs` includes the race for fourth and a three-peer journey across a restart and more than a week. `node ps0-benchmark.mjs` measures actual NPC choices without requiring any particular adoption level.

### Who helped whom?

Watch for a favor between two nearby students. You need to be within two tiles of **both**, with a clear view in the same section. At the edge of earshot you might mistake the nearer voice for the person offering help. Starting on a later school turn, talk to a different student nearby. In Live, **Share: …** starts a follow-up chat about the displayed favor; **Goodbye** leaves it unsaid. A student can also tell you something when you talk or they approach you. Check **Phone → Schoolverse → Reports and reputation** for what you remember. A report is a claim, not a contribution or an introduction.

On Auto and at both schools, an interest in the activity, an inclination to connect or trust in the listener can make a witness speak up in an eligible chat. Someone may keep quiet, credit the wrong person sincerely, or deliberately switch names to outshine a rival or win a friend’s favor. A believable account can tip a choice of whom to approach. Conflicting accounts of the same pair in the same turn can change who gets credit and make a source less convincing. Nobody repeats hearsay. Each student retains six accounts at most, notices at most one favor per turn, and can share a firsthand account once, within 48 school turns.

In **God Mode → Inspect student** (either school) or **Inspect avatar**, compare each belief with **Recorded**, taken from the original helper’s episode when available. **Student episodes** and **My episodes** retain the words actually shared, with the speaker’s reasons private to their own perspective. Viewing an episode never teaches a student anything. No prior stories are filled in for old saves.

`node --test reports.test.mjs` exercises local choices and conflicting evidence. `node ps0-reports-browser.cjs` fixes preferences in a disposable district: at 08:06 Fern can tell Rue about an earlier favor, then share on Auto at the next opening and hear Marcel’s account in Live. Without the fixed preferences, the participants and outcomes vary. Set `PS_SHOTS` to an existing scratch directory for screenshots.

Use `node ps0-benchmark.mjs` for a fresh temporary file, a complete 07:30-to-next-07:30 day, and measured setup, CPU, wall time, peak process RSS, file size and turn counts. The school breakdowns count directed ties and personal circles at the end, not all transitions or mutual pairs. This drives the actual scheduler without HTTP or UI pacing. The server yields between batches. SQLite saves are synchronous; full social snapshots, player frames and retained timelines consume increasing disk space. There is no automatic pruning. The benchmark is local, not a hosted load test.

`node --test population.test.mjs ps0.test.mjs ps0-http.test.mjs` checks enrollment, proximity, histories, clocks, migration and privacy. `node schoolverse-browser.cjs` needs Chrome and Playwright; set `PS_SHOTS` to an existing scratch directory for screenshots. The broader legacy `browser.cjs` requires `SCHOOL_REALTIME=0` and normally writes screenshots under `data/screens`.
