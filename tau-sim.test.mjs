// AGPL-3.0-only • Local Eville comparison
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {labSchool} from './server.mjs';
import {playtest,cohort,simulate,viewDay,week as simulateWeek} from './autoday.mjs';
import {tauTrial} from './tau-sim.mjs';
import {canSee} from './public/halls.js';
const school=labSchool(),empty={joined:false,verified:false,daysAttended:0};
const week=playtest(school);

test('verification needs a peer act; Social needs a real meeting, not just an RSVP',()=>{
  const people=cohort(school),trial=tauTrial(people),confirmed=new Set(),attended=new Set();
  const rsvps=new Set();
  let civic=false,declined=false;
  for(let n=1;n<=5;n++){
    const day=simulate(people,school,n,trial);
    for(const e of day.encounters){
      const [a,b]=e.pair.map(id=>day.tracks[id].findLast(t=>t.at<=e.at));
      assert.equal(a.room,b.room);assert(canSee(a,b.x,b.y)&&canSee(b,a.x,a.y));
      assert(Math.abs(a.x-b.x)+Math.abs(a.y-b.y)<=2);
      if(e.lines.some(l=>l.text.includes('I tapped Verify'))){
        assert(e.lines[0].text.includes('verify me'));
        assert.notEqual(e.lines[0].id,e.lines[1].id);
        confirmed.add(e.lines[0].id);
      }
      if(e.lines[0].text.includes('sent an RSVP'))rsvps.add(`${n}:${e.pair[0]}`);
      if(e.lines.some(l=>l.text.includes('checked in'))){
        assert.equal(e.room,17);
        for(const id of e.pair)attended.add(`${n}:${id}`);
      }
      if(e.room===9&&e.lines.some(l=>l.text.includes('directions')))civic=true;
      if(e.lines.some(l=>l.text.includes('passing for now')))declined=true;
    }
    for(const p of people){
      const s=trial.status(p.id);
      assert.equal(s.verified,confirmed.has(p.id));
      assert.equal(s.daysAttended,[...attended].filter(key=>key.endsWith(`:${p.id}`)).length);
      assert(!s.daysAttended||s.joined);
    }
    for(const d of week.tauDays[n-1]){
      assert.deepEqual(d.tau,trial.status(d.id));
      const v=viewDay(day,d.id);
      assert.deepEqual(d.encounters,v.encounters);assert.deepEqual(d.cuts,v.cuts);
    }
  }
  assert(confirmed.size>0);assert(attended.size>0);assert(civic&&declined);
  assert([...rsvps].some(key=>!attended.has(key)));
  assert(people.some(p=>{const s=trial.status(p.id);return s.joined&&!s.verified&&!s.daysAttended}));
  assert(week.tauDays.flat().some(d=>d.tau.daysAttended));
  assert(week.tauDays.flat().some(d=>!d.tau.joined && d.encounters.some(e=>
    e.room===9 && e.lines[0].text.includes('directions') && edited(d,e))));
});
const talks=d=>d.encounters.filter(e=>e.lines.some(l=>/\bTau\b/.test(l.text)));
const edited=(d,e)=>d.cuts.some(c=>c.start<=e.at&&c.end>=e.end);

test('two isolated weeks: established culture reaches grade six without acting for the stand-in',()=>{
  // Keep the original packed-week hash as an executable pre-emotion control.
  const ordinary=simulateWeek(school,cohort(school),null,{inner:false});
  assert.deepEqual(week.days.flat().map(v=>v.encounters),ordinary.flat().map(v=>v.encounters));
  assert.equal(createHash('sha256').update(JSON.stringify(ordinary)).digest('hex'),'19e687e0c7b190231bb7b2e2400ce947700939b534b865a82c17ad8538ee4a99');
  assert.equal(week.tauDays?.length,5);
  for(const [i,channels] of week.tauDays.entries())for(const [j,d] of channels.entries()){
    const original=week.days[i][j];
    assert.deepEqual([d.id,d.name,d.number,d.plan,d.changes[0]],[original.id,original.name,i+1,original.plan,original.changes[0]]);
    assert(!original.tau && !talks(original).length);
    assert.deepEqual(Object.keys(d.tau).sort(),Object.keys(empty).sort());
    if(!d.id){assert.deepEqual(d.tau,empty);assert(talks(d).every(e=>e.lines.every(l=>l.id!==0)))}
  }
  assert(week.tauDays[0].some(d=>talks(d).some(e=>edited(d,e)&&e.lines.some(l=>/seventh|eighth/i.test(l.text)))));
  assert(week.tauDays.some(([me])=>talks(me).some(e=>edited(me,e))));
  assert(week.tauDays.flat().some(d=>d.tau.joined));
});

test('only a literal trial delegation can authorize an avatar; it cannot override ordinary permissions',()=>{
  const profile={name:'Copy',look:3,answers:{},soul:{chat:true,walk:true,help:false,goal:'Connect'},tauAuto:true,auth:'secret'};
  const before=structuredClone(profile);
  const copy=playtest(school,profile),delegated=playtest(school,profile,{tauAuto:true});
  assert.deepEqual(copy.days,delegated.days);
  for(const [me] of copy.tauDays){
    assert.deepEqual(me.tau,empty);
    assert(talks(me).every(e=>e.lines.every(l=>l.id!==0)));
  }
  assert(delegated.tauDays.some(([me])=>me.tau.joined&&talks(me).some(e=>e.lines.some(l=>l.id===0))));
  assert.deepEqual(profile,before);
  for(const w of [week,copy,delegated]){
    assert.doesNotMatch(JSON.stringify(w),/"(news|friends|answers|memories|social|crushes|soul|auth|rsvp|organizing|visit|seed|perceptions|sensitivity|rating|vote|gate|tauAuto)":/);
    for(const d of w.tauDays.flat()){
      for(const p of Object.values(d.roster))assert.deepEqual(Object.keys(p),['id','name','look']);
      for(const e of d.encounters)assert(e.pair.includes(d.id));
    }
  }
  for(const [flag,soul] of [['true',{}],[true,{chat:false}],[true,{social:'Solo'}],[true,{walk:false}],[true,{avoid:'Student commons'}]]){
    const people=cohort(school,{...profile,soul:{...profile.soul,...soul}}),trial=tauTrial(people,flag);
    const day=simulate(people,school,1,trial);
    if(flag!==true||soul.chat===false||soul.social==='Solo')assert.deepEqual(trial.status(0),empty);
    if(soul.chat===false||soul.social==='Solo')assert(!day.encounters.some(e=>e.pair.includes(0)));
    assert.equal(trial.status(0).daysAttended,0);
  }
});