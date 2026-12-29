// AGPL-3.0-only
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const origin='http://127.0.0.1:4468';
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs'),dir=fs.mkdtempSync('./ps0-browser-'),path=dir+'/test.sqlite';
const svc=spawn(process.execPath,['--import','data:text/javascript,globalThis.fetch=async()=>{throw Error(%22offline%22)}','server.mjs'],{env:{...process.env,PORT:'4468',SCHOOL_DB:path,SCHOOL_PUBLIC_HOST:'',SCHOOL_INVITE:'fixture',SCHOOL_PREVIEW:'1',SCHOOL_REALTIME:'1',SCHOOL_PS0_KEY:'fixture-only-not-a-real-key'},stdio:['ignore','pipe','inherit']});
(async()=>{
 let browser;
 try{
 await Promise.race([once(svc.stdout,'data'),once(svc,'exit').then(()=>{throw Error('server exited')})]);
 browser=await chromium.launch({channel:'chrome'});
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});p.setDefaultTimeout(20000);
 const errors=[];p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
 const tap=name=>p.getByRole('button',{name,exact:true}).tap();
 const shot=name=>process.env.PS_SHOTS&&p.screenshot({path:require('node:path').join(process.env.PS_SHOTS,name+'.png')});
 const post=async(data,url='/play',client=p.request)=>client.post(origin+url,{headers:{origin},data});
 for(const data of [{op:'enroll',adult:true,eligibilityVersion:1,name:'Fern',look:1,invite:'fixture'},{op:'ackRegistration'}])assert.equal((await post(data)).status(),200);
 const control=async action=>{
   const res=await post({realm:'PS0',op:'psClock',action,...(action==='unlock'?{key:'fixture-only-not-a-real-key'}:{})});
   assert.equal(res.status(),200);return (await res.json()).ps0;
 };
 await control('unlock');await control('pause');await control('reset');
 // No page or observer is open during the scheduled decision.
 const district=async a=>{const res=await post({realm:'PS0',...a});assert.equal(res.status(),200);return res.json()};
 await district({op:'psClock',action:'set',date:'2026-08-24T07:41:53'});
 for(let i=0;(await district({})).ps0.progress<1;i++){assert(i<100);await p.waitForTimeout(100)}
 const db=new DatabaseSync(path,{readOnly:true});
 const lives=JSON.parse(db.prepare('SELECT body FROM ps0_lives ORDER BY id DESC LIMIT 1').get().body);db.close();
 await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 const subjects=[];
 await p.goto(origin);await p.locator('#bag').tap();await tap('Schoolverse');await tap('Switch');
 await p.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor();
 await p.locator('#bag').tap();await tap('Schoolverse');await tap('God Mode');
 for(const high of [false,true]){
   const offset=high?560:0,prefix=high?'high':'ps';
   if(high){await p.setViewportSize({width:1280,height:900});await tap('Follow high school')}
   const {roster}=await district({op:high?'psHigh':'psFollow',init:true});
   const i=roster.findIndex((v,j)=>Number.isInteger(lives[j+offset].memories[0]?.[1]));assert(i>=0);
   const peer=roster[lives[i+offset].memories[0][1]-offset];
   subjects.push({prefix,student:roster[i],peer});
   const select=async q=>{
     await p.locator('#'+prefix+'Search').fill('#'+q.locker);
     await p.locator('#'+prefix+'Results button').first().tap();
   };
   await select(roster[i]);
   await p.locator('#'+prefix+'Focus').filter({hasText:roster[i].name}).waitFor();
   const thought=p.locator('#'+prefix+'Thought');
   assert.equal(await thought.count(),1,'God Mode should show the selected student’s private reaction');
   const words=await thought.innerText();assert(words.includes(peer.name),words);assert.match(words,/Now.*7:41/i);
   assert.equal(await thought.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(238, 230, 255)');
   assert.equal(await thought.locator('b').evaluate(e=>getComputedStyle(e).color),'rgb(51, 35, 79)');
   await thought.scrollIntoViewIfNeeded();await shot(prefix+'-thought');console.log(roster[i].name,words);
   await tap('Inspect student');
   const card=p.locator('#studentInspector'),life=lives[i+offset];
   await card.getByText(/At snapshot/).waitFor();
   assert((await card.innerText()).includes(`${life.progress} matching actions in ${life.turns} turns`));
   for(const label of ['Current tendencies','Acquaintances','Recent memories'])await card.locator('summary').filter({hasText:label}).tap();
   const summary=await card.innerText();assert.match(summary,/familiarity, not friendship/);
   assert(summary.includes(`${peer.name} · ${life.bonds[life.memories[0][1]]}`));
   assert((await card.locator('details').filter({hasText:'Recent memories'}).innerText()).includes(`${peer.name} · `));assert.match(summary,/Explore \+\d/);
   if(!high){
     await p.context().setOffline(true);await card.waitFor({state:'detached'});
     assert.equal(await thought.textContent(),'','private reaction must clear with inspector on offline');
     await p.context().setOffline(false);await thought.filter({hasText:peer.name}).waitFor();
   }
   if(high){
     await district({op:'psClock',action:'set',date:'2026-08-24T07:42:11'});
     await thought.filter({hasText:'Latest thought'}).waitFor();
     assert.equal(await thought.innerText(),words.replace('Now','Latest thought'));
     assert.notEqual(await thought.evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(238, 230, 255)');
   }
   const quiet=roster.find((v,j)=>!lives[j+offset].memories.some(m=>m[1]!=null));assert(quiet);
   await select(quiet);assert(!(await thought.textContent()).includes(peer.name));assert.equal(await card.count(),0);
   await p.locator('#'+prefix+'Focus').filter({hasText:quiet.name}).waitFor();assert.match(await thought.innerText(),/No thought/);
   await tap('Inspect student');await card.getByText('No thought recorded yet.').waitFor();
   if(high){
     await select(roster[i]);await thought.filter({hasText:peer.name}).waitFor();
     await tap('Inspect student');await card.getByText(/Latest thought/).waitFor();
     await control('lock');await card.waitFor({state:'detached',timeout:2200});
     assert.equal(await thought.count(),0,'lock must remove high school thoughts with the inspector');
     assert.equal(await p.getByRole('button',{name:'Inspect student'}).count(),0);
     await p.locator('#psKey').waitFor();
   }
 }
 // Hold the actual decoded payload, so aborting fetch alone cannot win this race.
 const unlock=async()=>{await p.locator('#psKey').fill('fixture-only-not-a-real-key');await tap('Unlock');await p.locator('#psSearch:enabled').waitFor()};
 await unlock();await control('save');
 for(const {prefix,student,peer} of subjects){
   const pick=async()=>{
     if(prefix==='high')await tap('Follow high school');
     await p.locator('#'+prefix+'Search').fill('#'+student.locker);
     await p.locator('#'+prefix+'Results button').first().tap();
   };
   for(const kind of ['follow','inspect','replay']){
     if(kind!=='follow'){await pick();await p.locator('#'+prefix+'Thought').filter({hasText:peer.name}).waitFor()}
     await p.evaluate(({kind,student})=>{
       const read=Response.prototype.json;
       Response.prototype.json=async function(){
         const v=await read.call(this);
         if(kind==='follow'?!v.roster&&v.focus?.id===student.id&&v.focus.thought:
            kind==='inspect'?v.id===student.id&&v.answers:v.events?.some(e=>e.text)){
           Response.prototype.json=read;
           await new Promise(resolve=>window.releasePrivate=resolve);
         }
         return v;
       };
     },{kind,student});
     if(kind==='follow')await pick();else await tap(kind==='inspect'?'Inspect student':'Student episodes');
     await p.waitForFunction(()=>!!window.releasePrivate,null,{timeout:4000});
     const old=await p.locator('.psPanel').elementHandle();
     if(kind==='follow')await control('lock');else await district({op:'psClock',action:'restore',index:0});
     if(kind==='replay')await p.getByText(/Episode closed/).waitFor({timeout:2400});
     else await p.waitForFunction(node=>!node.isConnected,old,{timeout:2400});
     await p.evaluate(async()=>{window.releasePrivate();delete window.releasePrivate;await new Promise(requestAnimationFrame)});
     assert.equal(await p.locator('#studentInspector,#episodeScene,#episodeChapters').count(),0);
     assert.equal(await p.getByRole('button',{name:'Inspect student'}).count(),0);
     if(kind==='follow'){
       assert.equal(await p.locator('#highThought,#psThought,#highConcern,#psConcern').count(),0);
       await unlock();
     }
     if(kind==='replay'){await tap('My schools');await tap('God Mode')}
     console.log(prefix,kind,'discarded delayed private response');
   }
 }
 // A denied inspector read is itself proof of access loss. Hold game polls.
 await tap('Follow high school');await p.locator('#highSearch').fill('#2');await p.locator('#highResults button').first().tap();
 await p.locator('#highFocus').filter({hasText:'Luca Hart'}).waitFor();
 let resume;const pause=new Promise(r=>resume=r);
 await p.route('**/play',async r=>{if(!r.request().postDataJSON().op)await pause;await r.continue()});
 try{
   await control('lock');
   const denied=p.waitForResponse(r=>r.request().postDataJSON()?.inspect&&r.status()===403);
   await tap('Inspect student');await denied;
   await p.locator('#highThought').waitFor({state:'detached',timeout:1000});
 }finally{resume();await p.unrouteAll({behavior:'wait'})}
 assert.deepEqual(errors,[]);
 }finally{await browser?.close();if(svc.kill())await once(svc,'exit');fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
