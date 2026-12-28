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
import {canSee} from './public/halls.js';
export const newLives=count=>Array.from({length:count},()=>({turns:0,progress:0,bonds:{},memories:[]}));
export const together=(p,q)=>p.room===q.room&&(p.wing??1)===(q.wing??1)&&
  (!p.room||(p.section??p.wing??1)===(q.section??q.wing??1));
export const adjacent=(p,q)=>together(p,q)&&Math.abs(p.x-q.x)+Math.abs(p.y-q.y)<=2&&canSee(p,q.x,q.y);
function remember(life,step,peer,op,room){
  if(peer!==null)life.bonds[peer]=(life.bonds[peer]||0)+1;
  life.memories.unshift([step,peer,op,room]);
  if(life.memories.length>12)life.memories.pop();
}
export function encounter(lives,step,p,q,op){
  if(!adjacent(p,q))return false;
  if(p.index!=null)remember(lives[p.index],step,q.index??'avatar',op,p.room);
  if(q.index!=null)remember(lives[q.index],step,p.index??'avatar','received-'+op,p.room);
  return true;
}
// One ordinary Auto decision per school tick per enrolled student. Index rooms
// and three-tile hall cells first; no all-pairs scan and no remote actions.
export function runStudents({profiles,lives,cast,step,period,avatar,witness}){
  const groups=new Map();
  for(const q of cast){
    if(q.teacher)continue;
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
      const options=[],avoid=choices.avoid.indexOf(soul.avoid)-1;
      if(soul.social!=='Solo'&&p.room!==avoid){
        for(const q of peers){
          if(p===q||!adjacent(p,q))continue;
          const known=!!life.bonds[q.index??'avatar'];
          if(permits(soul,'talk'))options.push({op:'talk',known,room:p.room,q});
          if(permits(soul,'help')&&q!==avatar)options.push({op:'help',known,room:p.room,q});
        }
      }
      if(permits(soul,'visit')&&p.room!==avoid)options.push({op:'visit',room:p.room,known:false});
      if(!options.length)options.push({op:'study',room:p.room,known:true});
      const {op,q}=decide({soul,options,period,tendencies:weights});
      life.turns++;life.action=op;
      if(q){
        if(!encounter(lives,step,p,q,op))throw Error('Nonlocal encounter');
        witness?.(p,q,op);
      }else remember(life,step,null,op,p.room);
      if(({visit:'Explore',help:'Help',talk:'Connect'})[op]===soul.goal)life.progress++;
    }
  }
}
// Keep profiles outside timelines. A timeline stores just a reference to its
// immutable social snapshot. Branches load their own writable copy lazily.
export function studentStore(db,district,engine){
  db.exec('CREATE TABLE IF NOT EXISTS ps0_lives(id INTEGER PRIMARY KEY,owner TEXT,body TEXT)');
  const insert=db.prepare('INSERT INTO ps0_lives(owner,body) VALUES(?,?)');
  const load=db.prepare('SELECT body FROM ps0_lives WHERE owner=? AND id=?');
  const cache=new WeakMap(),enrollment=new Map();
  const count=district.middle.roster.length+district.high.roster.length;
  function context(owner,line){
    const frame=line.world.populationFrame;
    if(cache.get(line)?.frame===frame&&cache.has(line))return cache.get(line);
    if(!enrollment.has(owner))enrollment.set(owner,enrollNPCs(db,owner,count));
    const profiles=enrollment.get(owner);
    const lives=frame?JSON.parse(load.get(owner,frame).body):newLives(count);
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
    const ctx={frame,lives,profiles,cast,
      middle(b,p){
        return cast(district.middle,b).filter(q=>together(p,q)&&canSee(p,q.x,q.y,14)).map(q=>{
          if(q.teacher)return {...q,line:'Have a question? Put your hand up.',thanks:'Back to your seat, please.'};
          if(!q.id.startsWith('ms-'))return q;
          const life=lives[q.index];
          const [request,task,thanks]=projects[profiles[q.index].soul.interest];
          const greeting=life.bonds.avatar?'Good to see you again! ':'';
          return {...q,line:greeting+request,task,thanks};
        });
      },
      meet(p,q,t,op){
        if(q.index==null)return;
        if(!encounter(lives,t,p,q,op))throw Error('Nonlocal student');
        ctx.dirty=true;
      },
      turn(world,b,t,period){
        const avatar=world.players[0];
        for(const campus of [district.middle,district.high]){
          const middle=campus===district.middle;
          if(b.second<52800&&b.second+713>=52800)planClubs(campus,profiles,lives);
          runStudents({profiles,lives,cast:cast(campus,b),step:t,period,avatar:middle?avatar:null,
            witness(p,q,op){if(q===avatar)engine.greet(avatar,p,t)}});
        }
        ctx.dirty=true;
      }
    };
    cache.set(line,ctx);return ctx;
  }
  function attach(owner,line,world){
    const students=context(owner,line);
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
  return {context,attach,flush};
}
// Goal, preference and remembered company influence the next voluntary trip.
// Assign a route once before dismissal, never change lanes midway through it.
export function planClubs(campus,profiles,lives){
  for(const q of campus.roster){
    const {soul,weights}=profiles[q.index],life=lives[q.index];
    const options=[1,2,3,4,14,16].filter(room=>room!==choices.avoid.indexOf(soul.avoid)-1)
      .map(room=>({room,op:room===2?'help':room===16?'talk':'visit',known:life.memories.some(m=>m[3]===room)}))
      .filter(o=>permits(soul,o.op));
    life.club=decide({soul,options,tendencies:weights,period:'Clubs'}).room;
  }
}
