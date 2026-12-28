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
  db.close();
  assert.equal(lives.length,1385);assert.equal(profiles.length,lives.length);
  assert.equal(end.tick-first.tick,48);assert(lives.every(v=>v.turns===48));
  assert.equal(end.ps0.stamp,'2026-08-25T07:30:00');
  const sum=f=>lives.reduce((n,p)=>n+f(p),0);
  const stats={node:process.version,from:first.ps0.stamp,to:end.ps0.stamp,
    middle:first.ps0.students,high:first.ps0.highStudents,profiles:profiles.length,
    turns:sum(p=>p.turns),withRelationships:sum(p=>Number(Object.keys(p.bonds).length>0)),
    directedBondIncrements:sum(p=>Object.values(p.bonds).reduce((n,v)=>n+v,0)),
    setupMs:initial-since,elapsedMs:elapsed,cpuMs:(cost.user+cost.system)/1000,
    slices,maxSliceMs:maxSlice,heapBefore:startHeap,heapAfter:memory.heapUsed,rss:memory.rss,
    peakRssKiB:process.resourceUsage().maxRSS,sqliteBytes:statSync(file).size,
    ordinaryResponseBytes:Buffer.byteLength(JSON.stringify(end))};
  console.log(JSON.stringify(stats,null,2));
}finally{game.close();rmSync(root,{recursive:true,force:true})}
