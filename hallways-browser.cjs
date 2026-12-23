// AGPL-3.0-only
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const origin = "http://127.0.0.1:24397";
  const child = spawn(process.execPath, ["server.mjs"], {
    env: {
      ...process.env,
      PORT: "24397",
      SCHOOL_DB: ":memory:",
      SCHOOL_PUBLIC_HOST: "",
      SCHOOL_INVITE: "test-only",
    },
  });
  child.stderr.pipe(process.stderr);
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
      for (let i = 0; i < 140; i++) {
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
    await page.getByText('◆ Cross Hall', {exact:true}).waitFor();
    await page.screenshot({path:'data/screens/crossroads.png'});
    const checkLockers=async()=>{
      const banks=await map.evaluate(canvas=>{
        const ctx=canvas.getContext('2d');
        // Both walls, away from the center opening, need locker-blue doors.
        return [0,canvas.height-72].map(y=>{
          const pixels=ctx.getImageData(0,y,canvas.width,72).data;
          let count=0;
          for(let i=0;i<pixels.length;i+=4)if(pixels[i+2]>pixels[i]+75)count++;
          return count;
        });
      });
      assert.ok(banks.every(count=>count>500),JSON.stringify(banks));
      // A complete horizontal locker has a 24-pixel base, 54-pixel body
      // and two gold trim rows. Check every visible bank, not just its color.
      const panels=await map.evaluate(canvas=>{
        const {width:w,height:h}=canvas,ctx=canvas.getContext('2d');
        const bytes=ctx.getImageData(0,0,w,h).data;
        const gold=(x,y)=>{const i=(y*w+x)*4;return bytes[i]===255&&bytes[i+1]===202&&bytes[i+2]===82};
        const found=[];
        for(let y=1;y<h;y++)for(let x=0;x<w;x+=24){
          if(!gold(x,y)||!gold(x,y-1))continue;
          const i=((y-48)*w+x+4)*4;
          if(bytes[i]===144&&bytes[i+1]===222&&bytes[i+2]===235&&gold(x+23,y))found.push(y);
        }
        return found;
      });
      assert.ok(panels.some(y=>y<120)&&panels.some(y=>y>200),`Full locker bases: ${panels}`);
    };
    await checkLockers();
    await page.keyboard.down('ArrowDown');await until(p=>p.y>=18);await page.keyboard.up('ArrowDown');
    const mid=await stationary();assert.equal(mid.x,8);
    await page.getByText('◆ Center Hall').waitFor();
    await page.screenshot({path:'data/screens/center-hall.png'});
    await tap(204,260);await until(p=>p.y>=mid.y+3);await stationary();
    await page.keyboard.down('ArrowDown');await until(p=>p.y>=23);await page.keyboard.up('ArrowDown');
    await stationary();await page.getByText('◆ South Hall').waitFor();
    await page.screenshot({path:'data/screens/south-hall.png'});
    await checkLockers();await tap(348,94);await until(p=>p.room===4);
    const click=label=>page.getByRole('button',{name:label,exact:true}).tap();
    await phone.tap();await click('Maps');
    const atlas=page.locator('#atlas');await atlas.waitFor();
    assert.equal(await page.getByText('Gymnasium',{exact:true}).count(),0);
    await click('Overview');await click('Find me');await click('Zoom in');await click('Zoom out');
    await page.waitForTimeout(200);
    await page.screenshot({path:'data/screens/pocket-map.png'});
    const box=await atlas.boundingBox();
    const beforePan=await atlas.evaluate(c=>c.getContext('2d').getImageData(90,80,1,1).data[0]);
    const pan=(type,dx)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:dx==null?[]:[{x:box.x+120+dx,y:box.y+80}]});
    await pan('touchStart',0);await pan('touchMove',100);await pan('touchEnd');await page.waitForTimeout(150);
    assert.notEqual(await atlas.evaluate(c=>c.getContext('2d').getImageData(90,80,1,1).data[0]),beforePan);
    await click('Overview');await page.waitForTimeout(150);
    const bounds=await atlas.boundingBox(),unit=(bounds.width-18)/81;
    await page.touchscreen.tap(bounds.x+bounds.width/2-4*unit,bounds.y+bounds.height/2-11*unit-14);
    await click('Walk here · Locker #1');await until(p=>!p.room&&p.y===3&&p.x===p.locker.x);
    await stationary();await checkLockers();await page.screenshot({path:'data/screens/main-lockers.png'});
    await page.reload();await map.waitFor();await phone.tap();await click('Maps');
    await click('Walk to Science lab');await until(p=>p.y>10);await page.keyboard.press('ArrowLeft');
    const stopped=await stationary();assert.equal(stopped.room,0);
    await phone.tap();await click('Maps');await click('Walk to Science lab');
    await until(p=>p.room===4);assert.equal((await post(page)).entryY,22);
    await page.setViewportSize({width:1280,height:820});
    await phone.tap();await click('Maps');await click('Overview');
    await page.waitForTimeout(180);
    await page.screenshot({path:'data/screens/map-desktop.png'});
    assert.deepEqual(errors,[]);
    console.log('South entrance, exploration, saved map, interruption and return passed');
  } finally {
    child.kill();
    await browser.close();
  }
})();