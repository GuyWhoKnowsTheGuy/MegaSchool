const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
(async () => {
  const child = process.env.TV_URL
    ? null
    : require("node:child_process").spawn(process.execPath, ["server.mjs"], {
        env: {
          ...process.env,
          SCHOOL_PUBLIC_HOST: "",
          SCHOOL_DB: ":memory:",
          PORT: "4319",
        },
      });
  if (child) await require("node:events").once(child.stdout, "data");
  require("node:fs").mkdirSync("data", { recursive: true });
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    let errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.stack);
    });
    p.setDefaultTimeout(9000);
    const url = process.env.TV_URL || "http://127.0.0.1:4319/tv";
    const ev = (expr) => p.evaluate(expr),
      tap = async (a) => {
        await p.locator(`[data-do="${a}"]`).first().tap();
        await p.waitForTimeout(140);
      };
    await p.goto(url);
    await p.waitForSelector(".hero");
    await tap("follow");
    await p.reload();
    assert.equal(await ev("followed.has(0)"), true);
    await tap("following");
    await tap("play:0/2/3");
    await tap("next");
    await p.waitForSelector("#scene");
    assert.equal(await ev("playing"), false);
    await tap("toggle");
    await p.waitForTimeout(380);
    assert.ok(await ev("playhead>4.2"));
    await tap("prev");
    console.log("Follow, reload, pause, play, skip passed");
    await ev(
      `(()=>{for(const ep of episodes){current=ep;series=ep.i;startPlayer(false);for(const mark of cuts())seek(mark.t);seek(total());}})()`,
    );
    console.log("all episode cuts", await ev("episodes.length"));
    await p.goto(url + "#watch/1/2/4");
    await tap("develop");
    console.log(
      "Updated",
      await ev('document.querySelector("#caption").innerText'),
    );
    assert.equal(await ev("current.events.length"), 4);
    await p.goto(url + "#raw/0/2/3");
    await p.waitForTimeout(250);
    assert.equal(await ev("raw"), false);
    assert.equal(await p.locator("textarea").count(), 0);
    assert.ok(!(await p.content()).includes("Private thought:"));
    await p.goto(url + "/private");
    await tap("play:0/2/3");
    await tap("next");
    await tap("original");
    assert.equal(await ev("raw"), true);
    assert.equal(await ev("getPosition()"), "7:46 AM");
    await tap("bell");
    assert.equal(await ev("getPosition()"), "8:00 AM");
    await tap("next");
    await tap("cut");
    assert.equal(await ev("raw"), false);
    await p.fill("#thought", "Maybe ask Pico before deciding.");
    await tap("saveNote");
    await tap("notes");
    await p.getByText("Maybe ask Pico before deciding.").waitFor();
    await tap("home");
    await tap("since");
    console.log("Last visit", await ev("getPosition()"));
    assert.equal(await ev("raw"), true);
    await ev("for(const s of dayPlan)seek(stampOf(s)+25);");
    await tap("home");
    await p.selectOption("#season", "1");
    await tap("play:0/1/1");
    await tap("next");
    console.log("Season 1, notes and replay passed");
    for (const w of [320, 390, 844]) {
      await p.setViewportSize({ width: w, height: w === 844 ? 390 : 820 });
      for (const link of ["", "#watch/2/2/3", "/private#raw/0/2/3"]) {
        await p.goto(url + link);
        await p.waitForTimeout(110);
        assert.ok(
          await ev("document.documentElement.scrollWidth<=innerWidth"),
          w + " " + link,
        );
      }
    }
    await p.screenshot({ path: "data/tv-landscape.png" });
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(url + "/day");
    const hit = async (key) =>
      p.locator(`[data-a="${key}"]:visible`).first().tap();
    await hit("bustle");
    assert.equal(await ev("slot.type"), "pass");
    const start = await ev(
      "[seconds, Date.now(),world.students.map(k=>k.x).join()]",
    );
    await p.waitForTimeout(1100);
    assert.ok(await ev("world.students.length>20"));
    assert.notEqual(await ev("world.students.map(k=>k.x).join()"), start[2]);
    const end = await ev("[seconds, Date.now()]");
    assert.ok(Math.abs(end[0] - start[0] - (end[1] - start[1]) / 1000) < 0.35);
    await p.screenshot({ path: "data/day-mobile.png" });
    const move = async () => {
      const rect = await p.locator("#screen").boundingBox();
      const x = await ev("me.x");
      await p.touchscreen.tap(
        rect.x + rect.width * 0.56,
        rect.y + rect.height * 0.5,
      );
      await p.waitForTimeout(480);
      assert.equal(await ev("me.x"), x + 1);
    };
    await move();
    await p.setViewportSize({ width: 844, height: 390 });
    await p.waitForTimeout(300);
    await move();
    await p.screenshot({ path: "data/day-landscape.png" });
    await hit("next");
    assert.equal(await ev("slot.name"), "Mathematics");
    await hit("ditch");
    assert.equal(await ev("world.students.length"), 0);
    await hit("next");
    assert.equal(await ev("slot.type"), "pass");
    await p.locator("summary").tap();
    await hit("pause");
    const frozen = await ev("seconds");
    await p.waitForTimeout(300);
    assert.equal(await ev("seconds"), frozen);
    await hit("speed60");
    await p.waitForTimeout(400);
    assert.ok((await ev("seconds")) > frozen + 10);
    await hit("end");
    await hit("skip");
    assert.equal(await ev("phase"), "off");
    await hit("replay");
    assert.ok(await ev("replaying"));
    console.log(
      "Broadcast: clock, moving crowd, touch in both orientations, class, ditch, pause, 60×, off-air and replay passed",
    );
    assert.deepEqual(errors, []);
    console.log("all viewports passed");
  } finally {
    child?.kill();
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
