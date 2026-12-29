// AGPL-3.0-only • Simulated only. Both actors, their positions and time come from the district.
import {community,band,record,authorizedTau} from './ps0-tau.mjs';
const id=p=>p.pose.index==null?'avatar':p.pose.id;
const entry=p=>p?.mind?.tauEntry;
const active=p=>p&&Number.isInteger(p.grade)&&p.grade>=6&&p.grade<=12&&!p.pose.graduated&&!p.pose.inactive&&
 !p.avatar?.graduated&&!p.avatar?.inactive;
const member=(p,key)=>active(p)&&community(p.grade)===key&&entry(p)?.status==='Verified'&&entry(p).community===key;
const facts=p=>JSON.stringify([id(p),entry(p).identity.alias,entry(p).identity.band,entry(p).identity.sex]);
// The same mind crosses the boundary. Historical decisions, consent settings
// and fictional identity belong to the person, never to a locker or a gate.
export function newSchoolYear(world,previous,next,lives){
 const book=world.tauBook;if(!book)return;
 book.founders={};delete book.reply;
 const avatar=world.players[0];
 function update(mind,grade,graduated){
  const e=mind?.tauEntry;if(!e)return;
  delete e.qr;delete e.lastAsk;
  if(graduated){e.status='Graduated';delete e.confirmations;delete e.community;return}
  if(grade<=9){
   delete e.confirmations;delete e.standing;
   if(['Pending','Verified'].includes(e.status))e.status='Pending';
   if(e.identity)e.identity.band=band(grade);
   e.community=community(grade);
  }else if(e.confirmations){
   e.confirmations=e.confirmations.filter(c=>c.id==='avatar'?!avatar.graduated:next.high.byId.has(c.id));
  }
 }
 if(!avatar.graduated||avatar.mind?.tauEntry?.status!=='Graduated')update(avatar.mind,avatar.grade,avatar.graduated);
 for(const q of previous.actors)if(!q.graduated){
  const actor=next.actors[q.index];update(lives[q.index],actor.grade,actor.graduated);
 }
}
function confirmations(ctx,p){
 const e=entry(p),valid=new Set();
 for(const c of e.confirmations??[])if(c.id!==id(p)&&c.facts===facts(p)&&member(ctx.find(c.id),e.community))valid.add(c.id);
 return valid;
}
export function progress(ctx,p){
 const e=entry(p);if(!['Pending','Verified'].includes(e?.status))return;
 return {direct:p.grade>=9?4:ctx.book.founders[e.community]?.length??0,peers:confirmations(ctx,p).size};
}
function route(ctx,p,q){
 const e=entry(p);
 if(!active(p)||!active(q)||id(p)===id(q)||e?.status!=='Pending'||e.community!==community(p.grade)||
   e.identity?.band!==band(p.grade)||!ctx.near(p,q))return;
 const founders=ctx.book.founders[e.community]??[];
 if(founders.includes(id(p)))return;
 if(p.grade<9&&founders.length<4)return member(q,community(p.grade+1))?'direct':undefined;
 if(member(q,e.community)&&!confirmations(ctx,p).has(id(q)))return 'peer';
}
function current(ctx,b,p,q){
 const qr=entry(p)?.qr;
 if(!qr||qr.to!==id(q)||qr.date!==b.date||b.second<qr.second||b.second-qr.second>=300||
    qr.route!==route(ctx,p,q)||qr.facts!==facts(p)||qr.room!==p.pose.room||qr.wing!==p.pose.wing||qr.section!==p.pose.section)return;
 return qr;
}
// Synchronous check and commit. Showing and scanning never touch the founder ledger.
export function verify(ctx,b,p,q,a,reason='Live'){
 if(ctx.scenario!=='Tau'||b.practice||!p||!q)return false;
 const e=entry(p),{action}=a;
 const note=(actor,text)=>record(actor,b,ctx.archive,action,text,reason,actor===p?q:p);
 if(action==='show'){
  const path=route(ctx,p,q);if(!path)return false;
  const {room,wing,section}=p.pose;
  e.qr={code:`ps0:check/${++ctx.book.sequence}`,to:id(q),date:b.date,second:b.second,room,wing,section,route:path,facts:facts(p)};
  note(p,'I showed my five-minute verification QR.');return true;
 }
 const qr=current(ctx,b,p,q);if(!qr||qr.code!==a.code)return false;
 if(action==='scan'&&!qr.scanned){qr.scanned=true;note(q,'I scanned a verification QR. I haven’t confirmed anything.');return true}
 if(!qr.scanned)return false;
 if(action==='refuse'||action==='wait'){
  note(q,action==='refuse'?'I declined to verify.':'I need more time to decide.');
  delete e.qr;return true;
 }
 if(action!=='attest'||a.alias!==true||a.band!==true||a.sex!==true)return false;
 if(qr.route==='direct')(ctx.book.founders[e.community]??=[]).push(id(p));
 else (e.confirmations??=[]).push({id:id(q),facts:qr.facts,date:b.date,second:b.second});
 delete e.qr;
 note(q,'I confirmed the fictional alias, grade community and biological sex in person.');
 if(qr.route==='direct'||confirmations(ctx,p).size>=3){
  e.status='Verified';record(p,b,ctx.archive,'verified',`I’m verified in ${band(p.grade)}.`,qr.route,q);
 }else record(p,b,ctx.archive,'confirmation','A peer confirmed my character in person.',qr.route,q);
 return true;
}

const independent=p=>id(p)!=='avatar'||authorizedTau(p.avatar);
function familiarity(p,q){
 if(p.pose.room==='kitchen')return 8;
 return (id(p)==='avatar'?p.avatar.friends?.[id(q)]:p.mind.bonds?.[q.pose.index??'avatar'])??0;
}
function respond(ctx,b,p,q){
 if(!independent(q)||!current(ctx,b,p,q))return;
 const {code}=entry(p).qr,n=familiarity(q,p),{conflict,social,goal}=q.soul;
 if(!verify(ctx,b,p,q,{action:'scan',code},'I want to check before deciding.'))return;
 const refuse=social==='Solo'||!n&&conflict==='Step away';
 const unsure=n<(conflict==='Step away'?5:goal==='Connect'||goal==='Help'?1:3);
 const action=refuse?'refuse':unsure?'wait':'attest';
 const reason=refuse?'I’m not comfortable vouching.':unsure?'I don’t know them well enough yet.':
  p.pose.room==='kitchen'?'I know my sibling.':'I recognize them from our encounters.';
 verify(ctx,b,p,q,{action,code,alias:true,band:true,sex:true},reason);
}
// Called on a school encounter or supper turn, never an inspection or poll.
export function approach(ctx,b,p,others){
 const e=entry(p);
 if(e?.status!=='Pending'||!independent(p)||p.soul.social==='Solo'||e.lastAsk===b.date)return;
 const q=others.filter(q=>route(ctx,p,q)&&(familiarity(p,q)||p.soul.social==='New faces'))
  .sort((a,c)=>familiarity(p,c)-familiarity(p,a))[0];
 if(!q||!verify(ctx,b,p,q,{action:'show'},familiarity(p,q)?'I know them.':'I’m willing to ask someone new.'))return;
 e.lastAsk=b.date;respond(ctx,b,p,q);
}

export function phone(ctx,b,p,others,a){
 const e=entry(p),view={nearby:[],requests:[]};
 if(a){
  const q=others.find(q=>id(q)===a.id);
  if(!q)return false;
  if(a.action==='show'){
   if(!verify(ctx,b,p,q,a))return false;
   ctx.book.reply={date:b.date,second:b.second+15,code:e.qr.code};return true;
  }
  return verify(ctx,b,q,p,a);
 }
 for(const q of others){
  const peer={id:id(q),name:q.pose.name};
  if(route(ctx,p,q))view.nearby.push(peer);
  const out=current(ctx,b,p,q),qr=current(ctx,b,q,p);
  if(out)view.shown={...peer,code:out.code,left:out.second+300-b.second};
  if(qr)view.requests.push({...peer,code:qr.code,left:qr.second+300-b.second,...(qr.scanned?{identity:{...entry(q).identity}}:{})});
 }
 return view;
}
export function reply(ctx,b,p,others){
 const due=ctx.book.reply;if(!due||due.date===b.date&&due.second>b.second)return;
 delete ctx.book.reply;
 if(due.date!==b.date||due.second!==b.second||entry(p)?.qr?.code!==due.code)return;
 const q=others.find(q=>id(q)===entry(p).qr.to);if(q)respond(ctx,b,p,q);
}
