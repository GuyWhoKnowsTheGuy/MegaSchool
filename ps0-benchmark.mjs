// AGPL-3.0-only • Local fixture, no listeners or real database path.
import {open} from './server.mjs';
import {district} from './ps0.mjs';
import {DatabaseSync} from 'node:sqlite';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {mkdtempSync,rmSync,statSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=mkdtempSync(join(tmpdir(),'ps0-benchmark-')),file=join(root,'district.sqlite');
const now=Date.parse('2026-08-24T12:30:00Z');
const since=performance.now(),game=open(file,'fixture',now,undefined,{},true);
try{
  const {key}=game.act('',{op:'enroll',name:'Rowan',look:0,invite:'fixture',adult:true,eligibilityVersion:1},now);
  game.act(key,{op:'ackRegistration'},now);
  const secret='benchmark-fixture-key',districtClock=game.localCampus(district,secret);
  const play=a=>districtClock.play(key,a,now);
  const control=(action,args={})=>play({op:'psClock',action,...args});
  const first=control('unlock',{key:secret});
  const initial=performance.now(),cpu=process.cpuUsage(),startHeap=process.memoryUsage().heapUsed;
  let maxSlice=0,slices=0,more;
  control('day');
  do{
    const at=performance.now();more=districtClock.tick(now);
    maxSlice=Math.max(maxSlice,performance.now()-at);slices++;
  }while(more);
  const end=play({}),cost=process.cpuUsage(cpu),elapsed=performance.now()-initial;
  const memory=process.memoryUsage();
  const db=new DatabaseSync(file,{readOnly:true});
  const lives=JSON.parse(db.prepare('SELECT body FROM ps0_lives ORDER BY id DESC').get().body);
  const profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
  const register=db.prepare('SELECT body FROM ps0_kin').get().body;
  const baseline=db.prepare('SELECT body FROM ps0_homes').get().body;
  const groups=JSON.parse(register),homes=JSON.parse(baseline);
  assert.equal(new Set(groups.flat()).size,1386);assert.equal(groups.flat().length,1386);
  assert.equal(homes.length,groups.length);assert.equal(homes[0],null);
  assert(homes.slice(1).every(h=>h.Mom.answers.length===30&&h.Dad.answers.length===30));
  const high=id=>id.startsWith('hs-');
  const families={count:groups.length,onlyChildren:groups.filter(g=>g.length===1).length,
    bothSchools:groups.filter(g=>g.some(high)&&g.some(id=>!high(id))).length,
    registryBytes:Buffer.byteLength(register),openingBytes:Buffer.byteLength(baseline)};
  db.close();
  assert.equal(lives.length,1385);assert.equal(profiles.length,lives.length);
  assert.equal(end.tick-first.tick,48);assert(lives.every(v=>v.turns===48));
  assert.equal(end.ps0.stamp,'2026-08-25T07:30:00');
  const sum=f=>lives.reduce((n,p)=>n+f(p),0);
  const supper=lives.flatMap((p,i)=>(p.supper?.lines??[]).filter(v=>!v.incoming).map(v=>({fromHigh:i>=560,toHigh:high(v.id)})));
  families.supperLines=supper.length;
  families.middleToHigh=supper.filter(v=>!v.fromHigh&&v.toHigh).length;
  families.highToMiddle=supper.filter(v=>v.fromHigh&&!v.toHigh).length;
  const social=school=>{
    const ties={},circles=school.reduce((n,l)=>n+(l.circles?.length??0),0);
    for(const l of school)for(const t of Object.values(l.ties??{}))ties[t.key]=(ties[t.key]??0)+1;
    return {ties,circles};
  };
  // Count actual encounters, not an adoption target. Include the avatar once.
  const discovery={unaware:0,heardOnly:0,invited:0,mentions:{G6:0,G7:0,G8:0,High:0}};
  for(const history of [...lives.slice(0,186).map(l=>l.tau),end.me.recollection.tau?.history]){
    if(!history?.length){discovery.unaware++;continue}
    if(history.some(v=>v.link))discovery.invited++;else discovery.heardOnly++;
    for(const e of history)discovery.mentions[e.grade>=9?'High':'G'+e.grade]++;
  }
  assert(lives.slice(186).every(l=>!l.tau));
  const membership={};
  for(const [grade,group] of [[6,lives.slice(0,186)],[7,lives.slice(186,373)],[8,lives.slice(373,560)],['High',lives.slice(560)]]){
    const actions=group.flatMap(p=>p.tauEntry?.decisions??[]);
    const count=action=>actions.filter(d=>d.action===action).length;
    membership[grade]={pending:group.filter(p=>p.tauEntry?.status==='Pending').length,
      verified:group.filter(p=>p.tauEntry?.status==='Verified').length,
      shows:count('show'),scans:count('scan'),attestations:count('attest'),refusals:count('refuse'),deferred:count('wait')};
  }
  const stats={node:process.version,from:first.ps0.stamp,to:end.ps0.stamp,families,discovery,membership,
    middleSocial:social(lives.slice(0,560)),highSocial:social(lives.slice(560)),
    middle:first.ps0.students,high:first.ps0.highStudents,profiles:profiles.length,
    turns:sum(p=>p.turns),withRelationships:sum(p=>Number(Object.keys(p.bonds).length>0)),
    directedBondIncrements:sum(p=>Object.values(p.bonds).reduce((n,v)=>n+v,0)),
    setupMs:initial-since,elapsedMs:elapsed,cpuMs:(cost.user+cost.system)/1000,
    slices,maxSliceMs:maxSlice,heapBefore:startHeap,heapAfter:memory.heapUsed,rss:memory.rss,
    peakRssKiB:process.resourceUsage().maxRSS,sqliteBytes:statSync(file).size,
    ordinaryResponseBytes:Buffer.byteLength(JSON.stringify(end))};
  assert.equal(stats.discovery.unaware+stats.discovery.heardOnly+stats.discovery.invited,187);
  console.log(JSON.stringify(stats,null,2));
}finally{game.close();rmSync(root,{recursive:true,force:true})}
