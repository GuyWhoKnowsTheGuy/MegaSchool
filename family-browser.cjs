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
    await tap("Mom");
    await host.screenshot({ path: "data/screens/mom-soul.png" });
    await tap("Answer a question");
    const prompt = await host.locator(".situation").innerText();
    await tap("Later");
    await tap("Answer a question");
    assert.equal(await host.locator(".situation").innerText(), prompt);
    await host.locator(".responses button").first().tap();
    await host.getByText("1 of 30 questions answered").waitFor();
    await tap("Dad");
    await host.getByText("0 of 30 questions answered").waitFor();
    await tap("Ask about registration");
    await tap("Tell Dad and ask");
    await host.locator(".family-reply").waitFor();
    await host.reload();
    await tap("Phone");
    await tap("Soul");
    await tap("Dad");
    await host.locator(".family-reply").waitFor();
    await tap("Mom");
    assert.equal(await host.locator(".family-reply").count(), 0);
    for (let i = 1; i < 30; i++) {
      await tap("Answer another question");
      await host
        .locator(".responses button")
        .nth(i % 4)
        .tap();
    }
    await host.getByText("How Mom Shows Up to Others").waitFor();
    await tap("Me");
    await host.getByText("0 of 30 questions answered").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "Family tabs, Later, independent progress, disclosure, persistence and final portrait passed",
    );
  } finally {
    server.kill();
    await browser.close();
  }
})();
