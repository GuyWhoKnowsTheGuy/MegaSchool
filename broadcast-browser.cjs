const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const fs = require("node:fs");
const port = 4321,
  origin = `http://127.0.0.1:${port}`;
// Freeze only the local test process's clock. No player-facing clock override.
const mock = `const real=Date.now;let offset=Date.parse('2026-09-08T08:12:00-05:00')-real();Date.now=()=>real()+offset;process.on('message',m=>{offset=Date.parse('2026-09-08T'+m+'-05:00')-real();process.send('ok')})`;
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
      PORT: String(port),
    },
  },
);
async function set(time) {
  const ack = once(child, "message");
  child.send(time);
  await ack;
}
(async () => {
  await once(child.stdout, "data");
  fs.mkdirSync("data", { recursive: true });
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
    const p = await join("Oak"),
      q = await join("Fern");
    const tap = (name) => p.getByRole("button", { name, exact: true }).tap();
    await p.locator("#bellNow").waitFor();
    await tap("Phone");
    const deadline = "Due in 42 days · October 20";
    assert.equal(await p.textContent("#deadline"), deadline);
    await tap("Money");
    assert.equal(await p.innerText("#money-due"), deadline);
    assert.match(await p.innerText(".cashCard"), /-200 FED/);
    await p.locator("#close").tap();
    await tap("Schedule");
    await p
      .locator("#personalSchedule")
      .getByText(/Mathematics/)
      .first()
      .waitFor();
    await p
      .locator("#currentBell")
      .filter({ hasText: "Mathematics" })
      .waitFor();
    await p.screenshot({ path: "data/broadcast-schedule.png" });
    await p.keyboard.press("Escape");
    await set("08:15:00");
    await Promise.all(
      [p, q].map((tab) =>
        tab.locator("#clock").filter({ hasText: "Passing" }).waitFor(),
      ),
    );
    await p.locator("#observe").tap();
    await tap("Take control");
    await p.screenshot({ path: "data/broadcast-passing.png" });
    await set("08:21:00");
    await p.locator("#clock").filter({ hasText: "Mathematics" }).waitFor();
    await q.reload();
    await q.locator("#clock").filter({ hasText: "English" }).waitFor();
    await p.locator("#lecture").waitFor();
    await tap("Raise hand");
    await p.locator("#lecture").filter({ hasText: "Absolutely" }).waitFor();
    await p.screenshot({ path: "data/broadcast-class.png" });
    await tap("Ditch class");
    await tap("Return to class");
    await p.locator("#lecture").waitFor();
    await set("17:00:00");
    await p.locator("#offAir").waitFor();
    await p.locator("#skipStation").tap();
    await p.reload();
    const tv=p.locator('#personalTV');
    await tv.locator('#pause').waitFor();
    assert.equal(await tv.locator('#dial').innerText(),'01');
    assert.match(await tv.locator('#caption').innerText(),/Oak/);
    assert.equal(await p.locator('#offAir h2:visible').count(),0);
    await p.waitForFunction(()=>+document.querySelector('#personalTV').shadowRoot.querySelector('#seek').value>1);
    await tv.locator('#pause').tap();
    const at=await tv.locator('#seek').inputValue();
    await tv.locator('#ads').check();
    await tv.locator('#dial').tap();
    await tv.locator('#caption').filter({hasText:'Pico'}).waitFor();
    for(let i=0;i<3;i++)await tv.locator('#dial').tap();
    assert.equal(await tv.locator('#seek').inputValue(),at);
    assert(await tv.locator('#ads').isChecked());
    await tv.locator('#full').tap();
    assert(!(await tv.locator('#ads').isVisible()));
    assert((await tv.locator('#rate option').allTextContents()).includes('600×'));
    await tv.locator('#episode').tap();
    assert(!(await tv.locator('#rate option').allTextContents()).includes('600×'));
    await p.waitForTimeout(600);
    await p.screenshot({path:'data/after-hours.png',fullPage:true});
    await p.locator('#bag').tap();await p.locator('.apps').waitFor();await p.keyboard.press('Escape');
    await tap('Notebook & thoughts');
    await p.locator("#recollection").waitFor();
    await p.keyboard.press("Escape");
    await tap("Practice passing period");
    await p.locator("#practiceNext").waitFor();
    assert.equal(await tv.locator('#dial').count(),0);
    await p.screenshot({ path: "data/broadcast-practice.png" });
    await p.locator("#talk").tap();
    const greet = p.getByRole("button", { name: /^Talk to / }).first();
    await greet.tap();
    await p.locator("#world .speech").waitFor();
    await p.locator("#world .speech").tap();
    await tap("Goodbye");
    await p.keyboard.press("ArrowRight");
    await p.waitForFunction(() =>
      document.querySelector("#bellNow").textContent.includes("Practice"),
    );
    await p.setViewportSize({ width: 844, height: 390 });
    await p.screenshot({ path: "data/broadcast-wide.png" });
    assert.ok(
      await p
        .locator("#map")
        .evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight),
      "Full hall fits a landscape phone",
    );
    const rect = await p.locator("#map").boundingBox();
    const moved = p.waitForResponse(
      (r) =>
        r.url().endsWith("/play") && r.request().postDataJSON()?.op === "move",
    );
    await p.touchscreen.tap(
      rect.x + rect.width * 0.5,
      rect.y + rect.height * 0.78,
    );
    const result = await moved;
    assert.ok(result.ok());
    await p.locator("#practiceNext").tap();
    await p.locator("#lecture").waitFor();
    await tap("Leave practice");
    await p.locator("#offAir").waitFor();
    await tv.locator('#pause').waitFor();
    assert(!await tv.locator('#ads').isChecked());
    const fresh=await join('Newbie');
    await fresh.locator('#personalTV #caption').filter({hasText:'Pico'}).waitFor();
    await fresh.locator('#personalTV .airBars').waitFor({state:'hidden'});
    await fresh.waitForTimeout(900);
    await fresh.screenshot({path:'data/after-hours-new.png',fullPage:true});
    await set('08:12:00');await p.reload();
    await p.locator('#world').waitFor();
    assert(!await tv.isVisible());
    assert.deepEqual(errors, []);
    console.log(
      "Two accounts: shared bells, different classes, Observe, Live, timetable, ditch, return, sign-off, replay and isolated practice passed",
    );
  } finally {
    await browser.close();
  }
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => child.kill());
