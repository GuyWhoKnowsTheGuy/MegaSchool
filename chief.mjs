// AGPL-3.0-only • Appointments reference Eville player IDs, never credentials.
const district='district:PS0';
const catalog=[
  {id:district,name:'P.S. 0 district'},
  {id:'school:PS0Middle',name:'P.S. 0 Middle School',parent:district,inheritedOnly:true},
  {id:'school:PS0High',name:'P.S. 0 High School',parent:district,inheritedOnly:true},
  {id:'school:Eville',name:'Eville Middle'},
  {id:'district:127',name:'District 127'},
  {id:'school:GCHS',name:'Grayslake Community High School',parent:'district:127'},
  {id:'district:202',name:'District 202'},
  {id:'school:ETHS',name:'Evanston Township High School',parent:'district:202'},
];
const eligible=p=>!p.inactive && p.account?.acknowledged===true && Number.isSafeInteger(p.id) && p.id>0;
export function appointments(db,load,privateSchools,check){
  db.exec(`CREATE TABLE IF NOT EXISTS chiefs(
    scope TEXT PRIMARY KEY, player INTEGER, founder INTEGER NOT NULL, version INTEGER NOT NULL
  ) STRICT`);
  const get=db.prepare('SELECT player,founder,version FROM chiefs WHERE scope=?');
  const write=db.prepare(`INSERT INTO chiefs VALUES(?,?,?,1) ON CONFLICT(scope) DO UPDATE
    SET player=excluded.player, version=version+1 WHERE version=?`);
  function manage(a){
    const accounts=load().players;
    const ids=new Set(),sessions=new Set(),ambiguous=new Set();
    for(const p of accounts){
      if(ids.has(p.id))ambiguous.add(p.id);
      if(sessions.has(p.auth))ambiguous.add(p.auth);
      ids.add(p.id);sessions.add(p.auth);
    }
    const players=accounts.filter(p=>eligible(p)&&!ambiguous.has(p.id)&&!ambiguous.has(p.auth)).map(({id,name})=>({id,name}));
    const scopes=catalog.concat(privateSchools().map(({id,name})=>({id:'private:'+id,name})));
    check(a && (a.op==='list'||a.op==='set'));
    if(a.op==='set'){
      const {scope,playerId,version}=a;
      const target=scopes.find(s=>s.id===scope);
      check(target && !target.inheritedOnly && Object.keys(a).length===4);
      const old=get.get(scope);
      check(version===(old?.version??0) && playerId!==(old?.player??null));
      check(playerId===null || players.filter(p=>p.id===playerId).length===1);
      check(write.run(scope,playerId,old?.founder??playerId,version).changes===1);
    }
    return {players,scopes:scopes.map(s=>{
      const row=!s.inheritedOnly && get.get(s.id);
      const playerId=row?.player??null,inherited=s.parent && get.get(s.parent)?.player;
      return {...s,playerId,founder:row?.founder??null,version:row?.version??0,
        effective:[...new Set([playerId,inherited].filter(Boolean))]};
    })};
  }
  function access(profile,accounts){
    const row=get.get(district);
    if(!profile || !eligible(profile) || row?.player!==profile.id)return null;
    if(accounts.some(p=>p!==profile && (p.id===profile.id || p.auth===profile.auth)))return null;
    return row.version;
  }
  return {manage,access,assigned:()=>!!get.get(district)?.player};
}
