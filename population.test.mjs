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
test('eligible resident initiates nearby contact, never at a distance or through another section',()=>{
 const life=population.newLives(1),profiles=[{soul:{goal:'Connect',social:'New faces',interest:'Art',walk:true,chat:true,help:true},weights:tendencies()}];
 const peer={id:'student',index:0,x:8,y:6,room:4,wing:1,section:1},avatar={x:7,y:6,room:4};
 const contacts=[];
 const step=()=>population.runStudents({profiles,lives:life,step:1,cast:[peer],avatar,witness:(p,q,op)=>contacts.push([p.id,q===avatar,op])});
 step();assert.deepEqual(contacts,[['student',true,'talk']]);assert.equal(life[0].bonds.avatar,1);
 avatar.x=2;step();avatar.x=8;avatar.section=2;step();assert.equal(contacts.length,1);
});
