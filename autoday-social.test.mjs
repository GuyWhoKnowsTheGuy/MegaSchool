// AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import * as peers from './autoday-social.mjs';
function world(){
  return Array.from({length:4},(_,id)=>({id,npc:id!==0,seed:17,answers:{},social:{key:`s${id}`},
    friends:{},memories:[],crushes:{},soul:{chat:true},room:0,x:8+id,y:15}));
}
const trials=fn=>Array.from({length:200},(_,at)=>fn(at));
test('same opportunity can lead to different strategies without reading the recipient’s feelings',()=>{
  for(const [a,b] of [[0,1],[1,0],[1,2]]){
    const people=world(),p=people[a],q=people[b];
    p.crushes[q.social.key]={active:true};
    const strategies=()=>trials(at=>peers.approach(p,q,2,at));
    const choices=strategies();
    assert.deepEqual(new Set(choices),new Set(['invite','join','avoid']));
    q.crushes[p.social.key]={active:true};q.answers={a:'bold'};
    assert.deepEqual(strategies(),choices);
    p.answers={a:'bold',b:'lead'};const confident=strategies();
    p.answers={a:'care',b:'peace'};const cautious=strategies();
    const count=(xs,s)=>xs.filter(x=>x===s).length;
    assert(count(confident,'invite')>count(cautious,'invite'));
    p.memories.push({day:1,peer:3,ok:false,initiated:true});
    assert(count(strategies(),'avoid')>count(cautious,'avoid'));
    p.memories.push({day:1,peer:b,ok:false,invited:true});
    assert(strategies().every(x=>x==='avoid'));
    p.memories.push({day:2,peer:b,ok:true,initiated:false});
    assert(!strategies().includes('invite'));
  }
});

test('only a willing trusted friend learns a confidence; loyalty changes later choices',()=>{
  const people=world(),[p,q,target,other]=people;
  p.crushes.s2=q.crushes.s2={active:true};
  const choose=()=>trials(at=>peers.topic(p,q,people,2,at));
  assert(!choose().some(Boolean));
  p.friends[q.id]=2;
  const choices=choose();assert(choices.some(x=>!x));
  const confidence=choices.find(x=>x?.kind==='confidence');assert(confidence);
  assert.equal(confidence.subject,target.id);
  assert(!other.news && !q.news);
  q.answers={a:'loyal',b:'care'};
  const later=()=>trials(at=>peers.approach(q,target,3,at));
  const before=later();
  peers.exchange(p,q,confidence,2,60);
  assert.equal(q.news[0].source,p.id);assert.equal(q.news[0].kind,'confidence');
  assert(!other.news);assert.notDeepEqual(later(),before);
  assert(!choose().some(Boolean),'not repeated');
  q.friends[other.id]=4;
  delete q.crushes.s2;
  assert(!trials(at=>peers.topic(q,other,people,3,at)).some(Boolean),'never retell confidences');
});

test('a nearby witness can report an invitation, not a conclusion; belief shapes jealousy',()=>{
  const people=world(),[p,q,w,r]=people;
  r.room=1;
  peers.observe(people,p,q,2,100);
  assert(!r.news && !q.news && !p.news);
  assert.deepEqual(w.news,[{kind:'saw',day:2,at:100,actor:p.id,subject:q.id}]);
  w.friends[r.id]=3;
  const claim=trials(at=>peers.topic(w,r,people,3,at)).find(Boolean);
  assert.equal(claim.kind,'report');
  r.crushes.s1={active:true};r.friends[w.id]=3;
  const later=()=>trials(at=>peers.approach(r,p,4,at,people));
  assert(later().every(x=>x==='ordinary'));
  const listeners=trials(at=>{
    const listener=structuredClone(r);
    peers.exchange(structuredClone(w),listener,claim,3,at);
    return listener.news[0];
  });
  assert.deepEqual(new Set(listeners.map(n=>n.believed)),new Set([true,false]));
  for(const n of listeners){
    assert.equal(n.source,w.id);assert.equal(n.kind,'report');
    assert.equal(n.actor,p.id);assert.equal(n.subject,q.id);
    assert.deepEqual(n.origin,{day:2,at:100});
  }
  r.news=[listeners.find(n=>!n.believed)];assert(!later().includes('avoid'));
  r.news=[listeners.find(n=>n.believed)];assert(later().includes('avoid'));
  delete r.crushes.s1;assert(!later().includes('avoid'));
});

test('a trusted peer may still say no; an unanswered private request is not repeated',()=>{
  const [p,q]=world();q.friends[p.id]=8;
  const answer=()=>trials(at=>peers.willing(q,p.id,2,at));
  assert.deepEqual(new Set(answer()),new Set([false,true]));
  const before=answer();p.crushes.s1={active:true};assert.deepEqual(answer(),before);
  p.memories.push({peer:q.id,day:1,initiated:true,personal:true,ok:false});
  assert(trials(at=>peers.approach(p,q,2,at)).every(action=>action==='avoid'));
});
