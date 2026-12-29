// AGPL-3.0-only • Fixed seats and preferences; no seeded outcomes.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite');
(async()=>{
 const key='fixture-only-not-a-real-key',dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ps0-supper-'));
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
  await control('unlock');await control('pause');await stop();stop=null;
  const db=new DatabaseSync(file),profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
  Object.assign(profiles[560].soul,{goal:'Connect',social:'Familiar faces',interest:'Music'});
  db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));
  const kin=JSON.parse(db.prepare('SELECT body FROM ps0_kin').get().body);
  db.prepare('UPDATE ps0_kin SET body=?').run(JSON.stringify([['avatar','hs-101'],...kin.map(g=>g.filter(id=>!['avatar','hs-101'].includes(id))).filter(g=>g.length)]));db.close();
  stop=await start(file);await control('unlock');await jump('18:29');await control('pause');
  await play({op:'soul',soul:{...(await play({})).me.soul,goal:'Connect',social:'Familiar faces',chat:true}});await jump('18:30');
  const errors=[];
  async function visit(desktop=false){
   const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
   if(desktop)await p.setViewportSize({width:1280,height:900});
   const tap=name=>p.getByRole('button',{name,exact:true}).tap();
   const phone=async()=>{await p.locator('#bag').tap();await tap('Schoolverse')};
   await p.goto(origin);await phone();await tap('Switch');await p.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor();await phone();
   const shot=async name=>{if(process.env.PS_SHOTS)await p.screenshot({path:path.join(process.env.PS_SHOTS,name+'.png')})};
   const chapter=async label=>{
    await p.locator('#episodeChapters button').filter({hasText:label}).last().tap();
    const scene=p.locator('#episodeScene');await scene.filter({hasText:label}).waitFor();
    assert(!await p.locator('.archiveTV .airBars').isVisible(),'the selected kitchen moment should be visible immediately');
    assert.match(await p.locator('.psPanel canvas').last().getAttribute('aria-label'),/Kitchen table/);
    console.log(await scene.innerText());return scene.innerText();
   };
   return {p,tap,shot,chapter};
  }
  const a=await visit();assert.equal(await a.p.locator('#supper').count(),1,'Live kitchen table');
  await a.tap('Answer Ida Moss');await a.p.locator('#supper').filter({hasText:'both sing'}).waitFor();await a.shot('supper-live');
  assert.equal(await a.p.locator('summary').filter({hasText:'Relationships (1)'}).count(),1,'The new tie is visible immediately');
  await a.tap('My episodes');assert.match(await a.chapter('Spoke at supper'),/both sing/);await a.shot('supper-replay');await a.p.close();
  await play({op:'mode',mode:'AI'});await jump('18:45');await stop();stop=null;
  stop=await start(file);await control('unlock');const b=await visit(true);
  await b.tap('My episodes');assert.match(await b.chapter('Spoke at supper'),/Auto/);await b.tap('My schools');
  await b.tap('God Mode');await b.tap('Follow high school');await b.p.locator('#highSearch').fill('#1');
  await b.p.locator('#highResults button').first().tap();await b.tap('Inspect student');
  const card=b.p.locator('#studentInspector');await card.locator('summary').filter({hasText:'Recent memories'}).tap();
  await card.getByText(/District avatar · Kitchen table/).first().scrollIntoViewIfNeeded();await b.shot('supper-high');
  await b.tap('Student episodes');assert.match(await b.chapter('Heard at supper'),/homework/);
  assert.deepEqual(errors,[]);console.log('Live answer, Auto, restart & High replay passed',browser.version());
 }finally{await browser?.close();await stop?.();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
