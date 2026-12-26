// AGPL-3.0-only • Private state for the fictional Auto-day lab, never TV or accounts.
import {createHash} from 'node:crypto';

// Keep the v1 stream keys: only the scale of new draws changes.
function draw(seed,stream,...keys){
  // Independent keyed samples, not steps in an actor's mutable decision RNG.
  const bytes=createHash('sha256').update(JSON.stringify(['social-v1',seed,stream,...keys])).digest();
  const uniform=offset=>(bytes.readUInt32BE(offset)+0.5)/2**32;
  return [uniform(0),uniform(4)];
}
function normal(center,[u,v]){
  const z=Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);
  // Both latent SDs are 1.5; clipping pulls edge means inward.
  return Math.round(10*Math.max(1,Math.min(10,center+1.5*z)))/10;
}

export function initializeSocial(people,seed){
  // Current lab cast names are unique fictional identifiers. The stand-in
  // has a fixed identity regardless of which profile (if any) was copied.
  const students=people.map(p=>{
    const key=p.npc?`npc:${p.name}`:'stand-in';
    const role=draw(seed,'role',key)[0]<0.5?'boy':'girl';
    const general=normal(5,draw(seed,'general',key));
    return {key,role,general,perceptions:{}};
  });
  if(new Set(students.map(s=>s.key)).size!==students.length)throw Error('Duplicate fictional student identity');
  for(const [i,a] of students.entries()){
    for(const b of students){
      if(a.role!==b.role)a.perceptions[b.key]=normal(b.general,draw(seed,'perception',a.key,b.key));
    }
    lockSocial(people[i],a);
  }
}

// JSON retains all draws but not property descriptors. Re-lock on resume,
// without deriving anything from the actor's now-advanced decision seed.
export function lockSocial(actor,state=actor.social){
  Object.freeze(state.perceptions);
  Object.defineProperty(actor,'social',{
    value:Object.freeze(state),enumerable:true,writable:false,configurable:false
  });
}
