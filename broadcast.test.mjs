import test from "node:test";
import assert from "node:assert/strict";
import { open } from "./server.mjs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const chicago = (time, date = "2026-09-08") =>
  Date.parse(`${date}T${time}-05:00`);
const enter = (g, name, now) => {
  const { key } = g.act(
    "",
    {
      op: "enroll",
      invite: "fixture",
      name,
      look: 2,
      adult: true,
      eligibilityVersion: 1,
    },
    now,
  );
  g.act(key, { op: "ackRegistration" }, now);
  return key;
};
const live = (path, now) => open(path, "fixture", now, undefined, {}, true);
test("registration keeps the saved deadline but counts Chicago calendar dates", t => {
  const at = stamp => Date.parse(stamp + ":00-06:00");
  const start = at("2026-12-01T07:29"); // empty world opens on Dec 1, day 1
  const g = live(":memory:", start);
  t.after(() => g.close());
  const key = enter(g, "Oak", start);
  for (const [stamp, expected] of [
    ["2026-12-29T23:59", "Due in 16 days"],
    ["2027-01-13T17:00", "Due tomorrow"],
    ["2027-01-14T00:00", "Due today"],
    ["2027-01-14T07:30", "Due today"],
    ["2027-01-14T23:59", "Due today"],
    ["2027-01-15T00:00", "Past due"],
    ["2027-01-16T12:00", "Past due"],
  ]) {
    const state = g.act(key, {}, at(stamp)).state;
    assert.equal(state.me.account.dueDay, 31);
    assert.equal(state.registrationDeadline, `${expected} · January 14`, stamp);
  }
});
test('Eville: an accelerated enrollment must not produce a March deadline before a December enrollment', t => {
  const dir=mkdtempSync(join(tmpdir(),'eville-fee-')),file=join(dir,'world.sqlite');
  const enrolled=Date.parse('2026-12-23T10:32:00-06:00'),cutover=Date.parse('2026-12-24T18:00:00-06:00');
  let g=open(file,'fixture',enrolled);
  t.after(()=>{g.close();rmSync(dir,{recursive:true})});
  const key=enter(g,'Oak',enrolled);
  const old=g.act(key,{},cutover).state;
  assert.equal(old.tick,236*48);assert.equal(old.me.account.dueDay,31);
  g.close();g=live(file,cutover);g.act(key,{},cutover);
  const today=Date.parse('2026-12-31T18:00:00-06:00');
  const current=g.act(key,{},today).state;
  assert.equal(current.registrationDeadline,'Due in 36 days · February 5');
  assert.equal(current.me.account.balance,old.me.account.balance);
  assert.equal(current.me.account.acknowledged,true);
  assert.equal(g.act(key,{op:'rehearse'},today).state.registrationDeadline,current.registrationDeadline);
  g.close();g=live(file,today);
  assert.equal(g.act(key,{},Date.parse('2027-02-05T09:00:00-06:00')).state.registrationDeadline,'Due today · February 5');
  assert.equal(g.act(key,{},Date.parse('2027-02-06T09:00:00-06:00')).state.registrationDeadline,'Past due · February 5');
});
test("registration spans DST and counts weekend dates even in practice", t => {
  for (const [start, sunday, expected] of [
    ["2026-02-16T08:00-06:00", "2026-03-08T23:30-05:00", "Due in 22 days · March 30"],
    ["2026-10-02T08:00-05:00", "2026-11-01T23:30-06:00", "Due in 12 days · November 13"],
  ]) {
    const g = live(":memory:", Date.parse(start));
    t.after(() => g.close());
    const key = enter(g, "Oak", Date.parse(start));
    for (const action of [{op: "rehearse"}, {op: "leavePractice"}]) {
      assert.equal(g.act(key, action, Date.parse(sunday)).state.registrationDeadline, expected);
    }
  }
});
test("shared Chicago bells, personal timetables, real-time passing and restart", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "bells-")),
    file = join(dir, "school.sqlite");
  const start = chicago("07:31:00");
  let g = live(file, start);
  t.after(() => {
    g.close();
    rmSync(dir, { recursive: true });
  });
  const a = enter(g, "Oak", start),
    b = enter(g, "Fern", start);
  const see = (key, time) => g.act(key, {}, chicago(time)).state;
  const one = see(a, "08:15:00"),
    two = see(b, "08:15:00");
  assert.equal(one.period, "Passing period");
  assert.equal(one.broadcast.left, 300);
  assert.equal(one.broadcast.index, two.broadcast.index);
  assert.notDeepEqual(one.broadcast.schedule, two.broadcast.schedule);
  assert.equal(one.broadcast.schedule[3].name, "Mathematics");
  assert.equal(see(b, "08:15:01").broadcast.left, 299);
  g.close();
  g = live(file, chicago("08:19:59"));
  assert.equal(see(a, "08:19:59").broadcast.left, 1);
  assert.equal(see(a, "08:20:00").period, "Mathematics");
  assert.equal(see(b, "08:20:00").period, two.broadcast.schedule[3].name);
  assert.equal(see(a, "16:59:59").day, one.day);
  assert.equal(see(a, "17:00:00").broadcast.open, false);
  const fri = g.act(a, {}, chicago("16:55:00", "2026-09-11")).state;
  const sat = g.act(a, {}, chicago("11:00:00", "2026-09-12")).state;
  assert.equal(sat.broadcast.open, false);
  assert.equal(sat.day, fri.day);
  assert.equal(
    g.act(a, {}, chicago("07:30:00", "2026-09-14")).state.day,
    fri.day + 1,
  );
});

test("routine walks between classes without Auto, yields to Live and resumes after skipping", (t) => {
  const start = chicago("07:45:00"),
    g = live(":memory:", start);
  t.after(() => g.close());
  const key = enter(g, "Oak", start),
    act = (time, op, args = {}) =>
      g.act(key, { op, ...args }, chicago(time)).state;
  const startHall = act("07:46:00");
  assert.equal(startHall.me.room, 0);
  g.act("", null, chicago("08:10:00"));
  assert.equal(act("08:10:01").me.room, 10);
  const hall = act("08:15:02");
  assert.equal(hall.me.room, 0);
  const walking = act("08:15:03");
  assert.notEqual(walking.me.x, hall.me.x);
  assert.ok(walking.me.trail.length > 3);
  assert.equal(walking.me.mode, "Live");
  const math = act("08:21:00");
  assert.equal(math.me.room, 11);
  assert.ok(
    math.me.log.some(
      (e) => e.type === "Attendance" && e.text.includes("Mathematics"),
    ),
  );
  const absent = act("08:21:01", "ditch");
  assert.equal(absent.me.room, 0);
  assert.equal(act("08:59:59").me.room, 0);
  assert.equal(act("09:12:00").me.room, 9);
  const observe = act("09:12:02", "observe");
  assert.equal(observe.me.observing, true);
  assert.equal(observe.me.mode, "Live");
  assert.throws(() => act("09:12:03", "move", { dx: 1, dy: 0 }));
  assert.equal(act("09:12:04", "takeControl").me.observing, false);
  assert.equal(act("09:12:05", "move", { dx: 1, dy: 0 }).me.x, 9);
  assert.equal(act("09:13:05").me.x, 9);
});

test("passing crowd moves across actual hallways and is interactive, then clears", (t) => {
  const start = chicago("08:15:00"),
    g = live(":memory:", start);
  t.after(() => g.close());
  const a = enter(g, "Ivy2", start),
    b = enter(g, "Oak", start);
  const view = (k, time, op, extra = {}) =>
    g.act(k, { op, ...extra }, time).state;
  const lobby = view(a, start, "takeControl");
  view(b, start, "takeControl");
  const first = lobby.students.filter((q) => !q.room);
  assert.ok(first.length > 30);
  assert.deepEqual(view(b, start).students, lobby.students);
  const nearby = first.find((q) => Math.abs(q.x - 8) + Math.abs(q.y - 15) <= 2);
  assert.ok(nearby);
  assert.match(
    view(a, start, "talk", { id: nearby.id }).me.log[0].text,
    new RegExp(nearby.name),
  );
  const later = view(a, start + 1000).students;
  assert.ok(
    later.filter((q) =>
      first.some((y) => q.id === y.id && (q.x !== y.x || q.y !== y.y)),
    ).length > 20,
  );
  const lesson = view(a, chicago("08:24:00"));
  assert.equal(lesson.students.filter((q) => !q.room).length, 0);
  const pico = lesson.students.find((q) => q.id === "Pico");
  assert.equal(pico.room, lesson.me.room);
  assert.ok(
    lesson.students.some((q) => q.teacher && q.room === lesson.me.room),
  );
  assert.match(
    view(a, chicago("08:24:01"), "raiseHand").me.log[0].text,
    /Absolutely/,
  );
});

test("after-hours rehearsal uses a personal copy; no real actions, time travel or social data", (t) => {
  const now = chicago("19:00:00"),
    g = live(":memory:", now);
  t.after(() => g.close());
  const key = enter(g, "Oak", now);
  enter(g, "Fern", now);
  const real = g.act(key, {}, now).state;
  assert.equal(real.broadcast.open, false);
  assert.throws(() => g.act(key, { op: "move", dx: 1, dy: 0 }, now));
  assert.throws(() => g.act(key, { op: "nextBell" }, now));
  const { state: copy } = g.act(key, { op: "rehearse" }, now);
  assert.ok(copy.broadcast.practice);
  assert.equal(copy.me.name, "Oak");
  assert.equal(copy.people.length, 0);
  const play = (op, extra = {}) =>
    g.act(key, { practice: true, op, ...extra }, now + 500).state;
  assert.equal(play("move", { dx: 0, dy: 1 }).me.y, 16);
  assert.equal(play("nextBell").period, "Mathematics");
  assert.throws(() => play("share"));
  assert.throws(() => play("enroll"));
  assert.throws(() => g.act("wrong", { op: "rehearse" }, now));
  const back = g.act(key, { op: "leavePractice" }, now + 1000).state;
  assert.equal(back.me.y, real.me.y);
  assert.deepEqual(back.me.log, real.me.log);
  assert.equal(back.tick, real.tick);
  assert.throws(() => play("move", { dx: 1, dy: 0 }));
  g.act(key, { op: "thought", text: "Check in with Maple." }, now + 1500);
  const morning = g.act(key, {}, chicago("07:31:00", "2026-09-09")).state;
  assert.ok(morning.me.log.some((e) => e.text === "Check in with Maple."));
});

test("switching a saved world to real time preserves balances, history, location and outstanding deadlines at sign-off", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "broadcast-migration-")),
    file = join(dir, "world.sqlite");
  const now = chicago("19:30:00");
  let g = open(file, "fixture", now - 540000);
  t.after(() => {
    g.close();
    rmSync(dir, { recursive: true });
  });
  const key = enter(g, "OldStudent", now);
  g.act(key, { op: "talk", id: "Pico" }, now);
  const original = g.act(key, { op: "move", dx: 0, dy: 1 }, now).state;
  g.close();
  g = live(file, now);
  const after = g.act(key, {}, now).state;
  assert.equal(after.tick, original.tick);
  assert.equal(original.registrationDeadline, "Due on school day 32");
  assert.equal(after.registrationDeadline, "Due in 42 days · October 20");
  for (const field of [
    "account",
    "name",
    "x",
    "y",
    "locker",
    "look",
    "log",
    "friends",
    "soul",
  ])
    assert.deepEqual(after.me[field], original.me[field], field);
  const next = g.act(key, {}, chicago("07:30:00", "2026-09-09")).state;
  assert.equal(next.day, original.day + 1);
  assert.equal(next.me.account.dueDay, original.me.account.dueDay);
  assert.equal(next.registrationDeadline, "Due in 41 days · October 20");
});

test("a valid passing greeting survives one second of motion but cannot reach across the school", (t) => {
  const start = chicago("08:15:00"),
    g = live(":memory:", start);
  t.after(() => g.close());
  const key = enter(g, "Parker", start),
    a = g.act(key, { op: "takeControl" }, start).state;
  const near = (q) => !q.room && Math.abs(q.x - 8) + Math.abs(q.y - 15) <= 2;
  const b = g.act(key, {}, start + 1000).state;
  const gone = a.students.find(
    (q) => near(q) && !near(b.students.find((peer) => peer.id === q.id)),
  );
  assert.ok(gone);
  assert.throws(() =>
    g.act(
      key,
      { op: "talk", id: b.students.find((q) => q.x > 20).id },
      start + 1000,
    ),
  );
  assert.match(
    g.act(key, { op: "talk", id: gone.id }, start + 1000).state.me.log[0].text,
    new RegExp(gone.name),
  );
});

test("weekend sign-off, holiday, reopening and Chicago daylight saving never reset progress", (t) => {
  const fri = Date.parse("2026-12-24T16:59:00-06:00");
  const g = live(":memory:", fri);
  t.after(() => g.close());
  const key = enter(g, "Parker", fri);
  const see = (iso) => g.act(key, {}, Date.parse(iso)).state;
  const last = see("2026-12-24T17:00:00-06:00");
  assert.equal(last.broadcast.next, "2026-12-28");
  assert.equal(last.broadcast.open, false);
  const holiday = see("2026-12-25T08:30:00-06:00");
  assert.equal(holiday.day, last.day);
  const monday = see("2026-12-28T07:30:00-06:00");
  assert.equal(monday.day, last.day + 1);
  assert.equal(monday.time, "7:30 AM");
  assert.equal(monday.period, "Arrival");
  const spring = see("2027-03-15T12:30:00Z");
  assert.equal(spring.time, "7:30 AM");
  assert.equal(spring.period, "Arrival");
});
