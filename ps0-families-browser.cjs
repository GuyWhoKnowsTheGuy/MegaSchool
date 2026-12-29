// AGPL-3.0-only • No fixed family assignments. Find actual siblings on this roll.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
(async()=>{
 const key='fixture-only-not-a-real-key',dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ps0-homes-'));
 const {origin,start}=await (await import('./ps0-fixture.mjs')).preview(key),file=path.join(dir,'district.db');
 let stop,browser;
 try{
  stop=await start(file);browser=await chromium.launch({channel:'chrome'});
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true});ctx.setDefaultTimeout(9000);
  const post=async data=>{const r=await ctx.request.post(origin+'/play',{headers:{origin},data});assert.equal(r.status(),200,data.op);return r.json()};
  const play=a=>post({realm:'PS0',...a}),control=action=>play({op:'psClock',action,key:action==='unlock'?key:undefined});
  await post({op:'enroll',adult:true,eligibilityVersion:1,name:'Fern',look:1,invite:'fixture'});await post({op:'ackRegistration'});
  await control('unlock');await control('pause');await control('reset');
  await play({op:'parentAnswer',parent:'Mom',id:'Mom-0',choice:0});
  const {me,ps0}=await play({op:'familyText',thread:'Dad',text:'not for the inspector'});
  await stop();stop=await start(file);
  const errors=[];
  async function visit(q){
   const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
   const tap=name=>p.getByRole('button',{name,exact:true}).tap();
   const phone=async()=>{await p.locator('#bag').tap();await tap('Schoolverse')};
   const high=q?.grade>=9,prefix=high?'high':'ps';
   if(high)await p.setViewportSize({width:1280,height:900});
   await p.goto(origin);await phone();await tap('Switch');await p.locator('#campus-label').filter({hasText:'P.S. 0 Middle School'}).waitFor();await phone();
   if(q){
    await tap('God Mode');if(high)await tap('Follow high school');
    await p.locator('#'+prefix+'Search').fill('#'+q.locker);await p.locator('#'+prefix+'Results button').first().tap();await tap('Inspect student');
   }
   const card=q?p.locator('#studentInspector'):p.locator('body');
   const group=card.locator('.district-family');
   await group.locator(':scope > summary').tap();
   await group.locator('summary').filter({hasText:'Mom'}).tap();
   const text=await group.innerText();assert(!text.includes('not for the inspector'));
   if(process.env.PS_SHOTS)await p.screenshot({path:path.join(process.env.PS_SHOTS,'home-'+(q?prefix+q.locker:'owner')+'.png')});
   await p.close();return text;
  }
  const owner=await visit();assert(owner.includes(me.house.parents[0].answers[0].answer));assert(owner.includes('Message sent to Dad'));
  assert.equal((await control('unlock')).ps0.revision,ps0.revision);
  const sibling=me.house.children.find(c=>c.id!=='avatar');assert((await visit(sibling)).includes('Message sent to Dad'));
  let pair;
  for(const q of (await play({op:'psFollow',init:true})).roster){
   const {house}=await play({op:'psFollow',inspect:true,follow:q.id,psRevision:ps0.revision});
   if(house.id!==me.house.id&&house.children.some(c=>c.grade>=9)){pair=house;break}
  }
  for(const high of [false,true]){
   const q=pair.children.find(c=>(c.grade>=9)===high),text=await visit(q);
   for(const c of pair.children)assert(text.includes(c.name));
   assert(text.includes(pair.parents[0].answers.at(-1).answer));assert(text.includes('Dad'));
  }
  assert.deepEqual(errors,[]);console.log('Restarted owner + sibling, Middle & High:',pair.children);
 }finally{await browser?.close();await stop?.();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
