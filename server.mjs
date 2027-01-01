// Copyright 2026 Mega School contributors • AGPL-3.0-only
import {schoolMind,retainScene,ownerView,react,avatarTurn} from './school-mind.mjs';
import {fade,residualTrust,rememberedChats} from './ps0-memory.mjs';
import {influence} from './ps0-growth.mjs';
import {connection} from './relationships.mjs';
import {schoolTick,registrationDeadline,schoolTime,personal,clockLabel,classmates,timetable} from './broadcast.mjs';
import {crossing,floor,entrance,outside} from './public/halls.js';
import { billingMonth, syncBilling, campusOps, campusCommand, campusView, schoolInfo, canPlay, promote } from './campus.mjs';
import { eligibility, eligibilityWarning } from "./public/eligibility.js";
import { privateSchools, reservedSchool } from './private.mjs';
import { appointments } from './chief.mjs';
import { adminRoutes } from './admin.mjs';
import { DatabaseSync } from "node:sqlite";
import { createServer } from "node:http";
import { randomBytes, createHash } from "node:crypto";
import { parseIntro } from "./intro.mjs";
import { reflection, respond, tendencies, compareSouls } from "./reflections.mjs";
import { existsSync, readFileSync, mkdirSync } from "node:fs";
import { choices, defaults, decide, permits } from "./planner.mjs";
import { advancePhone, phoneView, phoneAction, household, advanceHome, familyView, familyAction } from "./family.mjs";
import {options as adOptions} from './public/spots.js';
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
// Local Auto-day lab uses the game's geometry and cast, never a live world.
export function labSchool(){
  return {hall,rooms,doors,move,cast:students.map(([name],i)=>({name,look:(i+2)%4}))};
}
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
function npcs(t,info,b,campus) {
  if(campus)return classmates(campus.roster,b,doors,campus);
  const base=students.map(([name, room, x, y, line, task, thanks], i) => ({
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
  if(!b)return base;
  return classmates(base,b,plan(info)).map(q=>{
    if(q.teacher)return {...q,line:'Have a question? Put your hand up.',thanks:'Back to your seat, please.'};
    if(q.line)return q;
    return {...q,line:['Did you hear the bell?','See you at lunch!','I keep taking the long way to class.','Meet me at Cross Hall after school.'][q.look],thanks:'Thanks!'};
  });
}
// Only the public Eville NPC generator feeds TV. Never serialize a world,
// a player snapshot, dialogue, or a private-school roster here.
function adPreferences(account){
  const fictionalAds=account?.fictionalAds??[];
  return {fictionalAds,showAds:account?.showAds===true};
}
function airFrame(now, tick, realtime) {
  const clock = schoolTime(now);
  const live = realtime && clock.open;
  // Reconstruct the last school day's passing periods with short classroom cuts.
  // These slots are deterministic (no player or saved tick input to positioning).
  const beat = Math.floor(now / 1000) % 160;
  const slot = personal({...clock,open:true},1).schedule.filter(v=>v.type==='pass')[Math.floor(beat/20)];
  const second = live ? clock.second : slot.start + Math.min(300,(beat%20)*19);
  const date = live ? clock.date : new Date(clock.day*86400000).toISOString().slice(0,10);
  const b = {...clock, date, second, open:true};
  const cast = npcs(tick,null,b).filter(q=>q.mode==='NPC').map(q=>({
    ...publicAvatar(q), teacher:!!q.teacher
  }));
  return { now, live, date, time:clockLabel(second), cast, rooms, hall, doors:plan(null),
    channels:['Pico','Maple','Byte'].map(id=>{
      const schedule=personal(b,students.findIndex(row=>row[0]===id)+1);
      return {id,period:schedule.schedule[schedule.index].name};
    }) };
}
function record(p, t, type, text, why = "Your choice",peer) {
  const stamp=p.schoolNow;
  p.log.unshift({t,type,text,why,actor:p.mode,...clock(t),...(stamp?{time:clockLabel(stamp.second),date:stamp.date,room:p.room,look:p.look}:{})});
  retainScene(p,p.log[0],peer);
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
  check(p.mode==='Live' && p.room===0 && (p.wing??1)===1 && p.x===box.x && p.y===3 && !Object.hasOwn(a,'owner'), 'Visit your locker in the hall first.');
  if (a.read===true) box.read=true;
  else if (['Mint','Blue','Coral','Plum'].includes(a.theme)) box.theme=a.theme;
  else {
    check(typeof a.item==='string' && Object.hasOwn(box.items,a.item) && box.items[a.item]===a.from, 'Check your inventory.');
    check(['bag','door','shelf'].includes(a.to) && a.from!==a.to && (a.to!=='door' || ['Class photo','Star sticker','Eville pennant','School pennant'].includes(a.item)));
    box.items[a.item]=a.to;
  }
}
function meet(p, q, t, op, why, classmates) {
  check(near(p, q), "Walk closer first");
  if (op === "help") {
    check(q.task,"No task available.");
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
      why,q,
    );
  } else
    record(
      p,
      t,
      "Conversation",
      `${q.name}: ${p.helped[q.id] === clock(t).day ? q.thanks : q.line}`,
      why,q,
    );
  // Keep the appearance of the NPC actually met, not a later roster snapshot.
  if(p.schoolNow?.open && q.mode==='NPC')p.log[0].npc={name:q.name,look:q.look};
  p.friends[q.id] = (p.friends[q.id] || 0) + 1;
  react(p,op,q,t,id=>classmates?.find(r=>r.id===id&&near(p,r)));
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
function autonomous(p, t, planner, info, residents) {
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
  const classmates=residents?residents.middle(p.schoolNow,p).filter(q=>!q.teacher):npcs(t,info);
  for (const q of classmates) {
    if (
      q.room === avoid ||
      (!s.walk && !near(p, q)) ||
      (!p.room && avoid === 0) ||
      (p.room !== q.room && avoid === 0)
    )
      continue;
    for (const op of ["help", "talk", "visit"]) {
      if (
        !permits(s,op) || (op === "help" && p.helped[q.id] === day)
      )
        continue;
      const key = op + q.id;
      const tie=residents&&op!=='visit'?connection(p.mind,q.id,s,op,t):undefined;
      if(tie?.avoid)continue;
      if (p.done[key] !== day)
        options.push({
          key,
          op,
          room: q.room,
          id: q.id,
          ...(residents&&planner===decide?{peerName:q.name}:{}),
          known: !!p.friends[q.id],
          ...(tie?{tie}:{}),
          ...(residents?.pull&&op==='talk'?{pull:residents.pull(p,q,t)}:{}),
          ...(residents&&op==='talk'&&residualTrust(p.mind,q.id)?{trust:true}:{}),
          ...(residents&&op==='talk'&&rememberedChats(p.mind,q.id)?{chats:true}:{}),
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
  if(residents&&p.mind?.concern)input.concern=p.mind.concern;
  if(residents&&planner===decide)input.growth=influence(p.mind);
  try {
    pick = planner(structuredClone(input));
  } catch {}
  const option = options.find((o) => o.key === pick?.key) || decide(input);
  p.destination = option.key;
  const q = classmates.find((n) => n.id === option.id);
  // Only the built-in planner can supply reasons. Recheck a custom pick
  // against all the alternatives if a concern could have changed the result.
  const best=planner===decide?pick:input.concern&&decide(input);
  const why=option.key===best?.key?best.why:decide({ ...input, options: [option] }).why;
  if (!near(p, q)) {
    const dir = s.walk && route(p, q, avoid, info);
    if (dir) travel(p, ...dir, info);
    p.episode?.(p,{type:'Plan',text:`${option.op} · ${q.name}`,why});
    return;
  }
  if (option.op === "visit")
    record(p, t, "Visit", "Explored " + (info?eraRooms(info):rooms)[q.room] + " near " + q.name, why);
  else {meet(p, q, t, option.op, why,classmates);residents?.meet(p,q,t,option.op)}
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

// Routine paths use legal door crossings, the same obstacles as Live and no Auto grants.
function toSeat(p,room,info){
  const entrances=plan(info),queue=[{x:p.x,y:p.y,entryY:p.entryY,room:p.room,path:''}];
  const seen=new Set();
  for(const u of queue){
    if(u.room===room && u.x===8 && u.y===6)return u.path;
    const id=[u.room,u.x,u.y].join();if(seen.has(id))continue;seen.add(id);
    for(const [i,dir] of steps.entries()){
      const v={...u,path:u.path+i};move(v,...dir,entrances);
      if(v.room && v.room!==room && v.room!==p.room)continue;
      queue.push(v);
    }
  }
  return '';
}
const steps=[[0,1],[1,0],[-1,0],[0,-1]];
function keepTime(p,b){
  Object.defineProperty(p,'schoolNow',{value:b,configurable:true});
}
const homeWing=p=>(p.wing??1)===1;
function resumeRoute(p,broadcast,info){
  const trip=p.routine;
  if(!homeWing(p))p.wing=1;
  Object.assign(trip,{path:toSeat(p,trip.destination,info),step:0,start:broadcast.second,override:false});
}
function attend(p,b,info,t){
  if(!b.open||p.inactive||p.graduated||p.account?.acknowledged===false)return false;
  const {schedule,index}=personal(b,p.id,p.districtPlan),slot=schedule[index];
  const stamp=b.day+':'+index, second=b.second;
  let trip=p.routine,changed=false;
  if(!trip||trip.stamp!==stamp){
    const next=slot.type==='pass'?schedule[index+1]:slot;
    const destination=slot.type==='arrival'||slot.type==='club'?0:next.room;
    if(destination&&!homeWing(p))p.wing=1;
    const path=destination?toSeat(p,destination,info):'';
    trip=p.routine={stamp,path,destination,step:0,start:slot.start,override:false};changed=true;
    if(slot.type==='club'||slot.type==='arrival'){
      if(p.room)Object.assign(p,outside(p,plan(info)),{room:0,entryY:undefined});
      rememberHall(p,info);
      record(p,t,'Bell',slot.type==='club'?'Dismissal · Extracurricular time':'Arrival at school','School schedule');
    }
    if(p.morning?.length&&p.morning[0].day<b.day){
      for(const item of p.morning)record(p,t,'Thought',item.text,'A thought crossed my mind');
      p.morning=[];
    }
  }
  if(trip.override||!trip.destination)return changed;
  const limit=Math.min(trip.path.length,Math.floor((second-trip.start)*3));
  // Recheck before walking; same-second reads must not undo a lift ride.
  if(trip.step<limit&&!homeWing(p))p.wing=1;
  while(trip.step<limit){travel(p,...steps[+trip.path[trip.step++]],info);changed=true}
  if(homeWing(p) && p.room===slot.room && !trip.logged && trip.step===trip.path.length){
    trip.logged=true;changed=true;record(p,t,'Attendance',`Arrived for ${slot.name} · ${slot.teacher}`,'Routine attendance');
  }
  return changed;
}
function control(p,a,broadcast,period,t,info){
  const op=a.op;
  const physical=['move','talk','help','wave','locker','ditch','attend','raiseHand'];
  if(!broadcast.open)check(!physical.includes(op),'School is off the air.');
  if(p.observing)check(!physical.includes(op),'Take control first.');
  if(op==='observe'||op==='takeControl'){
    check(broadcast.open);p.observing=op==='observe';
    if(!p.observing)p.mode='Live';
    if(p.routine){
      if(p.observing && p.routine.destination && (p.routine.override||!homeWing(p)))resumeRoute(p,broadcast,info);
      else if(!p.observing)p.routine.override=true;
    }
    return true;
  }
  if(op==='thought'){
    check(typeof a.text==='string' && a.text.trim() && a.text.length<=220,'Use 1–220 characters.');
    const queue=p.morning??=[];check(queue.length<5,'Five thoughts are already queued.');
    queue.push({text:a.text.trim(),day:broadcast.day});return true;
  }
  if(op==='mode')p.observing=false;
  if(op==='move'&&p.routine)p.routine.override=true;
  if(['ditch','attend','raiseHand'].includes(op)){
    check(p.mode==='Live' && p.account?.acknowledged!==false && p.routine);
    if(op==='attend'){
      check(['class','lunch','pass'].includes(period.type));
      resumeRoute(p,broadcast,info);
    }else{
      check(period.type==='class'&&homeWing(p)&&period.room===p.room,'You need to be in class.');
      if(op==='ditch'){
        p.routine.override=true;Object.assign(p,outside(p,plan(info)),{room:0,entryY:undefined});rememberHall(p,info);
        record(p,t,'Ditch',`Left ${period.name} early`,'Your choice');
      }else {
        record(p,t,'Class',`${period.teacher}: “Absolutely. It’s on the test.”`,'Asked about the test');
        react(p,'test');
      }
    }
    return true;
  }
  return false;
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
  const broadcast=w.broadcast?personal(w.broadcast,p.id,p.districtPlan):null;
  const period=broadcast?.schedule[broadcast.index];
  if(broadcast)keepTime(p,broadcast);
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
  if (broadcast&&control(p,a,broadcast,period,t,info)){}
  else if(a.op==='wing'&&w.residents){
    check(p.mode==='Live'&&broadcast.open&&!p.room&&p.x===crossing.x&&p.y===crossing.y&&Number.isInteger(a.wing)&&a.wing>=1&&a.wing<=(p.grade>=9?9:6),'Visit the lift at Cross Hall.');
    p.wing=a.wing;
  }
  else if(a.op==='fictionalAds'){
    check(!admission && !broadcast?.practice && Array.isArray(a.selected) &&
      a.selected.length<=adOptions.length && a.selected.every(k=>adOptions.includes(k)));
    check(a.showAds===undefined || typeof a.showAds==='boolean');
    identity.fictionalAds=[...new Set(a.selected)];
    if(a.showAds!==undefined)identity.showAds=a.showAds;
  }
  else if (a.op==='advanceGrade'){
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
    if(broadcast?.open&&!p.routine){attend(p,broadcast,info,t);p.routine.start=broadcast.second;schoolMind(p,broadcast);}
  } else if (a.op === "answer" || a.op === "later") {
    check(!p.account || p.account.acknowledged, "Acknowledge registration first.");
    respond(p, a, now, check);
  } else if (a.op === "move") {
    check(p.mode === "Live");
    if (now - (p.last ?? -500) >= 65) {
      const {x,y,room}=p;
      travel(p, a.dx, a.dy, info);
      if(x!==p.x||y!==p.y||room!==p.room)p.episode?.(p,{type:'Move',why:'Your choice'});
      p.last = now;
    }
  } else if (["talk", "help"].includes(a.op)) {
    check(p.mode === "Live");
    const classmates=w.residents?w.residents.middle(broadcast,p):npcs(t,info,broadcast);
    let q=classmates.find(q=>q.id===a.id);
    // Recheck the previous server second for a moving peer, never trust a client coordinate.
    if(!w.residents && a.op==='talk' && period?.type==='pass' && !near(p,q) && broadcast.second>period.start){
      q=npcs(t,info,{...broadcast,second:broadcast.second-1}).find(q=>q.id===a.id);
    }
    if(a.game!==undefined)check(a.op==='talk'&&a.share===undefined&&(a.game===true?w.residents?.canAsk?.(p,q):
      ['yes','no'].includes(a.game)&&w.residents?.canReply?.(p,q,t)),
      'That invitation is unavailable. Give them space.');
    if(a.share!==undefined){
      check(a.op==='talk'&&q?.index!=null&&Number.isInteger(a.share)&&w.residents?.offer?.(p,q,t)?.step===a.share,
        'That report is no longer available. Talk again.');
    }
    meet(p,q,t,a.op,undefined,classmates);
    const report=w.residents?.meet(p,q,t,a.op,a.share!==undefined,a.game);
    if(report)extra={...extra,report};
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
    react(q,'received',p);react(p,'sent',q);
  } else if (["optIn","optOut","pitch","sell","offer","hire","work","buy","allocation","listStall"].includes(a.op)) {
    manage(w,p,a,check,record);
  } else if (["create", "join", "leave", "project", "stand", "vote"].includes(a.op)) {
    organize(w, p, a, check, record);
  } else if (a.op && a.op !== "enroll") throw new Refusal("Unknown action");
  if (info && a.op==='help')p.termHelp=true;
  w.online.set(p.id, now);
  const { mind, routine, auth, attestation, answers, nextPrompt, shareCode, invitedBy, household: home, registration, billing, ...me } = p;
  ownerView(me,mind,broadcast);
  // Older saves can still contain the retired Auto style. Never offer it as an instruction.
  if(!admission)Object.assign(me,adPreferences(identity));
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
      registrationDeadline: p.account?.fee && p.account.balance < 0
        ? registrationDeadline(p.account.dueDay, w.broadcastAnchor, broadcast?.date, attestation?.acceptedAt, w.start) : undefined,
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
      ...(broadcast?{broadcast:{...broadcast,manual:!!routine?.override,walking:!!routine&&!routine.override&&routine.step<routine.path.length},time:clockLabel(broadcast.second),period:period?.name??'Off the air'}:{}),
      tick: t,
      students: w.residents?w.residents.middle(broadcast,p).map(({index,lane,...pose})=>pose):npcs(t,info,broadcast),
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
export function open(path, invite, start = Date.now(), planner = decide, founders={}, realtime=false) {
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
  let evilleTick=load().tick;
  function sync(root,w,info,now,accounts,privateId,local=false){
    const broadcast=(local||realtime)?schoolTime(now):null;
    if(broadcast&&w.residents?.legacyReplay)broadcast.legacyReplay=true;
    const init=!!broadcast&&!w.broadcastAnchor;
    if(broadcast)Object.defineProperty(w,'broadcast',{value:broadcast,configurable:local});
    const target=broadcast?schoolTick(w,broadcast):Math.max(w.tick,Math.floor((now-w.start)/10000));
    const id=privateId??info?.id??'Eville';
    if(!presence.has(id))presence.set(id,new Map());
    const online=presence.get(id);
    let changed = init || w.tick !== target || !w.fund?.silver || w.players.some(p=>!p.household || ((!p.account || p.account.acknowledged) && !p.household.line));
    const day=Math.floor(target/48);
    if(w.residents&&!w.players[0].graduated&&broadcast?.open&&target>w.tick){
      fade(w.players[0].mind,target);
      w.residents.age?.(w.players[0],target,broadcast);
    }
    for(const player of w.players){
      if(player.inactive||local&&player.graduated)continue;
      if(info)bindSouls(root,player,accounts.get(player.auth),info,day);
      if(broadcast){
        keepTime(player,broadcast);
        if(attend(player,broadcast,info,target))changed=true;
        if(schoolMind(player,broadcast))changed=true;
        if(w.residents&&broadcast.open&&target>w.tick)avatarTurn(player,broadcast,target);
      }
      advanceHome(household(player,day),day);
      if(!player.account || player.account.acknowledged)advancePhone(player.household,target);
    }
    for (const p of w.players)
      if (p.mode === "AI" && !p.inactive && !(local&&p.graduated) && (!broadcast || (broadcast.open&& !p.routine?.destination))) {
        if (target - w.tick > 96)
          record(
            p,
            target - 96,
            "Rest",
            "Long absence: resumed last two days only",
            "Catch-up limit",
          );
        for (let i = Math.max(w.tick + 1, target - 95); i <= target; i++)
          autonomous(p, i, planner, info,w.residents);
      }
    if(w.residents&&broadcast?.open&&target>w.tick){
      if(target!==w.tick+1)throw Error('Missed a district decision');
      w.residents.turn(w,broadcast,target,clock(target).period);
    }
    settle(w,Math.floor(target/48),record);
    advance(w, target);
    w.tick = target;
    if(w===root && !privateId)evilleTick=target;
    Object.defineProperty(w, "online", { value: online });
    Object.defineProperty(w, "invite", { value: invite });
    return changed;
  }
  // Disposable rehearsals have no reference to persistent players or write path.
  const rehearsals=new Map();
  function practice(w,key,a,now,admission,calendar=schoolTime(now)){
    const owner=hash(key),original=w.players.find(p=>p.auth===owner);
    check(original&&original.account?.acknowledged&&!original.inactive,'Invite needed');
    for(const [id,entry] of rehearsals)if(entry.until<=now)rehearsals.delete(id);
    if(a.op==='rehearse'){
      check(!calendar.open,'School is already open.');
      const student=structuredClone(original);
      Object.assign(student,{...crossing,room:0,mode:'Live',observing:false});
      delete student.mind;delete student.routine;delete student.last;delete student.morning;
      const copy={...society(),tick:w.tick,players:[student]};
      settle(copy,Math.floor(w.tick/48),record);advance(copy,w.tick);
      if(rehearsals.size>=50)rehearsals.delete(rehearsals.keys().next().value);
      rehearsals.set(owner,{copy,start:now,second:495*60,until:now+1800000});
    }
    const entry=rehearsals.get(owner);
    check(entry,'Practice ended. Reload to return to school.');
    check(!a.op||['rehearse','nextBell','move','locker','help','talk','raiseHand','ditch','attend','observe','takeControl'].includes(a.op),'Unavailable in practice.');
    const {copy}=entry,student=copy.players[0];
    let second=entry.second+Math.max(0,Math.floor((now-entry.start)/1000));
    const b={...calendar,open:true,practice:true,second:Math.min(61199,second)};
    if(a.op==='nextBell'||second>=61200){
      const {index,schedule}=personal(b,student.id);
      const next=schedule[index+1];
      entry.second=b.second=next?.start??495*60;entry.start=now;
      if(!next)Object.assign(student,{...crossing,room:0});
    }
    const sandbox={...copy,start:w.start,online:new Map(),broadcast:b,broadcastAnchor:w.broadcastAnchor};
    if(w.residents)sandbox.residents={middle:w.residents.middle,meet(){}};
    keepTime(student,b);
    attend(student,b,null,copy.tick);
    if(a.op==='rehearse')student.routine.override=true;
    const moment=personal(b,student.id);
    if(a.op==='nextBell'&&moment.schedule[moment.index].type==='class'){
      // A practice jump includes walking the missed route, not a saved teleport.
      student.routine.start-=120;
      attend(student,b,null,copy.tick);
    }
    return command(sandbox,key,['rehearse','nextBell'].includes(a.op)?{}:a,now,sandbox,null,student,null,admission);
  }
  function act(key,a,now=Date.now()){
    const root=load(),accounts=new Map(root.players.map(p=>[p.auth,p]));
    if(realtime && a && (a.practice||a.op==='rehearse'||a.op==='leavePractice')){
      check(!a.realm||a.realm==='Eville');
      if(a.op!=='leavePractice')return practice(root,key,a,now);
      rehearsals.delete(hash(key));a={};
    }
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
    if(process.env.SCHOOL_PUBLIC_HOST && account)result.districtAccess=chiefs.access(account,root.players);
    return result;
  }
  const schools=privateSchools(db,{
    check,checkName,
    fresh:()=>({...society(),start:Date.now(),tick:0,players:[]}),
    tick:s=>sync(s.world,s.world,null,Date.now(),null,s.id),
    play(s,key,a,member){
      const w=s.world, now=Date.now();
      if(realtime&&(a.practice||a.op==='rehearse'||a.op==='leavePractice')){
        if(a.op!=='leavePractice'){
          const {state}=practice(w,key,a,now,member);
          return {state:{...state,privateSchool:s.name},changed:false};
        }
        rehearsals.delete(hash(key));a={};
      }
      const changed=sync(w,w,null,now,null,s.id);
      const first=!member.playerId;
      if(first)check(!a.op);
      const action=first?{op:'enroll',name:member.name,look:member.look}:a;
      const {state}=command(w,key,action,now,w,null,null,null,member);
      member.playerId=state.me.id;
      return {state:{...state,privateSchool:s.name,guardian:member.kind==='guardian',first},changed:changed||first||!!a.op};
    },
  });
  const chiefs=appointments(db,load,()=>schools.admin({op:'list'}).schools,check);
  const episodeSettings=key=>adPreferences(key?load().players.find(p=>p.auth===hash(key)):null);
  function labProfile(key){
    const p=key&&load().players.find(v=>v.auth===hash(key));
    if(!p || !p.account?.acknowledged)return null;
    const {name,look,answers,soul}=p;
    return {name,look,answers,soul};
  }
  function localCampus(factory,secret,hosted=false){
    // Only this adapter can authenticate a world request or update shared aspirations.
    const engine={
      hosted,npcs,school:{doors,rooms,hall},
      greet(p,q,t){
        p.friends[q.id]=(p.friends[q.id]||0)+1;
        record(p,t,'Wave',q.name+' said hello.','Nearby student',q);
        react(p,'hello',q,t);
      },
      sync(world,time){sync(world,world,null,time,null,'PS0',true)},
      fresh(profile,time,now,archive){
        const w={...society(),start:time,tick:0,players:[]};
        this.sync(w,time);
        // Internal admission uses ordinary registration, never generates a session or a bill.
        const {name,look}=profile;
        command(w,'PS0',{op:'enroll',name,look},now,w,null,null,null,{id:'PS0'});
        Object.defineProperty(w.players[0],'episode',{value:archive?.avatar,configurable:true});
        command(w,'PS0',{op:'ackRegistration'},now,w,null,null,null);
        const p=w.players[0];delete p.attestation;
        const box=p.locker;box.notes[0]=box.notes[0].replace('Eville','P.S. 0');
        delete box.items['Eville pennant'];box.items['School pennant']='shelf';
        return w;
      },
      practice(w,a,now,owner){
        const key='PS0:'+owner;
        if(a.op==='leavePractice'){
          rehearsals.delete(hash(key));return this.play(w,{},now);
        }
        // Only this detached copy gets a rehearsal identity, scoped per account.
        w.players[0].auth=hash(key);
        return practice(w,key,a,now,null,w.broadcast).state;
      },
      play(w,a,now){return command(w,'PS0',a,now,w,null,null,null).state}
    };
    const district=factory(db,engine,check,secret);
    function play(key,a,now=Date.now(),summary=false){
      const root=load(),profile=key&&root.players.find(v=>v.auth===hash(key));
      if(hosted){
        const appointment=chiefs.access(profile,root.players);
        if(!appointment && summary)return undefined;
        check(appointment,'Unknown school.');
        return district.request(null,a,now,summary,appointment);
      }
      check(profile?.account?.acknowledged,'Sign in and finish registration first.');
      const result=district.request(profile,a,now,summary);
      if(['soul','answer','later'].includes(a.op))save.run(JSON.stringify(root));
      return result;
    }
    // No scans of the account registry or preview journals on hosted clock ticks.
    return {tick:now=>(!hosted||chiefs.assigned())&&district.tick(now),play};
  }
  return { act, localCampus, episodeSettings, labProfile, air:now=>airFrame(now,evilleTick,realtime), schools, quotes:market(db), admin: adminRoutes(process.env.SCHOOL_ADMIN_HASH, process.env.SCHOOL_PUBLIC_HOST, load,schools.admin,presence,schools.summary,chiefs.manage,realtime), close: () => db.close() };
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
  "/personal-tv.js": "personal-tv.js",
  "/receiver.css": "episode.css",
  "/spots.js": "spots.js",
  "/air.js": "air.js",
  "/app.js": "app.js",
  "/schoolverse.js": "schoolverse.js",
  "/traffic.js": "traffic.js",
  "/broadcast.js": "broadcast.js",
  "/station.js": "station.js",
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
  const g = open(process.env.SCHOOL_DB || "data/world.sqlite", invite, Date.now(), decide, founders, !!publicHost || process.env.SCHOOL_REALTIME!=='0');
  const ps0=(publicHost || process.env.SCHOOL_PREVIEW==='1') &&
    g.localCampus((await import('./ps0.mjs')).district,publicHost?null:undefined,!!publicHost);
  if(ps0){
    // Small slices yield between batches; a closed phone never owns this clock.
    const pump=()=>{
      try{if(ps0.tick())return setTimeout(pump,16).unref()}catch{console.error('P.S. 0 clock failed')}
      setTimeout(pump,500).unref();
    };
    pump();
  }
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
      // Isolated fictional test episode. Never expose the fixture on a public host.
      const preview=!publicHost && process.env.SCHOOL_PREVIEW==='1';
      const autoDay=preview && req.url==='/autoday.json';
      async function sendWeek(tauAuto){
        const key=req.headers.cookie?.match(sessionPattern)?.[1];
        const {playtest}=await import('./autoday.mjs');
        const result=playtest(labSchool(),g.labProfile(key),{tauAuto});
        // A channel grants a camera perspective, never another student's phone.
        for(const view of result.tauDays.flat())if(view.id!==0)delete view.tau;
        res.setHeader('Content-Type','application/json');
        return res.end(JSON.stringify(tauAuto ? {tauDays:result.tauDays,copy:result.copy} : {...result,...g.episodeSettings(key)}));
      }
      if(preview && req.method==='GET'){
        if(autoDay)return await sendWeek(false);
        if(['/autoday','/autoday.js','/autoday.css'].includes(req.url)){
          const file=req.url==='/autoday'?'/autoday.html':req.url;
          res.setHeader('Content-Type',mime[file.split('.').pop()]);
          return res.end(readFileSync(new URL('public'+file,import.meta.url)));
        }
        if(req.url==='/episode.json'){
          const key=req.headers.cookie?.match(sessionPattern)?.[1];
          res.setHeader('Content-Type','application/json');
          return res.end(JSON.stringify({school:{hall,rooms,doors:plan(null)},
            plans:[1,2,3].map(timetable),...g.episodeSettings(key)}));
        }
        if(['/episode.html','/episode.js','/episode.css'].includes(req.url)){
          res.setHeader('Content-Type',mime[req.url.split('.').pop()]);
          return res.end(readFileSync(new URL('public'+req.url,import.meta.url)));
        }
      }
      if(req.method==='GET' && req.url==='/air.json'){
        res.setHeader('Content-Type','application/json');
        return res.end(JSON.stringify(g.air(Date.now())));
      }
      if(req.method==='GET' && req.url==='/school-clock.json'){
        const {date,second,open,next,zone}=schoolTime(Date.now());
        res.setHeader('Content-Type','application/json');
        return res.end(JSON.stringify({date,second,open,next,zone}));
      }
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
          (autoDay || req.url === "/play" || (route && ["access","play"].includes(route[2]))) &&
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
      if(ps0 && req.url==='/play' && a.realm==='PS0'){
        res.setHeader('Content-Type','application/json');
        return res.end(JSON.stringify(ps0.play(key,a)));
      }
      if(autoDay){
        check(Object.keys(a).length===1 && typeof a.tauAuto==='boolean');
        return await sendWeek(a.tauAuto);
      }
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
      if(!a.practice){
        result.state.evilleTime=result.state.campus?clockLabel(schoolTime(Date.now()).second):result.state.time;
        if(ps0 && (!publicHost||result.districtAccess) && result.state.me.account?.acknowledged){
          try{result.state.ps0=ps0.play(result.key,{},Date.now(),true)}
          catch{result.state.ps0Unavailable=true}
        }
      }
      res.end(JSON.stringify(result.state));
    } catch (e) {
      res.statusCode = e instanceof Refusal ? 403 : 400;
      res.end(e instanceof Refusal ? e.message : "Request failed");
    }
  }).listen(port, publicHost ? "0.0.0.0" : "127.0.0.1", () =>
    console.log(publicHost ? `Ready: https://${publicHost}` : `http://127.0.0.1:${port} • adult test invite: ${invite}`),
  );
}
