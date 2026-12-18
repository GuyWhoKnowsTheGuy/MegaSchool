// AGPL-3.0-only
import { paint, portrait } from "./art.js";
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
  stop();
  content.replaceChildren();
  el("h2", title);
  if (!dialog.open) dialog.showModal();
}
$("close").onclick = () => dialog.close();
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
          $("start").hidden = false;
          $("play").hidden = true;
          stop();
          s = null;
          return;
        }
        throw Error(message);
      }
      const initial = !s;
      s = await res.json();
      $("start").hidden = true;
      $("play").hidden = false;
      $("error").textContent = "";
      render();
      if (done) done();
      if (initial) welcome();
    })
    .catch((e) => { stop(); error(e.message); })
    .finally(() => (busy--));
  return queue;
}
function welcome() {
  if (s.me.mode === "AI") journal();
}
const mode = btn(
  "Start AI",
  () => {
    if (s.me.mode === "AI") send("mode", { mode: "Live" }, journal);
    else profile();
  },
  $("tools"),
);
btn("SOUL.md", profile, $("tools"));
function profile() {
  show("My SOUL.md");
  el(
    "small",
    "Private simulation instructions, not a personality assessment. Check only actions you allow.",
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
    "Solo blocks conversations and help. Votes and joining clubs always require you. AI acts every 10 seconds while away.",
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
  btn("Save & start AI", () => save(true)).className = "gold";
}
portrait($("face"), 0);
$("look").onclick = () => portrait($("face"), (look = (look + 1) % 4));
$("start").onsubmit = (e) => {
  e.preventDefault();
  send(
    "enroll",
    {
      adult: $("adult").checked,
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
  mode.textContent = p.mode === "AI" ? "Go live" : "Start AI";
  $("talk").disabled = p.mode === "AI";
  $("clock").textContent = `Day ${s.day} · ${s.time} · ${s.period}`;
  $("who").textContent = `${p.name} · G6 · ${p.mode}`;
  $("location").textContent = "◆ " + s.rooms[p.room];
  $("hint").textContent =
    p.mode === "AI"
      ? "AI · " + (p.log[0]?.text || "Watching")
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
    send("talk", { id: q.id }, () => {
      show(q.name + " • NPC");
      const done = s.me.helped[q.id] === s.day;
      el("p", done ? q.thanks : q.line);
      if (!done)
        btn("Help " + q.name, () =>
          send("help", { id: q.id }, () => {
            show("★ " + q.name);
            el("p", q.thanks);
            el("small", "Saved in your private notebook.");
          }),
        );
      btn("Goodbye", () => dialog.close());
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
function journal() {
  show(s.me.mode === "AI" ? "While away" : "Notebook");
  el("small", `${s.me.soul.goal} · ${s.me.progress} AI goal actions`);
  btn("Refine instructions", profile);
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
    el("article", `Day ${e.day} ${e.time} · ${e.actor} — ${e.text} (${e.why})`);
  el("h3", "Private contributions");
  for (const e of s.me.ledger)
    el(
      "article",
      `Day ${e.day} · ${e.actor} · Verified in game: ${e.verified} with ${e.with}. Feedback: “${e.feedback}”`,
    );
  if (s.me.log.length > 10) {
    el("h3", "Earlier activity");
    for (const e of s.me.log.slice(10))
      el(
        "article",
        `Day ${e.day} ${e.time} · ${e.actor} — ${e.text} (${e.why})`,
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
function frame(t) {
  if (s) {
    if (held && !busy && t - last > 150) step(held);
    if (target && !busy && t - last > 115) walk();
    paint($("map"), s, t, target);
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
  if (s.me.mode === "AI") el("p", "Go live first to make decisions.");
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
