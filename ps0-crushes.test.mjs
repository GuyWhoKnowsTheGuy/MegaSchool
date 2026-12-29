// AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import * as population from './population.mjs';
import {recollection} from './ps0-memory.mjs';
const roster=['Jo','Sam','Lee','Kit'].map((name,index)=>({name,index,id:'ms-'+index,grade:index===3?7:6,room:1,x:2+index%3,y:4,wing:1}));
const b={open:true,date:'2026-08-24',second:27600};
test('choosing a chat can lead to a game, not a declaration; a no ends the invitations',()=>{
 for(const yes of [true,false]){
  const g=seeds.map(two).find(g=>g.view(0)&&!g.view(1));
  Object.assign(g.profiles[1].soul,{social:yes?'New faces':'Solo',goal:'Connect'});
  for(let t=3;t<15;t++)g.turn(t,pair);
  const replies=g.events.filter(([i,e])=>i===0&&['relief','rejection'].includes(e.feeling));
  assert(replies.length,'a private response');assert.equal(replies[0][1].feeling,yes?'relief':'rejection');
  assert.equal(g.view(0).status,'A stronger crush on Sam');assert(!('slot' in g.view(0)));
  if(yes)assert.match(g.heart.pull(...pair,15).reason,/easier after playing/);
  if(!yes){assert.equal(replies.length,1);assert(!g.heart.pull(...pair,15))}
  assert(g.events.some(([i,e])=>i===1&&/rock, paper, scissors/i.test(e.text)));
  assert(!g.events.some(([i,e])=>i===1&&/crush|butterflies|rejection/i.test(e.text)));
 }
});
test('only a nearby witness can feel left out when their crush chooses someone else',()=>{
 for(const far of [true,false]){
  const g=seeds.map(two).find(g=>g.view(0)&&!g.view(1));
  g.profiles[0].soul.chat=false;g.profiles[2].soul.chat=false;
  g.profiles[1].weights={talk:0,new:30,known:0};
  g.turn(3,[roster[1],roster[2],{...roster[0],section:far?2:1}]);
  const jealous=g.events.filter(([i,e])=>i===0&&e.feeling==='jealousy');
  assert.equal(jealous.length,far?0:1);if(!far){assert.match(jealous[0][1].text,/Sam.*Lee/);assert(g.heart.pull(...pair,4).weight<0)}
 }
});
function group(seed,related=()=>false){
 const lives=population.newLives(4),events=[],profiles=roster.map(()=>({soul:{chat:true,social:'New faces',goal:'Connect',avoid:'None'}}));
 const player={name:'River',grade:6,room:1,x:2,y:4,wing:1,mode:'Live',mind:{},soul:{...profiles[0].soul}};
 const archive={heart:(p,e,q)=>events.push([p.index,e,q?.index]),resident(){},inner(){}};
 const heart=population.schoolHearts?.(seed,related,lives,profiles,roster);
 const turn=(step,cast,extra={})=>population.runStudents({profiles,lives,cast,b,step,archive,heart,...extra});
 const view=i=>recollection(i==='avatar'?player.mind:lives[i],id=>id).heart;
 return {player,turn,view,heart,lives,events,profiles,archive};
}
const pair=roster.slice(0,2),seeds=Array.from({length:200},(_,i)=>i+1);
test('Live never answers automatically; saying no stops future asks, saying yes plays a game',()=>{
 for(const answer of ['yes','no']){
  const g=seeds.map(s=>{const h=group(s);for(let t=1;t<=5;t++)h.turn(t,[roster[0]],{avatar:h.player});return h}).find(h=>h.view(0)&&!h.view('avatar'));
  assert.equal(g.player.mind.invitation?.name,'Jo');assert(!g.events.some(([,e])=>e.feeling==='rejection'||e.feeling==='relief'));
  g.player.schoolNow=b;
  assert(g.heart.canReply(g.player,roster[0],5));assert(!g.heart.canReply(g.player,roster[1],5));
  g.heart.meet(g.player,roster[0],5,b,g.archive,'talk',answer);
  assert(!g.heart.canReply(g.player,roster[0],5));assert.equal(g.view(0).feeling,answer==='no'?'rejection':'relief');
  if(answer==='no'){g.turn(50,[roster[0]],{avatar:g.player,b:{...b,date:'2026-08-25'}});assert(!g.player.mind.invitation)}
 }
});
function two(seed){const g=group(seed);g.turn(1,pair);g.turn(2,pair);return g}
test('anticipation and hesitation change actual allowed approaches; disabled chat stays off',()=>{
 const g=seeds.map(two).find(g=>g.view(0)&&!g.view(1));
 for(const p of g.profiles.slice(1))p.soul.chat=false;
 g.lives[0].ties={};g.lives[0].impressions={};
 g.turn(3,[roster[0],roster[2],roster[1]]);assert.equal(g.lives[0].memories[0][1],1);
 g.lives[0].ties={};g.turn(4,[...pair,roster[2]]);assert.equal(g.lives[0].memories[0][1],2);
 g.profiles[0].soul.chat=false;g.turn(5,pair);assert.equal(g.lives[0].action,'study');
});
test('more than one turn to form, intensify, shift to another classmate then fade in private',()=>{
 const g=seeds.map(two).find(g=>g.view(0)?.title==='A crush');
 assert(g,'a crush can form');g.turn(3,pair);assert.equal(g.view(0).title,'Butterflies');
 const h=seeds.map(two).find(h=>{if(!h.view(0))return false;for(const t of [6,7])h.turn(t,[roster[0],roster[2]]);return h.view(0).title==='A change of heart'});
 assert(h);assert.match(h.view(0).text,/Lee/);h.turn(104,[roster[0]]);assert(!h.view(0));
 assert(h.events.some(([i,e])=>i===0&&e.title==='Moving on'));
});
for(const mode of ['Live','AI'])test(mode+' avatar and classmate each can feel it alone, together or neither',()=>{
 const seen=new Set();for(const s of seeds){const g=group(s);g.player.mode=mode;
 for(const t of [1,2])g.turn(t,[roster[0]],{avatar:g.player});
 seen.add(['avatar',0].map(i=>Number(g.view(i)?.title==='A crush')).join(''));
 }assert.equal(seen.size,4);
});
test('a directional spark on meeting, not a crush or a judgement of name or artwork',()=>{
 const sample=(seed,cast,related)=>{const g=group(seed,related);g.turn(1,cast);return g.view(0)?.title};
 const yes=seeds.filter(s=>sample(s,pair)==='Caught my eye');
 assert(yes.length&&yes.length<seeds.length,'some, not all, classmates stand out');
 assert.deepEqual(seeds.filter(s=>sample(s,pair.map(p=>({...p,name:'New',look:33})))==='Caught my eye'),yes);
 assert(!sample(yes[0],pair,()=>true));
 assert(!sample(yes[0],[pair[0],{...pair[1],teacher:true}]));
 assert(!seeds.some(s=>sample(s,[pair[0],roster[3]])));
});
