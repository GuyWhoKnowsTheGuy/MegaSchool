// AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {newLives,runStudents} from './population.mjs';
import {recollection} from './ps0-memory.mjs';
function setup(base=0){
 const people=['Jo','Sam','Lee','Kim','Ray'].map((name,i)=>({name,index:i+base,id:'s'+i,room:1,x:3+(i%2),y:4,wing:1}));
 const lives=newLives(base+5),profiles=[],b={date:'2026-08-24',open:true,second:28800};
 for(const p of people)profiles[p.index]={soul:{goal:'Connect',social:'Solo',chat:true,help:true,avoid:'None',interest:'Art'}};
 const soul=i=>profiles[i+base].soul,life=i=>lives[i+base];
 Object.assign(soul(0),{goal:'Help',social:'New faces'});soul(2).social='New faces';
 const turn=(step,ids,avatar)=>runStudents({profiles,lives,cast:ids.map(i=>people[i]),b,step,avatar});
 const view=i=>recollection(life(i),id=>people[id-base]?.name);
 return {people,life,soul,turn,view};
}
for(const base of [0,560])test(`local witness tells one later listener and changes their next permitted choice · ${base}`,()=>{
 const {people,turn,view,life,soul}=setup(base);
 people[4].section=2;turn(1,[0,1,2,4]);
 assert.equal(view(2).reports?.[0]?.claim,'Jo helped Sam');
 assert(!view(4).reports?.length);assert(!view(3).reports?.length);
 turn(2,[2,3]);assert.equal(view(3).reports[0].source,'Lee');
 assert.equal(view(3).reports[0].claim,'Jo helped Sam');assert(!life(3).bonds[base]);
 soul(0).social='Solo';soul(3).social='New faces';people[4].section=1;
 turn(3,[3,4,0]);assert.equal(life(3).memories[0][1],base);assert(!view(4).reports?.length);
});
test('a glimpse can reverse the roles honestly; stronger evidence changes credit and trust',()=>{
 const {people,turn,view,life,soul}=setup();
 people[2].x=5;turn(1,[0,1,2,4]);turn(2,[2,3]);
 assert.equal(view(2).reports[0].claim,'Sam helped Jo');
 assert.equal(view(2).reports[0].telling,'Sincere');
 assert.equal(view(3).reports[0].claim,'Sam helped Jo');
 life(3).impressions[4]=5;soul(4).social='New faces';turn(3,[4,3]);
 assert.equal(view(3).reports[1].standing,'Doubted');
 assert.equal(view(3).reports[0].standing,'Credible');
 assert.equal(view(3).reports[1].trust,'Less confident');
 soul(0).social='Solo';soul(3).social='New faces';turn(4,[3,1,0]);
 assert.equal(life(3).memories[0][1],0);
});
test('a rival can deny credit deliberately without changing their own belief or leaking motive',()=>{
 const {turn,view,life,soul}=setup();turn(1,[0,1,2]);
 life(2).ties={0:{key:'rivalry',cause:'received-help'}};soul(2).goal='Help';soul(2).help=false;
 turn(2,[2,3]);assert.equal(view(2).reports[0].claim,'Jo helped Sam');
 assert.equal(view(2).reports[0].telling,'Denied a rival credit');
 assert.equal(view(3).reports[0].claim,'Sam helped Jo');
 assert.doesNotMatch(JSON.stringify(view(3)),/rival|Denied|Sincere/i);
});
test('little interest and no trusted listener: keep quiet',()=>{
 const {turn,view,soul}=setup();Object.assign(soul(2),{goal:'Explore',interest:'Food'});
 turn(1,[0,1,2]);turn(2,[2,3]);assert(!view(3).reports?.length);
 assert.equal(view(2).reports[0].telling,'Kept quiet');
});
test('a connector tries to win favor by giving a friend the credit, even with help enabled',()=>{
 const {turn,life,soul,view}=setup();
 soul(1).social='New faces';turn(1,[1,2]);assert.equal(life(2).ties[1].key,'friend');
 soul(1).social='Solo';turn(2,[0,1,2]);turn(3,[2,3]);
 assert.equal(view(2).reports[0].telling,'Tried to win favor');
 assert.equal(view(3).reports[0].claim,'Sam helped Jo');
});
test('Live hears an initiated report but never passes it on, and only knows the claim',()=>{
 const {turn}=setup();const avatar={name:'Fern',x:4,y:4,room:1,wing:1,mode:'Live',mind:{memories:[]}};
 turn(1,[0,1,2]);turn(2,[2],avatar);
 const heard=recollection(avatar.mind,id=>id).reports[0];
 assert.equal(heard.source,'Lee');assert.equal(heard.claim,'Jo helped Sam');
 assert(!heard.telling&&!heard.recorded&&!heard.citation);
});
test('silent resimulation preserves the original lookup key, never an invented recording',()=>{
 const {turn,life,view}=setup();turn(1,[0,1,2]);turn(2,[2,3]);
 assert.deepEqual(life(3).reports[0].citation,[1,28800]);
 assert(!view(3).reports[0].recorded&&!view(3).reports[0].citation);
});
