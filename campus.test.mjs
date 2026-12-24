// AGPL-3.0-only
import test from "node:test";
import assert from "node:assert/strict";
import { open } from "./server.mjs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
const old = "ETHS-v1975",
  now = "ETHS-v2026",
  gchs = "GCHS-v2005",
  day = 86400000;
test("Billing: current month only by default, voluntary arrears, prepay and account-wide Auto-Pay", () => {
  const { act, seed, restart, close } = setup();
  try {
    seed("ETHS");
    act(0, "enterRealm", { destination: old });
    const bill = (days, changes = {}, realm = "Eville") =>
      act(0, "billing", changes, realm, days * day).campuses.billing;
    const first = bill(0);
    assert.equal(first.auto, false);
    const { current } = bill(63); // Chicago: December 1969 to March 1970
    assert.equal(current, first.current + 3);
    const pay = { current, action: "pay", months: [current], unit: "USD" };
    assert.equal(bill(63, pay).receipts.length, 1);
    assert.throws(() => bill(63, pay));
    assert.throws(() => bill(63, { ...pay, months: [current-1,current-1] }));
    assert.throws(() => bill(63, { ...pay, months: [current+13] }));
    assert.throws(() => bill(63, { ...pay, current: current-1 }));
    const enable = { current, action: "auto", enabled: true, unit: "USDC" };
    assert.equal(bill(63, enable, old).receipts.length, 1);
    bill(63, { ...pay, months: [current+1,current+2] });
    restart();
    assert.equal(bill(100).receipts.length, 3);
    const next = bill(160, {}, old);
    assert.equal(next.receipts.length, 4);
    assert.equal(next.receipts.at(-1).unit, "USDC");
    assert.equal(next.receipts.at(-1).month, next.current);
    assert.ok(next.receipts.every(r=>r.month>=current));
    bill(160, { ...enable, current: next.current, enabled: false });
    assert.equal(bill(200).receipts.length, 4);
    assert.equal(bill(200, { ...pay, current: bill(200).current, months:[first.current] }).receipts.length, 5);
    assert.equal(act(1, "billing", {}, "Eville", 200*day).campuses.billing.receipts.length, 0);
    assert.equal(act(0).me.billing, undefined);
    assert.equal(act(0).me.account.balance, -200);
  } finally { close(); }
});
function setup() {
  const path = mkdtempSync(tmpdir() + "/eras-") + "/world.sqlite";
  const founders = {};
  let game = open(path, "test-only", 0, undefined, founders);
  const keys = [];
  function act(i, op, params = {}, realm = "Eville", time = 0) {
    return game.act(keys[i], { realm, op, ...params }, time).state;
  }
  for (let i = 0; i < 6; i++) {
    keys.push(
      game.act(
        "",
        {
          op: "enroll",
          name: "Pupil" + i,
          adult: true,
          eligibilityVersion: 1,
          invite: "test-only",
          look: i % 4,
        },
        0,
      ).key,
    );
    act(i, "ackRegistration");
  }
  function claim(i, school) {
    return act(i, "claimSchool", { school, kind: "Alumni" }).campuses.schools[
      school
    ].code;
  }
  function seed(school) {
    founders[school] = [0, 1, 2, 3].map((i) => claim(i, school));
    act(0, "campuses");
  }
  return {
    act,
    claim,
    seed,
    founders,
    close: () => game.close(),
    restart: () => {
      game.close();
      game = open(path, "test-only", 0);
    },
  };
}
test("School-scoped founding cohort, three distinct one-use QR confirmations and adult account gate", () => {
  const { act, claim, seed, founders, close } = setup();
  try {
    assert.throws(() =>
      act(0, "claimSchool", { school: "__proto__", kind: "Alumni" }),
    );
    assert.throws(() =>
      act(0, "claimSchool", { school: "ETHS", kind: "Admin" }),
    );
    assert.throws(() => act(0, "enterRealm", { destination: old }));
    seed("ETHS");
    assert.equal(act(0, "campuses").campuses.schools.ETHS.founder, true);
    claim(4, "ETHS");
    claim(4, "GCHS");
    const issue = () => act(4, "peerCode", { school: "ETHS" }).peer.code;
    const code = issue();
    assert.throws(() => act(4, "endorse", { code }));
    assert.throws(() => act(5, "endorse", { code }));
    assert.equal(act(0, "inspectPeer", { code }).peer.name, "Pupil4");
    assert.throws(() => act(0, "endorse", { code, confirmed: false }));
    act(0, "endorse", { code, confirmed: true });
    assert.throws(() => act(1, "endorse", { code, confirmed: true }));
    const next = issue();
    assert.throws(() => act(0, "endorse", { code: next, confirmed: true }));
    act(1, "endorse", { code: next, confirmed: true });
    assert.throws(() => act(4, "enterRealm", { destination: old }));
    const last = issue();
    assert.throws(() =>
      act(2, "endorse", { code: last, confirmed: true }, "Eville", 130000),
    );
    const fresh = act(4, "peerCode", { school: "ETHS" }, "Eville", 131000).peer
      .code;
    act(2, "endorse", { code: fresh, confirmed: true }, "Eville", 131000);
    assert.equal(act(4, "campuses").campuses.schools.ETHS.count, 3);
    assert.throws(() => act(4, "enterRealm", { destination: gchs }));
    assert.throws(() =>
      act(4, "claimSchool", { school: "ETHS", kind: "Current student" }),
    );
    assert.ok(!JSON.stringify(act(5)).includes(founders.ETHS[0]));
    assert.equal(act(4, "enterRealm", { destination: old }).campus.id, old);
  } finally {
    close();
  }
});
test("Four account Souls, private per-world progress, calendars and historic enrollment persist", () => {
  const { act, seed, restart, close } = setup();
  try {
    seed("ETHS");
    seed("GCHS");
    const home = act(0);
    act(0, "answer", { id: home.me.reflection.id, choice: 0 });
    act(0, "parentAnswer", {
      parent: "Mom",
      id: home.me.family.Mom.id,
      choice: 0,
    });
    const enter = (destination) => act(0, "enterRealm", { destination });
    const early = enter(old);
    assert.equal(early.me.grade, 9);
    assert.equal(early.campus.year, 1971);
    assert.equal(early.me.family.Mom.answered, 1);
    assert.equal(early.me.reflection.answered, 0);
    assert.equal(early.people.length, 0);
    assert.equal(early.me.account.balance, 0);
    assert.throws(() =>
      act(0, "familyText", { thread: "Mom", text: "hello" }, old),
    );
    act(0, "answer", { id: early.me.reflection.id, choice: 1 }, old);
    act(
      0,
      "parentAnswer",
      { parent: "Dad", id: early.me.family.Dad.id, choice: 0 },
      old,
    );
    act(0, "create", { name: "Chess Night" }, old);
    act(0, "help", { id: "Pico" }, old);
    const later = enter(now);
    assert.equal(later.campus.year, 2022);
    assert.equal(later.me.reflection.answered, 1);
    assert.equal(later.me.family.Dad.answered, 1);
    assert.equal(later.clubs.length, 3);
    assert.deepEqual(later.me.friends, {});
    assert.equal(enter(gchs).campus.year, 2001);
    assert.equal(act(0).me.family.Dad.answered, 1);
    assert.equal(act(0).me.account.balance, -200);
    assert.equal(act(0).me.reflection.answered, 1);
    assert.equal(act(0).clubs.length, 3);
    assert.equal(act(0, undefined, {}, old).clubs.length, 4);
    assert.throws(() => act(1, "move", { dx: 1, dy: 0 }, old));
    assert.throws(() => act(0, "move", { dx: 1, dy: 0 }, "__proto__"));
    assert.throws(() => act(0, "advanceGrade", {}, now));
    for (let i = 0; i < 4; i++) {
      const time = i * 480000;
      if (i) act(0, "help", { id: "Pico" }, old, time);
      const result = act(0, "advanceGrade", {}, old, time + 480000);
      assert.equal(result.me.grade, Math.min(12, i + 10));
      assert.throws(() => act(0, "advanceGrade", {}, old, time + 480000));
    }
    restart();
    const result = act(0, undefined, {}, old, day * 31);
    assert.equal(result.campus.graduated, true);
    assert.equal(result.campus.year, 1975);
    assert.equal(result.campus.registration.due, 30 * day);
    assert.equal(result.campus.registration.paid, false);
    assert.equal(act(0, "move", { dx: 1, dy: 0 }, old, day * 31).me.x, 9);
    assert.equal(act(0, undefined, {}, now, day * 31).me.grade, 9);
    assert.equal(
      act(0, undefined, {}, old, day * 31).me.family.Dad.answered,
      1,
    );
    assert.equal(
      act(0, undefined, {}, gchs, day * 31).me.reflection.answered,
      1,
    );
  } finally {
    close();
  }
});
test("Virtual school fees are self-only; no sponsorship or admission by payment", () => {
  const { act, seed, close } = setup();
  try {
    seed("ETHS");
    act(0, "enterRealm", { destination: old });
    assert.throws(() => act(0, "requestSponsor", { destination: old }));
    assert.throws(() => act(5, "enterRealm", { destination: old, paid: true }));
    const before = act(0, "campuses").campuses;
    const view = act(5, "campuses").campuses.worlds.find(q => q.id === old);
    assert.equal("waiting" in view || "request" in view, false);
    assert.throws(() => act(5, "honor", { destination: old }));
    const result = act(0, "honor", { destination: old }).campuses;
    assert.equal(result.reports[old][0].gross, 100);
    assert.equal(result.reports[old][0].allocated, 50);
    assert.equal(result.reports[old][0].remitted, 0);
    assert.equal(result.reports[old][0].costs, 0);
    assert.equal(before.reports[old][0].gross, 0);
    assert.throws(() => act(5, "sponsor", { destination: old }));
    assert.throws(() => act(0, "honor", { destination: old }));
    assert.throws(() => act(5, undefined, {}, old));
    const paid = act(0, undefined, {}, old);
    assert.equal(paid.campus.registration.paid, true);
    assert.equal(paid.me.account.balance, 0);
    assert.equal(act(5).me.account.balance, -200);
    assert.equal(
      act(0, "enterRealm", { destination: now }).campus.registration.paid,
      false,
    );
    assert.equal(
      act(0, "honor", { destination: now }).campuses.reports[now][0].gross,
      100,
    );
  } finally {
    close();
  }
});

test("A different walkable plan per era, distinct rooms, private clubs, separate wallets and completed comparisons", () => {
  const { act, seed, close } = setup();
  try {
    seed("ETHS");
    seed("GCHS");
    const plans = new Set();
    for (const dest of [old, gchs, now]) {
      const start = act(0, "enterRealm", { destination: dest });
      plans.add(start.doors.join());
      assert.equal(new Set(start.doors).size, 20);
      let p = start.me,
        t = 0;
      const move = (dx, dy) =>
        (p = act(0, "move", { dx, dy }, dest, (t += 100)).me);
      assert.deepEqual([p.x,p.y],[8,15]);
      for (let i = 0; i < 12; i++) move(0, -1);
      if(dest===old){
        while(p.x!==p.locker.x)move(Math.sign(p.locker.x-p.x),0);
        const letter={thread:'Mom',text:'I wrote this at my locker.'};
        const sent=act(0,'familyText',letter,dest,t).me.phone.events.at(-1);
        assert.equal(sent.text,letter.text);assert.equal(sent.kind,'letter');
        assert.throws(()=>act(0,'familyText',{...letter,thread:'Family'},dest,t));
      }
      for (const x of [...start.doors].sort((a, b) => a - b)) {
        const steps = Math.abs(x - p.x);
        for (let j = 0; j < steps; j++) move(Math.sign(x - p.x), 0);
        move(0, -1);
        assert.equal(p.room, start.doors.indexOf(x) + 1);
        move(0, 1);
        move(0, 1);
        assert.equal(p.x, x);
      }
    }
    assert.equal(plans.size, 3);
    act(0, "pitch", { product: 0, customer: 0, price: 12 }, gchs);
    act(0, "sell", {}, gchs);
    assert.equal(act(0, undefined, {}, now).coop.ventures.length, 0);
    assert.equal(act(0, undefined, {}, now).me.account.balance, 0);
    assert.equal(act(0, undefined, {}, gchs).me.account.balance, 60);
    for (const dest of ["Eville", old]) {
      let s = act(0, undefined, {}, dest);
      for (let i = 0; i < 30; i++) {
        assert.equal(s.me.comparison, undefined);
        s = act(
          0,
          "answer",
          { id: s.me.reflection.id, choice: dest === "Eville" ? 0 : 1 },
          dest,
        );
      }
    }
    assert.equal(act(0, undefined, {}, now).me.comparison.length, 30);
    assert.equal(
      act(0).me.comparison[0].past,
      act(0, undefined, {}, gchs).me.comparison[0].past,
    );
    assert.equal(act(1).me.comparison, undefined);
  } finally {
    close();
  }
});

test("A founder flag in a request cannot cross the bootstrap boundary; private family details stay at home", () => {
  const { act, claim, seed, close } = setup();
  try {
    const code = claim(0, "ETHS");
    assert.equal(
      act(0, "campuses", { founder: true, confirmed: true }).campuses.schools
        .ETHS.verified,
      false,
    );
    assert.throws(() =>
      act(0, "enterRealm", { destination: old, admin: true, founder: true }),
    );
    assert.throws(() => act(1, "inspectPeer", { code }));
    seed("GCHS");
    act(0, "enterRealm", { destination: gchs });
    act(0, "familyText", { thread: "Mom", text: "A rough day" }, gchs);
    act(0, "create", { name: "Old radio" }, gchs);
    act(0, "parentAnswer", { parent: "Mom", id: "Mom-0", choice: 2 }, gchs);
    const home = act(0, undefined, {}, "Eville", 10000);
    assert.equal(home.me.family.Mom.answered, 1);
    assert.equal(home.me.phone.events.length, 0);
    assert.equal(
      home.clubs.some((q) => q.name === "Old radio"),
      false,
    );
    const other = act(1, "enterRealm", { destination: gchs }, "Eville", 10000);
    assert.ok(other.clubs.some((q) => q.name === "Old radio"));
    assert.equal(other.people.length, 1);
    assert.equal(other.people[0].registration, undefined);
    assert.equal(other.me.family.Mom.answered, 0);
    assert.equal(other.me.phone.events.length, 0);
    assert.ok(!JSON.stringify(other).includes(code));
  } finally {
    close();
  }
});
