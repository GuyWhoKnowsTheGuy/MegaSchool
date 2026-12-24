import test from "node:test";
import assert from "node:assert/strict";
import { open } from "./server.mjs";
import { discoveries } from "./public/halls.js";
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
  for (let i = 0; i < 9; i++) doIt("move", { dx:0, dy:-1 });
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
    p = next.act(key, {}, 250000).state.me;
  assert.equal(p.ledger.at(-1).with, "Tansy");
  assert.equal(p.ledger[0].actor, "AI");
  assert.ok(p.pending);
  assert.ok(p.progress > 0);
  assert.throws(() => next.act(key, { op: "move", dx: 0, dy: 1 }, 250000));
  const other = next.act("", { ...enroll, name: "Moss" }, 250000).state;
  assert.ok(!JSON.stringify(other).includes("Kindness"));
  assert.equal(other.people[0].mode, "AI");
  next.close();
});
test("voluntary club, shared mural, club president with NPC ballots, certification and age out", () => {
  const g = open(":memory:", "test-only", 0),
    { key } = g.act("", enroll, 0),
    b = g.act("", { ...enroll, name: "Lime" }, 0).key;
  const act = (op, data = {}, t = 0, k = key) =>
    g.act(k, { op, ...data }, t).state;
  assert.deepEqual(act(null).clubs.map(c=>c.name), ['STEAM Punks','The Fourth Estate','The Side Hustlers']);
  const custom = act('create',{name:'Kite Crew',description:'Fly a kite'}).clubs[3];
  assert.ok(custom.joined && custom.description==='Fly a kite');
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
  const result = act(null, {}, 70000).clubs[0];
  const first = result.history[0];
  assert.equal(first.count,9);
  assert.ok(first.rounds.length>=2);
  assert.equal(result.president.name,first.candidates[first.winner].name);
  assert.equal(first.mine[0],2);
  assert.equal(act(null,{},70000,b).clubs[0].history[0].mine[0],0);
  assert.ok(!JSON.stringify(result).includes('ballots'));
  assert.deepEqual(act(null,{},480000).clubs[0].history[0],first);
  assert.throws(() => act("vote", ballot, 480000));
  for (const y of [4, 8, 12, 16, 20, 21]) {
    for(const board of act(null, {}, 480000 * y).coop.trusts)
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
    assert.ok(result.clubs.every(c=>c.race.count===0));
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
const day = 480000;
test("Eville backfills missing registration once and credits existing earnings", () => {
  const path = db(), now = day * 4;
  const g = open(path, "test-only", 0);
  const keys = ["Jerome", "Moss", "Fern", "Ash"].map(name =>
    g.act("", { ...enroll, name }, now).key);
  g.close();
  const raw = new DatabaseSync(path);
  const w = JSON.parse(raw.prepare("SELECT body FROM world").get().body);
  delete w.players[0].account;
  w.players[1].account = { fee: 0, balance: 24.37, acknowledged: true, dueDay: null };
  const paid = w.players[2].account = { fee: 200, balance: 5, acknowledged: true, dueDay: 12 };
  const outstanding = w.players[3].account;
  raw.prepare("UPDATE world SET body=? WHERE id=1").run(JSON.stringify(w));
  raw.close();
  const server = open(path, "test-only", now);
  server.act("", null, now);
  server.close();
  const reopened = open(path, "test-only", now + day);
  try {
    const expected = { fee: 200, balance: -200, dueDay: 35, acknowledged: false };
    assert.deepEqual(keys.map(key => reopened.act(key, {}, now + day).state.me.account),
      [expected, { ...expected, balance: -175.63 }, paid, outstanding]);
  } finally { reopened.close(); }
});
test("General Co-op: voluntary, no club, private dividends pay registration, stop on exit", () => {
  const path = db(),
    g = open(path, "test-only", 0);
  const { key, state } = g.act("", enroll, 0);
  const peer = g.act("", { ...enroll, name: "Oak" }, 0).key;
  assert.equal(state.coop?.member, false);
  assert.equal(g.act(key, { op: "optIn" }, 0).state.coop.member, true);
  assert.throws(() => g.act(key, { op: "optIn" }, 0));
  g.close();
  const h = open(path, "test-only", 0);
  const paid = h.act(key, {}, day * 6).state;
  assert.ok(paid.me.account.balance >= 0);
  assert.equal(h.act(peer, {}, day * 6).state.me.account.balance, -200);
  assert.deepEqual(
    paid.coop.trusts.map((t) => t.seats.filter((s) => s.age === 18).length),
    [1, 1],
  );
  h.act(key, { op: "optOut" }, day * 6);
  assert.equal(
    h.act(key, {}, 20 * day).state.me.account.balance,
    paid.me.account.balance,
  );
  h.close();
});
test("Pitch to youth, earn from sales, match the first equity offer, keep ownership on aging out", () => {
  const path = db(),
    g = open(path, "test-only", 0),
    { key } = g.act("", enroll, 0);
  const act = (op, args = {}, t = 0) => g.act(key, { op, ...args }, t).state;
  const pitch = { product: 0, customer: 1, price: 4 };
  assert.equal(act("pitch", pitch).coop.business.approved, false);
  const approved = act("pitch", { ...pitch, customer: 0, price: 12 });
  assert.equal(approved.coop.business.approved, true);
  assert.equal(approved.me.account.balance, -200);
  assert.equal(approved.coop.business.owned, 100);
  assert.throws(() => act("pitch", pitch));
  assert.throws(() => act("offer"));
  const sold = act("sell");
  assert.equal(sold.me.account.balance, -140);
  assert.throws(() => act("sell"));
  const sale = act("offer").coop.business;
  assert.equal(sale.owned, 90);
  assert.equal(sale.buyer, "General Co-op");
  assert.throws(() => act("offer"));
  act("optIn");
  g.close();
  const raw = new DatabaseSync(path),
    w = JSON.parse(raw.prepare("SELECT body FROM world").get().body);
  w.players[0].age = 19;
  raw.prepare("UPDATE world SET body=?").run(JSON.stringify(w));
  raw.close();
  const h = open(path, "test-only", 0),
    s = h.act(key, {}, 2 * day).state;
  assert.equal(s.coop.member, false);
  assert.equal(s.coop.business.owned, 90);
  assert.equal(s.me.dividends, undefined);
  assert.throws(() => h.act(key, { op: "optIn" }, 2 * day));
  h.close();
});
test("Custom club: winning player, transferred and exhausted ballots survive restart without exposing private votes", () => {
  const path = db(),
    g = open(path, "test-only", 0);
  const keys = ["Ada", "Bex", "Cam", "Dee", "Eli", "Flo", "Gia"].map(
    (name) => g.act("", { ...enroll, name }, 0).key,
  );
  const act = (i, op, args = {}) =>
    g.act(keys[i], { op, club: 3, election: 0, ...args }, 0).state;
  act(0, "create", { name: "Zine Lab" });
  for (let i = 1; i < 6; i++) act(i, "join");
  for (let i = 0; i < 3; i++) act(i, "stand");
  [[0], [0], [1], [1], [2, 1], [2]].forEach((rank, i) =>
    act(i, "vote", { rank }),
  );
  act(4, "leave");
  g.close();
  const h = open(path, "test-only", 0);
  const replay = (i) => h.act(keys[i], {}, day * 10).state.clubs[3].history[0];
  assert.equal(replay(4).candidates[replay(4).winner].name, "Bex");
  assert.deepEqual(replay(4).mine, [2, 1]);
  assert.deepEqual(replay(5).mine, [2, null]);
  assert.equal(replay(6).mine, undefined);
  assert.equal(replay(6).ballots, undefined);
  h.close();
});
test("Legacy migration preserves clubs and does not fabricate elections or retroactive payouts", () => {
  const path = db(),
    g = open(path, "test-only", 0);
  const { key } = g.act("", enroll, 0);
  g.close();
  const raw = new DatabaseSync(path),
    w = JSON.parse(raw.prepare("SELECT body FROM world").get().body);
  w.clubs = ["Lantern Club", "Kite Crew"].map((name) => ({
    name,
    members: [1],
    work: {},
    tiles: 7,
  }));
  delete w.fund;
  w.board = { year: 9, seats: [], ballots: { 1: [0] } };
  w.tick = 9 * 48;
  raw.prepare("UPDATE world SET body=?").run(JSON.stringify(w));
  raw.close();
  const h = open(path, "test-only", 0),
    s = h.act(key, { op: "optIn" }, day * 80).state;
  assert.equal(s.clubs[0].tiles, 7);
  assert.equal(s.clubs[3].name, "Kite Crew");
  assert.equal(s.clubs[0].history.length, 0);
  assert.equal(s.me.account.balance, -200);
  assert.equal(s.coop.elapsed, 0);
  h.close();
});
test('Standalone school wings: all doors round trip, hallway boundaries and saves survive', () => {
  const path=db(); let g=open(path,'test-only',0), time=0;
  const {key,state}=g.act('',enroll,0);
  const {doors,rooms,hall}=state;
  assert.equal(doors.length,20);
  assert.deepEqual(doors.slice(0,4),[2,6,10,14]);
  let p=state.me;
  const move=(dx,dy)=>p=g.act(key,{op:'move',dx,dy},time+=125).state.me;
  for(let i=0;i<12;i++)move(0,-1);
  for(const x of [...doors].sort((a,b)=>a-b)){
    const n=Math.abs(x-p.x);
    for(let i=0;i<n;i++)move(Math.sign(x-p.x),0);
    assert.equal(p.x,x);
    move(0,-1);assert.equal(p.room,doors.indexOf(x)+1);
    assert.ok(state.students.some(q=>q.room===p.room),rooms[p.room]);
    move(0,1);move(0,1);
    assert.deepEqual([p.room,p.x,p.y],[0,x,3]);
  }
  for(let i=0;i<5;i++)move(1,0);
  assert.equal(p.x,hall.max);
  for(let i=0;i<hall.max-hall.min+3;i++)move(-1,0);
  assert.equal(p.x,hall.min);
  g.close();g=open(path,'test-only',time);
  assert.equal(g.act(key,{},time).state.me.x,hall.min);g.close();
});

test('Locker access is local, private, persistent and rejects replayed or forged transfers',()=>{
  const path=db();let g=open(path,'test-only',0),time=0;
  const {key,state}=g.act('',enroll,0);
  const loc=state.me.locker;
  assert.equal(loc.number,1);
  const peer=g.act('',{...enroll,name:'Aspen'},0);
  assert.notEqual(peer.state.me.locker.number,loc.number);
  assert.equal(peer.state.people[0].locker,undefined);
  const act=(op,args={})=>g.act(key,{op,...args},time+=100).state.me;
  const store={item:'Sketchbook',from:'bag',to:'shelf'};
  assert.throws(()=>act('locker',store));
  act('help',{id:'Pico'});
  for(let i=0;i<9;i++)act('move',{dx:0,dy:-1});
  for(let i=0;i<Math.abs(loc.x-8);i++)act('move',{dx:Math.sign(loc.x-8),dy:0});
  for(let i=0;i<3;i++)act('move',{dx:0,dy:-1});
  assert.equal(act('locker',store).locker.items.Sketchbook,'shelf');
  assert.throws(()=>act('locker',store));
  assert.throws(()=>act('locker',{...store,item:'__proto__'}));
  assert.throws(()=>act('locker',{...store,owner:peer.state.me.id,from:'shelf',to:'bag'}));
  act('locker',{item:'Class photo',from:'bag',to:'door'});
  act('locker',{theme:'Mint'});
  const letter=act('locker',{read:true}).locker;
  assert.ok(letter.read && letter.notes.some(n=>n.includes('Pico')));
  g.close();g=open(path,'test-only',time);
  const saved=act('rename',{name:'Fern2'}).locker;
  assert.deepEqual(saved,letter);
  assert.equal(act('locker',{...store,from:'shelf',to:'bag'}).locker.items.Sketchbook,'bag');
  act('mode',{mode:'AI'});assert.throws(()=>act('locker',store));g.close();
});

test('Personal invitations credit successful adult enrollments only, persist and rotate independently of sessions',()=>{
  const path=db();let g=open(path,'test-only',0);
  const {key,state}=g.act('',enroll,0);
  const share=()=>g.act(key,{op:'share'},0).state.invitation;
  const link=share();
  assert.match(link.code,/^[0-9a-f]{48}$/);
  assert.notEqual(link.code,key);
  assert.throws(()=>g.act(link.code,{},0));
  assert.equal(state.invitation,undefined);
  const guest={...enroll,invite:'',referral:link.code,name:'Guest',invitedBy:42};
  assert.throws(()=>g.act('',{...guest,adult:false},0));
  assert.throws(()=>g.act('',{...guest,referral:key},0));
  assert.equal(share().count,0);
  const other=g.act('',guest,0);
  assert.equal(share().count,1);
  assert.ok(!JSON.stringify(other.state).includes(link.code));
  assert.equal(other.state.me.invitedBy,undefined);
  assert.throws(()=>g.act('',guest,0));
  g.close();g=open(path,'test-only',0);assert.deepEqual(share(),{...link,count:1});
  const replacement=g.act(key,{op:'replaceInvite'},0).state.invitation;
  assert.notEqual(replacement.code,link.code);assert.equal(replacement.count,1);
  assert.throws(()=>g.act('',{...guest,name:'Later'},0));
  assert.equal(g.act(other.key,{},0).state.me.name,'Guest');g.close();
  const raw=new DatabaseSync(path);
  const saved=JSON.parse(raw.prepare('SELECT body FROM world').get().body);
  assert.equal(saved.players[1].invitedBy,state.me.id);raw.close();
});

test('Multiple ventures, student purchases and one paid shift draw from one stock ledger',()=>{
 const g=open(':memory:',enroll.invite,0);
 try {
  const keys=['Fern','Iris','Bee'].map(name=>g.act('',{...enroll,name},0).key);
  let time=0;
  const act=(i,op,extra={})=>g.act(keys[i],{op,...extra},time).state;
  const shirt={product:0,customer:0,price:12};
  act(0,'pitch',shirt);
  const second=act(0,'pitch',{product:2,customer:2,price:8});
  assert.equal(second.coop.ventures.length,2);
  assert.throws(()=>act(0,'pitch',shirt));
  assert.throws(()=>act(0,'sell'));
  assert.throws(()=>act(1,'sell',{venture:0}));
  act(1,'optIn');time=6*day;
  const buyer=act(1);assert.ok(buyer.me.account.balance>=12);
  const item={venture:0,period:6,stock:5};
  assert.throws(()=>act(0,'buy',item));
  assert.throws(()=>act(2,'buy',item));
  const purchase=act(1,'buy',item);
  assert.equal(purchase.me.locker.items['Team shirts · stall 1'],'bag');
  assert.equal(purchase.me.account.balance,buyer.me.account.balance-12);
  assert.equal(purchase.coop.market[0].stock,4);
  assert.equal(purchase.coop.market[0].votes,undefined);
  assert.throws(()=>act(1,'buy',item));
  assert.throws(()=>act(1,'buy',{...item,stock:4}));
  const shift={...item,stock:4};
  assert.throws(()=>act(2,'work',shift));
  act(0,'hire',shift);assert.throws(()=>act(0,'work',shift));
  assert.throws(()=>act(2,'work',{...shift,period:5}));
  const worker=act(2,'work',shift);
  assert.equal(worker.me.account.balance,-190.4);
  assert.throws(()=>act(2,'work',shift));
  assert.throws(()=>act(0,'sell',{venture:0}));
  const owner=act(0);
  assert.equal(owner.me.account.balance,-149.6);
  assert.equal(owner.coop.ventures[0].units,5);
  assert.equal(owner.coop.ventures[1].units,0);
  assert.equal(owner.coop.ventures[1].stock,5);
  assert.equal(owner.coop.report.wages,960);
  assert.equal(owner.coop.report.purchases,1);
  act(0,'offer',{venture:0});time+=day;
  const before=act(0);
  const after=act(0,'sell',{venture:0,period:7,stock:5});
  assert.equal(after.coop.cash-before.coop.cash,350);
  assert.equal(after.coop.ventures[0].units,10);
  assert.equal(after.coop.ventures[1].owned,100);
 }finally{g.close()}
});
test('Member allocations apply on next payout, never retroactively or twice',()=>{
 const g=open(':memory:',enroll.invite,0);
 const {key}=g.act('',enroll,0);
 const vote={op:'allocation',period:0,percent:25};
 assert.throws(()=>g.act(key,vote,0));g.act(key,{op:'optIn'},0);
 assert.throws(()=>g.act(key,{...vote,percent:99},0));
 g.act(key,vote,0);assert.throws(()=>g.act(key,vote,0));
 const next=g.act(key,{},day).state;
 assert.equal(next.coop.percent,25);assert.equal(next.me.dividends,Math.floor(5000*2/4));
 assert.throws(()=>g.act(key,vote,day));g.close();
});

test('Existing stalls stay private until the owner chooses to list; preserve sales on upgrade',()=>{
 const path=db();let g=open(path,'test-only',0);
 const {key}=g.act('',enroll,0);
 const peer=g.act('',{...enroll,name:'Bee'},0).key;
 g.act(key,{op:'pitch',product:0,customer:0,price:12},0);
 g.close();const raw=new DatabaseSync(path),w=JSON.parse(raw.prepare('SELECT body FROM world').get().body);
 const [v]=w.fund.ventures;for(const k of ['listed','units','stock','stockDay','id'])delete v[k];
 v.sales=1;v.sold=0;
 raw.prepare('UPDATE world SET body=?').run(JSON.stringify(w));raw.close();
 g=open(path,'test-only',0);
 assert.equal(g.act(peer,{},0).state.coop.market.length,0);
 assert.throws(()=>g.act(peer,{op:'listStall',venture:0},0));
 const b=g.act(key,{op:'listStall',venture:0},0).state.coop.business;
 assert.equal(b.units,5);assert.equal(b.stock,0);
 assert.equal(g.act(peer,{},0).state.coop.market.length,1);g.close();
});

test('Free school nominations: distinct cities, no implicit vote, no permission claim or voter list',()=>{
 const path=db();let g=open(path,'test-only',0);
 const {key}=g.act('',enroll,0), other=g.act('',{...enroll,name:'Bee'},0).key;
 const proposal={op:'nominateSchool',name:'North Star High School',city:'Evanston',region:'Illinois',status:'Approved',votes:999};
 const act=(a,k=key)=>g.act(k,a,0).state;
 assert.throws(()=>act(proposal));assert.throws(()=>act(proposal,''));
 const initial=act({op:'ackRegistration'});act({op:'ackRegistration'},other);
 for(const name of ['<script>', 'a@b.com','5551234567','   ','A'.repeat(101)])assert.throws(()=>act({...proposal,name}));
 const first=act(proposal).schools[0];assert.equal(first.votes,0);assert.equal(first.status,'Collecting votes');
 assert.throws(()=>act({...proposal,name:' NORTH  STAR high school. '},other));
 assert.equal(act({...proposal,city:'Chicago'},other).schools.length,2);
 const vote={op:'schoolVote',school:first.id,player:2};
 assert.throws(()=>act({...vote,school:'1'}));assert.throws(()=>act({...vote,school:999}));
 assert.equal(act(vote).schools[0].mine,true);assert.throws(()=>act(vote));
 const peer=act({op:'schools'},other).schools[0];assert.equal(peer.votes,1);assert.equal(peer.mine,false);
 assert.deepEqual(Object.keys(peer).sort(),['city','id','mine','name','region','status','votes']);
 assert.equal(act(vote,other).schools[0].votes,2);g.close();g=open(path,'test-only',0);
 const after=act({op:'schools'});assert.equal(after.schools[0].votes,2);assert.deepEqual(after.me.account,initial.me.account);
 assert.throws(()=>act(vote));assert.throws(()=>act({op:'approveSchool',school:first.id}));g.close();
});
test('South loop: walk down from spawn, meet a second entrance and return through it',()=>{
  const g=open(':memory:','test-only',0),{key}=g.act('',enroll,0);
  let t=0,p;
  function walk(dx,dy,n){for(let i=0;i<n;i++)p=g.act(key,{op:'move',dx,dy},t+=125).state.me}
  walk(0,1,4);assert.equal(p.y,19);
  walk(1,0,6);assert.equal(p.x,10,'locker wall blocks walking');
  walk(0,1,3);walk(1,0,4);walk(0,-1,1);
  assert.equal(p.room,4);walk(0,1,2);
  assert.deepEqual([p.room,p.x,p.y],[0,14,22]);
  walk(1,0,10);walk(0,-1,16);assert.deepEqual([p.x,p.y],[24,6]);g.close();
});
test('Phone map: discovering south retains only a previously visited legacy main entrance',()=>{
  const path=db(),g=open(path,'test-only',0);
  const legacy=g.act('',enroll,0).key;
  const fresh=g.act('',{...enroll,name:'Moss'},0).key;
  g.close();
  const raw=new DatabaseSync(path),w=JSON.parse(raw.prepare('SELECT body FROM world').get().body);
  delete w.players[0].trail;
  w.players[0].visited=[4];
  raw.prepare('UPDATE world SET body=?').run(JSON.stringify(w));raw.close();
  const game=open(path,'test-only',0);
  let t=0;
  function entrances(key){
    let state;
    for(const [dx,dy,n] of [[0,1,7],[1,0,6],[0,-1,1]])
      for(let i=0;i<n;i++)state=game.act(key,{op:'move',dx,dy},t+=125).state;
    assert.equal(state.me.room,4);
    return discoveries(state).places.filter(p=>p.room===4).map(p=>p.y);
  }
  try {
    assert.deepEqual(entrances(fresh),[22]);
    assert.deepEqual(entrances(legacy),[3,22]);
  } finally { game.close(); }
});
test('Phone map: Auto reveals only walked locations, private across reload and peers',()=>{
  const path=db(),g=open(path,'test-only',0,({options})=>options.find(o=>o.room===2));
  const {key,state}=g.act('',enroll,0);
  assert.deepEqual(state.me.trail,['8,15']);
  const peer=g.act('',{...enroll,name:'Moss'},0);
  g.act(key,{op:'soul',soul:{...state.me.soul,walk:true}},0);
  g.act(key,{op:'mode',mode:'AI'},0);g.close();
  const again=open(path,'test-only',0,({options})=>options.find(o=>o.room===2));
  const me=again.act(key,{},160000).state.me;
  assert.ok(me.trail.includes('6,3'));assert.ok(me.visited.includes(2));
  assert.ok(!me.trail.includes('8,23'));
  const view=again.act(peer.key,{},160000).state;
  assert.deepEqual(view.me.trail,['8,15']);assert.equal(view.people[0].trail,undefined);again.close();
  const restart=open(path,'test-only',0);assert.deepEqual(restart.act(key,{},160000).state.me.trail,me.trail);restart.close();
});
test('Four-way crossing connects Center Hall with Studio Hall, ending at a wall',()=>{
  const g=open(':memory:','test-only',0),{key}=g.act('',enroll,0);
  let t=0,p;
  function go(dx,dy,n){for(let i=0;i<n;i++)p=g.act(key,{op:'move',dx,dy},t+=125).state.me}
  go(0,-1,1);go(1,0,23);assert.deepEqual([p.x,p.y],[28,14]);
  go(-1,0,4);go(0,1,6);assert.deepEqual([p.x,p.y],[24,20]);g.close();
});
test('New students arrive at the four-way crossing beside Pico and can walk each way',()=>{
  for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]){
    const g=open(':memory:','test-only',0),{key,state}=g.act('',enroll,0);
    const {x,y}=state.me;
    assert.deepEqual([x,y],[8,15]);
    g.act(key,{op:'talk',id:'Pico'},0);
    for(let i=1;i<=5;i++){
      const p=g.act(key,{op:'move',dx,dy},i*100).state.me;
      assert.deepEqual([p.x,p.y],[x+i*dx,y+i*dy]);
    }
    g.close();
  }
});
test('Sight follows the avatar, not a panned or magnified camera',async()=>{
  const {canSee}=await import('./public/halls.js');
  const here={room:0,x:8,y:15};
  assert.ok(canSee(here,18,15));
  assert.ok(!canSee(here,20,15));
  assert.ok(!canSee(here,13,10));
  assert.ok(!canSee(here,15,6));
  assert.ok(canSee({...here,y:6},15,6));
  assert.ok(!canSee({room:0,x:10,y:13},11,12));
});
