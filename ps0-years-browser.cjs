// AGPL-3.0-only • Move a disposable clock near each opening. Set verifier
// preferences and starting position, never membership, ties or decisions.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {mkdtempSync}=require('node:fs'),{tmpdir}=require('node:os'),{DatabaseSync}=require('node:sqlite');
(async()=>{
 const key='disposable-school-years',dir=mkdtempSync(tmpdir()+'/ps0-years-'),file=dir+'/preview.db';
 const {origin,start}=await (await import('./ps0-fixture.mjs')).preview(key);
 let stop,browser;
 try{
  stop=await start(file);browser=await chromium.launch({channel:'chrome'});
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});ctx.setDefaultTimeout(5500);
  const post=async data=>{const r=await ctx.request.post(origin+'/play',{headers:{origin},data,timeout:30000});assert.equal(r.status(),200,data.op);return r.json()};
  const play=(a={})=>post({realm:'PS0',...a}),clock=(action,args)=>play({op:'psClock',action,...args});
  await post({op:'enroll',adult:true,eligibilityVersion:1,name:'Fern',look:1,invite:'fixture'});await post({op:'ackRegistration'});
  await clock('unlock',{key});await clock('reset');
  const errors=[],p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
  const tap=name=>p.getByRole('button',{name,exact:true}).tap(),phone=()=>p.locator('#bag').tap();
  async function visit(){await p.goto(origin);await phone();await tap('Schoolverse');await tap('Switch');await p.locator('#campus-label').filter({hasText:'P.S. 0'}).waitFor()}
  const shot=async name=>p.screenshot({path:(process.env.PS_SHOTS||dir)+'/'+name+'.png'});
  for(let age=1;age<=3;age++){
   await p.goto('about:blank');await stop();stop=null;
   const db=new DatabaseSync(file),book=JSON.parse(db.prepare('SELECT body FROM ps0_main').get().body),line=book.lines[book.active];
   const date=`${2026+age}-08-24`;
   line.time=Date.parse(date+'T12:29:59Z');line.world.tick=age*48-1;
   line.world.broadcastAnchor={day:Date.parse(date)/86400000,base:age*48};
   if(age===1||age===3){
    if(age===3)Object.assign(line.world.players[0],{room:0,x:8,y:25,wing:7});
    const profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
    for(const q of age===1?profiles.slice(186,373):profiles.slice(560,767))Object.assign(q.soul,{social:'New faces',goal:'Connect',conflict:'Ask me',avoid:'None'});
    db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));
   }
   db.prepare('UPDATE ps0_main SET body=?').run(JSON.stringify(book));db.close();
   stop=await start(file);await clock('unlock',{key});await clock('bell');
   for(let i=0;i<100&&(await play()).ps0.progress<1;i++)await p.waitForTimeout(50);
   assert.equal((await play()).me.grade,6+age);if(age===1)await visit();else await p.goto(origin);
   assert.equal(await p.locator('#grade').innerText(),(6+age)+'th');
   if(age===1){
    await phone();await tap('Inbox');await p.getByText('No messages yet.').waitFor();await tap('All apps');
    assert.equal(await p.getByRole('button',{name:'Tau',exact:true}).count(),0);
    await tap('Backpack');await tap('Campus wings');await tap('Wing 5');await p.locator('dialog[open]').first().waitFor({state:'hidden'});
    const s=await play(),q=s.students.find(q=>q.grade===8&&Math.abs(q.x-s.me.x)+Math.abs(q.y-s.me.y)<=2);assert(q);
    for(let i=0;i<2;i++)await play({op:'talk',id:q.id});
    await p.reload();await phone();await tap('Inbox');
    for(const label of ['Open Tau from '+q.name,'Read how Tau works','Accept terms','Confirm character and join'])await tap(label);
   }else{await phone();await tap('Tau')}
   await p.getByText('Pending verification',{exact:true}).waitFor();
   assert.match(await p.locator('#districtInbox').innerText(),new RegExp('Comet-0 · Band: P.S. 0 · '+(age===3?'Grades 9–12':'Grade '+(6+age))));
   if(age===2){
    await tap('All apps');await tap('Backpack');await tap('Campus wings');await tap('Wing 1');await p.locator('dialog[open]').first().waitFor({state:'hidden'});
    const s=await play(),q=s.students.find(q=>q.grade===6&&Math.abs(q.x-s.me.x)+Math.abs(q.y-s.me.y)<=2);assert(q);
    if((await p.locator('#talk').textContent()).startsWith('Nearby'))await p.locator('#talk').tap();
    await tap('Talk to '+q.name);await tap('Share Tau invitation');await p.getByText('Tau invitation shared.').waitFor();
    const peer=await play({op:'psFollow',inspect:true,follow:q.id,psRevision:s.ps0.revision});
    assert.equal(peer.tau.inbox.filter(m=>m.source==='avatar').length,1);
   }
   if(age===3){
    assert.match(await p.locator('#campus-label').innerText(),/High School/);assert.match(await p.locator('#tauCheck').innerText(),/three different verified High/);
    await shot('grade-nine');
    async function jump(time){
     await clock('set',{date:date+'T'+time});
     for(let i=0;i<100;i++){const s=await play();if(s.ps0.progress===1)return s;await p.waitForTimeout(60)}assert.fail('trip');
    }
    let s=await jump('07:56:10');assert(s.me.verification.nearby.length>=3);
    for(const [i,time] of ['07:56:25','07:56:40','07:56:55'].entries()){
     const q=s.me.verification.nearby[0];await play({op:'talk',id:q.id});
     await p.reload();await phone();await tap('Tau');await tap('Show QR to '+q.name);
     await p.locator('#tauCheck').getByText('Showing '+q.name,{exact:false}).waitFor();
     s=await jump(time);assert.equal(s.me.recollection.tau.progress.peers,i+1);assert.equal(s.me.recollection.tau.verified,i===2);
    }
    await p.reload();await phone();await tap('Tau');await p.getByText('Verified · P.S. 0 High',{exact:true}).waitFor();await shot('verified-nine');
    await p.keyboard.press('Escape');await phone();await tap('Schoolverse');await tap('God Mode');await tap('Follow high school');
    await p.locator('#highSearch').fill('Pico');await p.locator('#highResults button').first().tap();await tap('Inspect student');
    await p.locator('#studentInspector').filter({hasText:'Pico · Grade 9'}).waitFor();await shot('grade-nine-inspect');
   }
  }
  assert.deepEqual(errors,[]);console.log('Chrome: G7 explicit entry → G8 pending → G9 pending → 3 Live peer QRs → verified, High Inspector; screenshots',process.env.PS_SHOTS||dir);
 }finally{await browser?.close();await stop?.()}
})().catch(e=>{console.error(e);process.exitCode=1});
