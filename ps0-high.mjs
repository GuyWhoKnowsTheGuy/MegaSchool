// AGPL-3.0-only • Independent enrollment, same district bells and NPC engine.
import {timetable,schoolTime} from './broadcast.mjs';
import {together} from './population.mjs';
import {canSee} from './public/halls.js';

// Permanent IDs, names, portraits, route lanes and weekly course rotations.
const rows=[
  [101,'Ida Moss',9,2,201,3],[102,'Luca Hart',9,0,207,5],[103,'Nina Vale',9,1,215,1],
  [104,'Fin Cole',9,3,219,6],[105,'Zuri Reed',9,0,221,4],[106,'Jules Wu',9,1,229,7],
  [201,'Niko Park',10,3,233,6],[202,'Vera Snow',10,0,237,4],[203,'Anya Ruiz',10,2,242,2],
  [204,'Milo Ames',10,1,248,7],[205,'Ash Day',10,3,253,5],[206,'Opal King',10,0,258,1],
  [301,'Talia Chen',11,0,262,2],[302,'Rhys Wood',11,2,265,7],[303,'Pia Singh',11,3,271,3],
  [304,'Drew Lee',11,1,278,5],[305,'Max Lane',11,2,281,1],[306,'Lina Ray',11,0,289,6],
  [401,'Ivy Bell',12,1,294,5],[402,'Cleo Gray',12,3,301,1],[403,'Amir Ross',12,0,306,4],
  [404,'Bo Silva',12,2,313,2],[405,'Rosa West',12,1,321,6],[406,'Sage Lin',12,3,329,3]
];
const advisory=[[10,'Mx. Ford'],[13,'Mr. Price'],[14,'Ms. Cruz'],[16,'Dr. Lin']];
const faculty={1:'Ms. Brooks',4:'Dr. Huang',5:'Coach Drew',9:'Mr. Perry',11:'Dr. Diaz',12:'Ms. Roy',15:'Mr. Long'};
const first='Aster Alba Arlo Amara Amaya Bea Blake Briar Cora Callum Dara Dean Ena Emil Felix Gemma Hope Inez Jasper Jordan Keira Kit Leo Lila Marcel Maya Noor Oscar Petra Quinn Remy Sasha Theo Uma Val Wynn Xavi Yasmin Zane'.split(' ');
const last='Adler Brooks Chang Desai Evans Fischer Grant Hayes Ito Jones Kim Liu Morgan Novak Ortiz Patel Quinn Reyes Scott Tan Vega Wright Young Allen Bowen Costa Diaz Ellis Flores Gupta Hill Irwin Joy Khan Lake Moon Nash Owens Price Rivers'.split(' ');
function generated(i){return first[i%first.length]+' '+last[Math.floor(i/first.length)]}
function layout(doors,total){
  const top=[4];
  for(let x=-32;x<=48&&top.length<19;x++)if(x!==4&&doors.every(d=>Math.abs(x-d)>1))top.push(x);
  return Array.from({length:total},(_,index)=>{
    const n=index%100;
    return {number:index+1,wing:1+Math.floor(index/100),x:n<19?top[n]:n-51,y:n<19?3:26};
  });
}
function schedule(grade,rotation){
  if(grade<9)return timetable(rotation).map(slot=>slot.type==='arrival'?{...slot,room:8}:slot);
  const [room,teacher]=advisory[grade-9];
  return timetable(rotation).map(slot=>{
    if(slot.type==='arrival')return {...slot,room:[8,17,3,7][grade-9]};
    if(slot.name==='Homeroom')return {...slot,room,teacher,name:`Grade ${grade} advisory`};
    if(slot.type==='lunch'&&grade>10)return {...slot,room:17,teacher:'Commons'};
    if(slot.type==='club')return {...slot,room:[13,16,14,5][rotation%4]};
    return {...slot,teacher:faculty[slot.room]??slot.teacher};
  });
}
export function schools(base,doors){
  function make(high){
    const lockers=layout(doors,high?825:561),roster=[],plans=new Map();
    const prefix=high?'hs-':'ms-';
    for(const [g,count] of (high?[207,206,206,206]:[186,187,187]).entries()){
      const grade=g+(high?9:6),prior=rows.filter(row=>row[2]===grade);
      for(let j=0;j<count;j++){
        const i=roster.length,index=i+(high?560:0),box=lockers[i+Number(!high)];
        const old=high?prior[j]:null,friend=!high&&base[i];
        const name=old?.[1]??(friend?friend.name:generated(index));
        const id=old?'hs-'+old[0]:friend?friend.id:prefix+(1000+i);
        const lane=old?.[4]??(high?2000:1000)+i;
        const rotation=old?.[5]??(i%7+1);
        const plan=schedule(grade,rotation);
        const student={id,name,grade,index,look:old?.[3]??(friend?friend.look:i%4),mode:'NPC',lane,wing:box.wing,locker:box.number};
        if(friend)Object.assign(student,friend);
        plans.set(id,plan);roster.push(student);
      }
    }
    return {prefix,roster,lockers,sections:true,wings:lockers.at(-1).wing,
      schedule:q=>plans.get(q.id),lane:q=>q.lane,byId:new Map(roster.map(q=>[q.id,q]))};
  }
  return {middle:make(false),high:make(true)};
}
export function schoolYears(base,doors){
  const {middle,high}=schools(base,doors),actors=[...middle.roster,...high.roster];
  const register=(middle,high,actors)=>({middle,high,actors,byId:new Map(actors.map(q=>[q.id,q]))});
  const opening=register(middle,high,actors),years=new Map([[0,opening]]);
  // The append-only actor ordinal, not a locker or campus position, keys
  // profiles, bonds, family records and episode streams on every branch.
  opening.year=(age=0)=>{
    if(years.has(age))return years.get(age);
    const all=actors.map(q=>({...q,grade:q.grade+age}));
    for(let intake=1;intake<=age;intake++)for(let j=0;j<187;j++){
      const index=all.length;
      all.push({index,id:`ms-intake-${intake}-${j}`,name:`${generated(j+187)} · ${intake}`,
        grade:6+age-intake,look:index%4,lane:3000+index,mode:'NPC'});
    }
    for(const q of all)if(q.grade>12){q.graduated=true;q.grade=12;delete q.locker;delete q.wing}
    function campus(base,isHigh){
      const roster=all.filter(q=>!q.graduated&&(q.grade>=9)===isHigh).sort((a,b)=>a.grade-b.grade);
      const reserve=age<7&&isHigh===(age>=3)?1:0,plans=new Map();
      roster.forEach((q,i)=>{
        const box=base.lockers[i+reserve];q.wing=box.wing;q.locker=box.number;
        plans.set(q.id,schedule(q.grade,q.index%7+1));
      });
      return {...base,roster,byId:new Map(roster.map(q=>[q.id,q])),schedule:q=>plans.get(q.id)};
    }
    const result=register(campus(middle,false),campus(high,true),all);
    if(age>=3&&age<7)result.avatarPlan=schedule(6+age,1);
    years.set(age,result);return result;
  };
  return opening;
}
export const identity=({id,name,grade,locker,wing})=>({id,name,grade,locker,wing});
// Main NPCs are functions of the current bell, not a second mutable clock.
// Restoring the district time restores every campus pose, including pre-HS saves.
export function observeHigh(time,{follow,init},check,campus,cast,school){
  const {roster}=campus;
  const selected=follow===undefined?roster[0]:campus.byId.get(follow);
  check(selected);
  const b=schoolTime(time),plan=campus.schedule(selected);
  const slot=b.open&&plan.find(v=>b.second>=v.start&&b.second<v.end);
  const scene={open:b.open,next:b.next,period:slot?.name};
  if(init)Object.assign(scene,{school:{...school,lockers:campus.lockers},roster:roster.map(identity)});
  if(!slot)return scene;
  const p=cast.find(q=>q.id===selected.id);
  scene.wing=p.wing;scene.section=p.section;scene.locker=p.locker;
  const pose=({id,name,grade,look,room,x,y,mode,teacher,commuter,from,to,stop})=>
    ({id,name,grade,look,room,x,y,mode,teacher,commuter,from,to,stop});
  if(p.commuter!==undefined)scene.traffic={elapsed:b.second-slot.start,duration:slot.type==='club'?300:slot.end-slot.start};
  scene.focus=pose(p);
  scene.nearby=cast.filter(q=>q!==p&&together(p,q)&&canSee(p,q.x,q.y)).map(pose);
  return scene;
}
