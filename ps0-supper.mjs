// AGPL-3.0-only • District evenings, separate from campus poses and school turns.
import {decide,permits} from './planner.mjs';
import {influence} from './ps0-growth.mjs';
import {preference} from './family.mjs';
import {mention} from './ps0-tau.mjs';
import {approach} from './ps0-membership.mjs';
import {tendencies} from './reflections.mjs';
import {memory} from './school-mind.mjs';
import {connection,reflectionOn} from './relationships.mjs';
import {experience,residualTrust} from './ps0-memory.mjs';

// Ninety minutes after both campuses close. Only the evening belonging to
// this school day (not a weekend, holiday or the following morning).
export const courses=[66600,67500];
export function supperSlot(b){
  if(b.open||b.practice||b.second>=68400||Date.parse(b.date)/86400000!==b.day)return -1;
  return courses.findLastIndex(s=>s<=b.second);
}
const topics={
  Music:['Want to pick a song while we wash up?','I’ll pick one we can both sing.'],
  Food:['What should we cook next time?','How about pancakes for dinner?'],
  Art:['Can I draw you on my place mat?','Only if I get to draw you too!'],
  Science:['Think we could grow herbs on the windowsill?','Let’s try mint in a jar.'],
  Civics:['How should we split up the dishes?','I’ll dry if you wash.'],
  homework:['Want to do homework together after this?','Sure. Let’s start with the hard stuff.'],
  followUp:['Remember our homework plan yesterday? Want to try it again?','Let’s take a break tonight.']
};
function question(p,q,slot,day){
  if(slot===1)return 'homework';
  const plan=p.mind.studyPlan;
  if(plan?.day===day-1&&plan.id===q.pose.id)return 'followUp';
  return p.soul.interest;
}
// A single unobstructed table, up to three seats. Never use a campus pose,
// client-provided coordinates or an all-district search to resolve a listener.
export function supper({owner,line,world,families,ctx,b,action,check}){
  const slot=supperSlot(b),avatar=world.players[0],step=world.tick;
  if(action){
    check(slot>=0&&action.date===b.date&&action.slot===slot&&avatar.mode==='Live'&&!avatar.observing&&
      !avatar.inactive&&!avatar.graduated,'Go Live at the kitchen table during supper.');
  }else if(slot<0||b.second!==courses[slot])return;
  const clock={...b,supper:true};
  families.tables(owner,line,avatar,(members,home)=>{
    const table=members.map((student,x)=>{
      const player=student===avatar,{index,name,look}=student;
      const mind=player?memory(avatar,b):ctx.lives[index];
      const {soul,weights}=player?{soul:avatar.soul,weights:tendencies(avatar.answers)}:ctx.profiles[index];
      const pose={id:player?'avatar':student.id,index,name,look,room:'kitchen',x,y:0};
      return {player,pose,avatar:player?avatar:null,grade:student.grade,mind,soul,weights,bonds:player?avatar.friends:mind.bonds};
    });
    const lines=p=>p.mind.supper?.date===b.date?p.mind.supper.lines:[];
    const spoken=p=>lines(p).some(v=>v.slot===slot&&!v.incoming);
    const peer=(p,q)=>p.player?q.pose.id:q.pose.index??'avatar';
    const incoming=(p,q)=>lines(p).findLast(v=>v.incoming&&v.id===q.pose.id&&v.reply);
    function speak(p,q,why){
      const answer=incoming(p,q),topic=answer?.reply??question(p,q,slot,b.day);
      const decline=action?.decline;
      if(decline!==undefined)check(decline===true&&answer?.reply==='homework');
      const text=decline?'No thanks. I’d rather work on my own.':topics[topic][answer?1:0];
      // A joint plan exists only after an actual response. Keep it separate
      // from fading recollections and never consult the episode archive.
      if(answer?.reply==='homework'&&!decline){
        p.mind.studyPlan={day:b.day,id:q.pose.id};q.mind.studyPlan={day:b.day,id:p.pose.id};
      }
      if(answer)delete answer.reply;
      function hear(self,other,received){
        const {mind,soul,pose,bonds}=self,id=peer(self,other);
        const type=received?'received-talk':'talk',mode=received?undefined:self.player&&action?'Live':'Auto';
        const shift=experience(mind,step,id,type,'kitchen',false,received&&soul.social==='Solo'?'quiet':null,mode,soul,clock);
        bonds[id]=(bonds[id]??0)+1;
        if(mind.supper?.date!==b.date)mind.supper={date:b.date,lines:[]};
        mind.supper.lines.push({slot,second:b.second,id:other.pose.id,name:other.pose.name,incoming:received,text,mode,
          reply:received&&!answer?topic:undefined});
        ctx.archive?.supper(pose,type,text,received?null:why,received?'Heard at supper':'Spoke at supper',null,other.pose);
        if(shift){
          const [feeling,thought,title]=reflectionOn(shift,other.pose.name);
          ctx.archive?.supper(pose,'Inner',thought,null,title,feeling,other.pose);
        }
      }
      hear(p,q,false);hear(q,p,true);ctx.dirty=true;
      if(!p.player&&line.scenario==='Tau'&&!answer&&slot===0){
        const aside=mention(p,q,clock,ctx.archive,false,world.years);
        if(aside)for(const child of [p,q])lines(child).at(-1).text+=' '+aside;
      }
    }
    if(action){
      const p=table[0],q=table.find(v=>!v.player&&v.pose.id===action.id);
      check(p.player&&q&&!spoken(p),'Choose a sibling at your table once per course.');
      speak(p,q,'Live');return;
    }
    // Give each child a choice, including quiet time. Parents who favor
    // coaching encourage conversation, not an obligation to answer.
    const coaching=[home.Mom,home.Dad].some(v=>preference(v)===1);
    for(const p of table){
      if(p.player&&avatar.mode!=='AI'||!permits(p.soul,'talk')||spoken(p))continue;
      const options=[{op:'visit',known:false,pull:{weight:slot?4:2,reason:'a quiet meal'}}];
      for(const q of table){
        if(q===p)continue;
        const id=peer(p,q),tie=connection(p.mind,id,p.soul,'talk',step);
        if(tie?.avoid)continue;
        const pull=incoming(p,q)?{weight:6,reason:'answering my sibling'}:
          coaching?{weight:2,reason:'encouraged to talk things over at home'}:undefined;
        options.push({op:'talk',known:true,id,q,tie,pull,trust:residualTrust(p.mind,id)});
      }
      const {q,why}=decide({soul:p.soul,options,tendencies:p.weights,period:'Supper',growth:influence(p.mind)});
      if(q)speak(p,q,p.player?'Auto · '+why:why);
    }
    if(line.scenario==='Tau'){
      const meeting=ctx.membership(world);
      for(const p of table)approach(meeting,b,p,table);
      ctx.dirty=true;
    }
  },!!action);
}
export function tableView(b,mind,house,live){
  const children=house.children.filter(c=>!c.graduated);
  const slot=supperSlot(b);if(slot<0||children.length<2||!children.some(c=>c.id==='avatar'))return;
  const lines=mind?.supper?.date===b.date?mind.supper.lines:[];
  return {slot,date:b.date,peers:children.filter(c=>c.id!=='avatar'),
    canSpeak:live&&!lines.some(v=>!v.incoming&&v.slot===slot),
    lines:lines.map(({reply,...v})=>({...v,canReply:!!reply,homework:reply==='homework'}))};
}
