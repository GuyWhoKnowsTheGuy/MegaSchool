// AGPL-3.0-only • Real encounters, disposable district; only dispositions fixed.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite');
const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ps0-recall-')),file=path.join(dir,'district.db');
const origin='http://127.0.0.1:4475',key='fixture-only-not-a-real-key';
let svc,browser;
async function start(){
 svc=spawn(process.execPath,['--import','data:text/javascript,globalThis.fetch=async()=>{throw Error(%22offline%22)}','server.mjs'],{env:{...process.env,PORT:'4475',SCHOOL_DB:file,SCHOOL_PUBLIC_HOST:'',SCHOOL_INVITE:'fixture',SCHOOL_PREVIEW:'1',SCHOOL_REALTIME:'1',SCHOOL_PS0_KEY:key},stdio:['ignore','pipe','inherit']});
 await Promise.race([once(svc.stdout,'data'),once(svc,'exit').then(()=>{throw Error('server exited')})]);
}
async function stop(){if(svc?.kill())await once(svc,'exit')}
(async()=>{
 try{
 await start();browser=await chromium.launch({channel:'chrome'});
 const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});ctx.setDefaultTimeout(8000);
 const post=async data=>{const res=await ctx.request.post(origin+'/play',{headers:{origin},data,timeout:30000});assert.equal(res.status(),200,JSON.stringify(data));return res.json()};
 const district=a=>post({realm:'PS0',...a}),control=(action,date)=>district({op:'psClock',action,date,key:action==='unlock'?key:undefined});
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 async function jump(date){
   await control('set',date);
   for(let i=0;(await district({})).ps0.progress<1;i++){assert(i<400);await wait(100)}
 }
 for(const data of [{op:'enroll',adult:true,eligibilityVersion:1,name:'Fern',look:1,invite:'fixture'},{op:'ackRegistration'}])await post(data);
 await control('unlock');await control('pause');const opening=await control('reset');await stop();
 const db=new DatabaseSync(file),profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
 // Keep supper from adding a second day of chats: that would break the
 // tie before the blended memory can do so. No planted social history.
 const siblings=opening.me.house.children.filter(q=>q.id!=='avatar').map(q=>q.grade>=9?560+q.locker-1:q.locker-2);
 for(const [i,{soul,weights}] of profiles.entries()){
   Object.assign(soul,{social:i<100||siblings.includes(i)?'Solo':i%2?'Familiar faces':'New faces',goal:i>=100&&i%2?'Help':'Connect',avoid:'None',interest:'Art'});
   for(const k in weights)weights[k]=0;
 }
 db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));db.close();
 await start();await control('unlock');
 await district({op:'soul',soul:{...(await district({})).me.soul,goal:'Explore',social:'Familiar faces',chat:true,help:true,walk:false}});
 await district({op:'help',id:'Pico'});await jump('2026-08-24T16:50');
 const hall=(await district({})).me;
 const move=async(dx,dy)=>{await wait(80);await district({op:'move',dx,dy})};
 for(let x=hall.x;x<8;x++)await move(1,0);
 for(let y=hall.y;y<15;y++)await move(0,1);
 await jump('2026-08-25T07:30');await district({op:'talk',id:'Pico'});
 await stop();await start();
 const errors=[],p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
 const tap=name=>p.getByRole('button',{name,exact:true}).tap();
 const shot=async name=>{if(process.env.PS_SHOTS)await p.screenshot({path:path.join(process.env.PS_SHOTS,name+'.png')})};
 const phone=async()=>{await p.locator('#bag').tap();await tap('Schoolverse')};
 await p.goto(origin);await phone();await tap('Switch');await p.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor();await phone();
 const recall=p.locator('details').filter({has:p.locator('summary',{hasText:'Recent memories'})});
 await recall.locator('summary').tap();assert.match(await recall.innerText(),/I think.*Pico/);assert.doesNotMatch(await recall.innerText(),/Recorded:|Helped Pico/);await shot('recall-owner');
 await tap('God Mode');await p.locator('#psKey').fill(key);await tap('Unlock');await tap('Inspect avatar');
 const card=p.locator('#studentInspector');
 async function compare(pattern,name){
   await card.locator('summary').filter({hasText:'Recent memories'}).tap();
   const text=await card.innerText();assert.match(text,/Belief:/);assert.match(text,pattern);
   await card.getByText(/Recorded:/).first().scrollIntoViewIfNeeded();await shot(name);console.log(name,text.match(/Recorded:.*/)[0]);
 }
 await compare(/Recorded: Helped Pico.*2026-08-24/,'recall-avatar');
 await p.locator('#psSearch').fill('Pico');await p.locator('#psResults button').first().tap();await tap('Inspect student');
 await compare(/Recorded: Helped by Fern.*2026-08-24/,'recall-middle');
 await district({op:'mode',mode:'AI'});await jump('2026-08-25T07:41:53');
 const events=(await district({op:'psReplay',date:'2026-08-25'})).events;
 assert(events.some(e=>e.peer?.name==='Pico'&&e.type==='Conversation'&&/remember.*chats/.test(e.why)));
 await jump('2026-08-25T08:10');
 // Locate a genuine high-school example, without seeding anyone’s memories.
 const snapshot=new DatabaseSync(file,{readOnly:true});
 const lives=JSON.parse(snapshot.prepare('SELECT body FROM ps0_lives ORDER BY id DESC LIMIT 1').get().body);snapshot.close();
 const changed=lives.slice(560).findIndex(l=>l.memories.some(m=>m.includes('blended')));
 assert(changed>=0,'No high school student reinterpreted a real encounter');
 await p.setViewportSize({width:1280,height:900});await tap('Follow high school');
 await p.locator('#highSearch').fill('#'+(changed+1));await p.locator('#highResults button').first().tap();await tap('Inspect student');
 await compare(/Recorded: Helped .*2026-08-24/,'recall-high');
 assert.deepEqual(errors,[]);
 }finally{await browser?.close();await stop();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
