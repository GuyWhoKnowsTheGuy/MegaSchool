// AGPL-3.0-only • Only the inspector resolves the private archive citation.
const person=p=>({index:p.index??'avatar',id:p.index==null?undefined:p.id,name:p.name});
const mind=(p,lives)=>p.index==null?p.mind:lives[p.index];
const local=(p,q)=>p.index==null?q.id:q.index??'avatar';
const claim=r=>`${r.helper.name} helped ${r.peer.name}`;
const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const topics=['Music','Art','Food','Civics','Science'];
function keep(m,r){
 const list=m.reports??=[];
 list.unshift(r);if(list.length>6)list.pop();
}
export function notice(lives,peers,p,q,step,b,adjacent,archive){
 if(!b?.open)return;
 for(const w of peers){
  if(w.index===p.index||w.index===q.index||w.teacher||!adjacent(w,p)||!adjacent(w,q))continue;
  const m=mind(w,lives);
  if(!m||m.reports?.some(r=>!r.source&&r.step===step))continue;
  // At the edge of earshot, attribute the offer to the nearer voice.
  const glimpse=distance(w,p)===2&&distance(w,q)<2;
  const r={step,date:b.date,room:p.room,helper:person(glimpse?q:p),peer:person(glimpse?p:q),strength:glimpse?1:4};
  // Recovery may suppress duplicate episode writes. Keep the same citation.
  if(Number.isInteger(b.second))r.citation=[(p.index??-1)+1,b.second];
  keep(m,r);archive?.account(w,'Witnessed',(glimpse?'I caught part of it. I think ':'I saw that ')+claim(r)+'.');
 }
}
function confidence(m,id){
 if(m.ties?.[id]?.cause||m.reports?.some(r=>r.from===id&&r.doubted))return 0;
 return m.impressions?.[id]>=3?3:1;
}
function receive(m,r,q,archive){
 // Compare accounts of this pair at this time, never the recorded action.
 const opposed=m.reports?.filter(v=>!v.doubted&&v.step===r.step&&v.helper.index===r.peer.index&&v.peer.index===r.helper.index)??[];
 if(opposed.length){
  if(opposed.some(v=>v.strength>=r.strength))r.doubted=true;
  else for(const v of opposed)v.doubted=true;
  archive?.account(q,'Conflicting reports',`I’m less sure about ${claim(r.doubted?r:opposed[0])}. The accounts disagree.`);
 }
 keep(m,r);
}
function available(m,q,step){
 const listener=q.index??'avatar';
 if(m?.reports?.some(r=>r.spoke===step))return;
 return m?.reports?.find(v=>!v.source&&!v.telling&&!v.doubted&&v.step<step&&step-v.step<48&&v.helper.index!==listener&&v.peer.index!==listener);
}
export function offer(p,q,step){
 const r=available(p.mind,q,step);
 if(r)return {step:r.step,claim:claim(r)};
}
export function tell(lives,p,q,step,archive,soul,live=false){
 const m=mind(p,lives),listener=mind(q,lives);
 if(!listener||!m?.reports)return;
 const id=local(p,q);
 const r=available(m,q,step);
 if(!r)return;
 const trust=confidence(m,id),interested=soul.interest===topics[r.room];
 if(!live&&(!trust||trust<3&&(soul.social==='Familiar faces'||(!interested&&soul.goal!=='Connect')))){
  r.telling='Kept quiet';archive?.account(p,r.telling,`I didn’t tell ${q.name} about ${r.helper.name}.`,q);return;
 }
 const tie=m.ties?.[local(p,r.helper)],beneficiary=m.ties?.[local(p,r.peer)];
 const rival=soul.goal==='Help'&&tie?.key==='rivalry';
 const favor=soul.goal==='Connect'&&soul.social==='New faces'&&!tie&&beneficiary?.key==='friend'&&trust===1;
 const twist=!live&&(rival||favor);
 r.spoke=step;
 r.telling=!twist?'Sincere':rival?'Denied a rival credit':'Tried to win favor';
 const from=local(q,p),strength=confidence(listener,from);
 const heard={step:r.step,date:r.date,citation:r.citation,helper:twist?r.peer:r.helper,peer:twist?r.helper:r.peer,source:p.name,from,strength};
 const reason=!twist?'That’s how I remember it.':rival?'I wanted to outshine my rival.':'I switched the names to win my friend’s favor.';
 archive?.account(p,'Shared a report',`I told ${q.name}: ${claim(heard)}. ${reason}`,q);
 archive?.account(q,'Heard a report',`${p.name} said: ${claim(heard)}.`,p);
 receive(listener,heard,q,archive);
 return claim(heard);
}
export function reports(m){
 return m?.reports?.map(r=>({claim:claim(r),source:r.source,date:r.date,telling:r.telling,
  standing:r.doubted?'Doubted':r.strength>=3?'Credible':r.strength?'Tentative':'Skeptical',
  trust:r.source?(r.doubted?'Less confident':r.strength===3?'Trusted source':r.strength?'Unproven source':'Distrusted source'):undefined}));
}
export function reputation(m,id){
 const r=m?.reports?.find(r=>!r.doubted&&r.strength&&(r.helper.index===id||r.helper.id===id));
 if(r)return {weight:r.strength>=3?3:1,reason:'a reputation for helping'};
}
