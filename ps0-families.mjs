// AGPL-3.0-only • District membership outlives timelines. Homes do not.
import {randomInt} from 'node:crypto';
import {household,sampleParent,parentSoul,advanceHome} from './family.mjs';

function groups(roster){
  const pool=roster.map(q=>q.id);
  for(let i=pool.length-1;i>0;i--){
    const j=randomInt(i+1);[pool[i],pool[j]]=[pool[j],pool[i]];
  }
  const families=[['avatar',...pool.splice(-randomInt(1,3))]];
  while(pool.length){
    const roll=randomInt(100);
    families.push(pool.splice(roll<48?-1:roll<88?-2:-3));
  }
  return families;
}
function log(home,text){
  const history=home.history??=[];
  history.push({day:home.day,text});if(history.length>8)history.shift();
}
function daily(home){
  log(home,`Mom: ${home.Mom.lastAction} · Dad: ${home.Dad.lastAction}`);
}
// District sync commits 48 ticks per school day. Unanchored fixtures drive days manually.
function familyDay({world}){
  return world.broadcastAnchor?Math.floor(world.tick/48):world.players[0].household.day;
}
// Record outcomes, never copies of a letter, call or private answer.
export function familyChange(home,a){
  if(a.op==='parentAnswer')log(home,`${a.parent} · Soul answer ${home[a.parent].answers.length}`);
  if(a.op==='askFee')log(home,`${a.parent} responded to a registration request`);
  if(a.op==='familyText')log(home,a.thread==='Family'?'Message sent to both parents':`Message sent to ${a.thread}`);
  if(a.op==='familyCall')log(home,`Called ${a.thread}`);
  if(a.op==='familyPick')log(home,a.answer?'Answered a call from home':'Declined a call from home');
}
// Reproducible variable wages on replay. No draw or mutation on the saved root.
function wages(seed,day){
  let x=seed+Math.imul(day,0x9e3779b9);
  return (min,max)=>{
    x=Math.imul(x^(x>>>16),0x45d9f3b);x=Math.imul(x^(x>>>16),0x45d9f3b);
    return min+(((x^(x>>>16))>>>0)%(max-min));
  };
}
export function districtFamilies(db,campuses){
  const roster=[...campuses.middle.roster,...campuses.high.roster];
  const byId=new Map(roster.map(q=>[q.id,q]));
  db.exec(`CREATE TABLE IF NOT EXISTS ps0_kin(owner TEXT PRIMARY KEY,body TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS ps0_homes(owner TEXT,root INTEGER,body TEXT NOT NULL,PRIMARY KEY(owner,root));
    CREATE TABLE IF NOT EXISTS ps0_intake(owner TEXT,actor TEXT,body TEXT NOT NULL,PRIMARY KEY(owner,actor))`);
  const kin=new Map(),cache=new WeakMap();
  function membership(owner,creating=false){
    if(kin.has(owner))return kin.get(owner);
    const row=db.prepare('SELECT body FROM ps0_kin WHERE owner=?').get(owner);
    if(!row&&(!creating||db.prepare('SELECT 1 FROM ps0_homes WHERE owner=?').get(owner)))throw Error('Missing family register');
    const families=row?JSON.parse(row.body):groups(roster);
    if(!row)db.prepare('INSERT INTO ps0_kin VALUES(?,?)').run(owner,JSON.stringify(families));
    const index=new Map();
    families.forEach((ids,i)=>ids.forEach(id=>index.set(id,i)));
    if(index.size!==roster.length+1||families.flat().length!==index.size||index.get('avatar')!==0||roster.some(q=>!index.has(q.id)))throw Error('Invalid family register');
    // Opening arrays also index immutable home snapshots; extend a copy only.
    const groupsByHome=new Map(families.map((ids,i)=>[i,ids.slice()])),roots=new Map();
    for(const {actor,body} of db.prepare('SELECT actor,body FROM ps0_intake WHERE owner=? ORDER BY rowid').iterate(owner)){
      const data=JSON.parse(body),key=data.family??actor; // legacy singleton
      if(key===actor){groupsByHome.set(key,[]);roots.set(key,data.home??data)}
      groupsByHome.get(key).push(actor);index.set(actor,key);
    }
    const result={families,index,groupsByHome,roots};kin.set(owner,result);return result;
  }
  // An immutable opening record per fresh timeline; checkpoints/rewinds share
  // its prefix, never a mutable JS object. Legacy timelines start at upgrade.
  function enroll(owner,avatar){
    const count=membership(owner,true).families[0].length-1;
    log(avatar.household,`${avatar.name} enrolled at P.S. 0 with ${count===1?'one sibling':'two siblings'}.`);
  }
  function initialize(owner,line,fresh=false){
    // A command in the opening second can replace history[0].
    const creating=line.familyRoot===undefined;
    const root=line.familyRoot??=line.history[0].id,{families}=membership(owner,creating);
    if(db.prepare('SELECT 1 FROM ps0_homes WHERE owner=? AND root=?').get(owner,root))return;
    if(!creating)throw Error('Missing household records');
    const day=familyDay(line);
    const homes=families.map((ids,i)=>{
      if(!i)return null; // Existing player household is the only source of truth.
      const home=household({},day);
      home.Mom.answers=sampleParent(randomInt);home.Dad.answers=sampleParent(randomInt);
      if(fresh)log(home,`Enrolled at P.S. 0: ${ids.map(id=>byId.get(id).name).join(', ')}.`);
      home.seed=randomInt(0x100000000);
      return home;
    });
    db.prepare('INSERT INTO ps0_homes VALUES(?,?,?)').run(owner,root,JSON.stringify(homes));
  }
  function resident(owner,line,i,day){
    const root=line.familyRoot;
    let record=cache.get(line);
    if(!record||record.root!==root){
      const row=db.prepare('SELECT body FROM ps0_homes WHERE owner=? AND root=?').get(owner,root);
      record={root,homes:JSON.parse(row.body),incoming:new Map()};cache.set(line,record);
    }
    if(typeof i==='string'&&!record.incoming.has(i))record.incoming.set(i,structuredClone(membership(owner).roots.get(i)));
    const home=record.homes[i]??record.incoming.get(i);
    while(home.day<day){advanceHome(home,home.day+1,wages(home.seed,home.day+1));daily(home)}
    return home;
  }
  function admit(owner,line,students){
    const {index,groupsByHome}=membership(owner),current=campuses.year(line.world.years).byId;
    const pool=students.filter(q=>!index.has(q.id));if(!pool.length)return;
    // Draw among single-child NPC homes still in school, without consulting Tau.
    const older=[];
    for(const [key,ids] of groupsByHome){
      const q=current.get(ids[0]);
      if(key!==0&&ids.length===1&&q&&!q.graduated&&q.grade>6&&q.grade<=10)older.push(key);
    }
    const take=items=>items.splice(randomInt(items.length),1)[0];
    const put=db.prepare('INSERT INTO ps0_intake VALUES(?,?,?)');
    while(pool.length){
      const q=take(pool),roll=randomInt(100);
      if(roll<35&&older.length){put.run(owner,q.id,JSON.stringify({family:take(older)}));continue}
      const twin=roll>=90&&pool.length?take(pool):null;
      // Admission precedes sync at the opening bell.
      const home=household({},familyDay(line)+1);
      home.Mom.answers=sampleParent(randomInt);home.Dad.answers=sampleParent(randomInt);
      home.seed=randomInt(0x100000000);log(home,`Enrolled at P.S. 0: ${q.name}${twin?', '+twin.name:''}.`);
      put.run(owner,q.id,JSON.stringify({family:q.id,home}));
      if(twin)put.run(owner,twin.id,JSON.stringify({family:q.id}));
    }
    kin.delete(owner);
  }
  function view(owner,line,id,avatar=line.world.players[0]){
    const {groupsByHome,index}=membership(owner),i=index.get(id),family=`home-${i}`;
    const current=campuses.year(line.world.years).byId;
    const children=groupsByHome.get(i).filter(id=>id==='avatar'||current.has(id)).map(id=>{
      if(id==='avatar')return {id,name:avatar.name,grade:avatar.grade,locker:avatar.graduated?undefined:1,graduated:avatar.graduated};
      const {name,grade,locker,graduated}=current.get(id);return {id,name,grade,locker,graduated};
    });
    const home=i===0?avatar.household:resident(owner,line,i,familyDay(line));
    const parents=['Mom','Dad'].map(role=>({id:`${family}:${role}`,...parentSoul(role,home[role])}));
    const {cash,debt,bills,assets,learning=0,married}=home;
    return {id:family,children,parents,married,cash,debt,bills,assets,learning,history:structuredClone(home.history??[])};
  }
  function tables(owner,line,avatar,visit,playerOnly){
    const {groupsByHome}=membership(owner),current=campuses.year(line.world.years).byId;
    (playerOnly?[groupsByHome.get(0)]:groupsByHome).forEach((ids,i)=>{
      if(ids.length<2)return;
      const members=ids.map(id=>id==='avatar'?avatar:current.get(id)).filter(q=>q&&!q.graduated&&!q.inactive);
      if(members.length>=2)visit(members,i===0?avatar.household:resident(owner,line,i,familyDay(line)));
    });
  }
  function syncSiblings(owner,line){
    const avatar=line.world.players[0],day=familyDay(line);
    if(!avatar.graduated||avatar.household.day>=day)return;
    const current=campuses.year(line.world.years).byId;
    if(membership(owner).groupsByHome.get(0).some(id=>{
      const q=current.get(id);return q&&!q.graduated&&!q.inactive;
    }))advanceHome(avatar.household,day);
  }
  return {initialize,enroll,admit,view,daily,tables,syncSiblings,related:(owner,a,b)=>{
    const {index}=membership(owner);return index.has(a)&&index.get(a)===index.get(b);
  }};
}
