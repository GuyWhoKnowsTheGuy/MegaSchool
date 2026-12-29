// AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {encounter,newLives,runStudents} from './population.mjs';
import {recollection} from './ps0-memory.mjs';

function group(base){
 const people=['Jo','Sam','Lee'].map((name,i)=>({name,index:i+base,room:1,x:i+2,y:4,wing:1}));
 const lives=newLives(base+3),profiles=[],b={date:'2026-08-24',open:true,second:28800};
 for(const p of people)profiles[p.index]={soul:{goal:'Connect',social:'New faces',chat:true,help:true,avoid:'None'}};
 const meet=(step,i,j,op='talk')=>assert(encounter(lives,step,people[i],people[j],op,profiles,b));
 const view=i=>recollection(lives[i+base],id=>people[id-base].name).relationships??[];
 const turn=(step,cast=people)=>runStudents({profiles,lives,cast,b,step});
 return {people,lives,profiles,b,meet,view,turn};
}
test('ordinary Auto with walking enabled can try to repair and hear a reply',()=>{
 const {profiles,people,view,turn}=group(0);
 for(const p of profiles)Object.assign(p.soul,{walk:true,goal:'Help',conflict:'Ask me'});
 const pair=[people[0],people[1]];
 turn(1,pair);assert.equal(view(0)[0]?.tie,'Rivalry');
 turn(2,pair);assert.equal(view(0)[0].tie,'Making peace');
 turn(3,pair);assert.equal(view(0)[0].tie,'Reconciled');
});
test('including someone who approached while I was talking to a friend can start a circle',()=>{
 const {profiles,meet,view,turn,lives}=group(0);
 for(const p of profiles.slice(1))p.soul.chat=p.soul.help=false;
 meet(1,1,0);meet(2,0,1);meet(3,2,0);turn(4);
 assert.equal(view(0).length,2);assert.equal(lives[0].circles?.length,1);
});
test('a local circle forms by including a second friend and then taking turns, not from knowing two names',()=>{
 const {people,profiles,lives,meet,turn,view}=group(0);
 for(const p of profiles.slice(1))p.soul.chat=p.soul.help=false;
 meet(1,1,0);meet(2,0,1);meet(3,2,0);meet(4,0,2);
 const circles=()=>recollection(lives[0],i=>people[i].name).circles;
 assert.equal(view(0).length,2);assert(!circles()?.length);
 people[1].section=2;turn(5);assert(!circles()?.length);
 people[1].section=1;turn(6);
 assert.deepEqual(circles()?.[0]?.members,['Lee','Sam']);
 assert.match(lives[0].thought[5][0],/circle/i);
 turn(7);assert.equal(lives[0].memories[0][1],2);
 assert(!recollection(lives[2],i=>people[i].name).circles?.length);
 profiles[0].soul.social='Solo';meet(8,1,0);meet(9,1,0);meet(10,1,0);
 assert(!circles()?.length);
});
test('competing to help erodes trust; a peace offering needs an answer, not elapsed time',()=>{
 const {profiles,meet,view,lives,turn,people}=group(0);
 Object.assign(profiles[0].soul,{goal:'Help',conflict:'Ask me'});
 meet(1,0,2,'help');meet(2,2,0,'help');
 assert.equal(view(0)[0]?.tie,'Rivalry');assert.equal(view(2)[0]?.tie,'Friend');
 assert.equal(lives[0].impressions[2],-1);
 meet(3,2,0,'help');assert.equal(view(0)[0].tie,'Distrust');
 profiles[2].soul.chat=profiles[2].soul.help=false;
 turn(4,[people[0],people[2]]);assert.equal(lives[0].action,'talk');
 assert.equal(view(0)[0].tie,'Making peace');
 turn(90,[people[0]]);assert.equal(view(0)[0].tie,'Making peace');
 meet(91,2,0);assert.equal(view(0)[0].tie,'Reconciled');assert(!lives[0].impressions[2]);
 assert(!view(0).some(v=>v.tie==='Friend'));
});
test('repeated interruptions bother a student who wants space; withdrawal and repair respect permissions',()=>{
 const {profiles,meet,view,lives,turn,people}=group(0);
 Object.assign(profiles[0].soul,{social:'Solo',conflict:'Step away'});
 meet(1,2,0);meet(2,2,0);meet(3,2,0);
 assert.equal(view(0)[0]?.tie,'Friction');
 Object.assign(profiles[0].soul,{social:'New faces',chat:false});
 profiles[2].soul.chat=profiles[2].soul.help=false;
 turn(4,[people[0],people[2]]);assert.equal(lives[0].action,'study');
 meet(5,2,0,'help');assert.equal(view(0)[0].tie,'Making peace');
 meet(6,0,2);assert.equal(view(0)[0].tie,'Reconciled');
});
for(const base of [0,560])test(`choosing someone who reached out can become friendship, support and a first choice (${base})`,()=>{
 const {people,meet,view,turn,lives,b}=group(base);
 for(let i=0;i<8;i++)meet(i,2,0);
 assert.deepEqual(view(0),[]);assert.deepEqual(view(2),[]);
 meet(8,0,2);assert.equal(view(0)[0]?.tie,'Friend');assert.deepEqual(view(2),[]);
 meet(9,0,2,'help');assert.match(view(0)[0].reason,/support/);
 meet(10,2,0);assert.equal(view(0)[0].tie,'Close friend');
 b.date='2026-08-25';meet(48,0,2);assert.equal(view(0)[0].tie,'Best friend');
 turn(49);assert.equal(lives[base].memories.find(m=>m[0]===49&&m[2]==='talk')[1],base+2);
 const before=view(0);turn(200,[people[0]]);assert.deepEqual(view(0),before);
});
