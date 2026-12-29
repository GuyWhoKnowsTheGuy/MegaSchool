// AGPL-3.0-only • Freeze preferences, never plant memories or decisions.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite');
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ps0-growth-')),file=path.join(dir,'district.db');
const key='fixture-only-not-a-real-key';
(async()=>{
 const {origin,start}=await (await import('./ps0-fixture.mjs')).preview(key);
 let stop,browser;
 try{
 stop=await start(file);browser=await chromium.launch({channel:'chrome'});
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});ctx.setDefaultTimeout(8000);
 const post=async data=>{const res=await ctx.request.post(origin+'/play',{headers:{origin},data,timeout:30000});assert.equal(res.status(),200,JSON.stringify(data));return res.json()};
 const district=a=>post({realm:'PS0',...a}),control=(action,date)=>district({op:'psClock',action,date,key:action==='unlock'?key:undefined});
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 async function jump(date){await control('set',date);for(let i=0;(await district({})).ps0.progress<1;i++){assert(i<400);await wait(100)}}
 for(const data of [{op:'enroll',adult:true,eligibilityVersion:1,name:'Fern',look:1,invite:'fixture'},{op:'ackRegistration'}])await post(data);
 await control('unlock');await control('pause');await control('reset');await stop();stop=null;
 const db=new DatabaseSync(file),profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
 for(const [i,{soul}] of profiles.entries())Object.assign(soul,{social:i<100?'Solo':'New faces',goal:'Connect',avoid:'None'});
 db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));db.close();
 stop=await start(file);await control('unlock');
 await district({op:'soul',soul:{...(await district({})).me.soul,goal:'Explore',social:'New faces',chat:true,help:true,walk:false}});
 await district({op:'talk',id:'Pico'});await jump('2026-08-24T16:50');
 const hall=(await district({})).me;
 const move=async(dx,dy)=>{await wait(80);await district({op:'move',dx,dy})};
 for(let x=hall.x;x<8;x++)await move(1,0);
 for(let y=hall.y;y<15;y++)await move(0,1);
 await jump('2026-08-25T07:30');await district({op:'talk',id:'Pico'});
 await district({op:'mode',mode:'AI'});await jump('2026-08-25T08:10');await stop();stop=null;stop=await start(file);
 const events=(await district({op:'psReplay',date:'2026-08-25'})).events;
 const n=events.findIndex(e=>e.type==='Conversation'&&/instead of help/.test(e.why));assert(n>=0);
 const errors=[],p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
 const tap=name=>p.getByRole('button',{name,exact:true}).tap();
 const shot=async name=>{if(process.env.PS_SHOTS)await p.screenshot({path:path.join(process.env.PS_SHOTS,name+'.png')})};
 const phone=async()=>{await p.locator('#bag').tap();await tap('Schoolverse')};
 await p.goto(origin);await phone();await tap('Switch');await p.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor();await phone();
 async function inspect(root,name,pattern){
  const summary=root.locator('summary').filter({hasText:'How I’m changing'});await summary.tap();
  const text=await summary.locator('..').innerText();assert.match(text,/Soul baseline → current/);assert.match(text,pattern);
  assert.match(text,/2026-08-24/);assert.match(text,/2026-08-25/);await summary.evaluate(el=>el.scrollIntoView({block:'start'}));await shot(name);console.log(name,text.split('\n').slice(1,4));
 }
 await inspect(p,'growth-owner',/Aspiration: Connect/);await tap('My episodes');
 await p.getByLabel('Recorded decisions').selectOption(String(n));const scene=p.locator('#episodeScene');
 assert((await scene.innerText()).includes(events[n].why));assert(events[n].why.includes(events[n].peer.name));assert.match(await scene.innerText(),/Changed choice/);console.log(events[n].why);await shot('growth-replay');await tap('My schools');
 await tap('God Mode');await p.locator('#psKey').fill(key);await tap('Unlock');await tap('Inspect avatar');
 const card=p.locator('#studentInspector');await inspect(card,'growth-avatar',/Aspiration: Connect/);
 await p.locator('#psSearch').fill('Pico');await p.locator('#psResults button').first().tap();await tap('Inspect student');
 await inspect(card,'growth-middle',/Someone started a conversation/);
 await p.setViewportSize({width:1280,height:900});await tap('Follow high school');
 await p.locator('#highSearch').fill('#1');await p.locator('#highResults button').first().tap();await tap('Inspect student');
 await inspect(card,'growth-high',/Aspiration:/);assert.deepEqual(errors,[]);
 }finally{await browser?.close();await stop?.();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
