// AGPL-3.0-only. Private rosters are not campus registry entries.
import { randomBytes, createHash } from 'node:crypto';
const random = () => randomBytes(24).toString('hex');
const hash = key => createHash('sha256').update(key).digest('hex');
const names=['Bell Family Academy','Test Private School 1'];
const normalize=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
export const reservedSchool=name=>names.some(n=>normalize(n)===normalize(name)) ||
  /^ps0(?:(?:middle|high)?school|middle|high|district)?$/.test(normalize(name));
const day = 86400000;
const allowed = new Set(['observe','takeControl','ditch','attend','raiseHand','thought','rehearse','nextBell','leavePractice','ackRegistration','move','locker','talk','help','wave','dismiss','mode','soul','answer','later',
  'familyText','familyCall','familyPick','familyEnd','familySpeak','familyRead','parentAnswer','askFee',
  'optIn','optOut','pitch','sell','offer','hire','work','buy','allocation','listStall','create','join','leave','project','stand','vote']);

export function privateSchools(db,{check,checkName,fresh,play,tick}) {
  db.exec('CREATE TABLE IF NOT EXISTS private_schools(slot INTEGER PRIMARY KEY, body TEXT NOT NULL)');
  const select=db.prepare('SELECT body FROM private_schools ORDER BY slot');
  const write=db.prepare('INSERT OR REPLACE INTO private_schools VALUES(?,?)');
  const save=s=>write.run(s.slot,JSON.stringify(s));
  const all=()=>select.all().map(row=>JSON.parse(row.body));
  function initialize(slot,name){
    save({slot,name,id:random(),members:[],world:fresh()});
  }
  if(!all().length){
    db.exec('BEGIN');
    try {
      names.forEach((name,i)=>initialize(i+1,name));db.exec('COMMIT');
    } catch(e){db.exec('ROLLBACK');throw e;}
  }
  function find(id){const s=all().find(x=>x.id===id);check(s);return s;}
  function issue(s,kind,row={}){
    const token=random(),id=row.id||random(),expires=Date.now()+day;
    if(!row.id)s.members.push(row);
    Object.assign(row,{id,kind,expires,digest:hash(token),state:'issued'});
    return {token,id,expires};
  }
  function describe({name,id,members}){
    return {name,id,members:members.map(({digest,session,...m})=>({...m,
      state:m.state==='issued' && Date.now()>=m.expires?'expired':m.state}))};
  }
  // Each read-modify-write runs synchronously on the single game process.
  function admin(a){
    if(a.op==='list')return {schools:all().map(describe)};
    const s=find(a.school),m=s.members.find(x=>x.id===a.id);
    let result={};
    if(a.op==='reset'){
      check(a.confirm===s.name);initialize(s.slot,s.name);return {};
    } else if(a.op==='invite'){
      check(['student','guardian'].includes(a.kind));result=issue(s,a.kind);
    } else if(a.op==='verify'){
      check(m?.state==='consent' && a.witness===true && m.notice===1);
      Object.assign(m,{state:'verified',verifiedAt:Date.now(),verifiedBy:'School administrator',method:'In person'});
    } else if(a.op==='revoke'){
      check(m && ['issued','pending'].includes(m.state));m.state='revoked';delete m.digest;delete m.session;
    } else if(a.op==='approve'){
      check(m?.state==='pending');m.state='approved';m.approvedAt=Date.now();m.approvedBy='School administrator';
    } else check(false);
    save(s);return result;
  }
  function current(s,key){return key && s.members.find(x=>x.session===hash(key));}
  function access(s,key,a){
    const m=current(s,key);
    if(a.op==='preview'||a.op==='accept'){
      check(typeof a.token==='string');
      const row=s.members.find(x=>x.digest===hash(a.token));
      check(row?.state==='issued' && Date.now()<row.expires,'Invitation unavailable or expired.');
      if(a.op==='preview')return {name:s.name,kind:row.kind,alias:row.name};
      check(!m,'This browser already has a place here. Use a separate browser profile.');
      check(a.confirm===true && [0,1,2,3].includes(a.look));
      if(row.kind==='child')check(row.name===a.name && row.verifiedAt);
      else checkName(s.members.filter(x=>x.name && x.state!=='revoked'),a.name);
      const session=random();
      Object.assign(row,{state:'pending',session:hash(session),name:a.name,look:a.look,acceptedAt:Date.now()});
      delete row.digest;save(s);return {session,state:'pending'};
    }
    check(m);
    if(a.op==='status')return {name:s.name,state:m.state,kind:m.kind,alias:m.name};
    check(m.state==='approved' && m.kind==='guardian');
    const children=s.members.filter(x=>x.guardian===m.id);
    if(a.op==='children')return {name:s.name,children:describe({members:children}).members};
    if(a.op==='consent'){
      check(a.notice===1 && a.parent===true && a.agree===true && typeof a.signature==='string' &&
        a.signature.trim().length>=2 && a.signature.length<=100,'Check signature and consent.');
      checkName(s.members.filter(x=>x.name && x.state!=='revoked'),a.name);
      const id=random();
      s.members.push({id,name:a.name,kind:'child',guardian:m.id,signature:a.signature.trim(),
        signedAt:Date.now(),notice:1,parent:true,agree:true,state:'consent'});
      save(s);return {id};
    }
    const row=children.find(x=>x.id===a.id);
    check(row);
    let result={};
    if(a.op==='childInvite'){
      check(row.state==='verified'||(row.state==='issued'&&Date.now()>=row.expires));
      result=issue(s,'child',row);
    }else if(a.op==='cancel'){
      check(row.state==='issued');delete row.digest;row.state='verified';
    }else if(a.op==='suspend'||a.op==='withdraw'||a.op==='delete'){
      if(a.op==='suspend')check(row.state==='approved');
      if(a.op==='delete')row.deleteAt??=Date.now();
      const avatar=s.world.players.find(p=>p.id===row.playerId);
      if(avatar){avatar.mode='Live';avatar.inactive=true;}
      if(a.op==='suspend')row.state='suspended';
      else {
        delete row.session;delete row.digest;row.state='withdrawn';row.withdrawnAt??=Date.now();
      }
    }else if(a.op==='resume'){
      check(row.state==='suspended');row.state='approved';
      const avatar=s.world.players.find(p=>p.id===row.playerId);
      if(avatar)delete avatar.inactive;
    }else if(a.op==='review')row.reviewAt??=Date.now();
    else check(false);
    save(s);return result;
  }
  function handle(id,action,key,a){
    const s=find(id);
    if(action==='access')return access(s,key,a);
    const m=current(s,key);
    check(m?.state==='approved' && (a.realm===undefined||a.realm==='Eville'));
    check(a.op===undefined || allowed.has(a.op));
    const {state,changed}=play(s,key,a,m);
    if(changed)save(s);return {state};
  }
  function advance(){for(const s of all())if(s.world.players.length && tick(s))save(s);}
  function summary(live){
    return all().map(s=>{
      const {id,name,members}=describe(s);
      const count=state=>members.filter(m=>m.state===state).length;
      return {id,name,count:count('approved')+count('suspended'),live:live(id,s.world.players),
        pending:count('pending'),consent:count('consent'),issued:count('issued'),
        requests:members.filter(m=>m.reviewAt||m.deleteAt).length,
        revision:hash(JSON.stringify(members.map(m=>[m.id,m.state,m.reviewAt,m.deleteAt])))};
    });
  }
  return {admin,handle,advance,summary};
}