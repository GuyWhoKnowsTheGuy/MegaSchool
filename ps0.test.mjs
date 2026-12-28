// AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {open} from './server.mjs';
import {district} from './ps0.mjs';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
const secret='fixture-only-not-a-real-key',start=Date.parse('2026-08-24T12:30Z');
const enroll={op:'enroll',adult:true,eligibilityVersion:1,name:'Fern',look:1,invite:'fixture'};
function setup(path=':memory:',session,now=start,operator=secret){
 const g=open(path,'fixture',now,undefined,{},true);
 const key=session||g.act('',enroll,now).key;
 const home=(a={})=>g.act(key,a,now).state;
 if(!session)home({op:'ackRegistration'});
 const d=g.localCampus(district,operator);
 const play=(a={})=>d.play(key,a,now);
 const control=(action,args={})=>play({op:'psClock',action,...args}).ps0;
 const finish=()=>{let n=0;while(d.tick(now))assert(++n<5000);return play()};
 return {key,home,play,control,finish,tick:()=>d.tick(now),unlock:()=>control('unlock',{key:secret}),away:n=>now+=n,close:g.close};
}
test('new districts follow the current Chicago second without pre-enrollment turns, with or without a key',t=>{
 for(const operator of [secret,null]){
   const now=Date.parse('2026-12-28T14:05:59.975Z');
   const {play,control,away,finish,close}=setup(':memory:',null,now,operator);t.after(close);
   const first=play();assert.equal(first.ps0.running,true);
   assert.equal(first.ps0.stamp,'2026-12-28T08:05:59');assert.equal(first.ps0.progress,1);
   assert.equal(first.ps0.time,first.evilleTime);assert(first.broadcast.open);assert(first.tick<48);
   assert.equal(first.ps0.enabled,!!operator);assert.throws(()=>control('pause'));
   away(25);assert.equal(play({op:'psHigh'}).stamp,'2026-12-28T08:06:00');
   away(3600000);const later=finish();assert.equal(later.ps0.stamp,'2026-12-28T09:06:00');
   assert.equal(later.tick-first.tick,Math.floor(96*48/570)-Math.floor(36*48/570));assert.equal(play({op:'psHigh'}).stamp,later.ps0.stamp);
 }
});
test('restart across the fall clock change processes exactly the student decisions since admission',t=>{
 const path=mkdtempSync(tmpdir()+'/ps0-dst-')+'/journal';
 const friday=Date.parse('2026-10-30T21:40Z'),monday=Date.parse('2026-11-02T13:42Z');
 const first=setup(path,null,friday);assert.equal(first.play().ps0.stamp,'2026-10-30T16:40:00');first.close();
 const next=setup(path,first.key,monday);t.after(next.close);
 const state=next.finish();assert.equal(state.ps0.stamp,'2026-11-02T07:42:00');
 assert.equal(next.play({op:'psHigh'}).stamp,state.ps0.stamp);
 next.unlock();next.control('pause');
 const db=new DatabaseSync(path,{readOnly:true});t.after(()=>db.close());
 const lives=JSON.parse(db.prepare('SELECT body FROM ps0_lives ORDER BY id DESC LIMIT 1').get().body);
 // Friday's final turn, Monday's opening turn and the first 11m53s boundary.
 assert.equal(lives.length,1385);assert(lives.every(q=>q.turns===3));
});
test('a jump before enrollment creates a clean branch at arrival, retaining the live future',t=>{
 const now=Date.parse('2026-12-28T14:05:59.975Z');
 const {play,unlock,control,away,finish,close}=setup(':memory:',null,now);t.after(close);
 unlock();play({op:'rename',name:'Future'});control('save');
 const past=control('set',{date:'2026-08-24T07:30'});
 assert.equal(past.stamp,'2026-08-24T07:30:00');assert.equal(past.running,true);
 assert.equal(play().me.name,'Fern');away(1000);assert.equal(finish().ps0.stamp,'2026-08-24T07:30:01');
 control('switch',{index:0});assert.equal(play().me.name,'Future');assert.equal(play().ps0.running,false);
 const earlier=control('set',{date:'2026-11-26T15:00'});
 assert.equal(earlier.stamp,'2026-11-26T15:00:00');assert.equal(earlier.running,false);
 assert.equal(play().broadcast.open,false);assert.equal(play().tick,0);
 control('restore',{index:0});assert.equal(play().me.name,'Future');
});
test('legacy default and deliberate genesis pauses are indistinguishable: only the operator can branch live',()=>{
 const path=mkdtempSync(tmpdir()+'/legacy-clock-')+'/journal';
 const old=setup(path);old.play();old.close();
 // Pre-change default journal: null anchor, no record of pause intent.
 const db=new DatabaseSync(path);
 db.exec("UPDATE ps0_main SET body=json_set(body,'$.lines[0].anchor',NULL)");
 const journal=()=>db.prepare('SELECT body FROM ps0_main').get().body;
 const original=journal(),now=Date.parse('2026-12-25T18:00Z');
 const current=setup(path,old.key,now);
 assert.equal(current.play().ps0.running,false);assert.equal(current.tick(),false);
 assert.throws(()=>current.control('live'));assert.equal(journal(),original);
 current.unlock();const next=current.control('live');
 assert(next.running);assert.equal(next.stamp,'2026-12-25T12:00:00');assert.equal(current.play().broadcast.open,false);
 assert.deepEqual(JSON.parse(journal()).lines[0],JSON.parse(original).lines[0]);
 current.control('pause');current.close();db.close();
 const later=setup(path,old.key,now+31*86400000);
 assert.equal(later.finish().ps0.stamp,next.stamp);later.unlock();
 assert.equal(later.control('switch',{index:0}).stamp,'2026-08-24T07:30:00');later.close();
});
test('same ordinary screen data, classmates, movement, family and wallet; only aspirations cross',()=>{
 const {home,play,close}=setup();
 const initial=home(),p=play();assert.equal(p.me.grade,6);assert.equal(p.ps0.active,true);
 assert.deepEqual(p.students.find(q=>q.id==='Pico'),{...initial.students.find(q=>q.id==='Pico'),grade:6,wing:1,locker:2});
 for(const k of ['people','rooms','doors','broadcast','hall','coop'])assert.deepEqual(p[k],initial[k],k);
 assert.deepEqual(p.me.account,initial.me.account);assert.deepEqual(p.me.phone,initial.me.phone);
 assert(!p.me.billing&&!p.me.auth&&!p.me.tau);
 assert.equal(play({op:'move',dx:1,dy:0}).me.x,p.me.x+1);assert.equal(home().me.x,p.me.x);
 play({op:'rename',name:'Reed'});assert.equal(home().me.name,'Fern');
 play({op:'soul',soul:{...p.me.soul,walk:true,goal:'Explore'}});
 assert.equal(home().me.soul.goal,'Explore');assert.equal(home().me.soul.walk,false);
 const q=home().me.reflection;home({op:'answer',id:q.id,choice:0});assert.equal(play().me.reflection.answered,1);
 for(const op of ['share','replaceInvite','billing','schoolVote','enterRealm','enroll','rehearse','advanceGrade','unlock','lunch'])assert.throws(()=>play({op}));
 close();
});
test('authorized travel runs actual attendance, Auto, calls and intervening school ticks; paused stays paused',()=>{
 const {control,finish,play,unlock,away,close}=setup();
 assert.throws(()=>control('week'));assert.throws(()=>control('unlock',{key:'bad'}));assert.equal(unlock().god,true);control('pause');
 play({op:'mode',mode:'AI'});play({op:'thought',text:'Today is the day'});
 const trip=control('week');assert(trip.progress<1);assert.throws(()=>play({op:'move',dx:1,dy:0}));
 const end=finish();assert.equal(end.ps0.stamp,'2026-08-31T07:30:00');assert.equal(end.tick,240);
 assert(end.me.log.some(v=>v.type==='Attendance'));assert(!end.me.log.some(v=>v.type==='Rest'));
 assert(!end.me.morning.length);assert.equal(end.ps0.running,false);
 control('resume');control('bell');away(4000);assert.equal(finish().ps0.stamp,'2026-08-31T08:00:00');
 away(3000);assert.equal(finish().ps0.stamp,'2026-08-31T08:00:03');
 control('pause');control('set',{date:'2026-09-04T08:00'});assert.equal(finish().ps0.running,false);
 assert.equal(control('day').target,'2026-09-08T08:00:00');finish();
 control('lock');assert.throws(()=>control('resume'));close();
});
test('rewind branches from prior main-engine actions, immutable future, reset, restore and restart',()=>{
 const path=mkdtempSync(tmpdir()+'/main-ps-')+'/state.db';
 const {key,play,control,finish,unlock,close}=setup(path);unlock();
 play({op:'rename',name:'Reed'});control('save');control('resume');control('bell');finish();
 play({op:'rename',name:'Willow'});control('day');const future=finish();
 assert.throws(()=>control('set',{date:'2026-02-31T08:00'}));
 control('set',{date:'2026-08-24T07:55'});const prior=finish();
 assert.equal(prior.me.name,'Reed');assert.equal(prior.ps0.running,true);assert.equal(prior.ps0.line,1);
 assert.equal(future.registrationDeadline,'Due in 42 days · October 6');
 assert.equal(prior.registrationDeadline,'Due in 43 days · October 6');
 assert(!prior.me.log.some(v=>v.type==='Attendance'));play({op:'rename',name:'Oak'});
 control('switch',{index:0});assert.deepEqual(finish().me,future.me);
 control('restore',{index:0});assert.equal(finish().me.name,'Reed');
 control('reset');assert.equal(finish().me.name,'Fern');close();
 const resumed=setup(path,key);assert.equal(resumed.play().ps0.god,false);
 assert.equal(resumed.unlock().lines.length,4);resumed.control('switch',{index:1});assert.equal(resumed.finish().me.name,'Oak');
 resumed.control('switch',{index:0});assert.equal(JSON.stringify(resumed.finish().me),JSON.stringify(future.me));resumed.close();
});
test('the ordinary world follows shared aspirations during away advancement without borrowing permissions or rewinding a wall deadline',()=>{
 const {home,play,control,finish,unlock,close}=setup();unlock();
 const init=play();play({op:'mode',mode:'AI'});
 play({op:'soul',soul:{...init.me.soul,chat:true,walk:true,help:false}});
 const q=init.me.reflection;play({op:'answer',id:q.id,choice:0});
 home({op:'soul',soul:{...home().me.soul,goal:'Connect',help:true}});
 control('week');const end=finish();
 assert.equal(end.me.soul.help,false);assert.equal(end.me.soul.goal,'Connect');
 assert.equal(end.me.reflection.due,false);assert.equal(home().me.reflection.due,false);
 assert(end.me.progress>0,'Auto actually follows the current shared goal');
 assert.equal(home().me.progress,0);assert.equal(home().me.soul.chat,false);close();
});
test('fast travel matches ordinary one-second scheduling, passing crowds, positions and log times',()=>{
 const directory=mkdtempSync(tmpdir()+'/ps-differential-');
 const {play,control,finish,unlock,close,key:owner}=setup(directory+'/fast');unlock();
 const main=open(':memory:','fixture',start,undefined,{},true);
 const {key}=main.act('',enroll,start);main.act(key,{op:'ackRegistration'},start);
 for(const a of [{op:'help',id:'Pico'},{op:'mode',mode:'AI'}]){main.act(key,a,start);play(a)}
 // Identical assigned questionnaires: compare whole P.S. 0 state against
 // second-by-second play, and the common clock/attendance against Eville.
 const db=new DatabaseSync(directory+'/fast');db.exec(`VACUUM INTO '${directory}/live'`);db.close();
 const live=setup(directory+'/live',owner);live.unlock();live.control('resume');
 let previous=0;
 for(const [elapsed,date] of [[1810,'08:00:10'],[2765,'08:16:05'],[3300,'08:25:00'],[34200,'17:00:00']]){
   for(let step=previous+1;step<=elapsed;step++){
     if(step<elapsed)main.act('',null,start+step*1000);
     live.away(1000);assert.equal(live.tick(),false);
   }
   previous=elapsed;
   const ordinary=main.act(key,{},start+elapsed*1000).state;
   control('set',{date:'2026-08-24T'+date});const fast=finish();
   const real=live.play();
   for(const k of ['students','tick','broadcast','period'])assert.deepEqual(fast[k],real[k],k);
   for(const k of ['tick','broadcast','period'])assert.deepEqual(fast[k],ordinary[k],k);
   for(const k of ['log','friends','helped','room','trail','x','y','progress','thinking','replay'])assert.deepEqual(fast.me[k],real.me[k],k);
   for(const k of ['helped','room','trail','x','y','progress'])assert.deepEqual(fast.me[k],ordinary.me[k],k);
   if(!ordinary.broadcast.open)assert(fast.me.replay.some(e=>e.type==='Inner'&&e.title==='Helping Pico'));
 }
 live.unlock();live.control('pause');live.close();main.close();close();
 const history=name=>{const db=new DatabaseSync(directory+'/'+name,{readOnly:true});try{return JSON.parse(db.prepare('SELECT body FROM ps0_lives ORDER BY id DESC').get().body)}finally{db.close()}};
 assert.deepEqual(history('fast'),history('live'));
});
test('standard off-air practice uses its own disposable copy, never a different account or the persistent world',()=>{
 const {play,control,finish,unlock,close}=setup();unlock();
 control('set',{date:'2026-08-24T17:30'});const off=finish();assert.equal(off.broadcast.open,false);
 const start=play({op:'rehearse'});assert.equal(start.broadcast.practice,true);
 assert.throws(()=>play({op:'psClock',action:'reset',practice:true}));
 const next=play({op:'nextBell',practice:true});assert.notEqual(next.broadcast.index,start.broadcast.index);
 const back=play({op:'leavePractice',practice:true});assert.deepEqual(back.me,off.me);assert.deepEqual(back.broadcast,off.broadcast);
 assert.throws(()=>play({practice:true}));close();
});
test('a stale phone cannot write through a timeline change or inherit an old practice',()=>{
 const {play,control,finish,unlock,close}=setup();unlock();
 control('set',{date:'2026-08-24T17:30'});const old=finish().ps0.revision;
 play({op:'rehearse'});control('reset');
 assert.throws(()=>play({op:'rename',name:'Other',psRevision:old}));
 assert.throws(()=>play({op:'psClock',action:'week',psRevision:old}));
 assert.throws(()=>play({practice:true}));assert.equal(play().me.name,'Fern');close();
});
import {floor} from './public/halls.js';
import {commuterPosition} from './public/traffic.js';
test('read-only high school has independent grades and actual scheduled commutes, not middle-school copies',()=>{
 const {play,control,finish,unlock,close}=setup();
 const observe=(follow,init=false)=>play({op:'psHigh',follow,init});
 const before=play();assert(observe().running);unlock();control('pause');control('lock');
 const first=observe(undefined,true);
 assert.equal(first.roster.length,825);assert.equal(first.running,false);
 assert.deepEqual([...new Set(first.roster.map(q=>q.grade))],[9,10,11,12]);
 for(const key of ['id','name']){
   const names=first.roster.map(q=>q[key]);assert.equal(new Set(names).size,names.length);
   assert(!before.students.some(v=>names.includes(v[key])));
 }
 const id=first.roster[0].id;assert.throws(()=>play({op:'talk',id}));assert.throws(()=>observe('Pico'));
 assert.deepEqual(play().me,before.me);
 unlock();control('bell');finish();
 const seats=first.roster.map(v=>{const scene=observe(v.id);return {...scene.focus,section:scene.section}});
 assert.equal(new Set(seats.map(v=>v.room)).size,4);
 assert.equal(new Set(seats.map(v=>[v.room,v.section,v.x,v.y].join())).size,seats.length);
 control('bell');const middle=finish();
 const trips=first.roster.map(v=>observe(v.id));
 for(const [i,v] of trips.entries()){
   assert.equal(v.stamp,middle.ps0.stamp);assert.equal(v.period,'Passing period');
   assert.equal(v.focus.from,seats[i].room);assert.equal(v.focus.id,first.roster[i].id);
   assert.equal(v.roster,undefined);assert.equal(v.school,undefined);
   const {room,x,y}=v.focus;assert(floor(x,y));
   assert.deepEqual({room,x,y},commuterPosition(v.focus,first.school.doors,0,300));
   assert(!middle.students.some(q=>q.id===v.focus.id||q.commuter===v.focus.commuter));
 }
 control('bell');finish();
 for(const {focus} of trips)assert.equal(observe(focus.id).focus.room,focus.to);
 control('set',{date:'2026-08-24T17:00'});finish();
 const off=observe(id);assert.equal(off.open,false);assert(!off.focus);assert.equal(off.next,'2026-08-25');close();
});
test('legacy district journals replay identical high-school scenes on rewind, switch, restore and restart',()=>{
 const path=mkdtempSync(tmpdir()+'/hs-')+'/state.db';
 const {key,play,control,finish,unlock,away,close}=setup(path);
 const observe=ctx=>ctx({op:'psHigh',follow:'hs-303',init:true});
 unlock();control('pause');control('set',{date:'2026-08-24T08:16:05'});finish();control('save');
 const passing=observe(play);assert.equal(passing.period,'Passing period');
 control('resume');away(1000);finish();const moved=observe(play);assert.notDeepEqual(moved.focus,passing.focus);
 assert.deepEqual({room:moved.focus.room,x:moved.focus.x,y:moved.focus.y},commuterPosition(moved.focus,passing.school.doors,66,300));
 control('pause');control('day');finish();const future=observe(play);
 control('set',{date:'2026-08-24T08:16:05'});finish();assert.deepEqual(observe(play),passing);
 control('switch',{index:0});assert.deepEqual(observe(play),future);close();
 const db=new DatabaseSync(path);const saved=db.prepare('SELECT body FROM ps0_main').get().body;
 assert(!saved.includes('hs-303')&&!saved.includes('Pia Singh'));db.close();
 const restored=setup(path,key);assert.deepEqual(observe(restored.play),future);restored.unlock();
 restored.control('restore',{index:0});assert.deepEqual(observe(restored.play),passing);
 restored.control('reset');assert.equal(observe(restored.play).stamp,'2026-08-24T07:30:00');restored.close();
});
test('live high camera keeps the district time across scheduler boundaries without a middle poll',()=>{
 const {play,unlock,control,away,close}=setup();play();unlock();control('resume');away(1250);
 const live=play({op:'psHigh'});
 assert.equal(live.stamp,'2026-08-24T07:30:01');assert.equal(live.advancing,false);
 assert.equal(live.traffic.elapsed,1.25);assert.equal(live.stamp,play().ps0.stamp);close();
});
test('full student lives really run, persist and fork; named and new classmates use the same encounter checks',()=>{
 const path=mkdtempSync(tmpdir()+'/ps0-lives-')+'/db';
 const {key,play,home,unlock,finish,control,close}=setup(path);
 const first=play();assert.equal(first.ps0.students,561);assert.equal(first.ps0.highStudents,825);
 assert(!first.students.some(q=>q.id.startsWith('hall-')));
 assert.equal(first.students.find(q=>q.id==='Pico').grade,6);
 const read=()=>{const db=new DatabaseSync(path,{readOnly:true});try{
   const book=JSON.parse(db.prepare('SELECT body FROM ps0_main').get().body);
   const id=book.lines[book.active].world.populationFrame;
   return JSON.parse(db.prepare('SELECT body FROM ps0_lives WHERE id=?').get(id).body);
 }finally{db.close()}};
 assert.throws(()=>play({op:'talk',id:'ms-1559'}));
 play({op:'help',id:'Pico'});assert.equal(read()[0].bonds.avatar,1);assert(!home().me.helped.Pico);
 unlock();control('save');control('day');const end=finish();
 const lives=read();assert.equal(lives.length,1385);assert(lives.every(q=>q.turns===48));
 assert(lives.every(q=>q.memories.length));
 for(const group of [lives.slice(0,560),lives.slice(560)]){
   // Solo or distant students needn't make friends by force.
   assert(group.filter(q=>Object.keys(q.bonds).length).length>group.length/2);
 }
 assert(!/student_profiles|populationFrame|memories|bonds|weights/.test(JSON.stringify(end.ps0)));
 control('restore',{index:0});assert.equal(read()[0].turns,0);play({op:'talk',id:'Pico'});assert.equal(read()[0].bonds.avatar,2);
 control('switch',{index:0});assert.deepEqual(read(),lives);close();
 const resumed=setup(path,key);resumed.unlock();assert.deepEqual(read(),lives);resumed.close();
});
test('Auto talks to actual nearby residents with reciprocal memory, not a ghost cast',()=>{
 const path=mkdtempSync(tmpdir()+'/ps-auto-')+'/db';const {play,control,finish,unlock,close}=setup(path);unlock();
 const p=play();play({op:'soul',soul:{...p.me.soul,goal:'Connect',chat:true,walk:false}});
 play({op:'mode',mode:'AI'});control('set',{date:'2026-08-24T07:41:53'});const after=finish();
 for(const entry of after.me.log.filter(e=>e.type==='Conversation')){
   const q=after.students.find(q=>q.name===entry.npc.name);assert(q&&Math.abs(q.x-after.me.x)+Math.abs(q.y-after.me.y)<=2);
 }
 assert(after.me.log.some(e=>e.type==='Conversation'));
 const db=new DatabaseSync(path,{readOnly:true});const lives=JSON.parse(db.prepare('SELECT body FROM ps0_lives ORDER BY id DESC').get().body);
 assert(lives.some(p=>p.memories.some(([,peer,op])=>peer==='avatar'&&op==='received-talk')));db.close();close();
});
test('a lift ride at the exact bell cannot redirect automatic attendance',t=>{
 const {play,unlock,control,finish,close}=setup();t.after(close);play();unlock();
 control('bell');assert.equal(finish().ps0.stamp,'2026-08-24T08:00:00');
 assert.equal(play({op:'wing',wing:6}).me.wing,6);
 control('set',{date:'2026-08-24T08:02'});const s=finish();
 assert.equal(s.me.wing,1);assert.equal(s.me.room,s.broadcast.schedule[s.broadcast.index].room);
 assert.equal(s.me.log.filter(e=>e.type==='Attendance').length,1);
});
for(const op of ['attend','observe'])test(`${op} resumes the home route from a different wing`,t=>{
 const {play,unlock,control,finish,close}=setup();t.after(close);play();unlock();
 control('bell');finish();play({op:'wing',wing:6});assert.equal(play({op:'move',dx:1,dy:0}).me.wing,6);
 assert.equal(play({op}).me.wing,1);
 control('set',{date:'2026-08-24T08:02'});const s=finish();
 assert.equal(s.me.wing,1);assert.equal(s.me.room,s.broadcast.schedule[s.broadcast.index].room);
 assert.equal(s.me.log.filter(e=>e.type==='Attendance').length,1);
});
test('exploring a matching room in another wing is not attending class',t=>{
 const {play,unlock,control,finish,away,close}=setup();t.after(close);play();unlock();control('pause');
 control('bell');finish();const s=play({op:'wing',wing:6});
 const room=s.broadcast.schedule[s.broadcast.index].room,door=s.doors[room-1];
 const step=(dx,dy)=>{away(100);play({op:'move',dx,dy})};
 for(let y=s.me.y;y>4;y--)step(0,-1);
 for(let x=s.me.x;x!==door;x+=Math.sign(door-x))step(Math.sign(door-x),0);
 step(0,-1);step(0,-1);
 assert.equal(play().me.thinking,undefined);
 control('set',{date:'2026-08-24T08:02'});const visit=finish();
 assert.equal(visit.me.wing,6);assert.equal(visit.me.room,room);
 assert(!visit.me.log.some(e=>e.type==='Attendance'));
 for(const op of ['raiseHand','ditch'])assert.throws(()=>play({op}),/in class/);
 assert.equal(play({op:'attend'}).me.wing,1);
 play({op:'raiseHand'});assert.equal(play({op:'ditch'}).me.room,0);
});
test('locker wings and camera are real: owner only, no hidden peers, all selectable even outside avatar wing',()=>{
 const {play,unlock,control,finish,close}=setup();const p=play();
 const observe={op:'psFollow',init:true};assert.throws(()=>play(observe));
 unlock();const view=play(observe);assert.equal(view.roster.length,560);assert.equal(view.school.lockers.length,561);
 assert.equal(play({op:'psHigh',init:true}).school.lockers.length,825);
 assert.deepEqual(view.school.lockers[0],{number:p.me.locker.number,x:p.me.locker.x,y:3,wing:1});
 const last=view.roster.at(-1);
 const peer=play({op:'psFollow',follow:last.id});assert.equal(peer.focus.grade,8);assert.equal(peer.wing,6);
 assert(!peer.roster&&!peer.school);assert.throws(()=>play({op:'talk',id:last.id}));
 assert.equal(play({op:'wing',wing:6}).me.wing,6);
 assert.throws(()=>play({op:'wing',wing:7}));assert.throws(()=>play({op:'talk',id:'Pico'}));
 play({op:'move',dx:1,dy:0});assert.throws(()=>play({op:'wing',wing:1}));
 control('bell');finish();control('set',{date:'2026-08-24T08:02'});const lecture=finish();
 assert.equal(lecture.me.wing,1);assert(lecture.students.length<=13);
 assert(lecture.students.every(q=>q.section===1));control('lock');assert.throws(()=>play(observe));close();
});
test('a new middle school classmate can be met and remembers the student without sharing their own private data',()=>{
 const {play,close}=setup();play();const state=play({op:'wing',wing:6});
 const stranger=state.students.find(q=>q.id.startsWith('ms-')&&Math.abs(q.x-state.me.x)+Math.abs(q.y-state.me.y)<=2);
 assert(stranger);assert(!('answers' in stranger||'soul' in stranger||'bonds' in stranger));
 const reply=play({op:'talk',id:stranger.id});assert.equal(reply.me.friends[stranger.id],1);
 const again=reply.students.find(q=>q.id===stranger.id);assert.notEqual(again.line,stranger.line);
 assert.throws(()=>play({op:'talk',id:'Pico'}));close();
});
