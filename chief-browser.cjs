// AGPL-3.0-only • Browser HTTPS origin routed to an ephemeral loopback fixture.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const {DatabaseSync}=require('node:sqlite');
(async()=>{
  const {fixture,enrollment,origin}=await import('./chief-fixture.mjs');
  const f=await fixture();let browser;
  try{
    browser=await chromium.launch({channel:'chrome'});
    const errors=[];
    async function page(){
      const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'});
      p.setDefaultTimeout(6000);p.on('pageerror',e=>errors.push(e.message));
      await p.route('**/*',async route=>{
        const req=route.request(),url=new URL(req.url());if(url.origin!==origin)return route.abort();
        const h=await req.allHeaders();
        const result=await f.call(url.pathname+url.search,req.postDataJSON(),h.cookie,h.origin||'');
        const headers={...result.headers};if(headers['set-cookie'])headers['set-cookie']=headers['set-cookie'][0];
        await route.fulfill({status:result.status,headers,body:result.bytes});
      });
      return p;
    }
    async function player(name){
      const p=await page();await p.goto(origin);
      for(const body of [{...enrollment,name},{op:'ackRegistration'}]){
        const status=await p.evaluate(async data=>(await fetch('/play',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})).status,body);
        assert.equal(status,200);
      }
      await p.reload();await p.locator('#balance').waitFor();return p;
    }
    const a=await player('TestOak');
    const color=()=>a.locator('#balance').evaluate(el=>getComputedStyle(el).color);
    const shot=async(p,name)=>{
      if(process.env.PS_SHOTS)await p.screenshot({path:require('node:path').join(process.env.PS_SHOTS,name+'.png')});
    };
    await shot(a,'chief-fed');
    const red='rgb(255, 131, 131)';assert.equal(await color(),red);
    for(const n of [0,15,-25]){
      await a.goto('about:blank');await f.stop();
      const db=new DatabaseSync(f.path);
      db.prepare(`UPDATE world SET body=json_set(body,'$.players[0].account.balance',?)`).run(n);db.close();await f.start();
      await a.goto(origin);await a.locator('#balance').waitFor();assert.equal((await color())===red,n<0);
    }
    const tap=(p,name)=>p.getByRole('button',{name,exact:true}).tap();
    await a.locator('#bag').tap();
    assert.equal(await a.locator('.phoneWidget div').evaluate(el=>getComputedStyle(el).color),red);
    await a.locator('.phoneWidget').tap();assert.equal(await a.locator('.cashCard div').evaluate(el=>getComputedStyle(el).color),red);
    await a.reload();await a.locator('#username').tap();await a.getByText('Player ID: #1',{exact:true}).waitFor();
    const b=await player('TestPine'),admin=await page();await admin.goto(origin+'/admin');
    await admin.locator('input[type=password]').fill(f.password);await tap(admin,'Sign in');await tap(admin,'Chief Admins');
    async function appoint(id){
      await admin.getByLabel('Player ID').selectOption(String(id));await tap(admin,'Appoint Chief');
      await admin.getByText('Current Chief: #'+id+' · '+(id===1?'TestOak':'TestPine'),{exact:true}).waitFor();
    }
    async function schools(p){await p.reload();await p.locator('#bag').tap();await tap(p,'Schoolverse')}
    await appoint(1);await shot(admin,'chief-admin');await schools(b);assert.equal(await b.locator('.schoolCard').count(),1);
    await schools(a);assert.equal(await a.locator('.schoolCard').count(),3);
    await a.locator('#content').getByRole('button',{name:'Observe',exact:true}).tap();
    await a.locator('#highSearch:enabled').waitFor();
    assert.equal(await a.locator('#highSearch').getAttribute('data-count'),'825');
    await a.locator('#highTime').filter({hasText:'1:1'}).waitFor();
    const firstStamp=await a.innerText('#highTime');
    await a.waitForFunction(old=>document.querySelector('#highTime').innerText!==old,firstStamp);
    // The quick clock is available during school hours only. Start its fixture at arrival.
    assert.equal(await a.evaluate(async()=> (await fetch('/play',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({realm:'PS0',op:'psClock',action:'reset'})})).status),200);
    await a.locator('#highTime').filter({hasText:'Paused'}).waitFor();
    await tap(a,'My schools');await tap(a,'Switch');await a.locator('#campus-label').filter({hasText:'P.S. 0'}).waitFor();
    await a.locator('#clock').tap();await tap(a,'Resume 1:1');await a.locator('#clock').filter({hasText:'1:1'}).waitFor();
    await a.locator('#clock').tap();await tap(a,'Pause');await a.locator('#clock').filter({hasText:'Paused'}).waitFor();
    await a.locator('#bag').tap();await tap(a,'Schoolverse');await tap(a,'God Mode');
    const paused=await a.innerText('#psStamp');await a.waitForTimeout(1300);assert.equal(await a.innerText('#psStamp'),paused);
    await tap(a,'New live timeline');await a.locator('#psStamp').filter({hasText:'1:1'}).waitFor();
    await tap(a,'Save checkpoint');await a.locator('#psSaves option').first().waitFor({state:'attached'});
    assert.equal(await a.getByLabel('Local key').count(),0);assert.equal(await a.getByText('Lock',{exact:true}).count(),0);
    await shot(a,'chief-clock');
    await appoint(2);await a.bringToFront();await a.locator('#username').filter({hasText:'TestOak'}).waitFor();
    await schools(b);assert.equal(await b.locator('.schoolCard').count(),3);
    await tap(admin,'Revoke Chief');await admin.getByText('Current Chief: Unassigned',{exact:true}).waitFor();
    await schools(b);assert.equal(await b.locator('.schoolCard').count(),1);
    assert.deepEqual(errors,[]);console.log('PASS: phone FED, own ID, Admin appointment, exclusive schools, observation, automatic controls, transfer, stale tab and revocation');
  }finally{await browser?.close();await f.stop()}
})().catch(e=>{console.error(e);process.exitCode=1});
