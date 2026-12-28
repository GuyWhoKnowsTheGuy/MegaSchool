// AGPL-3.0-only • Isolated ordinary school worlds, not alternate gameplay.
import {studentStore} from './population.mjs';
import {schools,observeHigh} from './ps0-high.mjs';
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
  if(!b.open)return instant(b.next,27000);
  if(trip&&!trip.override&&trip.step<trip.path.length)return line.time+1000;
  const slice=34200/48,elapsed=b.second-27000;
  const nextTick=Math.ceil((Math.floor(elapsed/slice)+1)*slice);
  return Math.min(bell(line.time),line.time+(nextTick-elapsed)*1000);
}
const active=book=>book.lines[book.active];
const target=(line,now)=>line.trip?.to??(line.anchor?Math.max(line.time,line.anchor.at+1000*Math.floor((now-line.anchor.wall)/1000)):line.time);
const clockFields={unlock:['key'],lock:[],bell:[],day:[],week:[],set:['date'],pause:[],resume:[],save:[],live:[],reset:[],switch:['index'],restore:['index']};
export function district(db,engine,check,secret=process.env.SCHOOL_PS0_KEY){
  const campuses=schools(engine.npcs(0),engine.school.doors);
  const students=studentStore(db,campuses,engine);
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
  for(const {owner,body} of journals.all(districtId)){
    try{
      const book=JSON.parse(body);
      if(hosted)check(active(book).world.players.length===1 && Array.isArray(book.saves));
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
    try{students.flush(owner,active(book));save.run(owner,JSON.stringify(book))}
    catch(e){faults.add(owner);live.delete(owner);throw e}
  }
  function fresh(profile,now,time,anchor){
    // Enrollment starts here, not months ago. Align both cameras to the
    // server's whole second; no pre-enrollment student decisions to replay.
    const world=engine.fresh(profile,time,now);
    if(!hosted)share(world.players[0],profile);
    const line={time,world,anchor,history:[]};
    students.context(profile.auth,line);
    remember(profile.auth,line);return line;
  }
  function liveStart(profile,now){
    const time=Math.floor(now/1000)*1000;
    return fresh(profile,now,time,{wall:time,at:time});
  }
  function run(owner,book,now,budget){
    const line=active(book),to=target(line,now);
    if(line.time<to){
      line.world=structuredClone(line.world);
      students.attach(owner,line,line.world);
      const deadline=hosted?performance.now()+12:Infinity;
      while(line.time<to&&budget--){
        line.time=Math.min(to,nextStep(line));engine.sync(line.world,line.time);
        if(performance.now()>=deadline)break;
      }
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
      branch({history,world,time:frame.time,anchor:null,trip:{from:frame.time,to,running:!!line.anchor}});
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
    if(a.op==='psHigh'||a.op==='psFollow'){
      const campus=a.op==='psHigh'?campuses.high:campuses.middle;
      if(campus===campuses.middle)check(god(owner,now));
      check(Object.keys(a).every(k=>['op','realm','follow','init'].includes(k)));
      check(a.init===undefined||typeof a.init==='boolean');
      const book=live.get(owner);check(book,'Open Schoolverse to start the district.');
      const line=current(owner,book,now);
      const cast=students.context(owner,line).cast(campus,schoolTime(line.time));
      const view=observeHigh(line.time,a,check,campus,cast,engine.school);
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
    if(!hosted&&!line.trip&&changed(line.world.players[0],profile)){
      line.world=structuredClone(line.world);share(line.world.players[0],profile);
      remember(owner,line);persist(owner,book);
    }
    if(summary)return {time:clockLabel(schoolTime(line.time).second)};
    if(a.op)check(!line.trip&&line.time===target(line,now),'Wait for the simulation to finish.');
    const clock=a.op==='psClock';
    if(clock){
      control(owner,book,a,now,profile);
      if(active(book)!==line)book.revision=(book.revision??0)+1;
      line=active(book);
      if(line.trip?.to===line.time)run(owner,book,now,0);
    }
    const world=structuredClone(line.world),p=world.players[0];
    students.attach(owner,line,world);
    if(!hosted)share(p,profile);
    engine.sync(world,line.time);
    const state=practice?engine.practice(world,a,now,owner+':'+(appointment??'local')+':'+(book.revision??0)):engine.play(world,clock?{}:a,now);
    if(a.op&&!practice){
      if(!clock){line.world=world;remember(owner,line)}
      persist(owner,book);
      if(!hosted&&['soul','answer','later'].includes(a.op))share(profile,p);
    }
    const end=target(line,now),from=line.trip?.from??line.anchor?.at??line.time;
    const ps0={active:true,students:561,highStudents:825,revision:book.revision??0,time:state.time,stamp:stamp(line.time),target:stamp(end),
      hosted,enabled,god:god(owner,now),running:!!line.anchor,progress:end===line.time?1:(line.time-from)/(end-from)};
    if(ps0.god)Object.assign(ps0,{line:book.active,lines:book.lines.map(l=>stamp(l.time)),saves:book.saves.map(l=>stamp(l.time))});
    const wing=state.me.wing??1;
    state.lockers=campuses.middle.lockers.filter(l=>l.wing===wing);
    return {...state,ps0,evilleTime:clockLabel(schoolTime(now).second)};
  }
  return {request,tick};
}
