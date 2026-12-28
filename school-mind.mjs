// AGPL-3.0-only • Private, bounded school-day memory, never an action queue.
import {distracted,lunchConcern,releaseLunch} from './inner-voice.mjs';
import {clockLabel,timetable} from './broadcast.mjs';

const scenes=new Set(['Conversation','ContributionRecorded','Bell','Attendance','Class','Ditch','Wave','Visit']);
function eligible(p,b){
  return b?.open && !b.practice && !p.inactive && !p.graduated && p.account?.acknowledged!==false;
}
// Append in observation order, including events within the same second. Keep
// Notebook churn (including Influence) independent of the private edit.
function memory(p,b){
  if(!p.mind || p.mind.date<b.date){
    const last=p.mind;
    const consecutive=last?.next===b.date;
    p.mind={date:b.date,next:b.next,nerves:0,seen:{},replay:[],contact:last?.contact,
      priorWorry:consecutive && last.seen.seat,pastLunch:consecutive?last.pastLunch:0};
  }
  return p.mind;
}
export function retainScene(p,event){
  const b=p.schoolNow;
  if(!eligible(p,b)||!scenes.has(event.type))return;
  const m=memory(p,b);
  if(m.date===b.date && m.replay.length<150)m.replay.push(event);
}
function think(p,b,m,key,feeling,text,title){
  if(m.seen[key] || m.date!==b.date)return false;
  m.seen[key]=true;
  const event={type:'Inner',date:b.date,time:clockLabel(b.second),second:b.second,room:p.room,look:p.look,title,text,feeling};
  m.replay.push(event);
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
// Called only after the authoritative action succeeded. Never infer a reply
// from proximity, a social score, the school roster or an Influence note.
export function react(p,kind,q){
  const b=p.schoolNow;
  if(!eligible(p,b))return;
  const m=memory(p,b),name=q?.name;
  const response=(feeling,text,title)=>{
    if(think(p,b,m,kind,feeling,text,title))m.replay.at(-1).response=true;
  };
  if(kind==='received')return response('joy',`${name} waved at me! I’m glad they noticed me.`,`A wave from ${name}`);
  if(kind==='sent')return response('anticipation',`I hope ${name} saw my wave.`,`Waving to ${name}`);
  if(kind==='test')return response('relief','I’m glad I asked. Now I know it’s on the test.','What’s on the test?');
  const familiar=p.friends[q.id]>1;
  m.contact={id:q.id,name};
  if(kind==='help')return response('pride',`I’m glad I could help ${name}.`,`Helping ${name}`);
  if(m.lunch && timetable(p.id).some(s=>s.type==='lunch' && s.room===p.room && s.start<=b.second && b.second<s.end)){
    m.lunch=false;
    return response('relief',`I got to talk to ${name}. Lunch feels a little easier now.`,`Talking to ${name} at lunch`);
  }
  if(familiar)return response('relief',`It’s easier for me to talk to ${name} this time.`,`Another chat with ${name}`);
  response('joy',`I’m glad I got to talk to ${name}.`,`Meeting ${name}`);
}
export function ownerView(me,m,b){
  if(!m || !b || b.practice)return;
  if(!b.open)me.replay=m.replay;
  const last=m.replay.findLast(e=>e.type==='Inner');
  if(last && b.open && b.date===last.date && b.second>=last.second && b.second<last.second+18 && me.room===last.room)me.thinking=last;
}
