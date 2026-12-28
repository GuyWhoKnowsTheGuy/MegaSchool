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
    await page.locator("#jump").click();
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
    await page.locator("#entry").evaluate(e=>e.scrollTop=e.scrollHeight);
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
    const script = (await import("./server.mjs")).readIntro();
    // Hold a real illustration after a cut without pinning the author's wording.
    const delayedIndex = script.findIndex((shot, i) => i > 1 && shot.image && script[i-1].image &&
      shot.line !== script[i-1].line && !script.slice(0,i).some(s => s.image === shot.image));
    let release;
    const delayed = new Promise(resolve => { release = resolve; });
    if (delayedIndex >= 0) await page.route(`**/pilot/${script[delayedIndex].image}.webp`, async route => {
      await delayed;
      await route.continue();
    });
    await click("Enter school");
    await page.waitForSelector("#play:visible");
    const intro = page.getByRole("dialog", { name: "Commonwealth" });
    await intro.waitFor();
    await intro.getByRole("button", {name:"Pause", disabled:false}).waitFor();
    const back = intro.getByRole("button", {name:"Back", exact:true});
    assert.equal(await back.count(), 1);
    assert.ok(await back.isDisabled());
    const ready = intro.getByRole("button", {name:"Next", disabled:false});
    const caption = intro.locator(".subtitles div");
    if (script.length > 1) {
      await click("Next");
      await ready.waitFor();
      await intro.getByText("Play", {exact:true}).waitFor();
      assert.equal(await caption.textContent(), script[1].line);
      await click("Play");
      await back.click();
      await ready.waitFor();
    } else await click("Pause");
    await intro.getByText("Play", {exact:true}).waitFor();
    assert.ok(await back.isDisabled());
    assert.ok(await footer.isHidden());
    await shot("pilot-office");
    await page.keyboard.press("Escape");
    assert.ok(await intro.isVisible());
    await click("Mute");
    await click("Sound");
    const panel = intro.locator("img:visible");
    for (const [i, expected] of script.entries()) {
      await ready.waitFor();
      assert.equal(await caption.textContent(), expected.line);
      assert.equal(await intro.locator(".subtitles strong").textContent(), expected.speaker || "");
      assert.equal(await intro.locator(".speech:visible").count(), expected.scene && expected.line ? 1 : 0);
      assert.equal(await panel.count(), expected.image ? 1 : 0);
      if (expected.image) {
        assert.equal(await panel.getAttribute("alt"), expected.alt);
        assert.equal(await panel.getAttribute("src"), `/pilot/${expected.image}.webp`);
        assert.ok(await panel.evaluate(img => img.complete && img.naturalWidth > 0));
        if (["johnson", "silence", "ashley"].includes(expected.image)) await shot("pilot-" + expected.image);
      }
      if (expected.scene === "lawn" && expected.speaker === "Kid in the cap") await shot("pilot-quad");
      if (expected.scene === "walk" && expected.line) {
        assert.ok(await intro.locator("canvas").isVisible());
        await page.setViewportSize({width:390, height:844});
        await shot("pilot-walk");
      }
      if (i === script.length - 1) break;
      await click("Next");
      if (i + 1 === delayedIndex) {
        await page.waitForTimeout(150);
        assert.equal(await caption.textContent(), expected.line, "No early caption during delayed image");
        assert.equal(await panel.getAttribute("src"), `/pilot/${expected.image}.webp`);
        release();
      }
    }
    await shot("pilot-week");
    await click("Play");
    await page.setViewportSize({width:1200, height:850});
    const notice = page.getByRole("dialog", { name: /Eville Middle School/i });
    await notice.waitFor({timeout: script.at(-1).seconds * 1000 + 3000});
    assert.match(await notice.innerText(), /-200 FED/);
    assert.equal(await notice.locator("#notice-due").innerText(), "Due on school day 31");
    assert.match(await notice.innerText(), /find a way to pay/);
    assert.equal(await notice.getByRole("button").count(), 1);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(1700);
    assert.ok(await notice.isVisible());
    assert.match(await notice.innerText(),/FED is MegaSchool's fictional currency/);
    await shot("registration");
    await page.reload();
    await notice.waitFor();
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await shot("registration-phone");
    await notice.getByRole("button", { name: "OK" }).tap();
    await notice.waitFor({ state: "hidden" });
    assert.equal(await page.locator('dialog[open]').count(),0,'No automatic question after registration');
    const soul = page.getByRole('button',{name:'Soul',exact:true});
    await click('Phone'); await click('Notebook');
    assert.doesNotMatch(await page.innerText('#content'),/Private contributions|Refine instructions/);
    await page.locator('#close').tap();
    await page.locator('.apps').waitFor(); await soul.tap();
    assert.match(await page.innerText('#content'),/0 of 30 questions answered/);
    await shot('soul-phone');
    const another = page.locator('#another-question');
    assert.equal(await page.locator('.soul-tile').count(),3);
    const preview = await another.locator('.prompt').innerText();
    await another.tap();
    const question = page.getByRole('dialog', {name:'What would Clover do?'});
    const firstPrompt = await question.locator('.situation').innerText();
    assert.equal(firstPrompt,preview);
    assert.doesNotMatch(await question.innerText(),/Who I aspire/);
    assert.match(firstPrompt,/Clover/);
    await shot('reflection-phone');
    await question.getByRole('button',{name:'Later'}).tap();
    await question.waitFor({state:'hidden'});
    await page.reload();
    await click('Phone'); await soul.tap();
    await another.tap();
    assert.equal(await question.locator('.situation').innerText(),firstPrompt);
    await question.locator('.responses button').first().tap();
    await question.waitFor({state:'hidden'});
    assert.match(await page.innerText('#content'),/1 of 30 questions answered/);
    const situations = new Set([firstPrompt]);
    for (let i=1; i<30; i++) {
      await another.tap();
      const prompt = await question.locator('.situation').innerText();
      assert.ok(!situations.has(prompt));
      situations.add(prompt);
      assert.equal(await question.locator('.responses button').count(),4);
      assert.equal(await page.locator('.reflection-story').count(),0);
      await question.locator('.responses button').nth(i%4).tap();
      await question.waitFor({state:'hidden'});
    }
    const portrait = page.getByRole('dialog',{name:'Clover’s Soul'});
    await portrait.getByText('How Clover Shows Up to Others').waitFor();
    await portrait.waitFor();
    const narrative = await portrait.locator('.reflection-story').innerText();
    assert.match(narrative,/You chose:/);
    await shot('portrait-phone');
    await page.reload();
    await click('Phone'); await soul.tap();
    assert.equal(await another.count(),0);
    assert.equal(await portrait.locator('.reflection-story').innerText(),narrative);
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: false });
    await page.setViewportSize({ width: 1200, height: 850 });
    await page.reload();
    await page.waitForSelector("#play:visible");
    assert.ok(!(await notice.isVisible()));
    assert.match(await page.innerText("#account"), /-200 FED.*Due on school day 31/s);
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
    await click("Talk to Pico");
    await page.locator("#play .speech:visible").waitFor();
    assert.equal(await page.locator("dialog[open]").count(), 0);
    await page.waitForSelector("#answers button:not([disabled])");
    await shot("pico-dialogue");
    await click("Help Pico");
    await page.getByText("Saved in your private notebook.").waitFor();
    await click("Goodbye");
    await click("Phone"); await click("Notebook");
    await page.getByText("Private contributions", {exact:true}).waitFor();
    await shot("story");
    await page.route("**/intro.json", route => route.fulfill({json:[{line:"Revised screenplay",seconds:4}]}));
    await click("Watch again");
    await intro.waitFor();
    await intro.getByText("Revised screenplay").waitFor();
    await page.unroute("**/intro.json");
    await click("Skip intro");
    await page.getByRole("heading", {name:"Story"}).waitFor();
    assert.match(await page.innerText("#account"), /-200 FED/);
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
    await arrive(0,9,15);
    for(let i=0;i<9;i++){
      await page.keyboard.press('ArrowUp');await page.waitForTimeout(170);
    }
    await arrive(0,9,6);
    // Stay close enough to recognize Kit and use centered coordinates.
    await page.waitForTimeout(300);
    await tap(252, 156);
    await arrive(0,11,6);await page.waitForTimeout(400);
    assert.equal(await page.locator("#pad").count(), 0);
    const kit = (await state()).students.find(q => q.name === "Kit");
    await tap(204+(kit.x-11)*24,156+(kit.y-6)*24);
    await page.getByRole("heading", {name:"Kit • NPC"}).waitFor({timeout:5000});
    await page.locator("#play .speech").tap();
    await shot("kit-dialogue");
    await page.keyboard.press("Escape");
    const hallTap=async(x,y)=>{
      await page.waitForTimeout(500);
      const {me}=await state();await tap(204+(x-me.x)*24,156+(y-me.y)*24);
    };
    await hallTap(7,6);await arrive(0,7,6);
    await hallTap(2,1);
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
    await hallTap(8,6);
    await arrive(0,8,6);
    await tap(396, 228);
    await page.waitForTimeout(300);
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(350);
    const stopped = (await state()).me;
    await page.waitForTimeout(400);
    await arrive(0,stopped.x,stopped.y);
    assert.ok(stopped.x < 16);
    await hallTap(8,6);
    await arrive(0,8,6);
    console.log("Touch routes, classmate, board, exits, retarget and keyboard cancel passed");
    await click("Phone"); await click("Clubs");
    assert.equal(await page.locator(".club-tile").count(),3);
    assert.doesNotMatch(await page.innerText("#content"), /President:|Shared mosaic|Join STEAM/);
    await click("STEAM Punks");
    await click("Join STEAM Punks");
    await click("Paint a tile");
    await click("Election");
    await click("How voting works");
    await page.waitForSelector('.reel img');
    await shot('tutorial');
    await click('Next');
    await click('Play');
    await click('Skip');
    await click("3. Kit");
    await click("1. Pico");
    await click("Submit ranking");
    await page.getByText("Ballot received", { exact: false }).waitFor();
    const electionDeadline = Date.now() + 60000;
    await shot("vote");
    await page.locator("#close").click();
    await page.locator(".apps").waitFor();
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
    assert.equal(await page.locator("#personality").count(),0);
    assert.equal(await page.innerText("#dialogTitle"),"Auto instructions");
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
    await away.getByText("Phone", {exact:true}).click();
    await away.getByText("Clubs", { exact: true }).click();
    await away.getByPlaceholder("New club name").fill("Kite Crew");
    await away.getByText("Create & join").click();
    await away.waitForSelector("text=Kite Crew");
    await away.waitForTimeout(Math.max(0, electionDeadline - Date.now()));
    await away.getByText("STEAM Punks", {exact:true}).click();
    await away.getByText("Election", { exact: true }).first().click();
    await away.getByText("Refresh results", { exact: true }).click();
    const winner = away.getByRole("heading", { name: /^Elected:/ });
    assert.match(await winner.innerText(), /^Elected: (Pico|Kit|Maple)/);
    await away.getByText('Follow My Vote',{exact:true}).first().click();
    await away.getByText(/Your vote: Kit/).waitFor();
    await away.screenshot({path:'data/screens/follow.png'});
    await away.getByText('Next',{exact:true}).click();
    await away.getByText(/Round 2/).first().waitFor();
    const isolated = await b.newContext();
    try {
      const guest = await isolated.newPage();
      guest.setDefaultTimeout(3000);
      guest.on("pageerror", console.error);
      await guest.goto("http://localhost:4287");
      await guest.locator("#jump").click();
      await guest.locator("#start:visible").waitFor();
      await guest.fill("#invite", "test-only");
      await guest.fill("#name", "Maple");
      await guest.check("#adult");
      await guest.getByRole("button", { name: "Enter school" }).click();
      await guest.getByRole("button", { name: "Skip intro" }).click();
      const receipt = guest.getByRole("dialog", { name: /Eville Middle School/i });
      await receipt.waitFor();
      await isolated.clearCookies();
      await receipt.getByRole("button", { name: "OK" }).click();
      await guest.locator("#jump").click();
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
