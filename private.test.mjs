import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {makeVerifier} from './admin.mjs';
const origin='http://127.0.0.1:4298';
async function post(path,data={},cookie='',status=200){
 const r=await fetch(origin+path,{method:'POST',headers:{cookie,origin,'content-type':'application/json'},body:JSON.stringify(data)});
 const text=await r.text();assert.equal(r.status,status,path+' '+text.slice(0,90));
 if(!r.ok)return;
 return {...(text?JSON.parse(text):{}),cookie:r.headers.get('set-cookie')?.split(';')[0]};
}
async function setup(t){
 const password=randomBytes(20).toString('hex');
 const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,SCHOOL_PUBLIC_HOST:'',SCHOOL_ADMIN_HASH:await makeVerifier(password),SCHOOL_DB:':memory:',PORT:'4298'}});
 t.after(async()=>{const stopped=once(child,'exit');child.kill();await stopped});
 await once(child.stdout,'data');
 const {cookie}=await post('/admin/login',{password},'',204);
 const admin=(op,fields={},status)=>post('/admin/private',{op,...fields},cookie,status);
 await post('/admin/private',{op:'list'},'',401);
 const {schools}=await admin('list');
 assert.deepEqual(schools.map(x=>x.name),['Bell Family Academy','Test Private School 1']);
 return {admin,schools};
}
async function join(admin,school,name,kind='student',issued){
 const {token,id}=issued||await admin('invite',{school,kind});
 const api='/p/'+school+'/access';
 const input={op:'accept',token,name,look:1,confirm:true};
 const {cookie,state}=await post(api,input);
 assert.equal(state,'pending');
 await post(api,input,'',403);
 await post('/p/'+school+'/play',{},cookie,403);
 await admin('approve',{school,id});
 return {cookie,id};
}
test('isolated private admission, gameplay and scoped reset',async t=>{
 const {admin,schools:[a,b]}=await setup(t);
 const school=b.id,path='/p/'+school+'/play';
 const {id,token}=await admin('invite',{school,kind:'student'});
 await admin('revoke',{school,id});
 await post('/p/'+school+'/access',{op:'preview',token},'',403);
 const {cookie}=await join(admin,school,'Maple');
 const first=await post(path,{},cookie);
 assert.equal(first.me.account.balance,-200);assert.equal(first.privateSchool,b.name);
 await post(path,{op:'ackRegistration'},cookie);
 for(const op of ['share','replaceInvite','schools','nominateSchool','enterRealm','enroll','billing','rename'])await post(path,{op},cookie,403);
 await post(path,{realm:'ETHS'},cookie,403);
 await post('/play',{},cookie,403);
 await post('/p/'+a.id+'/play',{},cookie,403);
 const other=await join(admin,a.id,'Maple');
 assert.equal((await post('/p/'+a.id+'/play',{},other.cookie)).people.length,0);
 await admin('reset',{school,confirm:a.name},403);
 await admin('reset',{school,confirm:b.name});
 await post(path,{},cookie,403);
 await post('/p/'+a.id+'/play',{},other.cookie);
});

test('only the linked guardian can issue after verification, review or withdraw',async t=>{
 const {admin,schools:[{id:school}]}=await setup(t);
 const mother=await join(admin,school,'Oak','guardian');
 const second=await join(admin,school,'Ash','guardian');
 const student=await join(admin,school,'Elm');
 const api='/p/'+school+'/access',game='/p/'+school+'/play';
 const sign={op:'consent',name:'Acorn',signature:'Demo Parent',parent:true,notice:1,agree:true};
 await post(api,sign,student.cookie,403);
 await post(api,{...sign,parent:false},mother.cookie,403);
 const {id}=await post(api,sign,mother.cookie);
 const issue={op:'childInvite',id};
 await post(api,issue,mother.cookie,403);
 await admin('verify',{school,id},403);
 await admin('verify',{school,id,witness:true});
 await post(api,issue,second.cookie,403);
 const link=await post(api,issue,mother.cookie);
 await post(api,issue,mother.cookie,403);
 const kid=await join(admin,school,'Acorn','child',link);
 const state=await post(game,{},kid.cookie);
 const peers=await post(game,{},mother.cookie);
 assert.deepEqual(peers.people.map(p=>p.name),['Acorn']);
 assert.ok(!JSON.stringify(peers).includes(sign.signature));
 assert.equal(state.guardian,false);assert.ok(!JSON.stringify(state).includes(sign.signature));
 await post(api,{op:'children'},kid.cookie,403);
 await post(api,{op:'suspend',id},second.cookie,403);
 await post(api,{op:'suspend',id},mother.cookie);
 await post(game,{},kid.cookie,403);
 await post(api,{op:'resume',id},mother.cookie);
 await post(game,{},kid.cookie);
 await post(api,{op:'review',id},mother.cookie);
 await post(api,{op:'withdraw',id},mother.cookie);
 await post(game,{},kid.cookie,403);
 assert.deepEqual((await post(game,{},mother.cookie)).people,[]);
 await post(api,{op:'resume',id},mother.cookie,403);
 await post(api,{op:'delete',id},mother.cookie);
 const row=(await admin('list')).schools[0].members.find(x=>x.id===id);
 assert.ok(row.deleteAt && row.reviewAt && row.verifiedAt && row.approvedAt && row.withdrawnAt);
 assert.equal(row.guardian,mother.id);assert.equal(row.state,'withdrawn');
});

import {open} from './server.mjs';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join as pathJoin} from 'node:path';
test('restart keeps private schools and sessions separate from public Schoolverse and billing',t=>{
 const dir=mkdtempSync(pathJoin(tmpdir(),'school-isolation-')),file=pathJoin(dir,'test.sqlite');
 let g=open(file,'fixture');t.after(()=>{g.close();rmSync(dir,{recursive:true})});
 const [a,b]=g.schools.admin({op:'list'}).schools;
 const school=a.id;
 const {token,id}=g.schools.admin({op:'invite',school,kind:'student'});
 const request={op:'accept',name:'Pine',token,look:1,confirm:true};
 assert.throws(()=>g.schools.handle(b.id,'access',null,request));
 const {session}=g.schools.handle(school,'access',null,request);
 g.schools.admin({op:'approve',school,id});
 g.schools.handle(school,'play',session,{});
 g.schools.handle(school,'play',session,{op:'ackRegistration'});
 g.close();g=open(file,'fixture');g.schools.advance();
 const {state}=g.schools.handle(school,'play',session,{});
 assert.equal(state.first,false);assert.equal(state.me.account.acknowledged,true);
 assert.throws(()=>g.schools.handle(school,'access',null,request));
 const {key}=g.act('',{op:'enroll',invite:'fixture',name:'Pine',look:0,adult:true,eligibilityVersion:1});
 g.act(key,{op:'ackRegistration'});
 const board=g.act(key,{op:'schools'}).state;
 assert.deepEqual(board.schools,[]);assert.deepEqual(board.people,[]);
 for(const x of [a,b]){
   assert.ok(!JSON.stringify(board).includes(x.name));
   assert.throws(()=>g.act(key,{op:'nominateSchool',name:x.name,city:'Sample',region:'Illinois'}));
   assert.throws(()=>g.act(key,{realm:x.id}));
 }
});
