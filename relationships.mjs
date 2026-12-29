// AGPL-3.0-only • One perspective only. Neither counts nor the other mind are inputs.
import {reputation} from './reports.mjs';
const changes={
 rivalry:['Rivalry','I just helped them. Now it feels like they’re trying to outdo me.','anxiety'],
 friction:['Friction','Another interruption when I wanted time to myself. I need space.','anxiety'],
 wary:['Distrust','Here we go again. I don’t trust them to give me room.','anxiety'],
 offered:['Making peace','I reached out to clear the air. I wonder how that went.','anticipation'],
 opening:['Making peace','That felt different. Maybe I could meet them halfway.','anticipation'],
 repaired:['Reconciled','We both made an effort. I’m ready for a fresh start.','relief'],
 friend:['Friend','They reached out before. Today I wanted to seek them out myself.'],
 loyal:['Friend','I wanted to support them after they made time for me.'],
 close:['Close friend','They came back to me after I offered support. I trust them.'],
 best:['Best friend','Another day, and they’re still the one I want to turn to first.']
};
export function reflectionOn(shift,name){
 const [title,why]=shift;
 return [shift[2]??'joy',`${name} · ${title}. ${why}`,title];
}
export function relationships(m,name){
 if(!m?.ties)return {};
 return {circles:m.circles?.map(({members,date})=>({members:members.map(name),date})),relationships:Object.entries(m.ties).map(([id,t])=>{
   const [tie,reason]=changes[t.key];return {peer:name(id),tie,reason,date:t.date};
 })};
}
function friend(m,id){
 const t=m.ties?.[id];return t&&!t.cause&&t.key!=='repaired';
}
function lastChoice(m){
 return m.memories.find(v=>v[1]!==null&&!v[8]&&(v[2]==='talk'||v[2]==='help'));
}
// A personal circle is a remembered choice to include two friends in the
// same gathering. It says nothing about their views of each other.
export function include(m,id,step,room,b,nearby){
 if(!nearby||!friend(m,id))return;
 const last=lastChoice(m);
 if(!last||last[3]!==room||step-last[0]>2)return;
 const other=last[1];
 if(other===id||!friend(m,other)||m.circles?.some(c=>c.members.includes(id)&&c.members.includes(other)))return;
 const companion=nearby(other);
 if(!companion)return;
 (m.circles??=[]).push({members:[other,id],date:b.date});
 return ['My circle',`I made time for them and ${companion.name} here. I like the three of us together.`];
}
export function connection(m,id,soul,op,step){
 const key=m?.ties?.[id]?.key;
 if(m?.ties&&soul.goal==='Connect'&&op==='talk'&&(!key||friend(m,id))){
   const last=lastChoice(m);
   if(last&&last[1]!==id&&step-last[0]<=2&&friend(m,last[1])){
     if(m.circles?.some(c=>c.members.includes(id)&&c.members.includes(last[1])))return {weight:10,reason:'including someone else from my circle'};
     if(m.memories.some(v=>v[1]===id&&v[2]==='received-talk'&&!v[8]&&step-v[0]<=2))return {weight:5,reason:'bringing another voice into the conversation'};
   }
 }
 if(!key||key==='repaired')return op==='talk'?reputation(m,id):undefined;
 if(key==='opening')return {weight:5,reason:'meeting them halfway'};
 if(key==='offered')return {avoid:true};
 if(['rivalry','wary','friction'].includes(key)){
   if(soul.conflict==='Step away'||op!=='talk')return {avoid:true};
   return {weight:key==='wary'?3:5,reason:'trying to clear the air'};
 }
 // A helper can notice a friend changing the subject after a favor. This
 // is a reaction to their chat, not knowledge of their wish to reconcile.
 if(op==='talk'&&soul.goal==='Help'&&soul.conflict!=='Step away'){
   const bid=m.memories.find(v=>v[1]===id&&v[0]<step&&v[2]==='received-talk'&&!v[8]);
   if(bid&&step-bid[0]<=2&&m.memories.some(v=>v[1]===id&&v[2]==='help'&&v[0]<bid[0]))
     return {weight:15,reason:'listening to my friend instead of offering more help'};
 }
 return {weight:key==='best'?9:key==='close'?6:3,reason:'making time for my '+changes[key][0].toLowerCase()};
}
export function relate(m,id,step,action,soul,b){
 if(!(b?.open||b?.supper)||!soul)return;
 const t=m.ties?.[id],incoming=action.startsWith('received-');
 function change(key,cause){
   if(cause&&m.circles)m.circles=m.circles.filter(c=>!c.members.includes(id));
   (m.ties??={})[id]={key,step,date:b.date,cause};
   return changes[key];
 }
 // Only remembered, local events can grate. A reciprocal favor can feel
 // competitive to someone intent on being the helper, not to both by fiat.
 const prior=m.memories.find(v=>v[1]===id);
 const rivalry=action==='received-help'&&soul.goal==='Help'&&soul.social==='New faces'&&
   prior?.[2]==='help'&&!prior[8]&&step-prior[0]<=1;
 const interrupted=action==='received-talk'&&soul.social==='Solo'&&prior?.[2]==='received-talk'&&
   step-prior[0]<=2&&m.memories.some(v=>v!==prior&&v[1]===id&&v[2]==='received-talk'&&!v[8]);
 if(t?.cause){
   if(t.step>=step)return;
   if(incoming&&action===t.cause&&!(t.key==='offered'&&action==='received-talk'&&soul.social!=='Solo')){
     if(t.key!=='wary')return change('wary',t.cause);
   }else if(incoming&&t.key==='offered'||!incoming&&t.key==='opening')return change('repaired');
   else if(incoming&&t.key!=='opening')return change('opening',t.cause);
   else if(!incoming&&t.key!=='offered')return change('offered',t.cause);
   return;
 }
 if(rivalry||interrupted)return change(rivalry?'rivalry':'friction',action);
 if(t&&t.key!=='repaired'){
   if(t.step>=step)return;
   if(t.key==='friend'&&!incoming&&(action==='help'||m.memories.some(v=>v[1]===id&&v[2]==='received-help')))return change('loyal');
   if(t.key==='loyal'&&incoming)return change('close');
   if(t.key==='close'&&!incoming&&b.date>t.date&&!Object.values(m.ties).some(v=>v.key==='best'))return change('best');
   return;
 }
 if(incoming||soul.social==='Solo'||!(m.impressions?.[id]>0))return;
 const welcomed=m.memories.find(v=>v[1]===id&&v[2].startsWith('received-')&&!v[8]);
 if(welcomed&&(soul.goal==='Connect'||soul.social==='Familiar faces'||welcomed[2]==='received-help'||action==='help'))return change('friend');
}
