// AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {mention,tauView} from './ps0-tau.mjs';
import * as tau from './ps0-tau.mjs';
test('Tau decisions depend on actual offers, preference and risk, not a district adoption target',()=>{
 const group=[child(6,0),child(6,1),child(6,2,'Explore'),child(6,3,'Connect','Solo'),child(8,400),child(8,401,'Help','New faces','Step away')];
 for(const q of group.slice(1,4))mention(child(7,186),q,day);
 for(let i=1;i<=8;i++)for(const q of group)tau.considerTau(q,{...day,open:true,second:day.second+i*713},{castSeed:7});
 const views=group.map(q=>tauView({scenario:'Tau'},q.grade,q.mind));
 assert.deepEqual(views.map(v=>v.status),['Unaware','Pending','Deferred','Declined','Pending','Deferred']);
 assert(views.every(v=>!v.verified));
});
const day={date:'2026-08-24',second:27000},later={...day,date:'2026-08-25'};
const child=(grade,index,goal='Connect',social='New faces',conflict='Ask me')=>({
 grade,pose:{id:'ms-'+index,index,name:'Student '+index,room:0},mind:{bonds:{0:1}},soul:{goal,social,conflict}
});
test('promotion alone cannot open or promote Tau; real offers reach older Middle and High students',()=>{
 for(const grade of [7,8,9,11]){
  const ctx={years:grade-6,castSeed:7},p=child(grade,1),q=child(grade,2);
  tau.considerTau(p,{...day,open:true},ctx);assert(!p.mind.tauEntry,'no automatic entry');
  assert(!tau.enterTau(p,day,ctx,{action:'open'}));
  assert(!mention(p,child(6,0),day,null,false,ctx.years));
  q.mind.tauEntry={status:'Pending'};q.mind.bonds[1]=2;
  assert(mention(q,p,day,null,false,ctx.years));
  const [offer]=p.mind.tau;assert(offer.link);assert.doesNotMatch(offer.text,/last year|used Tau/);
  assert(!tau.enterTau(p,day,ctx,{action:'open',link:offer.link+'x'}));
  for(let i=1;i<=4;i++)tau.considerTau(p,{...day,open:true,second:day.second+i},ctx);
  assert.equal(p.mind.tauEntry.status,'Pending');assert.equal(p.mind.tauEntry.link,offer.link);
  assert.doesNotMatch(JSON.stringify(p.mind.tauEntry.decisions),/last year/);
 }
});
test('an earlier comment and Auto permission are not invitations; a retained offer opens in the current grade',()=>{
 const listener=child(6,0),invited=child(6,1),ctx={years:3,castSeed:7};
 mention(child(7,186,'Connect','New faces','Step away'),listener,day);
 mention(child(7,187),invited,day);
 listener.grade=invited.grade=9;
 tau.setTauAuto(listener,day,null,true);
 tau.considerTau(listener,{...later,open:true},ctx);
 assert.equal(listener.mind.tauEntry.status,undefined);assert(!tau.enterTau(listener,later,ctx,{action:'open'}));
 const link=invited.mind.tau[0].link;
 assert(!tau.enterTau(listener,later,ctx,{action:'open',link}));
 for(const action of ['open','read','accept','confirm'])assert(tau.enterTau(invited,later,ctx,{action,link}));
 assert.equal(invited.mind.tauEntry.community,'ps0-high');
});
test('An eighth grader waits for familiarity; another invitation feels different, not knowledge of a reset',()=>{
 const listener=child(6,0,'Explore'),older=child(8,373);
 assert(!mention(older,listener,day));assert(mention(child(7,186),listener,day));
 older.mind.bonds[0]++;assert(mention(older,listener,later));
 const [first,second]=listener.mind.tau;assert.notEqual(first.reaction,second.reaction);
 assert.doesNotMatch(first.reaction,/starting over/);assert.equal(second.grade,8);
});
test('A criticism is not a daily pitch, not an offer and not shared private knowledge',()=>{
 const p=child(7,186,'Connect','New faces','Step away'),q=child(6,0);
 assert(mention(p,q,day));assert(!mention(p,q,later));assert(!q.mind.tau[0].link);
 assert(!JSON.stringify(p.mind).includes(q.mind.tau[0].reaction));
});
test('A joined sixth grader can invite a peer without knowing their response',()=>{
 const p=child(6,1),q=child(6,0);mention(child(7,186),p,day);
 for(let i=1;i<=4;i++)tau.considerTau(p,{...day,open:true,second:day.second+i*713},{castSeed:7});
 assert(mention(p,q,later));assert.equal(q.mind.tau[0].grade,6);assert(q.mind.tau[0].link);assert(!mention(p,q,later));
});
test('An unjoined sixth grader never issues invitations; no younger recipients, practice or remote High talks',()=>{
 assert(!mention(child(6,1),child(6,0),day));assert(!mention(child(7,186),child(5,0),day));
 assert(!mention(child(7,186),child(6,0),{...day,practice:true}));assert(!tauView({scenario:'Tau'},5));
 const high=child(12,1200);high.soul.interest='Civics';assert(!mention(high,child(6,0),day));
});
