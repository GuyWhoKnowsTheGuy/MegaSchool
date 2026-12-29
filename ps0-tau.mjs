// AGPL-3.0-only • Fictional district only. Starting experience isn't a new enrollment.
export const community=grade=>grade>=9?'ps0-high':`ps0-g${grade}`;
export const band=grade=>grade>=9?'P.S. 0 · Grades 9–12':`P.S. 0 · Grade ${grade}`;
// Each promotion increases grade and elapsed years together. Later intakes
// and the avatar can never become part of the experienced opening cohort.
const experienced=(grade,years=0)=>grade>6+years;
export function tauView(line,grade,mind,own=false){
  if(line.scenario!=='Tau'||!(grade>=6&&grade<=12))return;
  const history=structuredClone(mind?.tau??[]),inbox=history.filter(e=>e.link);
  for(const e of history)if(e.source==='avatar')e.name='District avatar';
  const start=experienced(grade,line.world?.years)?'Experienced · standing reset':inbox.length?'Invited':history.length?'Heard':'Unaware';
  const {status,auto=false,opened,link,decisions,identity}=mind?.tauEntry??{};
  const verified=status==='Verified'&&mind.tauEntry.community===community(grade);
  return {status:verified&&grade>=9?'Verified · P.S. 0 High':status??start,auto,verified,history,inbox,opened,link,
    community:community(grade),decisions:structuredClone(decisions),joined:status==='Pending'||verified,
    ...(own&&identity?{identity:{...identity}}:{}),
    ...(status==='Informed'?{disclosure}:{})};
}

const disclosure='Tau helps students find project partners and keep track of contributions. Joining is optional. Your fictional alias, grade community and fictional biological sex are shown to an eligible verifier when they scan your verification QR. Your decisions are recorded in this district and visible in God Mode. No real account or personal details. Your grade community may not have formed yet. Joining gives no standing, vote, organizing rights, RSVP or attendance.';
const steps={
  Invited:['open','defer','decline'],Opened:['read','defer','decline'],Informed:['accept','defer','decline'],
  Accepted:['confirm','defer','decline'],Deferred:['reconsider','decline'],Declined:['reconsider']
};
const outcomes={open:['Opened','I opened Tau to take a look.'],read:['Informed',disclosure],
  accept:['Accepted','I accept the terms. I still need to check my character’s identity.'],
  confirm:['Pending','I joined Tau. I’m still waiting for verification.'],
  defer:['Deferred','I want more time to think.'],decline:['Declined','I’m saying no to Tau.'],
  reconsider:['Opened','I want to look again before deciding.']};
function addressed(p,link,years){
  if(!(p.grade>=6&&p.grade<=12))return false;
  if(link===undefined)return experienced(p.grade,years)||!!p.mind?.tauEntry?.status;
  const id=p.pose.index==null?'avatar':p.pose.id;
  return typeof link==='string'&&p.mind?.tau?.some(e=>e.link===link&&link===`ps0:tau/${e.source}/${id}/${e.date}/${e.second}`);
}
export function record(p,b,archive,action,text,reason,peer){
  const {date,second}=b;
  (p.mind.tauEntry.decisions??=[]).push({date,second,action,text,reason});
  archive?.tau(p.pose,'Inner',text,reason,`Tau · ${action}`,null,peer?.pose);
}
export function setTauAuto(p,b,archive,enabled){
  (p.mind.tauEntry??={}).auto=enabled;
  record(p,b,archive,'auto',enabled?'I allowed independent Tau choices during Auto.':'I turned off Tau Auto.','Live setting');
}
export function authorizedTau(p){
  return p.mode==='AI'&&!p.observing&&!p.inactive&&!p.graduated&&!p.routine?.destination&&p.mind?.tauEntry?.auto===true;
}
export function enterTau(p,b,ctx,{action,link},reason='Live'){
  const entry=p.mind?.tauEntry??{};
  if(!steps[entry.status??'Invited']?.includes(action)||entry.link&&entry.link!==link||!addressed(p,link,ctx.years))return false;
  const [status,text]=outcomes[action];
  p.mind.tauEntry=entry;entry.status=status;entry.link=link;
  if(action==='open'||action==='reconsider')entry.opened=true;
  if(action==='accept'){
    // Independent fictional cast draw, never a deduction from a name, look or account.
    const n=(p.pose.index??-1)+1;
    const draw=Math.imul(ctx.castSeed^Math.imul(n,2654435761),2246822519)>>>0;
    entry.identity={alias:`Comet-${n}`,band:band(p.grade),sex:draw>>>31?'Female':'Male'};
    entry.community=community(p.grade);
  }else if(status!=='Pending')delete entry.identity;
  record(p,b,ctx.archive,action,text,reason);return true;
}

// One decision at most per school turn. Never treat a second invitation as consent.
export function considerTau(p,b,ctx){
  const {mind,soul,grade}=p,entry=mind?.tauEntry;
  if(!b.open||b.practice||grade>12||['Pending','Verified','Declined','Graduated'].includes(entry?.status))return;
  const offer=mind?.tau?.find(e=>e.link);
  if(!experienced(grade,ctx.years)&&!offer&&!entry?.status)return;
  const last=entry?.decisions?.findLast(d=>d.action!=='auto')??offer;
  if(last?.date===b.date&&last.second>=b.second)return;
  const link=entry?.link??(!entry?.status?offer?.link:undefined);
  const choose=(action,reason)=>enterTau(p,b,ctx,{action,link},reason);
  const motivated=soul.goal==='Connect'||soul.goal==='Help'&&soul.interest==='Civics';
  const cautious=soul.conflict==='Step away';
  if(entry?.status==='Deferred'){
    if(last.reason!=='Live'&&last.date!==b.date&&motivated&&!cautious&&soul.social!=='Solo')choose('reconsider','I want to work with classmates now.');
    return;
  }
  if(soul.social==='Solo')return choose('decline','I prefer working alone.');
  if(!entry?.status)return choose('open',offer?'I’m curious about this invitation.':'I remember using Tau before.');
  if(entry.status==='Opened')return choose('read','What would I be agreeing to?');
  if(cautious||!motivated)return choose('defer',cautious?'I’m uneasy about sharing an identity.':'I have other things to do.');
  if(entry.status==='Informed')return choose('accept','I want to find project partners.');
  if(entry.status==='Accepted')return choose('confirm','I’m comfortable using my character alias.');
}

export function canShare(p,q,b){
  return !b.practice&&p.grade>=6&&p.grade<=12&&q.grade>=6&&q.grade<=12&&
    !p.pose.graduated&&!p.pose.inactive&&!q.pose.graduated&&!q.pose.inactive&&
    ['Pending','Verified'].includes(p.mind?.tauEntry?.status)&&p.mind.tauSaid!==b.date&&
    !p.mind.tauDiscussed?.includes(q.pose.index==null?'avatar':q.pose.id);
}
// Call only after a local conversation. The speaker knows their own prior
// offers, not the recipient's inbox, preferences or private reaction.
export function mention(p,q,b,archive,manual=false,years=0){
  const {soul,mind,pose,grade}=p;
  const peer=manual||!experienced(grade,years);
  if(!(grade>=6&&grade<=12&&q.grade>=6&&q.grade<=12)||!manual&&soul.social==='Solo'||b.practice)return;
  if(!manual&&experienced(q.grade,years))return;
  if(peer&&!canShare(p,q,b))return;
  const home=pose.room==='kitchen';
  const to=q.pose.index==null?'avatar':q.pose.id;
  if(mind.tauSaid===b.date||mind.tauDiscussed?.includes(to))return;
  const familiar=home||(pose.index==null?pose.friends?.[to]:mind.bonds?.[q.pose.index??'avatar'])>1;
  const outgoing=soul.goal==='Connect'&&soul.social==='New faces';
  if(!manual&&!familiar&&(!outgoing||grade===8))return;
  // Big siblings occasionally connect the conversation about sharing
  // chores to organizing things together at High, never to joining High.
  if(grade>=9&&q.grade<9&&!(home&&outgoing&&soul.interest==='Civics'))return;
  const invite=manual||soul.goal==='Connect'&&soul.conflict==='Ask me';
  if(peer&&!invite)return;
  const text=peer?`I joined Tau. Here’s a ${home?'QR':'link'} if you want to look. No pressure.`:
    invite&&home?'We’ve used Tau to split up projects. I sent a QR if you’re curious.':
    invite&&grade>=8?'Our group used Tau to keep track of who did what. Here’s the link if you’re interested.':
    invite?'We used Tau to find people for projects last year. I sent a link if you want a look.':
    grade>=9?'We plan projects on Tau at High. Sometimes I wish we’d just talk.':
    'We used Tau last year. I didn’t like starting over with no standing this fall.';
  mind.tauSaid=b.date;
  (mind.tauDiscussed??=[]).push(to);
  const player=pose.index==null,source=player?'avatar':pose.id,name=player?'District avatar':pose.name;
  const event={source,name,grade,date:b.date,second:b.second,room:pose.room,text};
  if(invite){
    event.kind=home?'QR':'share link';event.link=`ps0:tau/${source}/${to}/${b.date}/${b.second}`;
  }
  const history=q.mind.tau??=[];
  const reaction=q.soul.social==='Solo'?'I’d rather meet people without another app.':
    q.soul.conflict==='Step away'?'Who else could see what I do on Tau?':
    !invite?grade>=9?'An app instead of talking? I’m not sure about that.':'I’m curious, but starting over sounds rough.':
    home?'I could ask about it here at home before deciding.':
    history.some(v=>v.link)?'Another invite. Do I actually need this for projects?':
    q.soul.goal==='Connect'?'Maybe I could find someone to work with.':'It might be handy, but I have enough going on.';
  history.push({...event,reaction});
  if(peer)record(p,b,archive,'share',`I invited ${q.pose.name} to look at Tau.`,manual?'Live':'I want a project partner.');
  archive?.tau(pose,'talk',text,null,'Mentioned Tau',null,q.pose);
  archive?.tau(q.pose,'received-talk',text,null,invite?'Tau invitation':'Heard about Tau',null,pose);
  archive?.tau(q.pose,'Inner',reaction,null,'My thoughts on Tau',null,pose);
  return text;
}