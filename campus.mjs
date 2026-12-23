import {crossing} from './public/halls.js';
// AGPL-3.0-only. Independent adult simulation; these are not institutional records.
import { randomBytes } from "node:crypto";
import { society } from "./society.mjs";
import { defaults } from "./planner.mjs";
import { eligibility } from "./public/eligibility.js";
const day = 86400000;
const ticket = () => randomBytes(18).toString("hex");
const schools = {
  GCHS: "Grayslake Community High School",
  ETHS: "Evanston Township High School",
};
export const realms = [
  {
    id: "GCHS-v2005",
    school: "GCHS",
    start: 2001,
    device: "Flip phone",
    era: "flip",
    district: "District 127",
    wings: [
      "Field house",
      "Media center",
      "Lake Street",
      "Fine arts",
      "Commons",
    ],
    stories: [
      "Orientation · Find a paper timetable in the media center.",
      "Homecoming · Design a float with your classmates.",
      "On the air · Record a mix CD for the dance.",
      "A new campus · Freshmen head to North. Leave a message for the next class.",
    ],
  },
  {
    id: "ETHS-v1975",
    school: "ETHS",
    start: 1971,
    device: "Planner",
    era: "paper",
    district: "District 202",
    wings: [
      "Field house",
      "Reading room",
      "Dodge Avenue",
      "Print shop",
      "Courtyard",
    ],
    stories: [
      "First bell · Pick up a printed class schedule.",
      "Radio club · Splice a reel of tape.",
      "In print · Lay out a page of the student paper.",
      "Class of 1975 · Write a letter to the future.",
    ],
  },
  {
    id: "ETHS-v2026",
    school: "ETHS",
    start: 2022,
    device: "Phone",
    era: "modern",
    district: "District 202",
    wings: [
      "Field house",
      "Learning hub",
      "Dodge Avenue",
      "Arts studios",
      "Student plaza",
    ],
    stories: [
      "Welcome week · Meet a new classmate.",
      "Student media · Check a viral claim before sharing.",
      "Pitch week · Build a prototype in the makerspace.",
      "Class of 2026 · Record a message for incoming students.",
    ],
  },
];
export const campusOps = [
  "campuses",
  "billing",
  "claimSchool",
  "peerCode",
  "inspectPeer",
  "endorse",
  "enterRealm",
  "honor",
];
export function schoolInfo(id) {
  return realms.find((c) => c.id === id);
}
export function eligible(p) {
  return (
    p?.attestation?.version === eligibility.version &&
    p.attestation.wording === eligibility.wording &&
    p.attestation.playerId === p.id &&
    (!p.account || p.account.acknowledged)
  );
}
function member(claim) {
  return !!claim && (claim.founder === true || claim.peers.length >= 3);
}
// Only server configuration can establish the four founders. No web admin endpoint.
function seed(root, registry, school, config, check) {
  const codes = config[school];
  if (!codes || registry.seeded[school]) return;
  check(
    Array.isArray(codes) &&
      codes.length === 4 &&
      new Set(codes).size === 4 &&
      codes.every((c) => typeof c === "string" && /^[a-f0-9]{36}$/.test(c)),
    "Invalid founder configuration.",
  );
  const cohort = codes.map((code) =>
    root.players.find(
      (p) => eligible(p) && registry.claims[p.id]?.[school]?.code === code,
    ),
  );
  if (cohort.some((p) => !p)) return;
  for (const person of cohort)
    registry.claims[person.id][school].founder = true;
  registry.seeded[school] = true;
}
const yearOf = (time) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    year: "numeric",
  }).format(time);
function summary(world, now) {
  const reports = new Map([[yearOf(now), 0]]);
  for (const p of world?.players ?? []) {
    if (!p.registration.paid) continue;
    const year = yearOf(p.registration.at);
    reports.set(year, (reports.get(year) || 0) + 100);
  }
  return [...reports]
    .map(([year, gross]) => ({
      year,
      gross,
      costs: 0,
      net: gross,
      allocated: gross / 2,
      remitted: 0,
    }))
    .sort((a, b) => b.year - a.year);
}
function own(world, account) {
  return world?.players.find((v) => v.auth === account.auth);
}
function fresh(account, world, now) {
  const id = world.players.length + 1;
  let name = account.name;
  while (world.players.some((v) => v.name.toLowerCase() === name.toLowerCase()))
    name = "Kid" + randomBytes(4).toString("hex");
  return {
    id,
    auth: account.auth,
    name,
    look: account.look,
    room: 0,
    ...crossing,
    mode: "Live",
    grade: 9,
    age: 14,
    account: { balance: 0, fee: 0, dueDay: null, acknowledged: true },
    registration: { due: now + 30 * day, paid: false },
    termTick: world.tick,
    log: [],
    friends: {},
    ledger: [],
    helped: {},
    soul: { ...defaults },
    progress: 0,
    done: {},
    pending: false,
  };
}
function noticeView(p) {
  if (!p) return;
  const { due, paid, unit } = p.registration;
  return { due, paid, unit };
}
export function campusView(info, p, tick) {
  const year = info.start + p.grade - 9 + (p.graduated ? 1 : 0);
  return {
    ...info,
    name: schools[info.school],
    year,
    graduated: !!p.graduated,
    registration: noticeView(p),
    goal: info.stories[p.grade - 9],
    helped: !!p.termHelp,
    ready: !p.graduated && !!p.termHelp && tick >= p.termTick + 48,
  };
}
export function promote(info, p, tick, check) {
  check(
    p.mode === "Live" && campusView(info, p, tick).ready,
    "Help a classmate and complete one school day first.",
  );
  if (p.grade < 12) {
    p.grade++;
    p.age++;
  } else {
    p.graduated = true;
    p.age = 18;
  }
  p.termTick = tick;
  p.termHelp = false;
}
// Real Chicago calendar, independent of accelerated school time. No payment credentials.
const calendar = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago", year: "numeric", month: "numeric",
});
export function billingMonth(now) {
  const [month, year] = calendar.format(now).split("/").map(Number);
  return year * 12 + month - 1;
}
export function syncBilling(account, current, now) {
  const initial = !account.billing;
  const bill = account.billing ??= { start: current, auto: false, receipts: [] };
  // Never backfill missed months, even after downtime or re-enabling.
  if (bill.auto && current >= bill.start && !bill.receipts.some(r => r.month === current)) {
    bill.receipts.push({ month: current, at: now, unit: bill.unit, auto: true });
    return true;
  }
  return initial;
}
function billing(account, a, now, check) {
  const current = billingMonth(now), bill = account.billing;
  if (a.action !== undefined) {
    check(a.current === current, "Month changed. Reopen Billing.");
    check(["USD", "USDC"].includes(a.unit), "Choose USD or USDC.");
    if (a.action === "auto") {
      check(typeof a.enabled === "boolean" && a.enabled !== bill.auto, "Refresh Billing.");
      bill.auto = a.enabled;
      bill.unit = a.unit;
      syncBilling(account, current, now);
    } else {
      const months = a.months;
      check(a.action === "pay" && Array.isArray(months) && months.length &&
        new Set(months).size === months.length && months.every(m =>
          Number.isSafeInteger(m) && m >= bill.start && m <= current + 12 &&
          !bill.receipts.some(r => r.month === m)), "Check your months and try again.");
      for (const month of months) bill.receipts.push({ month, at: now, unit: a.unit, auto: false });
    }
  }
  return { ...bill, current, now };
}
export function campusCommand(root, account, a, now, config, check) {
  check(
    eligible(account),
    "Adult playtest enrollment and registration acknowledgment required.",
  );
  const reg = (root.registry ??= { seeded: {}, claims: {}, history: {} });
  const claims = (reg.claims[account.id] ??= {});
  const worlds = (root.realms ??= {});
  const { school, kind } = a;
  const info = schoolInfo(a.destination);
  let peer;
  if (a.op === "claimSchool") {
    check(
      typeof school === "string" &&
        Object.hasOwn(schools, school) &&
        !claims[school] &&
        ["Current student", "Alumni"].includes(kind),
      "Choose one playtest role per school.",
    );
    claims[school] = { kind, code: ticket(), peers: [] };
  }
  for (const school of Object.keys(schools))
    seed(root, reg, school, config, check);
  if (a.op === "peerCode") {
    check(
      typeof school === "string" &&
        Object.hasOwn(schools, school) &&
        claims[school] &&
        !member(claims[school]),
      "Select an unverified role first.",
    );
    claims[school].challenge = { code: ticket(), expires: now + 120000 };
    peer = { ...claims[school].challenge, school };
  }
  if (["inspectPeer", "endorse"].includes(a.op)) {
    check(typeof a.code === "string" && /^[0-9a-f]{36}$/.test(a.code));
    const match = Object.entries(reg.claims)
      .flatMap(([id, set]) =>
        Object.entries(set).map(([school, c]) => ({
          id: Number(id),
          school,
          c,
        })),
      )
      .find((x) => x.c.challenge?.code === a.code);
    check(
      match && match.c.challenge.expires > now && !member(match.c),
      "Code expired or already used.",
    );
    const { id, school, c } = match;
    const applicant = root.players.find((p) => p.id === id);
    check(
      eligible(applicant) &&
        id !== account.id &&
        member(claims[school]) &&
        !c.peers.includes(account.id),
      "Requires a different verified member of this school.",
    );
    peer = { school, name: applicant.name, kind: c.kind, code: a.code };
    if (a.op === "endorse") {
      check(a.confirmed === true, "Confirm the role first.");
      c.peers.push(account.id);
      delete c.challenge;
    }
  }
  if (["enterRealm", "honor"].includes(a.op)) {
    check(info, "Unknown universe.");
    if (a.op === "enterRealm") {
      check(member(claims[info.school]), "School verification required.");
      const world = (worlds[info.id] ??= {
        ...society(),
        start: now,
        tick: 0,
        players: [],
      });
      if (!own(world, account)) world.players.push(fresh(account, world, now));
    } else {
      const avatar = own(worlds[info.id], account);
      check(avatar && !avatar.registration.paid, "No outstanding registration.");
      const unit = a.unit ?? "USD";
      check(["USD", "USDC"].includes(unit), "Choose USD or USDC.");
      avatar.registration = { due: avatar.registration.due, paid: true, at: now, unit };
    }
  }
  const out = { schools: {}, worlds: [], reports: {} };
  if (a.op === "billing") out.billing = billing(account, a, now, check);
  for (const [id, name] of Object.entries(schools)) {
    const c = claims[id];
    out.schools[id] = {
      name,
      kind: c?.kind,
      code: c?.code,
      count: c?.peers.length || 0,
      founder: !!c?.founder,
      verified: member(c),
    };
  }
  for (const entry of realms) {
    const world = worlds[entry.id],
      avatar = own(world, account);
    out.worlds.push({
      ...entry,
      registration: noticeView(avatar),
      grade: avatar?.grade,
      graduated: avatar?.graduated,
    });
    out.reports[entry.id] = summary(world, now);
  }
  return { campuses: out, peer };
}
export function canPlay(root, account, info) {
  return (
    eligible(account) &&
    member(root.registry?.claims[account.id]?.[info.school])
  );
}