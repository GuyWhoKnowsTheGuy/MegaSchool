// AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {reflection,tendencies} from './reflections.mjs';
import * as population from './population.mjs';
import {choices} from './planner.mjs';
import {DatabaseSync} from 'node:sqlite';
import {floor} from './public/halls.js';

test('every NPC gets a full real questionnaire once, no player answers or shared permissions',()=>{
 assert.equal(typeof population.enrollNPCs,'function');
 const db=new DatabaseSync(':memory:');
 const first=population.enrollNPCs(db,'one',1385);
 assert.equal(first.length,1385);
 const fresh=population.enrollNPCs(db,'two',1385);
 assert.notDeepEqual(first[0].answers,fresh[0].answers);
 assert.deepEqual(population.enrollNPCs(db,'one',1385),first);
 assert.equal(new Set(first.map(p=>JSON.stringify(p.answers))).size,1385);
 for(const p of first){
   assert(reflection(p,0).summary);assert.deepEqual(p.weights,tendencies(p.answers));
   assert(choices.goal.includes(p.soul.goal));assert.equal(p.soul.walk,true);
 }
 db.close();
});
import * as campuses from './ps0-high.mjs';
import {classmates,schoolTime,timetable} from './broadcast.mjs';
const doors=[0,-32,-16,16,32].flatMap(n=>[2,6,10,14].map(v=>v+n));
const base=Array.from({length:23},(_,i)=>({id:'base'+i,name:'Named '+i,room:0,x:i,y:4,look:i%4,mode:'NPC'}));
const start=Date.parse('2026-08-24T12:30Z');
test('real enrollment, one reachable locker per student and distinct seats at every lesson',()=>{
 assert.equal(typeof campuses.schools,'function');
 const {middle,high}=campuses.schools(base,doors);
 for(const [campus,numbers] of [[middle,[186,187,187]],[high,[207,206,206,206]]]){
   assert.deepEqual([...new Set(campus.roster.map(q=>q.grade))].map(g=>campus.roster.filter(q=>q.grade===g).length),numbers);
   const total=campus===middle?561:825;
   for(const k of ['id','name','lane'])assert.equal(new Set(campus.roster.map(q=>q[k])).size,campus.roster.length);
   assert.equal(campus.lockers.length,total);
   assert.equal(new Set(campus.lockers.map(l=>[l.wing,l.x,l.y].join())).size,total);
   for(const [i,l] of campus.lockers.entries()){
     assert.equal(l.number,i+1);assert(floor(l.x,l.y));assert(l.y!==3||!doors.includes(l.x));
   }
   for(const slot of timetable(1)){
     const b=schoolTime(start+(slot.start-27000)*1000);
     const people=classmates(campus.roster,b,doors,campus).filter(q=>!q.teacher);
     assert.equal(people.length,campus.roster.length);assert(!people.some(q=>q.id.startsWith('hall-')));
     if(['class','lunch'].includes(slot.type)){
       const seats=people.map(q=>[q.room,q.section,q.x,q.y].join());assert.equal(new Set(seats).size,seats.length);
       const sections=Object.groupBy(people,q=>q.room+':'+q.section);
       assert(Object.values(sections).every(list=>list.length<=12));
     }
   }
 }
});
test('all 1385 students decide every tick, build reciprocal local memories and pursue their own goals',()=>{
 const db=new DatabaseSync(':memory:'),profiles=population.enrollNPCs(db,'one',1385);
 const district=campuses.schools(base,doors);
 assert.equal(typeof population.runStudents,'function');
 const lives=population.newLives(profiles.length);
 let met=0;
 for(let step=1;step<=47;step++){
   const b=schoolTime(start+Math.ceil(step*34200/48)*1000);
   for(const campus of Object.values(district)){
     const cast=classmates(campus.roster,b,doors,campus);
     population.runStudents({profiles,lives,cast,step,period:'Lunch',witness:(p,q)=>{
       assert.equal(p.room,q.room);assert.equal(p.wing,q.wing);assert.equal(p.section,q.section);
       assert(Math.abs(p.x-q.x)+Math.abs(p.y-q.y)<=2);met++;
     }});
   }
 }
 assert(met>1385);
 for(const [i,l] of lives.entries()){
   assert.equal(l.turns,47);assert(l.memories.length>0);
   for(const [peer,n] of Object.entries(l.bonds))assert.equal(n,lives[peer].bonds[i]);
 }
 for(const goal of choices.goal)assert(lives.some((l,i)=>profiles[i].soul.goal===goal&&l.progress>0));
 const eligible=profiles.find(p=>p.soul.social!=='Solo'&&p.soul.avoid!=='Hall');
 const visitor={...eligible,soul:{...eligible.soul,goal:'Explore'}};
 const cast=[0,1].map(index=>({index,x:index,y:3,room:0,wing:1,id:'p'+index}));
 const run=p=>{const lives=population.newLives(2);population.runStudents({profiles:[p,visitor],lives,cast,step:1,period:'Lunch'});return lives[0]};
 assert.equal(run(visitor).action,'visit');assert.equal(run({...visitor,soul:{...visitor.soul,goal:'Connect'}}).action,'talk');
 cast[1].wing=2;assert.deepEqual(run(eligible).bonds,{});db.close();
});
test('free-period destinations use the same planner and answered interests, and seat students on arrival',()=>{
 const {middle}=campuses.schools(base,doors),db=new DatabaseSync(':memory:');
 const profiles=population.enrollNPCs(db,'one',1385),lives=population.newLives(1385);
 assert.equal(typeof population.planClubs,'function');
 const p=profiles[0];Object.assign(p.soul,{interest:'Science',avoid:'None'});
 population.planClubs(middle,profiles,lives);assert.equal(lives[0].club,4);
 p.soul.interest='Art';population.planClubs(middle,profiles,lives);assert.equal(lives[0].club,1);
 const b=schoolTime(Date.parse('2026-08-24T21:59:59Z'));
 const cast=classmates(middle.roster,b,doors,{...middle,destination:q=>lives[q.index].club});
 assert.equal(cast[0].room,1);assert.equal(new Set(cast.map(q=>[q.room,q.section,q.x,q.y].join())).size,560);db.close();
});
test('every numbered locker is visited in its wing by its assigned owner via the real walkable hall',()=>{
 const schools=campuses.schools(base,doors);
 for(const campus of Object.values(schools)){
   const scene=sec=>classmates(campus.roster,schoolTime(start+sec*1000),doors,campus);
   const stops=scene(1600);
   for(const q of stops){
     const locker=campus.lockers[q.locker-1];assert.equal(q.room,0);
     assert.deepEqual([q.wing,q.x,q.y],[locker.wing,locker.x,locker.y]);
   }
   for(let sec=1430;sec<1799;sec+=11){
     const students=scene(sec);
     for(const p of students)assert(p.room||floor(p.x,p.y));
   }
 }
});
test('residents lose specific memories, keep impressions and use them only for eligible ties',()=>{
 const cast=['Jo','Casey','Alex'].map((name,index)=>({name,index,room:1,x:index+2,y:4,wing:1}));
 const profiles=cast.map((_,i)=>({soul:{goal:'Connect',social:i?'Solo':'Familiar faces',avoid:'None',chat:true}}));
 const lives=population.newLives(3),b={open:true,date:'2026-08-24',second:28800};
 const meet=(i,op)=>assert(population.encounter(lives,1,cast[0],cast[i],op,profiles,b));
 meet(2,'help');meet(1,'talk');meet(1,'talk');
 const turn=(step,group)=>population.runStudents({profiles,lives,cast:group,b,step});
 turn(40,cast.slice(0,1));
 assert.equal(lives[0].memories.filter(m=>m[1]===1).length,1,'only reinforced introduction remains');
 const before=structuredClone(lives);
 turn(90,cast);assert.equal(lives[0].memories[0][1],2);
 assert.equal(lives[0].memories.length,1);assert.equal(lives[0].impressions[2],4);
 assert.equal(lives[2].impressions[0],2,'a Solo recipient was caught off guard');
 lives.splice(0,3,...before);profiles[0].soul.chat=false;turn(90,cast);
 assert.equal(lives[0].action,'study');assert.equal(lives[0].memories.length,1);
});
test('both schools: a blurred favor changes whom to approach, not who is eligible',()=>{
 for(const base of [0,560]){
   const cast=['Jo','Casey','Alex'].map((name,i)=>({name,index:base+i,room:1,x:i+2,y:4,wing:1}));
   const profiles=[],lives=population.newLives(base+3),b={open:true,date:'2026-08-24',second:28800};
   for(const p of cast)profiles[p.index]={soul:{goal:'Connect',social:'New faces',avoid:'None',chat:p===cast[0]}};
   const meet=(step,q,op)=>assert(population.encounter(lives,step,cast[0],cast[q],op,profiles,b));
   const turn=(step,group)=>population.runStudents({profiles,lives,cast:group,b,step});
   meet(1,2,'help');meet(1,1,'help');meet(2,1,'talk');
   turn(33,cast.slice(0,1));turn(33,cast.slice(2));
   const self=lives[base],other=lives[base+2];
   assert.equal(self.memories.at(-2)[2],'help','an early chat did not overwrite a clear favor');
   meet(33,2,'talk');assert.equal(self.memories.at(-1)[2],'talk');assert.equal(other.memories.at(-1)[2],'received-talk');
   const saved=structuredClone(lives);turn(34,cast);
   assert.equal(self.memories[0][1],base+2);
   lives.splice(0,lives.length,...saved);meet(34,2,'help');turn(35,cast);
   assert.equal(lives[base].memories[0][1],base+1);assert.equal(lives[base].memories.at(-1)[2],'encounter');
   assert.equal(lives[base+2].memories.at(-1)[2],'encounter');
 }
});
test('a reminder after the newer chat fades cannot shorten a lingering memory or restore its setting',()=>{
 const lives=population.newLives(2),profiles=[0,1].map(()=>({soul:{social:'Solo',goal:'Connect'}}));
 const cast=['Jo','Casey'].map((name,index)=>({name,index,room:1,x:index+2,y:4,wing:1}));
 const turn=step=>population.runStudents({profiles,lives,cast,step});
 const meet=(step,op)=>assert(population.encounter(lives,step,...cast,op,profiles));
 meet(0,'help');turn(42);meet(42,'talk');turn(65);
 assert.equal(lives[0].memories.at(-1)[2],'talk');
 meet(65,'help');turn(66);
 assert.deepEqual(lives[0].memories.at(-1).slice(0,4),[0,1,'encounter',null]);
 turn(85);assert(!lives[0].memories.some(m=>m[0]===0));
});
test('eligible resident initiates nearby contact, never at a distance or through another section',()=>{
 const life=population.newLives(1),profiles=[{soul:{goal:'Connect',social:'New faces',interest:'Art',walk:true,chat:true,help:true},weights:tendencies()}];
 const peer={id:'student',index:0,x:8,y:6,room:4,wing:1,section:1},avatar={x:7,y:6,room:4};
 const contacts=[];
 const step=()=>population.runStudents({profiles,lives:life,step:1,cast:[peer],avatar,witness:(p,q,op)=>contacts.push([p.id,q===avatar,op])});
 step();assert.deepEqual(contacts,[['student',true,'talk']]);assert.equal(life[0].bonds.avatar,1);
 avatar.x=2;step();avatar.x=8;avatar.section=2;step();assert.equal(contacts.length,1);
});
