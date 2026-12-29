// AGPL-3.0-only • Subjective, branch-local state. No dependency on Replay.
import {relate,relationships,include} from './relationships.mjs';
import {reports} from './reports.mjs';
import {learn} from './ps0-growth.mjs';
// Turns are school time (48/day). Preserve the four legacy tuple positions;
// never infer a first meeting, emotion or control mode from old counts.
function span(action,first){
  if(action.endsWith('help'))return 60;
  if(first)return 36;
  return action.endsWith('talk')?14:6;
}
export function fade(m,step){
  if(!m?.memories)return;
  let n=0;
  for(const item of m.memories){
    const age=step-item[0],life=item[4]??span(item[2]);
    if(age>=life)continue;
    if(age*2>=life)item[3]=null; // Lose the setting first. Never fill it back in.
    m.memories[n++]=item;
  }
  m.memories.length=n;
}
// A social lens can blend a newer chat into an older, indistinct favor.
// Keep the direction and identity. A fresh favor prompts doubt, not a lookup.
function reconsider(memories,prior,peer,action,soul){
  if(action.endsWith('help')){
    for(const item of memories){
      if(item[1]===peer&&item[8]==='blended'){
        item[2]='encounter';item[8]='unsure';
      }
    }
  }else if(prior?.[3]===null&&action.endsWith('talk')&&prior[2].endsWith('help')&&
    (soul?.social==='Familiar faces'||soul?.goal==='Connect')){
    prior[2]=prior[2].replace('help','talk');prior[8]='blended';
  }
}
export function rememberedChats(m,peer){
  return m?.memories?.some(item=>item[1]===peer&&item[8]==='blended')&&
    m.memories.some(item=>item[1]===peer&&!item[8]&&item[2].endsWith('talk'));
}
export function experience(m,step,peer,action,room,first=false,reaction,mode,soul,b,nearby){
  learn(m,b,action,first,reaction,mode);
  const memories=m.memories??=[];
  // Rehearse the latest related trace, not the entire relationship. The
  // original turn never moves and even a reinforced trace eventually goes.
  const prior=memories.find(v=>v[1]===peer&&(peer!==null||v[2]===action&&v[3]===room));
  if(prior&&!prior[8]){ // A blended trace already received its rehearsal.
    const duration=span(prior[2],prior[5]);
    prior[4]=Math.min(duration+24,(prior[4]??duration)+Math.ceil(duration/2));
  }
  if(peer!==null)reconsider(memories,prior,peer,action,soul);
  const item=[step,peer,action,room,span(action,first),first];
  if(mode)item.push(mode);
  // Inspector-only civil second, negative for incoming so two students
  // helping each other in the same turn still match their own episode.
  if(action.endsWith('help')&&b?.open&&Number.isInteger(b.day))item[7]=(action==='help'?1:-1)*(b.day*86400+b.second);
  let shift=peer!==null&&relate(m,peer,step,action,soul,b);
  if(b?.open&&(action==='talk'||action==='help')){
    const circle=include(m,peer,step,room,b,nearby);
    if(circle)shift=shift?[circle[0],`${shift[0]}: ${shift[1]} ${circle[1]}`]:circle;
  }
  memories.unshift(item);
  if(peer===null)return;
  const impressions=m.impressions??={};
  const change=['quiet','nervous'].includes(reaction)?-1:action.endsWith('help')?3:1;
  impressions[peer]=Math.max(-3,Math.min(6,(impressions[peer]??0)+change));
  const tie=m.ties?.[peer];
  if(tie?.cause)impressions[peer]=tie.key==='wary'?-3:-1;
  if(shift&&tie?.key==='repaired')impressions[peer]=0;
  if(!impressions[peer])delete impressions[peer];
  return shift;
}
// The feeling remains even without a specific episode to point to.
export function residualTrust(m,peer){
  return m?.impressions?.[peer]>=3&&!m.memories.some(item=>item[1]===peer);
}
export function recollection(m,name){
  return {
    ...relationships(m,name),
    ...(m?.heart?{heart:{...m.heart.event,status:
      (m.heart.stage===1?'Curious about ':m.heart.stage===2?'A crush on ':'A stronger crush on ')+m.heart.name}}:{}),
    ...(m?.reports?.length?{reports:reports(m)}:{}),
    memories:(m?.memories??[]).map(([,peer,action,room,,first,mode,,belief])=>({
      peer:peer===null?null:name(peer),action,room,first:!!first&&!belief,mode:mode??undefined,belief
    })),
    impressions:Object.entries(m?.impressions??{}).map(([peer,value])=>({
      peer:name(peer),feeling:value<0?'Wariness':value>=3?'Trust':'Warmth'
    }))
  };
}
