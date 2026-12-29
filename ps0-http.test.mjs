// AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {preview} from './ps0-fixture.mjs';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {setTimeout as wait} from 'node:timers/promises';

const key='not-a-production-key';
const enrollment={op:'enroll',adult:true,eligibilityVersion:1,name:'Fern',look:1,invite:'fixture'};
const {origin,start}=await preview(key);
function post(cookie,data,path='/play',from=origin){
  return fetch(origin+path,{method:'POST',headers:{cookie,origin:from,'content-type':'application/json'},body:JSON.stringify({realm:'PS0',...data})});
}
async function enroll(name){
  const response=await post('',{...enrollment,realm:'Eville',name});assert.equal(response.status,200);
  const cookie=response.headers.get('set-cookie').split(';')[0];
  assert.equal((await post(cookie,{})).status,403);
  assert.equal((await post(cookie,{realm:'Eville',op:'ackRegistration'})).status,200);return cookie;
}
test('main HTTP boundary: legacy journals untouched, separate accounts, old endpoints gone, restart catch-up',async()=>{
  const path=mkdtempSync(tmpdir()+'/ps0-http-')+'/test.sqlite';
  const legacy=new DatabaseSync(path);
  legacy.exec("CREATE TABLE ps0(owner TEXT PRIMARY KEY,body TEXT NOT NULL);INSERT INTO ps0 VALUES('legacy','preserve')");legacy.close();
  let stop=await start(path);
  try{
    const a=await enroll('JuniperZ'),b=await enroll('Pear');
    const act=async data=>{const res=await post(a,data);assert.equal(res.status,200);assert.equal(res.headers.get('set-cookie'),null);return res.json()};
    const control=async(action,args={})=>(await act({op:'psClock',action,...args})).ps0;
    for(const path of ['/ps0','/ps0.html','/ps0.css','/ps0.js','/ps0.json'])assert.equal((await fetch(origin+path)).status,403);
    const unlock={op:'psClock',action:'unlock',key};
    assert.equal((await post(a,unlock,'/play','http://example.org')).status,403);
    assert.equal((await post(a,{op:'psClock',action:'week'})).status,403);
    const root=()=>{const db=new DatabaseSync(path,{readOnly:true});try{return db.prepare('SELECT body FROM world').get().body}finally{db.close()}};
    const before=root();
    await control('unlock',{key});await act({op:'rename',name:'Reed'});await control('save');await control('reset');
    assert.equal((await post(b,{op:'psClock',action:'week'})).status,403);
    const other=await (await post(b,{})).json();assert.equal(other.me.name,'Pear');assert(!other.ps0.god&&!other.ps0.lines);
    assert(!JSON.stringify(other).includes('JuniperZ'));
    await control('restore',{index:0});assert.equal(root(),before);
    const running=await control('resume');assert(other.ps0.running);await stop();stop=null;
    await wait(2100);stop=await start(path);
    let value=await act({});
    for(let i=0;i<20&&value.ps0.progress<1;i++){await wait(100);value=await act({})}
    assert(value.ps0.running&&!value.ps0.god);assert.equal(value.me.name,'Reed');
    const untouched=await (await post(b,{})).json();assert(untouched.ps0.running);
    assert(Date.parse(untouched.ps0.target+'Z')-Date.parse(other.ps0.stamp+'Z')>=2000);
    assert(Date.parse(value.ps0.stamp+'Z')-Date.parse(running.stamp+'Z')>=2000);
    assert.equal((await control('unlock',{key})).lines.length,3);
    await stop();stop=null;stop=await start(path,{SCHOOL_PREVIEW:''});
    assert.equal((await post(a,unlock)).status,403);
    const db=new DatabaseSync(path,{readOnly:true});assert.equal(db.prepare('SELECT body FROM ps0').get().body,'preserve');db.close();
  }finally{await stop?.()}
});
test('an unreadable campus journal is retained and cannot block Eville',async()=>{
  const path=mkdtempSync(tmpdir()+'/ps0-fault-')+'/test.sqlite';
  const stop=await start(path);let cookie;
  try{cookie=await enroll('JasperZ')}finally{await stop()}
  const db=new DatabaseSync(path);db.exec("UPDATE ps0_main SET body='invalid'");db.close();
  const shutdown=await start(path);
  try{
    const result=await post(cookie,{realm:'Eville'});assert.equal(result.status,200);
    assert.equal((await result.json()).me.name,'JasperZ');
    assert.equal((await post(cookie,{})).status,403);
    const kept=new DatabaseSync(path,{readOnly:true});
    assert.equal(kept.prepare('SELECT body FROM ps0_main').get().body,'invalid');kept.close();
  }finally{await shutdown()}
});
test('high-school feed is authenticated, district-specific, public poses only and read-only',async()=>{
 const path=mkdtempSync(tmpdir()+'/high-')+'/db.sqlite',stop=await start(path);
 try{
  const a=await enroll('JasperZ'),b=await enroll('LimeZ');
  const data={op:'psHigh',init:true};
  for(const cookie of ['', 'private_student='+'a'.repeat(48)])assert.equal((await post(cookie,data)).status,403);
  assert.equal((await post(a,data,'/play','https://example.org')).status,403);
  for(const forged of [{realm:'Eville'},{actor:1},{follow:'Pico'},{follow:'hs-101',dx:1},{practice:true},{action:'resume'}])
    assert.equal((await post(a,{...data,...forged})).status,403);
  const read=()=>{const db=new DatabaseSync(path,{readOnly:true});try{return ['world','ps0_main','ps0_frames','student_profiles','ps0_lives','ps0_episode'].map(name=>db.prepare('SELECT * FROM '+name).all())}finally{db.close()}};
  const feed=async(cookie,request=data)=>{
   const response=await post(cookie,request);assert.equal(response.status,200);assert(!response.headers.get('set-cookie'));return response.json();
  };
  for(const cookie of [a,b]){
    assert((await feed(cookie)).running);
    await feed(cookie,{op:'psClock',action:'unlock',key});
    await feed(cookie,{op:'psClock',action:'pause'});
    await feed(cookie,{op:'psClock',action:'reset'});
    await feed(cookie,{op:'psClock',action:'lock'});
  }
  const before=read();assert.equal(before[3].length,2);
  const scene=await feed(a);assert.deepEqual(read(),before);
  assert(!/JasperZ|LimeZ|thought|soul|phone|owner|episode|account|auth|billing|invite|memory/i.test(JSON.stringify(scene)));
  assert.deepEqual(Object.keys(scene.focus).sort(),['commuter','from','grade','id','look','mode','name','room','to','x','y']);
  const tv=await (await fetch(origin+'/air.json')).json();assert(!tv.cast.some(q=>q.id.startsWith('hs-')));
  const replay={op:'psReplay',date:'2026-08-24'};
  for(const cookie of [a,b]){
    assert.equal((await post(cookie,{...replay,follow:'Pico'})).status,403);
    await feed(cookie,{op:'talk',id:'Pico'});
    await feed(cookie,{op:'psClock',action:'unlock',key});
  }
  const stable=read();
  for(const [cookie,name] of [[a,'JasperZ'],[b,'LimeZ']]){
    assert.equal((await feed(cookie,replay)).name,name);
    const episode=await feed(cookie,{...replay,follow:'Pico'});
    assert.equal(episode.events[0].peer.name,name);assert(episode.events[1].text.includes(name));
    assert.doesNotMatch(JSON.stringify(episode),/"(answers|soul|bonds|memories|auth|owner)"/);
  }
  assert.deepEqual(read(),stable);
  await feed(a,{op:'psClock',action:'unlock',key});await feed(a,{op:'psClock',action:'bell'});
  for(let i=0;i<30&&(await feed(a)).advancing;i++)await wait(100);
  assert.equal((await feed(a)).period,'Grade 9 advisory');assert.deepEqual(await feed(b),scene);
  assert.equal((await post(a,{realm:'PS0High',op:'enroll',...enrollment})).status,403);
 }finally{await stop()}
});
