// AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import * as tau from './ps0-tau.mjs';
import {verify,approach,phone} from './ps0-membership.mjs';
function student(grade,index){
 const p={grade,pose:{index,id:`s${index}`,room:'kitchen'},mind:{bonds:{}},soul:{goal:'Connect',conflict:'Ask me',social:'New faces'}};
 if(grade<9){
  if(grade===6)tau.mention(student(7,700),p,b);
  for(const action of ['open','read','accept','confirm'])assert(tau.enterTau(p,b,{castSeed:1},{action,link:p.mind.tau?.[0].link}));
 }
 return p;
}
const b={date:'2026-08-24',second:66600};
test('district identity binds grade not generic Middle; High admission is an opening roster, not a grade test',()=>{
 const p=student(8,1),q=student(7,2);
 assert.equal(p.mind.tauEntry.identity.band,'P.S. 0 · Grade 8');assert.notEqual(q.mind.tauEntry.identity.band,p.mind.tauEntry.identity.band);
 assert(!tau.tauView({scenario:'Tau'},10,{}).verified);
 assert.equal(tau.tauView({scenario:'Tau'},8,p.mind).identity,undefined);
});
function group(){
 const high=student(12,90),eight=Array.from({length:6},(_,i)=>student(8,i)),seven=student(7,7),six=student(6,8);
 high.mind.tauEntry={status:'Verified',community:'ps0-high'};
 const all=[high,...eight,seven,six],ctx={scenario:'Tau',book:{sequence:0,founders:{}},near:()=>true,
  find:id=>all.find(p=>p.pose.id===id)};
 const clock={...b};
 const act=(p,q,action,extra={})=>verify(ctx,clock,p,q,{action,code:p.mind.tauEntry.qr?.code,...extra});
 const scan=(p,q)=>{assert(act(p,q,'show'));assert(act(p,q,'scan'))};
 const attest=(p,q)=>act(p,q,'attest',{alias:true,band:true,sex:true});
 return {high,eight,seven,six,ctx,clock,act,scan,attest};
}
test('scan does not reset show time; require all facts, live presence and eligible verifier at second 299, reject at 300',()=>{
 const {high:q,eight:[p],ctx,clock,act,attest}=group();
 assert(act(p,q,'show'));const {code}=p.mind.tauEntry.qr;assert(!attest(p,q));
 clock.second+=299;assert(act(p,q,'scan'));assert(!act(p,q,'attest',{alias:true,band:true}));
 ctx.near=()=>false;assert(!attest(p,q));ctx.near=()=>true;
 clock.second++;assert(!attest(p,q));assert(act(p,q,'show'));assert(!act(p,q,'scan',{code}));
 assert(act(p,q,'scan'));clock.second+=299;assert(attest(p,q));assert(!attest(p,q));
 assert.equal(p.mind.tauEntry.status,'Verified');
});
test('direct cascade starts immediately; racing fourth leaves no founding power or reservation',()=>{
 const {eight,seven,six,high,scan,act,attest}=group();
 assert(!act(seven,high,'show'));assert(!act(six,six,'show'));
 for(const p of eight.slice(0,5))scan(p,high);
 assert(attest(eight[0],high));scan(seven,eight[0]);assert(attest(seven,eight[0]));scan(six,seven);assert(attest(six,seven));
 for(const i of [1,2,4])assert(attest(eight[i],high));
 assert(!attest(eight[3],high));assert(!act(eight[5],high,'show'));assert.equal(eight[3].mind.tauEntry.status,'Pending');
});
test('three distinct eligible peers, no expiry after weeks, recheck earlier and current members',()=>{
 const {eight,high,scan,act,clock,attest,seven}=group(),[a,c,d,f,p]=eight;
 for(const q of [a,c,d,f]){scan(q,high);assert(attest(q,high))}
 scan(p,a);assert(act(p,a,'refuse'));assert(!attest(p,a));scan(p,a);assert(attest(p,a));assert(!act(p,a,'show'));
 clock.date='2026-09-21';scan(p,c);assert(attest(p,c));assert(!act(p,seven,'show'));
 scan(p,d);d.grade=7;assert(!attest(p,d));d.grade=8;a.grade=7;assert(attest(p,d));assert.equal(p.mind.tauEntry.status,'Pending');
 scan(p,f);assert(attest(p,f));assert.equal(p.mind.tauEntry.status,'Verified');
 const last=eight[5];clock.date='2026-10-01';scan(last,p);assert(attest(last,p));
 clock.date='2026-11-02';for(const q of [c,d]){scan(last,q);assert(attest(last,q))}
 assert.equal(last.mind.tauEntry.status,'Verified');
});
test('Live and unauthorized Auto do not act; NPCs can independently refuse, wait, or attest',()=>{
 const {eight:[p],high:q,clock,ctx}=group();
 p.pose.index=null;p.avatar={mode:'Live',mind:p.mind};p.mind.tauEntry.auto=true;
 approach(ctx,clock,p,[q]);assert(!p.mind.tauEntry.qr);
 p.avatar.mode='AI';p.mind.tauEntry.auto=false;approach(ctx,clock,p,[q]);assert(!p.mind.tauEntry.qr);
 p.mind.tauEntry.auto=true;q.soul.social='Solo';approach(ctx,clock,p,[q]);
 assert.equal(q.mind.tauEntry.decisions.at(-1).action,'refuse');assert.equal(p.mind.tauEntry.status,'Pending');
 clock.date='2026-08-25';p.pose.room=q.pose.room=0;q.soul.social='New faces';approach(ctx,clock,p,[q]);
 assert.equal(q.mind.tauEntry.decisions.at(-1).action,'wait');
 clock.date='2026-08-26';q.mind.bonds.avatar=2;approach(ctx,clock,p,[q]);assert.equal(p.mind.tauEntry.status,'Verified');
});
test('authorized Auto verifies; Live sees a request but no identity before scan, after leaving or at expiry',()=>{
 const {eight:[p,r],high:q,clock,ctx}=group();q.pose.index=null;q.avatar={mode:'AI',mind:q.mind};
 approach(ctx,clock,p,[q]);assert(!q.mind.tauEntry.decisions);q.avatar.mode='Live';
 const read=()=>phone(ctx,clock,q,[p]).requests[0],{id,code}=read();assert(!read().identity);
 assert(phone(ctx,clock,q,[p],{action:'scan',id,code}));assert.deepEqual(read().identity,p.mind.tauEntry.identity);
 ctx.near=()=>false;assert(!read());ctx.near=()=>true;clock.second+=300;assert(!read());
 q.avatar.mode='AI';q.mind.tauEntry.auto=true;approach(ctx,clock,r,[q]);assert.equal(r.mind.tauEntry.status,'Verified');
});
test('an invitation is not permission to disclose verification facts',()=>{
 const avatar=student(6,0),peer=student(6,1);avatar.pose.index=null;
 tau.mention(avatar,peer,b,null,true);
 assert(!JSON.stringify(peer.mind.tau).includes(avatar.mind.tauEntry.identity.alias));
});
test('no authority from a kitchen pose for a departed student; practice and Traditional cannot scan',()=>{
 const {high:q,eight:[p],act,ctx,clock,attest}=group();q.pose.index=null;q.avatar={};
 assert(act(p,q,'show'));ctx.scenario='Traditional';assert(!act(p,q,'scan'));ctx.scenario='Tau';
 clock.practice=true;assert(!act(p,q,'scan'));clock.practice=false;assert(act(p,q,'scan'));
 q.avatar.graduated=true;assert(!attest(p,q));q.avatar.graduated=false;
 p.mind.tauEntry.identity.alias='Changed';assert(!attest(p,q));
});
