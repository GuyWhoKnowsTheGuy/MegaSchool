import test from "node:test";
import assert from "node:assert/strict";
import { open } from "./server.mjs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const chicago = (time, date = "2026-09-08") =>
  Date.parse(`${date}T${time}-05:00`);
const enter = (g, name, now) => {
  const { key } = g.act(
    "",
    {
      op: "enroll",
      invite: "fixture",
      name,
      look: 2,
      adult: true,
      eligibilityVersion: 1,
    },
    now,
  );
  g.act(key, { op: "ackRegistration" }, now);
  return key;
};
const live = (path, now) => open(path, "fixture", now, undefined, {}, true);
import { defaults } from './planner.mjs';
const moments = me => me.replay?.filter(e=>e.type==='Inner') ?? [];
test('five disconnected school days: a private concern survives class, restart and the next bell',t=>{
  const dir=mkdtempSync(join(tmpdir(),'inner-')),file=join(dir,'school.sqlite');
  const start=chicago('07:31:00','2026-09-14');
  let g=live(file,start);
  t.after(()=>{g.close();rmSync(dir,{recursive:true})});
  const oak=enter(g,'Oak',start), fern=enter(g,'Fern',start);
  g.act(oak,{op:'soul',soul:{...defaults,chat:true}},start);
  for(let d=14;d<=18;d++){
    const at=time=>chicago(time,`2026-09-${d}`);
    for(const time of ['07:32:00','08:01:00','08:22:00','10:54:00','11:36:00','11:42:00','12:11:00','14:45:00'])g.act('',null,at(time));
    const view=()=>g.act(oak,{},at('17:00:01')).state.me;
    const list=moments(view());
    assert(list.some(e=>e.title==='Who am I sitting with?'),'morning lunch worry');
    assert(list.some(e=>e.room===11 && /lunch/.test(e.text)),'distracted during actual math');
    assert(list.some(e=>e.feeling==='relief'));
    if(d>14)assert(list.some(e=>/last school day/i.test(e.text)));
    assert(list.every(e=>e.date===`2026-09-${d}` && !/Pico|Tau|Fern/.test(e.text)));
    const peer=g.act(fern,{},at('17:00:01')).state;
    assert(!JSON.stringify(peer).includes('Who am I sitting with?'));
    assert(!('mind' in view()));assert.equal(view().soul.walk,false);
    g.close();g=live(file,at('17:00:01'));
    assert.deepEqual(moments(view()),list);
    const night=g.act(oak,{},at('20:00:00')).state.me;
    assert.deepEqual(moments(night),list);assert(!night.thinking);
    const practice=g.act(oak,{op:'rehearse'},at('20:01:00')).state.me;
    assert(!practice.replay && !practice.thinking);
    if(d===18)console.log(list.map(e=>[e.time,e.title,e.text]));
  }
});

test('a witnessed greeting matters to both students; a real conversation changes tomorrow, not another avatar',t=>{
  const start=chicago('07:40:00'),g=live(':memory:',start);
  t.after(()=>g.close());
  const a=enter(g,'Oak',start),b=enter(g,'Fern',start);
  const play=(key,action={},when=start)=>g.act(key,action,when).state.me;
  play(a,{op:'soul',soul:{...defaults,chat:true,social:'Familiar faces'}});
  const wave=play(a,{op:'wave',id:2});
  assert.match(wave.thinking.text,/Fern/);
  assert.match(play(b).thinking.text,/Oak/);
  const met=play(a,{op:'talk',id:'Pico'});
  assert.match(met.thinking.text,/Pico/);
  assert(!JSON.stringify(play(b)).includes(met.thinking.text));
  assert(!JSON.stringify(g.air(start)).includes(met.thinking.text));
  const next=chicago('08:02:00','2026-09-09');
  assert.match(play(a,{},next).thinking.text,/Pico/);
  assert(!play(b,{},next).thinking.text.includes('Pico'));
  assert.match(play(a,{},next+50*60000).thinking.text,/Pico/);
  const answer=play(a,{op:'raiseHand'},next+50*60000);
  assert.match(answer.thinking.text,/test/);
  assert(!JSON.stringify(answer.log).includes(answer.thinking.text));
});

test('one account keeps real meetings and Influence out of its other world',t=>{
  const now=chicago('07:39:00'),founders={},g=open(':memory:','fixture',now,undefined,founders,true);
  t.after(()=>g.close());
  const keys=['Oak','Fern','Ivy','Aster'].map(name=>enter(g,name,now));
  const act=(a,time=now)=>g.act(keys[0],a,time).state.me;
  founders.ETHS=keys.map(k=>g.act(k,{op:'claimSchool',school:'ETHS',kind:'Alumni'},now).state.campuses.schools.ETHS.code);
  act({op:'campuses'});
  act({op:'talk',id:'Pico'});
  act({op:'thought',text:'My private suggestion'});
  const realm='ETHS-v1975';
  act({op:'enterRealm',destination:realm});
  const next=chicago('08:02:00','2026-09-09');
  assert.match(act({},next).thinking.text,/Pico/);
  assert.doesNotMatch(act({realm},next).thinking.text,/Pico/);
  const end=chicago('17:02:00','2026-09-09');
  const main=act({},end),other=act({realm},end);
  assert(main.log.some(e=>e.text==='My private suggestion'));
  assert(!JSON.stringify(main.replay).includes('My private suggestion'));
  assert(!JSON.stringify(other.replay).includes('Pico'));
});

test('remembered relief changes a later distraction without inventing a lunch companion',t=>{
  const start=chicago('07:40:00'),g=live(':memory:',start);
  t.after(()=>g.close());
  const key=enter(g,'Oak',start);
  g.act(key,{op:'soul',soul:{...defaults,chat:true}},start);
  function worry(date){
    g.act('',null,chicago('08:05:00',date));
    const thought=g.act(key,{},chicago('08:24:00',date)).state.me.thinking;
    g.act('',null,chicago('12:12:00',date));
    return thought;
  }
  const one=worry('2026-09-08'),two=worry('2026-09-09');
  assert.notEqual(one.text,two.text);
  assert.match(two.text,/lunch/i);
  assert.equal(two.feeling,'anticipation');
  const later=g.act(key,{},chicago('07:42:00','2026-09-24')).state.me.thinking;
  assert.doesNotMatch(later.text,/last school day/i);
});
