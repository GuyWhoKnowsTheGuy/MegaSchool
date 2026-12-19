// AGPL-3.0-only • Mega School contributors
const ink = "#302547",
  paper = "#fff4cf",
  gold = "#ffca52",
  pink = "#ff6b70",
  teal = "#318b8f";
let c;
function r(x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}
function box(x, y, w, h, color) {
  r(x, y, w, h, ink);
  r(x + 1, y + 1, w - 2, h - 2, color);
}
function label(s, x, y, color = ink, size = 9) {
  c.fillStyle = color;
  c.font = `bold ${size}px monospace`;
  c.textAlign = "center";
  c.fillText(s, x, y);
}
const palette = [
  ["#583049", "#ffaa76", pink],
  ["#262538", "#9f523e", "#53d2bf"],
  ["#a84434", "#ffd49e", gold],
  ["#453264", "#cb8254", "#9291fd"],
];
function kid(x, y, i, step = 0) {
  const [hair, skin, shirt] = palette[i];
  c.save();
  c.translate(Math.round(x) - 8, Math.round(y) - 15);
  r(0, 19, 16, 3, "#59333c45");
  r(2, 18, 12, 4, ink);
  r(2, 20 - step, 5, 2, paper);
  r(9, 20 + step, 5, 2, paper);
  box(1, 12, 14, 7, shirt);
  r(2, 16, 2, 2, skin);
  r(12, 16, 2, 2, skin);
  r(5, 13, 6, 2, paper);
  r(7, 15, 2, 3, ink);
  box(1, 3, 14, 10, ink);
  r(0, 6, 16, 5, ink);
  r(2, 6, 12, 6, skin);
  r(4, 11, 8, 2, skin);
  r(4, 7, 2, 3, ink);
  r(10, 7, 2, 3, ink);
  r(7, 11, 2, 1, ink);
  r(2, 10, 2, 1, pink);
  r(12, 10, 2, 1, pink);
  r(3, 0, 10, 3, ink);
  r(2, 2, 12, 4, hair);
  r(4, 1, 8, 2, hair);
  r(1, 4, 2, 4, hair);
  r(6, 5, 3, 2, hair);
  r(4, 2, 4, 1, "#ffffff44");
  if (i === 1) {
    box(0, 0, 5, 6, hair);
    box(11, 0, 5, 6, hair);
  }
  if (i === 2) {
    r(1, 2, 14, 3, pink);
    r(8, 4, 9, 2, ink);
  }
  if (i === 3) {
    r(0, 4, 3, 10, hair);
    r(13, 4, 3, 10, hair);
    r(11, 2, 3, 2, gold);
  }
  c.restore();
}
export function portrait(canvas, i) {
  c = canvas.getContext("2d");
  c.save();
  c.scale(4, 4);
  r(0, 0, 32, 32, teal);
  kid(16, 20, i);
  c.restore();
}
function plant(x, y) {
  box(x - 6, y, 12, 10, "#bb5048");
  r(x - 6, y + 1, 12, 3, "#f49263");
  for (let k = -1; k <= 1; k++) {
    let a = x + k * 5,
      b = y - 11 + Math.abs(k) * 4;
    box(a - 4, b, 8, 9, "#268576");
    r(a - 2, b + 1, 5, 4, "#96d95c");
    r(a, b + 3, 1, 5, teal);
  }
}
function windowPane(x) {
  box(x, 12, 44, 41, "#83d8ef");
  r(x + 3, 28, 15, 4, paper);
  r(x + 7, 25, 8, 4, paper);
  for (let i = 0; i < 5; i++) {
    r(x + 2 + i * 8, 42 - (i % 2) * 4, 8, 9 + (i % 2) * 4, "#50ad81");
    r(x + 3 + i * 8, 40 - (i % 2) * 4, 6, 4, "#91dc71");
  }
  r(x + 20, 13, 3, 39, paper);
  r(x, 33, 44, 2, paper);
  box(x - 2, 51, 48, 4, paper);
}
function locker(x, i) {
  box(x, 17, 16, 49, i % 2 ? "#427eae" : "#529cc0");
  r(x + 2, 19, 12, 2, "#90deeb");
  for (let j = 0; j < 3; j++) r(x + 5, 23 + 3 * j, 7, 1, ink);
  r(x + 11, 38, 3, 6, ink);
  r(x + 12, 38, 1, 4, gold);
  r(x + 1, 61, 14, 3, "#326082");
  if (i % 3 === 0) r(x + 3, 35, 6, 7, paper);
}
function hall(room, rooms) {
  r(0, 0, 408, 72, "#ffc278");
  r(0, 0, 408, 7, ink);
  r(0, 7, 408, 3, pink);
  r(0, 46, 408, 26, "#bf6756");
  r(0, 66, 408, 6, ink);
  if (!room) {
    for (let i = 0; i < 4; i++) {
      let x = 60 + 96 * i;
      locker(x - 42, i);
      locker(x + 24, i + 1);
      locker(x + 40, i);
      box(x - 20, 18, 40, 55, "#945047");
      box(x - 15, 22, 30, 50, "#482f4b");
      r(x - 13, 25, 26, 16, "#83dbdf");
      r(x - 12, 25, 4, 16, paper);
      r(x + 9, 49, 4, 3, gold);
      box(x - 25, 5, 50, 14, [gold, "#86e7c4", "#ff9683", "#b2bafa"][i]);
      label(["ART", "LUNCH", "OFFICE", "LAB"][i], x, 15);
      r(x - 18, 72, 36, 6, "#c47754");
      label("▲", x, 78, paper);
    }
  } else {
    windowPane(25);
    windowPane(338);
    windowPane(80);
    windowPane(283);
    box(137, 10, 134, 49, "#226465");
    label(rooms[room], 204, 29, paper, 12);
    label(
      ["", "✦ SUNRISE ✦", "NOODLE DAY", "★ VOTE ★", "BEAN LAB"][room],
      204,
      45,
      gold,
    );
    r(142, 54, 123, 3, "#ef9962");
    plant(14, 55);
    plant(391, 55);
    for (const x of [48, 264])
      for (const y of [120, 192]) {
        r(x + 4, y + 12, 90, 13, "#85534866");
        box(x, y, 96, 22, "#b55746");
        box(x, y - 3, 96, 19, room === 2 ? "#75bfbc" : "#f29651");
        r(x + 2, y, 92, 2, "#ffe09d");
        for (let i = 0; i < 3; i++) {
          let a = x + 10 + i * 30;
          box(a, y + 3, 14, 10, paper);
          r(a + 2, y + 5, 9, 2, [ink, pink, gold, teal, "#62a958"][room]);
          r(a + 3, y + 9, 7, 1, ink);
        }
      }
    box(171, 225, 66, 15, ink);
    label("▼ HALL", 204, 236, gold);
  }
}
const pos = new Map();
// Keep the saved mode and wire protocol compatible with existing worlds.
export const modeLabel = (mode) => mode === "AI" ? "Auto" : mode;

export function paint(canvas, s, now, target) {
  c = canvas.getContext("2d");
  const p = s.me;
  for (let i = 0; i < 17; i++)
    for (let j = 3; j < 10; j++) {
      let x = i * 24,
        y = j * 24;
      r(x, y, 24, 24, (i + j) % 2 ? "#ffd99a" : "#ffe6b5");
      r(x, y, 24, 1, "#ebbc86");
      r(x, y, 1, 24, "#ebbc86");
      r(x + 3, y + 3, 6, 1, paper);
    }
  if (!p.room) {
    r(0, 130, 408, 55, "#9d4259");
    r(0, 133, 408, 49, "#db5961");
    for (let y of [136, 177]) r(0, y, 408, 2, gold);
    for (let x = 12; x < 408; x += 24) {
      r(x - 3, 154, 6, 6, "#ed7370");
      r(x - 1, 152, 2, 10, "#ed7370");
    }
    for (let x of [12, 394]) {
      plant(x, 82);
      plant(x, 215);
    }
  }
  hall(p.room, s.rooms);
  if (target && target.room === p.room) {
    const x = target.x * 24 + 12, y = target.y * 24 + 12;
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
      r(x + dx * 8 - 2, y + dy * 8 - 2, 5, 5, ink);
      r(x + dx * 8 - 1, y + dy * 8 - 1, 3, 3, "#71ffe0");
    }
  }
  for (const q of [...s.students, ...s.people, p].filter(
    (q) => q.room === p.room,
  )) {
    let x = q.x * 24 + 12,
      y = q.y * 24 + 13,
      prev = pos.get(q.id) || { x, y };
    if (prev.room === p.room) {
      x = prev.x + (x - prev.x) * 0.24;
      y = prev.y + (y - prev.y) * 0.24;
    }
    pos.set(q.id, { room: p.room, x, y });
    let walking = Math.abs(prev.x - x) + Math.abs(prev.y - y) > 0.15;
    kid(
      x,
      y + (Math.sin(now / 370 + q.x) > 0 ? 1 : 0),
      q.look,
      walking ? Math.round(Math.sin(now / 48)) : 0,
    );
    let text =
        q === p
          ? "YOU · " + modeLabel(q.mode).toUpperCase()
          : q.name + (q.mode === "NPC" ? "" : ` · ${modeLabel(q.mode)}`),
      width = text.length * 5 + 6,
      ax = Math.min(406 - width / 2, Math.max(width / 2 + 2, x));
    if (q === p && y < 220) y += 40;
    box(ax - width / 2, y - 31, width, 12, q === p ? gold : ink);
    label(text, ax, y - 22, q === p ? ink : paper, 8);
    if (q.mode === "NPC" && p.helped[q.id] === s.day)
      label("♥", x + 10, y - 9, pink, 12);
  }
}
