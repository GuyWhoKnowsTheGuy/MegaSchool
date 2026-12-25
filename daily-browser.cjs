// AGPL-3.0-only
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const origin = "http://127.0.0.1:24583";
  const server = spawn(process.execPath, ["server.mjs"], {
    env: {
      ...process.env,
      PORT: "24583",
      SCHOOL_DB: ":memory:",
      SCHOOL_INVITE: "test-only",
      SCHOOL_PUBLIC_HOST: "",
    },
  });
  try {
    await Promise.race([
      once(server.stdout, "data"),
      once(server, "exit").then(() => {
        throw Error("Server exited");
      }),
    ]);
    const errors = [];
    async function open(url) {
      const p = await browser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
      });
      p.on("pageerror", (e) => errors.push(e));
      p.setDefaultTimeout(4000);
      await p.goto(url);
      await p.locator(url.includes("#invite=") ? "#entry[open] #start" : "#jump").waitFor();
      return p;
    }
    const host = await open(origin);
    const click = (p, name) =>
      p.getByRole("button", { name, exact: true }).tap();
    for (const data of [
      {
        op: "enroll",
        name: "Moss",
        invite: "test-only",
        adult: true,
        eligibilityVersion: 1,
        look: 0,
      },
      { op: "ackRegistration" },
    ])
      assert.ok(
        (
          await host.request.post(origin + "/play", {
            headers: { origin },
            data,
          })
        ).ok(),
      );
    require("node:fs").mkdirSync("data/screens", { recursive: true });
    await host.reload();
    await host.locator("#play").waitFor();
    const tap = (name) => click(host, name);
    const daily=host.getByRole('dialog',{name:'Question of the Day'});
    await daily.waitFor({timeout:85000});
    await daily.locator('.responses button').first().tap();
    await host.locator('dialog').waitFor({state:'hidden'});
    await host.keyboard.press('ArrowRight');
    await host.waitForFunction(()=>document.querySelector('#play:not([hidden])'));
    await tap('Phone');await tap('Soul');
    const me=host.locator('#another-question');
    await me.getByText('1 of 30 questions answered').waitFor();
    await me.tap();await host.locator('.responses button').first().tap();
    await me.getByText('2 of 30 questions answered').waitFor();
    assert.deepEqual(errors,[]);
    console.log('Automatic answer returned to play; manual answer returned to Soul');
  } finally {
    server.kill();
    await browser.close();
  }
})();