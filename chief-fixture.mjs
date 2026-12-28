// AGPL-3.0-only • synthetic public Host and disposable database; no network quotes.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {createServer} from 'node:net';
import {request} from 'node:http';
import {randomUUID} from 'node:crypto';
import {makeVerifier} from './admin.mjs';
export const host='chief.test',origin='https://'+host;
export const enrollment={op:'enroll',adult:true,eligibilityVersion:1,look:2,invite:'fixture'};
export async function fixture(){
  const dir=mkdtempSync(tmpdir()+'/chief-'),path=dir+'/world.sqlite',password=randomUUID();
  const server=createServer().listen(0,'127.0.0.1');await once(server,'listening');
  const {port}=server.address();await new Promise(resolve=>server.close(resolve));
  const env={...process.env,PORT:String(port),SCHOOL_PUBLIC_HOST:host,SCHOOL_INVITE:'fixture',SCHOOL_PREVIEW:'1',
    SCHOOL_ADMIN_HASH:await makeVerifier(password),SCHOOL_DB:path,SCHOOL_PS0_KEY:'fixture-never-unlock'};
  let child;
  async function stop(){if(child){const done=once(child,'exit');child.kill();await done;child=null}}
  async function start(){
    await stop();
    child=spawn(process.execPath,['--import','data:text/javascript,globalThis.fetch=async()=>{throw Error(%22offline%22)}',
      fileURLToPath(new URL('server.mjs',import.meta.url))],{cwd:dir,env,stdio:['ignore','pipe','inherit']});
    await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Startup failed')})]);
  }
  function call(path,body,cookie='',from=origin){
    return new Promise((resolve,reject)=>request({agent:false,host:'127.0.0.1',port,path,method:body?'POST':'GET',
      headers:{host,origin:from,cookie,'content-type':'application/json'}},async res=>{
      const chunks=[];for await(const chunk of res)chunks.push(chunk);
      const bytes=Buffer.concat(chunks);
      resolve({status:res.statusCode,headers:res.headers,bytes,json:()=>JSON.parse(bytes),cookie:res.headers['set-cookie']?.[0].split(';')[0]});
    }).on('error',reject).end(body&&JSON.stringify(body)));
  }
  await start();return {start,stop,path,password,call};
}
