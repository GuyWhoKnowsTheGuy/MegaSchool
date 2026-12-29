// AGPL-3.0-only • Throwaway offline district, no browser during simulation.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const fs=require('node:fs'),path=require('node:path');
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ps0-replay-'));
const origin='http://127.0.0.1:4472',key='fixture-only-not-a-real-key';
let svc,browser;
async function start(){
 svc=spawn(process.execPath,['--import','data:text/javascript,globalThis.fetch=async()=>{throw Error(%22offline%22)}','server.mjs'],{env:{...process.env,PORT:'4472',SCHOOL_DB:path.join(dir,'district.db'),SCHOOL_PUBLIC_HOST:'',SCHOOL_INVITE:'fixture',SCHOOL_PREVIEW:'1',SCHOOL_REALTIME:'1',SCHOOL_PS0_KEY:key},stdio:['ignore','pipe','inherit']});
 await Promise.race([once(svc.stdout,'data'),once(svc,'exit').then(()=>{throw Error('server exited')})]);
}
async function stop(){if(svc?.kill())await once(svc,'exit')}
(async()=>{
 try{
 await start();browser=await chromium.launch({channel:'chrome'});
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});
 const p=await ctx.newPage();p.setDefaultTimeout(8000);
 const errors=[];p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
 const tap=name=>p.getByRole('button',{name,exact:true}).tap();
 const shot=name=>process.env.PS_SHOTS&&p.screenshot({path:path.join(process.env.PS_SHOTS,name+'.png')});
 const post=async data=>{const res=await p.request.post(origin+'/play',{headers:{origin},data});assert.equal(res.status(),200);return res.json()};
 for(const data of [{op:'enroll',adult:true,eligibilityVersion:1,name:'Fern',look:1,invite:'fixture'},{op:'ackRegistration'}])await post(data);
 const district=a=>post({realm:'PS0',...a}),control=(action,date)=>district({op:'psClock',action,date,key:action==='unlock'?key:undefined});
 async function jump(date){await control('set',date);for(let i=0;(await district({})).ps0.progress<1;i++){assert(i<200);await p.waitForTimeout(100)}}
 await control('unlock');await control('pause');await control('reset');
 await district({op:'soul',soul:{...(await district({})).me.soul,social:'Familiar faces'}});
 const owner=(await district({op:'talk',id:'Pico'})).me.thinking;
 const middle=await district({op:'psFollow',follow:'Pico'});
 const ownerPage=await p.context().newPage();
 await ownerPage.goto(origin);await ownerPage.locator('#bag').tap();
 const choose=name=>ownerPage.getByRole('button',{name,exact:true}).tap();
 await choose('Schoolverse');await choose('Switch');await ownerPage.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor();
 await ownerPage.locator('#bag').tap();await choose('Schoolverse');
 assert.match(await ownerPage.locator('dialog[open]').innerText(),/My current concern.*Pico/s);
 const recall=page=>page.locator('details').filter({has:page.locator('summary',{hasText:'Recent memories'})});
 const feelings=page=>page.locator('details').filter({has:page.locator('summary',{hasText:'Lasting impressions'})});
 assert.equal(await recall(ownerPage).count(),1,'Schoolverse should show my current memories');
 await recall(ownerPage).locator('summary').tap();
 assert.match(await recall(ownerPage).innerText(),/Talked to Pico · Hallway · First hello · Live/);
 await district({op:'help',id:'Pico'});
 await district({op:'soul',soul:{...(await district({})).me.soul,goal:'Connect',chat:true,walk:false}});
 await district({op:'mode',mode:'AI'});
 await jump('2026-08-24T07:41:53');
 await ownerPage.reload();await ownerPage.locator('#bag').tap();await choose('Schoolverse');
 await recall(ownerPage).locator('summary').tap();
 assert.match(await recall(ownerPage).innerText(),/Helped Pico · Hallway · Live/);
 assert.match(await recall(ownerPage).innerText(),/Talked to Pico · Hallway · Auto/);
 await ownerPage.close();await district({op:'mode',mode:'Live'});
 const {roster}=await district({op:'psFollow',high:true,init:true});let high;
 for(const q of roster){high=await district({op:'psFollow',high:true,follow:q.id});if(high.focus.thought)break}
 assert(high.focus.thought);await jump('2026-08-24T08:10');
 const question=(await district({op:'raiseHand'})).me.thinking;
 assert.match(question.text,/on the test/);
 await jump('2026-08-25T17:01');await stop();await start();
 await p.goto(origin);await p.locator('#bag').tap();await tap('Schoolverse');await tap('Switch');
 await p.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor();
 await p.locator('#bag').tap();await tap('Schoolverse');
 const date=p.getByLabel('Episode date'),seek=p.getByLabel('Episode position');
 async function episode(thought,name){
   await date.selectOption('2026-08-24');
   const stamp=new Date(thought.second*1000).toISOString().slice(11,19);
   // The live bubble is the last reaction, even when several have the same title and time.
   const chapters=p.locator('#episodeChapters button').filter({hasText:stamp+' · '+thought.title});
   await chapters.last().tap();await p.locator('#episodeScene').filter({hasText:thought.text}).waitFor();
   const tv=p.locator('.psPanel');
   assert.equal(await tv.locator('.airScreen').count(),1,'historical chapters must drive a retro TV');
   assert.equal(await tv.locator('#inside').innerText(),thought.text);
   assert.equal(await tv.locator('#pause').innerText(),'Play');
   assert.equal(await tv.locator('#full').getAttribute('aria-pressed'),'true');
   if(name==='owner-episode'){
     await tv.locator('#entries button').filter({hasText:question.title}).tap();
     assert.equal(await tv.locator('#inside').textContent(),question.text);
     assert.match(await tv.locator('#words').textContent(),/Absolutely/,'class reply should accompany the reaction');
   }
   const pinned=await tv.locator('#transport').boundingBox();
   await tv.locator('#entries button').last().scrollIntoViewIfNeeded();
   assert.deepEqual(await tv.locator('#transport').boundingBox(),pinned);
   await tv.locator('#episode').tap();const cut=await tv.locator('#bug').textContent();
   await tv.locator('#original').tap();assert.equal(await tv.locator('#bug').textContent(),cut);
   assert.equal(await tv.locator('#full').getAttribute('aria-pressed'),'true');
   console.log('matching chapters',await chapters.count());
   assert.match(await p.locator('#episodeScene').innerText(),/2026-08-24/);
   await shot(name);await seek.focus();await p.keyboard.press('Home');assert.equal(await seek.inputValue(),'0');
   if(name==='ps-episode')assert.equal(await tv.locator('#speaker').textContent(),'Pico','recorded Pico line must not be attributed to Fern');
   await tv.locator('#rate').selectOption('2');
   await tap('Play episode');await p.waitForFunction(()=>document.querySelector('#episodeSeek')?.value>0);
   await tap('Pause episode');const index=await seek.inputValue();await p.waitForTimeout(1900);assert.equal(await seek.inputValue(),index);
   console.log(name,thought.title,thought.text);
 }
 assert.equal(await p.getByRole('button',{name:'My episodes'}).count(),1,'owner should get dated playback while locked');
 await recall(p).locator('summary').tap();await feelings(p).locator('summary').tap();
 assert.doesNotMatch(await recall(p).innerText(),/First hello · Live|Helped Pico · .*Live/);
 assert.match(await feelings(p).innerText(),/Pico · (Warmth|Trust)/);
 await tap('My episodes');await episode(owner,'owner-episode');await tap('My schools');
 await tap('God Mode');await p.locator('#psKey').fill(key);await tap('Unlock');
 for(const [prefix,view] of [['ps',middle],['high',high]]){
   if(prefix==='high'){await p.setViewportSize({width:1280,height:900});await tap('Follow high school')}
   const input=p.locator('#'+prefix+'Search');await input.fill('#'+view.locker);await p.locator('#'+prefix+'Results button').first().tap();
   const inspect=p.getByRole('button',{name:'Inspect student',exact:true});
   const card=p.locator('#studentInspector');
   if(prefix==='ps'){
     let release,ready;
     const gate=new Promise(r=>release=r),held=new Promise(r=>ready=r);
     const delay=async route=>{
       if(!route.request().postDataJSON()?.inspect)return route.continue();
       const response=await route.fetch();ready();await gate;await route.fulfill({response});
     };
     await p.route('**/play',delay);await inspect.tap();
     await Promise.race([held,p.waitForTimeout(5000).then(()=>assert.fail('No inspector request'))]);
     await input.fill('#561');await p.locator('#psResults button').first().tap();
     release();await p.unrouteAll({behavior:'wait'});await inspect.waitFor();
     assert.equal(await card.count(),0);
     await input.fill('#'+view.locker);await p.locator('#psResults button').first().tap();
   }
   await inspect.tap();
   const v=await district({op:'psFollow',inspect:true,psRevision:(await district({})).ps0.revision,follow:view.focus.id,high:prefix==='high'||undefined});
   await card.getByText(v.decision.why,{exact:true}).waitFor();
   assert((await card.innerText()).includes(v.name));
   await recall(p).locator('summary').tap();await feelings(p).locator('summary').tap();
   assert.match(await recall(p).innerText(),/Hallway|Fading|Explored|Studied|Talked|Helped|Heard/);
   assert.match(await feelings(p).innerText(),/· (Wariness|Warmth|Trust)/);
   if(prefix==='ps')assert.match(await feelings(p).innerText(),/District avatar · (Warmth|Trust)/);
   await card.scrollIntoViewIfNeeded();await shot(prefix+'-student');
   await card.getByText(/Soul answers/).tap();
   for(const {prompt,answer} of v.answers){assert(await card.getByText(prompt,{exact:true}).isVisible());assert(await card.getByText(answer,{exact:true}).isVisible())}
   assert(await card.evaluate(e=>e.scrollWidth<=e.clientWidth));
   await card.getByText(v.answers[0].prompt,{exact:true}).scrollIntoViewIfNeeded();await shot(prefix+'-answers');
   if(prefix==='ps'){
     await p.context().setOffline(true);await card.waitFor({state:'detached',timeout:4500});
     await p.context().setOffline(false);
   }
   await tap('Student episodes');await episode(view.focus.thought,prefix+'-episode');
   const {events}=await district({op:'psReplay',follow:view.focus.id,high:prefix==='high'||undefined,date:'2026-08-24'});
   const n=events.findIndex(e=>e.why);assert(n>=0);
   await p.getByLabel('Recorded decisions').selectOption(String(n));
   await p.locator('#episodeScene').getByText(events[n].why,{exact:true}).waitFor();
   assert.equal(await seek.inputValue(),String(n));
   if(prefix==='ps'){
     await p.context().setOffline(true);
     await p.locator('#episodeScene').waitFor({state:'detached',timeout:4500});
     await p.context().setOffline(false);await tap('My schools');await tap('God Mode');
   }
 }
 await control('lock');await p.locator('#episodeScene').waitFor({state:'detached'});
 assert.equal(await p.locator('.psPanel .airScreen,.psPanel #entries').count(),0);assert.deepEqual(errors,[]);
 }finally{await browser?.close();await stop();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});