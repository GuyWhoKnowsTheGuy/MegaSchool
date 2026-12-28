// AGPL-3.0-only
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const origin='http://127.0.0.1:4458';
const svc=spawn(process.execPath,['--import','data:text/javascript,globalThis.fetch=async()=>{throw Error(%22offline%22)}','server.mjs'],{env:{...process.env,PORT:'4458',SCHOOL_DB:':memory:',SCHOOL_PUBLIC_HOST:'',SCHOOL_INVITE:'fixture',SCHOOL_PREVIEW:'1',SCHOOL_REALTIME:'1',SCHOOL_PS0_KEY:'fixture-only-not-a-real-key'},stdio:['ignore','pipe','inherit']});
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
 // Preserve the live timeline at index zero; replay the arrival journey on a paused branch.
 assert((await control('unlock')).running);await control('pause');await control('reset');await control('lock');
 await p.goto(origin);await p.locator('#bag').tap();await tap('Schoolverse');
 await p.getByText('P.S. 0 Middle School',{exact:true}).waitFor();
 assert.equal(await p.locator('.schoolCard canvas').count(),3);
 assert.match(await p.locator('.schoolCard').first().innerText(),/Active/i);
 const schoolTime=(await (await post({})).json());assert.equal(schoolTime.evilleTime,schoolTime.time);
 const observe=async()=>{
   await p.locator('#content').getByRole('button',{name:'Observe',exact:true}).tap();
   await p.locator('#highSearch:enabled').waitFor({timeout:4000});
 };
 const highAt=stamp=>p.locator('#highTime').filter({hasText:stamp}).waitFor();
 await shot('schools');await observe();await highAt('Paused');
 const pick=async(prefix,term,expected)=>{
   const input=p.locator('#'+prefix+'Search'),hits=p.locator('#'+prefix+'Results button');
   const original=await p.locator('#'+prefix+'Focus').textContent();
   await input.fill('no-such-student');assert.equal(await hits.count(),0);
   await input.fill(term);assert(await hits.count()>0&&await hits.count()<=8);
   assert.equal(await p.locator('#'+prefix+'Focus').textContent(),original);
   const match=hits.filter({hasText:expected}).first();assert.match(await match.innerText(),/Grade \d+ · Locker #\d+/);
   if(term==='Ivy')await shot('suggestions');await match.tap();await p.locator('#'+prefix+'Results').waitFor({state:'hidden'});
 };
 assert.equal(await p.locator('#highFollow').count(),0);assert.equal(await p.locator('#highSearch').getAttribute('data-count'),'825');
 await pick('high','Ivy',/Ivy Bell/);await p.locator('#highFocus').filter({hasText:'Ivy Bell · Grade 12'}).waitFor();
 await shot('hs-eville');
 await pick('high','#825',/#825/);await p.locator('#highPlace').filter({hasText:'Locker #825'}).waitFor();
 assert.match(await p.locator('#highFocus').innerText(),/Grade 12/);await shot('hs-825');
 await tap('My schools');await tap('Nominations');await p.getByPlaceholder('School, city or region').waitFor();
 await tap('My schools');await p.getByText('P.S. 0 Middle School',{exact:true}).waitFor();
 await tap('Switch');await p.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor({timeout:5000});
 assert.equal(p.url(),origin+'/');await p.locator('#map').waitFor();await shot('main-life');
 if((await p.locator('#talk').textContent()).startsWith('Nearby'))await p.locator('#talk').tap();
 await tap('Talk to Pico');await tap('Help Pico');await p.getByText('Saved in your private notebook.').waitFor();await tap('Goodbye');
 await p.locator('#innerVoice').filter({hasText:'Pico'}).waitFor();
 assert.equal((await (await post({realm:'PS0'})).json()).me.helped.Pico,1);
 assert.equal((await (await post({})).json()).me.helped.Pico,undefined);
 await p.locator('#bag').tap();await tap('Backpack');await tap('Campus wings');await tap('Wing 6');await p.locator('#location').filter({hasText:'Wing 6'}).waitFor({timeout:3000});
 await shot('wing6');
 const local=await (await post({realm:'PS0'})).json();
 const peer=local.students.find(q=>q.id.startsWith('ms-')&&Math.abs(q.x-local.me.x)+Math.abs(q.y-local.me.y)<=2);
 assert(peer);await p.locator('#talk').tap();await tap('Talk to '+peer.name);await tap('Help '+peer.name);
 await p.getByText('Saved in your private notebook.').waitFor();await shot('population-help');await tap('Goodbye');
 assert.equal((await (await post({realm:'PS0'})).json()).me.friends[peer.id],2);
 await p.locator('#bag').tap();await tap('Maps');await p.getByText('Locker in Wing 1',{exact:true}).waitFor({timeout:2500});await tap('All apps');await tap('Backpack');await tap('Campus wings');await tap('Wing 1');await p.locator('#location').filter({hasText:'Wing 1'}).waitFor();
 await p.locator('#username').tap();await tap('Change Username');await p.getByLabel('New username').fill('Reed');await tap('Save Username');
 await p.reload();await p.locator('#username').filter({hasText:'Reed'}).waitFor();
 await p.locator('#bag').tap();
 for(const name of ['Notebook','Soul','Auto','Family','Maps','Schedule','Replay','Calendar','Backpack','Schoolverse'])await p.getByRole('button',{name,exact:true}).waitFor();
 assert.equal(await p.getByRole('button',{name:'TV',exact:true}).count(),1);
 await tap('Billing');await p.getByText(/Switch to Eville to manage billing/).waitFor();await tap('All apps');
 await shot('main-phone');await tap('Schoolverse');assert.match(await p.locator('.schoolCard').nth(1).innerText(),/Active/);
 await observe();await highAt('Paused');await tap('My schools');
 await p.getByRole('button',{name:'God Mode'}).tap({timeout:3000});
 await p.getByLabel('Local key').fill('fixture-only-not-a-real-key');await tap('Unlock');
 const at=stamp=>p.locator('#psStamp').filter({hasText:stamp}).waitFor({timeout:120000});
 await tap('Resume 1:1');await tap('My schools');await observe();await highAt('1:1');
 await pick('high','Vera Snow',/Vera Snow/);await p.locator('#highFocus').filter({hasText:'Vera Snow'}).waitFor();
 // A commuter should move with the school's traffic between server samples.
 const snapshots=await p.evaluate(async()=>{
   const seen=new Set(),now=performance.now();
   while(performance.now()-now<1750){seen.add(document.querySelector('#highScene').dataset.pose);await new Promise(r=>setTimeout(r,35))}
   return seen.size;
 });
 assert(snapshots>=4,`only ${snapshots} distinct live traffic positions`);
 const {tile,old}=await p.locator('#highScene').evaluate(c=>({tile:c.dataset.pose,old:c.toDataURL()}));assert(tile);
 const frame=()=>p.locator('#highScene').evaluate(c=>c.toDataURL());
 await p.waitForFunction(t=>document.querySelector('#highScene').dataset.pose!==t,tile,{timeout:5000});
 assert.notEqual(await frame(),old);assert.match(await p.locator('#highFocus').innerText(),/Vera Snow/);await shot('hs-live');
 await tap('My schools');await tap('God Mode');await tap('Pause');await p.getByRole('button',{name:'Resume 1:1'}).waitFor();
 await p.locator('#psDate').fill('2026-08-24T07:30');await tap('Set time');await at('2026-08-24 07:30:00');
 await tap('Save checkpoint');await p.locator('#psSaves option').first().waitFor({state:'attached'});
 assert.match(await p.locator('#psAdmission').innerText(),/561 students including you · 560 classmates to follow/);
 assert.equal(await p.locator('#psWatch').count(),0);assert.equal(await p.locator('#psSearch').getAttribute('data-count'),'560');
 await pick('ps','Pico',/Pico/);await p.locator('#psFocus').filter({hasText:'Pico'}).waitFor();await p.locator('#psScene').scrollIntoViewIfNeeded();await shot('main-watch');
 await pick('ps','#561',/#561/);await p.locator('#psPlace').filter({hasText:'Wing 6'}).waitFor();
 await p.locator('#psDate').fill('2026-08-24T07:56:40');await tap('Set time');await at('2026-08-24 07:56:40');
 await p.locator('#psTime').filter({hasText:'07:56:40'}).waitFor();await p.locator('#psScene').scrollIntoViewIfNeeded();await shot('locker-561');
 await tap('Next bell');await at('2026-08-24 08:00:00');
 await tap('My schools');await observe();await highAt('08:00:00');await p.getByText(/advisory/i).first().waitFor();await shot('hs-class');await tap('My schools');await tap('God Mode');
 await tap('Next school day');await at('2026-08-25 08:00:00');
 await tap('Next week');await p.waitForFunction(()=>{const p=document.querySelector('#psProgress');return p&&!p.hidden&&p.value>.05&&p.value<1},null,{timeout:45000});await shot('main-progress');await at('2026-09-01 08:00:00');
 await p.locator('#psDate').fill('2026-08-24T08:10');await tap('Set time');await at('2026-08-24 08:10:00');
 await p.locator('#psLines').selectOption('2');await tap('Switch timeline');await at('2026-09-01 08:00:00');
 await tap('Restore');await at('2026-08-24 07:30:00');await tap('Reset');
 await p.evaluate(async()=>{
   const {episodeArt}=await import('/art.js'),original=episodeArt.bg;
   episodeArt.bg=function(canvas,school,room){window.replayAssignments=Array.isArray(school.lockers);return original(canvas,school,room)};
 });
 await p.locator('#username').filter({hasText:'Fern'}).waitFor();await tap('Resume 1:1');await tap('Pause');await p.getByRole('button',{name:'Resume 1:1'}).waitFor();await shot('main-clock');
 await p.locator('#psDate').fill('2026-08-24T17:20');await tap('Set time');await at('2026-08-24 17:20:00');
 await p.locator('#personalTV #caption').filter({hasText:'Fern'}).waitFor({state:'attached'});
 assert.equal(await p.evaluate(()=>window.replayAssignments),true,'No placeholder locker numbers in P.S. 0 replays');
 await tap('Restore');await at('2026-08-24 07:30:00');
 await p.locator('#psDate').fill('2026-08-24T17:20');await tap('Set time');await at('2026-08-24 17:20:00');
 await p.locator('#personalTV #caption').filter({hasText:'Reed'}).waitFor({state:'attached'});
 await p.locator('#personalTV #chapters button').filter({hasText:'Helping Pico'}).waitFor({state:'attached'});
 await p.locator('#psLines').selectOption('5');await tap('Switch timeline');
 await p.locator('#username').filter({hasText:'Fern'}).waitFor();
 await p.locator('#personalTV #caption').filter({hasText:'Fern'}).waitFor({state:'attached',timeout:2500});
 await tap('Lock');await tap('My schools');await observe();await highAt('17:20:00');await p.getByText(/Off air.*07:30/i).waitFor();await shot('hs-closed');await tap('My schools');
 await tap('Switch');await p.locator('#username').filter({hasText:'Fern'}).waitFor({timeout:6000}).catch(async e=>{console.log(await p.evaluate(()=>[document.body.innerText.slice(0,450),document.querySelector('#username').outerHTML,sessionStorage.getItem('school-universe')]));throw e});
 await p.locator('#campus-label').waitFor({state:'hidden'});
 await p.setViewportSize({width:1280,height:900});await p.locator('#bag').click();await tap('Schoolverse');
 assert.equal(await p.getByRole('button',{name:'God Mode'}).count(),0);await shot('desktop-schools');
 assert.deepEqual(errors,[]);
 }finally{await browser?.close();svc.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
