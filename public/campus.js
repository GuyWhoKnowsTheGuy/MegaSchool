// AGPL-3.0-only. Independent simulations. No real payment method or school records.
export function campusUI({
  state,
  send,
  handset,
  btn,
  el,
  dialog,
  changeWorld,
  money,
}) {
  const names = ["Freshman", "Sophomore", "Junior", "Senior"];
  const acknowledgment =
    "Unofficial community recreation. Not affiliated with, operated by or endorsed by the school or district.";
  const honorary =
    "Honor system only · $1 USD or 1 USDC, simulated. No money collected. Payment never affects access, voting or play.";
  function page(title) {
    handset(title, "app");
    return document.getElementById("dialogTitle");
  }
  function fetchView(op, args, draw) {
    const heading = document.getElementById("dialogTitle");
    send(op, args, () => {
      if (dialog.open && heading.isConnected)
        draw(state().campuses, state().peer);
    });
  }
  function index() {
    page("School universes");
    fetchView("campuses", {}, list);
  }
  // Original postcard silhouettes, not floor plans or official school artwork.
  function postcard(parent, info) {
    const canvas = el("canvas", "", parent);
    canvas.width = 300;
    canvas.height = 80;
    canvas.className = "postcard";
    const ctx = canvas.getContext("2d");
    const old = info.era === "paper",
      lake = info.school === "GCHS";
    const ink = "#272744",
      stone = old ? "#ffdb92" : "#fde2bb",
      brick = lake ? "#a75039" : "#984338";
    function rect(x, y, w, h, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, w, h);
    }
    rect(0, 0, 300, 80, old ? "#f4af61" : lake ? "#8ed8d8" : "#6b97d6");
    for (let i = 0; i < 12; i++)
      rect(
        223 + Math.abs(i - 6),
        5 + i * 2,
        27 - Math.abs(i - 6) * 2,
        2,
        stone,
      );
    for (let i = 0; i < 6; i++)
      rect((43 * i + 8) % 290, 5 + ((i * 11) % 17), 18 + i * 2, 3, "#fff0ce");
    rect(0, 65, 300, 15, old ? "#937834" : "#4d835e");
    rect(16, 32, 268, 34, ink);
    rect(17, 35, 266, 29, brick);
    for (let i = 0; i < 24; i++) {
      const x = 20 + i * 11;
      for (const y of [38, 51]) {
        rect(x, y, 7, 10, stone);
        rect(x + 1, y + 1, 5, 8, ink);
        rect(x + 1, y + 1, 2, 7, "#9fc2c6");
      }
    }
    rect(112, 26, 76, 41, ink);
    rect(114, 28, 72, 37, brick);
    if (!lake) {
      for (const x of [106, 171]) {
        rect(x, 13, 23, 54, ink);
        rect(x + 2, 14, 19, 51, brick);
        for (let j = 0; j < 3; j++) rect(x + j * 9, 8, 5, 6, ink);
        for (let j = 0; j < 3; j++) rect(x + 4 + j * 6, 20, 3, 23, stone);
        rect(x, 15, 23, 3, stone);
        rect(x, 49, 23, 3, stone);
      }
      for (let i = 0; i < 11; i++) {
        rect(132 + i, 45 - i, 36 - 2 * i, 22 + i, stone);
      }
    } else {
      rect(100, 22, 100, 5, stone);
      rect(106, 28, 88, 6, "#216853");
      for (const x of [112, 124, 174, 186]) rect(x, 34, 4, 32, stone);
    }
    rect(137, 48, 26, 19, ink);
    rect(140, 51, 9, 15, "#669ca0");
    rect(151, 51, 9, 15, "#669ca0");
    for (let i = 0; i < 4; i++)
      rect(130 - i * 3, 66 + i * 4, 40 + i * 6, 4, "#d9bc95");
    for (const x of [10, 50, 246, 284]) {
      rect(x, 48, 4, 22, ink);
      for (let j = 0; j < 6; j++)
        rect(x - 4 - j, 32 + j * 4, 12 + j * 2, 4, old ? "#ad5b27" : "#226649");
    }
  }
  function list(data) {
    page("School universes");
    el(
      "small",
      "Independent adult playtest · Fictionalized layouts and classmates. Keep everything you know today.",
    );
    if (state().campus) btn("Return to Eville", () => changeWorld("Eville"));
    for (const info of data.worlds) {
      const school = data.schools[info.school];
      const card = el("article", "");
      card.className = "era-card " + info.era;
      postcard(card, info);
      el("small", `FALL ${info.start}  /  CLASS OF ${info.start + 4}`, card);
      el("h3", info.id, card);
      el("div", school.name, card);
      el(
        "p",
        info.era === "paper"
          ? "Paper schedules · Letters · Office landline"
          : info.era === "flip"
            ? "Flip phones · Texts · Media center"
            : "Smartphones · Digital lab · Student media",
        card,
      );
      el(
        "small",
        info.graduated
          ? "Graduated"
          : info.grade
            ? names[info.grade - 9]
            : school.verified
              ? "Community verified"
              : school.kind
                ? `${school.count} of 3 endorsements`
                : "Role not selected",
        card,
      );
      btn("Explore " + info.id, () => detail(data, info.id), card);
    }
    el("small", acknowledgment);
  }
  function detail(data, id) {
    const info = data.worlds.find((q) => q.id === id),
      school = data.schools[info.school];
    const refresh = (updated) => detail(updated, id);
    page(id);
    btn("All universes", index);
    postcard(document.getElementById("content"), info);
    el("h3", school.name);
    el("small", acknowledgment);
    el(
      "p",
      `Start as a freshman in fall ${info.start}. Your historical Soul and both parents’ Souls carry across schools. Your life here starts fresh.`,
    );
    if (!school.kind) {
      el("h3", "Choose a simulated role");
      el(
        "p",
        "Choose once per school, shared across its eras. This is not real identity or age verification. Use only fictional details. Verified peers see your game name and selected role when you show your code.",
      );
      for (const kind of ["Current student", "Alumni"])
        btn(kind, () =>
          fetchView("claimSchool", { school: info.school, kind }, refresh),
        );
    } else if (!school.verified) {
      el("h3", `${school.kind} · ${school.count} of 3 endorsements`);
      el(
        "p",
        "Meet three different verified members of this school. Show a fresh QR to each. No payment or invitation counts as an endorsement.",
      );
      btn("Show verification QR", () =>
        fetchView("peerCode", { school: info.school }, (_, peer) =>
          peerQR(peer, id),
        ),
      ).className = "gold";
      btn("Check endorsements", () => fetchView("campuses", {}, refresh));
      const help = el("details", "");
      el("summary", "Founding cohort", help);
      el(
        "p",
        "Only the administrator can designate the first four members. If selected, give this reference privately to the administrator. It does not grant access.",
        help,
      );
      el("code", school.code, help);
    } else {
      el(
        "small",
        `${school.kind} · ${school.founder ? "Admin-confirmed founder" : "Peer endorsed"} · Simulation`,
      );
      el("p", honorary);
      if (!info.registration)
        el(
          "p",
          "One time per universe, due 30 real days after entry. This is separate from Eville school dollars. No debt or automatic charge.",
        );
      const active = state().campus?.id === id;
      if (!active)
        btn(info.registration ? "Resume " + id : "Start freshman year", () =>
          changeWorld(id),
        ).className = "gold";
      else btn("View school year", yearbook).className = "gold";
      if (info.registration) {
        const notice = info.registration;
        el(
          "small",
          notice.paid
            ? notice.sponsored
              ? "Simulated sponsorship received"
              : "Simulated fee recorded"
            : `Voluntary target · ${new Date(notice.due).toLocaleDateString()}`,
        );
        if (!notice.paid) {
          btn("Simulate my payment", () =>
            confirmPayment("honor", info, refresh),
          );
          if (notice.requested) el("p", "Sponsorship requested");
          else
            btn("Request simulated sponsorship", () =>
              fetchView("requestSponsor", { destination: id }, refresh),
            );
        }
      }
    }
    if (info.waiting) {
      el("p", `${info.waiting} anonymous request(s) in this universe.`);
      btn("Simulate sponsoring one student", () =>
        confirmPayment("sponsor", info, refresh),
      );
    }
    btn("Annual report", () => report(data, info));
  }
  function confirmPayment(op, info, refresh) {
    page("Simulation only");
    el(
      "p",
      `${op === "sponsor" ? "Sponsor an anonymous player" : "Mark your own enrollment"} in ${info.id} for one simulated dollar? No funds will move.`,
    );
    btn("Confirm simulation", () =>
      fetchView(op, { destination: info.id, request: info.request }, refresh),
    );
    btn("Cancel", () => fetchView("campuses", {}, refresh));
  }
  function report(data, info) {
    page("Annual report");
    el("small", `${info.id} · Chicago calendar years · Simulation only`);
    for (const row of data.reports[info.id]) {
      el("h3", String(row.year));
      for (const [label, field] of [
        ["Simulated receipts", "gross"],
        ["Deductible costs", "costs"],
        ["Simulated net", "net"],
        ["Internal allocation", "allocated"],
        ["Actually donated", "remitted"],
      ])
        el("div", `${label} · ${money(row[field])}`);
    }
    el(
      "p",
      `No processing costs in this simulation. Half of net is modeled internally for ${info.district}. No donation, agreement or endorsement is implied.`,
    );
    btn("Back", () => detail(data, info.id));
  }
  async function peerQR(peer, id) {
    page("Peer verification");
    el("small", `${peer.school} · Single use · Expires in two minutes`);
    el(
      "p",
      "Ask a verified adult to scan this in person with their device camera and open it in their signed-in browser. Do not forward it.",
    );
    const link = new URL("/", location.origin);
    link.hash = "verify=" + peer.code;
    const box = el("div", "");
    box.id = "peer-qr";
    const field = el("input", "");
    field.id = "peer-link";
    field.value = link.href;
    field.readOnly = true;
    field.setAttribute("aria-label", "Peer verification link");
    field.onclick = () => field.select();
    btn("Check endorsements", () =>
      fetchView("campuses", {}, (data) => detail(data, id)),
    );
    try {
      const { qrcode } = await import("./qrcode.js");
      const qr = qrcode(0, "M");
      qr.addData(link.href);
      qr.make();
      const n = qr.getModuleCount(),
        canvas = el("canvas", "", box);
      canvas.width = canvas.height = 8 * (n + 8);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "black";
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++)
          if (qr.isDark(y, x)) ctx.fillRect((x + 4) * 8, (y + 4) * 8, 8, 8);
    } catch {
      box.textContent = "QR unavailable. Use the link in person.";
    }
  }
  function inspect() {
    const found = /^#verify=([a-f0-9]{36})$/.exec(location.hash);
    if (!found || !state()?.me.family) return false;
    history.replaceState(null, "", location.pathname);
    page("Check endorsement");
    const code = found[1];
    fetchView("inspectPeer", { code }, (_, peer) => {
      el("h3", peer.name);
      el("p", `${peer.school} · ${peer.kind} · Simulated affiliation`);
      el(
        "small",
        "Confirm only if this player is with you and you can vouch for the selected role. Scanning alone never endorses anyone.",
      );
      btn("Confirm in person", () =>
        fetchView("endorse", { code, confirmed: true }, () =>
          page("Endorsement recorded"),
        ),
      ).className = "gold";
      btn("Cancel", () => dialog.close());
    });
    return true;
  }
  function yearbook() {
    const { me, campus: c } = state();
    if (!c) return;
    page(c.id);
    el("small", acknowledgment);
    el(
      "h3",
      c.graduated
        ? "Class of " + c.year
        : `${names[me.grade - 9]} · ${c.year}–${c.year + 1}`,
    );
    if (c.graduated)
      el(
        "p",
        "You graduated. You can still visit, run your businesses and play.",
      );
    else {
      el("p", c.goal);
      el(
        "p",
        "Each compressed year takes at least one school day and one new act of help. You choose when to move on.",
      );
      el(
        "small",
        c.ready
          ? "Year complete"
          : c.helped
            ? "Let a full school day pass."
            : "Help a classmate this year.",
      );
      if (c.ready && me.mode === "Live")
        btn(me.grade === 12 ? "Graduate" : "Start next year", () =>
          send("advanceGrade", {}, yearbook),
        ).className = "gold";
    }
    btn("School universes", index);
  }
  return { index, inspect, yearbook };
}
