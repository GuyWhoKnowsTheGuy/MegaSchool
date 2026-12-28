// AGPL-3.0-only • Private loopback preview, no shared ports or default database.
import {createServer} from 'node:net';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {mkdtempSync} from 'node:fs';
import {join} from 'node:path';

export async function preview(key){
  const cwd=mkdtempSync(join(tmpdir(),'ps0-preview-'));
  const socket=createServer().listen(0,'127.0.0.1');await once(socket,'listening');
  const port=String(socket.address().port),origin='http://127.0.0.1:'+port;
  await new Promise(resolve=>socket.close(resolve));
  async function start(path=':memory:',env={}){
    const child=spawn(process.execPath,['--import','data:text/javascript,globalThis.fetch=async()=>{throw Error(%22offline%22)}',
      fileURLToPath(new URL('server.mjs',import.meta.url))],{cwd,stdio:['ignore','pipe','inherit'],
      env:{...process.env,PORT:port,SCHOOL_DB:path,SCHOOL_PUBLIC_HOST:'',SCHOOL_PREVIEW:'1',SCHOOL_REALTIME:'1',SCHOOL_PS0_KEY:key,SCHOOL_INVITE:'fixture',...env}});
    await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Preview failed to start')})]);
    return async()=>{const stopped=once(child,'exit');child.kill();await stopped};
  }
  return {origin,start};
}
