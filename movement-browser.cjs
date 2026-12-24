// AGPL-3.0-only
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const origin = "http://127.0.0.1:4295";
  const child = spawn(process.execPath, ["server.mjs"], {
    env: {
      ...process.env,
      PORT: "4295",
      SCHOOL_DB: ":memory:",
      SCHOOL_PUBLIC_HOST: "",
      SCHOOL_INVITE: "test-only",
    },
  });
  try {
    await Promise.race([
      once(child.stdout, "data"),
      once(child, "exit").then(() => {
        throw Error("startup failed");
      }),
    ]);
    require("node:fs").mkdirSync("data/screens",{recursive:true});
    const page = await browser.newPage({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e));
    page.setDefaultTimeout(5000);
    const cdp = await page.context().newCDPSession(page);
    const post = async (page, data = {}) => {
      const response = await page.request.post(origin + "/play", {
        headers: { origin },
        data,
      });
      assert.equal(response.status(), 200);
      return (await response.json()).me;
    };
    const enroll = async (p, name) => {
      await post(p, {
        op: "enroll",
        name,
        adult: true,
        eligibilityVersion: 1,
        invite: "test-only",
        look: 1,
      });
      await post(p, { op: "ackRegistration" });
    };
    await enroll(page, "Moss");
    await page.goto(origin);
    const map = page.locator("#map"),
      action = page.locator("#talk"),
      phone = page.locator("#bag");
    await map.waitFor();
    assert.equal(await action.textContent(), "Talk to Pico");
    const position = await phone.boundingBox();
    const point = async (x, y) =>
      map.evaluate(
        (m, [x, y]) => {
          const r = m.getBoundingClientRect();
          return {
            x: r.left + m.clientLeft + (x * m.clientWidth) / m.width,
            y: r.top + m.clientTop + (y * m.clientHeight) / m.height,
          };
        },
        [x, y],
      );
    const touch = async (type, x, y) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: x == null ? [] : [await point(x, y)],
      });
    const tap = async (x, y) => {
      const p = await point(x, y);
      await page.touchscreen.tap(p.x, p.y);
    };
    async function until(predicate) {
      for (let i = 0; i < 60; i++) {
        const p = await post(page);
        if (predicate(p)) return p;
        await page.waitForTimeout(60);
      }
      assert.fail(
        "Did not reach destination: " + JSON.stringify(((p)=>[p.room,p.x,p.y])(await post(page))),
      );
    }
    async function stationary() {
      await page.waitForTimeout(230);
      const a = await post(page);
      await page.waitForTimeout(480);
      const b = await post(page);
      assert.deepEqual([a.room, a.x, a.y], [b.room, b.x, b.y]);
      return b;
    }
    const recenter=page.locator('#recenter');
    const steer=async(x,y)=>{
      await touch('touchStart',204,156);await page.waitForTimeout(370);
      await touch('touchMove',x,y);
    };
    await touch('touchStart',355,160);await touch('touchMove',160,160);await touch('touchEnd');
    await recenter.waitFor();
    assert.equal((await stationary()).x,8);
    await page.keyboard.press('ArrowRight');await until(p=>p.x===9);await recenter.waitFor();
    await stationary();await tap(9,156);await recenter.waitFor({state:'hidden'});await until(p=>p.x===8);
    await stationary();
    await touch('touchStart',80,180);await touch('touchMove',145,180);await touch('touchEnd');
    await recenter.waitFor();await tap(269,156);await tap(269,156);
    await recenter.waitFor({state:'hidden'});
    const pinch=async(type,d)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:d?[await point(204-d,156),await point(204+d,156)]:[]});
    await pinch('touchStart',50);await pinch('touchMove',100);await pinch('touchEnd');
    assert.equal((await stationary()).x,8);
    assert.equal(await map.getAttribute('data-zoom'),'2.00');
    await pinch('touchStart',100);await pinch('touchMove',50);await pinch('touchEnd');
    await page.getByRole('button',{name:'Map',exact:true}).tap();
    const full=page.locator('dialog[open]');
    assert.equal((await full.boundingBox()).width,390);
    await page.getByRole('button',{name:'Zoom in'}).tap();
    await page.getByRole('button',{name:'Zoom in'}).tap();
    await page.screenshot({path:'data/screens/full-map.png'});
    await page.getByRole('button',{name:'Return to game'}).tap();
    await full.waitFor({state:'hidden'});
    async function northToMain(p){
      for(let i=0;i<9;i++)await post(p,{op:'move',dx:0,dy:-1}).then(()=>p.waitForTimeout(90));
    }
    await page.keyboard.down('ArrowUp');await until(p=>p.y<=6);await page.keyboard.up('ArrowUp');
    await stationary();
    await steer(398,155);
    await until((p) => p.x >= 11);
    await action.waitFor({ state: "hidden" });
    assert.deepEqual(await phone.boundingBox(), position);
    await touch("touchMove", 280, 80);
    await until((p) => p.y <= 4);
    await touch("touchEnd");
    const released = await stationary();
    assert.ok(released.y >= 3 && released.room === 0);
    await steer(10,96);
    await until((p) => p.x <= released.x - 2);
    await touch("touchCancel");
    const cancelled = await stationary();
    assert.ok(cancelled.x > 0);
    await steer(204,235);
    await until((p) => p.y >= 6);
    await touch("touchEnd");
    const main=await stationary();
    await tap(204+(2-main.x)*24,156+(3-main.y)*24);
    await until((p) => !p.room && p.x === 2 && p.y === 3);
    await page.getByText("Enter Art studio", { exact: true }).waitFor();
    await page.keyboard.press("e");
    await until((p) => p.room === 1);
    await page.getByText("Exit to hall", { exact: true }).tap();
    await until((p) => p.room === 0);
    const peer = await browser.newPage();
    await page.waitForTimeout(280);
    await tap(348, 252);
    await until((p) => p.x === 8 && p.y === 7);
    await enroll(peer, "Fern");await northToMain(peer);
    await page.keyboard.press("ArrowUp");
    await until((p) => p.x === 8 && p.y === 6);
    await page.getByText("Wave to Fern", {exact:true}).waitFor();
    const fern=await post(peer);
    assert.deepEqual([fern.x,fern.y],[8,6]);
    await stationary();
    await touch('touchStart',80,180);await touch('touchMove',145,180);await touch('touchEnd');
    await recenter.waitFor();await tap(269,156);
    await until(p=>p.log[0]?.type==='Wave');
    await recenter.waitFor({state:'hidden'});
    await page.getByText("Wave to Fern", { exact: true }).tap();
    await page.waitForFunction(() => !document.querySelector("dialog").open);
    await page.waitForTimeout(200);
    assert.equal((await post(peer)).log[0].type, "Wave");
    await tap(252, 156);
    await until((p) => p.x === 10 && p.y === 6);
    await action.filter({ hasText: "Wave to Fern" }).waitFor();
    await steer(398,156);
    await until(p=>p.x>=21);
    await touch('touchEnd');
    const east=await stationary();
    await page.getByText('◆ Creative wing').waitFor();
    await page.screenshot({path:'data/screens/east-wing.png'});
    // The camera centers on the avatar beyond the main hall.
    await tap(204+(22-east.x)*24,156+(1-east.y)*24);
    await until(p=>p.room===14);
    await page.getByText('◆ Music room').waitFor();
    await stationary();await page.keyboard.press('ArrowDown');await until(p=>p.room===14&&p.x===8&&p.y===9);
    await stationary();
    await touch('touchStart',80,120);await touch('touchMove',145,120);await touch('touchEnd');
    await recenter.waitFor();await page.waitForTimeout(100);
    await tap(269,228);await tap(269,228);await recenter.waitFor({state:'hidden'});
    assert.equal((await stationary()).room,14,'double tap recenters without exiting');
    await tap(204,228);await until(p=>!p.room && p.x===22);
    await page.waitForTimeout(300);
    await steer(8,156);
    await until(p=>p.x<12);await until(p=>p.x<1);
    await until(p=>p.x<=-6);await touch('touchEnd');
    const west=await stationary();
    await page.getByText('◆ Academic wing').waitFor();
    await tap(204+(-6-west.x)*24,156+(1-west.y)*24);
    await until(p=>p.room===11);
    await page.getByText('◆ Math room').waitFor();
    await page.screenshot({path:'data/screens/math-room.png'});
    const click = label=>page.getByRole('button',{name:label,exact:true}).tap();
    await phone.tap();await click('Maps');
    await page.screenshot({path:'data/screens/directory.png'});
    await click('Walk to my locker');
    await until(p=>!p.room && p.x===p.locker.x && p.y===3);
    await stationary();await tap(204,122);await click('Store Sketchbook');
    await click('Display Class photo');await click('Mint');
    await page.locator('.lockerInterior.Mint').waitFor();
    await page.getByText('Take Sketchbook',{exact:true}).waitFor();
    await page.screenshot({path:'data/screens/locker.png'});
    await page.reload();await map.waitFor();
    if((await action.textContent()).includes('Nearby'))await action.tap();
    await click('Open locker #1');await click('Take Sketchbook');
    await click('Read notes');await page.getByText(/Welcome to Eville!/).waitFor();
    await page.locator('#close').tap();
    await phone.tap();await click('Backpack');
    await page.getByText('Sketchbook',{exact:true}).waitFor();
    const selectPin=async(col)=>{
      await click('Overview');await page.waitForTimeout(180);
      const r=await page.locator('#atlas').boundingBox(),unit=(r.width-18)/81;
      await page.touchscreen.tap(r.x+r.width/2+(col-8)*unit,r.y+r.height/2-11*unit-14);
      await click('Go here');
    };
    await click('All apps');await click('Maps');await selectPin(18);
    await until(p=>p.room===13);
    await phone.tap();await click('Maps');assert.equal(await page.getByRole('button',{name:'Walk to Gymnasium'}).count(),0);
    await selectPin(-6);
    await until(p=>!p.room);await page.keyboard.press('ArrowDown');
    const interrupted=await stationary();assert.equal(interrupted.room,0);
    console.log('Maps, interrupted cross-wing travel, locker, notes and backpack passed');
    assert.deepEqual(errors, []);
    console.log(
      "Hold, drag, release, cancel, fixed Phone, contextual actions and wave passed",
    );
  } finally {
    child.kill();
    await browser.close();
  }
})();
