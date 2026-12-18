import fs from 'node:fs';
import assert from 'node:assert/strict';
if(process.getuid?.()===0){process.setgroups([]);process.setgid('node');process.setuid('node')}
const origin=`http://127.0.0.1:${process.env.PORT}`;
async function probe(){
 const r=await fetch(origin,{signal:AbortSignal.timeout(4000)});
 assert.equal(r.status,200);assert.match(await r.text(),/Mega School • Sunbeam Middle/);
 const p=await fetch(origin+'/play',{method:'POST',headers:{origin,'content-type':'application/json'},body:'{}',signal:AbortSignal.timeout(4000)});
 assert.equal(p.status,403);assert(fs.statSync('data/world.sqlite').size>0);
 console.log('Mega School OK: homepage 200, anonymous play 403, SQLite present, uid',process.getuid?.(),process.version);
}
setTimeout(probe,2000);setInterval(probe,300000);
