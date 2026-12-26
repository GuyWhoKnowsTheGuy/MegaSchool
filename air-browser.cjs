const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const fs = require("node:fs");
const port = 4347,
  origin = `http://127.0.0.1:${port}`;
// Freeze only the local test process's clock. No player-facing clock override.
const mock = `const real=Date.now;let offset=Date.parse('2026-09-08T08:12:00-05:00')-real();Date.now=()=>real()+offset;process.on('message',m=>{offset=Date.parse('2026-09-08T'+m+'-05:00')-real();process.send('ok')})`;
const child = spawn(
  process.execPath,
  [
    "--import",
    "data:text/javascript," + encodeURIComponent(mock),
    "server.mjs",
  ],
  {
    stdio: ["ignore", "pipe", "inherit", "ipc"],
    env: {
      ...process.env,
      SCHOOL_DB: ":memory:",
      SCHOOL_INVITE: "fixture",
      SCHOOL_PUBLIC_HOST: "",
      SCHOOL_REALTIME: "1",
      SCHOOL_PREVIEW: "1",
      PORT: String(port),
    },
  },
);
async function set(time) {
  const ack = once(child, "message");
  child.send(time);
  await ack;
}
(async () => {
  await once(child.stdout, "data");
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const errors = [];
    async function join(name) {
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
      });
      page.setDefaultTimeout(8500);
      page.on("pageerror", (e) => {
        console.log(e.message);
        errors.push(e.message);
      });
      const r = await page.request.post(origin + "/play", {
        headers: { origin },
        data: {
          op: "enroll",
          adult: true,
          eligibilityVersion: 1,
          invite: "fixture",
          look: 1,
          name,
        },
      });
      assert.equal(r.status(), 200);
      await page.request.post(origin + "/play", {
        headers: { origin },
        data: { op: "ackRegistration" },
      });
      await page.goto(origin);
      await page.locator("#play").waitFor();
      return page;
    }
    const p = await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
    p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
    p.setDefaultTimeout(5000);
    await set('19:00:00');
    await p.addInitScript(()=>{
      const connect=AudioNode.prototype.connect;
      AudioNode.prototype.connect=function(dest,...args){
        if(dest instanceof AudioDestinationNode && this instanceof GainNode)window.tvGain=this;
        return connect.call(this,dest,...args);
      };
    });
    await p.goto(origin);
    const {spots,spotAt,outreach,surprise}=await import('./public/spots.js');
    for(const [i,spot] of spots.entries()){
      const when=i*30000;
      for(const choice of [...spot.slice(0,3),surprise]){
        assert.equal(spotAt(when,[choice]).spot,spot);
        assert.equal(spotAt(when+4999,[choice]).spot,spot);
        assert.equal(spotAt(when+5000,[choice]),null);
      }
      assert.equal(!!spotAt(when,[outreach]),i%2===0);
      assert.equal(spotAt(when,[]),null);
      assert.equal(spotAt(when,[spots[(i+1)%spots.length][0]]),null);
    }
    await p.getByText('RE-RUN',{exact:true}).waitFor();
    assert.equal(await p.locator('#start').isVisible(),false);
    const first=await p.locator('.airScreen canvas').evaluate(c=>c.toDataURL());
    await p.waitForTimeout(1450);
    assert.notEqual(await p.locator('.airScreen canvas').evaluate(c=>c.toDataURL()),first);
    const volume=p.getByRole('slider',{name:'Volume'});
    assert.equal(await volume.getAttribute('aria-valuenow'),'0');
    await volume.tap();
    await p.waitForFunction(()=>window.tvGain?.context.state==='running' && tvGain.gain.value>0);
    await volume.press('End');
    assert.equal(await volume.getAttribute('aria-valuenow'),'100');
    await volume.press('Home');
    await p.waitForFunction(()=>tvGain.gain.value===0);
    await volume.press('ArrowUp');
    await p.screenshot({path:'data/air-mobile.png'});
    await p.getByRole('button',{name:'Change channel'}).tap();
    await p.locator('.airInfo').filter({hasText:'Maple'}).waitFor();
    await p.getByText('Jump Into the World').tap();
    await p.locator('dialog[open] #name').fill('Test');
    await p.keyboard.press('Escape');
    await p.setViewportSize({width:1280,height:820});
    await set('08:12:00');
    await p.getByText('LIVE',{exact:true}).waitFor();
    await p.screenshot({path:'data/air-desktop.png'});
    const user=await join('SecretName');
    const state=await (await user.request.post(origin+'/play',{headers:{origin},data:{}})).json();
    const frame=await (await p.request.get(origin+'/air.json')).json();
    assert(!JSON.stringify(frame).includes('SecretName'));
    assert.deepEqual(frame.cast.map(q=>q.id),state.students.map(q=>q.id));
    assert.equal(await p.locator('.airAd:visible').count(),0);
    assert.deepEqual(errors,[]);
    console.log('Guest TV passed');
    const tap=name=>user.getByRole('button',{name,exact:true}).tap();
    await tap('Phone');await tap('AdMe');
    assert.equal(await user.locator('.adChoices :checked').count(),0);
    for(const title of ['Companies','Product Types','Vendors','Who’s Trying to Reach Me?','Surprise Me'])
      await user.getByText(title,{exact:true}).first().waitFor();
    const opt=user.getByLabel('Surprise Me',{exact:true});
    const master=user.getByLabel('Show Ads',{exact:true});
    assert(!await master.isChecked());
    const saved=()=>user.getByText('Saved',{exact:true}).waitFor();
    await master.check();await saved();
    await opt.check();
    await user.getByText('Saved',{exact:true}).waitFor();
    await user.reload();await tap('Phone');await tap('AdMe');
    assert(await opt.isChecked());
    await user.screenshot({path:'data/air-adme.png'});
    await set('08:12:29');await tap('Watch MegaSchool TV');
    await user.locator('.airAd:visible').waitFor();
    const skip=user.getByRole('button',{name:'Skip Ad',exact:true});
    assert(await skip.isEnabled());
    assert.equal(await skip.locator('time').count(),1);
    assert(await skip.evaluate(button=>{
      const ad=button.parentElement.getBoundingClientRect(), b=button.getBoundingClientRect();
      return ad.right-b.right<20 && ad.bottom-b.bottom<20 && b.top>=button.previousElementSibling.getBoundingClientRect().bottom;
    }));
    await user.screenshot({path:'data/air-commercial.png'});
    await tap('Skip Ad');
    await user.waitForTimeout(1200);
    assert.equal(await user.locator('.airAd:visible').count(),0);
    await set('08:13:00');await user.locator('.airAd:visible').waitFor();
    await user.route('**/air.json',route=>route.abort());
    await user.getByText('Trying to reconnect…').waitFor();
    assert.equal(await user.locator('.airAd:visible').count(),0);
    await user.unroute('**/air.json');
    await set('08:14:00');await user.locator('.airAd:visible').waitFor();
    assert.equal(await p.locator('.airAd:visible').count(),0);
    for(const digit of [5,4,3,2,1]){
      await skip.locator('time').filter({hasText:String(digit)}).waitFor({timeout:1600});
      assert(await skip.isEnabled());
    }
    await user.locator('.airAd:visible').waitFor({state:'hidden',timeout:1600});
    await tap('All apps');await tap('AdMe');
    await master.uncheck();await saved();
    await user.reload();await tap('Phone');await tap('AdMe');
    assert(!await master.isChecked());assert(await opt.isChecked());
    await set('08:13:30');await tap('Watch MegaSchool TV');
    await user.getByText('LIVE',{exact:true}).waitFor();
    assert.equal(await user.locator('.airAd:visible').count(),0);
    assert.deepEqual(errors,[]);
    await set('19:00:00');
    await user.locator('dialog[open] #content .airBadge').filter({hasText:'RE-RUN'}).waitFor();
    await tap('All apps');await tap('TV');
    await user.locator('dialog[open] #content .airBadge').filter({hasText:'RE-RUN'}).waitFor();
    assert.deepEqual(errors,[]);
    console.log('AdMe passed');
    const tv=user;tv.setDefaultTimeout(3500);
    tv.on('pageerror',e=>errors.push(e.message));
    const openEpisode=async()=>{
      await tv.goto(origin+'/episode.html');
      await tv.getByText('Pause',{exact:true}).click();
    };
    await openEpisode();
    const ads=tv.getByLabel('AdMe - Show Episode Ads',{exact:true});
    assert(!await ads.isChecked());
    const speeds=()=>tv.locator('#rate option').allTextContents();
    assert.deepEqual(await speeds(),['0.5×','1×','1.5×','2×']);
    const seek=async n=>tv.locator('#seek').evaluate((e,v)=>{e.value=v;e.dispatchEvent(new Event('input'))},n);
    const markers=tv.locator('#breaks i:visible');
    assert.equal(await markers.count(),0);
    await ads.check();
    for(const width of [390,1200]){
      await tv.setViewportSize({width,height:844});
      assert.deepEqual(await markers.evaluateAll(nodes=>{
        const bar=document.querySelector('#seek'),rect=bar.getBoundingClientRect();
        return nodes.map(node=>{
          const box=node.getBoundingClientRect(),x=box.left+box.width/2;
          if(document.elementFromPoint(x,box.top+box.height/2)!==bar)return -1;
          return Math.round((x-rect.left-8)/(rect.width-16)*bar.max);
        });
      }),[60,120,180,240]);
    }
    await tv.getByText('Full Day',{exact:true}).click();
    assert.equal(await markers.count(),0);
    assert(!await ads.isVisible());assert((await speeds()).includes('600×'));
    await tv.selectOption('#rate','600');await tv.click('#episode');
    assert.equal(await tv.inputValue('#rate'),'1');assert(await ads.isChecked());
    for(let i=0;i<4;i++)await tv.click('#dial');
    assert(await ads.isChecked());await tv.waitForTimeout(500);
    await seek(59.7);await tv.click('#pause');await tv.locator('.airAd:visible').waitFor();
    assert.equal(await markers.count(),4);
    await ads.uncheck();assert(!await tv.locator('.airAd').isVisible());
    assert.equal(await markers.count(),0);
    const pref=async (showAds,selected)=>{
      const response=await user.request.post(origin+'/play',{headers:{origin},data:{op:'fictionalAds',showAds,selected}});
      assert(response.ok());await openEpisode();assert.equal(await ads.isChecked(),showAds);
    };
    await pref(true,['Detention Express']);await ads.uncheck();await openEpisode();assert(await ads.isChecked());
    await pref(false,[]);
    const subscriptions=await user.request.post(origin+'/play',{headers:{origin},data:{op:'fictionalAds',selected:['Detention Express']}});
    assert(subscriptions.ok());await openEpisode();assert(!await ads.isChecked());
    await ads.check();await seek(59.7);await tv.click('#pause');
    await tv.locator('.airAd b').filter({hasText:'Detention Express'}).waitFor();
    await openEpisode();assert(!await ads.isChecked());await pref(false,[]);
    await ads.check();await seek(59.7);await tv.click('#pause');await tv.locator('.airAd:visible').waitFor();
    assert(!(await tv.locator('.airAd b').innerText()).includes('Detention'));
    await ads.uncheck();await ads.check();await seek(262.7);await tv.getByText('Replay',{exact:true}).click();
    assert(!await ads.isChecked());assert.deepEqual(errors,[]);console.log('Episode viewing preferences passed');
  } finally {await browser.close()}
})().finally(()=>child.kill());
