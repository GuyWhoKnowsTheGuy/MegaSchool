// AGPL-3.0-only • Disposable profiles and family arrangement. No prior knowledge or invitations.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{DatabaseSync}=require('node:sqlite');
(async()=>{
 const key='fixture-only-not-a-real-key',dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ps0-tau-'));
 const {origin,start}=await (await import('./ps0-fixture.mjs')).preview(key),file=path.join(dir,'district.db');
 let stop,browser;
 try{
  stop=await start(file);browser=await chromium.launch({channel:'chrome'});
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});ctx.setDefaultTimeout(7000);
  const post=async data=>{const r=await ctx.request.post(origin+'/play',{headers:{origin},data,timeout:30000});assert.equal(r.status(),200,data.op);return r.json()};
  const play=(a={})=>post({realm:'PS0',...a}),control=(action,args={})=>play({op:'psClock',action,...args});
  await post({op:'enroll',adult:true,eligibilityVersion:1,name:'Fern',look:1,invite:'fixture'});await post({op:'ackRegistration'});
  await control('unlock',{key});await control('pause');await stop();stop=null;
  const db=new DatabaseSync(file),profiles=JSON.parse(db.prepare('SELECT profiles FROM student_profiles').get().profiles);
  for(const p of [...profiles.slice(186,373),profiles[560]]){
   Object.assign(p.soul,{goal:'Connect',social:'New faces',interest:'Civics',conflict:'Ask me',avoid:'None'});
   p.weights={talk:3,visit:0,help:0,known:0,new:0};
  }
  db.prepare('UPDATE student_profiles SET profiles=?').run(JSON.stringify(profiles));
  const kin=JSON.parse(db.prepare('SELECT body FROM ps0_kin').get().body);
  db.prepare('UPDATE ps0_kin SET body=?').run(JSON.stringify([['avatar','hs-101'],...kin.map(g=>g.filter(id=>!['avatar','hs-101'].includes(id))).filter(g=>g.length)]));db.close();
  stop=await start(file);await control('unlock',{key});
  const errors=[];ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  async function visit(desktop=false){
   const p=await ctx.newPage();if(desktop)await p.setViewportSize({width:1280,height:900});
   const tap=name=>p.getByRole('button',{name,exact:true}).tap(),phone=()=>p.locator('#bag').tap();
   await p.goto(origin);await phone();await tap('Schoolverse');await tap('Switch');await p.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor();
   const shot=async name=>{if(process.env.PS_SHOTS)await p.screenshot({path:path.join(process.env.PS_SHOTS,name+'.png')})};
   return {p,tap,phone,shot};
  }
  const {p,tap,phone,shot}=await visit();await phone();await tap('Schoolverse');await tap('God Mode');
  await tap('Start comparison');await p.locator('#psLines option').filter({hasText:'Traditional'}).first().waitFor({state:'attached'});
  const tau=(await play()).ps0.line;assert.match(await p.locator('#psLines').innerText(),/Tau/);
  await tap('My schools');await tap('All apps');assert.equal(await p.locator('#family-app').locator('..').innerText(),'Family');await tap('Inbox');await p.getByText('No messages yet.').waitFor();
  await tap('All apps');await tap('Backpack');await tap('Campus wings');await tap('Wing 3');await p.locator('dialog[open]').first().waitFor({state:'hidden'});
  const s=await play(),q=s.students.find(q=>q.grade===7&&Math.abs(q.x-s.me.x)+Math.abs(q.y-s.me.y)<=2);
  await p.locator('#talk').tap();const name=p.getByRole('button',{name:'Talk to '+q.name,exact:true});if(await name.count())await name.tap();
  await p.getByText(/I sent a link/).first().waitFor();await tap('Goodbye');
  const reaction=(await play()).me.recollection.tau.inbox[0].reaction;
  console.log('Live',await p.locator('#innerVoice').textContent(),'Tau',reaction);
  assert.equal(await p.locator('#innerVoice').innerText(),reaction,'Live should show my actual invitation reaction');
  await p.locator('#observe').tap();await p.locator('#observe').filter({hasText:'Take control'}).waitFor();
  assert.equal(await p.locator('#innerVoice').innerText(),reaction);await p.locator('#observe').tap();
  await phone();assert.equal(await p.getByRole('button',{name:'Tau',exact:true}).count(),0);
  await tap('Inbox');await p.getByText(/Tau · share link/).first().waitFor();await shot('tau-link');
  await tap('All apps');await tap('Schoolverse');await tap('My episodes');await p.locator('#episodeChapters button').filter({hasText:'My thoughts on Tau'}).first().tap();
  const first=(await play()).me.recollection.tau.inbox[0];assert((await p.locator('#episodeScene').innerText()).includes(first.reaction));await p.close();
  await control('save');await control('set',{date:'2026-08-24T18:30'});for(let i=0;(await play()).ps0.progress<1;i++){assert(i<400);await new Promise(r=>setTimeout(r,100))}
  await stop();stop=null;stop=await start(file);await control('unlock',{key});
  const b=await visit(true);
  const tv=b.p.locator('#personalTV');await tv.locator('#chapters summary').tap();
  const events=(await play({op:'psReplay',date:'2026-08-24'})).events;
  const expected=events.filter(e=>e.title);
  const rows=tv.locator('#entries button');
  assert.deepEqual(await rows.locator('b').allTextContents(),expected.map(e=>e.title),'TV must include school and kitchen chapters once in recorded order');
  for(const [i,e] of expected.entries())if(e.title==='My thoughts on Tau'){
    await rows.nth(i).tap();assert.equal(await tv.locator('#inside').innerText(),e.text);
    assert.equal(await tv.locator('#words').innerText(),events[events.indexOf(e)-1].text);
    assert.equal(await tv.locator('#full').getAttribute('aria-pressed'),'true');
    assert.equal(await tv.locator('#pause').innerText(),'Play');
    assert(await tv.locator('#inside').evaluate(el=>el.getBoundingClientRect().top>=el.parentNode.querySelector('#dialogue').getBoundingClientRect().bottom));
    await b.shot(e.room==='kitchen'?'tv-home':'tv-school');
  }
  await b.p.evaluate(()=>{
    const read=Response.prototype.json;
    Response.prototype.json=async function(){const s=await read.call(this);
      if(s.me?.replay?.length){Response.prototype.json=read;await new Promise(r=>window.releaseTV=r)}return s};
  });
  await b.p.waitForFunction(()=>!!window.releaseTV);await ctx.setOffline(true);
  await b.p.waitForFunction(()=>!navigator.onLine);await b.p.evaluate(()=>window.releaseTV());
  await b.p.waitForTimeout(250);assert.equal(await rows.count(),0,'offline must discard even a decoded owner replay');
  await ctx.setOffline(false);await tv.locator('#chapters summary').waitFor();
  await b.phone();await b.tap('Inbox');await b.p.locator('canvas[aria-label="Tau QR from Ida Moss"]').waitFor();await b.shot('tau-qr');
  const state=(await play()).me.recollection.tau;assert.deepEqual(state.inbox[0],first);assert.equal(state.inbox.at(-1).source,'hs-101');assert(!state.opened&&!state.installed);
  await b.tap('All apps');await b.tap('Schoolverse');await b.p.locator('#supper').filter({hasText:'I sent a QR'}).waitFor();
  await b.tap('God Mode');await b.tap('Inspect avatar');await b.p.locator('#psAvatar summary').filter({hasText:'Tau · Invited'}).tap();
  await b.p.locator('#psAvatar').getByText(/Ida Moss · G9/).first().scrollIntoViewIfNeeded();await b.shot('tau-history');
  await b.p.locator('#psLines').selectOption(String(tau-1));await b.tap('Switch timeline');await b.p.locator('#psStatus').filter({hasText:'Traditional'}).waitFor();
  await b.tap('My schools');await b.tap('All apps');await b.tap('Inbox');await b.p.getByText('No messages yet.').waitFor();
  await b.tap('All apps');await b.tap('Schoolverse');await b.tap('God Mode');await b.p.locator('#psLines').selectOption(String(tau));await b.tap('Switch timeline');
  await b.p.locator('#psStatus').filter({hasText:'Tau'}).waitFor();await b.tap('My schools');await b.tap('All apps');await b.tap('Inbox');
  await b.tap('Open Tau from Ida Moss');await b.p.getByText('Opened',{exact:true}).waitFor();
  const defer=b.p.waitForResponse(r=>r.request().postDataJSON()?.action==='defer');
  await b.tap('Not now');const result=await defer;
  assert.equal(result.status(),200);assert.equal((await result.json()).me.recollection.tau.status,'Deferred');
  await b.p.getByText('Deferred',{exact:true}).waitFor();await b.tap('Reconsider');await b.tap('Read how Tau works');
  await b.p.getByText(/Joining gives no standing/).first().waitFor();await b.tap('Decline Tau');await b.p.getByText('Declined',{exact:true}).waitFor();await b.tap('All apps');await b.tap('Tau');
  await b.tap('Reconsider');await b.tap('Read how Tau works');await b.tap('Accept terms');await b.p.getByText(/Fictional biological sex/).first().waitFor();
  await b.shot('tau-identity');await b.tap('Confirm character and join');await b.p.getByText('Pending verification',{exact:true}).waitFor();
  const log=b.p.locator('#districtInbox > small');assert(await log.count()>1);
  assert(await log.evaluateAll(rows=>rows.every(r=>getComputedStyle(r).display==='block'&&/\d\d:\d\d/.test(r.innerText))),'dated decisions must be individually readable');
  const joined=(await play()).me.recollection.tau;assert.equal(joined.link,state.inbox.at(-1).link);assert(joined.joined&&!joined.verified);
  await b.p.close();await control('restore',{index:0});const c=await visit();await c.phone();await c.tap('Inbox');
  await c.tap('All apps');await c.tap('Auto');await c.tap('Allow Tau Auto');await c.tap('Turn off Tau Auto');await c.p.getByText('Allow Tau Auto',{exact:true}).waitFor();
  assert.equal((await play()).me.recollection.tau.status,'Invited');await c.tap('All apps');await c.tap('Inbox');
  await c.tap('Open Tau from '+first.name);await c.tap('Read how Tau works');await c.tap('Accept terms');await c.tap('Confirm character and join');
  await c.p.getByText('Pending verification',{exact:true}).waitFor();await c.shot('tau-pending');await c.tap('All apps');await c.tap('Backpack');await c.tap('Campus wings');await c.tap('Wing 1');
  await c.p.locator('dialog[open]').first().waitFor({state:'hidden'});if((await c.p.locator('#talk').textContent()).startsWith('Nearby'))await c.p.locator('#talk').tap();
  await c.tap('Talk to Pico');await c.tap('Share Tau invitation');await c.p.getByText('Tau invitation shared.').waitFor();
  const peer=await play({op:'psFollow',inspect:true,follow:'Pico',psRevision:(await play()).ps0.revision});assert.equal(peer.tau.inbox[0].source,'avatar');
  await c.p.close();await stop();stop=null;stop=await start(file);
  const restored=(await play()).me.recollection.tau;assert(restored.joined&&!restored.auto&&!restored.verified);assert.deepEqual(restored.identity,joined.identity);
  console.log(first.source,'→ avatar → Pico',restored.status,'Auto toggled and manual sharing persisted');
  assert.deepEqual(errors,[]);console.log(browser.version(),first.name,first.kind,state.inbox.at(-1).name,'QR, Replay, God Mode, restart, Traditional and pending entry passed');
 }finally{await browser?.close();await stop?.();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
