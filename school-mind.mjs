// AGPL-3.0-only • Private, bounded school-day memory, never an action queue.
import {distracted,lunchConcern,releaseLunch} from './inner-voice.mjs';
import {clockLabel,timetable} from './broadcast.mjs';
import {experience} from './ps0-memory.mjs';
import {reflectionOn} from './relationships.mjs';

const scenes=new Set(['Conversation','ContributionRecorded','Bell','Attendance','Class','Ditch','Wave','Visit']);
function eligible(p,b){
  return b?.open && !b.practice && !p.inactive && !p.graduated && p.account?.acknowledged!==false;
}
// Append in observation order, including events within the same second. Keep
// Notebook churn (including Influence) independent of the private edit.
export function memory(p,b){
  if(!p.mind || p.mind.date<b.date){
    const last=p.mind;
    const consecutive=last?.next===b.date;
    p.mind={date:b.date,next:b.next,nerves:0,seen:{},replay:[],contact:last?.contact,concern:last?.concern,
      growth:last?.growth,memories:last?.memories,impressions:last?.impressions,ties:last?.ties,circles:last?.circles,reports:last?.reports,studyPlan:last?.studyPlan,
      tau:last?.tau,tauEntry:last?.tauEntry,tauDiscussed:last?.tauDiscussed,heart:last?.heart,declined:last?.declined,priorWorry:consecutive && last.seen.seat,pastLunch:consecutive?last.pastLunch:0};
  }
  return p.mind;
}
export function retainScene(p,event,peer){
  const b=p.schoolNow;
  if(scenes.has(event.type)||['Control','Thought'].includes(event.type))p.episode?.(p,event,peer);
  if(!eligible(p,b)||!scenes.has(event.type))return;
  const m=memory(p,b);
  if(p.districtStudent&&['Attendance','Class','Visit','Ditch','Bell'].includes(event.type))
    experience(m,event.t,null,event.type,p.room,false,null,event.actor==='AI'?'Auto':'Live',p.soul,b);
  if(m.date===b.date && m.replay.length<150)m.replay.push(event);
}
function think(p,b,m,key,feeling,text,title,peer){
  if(m.seen[key] || m.date!==b.date)return false;
  m.seen[key]=true;
  const event={type:'Inner',date:b.date,time:clockLabel(b.second),second:b.second,room:p.room,look:p.look,title,text,feeling};
  m.replay.push(event);
  p.episode?.(p,event,peer);
  return true;
}
export function schoolMind(p,b){
  if(!eligible(p,b))return false;
  const m=memory(p,b),plan=timetable(p.id),slot=plan.find(s=>s.start<=b.second&&b.second<s.end);
  if(!slot || m.date!==b.date)return false;
  const lunch=plan.find(s=>s.type==='lunch');
  const familiar=p.soul.social!=='Solo' && m.contact && p.friends[m.contact.id] && m.contact.name;
  if(slot.type==='arrival'){
    if(m.priorWorry)return think(p,b,m,'arrival','anticipation','I worried about a seat last school day. Can I take it easier today?','Another day, another lunch');
    return think(p,b,m,'arrival','anticipation',`I hope I get some time for ${p.soul.interest} today.`,`Time for ${p.soul.interest}?`);
  }
  if(m.lunch && b.second>=lunch.end)return think(p,b,m,'after','relief',releaseLunch(m),'Past the lunch bell');
  if(slot.room!==p.room || slot.type!=='class' || (p.wing??1)!==1)return false;
  if(slot.name==='Homeroom' && !m.seen.seat && !m.seen.focus){
    if(familiar)return think(p,b,m,'focus','anticipation',`I wonder if I’ll see ${familiar} at lunch. Should I say hi first?`,`Will I see ${familiar}?`);
    const worry=lunchConcern(p,m);
    if(worry)return think(p,b,m,'seat','anticipation',worry,'Who am I sitting with?');
    return think(p,b,m,'focus','anticipation',`What could I make a little better in ${p.soul.interest} today?`,`My plans for ${p.soul.interest}`);
  }
  if(slot.name!=='Homeroom' && b.second<lunch.start){
    if(familiar && m.seen.focus)return think(p,b,m,'class','anticipation',`I’m rehearsing what to say to ${familiar} instead of following ${slot.name}.`,`A hello for ${familiar}`);
    if(m.lunch)return think(p,b,m,'class',m.pastLunch?'anticipation':'anxiety',distracted(p,slot.name,m),'Lunch on my mind in class');
    if(slot.name!==p.soul.interest)return think(p,b,m,'class','anticipation',`I’m thinking about ${p.soul.interest} instead of ${slot.name}. What did I miss?`,`${p.soul.interest} on my mind`);
  }
  if(slot.type==='class' && b.second>=lunch.end && !m.seen.after)
    return think(p,b,m,'afternoon','anticipation',`I’m in ${slot.name}, but I’m already making plans for after school.`,'After the last bell');
  return false;
}
// A reaction is chosen at encounter time. Keep just its stable key and the
// name as heard then, not an avatar reference or a Replay per resident.
const reactions={
  distracted:n=>['anxiety',`I’m supposed to be paying attention, but I keep going over that first hello with ${n}. Did I sound awkward?`,'Still on my mind'],
  settled:n=>['relief',`That first hello with ${n} felt awkward. This time felt easier.`, 'Less worried now'],
  reassured:n=>['relief',`That first hello with ${n} felt awkward. Working together makes me less worried.`, 'Less worried now'],
  useful:n=>['pride',`I’m glad I could help ${n}.`,`Helping ${n}`],
  volunteered:n=>['joy',`Helping ${n} is just what I wanted to do today.`,`Helping ${n}`],
  trusted:n=>['relief',`Getting help from someone I know feels easier. Thanks, ${n}.`,`A familiar helping hand`],
  grateful:n=>['joy',`I didn’t expect ${n} to help me. That felt good.`,`A hand from ${n}`],
  space:n=>['anticipation',`I’m grateful for ${n}’s help. I think I can take it from here.`,`Back to it on my own`],
  quiet:n=>['anxiety',`I wasn’t ready to talk when ${n} said hi. Did I seem rude?`,`Caught off guard`],
  noticed:n=>['joy',`${n} said hi to me! I’m glad they noticed me.`,`A hello from ${n}`],
  welcome:n=>['relief',`I’m glad ${n} started the conversation this time.`,`A familiar voice`],
  nervous:n=>['anticipation',`I hope I didn’t sound awkward talking to ${n} for the first time.`,`Taking a chance`],
  meeting:n=>['joy',`I’m glad I got to talk to ${n}.`,`Meeting ${n}`],
  easier:n=>['relief',`It’s easier for me to talk to ${n} this time.`,`Another chat with ${n}`]
};
function reactionKey(soul,op,incoming,known){
  if(op==='help'){
    if(!incoming)return soul.goal==='Help'?'volunteered':'useful';
    return soul.social==='Solo'?'space':known?'trusted':'grateful';
  }
  if(incoming&&soul.social==='Solo')return 'quiet';
  if(known)return incoming?'welcome':'easier';
  if(soul.social==='Familiar faces')return 'nervous';
  return incoming?'noticed':'meeting';
}
// One unresolved first impression, keyed by identity, never by display name.
// Only another real encounter settles it. Time without contact lets it fade.
function activeConcern(m,step){
  if(m?.concern&&step-m.concern.step>=96)delete m.concern;
  return m?.concern;
}
function impression(m,soul,b,step,peer,name,op,incoming,known){
  if(activeConcern(m,step)?.peer===peer){
    delete m.concern;
    return op==='help'?'reassured':'settled';
  }
  const key=reactionKey(soul,op,incoming,known);
  if(!known&&!m.concern&&(key==='nervous'||key==='quiet')){
    m.concern={peer,name,step,date:b.date,second:b.second};
  }
  return key;
}
export function concernView(m){
  if(!m?.concern)return null;
  const {name,date,second}=m.concern;
  return {name,date,time:clockLabel(second),text:`Worried about an awkward first hello with ${name}`};
}
export function residentReaction(life,soul,b,step,room,peer,name,op,incoming){
  const key=impression(life,soul,b,step,peer,name,op,incoming,!!life.bonds[peer]);
  return [b.date,b.second,room,name,key];
}
// Called once per school turn, not on camera refreshes or every elapsed second.
export function revisit(m,b,step,room){
  const c=activeConcern(m,step);
  if(!c)return;
  if(!room||step-c.step<4||c.recalled===b.date)return;
  c.recalled=b.date;
  return [b.date,b.second,room,c.name,'distracted'];
}
export function avatarTurn(p,b,step){
  const thought=revisit(p.mind,b,step,p.room);
  if(thought)think(p,b,p.mind,'intrusion:'+p.mind.concern.peer,...reactions.distracted(p.mind.concern.name));
}
function currentThought(b,date,second,sameRoom){
  return b.open&&date===b.date&&b.second>=second&&b.second<second+18&&sameRoom;
}
export function residentView(last,b,room){
  if(!last)return null;
  const [date,second,where,name,key]=last;
  const [feeling,text,title]=last[5]?reflectionOn(last[5],name):reactions[key](name);
  return {date,second,time:clockLabel(second),feeling,text,title,
    current:currentThought(b,date,second,room===where)};
}
// Called only after the authoritative action succeeded. Never infer a reply
// from proximity, a social score, the school roster or an Influence note.
export function react(p,kind,q,step,nearby){
  const b=p.schoolNow;
  if(!eligible(p,b))return;
  const m=memory(p,b),name=q?.name;
  const response=(feeling,text,title)=>{
    if(think(p,b,m,kind,feeling,text,title,q))m.replay.at(-1).response=true;
  };
  if(kind==='received')return response('joy',`${name} waved at me! I’m glad they noticed me.`,`A wave from ${name}`);
  if(kind==='sent')return response('anticipation',`I hope ${name} saw my wave.`,`Waving to ${name}`);
  if(kind==='test')return response('relief','I’m glad I asked. Now I know it’s on the test.','What’s on the test?');
  const familiar=p.friends[q.id]>1;
  m.contact={id:q.id,name};
  const district=q.index!=null,prior=m.concern;
  const key=district?impression(m,p.soul,b,step,q.id,name,kind,kind==='hello',familiar):
    kind==='help'?'useful':familiar?'easier':'meeting';
  const shift=district&&p.districtStudent&&experience(m,step,q.id,kind==='hello'?'received-talk':kind,p.room,!familiar,key,
    kind==='hello'?undefined:p.mode==='AI'?'Auto':'Live',p.soul,b,nearby);
  if(shift){
    kind=`tie:${q.index}:${step}:${shift[0]}`;
    return response(...reflectionOn(shift,name));
  }
  if(kind==='talk' && m.lunch && timetable(p.id).some(s=>s.type==='lunch' && s.room===p.room && s.start<=b.second && b.second<s.end)){
    m.lunch=false;
    if(prior===m.concern)return response('relief',`I got to talk to ${name}. Lunch feels a little easier now.`,`Talking to ${name} at lunch`);
  }
  // Keep ordinary daily deduplication, but never hide a new or settled worry.
  if(prior!==m.concern&&m.seen[kind])kind+=`:${key}:${q.index}`;
  response(...reactions[key](name));
}
export function ownerView(me,m,b){
  if(!m || !b || b.practice)return;
  if(m.concern)me.concern=concernView(m);
  if(!b.open)me.replay=m.replay;
  const last=m.replay.findLast(e=>e.type==='Inner');
  if(last && currentThought(b,last.date,last.second,me.room===last.room))me.thinking=last;
}
