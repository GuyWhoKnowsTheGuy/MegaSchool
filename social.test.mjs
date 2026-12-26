// AGPL-3.0-only • Fictional local Auto-day population only.
import test from 'node:test';
import assert from 'node:assert/strict';
import {cohort} from './autoday.mjs';
import {initializeSocial} from './social.mjs';

const school={cast:Array.from({length:32},(_,i)=>({name:`NPC ${i}`,look:i%4}))};
const bounded=x=>x>=1 && x<=10 && Number.isInteger(x*10);

test('each student retains a private draw for every opposite-role subject, in both directions',()=>{
  const students=cohort(school).map(p=>p.social);
  assert(students.every(Boolean),'missing fictional social state');
  assert.equal(new Set(students.map(s=>s.key)).size,students.length);
  assert.deepEqual(new Set(students.map(s=>s.role)),new Set(['boy','girl']));
  let asymmetric=false;
  for(const a of students){
    assert(bounded(a.general));
    assert(Object.isFrozen(a) && Object.isFrozen(a.perceptions));
    for(const b of students){
      const value=a.perceptions[b.key];
      if(a.role===b.role)assert.equal(value,undefined);
      else{
        assert(bounded(value));
        if(value!==b.perceptions[a.key])asymmetric=true;
      }
    }
  }
  assert(asymmetric);
});

test('stable identities survive reordering, new classmates, art changes and a different stand-in profile',()=>{
  const states=people=>new Map(people.map(({social})=>[social.key,social]));
  const initial=states(cohort(school,null,42));
  assert.deepEqual([...initial.values()].slice(0,5).map(s=>s.role),['girl','boy','boy','boy','boy']);
  const cast=school.cast.toReversed().map(({name})=>({name,look:9}));
  const profile={name:cast[0].name,look:12,answers:{},soul:{chat:false}};
  assert.deepEqual(states(cohort({cast},profile,42)),initial);
  assert.notDeepEqual(states(cohort(school,null,43)),initial);
  const expanded=states(cohort({cast:[{name:'Extra'},...cast]},profile,42));
  for(const [key,before] of initial){
    const after=expanded.get(key);
    assert.equal(after.role,before.role);
    assert.equal(after.general,before.general);
    for(const subject of initial.keys())assert.equal(after.perceptions[subject],before.perceptions[subject]);
  }
});

test('both roles share a bell curve; observer variation follows the subject, not the observer',()=>{
  const mean=xs=>xs.reduce((sum,x)=>sum+x,0)/xs.length;
  function checkNormal(xs,center,sd){
    const z=xs.map(x=>(x-center)/sd);
    assert(Math.abs(mean(z))<0.06);
    assert(Math.abs(mean(z.map(x=>x*x))-1)<0.09);
    for(const [radius,fraction] of [[1,0.683],[2,0.954]]){
      // Half weight at the threshold compensates for rounding to tenths.
      const mass=mean(z.map(x=>Math.abs(Math.abs(x)-radius)<1e-8?0.5:Number(Math.abs(x)<radius)));
      assert(Math.abs(mass-fraction)<0.035);
    }
  }
  const general={boy:[],girl:[]},errors={boy:[],girl:[]};
  // Many small cohorts to exercise the rare upper tail for both roles.
  for(let seed=0;seed<1200;seed++){
    const people=[{},...school.cast.map(({name})=>({npc:true,name}))];
    initializeSocial(people,seed);
    const students=people.map(p=>p.social);
    for(const subject of students){
      assert(bounded(subject.general));
      general[subject.role].push(subject.general);
      for(const observer of students){
        if(subject.role===observer.role)continue;
        const value=observer.perceptions[subject.key];
        assert(bounded(value));
        // Measure away from the clipping boundaries.
        if(Math.abs(subject.general-5.5)<=0.5)errors[subject.role].push(value-subject.general);
      }
    }
  }
  for(const role of ['boy','girl']){
    checkNormal(general[role],5,1.5);
    checkNormal(errors[role],0,1.5);
    assert(general[role].includes(1) && general[role].includes(10));
  }
});

test('duplicate fictional identities cannot silently merge private perceptions',()=>{
  assert.throws(()=>cohort({cast:[{name:'Twin'},{name:'Twin'}]}),/duplicate/i);
});

test('synthetic report counts both directions and groups only rounded 1–4',async()=>{
  const {experiment}=await import('./social-distribution.mjs');
  const report=experiment(100);
  assert.equal(report.boys.n+report.girls.n,3200);
  assert.equal(report.boyToGirl.n,report.girlToBoy.n);
  const total=xs=>xs.reduce((a,b)=>a+b,0);
  for(const row of Object.values(report)){
    assert.equal(row.counts.length,10);
    assert.equal(total(row.counts),row.n);
    assert.equal(row.radioFace,total(row.counts.slice(0,4)));
    assert.equal(row.five,row.counts[4]);
  }
  for(const row of [report.boyToGirl,report.girlToBoy]){
    assert(row.residual.sd<row.interiorResidual.sd);
    assert(row.lowResidual.mean>0 && row.highResidual.mean<0);
  }
  assert.doesNotMatch(JSON.stringify(report),/npc:|perceptions|stand-in/);
});
