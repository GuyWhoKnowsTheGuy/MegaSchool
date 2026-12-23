// Local adult playtest, no persistent world.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const srv = spawn(process.execPath, ["server.mjs"], {
    env: {
      ...process.env,
      PORT: "4293",
      SCHOOL_PUBLIC_HOST: "",
      SCHOOL_PREVIEW: "1",
      SCHOOL_DB: ":memory:",
      SCHOOL_INVITE: "test-only",
    },
  });
  try {
    await Promise.race([
      require("node:events").once(srv.stdout, "data"),
      require("node:events")
        .once(srv, "exit")
        .then(() => {
          throw Error("server exited");
        }),
    ]);
    const origin = "http://127.0.0.1:4293";
    for (const width of [390, 1200]) {
      const page = await browser.newPage({
        viewport: { width, height: 820 },
        hasTouch: true,
      });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e));
      page.setDefaultTimeout(3500);
      const post = async (data) =>
        assert.ok(
          (
            await page.request.post(origin + "/play", {
              headers: { origin },
              data,
            })
          ).ok(),
        );
      await post({
        op: "enroll",
        adult: true,
        eligibilityVersion: 1,
        name: "Fern" + width,
        look: 1,
        invite: "test-only",
      });
      assert.equal((await page.context().cookies())[0].name, "mega_preview");
      await post({ op: "ackRegistration" });
      await page.goto(origin);
      const click = (text) =>
        page.getByText(text, { exact: true }).first().tap();
      const shot = (name) =>
        page.screenshot({ path: `data/screens/${name}-${width}.png` });
      await click('Phone');
      await shot('phone');
      await page.setViewportSize({width,height:480});
      const pane=page.locator('[data-handset=launcher] #content');
      const button=await page.getByRole('button',{name:'Money',exact:true}).boundingBox();
      const x=button.x+button.width/2,y=button.y+button.height/2;
      if(width===1200){
        await page.mouse.move(x,y);await page.mouse.down();
        await page.mouse.move(x,y-115,{steps:8});await page.mouse.up();
      }else{
        const session=await page.context().newCDPSession(page);
        const touch=(type,dy)=>session.send('Input.dispatchTouchEvent',{
          type,touchPoints:dy===undefined?[]:[{x,y:y-dy}]});
        await touch('touchStart',0);await touch('touchMove',50);
        await touch('touchMove',115);await touch('touchEnd');
      }
      await page.waitForTimeout(250);
      assert.ok(await pane.evaluate(el=>el.scrollTop>30),`drag launcher at ${width}`);
      assert.equal(await pane.evaluate(el=>getComputedStyle(el).scrollbarWidth),'none');
      await page.setViewportSize({width,height:820});
      await pane.evaluate(el=>el.scrollTop=0);
      await click('Schedule');
      await click('All apps');
      await click('Money');
      await shot('home');
      assert.equal(await page.locator('dialog').evaluate(d=>getComputedStyle(d).backgroundColor),'rgb(248, 245, 233)');
      await click('Fund');await shot('fund');
      await click('About');await click('Who controls the money?');
      await page.getByText('Management Trust',{exact:true}).waitFor();
      await click('Home');
      await click("Enroll for dividends");
      await page.getByText('Manage dividends').waitFor();
      await shot("coop");
      await click('Business');await click('Pitch a venture');
      await click('Team shirts');await click('Athletes');
      await page.locator("#content input").fill("12");
      await click("Present to panel");
      await click('Open my stall');
      await click('Post a shift');
      await click('Confirm shift');
      await page.getByText('Shift posted',{exact:true}).waitFor();
      await click("Sell five units");
      await page.getByText(/Sold out/).waitFor();
      await shot("venture");
      await click("Review offer");
      await click("Sell 10% for 25 FED");
      await page.getByText(/You own 90%/).waitFor();
      await page.reload();
      await click("Phone");
      await page.getByText("Clubs", { exact: true }).first().tap();
      await click("The Side Hustlers");
      await click("Meet General Co-op");await click("Business");
      await page.getByText(/You own 90%/).waitFor();
      await click('Student market');await page.getByText(/Team shirts · stall/).first().waitFor();
      // Deterministic browser fixture for a historical series, independent of the live market.
      const samples=[[1700000000000,4000],[1700003600000,3900],[1700007200000,4100]];
      let quote={points:samples,stale:width===1200};
      await page.route('**/silver.json',route=>route.fulfill({json:quote}));
      if(width===390)await page.clock.install();
      await click('Fund');
      const available=page.locator('.bankRow').filter({hasText:'Available cash'});
      const before=await available.innerText();await click('Silver');
      await click('troy oz');
      await page.getByText('A troy ounce is approximately 31.1 grams (slightly more than an ordinary ounce) and is the traditional unit of weight for precious metals such as silver, gold and platinum.').waitFor();
      await click('troy oz');
      await page.getByText('205,000 FED',{exact:true}).waitFor();
      await page.getByRole('slider').press('ArrowLeft');
      await page.getByText(/ · 39 FED$/).waitFor();
      await click('Try a purchase');
      if(width===1200)await page.getByText('A current quote is needed.').waitFor();
      else {
        await page.getByText(/Cost: 41 FED · Extra daily income: 0.02 FED/).waitFor();
        await page.getByLabel('Practice lease').selectOption('6');
        await page.getByText(/: 3.60 FED · Yield/).waitFor();
        await page.getByLabel('Practice lease').selectOption('12');
        await page.getByText(/: 7.20 FED · Yield/).waitFor();
        const status=page.locator('.silver > small').first();
        const stamp=(await status.innerText()).replace('Updated · ','');
        const spot=page.locator('.silver .bankRow').filter({hasText:'Spot per troy oz'}).locator('b');
        quote={points:[],stale:true};
        await page.clock.fastForward(60000);
        await page.getByText('A current quote is needed.').waitFor();
        assert.equal(await status.innerText(),'Last verified · delayed · '+stamp);
        assert.equal(await spot.innerText(),'41 FED');
        await page.getByText('205,000 FED',{exact:true}).waitFor();
        assert.ok(await page.locator('.silver canvas').isVisible());
        await page.getByRole('slider').press('Home');
        await page.getByText(/ · 40 FED$/).waitFor();
        quote={points:[...samples,[1700010800000,4200]],stale:false};
        await page.clock.fastForward(60000);
        await page.getByText(/Cost: 42 FED · Extra daily income/).waitFor();
        assert.match(await status.innerText(),/^Updated · /);
        assert.equal(await spot.innerText(),'42 FED');
        await page.getByText(/ · 42 FED$/).waitFor();
        await click('Fund');
        quote={points:[],stale:true};
        await click('Silver');
        await page.getByText('Awaiting the first verified price.').waitFor();
        assert.equal(await spot.innerText(),'—');
        assert.ok(await page.locator('.silver canvas').isHidden());
        assert.ok(await page.locator('.silver input[type=range]').isHidden());
      }
      await click('Fund');assert.equal(await available.innerText(),before);
      await click('Vote on payouts');await click('25% to dividends');
      await page.getByText('Your vote: 25%').waitFor();
      await click("All apps");
      await click("Clubs");
      await shot("clubs");
      assert.equal(await page.getByText("Election", {exact:true}).count(),0);
      await click("STEAM Punks");
      await click("Election");
      await click("How voting works");
      for (let i = 20; i <= 24; i++) {
        await page.waitForSelector(`.reel img[src="/rcv/${i}.png"]`);
        if (i === 20 || i === 24) await shot("slide" + i);
        assert(
          await page
            .locator("dialog")
            .evaluate((d) => d.scrollWidth <= d.clientWidth),
        );
        if (i === 23) {
          await click("Play");
          await page.waitForSelector('.reel img[src="/rcv/24.png"]', {timeout: 10000});
          await page.waitForTimeout(7400);
          assert.ok(await page.locator('.reel img[src="/rcv/24.png"]').isVisible());
          await click("Replay");
          await page.waitForSelector('.reel img[src="/rcv/20.png"]');
          for (let n = 21; n <= 24; n++) {
            await click("Next");
            await page.waitForSelector(`.reel img[src="/rcv/${n}.png"]`);
          }
        } else await click("Next");
      }
      await page.getByText("Run for president").waitFor({ state: "detached" });
      await page.getByText("How voting works", { exact: true }).waitFor();
      // Mark each poll in the clock so we wait for render, not just delivery.
      const a = { id: 101, name: "Ada" }, b = { id: 102, name: "Bea" };
      let revision = 0;
      await page.evaluate(() => {
        const fetch = window.fetch;
        window.votes = 0;
        window.fetch = async (url, options) => {
          if (url !== "/play") return fetch(url, options);
          if (JSON.parse(options.body).op === "vote") window.votes++;
          const response = await fetch(url, options);
          if (!window.ballot || !response.ok) return response;
          const state = await response.json();
          state.clubs[0].joined = true;
          state.clubs[0].race = window.ballot.race;
          state.time = window.ballot.marker;
          return Response.json(state);
        };
      });
      async function poll(year, candidates) {
        const marker = `poll-${++revision}`;
        const race = { year, candidates, winner: null, voted: false, close: null };
        await page.evaluate(data => { window.ballot = data; }, { race, marker });
        await page.waitForFunction(m => document.querySelector("#clock").textContent.includes(m), marker);
      }
      await poll(1, [a, b]);
      await click("All clubs");
      assert.equal(await page.getByText("Election", {exact:true}).count(),0);
      await click("STEAM Punks");
      await click("Election");
      await click("2. Bea");
      await click("How voting works");
      await poll(1, [a, b]);
      await click("Skip");
      await page.getByText("Bea", { exact: true }).waitFor();
      const submit = page.getByText("Submit ranking", { exact: true });
      assert.ok(await submit.isVisible());
      for (const [year, candidates] of [[1, [b, a]], [2, [b, a]], [2, [b]]]) {
        await click("How voting works");
        await poll(year, candidates);
        await click("Skip");
        assert.equal(await submit.count(), 0, "changed election must clear ranking");
        await page.getByText("Choose your first preference").waitFor();
        await click(candidates.length === 2 ? "2. Ada" : "1. Bea");
      }
      await poll(3, [b]);
      await click("Submit ranking");
      await page.getByText("Choose your first preference").waitFor();
      assert.equal(await page.evaluate(() => window.votes), 0);
      assert.deepEqual(errors, []);
      await page.close();
      console.log(width, "passed");
    }
  } finally {
    srv.kill();
    await browser.close();
  }
})();
