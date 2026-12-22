// AGPL-3.0-only
import test from "node:test";
import assert from "node:assert/strict";
import { open } from "./server.mjs";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
const enroll = {
  op: "enroll",
  adult: true,
  eligibilityVersion: 1,
  invite: "test-only",
  name: "Moss",
  look: 0,
};
function saved(path) {
  const db = new DatabaseSync(path);
  const w = JSON.parse(db.prepare("SELECT body FROM world").get().body);
  db.close();
  return w.players[0].household;
}
test("Parent Souls: independent, irreversible, no early interpretation or leaked household", () => {
  const path = mkdtempSync(tmpdir() + "/family-") + "/test.sqlite";
  let g = open(path, enroll.invite, 0);
  const { key } = g.act("", enroll, 0);
  const act = (a = {}, t = 0) => g.act(key, a, t).state.me;
  assert.throws(() =>
    act({ op: "parentAnswer", parent: "Mom", id: "Mom-0", choice: 0 }),
  );
  const first = act({ op: "ackRegistration" });
  assert.deepEqual(Object.keys(first.family), ["Mom", "Dad"]);
  assert.equal(first.household, undefined);
  assert.notEqual(first.family.Mom.id, first.family.Dad.id);
  const invalid = {
    op: "parentAnswer",
    parent: "Mom",
    id: first.family.Mom.id,
    choice: 4,
  };
  for (const bad of [
    {},
    { choice: -1 },
    { choice: null },
    { choice: 0, parent: "Dad" },
    { parent: "__proto__", choice: 0 },
  ])
    assert.throws(() => act({ ...invalid, ...bad }));
  for (const parent of ["Mom", "Dad"]) {
    const seen = new Set();
    for (let i = 0; i < 30; i++) {
      const q = act().family[parent];
      assert.equal(q.answered, i);
      assert.equal(q.summary, undefined);
      assert.equal(new Set(q.options).size, 4);
      assert.match(q.prompt, new RegExp(parent));
      seen.add(q.prompt);
      const answer = { op: "parentAnswer", parent, id: q.id, choice: i % 4 };
      act(answer);
      assert.throws(() => act(answer));
      if (parent === "Mom")
        assert.deepEqual(act().family.Dad, first.family.Dad);
    }
    assert.equal(seen.size, 30);
    assert.match(act().family[parent].summary.join(" "), /You chose:/);
  }
  assert.deepEqual(act().reflection, first.reflection);
  const second = g.act("", { ...enroll, name: "Pine" }, 0).state;
  assert.equal(second.people[0].family, undefined);
  assert.equal(second.people[0].household, undefined);
  const family = act().family;
  g.close();
  const home = saved(path);
  assert.equal(home.married, true);
  assert.equal(home.Mom.answers.length, 30);
  g = open(path, enroll.invite, 0);
  assert.deepEqual(act().family, family);
  act({}, 480000);
  g.close();
  const tomorrow = saved(path);
  assert.equal(tomorrow.Mom.job, home.Mom.job);
  assert.equal(tomorrow.day, 1);
  for (const name of ["Mom", "Dad"]) {
    assert.ok(tomorrow[name].lastAction);
    assert.equal(tomorrow[name].fee, undefined);
  }
});
test("Fee disclosure reaches only the chosen parent, one grant per parent, owned savings constrain it", () => {
  const path = mkdtempSync(tmpdir() + "/fee-") + "/test.sqlite";
  const g = open(path, enroll.invite, 0);
  const { key } = g.act("", enroll, 0);
  const act = (a) => g.act(key, a, 0).state.me;
  const me = act({ op: "ackRegistration" });
  act({ op: "parentAnswer", parent: "Mom", id: me.family.Mom.id, choice: 0 });
  const ask = { op: "askFee", parent: "Mom", amount: 9999 };
  const reply = act(ask);
  assert.ok(reply.family.Mom.reply);
  assert.ok(reply.account.balance >= -200 && reply.account.balance <= 0);
  assert.throws(() => act(ask));
  g.close();
  const home = saved(path);
  assert.equal(home.Mom.fee, 20000);
  assert.equal(home.Dad.fee, undefined);
  assert.ok(home.cash >= 0);
  assert.equal(home.Mom.paid, Math.round((200 + reply.account.balance) * 100));
});

import { household, familyAction, advanceHome } from "./family.mjs";
test("Willingness and means are independent and neither parent can spend the reserved bills", () => {
  for (const [choice, cash, expected] of [
    [0, 30000, 20000],
    [1, 30000, 10000],
    [2, 30000, 2500],
    [3, 30000, 0],
    [0, 11000, 1000],
    [0, 0, 0],
  ]) {
    const p = { mode: "Live", account: { balance: -200, acknowledged: true } };
    const h = household(p, 0);
    Object.assign(h, { cash, bills: 10000 });
    familyAction(
      p,
      { op: "parentAnswer", id: "Mom-0", parent: "Mom", choice },
      assert.ok,
    );
    familyAction(p, { op: "askFee", parent: "Mom" }, assert.ok);
    assert.equal(h.Mom.paid, expected);
    assert.equal(h.cash, cash - expected);
    assert.equal(h.Dad.memories.length, 0);
    const same = structuredClone(h);
    advanceHome(h, 0);
    assert.deepEqual(h, same);
  }
});
