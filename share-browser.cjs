// AGPL-3.0-only
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const origin = "http://127.0.0.1:4296";
  const server = spawn(process.execPath, ["server.mjs"], {
    env: {
      ...process.env,
      PORT: "4296",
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
        permissions: ["clipboard-read", "clipboard-write"],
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
    await click(host, "Share MegaSchool");
    assert.equal(await host.locator("#share-url").inputValue(), origin + "/");
    await host.locator("#close").tap();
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
    await host.reload();
    await host.locator("#play").waitFor();
    await host.evaluate(() =>
      Object.defineProperty(navigator, "share", {
        value: async (data) => {
          window.shared = data.url;
        },
      }),
    );
    await click(host, "Share MegaSchool");
    const url = await host.locator("#share-url").inputValue();
    assert.match(url, /#invite=[a-f0-9]{48}$/);
    assert.ok(!url.includes("test-only"));
    await click(host, "Share");
    assert.equal(await host.evaluate(() => window.shared), url);
    await click(host, "Copy link");
    assert.equal(
      await host.evaluate(() => navigator.clipboard.readText()),
      url,
    );
    await host.locator("#share-qr").tap();
    const pixels = await host
      .locator("#share-qr canvas")
      .evaluate((c) => ({
        w: c.width,
        data: Array.from(
          c.getContext("2d").getImageData(0, 0, c.width, c.height).data,
        ),
      }));
    if (process.env.QR_TEST_DECODER) {
      const decoded = require(process.env.QR_TEST_DECODER)(
        new Uint8ClampedArray(pixels.data),
        pixels.w,
        pixels.w,
      );
      assert.equal(decoded.data, url);
      console.log("QR decoded independently");
    }
    await host.locator('#close').tap();
    await click(host,'Phone');await click(host,'Schoolverse');await click(host,'Nominations');await click(host,'Nominate a school');
    await host.getByLabel('Official school name').fill('North Star High School');
    await host.getByLabel('City or town').fill('Evanston');await host.getByLabel('State or region').fill('Illinois');
    await click(host,'Submit nomination');
    await host.getByText('0 votes · Collecting votes').waitFor();
    await click(host,'Share nomination');
    const campaign=await host.locator('#share-url').inputValue();assert.equal(campaign,url+'&school=1');
    const guest = await open(campaign);
    assert.equal(await guest.locator("#invite").isVisible(), false);
    assert.equal(await guest.locator("#adult").isChecked(), false);
    await guest.fill("#name", "Aspen");
    await click(guest, "Enter school");
    assert.ok(await guest.locator("#start").isVisible());
    await guest.check("#adult");
    await click(guest, "Enter school");
    await click(guest, "Skip intro");
    await click(guest, "OK");
    await guest.getByText('0 votes · Collecting votes').waitFor();
    await click(guest,'Vote for this school');await guest.getByText('1 vote · Collecting votes').waitFor();
    await guest.getByLabel('Search nominations').fill('missing');await guest.getByText('No matching nominations.').waitFor();
    await guest.getByLabel('Search nominations').fill('Evanston');await guest.getByText('Voted',{exact:true}).waitFor();
    await host.locator("#close").tap();
    await host.locator(".apps").waitFor();
    await host.locator("#close").tap();
    await click(host, "Share MegaSchool");
    await host.getByText("Successful invitations: 1").waitFor();
    await click(host, "Replace link");
    await click(host, "Disable old link");
    await host.waitForFunction(
      (old) =>
        document.querySelector("#share-url")?.value &&
        document.querySelector("#share-url").value !== old,
      url,
    );
    await guest.reload();
    await guest.locator("#play").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "Public link, personal invitation, native share handoff, copy, adult gate, attribution and rotation passed",
    );
  } finally {
    server.kill();
    await browser.close();
  }
})();