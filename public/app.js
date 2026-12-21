// AGPL-3.0-only
import { eligibility, eligibilityWarning } from "./eligibility.js";
import { paint, portrait, modeLabel } from "./art.js";
import { pilot, speech } from "./pilot.js";
let stopPilot, conversation, voice;
const $ = (id) => document.getElementById(id),
  dialog = document.querySelector("dialog"),
  content = $("content");
let s,
  look = 0,
  busy = 0,
  target = null,
  held = "",
  last = 0;
const el = (tag, text, parent = content) => {
  const e = document.createElement(tag);
  e.textContent = text;
  parent.append(e);
  return e;
};
function btn(text, fn, parent) {
  const b = el("button", text, parent);
  b.onclick = fn;
  return b;
}
function show(title) {
  endConversation();
  stop();
  content.replaceChildren();
  el("h2", title).id = "dialogTitle";
  dialog.scrollTop = 0;
  if (!dialog.open) dialog.showModal();
}
$("close").onclick = () => dialog.close();
function schoolOffice(question, ...paragraphs) {
  show("★ SCHOOL OFFICE");
  el("h3", question);
  for (const paragraph of paragraphs) el("p", paragraph);
  btn("Got it!", () => dialog.close()).className = "gold";
}
$("invite-help").onclick = () =>
  schoolOffice(
    "Where do I get my invitation code?",
    "Mega School is open to invited adult playtesters only. Ask the person who invited you for your code.",
    "Running the game yourself? In the PowerShell or terminal window where you started the game, copy the code after “adult test invite:”.",
  );
const adult = $("adult");
$("statement").textContent = eligibility.wording;
const adultHelp = $("invite-help").cloneNode(true);
adultHelp.id = "adult-help";
adultHelp.setAttribute("aria-label", "Eligibility help");
$("eligibility-row").append(adultHelp);
adultHelp.onclick = () =>
  schoolOffice(
    "Why do I need to confirm my age?",
    "Your character is a sixth grader, but you must be at least 18 in real life and invited to this playtest. Only check the box if both are true.",
    "When you join, we privately save the statement, its version, the date and time, and your player ID. Other players can’t see this record.",
  );
adult.oninvalid = (event) => {
  event.preventDefault();
  if (!$("name").validity.valid || !$("invite").validity.valid) return;
  adult.setAttribute("aria-invalid", "true");
  $("adult-warning").textContent = eligibilityWarning;
  adult.focus();
};
adult.onchange = () => {
  adult.removeAttribute("aria-invalid");
  $("adult-warning").textContent = "";
};
function error(msg) {
  if (dialog.open) el("p", msg);
  else $("error").textContent = msg;
}
let queue = Promise.resolve();
function send(op, args = {}, done) {
  busy++;
  queue = queue
    .then(async () => {
      const res = await fetch("/play", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op, ...args }),
      });
      if (!res.ok) {
        const message = await res.text();
        if (message === "Invite needed") {
          $("loading").hidden = true;
          $("start").hidden = false;
          $("play").hidden = true;
          closeDialog();
          endConversation();
          stop();
          s = null;
          return;
        }
        throw Error(message);
      }
      $("loading").hidden = true;
      const initial = !s;
      s = await res.json();
      $("start").hidden = true;
      $("play").hidden = false;
      $("error").textContent = "";
      if (op === "enroll" && s.me.account && !s.me.account.acknowledged && !stopPilot) {
        $("close").hidden = true;
        show("Commonwealth");
        stopPilot = pilot(dialog, content, () => {
          stopPilot = null;
          accountView(s.me.account);
        });
      }
      render();
      if (done) done();
      if (initial) welcome();
      if (!op && s.me.reflection?.due && (!s.me.reflection.firstPrompt || explored >= 60000) &&
          mapVisible() && !held && !target && busy === 1) askQuestion(false);
    })
    .catch((e) => { stop(); error(e.message); })
    .finally(() => (busy--));
  return queue;
}
const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
function closeDialog() {
  stopPilot?.();
  stopPilot = null;
  dialog.close();
  dialog.classList.remove("receipt", "replay");
  dialog.oncancel = null;
  $("close").hidden = false;
}
function accountView(account) {
  $("account").hidden = !account;
  if (!account) return;
  const { fee, balance, dueDay, acknowledged } = account;
  const left = dueDay - s.day;
  const due =
    left > 0
      ? `Due in ${left} ${left === 1 ? "day" : "days"} · Day ${dueDay}`
      : `Due: Day ${dueDay}`;
  const amount = dollars.format(balance);
  $("balance").textContent = amount;
  $("balance").classList.toggle("negative", balance < 0);
  $("deadline").textContent = due;
  if (stopPilot && (!acknowledged || dialog.classList.contains("replay"))) return;
  if (acknowledged) {
    if (stopPilot) closeDialog();
    if (dialog.classList.contains("receipt")) closeDialog();
    return;
  }
  if (!dialog.classList.contains("receipt")) {
    dialog.classList.add("receipt");
    $("close").hidden = true;
    dialog.oncancel = (event) => event.preventDefault();
    show("★ Eville Middle School");
    el("h3", "Welcome to sixth grade!");
    el("p", "Your registration is complete.");
    const bill = el("div", "");
    bill.className = "bill";
    el("span", "Registration fee", bill);
    el("span", dollars.format(fee), bill);
    el("span", "Available balance", bill);
    el("span", amount, bill).className = "negative";
    el("p", "").id = "notice-due";
    el("p", "Your first goal: find a way to pay the registration fee.");
    el("small", "In-game currency only");
    const ok = btn("OK", () => send("ackRegistration"));
    ok.className = "gold";
    ok.focus();
  }
  $("notice-due").textContent = due;
}
function welcome() {
  if (s.me.account && !s.me.account.acknowledged) return;
  if (s.me.mode === "AI") journal();
}
const ordinal = new Intl.PluralRules("en", { type: "ordinal" });
function gradeLabel(n) {
  return n + ({ one: "st", two: "nd", few: "rd" }[ordinal.select(n)] || "th");
}
function activityText(entry) {
  return entry.type === "Control" && entry.text === "Switched to AI"
    ? "Switched to Auto" : entry.text;
}
$("username").onclick = () => {
  show("Username");
  el("p", `${s.me.name} is the name other students see.`);
  btn("Change Username", () => {
    show("Change Username");
    const input = el("input", "", el("label", "New username"));
    input.value = s.me.name;
    input.maxLength = 12;
    el("p", "Use 2–12 letters or digits. Start with a letter.");
    const save = btn("Save Username", () => {
      save.disabled = true;
      send("rename", { name: input.value.trim() }, () => {
        if (input.isConnected) dialog.close();
      }).finally(() => { save.disabled = false; });
    });
    input.onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing) save.click();
    };
    input.select();
  });
};
$("grade").onclick = () => {
  show(gradeLabel(s.me.grade) + " Grade");
  el("p", "You're in sixth grade. Everyone stays in sixth grade during this playtest.");
};
function goLive() {
  send("mode", { mode: "Live" }, journal);
}
$("status").onclick = () => {
  show(modeLabel(s.me.mode));
  if (s.me.mode === "Live") {
    el("p", "You control your character. Switch to Auto to let your character act for you.");
    btn("Configure Auto", profile);
  } else {
    el("p", "Your character follows your instructions, even when you close the game.");
    btn("Edit Instructions", profile);
    btn("Go Live", goLive);
  }
};
const mode = btn(
  "Start Auto",
  () => {
    if (s.me.mode === "AI") goLive();
    else profile();
  },
  $("tools"),
);
btn("Soul", showSoul, $("tools"));
function profile() {
  show("Auto instructions");
  el(
    "small",
    "Choose goals and check only the actions you allow. Answers in Soul guide how your student acts.",
  );
  const fields = {};
  for (const [k, v] of Object.entries(s.me.soul)) {
    const label = el(
      "label",
      {
        avoid: "Never enter",
        conflict: "If a choice needs approval",
        values: "Values (kind, care, support, service favor helping)",
        reflection: "Reflection for my next review • notes only",
        walk: "Travel and explore",
        chat: "Talk with NPCs",
        help: "Help NPCs",
      }[k] || k.toUpperCase(),
    );
    const choices = s.choices[k],
      field = (fields[k] = el(choices ? "select" : "input", "", label));
    field.id = k;
    if (choices) for (const opt of choices) el("option", opt, field);
    if (typeof v === "boolean") {
      field.type = "checkbox";
      field.checked = v;
    } else {
      field.value = v;
      field.maxLength = 180;
    }
  }
  el(
    "p",
    "Solo blocks conversations and help. Votes and joining clubs always require you. Auto acts every 10 seconds while away.",
  );
  function save(start) {
    const soul = Object.fromEntries(
      Object.entries(fields).map(([k, e]) => [
        k,
        e.type === "checkbox" ? e.checked : e.value,
      ]),
    );
    send("soul", { soul }, () =>
      start
        ? send("mode", { mode: "AI" }, () => dialog.close())
        : dialog.close(),
    );
  }
  btn("Save", () => save(false));
  btn("Save & start Auto", () => save(true)).className = "gold";
}
portrait($("face"), 0);
$("look").onclick = () => portrait($("face"), (look = (look + 1) % 4));
$("start").onsubmit = (e) => {
  e.preventDefault();
  send(
    "enroll",
    {
      adult: adult.checked,
      eligibilityVersion: eligibility.version,
      invite: $("invite").value,
      name: $("name").value,
      look,
    },
    () => $("start").reset(),
  );
};
function nearby() {
  let p = s.me;
  return [...s.students, ...s.people].filter(
    (q) => q.room === p.room && Math.abs(q.x - p.x) + Math.abs(q.y - p.y) <= 2,
  );
}
function render() {
  const p = s.me;
  accountView(p.account);
  updatePartner();
  mode.textContent = p.mode === "AI" ? "Go Live" : "Start Auto";
  $("talk").disabled = p.mode === "AI";
  $("clock").textContent = `Day ${s.day} · ${s.time} · ${s.period}`;
  $("username").textContent = p.name;
  $("grade").textContent = gradeLabel(p.grade);
  $("status").textContent = modeLabel(p.mode);
  $("location").textContent = "◆ " + s.rooms[p.room];
  $("hint").textContent =
    p.mode === "AI"
      ? "Auto · " + (p.log.length ? activityText(p.log[0]) : "Watching")
      : nearby().length
        ? "Tap to walk · Talk to " +
          nearby()
            .map((q) => q.name)
            .join(", ")
        : p.room
          ? "Tap board for " +
            (p.room === 3 ? "clubs" : "schedule") +
            " · Exit ↓ HALL"
          : "Tap to walk · Tap a door or classmate";
}
function endConversation() {
  if (!conversation) return;
  conversation.window.box.remove();
  conversation = null;
  $("answers").replaceChildren();
  $("answers").hidden = true;
}
function converse(q, saved = false) {
  endConversation();
  stop();
  const done = s.me.helped[q.id] === s.day;
  try { voice ??= new AudioContext(); } catch { /* text only */ }
  const window = speech($("world"), q.name + " • NPC", done ? q.thanks : q.line, voice);
  const turn = conversation = {id:q.id, window, start:performance.now(), partner:q};
  const answers = $("answers");
  answers.hidden = false;
  if (saved) el("small", "Saved in your private notebook.", answers);
  if (!done) {
    const help = btn("Help " + q.name, () => {
      help.disabled = true;
      send("help", {id:q.id}, () => {
        if (conversation === turn) converse(q, true);
      }).finally(() => { help.disabled = false; });
    }, answers);
    help.className = "gold";
  }
  btn("Goodbye", () => { endConversation(); $("talk").focus(); }, answers);
  for (const b of answers.querySelectorAll("button")) b.disabled = true;
  window.box.tabIndex = 0;
  window.box.onclick = () => revealTurn(Infinity);
  updatePartner();
  window.box.focus({preventScroll:true});
  answers.scrollIntoView({block:"nearest"});
}
function revealTurn(now) {
  const turn = conversation;
  if (!turn || turn.ready) return;
  if (turn.window.reveal(Math.max(0,now-turn.start)/1000, now === Infinity)) {
    turn.ready = true;
    turn.window.box.classList.add("ready");
    for (const b of $("answers").querySelectorAll("button")) b.disabled = false;
  }
}
function updatePartner() {
  if (!conversation) return;
  const q = nearby().find(person => person.id === conversation.id);
  if (!q || s.me.mode !== "Live") return endConversation();
  conversation.partner = q;
  const map = $("map"), scale = map.clientWidth/map.width;
  const overlap = q.x === s.me.x && q.y === s.me.y;
  const x = q.x*24 + (overlap ? 2 : 12), y = Math.min(q.y,s.me.y)*24 - 4;
  const {box} = conversation.window;
  const top = y*scale - box.offsetHeight - 13;
  const bottom = (Math.max(q.y,s.me.y)*24+23)*scale + 13;
  const coversFace = s.students.concat(s.people).some(other =>
    other.room === q.room && other.id !== q.id && other.y < Math.min(s.me.y,q.y) &&
    (other.y*24+12)*scale > top && Math.abs(other.x-q.x)*24*scale < box.offsetWidth/2+8*scale);
  const below = top < 0 || (coversFace && bottom+box.offsetHeight < map.clientHeight);
  box.classList.toggle("below", below);
  conversation.window.place(map.clientLeft+x*scale, map.clientTop+y*scale);
  if (below) box.style.top = `${map.clientTop+bottom}px`;
}
new ResizeObserver(updatePartner).observe($("map"));
function talk(person) {
  stop();
  const list = person ? [person] : nearby();
  if (!list.length) {
    show("Say hello");
    el("p", "Move within two tiles of a student.");
    return;
  }
  function visit(q) {
    if (q.mode !== "NPC")
      return send("wave", { id: q.id }, () => dialog.close());
    dialog.close();
    send("talk", { id: q.id }, () => {
      if (!dialog.open && s.me.mode === "Live") converse(q);
    });
  }
  if (list.length === 1) visit(list[0]);
  else {
    show("Nearby");
    for (const q of list)
      btn((q.mode === "NPC" ? "Talk to " : "Wave to ") + q.name, () =>
        visit(q),
      );
  }
}
$("talk").onclick = () => talk();
const unlockedStories = [{
  title: "Commonwealth — Prologue",
  description: "One week before your first day at Eville Middle School.",
  play: pilot,
}];
function reflectionHeading(title) {
  show(title);
  const face = document.createElement('canvas');
  face.width = face.height = 128;
  face.setAttribute('aria-hidden','true');
  const heading = $('dialogTitle');
  heading.className = 'reflection-heading';
  heading.prepend(face);
  portrait(face, s.me.look);
  heading.tabIndex = -1;
  heading.focus();
}
function showSoul() {
  const {name, reflection:q} = s.me;
  reflectionHeading(`${name}’s Soul`);
  if (q.summary) {
    el('h3',`How ${name} Shows Up to Others`);
    const story = el('div','');
    story.className = 'reflection-story';
    for (const paragraph of q.summary) el('p',paragraph,story);
    return;
  }
  el('p',`Every answer helps shape how ${name} responds to the world.`);
  const progress = el('div','');
  progress.className = 'soul-progress';
  el('strong',`${q.answered} of ${q.total} questions answered`,progress);
  const bar = el('progress','',progress);
  bar.setAttribute('aria-label','Questions answered');
  bar.max = q.total;
  bar.value = q.answered;
  const more = btn(q.answered ? 'Answer another question' : 'Answer a question', () => askQuestion(true));
  more.className = 'gold';
  more.id = 'another-question';
}
function askQuestion(fromSoul) {
  const q = s.me.reflection;
  if (q.summary) return showSoul();
  $('close').hidden = true;
  const title = `What would ${s.me.name} do?`;
  reflectionHeading(fromSoul ? title : 'Question of the Day');
  if (!fromSoul) el('h3',title);
  el('p',q.prompt).className = 'situation';
  const group = el('div','');
  group.className = 'responses';
  q.options.forEach((text,choice) => btn(text, () => submit(choice), group));
  const later = btn('Later', () => submit());
  later.className = 'postpone';
  if (!fromSoul) el('small','One question a day. Answer more anytime in Soul.').className = 'daily-note';
  dialog.oncancel = event => { event.preventDefault(); later.click(); };
  function submit(choice) {
    const buttons = content.querySelectorAll('button');
    for (const b of buttons) b.disabled = true;
    const op = choice === undefined ? 'later' : 'answer';
    send(op, {id:q.id,choice}, () => {
      if (!group.isConnected) return;
      dialog.oncancel = null;
      $('close').hidden = false;
      if (s.me.reflection.summary) showSoul();
      else if (fromSoul) {
        showSoul();
        $('another-question').focus();
      } else closeDialog();
    }).then(() => {
      if (!group.isConnected) return;
      for (const b of buttons) b.disabled = false;
      $('close').hidden = false;
      dialog.oncancel = null;
    });
  }
}
function journal() {
  show(s.me.mode === "AI" ? "While away" : "Notebook");
  el("h3", "Story");
  for (const story of unlockedStories) {
    const entry = el("article", "");
    el("b", story.title, entry);
    el("p", story.description, entry);
    btn("Watch again", () => {
      $("close").hidden = true;
      show("Commonwealth");
      dialog.classList.add("replay");
      stopPilot = story.play(dialog, content, () => {
        stopPilot = null;
        dialog.classList.remove("replay");
        $("close").hidden = false;
        journal();
        $("close").focus();
      });
    }, entry);
  }
  el("small", `${s.me.soul.goal} · ${s.me.progress} Auto goal actions`);
  if (s.me.pending) {
    el("p", "Decision: join Lantern Club? Visit Clubs to approve.");
    btn("Decline", () => send("dismiss", {}, journal));
  }
  el(
    "p",
    "Encounters: " +
      Object.entries(s.me.friends)
        .map(([k, v]) => k + " × " + v)
        .join(", "),
  );
  el("h3", "Activity");
  for (const e of s.me.log.slice(0, 10))
    el("article", `Day ${e.day} ${e.time} · ${modeLabel(e.actor)} — ${activityText(e)} (${e.why})`);
  el("h3", "Private contributions");
  for (const e of s.me.ledger)
    el(
      "article",
      `Day ${e.day} · ${modeLabel(e.actor)} · Verified in game: ${e.verified} with ${e.with}. Feedback: “${e.feedback}”`,
    );
  if (s.me.log.length > 10) {
    el("h3", "Earlier activity");
    for (const e of s.me.log.slice(10))
      el(
        "article",
        `Day ${e.day} ${e.time} · ${modeLabel(e.actor)} — ${activityText(e)} (${e.why})`,
      );
  }
}
$("bag").onclick = journal;
const keys = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};
function step(k) {
  if (!s || dialog.open || s.me.mode !== "Live" || !Object.hasOwn(keys, k))
    return;
  const [dx, dy] = keys[k];
  last = performance.now();
  send("move", { dx, dy });
}
window.onkeydown = (e) => {
  if (conversation) {
    if (e.key === "Escape") endConversation();
    if (["Enter", " ", "e"].includes(e.key) && e.target === conversation?.window.box) {
      e.preventDefault();
      if (!conversation.ready) revealTurn(Infinity);
      else $("answers").querySelector("button:not(:disabled)")?.focus();
    }
    return;
  }
  if (!s || dialog.open || e.repeat || s.me.mode !== "Live") return;
  const k =
    { w: "ArrowUp", a: "ArrowLeft", s: "ArrowDown", d: "ArrowRight" }[e.key] ||
    e.key;
  if (Object.hasOwn(keys, k)) {
    e.preventDefault();
    target = null;
    held = k;
    step(k);
  } else if (e.key === "e") talk();
};
function stop() {
  held = "";
  target = null;
}
window.onkeyup = () => (held = "");
window.onblur = stop;
document.addEventListener("visibilitychange", stop);

// Search the current room only. Door transitions need one final outward step.
function direction(p, goal) {
  const open = [{ x: p.x, y: p.y }], seen = new Set([p.y * 17 + p.x]);
  for (const tile of open) {
    if (tile.x === goal.x && tile.y === goal.y) return tile.first;
    for (const [key, [dx, dy]] of Object.entries(keys)) {
      const x = tile.x + dx, y = tile.y + dy, id = y * 17 + x;
      if (x < 0 || x >= 17 || y < 3 || y > 9 || seen.has(id)) continue;
      if (p.room && (y === 5 || y === 8) &&
          ((x >= 2 && x <= 5) || (x >= 11 && x <= 14))) continue;
      seen.add(id);
      open.push({ x, y, first: tile.first || key });
    }
  }
}
function walk() {
  const p = s.me;
  if (dialog.open || p.mode !== "Live" || target.room !== p.room) return stop();
  if (target.person !== undefined) {
    const q = [...s.students, ...s.people].find(q => q.id === target.person);
    if (!q || q.room !== p.room) return stop();
    if (Math.abs(q.x-p.x) + Math.abs(q.y-p.y) <= 2) return talk(q);
    target.x = q.x;
    target.y = q.y;
  }
  if (p.x === target.x && p.y === target.y) {
    if (target.exit) step(target.exit);
    else stop();
    return;
  }
  const next = direction(p, target);
  if (next) step(next);
  else stop();
}
// Count foreground time on the live map, including pauses to look around.
// Never charge a suspended tab's entire frame gap to exploration.
let explored = 0, lastMapFrame;
function mapVisible() {
  return s?.me.mode === 'Live' && !document.hidden && !dialog.open && !conversation && !$('play').hidden;
}
function frame(t) {
  if (s?.me.reflection?.firstPrompt && mapVisible()) {
    if (lastMapFrame !== undefined) explored += Math.min(250, t - lastMapFrame);
    lastMapFrame = t;
  } else lastMapFrame = undefined;
  if (s) {
    if (held && !busy && t - last > 150) step(held);
    if (target && !busy && t - last > 115) walk();
    revealTurn(t);
    paint($("map"), s, t, target, conversation?.partner);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
send();
setInterval(() => {
  if (s && !busy && !held && !target) send();
}, 1500);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
function clubs() {
  show("Clubs");
  if (s.me.mode === "AI") el("p", "Go Live first to make decisions.");
  s.clubs.forEach((c, club) => {
    const row = el("article", "");
    el("h3", `${c.name} · ${c.count} members`, row);
    el("small", `Shared mosaic • ${c.tiles} tiles`, row);
    const canvas = el("canvas", "", row);
    canvas.width = 240;
    canvas.height = 36;
    const ctx = canvas.getContext("2d");
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle =
        i < c.tiles
          ? ["#80e4c2", "#ff9369", "#ffc653", "#a09efb"][i % 4]
          : "#252142";
      ctx.fillRect((i % 20) * 12, Math.floor(i / 20) * 12, 10, 10);
    }
    if (s.me.mode === "Live") {
      if (!c.joined)
        btn("Join " + c.name, () => send("join", { club }, clubs), row);
      else {
        if (!c.worked)
          btn("Paint a tile", () => send("project", { club }, clubs), row);
        else el("small", "Tile added today!", row);
        btn("Leave", () => send("leave", { club }, clubs), row);
      }
    }
    if (!club) btn("Election", () => election(), row).className = "gold";
  });
  if (s.me.mode === "Live") {
    const name = el("input", "");
    name.placeholder = "New club name";
    btn("Create & join", () => send("create", { name: name.value }, clubs));
  }
}
function election(rank = []) {
  const b = s.board;
  show("Lantern Club");
  el(
    "small",
    `Board year ${b.year} · ${b.seats.filter((q) => q.age === 18).length}/5 youth seats`,
  );
  el(
    "p",
    "Seat 1 · Rank 18-year-old candidates in preference order. Lowest tally drops; later listed loses ties. One human ballot per youth member.",
  );
  if (b.winner !== null) {
    el("h3", "Elected: " + b.candidates[b.winner].name);
    b.rounds.forEach((round, i) =>
      el(
        "article",
        "Round " +
          (i + 1) +
          " • " +
          Object.entries(round)
            .map(([k, v]) => b.candidates[k].name + ": " + v)
            .join(" / "),
      ),
    );
  } else {
    if (b.voted) el("h3", "Ballot received");
    if (b.close !== null)
      el("p", `Closes in ≤ ${(b.close - s.tick) * 10}s · ${b.count} ballots`);
    else
      el(
        "small",
        "First vote starts a 60s clock or until day end, whichever comes first.",
      );
    if (!b.voted && s.clubs[0].joined && s.me.mode === "Live") {
      el(
        "p",
        rank.map((i) => b.candidates[i].name).join(" → ") ||
          "Choose your first preference",
      );
      b.candidates.forEach((c, i) => {
        if (!rank.includes(i))
          btn(`${i + 1}. ${c.name}`, () => {
            if (s.board.year === b.year) election([...rank, i]);
            else election();
          });
      });
      if (rank.length) {
        btn("Reset", () => election());
        btn("Submit ranking", () =>
          send("vote", { club: 0, election: b.year, rank }, () => election()),
        ).className = "gold";
      }
    }
  }
  btn("Refresh results", () => send(undefined, {}, () => election()));
  el("h3", "Board");
  for (const q of b.seats) el("div", q.name + " · " + q.age);
  el("h3", "School news");
  for (const e of s.events.slice(0, 8)) el("article", e.type + " · " + e.text);
}
btn("Clubs", clubs, $("tools"));
$("map").onclick = (e) => {
  stop();
  if (!s || dialog.open) return;
  if (conversation) return revealTurn(Infinity);
  const map = $("map"), rect = map.getBoundingClientRect();
  const x = (e.clientX - rect.left - map.clientLeft) * map.width / map.clientWidth,
    y = (e.clientY - rect.top - map.clientTop) * map.height / map.clientHeight;
  const {room, mode} = s.me;
  if (room && y < 70 && x >= 130 && x <= 278) {
    if (room === 3) return clubs();
    show("Bell schedule");
    s.periods.forEach((p, i) => el("article", `${8 + i}:00 · ${p}`));
    return;
  }
  if (mode !== "Live") return;
  const door = s.doors.find(col => Math.abs(x - (col * 24 + 12)) <= 26);
  const person = [...s.students, ...s.people].find(q => q.room === room &&
    Math.abs(x - (q.x * 24 + 12)) <= 12 && y >= q.y * 24 - 18 && y < q.y * 24 + 24);
  if (!room && y < 79 && door !== undefined)
    target = { room, x: door, y: 3, exit: "ArrowUp" };
  else if (room && y >= 219 && Math.abs(x - 204) <= 36)
    target = { room, x: 8, y: 9, exit: "ArrowDown" };
  else if (person)
    target = { room, x: person.x, y: person.y, person: person.id };
  else if (y >= 72)
    target = { room, x: Math.floor(x / 24), y: Math.floor(y / 24) };
};