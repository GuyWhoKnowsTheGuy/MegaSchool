import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,scryptSync} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';

const password=randomBytes(24).toString('hex'), salt=randomBytes(16);
const hash=salt.toString('hex')+':'+scryptSync(password,salt,64,{N:131072,maxmem:256*1024*1024}).toString('hex');
const url='http://127.0.0.1:4296';
async function run(t, verifier){
  const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'4296',SCHOOL_REALTIME:'1',SCHOOL_PUBLIC_HOST:'',SCHOOL_INVITE:'fixture',SCHOOL_DB:':memory:',SCHOOL_ADMIN_HASH:verifier}});
  t.after(async()=>{const done=once(child,'exit');child.kill();await done});
  await once(child.stdout,'data');
}
function post(path,data,cookie='',origin=url){
  return fetch(url+path,{method:'POST',headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(data)});
}
test('password-only admin reads Eville students without player credentials or private logs',async t=>{
  await run(t,hash);
  const player=await post('/play',{op:'enroll',adult:true,eligibilityVersion:1,invite:'fixture',name:'Jerome',look:1});
  assert.equal(player.status,200);
  const cookie=player.headers.get('set-cookie').split(';')[0];
  const list=(c)=>fetch(url+'/admin/students',{headers:{cookie:c}});
  assert.equal((await list(cookie)).status,401);
  assert.equal((await post('/admin/login',{password},'','https://other.invalid')).status,403);
  assert.equal((await post('/admin/login',{password:'wrong'})).status,401);
  const login=await post('/admin/login',{password});
  assert.equal(login.status,204);
  const header=login.headers.get('set-cookie');
  assert.match(header,/HttpOnly; SameSite=Strict; Path=\/admin/);
  const session=header.split(';')[0];
  const dashboard=c=>fetch(url+'/admin/dashboard',{headers:{cookie:c}});
  assert.equal((await dashboard(cookie)).status,401);
  const dash=await dashboard(session);
  assert.equal(dash.headers.get('cache-control'),'no-store');
  const snapshot=await dash.json();
  assert.equal(snapshot.schools.length,3);
  assert.equal(snapshot.schools[0].live,1);
  assert.equal(snapshot.schools[0].count,1);
  assert.ok(!JSON.stringify(snapshot).includes('Jerome'));
  const r=await list(session);
  assert.equal(r.headers.get('cache-control'),'no-store');
  const [row]=await r.json();
  const {registrationDeadline}=await player.json();
  assert.match(registrationDeadline,/^Due in \d+ days · [A-Z][a-z]+ \d+$/);
  assert.deepEqual(row,{id:1,name:'Jerome',grade:6,mode:'Live',fee:200,balance:-200,dueDay:31,registrationDeadline,acknowledged:false,activity:[]});
  assert.equal((await post('/admin/students',{balance:0},session)).status,403);
  assert.equal((await post('/admin/logout',{},session)).status,204);
  assert.equal((await list(session)).status,401);
  assert.equal((await dashboard(session)).status,401);
  for(let i=0;i<5;i++)assert.equal((await post('/admin/login',{password:'bad'})).status,401);
  assert.equal((await post('/admin/login',{password})).status,429);
});
test('unconfigured admin cannot log in',async t=>{
  await run(t,'');assert.equal((await post('/admin/login',{password})).status,503);
});