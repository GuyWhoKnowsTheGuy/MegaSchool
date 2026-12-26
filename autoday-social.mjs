// AGPL-3.0-only • Fictional lab. Only the actor's own experience informs a choice.
import {canSee} from './public/halls.js';
import {createHash} from 'node:crypto';

// Separate draws don't advance movement, task or conversational RNGs.
function roll(p,id,day,at,purpose){
  return createHash('sha256').update(JSON.stringify(['peer-v1',p.seed,p.id,id,day,at,purpose])).digest().readUInt32BE()/2**32;
}
const clamp=x=>Math.max(0,Math.min(1,x));
// Provisional proxies from the existing Soul answers, with neutral priors for an unanswered Soul.
export function traits(p){
  const votes=Object.values(p.answers);
  const weight=(...styles)=>(1+votes.filter(x=>styles.includes(x)).length)/(2+votes.length);
  return {confidence:weight('lead','bold','welcome'),uncertainty:weight('curious','bold','welcome'),
    sensitivity:weight('peace','care','drive'),loyalty:weight('loyal','care','peace')};
}
const interested=(p,q)=>!!(q.social && p.crushes?.[q.social.key]?.active);

// Called only for already eligible, nearby contacts. A declined invitation
// leaves the next move to its recipient and is never repeated this week.
export function approach(p,q,day,at,people){
  const last=p.memories.findLast(m=>m.peer===q.id);
  if((last?.invited || last?.personal && last.initiated) && !last.ok)return 'avoid';
  // Jealousy can make someone avoid a perceived rival, even on hearsay.
  // An invitation says nothing about whether the recipient wanted it.
  const rival=p.news?.some(n=>n.actor===q.id && day-n.day<=2 &&
    (n.kind==='saw'||n.believed) && interested(p,people[n.subject]));
  if(rival){
    const {sensitivity,loyalty}=traits(p);
    const jealousy=sensitivity*(p.friends[q.id]?1-loyalty:1);
    if(roll(p,q.id,day,at,'jealousy')<jealousy)return 'avoid';
  }
  if(!interested(p,q))return 'ordinary';
  const {confidence,uncertainty,sensitivity}=traits(p);
  if(p.news?.some(n=>n.kind==='confidence' && n.subject===q.id && day-n.day<=2)
    && roll(p,q.id,day,at,'give space')<traits(p).loyalty)return 'avoid';
  const setbacks=p.memories.filter(m=>m.day>=day-1 && !m.ok && m.initiated).length;
  const nerve=clamp(.25+confidence*.65+uncertainty*.35-sensitivity*(.18+.22*setbacks));
  const chance=roll(p,q.id,day,at,'approach');
  if(chance>nerve)return 'avoid';
  if(p.memories.some(m=>m.peer===q.id && m.invited))return 'ordinary';
  return chance<nerve*confidence?'invite':'join';
}

// Agreeing to spend time together isn't reciprocating a crush. Even close
// friends can have other plans. Never consult the initiator's inner state.
export function willing(p,id,day,at){
  const {uncertainty,loyalty}=traits(p);
  const rapport=Math.min(3,p.friends[id]??0)/3;
  const goal=p.soul.goal==='Connect'?.1:p.soul.goal==='Explore'?-.1:0;
  return roll(p,id,day,at,'answer')<.3+uncertainty*.2+rapport*(.15+loyalty*.2)+goal;
}

// A topic is only proposed after the ordinary planner has chosen a conversation.
export function topic(p,q,people,day,at){
  const {confidence,sensitivity,loyalty}=traits(p);
  const seen=p.news?.findLast(n=>n.kind==='saw' && day-n.day<=1 && n.actor!==q.id && n.subject!==q.id &&
    !p.shared?.some(m=>m.origin?.day===n.day && m.origin.at===n.at && m.actor===n.actor));
  if(seen && p.friends[q.id] && roll(p,q.id,day,at,'gossip')<confidence*(1-loyalty)){
    return {kind:'report',actor:seen.actor,subject:seen.subject,origin:{day:seen.day,at:seen.at}};
  }
  if(!(p.friends[q.id]>=2))return;
  const subjects=people.filter(r=>r!==q && interested(p,r) &&
    !p.shared?.some(n=>n.kind==='confidence' && n.subject===r.id));
  if(subjects.length && roll(p,q.id,day,at,'open up')<(sensitivity+loyalty)*(1-confidence)/2){
    const i=Math.floor(roll(p,q.id,day,at,'subject')*subjects.length);
    return {kind:'confidence',subject:subjects[i].id};
  }
}

// The friend learns only what was said, never the subject's response or feelings.
export function exchange(p,q,message,day,at){
  (p.shared??=[]).push({...message,to:q.id,day,at});
  const received={...message,source:p.id,day,at};
  if(message.kind==='report'){
    const trust=Math.min(.9,.25+.12*(q.friends[p.id]??0)+.2*traits(q).uncertainty);
    received.believed=roll(q,p.id,day,at,'believe')<trust;
  }
  (q.news??=[]).push(received);
}

// Sample at the end of the tick, after movement. Witnesses only hear the
// public question, not a future reply. Reports never propagate as sightings.
export function observe(people,p,q,day,at){
  for(const w of people){
    if(w===p||w===q||w.busy>at||w.room!==p.room)continue;
    if([p,q].every(r=>Math.abs(r.x-w.x)+Math.abs(r.y-w.y)<=2 && canSee(w,r.x,r.y))){
      (w.news??=[]).push({kind:'saw',day,at,actor:p.id,subject:q.id});
    }
  }
}
