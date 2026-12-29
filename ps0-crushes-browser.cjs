// AGPL-3.0-only • Fixed fictional casting and preferences, no planted memories.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite');
(async()=>{
 const key='fixture-only-not-a-real-key',dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ps0-heart-'));
 const {origin,start}=await (await import('./ps0-fixture.mjs')).preview(key),file=path.join(dir,'district.db');
 let stop,browser;
 try{
  stop=await start(file);browser=await chromium.launch({channel:'chrome'});
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});ctx.setDefaultTimeout(9000);
  const post=async(data,status=200)=>{const r=await ctx.request.post(origin+'/play',{headers:{origin},data,timeout:30000});assert.equal(r.status(),status,data.op);if(status===200)return r.json()};
  const play=(a,status)=>post({realm:'PS0',...a},status),control=(action,args={})=>play({op:'psClock',action,...args,key:action==='unlock'?key:undefined});
  async function jump(time){
   await control('set',{date:'2026-08-24T'+time});
   for(let i=0;(await play({})).ps0.progress<1;i++){assert(i<400);await new Promise(r=>setTimeout(r,100))}
  }
  await post({op:'enroll',adult:true,eligibilityVersion:1,name:'Fern',look:1,invite:'fixture'});await post({op:'ackRegistration'});
  await control('unlock');await control('pause');await control('reset');await stop();stop=null;
  const db=new DatabaseSync(file),profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
  for(const [i,{soul,weights}] of profiles.entries()){
   Object.assign(soul,{social:i<23?'Solo':'Familiar faces',goal:'Connect',avoid:'None',interest:'Art'});
   for(const k in weights)weights[k]=0;
  }
  const kin=JSON.parse(db.prepare('SELECT body FROM ps0_kin').get().body);
  if(kin[0].includes('Pico')){
   const other=kin.find((a,i)=>i&&a.length===1);[kin[0][kin[0].indexOf('Pico')],other[0]]=[other[0],'Pico'];
   db.prepare('UPDATE ps0_kin SET body=?').run(JSON.stringify(kin));
  }
  const {schoolHearts}=await import('./ps0-crushes.mjs');
  let seed=0;
  for(;;){const a={mind:{}},p={id:'Pico',index:0,grade:6},lives=[{}];
   schoolHearts(++seed,()=>false,lives,profiles,[p]).meet(a,p,0,{open:true});
   if(a.mind.heart&&!lives[0].heart)break;assert(seed<500);
  }
  db.prepare('UPDATE ps0_cast_seed SET seed=?').run(seed);
  db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));db.close();
  stop=await start(file);await control('unlock');const talk={op:'talk',id:'Pico'},ask={...talk,game:true};
  const first=await play(talk);assert.equal(first.me.recollection.heart.title,'Caught my eye');
  await control('save');await jump('07:42');
  const errors=[],p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
  const tap=name=>p.getByRole('button',{name,exact:true}).tap();
  const phone=async()=>{await p.locator('#bag').tap();await tap('Schoolverse')};
  await p.goto(origin);await phone();await tap('Switch');await p.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor();
  if((await p.locator('#talk').textContent()).startsWith('Nearby'))await p.locator('#talk').tap();
  await tap('Talk to Pico');await p.getByRole('button',{name:'Help Pico'}).waitFor();
  assert.equal(await p.getByRole('button',{name:'Ask to play rock, paper, scissors'}).count(),1,'Live invitation');
  await tap('Ask to play rock, paper, scissors');await p.getByText(/Pico said no/).first().waitFor();await tap('Goodbye');
  const latest=(await play({op:'psReplay',date:'2026-08-24'})).events.findLast(e=>e.type==='Heart');
  assert.equal(await p.locator('#innerVoice').innerText(),latest.text);
  await phone();await p.locator('summary').filter({hasText:'Private feelings'}).tap();await p.getByText(/Pico said no/).first().waitFor();
  await tap('My episodes');await p.locator('#episodeChapters button').filter({hasText:'A crush'}).first().tap();
  await p.locator('#episodeScene').filter({hasText:'Pico'}).waitFor();console.log(await p.locator('#episodeScene').innerText());
  const tv=p.locator('.archiveTV');
  assert.match(await tv.locator('#inside').innerText(),/Pico/);
  await tv.locator('#entries button').filter({hasText:latest.title}).last().tap();
  assert.equal(await tv.locator('#inside').innerText(),latest.text);
  assert(!(await tv.locator('#words').textContent()).includes(latest.text),'never speak a private reaction');
  await p.close();await play(ask,403);
  const replay={op:'psReplay',date:'2026-08-24'},record=await play(replay);
  assert(record.events.some(e=>e.type==='Heart'&&e.title==='A crush'),'feelings need their own chapters distinct from daily Inner reactions');
  assert(!/crush|rejection|Butterflies/.test(JSON.stringify(await play({...replay,follow:'Pico'}))));
  await stop();stop=await start(file);await play(ask,403);assert.deepEqual(await play(replay),record);
  await play({...replay,follow:'Pico'},403);await control('unlock');await control('restore',{index:0});await jump('07:42');
  await play(talk);await play(ask);assert.deepEqual(await play(replay),{...record,revision:record.revision+1});
  await control('restore',{index:0});await play({op:'soul',soul:{...(await play({})).me.soul,social:'Familiar faces',goal:'Connect',chat:true,help:false,walk:false}});
  await play({op:'mode',mode:'AI'});await jump('07:42');
  const auto=await play(replay);assert(auto.events.some(e=>e.type==='Conversation'&&e.peer.name==='Pico'&&e.why!=='Your choice'));
  assert(auto.events.some(e=>e.title==='A crush'&&e.peer.name==='Pico'));await play(ask,403);
  await jump('16:50');const snapshot=new DatabaseSync(file,{readOnly:true});
  const lives=JSON.parse(snapshot.prepare('SELECT body FROM ps0_lives ORDER BY id DESC LIMIT 1').get().body);snapshot.close();
  const revision=(await play({})).ps0.revision;
  for(const high of [false,true]){
   const mutual=i=>lives[lives[i].heart.slot]?.heart?.slot===i&&lives[lives[i].heart.slot].heart.stage>=2;
   for(const both of [false,true])assert(lives.some((l,i)=>high===(i>=560)&&l.heart?.stage>=2&&l.heart.slot>=0&&mutual(i)===both));
   const index=lives.findIndex((l,i)=>high===(i>=560)&&l.heart?.stage===3&&i>=24&&(!high||i>=584));assert(index>=0);
   const follow=(high?'hs-':'ms-')+(1000+index-(high?560:0)),subject={follow,...(high?{high}:{})};
   const view=await play({op:'psFollow',...subject,inspect:true,psRevision:revision});assert(view.heart);
   const events=(await play({...replay,...subject})).events;assert(events.some(e=>e.title==='Butterflies'));
   const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
   const click=name=>page.getByRole('button',{name,exact:true}).tap();
   const open=async()=>{await page.locator('#bag').tap();await click('Schoolverse')};
   await page.goto(origin);await open();await click('Switch');await page.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor();await open();await click('God Mode');
   if(high){await page.setViewportSize({width:1280,height:900});await click('Follow high school')}
   const prefix=high?'high':'ps';
   await page.locator('#'+prefix+'Search').fill('#'+(high?index-559:index+2));await page.locator('#'+prefix+'Results button').first().tap();await click('Inspect student');
   const card=page.locator('#studentInspector');await card.locator('summary').filter({hasText:'Private feelings'}).tap();
   assert((await card.innerText()).includes(view.heart.text));await click('Student episodes');
   await page.locator('#episodeChapters button').filter({hasText:'Butterflies'}).first().tap();
   const scene=page.locator('#episodeScene');await scene.filter({hasText:'Butterflies'}).waitFor();
   const bubble=page.locator('.archiveTV #inside');await bubble.waitFor();assert((await scene.innerText()).includes(await bubble.innerText()));
   console.log(follow,await scene.innerText());await page.close();
  }
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await stop?.();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
