// AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {fixture,enrollment} from './chief-fixture.mjs';
test('authenticated appointments, exclusive district continuity and isolation',async t=>{
  const f=await fixture();t.after(f.stop);
  const play=(cookie,data={})=>f.call('/play',data,cookie);
  const ps=(cookie,data)=>play(cookie,{realm:'PS0',...data});
  async function enroll(name){
    const r=await play('',{...enrollment,name});assert.equal(r.status,200);
    assert.match(r.headers['set-cookie'][0].split(';').slice(1).join(';'),/Secure/);
    const ack=await play(r.cookie,{op:'ackRegistration'});assert.equal(ack.status,200);
    assert(!('ps0' in ack.json())&&!('ps0Unavailable' in ack.json()));
    return r.cookie;
  }
  const a=await enroll('TestOak'),b=await enroll('TestPine');
  for(const path of ['/autoday.json','/ps0','/autoday.html'])assert.equal((await f.call(path)).status,403);
  const denied=async cookie=>{
    for(const op of [undefined,'enroll','psHigh','psFollow','psClock','move','rehearse','leavePractice','answer','observe'])
      assert.equal((await ps(cookie,{op,action:'unlock',key:'fixture-never-unlock'})).status,403);
    for(const high of [true,undefined])assert.equal((await ps(cookie,{op:'psFollow',high,init:true})).status,403);
    for(const follow of [undefined,'Pico','hs-101'])assert.equal((await ps(cookie,{op:'psReplay',date:'2026-08-24',follow,high:follow==='hs-101'||undefined})).status,403);
    assert.equal((await ps(cookie,{practice:true})).status,403);
  };
  await denied(a);
  assert.equal((await play(a,{op:'nominateSchool',name:'P.S. 0 High School',city:'Sample',region:'IL'})).status,403);
  const original=(await play(a)).json();
  assert.equal((await play(a,{op:'soul',soul:{...original.me.soul,goal:'Connect',reflection:'PersonalOnly'}})).status,200);
  const login=async()=>{const r=await f.call('/admin/login',{password:f.password});assert.equal(r.status,204);return r.cookie};
  let admin=await login();
  const chiefs=(body={op:'list'},session=admin)=>f.call('/admin/chiefs',body,session);
  const set=(playerId,version,scope='district:PS0')=>chiefs({op:'set',scope,playerId,version});
  assert.equal((await chiefs(undefined,a)).status,401);
  assert.equal((await f.call('/admin/chiefs',{op:'list'},admin,'https://other.test')).status,403);
  const list=await chiefs();assert.equal(list.status,200);
  assert.doesNotMatch(list.bytes.toString(),/session|auth|password|hash|digest|invitation/i);
  const scope=async id=>(await chiefs()).json().scopes.find(s=>s.id===id);
  for(const bad of ['TestOak','1',0,3,true])assert.equal((await set(bad,0)).status,403);
  assert.equal((await set(2,0,'school:PS0High')).status,403);
  assert.equal((await set(2,0,'district:127')).status,200);
  assert.deepEqual((await scope('school:GCHS')).effective,[2]);
  assert.equal((await set(1,0,'school:GCHS')).status,200);
  assert.deepEqual((await scope('school:GCHS')).effective,[1,2]);
  const privateSchool=list.json().scopes.find(s=>s.name==='Bell Family Academy');
  assert.equal((await set(2,0,privateSchool.id)).status,200);
  assert.deepEqual((await scope(privateSchool.id)).effective,[2]);
  await denied(b);
  function read(sql){const db=new DatabaseSync(f.path,{readOnly:true});try{return db.prepare(sql).all()}finally{db.close()}}
  const count=()=>read("SELECT name FROM sqlite_master WHERE name='ps0_main'").length?read('SELECT owner FROM ps0_main').length:0;
  assert.equal(count(),0);
  assert.equal((await set(1,0)).status,200);
  assert.equal((await set(2,0)).status,403);
  assert.deepEqual((await scope('school:PS0High')).effective,[1]);
  await denied(admin);await denied('');
  const main=(await play(a)).json();assert(main.ps0&&!main.ps0.god);
  assert.equal(count(),1);
  const act=async(cookie,data)=>{const r=await ps(cookie,data);assert.equal(r.status,200);assert(!r.cookie);return r.json()};
  const clock=(cookie,action,args)=>act(cookie,{op:'psClock',action,...args});
  const first=await act(a);assert(first.ps0.god);assert.notEqual(first.me.name,'TestOak');
  assert(first.ps0.running);assert.notEqual(first.me.soul.goal,'Connect');
  assert((await act(a,{op:'psHigh'})).running);
  await clock(a,'pause');await clock(a,'reset'); // Monday arrival for the Pico encounter.
  await act(a,{op:'soul',soul:{...first.me.soul,goal:'Explore'}});
  assert.equal((await play(a)).json().me.soul.goal,'Connect');
  assert.equal((await ps(a,{op:'psClock',action:'unlock',key:'fixture-never-unlock'})).status,403);
  assert.equal((await ps(a,{op:'psClock',action:'lock'})).status,403);
  for(const op of ['psHigh','psFollow'])await act(a,{op,init:true});
  await act(a,{op:'rename',name:'DistrictKid'});
  await act(a,{op:'help',id:'Pico'});
  assert.match((await act(a,{op:'psFollow',follow:'Pico'})).focus.thought.text,/DistrictKid/);
  assert.equal((await act(a,{op:'psFollow',high:true})).focus.thought,null);
  assert(!('thought' in (await act(a,{op:'psHigh'})).focus));
  await clock(a,'save');await clock(a,'reset');await clock(a,'restore',{index:0});
  const saved=await act(a);assert.equal(saved.me.name,'DistrictKid');assert.equal(saved.me.helped.Pico,1);
  await clock(a,'set',{date:'2026-08-24T17:01'});
  async function settled(cookie){
    for(let i=0;i<400;i++){
      const state=await act(cookie);if(state.ps0.progress===1)return state;
      await new Promise(resolve=>setTimeout(resolve,80));
    }
    assert.fail('Clock not settled');
  }
  const after=await settled(a);assert.equal(after.ps0.stamp,'2026-08-24T17:01:00');
  assert((await act(a,{op:'rehearse'})).broadcast.practice);
  const lives=()=>read('SELECT body FROM ps0_lives ORDER BY id DESC LIMIT 1')[0].body;
  const history=lives();assert.equal(JSON.parse(history).length,1385);assert(JSON.parse(history)[0].bonds.avatar>0);
  const inspect={op:'psFollow',follow:'Pico',inspect:true,psRevision:after.ps0.revision};
  assert.equal((await set(2,1)).status,200);await denied(a);
  assert.equal((await ps(a,inspect)).status,403);assert((await act(b,inspect)).answers.length);
  assert.equal((await ps(b,{practice:true})).status,403);
  assert(!(await play(a)).json().ps0);
  const transferred=await act(b);assert.equal(transferred.me.name,'DistrictKid');assert(transferred.ps0.god);
  const archive=await act(b,{op:'psReplay',date:'2026-08-24',follow:'Pico'});
  assert.match(archive.events[1].text,/DistrictKid/);
  assert.deepEqual(transferred.ps0.lines,after.ps0.lines);assert.deepEqual(transferred.ps0.saves,after.ps0.saves);
  assert.doesNotMatch(JSON.stringify(transferred),/PersonalOnly|TestOak|TestPine|"auth"|"shareCode"/);
  assert.equal((await set(null,2)).status,200);await denied(b);
  assert.equal((await ps(b,inspect)).status,403);
  const rows=read('SELECT body FROM ps0_main');
  await f.start();await denied(a);await denied(b);
  assert(read('SELECT body FROM ps0_main')[0].body===rows[0].body);
  admin=await login();assert.equal((await scope('district:PS0')).founder,1);
  assert.equal((await set(2,3)).status,200);
  const restored=await act(b);assert.deepEqual(restored.ps0.lines,after.ps0.lines);
  assert(lives()===history);assert.equal(restored.me.soul.goal,'Explore');
  assert.equal(restored.me.helped.Pico,1);assert.equal(count(),1);
  assert.equal(read('SELECT owner FROM student_profiles').length,1);
  assert.equal((await play(a)).json().me.name,'TestOak');assert.equal((await play(b)).json().me.name,'TestPine');
  assert.equal((await play(b,{op:'psClock',action:'reset'})).status,403);
  assert.equal((await chiefs(undefined,b)).status,401);
  assert.equal((await chiefs()).json().players.length,2);
  // Missing journal + surviving frames is damage, not a fresh enrollment.
  await f.stop();
  const broken=new DatabaseSync(f.path);broken.exec('CREATE TABLE retained AS SELECT * FROM ps0_main;DELETE FROM ps0_main');broken.close();
  await f.start();assert.equal((await ps(b)).status,403);assert.equal(count(),0);
  const fallback=(await play(b)).json();assert(fallback.ps0Unavailable);assert.equal(fallback.me.name,'TestPine');
  assert(!('ps0Unavailable' in (await play(a)).json()));
  // A damaged account registry must never give two sessions the same office.
  await f.stop();
  const damaged=new DatabaseSync(f.path);
  damaged.exec(`INSERT INTO ps0_main SELECT * FROM retained;UPDATE world SET body=json_set(body,'$.players[0].id',2)`);damaged.close();
  await f.start();assert.equal((await ps(a)).status,403);assert.equal((await ps(b)).status,403);
});
