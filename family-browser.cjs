// AGPL-3.0-only
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const origin = "http://127.0.0.1:4297";
  const server = spawn(process.execPath, ["server.mjs"], {
    env: {
      ...process.env,
      PORT: "4297",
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
      await p.locator("#start").waitFor();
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
    await tap("Phone");
    await tap("Soul");
    const mom = host.locator("#soul-Mom");
    const dad = host.locator("#soul-Dad");
    await mom.waitFor();
    const preview = await mom.locator('.prompt').innerText();
    await host.screenshot({ path: "data/screens/mom-soul.png" });
    await mom.tap();
    await host.locator("#close").tap();
    await host.locator(".apps").waitFor();
    await tap("Soul");
    await mom.tap();
    assert.doesNotMatch(await host.innerText('#content'),/memories|actual mother|shape how/);
    const prompt = await host.locator(".situation").innerText();
    assert.equal(prompt,preview);
    await tap("Later");
    await mom.tap();
    assert.equal(await host.locator(".situation").innerText(), prompt);
    await host.locator(".responses button").first().tap();
    await mom.getByText("1 of 30 questions answered").waitFor();
    assert.notEqual(await mom.locator('.prompt').innerText(),prompt);
    await dad.getByText("0 of 30 questions answered").waitFor();
    assert.doesNotMatch(await host.innerText('#content'),/Ask (Mom|Dad) about registration/);
    await tap('All apps');await tap('Money');
    await tap('Ask Dad about registration');await tap('Not now');
    assert.equal(await host.locator('.family-reply').count(),0);
    await tap("Ask Dad about registration");
    await tap("Tell Dad and ask");
    await host.locator(".family-reply").waitFor();
    await host.reload();
    await tap("Phone");
    await tap("Money");
    await host.locator(".family-reply").waitFor();
    assert.match(await host.locator(".family-reply").innerText(), /^Dad:/);
    await tap('All apps');await tap('Soul');
    assert.equal(await host.locator('.family-reply').count(),0);
    for (let i = 1; i < 30; i++) {
      await mom.tap();
      await host.locator(".responses button").nth(i % 4).tap();
    }
    await host.getByText("How Mom Shows Up to Others").waitFor();
    await host.locator('#another-question').getByText("0 of 30 questions answered").waitFor();
    await host.locator("#close").tap();
    await host.locator('.apps').waitFor();
    await tap("Family");
    await tap("Mom");
    await tap("Call Mom");
    await tap("It’s been a rough day. Can we talk?");
    await host.locator(".family-chat .outgoing").last().waitFor();
    await tap("Hang up");
    await tap("All conversations");
    await tap("Family chat");
    await tap("I’m thinking of pitching a business to General Co-op.");
    await host
      .locator(".family-chat .incoming")
      .nth(1)
      .waitFor({ timeout: 15000 });
    await host.screenshot({ path: "data/screens/family-chat.png" });
    await host.reload();
    await tap("Phone");
    await tap("Family");
    await tap("Family chat");
    assert.equal(await host.locator(".family-chat .incoming").count(), 2);
    await tap("All conversations");
    await tap("Dad");
    assert.equal(await host.locator(".family-chat .incoming").count(), 0);
    await host.locator('#family-view .ring-panel').waitFor({timeout:95000});
    await host.locator("#close").tap();
    await host.locator(".apps").waitFor();
    await host.locator("#close").tap();
    await host.locator("#incoming").getByText("Decline", { exact: true }).tap();
    await host.getByText(/Voicemail ·/).waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "Family tabs, Later, independent progress, disclosure, persistence and final portrait passed",
    );
  } finally {
    server.kill();
    await browser.close();
  }
})();