// AGPL-3.0-only • Run explicitly with node --test autoday.check.mjs
import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {cohort,simulate,viewDay,playtest} from './autoday.mjs';
import {labSchool} from './server.mjs';
import {reflection} from './reflections.mjs';
import {canSee} from './public/halls.js';
const school=labSchool();
const privateSocial=/"(social|perceptions|role|general|crushes|warmth|active|lastDay|shared|news|believed|confidence|loyalty|sensitivity|personal|invited|memories)":/;
function assertPrivate(day){
 assert(!privateSocial.test(JSON.stringify(day)));
 for(const {id} of day.cast)assert(!privateSocial.test(JSON.stringify(viewDay(day,id))));
}

test('autonomous day: persistent Souls, legal movement, local dialogue, witnessed cuts and continuity',()=>{
 const people=cohort(school), original=structuredClone(people);
 assert(people.length>12 && !people[0].npc);
 for(const p of people.slice(1))assert(p.npc && reflection(p,0).summary);
 const first=simulate(people,school,1), snapshot=JSON.stringify(people);
 const count=()=>people.flatMap(p=>Object.values(p.crushes??{})).filter(c=>c.active).length;
 const early=count();
 const next=simulate(people,school,2);
 const legacy=JSON.parse(snapshot);
 for(const p of legacy)delete p.crushes;
 const control=simulate(legacy,school,2);
 assert.notDeepEqual(next.encounters.map(e=>e.pair),control.encounters.map(e=>e.pair),
   'private interests should change who actually meets');
 // Pin the ordinary no-interest control, not the new social run.
 const baseline=structuredClone(original);
 const plain=simulate(baseline,school,1,null,{inner:false});
 for(const p of baseline)delete p.crushes;
 const ordinary=simulate(baseline,school,2,null,{inner:false});
 assert.deepEqual(first.encounters,plain.encounters);
 assert.deepEqual(control.encounters,ordinary.encounters);
 assert.deepEqual([plain,ordinary].map(day=>createHash('sha256').update(JSON.stringify(day)).digest('hex')),[
   '20125d5a4f5b221e2a1707b1a5d00ec6bb8727df1d463181c6ac81773c5da580',
   'd20ecd1c2fea2e353797023124ac10d17270033b722f5bbc23e896c5ba4b112b'
 ]);
 assert(early>0 && count()>0,'fixed lab cohort develops private crushes');
 console.log({activeDayOne:early,activeDayTwo:count()});
 for(const p of people)for(const key of Object.keys(p.crushes)){
   const peer=people.find(q=>q.social.key===key);
   assert(peer && peer!==p && p.social.perceptions[key]);
   assert(p.memories.some(m=>m.peer===peer.id && m.ok));
 }
 for(const day of [first,next])assertPrivate(day);
 assert.deepEqual(people.map(p=>p.social),original.map(p=>p.social));
 const restored=JSON.parse(snapshot);

 assert(legacy.every(p=>p.crushes));
 assert(people.some((p,i)=>JSON.stringify(p.crushes)!==JSON.stringify(legacy[i].crushes)),
   'day-one feelings affect day two, not just a fresh daily calculation');
 const beforeSocial=JSON.parse(snapshot);
 for(const p of beforeSocial){delete p.social;delete p.crushes}
 assert.deepEqual(simulate(beforeSocial,school,2),control);
 assert(beforeSocial.every(p=>!p.social && !p.crushes),'never guess missing draws');
 assert.deepEqual(simulate(restored,school,2),next);
 assert.deepEqual(restored,people);
 for(const p of restored){
   assert(Object.isFrozen(p.social) && Object.isFrozen(p.social.perceptions),'restore private state immutably');
   assert.throws(()=>{p.social=null},TypeError);
 }
 assert.deepEqual(people.map(p=>p.answers),original.map(p=>p.answers));
 for(const day of [first,next]){
   assert.equal(day.seconds,34200);
   assert(day.encounters.some(e=>!e.pair.includes(0)));
   assert(day.encounters.some(e=>e.pair.includes(0)));
   assert(day.encounters.some(e=>!e.accepted));
   for(const path of day.tracks){
     assert.equal(path[0].at,0);
     for(let i=1;i<path.length;i++){
       const last=path[i-1],to=path[i];assert(to.at>last.at);
       const actor={...last};school.move(actor,...to.step);
       for(const k of ['room','x','y'])assert.equal(actor[k],to[k]);
     }
   }
   for(const event of day.encounters){
     const [a,b]=event.pair.map(id=>day.tracks[id].findLast(v=>v.at<=event.at));
     assert(canSee(a,b.x,b.y) && canSee(b,a.x,a.y));
     assert.equal(a.room,b.room);assert(Math.abs(a.x-b.x)+Math.abs(a.y-b.y)<=2);
   }
   const v=viewDay(day,0);assert(v.frames.length>50);assert.equal(v.frames[0].at,0);
   assert.doesNotMatch(JSON.stringify(v),privateSocial);
   assert(!/"(answers|memories|auth|soul|goal|instructions)":/.test(JSON.stringify(v)));
   for(const f of v.frames){
     const [me,...seen]=f.cast;
     assert.equal(me.id,0);
     for(const other of seen)assert(other.room===me.room&&canSee(me,other.x,other.y));
   }
   for(const e of v.encounters){
     assert(e.pair.includes(0));
     for(const line of e.lines){
       const frame=v.frames.findLast(f=>f.at<=line.at);
       assert(frame.cast.some(q=>q.id===line.id));
     }
   }
   for(const slot of v.plan.filter(v=>v.type==='class'||v.type==='lunch')){
     const frame=v.frames.findLast(f=>f.at<=slot.start+120);
     assert.equal(frame.cast[0].room,slot.room);
   }
   for(const cut of v.cuts)assert(cut.start>=0 && cut.end<=day.seconds && cut.end>cut.start);
   console.log({day:day.number,students:people.length,encounters:day.encounters.length,mine:v.encounters.length,frames:v.frames.length,edition:v.cuts.reduce((n,c)=>n+c.end-c.start,0),followups:day.encounters.filter(e=>e.returning).length});
 }
 assert(next.encounters.some(e=>e.returning));assert(people.slice(1).some(p=>p.goals.length>1));
});
for(const copy of [false,true]){
 test(`${copy?'local copy':'stand-in'}: feelings in both directions survive saving without authorizing actions`,()=>{
   const profile=copy?{name:'Copy',look:3,answers:{},soul:{walk:true,chat:true,help:true,goal:'Connect'}}:undefined;
   const source=structuredClone(profile),people=cohort(school,profile),avatar=people[0];
   const soul=structuredClone(avatar.soul),social=structuredClone(avatar.social);
   // Observe ordinary encounters, without choosing a partner or injecting a draw.
   let number=0,outgoing=false,incoming=false;
   while(number<10 && !(outgoing && incoming)){
     const day=simulate(people,school,++number);
     outgoing=Object.values(avatar.crushes).some(c=>c.active);
     incoming=people.slice(1).some(p=>p.crushes[avatar.social.key]?.active);
     if(outgoing || incoming)assertPrivate(day);
   }
   assert(outgoing && incoming);
   assert.deepEqual(avatar.soul,soul);
   assert.deepEqual(avatar.social,social);
   const restored=JSON.parse(JSON.stringify(people));
   Object.assign(restored[0].soul,{walk:false,chat:false,help:false});
   const restricted=structuredClone(restored[0].soul),control=structuredClone(restored);
   delete control[0].crushes;
   const quiet=simulate(restored,school,number+1);
   assert.deepEqual(quiet,simulate(control,school,number+1));
   assert(!quiet.encounters.some(e=>e.pair.includes(0)));
   assert.deepEqual(restored[0].soul,restricted);
   assertPrivate(quiet);
   for(const p of people)for(const [key,c] of Object.entries(p.crushes)){
     if(c.active && (p===avatar || key===avatar.social.key)){
       assert.equal(restored[p.id].crushes[key].warmth,c.warmth*.8);
     }
   }
   assert.deepEqual(profile,source);
 });
}

test('an Auto copy cannot silently acquire talk, help or exploration permission',()=>{
 const profile={name:'Test',look:0,answers:{},soul:{walk:false,chat:false,help:false},auth:'private'};
 const people=cohort(school,profile);const day=simulate(people,school,1);
 assert(!day.encounters.some(e=>e.pair.includes(0)));assert(day.tracks[0].length>50);
 assert.equal(people[0].name,'Test');assert.deepEqual(people[0].answers,{});assert(!people[0].auth);
});
test('no private social data reaches any playtest perspective or the source profile',()=>{
 const profile={name:'Copy',look:3,answers:{},soul:{chat:true}};
 const original=structuredClone(profile);
 const result=playtest(school,profile);
 assert(result.copy);
 assert.doesNotMatch(JSON.stringify(result),privateSocial);
 assert.deepEqual(profile,original);
});

test('five uninterrupted days: TV is a projection of the same witnessed week, not five resets',()=>{
 const {days}=playtest(school);
 assert.equal(days.length,5);
 // Same authorized choices under either ownership flag; no prescribed partner or reply.
 const copy=playtest(school,{name:'Jerome',look:1,answers:{},soul:{walk:true,chat:true,help:true,goal:'Connect'}});
 assert(copy.copy);
 assert.deepEqual(copy.days.map(ch=>ch[0].encounters),days.map(ch=>ch[0].encounters));
 assert.doesNotMatch(JSON.stringify(days),privateSocial);
 const people=cohort(school),week=[];
 for(const [i,channels] of days.entries()){
   const day=simulate(people,school,i+1);week.push(day);
   assert.deepEqual(channels.map(c=>c.id),[0,1,2,15]);
   for(const channel of channels){
     assert.equal(channel.number,i+1);
     assert.equal(channel.seconds,34200);
     assert.deepEqual(channel.encounters,day.encounters.filter(e=>e.pair.includes(channel.id)));
     assert.deepEqual(channel.cuts,viewDay(day,channel.id).cuts);
     for(const e of channel.encounters)for(const line of e.lines){
       const [a,b]=e.pair.map(id=>day.tracks[id].findLast(t=>t.at<=line.at));
       assert.equal(a.room,b.room);assert(canSee(a,b.x,b.y)&&canSee(b,a.x,a.y));
     }
   }
   for(const e of day.encounters){
     const [a,b]=e.pair;
     if(e.lines[0].text.includes(' yesterday?')){
       assert(people[a].memories.some(m=>m.day===i && m.peer===b && m.ok),'yesterday requires a meeting yesterday');
     }
     const prior=people[a].memories.findLast(m=>m.peer===b && (m.day<i+1||m.day===i+1&&m.at<e.at));
     assert(!(prior?.personal&&prior.initiated&&!prior.ok),'respect a no until the other student initiates');
   }
 }
 const personal=people[0].memories.filter(m=>m.personal);
 assert(personal.some(m=>m.initiated) && personal.some(m=>!m.initiated),'fixed cohort exercises both directions');
 for(const student of people)for(const n of student.news??[]){
   const d=week[n.day-1];
   if(n.kind==='saw'){
     const witness=d.tracks[student.id].findLast(t=>t.at<=n.at);
     const invitation=d.encounters.find(e=>e.at===n.at&&e.pair[0]===n.actor&&e.pair[1]===n.subject);
     assert.match(invitation.lines[0].text,/dots and boxes/);
     for(const id of invitation.pair){
       const loc=d.tracks[id].findLast(t=>t.at<=n.at);
       assert.equal(loc.room,witness.room);assert(canSee(witness,loc.x,loc.y));
     }
   }else{
     const conversation=d.encounters.find(e=>e.at+10===n.at&&e.pair[0]===n.source&&e.pair[1]===student.id);
     assert(conversation.accepted);
     if(n.kind==='report')assert(people[n.source].news.some(m=>m.kind==='saw'&&m.actor===n.actor&&
       m.subject===n.subject&&m.day===n.origin.day&&m.at===n.origin.at));
     else assert.deepEqual(conversation.lines.map(l=>l.text),['Could we talk for a second, just us?','Sure. I’m listening.']);
   }
 }
});
