// AGPL-3.0-only • Disposable district, preferences only; no planted evidence.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite');
(async()=>{
 const key='fixture-only-not-a-real-key',dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ps0-reports-'));
 const {origin,start}=await (await import('./ps0-fixture.mjs')).preview(key),file=path.join(dir,'district.db');
 let stop,browser;
 try{
  stop=await start(file);browser=await chromium.launch({channel:'chrome'});
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});ctx.setDefaultTimeout(6000);
  const post=async data=>{const r=await ctx.request.post(origin+'/play',{headers:{origin},data,timeout:90000});assert.equal(r.status(),200,data.op);return r.json()};
  const play=a=>post({realm:'PS0',...a}),control=(action,date)=>play({op:'psClock',action,date,key:action==='unlock'?key:undefined});
  async function jump(time){
   await control('set',time.includes('T')?time:'2026-08-24T'+time);
   for(let i=0;(await play({})).ps0.progress<1;i++){assert(i<400);await new Promise(r=>setTimeout(r,100))}
   return play({});
  }
  await post({op:'enroll',adult:true,eligibilityVersion:1,name:'Fern',look:1,invite:'fixture'});await post({op:'ackRegistration'});
  await control('unlock');await control('pause');await control('reset');await stop();stop=null;
  const db=new DatabaseSync(file),profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
  for(const [i,{soul,weights}] of profiles.entries()){
   Object.assign(soul,{social:'New faces',goal:i%2?'Help':'Connect',conflict:'Ask me',avoid:'None',interest:'Art'});
   for(const k in weights)weights[k]=0;
  }
  // Hold the additional social preference constant too: it can change who hears a report.
  db.prepare('UPDATE ps0_cast_seed SET seed=1').run();
  db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));db.close();
  stop=await start(file);await control('unlock');await play({op:'soul',soul:{...(await play({})).me.soul,goal:'Connect',social:'New faces',chat:true,help:false,walk:false}});
  const state=await jump('08:06');assert(state.me.recollection.reports.some(r=>r.claim==='Bea Chang helped Gemma Chang'));
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  const tap=name=>p.getByRole('button',{name,exact:true}).tap();
  const phone=async()=>{await p.locator('#bag').tap();await tap('Schoolverse')};
  const shot=async name=>{if(process.env.PS_SHOTS)await p.screenshot({path:path.join(process.env.PS_SHOTS,name+'.png')})};
  await p.goto(origin);await phone();await tap('Switch');await p.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor();
  const talk=async()=>{await p.locator('#talk').tap();await tap('Talk to Rue')};
  await talk();const share=p.getByRole('button',{name:/Share: Bea Chang helped Gemma Chang/});
  await share.waitFor();await tap('Goodbye');assert(!(await play({})).me.recollection.reports.some(r=>r.telling));
  await talk();await share.tap();await p.getByText('Report shared.').waitFor();await tap('Goodbye');await phone();
  await p.locator('summary').filter({hasText:'Reports and reputation'}).tap();await p.getByText(/Sincere/).first().scrollIntoViewIfNeeded();await shot('reports-live');
  await tap('My episodes');await p.locator('#episodeChapters button').filter({hasText:'Shared a report'}).first().tap();
  await p.locator('#episodeScene').filter({hasText:'I told Rue: Bea Chang helped Gemma Chang'}).waitFor();
  await p.close();const hall=(await jump('16:50')).me;
  const move=async(dx,dy)=>{await new Promise(r=>setTimeout(r,80));await play({op:'move',dx,dy})};
  for(let x=hall.x;x<8;x++)await move(1,0);
  for(let y=hall.y;y<15;y++)await move(0,1);
  await play({op:'mode',mode:'AI'});const auto=await jump('2026-08-25T07:42');
  console.log('Auto',auto.me.recollection.reports.filter(r=>r.telling));
  assert(auto.me.recollection.reports.some(r=>r.claim!=='Bea Chang helped Gemma Chang'&&r.telling==='Sincere'),'Auto shares its earlier observation');
  assert(!auto.me.recollection.reports.some(r=>r.recorded));
  await play({op:'mode',mode:'Live'});
  // Build familiarity through earlier Live chats, not by setting trust.
  for(const time of ['08:30','08:54','09:15','10:00','10:40','11:20','12:10','13:10']){
    const s=await jump('2026-08-25T'+time);
    const marcel=s.students.find(q=>q.name==='Marcel Brooks'&&Math.abs(q.x-s.me.x)+Math.abs(q.y-s.me.y)<=2);
    if(marcel)await play({op:'talk',id:marcel.id});
  }
  await jump('2026-08-25T14:10');
  const live=await ctx.newPage();live.on('pageerror',e=>errors.push(e.message));
  const touch=name=>live.getByRole('button',{name,exact:true}).tap();
  await live.goto(origin);await live.locator('#bag').tap();await touch('Schoolverse');await touch('Switch');
  await live.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor();
  for(let i=0;i<3;i++){
    await live.locator('#talk').tap();await touch('Talk to Marcel Brooks');
    await live.getByRole('button',{name:'Goodbye'}).waitFor();
    if(await live.getByText(/Marcel Brooks says:/).count())break;
    await touch('Goodbye');
  }
  console.log('Live',await live.locator('#answers').innerText());
  await live.getByText(/Marcel Brooks says: .*Tansy helped Yasmin Adler/).waitFor();
  if(process.env.PS_SHOTS)await live.screenshot({path:path.join(process.env.PS_SHOTS,'reports-heard.png')});
  assert((await play({})).me.recollection.reports.some(r=>r.source==='Marcel Brooks'&&!r.recorded&&!r.telling));await live.close();
  await stop();stop=null;
  const snapshot=new DatabaseSync(file,{readOnly:true});
  const lives=JSON.parse(snapshot.prepare('SELECT body FROM ps0_lives ORDER BY id DESC LIMIT 1').get().body);snapshot.close();
  assert(lives.every(l=>!l.reports||l.reports.length<=6));
  stop=await start(file);await control('unlock');
  for(const [prefix,school] of [['ps',lives.slice(0,560)],['high',lives.slice(560)]]){
    const index=school.findIndex(l=>l.reports?.some(r=>r.source));assert(index>=0,prefix);
    const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
    const click=name=>page.getByRole('button',{name,exact:true}).tap();
    const open=async()=>{await page.locator('#bag').tap();await click('Schoolverse')};
    await page.goto(origin);await open();await click('Switch');await page.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor();await open();await click('God Mode');
    if(prefix==='high'){await page.setViewportSize({width:1280,height:900});await click('Follow high school')}
    await page.locator('#'+prefix+'Search').fill('#'+(index+(prefix==='ps'?2:1)));await page.locator('#'+prefix+'Results button').first().tap();await click('Inspect student');
    const card=page.locator('#studentInspector');await card.locator('summary').filter({hasText:'Reports and reputation'}).tap();
    await card.getByText(/said:/).first().scrollIntoViewIfNeeded();
    if(process.env.PS_SHOTS)await page.screenshot({path:path.join(process.env.PS_SHOTS,prefix+'-reports.png')});
    assert.match(await card.innerText(),/Recorded: .* helped /);console.log(prefix,index,await card.getByText(/said:/).first().innerText());
    await page.close();
  }
  await control('reset');await play({op:'help',id:'Pico'});
  const opening=await play({});const witness=opening.students.find(q=>q.name==='Amaya Chang');
  const inspection=await play({op:'psFollow',follow:witness.id,inspect:true,psRevision:opening.ps0.revision});
  assert.equal(inspection.reports[0].recorded?.claim,'Fern helped Pico');
  assert.deepEqual(errors,[]);
 }finally{await browser?.close();await stop?.();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
