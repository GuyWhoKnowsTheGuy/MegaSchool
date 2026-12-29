// AGPL-3.0-only • Real clock, real choices, fixed dispositions in a disposable district.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite');
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ps0-concern-')),file=path.join(dir,'district.db');
const origin='http://127.0.0.1:4474',key='fixture-only-not-a-real-key';
let svc,browser;
async function start(){
 svc=spawn(process.execPath,['--import','data:text/javascript,globalThis.fetch=async()=>{throw Error(%22offline%22)}','server.mjs'],{env:{...process.env,PORT:'4474',SCHOOL_DB:file,SCHOOL_PUBLIC_HOST:'',SCHOOL_INVITE:'fixture',SCHOOL_PREVIEW:'1',SCHOOL_REALTIME:'1',SCHOOL_PS0_KEY:key},stdio:['ignore','pipe','inherit']});
 await Promise.race([once(svc.stdout,'data'),once(svc,'exit').then(()=>{throw Error('server exited')})]);
}
async function stop(){if(svc?.kill())await once(svc,'exit')}
(async()=>{
 try{
 await start();browser=await chromium.launch({channel:'chrome'});
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});ctx.setDefaultTimeout(8000);
 const post=async data=>{const res=await ctx.request.post(origin+'/play',{headers:{origin},data});assert.equal(res.status(),200);return res.json()};
 const district=a=>post({realm:'PS0',...a}),control=(action,date)=>district({op:'psClock',action,date,key:action==='unlock'?key:undefined});
 async function jump(date){
   assert.equal(ctx.pages().length,0);await control('set',date);
   for(let i=0;(await district({})).ps0.progress<1;i++){assert(i<200);await new Promise(r=>setTimeout(r,100))}
 }
 for(const data of [{op:'enroll',adult:true,eligibilityVersion:1,name:'Fern',look:1,invite:'fixture'},{op:'ackRegistration'}])await post(data);
 await control('unlock');await control('pause');await control('reset');await stop();
 // No encounters or decisions seeded. Alternate students who initiate and those who prefer helping.
 const db=new DatabaseSync(file),profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
 for(const [i,{soul,weights}] of profiles.entries()){
   Object.assign(soul,{social:i%2?'Familiar faces':'New faces',goal:i%2?'Help':'Connect',avoid:'None',interest:'Art'});
   for(const k in weights)weights[k]=0;
 }
 // Keep the fictional cast draw fixed as well as the students’ Souls.
 db.prepare('UPDATE ps0_cast_seed SET seed=1').run();
 db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));db.close();
 await start();await control('unlock');await jump('2026-08-24T17:01');await stop();await start();await control('unlock');
 // Fin now has a competing best friend; keep that case as a counterexample
 // alongside a high-school student whose unresolved concern does win.
 const errors=[],subjects=[['ps','Delta'],['high','hs-1173']];
 for(const before of [true,false]){
   await jump(before?'2026-08-25T07:30':'2026-08-25T07:53:45');
   const fin=await district({op:'psFollow',follow:'hs-104',high:true,inspect:true,psRevision:(await district({})).ps0.revision});
   if(before)assert.equal(fin.concern?.name,'Marcel Quinn');
   if(!before){
     // The previous examples now have two days of help. Their aspiration
     // can outweigh the concern. Preserve that countercase and its replay.
     for(const [follow,high] of [['Maple',undefined],['hs-1039',true]]){
       const v=await district({op:'psFollow',follow,high,inspect:true,psRevision:(await district({})).ps0.revision});
       assert.match(v.decision.why,/help with .* instead of talk with .*Help aspiration/);
       const e=await district({op:'psReplay',follow,high,date:'2026-08-25'});
       assert(e.events.some(event=>event.type==='help'&&event.why===v.decision.why));
     }
     assert.equal(fin.relationships.find(t=>t.tie==='Best friend').peer,fin.decision.peer.name);
     assert.match(fin.decision.why,/best friend/);assert.doesNotMatch(fin.decision.why,/awkward/);
     // A later incoming hello can resolve it even though Fin chose the best friend.
     const {events}=await district({op:'psReplay',follow:'hs-104',high:true,date:'2026-08-25'});
     const choice=events.findLastIndex(e=>e.why);
     assert(choice>=0&&!events.slice(0,choice+1).some(e=>e.peer?.name==='Marcel Quinn'));
     if(!fin.concern)assert(events.slice(choice+1).some(e=>e.type==='received-talk'&&e.peer?.name==='Marcel Quinn'));
     else assert.equal(fin.concern.name,'Marcel Quinn');
   }
   const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
   p.on('response',r=>{if(r.request().postDataJSON()?.op==='psReplay')console.log('Replay',r.request().postDataJSON().date,r.status())});
   const tap=name=>p.getByRole('button',{name,exact:true}).tap();
   const shot=async name=>{if(process.env.PS_SHOTS)await p.screenshot({path:path.join(process.env.PS_SHOTS,name+'.png')})};
   await p.goto(origin);await p.locator('#bag').tap();await tap('Schoolverse');
   await tap('Switch');await p.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor();await p.locator('#bag').tap();await tap('Schoolverse');
   await tap('God Mode');
   for(const subject of subjects){
     const [prefix,follow]=subject,high=prefix==='high'||undefined;
     if(high){await p.setViewportSize({width:1280,height:900});await tap('Follow high school')}
     const view=await district({op:'psFollow',follow,high}),card=p.locator('#studentInspector');
     const inspector=await district({op:'psFollow',follow,high,inspect:true,psRevision:(await district({})).ps0.revision});
     await p.locator('#'+prefix+'Search').fill('#'+view.locker);await p.locator('#'+prefix+'Results button').first().tap();
     await tap('Inspect student');await card.getByText(/Snapshot ·/).waitFor();
     const concern=p.locator('#'+prefix+'Concern');
     if(before){
       const c=subject[2]=inspector.concern;assert(c);assert.deepEqual(view.focus.concern,c);
       assert((await card.innerText()).includes(c.text),'Separate current concern missing in inspector');
       assert((await concern.innerText()).includes(c.text));assert.match(await concern.innerText(),/2026-08-24/);
       await concern.scrollIntoViewIfNeeded();await shot(prefix+'-concern');
       await ctx.setOffline(true);await card.waitFor({state:'detached'});assert.equal(await concern.textContent(),'');await ctx.setOffline(false);
     }else{
       const {name}=subject[2];assert.notEqual(inspector.concern?.name,name);assert(!(await concern.textContent()).includes(name));
       assert(inspector.decision.why.includes('awkward first hello with '+name));assert((await card.innerText()).includes(inspector.decision.why));
       await tap('Student episodes');const scene=p.locator('#episodeScene');
       await p.getByLabel('Episode date').selectOption('2026-08-24');
       await scene.filter({hasText:'2026-08-24'}).waitFor();
       // More than one introduction may have the same chapter title.
       const recorded=async date=>(await district({op:'psReplay',follow,high,date})).events;
       let cuts=await recorded('2026-08-24');
       const chapter=async(title,text)=>{
         const n=cuts.findIndex(e=>e.title===title&&e.text.includes(text));assert(n>=0,title+' · '+text);
         await p.locator('#episodeChapters button').filter({hasText:new RegExp(title+' · #'+(n+1)+'$')}).tap();
         await scene.filter({hasText:text}).waitFor();
       };
       await chapter('Taking a chance',name);await chapter('Still on my mind',name);await shot(prefix+'-intrusion');
       await p.getByLabel('Episode date').selectOption('2026-08-25');
       cuts=await recorded('2026-08-25');
       const decisions=p.getByLabel('Recorded decisions');await decisions.locator('option').filter({hasText:'Talked to '+name}).first().waitFor({state:'attached'});
       await decisions.selectOption(String(cuts.findLastIndex(e=>e.why===inspector.decision.why)));
       await scene.getByText(inspector.decision.why,{exact:true}).waitFor();await shot(prefix+'-why');
       await chapter('Less worried now',name);console.log(inspector.name,inspector.decision.why,await scene.innerText());
       if(!high){await tap('My schools');await tap('God Mode')}
     }
   }
   await p.close();
 }
 assert.deepEqual(errors,[]);
 }finally{await browser?.close();await stop();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});