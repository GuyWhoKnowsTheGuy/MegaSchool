// Copyright 2026 Mega School contributors • AGPL-3.0-only
import {crossing,floor,entrance,outside} from './public/halls.js';
import { billingMonth, syncBilling, campusOps, campusCommand, campusView, schoolInfo, canPlay, promote } from './campus.mjs';
import { eligibility, eligibilityWarning } from "./public/eligibility.js";
import { privateSchools, reservedSchool } from './private.mjs';
import { adminRoutes } from './admin.mjs';
import { DatabaseSync } from "node:sqlite";
import { createServer } from "node:http";
import { randomBytes, createHash } from "node:crypto";
import { parseIntro } from "./intro.mjs";
import { reflection, respond, tendencies, compareSouls } from "./reflections.mjs";
import { existsSync, readFileSync, mkdirSync } from "node:fs";
import { choices, defaults, decide } from "./planner.mjs";
import { advancePhone, phoneView, phoneAction, household, advanceHome, familyView, familyAction } from "./family.mjs";
import {market} from './silver.mjs';
import { manage, cooperative, settle } from "./coop.mjs";
import { society, advance, summary, organize } from "./society.mjs";
const random = () => randomBytes(24).toString("hex");
const hash = (s) => createHash("sha256").update(s).digest("hex");
class Refusal extends Error {}
function check(ok, message = "Not permitted") {
  if (!ok) throw new Refusal(message);
}
const rooms = [
  "Sunbeam Hall",
  "Art studio",
  "Cafeteria",
  "Office",
  "Science lab",
  "Gymnasium", "Athletic locker room", "Field house", "Courtyard",
  "Library", "Homeroom", "Math room", "Computer lab",
  "Makerspace", "Music room", "Auditorium", "Newsroom",
  "Student commons", "School store", "Market", "Venture center",
];
const hall = {
  min: -32, max: 48,
  wings: ["Athletics", "Academic wing", "Sunbeam Hall", "Creative wing", "Student plaza"],
  signs: ["ART", "LUNCH", "OFFICE", "LAB", "GYM", "PE GEAR", "FIELD", "GARDEN",
    "LIBRARY", "CLASS", "MATH", "CODE", "MAKE", "MUSIC", "STAGE", "PRESS",
    "COMMONS", "STORE", "MARKET", "VENTURE"],
};
const periods = ["Homeroom", "Studio", "Lunch", "Clubs", "Lab", "Free time"];
function clock(t) {
  return {
    day: 1 + Math.floor(t / 48),
    period: periods[Math.floor(t / 8) % 6],
    time:
      String(8 + (Math.floor(t / 8) % 6)).padStart(2, "0") +
      ":" +
      String(Math.floor((t % 8) * 7.5)).padStart(2, "0"),
  };
}
// Keep original room IDs and tile coordinates stable for existing saves.
const doors = [0,-32,-16,16,32].flatMap(start => [2,6,10,14].map(x => start+x));
// Fictional stage plans: room identities stay stable; door order varies per campus.
const plans={paper:[3,1,2,0],flip:[1,0,3,2],modern:[2,3,0,1]};
function plan(info){
  if(!info)return doors;
  return doors.map((_,i)=>doors[i-i%4+plans[info.era][i%4]]);
}
function move(p, dx, dy, entrances=doors) {
  check(
    Number.isInteger(dx) &&
      Number.isInteger(dy) &&
      Math.abs(dx) + Math.abs(dy) === 1,
  );
  let x = p.x + dx,
    y = p.y + dy;
  const room = !p.room && dy===-1 && entrance(entrances,x,p.y);
  if (room)
    Object.assign(p, {room, entryY:p.y, x:8, y:8});
  else if (y === 10 && p.room && x === 8)
    Object.assign(p, outside(p,entrances), {room:0,entryY:undefined});
  else if (p.room ? x>=0 && x<=16 && y>=3 && y<=9 && !blocked(p.room,x,y) : floor(x,y))
    Object.assign(p, { x, y });
}
const blocked = (room, x, y) =>
  room && [5, 8].includes(y) && ((x >= 2 && x <= 5) || (x >= 11 && x <= 14));
function rememberHall(p,info){
  const {x,y}=p.room ? outside(p,plan(info)) : p;
  const tile=`${x},${y}`;
  if (!p.trail) {
    // Before trails existed, every recorded visit used the main entrance.
    if (p.visited?.length) p.legacyVisits = [...p.visited];
    p.trail = [];
  }
  if(!p.trail.includes(tile))p.trail.push(tile);
}
function travel(p,dx,dy,info) {
  rememberHall(p,info);
  move(p,dx,dy,plan(info));
  rememberHall(p,info);
  if (p.room) {
    p.visited ??= [];
    if (!p.visited.includes(p.room)) p.visited.push(p.room);
  }
}
function publicAvatar({ id, name, look, room, x, y, mode }) {
  return { id, name, look, room, x, y, mode };
}
const students = [
  [
    "Pico",
    0,
    crossing.x-1,
    crossing.y,
    "The bell broke! Can you tap the rhythm while I fix the chime?",
    "tested the bell",
    "It rings in tune now!",
  ],
  [
    "Maple",
    0,
    3,
    4,
    "I’m making a welcome banner. Will you paint a star?",
    "painted the banner",
    "I love that star!",
  ],
  [
    "Kit",
    0,
    13,
    7,
    "The club fair starts soon! Help sort the flyers?",
    "sorted flyers",
    "The office got the whole stack.",
  ],
  [
    "Tansy",
    1,
    7,
    5,
    "The mural needs a sunrise. Mix a peach color with me?",
    "mixed mural paint",
    "That sky looks warm.",
  ],
  [
    "Pip",
    2,
    9,
    6,
    "Someone always eats alone. Help set a bigger table?",
    "set a community table",
    "We filled every seat!",
  ],
  [
    "Dune",
    3,
    8,
    4,
    "Club elections are here. Will you hang direction signs?",
    "marked the voting desk",
    "Nobody got lost!",
  ],
  [
    "Fig",
    4,
    7,
    6,
    "My seedlings are drooping! Help me move them into the sun?",
    "rescued seedlings",
    "New leaves already!",
  ],
  ["Ace",5,8,5,"Our relay team needs a timekeeper. Can you call the splits?","timed the relay","New personal best!"],
  ["Rue",6,8,6,"A jersey is missing its number. Can you stitch it back?","repaired a jersey","Number nine is back!"],
  ["Blair",7,8,4,"Can you help chalk the starting line before practice?","marked the track","Ready, set, go!"],
  ["Ivy",8,8,6,"The pollinator garden is dry. Help me carry water?","watered the garden","Look at those bees!"],
  ["Quill",9,8,5,"Someone returned a book with a map tucked inside. Help me find the owner?","returned a map","It belonged to the librarian."],
  ["Ash",10,8,6,"A new student needs a desk. Can you help clear one?","prepared a desk","Now everyone has a seat."],
  ["Delta",11,8,4,"My graph is upside down. Check the axes with me?","checked a graph","That explains the negative slope!"],
  ["Byte",12,8,6,"Our game freezes when you hit pause. Test the new build?","tested a game","Pause and resume both work!"],
  ["Gale",13,8,5,"STEAM Punks needs a lighter kart. Try a cardboard model?","built a kart model","The axles turn!"],
  ["Reed",14,8,6,"Can you clap the opening beat for me?","rehearsed a song","We finally came in together."],
  ["Sol",15,8,4,"Can you help focus the lights for the debate?","focused the lights","Both lecterns are lit."],
  ["Ink",16,8,6,"The Fourth Estate needs a second source. Check this quote?","verified a quote","Caught a typo before we went to press!"],
  ["Zee",17,8,6,"Can you help hang a club fair banner?","hung a banner","Everyone can see it from the hall."],
  ["June",18,8,5,"Would you count the new sketchbooks?","counted stock","The delivery is complete."],
  ["Mint",19,8,6,"Can you help me set prices for the student market?","made price tags","Our stall is ready."],
  ["Lark",20,8,4,"The Side Hustlers are rehearsing pitches. Can you be our audience?","reviewed a pitch","Next stop: General Co-op!"],
];
function eraRooms(info){
  const names=[...rooms];names[0]=info.wings[2];
  if(info.era==='paper'){
    names[12]='Typing room';names[13]='Workshop';names[16]='Press room';names[20]='Trade club';
  }else if(info.era==='flip'){
    names[9]='Media center';names[13]='Industrial arts';names[16]='Yearbook room';
  }else{names[12]='Digital lab';names[16]='Media studio'}
  return names;
}
function eraSigns(info){
  const signs=[...hall.signs];
  if(info.era==='paper'){signs[11]='TYPE';signs[12]='SHOP';signs[19]='TRADE'}
  if(info.era==='flip'){signs[8]='MEDIA';signs[15]='ANNUAL'}
  return signs;
}
function npcs(t,info) {
  return students.map(([name, room, x, y, line, task, thanks], i) => ({
    name,
    id: name,
    room: name === "Maple" ? [0, 1, 2, 3, 4, 0][Math.floor(t / 8) % 6] : room,
    x: x + (i === 0 ? -1 : 1) * (Math.floor(t / 2 + i) % 2),
    y,
    line:info && i===0?({paper:'The mimeograph jammed. Help me run off the school paper?',flip:'My mix CD skips. Help me test it before the dance?',modern:'This clip might be edited. Can you check the original with me?'})[info.era]:
      info?.era==='paper'&&name==='Byte'?'Help me type the club directory?': line,
    task:info&&i===0?'helped with a class project':info?.era==='paper'&&name==='Byte'?'typed the directory':task,
    thanks:info&&i===0?'We got it done together!':info?.era==='paper'&&name==='Byte'?'No typos!':thanks,
    mode: "NPC",
    look: (i + 2) % 4,
  }));
}
function record(p, t, type, text, why = "Your choice") {
  p.log.unshift({ t, type, text, why, actor: p.mode, ...clock(t) });
  p.log.length = Math.min(100, p.log.length);
}
const near = (p, q) =>
  q && p.room === q.room && Math.abs(p.x - q.x) + Math.abs(p.y - q.y) <= 2;
// Locker numbers are unique; each physical bank serves multiple students.
function belongings(p) {
  return p.locker ??= {
    number: p.id, x: doors[(p.id-1)%doors.length] === hall.max-2 ? hall.max-4 : doors[(p.id-1)%doors.length]+2, theme:'Blue',
    items: { Sketchbook:'bag', 'Class photo':'bag', 'Eville pennant':'shelf', 'Star sticker':'door' },
    notes: ['Welcome to Eville! Find me in Sunbeam Hall if you need a hand. — Maple'],
    read:false,
  };
}
function useLocker(p,a) {
  const box=belongings(p);
  check(p.mode==='Live' && p.room===0 && p.x===box.x && p.y===3 && !Object.hasOwn(a,'owner'), 'Visit your locker in the hall first.');
  if (a.read===true) box.read=true;
  else if (['Mint','Blue','Coral','Plum'].includes(a.theme)) box.theme=a.theme;
  else {
    check(typeof a.item==='string' && Object.hasOwn(box.items,a.item) && box.items[a.item]===a.from, 'Check your inventory.');
    check(['bag','door','shelf'].includes(a.to) && a.from!==a.to && (a.to!=='door' || ['Class photo','Star sticker','Eville pennant','School pennant'].includes(a.item)));
    box.items[a.item]=a.to;
  }
}
function meet(p, q, t, op, why) {
  check(near(p, q), "Walk closer first");
  if (op === "help") {
    check(p.helped[q.id] !== clock(t).day, "Already helped today");
    p.helped[q.id] = clock(t).day;
    const box=belongings(p);
    const note=`Thanks for helping! ${q.thanks} — ${q.name}`;
    if (!box.notes.includes(note)) {
      box.notes.unshift(note);
      box.read=false;
      if (q.name==='June') box.items['School store tote'] ??= 'shelf';
    }
    p.ledger.unshift({
      actor: p.mode,
      day: clock(t).day,
      verified: q.task,
      with: q.name,
      feedback: q.thanks,
    });
    record(
      p,
      t,
      "ContributionRecorded",
      `With ${q.name}: ${q.task}. ${q.thanks}`,
      why,
    );
  } else
    record(
      p,
      t,
      "Conversation",
      `${q.name}: ${p.helped[q.id] === clock(t).day ? q.thanks : q.line}`,
      why,
    );
  p.friends[q.id] = (p.friends[q.id] || 0) + 1;
}
function validateSoul(input) {
  const s = {};
  for (const k of Object.keys(defaults)) {
    const v = input?.[k];
    check(
      Object.hasOwn(choices, k)
        ? choices[k].includes(v)
        : typeof v === typeof defaults[k] &&
            (typeof v !== "string" || v.length <= 180),
      "Invalid profile",
    );
    s[k] = v;
  }
  return s;
}
// Breadth-first traversal uses exactly the same doors and obstacles as live play.
function route(p, q, avoid, info) {
  const entrances=plan(info);
  const todo = [{ x: p.x, y: p.y, room: p.room, entryY:p.entryY }],
    seen = new Set();
  for (const u of todo) {
    const key = [u.room, u.x, u.y].join();
    if (seen.has(key)) continue;
    seen.add(key);
    if (near(u, q)) return u.first;
    for (const dir of [
      [0, 1],
      [1, 0],
      [-1, 0],
      [0, -1],
    ]) {
      const v = { ...u, first: u.first || dir };
      move(v, ...dir, entrances);
      // Side rooms have a single exit. No route needs an unrelated room.
      if (v.room && v.room !== p.room && v.room !== q.room) continue;
      if (v.room !== avoid || u.room === avoid) todo.push(v);
    }
  }
}
function autonomous(p, t, planner, info) {
  const s = p.soul,
    day = clock(t).day,
    avoid = choices.avoid.indexOf(s.avoid) - 1;
  if (!p.asked) {
    p.asked = true;
    if (s.conflict === "Ask me") {
      p.pending = true;
      record(
        p,
        t,
        "ApprovalRequested",
        "Should we join STEAM Punks? No membership change.",
        "Only you can join",
      );
    }
  }
  const options = [];
  for (const q of npcs(t,info)) {
    if (
      q.room === avoid ||
      (!s.walk && !near(p, q)) ||
      (!p.room && avoid === 0) ||
      (p.room !== q.room && avoid === 0)
    )
      continue;
    for (const op of ["help", "talk", "visit"]) {
      if (
        (op === "help" && (!s.help || p.helped[q.id] === day)) ||
        (op === "talk" && !s.chat) ||
        (op === "visit" && !s.walk) ||
        (s.social === "Solo" && op !== "visit")
      )
        continue;
      const key = op + q.id;
      if (p.done[key] !== day)
        options.push({
          key,
          op,
          room: q.room,
          id: q.id,
          known: !!p.friends[q.id],
        });
    }
  }
  if (!options.length) return;
  let pick;
  // Prefer the existing destination when priorities tie after a bell.
  if (p.destination)
    options.sort(
      (a, b) =>
        Number(b.key === p.destination) - Number(a.key === p.destination),
    );
  const input = { soul: s, options, period: clock(t).period, tendencies: tendencies(p.answers) };
  try {
    pick = planner(structuredClone(input));
  } catch {}
  const option = options.find((o) => o.key === pick?.key) || decide(input);
  p.destination = option.key;
  const q = npcs(t,info).find((n) => n.id === option.id),
    why = decide({ ...input, options: [option] }).why;
  if (!near(p, q)) {
    const dir = s.walk && route(p, q, avoid, info);
    if (dir) travel(p, ...dir, info);
    return;
  }
  if (option.op === "visit")
    record(p, t, "Visit", "Explored " + (info?eraRooms(info):rooms)[q.room] + " near " + q.name, why);
  else meet(p, q, t, option.op, why);
  if(info && option.op==='help')p.termHelp=true;
  p.done[option.key] = day;
  if ({ help: "Help", talk: "Connect", visit: "Explore" }[option.op] === s.goal)
    p.progress++;
}
function checkName(players, name, self) {
  check(
    typeof name === "string" && /^[A-Za-z][A-Za-z0-9]{1,11}$/.test(name),
    "Use 2–12 letters or digits, starting with a letter",
  );
  check(
    !players.some((p) => p !== self && p.name.toLowerCase() === name.toLowerCase()),
    "Name already taken",
  );
}
// Nominations record interest, not affiliation, approval or enrollment.
function schoolBoard(w,p,a) {
  check(!p.account || p.account.acknowledged,'Finish registration first.');
  const list=w.nominations??=[];
  if(a.op!=='schools')check(p.mode==='Live','Go Live to nominate or vote.');
  if(a.op==='nominateSchool'){
    function field(value,max){
      check(typeof value==='string');
      const text=value.normalize('NFKC').trim().replace(/ +/g,' ');
      check(text.length>=2 && text.length<=max && /\p{L}.*\p{L}/u.test(text) &&
        /^[\p{L}\p{M}0-9 .'’&(),-]+$/u.test(text) && !/\d{5}/.test(text.replace(/\D/g,'')) && !/\p{L}\.\p{L}{2}/u.test(text),
        'Use only the official school name and location, without links or personal details.');
      return text;
    }
    const name=field(a.name,90),city=field(a.city,55),region=field(a.region,55);
    const normalized=v=>v.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
    check(!reservedSchool(name),'This name is unavailable.');
    check(!list.some(n=>[name,city,region].every((v,i)=>normalized(v)===normalized([n.name,n.city,n.region][i]))),
      'Already nominated. Search for it to vote.');
    check(list.filter(n=>n.by===p.id).length<5,'Five nominations per account during this playtest.');
    list.push({id:list.length+1,name,city,region,by:p.id,voters:[]});
  }else if(a.op==='schoolVote'){
    const row=list.find(n=>n.id===a.school);
    check(row && !row.voters.includes(p.id),'Unknown school or already voted.');
    row.voters.push(p.id);
  }
  return list.filter(n=>!reservedSchool(n.name)).map(({id,name,city,region,voters})=>({id,name,city,region,
    status:'Collecting votes',votes:voters.length,mine:voters.includes(p.id)}));
}
function evilleRegistration(tick, balance = 0) {
  const fee = 200;
  return {
    fee,
    balance: (Math.round(balance * 100) - fee * 100) / 100,
    dueDay: clock(tick).day + 30,
    acknowledged: false,
  };
}
function command(w, key, a, now, root, info, account, extra, admission) {
  if (a.op === "enroll") {
    let invitedBy;
    if (!admission) {
      check(a.adult === true, eligibilityWarning);
      check(
        a.eligibilityVersion === eligibility.version,
        "Refresh the page to review the current eligibility statement.",
      );
      if (a.referral !== undefined) {
        const sponsor = typeof a.referral === 'string' && /^[0-9a-f]{48}$/.test(a.referral)
          && w.players.find(q => q.shareCode === a.referral);
        check(sponsor, 'Invitation no longer valid. Ask for a new link or use a code.');
        invitedBy = sponsor.id;
      } else check(a.invite === w.invite, "Check your invitation code and try again.");
    }
    checkName(w.players, a.name);
    check([0, 1, 2, 3].includes(a.look));
    if (!admission) key = random();
    const id = w.players.length + 1;
    w.players.push({
      id, invitedBy,
      account: evilleRegistration(w.tick),
      attestation: admission ? {privateAdmission: admission.id} : {
        ...eligibility,
        playerId: id,
        acceptedAt: new Date(now).toISOString(),
      },
      auth: hash(key),
      name: a.name,
      look: a.look,
      room: 0,
      ...crossing,
      mode: "Live",
      grade: 6,
      age: 11,
      log: [],
      friends: {},
      ledger: [],
      helped: {},
      soul: { ...defaults },
      progress: 0,
      done: {},
      pending: false,
    });
  }
  const p = w.players.find((q) => q.auth === hash(key));
  check(p, "Invite needed");
  const t = w.tick;
  const identity=account || p;
  if (!admission && a.op === 'enroll') syncBilling(identity, billingMonth(now), now);
  if (info && info.era==='paper') {
    check(a.op!=='familyText' || (a.thread!=='Family' && !p.room && p.x===p.locker.x && p.y===3),'Send individual letters at your locker.');
    check(a.op!=='familyCall' || p.room===3,'Use the office landline.');
    check(!['familyPick','familySpeak'].includes(a.op)||p.room===3,'Visit the office to use the landline.');
  }
  belongings(p);
  rememberHall(p,info);
  household(p,Math.floor(t/48));
  let invitation, schools;
  if (a.op==='advanceGrade'){
    check(info);promote(info,p,t,check);
    record(p,t,'Yearbook',p.graduated?`Graduated · Class of ${info.start+4}`:`Started grade ${p.grade}`);
  } else if (['schools','nominateSchool','schoolVote'].includes(a.op)) schools=schoolBoard(root,identity,a);
  else if (['familyText','familyCall','familyPick','familyEnd','familySpeak','familyRead'].includes(a.op)) {
    check(p.mode==='Live' && (!p.account || p.account.acknowledged),'Go Live after registration first.');
    phoneAction(p.household,a,t,check,info?.era==='paper');
  } else if (a.op === 'share' || a.op === 'replaceInvite') {
    if (!identity.shareCode || a.op === 'replaceInvite') identity.shareCode=random();
    invitation={code:identity.shareCode,count:root.players.filter(q=>q.invitedBy===identity.id).length};
  } else if (a.op==='parentAnswer' || a.op==='askFee') {
    const reply=familyAction(p,a,check);
    if(reply)record(p,t,'Family',`${a.parent}: ${reply}`,'You shared the registration balance');
  } else if (a.op === 'locker') useLocker(p,a);
  else if (a.op === "rename") {
    checkName(w.players, a.name, p);
    p.name = a.name;
  } else if (a.op === "ackRegistration") {
    check(p.account);
    p.account.acknowledged = true;
  } else if (a.op === "answer" || a.op === "later") {
    check(!p.account || p.account.acknowledged, "Acknowledge registration first.");
    respond(p, a, now, check);
  } else if (a.op === "move") {
    check(p.mode === "Live");
    if (now - (p.last ?? -500) >= 65) {
      travel(p, a.dx, a.dy, info);
      p.last = now;
    }
  } else if (["talk", "help"].includes(a.op)) {
    check(p.mode === "Live");
    meet(
      p,
      npcs(t,info).find((q) => q.id === a.id),
      t,
      a.op,
    );
  } else if (a.op === "soul") {
    const soul = validateSoul(a.soul);
    if (soul.goal !== p.soul.goal) p.progress = 0;
    p.soul = soul;
    record(
      p,
      t,
      "Reflection",
      "Revised instructions. " + soul.reflection,
      "Profile edit",
    );
  } else if (a.op === "mode") {
    check(["Live", "AI"].includes(a.mode));
    p.mode = a.mode;
    record(p, t, "Control", "Switched to " + p.mode, "Human decision");
  } else if (a.op === "dismiss") {
    p.pending = false;
  } else if (a.op === "wave") {
    const q = w.players.find((u) => u.id === a.id);
    check(p.mode === "Live" && q && !q.inactive && q !== p && near(p, q));
    record(q, t, "Wave", p.name + " waved at you!", "Nearby greeting");
    record(p, t, "Wave", "Waved at " + q.name);
  } else if (["optIn","optOut","pitch","sell","offer","hire","work","buy","allocation","listStall"].includes(a.op)) {
    manage(w,p,a,check,record);
  } else if (["create", "join", "leave", "project", "stand", "vote"].includes(a.op)) {
    organize(w, p, a, check, record);
  } else if (a.op && a.op !== "enroll") throw new Refusal("Unknown action");
  if (info && a.op==='help')p.termHelp=true;
  w.online.set(p.id, now);
  const { auth, attestation, answers, nextPrompt, shareCode, invitedBy, household: home, registration, billing, ...me } = p;
  // Older saves can still contain the retired Auto style. Never offer it as an instruction.
  me.soul = Object.fromEntries(Object.keys(defaults).map(k => [k, p.soul[k]]));
  if (!p.account || p.account.acknowledged) {
    me.reflection = reflection(p, now);
    me.comparison=compareSouls(p.name,identity.answers,root.registry?.history[identity.id]?.answers);
    me.family = familyView(home);
    advancePhone(home,t);
    me.phone=phoneView(home);
  }
  return {
    key,
    state: {
      ...summary(w, p),
      ...extra,
      campus: info ? campusView(info,p,t) : undefined,
      invitation, schools,
      coop:cooperative(w,p),
      me,
      rooms: info ? eraRooms(info) : rooms,
      doors:plan(info),
      hall: info ? {...hall,wings:info.wings,era:info.era,school:info.school,grade:p.grade,signs:eraSigns(info)} : hall,
      choices,
      periods,
      ...clock(t),
      tick: t,
      students: npcs(t,info),
      people: w.players
        .filter((q) => q !== p && !q.inactive)
        .map((q) =>
          publicAvatar({
            ...q,
            mode:
              q.mode === "Live" &&
              now - (w.online.get(q.id) ?? -Infinity) > 8000
                ? "Away"
                : q.mode,
          }),
        ),
    },
  };
}
// Account-wide dispositions are referenced only while a world is in memory.
// Never copy household finances, memories or relationships to another avatar.
function bindSouls(root,avatar,account,info,day){
  const history=root.registry.history[account.id]??={};
  const home=household(avatar,day);
  const link=(object,key,base)=>Object.defineProperty(object,key,{
    configurable:true,enumerable:false,get:()=>base[key],set:value=>{base[key]=value}
  });
  for(const k of ['answers','nextPrompt'])link(avatar,k,history);
  for(const role of ['Mom','Dad'])link(home[role],'answers',account.household[role]);
  if(!avatar.locker){
    const box=belongings(avatar);
    box.notes=[`Meet me in ${info.wings[2]} after class. — Maple`];
    delete box.items['Eville pennant'];box.items['School pennant']='shelf';
  }
}
export function open(path, invite, start = Date.now(), planner = decide, founders={}) {
  const presence = new Map();
  const db = new DatabaseSync(path);
  db.exec(
    "CREATE TABLE IF NOT EXISTS world(id INTEGER PRIMARY KEY, body TEXT NOT NULL)",
  );
  const save = db.prepare("INSERT OR REPLACE INTO world VALUES(1,?)");
  const load = () =>
    JSON.parse(
      db.prepare("SELECT body FROM world WHERE id=1").get()?.body ?? "null",
    );
  if (!load())
    save.run(JSON.stringify({ ...society(), start, tick: 0, players: [] }));
  function sync(root,w,info,now,accounts,privateId){
    const target=Math.max(w.tick,Math.floor((now-w.start)/10000));
    const id=privateId??info?.id??'Eville';
    if(!presence.has(id))presence.set(id,new Map());
    const online=presence.get(id);
    const changed = w.tick !== target || !w.fund?.silver || w.players.some(p=>!p.household || ((!p.account || p.account.acknowledged) && !p.household.line));
    const day=Math.floor(target/48);
    for(const player of w.players){
      if(player.inactive)continue;
      if(info)bindSouls(root,player,accounts.get(player.auth),info,day);
      advanceHome(household(player,day),day);
      if(!player.account || player.account.acknowledged)advancePhone(player.household,target);
    }
    for (const p of w.players)
      if (p.mode === "AI") {
        if (target - w.tick > 96)
          record(
            p,
            target - 96,
            "Rest",
            "Long absence: resumed last two days only",
            "Catch-up limit",
          );
        for (let i = Math.max(w.tick + 1, target - 95); i <= target; i++)
          autonomous(p, i, planner, info);
      }
    settle(w,Math.floor(target/48),record);
    advance(w, target);
    w.tick = target;
    Object.defineProperty(w, "online", { value: online });
    Object.defineProperty(w, "invite", { value: invite });
    return changed;
  }
  function act(key,a,now=Date.now()){
    const root=load(),accounts=new Map(root.players.map(p=>[p.auth,p]));
    let changed=sync(root,root,null,now,accounts);
    const current = billingMonth(now);
    for (const player of root.players) {
      // Only Eville: legacy students may have a zero-fee co-op wallet.
      if (!player.account || player.account.fee === 0) {
        player.account = evilleRegistration(root.tick, player.account?.balance);
        changed = true;
      }
      if (syncBilling(player, current, now)) changed = true;
    }
    for(const [id,world] of Object.entries(root.realms??{})){
      changed=sync(root,world,schoolInfo(id),now,accounts)||changed;
    }
    if(!a){if(changed)save.run(JSON.stringify(root));return null}
    const account=accounts.get(hash(key));
    const realm=a.realm??'Eville';
    let info=schoolInfo(realm),extra;
    check(realm==='Eville'||info,'Unknown school.');
    if(info){
      check(account,'Invite needed');
      check(a.op!=='enroll' && canPlay(root,account,info) && root.realms?.[info.id]?.players.some(p=>p.auth===account.auth),'Enter this universe from Schools first.');
    }
    if(campusOps.includes(a.op)){
      check(account,'Invite needed');
      extra=campusCommand(root,account,a,now,founders,check);
      if(a.op==='enterRealm'){
        info=schoolInfo(a.destination);
        const world=root.realms[info.id];
        if(!world.online)sync(root,world,info,now,accounts);
        else bindSouls(root,world.players.find(v=>v.auth===account.auth),account,info,Math.floor(world.tick/48));
      }

    }
    const result=command(info?root.realms[info.id]:root,key,extra?{}:a,now,root,info,account,extra);
    if(changed||a.op)save.run(JSON.stringify(root));
    return result;
  }
  const schools=privateSchools(db,{
    check,checkName,
    fresh:()=>({...society(),start:Date.now(),tick:0,players:[]}),
    tick:s=>sync(s.world,s.world,null,Date.now(),null,s.id),
    play(s,key,a,member){
      const w=s.world, now=Date.now();
      const changed=sync(w,w,null,now,null,s.id);
      const first=!member.playerId;
      if(first)check(!a.op);
      const action=first?{op:'enroll',name:member.name,look:member.look}:a;
      const {state}=command(w,key,action,now,w,null,null,null,member);
      member.playerId=state.me.id;
      return {state:{...state,privateSchool:s.name,guardian:member.kind==='guardian',first},changed:changed||first||!!a.op};
    },
  });
  return { act, schools, quotes:market(db), admin: adminRoutes(process.env.SCHOOL_ADMIN_HASH, process.env.SCHOOL_PUBLIC_HOST, load,schools.admin,presence,schools.summary), close: () => db.close() };
}
const files = {
  "/tv": "tv/index.html",
  "/tv/day": "tv/day.html",
  "/tv/day/": "tv/day.html",
  "/tv/day.css": "tv/day.css",
  "/tv/day.js": "tv/day.js",
  "/tv/private": "tv/private.html",
  "/tv/style.css": "tv/style.css",
  "/tv/sample.js": "tv/sample.js",
  "/tv/personal.js": "tv/personal.js",
  "/tv/player.js": "tv/player.js",
  "/tv/": "tv/index.html",
  "/tv/private/": "tv/private.html",
  "/admin": "admin.html",
  "/admin/": "admin.html",
  "/admin/worker.js": "admin-worker.js",
  "/admin.webmanifest": "admin.webmanifest",
  "/admin-192.png": "admin-192.png",
  "/admin-512.png": "admin-512.png",
  "/console.css": "console.css",
  "/private.js": "private.js",
  "/admin.js": "admin.js",
  "/admin.css": "admin.css",
  "/": "index.html",
  "/halls.js": "halls.js",
  "/fed.js":"fed.js", "/lease.js":"lease.js", "/silver.js":"silver.js",
  "/app.js": "app.js",
  "/campus.js": "campus.js",
  "/qrcode.js": "qrcode.js",
  "/rcv/20.png": "rcv/20.png",
  "/rcv/21.png": "rcv/21.png",
  "/rcv/22.png": "rcv/22.png",
  "/rcv/23.png": "rcv/23.png",
  "/rcv/24.png": "rcv/24.png",
  "/eligibility.js": "eligibility.js",
  "/art.js": "art.js",
  "/pilot.js": "pilot.js",
  "/pilot/johnson.webp": "pilot/johnson.webp",
  "/pilot/turn.webp": "pilot/turn.webp",
  "/pilot/davis.webp": "pilot/davis.webp",
  "/pilot/street.webp": "pilot/street.webp",
  "/pilot/office.webp": "pilot/office.webp",
  "/pilot/stranger.webp": "pilot/stranger.webp",
  "/pilot/talk.webp": "pilot/talk.webp",
  "/pilot/no.webp": "pilot/no.webp",
  "/pilot/answer.webp": "pilot/answer.webp",
  "/pilot/reach.webp": "pilot/reach.webp",
  "/pilot/run.webp": "pilot/run.webp",
  "/pilot/corner.webp": "pilot/corner.webp",
  "/pilot/ahead.webp": "pilot/ahead.webp",
  "/pilot/shock.webp": "pilot/shock.webp",
  "/pilot/help.webp": "pilot/help.webp",
  "/pilot/house.webp": "pilot/house.webp",
  "/pilot/kitchen.webp": "pilot/kitchen.webp",
  "/pilot/silence.webp": "pilot/silence.webp",
  "/pilot/mother.webp": "pilot/mother.webp",
  "/pilot/ashley.webp": "pilot/ashley.webp",
  "/style.css": "style.css",
  "/sw.js": "sw.js",
  "/app.webmanifest": "app.webmanifest",
  "/192.png": "192.png",
  "/512.png": "512.png",
};
export function readIntro(source = readFileSync(new URL("public/intro.md", import.meta.url), "utf8")) {
  return parseIntro(source, file => files["/" + file] === file && existsSync(new URL("public/" + file, import.meta.url)));
}
const mime = {
  html: "text/html",
  js: "text/javascript",
  css: "text/css",
  webmanifest: "application/manifest+json",
  png: "image/png",
  webp: "image/webp",
};
if (import.meta.main) {
  mkdirSync("data", { recursive: true });
  const publicHost = process.env.SCHOOL_PUBLIC_HOST;
  if (publicHost && !process.env.SCHOOL_INVITE) throw Error('Missing invite');
  const cookieName = !publicHost && process.env.SCHOOL_PREVIEW === '1' ? 'mega_preview' : 'mega';
  const sessionPattern = new RegExp(`(?:^|; )${cookieName}=([a-f0-9]{48})(?:;|$)`);
  const sha = process.env.RAILWAY_GIT_COMMIT_SHA || "";
  const revision = /^[0-9a-f]{40}$/.test(sha) ? sha : "";
  let windowEnd = 0, attempts = 0, accepted = 0;
  const invite = process.env.SCHOOL_INVITE || random().slice(0, 12),
    port = Number(process.env.PORT || 4173);
  const founders=JSON.parse(process.env.SCHOOL_FOUNDERS || '{}');
  const g = open(process.env.SCHOOL_DB || "data/world.sqlite", invite, Date.now(), decide, founders);
  const updateMarket=()=>g.quotes.refresh().catch(()=>console.warn('Silver cache unavailable'));
  updateMarket();setInterval(updateMarket,60000).unref();
  setInterval(() => {
    try {
      g.act("", null);
      g.schools.advance();
    } catch {
      console.error("Clock save failed; will retry");
    }
  }, 3000);
  createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
    );
    try {
      check(
        (publicHost && req.headers.host === publicHost) ||
        (req.socket.remoteAddress === "127.0.0.1" && ["localhost:" + port, "127.0.0.1:" + port].includes(req.headers.host)),
      );
      const route=/^\/p\/([a-f0-9]{48})\/(access|play|game)?$/.exec(req.url);
      if(route)res.setHeader('Referrer-Policy','no-referrer');
      if (req.url.startsWith('/admin/') && !Object.hasOwn(files,req.url)) return await g.admin(req, res);
      if(req.method==='GET' && req.url==='/silver.json'){
        res.setHeader('Content-Type','application/json');
        return res.end(JSON.stringify(g.quotes.read()));
      }
      if (req.method === "GET" && req.url === "/intro.json") {
        const shots = readIntro();
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify(shots));
      }
      const landing=route && !route[2],game=route?.[2]==='game';
      if (req.method === "GET" && (landing||game||Object.hasOwn(files, req.url))) {
        const file = landing?'private.html':game?'index.html':files[req.url];
        res.setHeader("Content-Type", mime[file.split(".").pop()]);
        const asset = readFileSync(new URL("public/" + file, import.meta.url));
        if (file !== "index.html") return res.end(asset);
        const html=game?asset.toString().replace('Adult playtest ·','Private school ·')
          .replace('Mega School • Eville Middle','Mega School • Private')
          .replace('★ EVILLE MIDDLE','★ PRIVATE').replace('<link rel="manifest" href="/app.webmanifest" />',''):asset.toString();
        return res.end(html
          .replace("{{revision}}", revision ? `/tree/${revision}` : "")
          .replace("{{version}}", revision.slice(0, 7) || "local"));
      }
      check(
        req.method === "POST" &&
          (req.url === "/play" || (route && ["access","play"].includes(route[2]))) &&
          req.headers.origin === (publicHost === req.headers.host ? "https://" : "http://") + req.headers.host &&
          req.headers["content-type"] === "application/json",
      );
      let body = "";
      req.setEncoding("utf8");
      for await (const s of req) {
        body += s;
        check(body.length <= 8192);
      }
      const key =
        req.headers.cookie?.match(sessionPattern)?.[1] ||
        "";
      const a = JSON.parse(body);
      check(a && typeof a === "object" && !Array.isArray(a));
      if(route){
        const token=req.headers.cookie?.match(/(?:^|; *)private_student=([a-f0-9]{48})(?:;|$)/)?.[1];
        const {session,...data}=g.schools.handle(route[1],route[2],token,a);
        if(session)res.setHeader('Set-Cookie',`private_student=${session}; HttpOnly; SameSite=Strict; Path=/p/${route[1]}/; Max-Age=2592000${publicHost?'; Secure':''}`);
        res.setHeader('Content-Type','application/json');
        return res.end(JSON.stringify(route[2]==='play'?data.state:data));
      }
      if (publicHost && a.op === "enroll") {
        if (Date.now() >= windowEnd) { windowEnd = Date.now() + 60000; attempts = accepted = 0; }
        if (attempts >= 10 || accepted >= 20) {
          res.statusCode = 429;
          return res.end("Too many enrollments. Try again in one minute.");
        }

      }
      let result;
      try {
        result = g.act(key, a);
      } catch (error) {
        if (publicHost && a.op === 'enroll') attempts++;
        throw error;
      }
      if (publicHost && a.op === 'enroll') accepted++;
      if (result.key !== key)
        res.setHeader(
          "Set-Cookie",
          `${cookieName}=${result.key}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000${publicHost ? "; Secure" : ""}`,
        );
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(result.state));
    } catch (e) {
      res.statusCode = e instanceof Refusal ? 403 : 400;
      res.end(e instanceof Refusal ? e.message : "Request failed");
    }
  }).listen(port, publicHost ? "0.0.0.0" : "127.0.0.1", () =>
    console.log(publicHost ? `Ready: https://${publicHost}` : `http://127.0.0.1:${port} • adult test invite: ${invite}`),
  );
}
