const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  require("node:fs").mkdirSync("data/screens", { recursive: true });
  const b = await chromium.launch({ channel: "chrome" });
  const srv = require("child_process").spawn(process.execPath, ["server.mjs"], {
    env: {
      ...process.env,
      PORT: "4287",
      SCHOOL_INVITE: "test-only",
      SCHOOL_DB: ":memory:",
    },
  });
  srv.stderr.pipe(process.stderr);
  try {
    await Promise.race([
      require("node:events").once(srv.stdout, "data"),
      require("node:events")
        .once(srv, "exit")
        .then(() => {
          throw Error("server exited");
        }),
    ]);
    const ctx = await b.newContext({
      hasTouch: true,
      viewport: { width: 1200, height: 850 },
    });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: false });
    page.setDefaultTimeout(3000);
    page.on("pageerror", console.error);
    const click = (text) =>
      page.getByText(text, { exact: true }).first().click();
    const shot = (name) =>
      page.screenshot({ path: "data/screens/" + name + ".png" });
    await page.goto("http://localhost:4287");
    await page.fill("#invite", "test-only");
    await page.fill("#name", "Clover");
    await page.check("#adult");
    await click("Enter school");
    await page.waitForSelector("#play:visible");
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.waitForTimeout(250);
    const manifest = await cdp.send("Page.getAppManifest");
    assert.deepEqual(manifest.errors, []);
    assert.ok(manifest.data.includes("Mega School"));
    await shot("hall");
    await click("Talk");
    await page.waitForSelector("dialog[open]");
    await click("Help Pico");
    await page.getByText("Saved in your private notebook.").waitFor();
    await page.locator("#close").click();
    await page.waitForTimeout(300);
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(300);
    await page.reload();
    await page.waitForSelector("#play:visible");
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await shot("phone");
    const tap = async (x, y) => {
      const [left, top] = await page.locator("#map").evaluate((m, [x,y]) => {
        const box = m.getBoundingClientRect();
        return [box.left + m.clientLeft + x * m.clientWidth / m.width,
          box.top + m.clientTop + y * m.clientHeight / m.height];
      }, [x,y]);
      await page.touchscreen.tap(left, top);
    };
    const state = () => page.evaluate(async () => (await fetch("/play", {
      method:"POST", headers:{"Content-Type":"application/json"}, body:"{}"
    })).json());
    const arrive = async (room, x, y) => {
      for (let i=0; i<45; i++) {
        const {me} = await state();
        if (me.room === room && me.x === x && me.y === y) return;
        await page.waitForTimeout(120);
      }
      const {me} = await state();
      assert.deepEqual([me.room,me.x,me.y], [room,x,y]);
    };
    await arrive(0,9,6);
    await tap(36, 204);
    await arrive(0,1,8);
    assert.equal(await page.locator("#pad").count(), 0);
    const kit = (await state()).students.find(q => q.name === "Kit");
    await tap(kit.x * 24 + 12, kit.y * 24 + 10);
    await page.getByRole("heading", {name:"Kit • NPC"}).waitFor({timeout:5000});
    await page.locator("#close").click();
    await tap(60, 42);
    await arrive(1,8,8);
    await tap(204, 35);
    await page.getByText("Bell schedule", {exact:true}).waitFor();
    await page.locator("#close").click();
    await tap(84, 228);
    await arrive(1,3,9);
    await tap(84, 156);
    await arrive(1,3,6);
    await tap(84, 132);
    await page.waitForTimeout(350);
    await arrive(1,3,6);
    await tap(204, 232);
    await arrive(0,2,3);
    await tap(396, 228);
    await tap(204, 156);
    await arrive(0,8,6);
    await tap(396, 228);
    await page.waitForTimeout(300);
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(350);
    const stopped = (await state()).me;
    await page.waitForTimeout(400);
    await arrive(0,stopped.x,stopped.y);
    assert.ok(stopped.x < 16);
    await tap(204,156);
    await arrive(0,8,6);
    console.log("Touch routes, classmate, board, exits, retarget and keyboard cancel passed");
    await click("Clubs");
    await click("Join Lantern Club");
    await click("Paint a tile");
    await click("Election");
    await click("3. Brook 1");
    await click("1. Sky 1");
    await click("Submit ranking");
    await page.getByText("Ballot received", { exact: false }).waitFor();
    const electionDeadline = Date.now() + 60000;
    await shot("vote");
    await page.locator("#close").click();
    await page.waitForTimeout(200);
    for (const key of [
      ...Array(6).fill("ArrowLeft"),
      ...Array(4).fill("ArrowUp"),
    ]) {
      await page.keyboard.press(key);
      await page.waitForTimeout(160);
    }
    await page.waitForSelector("text=Art studio");
    await shot("art");
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(180);
    await page.keyboard.press("ArrowUp");
    await page.waitForTimeout(180);
    await click("Start AI");
    await page.check("#walk");
    await page.fill("#values", "Kindness");
    await page.check("#help");
    await page.check("#chat");
    await click("Save & start AI");
    await page.waitForSelector("text=Go live");
    const context = page.context();
    await page.close();
    await new Promise((r) => setTimeout(r, 32000));
    const away = await context.newPage();
    await away.goto("http://localhost:4287");
    await away.waitForSelector("text=While away");
    await away.screenshot({ path: "data/screens/report.png" });
    assert.match(await away.innerText("#content"), /mixed mural paint/);
    await away.locator("#close").click();
    await away.getByText("Go live", { exact: true }).click();
    await away.waitForSelector('dialog[open] h2:text("Notebook")');
    await away.locator("#close").click();
    await away.getByText("Clubs", { exact: true }).click();
    await away.getByPlaceholder("New club name").fill("Kite Crew");
    await away.getByText("Create & join").click();
    await away.waitForSelector("text=Kite Crew");
    await away.waitForTimeout(Math.max(0, electionDeadline - Date.now()));
    await away.getByText("Election", { exact: true }).click();
    await away.getByText("Refresh results", { exact: true }).click();
    const winner = away.getByRole("heading", { name: /^Elected:/ });
    assert.equal(await winner.innerText(), "Elected: Brook 1");
    console.log("passed");
  } finally {
    srv.kill();
    await b.close();
  }
})();
