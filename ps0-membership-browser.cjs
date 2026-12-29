// AGPL-3.0-only • Kitchen → school cascade with fixed preferences/seat assignments.
// Second phase adds three fixture members to isolate the Live verifier controls.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite');
(async()=>{
 const key='fictional-preview-only',dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'membership-'));
 const {origin,start}=await (await import('./ps0-fixture.mjs')).preview(key),file=path.join(dir,'district.db');
 let stop,browser;
 try{
  stop=await start(file);browser=await chromium.launch({channel:'chrome'});
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});ctx.setDefaultTimeout(6000);
  const post=async data=>{const r=await ctx.request.post(origin+'/play',{headers:{origin},data,timeout:30000});assert.equal(r.status(),200,data.op);return r.json()};
  const refused=async args=>{const r=await ctx.request.post(origin+'/play',{headers:{origin},data:{realm:'PS0',op:'psTau',...args}});assert.equal(r.status(),403)};
  const shot=async(page,name)=>{if(process.env.PS_SHOTS)await page.screenshot({path:path.join(process.env.PS_SHOTS,name+'.png')})};
  const play=(a={})=>post({realm:'PS0',...a}),control=(action,args={})=>play({op:'psClock',action,...args});
  await post({op:'enroll',adult:true,eligibilityVersion:1,name:'Fern',look:1,invite:'fixture'});await post({op:'ackRegistration'});
  await control('unlock',{key});await control('reset');
  const wing=()=>play({op:'wing',wing:3}),near=s=>s.students.filter(q=>q.grade===7&&Math.abs(q.x-s.me.x)+Math.abs(q.y-s.me.y)<=2);
  const [target]=near(await wing());assert(target);console.log('school contact',target.id);
  await stop();stop=null;
  const db=new DatabaseSync(file),profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
  const kin=JSON.parse(db.prepare('SELECT body FROM ps0_kin').get().body),family=['hs-101','ms-1373',target.id];
  for(const p of profiles)Object.assign(p.soul,{social:'Solo'});
  for(const i of [0,560,373,Number(target.id.slice(3))-1000])Object.assign(profiles[i].soul,{goal:'Connect',social:'New faces',interest:'Civics',conflict:'Ask me',avoid:'None'});
  db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));
  const seated=[...family,'avatar','Pico'];
  db.prepare('UPDATE ps0_kin SET body=?').run(JSON.stringify([['avatar','Pico'],...kin.map(g=>g.filter(id=>!seated.includes(id))).filter(g=>g.length),family]));db.close();
  stop=await start(file);await control('unlock',{key});const {ps0:{revision}}=await control('reset');await wing();
  const inspect=async follow=>(await play({op:'psFollow',inspect:true,follow,psRevision:revision})).tau;
  const jump=async date=>{await control('set',{date});for(let i=0;i<500;i++){const s=await play();if(s.ps0.progress===1)return s;await new Promise(r=>setTimeout(r,100))}assert.fail('trip')};
  const {link}=(await play({op:'talk',id:target.id})).me.recollection.tau.inbox[0];
  const tau=(action,args={})=>play({op:'psTau',action,psRevision:revision,...args});
  for(const action of ['open','read','accept','confirm'])await tau(action,{link});
  await play({op:'wing',wing:1});await tau('share',{id:'Pico'});
  await jump('2026-08-24T18:45');
  for(const id of family.slice(1)){const v=await inspect(id);assert.equal(v.status,'Verified',id);assert(!v.identity);assert.equal(v.progress.direct,1)}
  let s=await jump('2026-08-25T07:30');console.log('arrival',s.me.x,s.me.y,s.me.wing,s.me.room);
  async function step(dx,dy){await new Promise(r=>setTimeout(r,90));s=await play({op:'move',dx,dy})}
  if(s.me.y===3)await step(0,1);
  for(let i=0;i<50&&s.me.x!==8;i++)await step(Math.sign(8-s.me.x),0);
  for(let i=0;i<15&&s.me.y!==15;i++)await step(0,Math.sign(15-s.me.y));
  if(s.me.wing!==3)s=await wing();assert(s.me.verification.nearby.some(q=>q.id===target.id));
  // Moving commuters pass in seconds. Meet again at the actual locker stop.
  const locker=s.lockers.find(l=>l.number===Number(target.id.slice(3))-998);console.log('locker',locker);
  for(let i=0;i<15&&s.me.y!==25;i++)await step(0,1);
  for(let i=0;i<60&&s.me.x!==locker.x;i++)await step(Math.sign(locker.x-s.me.x),0);
  s=await jump('2026-08-25T07:56:20');assert(s.me.verification.nearby.some(q=>q.id===target.id));
  const errors=[],p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
  const tap=name=>p.getByRole('button',{name,exact:true}).tap(),phone=()=>p.locator('#bag').tap();
  async function visit(){await p.goto(origin);await phone();await tap('Schoolverse');await tap('Switch');await p.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor();await phone();await tap('Tau')}
  await visit();await tap('Show QR to '+target.name);await p.locator('canvas[aria-label="Verification QR"]').waitFor();
  await p.locator('canvas[aria-label="Verification QR"]').scrollIntoViewIfNeeded();await shot(p,'membership-show');
  const after=await jump('2026-08-25T07:56:50');console.log(after.me.recollection.tau.status,after.me.verification,(await inspect(target.id)).decisions.slice(-2),errors);
  await p.getByText('Verified',{exact:true}).waitFor();
  const v=(await play()).me.recollection.tau;assert(v.verified);assert.equal(v.progress.direct,1);
  assert((await play({op:'psReplay',date:'2026-08-25'})).events.some(e=>e.text.includes('verified in')));
  console.log(browser.version(),'Kitchen cascade, Live school QR, verification and Replay passed');assert.deepEqual(errors,[]);
  await p.close();await stop();stop=null;
  const fixture=new DatabaseSync(file),book=JSON.parse(fixture.prepare('SELECT body FROM ps0_main').get().body),world=book.lines[book.active].world;
  const lives=JSON.parse(fixture.prepare('SELECT body FROM ps0_lives WHERE id=?').get(world.populationFrame).body);
  for(const index of [70,71,72]){
   world.tauBook.founders['ps0-g6'].push('ms-'+(1000+index));
   lives[index].tauEntry={status:'Verified',community:'ps0-g6'};
  }
  fixture.prepare('UPDATE ps0_lives SET body=? WHERE id=?').run(JSON.stringify(lives),world.populationFrame);
  fixture.prepare('UPDATE ps0_main SET body=?').run(JSON.stringify(book));fixture.close();
  stop=await start(file);await control('unlock',{key});assert((await play()).me.recollection.tau.verified);
  const dinner=await jump('2026-08-25T18:30');assert.equal((await inspect('Pico')).status,'Pending');
  const request=dinner.me.verification.requests.find(q=>q.id==='Pico');assert(request&&!request.identity);
  const attest={action:'attest',id:'Pico',code:request.code,alias:true,band:true,sex:true,psRevision:revision};
  await refused(attest);await refused({...attest,action:'scan'});
  await control('save');const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
  const press=name=>page.getByRole('button',{name,exact:true}).tap();
  await page.goto(origin);await page.locator('#bag').tap();await press('Schoolverse');await press('Switch');
  await page.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor();await page.locator('#bag').tap();await press('Tau');
  const scan=async()=>{await press('Scan QR from Pico');await page.locator('#tauCheck input').first().waitFor()};
  await scan();await refused({...attest,sex:false});await refused({...attest,practice:true});await refused({...attest,code:'wrong'});
  await press('Refuse verification');await page.getByText(/No verification QR/).waitFor();assert.equal((await inspect('Pico')).progress.peers,0);
  async function restore(){const restored=await control('restore',{index:0});await page.locator('#districtInbox').waitFor({state:'detached'});await press('All apps');await press('Tau');await scan();return restored.ps0.revision}
  const expired=await restore();await refused(attest);await jump('2026-08-25T18:35');await refused({...attest,psRevision:expired});await page.getByText(/No verification QR/).waitFor();
  const rev=await restore();await jump('2026-08-25T18:34:59');
  const boxes=page.locator('#tauCheck input');for(let i=0;i<3;i++){
   assert(await page.getByRole('button',{name:'Confirm all three facts'}).isDisabled());await boxes.nth(i).check();
  }
  await page.locator('#tauCheck').getByText('1 simulated second left').waitFor();
  await page.getByRole('button',{name:'Confirm all three facts'}).scrollIntoViewIfNeeded();await shot(page,'membership-attest');
  await press('Confirm all three facts');await page.getByText(/No verification QR/).waitFor();await refused({...attest,psRevision:rev});
  const pico=(await play({op:'psFollow',inspect:true,follow:'Pico',psRevision:rev})).tau;
  assert.equal(pico.progress.peers,1);assert(!pico.identity);assert.deepEqual(errors,[]);
  console.log('Controlled peer phase: restart, kitchen, refuse, restore, expiry at 300, three checks and 1/3 at 299');
 }finally{await browser?.close();await stop?.();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
