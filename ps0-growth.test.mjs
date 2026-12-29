// AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {newLives,runStudents,encounter} from './population.mjs';
import {defaults,decide} from './planner.mjs';
import {tendencies} from './reflections.mjs';
import * as growth from './ps0-growth.mjs';
const profiles=[0,1].map(()=>({soul:{...defaults,goal:'Explore',chat:true,help:true},weights:tendencies()}));
const cast=['A','B'].map((name,index)=>({name,index,x:8,y:15,wing:1,room:0}));
const clock=d=>({date:`2026-08-${d}`,second:28000,open:true});
function day(lives,d,op){encounter(lives,d*48,...cast,op,profiles,clock(d))}
function choose(lives,d,ps=profiles){
 let decision;runStudents({lives:structuredClone(lives),cast,profiles:ps,b:clock(d),step:d*48+1,
  archive:{resident:(p,op,why)=>{if(!decision)decision={op,why}}}});return decision;
}
test('different repeated encounters change a real permitted choice and can reverse without editing profiles',()=>{
 const a=newLives(2),b=newLives(2),before=structuredClone(profiles);
 for(let i=0;i<8;i++)day(a,24,'help');
 assert.equal(choose(a,24).op,'talk');
 day(a,25,'help');day(b,24,'talk');day(b,25,'talk');
 const changed=choose(a,25);assert.equal(changed.op,'help');assert.match(changed.why,/instead of talk.*2026-08-24.*2026-08-25/);
 assert.equal(choose(b,25).op,'talk');assert.doesNotMatch(choose(b,25).why,/instead of/);
 const view=()=>growth.growthView(a[0],profiles[0].weights,profiles[0].soul);
 assert.equal(view().aspiration,'Help');assert(view().current.help>view().baseline.help);
 assert.equal(growth.growthView(a[1],profiles[1].weights,profiles[1].soul).aspiration,'Help');
 const limited=structuredClone(profiles);limited[0].soul.help=false;assert.equal(choose(a,25,limited).op,'talk');
 for(let d=26;d<=30;d++)day(a,d,'talk');
 assert.equal(view().aspiration,'Connect');assert.equal(choose(a,30).op,'talk');assert.deepEqual(profiles,before);
});
test('even the strongest learned action alone cannot override the configured goal',()=>{
 const lives=newLives(2),ps=structuredClone(profiles);
 for(let d=24;d<=28;d++)day(lives,d,'help');
 ps[0].soul.goal='Connect';assert.equal(choose(lives,28,ps).op,'talk');
 ps[0].soul.social='Solo';assert.equal(choose(lives,28,ps).op,'study');
});
test('a supper conversation can remove the tie before a blended recollection gets a vote',()=>{
 const m={};growth.learn(m,clock(24),'help',true,'useful','Live');
 growth.learn(m,{...clock(24),open:false,supper:true,second:66600},'received-talk');
 growth.learn(m,clock(25),'talk',false,'easier','Live');
 const input={soul:profiles[0].soul,options:[{op:'help',known:true},{op:'talk',known:true,chats:true}]};
 assert.match(decide(input).why,/remember.*chats/);
 const actual=decide({...input,growth:growth.influence(m)});
 assert.equal(actual.op,'talk');assert.doesNotMatch(actual.why,/remember.*chats|instead of/);
});
