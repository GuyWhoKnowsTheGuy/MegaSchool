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

test("Family: student words stay in their thread, unchanged and unanswered",()=>{
  const path=mkdtempSync(tmpdir()+'/words-')+'/test.sqlite';
  const g=open(path,enroll.invite,0),{key}=g.act('',enroll,0);
  const act=(a,t=0)=>g.act(key,a,t*10000).state.me.phone;
  act({op:'ackRegistration'});
  const before=saved(path);
  const words=['  <b>Mom</b> 🌻\nsecond line  ','Outgoing call','I want to talk to both of you.'];
  ['Mom','Dad','Family'].forEach((thread,i)=>act({op:'familyText',thread,text:words[i]}));
  const phone=act({},3);
  assert.deepEqual(phone.events.map(e=>[e.thread,e.sender,e.text]),[['Mom','Me',words[0]],['Dad','Me',words[1]],['Family','Me',words[2]]]);
  assert.equal(phone.messages,undefined);assert.equal(phone.canRelay,undefined);
  const after=saved(path);assert.deepEqual(after.line.pending,[]);
  for(const name of ['Mom','Dad']){
    assert.deepEqual(before[name].memories,after[name].memories);assert.equal(before[name].trust,after[name].trust);
  }
  assert.ok(!JSON.stringify(g.act('',{...enroll,name:'Cedar'},30000).state).includes('second line'));
  g.close();const reopen=open(path,enroll.invite,0);
  assert.deepEqual(reopen.act(key,{},30000).state.me.phone.events,phone.events);reopen.close();
});

test('Family: validate free text, preserve check-ins and leave the last utterance to the student',()=>{
  const path=mkdtempSync(tmpdir()+'/contacts-')+'/test.sqlite';
  let g=open(path,enroll.invite,0);
  const {key}=g.act('',enroll,0);
  const act=(a={},tick=0)=>g.act(key,a,tick*10000).state.me;
  const chat=(thread,text)=>act({op:'familyText',thread,text});
  assert.throws(()=>chat('Mom','hi'));
  let phone=act({op:'ackRegistration'}).phone;
  assert.throws(()=>act({op:'familyText',thread:'Dad',topic:'hello'}));
  assert.throws(()=>chat('School','hi'));
  for(const bad of [' ','','a'.repeat(1001),null,{},23])assert.throws(()=>chat('Mom',bad));
  assert.equal(chat('Mom','a'.repeat(1000)).phone.events.at(-1).text.length,1000);
  assert.equal(act({}, 4).phone.ring, undefined);
  const ring = act({}, 8).phone.ring;
  assert.ok(ring);
  assert.throws(() => act({ op: "familyPick", id: -1, answer: true }, 8));
  phone = act({ op: "familyPick", id: ring.id, answer: false }, 8).phone;
  assert.ok(phone.events.some((e) => e.kind === "voicemail"));
  assert.throws(() => act({ op: "familyPick", id: ring.id, answer: true }, 8));
  g.close();
  g = open(path, enroll.invite, 0);
  phone = act({}, 60).phone;
  assert.ok(phone.events.some((e) => e.kind === "missed"));
  const next = act({}, 104).phone.ring;
  phone = act({ op: "familyPick", id: next.id, answer: true }, 104).phone;
  assert.equal(phone.call.thread, next.thread);
  assert.throws(() => act({ op: "familyCall", thread: "Dad" }, 104));
  phone = act(
    { op: "familySpeak", id: phone.call.id, thread:phone.call.thread, text:"I’ll see you later!" },
    104,
  ).phone;
  assert.equal(phone.events.at(-1).kind, "voice");
  assert.equal(phone.events.at(-1).sender,'Me');
  assert.equal(phone.events.at(-1).text,'I’ll see you later!');
  assert.throws(()=>act({op:'familySpeak',id:phone.call.id,thread:'Family',text:'hi'},104));
  assert.equal(
    act({ op: "familyEnd", id: phone.call.id }, 104).phone.call,
    undefined,
  );
  phone = act({ op: "familyCall", thread: "Dad" }, 104).phone;
  assert.equal(phone.call.thread, "Dad");
  assert.equal(act({}, 112).phone.call, undefined);
  assert.throws(() =>
    act({ op: "familySpeak", id: phone.call.id, thread:phone.call.thread, text:"I’ll see you later!" }, 112),
  );
  const other = g.act("", { ...enroll, name: "Cedar" }, 1120000).state;
  assert.ok(!other.people[0].phone && !other.people[0].household);
  assert.ok(
    !JSON.stringify(phone).match(/memories|trust|income|answers|bills/),
  );
  g.close();
});
