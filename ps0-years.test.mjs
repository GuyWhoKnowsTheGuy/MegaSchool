// AGPL-3.0-only
import test from 'node:test';
import assert from 'node:assert/strict';
import {open} from './server.mjs';
import {district} from './ps0.mjs';
import {band,community} from './ps0-tau.mjs';
import {schoolTime} from './broadcast.mjs';
import {verify} from './ps0-membership.mjs';
import {districtFamilies} from './ps0-families.mjs';
import {household} from './family.mjs';
import {schoolYears} from './ps0-high.mjs';
import {supper} from './ps0-supper.mjs';
import {newLives} from './population.mjs';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
const secret='fixture-only-preview';
function setup(t,now=Date.parse('2027-08-23T21:59:59Z')){
 const file=mkdtempSync(tmpdir()+'/school-years-')+'/db';let game,key,d;
 function start(){
  game=open(file,'fixture',now,undefined,{},true);
  if(!key){key=game.act('',{op:'enroll',adult:true,eligibilityVersion:1,name:'Fern',look:1,invite:'fixture'},now).key;game.act(key,{op:'ackRegistration'},now)}
  d=game.localCampus(district,secret);clock('unlock',{key:secret});clock('pause');
 }
 const play=(a={})=>d.play(key,a,now),clock=(action,args)=>play({op:'psClock',action,...args});
 const follow=(follow,high=false)=>play({op:'psFollow',follow,...high&&{high},init:true});
 const inspect=(follow,high=false)=>play({op:'psFollow',follow,...high&&{high},inspect:true,psRevision:play().ps0.revision});
 function jump(date){clock('set',{date});let n=0;while(d.tick(now))assert(++n<100);return play()}
 function restart(change){game.close();if(change){const db=new DatabaseSync(file);try{change(db)}finally{db.close()}}start()}
 start();t.after(()=>game.close());return {play,clock,follow,inspect,jump,restart};
}
function edit(db,change){
 const book=JSON.parse(db.prepare('SELECT body FROM ps0_main').get().body),line=book.lines[book.active],world=line.world;
 const lives=JSON.parse(db.prepare('SELECT body FROM ps0_lives WHERE id=?').get(world.populationFrame).body);
 change(world,lives,line);
 db.prepare('UPDATE ps0_lives SET body=? WHERE id=?').run(JSON.stringify(lives),world.populationFrame);
 db.prepare('UPDATE ps0_main SET body=?').run(JSON.stringify(book));
}
test('community changes reset gates only; High retains verified and valid peer progress but loses graduates',t=>{
 const {play,inspect,restart,jump}=setup(t);
 restart(db=>edit(db,(w,lives)=>{
  const profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
  for(const i of [373,560])profiles[i].soul.social='Solo';
  db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));
  const joined=grade=>({status:'Verified',community:community(grade),identity:{alias:'Moon',sex:'Female',band:band(grade)},decisions:[{text:'Prior'}],confirmations:[],qr:{code:'old'}});
  const p=w.players[0];p.mind.tau=[{text:'Before'}];p.mind.tauEntry=joined(6);
  w.tauBook.founders={'ps0-g6':['avatar'],'ps0-g8':['ms-1373']};
  lives[373].tauEntry=joined(8);lives[374].tauEntry={status:'Declined'};
  const e=lives[560].tauEntry=joined(9);e.status='Pending';
  e.confirmations=['hs-102','hs-401'].map(id=>({id,facts:JSON.stringify(['hs-101','Moon',band(9),'Female']),date:'2020-01-01'}));
 }));
 assert.equal(inspect('hs-101',true).tau.progress.peers,2);
 const a=jump('2027-08-24T07:30').me.recollection.tau;
 assert.equal(a.status,'Pending');assert.deepEqual(a.progress,{direct:0,peers:0});assert.equal(a.decisions[0].text,'Prior');
 assert.deepEqual(a.identity,{alias:'Moon',sex:'Female',band:band(7)});assert.equal(a.history[0].text,'Before');
 const incoming=inspect('ms-1373',true).tau;assert.equal(incoming.status,'Pending');assert.equal(incoming.community,'ps0-high');
 assert.equal(inspect('ms-1374',true).tau.status,'Declined');assert(inspect('hs-102',true).tau.verified);
 assert.equal(inspect('hs-101',true).tau.progress.peers,1);
 restart(db=>edit(db,(w,lives)=>{
  assert.deepEqual(w.tauBook.founders,{});assert(!w.players[0].mind.tauEntry.qr);assert(!lives[373].tauEntry.qr);
  assert.equal(lives[373].tauEntry.identity.band,band(9));assert.equal(lives[560].tauEntry.confirmations.length,1);
 }));assert.equal(inspect('ms-1373',true).tau.status,'Pending');
});
test('advancing without a prior invitation or consent does not invent experience; paired branches keep independent lives',t=>{
 const {clock,play,inspect,jump,restart,follow}=setup(t);
 const pair=clock('pair').ps0;
 restart(db=>{
  const book=JSON.parse(db.prepare('SELECT body FROM ps0_main').get().body);
  for(const line of book.lines.slice(-2)){
   line.time=Date.parse('2027-08-24T12:29:59Z');line.world.tick=47;
   line.world.broadcastAnchor={day:Date.parse('2027-08-24')/86400000,base:48};
  }
  db.prepare('UPDATE ps0_main SET body=?').run(JSON.stringify(book));
 });
 const tau=jump('2027-08-24T07:30').me.recollection.tau;
 assert.equal(tau.joined,false);assert.equal(tau.status,'Unaware');assert.deepEqual(tau.history,[]);
 assert.throws(()=>play({op:'psTau',action:'open',psRevision:play().ps0.revision}));
 const kid=follow().roster[0],a=inspect(kid.id);
 clock('switch',{index:pair.line-1});assert.equal(play().me.grade,6);
 assert(!jump('2027-08-24T07:30').me.recollection.tau);
 const b=inspect(kid.id);assert(!b.tau);assert.deepEqual(b.house,a.house);assert.deepEqual(b.answers,a.answers);
 restart(db=>edit(db,(world,lives)=>{assert(!world.tauBook);assert(!lives.some(l=>l.tauEntry))}));
 clock('switch',{index:pair.line});assert.deepEqual(inspect(kid.id).tau,a.tau);
});
test('later intakes meet High at supper and can verify across schools after opening cohorts leave',t=>{
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 // A graduate may still have two younger siblings at the family table.
 const schools=schoolYears([],[]),owner='fixture',avatar={household:household({},0),graduated:true};
 const world={players:[avatar],years:0,tick:1},line={world,history:[{id:1}],scenario:'Tau'};
 let families=districtFamilies(db,schools);families.initialize(owner,line,true);
 for(let years=1;years<=9;years++){
  world.years=years;const district=schools.year(years),arrivals=district.middle.roster.filter(q=>q.grade===6);
  families.admit(owner,line,arrivals);avatar.household.day++;
  const tables=()=>{const groups=[];families.tables(owner,line,avatar,g=>groups.push(g));return groups};
  const groups=tables();assert(groups.flat().every(q=>!q.graduated));
  const twins=groups.find(g=>g.every(q=>q.grade===6));assert(twins);assert(families.related(owner,...twins.map(q=>q.id)));
  if(years<3)continue;
  const pair=groups.find(g=>g.some(q=>q.grade===8)&&g.some(q=>q.grade>=9));assert(pair,'G8/High table');
  const a=pair.find(q=>q.grade===8),b=pair.find(q=>q.grade>=9),home=families.view(owner,line,a.id);
  families=districtFamilies(db,schools);families.admit(owner,line,arrivals);
  assert.deepEqual(families.view(owner,line,b.id),home);
  world.years-=3;assert(!tables().flat().some(q=>q.id===a.id));world.years+=3;
  const lives=newLives(district.actors.length),profiles=lives.map(()=>({soul:{social:'Solo'},weights:{}}));
  for(const q of [a,b]){
   profiles[q.index].soul={social:'New faces',goal:'Connect',chat:false};
   lives[q.index].tauEntry={status:q===a?'Pending':'Verified',community:community(q.grade),identity:{alias:q.name,sex:'Female',band:band(q.grade)}};
  }
  const book={sequence:0,founders:{}},ctx={lives,profiles,membership:()=>({scenario:'Tau',book,near:(p,q)=>families.related(owner,p.pose.id,q.pose.id)})};
  supper({owner,line,world,families,ctx,b:{date:'2035-08-27',day:Date.parse('2035-08-27')/86400000,second:66600}});
  assert.deepEqual(book.founders['ps0-g8'],[a.id]);
 }
});
test('first Chicago opening promotes both schools once, keeps actors and admits a fresh sixth grade across restore and restart',t=>{
 const {play,clock,follow,inspect,jump,restart}=setup(t);
 const old=inspect('ms-1373'),prior=follow().roster;
 clock('save');assert.equal(jump('2027-08-24T07:29:59').me.grade,6);
 const next=jump('2027-08-24T07:30');assert.equal(next.me.grade,7);
 assert.equal(follow('Pico').focus.grade,7);assert.equal(follow('hs-101',true).focus.grade,10);
 const ninth=inspect('ms-1373',true);assert.equal(ninth.grade,9);assert.equal(ninth.house.id,old.house.id);assert.deepEqual(ninth.answers,old.answers);
 assert.throws(()=>follow('hs-401',true));
 const intake=follow().roster.filter(q=>q.grade===6);assert.equal(intake.length,187);
 assert(intake.every(q=>!prior.some(p=>p.id===q.id)));
 const child=inspect(intake.at(-1).id);assert(child.turns<=1);
 assert.equal(child.house.id===old.house.id,child.house.children.some(q=>q.id===ninth.id));
 restart();assert.deepEqual(inspect(intake.at(-1).id),child);
 clock('restore',{index:0});assert.equal(play().me.grade,6);assert.equal(inspect('ms-1373').grade,8);
 jump('2027-08-24T07:30');assert.deepEqual(inspect(intake.at(-1).id).answers,child.answers);assert.deepEqual(inspect(child.id).house,child.house);
 jump('2027-08-24T07:29:59');assert.equal(play().me.grade,6);assert.throws(()=>inspect(child.id));
});
test('real experiences cross a grade and school boundary; intake does not inherit them',t=>{
 const {play,inspect,restart,jump,follow}=setup(t,Date.parse('2027-08-20T12:30:00Z'));
 restart(db=>{
  const profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
  for(const p of profiles)Object.assign(p.soul,{social:'Solo',avoid:'None'});
  db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));
 });
 play({op:'soul',soul:{...play().me.soul,goal:'Connect',chat:true,walk:true}});play({op:'mode',mode:'AI'});
 jump('2027-08-23T19:00');const before=inspect('ms-1373'),avatar=play().me.growth;
 assert.equal(before.growth.aspiration,'Explore');assert(avatar.evidence.some(e=>e.text.includes('Auto')));
 restart();jump('2027-08-24T07:30');const after=inspect('ms-1373',true);
 assert.deepEqual(after.answers,before.answers);assert.deepEqual(after.growth.baseline,before.growth.baseline);
 assert.deepEqual(after.growth.evidence.filter(e=>e.date<'2027-08-24'),before.growth.evidence);
 assert.deepEqual(play().me.growth.evidence.filter(e=>e.date<'2027-08-24'),avatar.evidence);
 const intake=inspect(follow().roster.find(p=>p.grade===6).id);assert.equal(intake.growth.aspiration,null);
 assert(intake.growth.evidence.every(e=>e.date==='2027-08-24'));
});
test('an enrolled sibling still shares daily household updates after avatar graduation',t=>{
 const {inspect,restart,jump}=setup(t,Date.parse('2027-08-17T21:59:59Z'));
 jump('2027-08-18T07:30');
 const before=inspect('avatar').house;
 const sibling=before.children.find(q=>q.id!=='avatar'&&!q.graduated);
 assert(sibling);
 restart(db=>edit(db,w=>{w.players[0].graduated=true}));
 jump('2027-08-19T07:30');
 const after=inspect(sibling.id,sibling.grade>=9).house;
 assert.equal(after.history.at(-1).day,before.history.at(-1).day+1);
 assert.deepEqual(after,inspect('avatar').house);
});
test('eight actual opening bells, weekends, avatar moves to High and graduates; no locker or episode reuse',t=>{
 const {play,inspect,restart,jump,follow}=setup(t);
 let original,first;
 for(let age=1;age<=8;age++){
  let opening=Date.parse(`${2026+age}-08-24T12:30Z`);
  while(!schoolTime(opening).open)opening+=86400000;
  const date=schoolTime(opening).date;
  // Omit the intervening terms, not the boundary or its school tick.
  if(age>1)restart(db=>edit(db,(w,lives,line)=>{
   line.time=Date.parse(`${2026+age}-08-24T12:29:59Z`);
   w.tick=48*age-1;w.broadcastAnchor={day:schoolTime(opening).day,base:w.tick+1};
  }));
  assert.equal(jump(date+'T07:29:59').me.grade,Math.min(12,5+age));
  const state=jump(date+'T07:30');assert.equal(state.me.grade,Math.min(12,6+age));
  const intake=follow().roster.filter(q=>q.grade===6);assert.equal(intake.length,187);
  const student=intake.at(-1),read=(follow,date)=>play({op:'psReplay',follow,date}).events;
  assert(read(student.id,date).some(e=>e.name===student.name));
  if(age===1){first=student;original=read(first.id,date)}
  else {assert.deepEqual(read(first.id,'2027-08-24'),original);assert.deepEqual(read(student.id,'2027-08-24'),[])}
  if(age===3){
   assert.equal(inspect('Pico',true).grade,9);assert(state.students.some(q=>q.id==='Pico'));
   assert.equal(jump(date+'T08:00').broadcast.schedule[1].name,'Grade 9 advisory');
  }
  if(age>=7){assert(state.me.graduated);assert.deepEqual(state.students,[]);assert.throws(()=>play({op:'move',dx:1,dy:0}))}
  if(age===8){
   // Select a new household with predictable income, independent of its random savings choices.
   const salary={'Between jobs':0,Salaried:17800};
   let before,income,child;
   for(const q of intake){
    before=inspect(q.id).house;
    income=before.parents.reduce((sum,p)=>sum+salary[p.job],0);
    if(before.id===`home-${q.id}`&&Number.isFinite(income)&&income!==before.bills){child=q.id;break}
   }
   assert(child);
   jump(schoolTime(opening).next+'T07:30');
   const after=inspect(child).house,net=h=>h.cash+h.learning-h.debt;
   assert.deepEqual(after.history.map(e=>e.day),[age,age+1]);
   assert.match(after.history.at(-1).text,/^Mom: .* · Dad: /);
   assert.equal(net(after)-net(before),income-before.bills);
   restart();assert.deepEqual(inspect(child).house,after);
  }
 }
});
test('third promotion: a real High encounter and a sibling supper can start Tau from scratch',t=>{
 const {play,restart,jump,inspect,follow}=setup(t);
 // Leave the family draw and both schools' memberships untouched.
 restart(db=>{
  const profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
  for(const q of profiles)q.soul.social='Solo';
  db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));
 });
 jump('2027-08-24T07:30');
 for(const age of [2,3]){
  restart(db=>edit(db,(w,lives,line)=>{
   line.time=Date.parse(`${2026+age}-08-24T12:29:59Z`);w.tick=age*48-1;
   w.broadcastAnchor={day:schoolTime(line.time+1000).day,base:w.tick+1};
   const profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
   for(const [i,q] of profiles.entries()){
    q.soul.social='Solo';
    if(age===3&&(i>=560&&i<767||i>=1385&&i<1572)){
     Object.assign(q.soul,{social:'New faces',goal:'Connect',interest:'Civics',conflict:'Ask me',avoid:'None'});
     q.weights={talk:3,visit:0,help:0,known:0,new:0};
    }
   }
   db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));
  }));
  jump(`${2026+age}-08-24T07:30`);
 }
 assert.equal(play().me.recollection.tau.status,'Unaware');
 const s=play({op:'wing',wing:7}),q=s.students.find(q=>q.grade===12&&Math.abs(q.x-s.me.x)+Math.abs(q.y-s.me.y)<=2);assert(q);
 const [invite]=play({op:'talk',id:q.id}).me.recollection.tau.inbox;assert.equal(invite.source,q.id);
 for(const action of ['open','read','accept','confirm'])play({op:'psTau',action,link:invite.link,psRevision:s.ps0.revision});
 assert.equal(play().me.recollection.tau.status,'Pending');
 jump('2029-08-24T18:30');
 const incoming=follow().roster.filter(q=>q.grade===8);
 let sibling;
 for(const q of incoming){
  const candidate=inspect(q.id);
  if(candidate.tau.inbox.some(m=>m.kind==='QR'&&m.grade===12)){sibling=candidate;break}
 }
 assert(sibling);assert(!sibling.tau.joined);
 const source=sibling.tau.inbox.find(m=>m.kind==='QR').source;
 assert.deepEqual(inspect(source,true).house,sibling.house);
 jump('2029-08-27T18:30');restart();
 const verified=incoming.map(q=>q.id).some(id=>{
  const {tau}=inspect(id);return tau.verified&&tau.inbox.some(m=>m.kind==='QR'&&m.grade===12)&&tau.decisions.some(d=>d.reason==='direct');
 });
 assert(verified);
});
test('explicit Live G8 share to an unfamiliar student delivers once and only acknowledges delivery',t=>{
 const {play,restart,jump,inspect}=setup(t);
 jump('2027-08-24T07:30');
 restart(db=>edit(db,(w,lives,line)=>{
  line.time=Date.parse('2028-08-24T12:29:59Z');w.tick=95;
  w.broadcastAnchor={day:schoolTime(line.time+1000).day,base:96};
  w.players[0].mind.tauEntry={status:'Pending',community:community(7),identity:{alias:'Private',sex:'Female',band:band(7)}};
 }));
 const s=jump('2028-08-24T07:30');assert.equal(s.me.grade,8);
 const q=s.students.find(q=>q.grade===6&&Math.abs(q.x-s.me.x)+Math.abs(q.y-s.me.y)<=2);assert(q);
 const share=()=>play({op:'psTau',action:'share',id:q.id,psRevision:s.ps0.revision});
 assert(play({op:'talk',id:q.id}).report.tauShare);
 const result=share(),received=()=>inspect(q.id).tau.inbox.filter(e=>e.source==='avatar');
 assert.equal(received().length,1);assert.equal(result.report.tauDelivered,true);
 assert(!JSON.stringify(result).includes(received()[0].link));assert(!JSON.stringify(received()).includes('Private'));
 assert.throws(share);restart();assert.equal(received().length,1);
});
test('unverified G9 and G10 use identical three distinct peer QR checks',()=>{
 for(const grade of [9,10]){
  const person=(index,grade,status)=>({pose:{index,id:`q${index}`},grade,mind:{tauEntry:{status,community:community(grade),identity:{alias:'Moon',sex:'Female',band:band(grade)}}}});
  const p=person(0,grade,'Pending'),peers=[1,2,3].map(i=>person(i,9+i,'Verified'));
  const ctx={scenario:'Tau',book:{sequence:0,founders:{}},near:()=>true,find:id=>peers.find(q=>q.pose.id===id)};
  for(const [i,q] of peers.entries()){
   const act=action=>verify(ctx,{date:'2030-09-01',second:27000},p,q,{action,code:p.mind.tauEntry.qr?.code,alias:true,band:true,sex:true});
   assert(act('show'));assert.equal(p.mind.tauEntry.qr.route,'peer');assert(act('scan'));assert(act('attest'));
   assert.equal(p.mind.tauEntry.status,i<2?'Pending':'Verified');assert(!act('show'));
  }
 }
});
