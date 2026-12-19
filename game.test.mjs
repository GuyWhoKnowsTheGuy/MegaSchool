import test from "node:test";
import assert from "node:assert/strict";
import { open } from "./server.mjs";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
const db = () => mkdtempSync(tmpdir() + "/school-") + "/test.sqlite";
const enroll = {
  op: "enroll",
  adult: true,
  eligibilityVersion: 1,
  name: "Fern",
  look: 1,
  invite: "test-only",
};
test("rename only your own student, keeping the same identity after restart", () => {
  const path = db(), g = open(path, "test-only", 0);
  const { key, state } = g.act("", enroll, 0);
  const other = g.act("", { ...enroll, name: "Sky" }, 0);
  const rename = (name) => g.act(key, { op: "rename", name, id: other.state.me.id }, 1);
  assert.equal(rename("Birch").state.me.name, "Birch");
  assert.throws(() => rename("sKy"), /taken/);
  assert.throws(() => rename("1bad"), /letters/);
  assert.throws(() => g.act("", { op: "rename", name: "Oak" }, 2));
  g.close();
  const next = open(path, "test-only", 3);
  const me = next.act(key, {}, 3).state.me;
  assert.equal(me.name, "Birch");
  assert.equal(me.id, state.me.id);
  assert.equal(next.act(other.key, {}, 3).state.me.name, "Sky");
  next.close();
});
test("only valid enrollment saves a private, server-timed eligibility record", () => {
  const path = db(),
    g = open(path, "test-only", 0);
  for (const bad of [
    { adult: false },
    { adult: "true" },
    { eligibilityVersion: undefined },
    { eligibilityVersion: 0 },
    { invite: "wrong" },
  ]) {
    assert.throws(() => g.act("", { ...enroll, ...bad }, 0));
  }
  const { key, state } = g.act(
    "",
    { ...enroll, acceptedAt: "fake", playerId: 999 },
    1234,
  );
  assert.ok(!JSON.stringify(state).includes("acceptedAt"));
  const other = g.act("", { ...enroll, name: "Cloud" }, 2345);
  assert.ok(!JSON.stringify(other.state).includes("acceptedAt"));
  g.act(key, { op: "mode", mode: "AI" }, 3000);
  g.close();
  const saved = new DatabaseSync(path, { readOnly: true });
  const world = JSON.parse(
    saved.prepare("SELECT body FROM world WHERE id=1").get().body,
  );
  saved.close();
  assert.equal(world.players.length, 2);
  assert.deepEqual(world.players[0].attestation, {
    playerId: state.me.id,
    version: 1,
    acceptedAt: "1970-01-01T00:00:01.234Z",
    wording:
      "I confirm that I am at least 18 years old and have been invited to participate in this playtest.",
  });
});
test("adult invite, persistent sixth grader and server movement", () => {
  const path = db(),
    g = open(path, "test-only", 0);
  assert.throws(() => g.act("", { ...enroll, adult: false }, 0));
  assert.throws(() => g.act("", { ...enroll, invite: "" }, 0));
  const { key, state } = g.act("", enroll, 0);
  assert.equal(state.me.grade, 6);
  assert.throws(() => g.act(key, { op: "move", dx: 3, dy: 0 }, 1));
  g.act(key, { op: "move", dx: -1, dy: 0 }, 200);
  g.close();
  const next = open(path, "test-only", 300);
  assert.equal(next.act(key, {}, 300).state.me.x, 7);
  next.close();
});
test("meet Pico, help once and visit the studio", () => {
  const g = open(":memory:", "test-only", 0),
    { key } = g.act("", enroll, 0);
  let now = 0;
  const doIt = (op, args = {}) =>
    g.act(key, { op, ...args }, (now += 150)).state;
  assert.equal(doIt("talk", { id: "Pico" }).me.friends.Pico, 1);
  assert.equal(doIt("help", { id: "Pico" }).me.ledger[0].actor, "Live");
  assert.throws(() => doIt("help", { id: "Pico" }));
  for (let i = 0; i < 6; i++) doIt("move", { dx: -1, dy: 0 });
  for (let i = 0; i < 3; i++) doIt("move", { dx: 0, dy: -1 });
  assert.equal(doIt("move", { dx: 0, dy: -1 }).me.room, 1);
  assert.throws(() => doIt("talk", { id: "Pico" }));
  g.close();
});
test("offline representative follows preferences and stops at approval, even across restart", () => {
  const path = db(),
    g = open(path, "test-only", 0),
    { key, state } = g.act("", enroll, 0);
  const soul = {
    ...state.me.soul,
    interest: "Art",
    goal: "Help",
    walk: true,
    help: true,
    chat: true,
    values: "Kindness",
  };
  g.act(key, { op: "soul", soul }, 0);
  g.act(key, { op: "mode", mode: "AI" }, 0);
  g.close();
  const next = open(path, "test-only", 0),
    p = next.act(key, {}, 160000).state.me;
  assert.equal(p.ledger.at(-1).with, "Tansy");
  assert.equal(p.ledger[0].actor, "AI");
  assert.ok(p.pending);
  assert.ok(p.progress > 0);
  assert.throws(() => next.act(key, { op: "move", dx: 0, dy: 1 }, 160000));
  const other = next.act("", { ...enroll, name: "Moss" }, 160000).state;
  assert.ok(!JSON.stringify(other).includes("Kindness"));
  assert.equal(other.people[0].mode, "AI");
  next.close();
});
test("voluntary club, shared mural, human-only ranked ballot, certification and age out", () => {
  const g = open(":memory:", "test-only", 0),
    { key } = g.act("", enroll, 0),
    b = g.act("", { ...enroll, name: "Lime" }, 0).key;
  const act = (op, data = {}, t = 0, k = key) =>
    g.act(k, { op, ...data }, t).state;
  const ballot = { club: 0, election: 0, rank: [2, 0, 1] };
  assert.throws(() => act("vote", ballot));
  act("join", { club: 0 });
  act("join", { club: 0 }, 0, b);
  act("project", { club: 0 });
  assert.equal(act("project", { club: 0 }, 0, b).clubs[0].tiles, 2);
  act("mode", { mode: "AI" });
  assert.throws(() => act("vote", ballot));
  act("mode", { mode: "Live" });
  assert.throws(() => act("vote", { ...ballot, rank: [2, 2] }));
  act("vote", ballot);
  assert.throws(() => act("vote", ballot));
  act("vote", { ...ballot, rank: [0, 2] }, 0, b);
  const result = act(null, {}, 70000).board;
  assert.equal(result.winner, 0);
  assert.equal(result.rounds.length, 3);
  assert.equal(result.seats[0].age, 18);
  const next = act(null, {}, 480000).board;
  assert.notEqual(next.seats[0].name, result.seats[0].name);
  assert.throws(() => act("vote", ballot, 480000));
  for (const y of [4, 8, 12, 16, 20, 21]) {
    const board = act(null, {}, 480000 * y).board;
    assert.ok(
      board.seats.filter((q) => q.age === 18).length >= Math.min(5, y / 4),
    );
  }
  g.close();
});
test("Live presence expires, greetings arrive, no profile leakage or stale manual control", () => {
  const g = open(":memory:", "test-only", 0),
    { key } = g.act("", enroll, 0),
    b = g.act("", { ...enroll, name: "Lime" }, 0).key;
  g.act(key, { op: "wave", id: 2 }, 0);
  assert.match(g.act(b, {}, 100).state.me.log[0].text, /Fern/);
  assert.equal(g.act(b, {}, 20000).state.people[0].mode, "Away");
  g.close();
});
test("untrusted planner cannot exceed permission; throwing planner falls back", () => {
  for (const planner of [
    () => ({ key: "vote" }),
    () => {
      throw Error();
    },
  ]) {
    const g = open(":memory:", "test-only", 0, planner),
      { key, state } = g.act("", enroll, 0);
    g.act(key, { op: "soul", soul: { ...state.me.soul, chat: true } }, 0);
    g.act(key, { op: "mode", mode: "AI" }, 0);
    const result = g.act(key, {}, 10000).state;
    assert.equal(result.me.log[0].type, "Conversation");
    assert.equal(result.me.ledger.length, 0);
    assert.equal(result.board.count, 0);
    g.close();
  }
});
import { runoff } from "./society.mjs";
test("a transferred preference changes the leading candidate", () => {
  const result = runoff([0, 1, 2], [[0], [0], [1], [1], [2, 1]]);
  assert.equal(result.winner, 1);
  assert.equal(result.rounds[1][1], 3);
});
test("new period moves a classmate; helping changes the next conversation", () => {
  const g = open(":memory:", "test-only", 0),
    { key, state } = g.act("", enroll, 0);
  g.act(key, { op: "help", id: "Pico" }, 0);
  const p = g.act(key, { op: "talk", id: "Pico" }, 0).state.me;
  assert.match(p.log[0].text, /in tune/);
  const studio = g.act(key, {}, 80000).state;
  assert.equal(studio.students.find((q) => q.name === "Maple").room, 1);
  assert.equal(state.students.find((q) => q.name === "Maple").room, 0);
  g.close();
});
import { spawn } from "node:child_process";
import { once } from "node:events";
test("HTTP host and origin gate, isolated private profiles, resume after process restart", async () => {
  const path = db(),
    origin = "http://127.0.0.1:4288";
  let proc;
  async function launch() {
    proc = spawn(process.execPath, ["server.mjs"], {
      env: {
        ...process.env,
        PORT: "4288",
        SCHOOL_DB: path,
        SCHOOL_INVITE: enroll.invite,
      },
    });
    return Promise.race([
      once(proc.stdout, "data"),
      once(proc, "exit").then(() => {
        throw Error("Port 4288 required");
      }),
    ]);
  }
  async function stop() {
    const exited = once(proc, "exit");
    proc.kill();
    await exited;
  }
  function post(a, cookie = "", from = origin) {
    return fetch(origin + "/play", {
      method: "POST",
      headers: { origin: from, cookie, "content-type": "application/json" },
      body: JSON.stringify(a),
    });
  }
  const [message] = await launch();
  try {
    assert.equal(message.toString().split(" ")[0], origin);
    assert.equal((await post({})).status, 403);
    assert.equal((await post(enroll, "", "https://example.org")).status, 403);
    assert.equal((await fetch(origin + "/data/world.sqlite")).status, 403);
    const r = await post(enroll);
    assert.equal(r.status, 200);
    const cookie = r.headers.get("set-cookie").split(";")[0];
    const { me } = await r.json();
    assert.equal(me.auth, undefined);
    await post(
      { op: "soul", soul: { ...me.soul, reflection: "private-check" } },
      cookie,
    );
    const other = await post({ ...enroll, name: "Nettle" });
    assert.equal(other.status, 200);
    assert.ok(!(await other.text()).includes("private-check"));
    await stop();
    await launch();
    assert.equal(
      (await (await post({}, cookie)).json()).me.soul.reflection,
      "private-check",
    );
  } finally {
    if (proc.exitCode === null) await stop();
  }
});
test("registration debits once; only acknowledgment clears the private notice", () => {
  const path = db(),
    start = 2 * 480000 + 50000;
  const g = open(path, "test-only", 0);
  const { key, state } = g.act(
    "",
    { ...enroll, balance: 999, dueDay: 1 },
    start,
  );
  const expected = { fee: 200, balance: -200, dueDay: 33, acknowledged: false };
  assert.deepEqual(state.me.account, expected);
  const peer = g.act("", { ...enroll, name: "Moss" }, start);
  assert.equal(peer.state.people[0].account, undefined);
  g.close();
  const next = open(path, "test-only", start);
  assert.deepEqual(
    next.act(key, {}, start + 480000).state.me.account,
    expected,
  );
  for (let i = 0; i < 2; i++)
    next.act(key, { op: "ackRegistration", balance: 0 }, start + 480000);
  assert.deepEqual(next.act(key, {}, start + 31 * 480000).state.me.account, {
    ...expected,
    acknowledged: true,
  });
  next.close();
});
