// AGPL-3.0-only • Local lab. A clock tick is a simulated second, never a browser refresh.
import {timetable} from './broadcast.mjs';
import {reflection,respond,tendencies} from './reflections.mjs';
import {decide,defaults,choices} from './planner.mjs';
import {canSee} from './public/halls.js';
import {initializeSocial,lockSocial} from './social.mjs';
import {approach,topic,exchange,observe,willing} from './autoday-social.mjs';
import {reflectOnDay} from './crushes.mjs';
import {innerDay} from './autoday-mind.mjs';
import {tauTrial} from './tau-sim.mjs';
const opening=27000,seconds=34200;
const dirs=[[0,1],[0,-1],[1,0],[-1,0]];
const key=p=>p.room+':'+p.x+':'+p.y+':'+(p.entryY??0);
const distance=(a,b)=>a.room===b.room?Math.abs(a.x-b.x)+Math.abs(a.y-b.y):Infinity;
function random(p,n){
  p.seed=(Math.imul(1664525,p.seed)+1_013_904_223)>>>0;
  return Math.floor(p.seed/4294967296*n);
}
const tasks=[
 ['art','mixing the paint','the blue keeps turning gray','a little less black','That’s the blue I wanted.'],
 ['paper','folding the school paper','the margins don’t line up','folding it from the other side','The headlines finally fit.'],
 ['garden','making seed labels','the ink runs when I water them','a pencil instead','You can still read them!'],
 ['music','counting the rests','I keep coming in a beat early','tapping the beat with your foot','We came in together!'],
 ['library','sorting these books','two authors have the same last name','checking the first names','That puts them in order.'],
 ['gym','setting out cones','the two lanes are different lengths','counting the floor tiles','Now it’s a fair race.']
];
export function cohort(school,profile,seed=1097573373){
  const avatar=profile??{name:'Jerome',look:1,soul:{...defaults,walk:true,chat:true,help:true,goal:'Connect'},answers:{}};
  const people=[avatar,...school.cast].map(({name,look},id)=>{
    const actor={id,name,look,npc:id!==0,mode:'AI',seed:(seed+id*45631)>>>0,answers:{},
      memories:[],friends:{},goals:[],visits:{},soul:{...defaults}};
    if(id){
      for(;;){
        const q=reflection(actor,0);if(!q.id)break;
        respond(actor,{op:'answer',id:q.id,choice:random(actor,q.options.length)},0,(ok,msg)=>{if(!ok)throw Error(msg)});
      }
      Object.assign(actor.soul,{chat:true,help:true,walk:true,interest:choices.interest[random(actor,choices.interest.length)]});
    }else{
      actor.answers={...avatar.answers};actor.soul={...defaults,...avatar.soul};
    }
    actor.temper=tendencies(actor.answers);
    actor.project=random(actor,tasks.length);
    return actor;
  });
  initializeSocial(people,seed);
  return people;
}
// Use the actual Eville door transitions, wall checks and furniture collision rules.
function path(start,target,move,avoid=-2){
  const nodes=[{x:start.x,y:start.y,room:start.room,entryY:start.entryY}],seen=new Set([key(start)]);
  for(const u of nodes){
    if(!distance(u,target)){
      const route=[];for(let v=u;v.parent;v=v.parent)route.push(v.step);
      return route;
    }
    for(const step of dirs){
      const v={x:u.x,y:u.y,room:u.room,entryY:u.entryY};move(v,...step);
      if(v.room!==start.room && (v.room===avoid || (v.room && v.room!==target.room)))continue;
      const k=key(v);if(seen.has(k))continue;
      seen.add(k);nodes.push({...v,step,parent:u});
    }
  }
  return [];
}
function develop(p,slot,day,at){
  if(!p.npc)return;
  const recent=p.memories.slice(-3),t=p.temper;
  const scores={Help:t.help+(p.need?-.6:.3)+(recent.some(v=>v.helpedMe)?1:0),
    Connect:t.talk+(slot.type==='lunch'?.8:0)+(recent.some(v=>v.ok)?.3:.5),
    Explore:t.visit+(slot.type==='club'?1:0)+(recent.filter(v=>!v.ok).length*.45)};
  const goal=Object.keys(scores).sort((a,b)=>scores[b]-scores[a])[0];
  const familiar=recent.some(v=>v.ok&&v.day<day)||t.known>t.new;
  const social=familiar?'Familiar faces':'New faces';
  if(!p.goals.length||p.soul.goal!==goal||p.soul.social!==social)p.goals.push({day,at,goal,social});
  Object.assign(p.soul,{goal,social});
}
function pickContact(p,people,slot,at,day){
  if(!p.soul.chat||p.soul.social==='Solo'||p.room===choices.avoid.indexOf(p.soul.avoid)-1)return;
  const options=[];
  for(const q of people){
    if(q===p||distance(p,q)>2||q.busy>at||q.quiet>at||q.path.length||!q.soul.chat||q.soul.social==='Solo'||
      choices.avoid.indexOf(q.soul.avoid)-1===q.room||at-(p.last[q.id]??-1e5)<6000)continue;
    const style=approach(p,q,day,at,people);
    if(style==='avoid')continue;
    const item={id:q.id,known:!!p.friends[q.id],room:p.room};options.push({...item,op:'talk',style});
    if(p.soul.help&&q.need)options.push({...item,op:'help'});
  }
  // Break planner ties toward a chosen approach without cancelling Help or Solo.
  const preferred=o=>Number(o.style==='invite'||o.style==='join');
  options.sort((a,b)=>preferred(b)-preferred(a));
  return decide({soul:p.soul,options,period:slot.name,tendencies:p.temper});
}
function meet(p,q,choice,at,day,slot,people,tau,highlights){
  const known=p.memories.findLast(v=>v.peer===q.id && v.ok);
  const last=known?.subject===q.id?known:null;
  const returning=!!known && known.day<day;
  const helped=choice.op==='help';
  // A social goal, earlier rapport or a practical need can outweigh the desire to get going.
  const interest=q.temper.talk+(q.friends[p.id]?2:0)+(helped?1:0)+
    (q.soul.goal==='Connect'?1:q.soul.goal==='Explore'?-1:0)+(slot.type==='lunch'?.5:0);

  const needed=q.need;
  const task=tasks[q.project],prior=last&&tasks[last.project];
  const lines=[];
  const say=(who,text)=>lines.push({at:at+lines.length*5,id:who.id,text});
  const invite=choice.style==='invite',join=choice.style==='join';
  const message=choice.style==='ordinary' && topic(p,q,people,day,at);
  const discussion=!message && choice.style==='ordinary' && tau?.talk(p,q,day,at,slot,say,opening+at-slot.start);
  const personal=Boolean(invite||join||message||discussion);
  const accepted=discussion?discussion.accepted:personal?willing(q,p.id,day,at):interest+.75>=random(q,4);
  if(discussion){
    // Index the witnessed moment, never a student's private motivation.
    highlights.push([at,p.id]);
  }else if(message?.kind==='report'){
    say(p,'Did you hear about the game?');
    if(accepted){
      say(q,'What game?');
      say(p,`I saw ${people[message.actor].name} ask ${people[message.subject].name} to play dots and boxes.`);
      exchange(p,q,message,day,at+10);
    }
  }else if(message){
    say(p,'Could we talk for a second, just us?');
    if(accepted){
      say(q,'Sure. I’m listening.');
      // Reserve time for the private exchange, but never record its content on TV.
      exchange(p,q,message,day,at+10);
    }
  }else if(invite){
    say(p,`${q.name}, want to play a round of dots and boxes?`);
    if(accepted){say(q,'Sure. I’ll draw the dots.');say(p,'You can go first.');say(q,'Okay, one line right here.')}
    else{say(q,'No thanks. I’d rather not.');say(p,'Okay.')}
  }else if(join){
    say(p,`Hey, ${q.name}… what are you making?`);
    if(accepted){say(q,`I’m ${task[1]}.`);say(p,'Oh, cool. Can I see?');say(q,'Here, look.')}
  }else if(helped){
    say(p,`${q.name}, want a hand with ${task[1]}?`);
    if(accepted){say(q,`Yes, ${task[2]}.`);say(p,`Have you tried ${task[3]}?`);say(q,task[4]);q.need=false}
  }else if(last){
    say(p,`${q.name}, how did ${prior[1]} go${known.day===day-1?' yesterday':returning?' the other day':''}?`);
    if(accepted){say(q,last.solved?prior[4]:`I’m still working on it.`);say(p,last.solved?'Knew you’d get it.':'I’ll ask you again later.')}
  }else if(known){
    say(p,returning?`Hey, ${q.name}! Good to see you again.`:`There you are, ${q.name}.`);
    if(accepted){
      say(q,known.helpedMe?'I tried your suggestion again. Thanks!':`Hi, ${p.name}. How’s your day going?`);
      say(p,p.need?`I’m ${tasks[p.project][1]}. Still figuring it out.`:tasks[p.project][4]);
    }
  }else if(slot.type==='lunch'){
    say(p,['Mind if I sit with you?','Can I have this seat?','Can I join you for lunch?'][p.id%3]);
    if(accepted){say(q,`Come on over. I’m ${q.name}.`);say(p,`I’m ${p.name}. What’s that for?`);say(q,`I’m ${task[1]}.`)}
  }else if(slot.type==='arrival'){
    const next=timetable(q.id||1)[3].name;
    say(p,p.id%2?(p.id%8===3?`What’ve you got after homeroom, ${q.name}?`:`What class are you headed to after homeroom?`):'Did you bring anything for the club fair?');
    if(accepted){
      if(p.id%2){say(q,`${next}. You?`);say(p,timetable(p.id||1)[3].name===next?'Me too. Walk together?':`I’ve got ${timetable(p.id||1)[3].name}. See you later.`)}
      else{say(q,`I’m ${task[1]}.`);say(p,'Before the first bell?');say(q,'I wanted a head start.')}
    }
  }else{
    const place=({1:'art studio',4:'lab',9:'library',14:'music room',16:'newsroom',17:'commons'})[p.room]??'hall';
    say(p,[`Hi, ${q.name}. What are you up to?`, `Hey, ${q.name}. Keeping busy?`, `What brings you to the ${place}?`][random(p,3)]);
    if(accepted){
      say(q,`I’m ${task[1]}.`);
      if(q.need && p.soul.help && p.temper.help>=p.temper.visit){
        say(q,`Only trouble is, ${task[2]}.`);say(p,`What about ${task[3]}?`);say(q,task[4]);q.need=false;
      }else{say(p,p.project===q.project?'Wait, me too!':'How’s it going?');say(q,q.need?`Well, ${task[2]}.`:task[4])}
    }
  }
  if(!discussion&&!accepted&&!invite)say(q,random(q,2)?'Maybe later. I want a minute on my own.':'Sorry, I’ve got something to finish.');
  const solved=needed&&!q.need;
  const end=at+5*lines.length;
  const privateTime=message?.kind==='confidence'&&accepted?10:0;
  for(const [a,b] of [[p,q],[q,p]]){
    a.last[b.id]=at;a.busy=end+privateTime+2;a.quiet=end+400+random(a,600);
    if(discussion?.notice)continue; // Hearing a remark is neither consent nor a refusal.
    if(accepted)a.friends[b.id]=(a.friends[b.id]??0)+1;
    a.memories.push({day,at,peer:b.id,ok:accepted,helpedMe:solved&&a===q,
      initiated:a===p,personal,invited:invite&&a===p,
      subject:discussion||invite||message?null:join?q.id:helped||last?q.id:known?p.id:slot.type==='arrival'&&p.id%2?null:q.id,
      project:join?q.project:helped?q.project:last?last.project:known?p.project:q.project,
      solved:join?!q.need:helped?!q.need:last?last.solved:known?!p.need:!q.need});
  }
  return {at,end,pair:[p.id,q.id],room:p.room,accepted,helped:solved,returning,lines};
}
function seat(i,room){return {room,x:2+(i%12),y:[4,6,7][Math.floor(i/12)%3]}}
export function simulate(people,school,number,tau,{inner=true}={}){
  const highlights=[];
  const tracks=people.map(()=>[]),encounters=[],plans=people.map(p=>timetable(p.id||1));
  const mark=(p,at,step)=>tracks[p.id].push({at,x:p.x,y:p.y,room:p.room,entryY:p.entryY,step});
  for(const p of people){
    if(p.social)lockSocial(p); // Pre-social saves have no original draws to restore.
    const start=p.id<=1?{x:8-p.id,y:15}:
      p.id%3===0?{x:6+p.id%5,y:p.id%2?22:8}:
      {x:p.id%2?26+p.id%3:-11+p.id%3,y:13+p.id%5};
    Object.assign(p,start,{room:0,entryY:undefined,path:[],last:{},busy:1+p.id%8,quiet:0,need:true,decideAt:0});
    if(number>1)p.project=(p.project+1+random(p,tasks.length-1))%tasks.length;
    mark(p,0,null);
  }
  const mind=inner?innerDay(people[0],number,tasks[people[0].project]):null;
  let pending;
  let index=0;
  for(let at=0;at<seconds;at++){
    const time=opening+at;
    if(time===plans[0][index].end)index++;
    const phase=plans[0][index];
    if(pending?.event.end===at){
      mind.after(at);pending=null;
    }else if(pending?.next===at){
      const {event,name}=pending,line=event.lines[(at-event.at)/5];
      const last=line===event.lines.at(-1);
      mind.hear(at,line,event.lines[0],name,phase,event.accepted,last&&event.helped);
      pending.next+=5;
    }
    if(mind && phase.type==='class' && time===phase.start+151 && people[0].room===phase.room)mind.lesson(at,phase);
    if(time===phase.start){
      if(plans[0][index-1]?.type==='lunch')mind?.endLunch(at);
      const seats={};
      for(const p of people){
        const slot=plans[p.id][index],dest=slot.type==='pass'?plans[p.id][index+1]:slot;
        develop(p,slot,number,at);
        if(['arrival','club'].includes(slot.type)){
          const arrival=slot.type==='arrival';
          const destination=(!arrival && tau?.destination(p,number))||
            {room:0,x:arrival?1+(p.id*7)%15:3+(p.id*5)%13,y:13+(p.id*3)%5};
          p.path=arrival&&(!p.soul.walk||p.soul.avoid==='Hall')?[]:path(p,destination,school.move);
        }else{
          const n=seats[dest.room]??0;seats[dest.room]=n+1;
          p.path=path(p,seat(n,dest.room),school.move);
        }
        if(!p.id && slot.type==='pass')mind?.passing(at,dest);
        p.decideAt=at+5+random(p,65);
      }
    }
    const invitations=[];
    for(const p of people){
      if(p.busy>at)continue;
      if(p.path.length){const dir=p.path.pop();school.move(p,...dir);mark(p,at,dir);continue}
      if(at<p.decideAt||phase.end-time<29||phase.type==='pass')continue;
      p.decideAt=at+240+random(p,390);
      if(phase.type==='class')continue;
      develop(p,phase,number,at);
      tau?.phone(p,number,phase);
      if(tau && !p.id)mind?.phone(at,tau.status(0));
      const pick=at>=p.quiet && pickContact(p,people,phase,at,number);
      if(pick && (p.soul.goal!=='Explore'||random(p,3))) {
        if(pick.style==='invite')invitations.push([p,people[pick.id]]);
        const event=meet(p,people[pick.id],pick,at,number,phase,people,tau,highlights);
        encounters.push(event);
        if(mind && event.pair.includes(0)){
          const name=people[event.pair.find(id=>id!==0)].name;
          mind.hear(at,event.lines[0],event.lines[0],name,phase);
          if(event.lines.length>1)pending={event,name,next:at+5};
        }
        continue;
      }
      if(!p.soul.walk||phase.end-time<150||tau?.atTable(p,number,time-phase.start))continue;
      const avoid=choices.avoid.indexOf(p.soul.avoid)-1;
      const rooms=phase.type==='club'?[1,4,9,14,16,17]:[p.room];
      const visits=rooms.filter(room=>room!==avoid).map(room=>({op:'visit',room,known:!!p.visits[room]}));
      const target=decide({soul:p.soul,options:visits.sort((a,b)=>(p.visits[a.room]??0)-(p.visits[b.room]??0)),period:phase.name,tendencies:p.temper});
      if(!target)continue;
      const place=target.room?seat(random(p,33),target.room):{room:0,x:4+random(p,9),y:13+random(p,5)};
      p.path=path(p,place,school.move,avoid);
      if(p.path.length)p.visits[target.room]=(p.visits[target.room]??0)+1;
    }
    for(const [p,q] of invitations)observe(people,p,q,number,at);
  }
  for(const p of people)reflectOnDay(p,people,number);
  return {...(mind?{thoughts:mind.thoughts}:{}),seconds,tracks,encounters,number,plans,cast:people.map(({id,name,look})=>({id,name,look})),...(tau?{highlights}:{})};
}

// Build a perspective from movement changes, not a global camera. A frame
// holds until the next change, including long stretches of quiet class time.
export function viewDay(day,id){
  const frames=[],indices=day.tracks.map(()=>0);
  const times=new Set(day.tracks.flatMap(track=>track.map(p=>p.at)));
  let previous='';
  for(const at of [...times].sort((a,b)=>a-b)){
    const actors=day.tracks.map((track,i)=>{
      while(track[indices[i]+1]?.at<=at)indices[i]++;
      const {room,x,y}=track[indices[i]];
      return {...day.cast[i],room,x,y};
    });
    const me=actors[id],cast=[me,...actors.filter(q=>q.id!==id&&q.room===me.room&&canSee(me,q.x,q.y))];
    const signature=cast.map(q=>[q.id,q.room,q.x,q.y].join()).join(';');
    if(signature!==previous)frames.push({at,cast});
    previous=signature;
  }
  const encounters=day.encounters.filter(e=>e.pair.includes(id));
  const plan=day.plans[id].map(v=>({...v,start:v.start-opening,end:v.end-opening}));
  // Favor reciprocal encounters, callbacks and different parts of the day.
  const freq=new Map(),peer=e=>e.pair.find(i=>i!==id);
  for(const e of encounters)freq.set(peer(e),(freq.get(peer(e))??0)+1);
  const weight=k=>encounters.filter(e=>peer(e)===k).reduce((n,e)=>n+1+Number(e.accepted)+Number(e.returning),0);
  const anchor=[...freq.keys()].sort((a,b)=>weight(b)-weight(a))[0];
  const best=[];
  const featured=e=>day.highlights?.some(([at,id])=>at===e.at&&id===e.pair[0])?8:0;
  const score=e=>featured(e)+Number(e.returning)*5+Number(e.helped)*3+Number(peer(e)===anchor)*2+Number(!e.accepted);
  for(const type of ['arrival','lunch','club']){
    const slot=plan.find(v=>v.type===type);
    best.push(...encounters.filter(e=>e.at>=slot.start&&e.at<slot.end).sort((a,b)=>score(b)-score(a)).slice(0,3));
  }
  const cuts=[{start:0,end:7},{start:day.seconds-6,end:day.seconds}];
  for(const e of best)cuts.push({start:e.at-3,end:e.end+2});
  for(const slot of plan.filter(s=>s.type==='pass').filter((_,i)=>[0,3,4,6].includes(i))){
    const exit=day.tracks[id].find(p=>p.at>=slot.start&&p.at<slot.end&&!p.room);
    const start=exit?.at??slot.start;cuts.push({start,end:start+9});
  }
  const classStart=plan.find(s=>s.type==='class').start;
  cuts.push({start:classStart+151,end:classStart+158});
  cuts.sort((a,b)=>a.start-b.start);
  const merged=[];
  for(const cut of cuts){
    if(cut.start<=merged.at(-1)?.end)merged.at(-1).end=Math.max(merged.at(-1).end,cut.end);
    else merged.push(cut);
  }
  const title=best.some(e=>e.returning)?(day.number===2?'Yesterday’s unfinished business':'Picking up where we left off'):
    anchor!==undefined&&freq.get(anchor)>1?`Running into ${day.cast[anchor].name}`:
    best.some(e=>e.helped)?'An extra pair of hands':best.length?'Between bells':'A quiet day';
  return {...(id===0&&day.thoughts?{thoughts:day.thoughts}:{}),name:day.cast[id].name,number:day.number,frames,encounters,plan,cuts:merged,title,seconds:day.seconds};
}

// One private projection per request. Persist the exact same cohort between days.
export function week(school,people,tau,options){
  return [1,2,3,4,5].map(number=>{
    const day=simulate(people,school,number,tau,options);
    // Transport only changed visible poses. Absence means out of view, not
    // permission to interpolate through walls or into another room.
    return [0,1,2,15].map(id=>{
      const view=viewDay(day,id), roster={}, prior=new Map();
      const changes=view.frames.map(({at,cast})=>{
        const visible=new Set(cast.map(q=>q.id)),delta=[];
        for(const k of prior.keys())if(!visible.has(k)){prior.delete(k);delta.push([k])}
        for(const q of cast){
          const old=prior.get(q.id);
          if(old&&!distance(old,q))continue;
          roster[q.id]??={id:q.id,name:q.name,look:q.look};
          delta.push([q.id,q.room,q.x,q.y]);prior.set(q.id,q);
        }
        return [at,delta];
      });
      const {frames,...rest}=view;
      return {...rest,id,roster,changes,...(tau?{tau:tau.status(id)}:{})};
    });
  });
}
export function playtest(school,profile,{tauAuto=false}={}){
  const people=cohort(school,profile),trial=structuredClone(people);
  const days=week(school,people),tauDays=week(school,trial,tauTrial(trial,tauAuto));
  return {days,tauDays,school:{hall:school.hall,rooms:school.rooms,doors:school.doors},
    copy:!!profile,students:people.length};
}