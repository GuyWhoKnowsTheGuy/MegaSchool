// AGPL-3.0-only. Ephemeral adult playtest profiles, not real endorsements.
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const { spawn } = require("node:child_process"),
  { once } = require("node:events");
const { mkdtempSync, mkdirSync } = require("node:fs");
(async () => {
  const { open } = await import("./server.mjs");
  const path =
    mkdtempSync(require("node:os").tmpdir() + "/campus-") + "/sandbox.sqlite";
  const founders = { ETHS: [], GCHS: [] },
    config = {},
    g = open(path, "demo-only", Date.now(), undefined, config);
  const users = [];
  for (let i = 0; i < 5; i++) {
    const { key } = g.act("", {
      op: "enroll",
      adult: true,
      eligibilityVersion: 1,
      name: "Tester" + i,
      look: i % 4,
      invite: "demo-only",
    });
    users.push(key);
    g.act(key, { op: "ackRegistration" });
    if (i < 4)
      for (const school of ["ETHS", "GCHS"]) {
        const { state } = g.act(key, {
          op: "claimSchool",
          school,
          kind: "Alumni",
        });
        founders[school].push(state.campuses.schools[school].code);
      }
  }
  Object.assign(config, founders);
  g.act(users[0], { op: "campuses" });
  g.close();
  // This disposable account has three prior unpaid months.
  const db = new (require("node:sqlite").DatabaseSync)(path);
  const data = JSON.parse(db.prepare("SELECT body FROM world WHERE id=1").get().body);
  data.players[0].billing.start -= 3;
  db.prepare("UPDATE world SET body=? WHERE id=1").run(JSON.stringify(data));
  db.close();
  const browser = await chromium.launch({ channel: "chrome" });
  const origin = "http://127.0.0.1:4298";
  const server = spawn(process.execPath, ["server.mjs"], {
    env: {
      ...process.env,
      SCHOOL_PREVIEW: "",
      SCHOOL_DB: path,
      SCHOOL_PUBLIC_HOST: "",
      SCHOOL_INVITE: "demo-only",
      SCHOOL_FOUNDERS: "{}",
      PORT: "4298",
    },
  });
  mkdirSync("data/screens", { recursive: true });
  try {
    await Promise.race([
      once(server.stdout, "data"),
      once(server, "exit").then(() => {
        throw Error("server start");
      }),
    ]);
    const errors = [];
    async function openTest(i, width = 390) {
      const page = await browser.newPage({
        hasTouch: true,
        viewport: { width, height: 844 },
      });
      page.on("pageerror", (e) => errors.push(e));
      page.setDefaultTimeout(5500);
      await page
        .context()
        .addCookies([
          { name: "mega", url: origin, value: users[i], httpOnly: true },
        ]);
      await page.goto(origin);
      await page.locator("#play").waitFor();
      return page;
    }
    const tap = (p, name) => p.getByRole("button", { name, exact: true }).tap();
    const p = await openTest(0),
      click = (name) => tap(p, name);
    const shot = (name) =>
      p.screenshot({ path: "data/screens/eras-" + name + ".png" });
    await click("Phone");
    await click("Schoolverse");
    await click("School universes");
    await p.getByText("GCHS-v2005", { exact: true }).waitFor();
    await shot("index");
    await click("All apps");
    await click("Billing");
    const visible = text => p.getByText(text, {exact:true}).waitFor();
    await visible("Payment is based on the honor system. We trust you.");
    await visible("1 USD or 1 USDC");
    const history = p.getByText("Payment history", {exact:true});
    const balance = p.getByText("Outstanding balance: 3 USD or 3 USDC", {exact:true});
    assert.equal(await balance.isVisible(), false);
    await shot("billing");
    await history.tap();
    await balance.waitFor();
    await history.tap();
    await click("Enable Auto-Pay");
    await click("Cancel");
    await click("Enable Auto-Pay");
    await click("Confirm simulation");
    await balance.waitFor();
    await visible("Paid · Auto-Pay");
    assert.equal(await balance.evaluate(e => getComputedStyle(e).textShadow), "none");
    await shot("billing-auto");
    await click("Turn off Auto-Pay");
    await click("Confirm simulation");
    await visible("Auto-Pay is off");
    assert.equal(await balance.isVisible(), false);
    await click("Pay ahead");
    await click("3 months · 3 USD or 3 USDC");
    await click("Confirm simulation");
    await visible("3 months prepaid");
    await history.tap();
    await click("Pay previous balance");
    await click("Confirm simulation");
    await visible("3 months prepaid");
    await history.tap();
    await visible("No unpaid previous months.");
    await click("All apps");
    await click("Schoolverse");
    await click("School universes");
    for (const [id, device] of [
      ["GCHS-v2005", "Flip phone"],
      ["ETHS-v1975", "Planner"],
      ["ETHS-v2026", "Phone"],
    ]) {
      await click("Explore " + id);
      await click("Start freshman year");
      await p.locator("#campus-label").filter({ hasText: id }).waitFor();
      await p.waitForTimeout(350);
      await shot(id);
      await click(device);
      await shot(id + "-menu");
      await click("Soul");
      await p.getByText("Who I was", { exact: true }).waitFor();
      if (id === "GCHS-v2005") {
        await p.locator("#another-question").tap();
        await p.locator(".responses button").first().tap();
        await p.locator("#another-question").getByText("1 of 30 questions answered").waitFor();
        await p.locator("#soul-Mom").tap();
        await p.locator(".responses button").first().tap();
      } else await p.locator("#another-question").getByText("1 of 30 questions answered").waitFor();
      await click("All apps");
      await click("Schoolverse");
      await click("School universes");
    }
    await click("Explore ETHS-v1975");
    await click("Resume ETHS-v1975");
    await p
      .locator("#campus-label")
      .filter({ hasText: "ETHS-v1975" })
      .waitFor();
    await click("Planner");
    await click("Family");
    await click("Mom");
    await click("Walk to office");
    await p.getByText("◆ Office", { exact: true }).waitFor();
    await click("Planner");
    await click("Family");
    await click("Mom");
    await click("Call Mom");
    await click("Hang up");
    await click("All apps");
    await click("Schoolverse");
    await click("School universes");
    await click("Return to Eville");
    await p.getByText("6th", { exact: true }).waitFor();
    await click("Phone");
    await click("Soul");
    await p.locator("#another-question").getByText("0 of 30 questions answered").waitFor();
    await p.locator("#soul-Mom").getByText("1 of 30 questions answered").waitFor();
    await p.locator("#close").tap();
    await p.locator(".apps").waitFor();
    await p.locator("#close").tap();
    const guest = await openTest(4, 1200);
    await tap(guest, "Phone");
    await tap(guest, "Schoolverse");
    await tap(guest, "School universes");
    await tap(guest, "Explore ETHS-v1975");
    await tap(guest, "Alumni");
    for (let i = 0; i < 3; i++) {
      await tap(guest, "Show verification QR");
      await guest.locator("#peer-qr canvas").waitFor();
      const link = await guest.locator("#peer-link").inputValue();
      if (process.env.QR_TEST_DECODER) {
        const pixels = await guest
          .locator("#peer-qr canvas")
          .evaluate((c) => ({
            w: c.width,
            data: Array.from(
              c.getContext("2d").getImageData(0, 0, c.width, c.height).data,
            ),
          }));
        assert.equal(
          require(process.env.QR_TEST_DECODER)(
            new Uint8ClampedArray(pixels.data),
            pixels.w,
            pixels.w,
          ).data,
          link,
        );
      }
      const verifier = await openTest(i);
      await verifier.goto(link);
      await tap(verifier, "Confirm in person");
      await verifier
        .getByText("Endorsement recorded", { exact: true })
        .waitFor();
      await verifier.close();
      await tap(guest, "Check endorsements");
    }
    await tap(guest, "Start freshman year");
    await guest.getByText("Planner", { exact: true }).waitFor();
    await tap(guest, "Planner");
    await tap(guest, "Schoolverse");
    await tap(guest, "School universes");
    await tap(guest, "Explore ETHS-v1975");
    assert.equal(await guest.getByText(/sponsor/i).count(), 0);
    await tap(guest, "All apps");
    await tap(guest, "Billing");
    await tap(guest, "Pay 1 USD or 1 USDC");
    await guest.getByLabel("Simulated currency").selectOption("USDC");
    await tap(guest, "Confirm simulation");
    await guest.getByText("Paid", { exact: true }).waitFor();
    await guest.getByText("Payment history", { exact: true }).tap();
    await guest.getByText(/1 USDC · Manual/).waitFor();
    await tap(guest, "Pay ETHS-v1975");
    await tap(guest, "Confirm simulation");
    await guest.getByText("ETHS-v1975 · Paid", { exact: true }).waitFor();
    await click("Phone");
    await click("Schoolverse");
    await click("School universes");
    await click("Explore ETHS-v1975");
    assert.equal(await p.getByText(/sponsor/i).count(), 0);
    await click("Annual report");
    await p.getByText("Simulated receipts · 1.00 USD equivalent", { exact: true }).waitFor();
    assert.deepEqual(errors, []);
    console.log(
      "3 universes, 4 Souls, QR endorsements, self-only payments and reports passed",
    );
  } finally {
    server.kill();
    await browser.close();
  }
})();
