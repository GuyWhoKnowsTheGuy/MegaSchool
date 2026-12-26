// AGPL-3.0-only • Synthetic fixtures, no account or artwork inputs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {reflectOnDay} from './crushes.mjs';

function world(){
  return [false,true,true,true].map((npc,id)=>({npc,id,memories:[],
    temper:{talk:1,help:1,known:1},
    social:{key:`s${id}`,perceptions:[{}, {s0:10,s2:10,s3:8},{s1:1},{s1:8}][id]}}));
}
function remember(p,peer,day,helpedMe=false,ok=true){
  p.memories.push({day,peer,ok,helpedMe});
}

test('attraction alone stays dormant; repeated contact builds, fades and can shift',()=>{
  const people=world(),p=people[1];
  const finish=day=>reflectOnDay(p,people,day);
  finish(1);
  assert.deepEqual(p.crushes,{});
  remember(p,2,2,true);finish(2);
  assert(!p.crushes.s2.active);
  remember(p,2,3);finish(3);
  assert(p.crushes.s2.active);
  const before=p.crushes.s2.warmth;
  remember(p,2,4);finish(4);
  assert(p.crushes.s2.warmth>before);
  const peak=p.crushes.s2.warmth;
  remember(p,2,5,false,false);finish(5);
  assert(p.crushes.s2.warmth<peak);
  remember(p,3,8,true);finish(8);
  remember(p,3,9,true);finish(9);
  assert(!p.crushes.s2?.active && p.crushes.s3.active);
  finish(40);
  assert.deepEqual(p.crushes,{});
});

test('one-sided and mutual feelings depend only on each participant’s own experience',()=>{
  const people=world(),[,p,q,r]=people;
  for(const day of [1,2]){
    remember(p,2,day);remember(q,1,day);
    remember(p,3,day,true);remember(r,1,day,true);
    for(const student of people)reflectOnDay(student,people,day);
  }
  assert(p.crushes.s2.active && !q.crushes.s1.active);
  assert(p.crushes.s3.active && r.crushes.s1.active);
  assert(!q.crushes.s3);
  const other=JSON.parse(JSON.stringify(people));
  other[2].crushes.s1.active=true;
  other[2].social.perceptions.s1=10;
  other[2].memories=[];
  other[2].temper={};
  for(const group of [people,other]){
    remember(group[1],2,3);reflectOnDay(group[1],group,3);
  }
  assert.deepEqual(other[1],p);
  assert(!q.crushes.s1.active);
});

for(const outgoing of [true,false]){
  test(`a one-sided crush can run ${outgoing?'from':'toward'} the player avatar`,()=>{
    const people=world(),[avatar,peer]=people;
    // Revoke action permissions before reflecting on already recorded contact.
    avatar.soul={walk:false,chat:false,help:false};
    avatar.social.perceptions.s1=outgoing?10:1;
    peer.social.perceptions.s0=outgoing?1:10;
    for(const day of [1,2]){
      remember(avatar,1,day);remember(peer,0,day);
      for(const p of people)reflectOnDay(p,people,day);
    }
    assert.deepEqual(avatar.soul,{walk:false,chat:false,help:false});
    assert.equal(avatar.crushes?.s1?.active,outgoing);
    assert.equal(peer.crushes?.s0?.active,!outgoing);
  });
}

test('same attraction, different Soul and remembered help can change the outcome',()=>{
  function result(talk,helped){
    const people=world(),p=people[1];
    p.temper={talk,help:3-talk,known:0};
    for(const day of [1,2]){
      remember(p,3,day,helped);reflectOnDay(p,people,day);
    }
    return p.crushes.s3.active;
  }
  assert(!result(0,false));
  assert(result(0,true));
  assert(result(3,false));
});
