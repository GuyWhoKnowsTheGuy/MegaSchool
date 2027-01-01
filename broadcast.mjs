// AGPL-3.0-only • School time is authoritative on the server.
const zone = "America/Chicago";
const format = new Intl.DateTimeFormat("en-CA", {
  timeZone: zone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
const DAY = 86400000,
  begin = 450 * 60,
  end = 1020 * 60;
const iso = (d) => new Date(d * DAY).toISOString().slice(0, 10);
function breakDay(d) {
  const date = new Date(d * DAY),
    weekday = date.getUTCDay(),
    md = iso(d).slice(5);
  return (
    weekday === 0 ||
    weekday === 6 ||
    ["01-01", "07-04", "12-25"].includes(md) ||
    (md.startsWith("09") && weekday === 1 && date.getUTCDate() <= 7) ||
    (md.startsWith("11") &&
      weekday === 4 &&
      date.getUTCDate() >= 22 &&
      date.getUTCDate() <= 28)
  );
}
function previous(d) {
  while (breakDay(d)) d--;
  return d;
}
export function schoolTime(now) {
  const v = Object.fromEntries(
    format.formatToParts(now).map((x) => [x.type, x.value]),
  );
  const date = Date.UTC(v.year, v.month - 1, v.day) / DAY,
    second = +v.hour * 3600 + +v.minute * 60 + +v.second;
  const day = previous(date - (second < begin ? 1 : 0));
  let next = day + 1;
  while (breakDay(next)) next++;
  const open = date === day && second < end;
  return {
    zone,
    date: iso(date),
    day,
    second,
    open,
    next: iso(next),
    practice: false,
  };
}
// Keep durable 48-tick school days, without replaying years of accelerated time.
// An existing world finishes its current numbered day before the next sign-on.
export function schoolTick(w, b) {
  if (!w.broadcastAnchor) {
    w.broadcastAnchor = { day: b.day, base: w.tick - (w.tick % 48) };
    if (!b.open) w.broadcastAnchor.frozen = b.day;
    if (!b.open && !w.players.length && !w.tick)
      w.broadcastAnchor.day = Date.parse(b.next) / DAY;
  }
  const anchor = w.broadcastAnchor;
  while (anchor.day < b.day) {
    anchor.day++;
    if (!breakDay(anchor.day)) anchor.base += 48;
  }
  if (b.day < anchor.day || anchor.frozen === b.day) return w.tick;
  const slice = b.open
    ? Math.floor(((b.second - begin) * 48) / (end - begin))
    : 47;
  return Math.max(w.tick, anchor.base + slice);
}
// The anchor maps the first tick of a numbered school day to a civil date.
// Walk the same calendar as schoolTick, including backwards for overdue bills.
const monthDay = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC", month: "long", day: "numeric",
});
export function registrationDeadline(dueDay, anchor, today, acceptedAt, worldStart) {
  if (!Number.isSafeInteger(dueDay) || dueDay < 1) return "Due date unavailable";
  if (!today || !anchor) return `Due on school day ${dueDay}`;
  let date = anchor.day;
  let remaining = dueDay - (1 + anchor.base / 48);
  // Old Eville days lasted 48 ten-second ticks. Only use the enrollment
  // timestamp when it independently reproduces the stored accelerated bill.
  // Project the same 30 school days without rewriting history or the wallet.
  const enrolled = typeof acceptedAt === 'string' ? Date.parse(acceptedAt) : NaN;
  if (Number.isSafeInteger(worldStart) && enrolled >= worldStart &&
      1 + Math.floor((enrolled - worldStart) / 480000) + 30 === dueDay) {
    const origin = Date.parse(schoolTime(enrolled).date) / DAY;
    // A fresh real-time world can also issue day 31 before its first bell.
    // Keep its original anchor if it gives the student at least as much time.
    let elapsed = 0;
    for (let d = origin + 1; d <= anchor.day; d++) if (!breakDay(d)) elapsed++;
    if (remaining + elapsed < 30 && anchor.day >= origin) {
      date = origin;
      remaining = 30;
    }
  }
  const step = Math.sign(remaining);
  while (remaining) {
    date += step;
    if (!breakDay(date)) remaining -= step;
  }
  // Compare date ordinals, not elapsed hours across midnight or DST.
  const left = date - Date.parse(today) / DAY;
  const status = left < 0 ? "Past due" : left === 0 ? "Due today" :
    left === 1 ? "Due tomorrow" : `Due in ${left} days`;
  return `${status} · ${monthDay.format(date * DAY)}`;
}
const courses = [
  ["Mathematics", "Mrs. Henderson", 11],
  ["English", "Mr. Thompson", 9],
  ["Science", "Dr. Kim", 4],
  ["Social studies", "Ms. Patel", 15],
  ["Physical education", "Coach Ellis", 5],
  ["Art", "Ms. Bell", 1],
  ["Computer science", "Mr. Watts", 12],
];
const plans = Array.from({ length: 7 }, (_, n) => {
  const list = [];
  function add(min, type, name, teacher = "", room = 0) {
    list.push({ start: min * 60, type, name, teacher, room });
  }
  add(450, "arrival", "Arrival");
  add(480, "class", "Homeroom", "Ms. Vega", 10);
  let course = 0;
  for (const minute of [500, 550, 600, 650, 700, 735, 785, 835]) {
    add(minute - 5, "pass", "Passing period");
    if (minute === 700) add(minute, "lunch", "Lunch", "Cafeteria", 2);
    else add(minute, "class", ...courses[(course++ + n) % 7]);
  }
  add(880, "club", "After school", "Student press", 16);
  return list.map((v, i) => ({ ...v, end: list[i + 1]?.start ?? end }));
});
export const timetable = (id) => plans[(id - 1) % plans.length];
export function personal(b, id, schedule=timetable(id)) {
  const index = b.open
      ? schedule.findIndex((v) => b.second >= v.start && b.second < v.end)
      : -1;
  const slot = schedule[index];
  return {
    ...b,
    schedule,
    index,
    calendar: month(b.date),
    left: slot ? slot.end - b.second : 0,
  };
}
export function clockLabel(second) {
  const minute = Math.floor(second / 60);
  return `${Math.floor(minute / 60) % 12 || 12}:${String(minute % 60).padStart(2, "0")} ${minute < 720 ? "AM" : "PM"}`;
}

import { extras, commuterPosition } from "./public/traffic.js";
const desks = [
  [2, 4],
  [5, 4],
  [11, 4],
  [14, 4],
  [2, 7],
  [5, 7],
  [11, 7],
  [14, 7],
  [7, 6],
  [9, 6],
  [7, 4],
  [9, 4],
];
export function classmates(base, b, doors, campus) {
  if (!b.open) return [];
  const { schedule, index } = personal(b, 1),
    slot = schedule[index];
  const gathering = slot.type === "arrival" || slot.type === "club";
  if (gathering && !campus) return base;
  const population = campus ? base : [...base, ...extras];
  const scheduleFor = (q,i) => campus ? campus.schedule(q) : timetable(i+1);
  const rows=new Map();
  function assign(q,room){
    const key=campus?.sections?room+':'+q.wing:room;
    const count=rows.get(key)||0;rows.set(key,count+1);
    return {seat:campus?.sections?count%desks.length:count,
      section:campus?.sections?q.wing+Math.floor(count/desks.length)*campus.wings:undefined};
  }
  if (slot.type === "pass" || gathering) {
    return population.map((q, i) => {
      const free=gathering&&campus?.free?.(q,b,slot);
      if(free)return free;
      const plan = scheduleFor(q,i);
      const actor = {
        ...q,
        commuter: campus ? campus.lane(q) : q.commuter ?? extras.length + i,
        from: plan[index - 1]?.room ?? plan[index].room,
        to: plan[index + 1]?.room ?? campus?.destination?.(q) ?? plan[index].room,
      };
      const elapsed=b.second-slot.start,duration=slot.type==='club'?300:slot.end-slot.start;
      if(slot.type==='arrival'&&elapsed>=1425&&campus?.lockers)actor.stop=campus.lockers[q.locker-1];
      const pose=commuterPosition(actor,doors,Math.min(duration,elapsed),duration);
      if(campus?.sections){
        const {section,seat}=assign(q,actor.to);
        if(pose.room){
          const [x,y]=desks[seat];
          return {...q,room:actor.to,section,x,y};
        }
      }
      return {...actor,...pose};
    });
  }
  const actors = [];
  for (const [i, q] of population.entries()) {
    const { room, teacher } = scheduleFor(q,i)[index];
    const {section,seat}=assign(q,room);
    if (seat === 0 && slot.type === "class")
      actors.push({
        id: (campus?.prefix ?? "") + "teacher-" + room+(section?'-'+section:''),
        ...(section?{section,wing:q.wing}:{}),
        teacher: true,
        name: teacher,
        room,
        look: 3,
        mode: "NPC",
        x: 8,
        y: 3,
      });
    if (seat >= desks.length && q.commuter !== undefined) continue;
    const [x, y] = desks[seat % desks.length];
    const { commuter, ...person } = q;
    actors.push({ ...person, x, y, room, ...(section?{section}:{}) });
  }
  return actors;
}

const months = new Map();
function month(date) {
  const key = date.slice(0, 7);
  if (!months.has(key)) {
    let d = Date.parse(key + "-01") / DAY;
    const days = [];
    while (iso(d).startsWith(key)) days.push(!breakDay(d++));
    months.set(key, days);
  }
  return months.get(key);
}
