// AGPL-3.0-only • Fixed preferences only; actual district choices and archive.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite');
(async()=>{
 const key='fixture-only-not-a-real-key',dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ps0-ties-'));
 const {origin,start}=await (await import('./ps0-fixture.mjs')).preview(key),file=path.join(dir,'district.db');
 let stop,browser;
 try{
  stop=await start(file);browser=await chromium.launch({channel:'chrome'});
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});ctx.setDefaultTimeout(9000);
  const post=async data=>{const r=await ctx.request.post(origin+'/play',{headers:{origin},data,timeout:30000});assert.equal(r.status(),200,data.op);return r.json()};
  const play=a=>post({realm:'PS0',...a}),control=(action,date)=>play({op:'psClock',action,date,key:action==='unlock'?key:undefined});
  async function jump(time){
   await control('set','2026-08-24T'+time);
   for(let i=0;(await play({})).ps0.progress<1;i++){assert(i<400);await new Promise(r=>setTimeout(r,100))}
  }
  await post({op:'enroll',adult:true,eligibilityVersion:1,name:'Fern',look:1,invite:'fixture'});await post({op:'ackRegistration'});
  await control('unlock');await control('pause');await control('reset');await stop();stop=null;
  const db=new DatabaseSync(file),profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
  for(const [i,{soul,weights}] of profiles.entries()){
   Object.assign(soul,{social:i&&i<25?'Solo':'New faces',goal:i%3===1?'Help':'Connect',conflict:'Ask me',avoid:'None',interest:'Art'});
   for(const k in weights)weights[k]=0;
  }
  db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));db.close();
  stop=await start(file);await control('unlock');await play({op:'soul',soul:{...(await play({})).me.soul,goal:'Connect',social:'New faces'}});await jump('07:42');
  const errors=[],p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
  const tap=name=>p.getByRole('button',{name,exact:true}).tap();
  const phone=async()=>{await p.locator('#bag').tap();await tap('Schoolverse')};
  const shot=async name=>{if(process.env.PS_SHOTS)await p.screenshot({path:path.join(process.env.PS_SHOTS,name+'.png')})};
  await p.goto(origin);await phone();await tap('Switch');await p.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor();
  if((await p.locator('#talk').textContent()).startsWith('Nearby'))await p.locator('#talk').tap();
  await tap('Talk to Pico');await tap('Help Pico');await p.getByText('Saved in your private notebook.').waitFor();await tap('Goodbye');await phone();
  const section=parent=>parent.locator('details').filter({has:p.locator('summary',{hasText:'Relationships'})});
  assert.equal(await section(p).count(),1,'Owner needs private relationships');
  await section(p).locator('summary').tap();assert.match(await section(p).innerText(),/Pico · Friend/);await shot('ties-owner');
  const replay=async title=>{await p.locator('#episodeChapters button').filter({hasText:title}).first().tap();await p.locator('#episodeScene').filter({hasText:title}).waitFor();console.log(await p.locator('#episodeScene').innerText())};
  await tap('My episodes');await replay('Friend');assert.match(await p.locator('#episodeScene').innerText(),/Pico/);
  await p.close();await jump('16:50');await stop();stop=null;
  const snapshot=new DatabaseSync(file,{readOnly:true});
  const lives=JSON.parse(snapshot.prepare('SELECT body FROM ps0_lives ORDER BY id DESC LIMIT 1').get().body);snapshot.close();
  stop=await start(file);await control('unlock');
  for(const [prefix,school,title] of [['ps',lives.slice(0,560),'My circle'],['high',lives.slice(560),'Rivalry']]){
   const index=school.findIndex(l=>title==='My circle'?l.circles?.length:Object.values(l.ties??{}).some(t=>t.key==='rivalry'));
   assert(index>=0,'No '+title+' in '+prefix);
   const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
   const click=name=>page.getByRole('button',{name,exact:true}).tap();
   const open=async()=>{await page.locator('#bag').tap();await click('Schoolverse')};
   await page.goto(origin);await open();await click('Switch');await page.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor();await open();await click('God Mode');
   if(prefix==='high'){await page.setViewportSize({width:1280,height:900});await click('Follow high school')}
   await page.locator('#'+prefix+'Search').fill('#'+(index+(prefix==='ps'?2:1)));await page.locator('#'+prefix+'Results button').first().tap();await click('Inspect student');
   const card=page.locator('#studentInspector');await card.locator('summary').filter({hasText:'Relationships'}).tap();
   await card.getByText(title,{exact:false}).last().scrollIntoViewIfNeeded();await shotFor(page,prefix+'-ties');
   await click('Student episodes');await page.locator('#episodeChapters button').filter({hasText:title}).first().tap();
   const scene=page.locator('#episodeScene');await scene.filter({hasText:title}).waitFor();console.log(prefix,index,await scene.innerText());await page.close();
  }
  async function shotFor(page,name){if(process.env.PS_SHOTS)await page.screenshot({path:path.join(process.env.PS_SHOTS,name+'.png')})}
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await stop?.();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
