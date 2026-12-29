// AGPL-3.0-only • Server-only student profiles and simulation state.
import {randomInt} from 'node:crypto';
import {choices,defaults,decide,permits} from './planner.mjs';
import {sampleAnswers,tendencies} from './reflections.mjs';
const projects={
  Art:['Which colors should I use on the poster?','chose poster colors','They stand out now!'],
  Food:['Will you check my recipe measurements?','checked a recipe','That saves a batch!'],
  Civics:['Help me sort the debate cards?','sorted debate cards','I can see both sides.'],
  Science:['Can you check my diagram of the moon?','checked a diagram','The phases line up.'],
  Music:['Could you count the beat while I practice?','kept the beat','That helped my timing!']
};
const pick=options=>options[randomInt(options.length)];
export function enrollNPCs(db,owner,count){
  db.exec('CREATE TABLE IF NOT EXISTS student_profiles(owner TEXT PRIMARY KEY, profiles TEXT NOT NULL)');
  const row=db.prepare('SELECT profiles FROM student_profiles WHERE owner=?').get(owner);
  const students=row?JSON.parse(row.profiles):[];
  if(students.length<count){
    while(students.length<count){
      const answers=sampleAnswers(pick);
      const soul={...defaults,walk:true,chat:true,help:true};
      for(const [k,options] of Object.entries(choices))soul[k]=pick(options);
      students.push({answers,soul,weights:tendencies(answers)});
    }
    db.prepare('INSERT OR REPLACE INTO student_profiles VALUES(?,?)').run(owner,JSON.stringify(students));
  }
  return students;
}
import {residentReaction,revisit,memory} from './school-mind.mjs';
import {mention,considerTau,authorizedTau,band,community,canShare} from './ps0-tau.mjs';
function upgrade(mind,grade){
  const e=mind?.tauEntry;
  if(e?.identity?.band==='Middle'){e.identity.band=band(grade);e.community=community(grade)}
}
import {approach,newSchoolYear} from './ps0-membership.mjs';
import {experience,fade,residualTrust,rememberedChats} from './ps0-memory.mjs';
import {influence} from './ps0-growth.mjs';
import {canSee} from './public/halls.js';
import {connection} from './relationships.mjs';
import {notice,tell,offer} from './reports.mjs';
import {schoolHearts} from './ps0-crushes.mjs';
export {schoolHearts};
export const newLives=count=>Array.from({length:count},()=>({turns:0,progress:0,bonds:{},memories:[]}));
export const together=(p,q)=>p.room===q.room&&(p.wing??1)===(q.wing??1)&&
  (!p.room||(p.section??p.wing??1)===(q.section??q.wing??1));
export const adjacent=(p,q)=>together(p,q)&&Math.abs(p.x-q.x)+Math.abs(p.y-q.y)<=2&&canSee(p,q.x,q.y);
export function encounter(lives,step,p,q,op,profiles,b,archive,why,spoken,nearby){
  if(!adjacent(p,q))return false;
  function participant(self,other,incoming){
    if(self.index==null)return; // Avatar reactions record its perspective.
    const life=lives[self.index],peer=other.index??'avatar';
    if(b?.open)life.thought=residentReaction(life,profiles[self.index].soul,b,step,self.room,peer,other.name,op,incoming);
    const shift=experience(life,step,peer,incoming?'received-'+op:op,self.room,!life.bonds[peer],life.thought?.[4],undefined,profiles?.[self.index]?.soul,b,nearby);
    if(shift)life.thought.push(shift);
    life.bonds[peer]=(life.bonds[peer]||0)+1;
    archive?.resident(self,op,incoming?null:why,other,incoming,life.thought,b,spoken);
  }
  participant(p,q,false);participant(q,p,true);
  return true;
}
// One ordinary Auto decision per school tick per enrolled student. Index rooms
// and three-tile hall cells first; no all-pairs scan and no remote actions.
export function runStudents({profiles,lives,cast,step,period,avatar,witness,b,archive,heart,discuss,ask}){
  const groups=new Map();
  for(const q of cast){
    if(q.teacher)continue;
    // Age everyone before the first student can reinforce a peer's trace.
    fade(lives[q.index],step);
    heart?.age(q,step,b,archive);
    const key=q.room?100000+q.room*1000+(q.section??q.wing):q.wing*1000+Math.floor(q.x/3)*10+Math.floor(q.y/3);
    const group=groups.get(key);
    if(group)group.push(q);else groups.set(key,[q]);
  }
  const offsets=[-11,-10,-9,-1,1,9,10,11];
  for(const [key,group] of groups){
    const peers=group.slice();
    if(!group[0].room)for(const offset of offsets){const extra=groups.get(key+offset);if(extra)peers.push(...extra)}
    if(avatar)peers.unshift(avatar);
    for(const p of group){
      const {soul,weights}=profiles[p.index],life=lives[p.index];
      const thought=b?.open&&revisit(life,b,step,p.room);
      if(thought){life.thought=thought;archive?.inner(p,thought,b)}
      const options=[],avoid=choices.avoid.indexOf(soul.avoid)-1;
      if(soul.social!=='Solo'&&p.room!==avoid){
        for(const q of peers){
          if(p===q||!adjacent(p,q))continue;
          const id=q.index??'avatar',known=!!life.bonds[id];
          for(const op of ['talk','help']){
            if(!permits(soul,op)||op==='help'&&q===avatar)continue;
            const tie=connection(life,id,soul,op,step);
            if(!tie?.avoid)options.push({op,known,room:p.room,q,tie,trust:op==='talk'&&residualTrust(life,id),
              pull:op==='talk'&&heart?.pull(p,q,step),chats:op==='talk'&&rememberedChats(life,id)});
          }
        }
      }
      if(permits(soul,'visit')&&p.room!==avoid)options.push({op:'visit',room:p.room,known:false});
      if(!options.length)options.push({op:'study',room:p.room,known:true});
      const {op,q,why}=decide({soul,options,period,tendencies:weights,concern:life.concern,growth:influence(life)});
      life.turns++;life.action=op;
      if(q){
        const nearby=id=>peers.find(r=>(r.index??'avatar')===id&&adjacent(p,r));
        if(!encounter(lives,step,p,q,op,profiles,b,archive,why,null,nearby))throw Error('Nonlocal encounter');
        witness?.(p,q,op);
        heart?.meet(p,q,step,b,archive,op);
        if(op==='talk')heart?.see(peers,p,q,step,b,archive,adjacent);
        if(op==='help')notice(lives,peers,p,q,step,b,adjacent,archive);
        else if(!tell(lives,p,q,step,archive,soul))discuss?.(p,q,b);
      }else {experience(life,step,null,op,p.room,false,null,undefined,soul,b);archive?.resident(p,op,why)}
      if(({visit:'Explore',help:'Help',talk:'Connect'})[op]===soul.goal)life.progress++;
      if(life.tauEntry?.status==='Pending')ask?.(p,peers);
    }
  }
}
// Keep profiles outside timelines. A timeline stores just a reference to its
// immutable social snapshot. Branches load their own writable copy lazily.
export function studentStore(db,opening,engine,families){
  db.exec('CREATE TABLE IF NOT EXISTS ps0_cast_seed(owner TEXT PRIMARY KEY,seed INTEGER NOT NULL)');
  db.exec('CREATE TABLE IF NOT EXISTS ps0_lives(id INTEGER PRIMARY KEY,owner TEXT,body TEXT)');
  const insert=db.prepare('INSERT INTO ps0_lives(owner,body) VALUES(?,?)');
  const load=db.prepare('SELECT body FROM ps0_lives WHERE owner=? AND id=?');
  const cache=new WeakMap(),enrollment=new Map();
  function promote(owner,line){
    const previous=context(owner,line),world=line.world,p=world.players[0];
    world.years=(world.years??0)+1;
    const next=opening.year(world.years),arrivals=next.actors.slice(previous.lives.length);
    families.admit(owner,line,arrivals);
    if(p.grade<12)p.grade++;else p.graduated=true;
    newSchoolYear(world,previous.district,next,previous.lives);
    cache.delete(line);
    context(owner,line,previous.lives.concat(newLives(arrivals.length))).dirty=true;
  }
  function context(owner,line,carried){
    const frame=line.world.populationFrame;
    if(cache.get(line)?.frame===frame&&cache.has(line))return cache.get(line);
    const district=opening.year(line.world.years),roster=district.actors,count=roster.length;
    if((enrollment.get(owner)?.length??0)<count)enrollment.set(owner,enrollNPCs(db,owner,count));
    const profiles=enrollment.get(owner);
    const lives=carried??(frame?JSON.parse(load.get(owner,frame).body):newLives(count));
    // Only the original cohort at enrollment (and pre-membership saves).
    const init=line.scenario==='Tau'&&!line.world.tauBook&&!line.world.years;
    if(init){
      line.world.tauBook={founders:{},sequence:0};
      for(const {index} of district.high.roster)lives[index].tauEntry={status:'Verified',community:'ps0-high'};
      for(const {index,grade} of district.middle.roster)upgrade(lives[index],grade);
      upgrade(line.world.players[0].mind,6);
    }
    db.prepare('INSERT OR IGNORE INTO ps0_cast_seed VALUES(?,?)').run(owner,randomInt(4294967296));
    const {seed}=db.prepare('SELECT seed FROM ps0_cast_seed WHERE owner=?').get(owner);
    const heart=schoolHearts(seed,(a,b)=>families.related(owner,a,b),lives,profiles,roster);
    const latest=new Map();
    function cast(campus,b){
      if(!b?.open)return [];
      const prior=latest.get(campus);
      if(prior?.day===b.day&&prior.second===b.second)return prior.cast;
      const residents=engine.npcs(0,null,b,{...campus,
        free(q,clock,slot){
          // Preserve opening meetings with the familiar cast.
          if(slot.type==='arrival'&&q.index<23&&clock.second<28425)return q;
        },
        destination(q){return lives[q.index].club}
      });
      latest.set(campus,{day:b.day,second:b.second,cast:residents});
      return residents;
    }
    function discuss(p,q,b,manual=false){
      if(line.scenario!=='Tau'||!b.open)return;
      const student=pose=>pose.index==null?{pose,grade:pose.grade,mind:memory(pose,b),soul:pose.soul}:
        {pose,grade:roster[pose.index].grade,mind:lives[pose.index],soul:profiles[pose.index].soul};
      return mention(student(p),student(q),b,ctx.archive,manual,ctx.years);
    }
    const ctx={frame,lives,profiles,cast,district,years:line.world.years,castSeed:seed,dirty:init,
      member(pose){
        return pose.index==null?{pose,avatar:pose,grade:pose.grade,mind:pose.mind,soul:pose.soul}:
          {pose,grade:roster[pose.index].grade,mind:lives[pose.index],soul:profiles[pose.index].soul};
      },
      membership(world){
        const avatar=world.players[0];
        return {book:world.tauBook,scenario:line.scenario,archive:ctx.archive,
          find(id){const q=id==='avatar'?avatar:district.middle.byId.get(id)??district.high.byId.get(id);return q&&ctx.member(q)},
          near(p,q){return p.pose.room==='kitchen'?q.pose.room==='kitchen'&&families.related(owner,p.pose.id,q.pose.id):
            world.broadcast.open&&adjacent(p.pose,q.pose)}};
      },
      shareTau(p,q,b){return discuss(p,q,b,true)},
      canInvite(p,q,b){return line.scenario==='Tau'&&b.open&&p.mode==='Live'&&!p.observing&&q?.index!=null&&
        adjacent(p,q)&&canShare(ctx.member(p),ctx.member(q),b)},
      middle(b,p){
        if(p.graduated)return [];
        return cast(p.grade>=9?district.high:district.middle,b).filter(q=>together(p,q)&&canSee(p,q.x,q.y,14)).map(q=>{
          if(q.teacher)return {...q,line:'Have a question? Put your hand up.',thanks:'Back to your seat, please.'};
          if(q.line)return q;
          const life=lives[q.index];
          const [request,task,thanks]=projects[profiles[q.index].soul.interest];
          const greeting=life.bonds.avatar?'Good to see you again! ':'';
          return {...q,line:greeting+request,task,thanks};
        });
      },
      offer,
      pull:heart.pull,
      canAsk:heart.canAsk,
      canReply:heart.canReply,
      age(p,t,b){heart.age(p,t,b,ctx.archive)},
      meet(p,q,t,op,share,game){
        if(q.index==null)return;
        // Avatar Auto acts before the resident turn.
        fade(lives[q.index],t);
        if(!encounter(lives,t,p,q,op,profiles,p.schoolNow,ctx.archive,null,p.log[0].text))throw Error('Nonlocal student');
        const result=heart.meet(p,q,t,p.schoolNow,ctx.archive,op,game);
        if(op==='talk')heart.see(ctx.middle(p.schoolNow,p),p,q,t,p.schoolNow,ctx.archive,adjacent);
        ctx.dirty=true;
        if(result)return {result};
        if(op==='help'){
          notice(lives,ctx.middle(p.schoolNow,p),p,q,t,p.schoolNow,adjacent,ctx.archive);
        }else if(p.mode==='AI'||share){
          if(!tell(lives,p,q,t,ctx.archive,p.soul,p.mode==='Live')&&authorizedTau(p))discuss(p,q,p.schoolNow);
        }else{
          const {soul}=profiles[q.index];
          const heard=permits(soul,'talk')&&choices.avoid.indexOf(soul.avoid)-1!==q.room?
            tell(lives,q,p,t,ctx.archive,soul)??discuss(q,p,p.schoolNow):undefined;
          return {heard,offer:offer(p,q,t),game:heart.canAsk(p,q)||undefined,reply:heart.canReply(p,q,t)||undefined,
            tauShare:ctx.canInvite(p,q,p.schoolNow)||undefined};
        }
      },
      turn(world,b,t,period){
        const avatar=world.players[0];
        for(const campus of [district.middle,district.high]){
          const present=!avatar.graduated&&campus===(avatar.grade>=9?district.high:district.middle);
          const poses=cast(campus,b);
          const meeting=line.scenario==='Tau'&&ctx.membership(world);
          function ask(p,peers){
            approach(meeting,b,ctx.member(p),peers.filter(q=>!q.teacher&&q!==p&&adjacent(p,q)).map(ctx.member));
          }
          if(meeting){
            if(present&&authorizedTau(avatar)){
              ask(avatar,poses);considerTau(ctx.member(avatar),b,ctx);
            }
            for(const pose of poses)if(!pose.teacher)considerTau({pose,grade:roster[pose.index].grade,
              mind:lives[pose.index],soul:profiles[pose.index].soul},b,ctx);
          }
          if(b.second<52800&&b.second+713>=52800){
            for(const q of campus.roster)fade(lives[q.index],t);
            planClubs(campus,profiles,lives,ctx.archive,poses);
          }
          runStudents({profiles,lives,cast:poses,b,step:t,period,heart,ask:meeting?ask:null,discuss:meeting?discuss:null,archive:ctx.archive,avatar:present?avatar:null,
            witness(p,q,op){if(q===avatar)engine.greet(avatar,p,t)}});
        }
        ctx.dirty=true;
      }
    };
    cache.set(line,ctx);return ctx;
  }
  function attach(owner,line,world,archive){
    const students=context(owner,line);
    Object.defineProperty(world.players[0],'districtStudent',{value:true,configurable:true});
    Object.defineProperty(world.players[0],'districtPlan',{value:students.district.avatarPlan,configurable:true});
    students.archive=archive;
    students.legacyReplay=world===line.world&&line.time<=line.silentUntil&&line.time<=line.growthFrom;
    Object.defineProperty(world.players[0],'episode',{value:archive?.avatar,configurable:true});
    Object.defineProperty(world,'residents',{value:students,configurable:true});
    return students;
  }
  function flush(owner,line){
    const ctx=cache.get(line);
    if(ctx?.dirty){
      ctx.frame=line.world.populationFrame=insert.run(owner,JSON.stringify(ctx.lives)).lastInsertRowid;
      ctx.dirty=false;
    }
  }
  // Old comparisons shared immutable Tau snapshots. Never edit those rows.
  function traditionalFrame(owner,id){
    const lives=JSON.parse(load.get(owner,id).body);
    for(const life of lives)delete life.tauEntry;
    return insert.run(owner,JSON.stringify(lives)).lastInsertRowid;
  }
  return {context,attach,flush,promote,traditionalFrame};
}
// Goal, preference and remembered company influence the next voluntary trip.
// Assign a route once before dismissal, never change lanes midway through it.
export function planClubs(campus,profiles,lives,archive,poses){
  const byIndex=archive&&new Map(poses.map(p=>[p.index,p]));
  for(const q of campus.roster){
    const {soul,weights}=profiles[q.index],life=lives[q.index];
    const options=[1,2,3,4,14,16].filter(room=>room!==choices.avoid.indexOf(soul.avoid)-1)
      .map(room=>({room,op:room===2?'help':room===16?'talk':'visit',known:life.memories.some(m=>m[3]===room)}))
      .filter(o=>permits(soul,o.op));
    const choice=decide({soul,options,tendencies:weights,period:'Clubs',growth:influence(life)});
    life.club=choice.room;
    archive?.resident(byIndex.get(q.index),'Club choice',choice.why,null,false,null,null,'Destination: room '+choice.room);
  }
}
