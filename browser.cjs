const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  require("node:fs").mkdirSync("data/screens", { recursive: true });
  const b = await chromium.launch({ channel: "chrome" });
  const revision = "0123456789abcdef".repeat(2) + "01234567";
  const srv = require("child_process").spawn(process.execPath, ["server.mjs"], {
    env: {
      ...process.env,
      RAILWAY_GIT_COMMIT_SHA: revision,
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
    await page.waitForSelector("#start:visible");
    assert.equal(
      await page.getAttribute("#invite", "placeholder"),
      "Invitation code",
    );
    const help = page.getByRole("button", { name: "Invitation code help" });
    const office = page.getByRole("dialog", { name: /School Office/i });
    const footer = page.locator("footer");
    assert.equal(await footer.innerText(), `Adult playtest · AGPL source · Version: ${revision.slice(0, 7)}`);
    assert.equal(await footer.locator("a").getAttribute("href"),
      `https://github.com/GuyWhoKnowsTheGuy/MegaSchool/tree/${revision}`);
    assert.equal(await footer.locator("a").innerText(), "AGPL source");
    await shot("login");
    await page.setViewportSize({ width: 360, height: 540 });
    for (const y of [0, 2000]) {
      await page.evaluate(y => window.scrollTo(0, y), y);
      assert.equal(await footer.evaluate(e => e.getBoundingClientRect().bottom), 540);
    }
    assert.ok(await page.evaluate(() => document.querySelector("#start").getBoundingClientRect().bottom <=
      document.querySelector("footer").getBoundingClientRect().top));
    await page.setViewportSize({ width: 1200, height: 850 });
    await help.press("Enter");
    assert.match(await office.innerText(), /person who invited you/);
    assert.match(await office.innerText(), /adult test invite:/);
    await page.keyboard.press("Escape");
    assert.ok(await help.evaluate((e) => e === document.activeElement));
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.fill("#name", "Clover");
    await help.tap();
    await shot("office-help");
    await office.getByRole("button", { name: "Got it!" }).tap();
    assert.equal(await page.inputValue("#name"), "Clover");
    assert.ok(!(await office.isVisible()));
    const adult = page.getByRole("checkbox", {
      name: "I confirm that I am at least 18 years old and have been invited to participate in this playtest.",
      exact: true,
    });
    assert.equal(await adult.isChecked(), false);
    await shot("eligibility");
    await page.getByRole("button", { name: "Eligibility help" }).tap();
    assert.match(await office.innerText(), /sixth grader/);
    assert.match(await office.innerText(), /privately/i);
    await shot("eligibility-help");
    await office.getByRole("button", { name: "Got it!" }).tap();
    await page.fill("#invite", "test-only");
    await click("Enter school");
    const warning = page.getByText(
      "You must confirm your eligibility before entering Mega School.",
    );
    await warning.waitFor();
    assert.ok(await adult.evaluate((e) => document.activeElement === e));
    await adult.check();
    assert.ok(!(await warning.isVisible()));
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: false });
    await page.setViewportSize({ width: 1200, height: 850 });
    await page.fill("#invite", "test-only");
    await page.fill("#name", "Clover");
    await page.check("#adult");
    await click("Enter school");
    await page.waitForSelector("#play:visible");
    const intro = page.getByRole("dialog", { name: "Commonwealth" });
    await intro.waitFor();
    await click("Pause");
    await intro.locator(".speech:visible").waitFor();
    assert.ok(await footer.isHidden());
    await shot("pilot-office");
    const panels = [];
    await page.keyboard.press("Escape");
    assert.ok(await intro.isVisible());
    await click("Mute");
    await click("Sound");
    for (let i = 0; i < 65 && !await intro.getByText("One week later....", { exact: true }).count(); i++) {
      if (await intro.getByText(/TECH-nically/).count()) await shot("pilot-quad");
      const panel = intro.locator("img:visible");
      if (await panel.count()) {
        await panel.evaluate(img => img.decode());
        assert.equal(await intro.locator(".speech:visible").count(), 0);
        if (panels.length === 17) {
          assert.equal(await intro.locator(".subtitles").innerText(), ".......");
          await shot("pilot-silence");
        }
        if (panels.length === 19) await shot("pilot-ashley");
        panels.push(await panel.getAttribute("alt"));
        if (panels.length === 1) {
          assert.match(panels[0], /Johnson/);
          await shot("pilot-johnson");
        }
      }
      if (await intro.getByText(/Miss Ashley/).count()) {
        assert.equal(panels.length, 1);
        assert.ok(await intro.locator("canvas").isVisible());
        await page.setViewportSize({width:390, height:844});
        await shot("pilot-walk");
      }
      await click("Next");
    }
    assert.equal(panels.length, 20);
    assert.match(panels.at(-1), /Ashley/);
    await shot("pilot-week");
    await intro.getByText("One week later....", { exact: true }).waitFor();
    await click("Play");
    await page.setViewportSize({width:1200, height:850});
    const notice = page.getByRole("dialog", { name: /Eville Middle School/i });
    await notice.waitFor();
    assert.match(await notice.innerText(), /-\$200\.00/);
    assert.match(await notice.innerText(), /30 days/);
    assert.match(await notice.innerText(), /find a way to pay/);
    assert.equal(await notice.getByRole("button").count(), 1);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(1700);
    assert.ok(await notice.isVisible());
    await shot("registration");
    await page.reload();
    await notice.waitFor();
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await shot("registration-phone");
    await notice.getByRole("button", { name: "OK" }).tap();
    await notice.waitFor({ state: "hidden" });
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: false });
    await page.setViewportSize({ width: 1200, height: 850 });
    await page.reload();
    await page.waitForSelector("#play:visible");
    assert.ok(!(await notice.isVisible()));
    assert.match(await page.innerText("#account"), /-\$200\.00.*Day 31/s);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.waitForTimeout(250);
    const manifest = await cdp.send("Page.getAppManifest");
    assert.deepEqual(manifest.errors, []);
    assert.ok(manifest.data.includes("Mega School"));
    const header = (name) => page.locator("#who").getByRole("button", { name, exact: true });
    await header("Clover").click();
    await click("Change Username");
    await page.getByLabel("New username").fill("Clover2");
    await click("Save Username");
    await header("Clover2").waitFor();
    await header("6th").press("Enter");
    assert.match(await page.innerText("#content"), /sixth grade/i);
    await page.keyboard.press("Escape");
    await shot("hall");
    await click("Talk");
    await page.locator("#play .speech:visible").waitFor();
    assert.equal(await page.locator("dialog[open]").count(), 0);
    await page.waitForSelector("#answers button:not([disabled])");
    await shot("pico-dialogue");
    await click("Help Pico");
    await page.getByText("Saved in your private notebook.").waitFor();
    await click("Goodbye");
    await click("Notebook");
    await shot("story");
    await click("Watch again");
    await intro.waitFor();
    await page.waitForTimeout(1800);
    await click("Skip intro");
    await page.getByRole("heading", {name:"Story"}).waitFor();
    assert.match(await page.innerText("#account"), /-\$200\.00/);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(300);
    await page.reload();
    await page.waitForSelector("#play:visible");
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await header("Clover2").waitFor();
    await shot("phone");
    await header("Live").tap();
    await page.getByText("Configure Auto").waitFor();
    await shot("live");
    await page.locator("#close").tap();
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
    await page.locator("#play .speech").tap();
    await shot("kit-dialogue");
    await page.keyboard.press("Escape");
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
    await header("Live").click();
    await click("Configure Auto");
    await page.check("#walk");
    await page.fill("#values", "Kindness");
    await page.check("#help");
    await page.check("#chat");
    await click("Save & start Auto");
    await header("Auto").click();
    await click("Edit Instructions");
    assert.ok(await page.isChecked("#walk"));
    await page.locator("#close").click();
    const context = page.context();
    await page.close();
    await new Promise((r) => setTimeout(r, 32000));
    const away = await context.newPage();
    await away.goto("http://localhost:4287");
    await away.waitForSelector("text=While away");
    await away.screenshot({ path: "data/screens/report.png" });
    assert.match(await away.innerText("#content"), /mixed mural paint/);
    await away.locator("#close").click();
    await away.locator("#who").getByText("Auto", { exact: true }).click();
    await away.locator("dialog").getByText("Go Live", { exact: true }).click();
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
    const isolated = await b.newContext();
    try {
      const guest = await isolated.newPage();
      guest.setDefaultTimeout(3000);
      await guest.goto("http://localhost:4287");
      await guest.fill("#invite", "test-only");
      await guest.fill("#name", "Maple");
      await guest.check("#adult");
      await guest.getByRole("button", { name: "Enter school" }).click();
      await guest.getByRole("button", { name: "Skip intro" }).click();
      const receipt = guest.getByRole("dialog", { name: /Eville Middle School/i });
      await receipt.waitFor();
      await isolated.clearCookies();
      await receipt.getByRole("button", { name: "OK" }).click();
      await guest.waitForSelector("#start:visible");
      assert.equal(await receipt.isVisible(), false);
      await guest.fill("#name", "Fern");
      await guest.getByRole("button", { name: "Invitation code help" }).click();
      const info = guest.getByRole("dialog", { name: /School Office/i });
      await info.waitFor();
      assert.ok(await info.locator("#close").isVisible());
      await guest.keyboard.press("Escape");
      await info.waitFor({ state: "hidden" });
    } finally {
      await isolated.close();
    }
    console.log("passed");
  } finally {
    srv.kill();
    await b.close();
  }
})();