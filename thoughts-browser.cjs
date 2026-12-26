const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const shot = name => require("node:path").join(require("node:os").tmpdir(),"school-"+name+".png");
const port = 4397,
  origin = `http://127.0.0.1:${port}`;
// Freeze only the local test process's clock. No player-facing clock override.
const mock = `globalThis.fetch=async()=>{throw Error("offline")};const real=Date.now;let offset=Date.parse('2026-09-08T07:45:00-05:00')-real();Date.now=()=>real()+offset;process.on('message',m=>{offset=Date.parse(m+'-05:00')-real();process.send('ok')})`;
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
      SCHOOL_PREVIEW: "0",
      PORT: String(port),
    },
  },
);
async function set(time,date='2026-09-08') {
  const ack = once(child, "message");
  child.send(date+'T'+time);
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
    const p=await join('Oak');
    const npcPage=await join('Ivy');
    await npcPage.locator('#talk').tap();
    await npcPage.getByRole('button',{name:'Talk to Pico'}).tap();
    const reply=npcPage.locator('#world .speech');
    await reply.waitFor();
    const inner=npcPage.locator('#innerVoice').filter({hasText:'Pico'});
    await inner.waitFor();
    await reply.tap();
    await npcPage.screenshot({path:shot('npc')});
    const a=await inner.boundingBox(),b=await reply.boundingBox();
    assert(a.y>b.y+b.height || b.y>a.y+a.height,'separate speech and thought');
    await npcPage.close();
    const post=async data=>{
      const res=await p.request.post(origin+'/play',{headers:{origin},data});
      assert.equal(res.status(),200);return res.json();
    };
    const {defaults}=await import('./planner.mjs');
    await post({op:'soul',soul:{...defaults,chat:true}});
    const bubble=p.locator('#innerVoice');
    await set('08:01:00');
    await bubble.filter({hasText:'lunch'}).waitFor();
    await p.locator('#observe').tap();
    await p.locator('#observe').filter({hasText:'Take control'}).waitFor();
    await set('08:23:00');
    await bubble.filter({hasText:'Wait'}).waitFor();
    assert(await p.locator('#lecture').isVisible());
    const box=await bubble.boundingBox(),speech=await p.locator('#lecture').boundingBox();
    assert(box.y>speech.y+speech.height && box.x>=0 && box.x+box.width<=390);
    await p.screenshot({path:shot('observe')});
    await p.locator('#observe').tap();
    await p.getByRole('button',{name:'Raise hand'}).tap();
    await bubble.filter({hasText:'test'}).waitFor();
    await p.screenshot({path:shot('live')});
    for(let i=0;i<6;i++)await post({op:'raiseHand'});
    await set('12:12:00');await bubble.filter({hasText:'Lunch is over'}).waitFor();
    await set('17:10:00');await p.locator('#offAir').waitFor();
    await p.locator('#skipStation').tap();await p.reload();
    const tv=p.locator('#personalTV'),chapters=tv.locator('#chapters'),voice=tv.locator('#inside');
    await tv.locator('#pause').tap();
    const pinned=async()=>{
      const boxes={};
      for(const id of ['.airScreen','#dial','.airVolume','#seek','#back','#pause','#next','#rate','#episode','#full','#username','#grade','#status','#bag']){
        const el=p.locator(id).filter({visible:true}).first();
        const rect=await el.boundingBox();
        const {width,height}=p.viewportSize();
        assert(rect && rect.x>=0 && rect.y>=0 && rect.x+rect.width<=width+0.5 && rect.y+rect.height<=height+0.5,`${id} outside ${width}x${height}: ${JSON.stringify(rect)}`);
        boxes[id]=rect;
      }
      assert.deepEqual(await p.evaluate(()=>[scrollX,scrollY,document.documentElement.scrollHeight-innerHeight]),[0,0,0]);
      return boxes;
    };
    const start=await pinned();
    await chapters.locator('summary').tap();
    const extras=tv.getByRole('region',{name:'Replay extras'});
    await p.locator('#practice').scrollIntoViewIfNeeded();
    assert(await extras.evaluate(el=>el.scrollTop>0));
    assert.deepEqual(await pinned(),start);
    const rows=chapters.locator('button');
    const scroll=()=>extras.evaluate(el=>el.scrollTop);
    async function checkLayout(width,height,side){
      await p.setViewportSize({width,height});
      await extras.evaluate(el=>el.scrollTop=0);
      const bug=await tv.locator('#bug').boundingBox(), badge=await tv.locator('.airBadge').boundingBox();
      const thought=await voice.boundingBox();
      assert(bug.x+bug.width<=badge.x && thought.y+thought.height<=bug.y,`screen text overlap ${width}`);
      const initial=await pinned(), area=await extras.boundingBox();
      const last=initial['#full'],screen=initial['.airScreen'];
      assert(side ? area.x>=last.x+last.width : area.y>=last.y+last.height,`extras position ${width}`);
      assert(area.height>=78 && screen.height>=115,`usable ${width}: ${area.height}, ${screen.height}`);
      assert(await extras.evaluate(el=>el.scrollWidth<=el.clientWidth));
      assert(await chapters.locator('#entries').evaluate(el=>el.scrollHeight<=el.clientHeight));
      await extras.evaluate(el=>el.scrollTop=el.scrollHeight);
      assert(await scroll()>0,`no scroll ${width}`);
      for(const id of ['#practice','#share-game']){
        const control=p.locator(id);
        await control.scrollIntoViewIfNeeded();
        const rect=await control.boundingBox();
        assert(rect.y>=area.y-1 && rect.y+rect.height<=area.y+area.height+1,`${id} unreachable`);
      }
      assert.deepEqual(await pinned(),initial);
      await tv.locator('#episode').tap();
      await rows.last().evaluate(el=>el.scrollIntoView({block:'center'}));
      const pos=await scroll();
      if(side)await rows.last().click();else await rows.last().tap();
      assert.equal(await scroll(),pos,`chapter scroll ${width}`);
      assert.deepEqual(await pinned(),initial);
      assert.equal(await rows.last().getAttribute('aria-current'),'true');
      assert.notEqual(await rows.last().evaluate(el=>getComputedStyle(el).backgroundColor),await rows.first().evaluate(el=>getComputedStyle(el).backgroundColor));
      await p.screenshot({path:shot(`layout-${width}`)});
    }
    const me=(await post({})).me;
    const thoughts=me.replay.filter(e=>e.type==='Inner');
    assert.equal(await rows.count(),thoughts.length);
    assert.equal(await tv.locator('#dial').innerText(),'01');
    const go=async t=>tv.locator('#seek').evaluate((el,t)=>{el.value=t;el.dispatchEvent(new Event('input'))},t);
    await tv.locator('#ads').check();
    await go(59);await tv.locator('#pause').tap();
    await tv.locator('.airAd').waitFor();
    await tv.getByRole('button',{name:'Skip Ad'}).tap();
    await tv.locator('#pause').tap();
    assert(!await tv.locator('.airAd').isVisible());
    await go(0);
    const max=Number(await tv.locator('#seek').getAttribute('max'));
    const edit=[];
    for(let i=0;i<max;i++){
      await go(i);if(await voice.isVisible())edit.push(await voice.innerText());
    }
    assert(edit.includes('Who am I going to sit with at lunch?'));
    assert(thoughts.some(e=>!edit.includes(e.text)));
    for(const [i,e] of thoughts.entries()){
      const row=rows.nth(i);
      assert((await row.innerText()).includes(e.title));
      assert((await row.textContent()).includes(e.text));
      const [min,sec]=(await row.locator('time').innerText()).split(':').map(Number);
      await tv.locator('#episode').tap();
      await row.scrollIntoViewIfNeeded();
      const before=await scroll();
      await row.tap();
      assert.equal(await scroll(),before);
      assert.deepEqual(await pinned(),start);
      assert.equal(await row.getAttribute('aria-current'),'true');
      assert.equal(await chapters.locator('[aria-current=true]').count(),1);
      assert.equal(await tv.locator('#pause').innerText(),'Play');
      assert.equal(await tv.locator('#full').getAttribute('aria-pressed'),'true');
      assert.equal(Number(await tv.locator('#seek').inputValue()),min*60+sec);
      assert.equal(await voice.innerText(),e.text);
      assert(!await tv.locator('#episodeAds').isVisible());
      if(e.response){
        assert.match(await tv.locator('#words').innerText(),/Absolutely/);
        await p.screenshot({path:shot('chapters'),fullPage:true});
      }
    }
    for(const [w,h,side] of [[1280,880,true],[1024,600,true],[320,480,false],[480,320,false],[320,568,false],[375,667,false],[568,320,false],[844,390,false],[390,844,false]])await checkLayout(w,h,side);
    await p.setViewportSize({width:1280,height:880});
    await p.screenshot({path:shot('desktop'),fullPage:true});
    await tv.locator('#dial').tap();
    assert(!await chapters.isVisible() && !await voice.isVisible());
    assert.equal(await rows.count(),0);
    const documentText=await tv.locator('#words').textContent();
    assert(!thoughts.some(t=>t.text===documentText), 'no private thought retained in NPC dialogue');
    for(const channel of ['03','04','01']){
      await tv.locator('#dial').click();
      assert.equal(await tv.locator('#dial').innerText(),channel);
      assert.equal(await rows.count(),channel==='01'?thoughts.length:0);
    }
    await pinned();
    await p.locator('#replayDay').click();
    await p.locator('dialog[open]').waitFor();
    await p.keyboard.press('Escape');
    await p.locator('#practice').click();
    const leave=p.getByRole('button',{name:'Leave practice'});
    await leave.waitFor();
    assert(await p.locator('main > footer').isVisible());
    await leave.click();
    await tv.locator('#pause').waitFor();
    await pinned();

    const guest=await browser.newPage();await guest.goto(origin);
    assert(!await guest.locator('#chapters').count());
    assert(!JSON.stringify(await (await guest.request.get(origin+'/air.json')).json()).includes(thoughts[0].text));
    assert(!(await guest.request.get(origin+'/autoday')).ok());
    await guest.close();
    // Another disposable student signs in on the same browser profile.
    await post({op:'enroll',name:'Fern',adult:true,eligibilityVersion:1,invite:'fixture',look:2});
    await post({op:'ackRegistration'});
    await p.locator('#who').filter({hasText:'Fern'}).waitFor();
    await tv.locator('#dial').filter({hasText:'02'}).waitFor();
    for(let i=0;i<3;i++)await tv.locator('#dial').tap();
    assert.equal(await rows.count(),0);
    assert(!await chapters.isVisible());
    console.log('Live, Observe, Channel 01 and guest isolation:',thoughts.length,'chapters');
    // Drive the real school through every bell from a different session.
    // Lake never opens a tab during the school day. Only the child's clock moves.
    const lake=await browser.newContext();
    const offline=async data=>{
      const res=await lake.request.post(origin+'/play',{headers:{origin},data});
      assert.equal(res.status(),200);return (await res.json()).me;
    };
    await offline({op:'enroll',name:'Lake',adult:true,eligibilityVersion:1,invite:'fixture',look:2});
    await offline({op:'ackRegistration'});
    await offline({op:'soul',soul:{...defaults,chat:true}});
    const {timetable}=await import('./broadcast.mjs');
    const week=[];
    for(let d=14;d<=18;d++){
      const date=`2026-09-${d}`;
      for(const slot of timetable(4)){
        const time=new Date((slot.start+90)*1000).toISOString().slice(11,19);
        await set(time,date);
        const peer=await post({});
        assert(!JSON.stringify(peer).includes('Who am I sitting with?'));
      }
      await set('17:02:00',date);
      const film=(await offline({})).replay;
      const story=film.filter(e=>e.type==='Inner');
      assert(story.every(e=>e.date===date && !/Pico|Fern|Ivy|Oak|Tau/.test(e.text)));
      assert(story.some(e=>e.feeling==='relief'));
      assert(story.some(e=>e.title==='Who am I sitting with?'));
      assert.deepEqual((await offline({})).replay,film);
      week.push([date,story.find(e=>e.title==='Lunch on my mind in class').text]);
    }
    console.log('Disconnected /play week',week);
    await lake.close();
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();
  }
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => child.kill());
