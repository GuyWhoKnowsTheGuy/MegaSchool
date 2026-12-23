import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {fed,oldMoney} from './public/fed.js';
import {market,holdings,addSilver,settleLease,valuation} from './silver.mjs';
import {settle,cooperative} from './coop.mjs';
test('FED: whole, fractional, negative and legacy amounts',()=>{
  assert.deepEqual([200,12.5,12.24,-250000,0].map(fed),['200 FED','12.50 FED','12.24 FED','-250,000 FED','0 FED']);
  assert.equal(oldMoney('paid $24.00 and $1.20'),'paid 24 FED and 1.20 FED');
});
const hr=3600000,quote=(price,time)=>({price,updatedAt:new Date(time).toISOString(),symbol:'XAG',currency:'USD'});
test('market: one shared sample per hour, no older, invalid or stale replacement, survives reopen',async()=>{
 const db=new DatabaseSync(':memory:');let now=hr*100, calls=0, data=quote(42.125,now);
 const m=market(db,async()=>{calls++;return data},()=>now);
 await Promise.all([m.refresh(),m.refresh()]);await m.refresh();assert.equal(calls,1);
 assert.equal(m.read().points[0][1],4213);
 for(const change of [{price:-1},{currency:'EUR'},{symbol:'XAU'},{updatedAt:'invalid'},{updatedAt:new Date(0).toISOString()},{price:Infinity}]){
  now+=hr;data={...quote(50,now),...change};await m.refresh();assert.equal(m.read().points.length,1);
 }
 assert.ok(m.read().stale);now+=hr;data=quote(39,now);await m.refresh();
 assert.deepEqual(market(db,undefined,()=>now).read().points,[[100*hr,4213],[now,3900]]);db.close();
});
test('fixed daily payment, both terms, later whole ounces and acquisition cost independent of spot',()=>{
 for(const months of [6,12]){
  const s=holdings(0,months,2);assert.equal(s.ounces,5000);
  assert.equal(settleLease(s,1),10000);assert.equal(settleLease(s,1),0);
  const fund={silver:s,cash:10000};
  for(const n of [0,-1,1.2,4])assert.throws(()=>addSilver(fund,n,4000,1));
  addSilver(fund,1,4000,1);assert.equal(fund.cash,6000);
  assert.equal(settleLease(s,2),10002);assert.equal(s.end,months*30);
  const v=valuation(s,5000);assert.equal(v.value,5001*5000);assert.equal(v.gain,1000);
  assert.equal(v.average,4000);assert.equal(s.income,20002);
  assert.equal(settleLease(s,s.end+100),10002*(months*30-2));
  assert.equal(settleLease(s,s.end+101),0);
 }
});
test('existing funds preserve cash and do not receive retroactive rent on migration',()=>{
 const w={players:[],fund:{cash:12345,period:5,start:0,ventures:[]}};settle(w,12,()=>{});
 assert.equal(w.fund.cash,12345);assert.equal(w.fund.silver.ounces,5000);
 settle(w,13,()=>{});assert.equal(w.fund.cash,22345);
});
test('missed terms and restarts pay exactly once, with the fixed rate on each ounce',()=>{
 const w={players:[{age:12,beneficiary:true}]};settle(w,0,()=>{});
 w.fund.silver=holdings(0,6,2);
 settle(w,1,()=>{});addSilver(w.fund,1,4000,1);
 settle(w,541,()=>{});
 assert.equal(w.fund.silver.start,540);assert.equal(w.fund.silver.end,720);
 assert.equal(w.fund.silver.income,10000+540*10002);
 assert.equal(w.fund.cash+w.players[0].dividends,6000+w.fund.silver.income);
 const before=structuredClone(w);settle(w,541,()=>{});assert.deepEqual(w,before);
});
