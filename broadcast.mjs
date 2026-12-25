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
export function personal(b, id) {
  const schedule = timetable(id),
    index = b.open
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
export function classmates(base, b, doors) {
  if (!b.open) return [];
  const { schedule, index } = personal(b, 1),
    slot = schedule[index];
  if (slot.type === "arrival" || slot.type === "club") return base;
  if (slot.type === "pass") {
    return [...base, ...extras].map((q, i) => {
      const plan = timetable(i + 1);
      const actor = {
        ...q,
        commuter: q.commuter ?? extras.length + i,
        from: plan[index - 1].room,
        to: plan[index + 1].room,
      };
      return {
        ...actor,
        ...commuterPosition(
          actor,
          doors,
          b.second - slot.start,
          slot.end - slot.start,
        ),
      };
    });
  }
  const rows = new Map(),
    actors = [];
  for (const [i, q] of [...base, ...extras].entries()) {
    const { room, teacher } = timetable(i + 1)[index];
    const seat = rows.get(room) || 0;
    if (seat === 0 && slot.type === "class")
      actors.push({
        id: "teacher-" + room,
        teacher: true,
        name: teacher,
        room,
        look: 3,
        mode: "NPC",
        x: 8,
        y: 3,
      });
    rows.set(room, seat + 1);
    if (seat >= desks.length && q.commuter !== undefined) continue;
    const [x, y] = desks[seat % desks.length];
    const { commuter, ...person } = q;
    actors.push({ ...person, x, y, room });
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
