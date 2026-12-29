// AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {open} from './server.mjs';
import {district} from './ps0.mjs';
import {episodes} from './ps0-episodes.mjs';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {zstdDecompressSync} from 'node:zlib';
const secret='fixture-only-not-a-real-key',start=Date.parse('2026-08-24T12:30Z');
const enroll={op:'enroll',adult:true,eligibilityVersion:1,name:'Fern',look:1,invite:'fixture'};
test('owner TV preserves a legacy prefix, repeated same-second actions and the active branch only',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const archive=episodes(db),line={time:start},p={name:'Fern',look:1,room:0,x:2,y:3};
 const legacy={date:'2026-08-24',time:'7:30 AM',room:0,type:'Conversation',text:'Pico: Again?'};
 const older={...legacy,type:'Bell',text:'Arrival'};
 const batch=archive.capture('owner',line);
 batch.tau(p,legacy.type,legacy.text);batch.heart(p,{title:'A crush',text:'First.'});batch.flush();
 const branch={...line};
 batch.tau(p,legacy.type,legacy.text);batch.tau(p,'Inner','Second.',null,'My thoughts on Tau');batch.flush();
 const history=[older,legacy,legacy];
 const view=()=>archive.television('owner',line,history).map(e=>e.text);
 assert.deepEqual(view(),['Arrival',legacy.text,'First.',legacy.text,'Second.']);
 assert.equal(archive.current('owner',line).text,'Second.');
 assert.equal(archive.current('owner',branch).text,'First.');
 assert.deepEqual(archive.television('owner',branch,[older,legacy]).map(e=>e.text),['Arrival',legacy.text,'First.']);
 assert.deepEqual(archive.television('owner',{time:start},history),history);
 line.time+=18000;assert.equal(archive.current('owner',line),undefined);
 batch.tau({...p,room:'kitchen'},'Inner','At home.',null,'After school');batch.flush();
 assert.equal(view().at(-1),'At home.');assert.equal(history.length,3);
});
function setup(path=':memory:',session,now=start,operator=secret){
 const g=open(path,'fixture',now,undefined,{},true);
 const key=session||g.act('',enroll,now).key;
 const home=(a={})=>g.act(key,a,now).state;
 if(!session)home({op:'ackRegistration'});
 const d=g.localCampus(district,operator);
 const play=(a={})=>d.play(key,a,now);
 const control=(action,args={})=>play({op:'psClock',action,...args}).ps0;
 const finish=()=>{let n=0;while(d.tick(now))assert(++n<5000);return play()};
 return {key,home,play,control,finish,tick:()=>d.tick(now),unlock:()=>control('unlock',{key:secret}),away:n=>now+=n,close:g.close};
}
test('Tau pair: same households and people, different prior experience, independent Soul and clocks',t=>{
 const g=setup();t.after(g.close);const {play,control}=g;
 const inspect=(follow,high)=>play({op:'psFollow',inspect:true,follow,...high&&{high},psRevision:play().ps0.revision});
 assert.throws(()=>control('pair'));g.unlock();
 const pair=control('pair');assert.equal(pair.scenarios[pair.line],'Tau');assert.equal(pair.running,false);
 const start=play(),a=inspect('avatar'),h=inspect('hs-101',true);
 assert.equal(a.tau.status,'Unaware');assert.equal(a.tau.auto,false);assert(!start.me.recollection.tau);
 for(const id of ['ms-1186','ms-1373'])assert.equal(inspect(id).tau.status,'Experienced · standing reset');
 assert.equal(h.tau.status,'Verified · P.S. 0 High');assert.equal(inspect('hs-401',true).tau.community,h.tau.community);
 play({op:'soul',soul:{...start.me.soul,goal:start.me.soul.goal==='Connect'?'Help':'Connect'}});
 control('bell');g.finish();const alt=control('switch',{index:pair.line-1});assert.equal(alt.scenarios[alt.line],'Traditional');
 assert.equal(alt.stamp,pair.stamp);assert.deepEqual(play().me.soul,start.me.soul);assert.deepEqual(inspect('avatar').house,a.house);
 const other=inspect('hs-101',true);assert.deepEqual(other.house,h.house);assert.equal(other.tau,undefined);
 control('set',{date:'2026-08-24T07:45'});g.finish();control('set',{date:'2026-08-24T07:32'});g.finish();assert(!inspect('avatar').tau);
 control('switch',{index:pair.line});assert.notEqual(play().me.soul.goal,start.me.soul.goal);
});
test('comparison separates stored worlds, lives and rewind frames across restart',t=>{
 const file=mkdtempSync(tmpdir()+'/comparison-')+'/db',g=setup(file);g.unlock();
 const pair=g.control('pair');g.close();
 function check(){
  const db=new DatabaseSync(file,{readOnly:true});try{
   const book=JSON.parse(db.prepare('SELECT body FROM ps0_main').get().body);
   const lives=w=>JSON.parse(db.prepare('SELECT body FROM ps0_lives WHERE id=?').get(w.populationFrame).body);
   const tau=book.lines[pair.line].world;
   assert.equal(lives(tau).filter(p=>p.tauEntry?.status==='Verified').length,825);
   const {tauBook,populationFrame,...common}=tau;assert(tauBook);
   const opening=JSON.parse(db.prepare('SELECT body FROM ps0_frames WHERE id=?').get(book.lines[pair.line-1].history[0].id).body);
   const {populationFrame:other,...traditional}=opening;
   assert.deepEqual(traditional,common);
   assert.deepEqual(lives(tau).map(({tauEntry,...person})=>person),lives(opening));
   for(const line of [...book.lines,...book.saves].filter(l=>l.scenario==='Traditional')){
    for(const w of [line.world,...line.history.map(f=>JSON.parse(db.prepare('SELECT body FROM ps0_frames WHERE id=?').get(f.id).body))]){
     assert(!w.tauBook);assert.notEqual(w.populationFrame,tau.populationFrame);
     assert(!lives(w).some(p=>p.tauEntry));
    }
   }
  }finally{db.close()}
 }
 check();
 // Simulate an older pair with the exact same Tau opening frame on both sides.
 const db=new DatabaseSync(file),book=JSON.parse(db.prepare('SELECT body FROM ps0_main').get().body);
 book.lines[pair.line-1]={...book.lines[pair.line],scenario:'Traditional'};
 db.prepare('UPDATE ps0_main SET body=?').run(JSON.stringify(book));db.close();
 const h=setup(file,g.key);t.after(h.close);h.unlock();h.control('switch',{index:pair.line-1});check();
 h.control('save');for(const date of ['2026-08-24T08:00','2026-08-24T07:45']){
  h.control('set',{date});h.finish();
  const {events}=h.play({op:'psReplay',follow:'hs-101',high:true,date:'2026-08-24'});
  assert(events.length);assert(!JSON.stringify(events).includes('Tau'));
 }
 h.control('restore',{index:0});check();
});
test('paired week: both campuses change real decisions independently, no Traditional membership or Tau episodes',t=>{
 const file=mkdtempSync(tmpdir()+'/week-pair-')+'/db',g=setup(file);t.after(g.close);g.unlock();
 const pair=g.control('pair');
 for(const index of [pair.line,pair.line-1]){
  if(index!==pair.line)g.control('switch',{index});
  g.control('week');g.finish();
 }
 const db=new DatabaseSync(file,{readOnly:true});t.after(()=>db.close());
 const {lines}=JSON.parse(db.prepare('SELECT body FROM ps0_main').get().body);
 const read=db.prepare('SELECT parent,body FROM ps0_episode WHERE id=?');
 for(const line of lines.slice(-2)){
  const lives=JSON.parse(db.prepare('SELECT body FROM ps0_lives WHERE id=?').get(line.world.populationFrame).body);
  const traditional=line.scenario==='Traditional';
  assert.equal(!!line.world.tauBook,!traditional);
  if(traditional)assert(!lives.some(l=>l.tauEntry||l.tau));
  else assert.equal(lives.slice(560).filter(l=>l.tauEntry?.status==='Verified').length,825);
  const changed=[new Set(),new Set()];
  for(let id=line.head;id;){
   const {parent,body}=read.get(id);id=parent;
   const [words,rows]=JSON.parse(zstdDecompressSync(body));
   if(traditional)assert(!words.some(w=>/\bTau\b/.test(w)));
   if(!words.some(w=>/ instead of /.test(w)))continue;
   for(const [subject,events] of Object.entries(rows))if(+subject&&events?.some(e=>/ instead of .*after experiences/.test(words[e[9]])))changed[+subject<=560?0:1].add(subject);
  }
  console.log(line.scenario,'students with recorded changes, Middle / High',...changed.map(set=>set.size));
  assert(changed.every(s=>s.size));
 }
});
function invited(t){
 const file=mkdtempSync(tmpdir()+'/entry-')+'/db',g=setup(file);g.unlock();g.control('pause');g.close();
 const db=new DatabaseSync(file),profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
 for(const p of profiles.slice(186,373))Object.assign(p.soul,{goal:'Connect',social:'New faces',conflict:'Ask me',avoid:'None'});
 db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));db.close();
 const h=setup(file,g.key);t.after(h.close);h.unlock();const pair=h.control('pair');
 const s=h.play({op:'wing',wing:3}),q=s.students.find(q=>q.grade===7&&Math.abs(q.x-s.me.x)+Math.abs(q.y-s.me.y)<=2);
 const act=(action,args={})=>h.play({op:'psTau',action,psRevision:pair.revision,...args}).me.recollection.tau;
 assert.throws(()=>act('open',{link:`ps0:tau/${q.id}/avatar/2026-08-24/27000`}));
 const {link}=h.play({op:'talk',id:q.id}).me.recollection.tau.inbox[0];
 return {...h,pair,act,link,choose:(action,args)=>act(action,{link,...args})};
}
test('Tau Live peer path: school, restart, two siblings over a week later, no stale or extra commands',t=>{
 const file=mkdtempSync(tmpdir()+'/peer-')+'/db',g=setup(file);g.unlock();g.control('pause');g.close();
 // Controlled starting community, no avatar entry or confirmations.
 const db=new DatabaseSync(file),book=JSON.parse(db.prepare('SELECT body FROM ps0_main').get().body),world=book.lines[0].world;
 const lives=JSON.parse(db.prepare('SELECT body FROM ps0_lives WHERE id=?').get(world.populationFrame).body);
 const profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
 const kin=JSON.parse(db.prepare('SELECT body FROM ps0_kin').get().body);
 const home=['avatar','ms-1070','ms-1071'];
 for(let i=1;i<home.length;i++){
  const group=kin.find(g=>g.includes(home[i])),j=group.indexOf(home[i]);
  if(kin[0][i])[group[j],kin[0][i]]=[kin[0][i],group[j]];
  else kin[0].push(group.splice(j,1)[0]);
 }
 db.prepare('UPDATE ps0_kin SET body=?').run(JSON.stringify(kin));
 for(const i of [0,70,71,72,226])Object.assign(profiles[i].soul,{goal:'Connect',social:'New faces',conflict:'Ask me',avoid:'None'});
 db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));
 for(const index of [0,70,71,72])lives[index].tauEntry={status:'Verified',community:'ps0-g6'};
 world.tauBook.founders['ps0-g6']=['Pico','ms-1070','ms-1071','ms-1072'];
 db.prepare('UPDATE ps0_lives SET body=? WHERE id=?').run(JSON.stringify(lives),world.populationFrame);
 db.prepare('UPDATE ps0_main SET body=?').run(JSON.stringify(book));db.close();
 let h=setup(file,g.key);t.after(()=>h.close());h.unlock();
 const act=(action,args)=>h.play({op:'psTau',action,psRevision:0,...args});
 h.play({op:'wing',wing:3});const {link}=h.play({op:'talk',id:'ms-1226'}).me.recollection.tau.inbox[0];
 for(const action of ['open','read','accept','confirm'])act(action,{link});
 const show=id=>act('show',{id}),advance=date=>{h.control('set',{date});return h.finish().me.recollection.tau};
 assert.throws(()=>show('ms-1226'));assert.throws(()=>show('Pico'));h.play({op:'wing',wing:1});
 for(const args of [{practice:true},{psRevision:1},{alias:true},{code:'bogus'},{id:'avatar'}])assert.throws(()=>act('show',{id:'Pico',...args}));
 h.play({op:'talk',id:'Pico'});assert.equal(show('Pico').me.verification.shown.left,300);h.close();h=setup(file,g.key);h.unlock();
 assert.equal(advance('2026-08-24T07:30:15').progress.peers,1);assert.throws(()=>show('Pico'));
 assert.equal(advance('2026-09-01T18:30').progress.peers,1);show(home[1]);
 assert.equal(advance('2026-09-01T18:30:15').progress.peers,2);show(home[2]);
 const v=advance('2026-09-01T18:30:30');assert.equal(v.progress.peers,3);assert(v.verified);assert.throws(()=>show(home[1]));
});
test('Tau invitation from pending avatar requires a fresh local encounter, not verification',t=>{
 const {play,choose,act,pair,control,finish}=invited(t);
 const send=(args={})=>act('share',{id:'Pico',...args});
 assert.throws(()=>send());for(const a of ['open','read','accept','confirm'])choose(a);
 assert.throws(()=>send());play({op:'wing',wing:1});assert.throws(()=>send({psRevision:0}));
 const read=()=>play({op:'psFollow',follow:'Pico',inspect:true,psRevision:pair.revision}).tau;
 play({op:'talk',id:'Pico'});assert.equal(read().status,'Unaware');const own=send();assert.throws(()=>send());
 const [offer]=read().inbox;assert.equal(offer.source,'avatar');assert.equal(offer.name,'District avatar');assert(!JSON.stringify(offer).includes(own.identity.alias));assert.match(offer.link,/avatar\/Pico\//);
 assert(!JSON.stringify(own).includes(offer.link));assert.equal(read().status,'Invited');
 control('day');const next=finish().me.recollection.tau;assert.equal(next.status,'Pending');assert.deepEqual(next.identity,own.identity);
 assert.throws(()=>send());
});
test('Only opted-in Auto may send a Tau invitation during a permitted real chat',t=>{
 const {play,control,finish,choose,act}=invited(t);
 for(const action of ['open','read','accept','confirm'])choose(action);
 play({op:'wing',wing:1});play({op:'soul',soul:{...play().me.soul,goal:'Connect',social:'New faces',conflict:'Ask me',chat:true,walk:false,help:false}});
 play({op:'mode',mode:'AI'});control('save');
 const shares=()=>{control('set',{date:'2026-08-24T07:42'});return finish().me.recollection.tau.decisions.filter(d=>d.action==='share')};
 assert.equal(shares().length,0);const rev=control('restore',{index:0}).revision;
 act('auto',{enabled:true,psRevision:rev});assert.equal(shares().length,1);
});
test('Tau Auto is independent, revocable during Auto and not a participation order',t=>{
 const {play,control,finish,act,choose}=invited(t);
 const advance=time=>{control('set',{date:'2026-08-24T'+time});return finish().me.recollection.tau};
 const soul={...play().me.soul,goal:'Connect',social:'New faces',conflict:'Ask me',chat:true};play({op:'soul',soul});
 play({op:'mode',mode:'AI'});assert.equal(advance('07:42').status,'Invited');assert.throws(()=>choose('open'));
 play({op:'mode',mode:'Live'});assert.throws(()=>act('auto',{enabled:1}));assert(act('auto',{enabled:true}).auto);
 assert.equal(advance('07:54').status,'Invited');play({op:'mode',mode:'AI'});assert.equal(advance('08:07').status,'Invited','class is not discretionary Auto');
 assert.equal(advance('14:51').status,'Opened');assert(!act('auto',{enabled:false}).auto);assert.equal(advance('15:10').status,'Opened');
 act('auto',{enabled:true});control('save');assert.equal(advance('16:30').status,'Pending');
 control('restore',{index:0});play({op:'soul',soul:{...soul,social:'Solo'}});assert.equal(advance('16:30').status,'Declined');
});
test('Tau returning students choose over separate school turns without carrying standing',t=>{
 const {play,pair,control,finish}=invited(t);
 const inspect=follow=>play({op:'psFollow',follow,inspect:true,psRevision:pair.revision}).tau;
 const advance=time=>{control('set',{date:'2026-08-24T'+time});finish()};
 const id='ms-1186';advance('07:42');assert.equal(inspect(id).status,'Opened');
 advance('09:30');const v=inspect(id);assert(v.joined&&!v.verified&&!v.identity);assert.equal(v.community,'ps0-g7');
 assert.deepEqual(v.decisions.map(d=>d.action),['open','read','accept','confirm']);assert.equal(new Set(v.decisions.map(d=>d.second)).size,4);
 assert.equal(play().me.recollection.tau.status,'Invited');
});
test('Tau entry binds the invitation and separates disclosure, acceptance and fictional identity confirmation',t=>{
 const {play,pair,control,choose,link}=invited(t);
 for(const args of [{link:link+'x'},{link:link.replace('avatar','ms-101')},{psRevision:undefined},{practice:true},{psRevision:0},{id:'avatar'}])assert.throws(()=>choose('open',args));
 assert.throws(()=>choose('accept'));assert.equal(choose('open').status,'Opened');assert.throws(()=>choose('accept'));
 assert.equal(choose('defer').status,'Deferred');assert.equal(choose('reconsider').status,'Opened');
 assert.match(choose('read').disclosure,/standing/);assert.equal(choose('decline').status,'Declined');
 assert.throws(()=>choose('confirm'));choose('reconsider');choose('read');const a=choose('accept');
 assert.equal(a.status,'Accepted');assert(a.identity.alias&&a.identity.band&&a.identity.sex);assert(!a.joined);
 assert.throws(()=>choose('confirm',{name:'Fern'}));const j=choose('confirm');assert(j.joined&&!j.verified&&!j.auto);assert.equal(j.status,'Pending');
 assert.throws(()=>choose('confirm'));const {identity,...privateView}=j;
 assert.deepEqual(play({op:'psFollow',inspect:true,follow:'avatar',psRevision:pair.revision}).tau,privateView);
 const events=play({op:'psReplay',date:'2026-08-24'}).events;assert(j.decisions.every(d=>events.some(e=>e.text===d.text)));
 assert(!JSON.stringify(play().students).includes(j.identity.alias));const alt=control('switch',{index:pair.line-1});assert.throws(()=>choose('open',{psRevision:alt.revision}));
});
test('Tau school conversation, not proximity, can deliver a private share link before any opening',t=>{
 const file=mkdtempSync(tmpdir()+'/tau-')+'/db',g=setup(file);g.unlock();g.control('pause');g.close();
 const db=new DatabaseSync(file),profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
 for(const p of profiles.slice(186,373))Object.assign(p.soul,{goal:'Connect',social:'New faces',conflict:'Ask me',avoid:'None'});
 db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));db.close();
 const h=setup(file,g.key),{play,control}=h;h.unlock();const pair=control('pair');
 const visit=()=>{const s=play({op:'wing',wing:3});assert(!s.me.recollection.tau);
  return s.students.filter(q=>q.grade===7&&Math.abs(q.x-s.me.x)+Math.abs(q.y-s.me.y)<=2)};
 const peers=visit();assert(peers.length);control('save');
 const id=peers[0].id,reply=play({op:'talk',id}),heard=reply.me.recollection.tau;
 assert(heard,'a welcoming seventh grader can bring up Tau');assert.equal(heard.status,'Invited');assert.equal(heard.auto,false);
 assert.equal(heard.inbox[0].source,id);assert.equal(heard.inbox[0].kind,'share link');assert.equal(heard.verified,false);
 assert(!heard.opened&&!heard.installed);assert.equal(reply.report.heard,heard.history[0].text);
 const cuts=follow=>play({op:'psReplay',date:'2026-08-24',...follow&&{follow}}).events;
 assert(cuts().some(e=>e.text===heard.history[0].reaction));assert(!cuts(id).some(e=>e.text===heard.history[0].reaction));
 assert(cuts(id).some(e=>e.text===reply.report.heard));assert(!JSON.stringify(reply.students).includes('tau'));
 control('restore',{index:0});assert(!play().me.recollection.tau);assert(!cuts().some(e=>e.text===reply.report.heard));
 control('switch',{index:pair.line-1});visit();assert(!play({op:'talk',id}).me.recollection.tau);
 control('switch',{index:pair.line});assert.deepEqual(play().me.recollection.tau,heard);h.close();
 const n=setup(file,g.key);t.after(n.close);assert.deepEqual(n.play().me.recollection.tau,heard);assert(!n.play().ps0.scenarios);
 assert.throws(()=>n.play({op:'psFollow',follow:id,inspect:true,psRevision:n.play().ps0.revision}));
});
test('Tau can be heard without an invitation or initiating a conversation, including by resident sixth graders',t=>{
 const file=mkdtempSync(tmpdir()+'/tau-listen-')+'/db',g=setup(file);g.unlock();g.control('pause');g.close();
 const db=new DatabaseSync(file),profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
 for(const p of profiles.slice(186,373))Object.assign(p.soul,{goal:'Connect',social:'New faces',conflict:'Step away',avoid:'None'});
 db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));db.close();
 const h=setup(file,g.key),{play,control}=h;t.after(h.close);h.unlock();play({op:'wing',wing:3});
 control('set',{date:'2026-08-24T07:54'});const s=h.finish();assert.equal(s.me.mode,'Live');
 assert.equal(s.me.recollection.tau?.status,'Heard');assert.deepEqual(s.me.recollection.tau.inbox,[]);
 const cuts=play({op:'psReplay',date:'2026-08-24'}).events;
 assert(!cuts.some(e=>e.title==='Mentioned Tau'));assert(cuts.some(e=>e.title==='Heard about Tau'));
 control('set',{date:'2026-08-24T16:30'});h.finish();
 const students=Array.from({length:87},(_,i)=>play({op:'psFollow',inspect:true,follow:'ms-'+(1099+i),psRevision:0}));
 assert(students.some(v=>v.tau.status==='Heard'),'shared wing');assert(students.some(v=>v.tau.status==='Unaware'));
});
test('Tau High sibling shares a QR at supper only through real speech; listening is not answering',t=>{
 const file=mkdtempSync(tmpdir()+'/tau-supper-')+'/db',g=setup(file,null,Date.parse('2026-08-24T21:59Z'));g.unlock();g.control('pause');g.close();
 const db=new DatabaseSync(file),profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
 Object.assign(profiles[560].soul,{goal:'Connect',interest:'Civics',social:'New faces',conflict:'Ask me',avoid:'None'});
 db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));
 const kin=JSON.parse(db.prepare('SELECT body FROM ps0_kin').get().body);
 const group=kin.find(g=>g.includes('hs-101')),i=group.indexOf('hs-101');
 [group[i],kin[0][1]]=[kin[0][1],group[i]];
 if(kin[0].length>2)kin.find(g=>g.length===1).push(kin[0].pop());
 db.prepare('UPDATE ps0_kin SET body=?').run(JSON.stringify(kin));db.close();
 const h=setup(file,g.key),{play,control}=h;t.after(h.close);h.unlock();
 const jump=date=>{control('set',{date});return h.finish()};
 assert(!jump('2026-08-24T18:29').me.recollection.tau);
 const s=jump('2026-08-24T18:30'),invite=s.me.recollection.tau?.inbox[0];assert.equal(invite?.kind,'QR');
 assert.equal(invite.source,'hs-101');assert(s.me.supper.lines.some(v=>v.incoming&&v.text.includes(invite.text)));
 assert(s.me.supper.canSpeak);assert(!JSON.stringify(play({op:'psHigh',init:true})).includes('ps0:tau'));
 const next=jump('2026-08-25T07:31');assert.deepEqual(next.me.recollection.tau.inbox,[invite]);
 const back=jump('2026-08-24T18:29');assert(!back.me.recollection.tau);assert.deepEqual(jump('2026-08-24T18:30').me.recollection.tau.inbox,[invite]);
});
test('school-night supper: only seated siblings hear each other, with a private, rewindable conversation',t=>{
 const file=mkdtempSync(tmpdir()+'/ps-supper-')+'/db',g=setup(file,null,Date.parse('2026-08-24T21:59Z'));
 g.unlock();g.control('pause');
 const high=g.play({op:'psFollow',high:true,init:true}).roster[0];
 g.close();
 // Put the High student in the avatar’s family by swapping seats in the fixture register.
 const db=new DatabaseSync(file),kin=JSON.parse(db.prepare('SELECT body FROM ps0_kin').get().body);
 const group=kin.find(ids=>ids.includes(high.id)),i=group.indexOf(high.id);
 [group[i],kin[0][1]]=[kin[0][1],group[i]];
 if(kin[0].length>2)kin.find(ids=>ids.length===1).push(kin[0].pop());
 db.prepare('UPDATE ps0_kin SET body=?').run(JSON.stringify(kin));
 const profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
 Object.assign(profiles[560].soul,{social:'Familiar faces',goal:'Connect'});
 db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));db.close();
 const h=setup(file,g.key),{play,control,finish}=h;h.unlock();
 const jump=time=>{control('set',{date:'2026-08-24T'+time});return finish()};
 const talk={op:'psSupper',id:high.id,psRevision:0,date:'2026-08-24',slot:0};
 assert.throws(()=>play(talk));assert.throws(()=>play({op:'talk',id:high.id}));
 assert(!jump('18:29:59').me.supper);assert.throws(()=>play(talk));control('save');
 const s=jump('18:30');assert(s.me.supper?.peers.some(q=>q.id===high.id),'High sibling at the kitchen table');
 assert(!s.broadcast.open);assert.deepEqual(s.students,[]);
 for(const args of [{id:kin[1][0]},{id:'avatar'},{slot:1},{date:'2026-08-25'},{practice:true},{share:0},{psRevision:1}])assert.throws(()=>play({...talk,...args}));
 const after=play(talk);assert.throws(()=>play(talk));
 const cuts=(f,who={})=>f({op:'psReplay',date:talk.date,...who}).events.filter(e=>e.room==='kitchen');
 const history=cuts(play);assert(history.some(e=>e.peer.id===high.id&&e.type==='talk'&&e.why==='Live'));
 assert(after.me.recollection.memories.some(m=>m.peer===high.name&&m.room==='kitchen'&&m.mode==='Live'));
 const follow={follow:high.id,high:true},inspect=()=>play({op:'psFollow',inspect:true,...follow,psRevision:0});
 assert(inspect().memories.some(m=>m.peer==='District avatar'&&m.room==='kitchen'));
 assert(cuts(play,follow).some(e=>e.peer.id==='avatar'&&e.type==='received-talk'&&!e.why));
 control('lock');assert.throws(()=>cuts(play,follow));assert.throws(inspect);
 assert.doesNotMatch(JSON.stringify(play({op:'psHigh',init:true})),/kitchen|supper|Fern/);
 h.close();const n=setup(file,g.key);t.after(n.close);n.unlock();assert.deepEqual(cuts(n.play),history);assert.throws(()=>n.play(talk));
 n.control('restore',{index:0});assert.deepEqual(cuts(n.play),[]);assert(!n.play().me.supper);
 n.control('switch',{index:0});assert.deepEqual(cuts(n.play),history);
 n.control('set',{date:'2026-08-24T19:00'});assert(!n.finish().me.supper);assert.throws(()=>n.play({...talk,psRevision:n.play().ps0.revision}));
 n.control('set',{date:'2026-08-24T18:45'});const back=n.finish();
 assert(back.me.supper.lines.some(v=>v.id===high.id&&v.canReply&&v.text.includes('homework')));
 const answer={...talk,psRevision:back.ps0.revision,slot:1};
 assert.throws(()=>n.play({...answer,decline:'false'}));
 const declined=n.play({...answer,decline:true});assert.match(declined.me.supper.lines.at(-1).text,/my own/);
 assert.throws(()=>n.play(answer));n.control('day');n.finish();
 assert(!cuts(n.play).some(e=>e.text?.includes('yesterday')));
 assert(!n.play({op:'psReplay',date:'2026-08-25'}).events.some(e=>e.room==='kitchen'&&e.text?.includes('yesterday')));
});
test('supper decisions across grades, accelerated and second by second, preserve independent perspectives',t=>{
 const now=Date.parse('2026-08-24T23:29:59Z'),file=mkdtempSync(tmpdir()+'/ps-courses-')+'/db';
 const first=setup(file,null,now);first.unlock();first.control('pause');
 const roster=[...first.play({op:'psFollow',init:true}).roster,...first.play({op:'psFollow',high:true,init:true}).roster];
 const pairs=[[6,7],[6,8],[7,8],[6,9],[7,10],[8,11],[6,12],[7,12]];
 const taken=new Set(),pick=grade=>{const q=roster.find(q=>q.grade===grade&&!taken.has(q.id));taken.add(q.id);return q};
 const siblings=pairs.map(pair=>pair.map(pick)),elder=pick(12);
 first.close();const db=new DatabaseSync(file);
 const groups=[['avatar',elder.id],...siblings.map(pair=>pair.map(q=>q.id)),...roster.filter(q=>!taken.has(q.id)).map(q=>[q.id])];
 db.prepare('UPDATE ps0_kin SET body=?').run(JSON.stringify(groups));
 const profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
 for(const [i,profile] of profiles.entries())Object.assign(profile.soul,{social:taken.has(roster[i].id)?'Familiar faces':'Solo',goal:'Connect',interest:'Art'});
 for(const q of [...siblings.at(-1),siblings.at(-2)[1]])profiles[roster.indexOf(q)].soul.social='Solo';
 db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));db.close();
 const h=setup(file,first.key,now);t.after(h.close);h.unlock();h.control('reset');
 h.control('set',{date:'2026-08-24T18:29:59'});h.finish();
 h.play({op:'soul',soul:{...h.play().me.soul,goal:'Connect',chat:true}});h.play({op:'mode',mode:'AI'});h.control('save');
 const cuts=q=>h.play({op:'psReplay',date:'2026-08-24',follow:q?.id,high:q?.grade>=9||undefined}).events.filter(e=>e.room==='kitchen');
 const inspect=q=>h.play({op:'psFollow',inspect:true,follow:q.id,high:q.grade>=9||undefined,psRevision:h.play().ps0.revision});
 const snapshot=()=>[cuts(),...siblings.flat().map(cuts),cuts(elder)];
 h.control('set',{date:'2026-08-24T18:45'});const fast=h.finish(),events=snapshot();
 assert.equal(fast.me.supper.lines.length,4);assert(events[0].every(e=>e.peer.id===elder.id));
 assert(!events[0].some(e=>e.type==='received-talk'&&e.why));
 assert.throws(()=>h.play({op:'psSupper',psRevision:fast.ps0.revision,date:'2026-08-24',slot:1,id:elder.id}));
 for(const [a,b] of siblings.slice(0,6)){
   for(const [q,r] of [[a,b],[b,a]]){
     const v=inspect(q);assert(v.relationships.some(t=>t.peer===r.name&&t.tie==='Friend'));
     assert(v.acquaintances.some(c=>c.name===r.name&&c.count>=4));
     const lines=cuts(q);assert(lines.every(e=>e.peer.id===r.id&&e.wing===null&&[66600,67500].includes(e.second)));
     assert(lines.some(e=>e.type==='talk'&&cuts(r).some(f=>f.type==='received-talk'&&e.text===f.text&&e.second===f.second)));
   }
 }
 assert.deepEqual(cuts(siblings.at(-1)[0]),[]);assert.deepEqual(cuts(siblings.at(-1)[1]),[]);
 assert(cuts(siblings.at(-2)[1]).some(e=>e.type==='received-talk'));assert(!cuts(siblings.at(-2)[1]).some(e=>e.type==='talk'));
 h.control('restore',{index:0});h.control('resume');
 for(let i=0;i<901;i++){h.away(1000);assert.equal(h.tick(),false)}
 assert.deepEqual(h.play().me.supper,fast.me.supper);assert.deepEqual(snapshot(),events);
 h.control('pause');h.control('set',{date:'2026-08-25T18:30'});
 const next=h.finish();assert(next.me.supper.lines.some(v=>v.text.includes('yesterday')),'Remember yesterday’s homework plans');
 assert.deepEqual(cuts(),events[0]);assert(next.me.recollection.relationships.some(tie=>tie.peer===elder.name));
 assert.match(h.play({op:'psReplay',date:'2026-08-25',follow:elder.id,high:true}).events.find(e=>e.room==='kitchen').text,/yesterday/);
 h.control('pause');h.control('restore',{index:0});h.play({op:'soul',soul:{...h.play().me.soul,chat:false}});
 h.control('set',{date:'2026-08-24T18:45'});h.finish();assert(!cuts().some(e=>e.type==='talk'));assert(cuts().some(e=>e.type==='received-talk'));
});
test('supper is not invented by a silent rewind over a legacy evening',t=>{
 const file=mkdtempSync(tmpdir()+'/ps-old-dinner-')+'/db',now=Date.parse('2026-08-24T23:29Z');
 const old=setup(file,null,now);old.unlock();old.control('pause');
 old.play({op:'soul',soul:{...old.play().me.soul,goal:'Connect',chat:true}});old.play({op:'mode',mode:'AI'});old.close();
 const db=new DatabaseSync(file);
 db.prepare("UPDATE ps0_main SET body=json_remove(json_set(body,'$.lines[0].time',?),'$.lines[0].supperFrom')").run(now+1800000);db.close();
 const game=setup(file,old.key,now);t.after(game.close);game.unlock();game.control('set',{date:'2026-08-24T18:46'});
 assert.deepEqual(game.finish().me.supper.lines,[]);assert.deepEqual(game.play({op:'psReplay',date:'2026-08-24'}).events,[]);
});
test('district families span schools; the avatar and siblings share one private home per branch',t=>{
 const path=mkdtempSync(tmpdir()+'/ps-family-')+'/db',g=setup(path);
 const {play,control}=g;
 const first=play().me.house;
 assert(first?.children.some(q=>q.id==='avatar'),'Missing district family');
 assert(first.history[0]?.text.includes('Fern'),'Family history starts at actual enrollment');
 assert(first.children.length>1);assert(!g.home().me.house);
 const inspect=({id,grade})=>play({op:'psFollow',inspect:true,follow:id,high:grade>=9||undefined,psRevision:play().ps0.revision}).house;
 const sib=first.children.find(q=>q.id!=='avatar');assert.throws(()=>inspect(sib));
 g.unlock();control('pause');control('save');
 for(const q of first.children)assert.deepEqual(inspect(q),first);
 const roster=play({op:'psFollow',init:true}).roster;
 assert.doesNotMatch(JSON.stringify([roster,play().students,play({op:'psHigh',init:true})]),/"(house|parents|children|kin)"/);
 let pair,single;
 for(const q of roster){
   const h=inspect(q);if(h.id===first.id)continue;
   if(h.children.length===1)single=h;
   if(h.children.some(c=>c.grade>=9))pair=h;
   if(single&&pair)break;
 }
 assert(single&&pair);
 for(const q of pair.children)assert(pair.history[0].text.includes(q.name));
 for(const q of pair.children)assert.deepEqual(inspect(q),pair);
 const [mom,dad]=pair.parents;assert.notEqual(mom.id,dad.id);
 assert(mom.answers.length>20&&dad.answers.length===mom.answers.length);
 assert.notDeepEqual(mom.answers.map(v=>v.answer),dad.answers.map(v=>v.answer));
 play({op:'parentAnswer',id:'Mom-0',parent:'Mom',choice:1});
 play({op:'familyText',thread:'Mom',text:'private words'});
 const changed=inspect(sib);assert.equal(changed.parents[0].answers.length,1);
 assert.equal(changed.parents[1].answers.length,0);assert(!JSON.stringify(changed).includes('private words'));
 assert.equal(play().me.phone.events.at(-1).text,'private words');
 assert.deepEqual(play().me.house,changed);assert.notDeepEqual(changed.history,first.history);
 control('day');g.finish();const later=inspect(pair.children[0]);
 assert.notDeepEqual(later.history,pair.history);assert.deepEqual(later,inspect(pair.children.at(-1)));
 const saved=play().me.house;g.close();
 const next=setup(path,g.key);t.after(next.close);next.unlock();
 assert.deepEqual(next.play().me.house,saved);
 const child=pair.children.find(c=>c.grade>=9);
 const other=()=>next.play({op:'psFollow',inspect:true,follow:child.id,high:true,psRevision:next.play().ps0.revision}).house;
 assert.deepEqual(other(),later);next.control('restore',{index:0});
 assert.deepEqual(next.play().me.house,first);assert.deepEqual(other(),pair);
 next.control('reset');assert.deepEqual(other().children,pair.children);assert.notDeepEqual(other().parents,pair.parents);
 next.control('switch',{index:0});assert.deepEqual(other(),later);assert.deepEqual(next.play().me.house,saved);
 next.control('set',{date:'2026-08-24T07:30'});next.finish();
 assert.deepEqual(other(),pair);assert.deepEqual(next.play().me.house,changed);
});
test('family upgrade preserves existing answers, phone and budget; missing saved kin cannot reroll a district',t=>{
 const path=mkdtempSync(tmpdir()+'/ps-upgrade-')+'/db',g=setup(path);
 g.unlock();g.control('pause');g.play({op:'parentAnswer',parent:'Dad',id:'Dad-0',choice:2});
 const old=g.play({op:'familyText',thread:'Dad',text:'keep this'});g.close();
 const db=new DatabaseSync(path);t.after(()=>db.close());
 db.exec(`DELETE FROM ps0_kin;DELETE FROM ps0_homes;
   UPDATE ps0_main SET body=json_remove(body,'$.lines[0].familyRoot','$.lines[0].world.players[0].household.history')`);
 const upgrade=setup(path,g.key);const now=upgrade.play();
 assert.deepEqual(now.me.phone,old.me.phone);assert.deepEqual(now.me.family,old.me.family);
 assert.equal(now.me.house.cash,old.me.house.cash);assert.deepEqual(now.me.house.parents,old.me.house.parents);
 assert.deepEqual(now.me.house.history,[]);
 for(let i=0;i<12;i++)upgrade.play({op:'familyText',thread:'Family',text:'hello'});
 assert.equal(upgrade.play().me.house.history.length,8);upgrade.close();
 assert.equal(db.prepare('SELECT count(*) n FROM ps0_homes').get().n,1);
 db.exec('DELETE FROM ps0_kin');
 const broken=setup(path,g.key);t.after(broken.close);
 assert.throws(()=>broken.play(),/unavailable/);
 assert.equal(db.prepare('SELECT count(*) n FROM ps0_kin').get().n,0);
});
test('new districts follow the current Chicago second without pre-enrollment turns, with or without a key',t=>{
 for(const operator of [secret,null]){
   const now=Date.parse('2026-12-28T14:05:59.975Z');
   const {play,control,away,finish,close}=setup(':memory:',null,now,operator);t.after(close);
   const first=play();assert.equal(first.ps0.running,true);
   assert.equal(first.ps0.stamp,'2026-12-28T08:05:59');assert.equal(first.ps0.progress,1);
   assert.equal(first.ps0.time,first.evilleTime);assert(first.broadcast.open);assert(first.tick<48);
   assert.equal(first.ps0.enabled,!!operator);assert.throws(()=>control('pause'));
   away(25);assert.equal(play({op:'psHigh'}).stamp,'2026-12-28T08:06:00');
   away(3600000);const later=finish();assert.equal(later.ps0.stamp,'2026-12-28T09:06:00');
   assert.equal(later.tick-first.tick,Math.floor(96*48/570)-Math.floor(36*48/570));assert.equal(play({op:'psHigh'}).stamp,later.ps0.stamp);
 }
});
test('restart across the fall clock change processes exactly the student decisions since admission',t=>{
 const path=mkdtempSync(tmpdir()+'/ps0-dst-')+'/journal';
 const friday=Date.parse('2026-10-30T21:40Z'),monday=Date.parse('2026-11-02T13:42Z');
 const first=setup(path,null,friday);assert.equal(first.play().ps0.stamp,'2026-10-30T16:40:00');first.close();
 const next=setup(path,first.key,monday);t.after(next.close);
 const state=next.finish();assert.equal(state.ps0.stamp,'2026-11-02T07:42:00');
 assert.equal(next.play({op:'psHigh'}).stamp,state.ps0.stamp);
 next.unlock();next.control('pause');
 const db=new DatabaseSync(path,{readOnly:true});t.after(()=>db.close());
 const lives=JSON.parse(db.prepare('SELECT body FROM ps0_lives ORDER BY id DESC LIMIT 1').get().body);
 // Friday's final turn, Monday's opening turn and the first 11m53s boundary.
 assert.equal(lives.length,1385);assert(lives.every(q=>q.turns===3));
});
test('a jump before enrollment creates a clean branch at arrival, retaining the live future',t=>{
 const now=Date.parse('2026-12-28T14:05:59.975Z');
 const {play,unlock,control,away,finish,close}=setup(':memory:',null,now);t.after(close);
 unlock();play({op:'rename',name:'Future'});control('save');
 const past=control('set',{date:'2026-08-24T07:30'});
 assert.equal(past.stamp,'2026-08-24T07:30:00');assert.equal(past.running,true);
 assert.equal(play().me.name,'Fern');away(1000);assert.equal(finish().ps0.stamp,'2026-08-24T07:30:01');
 control('switch',{index:0});assert.equal(play().me.name,'Future');assert.equal(play().ps0.running,false);
 const earlier=control('set',{date:'2026-11-26T15:00'});
 assert.equal(earlier.stamp,'2026-11-26T15:00:00');assert.equal(earlier.running,false);
 assert.equal(play().broadcast.open,false);assert.equal(play().tick,0);
 control('restore',{index:0});assert.equal(play().me.name,'Future');
});
test('legacy default and deliberate genesis pauses are indistinguishable: only the operator can branch live',()=>{
 const path=mkdtempSync(tmpdir()+'/legacy-clock-')+'/journal';
 const old=setup(path);old.play();old.close();
 // Pre-change default journal: null anchor, no record of pause intent.
 const db=new DatabaseSync(path);
 db.exec("UPDATE ps0_main SET body=json_set(body,'$.lines[0].anchor',NULL)");
 const journal=()=>db.prepare('SELECT body FROM ps0_main').get().body;
 const original=journal(),now=Date.parse('2026-12-25T18:00Z');
 const current=setup(path,old.key,now);
 assert.equal(current.play().ps0.running,false);assert.equal(current.tick(),false);
 assert.throws(()=>current.control('live'));assert.equal(journal(),original);
 current.unlock();const next=current.control('live');
 assert(next.running);assert.equal(next.stamp,'2026-12-25T12:00:00');assert.equal(current.play().broadcast.open,false);
 assert.deepEqual(JSON.parse(journal()).lines[0],JSON.parse(original).lines[0]);
 current.control('pause');current.close();db.close();
 const later=setup(path,old.key,now+31*86400000);
 assert.equal(later.finish().ps0.stamp,next.stamp);later.unlock();
 assert.equal(later.control('switch',{index:0}).stamp,'2026-08-24T07:30:00');later.close();
});
test('same ordinary screen data, classmates, movement, family and wallet; only aspirations cross',()=>{
 const {home,play,close}=setup();
 const initial=home(),p=play();assert.equal(p.me.grade,6);assert.equal(p.ps0.active,true);
 assert.deepEqual(p.students.find(q=>q.id==='Pico'),{...initial.students.find(q=>q.id==='Pico'),grade:6,wing:1,locker:2});
 for(const k of ['people','rooms','doors','broadcast','hall','coop'])assert.deepEqual(p[k],initial[k],k);
 assert.deepEqual(p.me.account,initial.me.account);assert.deepEqual(p.me.phone,initial.me.phone);
 assert(!p.me.billing&&!p.me.auth&&!p.me.tau);
 assert.equal(play({op:'move',dx:1,dy:0}).me.x,p.me.x+1);assert.equal(home().me.x,p.me.x);
 play({op:'rename',name:'Reed'});assert.equal(home().me.name,'Fern');
 play({op:'soul',soul:{...p.me.soul,walk:true,goal:'Explore'}});
 assert.equal(home().me.soul.goal,'Explore');assert.equal(home().me.soul.walk,false);
 const q=home().me.reflection;home({op:'answer',id:q.id,choice:0});assert.equal(play().me.reflection.answered,1);
 for(const op of ['share','replaceInvite','billing','schoolVote','enterRealm','enroll','rehearse','advanceGrade','unlock','lunch'])assert.throws(()=>play({op}));
 close();
});
test('authorized travel runs actual attendance, Auto, calls and intervening school ticks; paused stays paused',()=>{
 const {control,finish,play,unlock,away,close}=setup();
 assert.throws(()=>control('week'));assert.throws(()=>control('unlock',{key:'bad'}));assert.equal(unlock().god,true);control('pause');
 play({op:'mode',mode:'AI'});play({op:'thought',text:'Today is the day'});
 const trip=control('week');assert(trip.progress<1);assert.throws(()=>play({op:'move',dx:1,dy:0}));
 const end=finish();assert.equal(end.ps0.stamp,'2026-08-31T07:30:00');assert.equal(end.tick,240);
 assert(end.me.log.some(v=>v.type==='Attendance'));assert(!end.me.log.some(v=>v.type==='Rest'));
 assert(!end.me.morning.length);assert.equal(end.ps0.running,false);
 control('resume');control('bell');away(4000);assert.equal(finish().ps0.stamp,'2026-08-31T08:00:00');
 away(3000);assert.equal(finish().ps0.stamp,'2026-08-31T08:00:03');
 control('pause');control('set',{date:'2026-09-04T08:00'});assert.equal(finish().ps0.running,false);
 assert.equal(control('day').target,'2026-09-08T08:00:00');finish();
 control('lock');assert.throws(()=>control('resume'));close();
});
test('rewind branches from prior main-engine actions, immutable future, reset, restore and restart',()=>{
 const path=mkdtempSync(tmpdir()+'/main-ps-')+'/state.db';
 const {key,play,control,finish,unlock,close}=setup(path);unlock();
 play({op:'rename',name:'Reed'});control('save');control('resume');control('bell');finish();
 play({op:'rename',name:'Willow'});control('day');const future=finish();
 assert.throws(()=>control('set',{date:'2026-02-31T08:00'}));
 control('set',{date:'2026-08-24T07:55'});const prior=finish();
 assert.equal(prior.me.name,'Reed');assert.equal(prior.ps0.running,true);assert.equal(prior.ps0.line,1);
 assert.equal(future.registrationDeadline,'Due in 42 days · October 6');
 assert.equal(prior.registrationDeadline,'Due in 43 days · October 6');
 assert(!prior.me.log.some(v=>v.type==='Attendance'));play({op:'rename',name:'Oak'});
 control('switch',{index:0});assert.deepEqual(finish().me,future.me);
 control('restore',{index:0});assert.equal(finish().me.name,'Reed');
 control('reset');assert.equal(finish().me.name,'Fern');close();
 const resumed=setup(path,key);assert.equal(resumed.play().ps0.god,false);
 assert.equal(resumed.unlock().lines.length,4);resumed.control('switch',{index:1});assert.equal(resumed.finish().me.name,'Oak');
 resumed.control('switch',{index:0});assert.equal(JSON.stringify(resumed.finish().me),JSON.stringify(future.me));resumed.close();
});
test('the ordinary world follows shared aspirations during away advancement without borrowing permissions or rewinding a wall deadline',()=>{
 const {home,play,control,finish,unlock,close}=setup();unlock();
 const init=play();play({op:'mode',mode:'AI'});
 play({op:'soul',soul:{...init.me.soul,chat:true,walk:true,help:false}});
 const q=init.me.reflection;play({op:'answer',id:q.id,choice:0});
 home({op:'soul',soul:{...home().me.soul,goal:'Connect',help:true}});
 control('week');const end=finish();
 assert.equal(end.me.soul.help,false);assert.equal(end.me.soul.goal,'Connect');
 assert.equal(end.me.reflection.due,false);assert.equal(home().me.reflection.due,false);
 assert(end.me.progress>0,'Auto actually follows the current shared goal');
 assert.equal(home().me.progress,0);assert.equal(home().me.soul.chat,false);close();
});
test('fast travel matches ordinary one-second scheduling, passing crowds, positions and log times',()=>{
 const directory=mkdtempSync(tmpdir()+'/ps-differential-');
 const {play,control,finish,unlock,close,key:owner}=setup(directory+'/fast');unlock();
 const main=open(':memory:','fixture',start,undefined,{},true);
 const {key}=main.act('',enroll,start);main.act(key,{op:'ackRegistration'},start);
 for(const a of [{op:'help',id:'Pico'},{op:'mode',mode:'AI'}]){main.act(key,a,start);play(a)}
 // Identical assigned questionnaires: compare whole P.S. 0 state against
 // second-by-second play, and the common clock/attendance against Eville.
 const db=new DatabaseSync(directory+'/fast');db.exec(`VACUUM INTO '${directory}/live'`);db.close();
 const live=setup(directory+'/live',owner);live.unlock();live.control('resume');
 let previous=0;
 for(const [elapsed,date] of [[1810,'08:00:10'],[2765,'08:16:05'],[3300,'08:25:00'],[34200,'17:00:00']]){
   for(let step=previous+1;step<=elapsed;step++){
     if(step<elapsed)main.act('',null,start+step*1000);
     live.away(1000);assert.equal(live.tick(),false);
   }
   previous=elapsed;
   const ordinary=main.act(key,{},start+elapsed*1000).state;
   control('set',{date:'2026-08-24T'+date});const fast=finish();
   const real=live.play();
   for(const k of ['students','tick','broadcast','period'])assert.deepEqual(fast[k],real[k],k);
   for(const k of ['tick','broadcast','period'])assert.deepEqual(fast[k],ordinary[k],k);
   for(const k of ['log','friends','helped','room','trail','x','y','progress','thinking','replay'])assert.deepEqual(fast.me[k],real.me[k],k);
   for(const k of ['helped','room','trail','x','y','progress'])assert.deepEqual(fast.me[k],ordinary.me[k],k);
   if(!ordinary.broadcast.open)assert(fast.me.replay.some(e=>e.type==='Inner'&&e.title==='Helping Pico'));
 }
 live.unlock();live.control('pause');live.close();main.close();close();
 const history=name=>{const db=new DatabaseSync(directory+'/'+name,{readOnly:true});try{return JSON.parse(db.prepare('SELECT body FROM ps0_lives ORDER BY id DESC').get().body)}finally{db.close()}};
 assert.deepEqual(history('fast'),history('live'));
});
test('standard off-air practice uses its own disposable copy, never a different account or the persistent world',()=>{
 const {play,control,finish,unlock,close}=setup();unlock();
 control('set',{date:'2026-08-24T17:30'});const off=finish();assert.equal(off.broadcast.open,false);
 const start=play({op:'rehearse'});assert.equal(start.broadcast.practice,true);
 assert(!start.me.recollection);
 assert.throws(()=>play({op:'psClock',action:'reset',practice:true}));
 const next=play({op:'nextBell',practice:true});assert.notEqual(next.broadcast.index,start.broadcast.index);
 const back=play({op:'leavePractice',practice:true});assert.deepEqual(back.me,off.me);assert.deepEqual(back.broadcast,off.broadcast);
 assert.throws(()=>play({practice:true}));close();
});
test('a stale phone cannot write through a timeline change or inherit an old practice',()=>{
 const {play,control,finish,unlock,close}=setup();unlock();
 control('set',{date:'2026-08-24T17:30'});const old=finish().ps0.revision;
 play({op:'rehearse'});control('reset');
 assert.throws(()=>play({op:'rename',name:'Other',psRevision:old}));
 assert.throws(()=>play({op:'psClock',action:'week',psRevision:old}));
 assert.throws(()=>play({practice:true}));assert.equal(play().me.name,'Fern');close();
});
import {floor} from './public/halls.js';
import {commuterPosition} from './public/traffic.js';
test('read-only high school has independent grades and actual scheduled commutes, not middle-school copies',()=>{
 const {play,control,finish,unlock,close}=setup();
 const observe=(follow,init=false)=>play({op:'psHigh',follow,init});
 const before=play();assert(observe().running);unlock();control('pause');control('lock');
 const first=observe(undefined,true);
 assert.equal(first.roster.length,825);assert.equal(first.running,false);
 assert.deepEqual([...new Set(first.roster.map(q=>q.grade))],[9,10,11,12]);
 for(const key of ['id','name']){
   const names=first.roster.map(q=>q[key]);assert.equal(new Set(names).size,names.length);
   assert(!before.students.some(v=>names.includes(v[key])));
 }
 const id=first.roster[0].id;assert.throws(()=>play({op:'talk',id}));assert.throws(()=>observe('Pico'));
 assert.deepEqual(play().me,before.me);
 unlock();control('bell');finish();
 const seats=first.roster.map(v=>{const scene=observe(v.id);return {...scene.focus,section:scene.section}});
 assert.equal(new Set(seats.map(v=>v.room)).size,4);
 assert.equal(new Set(seats.map(v=>[v.room,v.section,v.x,v.y].join())).size,seats.length);
 control('bell');const middle=finish();
 const trips=first.roster.map(v=>observe(v.id));
 for(const [i,v] of trips.entries()){
   assert.equal(v.stamp,middle.ps0.stamp);assert.equal(v.period,'Passing period');
   assert.equal(v.focus.from,seats[i].room);assert.equal(v.focus.id,first.roster[i].id);
   assert.equal(v.roster,undefined);assert.equal(v.school,undefined);
   const {room,x,y}=v.focus;assert(floor(x,y));
   assert.deepEqual({room,x,y},commuterPosition(v.focus,first.school.doors,0,300));
   assert(!middle.students.some(q=>q.id===v.focus.id||q.commuter===v.focus.commuter));
 }
 control('bell');finish();
 for(const {focus} of trips)assert.equal(observe(focus.id).focus.room,focus.to);
 control('set',{date:'2026-08-24T17:00'});finish();
 const off=observe(id);assert.equal(off.open,false);assert(!off.focus);assert.equal(off.next,'2026-08-25');close();
});
test('legacy district journals replay identical high-school scenes on rewind, switch, restore and restart',()=>{
 const path=mkdtempSync(tmpdir()+'/hs-')+'/state.db';
 const {key,play,control,finish,unlock,away,close}=setup(path);
 const observe=ctx=>ctx({op:'psHigh',follow:'hs-303',init:true});
 unlock();control('pause');control('set',{date:'2026-08-24T08:16:05'});finish();control('save');
 const passing=observe(play);assert.equal(passing.period,'Passing period');
 control('resume');away(1000);finish();const moved=observe(play);assert.notDeepEqual(moved.focus,passing.focus);
 assert.deepEqual({room:moved.focus.room,x:moved.focus.x,y:moved.focus.y},commuterPosition(moved.focus,passing.school.doors,66,300));
 control('pause');control('day');finish();const future=observe(play);
 control('set',{date:'2026-08-24T08:16:05'});finish();assert.deepEqual(observe(play),passing);
 control('switch',{index:0});assert.deepEqual(observe(play),future);close();
 const db=new DatabaseSync(path);const saved=db.prepare('SELECT body FROM ps0_main').get().body;
 assert(!saved.includes('hs-303')&&!saved.includes('Pia Singh'));db.close();
 const restored=setup(path,key);assert.deepEqual(observe(restored.play),future);restored.unlock();
 restored.control('restore',{index:0});assert.deepEqual(observe(restored.play),passing);
 restored.control('reset');assert.equal(observe(restored.play).stamp,'2026-08-24T07:30:00');restored.close();
});
test('live high camera keeps the district time across scheduler boundaries without a middle poll',()=>{
 const {play,unlock,control,away,close}=setup();play();unlock();control('resume');away(1250);
 const live=play({op:'psHigh'});
 assert.equal(live.stamp,'2026-08-24T07:30:01');assert.equal(live.advancing,false);
 assert.equal(live.traffic.elapsed,1.25);assert.equal(live.stamp,play().ps0.stamp);close();
});
test('full student lives really run, persist and fork; named and new classmates use the same encounter checks',()=>{
 const path=mkdtempSync(tmpdir()+'/ps0-lives-')+'/db';
 const {key,play,home,unlock,finish,control,close}=setup(path);
 const first=play();assert.equal(first.ps0.students,561);assert.equal(first.ps0.highStudents,825);
 assert(!first.students.some(q=>q.id.startsWith('hall-')));
 assert.equal(first.students.find(q=>q.id==='Pico').grade,6);
 const read=()=>{const db=new DatabaseSync(path,{readOnly:true});try{
   const book=JSON.parse(db.prepare('SELECT body FROM ps0_main').get().body);
   const id=book.lines[book.active].world.populationFrame;
   return JSON.parse(db.prepare('SELECT body FROM ps0_lives WHERE id=?').get(id).body);
 }finally{db.close()}};
 assert.throws(()=>play({op:'talk',id:'ms-1559'}));
 play({op:'help',id:'Pico'});assert.equal(read()[0].bonds.avatar,1);assert(!home().me.helped.Pico);
 unlock();control('save');control('day');const end=finish();
 const lives=read();assert.equal(lives.length,1385);assert(lives.every(q=>q.turns===48));
 assert(lives.every(q=>q.memories.length));
 for(const group of [lives.slice(0,560),lives.slice(560)]){
   // Solo or distant students needn't make friends by force.
   assert(group.filter(q=>Object.keys(q.bonds).length).length>group.length/2);
 }
 assert(!/student_profiles|populationFrame|memories|bonds|weights/.test(JSON.stringify(end.ps0)));
 control('restore',{index:0});assert.equal(read()[0].turns,0);play({op:'talk',id:'Pico'});assert.equal(read()[0].bonds.avatar,2);
 control('switch',{index:0});assert.deepEqual(read(),lives);close();
 const resumed=setup(path,key);resumed.unlock();assert.deepEqual(read(),lives);resumed.close();
});
test('Auto talks to actual nearby residents with reciprocal memory, not a ghost cast',()=>{
 const path=mkdtempSync(tmpdir()+'/ps-auto-')+'/db';const {play,control,finish,unlock,close}=setup(path);unlock();
 const p=play();play({op:'soul',soul:{...p.me.soul,goal:'Connect',chat:true,walk:false}});
 play({op:'mode',mode:'AI'});control('set',{date:'2026-08-24T07:41:53'});const after=finish();
 for(const entry of after.me.log.filter(e=>e.type==='Conversation')){
   const q=after.students.find(q=>q.name===entry.npc.name);assert(q&&Math.abs(q.x-after.me.x)+Math.abs(q.y-after.me.y)<=2);
 }
 assert(after.me.log.some(e=>e.type==='Conversation'));
 const db=new DatabaseSync(path,{readOnly:true});const lives=JSON.parse(db.prepare('SELECT body FROM ps0_lives ORDER BY id DESC').get().body);
 assert(lives.some(p=>p.memories.some(([,peer,op])=>peer==='avatar'&&op==='received-talk')));db.close();close();
});
test('a lift ride at the exact bell cannot redirect automatic attendance',t=>{
 const {play,unlock,control,finish,close}=setup();t.after(close);play();unlock();
 control('bell');assert.equal(finish().ps0.stamp,'2026-08-24T08:00:00');
 assert.equal(play({op:'wing',wing:6}).me.wing,6);
 control('set',{date:'2026-08-24T08:02'});const s=finish();
 assert.equal(s.me.wing,1);assert.equal(s.me.room,s.broadcast.schedule[s.broadcast.index].room);
 assert.equal(s.me.log.filter(e=>e.type==='Attendance').length,1);
});
for(const op of ['attend','observe'])test(`${op} resumes the home route from a different wing`,t=>{
 const {play,unlock,control,finish,close}=setup();t.after(close);play();unlock();
 control('bell');finish();play({op:'wing',wing:6});assert.equal(play({op:'move',dx:1,dy:0}).me.wing,6);
 assert.equal(play({op}).me.wing,1);
 control('set',{date:'2026-08-24T08:02'});const s=finish();
 assert.equal(s.me.wing,1);assert.equal(s.me.room,s.broadcast.schedule[s.broadcast.index].room);
 assert.equal(s.me.log.filter(e=>e.type==='Attendance').length,1);
});
test('exploring a matching room in another wing is not attending class',t=>{
 const {play,unlock,control,finish,away,close}=setup();t.after(close);play();unlock();control('pause');
 control('bell');finish();const s=play({op:'wing',wing:6});
 const room=s.broadcast.schedule[s.broadcast.index].room,door=s.doors[room-1];
 const step=(dx,dy)=>{away(100);play({op:'move',dx,dy})};
 for(let y=s.me.y;y>4;y--)step(0,-1);
 for(let x=s.me.x;x!==door;x+=Math.sign(door-x))step(Math.sign(door-x),0);
 step(0,-1);step(0,-1);
 assert.equal(play().me.thinking,undefined);
 control('set',{date:'2026-08-24T08:02'});const visit=finish();
 assert.equal(visit.me.wing,6);assert.equal(visit.me.room,room);
 assert(!visit.me.log.some(e=>e.type==='Attendance'));
 for(const op of ['raiseHand','ditch'])assert.throws(()=>play({op}),/in class/);
 assert.equal(play({op:'attend'}).me.wing,1);
 play({op:'raiseHand'});assert.equal(play({op:'ditch'}).me.room,0);
});
test('locker wings and camera are real: owner only, no hidden peers, all selectable even outside avatar wing',()=>{
 const {play,unlock,control,finish,close}=setup();const p=play();
 const observe={op:'psFollow',init:true};assert.throws(()=>play(observe));
 unlock();const view=play(observe);assert.equal(view.roster.length,560);assert.equal(view.school.lockers.length,561);
 assert.equal(view.revision,p.ps0.revision);
 assert.equal(play({...observe,high:true}).revision,p.ps0.revision);
 assert.equal(play({op:'psHigh'}).revision,undefined);
 assert.equal(play({op:'psHigh',init:true}).school.lockers.length,825);
 assert.deepEqual(view.school.lockers[0],{number:p.me.locker.number,x:p.me.locker.x,y:3,wing:1});
 const last=view.roster.at(-1);
 const peer=play({op:'psFollow',follow:last.id});assert.equal(peer.focus.grade,8);assert.equal(peer.wing,6);
 assert(!peer.roster&&!peer.school);assert.throws(()=>play({op:'talk',id:last.id}));
 assert.equal(play({op:'wing',wing:6}).me.wing,6);
 assert.throws(()=>play({op:'wing',wing:7}));assert.throws(()=>play({op:'talk',id:'Pico'}));
 play({op:'move',dx:1,dy:0});assert.throws(()=>play({op:'wing',wing:1}));
 control('bell');finish();control('set',{date:'2026-08-24T08:02'});const lecture=finish();
 assert.equal(lecture.me.wing,1);assert(lecture.students.length<=13);
 assert(lecture.students.every(q=>q.section===1));control('lock');assert.throws(()=>play(observe));close();
});
test('a new middle school classmate can be met and remembers the student without sharing their own private data',()=>{
 const {play,close}=setup();play();const state=play({op:'wing',wing:6});
 const stranger=state.students.find(q=>q.id.startsWith('ms-')&&Math.abs(q.x-state.me.x)+Math.abs(q.y-state.me.y)<=2);
 assert(stranger);assert(!('answers' in stranger||'soul' in stranger||'bonds' in stranger));
 const reply=play({op:'talk',id:stranger.id});assert.equal(reply.me.friends[stranger.id],1);
 const again=reply.students.find(q=>q.id===stranger.id);assert.notEqual(again.line,stranger.line);
 assert.throws(()=>play({op:'talk',id:'Pico'}));close();
});
test('God Mode inspector reads only the selected enrollment and timeline, not a reconstructed decision',async t=>{
 const {compareSouls}=await import('./reflections.mjs');
 const path=mkdtempSync(tmpdir()+'/inspect-')+'/journal',g=setup(path);t.after(g.close);
 const {play,control}=g;
 const query={op:'psFollow',inspect:true,follow:'Pico',psRevision:0};
 play();assert.throws(()=>play(query));g.unlock();control('pause');
 const empty=play(query);assert.deepEqual(empty.memories,[]);assert.deepEqual(empty.acquaintances,[]);
 assert.equal(empty.decision,null);assert.equal(empty.thought,null);
 play({op:'talk',id:'Pico'});const met=play(query);
 assert.deepEqual(met.acquaintances,[{name:'District avatar',count:1}]);
 assert.equal(met.memories[0].action,'received-talk');assert.equal(met.decision,null);
 assert.deepEqual(met.thought,play({op:'psFollow',follow:'Pico'}).focus.thought);
 control('set',{date:'2026-08-24T07:41:53'});assert.throws(()=>play(query));g.finish();
 const db=new DatabaseSync(path,{readOnly:true});t.after(()=>db.close());
 const profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
 const lives=JSON.parse(db.prepare('SELECT body FROM ps0_lives ORDER BY id DESC').get().body);
 for(const high of [undefined,true]){
   const frame=play({op:'psFollow',init:true,high});
   assert.doesNotMatch(JSON.stringify([frame,play({op:'psHigh',init:true}),play().students]),/"(answers|weights|memories|impressions|recollection|acquaintances|decision|tendencies|soul)"/);
   const q=frame.roster.at(-1),index=high?1384:559,{answers,soul,weights}=profiles[index],life=lives[index];
   const request={...query,high,follow:q.id},v=play(request);
   assert.equal(v.id,q.id);assert.equal(v.name,q.name);assert.equal(v.revision,0);
   assert.deepEqual(v.answers,compareSouls(q.name,answers,answers).map(({prompt,past})=>({prompt,answer:past})));
   assert.deepEqual(v.weights,weights);assert.equal(v.goal,soul.goal);assert.equal(v.progress,life.progress);assert.equal(v.turns,life.turns);
   assert.deepEqual(v.memories.map(m=>[m.action,m.room]),life.memories.map(m=>m.slice(2,4)));
   const event=play({op:'psReplay',high,follow:q.id,date:'2026-08-24'}).events.findLast(e=>e.why);
   assert(event);assert.deepEqual(v.decision,event);
   for(const bad of [{init:true},{follow:undefined},{psRevision:undefined},{psRevision:1},{high:!high||undefined},{op:'psHigh'},{practice:true},{inspect:1}])assert.throws(()=>play({...request,...bad}));
 }
 control('reset');assert.throws(()=>play(query));assert.deepEqual(play({...query,psRevision:1}).memories,[]);
 control('lock');assert.throws(()=>play({...query,psRevision:1}));
});
// Freeze dispositions, not encounters: the real scheduler and planner still
// have to find a local peer. Silence other initiators to isolate each result.
function focused(t,initiator){
 const path=mkdtempSync(tmpdir()+'/ps-mind-')+'/db',first=setup(path);
 first.unlock();first.control('pause');first.close();
 const db=new DatabaseSync(path);
 const profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
 // Match the concern browser fixture: isolate ordinary encounters from
 // coincident crushes in tests that require a particular planner winner.
 if(initiator===undefined)db.prepare('UPDATE ps0_cast_seed SET seed=1').run();
 for(const [i,{soul}] of profiles.entries())Object.assign(soul,{social:i===initiator?'New faces':'Solo',goal:'Connect',avoid:'None'});
 db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));db.close();
 const game=setup(path,first.key);t.after(game.close);game.unlock();
 const jump=time=>{game.control('set',{date:'2026-08-24T'+time});return game.finish()};
 return {...game,jump,path};
}
test('Live experiences inform Auto and private inspection; a changed decision survives replay and restart',t=>{
 const {play,control,finish,jump,away,path,key}=focused(t);
 const soul={...play().me.soul,goal:'Explore',social:'New faces',chat:true,help:true,walk:false};
 play({op:'soul',soul});const first=play({op:'talk',id:'Pico'}).me;
 assert(first.growth);assert.equal(first.growth.aspiration,null);assert.deepEqual(first.growth.baseline,first.growth.current);
 const hall=jump('16:50').me;
 const move=(dx,dy)=>{away(70);play({op:'move',dx,dy})};
 for(let x=hall.x;x<8;x++)move(1,0);
 for(let y=hall.y;y<15;y++)move(0,1);
 control('set',{date:'2026-08-25T07:30'});finish();control('save');
 const me=play({op:'talk',id:'Pico'}).me;
 assert.equal(me.growth.aspiration,'Connect');assert.deepEqual(me.soul,first.soul);
 assert.deepEqual(me.growth,play({op:'psFollow',follow:'avatar',inspect:true,psRevision:play().ps0.revision}).growth);
 assert(!JSON.stringify(play().students).includes('growth'));
 play({op:'mode',mode:'AI'});control('set',{date:'2026-08-25T07:41:53'});finish();
 const replay=p=>p({op:'psReplay',date:'2026-08-25'}).events;
 const events=replay(play);assert(events.some(e=>e.type==='Conversation'&&/instead of help/.test(e.why)),JSON.stringify(events.map(e=>e.why)));
 const h=setup(path,key);t.after(h.close);h.unlock();assert.deepEqual(h.play().me.growth,me.growth);
 assert.deepEqual(replay(h.play),events);h.control('restore',{index:0});assert.equal(h.play().me.growth.aspiration,null);
});
test('legacy silent rewind cannot manufacture prior influences; new turns can count',t=>{
 const file=mkdtempSync(tmpdir()+'/old-influences-')+'/db',old=setup(file);
 old.unlock();old.control('pause');old.control('set',{date:'2026-08-24T08:30'});old.finish();old.close();
 const db=new DatabaseSync(file);
 db.prepare("UPDATE ps0_main SET body=json_remove(body,'$.lines[0].growthFrom')").run();
 db.prepare("UPDATE student_profiles SET profiles=json_set(profiles,'$[560].soul.avoid','None')").run();db.close();
 const h=setup(file,old.key);t.after(h.close);h.unlock();
 const inspect=()=>h.play({op:'psFollow',follow:'hs-101',high:true,inspect:true,psRevision:h.play().ps0.revision});
 h.control('set',{date:'2026-08-24T08:10'});h.finish();assert.deepEqual(inspect().growth.evidence,[]);
 h.control('set',{date:'2026-08-24T09:00'});h.finish();assert(inspect().growth.evidence.length);assert(inspect().growth.evidence.every(e=>e.second>29400));
});
test('new Live actions count immediately at a legacy branch point',t=>{
 const file=mkdtempSync(tmpdir()+'/legacy-fork-')+'/db',g=setup(file);
 g.unlock();g.control('pause');g.control('bell');g.finish();g.close();
 const db=new DatabaseSync(file);db.prepare("UPDATE ps0_main SET body=json_remove(body,'$.lines[0].growthFrom')").run();db.close();
 const h=setup(file,g.key);t.after(h.close);h.unlock();h.control('set',{date:'2026-08-24T07:30'});h.finish();
 assert.equal(h.play({op:'talk',id:'Pico'}).me.growth.evidence.length,1);
});
test('legacy tuples survive upgrade without inventing feelings or restoring absent traces from episodes',t=>{
 const path=mkdtempSync(tmpdir()+'/ps-old-memory-')+'/db',original=setup(path);
 original.unlock();original.control('pause');original.play({op:'help',id:'Pico'});original.close();
 const db=new DatabaseSync(path);
 const book=JSON.parse(db.prepare('SELECT body FROM ps0_main').get().body),world=book.lines[0].world;
 delete world.players[0].mind.memories;delete world.players[0].mind.impressions;
 delete world.players[0].mind.heart;
 const lives=JSON.parse(db.prepare('SELECT body FROM ps0_lives WHERE id=?').get(world.populationFrame).body);
 lives[0].memories[0].length=4;delete lives[0].impressions;delete lives[0].heart;
 db.prepare('UPDATE ps0_lives SET body=? WHERE id=?').run(JSON.stringify(lives),world.populationFrame);
 db.prepare('UPDATE ps0_main SET body=?').run(JSON.stringify(book));db.close();
 const g=setup(path,original.key);t.after(g.close);g.unlock();
 const student=()=>g.play({op:'psFollow',follow:'Pico',inspect:true,psRevision:0});
 assert.equal(student().memories[0].action,'received-help');assert.deepEqual(student().impressions,[]);
 assert(g.play({op:'psReplay',date:'2026-08-24'}).events.some(e=>e.type==='ContributionRecorded'));
 assert.deepEqual(g.play().me.recollection,{memories:[],impressions:[]});
 g.play({op:'talk',id:'Pico'});assert.equal(student().acquaintances[0].count,2);
 assert.equal(student().memories.length,2);assert.equal(g.play().me.recollection.memories.length,1);
});
test('forgotten help leaves trust that tips a permitted Auto tie, not a grant or reconstructed scene',t=>{
 const {play,control,finish,jump,away,home}=focused(t);
 const inspect=()=>play({op:'psFollow',follow:'Pico',inspect:true,psRevision:play().ps0.revision});
 const soul={...play().me.soul,social:'Familiar faces',goal:'Explore',chat:true,help:true,walk:false};
 play({op:'soul',soul});control('save');
 const help=play({op:'help',id:'Pico'}).me.recollection;
 assert.equal(help.memories[0].mode,'Live');assert.equal(help.memories[0].room,0);
 assert.equal(inspect().memories[0].action,'received-help');
 const archive=()=>play({op:'psReplay',date:'2026-08-24'}).events.find(e=>e.type==='ContributionRecorded');
 const original=archive();assert.equal(original.peer.name,'Pico');
 assert.equal(jump('16:50').me.recollection.memories.find(m=>m.action==='help').room,null);
 assert.equal(inspect().memories.find(m=>m.action==='received-help').room,null);
 control('set',{date:'2026-08-25T16:50'});const hall=finish().me;
 const move=(dx,dy)=>{away(70);play({op:'move',dx,dy})};
 for(let x=hall.x;x<8;x++)move(1,0);
 for(let y=hall.y;y<15;y++)move(0,1);
 const before=play().me.recollection;
 assert(!before.memories.some(m=>m.peer==='Pico'));assert(!inspect().memories.some(m=>m.peer==='District avatar'));
 assert.equal(before.impressions[0].feeling,'Trust');assert.equal(inspect().impressions[0].feeling,'Trust');
 assert.deepEqual(archive(),original);assert.deepEqual(play().me.recollection,before);
 assert(!home().me.recollection);control('save');
 function next(){
   play({op:'mode',mode:'AI'});control('set',{date:'2026-08-26T07:30'});finish();
   return play({op:'psReplay',date:'2026-08-26'}).events.find(e=>e.peer);
 }
 const chat=next();assert.equal(chat?.type,'Conversation');assert.match(chat.why,/trust/);
 assert(play().me.recollection.memories.some(m=>m.peer==='Pico'&&m.mode==='Auto'&&m.action==='talk'));
 control('restore',{index:1});assert.deepEqual(play().me.recollection,before);
 play({op:'soul',soul:{...soul,chat:false}});assert.equal(next().type,'ContributionRecorded');
 control('restore',{index:0});assert.deepEqual(play().me.recollection.impressions,[]);assert.deepEqual(inspect().impressions,[]);
});
test('a later chat can color a faded favor, change Auto and then be questioned without restoring details',t=>{
 const {play,control,jump,finish,away,home,path,key}=focused(t);
 const soul={...play().me.soul,social:'Familiar faces',goal:'Explore',chat:true,help:true,walk:false};
 play({op:'soul',soul});play({op:'help',id:'Pico'});
 const history=()=>play({op:'psReplay',date:'2026-08-24'}).events.find(e=>e.type==='ContributionRecorded');
 const original=history();assert.equal(original.peer.name,'Pico');
 const hall=jump('16:50').me;
 const move=(dx,dy)=>{away(70);play({op:'move',dx,dy})};
 for(let x=hall.x;x<8;x++)move(1,0);
 for(let y=hall.y;y<15;y++)move(0,1);
 control('set',{date:'2026-08-25T07:30'});finish();control('save');
 const oldest=()=>play().me.recollection.memories.filter(m=>m.peer==='Pico').at(-1);
 assert.equal(oldest().action,'help');assert.equal(oldest().room,null);
 const talk=()=>play({op:'talk',id:'Pico'});
 talk();assert.equal(oldest().action,'talk');assert.equal(oldest().belief,'blended');
 assert(!oldest().first);assert(!oldest().recorded);assert(!home().me.recollection);
 assert.deepEqual(history(),original);assert.equal(oldest().action,'talk');control('save');
 const query={op:'psFollow',follow:'avatar',inspect:true,psRevision:play().ps0.revision};
 const reload=setup(path,key);
 try{
   assert.deepEqual(reload.play().me.recollection,play().me.recollection);
   assert.throws(()=>reload.play(query));reload.unlock();
   assert.throws(()=>reload.play({...query,high:true}));
   const avatar=reload.play(query),pico=reload.play({...query,follow:'Pico'});
   for(const [view,action,type] of [[avatar,'talk','ContributionRecorded'],[pico,'received-talk','received-help']]){
     const changed=view.memories.find(m=>m.belief);
     assert.equal(changed.action,action);assert.equal(changed.recorded.type,type);
     assert.equal(changed.recorded.date,'2026-08-24');assert.equal(changed.recorded.second,27000);
   }
   assert.deepEqual(reload.play().me.recollection,play().me.recollection);
 }finally{reload.close()}
 function next(){
   play({op:'mode',mode:'AI'});control('set',{date:'2026-08-25T07:41:53'});finish();
   return play({op:'psReplay',date:'2026-08-25'}).events.find(e=>e.second===27713&&e.peer&&e.why);
 }
 const choice=next();assert.equal(choice.type,'Conversation');assert.match(choice.why,/remember.*chats/);
 control('restore',{index:1});play({op:'soul',soul:{...soul,chat:false}});
 assert.equal(next().type,'ContributionRecorded');assert.equal(oldest().belief,'unsure');
 assert.equal(oldest().room,null);assert.equal(oldest().action,'encounter');
 assert.throws(()=>play({op:'help',id:'Pico'}));assert.deepEqual(history(),original);
 control('restore',{index:0});play({op:'soul',soul:{...soul,social:'New faces'}});talk();
 assert.equal(oldest().action,'help');play({op:'soul',soul});assert.equal(next().type,'ContributionRecorded');
});
test('many newer greetings cannot evict help; routine, greeting and help age separately',t=>{
 const {play,jump}=focused(t);
 const inspect=()=>play({op:'psFollow',follow:'Pico',inspect:true,psRevision:play().ps0.revision});
 play({op:'help',id:'Pico'});
 for(let n=0;n<14;n++)play({op:'talk',id:'Pico'});
 for(const view of [play().me.recollection,inspect()]){
   assert.equal(view.memories.length,15);assert.match(view.memories.at(-1).action,/help$/);
 }
 const school=jump('09:30').me.recollection;
 assert(school.memories.some(m=>m.action==='Attendance'));
 const later=jump('16:50').me.recollection;
 for(const view of [later,inspect()]){
   assert(view.memories.some(m=>m.action.endsWith('help')));
   assert(!view.memories.some(m=>m.action.endsWith('talk')));
 }
 assert(!later.memories.some(m=>m.action==='Attendance'));
 jump('07:41:53');
 assert.equal(inspect().memories.filter(m=>m.peer==='District avatar').length,15);
 assert.equal(play().me.recollection.memories.find(m=>m.action==='help').room,0);
});
test('ordinary repeated district chats keep daily response deduplication; a real change of concern gets its own cut',t=>{
 const {play,home,control}=focused(t);
 const talk=()=>play({op:'talk',id:'Pico'}).me;
 const responses=()=>play({op:'psReplay',date:'2026-08-24'}).events.filter(e=>e.type==='Inner'&&e.peer);
 control('save');
 talk();talk();assert.equal(responses().length,1);
 assert(!play().me.concern);assert(!home().me.concern);
 control('restore',{index:0});play({op:'soul',soul:{...play().me.soul,social:'Familiar faces'}});
 assert(talk().concern);assert(!home().me.concern);assert(!talk().concern);
 assert.equal(responses().length,2);assert.equal(responses()[1].feeling,'relief');
});
test('an awkward introduction crosses a school night, distracts in class and tips a permitted Auto choice',t=>{
 const g=focused(t),{play,control,jump}=g;
 const soul={...play().me.soul,social:'Familiar faces',goal:'Help',chat:true,help:true,walk:false};
 play({op:'soul',soul});
 const intro=play({op:'talk',id:'Pico'}).me;
 assert.match(intro.thinking.text,/awkward/);
 assert.equal(intro.concern?.name,'Pico');
 const inspect=()=>play({op:'psFollow',follow:'Pico',inspect:true,psRevision:play().ps0.revision});
 assert.equal(inspect().concern.name,'Fern');
 assert.equal(jump('08:30').me.concern.name,'Pico');
 const events=follow=>play({op:'psReplay',follow,date:'2026-08-24'}).events;
 for(const follow of [undefined,'Pico']){
   const wandering=events(follow).find(e=>e.title==='Still on my mind');
   assert(wandering.room);assert(!wandering.peer);assert.match(wandering.text,follow?/Fern/:/Pico/);
 }
 // Walk back to Cross Hall before closing. No automatic pursuit.
 const hall=jump('16:50').me;
 const move=(dx,dy)=>{g.away(70);play({op:'move',dx,dy})};
 for(let x=hall.x;x<8;x++)move(1,0);
 for(let y=hall.y;y<15;y++)move(0,1);
 jump('17:01');control('save');play({op:'mode',mode:'AI'});
 control('set',{date:'2026-08-25T07:30'});g.finish();
 const cuts=play({op:'psReplay',date:'2026-08-25'}).events;
 const chat=cuts.find(e=>e.type==='Conversation');assert.equal(chat?.peer.name,'Pico');
 assert.match(chat.why,/awkward.*Pico/);assert.match(cuts.findLast(e=>e.type==='Inner').text,/easier/);
 assert(!play().me.concern);assert(!inspect().concern);
 control('restore',{index:0});
 // Same options and worry, but a stronger value can still win.
 play({op:'soul',soul:{...soul,values:'service'}});play({op:'mode',mode:'AI'});
 control('set',{date:'2026-08-25T07:30'});g.finish();
 const service=play({op:'psReplay',date:'2026-08-25'}).events;
 assert(service.some(e=>e.type==='ContributionRecorded'&&e.peer.name==='Pico'&&/service value/.test(e.why)));
 assert(!service.some(e=>/awkward/.test(e.why)));
 control('restore',{index:0});assert.equal(play().me.concern.name,'Pico');
 play({op:'soul',soul:{...soul,chat:false}});play({op:'mode',mode:'AI'});
 control('set',{date:'2026-08-25T07:30'});g.finish();
 const other=play({op:'psReplay',date:'2026-08-25'}).events;
 assert(!other.some(e=>e.type==='Conversation'||/awkward/.test(e.why)));
 assert(other.some(e=>e.type==='ContributionRecorded'));
});
test('dated episodes survive forgetting and restart, scoped to a subject and immutable branch prefix',t=>{
 const path=mkdtempSync(tmpdir()+'/ps-episodes-')+'/db';
 const first=setup(path);first.unlock();first.control('pause');
 const date='2026-08-24',read=(g,follow,extra={})=>g.play({op:'psReplay',date,follow,...extra}).events;
 const talk=first.play({op:'talk',id:'Pico'}),reaction=first.play({op:'psFollow',follow:'Pico'}).focus.thought;
 const prior=read(first,'Pico'),reply=prior.findLast(e=>e.type==='Inner');assert.equal(reply.text,reaction.text);
 assert.equal(reply.title,reaction.title);assert.equal(prior[0].text,talk.me.log[0].text);
 first.control('save');first.play({op:'help',id:'Pico'});
 const same=read(first,'Pico');assert.deepEqual(same.filter(e=>e.type!=='Heart').map(v=>v.second),[27000,27000,27000,27000]);
 assert.deepEqual(same.slice(0,prior.length),prior);
 first.control('set',{date:date+'T07:41:53'});first.finish();
 const prefix=read(first,'Pico');assert(prefix.some(e=>e.why&&e.second===27713));
 const high=first.play({op:'psFollow',high:true,init:true}).roster[0].id;
 assert(read(first,high,{high:true}).some(e=>e.why));
 first.control('set',{date:'2026-08-25T17:01'});first.finish();first.close();
 const g=setup(path,first.key);t.after(g.close);
 assert.throws(()=>read(g,'Pico'));assert.throws(()=>read(g,high,{high:true}));
 const mine=read(g);assert(mine.some(e=>e.text===talk.me.thinking.text));assert(!mine.some(e=>e.text===reaction.text));
 g.unlock();const future=read(g,'Pico');assert.deepEqual(future.slice(0,prefix.length),prefix);
 assert.deepEqual(g.play({op:'psReplay',follow:high,high:true}).dates,['2026-08-25',date]);
 for(const bad of [{practice:true},{high:true},{owner:'other'},{psRevision:100}])assert.throws(()=>read(g,'Pico',bad));
 g.control('set',{date:date+'T07:41:53'});g.finish();assert.deepEqual(read(g,'Pico'),prefix);
 g.control('restore',{index:0});assert.deepEqual(read(g,'Pico'),prior);
 g.control('switch',{index:0});assert.deepEqual(read(g,'Pico'),future);
 g.control('lock');assert.throws(()=>read(g,'Pico'));assert.deepEqual(read(g),mine);
 g.unlock();g.away(3600000);assert.throws(()=>read(g,'Pico'));
});
test('rewinding an upgraded journal never invents episodes for prior turns',t=>{
 const path=mkdtempSync(tmpdir()+'/ps-upgrade-')+'/db',g=setup(path);
 g.unlock();g.control('pause');g.control('bell');g.finish();g.close();
 const db=new DatabaseSync(path);
 db.exec(`UPDATE ps0_main SET body=json_remove(body,'$.lines[0].head');DROP TABLE ps0_episode;DROP TABLE ps0_resume`);db.close();
 const again=setup(path,g.key);t.after(again.close);again.unlock();
 const read=()=>again.play({op:'psReplay',follow:'Pico',date:'2026-08-24'});
 assert.deepEqual(read().dates,[]);
 again.control('set',{date:'2026-08-24T07:45'});again.finish();assert.deepEqual(read().events,[]);
 again.control('bell');again.finish();assert.equal(read().events[0].second,28425);
});
test('an interrupted clock jump retains its original batches, never re-records catch-up',t=>{
 const path=mkdtempSync(tmpdir()+'/ps-trip-')+'/db',g=setup(path);
 g.unlock();g.control('pause');g.control('day');assert(g.tick());g.close();
 const db=new DatabaseSync(path,{readOnly:true});t.after(()=>db.close());
 const duplicates=()=>db.prepare('SELECT at FROM ps0_episode GROUP BY at HAVING count(*)>1').all();
 assert.deepEqual(duplicates(),[]);assert(db.prepare('SELECT count(*) AS n FROM ps0_episode').get().n>1);
 const again=setup(path,g.key);t.after(again.close);again.finish();again.unlock();
 assert.deepEqual(duplicates(),[]);
 assert(again.play({op:'psReplay',follow:'Pico',date:'2026-08-24'}).events.some(e=>e.second===27713));
});
test('live batches survive recovery once; avatar cuts include actual partners and successful movements only',t=>{
 const path=mkdtempSync(tmpdir()+'/ps-live-')+'/db',g=setup(path);
 const read=(game,follow)=>game.play({op:'psReplay',date:'2026-08-24',follow}).events;
 g.unlock();g.play({op:'talk',id:'Pico'});
 const action=g.play({op:'move',dx:1,dy:0});g.play({op:'move',dx:1,dy:0});
 const mine=read(g);assert.equal(mine.findLast(e=>e.title).peer?.name,'Pico');assert.equal(mine.at(-1).x,action.me.x);
 assert.equal(mine.filter(e=>e.type==='Move').length,1);
 g.away(713000);g.finish();const pico=read(g,'Pico');g.close();
 const db=new DatabaseSync(path,{readOnly:true});t.after(()=>db.close());
 const batches=()=>db.prepare('SELECT count(*) n FROM ps0_episode').get().n,prior=batches();
 const again=setup(path,g.key,start+713000);t.after(again.close);again.finish();again.unlock();
 assert.equal(batches(),prior);assert.deepEqual(read(again,'Pico'),pico);
 again.control('pause');again.control('set',{date:'2026-08-24T17:01'});again.finish();
 const before=batches();again.play({op:'rehearse'});again.play({op:'leavePractice'});assert.equal(batches(),before);
});
test('Live returns a hello; personal ties steer Auto and survive restart, not restoration of a prior branch',t=>{
 const {play,jump,control,path,key,home,finish,away}=focused(t,0);
 play({op:'soul',soul:{...play().me.soul,social:'New faces',goal:'Connect',chat:true,help:false,walk:false}});
 control('save');jump('07:42:00');
 const me=play({op:'help',id:'Pico'}).me;
 assert.equal(me.recollection.relationships?.[0].tie,'Friend');
 assert.match(me.thinking.text,/Pico.*friend/i);
 const cuts=()=>play({op:'psReplay',date:'2026-08-24'}).events;
 assert.equal(cuts().findLast(e=>e.type==='Inner').text,me.thinking.text);
 assert(!home().me.recollection);assert(!JSON.stringify(play().students).includes('relationships'));
 assert(!play({op:'psFollow',follow:'Pico',inspect:true,psRevision:play().ps0.revision}).relationships);
 const hall=jump('16:50').me;
 for(let x=hall.x;x<8;x++){away(80);play({op:'move',dx:1,dy:0})}
 for(let y=hall.y;y<15;y++){away(80);play({op:'move',dx:0,dy:1})}
 control('set',{date:'2026-08-25T07:30'});finish();play({op:'mode',mode:'AI'});
 control('set',{date:'2026-08-25T07:41:53'});finish();
 const auto=play({op:'psReplay',date:'2026-08-25'}).events.find(e=>e.type==='Conversation');
 assert.equal(auto.peer.name,'Pico');assert.match(auto.why,/friend/);
 const reopened=setup(path,key);t.after(reopened.close);
 assert.deepEqual(reopened.play().me.recollection.relationships,play().me.recollection.relationships);
 control('restore',{index:0});assert(!play().me.recollection.relationships);assert(!cuts().some(e=>e.text===me.thinking.text));
});
test('Pico initiates a real hello: one response in the avatar’s live view and Replay, another in Pico’s own voice',t=>{
 const {play,jump}=focused(t,0);
 const state=jump('07:41:53');assert(state.me.log.some(e=>e.type==='Wave'&&e.text.includes('Pico')));
 assert.match(state.me.thinking?.text??'',/Pico/);
 const thought=play({op:'psFollow',follow:'Pico'}).focus.thought;
 assert.match(thought.text,/Fern/);assert(!JSON.stringify(state).includes(thought.text));
 const request={op:'psReplay',date:'2026-08-24'};
 const incoming=play(request).events.filter(e=>e.second===27713);
 assert.equal(incoming[0].peer.name,'Pico');
 assert.equal(incoming[1].type,'Inner');assert.match(incoming[1].text,/Pico/);
 // A first impression can follow the greeting in the same second. Live
 // shows the most recent thought, while TV must retain both in order.
 const thoughts=incoming.filter(e=>e.type==='Inner'||e.type==='Heart');
 assert.equal(thoughts.at(-1).text,state.me.thinking.text);
 const outgoing=play({...request,follow:'Pico'}).events;
 assert.equal(outgoing[0].peer.name,'Fern');assert(outgoing[0].why);assert.equal(outgoing[1].text,thought.text);
 const replay=jump('17:01').me.replay;
 assert.equal(replay.filter(e=>e.response&&e.second===27713).length,1);
 assert.deepEqual(replay.filter(e=>e.second===27713&&(e.type==='Inner'||e.type==='Heart')).map(e=>e.text),thoughts.map(e=>e.text));
});
test('Auto and manual conversations respond on both sides; help, familiarity and preference matter',t=>{
 const {play,control,jump}=focused(t);
 const follow=id=>play({op:'psFollow',follow:id}).focus.thought;
 play({op:'soul',soul:{...play().me.soul,social:'Familiar faces',goal:'Connect',chat:true,walk:false}});
 control('save');assert.equal(follow('Pico'),null);
 const first=play({op:'talk',id:'Pico'});assert.equal(first.me.thinking.feeling,'anticipation');
 assert.equal(follow('Pico').feeling,'anxiety');assert.match(follow('Pico').text,/Fern/);
 const help=play({op:'help',id:'Pico'});assert.match(help.me.thinking.text,/Pico/);
 assert.notEqual(follow('Pico').feeling,'anxiety');assert.match(follow('Pico').text,/Fern/);
 assert.equal(jump('17:01').me.replay.filter(e=>e.response).length,2);
 control('restore',{index:0});assert.equal(follow('Pico'),null);
 play({op:'mode',mode:'AI'});const auto=jump('07:41:53');
 const q=auto.students.find(q=>q.name===auto.me.log.find(e=>e.type==='Conversation').npc.name);
 assert(auto.me.thinking.text.includes(q.name));assert.equal(auto.me.thinking.feeling,'anticipation');
 assert.match(follow(q.id).text,/Fern/);assert.equal(follow(q.id).feeling,'anxiety');
 const archive={op:'psReplay',date:'2026-08-24'};
 const event=auto.me.log.find(e=>e.type==='Conversation');
 assert.equal(play(archive).events.find(e=>e.type==='Conversation').why,event.why);
 assert.equal(play({...archive,follow:q.id}).events[0].text,event.text);
});
test('only a currently authorized follow projects one private thought; reads do not create memories',t=>{
 const path=mkdtempSync(tmpdir()+'/ps-private-')+'/db';
 const game=setup(path);game.unlock();game.control('pause');game.control('save');
 game.control('set',{date:'2026-08-24T07:41:53'});game.finish();
 const db=new DatabaseSync(path,{readOnly:true});t.after(()=>db.close());
 const rows=()=>db.prepare('SELECT * FROM ps0_lives').all();
 const before=rows(),lives=JSON.parse(before.at(-1).body);
 const privateReads=[];
 for(const high of [undefined,true]){
   const op='psFollow',offset=high?560:0;
   const {roster}=game.play({op,high,init:true});
   const i=roster.findIndex((q,j)=>Number.isInteger(lives[j+offset].memories[0][1]));assert(i>=0);
   const action={op,high,init:true,follow:roster[i].id};
   const view=game.play(action),thought=view.focus.thought;
   assert(thought.current);assert.equal(thought.second,27713);
   assert(thought.text.includes(roster[lives[i+offset].memories[0][1]-offset].name));
   const peer=roster[lives[i+offset].memories[0][1]-offset];
   const episode=follow=>game.play({op:'psReplay',high,follow,date:thought.date}).events;
   const mine=episode(roster[i].id),theirs=episode(peer.id);
   // A titled Report can follow a reaction without replacing that thought.
   const lastThought=mine.findLast(e=>e.type==='Inner');
   assert.equal(lastThought.title,thought.title);assert.equal(lastThought.text,thought.text);
   const cut=mine.findLast(e=>!e.title&&e.peer);
   assert.equal(cut.peer.name,peer.name);
   const opposite=cut.type.startsWith('received-')?cut.type.slice(9):'received-'+cut.type;
   assert(theirs.some(e=>e.type===opposite&&e.peer.name===roster[i].name));
   assert(theirs.some(e=>e.type==='Inner'&&e.title&&e.peer?.name===roster[i].name));
   assert.deepEqual(game.play(action),view);
   assert.doesNotMatch(JSON.stringify([view.nearby,view.roster,game.play().students]),/"(thought|concern|mind|soul|bonds|memories|answers|weights|reports|telling|citation)"/);
   if(high)assert.doesNotMatch(JSON.stringify(game.play({...action,high:undefined,op:'psHigh'})),/"(thought|concern)"/);
   privateReads.push([action,thought]);
 }
 assert.deepEqual(rows(),before);
 assert.throws(()=>game.play({op:'psHigh',high:true}));assert.throws(()=>game.play({op:'psFollow',high:'true'}));
 game.close();const next=setup(path,game.key);t.after(next.close);
 for(const [a] of privateReads)assert.throws(()=>next.play(a));
 next.unlock();for(const [a,v] of privateReads)assert.deepEqual(next.play(a).focus.thought,v);
 next.control('set',{date:'2026-08-24T07:42:11'});next.finish();
 for(const [a,v] of privateReads)assert.deepEqual(next.play(a).focus.thought,{...v,current:false});
 next.control('restore',{index:0});for(const [a] of privateReads)assert.equal(next.play(a).focus.thought,null);
 next.control('switch',{index:0});next.away(3600000);
 for(const [a] of privateReads)assert.throws(()=>next.play(a));
 assert.doesNotMatch(JSON.stringify(next.play({op:'psHigh',init:true})),/"thought"/);
});
test('a missed meeting is not rejection; an expired worry cannot affect an incoming encounter before the student’s own turn',async()=>{
 const {newLives,runStudents}=await import('./population.mjs');
 const profiles=['New faces','Familiar faces'].map(social=>({soul:{social,goal:'Connect',avoid:'None',chat:social==='New faces'}}));
 const cast=['Fern','Oak'].map((name,index)=>({name,index,room:1,x:3+index,y:4,wing:1}));
 const lives=newLives(2),b={date:'2026-08-24',second:28800,open:true};
 const turn=step=>runStudents({profiles,lives,cast,b,step,period:'Homeroom'});
 turn(1);assert(!lives[0].concern);assert.equal(lives[1].concern.peer,0);
 cast[1].section=2;b.date='2026-08-25';turn(49);
 assert.equal(lives[1].bonds[0],1);assert.equal(lives[1].concern.name,'Fern');
 cast[1].section=1;b.date='2026-08-26';turn(97);
 assert(!lives[1].concern);assert.equal(lives[1].thought.at(-1),'welcome');
});
test('two residents react from their own sides, remember a peer, and never react through a wall or a poll',async()=>{
 const {newLives,runStudents}=await import('./population.mjs');
 const {residentView}=await import('./school-mind.mjs');
 const profiles=['Familiar faces','Solo'].map(social=>({soul:{social,goal:'Connect',avoid:'None',chat:true}}));
 const cast=['Fern','Oak'].map((name,index)=>({name,index,room:1,x:3+index,y:4,wing:1}));
 const lives=newLives(2),b={date:'2026-08-24',second:28800,open:true};
 const turn=step=>runStudents({profiles,lives,cast,b,step,period:'Homeroom'});
 const views=()=>lives.map(l=>residentView(l.thought,b,1));
 cast[1].section=2;turn(1);assert.deepEqual(views(),[null,null]);
 cast[1].section=1;turn(2);const [a,c]=views();
 assert.match(a.text,/Oak/);assert.equal(a.feeling,'anticipation');
 assert.match(c.text,/Fern/);assert.equal(c.feeling,'anxiety');
 assert.deepEqual(views(),[a,c]);assert.equal(lives[0].bonds[1],1);assert.equal(lives[1].bonds[0],1);
 b.second+=713;turn(3);assert.equal(views()[0].feeling,'relief');
});
