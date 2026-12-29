// AGPL-3.0-only • A short, reversible record of experience, not a personality type.
const goals={talk:'Connect',help:'Help',visit:'Explore'};
const descriptions={talk:'Started a conversation',help:'Offered help',visit:'Explored',
 'received-talk':'Someone started a conversation','received-help':'Received help'};
const cache=new WeakMap();
export function learn(m,b,action,first,reaction,mode){
 if(!b?.date||b.practice||b.legacyReplay||(!b.open&&!b.supper))return;
 if(action==='Visit')action='visit';
 if(!Object.hasOwn(descriptions,action))return;
 // One personal choice and one approach from others per active date. A
 // crowd, or clicking over and over, cannot stand in for multiple days.
 const days=m.growth??=[];
 if(days.at(-1)?.date!==b.date){
  days.push({date:b.date});if(days.length>5)days.shift();
 }
 const day=days.at(-1),slot=action.startsWith('received-')?'incoming':'choice';
 if(day[slot])return;
 const uneasy=reaction==='quiet'||reaction==='nervous'||reaction==='space';
 const op=uneasy?'visit':action.replace('received-','');
 const company=action==='visit'||b.supper?null:first?'new':'known';
 day[slot]={op,company,uneasy,action,mode,second:b.second};cache.delete(days);
}
// Count dates, not events. Only repeated evidence enters scoring. A tie
// means no leading aspiration; the configured goal always keeps its bonus.
export function influence(m){
 const days=m?.growth;if(!days||days.length<2)return;
 if(cache.has(days))return cache.get(days);
 const delta={talk:0,visit:0,help:0,known:0,new:0};
 let aspiration=null,lead=1,bonus=0;
 for(const k in delta){
  let count=0;
  for(const {choice,incoming} of days){
   const relevant=e=>e&&(e.op===k||e.company===k);
   if(relevant(choice)||relevant(incoming))count++;
  }
  if(count<2)continue;
  if(goals[k]){
   delta[k]=count-1;
   if(count>lead){lead=count;aspiration=goals[k]}
   else if(count===lead)aspiration=null;
  }else delta[k]=(count-1)*0.25;
 }
 // At most 4 activity + 1 company + 4 aspiration, below a chosen goal (10).
 if(aspiration)bonus=4;
 const effect={delta,aspiration,bonus,dates:days.map(d=>d.date)};
 cache.set(days,effect);return effect;
}
export function growthView(m,weights,soul){
 const current={...weights},effect=influence(m);
 if(effect)for(const k in current)current[k]+=effect.delta[k];
 const evidence=[];
 for(const {date,choice,incoming} of m?.growth??[])for(const e of [choice,incoming])if(e){
  const company=e.company==='known'?' · familiar face':e.company==='new'?' · new face':'';
  evidence.push({date,second:e.second,text:descriptions[e.action]+company+(e.mode?' · '+e.mode:'')+
   (e.uneasy?' · wanted space or felt uncertain':'')+' → '+goals[e.op]});
 }
 return {baseline:{...weights},current,goal:soul.goal,aspiration:effect?.aspiration??null,bonus:effect?.bonus??0,evidence};
}