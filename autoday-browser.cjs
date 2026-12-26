// AGPL-3.0-only
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process'),{once}=require('node:events');
const origin='http://127.0.0.1:4381';
function privateWeek(week){
 assert.equal(week.length,5);
 for(const views of week){
   assert.deepEqual(views.map(v=>v.id),[0,1,2,15]);
   for(const v of views){
     if(v.id!==0)assert(!Object.hasOwn(v,'thoughts'));
     else assert(Array.isArray(v.thoughts));
     if(v.id!==0)assert(!Object.hasOwn(v,'tau'),'NPC phone must never leave the server');
     else assert.deepEqual(Object.keys(v.tau).sort(),['daysAttended','joined','verified']);
     for(const actor of Object.values(v.roster))assert.deepEqual(Object.keys(actor).sort(),['id','look','name']);
   }
 }
}
// Keep the in-memory fixture offline, including the unrelated silver quote refresh.
const svc=spawn(process.execPath,['--import','data:text/javascript,globalThis.fetch=async()=>{throw Error(%22offline%22)}','server.mjs'],{env:{...process.env,PORT:'4381',SCHOOL_DB:':memory:',SCHOOL_PUBLIC_HOST:'',SCHOOL_INVITE:'fixture',SCHOOL_PREVIEW:'1',SCHOOL_REALTIME:'1'},stdio:['ignore','pipe','inherit']});
(async()=>{
 await once(svc.stdout,'data');const browser=await chromium.launch({channel:'chrome'});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});p.setDefaultTimeout(9000);
 const errors=[];p.on('pageerror',e=>{errors.push(e.message);if(errors.length===1)console.error(e)});
 const to=async n=>p.locator('#seek').evaluate((e,n)=>{e.value=n;e.dispatchEvent(new Event('input'))},n);
 const shot=name=>p.screenshot({path:require('node:path').join(process.env.AUTODAY_SHOTS||'data',name+'.png'),fullPage:true});
 const response=p.waitForResponse(r=>r.url().endsWith('autoday.json'));
 await p.goto(origin+'/autoday');const result=await (await response).json();
 await p.locator('#pause').click();await p.waitForTimeout(600);
 assert.equal(await p.locator('#trial[aria-pressed=true]').count(),1,'opens on Tau available');
 privateWeek(result.tauDays);
 const monday=result.tauDays[0][0],first=monday.thoughts.find(t=>monday.cuts.some(c=>t.at>=c.start&&t.at<c.end));
 const editedTime=t=>{let offset=0;for(const c of monday.cuts){if(c.start<=t&&t<c.end)return offset+t-c.start;offset+=c.end-c.start}};
 await to(editedTime(first.at));assert.equal(await p.innerText('#thought'),first.text);
 assert(await p.isVisible('#thought')&&await p.isVisible('#dialogue'));
 await shot('auto-thought');
 await p.tap('#mind summary');const list=p.locator('#moments button');
 assert.equal(await list.count(),monday.thoughts.length);
 assert.deepEqual(await list.locator('b').allTextContents(),monday.thoughts.map(t=>t.title));
 const outside=monday.thoughts.findIndex(t=>editedTime(t.at)===undefined);
 assert(outside>=0);await list.nth(outside).tap();
 assert.equal(await p.inputValue('#seek'),String(monday.thoughts[outside].at));
 assert.equal(await p.innerText('#thought'),monday.thoughts[outside].text);
 assert.equal(await p.innerText('#pause'),'Play');
 assert.equal(await p.getAttribute('#full','aria-pressed'),'true');
 await p.tap('#dial');assert(!await p.isVisible('#mind'));assert.equal(await list.count(),0);
 assert.equal(await p.textContent('#thought'),'');
 for(let i=0;i<3;i++)await p.tap('#dial');
 await p.tap('#episode');assert.equal(await p.innerText('#thought'),first.text);
 await to(first.end-first.at+editedTime(first.at));assert(!await p.isVisible('#thought'));
 const off={joined:false,verified:false,daysAttended:0};
 for(const [v] of result.tauDays)assert.deepEqual(v.tau,off);
 const url=origin+'/autoday.json';
 for(const [from,data] of [['https://example.invalid',{tauAuto:true}],[origin,{tauAuto:'true'}],[origin,{tauAuto:true,op:'vote'}],['',{tauAuto:true}]]){
   assert.equal((await p.request.post(url,{headers:{origin:from},data})).status(),403);
 }
 assert.equal((await p.request.get(url+'?tauAuto=true')).status(),403);
 await p.tap('#phone summary');assert.match(await p.innerText('#snapshot'),/Jerome · End of Monday/);
 await p.tap('#dial');assert(!await p.isVisible('#phone'));
 await p.tap('#traditional');assert.equal(await p.innerText('#dial'),'02');
 await p.tap('#trial');for(let i=0;i<3;i++)await p.tap('#dial');
 assert(await p.isVisible('#snapshot'));await p.tap('#phone summary');
 await to(12);await p.tap('#traditional');assert.equal(await p.inputValue('#seek'),'0');
 await to(22);await p.tap('#trial');assert.equal(await p.inputValue('#seek'),'12');
 await p.tap('#traditional');assert.equal(await p.inputValue('#seek'),'22');
 const d=result.days[0][0];assert.equal(d.name,'Jerome');
 const target=d.encounters.find(e=>d.cuts.some(c=>c.start<=e.at&&c.end>=e.end));
 let elapsed=0;for(const c of d.cuts){if(c.start<=target.at&&target.at<c.end){elapsed+=target.at-c.start;break}elapsed+=c.end-c.start}
 await to(elapsed+1);await shot('auto-scene');assert.equal(await p.innerText('#words'),target.lines[0].text);
 await p.click('#original');assert.equal(await p.inputValue('#seek'),String(target.at+1));assert.equal(await p.innerText('#words'),target.lines[0].text);
 assert.equal(await p.getAttribute('#seek','max'),'34200');assert(!await p.locator('#ads').isVisible());
 await p.click('#nextEvent');assert(Number(await p.inputValue('#seek'))>target.at+1);
 await p.selectOption('#bell','2700');await to(2702);await shot('auto-hall');
 await p.selectOption('#rate','600');await p.click('#pause');await p.waitForTimeout(550);await p.click('#pause');
 assert(Number(await p.inputValue('#seek'))>2790);
 await p.click('#episode');assert.equal(await p.inputValue('#rate'),'1');assert.equal(await p.inputValue('#seek'),String(elapsed+1));
 await p.check('#ads');assert(await p.locator('#breaks i').count()>0);await to(59.5);await p.click('#pause');await p.getByRole('button',{name:'Skip Ad'}).click();
 await p.click('#dial');await p.locator('#context').filter({hasText:'Pico'}).waitFor();await p.click('#dial');await p.click('#dial');await p.click('#dial');assert(await p.isChecked('#ads'));
 await p.selectOption('#day','1');assert(!await p.isChecked('#ads'));assert.match(await p.innerText('#context'),/E02/);
 await p.setViewportSize({width:1200,height:850});await p.waitForTimeout(800);await shot('auto-next');
 assert.equal(result.days.length,5);assert.equal(await p.locator('#day option').count(),5);
 for(const i of [2,3,4]){
   await p.selectOption('#day',String(i));assert((await p.innerText('#context')).includes(`E0${i+1}`));
   await p.click('#pause');await p.click('#full');assert.equal(await p.getAttribute('#seek','max'),'34200');
   const event=result.days[i][0].encounters.at(-1);await to(event.at+1);
   assert.equal(await p.innerText('#words'),event.lines[0].text);
 }
 console.log('Simulation, matching dialogue, timeline, 600x, controls, episode ads, NPC channels, five days passed');
 const old=await p.inputValue('#seek');await p.tap('#trial');
 assert.equal(await p.inputValue('#day'),'4');assert.equal(await p.inputValue('#seek'),'0');
 await to(1234);await p.tap('#traditional');assert.equal(await p.inputValue('#seek'),old);
 await p.tap('#trial');assert.equal(await p.inputValue('#seek'),'1234');
 await p.tap('#phone summary');assert.match(await p.innerText('#snapshot'),/End of Friday/);
 assert.equal(await p.getAttribute('#tauAuto','aria-pressed'),'false');
 const enable=async()=>{
   const response=p.waitForResponse(r=>r.url()===url&&r.request().method()==='POST');
   await p.tap('#tauAuto');const r=await response;assert(r.ok());assert.deepEqual(r.request().postDataJSON(),{tauAuto:true});
   const {tauDays}=await r.json();privateWeek(tauDays);
   await p.waitForSelector('#tauAuto[aria-pressed=true]');return tauDays;
 };
 const delegated=await enable();assert(delegated.some(([me])=>me.tau.joined));
 const friday=delegated[4][0];assert.equal(await p.innerText('#joined'),friday.tau.joined?'Yes':'No');
 assert.equal(await p.innerText('#verified'),friday.tau.verified?'Yes':'No');
 assert.equal(parseInt(await p.innerText('#attended')),friday.tau.daysAttended);
 const event=friday.encounters.find(e=>friday.cuts.some(c=>c.start<=e.at&&c.end>=e.end));
 let offset=0;for(const c of friday.cuts){if(c.start<=event.at&&event.at<c.end){offset+=event.at-c.start;break}offset+=c.end-c.start}
 await p.click('#episode');await to(offset+1);assert.equal(await p.innerText('#words'),event.lines[0].text);
 await p.click('#original');assert.equal(await p.inputValue('#seek'),String(event.at+1));
 assert.equal(await p.innerText('#words'),event.lines[0].text);await p.locator('.airBars').waitFor({state:'hidden'});
 await shot('auto-tau-desktop');await p.setViewportSize({width:360,height:800});await shot('auto-tau-mobile');
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await p.tap('#tauAuto');assert.equal(await p.innerText('#joined'),'No');assert.equal(await p.inputValue('#seek'),'1234');
 assert.deepEqual(await p.context().cookies(),[]);
 console.log('Tau comparison, private phone, explicit delegation and reset passed');
 const post=data=>p.request.post(origin+'/play',{headers:{origin},data});
 assert((await post({op:'enroll',name:'Jess',look:3,invite:'fixture',eligibilityVersion:1,adult:true})).ok());
 assert((await post({op:'ackRegistration'})).ok());const me=(await (await post({})).json()).me;
 await p.reload();await p.locator('#context').filter({hasText:'Jess'}).waitFor();
 await p.locator('#phone').evaluate(e=>e.open=true);await enable();await p.reload();
 await p.waitForSelector('#trial[aria-pressed=true]');assert.equal(await p.getAttribute('#tauAuto','aria-pressed'),'false');
 const after=(await (await post({})).json()).me;
 for(const key of ['log','friends','soul','mode','account'])assert.deepEqual(me[key],after[key]);
 assert.deepEqual(errors,[]);console.log('Local player copy without writeback passed');
 }finally{await browser.close()}
})().finally(()=>svc.kill());
