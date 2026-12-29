// AGPL-3.0-only • A district draw, indexed by fictional roster slot, never account data.
import {timetable} from './broadcast.mjs';
import {choices,permits} from './planner.mjs';
const breaks=timetable(1).filter(s=>['arrival','lunch','club'].includes(s.type));
function draw(seed,i,j){
  let n=seed^Math.imul(i+2,0x9e3779b1)^Math.imul(j+3,0x85ebca6b);
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/4294967296;
}
export function schoolHearts(seed,related,lives,profiles,roster){
  const slot=p=>p.index??-1;
  const student=p=>p.index==null?{grade:p.grade??6,id:'avatar'}:roster[p.index];
  const mind=p=>p.index==null?p.mind:lives[p.index];
  function notice(p,q,t,b,archive){
    const m=mind(p),i=slot(p),j=slot(q);
    const appeal=draw(seed,-2,j),perception=draw(seed,i,j);
    if(!m||m.declined?.[j]||appeal*.3+perception*.7<.71)return;
    const h=m.heart;
    if(h?.step===t)return;
    const change=h&&h.slot!==j;
    if(change){
      if(t-h.step<4)return;
      if(h.other!==j||t-h.since>12){h.other=j;h.since=t;return}
      if(h.since===t)return;
    }
    if(h&&!change&&h.stage===3){h.step=t;delete h.other;return}
    const stage=change?2:(h?.stage??0)+1;
    const [title,text,feeling]=change?['A change of heart',`I keep looking forward to seeing ${q.name} instead. I think my crush has changed.`, 'anticipation']:
      stage===1?['Caught my eye',`There’s something about ${q.name} that catches my attention.`,'curiosity']:
      stage===2?['A crush',`I think I have a crush on ${q.name}. I hope we get to talk again!`,'anticipation']:
      ['Butterflies',`My crush on ${q.name} is getting stronger. What if I stumble over my words?`,'hesitation'];
    const event={title,text,feeling,date:b.date};
    m.heart={slot:j,step:t,stage,event,name:q.name,started:t};
    archive?.heart(p,event,q);
  }
  function free(b){return b.open&&breaks.some(s=>s.start<=b.second&&b.second<s.end)}
  function play(p,q,t,b,archive,answer){
    const m=mind(p),other=mind(q),s=q.index==null?q.soul:profiles[q.index].soul;
    const yes=answer?answer==='yes':permits(s,'talk')&&choices.avoid.indexOf(s.avoid)-1!==q.room&&
      (s.goal==='Connect'||other.heart?.slot===slot(p)||draw(seed+t,slot(q),slot(p))>.6);
    m.gameDay=other.gameDay=b.date;
    const game='rock, paper, scissors';
    if(q.mode==='Live'&&!answer){
      other.invitation={name:p.name,slot:slot(p),step:t};
      archive?.heart(p,{title:'Want to play?',text:`I asked ${q.name} to play ${game}.`,feeling:'anticipation'},q);
      archive?.heart(q,{title:'Want to play?',text:`${p.name} asked me to play ${game}.`},p);
      return;
    }
    if(answer)delete other.invitation;
    const event=yes?{title:'A game together',text:`${q.name} said yes! We played ${game}. I’m glad I asked.`,feeling:'relief'}:
      {title:'Taking no for an answer',text:`${q.name} said no to ${game}. That stung a bit. I’ll leave it there.`,feeling:'rejection'};
    if(!yes)(m.declined??={})[slot(q)]=true;
    if(m.heart?.slot===slot(q)){
      m.heart.event={...event,date:b.date};
      if(yes)m.heart.relaxed=t;
    }
    archive?.heart(p,event,q);
    const reply=yes?`I played ${game} with ${p.name}.`:`${p.name} asked to play ${game}. I said no thanks.`;
    archive?.heart(q,{title:'A game?',text:reply},p);
    return answer?reply:event.text;
  }
  function eligible(p,q){
    const a=student(p),c=student(q);
    return !p.teacher&&!q.teacher&&a&&c&&a.id!==c.id&&a.grade===c.grade&&!related(a.id,c.id);
  }
  function canAsk(p,q){
    return p.mode==='Live'&&q?.index!=null&&p.mind?.contact?.id===q.id&&free(p.schoolNow)&&eligible(p,q)&&
      p.mind.gameDay!==p.schoolNow.date&&!p.mind.declined?.[q.index];
  }
  function canReply(p,q,t){
    const invite=p.mind?.invitation;
    return !!invite&&p.mode==='Live'&&q?.index===invite.slot&&invite.step===t&&free(p.schoolNow)&&eligible(p,q);
  }
  function meet(p,q,t,b,archive,op,game){
    if(!b?.open||!eligible(p,q))return;
    notice(p,q,t,b,archive);notice(q,p,t,b,archive);
    if(game===true&&canAsk(p,q))return play(p,q,t,b,archive);
    if((game==='yes'||game==='no')&&canReply(p,q,t))return play(q,p,t,b,archive,game);
    if(op!=='talk'||p.mode==='Live'||!free(b))return;
    const m=mind(p),h=m?.heart;
    if(!m||!mind(q)||m.gameDay===b.date||mind(q).gameDay===b.date||m.declined?.[slot(q)])return;
    const keen=h?.slot===slot(q)&&h.stage===3&&t>h.started+1;
    if(keen||(!h&&draw(seed+t,slot(p),slot(q))>.985))play(p,q,t,b,archive);
  }
  function see(peers,p,q,t,b,archive,adjacent){
    for(const r of peers){
      if(r.teacher||slot(r)===slot(p)||slot(r)===slot(q))continue;
      const h=mind(r)?.heart;
      if(!h||h.slot!==slot(p)||h.stage<2||h.started===t||h.leftOut===b.date||mind(r).declined?.[h.slot])continue;
      if(!adjacent(r,p)||!adjacent(r,q))continue;
      h.leftOut=b.date;h.pause=t+1;
      h.event={title:'Feeling left out',text:`I saw ${p.name} talking with ${q.name}. I felt jealous. I can give them space.`,feeling:'jealousy',date:b.date};
      archive?.heart(r,h.event,p);
    }
  }
  function age(p,t,b,archive){
    const m=mind(p),h=m?.heart;
    if(m?.invitation&&m.invitation.step<t)delete m.invitation;
    if(!h||t-h.step<(h.stage===1?24:96))return;
    delete m.heart;
    archive?.heart(p,{title:'Moving on',text:`It’s been a while. I don’t think about ${h.name} that way anymore.`,feeling:'relief',date:b.date});
  }
  function pull(p,q,t){
    const h=mind(p)?.heart;
    if(!h||h.stage<2||h.slot!==slot(q)||mind(p).declined?.[h.slot])return;
    if(h.pause===t)return {weight:-5,reason:'giving them space after feeling left out'};
    if(t-h.relaxed<=12)return {weight:6,reason:'talking to my crush feels easier after playing together'};
    if(h.stage===3&&t===h.started+1)return {weight:-5,reason:'hesitating over my crush'};
    return {weight:4,reason:'looking forward to seeing my crush'};
  }
  return {meet,age,pull,canAsk,canReply,see};
}