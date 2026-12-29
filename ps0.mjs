// AGPL-3.0-only • Isolated ordinary school worlds, not alternate gameplay.
import {studentStore} from './population.mjs';
import {tauView,enterTau,setTauAuto} from './ps0-tau.mjs';
import {districtFamilies,familyChange} from './ps0-families.mjs';
import {recollection} from './ps0-memory.mjs';
import {studentAnswers,tendencies} from './reflections.mjs';
import {growthView} from './ps0-growth.mjs';
const avatarGrowth=p=>growthView(p.mind,tendencies(p.answers),p.soul);
import {episodes} from './ps0-episodes.mjs';
import {courses,supper,tableView,supperSlot} from './ps0-supper.mjs';
import {progress,phone,reply} from './ps0-membership.mjs';
import {residentView,concernView,memory} from './school-mind.mjs';
import {schoolYears,observeHigh} from './ps0-high.mjs';
import {schoolTime,timetable,clockLabel} from './broadcast.mjs';
const genesis=Date.parse('2026-08-24T12:30Z');
const dispositions=['goal','interest','social','conflict','avoid','values'];
function share(to,from){
  for(const k of dispositions)to.soul[k]=from.soul[k];
  to.answers=structuredClone(from.answers);to.nextPrompt=from.nextPrompt;
}
function changed(p,profile){
  return dispositions.some(k=>p.soul[k]!==profile.soul[k])||p.nextPrompt!==profile.nextPrompt||
    JSON.stringify(p.answers)!==JSON.stringify(profile.answers);
}
const restricted=['enroll','ackRegistration','share','replaceInvite','schools','schoolVote','nominateSchool','advanceGrade'];
const DAY=86400000;
// schoolTime.day advances only at 07:30 on an actual school day.
function schoolYear(time){
  const date=new Date(schoolTime(time).day*DAY).toISOString();
  return Number(date.slice(0,4))-Number(date.slice(5,10)<'08-24');
}
const stamp=time=>{
  const {date,second}=schoolTime(time);
  return date+'T'+new Date(second*1000).toISOString().slice(11,19);
};
// Map a civil Chicago date to an instant. Reject DST gaps and invalid dates.
function instant(date,second){
  const label=date+'T'+new Date(second*1000).toISOString().slice(11,19);
  const utc=Date.parse(label+'Z');
  return [5,6].map(n=>utc+n*3600000).find(time=>Number.isFinite(time)&&stamp(time)===label);
}
function bell(time){
  const b=schoolTime(time);
  if(!b.open)return instant(b.next,27000);
  return time+1000*(timetable(1).find(slot=>slot.end>b.second).end-b.second);
}
// All moving seconds, bell transitions and economy/Auto ticks go through sync.
// Between these boundaries the ordinary engine has no state transition.
function nextStep(line){
  const b=schoolTime(line.time),trip=line.world.players[0].routine;
  if(!b.open){
    const next=courses.find(s=>s>b.second);
    if(next&&Date.parse(b.date)/DAY===b.day)return line.time+(next-b.second)*1000;
    return instant(b.next,27000);
  }
  if(trip&&!trip.override&&trip.step<trip.path.length)return line.time+1000;
  const slice=34200/48,elapsed=b.second-27000;
  const nextTick=Math.ceil((Math.floor(elapsed/slice)+1)*slice);
  return Math.min(bell(line.time),line.time+(nextTick-elapsed)*1000);
}
const active=book=>book.lines[book.active];
const target=(line,now)=>line.trip?.to??(line.anchor?Math.max(line.time,line.anchor.at+1000*Math.floor((now-line.anchor.wall)/1000)):line.time);
const clockFields={pair:[],unlock:['key'],lock:[],bell:[],day:[],week:[],set:['date'],pause:[],resume:[],save:[],live:[],reset:[],switch:['index'],restore:['index']};
export function district(db,engine,check,secret=process.env.SCHOOL_PS0_KEY){
  const campuses=schoolYears(engine.npcs(0),engine.school.doors);
  const enrollment=line=>campuses.year(line.world.years);
  const families=districtFamilies(db,campuses);
  const students=studentStore(db,campuses,engine,families);
  const archive=episodes(db);
  function local(owner,line,world,ctx){
    const b=world.broadcast,p=world.players[0],meeting=ctx.membership(world);
    let me=ctx.member(p),others=[];
    if(b.open)others=ctx.middle(b,p).filter(q=>!q.teacher).map(ctx.member);
    else if(supperSlot(b)>=0)families.tables(owner,line,p,group=>{
      const table=group.map((q,x)=>({...ctx.member(q),pose:{id:q===p?'avatar':q.id,index:q.index,name:q.name,look:q.look,room:'kitchen',x,y:0}}));
      [me,...others]=table;
    },true);
    return [meeting,b,me,others];
  }
  function status(line,ctx,person,own=false){
    const v=tauView(line,person.grade,person.mind,own);
    if(v?.joined)v.progress=progress(ctx.membership(line.world),person);
    return v;
  }
  db.exec('CREATE TABLE IF NOT EXISTS ps0_main(owner TEXT PRIMARY KEY, body TEXT NOT NULL)');
  // Immutable post-command states. Branches reference a prefix; replay only the
  // ordinary scheduled steps after the last action, never resubmit a command.
  db.exec('CREATE TABLE IF NOT EXISTS ps0_frames(id INTEGER PRIMARY KEY,owner TEXT,body TEXT)');
  const insert=db.prepare('INSERT INTO ps0_frames(owner,body) VALUES(?,?)');
  const read=db.prepare('SELECT body FROM ps0_frames WHERE owner=? AND id=?');
  function remember(owner,line){
    students.flush(owner,line);
    const id=insert.run(owner,JSON.stringify(line.world)).lastInsertRowid;
    if(line.history.at(-1)?.time===line.time)line.history.pop();
    line.history.push({time:line.time,id});
  }
  const save=db.prepare('INSERT OR REPLACE INTO ps0_main VALUES(?,?)');
  const live=new Map(),faults=new Set(),until=new Map();
  // A hosted school belongs to the district, never to an account or a local preview.
  const hosted=engine.hosted===true,districtId='district:PS0';
  const enabled=hosted||(typeof secret==='string'&&secret.length>=16);
  const god=(owner,now)=>hosted?owner===districtId:enabled&&until.get(owner)>now;
  const journals=db.prepare('SELECT owner,body FROM ps0_main WHERE owner '+(hosted?'=':'<>')+' ?');
  function separateComparisons(owner,book){
    const mixed=[...book.lines,...book.saves].filter(l=>l.scenario==='Traditional'&&l.world.tauBook);
    if(!mixed.length)return;
    const frames=new Map(),populations=new Map();
    function separate(world){
      delete world.tauBook;
      const id=world.populationFrame;
      if(!populations.has(id))populations.set(id,students.traditionalFrame(owner,id));
      world.populationFrame=populations.get(id);
    }
    db.exec('SAVEPOINT separate_pairs');
    try{
      for(const line of mixed){
        separate(line.world);
        for(const f of line.history){
          if(!frames.has(f.id)){
            const w=JSON.parse(read.get(owner,f.id).body);separate(w);
            frames.set(f.id,insert.run(owner,JSON.stringify(w)).lastInsertRowid);
          }
          f.id=frames.get(f.id);
        }
      }
      save.run(owner,JSON.stringify(book));db.exec('RELEASE separate_pairs');
    }catch(e){db.exec('ROLLBACK TO separate_pairs; RELEASE separate_pairs');throw e}
  }
  for(const {owner,body} of journals.all(districtId)){
    try{
      const book=JSON.parse(body);
      separateComparisons(owner,book);
      archive.resume(owner,active(book));
      if(hosted)check(active(book).world.players.length===1 && Array.isArray(book.saves));
      for(const line of [...book.lines,...book.saves]){
        families.initialize(owner,line);
        // Legacy frames have no evening decisions. Rewinding over that
        // prefix must not create unrecorded relationships on the new line.
        line.supperFrom??=Math.max(line.time,line.silentUntil??0);
        line.growthFrom??=Math.max(line.time,line.silentUntil??0);
      }
      live.set(owner,book);
    }catch{faults.add(owner)}
  }
  // Never regenerate a missing district around an existing population or vice versa.
  if(hosted){
    const existing=live.has(districtId);
    const frames=db.prepare('SELECT 1 FROM ps0_frames WHERE owner=? LIMIT 1').get(districtId);
    const profiles=db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='student_profiles'").get() &&
      db.prepare('SELECT 1 FROM student_profiles WHERE owner=?').get(districtId);
    if(existing!==!!frames || existing!==!!profiles)faults.add(districtId);
  }
  function persist(owner,book){
    db.exec('SAVEPOINT district_save');
    try{
      students.flush(owner,active(book));save.run(owner,JSON.stringify(book));archive.clear(owner);
      db.exec('RELEASE district_save');
    }catch(e){faults.add(owner);live.delete(owner);db.exec('ROLLBACK TO district_save; RELEASE district_save');throw e}
  }
  function fresh(profile,now,time,anchor,scenario='Tau'){
    // Enrollment starts here, not months ago. Align both cameras to the
    // server's whole second; no pre-enrollment student decisions to replay.
    const line={time,anchor,history:[],supperFrom:time,growthFrom:time,scenario},batch=archive.capture(profile.auth,line);
    const world=line.world=engine.fresh(profile,time,now,batch);batch.flush();
    if(!hosted)share(world.players[0],profile);
    students.context(profile.auth,line).dirty=true;
    families.enroll(profile.auth,world.players[0]);
    remember(profile.auth,line);families.initialize(profile.auth,line,true);return line;
  }
  function liveStart(profile,now){
    const time=Math.floor(now/1000)*1000;
    return fresh(profile,now,time,{wall:time,at:time});
  }
  function run(owner,book,now,budget){
    const line=active(book),to=target(line,now);
    if(line.time<to){
      line.world=structuredClone(line.world);
      const deadline=hosted?performance.now()+12:Infinity;
      archive.slice(owner,line,batch=>{
        while(line.time<to&&budget--){
          const due=line.world.tauBook?.reply;
          const before=line.time;
          line.time=Math.min(to,nextStep(line),due?instant(due.date,due.second):Infinity);
          if(schoolYear(line.time)>schoolYear(before))students.promote(owner,line);
          const ctx=students.attach(owner,line,line.world,line.time<=line.silentUntil?undefined:batch);
          const home=line.world.players[0].household,day=home.day;
          engine.sync(line.world,line.time);
          families.syncSiblings(owner,line);
          if(!line.world.broadcast.open&&line.time>line.supperFrom)supper({owner,line,world:line.world,families,ctx,b:line.world.broadcast});
          if(due&&line.time>=instant(due.date,due.second)){
            reply(...local(owner,line,line.world,ctx));ctx.dirty=true;
          }
          batch.flush();
          if(home.day!==day)families.daily(home);
          if(performance.now()>=deadline)break;
        }
      });
    }
    if(line.time<to)return true;
    if(line.trip){
      line.anchor=line.trip.running?{wall:now,at:line.time}:null;
      delete line.trip;persist(owner,book);
    }
    return false;
  }
  function tick(now=Date.now()){
    let more=false;
    for(const [owner,book] of live){
      if(faults.has(owner))continue;
      try{if(run(owner,book,now,24))more=true}
      catch{faults.add(owner);live.delete(owner)}
    }
    return more;
  }
  function control(owner,book,a,now,profile){
    const action=a.action;
    check(typeof action==='string'&&Object.hasOwn(clockFields,action));
    check(Object.keys(a).every(k=>['realm','practice','op','action','psRevision',...clockFields[action]].includes(k)));
    if(hosted)check(action!=='unlock'&&action!=='lock');
    if(action==='unlock'){
      check(enabled&&a.key===secret,'Check the local God Mode key.');until.set(owner,now+3600000);return;
    }
    check(god(owner,now),'Unlock God Mode first.');
    if(action==='lock'){until.delete(owner);return}
    const line=active(book),time=line.time,calendar=schoolTime(time);
    const select=list=>{
      check(Number.isInteger(a.index)&&a.index>=0&&a.index<list.length);return list[a.index];
    };
    function branch(copy){
      line.anchor=null;book.active=book.lines.push(copy)-1;
    }
    students.flush(owner,line);
    if(action==='save'){
      book.saves.push({...line,history:line.history.slice(),anchor:null});return;
    }
    if(action==='restore'){
      branch(structuredClone(select(book.saves)));return;
    }
    // Legacy journals cannot distinguish an initial pause from an explicit
    // pause. Only a privileged choice starts a new live branch.
    if(action==='live'){branch(liveStart(profile,now));return}
    if(action==='pair'){
      const opening=fresh(profile,now,genesis,null,'Traditional');
      opening.pair=book.lines.length;
      branch(opening);
      // Fork before introducing Tau. Persist both opening frames for rewind.
      const tau={...structuredClone(opening),scenario:'Tau'};
      students.context(owner,tau).dirty=true;
      remember(owner,tau);branch(tau);return;
    }
    if(action==='reset'){
      branch(fresh(profile,now,genesis,null));return;
    }
    if(action==='switch'){
      select(book.lines);line.anchor=null;book.active=a.index;return;
    }
    if(action==='resume'||action==='pause'){
      line.anchor=action==='resume'?{wall:now,at:time}:null;return;
    }
    let to;
    if(action==='bell')to=bell(time);
    if(action==='day'||action==='week'){
      let date=Date.parse(calendar.date)+(action==='week'?7:1)*DAY;
      while(!schoolTime(date+18*3600000).open)date+=DAY;
      to=instant(new Date(date).toISOString().slice(0,10),calendar.second);
    }
    if(action==='set'){
      check(typeof a.date==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d)?$/.test(a.date));
      const [h,m,s=0]=a.date.slice(11).split(':').map(Number);
      check(h<24&&m<60&&s<60);
      to=instant(a.date.slice(0,10),h*3600+m*60+s);
    }
    check(to>=genesis&&to<=time+31*DAY,'Start Aug 24, 2026 at 7:30 AM Chicago time or later. Travel at most 31 days ahead.');
    if(to<time){
      const history=line.history.filter(v=>v.time<=to),frame=history.at(-1);
      // Before this timeline's admission there are no past decisions.
      if(!frame){
        check(line.history[0]?.time>to);
        branch(fresh(profile,now,to,line.anchor?{wall:now,at:to}:null));return;
      }
      const world=JSON.parse(read.get(owner,frame.id).body);
      branch({history,world,scenario:line.scenario,pair:line.pair,familyRoot:line.familyRoot,supperFrom:Math.min(to,line.supperFrom),growthFrom:Math.min(to,line.growthFrom),time:frame.time,anchor:null,head:archive.prefix(owner,line.head,to),silentUntil:to,
        trip:{from:frame.time,to,running:!!line.anchor}});
      return;
    }
    line.trip={from:time,to,running:!!line.anchor};line.anchor=null;
  }
  // Both schools sample the same completed second between background ticks.
  function current(owner,book,now){
    const line=active(book);
    if(!line.trip&&target(line,now)-line.time<=2000)run(owner,book,now,2);
    return line;
  }
  // Join on explicit God Mode snapshots only. Never fill in a missing cut or
  // pass a comparison back into a mind. Read each relevant date once.
  function compare(owner,line,subject,mind,name){
    const view=recollection(mind,name),dates=new Map();
    // Resolve at most six original contributions. Do not disclose the
    // contributor’s other actions, reason or reaction to the witness.
    for(const [i,r] of (mind?.reports??[]).entries()){
      if(!r.citation)continue;
      const [actor,second]=r.citation;
      const {events}=archive.read(owner,line,actor,r.date,false,new Set([second]));
      const recipient=(r.helper.index===(actor?actor-1:'avatar')?r.peer:r.helper).name;
      const cut=events.find(e=>e.type===(actor?'help':'ContributionRecorded')&&e.peer?.name===recipient);
      if(cut)view.reports[i].recorded={claim:`${cut.name} helped ${cut.peer.name}`,second};
    }
    for(const [i,m] of view.memories.entries()){
      if(!m.belief)continue;
      const trace=mind.memories[i],stamp=Math.abs(trace[7]);
      if(!Number.isInteger(stamp))continue;
      const date=new Date(stamp*1000).toISOString().slice(0,10);
      if(!dates.has(date))dates.set(date,[]);
      const type=subject===0?'ContributionRecorded':trace[7]<0?'received-help':'help';
      dates.get(date).push({m,type,second:stamp%86400,peer:trace[1]==='avatar'?line.world.players[0].name:m.peer});
    }
    for(const [date,items] of dates){
      const seconds=new Set(items.map(v=>v.second));
      const {events}=archive.read(owner,line,subject,date,false,seconds);
      for(const {m,type,second,peer} of items){
        const cut=events.find(e=>e.second===second&&e.peer?.name===peer&&e.type===type);
        if(cut)m.recorded={date,second,type:cut.type,peer:cut.peer.name};
      }
    }
    return view;
  }
  function inspect(owner,book,now,a){
    check(Object.keys(a).every(k=>['realm','op','follow','high','psRevision','inspect'].includes(k)));
    const line=current(owner,book,now);check(line.time===target(line,now));
    const district=enrollment(line),campus=a.high?district.high:district.middle;
    const peerName=i=>i==='avatar'?'District avatar':district.actors[i]?.name;
    const avatarPeer=id=>district.byId.get(id)?.name;
    const revision=book.revision??0,student=campus.byId.get(a.follow);
    const avatar=a.follow==='avatar'&&!a.high;
    check((student||avatar)&&a.psRevision===revision&&!active(book).trip);
    const house=families.view(owner,line,a.follow);
    const context=students.context(owner,line),b=schoolTime(line.time);
    if(avatar)return {id:'avatar',house,revision,stamp:stamp(line.time),tau:status(line,context,context.member(line.world.players[0])),
      growth:avatarGrowth(line.world.players[0]),...compare(owner,line,0,line.world.players[0].mind,avatarPeer)};
    const {index,name,id,grade}=student,{soul,weights,answers}=context.profiles[index];
    const {goal,interest,social,avoid,conflict}=soul;
    const life=context.lives[index],pose=context.cast(campus,b).find(q=>q.id===id);
    return {id,name,grade,house,revision,stamp:stamp(line.time),tau:status(line,context,context.member(student)),goal,interest,social,avoid,conflict,weights:{...weights},
      growth:growthView(life,weights,soul),answers:studentAnswers(name,answers),progress:life.progress,turns:life.turns,
      concern:concernView(life),thought:residentView(life.thought,b,pose?.room),decision:archive.decision(owner,line,index+1),
      acquaintances:Object.entries(life.bonds).map(([i,count])=>({name:peerName(i),count})).sort((a,b)=>b.count-a.count),
      ...compare(owner,line,index+1,life,peerName)};
  }
  function request(profile,a,now,summary,appointment){
    if(hosted){
      check(Number.isSafeInteger(appointment)&&appointment>0);
      profile={auth:districtId,name:'River',look:0};
    }
    const owner=profile.auth;
    check(!faults.has(owner),'P.S. 0 save unavailable. Original journal retained.');
    check(!restricted.includes(a.op));
    const practice=a.practice||a.op==='rehearse'||a.op==='leavePractice';
    check(!practice||a.op!=='psClock');
    if(a.op==='psReplay'){
      check(Object.keys(a).every(k=>['op','realm','follow','high','date','psRevision'].includes(k)));
      const book=live.get(owner);check(book);
      const revision=book.revision??0;
      check(a.psRevision===undefined||a.psRevision===revision);
      check(a.date===undefined||typeof a.date==='string'&&/^\d{4}-\d\d-\d\d$/.test(a.date));
      check(a.high===undefined||a.high===true&&a.follow!==undefined);
      const line=active(book);check(!line.trip);
      let subject=0,name=line.world.players[0].name;
      if(a.follow!==undefined){
        check(god(owner,now));
        const student=enrollment(line).byId.get(a.follow);check(student);
        check(a.high?student.grade>=9:!campuses.high.byId.has(a.follow));
        subject=student.index+1;name=student.name;
      }
      return {revision,name,...archive.read(owner,line,subject,a.date)};
    }
    if(a.op==='psHigh'||a.op==='psFollow'){
      const personal=a.op==='psFollow';
      if(personal)check(god(owner,now));
      check(a.high===undefined||(personal&&a.high===true));
      if(personal&&a.inspect===true){
        const book=live.get(owner);check(book);
        return inspect(owner,book,now,a);
      }
      check(Object.keys(a).every(k=>['op','realm','follow','init','high'].includes(k)));
      check(a.init===undefined||typeof a.init==='boolean');
      const book=live.get(owner);check(book,'Open Schoolverse to start the district.');
      const line=current(owner,book,now);
      const context=students.context(owner,line),b=schoolTime(line.time);
      const campus=!personal||a.high?context.district.high:context.district.middle;
      const view=observeHigh(line.time,a,check,campus,context.cast(campus,b),engine.school);
      if(personal)view.revision=book.revision??0;
      view.years=line.world.years??0;
      if(a.init){
        const p=line.world.players[0];view.enrolled=!p.graduated&&(p.grade>=9)===(campus===context.district.high);
        if(personal&&a.high&&view.years)view.graduates=context.district.actors.filter(q=>q.graduated).map(({id,name})=>({id,name}));
      }
      if(personal&&view.focus){
        const {index}=campus.byId.get(view.focus.id);
        view.focus.thought=residentView(context.lives[index].thought,b,view.focus.room);
        view.focus.concern=concernView(context.lives[index]);
      }
      const advancing=line.time<target(line,now);
      if(view.traffic&&line.anchor&&!advancing){
        view.traffic.elapsed+=Math.max(0,(now-line.anchor.wall+line.anchor.at-line.time)/1000);
      }
      return {...view,stamp:stamp(line.time),running:!!line.anchor,advancing};
    }
    let book=live.get(owner);
    if(!book){
      book={active:0,lines:[liveStart(profile,now)],saves:[]};
      persist(owner,book);live.set(owner,book);
    }
    if(a.op||practice)check(a.psRevision===undefined||a.psRevision===(book.revision??0),
      'Timeline changed. Reload before continuing.');
    let line=current(owner,book,now);
    if(!hosted&&!line.pair&&!line.trip&&changed(line.world.players[0],profile)){
      line.world=structuredClone(line.world);share(line.world.players[0],profile);
      remember(owner,line);persist(owner,book);
    }
    if(summary)return {time:clockLabel(schoolTime(line.time).second),grade:line.world.players[0].grade,graduated:line.world.players[0].graduated};
    if(a.op)check(!line.trip&&line.time===target(line,now),'Wait for the simulation to finish.');
    const clock=a.op==='psClock';
    if(clock){
      control(owner,book,a,now,profile);
      if(active(book)!==line)book.revision=(book.revision??0)+1;
      line=active(book);
      if(line.trip?.to===line.time)run(owner,book,now,0);
    }
    if(line.scenario==='Tau'&&!line.world.tauBook)students.context(owner,line);
    const world=structuredClone(line.world),p=world.players[0];
    check(!p.graduated||!practice&&(!a.op||clock),'Graduated. Use Schoolverse to observe or revisit an earlier timeline.');
    const batch=a.op&&!clock&&!practice?archive.capture(owner,line):null;
    const ctx=students.attach(owner,line,world,batch);
    if(!hosted&&!line.pair)share(p,profile);
    engine.sync(world,line.time);
    const dinner=a.op==='psSupper';
    if(dinner){
      check(!practice&&a.psRevision===(book.revision??0)&&Object.keys(a).every(k=>['op','realm','psRevision','practice','date','slot','id','decline'].includes(k)));
      supper({owner,line,world,families,ctx,b:world.broadcast,action:a,check});
    }
    const tau=a.op==='psTau';
    let recipient;
    if(tau){
      const setting=a.action==='auto';
      const verification=['show','scan','attest','refuse'].includes(a.action);
      const fields=a.action==='show'?['id']:a.action==='attest'?['id','code','alias','band','sex']:['id','code'];
      check(!practice&&line.scenario==='Tau'&&a.psRevision===(book.revision??0)&&!p.inactive&&!p.graduated&&
        Object.keys(a).every(k=>['op','realm','practice','psRevision','action',...(verification?fields:[setting?'enabled':a.action==='share'?'id':'link'])].includes(k)));
      check(setting||p.mode==='Live'&&!p.observing,'Go Live before choosing.');
      if(setting){
        check(typeof a.enabled==='boolean'&&a.enabled!==(p.mind?.tauEntry?.auto??false));
        setTauAuto({pose:p,mind:memory(p,world.broadcast)},world.broadcast,batch,a.enabled);
      }else if(verification){
        check(phone(...local(owner,line,world,ctx),a),'Check the current QR and meet in person with an eligible student.');
        ctx.dirty=true;
      }else if(a.action==='share'){
        recipient=ctx.middle(world.broadcast,p).find(q=>q.id===a.id);
        check(ctx.canInvite(p,recipient,world.broadcast),'Talk to a nearby student you haven’t invited.');
      }else check(enterTau({pose:p,mind:p.mind,grade:p.grade},world.broadcast,ctx,a),
        'Go Live and check your current Tau invitation.');
    }
    const command=recipient?{op:'talk',id:recipient.id}:clock||dinner||tau?{}:a;
    const state=practice?engine.practice(world,a,now,owner+':'+(appointment??'local')+':'+(book.revision??0)):engine.play(world,command,now);
    if(recipient){
      check(ctx.shareTau(p,recipient,world.broadcast),'The invitation wasn’t delivered.');
      state.report={tauDelivered:true};
    }
    if(a.op&&!practice){
      if(!clock){familyChange(p.household,a);batch.flush();line.world=world;remember(owner,line)}
      persist(owner,book);
      if(!hosted&&!line.pair&&['soul','answer','later'].includes(a.op))share(profile,p);
    }
    const end=target(line,now),from=line.trip?.from??line.anchor?.at??line.time;
    const district=ctx.district,campus=p.grade>=9?district.high:district.middle;
    const ps0={active:true,grade:p.grade,graduated:p.graduated,wings:campus.wings,students:district.middle.roster.length+Number(p.grade<9),
      highStudents:district.high.roster.length+Number(p.grade>=9&&!p.graduated),revision:book.revision??0,time:state.time,stamp:stamp(line.time),target:stamp(end),
      hosted,enabled,god:god(owner,now),running:!!line.anchor,progress:end===line.time?1:(line.time-from)/(end-from)};
    if(ps0.god)Object.assign(ps0,{line:book.active,scenarios:book.lines.map(l=>l.scenario??'Traditional'),pairs:book.lines.map(l=>l.pair),lines:book.lines.map(l=>stamp(l.time)),saves:book.saves.map(l=>stamp(l.time))});
    const wing=state.me.wing??1;
    if(!state.broadcast?.practice)state.me.house=families.view(owner,line,'avatar',p);
    if(!state.broadcast?.practice){
      if(state.broadcast&&!state.broadcast.open&&line.time===end)
        state.me.replay=archive.television(owner,line,state.me.replay);
      if(state.broadcast?.open&&line.time===end){
        const latest=archive.current(owner,line);
        if(latest){
          delete state.me.thinking;
          if(latest.room===p.room&&latest.wing===(p.wing??1)){
            const {type,date,second,room,look,title,text,feeling}=latest;
            state.me.thinking={type,date,second,time:clockLabel(second),room,look,title,text,feeling};
          }
        }
      }
      state.me.recollection=recollection(p.mind,id=>district.byId.get(id)?.name);
      state.me.growth=avatarGrowth(p);
      if(line.scenario==='Tau')ps0.tauAuto=p.mind?.tauEntry?.auto??false;
      if((p.mind?.tau||p.grade>6)&&line.scenario==='Tau'){
        const v=state.me.recollection.tau=status(line,ctx,ctx.member(p),true);
        if(v.joined&&p.mode==='Live'&&!p.observing&&!p.inactive&&!p.graduated&&line.time===end)
          state.me.verification=phone(...local(owner,line,world,ctx));
      }
      state.me.supper=tableView(world.broadcast,p.mind,state.me.house,p.mode==='Live'&&!p.observing&&line.time===end);
    }
    if(!state.broadcast?.practice&&p.mode==='Live'&&p.mind?.invitation&&state.broadcast?.open)
      state.me.recollection.invitation=p.mind.invitation.name;
    state.lockers=campus.lockers.filter(l=>l.wing===wing);
    return {...state,ps0,evilleTime:clockLabel(schoolTime(now).second)};
  }
  return {request,tick};
}
