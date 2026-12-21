import test from "node:test";import assert from "node:assert/strict";import {mkdtempSync} from "node:fs";import {tmpdir} from "node:os";const db=()=>mkdtempSync(tmpdir()+"/school-")+"/test.sqlite";const enroll={op:"enroll",adult:true,eligibilityVersion:1,name:"Fern",look:1,invite:"test-only"};

test('Railway HTTPS invite and secure session', async()=>{
 const {spawn}=await import('node:child_process'); const {once}=await import('node:events');
 const host='megaschool-development.up.railway.app';
 const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'4292',SCHOOL_PUBLIC_HOST:host,SCHOOL_DB:db(),SCHOOL_INVITE:enroll.invite}});
 try{
 const [msg]=await once(child.stdout,'data');
 const {get}=await import('node:http');
 const {readFileSync}=await import('node:fs');
 for(const slide of [20,21,22,23,24,25]){
   const path=`/rcv/${slide}.png`;
   const image=await new Promise((resolve,reject)=>get({hostname:'127.0.0.1',port:4292,path,headers:{host}},resolve).on('error',reject));
   const chunks=[];
   for await(const chunk of image) chunks.push(chunk);
   assert.equal(image.statusCode,slide===25?403:200,path);
   if(slide===25) continue;
   assert.equal(image.headers['content-type'],'image/png');
   assert.deepEqual(Buffer.concat(chunks),readFileSync(new URL('./public'+path,import.meta.url)));
 }
 function post(a,origin='https://'+host){return new Promise((resolve,reject)=>{import('node:http').then(({request})=>request({hostname:'127.0.0.1',port:4292,path:'/play',method:'POST',headers:{host,origin,'Content-Type':'application/json'}},r=>{r.resume();resolve(r)}).on('error',reject).end(JSON.stringify(a)))})}
 const r=await post(enroll);assert.equal(r.statusCode,200);assert.match(r.headers['set-cookie'][0],/; Secure/);assert(!msg.toString().includes(enroll.invite));
 assert.equal((await post({...enroll,name:'Other'},'http://'+host)).statusCode,403);
 for(let i=0;i<10;i++) assert.equal((await post({...enroll,invite:'wrong'})).statusCode,403);
 assert.equal((await post({...enroll,invite:'wrong'})).statusCode,429);
 }finally{child.kill()}
});
