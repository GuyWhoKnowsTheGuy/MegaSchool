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
    // A disposable page keeps the filter-less prototype and cached layers isolated.
    const fallback = await browser.newPage();
    try {
      await fallback.goto(origin + '/art.js');
      const state = await (await page.request.post(origin + '/play', { headers: { origin }, data: {} })).json();
      const frames = await fallback.evaluate(async state => {
        const { paint } = await import('/art.js');
        const proto = CanvasRenderingContext2D.prototype;
        delete proto.filter;
        const draw = proto.drawImage;
        let taps;
        proto.drawImage = function(image, ...args) {
          if (args.length === 2 && args[0] !== 0) taps[Math.abs(args[0])]++;
          return draw.call(this, image, ...args);
        };
        const canvas = document.createElement('canvas');
        canvas.width = 408;
        const eyeX = state.me.x * 24 + 12, eyeY = state.me.y * 24 + 12;
        return [0, 16].map(now => {
          taps = { 1.5: 0, 3: 0 };
          paint(canvas, state, now, null, null, { left: eyeX - 204, top: eyeY - 156, zoom: 1, eyeX, eyeY });
          return taps;
        });
      }, state);
      assert.deepEqual(frames, [{ 1.5: 6, 3: 6 }, { 1.5: 6, 3: 6 }], 'both layers retain offset taps across frames');
    } finally {
      await fallback.close();
    }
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
    // Inspect the unfiltered source before the distance shader blends the trim.
    const checkLockers=async()=>{
      const bases=await page.evaluate(async()=>{
        const {paint}=await import('/art.js');
        const state=await (await fetch('/play',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).json();
        const {x,y}=state.me,eyeX=x*24+12,eyeY=y*24+12;
        const canvas=document.createElement('canvas');canvas.width=408;
        const draw=CanvasRenderingContext2D.prototype.drawImage;
        let bytes;
        CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
          if(image.width===672&&!bytes)bytes=image.getContext('2d').getImageData(132,180,408,312).data;
          return draw.call(this,image,...args);
        };
        try{paint(canvas,state,0,null,null,{left:eyeX-204,top:eyeY-156,zoom:1,eyeX,eyeY})}
        finally{CanvasRenderingContext2D.prototype.drawImage=draw}
        const gold=i=>bytes[i]===255&&bytes[i+1]===202&&bytes[i+2]===82;
        const found=[];
        for(let y=52;y<312;y++)for(let x=0;x<408;x+=24){
          const i=(y*408+x)*4,j=i-48*408*4+16;
          if(gold(i)&&gold(i-408*4)&&gold(i+23*4)&&bytes[j]===144&&bytes[j+1]===222&&bytes[j+2]===235)found.push(y);
        }
        return found;
      });
      assert.ok(bases.some(y=>y<150)&&bases.some(y=>y>200),`Full banks ${bases}`);
    };
    await checkLockers();
    await page.keyboard.down('ArrowDown');await until(p=>p.y>=18);await page.keyboard.up('ArrowDown');
    const mid=await stationary();assert.equal(mid.x,8);
    await page.getByText('◆ Center Hall').waitFor();
    await page.screenshot({path:'data/screens/center-hall.png'});
    await tap(204,260);await until(p=>p.y>=mid.y+3);await stationary();
    await page.keyboard.down('ArrowDown');await until(p=>p.y>=23);await page.keyboard.up('ArrowDown');
    const south=await stationary();await page.getByText('◆ South Hall').waitFor();
    await page.screenshot({path:'data/screens/south-hall.png'});
    await tap(348,156+(21-south.y)*24);await until(p=>p.room===4);
    const click=label=>page.getByRole('button',{name:label,exact:true}).tap();
    await phone.tap();await click('Maps');
    const atlas=page.locator('#atlas');await atlas.waitFor();
    assert.equal(await page.getByRole('button',{name:'Walk to Gymnasium',exact:true}).count(),0);
    assert.deepEqual(await page.getByRole('button',{name:/^Walk to /}).allTextContents(),['Walk to my locker']);
    await click('Overview');await click('Find me');await click('Zoom in');await click('Zoom out');
    await page.waitForTimeout(200);
    await page.screenshot({path:'data/screens/pocket-map.png'});
    const box=await atlas.boundingBox();
    const beforePan=await atlas.evaluate(c=>c.getContext('2d').getImageData(90,80,1,1).data[0]);
    const pan=(type,dx)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:dx==null?[]:[{x:box.x+120+dx,y:box.y+80}]});
    await pan('touchStart',0);
    for(let x=20;x<=100;x+=20){await pan('touchMove',x);await page.waitForTimeout(50)}
    await pan('touchEnd');await page.waitForTimeout(250);
    assert.notEqual(await atlas.evaluate(c=>c.getContext('2d').getImageData(90,80,1,1).data[0]),beforePan);
    await click('Overview');await page.waitForTimeout(250);
    const bounds=await atlas.boundingBox(),unit=(bounds.width-18)/81;
    await page.touchscreen.tap(bounds.x+bounds.width/2-4*unit,bounds.y+bounds.height/2-11*unit-14);
    await click('Go here');await until(p=>!p.room&&p.y===3&&p.x===p.locker.x);
    await stationary();await page.screenshot({path:'data/screens/main-lockers.png'});
    const pinch=async(type,d)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:d?[await point(204-d,156),await point(204+d,156)]:[]});
    await pinch('touchStart',32);await pinch('touchMove',180);await pinch('touchEnd');
    await page.waitForTimeout(200);
    assert.equal(await map.getAttribute('data-zoom'),'5.00');
    const tag=await map.evaluate(m=>{
      const pixels=m.getContext('2d').getImageData(114,0,180,85).data,rows=[];
      for(let i=0;i<pixels.length;i+=4)
        if(pixels[i]===255&&pixels[i+1]===202&&pixels[i+2]===82)rows.push(Math.floor(i/720));
      return {top:Math.min(...rows),bottom:Math.max(...rows),count:rows.length};
    });
    assert.ok(tag.count>1000&&tag.top>5&&tag.bottom<79,`Inset locker tag ${JSON.stringify(tag)}`);
    await tap(204,3);await page.waitForTimeout(150);
    assert.equal(await page.locator('dialog[open]').count(),0,'no invisible locker above tag');
    await tap(204,(tag.top+tag.bottom)/2);await page.locator('.lockerInterior').waitFor();
    await page.locator('#close').tap();
    await page.reload();await map.waitFor();await click('Map');
    await click('Zoom in');await click('Zoom in');await page.waitForTimeout(180);
    await page.screenshot({path:'data/screens/remembered-hall.png'});
    assert.deepEqual(await page.locator('.mapActions button:visible').allTextContents(),['Open my locker']);
    const chooseLab=async()=>{
      await click('Overview');await page.waitForTimeout(220);
      const r=await atlas.boundingBox(),unit=(r.width-18)/81;
      await page.touchscreen.tap(r.x+r.width/2+6*unit,r.y+r.height/2+8*unit-14);
      await click('Go here');
    };
    await chooseLab();await until(p=>p.y>10);await page.keyboard.press('ArrowLeft');
    const stopped=await stationary();assert.equal(stopped.room,0);
    await phone.tap();await click('Maps');await chooseLab();
    await until(p=>p.room===4);assert.equal((await post(page)).entryY,22);
    await click('Map');await click('Zoom in');await click('Zoom in');await page.waitForTimeout(250);
    const area=await atlas.boundingBox();
    const tile=(dx,dy)=>page.touchscreen.tap(area.x+area.width/2+dx*15*16/9,area.y+area.height/2+dy*15*16/9);
    await tile(4,5);await page.waitForTimeout(200);assert.ok(await page.getByText('Go here',{exact:true}).isHidden());
    await tile(-6,0);await page.getByText('Go here',{exact:true}).waitFor();
    assert.equal((await post(page)).room,4);
    await click('Go here');await until(p=>!p.room&&p.x===8&&p.y===22);
    await page.setViewportSize({width:1280,height:820});
    await phone.tap();await click('Maps');await click('Overview');
    await page.waitForTimeout(180);
    await page.screenshot({path:'data/screens/map-desktop.png'});
    // Walk to the athletics wing and verify the room is not a windowed classroom.
    await click('All apps');await page.locator('#close').tap();
    await page.keyboard.down('ArrowUp');await until(p=>p.y<=6);await page.keyboard.up('ArrowUp');
    await page.keyboard.down('ArrowLeft');await until(p=>p.x<=-8);await until(p=>p.x<=-26);await page.keyboard.up('ArrowLeft');
    const west=await stationary();await tap(204+(-26-west.x)*24,156+(1-west.y)*24);
    await until(p=>p.room===6);await page.getByText('◆ Athletic locker room').waitFor();
    await stationary();await page.screenshot({path:'data/screens/athletic.png'});
    assert.equal(await map.evaluate(m=>{
      const px=m.getContext('2d').getImageData(0,0,408,72).data;
      for(let i=0;i<px.length;i+=4)if(px[i]===131&&px[i+1]===216&&px[i+2]===239)return true;
      return false;
    }),false);
    assert.deepEqual(errors,[]);
    console.log('South entrance, exploration, saved map, interruption and return passed');
  } finally {
    child.kill();
    await browser.close();
  }
})();
