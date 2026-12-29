// AGPL-3.0-only • Append-only, one immutable batch per eventful district step.
import {zstdCompressSync,zstdDecompressSync} from 'node:zlib';
import {schoolTime,clockLabel} from './broadcast.mjs';
import {residentView} from './school-mind.mjs';

// Shared strings include the actual reaction words, not keys into mutable copy.
// Each subject has its own ordered stream; never send the batch to the client.
export function episodes(db){
  db.exec(`CREATE TABLE IF NOT EXISTS ps0_episode(
    id INTEGER PRIMARY KEY,owner TEXT,parent INTEGER,at INTEGER,date TEXT,subjects BLOB,body BLOB);
    CREATE TABLE IF NOT EXISTS ps0_resume(owner TEXT PRIMARY KEY,head INTEGER);`);
  const put=db.prepare('INSERT INTO ps0_episode(owner,parent,at,date,subjects,body) VALUES(?,?,?,?,?,?)');
  const get=db.prepare('SELECT parent,at,date,subjects FROM ps0_episode WHERE owner=? AND id=?');
  const body=db.prepare('SELECT body FROM ps0_episode WHERE owner=? AND id=?');
  const recover=db.prepare('SELECT head FROM ps0_resume WHERE owner=?');
  const advance=db.prepare('INSERT OR REPLACE INTO ps0_resume VALUES(?,?)');
  const clear=db.prepare('DELETE FROM ps0_resume WHERE owner=?');
  function resume(owner,line){
    const row=recover.get(owner);
    if(row){line.head=row.head;line.silentUntil=get.get(owner,row.head).at}
  }
  // Commit a scheduler slice and its recovery cursor together. On restart
  // replay the world from its last save without emitting these cuts twice.
  function slice(owner,line,run){
    const prior=line.head;
    db.exec('SAVEPOINT episode_slice');
    try{
      run(capture(owner,line));
      if(line.head!==prior)advance.run(owner,line.head);
      db.exec('RELEASE episode_slice');
    }catch(error){
      db.exec('ROLLBACK TO episode_slice; RELEASE episode_slice');throw error;
    }
  }
  function prefix(owner,id,to){
    while(id){const node=get.get(owner,id);if(node.at<=to)return id;id=node.parent}
    return null;
  }
  function read(owner,line,subject,date,latestDecision=false,seconds,since){
    const dates=new Set(),chunks=[];
    for(let id=line.head;id;){
      const node=get.get(owner,id);
      if((seconds||since!==undefined)&&node.date<date||node.at<since)break;
      if(node.at<=line.time && (node.subjects[subject>>3]&(1<<(subject&7)))){
        dates.add(node.date);
        if(latestDecision||date===node.date&&(!seconds||seconds.has(schoolTime(node.at).second))){
          const [words,rows]=JSON.parse(zstdDecompressSync(body.get(owner,id).body).toString());
          const {second}=schoolTime(node.at);
          const events=rows[subject].map(([name,look,room,wing,section,x,y,type,text,why,title,feeling,peer,portrait,px,py,peerId])=>({
            date:node.date,second,name:words[name],look,room,wing,section,x,y,type:words[type],text:words[text],
            why:words[why],title:words[title],feeling:words[feeling],
            peer:peer?{name:words[peer],look:portrait,x:px,y:py,...(peerId?{id:peerId}:{})}:undefined
          }));
          if(latestDecision){
            const decision=events.findLast(e=>e.why);
            if(decision)return decision;
          }else chunks.push(events);
        }
      }
      id=node.parent;
    }
    return latestDecision?null:{dates:[...dates],events:chunks.reverse().flat()};
  }
  function capture(owner,line){
    let rows,words,bits;
    function word(s){
      if(!s)return 0;
      let i=words.get(s);if(!i){i=words.size;words.set(s,i)}return i;
    }
    function add(p,type,text,why,title,feeling,q){
      if(!rows){rows=[];words=new Map([['',0]]);bits=Buffer.alloc(174)}
      const id=(p.index??-1)+1;
      if((id>>3)>=bits.length)bits=Buffer.concat([bits,Buffer.alloc(Math.max(64,1+(id>>3)-bits.length))]);
      bits[id>>3]|=1<<(id&7);
      const row=[word(p.name),p.look,p.room,p.room==='kitchen'?null:p.wing??1,p.section,p.x,p.y,word(type),word(text),word(why),word(title),word(feeling)];
      if(q)row.push(word(q.name),q.look,q.x,q.y);
      if(q&&p.room==='kitchen')row.push(q.id);
      (rows[id]??=[]).push(row);
    }
    function avatar(p,e,q){
      if(p.schoolNow?.open&&!p.schoolNow.practice)add(p,e.type,e.text,e.why,e.title,e.feeling,q);
    }
    function resident(p,op,why,q,incoming,reaction,b,spoken){
      add(p,incoming?'received-'+op:op,spoken,why,null,null,q);
      if(reaction)inner(p,reaction,b,q);
    }
    function inner(p,reaction,b,q){
      const t=residentView(reaction,b,p.room);
      add(p,'Inner',t.text,null,t.title,t.feeling,q);
    }
    function flush(){
      if(!rows)return;
      const bytes=zstdCompressSync(Buffer.from(JSON.stringify([[...words.keys()],rows])));
      line.head=put.run(owner,line.head??null,line.time,schoolTime(line.time).date,bits,bytes).lastInsertRowid;
      rows=words=bits=null;
    }
    function account(p,title,text,q){add(p,'Report',text,null,title,null,q)}
    function heart(p,e,q){add(p,'Heart',e.text,null,e.title,e.feeling,q)}
    return {avatar,resident,inner,account,heart,supper:add,tau:add,flush};
  }
  const decision=(owner,line,subject)=>read(owner,line,subject,undefined,true);
  function current(owner,line){
    const {date}=schoolTime(line.time);
    return read(owner,line,0,date,false,null,line.time-17999).events.findLast(e=>e.type==='Inner'||e.type==='Heart');
  }
  // A closed-day poll can repeat many times between immutable batches.
  const editions=new WeakMap();
  function television(owner,line,legacy=[]){
    const date=legacy[0]?.date??schoolTime(line.time).date;
    const cached=editions.get(line);
    if(cached?.head===line.head&&cached?.date===date)return cached.events;
    const events=read(owner,line,0,date,false,null,0).events;
    if(!events.length)return legacy;
    // Match occurrences, not unique text: identical lines may recur in a second.
    // Older saves can have a retained prefix predating district recording.
    let start=events.length;
    for(const e of legacy.toReversed()){
      const index=events.findLastIndex((v,i)=>i<start&&v.type===e.type&&v.room===e.room&&v.text===e.text&&
        (e.second!=null?v.second===e.second:clockLabel(v.second)===e.time));
      if(index<0)events.splice(start,0,e);
      else {start=index;events[index]={...e,...events[index]}}
    }
    editions.set(line,{head:line.head,date,events});
    return events;
  }
  return {capture,slice,resume,prefix,read,current,television,decision,clear:owner=>clear.run(owner)};
}
