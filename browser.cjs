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
    await page.locator("[data-k=ArrowLeft]").tap();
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
