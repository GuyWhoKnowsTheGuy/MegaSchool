// Original art adapted from MegaSchool contributors · AGPL-3.0-only

// Embedded MegaSchool art and geography, AGPL-3.0-only, Mega School contributors.
// AGPL-3.0-only • Coordinates shared by collision, camera, discovery and routing.
const crossing = Object.freeze({ x: 8, y: 15 });
const spines = [-22, -8, 8, 24, 36];
function floor(x, y) {
  if (x < -32 || x > 48) return false;
  return (
    (x >= -12 && x <= 28 && y >= 13 && y <= 17) ||
    (y >= 3 && y <= 9) ||
    (y >= 22 && y <= 26) ||
    (y > 9 && y < 22 && spines.some((col) => Math.abs(x - col) <= 2))
  );
}
// Secondary entrances use the same era-specific door permutation as the main hall.
const south = [-30, -14, -2, 14, 30, 42];
function entrance(doors, x, y) {
  if (y !== 3 && !(y === 22 && south.includes(x))) return 0;
  return doors.indexOf(x) + 1;
}
// Reveal a short distance along connected floor, never through a wall.
function discoveries({ me, doors, rooms }) {
  const trail = new Set(me.trail),
    seen = new Set(trail);
  const queue = [...trail].map((tile) => tile.split(",").map(Number));
  for (let depth = 0, from = 0; depth < 3; depth++) {
    const end = queue.length;
    for (; from < end; from++) {
      const [x, y] = queue[from];
      for (const [a, b] of [
        [x - 1, y],
        [x + 1, y],
        [x, y - 1],
        [x, y + 1],
      ]) {
        const key = `${a},${b}`;
        if (floor(a, b) && !seen.has(key)) {
          seen.add(key);
          queue.push([a, b]);
        }
      }
    }
  }
  const places = [
    {
      x: me.locker.x,
      y: 3,
      name: `Locker #${me.locker.number}`,
      room: "locker",
    },
  ];
  doors.forEach((x, i) => {
    const room = i + 1;
    const nearDoor = (y) =>
      [`${x},${y}`, `${x},${y + 1}`, `${x - 1},${y}`, `${x + 1},${y}`].some(
        (k) => trail.has(k),
      );
    const lower = south.includes(x) && nearDoor(22);
    if (nearDoor(3) || me.legacyVisits?.includes(room))
      places.push({ room, x, y: 3, name: rooms[room] });
    if (lower) places.push({ room, x, y: 22, name: rooms[room] });
  });
  return { seen, tiles: queue, places };
}
function outside(p, doors) {
  return { x: doors[p.room - 1], y: p.entryY === 22 ? 22 : 3 };
}
// Supercover ray between tile centers. A diagonal cannot see through a corner.
function canSee(p, x, y, limit = 11.6) {
  if (![x, y, p.x, p.y].every(Number.isInteger)) return false;
  if (p.room) return x >= 0 && x <= 16 && y >= 3 && y <= 9;
  const dx = x - p.x,
    dy = y - p.y;
  if (!floor(x, y) || Math.hypot(dx, dy) >= limit) return false;
  const sx = Math.sign(dx),
    sy = Math.sign(dy),
    nx = Math.abs(dx),
    ny = Math.abs(dy);
  let i = 0,
    j = 0,
    a = p.x,
    b = p.y;
  while (i < nx || j < ny) {
    const delta = (1 + 2 * i) * ny - (1 + 2 * j) * nx;
    if (!delta && (!floor(a + sx, b) || !floor(a, b + sy))) return false;
    if (delta <= 0) {
      a += sx;
      i++;
    }
    if (delta >= 0) {
      b += sy;
      j++;
    }
    if (!floor(a, b)) return false;
  }
  return true;
}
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
function kid(x, y, i, step = 0, facing = null) {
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
  const turn = Math.sign(facing?.x || 0);
  c.save();
  c.translate(turn * 2, 0);
  r(4, 7, 2, 3, ink);
  r(10, 7, 2, 3, ink);
  r(7, 11, 2, 1, ink);
  r(2, 10, 2, 1, pink);
  r(12, 10, 2, 1, pink);
  c.restore();
  if (turn) r(turn > 0 ? 2 : 12, 6, 2, 6, hair);
  if (facing && !turn && facing.y < 0) {
    r(2, 5, 12, 7, hair);
    r(4, 11, 8, 2, hair);
    r(5, 13, 6, 5, shirt);
  }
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
function portrait(canvas, i) {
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
function locker(x, i, era) {
  const paint = { paper: "#977441", flip: "#39856e", modern: "#366697" }[era];
  box(x, 17, 16, 49, paint || (i % 2 ? "#427eae" : "#529cc0"));
  r(x + 2, 19, 12, 2, "#90deeb");
  for (let j = 0; j < 3; j++) r(x + 5, 23 + 3 * j, 7, 1, ink);
  r(x + 11, 38, 3, 6, ink);
  r(x + 12, 38, 1, 4, gold);
  r(x + 1, 61, 14, 3, "#326082");
  if (i % 3 === 0) r(x + 3, 35, 6, 7, paper);
}
const themes = ["#257f71", "#4269aa", "#db5961", "#874691", "#bf5b28"];
const headlines = [
  "",
  "✦ SUNRISE ✦",
  "NOODLE DAY",
  "★ VOTE ★",
  "BEAN LAB",
  "HOME  24 : 21  AWAY",
  "TEAM EVILLE",
  "TRACK & FIELD",
  "BEE GARDEN",
  "QUIET ZONE",
  "ROLL CALL",
  "Y = MX + B",
  "> HELLO WORLD",
  "STEAM PUNKS",
  "SOUND CHECK",
  "DEBATE NIGHT",
  "THE FOURTH ESTATE",
  "CLUB FAIR",
  "SUPPLIES",
  "STUDENT STALLS",
  "THE SIDE HUSTLERS",
];
// Benches and sports gear occupy the ordinary four obstacle footprints.
function athleticRoom() {
  const navy = "#203854",
    blue = "#347582",
    mint = "#95decc",
    timber = "#dc9249";
  r(0, 0, 408, 240, navy);
  for (let j = 3; j < 10; j++)
    for (let i = 0; i < 17; i++) {
      const x = i * 24,
        y = j * 24;
      r(x, y, 23, 23, (i + j) % 2 ? "#a3cbc2" : "#b9d7ce");
      r(x + 2, y + 2, 19, 1, "#cee5d8");
    }
  r(0, 4, 408, 3, gold);
  r(0, 64, 408, 4, mint);
  for (let i = 0; i < 12; i++) {
    const x = 3 + i * 22 + (i >= 6 ? 140 : 0);
    box(x, 10, 20, 53, i % 2 ? blue : "#428c96");
    r(x + 2, 12, 16, 2, mint);
    box(x + 3, 17, 14, 10, paper);
    label(String(i + 1).padStart(2, "0"), x + 10, 25, navy, 8);
    for (let j = 0; j < 3; j++) r(x + 5, 50 + j * 3, 10, 1, navy);
    r(x + 13, 33, 4, 7, ink);
    r(x + 14, 34, 2, 3, gold);
  }
  box(138, 10, 132, 20, blue);
  label("ATHLETIC LOCKER ROOM", 204, 23, paper, 10);
  for (const x of [145, 235]) {
    box(x, 35, 27, 22, "#c9534e");
    r(x + 4, 57, 19, 3, gold);
    label("★", x + 13, 51, gold, 16);
  }
  // Retired jersey.
  box(182, 37, 44, 12, paper);
  box(191, 36, 26, 28, paper);
  r(199, 36, 10, 4, navy);
  label("23", 204, 56, blue, 15);
  for (const x of [48, 264])
    for (const y of [120, 192]) {
      r(x + 3, y + 4, 96, 22, "#21334d44");
      box(x, y, 96, 24, navy);
      for (const k of [4, 82]) r(x + k, y + 15, 9, 8, ink);
      for (const j of [0, 8]) {
        box(x, y + j, 96, 8, timber);
        r(x + 2, y + j + 1, 92, 1, "#ffd089");
      }
      const u = x + ((x === 48) === (y === 120) ? 12 : 58);
      box(u, y - 4, 22, 23, paper);
      r(u + 3, y - 3, 3, 21, blue);
      r(u + 15, y - 3, 3, 21, blue);
      if (y === 120) {
        const a = x === 48 ? x + 62 : x + 30;
        box(a - 10, y - 5, 20, 14, "#eb7945");
        r(a - 7, y - 8, 14, 20, "#eb7945");
        r(a - 9, y + 1, 18, 2, navy);
        r(a - 1, y - 7, 2, 18, navy);
      } else {
        const a = x === 48 ? x + 12 : x + 55;
        box(a + 8, y - 7, 12, 9, navy);
        box(a, y, 30, 14, "#b9424d");
        r(a + 6, y, 3, 13, paper);
        r(a + 21, y, 3, 13, paper);
      }
    }
  box(171, 225, 66, 15, ink);
  label("▼ HALL", 204, 236, gold);
}
function hall(room, rooms, layout, doors) {
  if (room === 6) return athleticRoom();
  const era = layout.era;
  r(0, 0, 408, 72, "#ffc278");
  r(0, 0, 408, 7, ink);
  r(0, 7, 408, 3, pink);
  r(0, 46, 408, 26, "#bf6756");
  r(0, 66, 408, 6, ink);
  {
    windowPane(25);
    windowPane(338);
    windowPane(80);
    windowPane(283);
    box(
      137,
      10,
      134,
      49,
      room > 4 ? themes[Math.floor((doors[room - 1] + 32) / 16)] : "#226465",
    );
    label(rooms[room], 204, 29, paper, 12);
    label(
      era && room === 10
        ? "GRADE " + layout.grade
        : era === "paper" && room === 12
          ? "TYPE POOL"
          : era === "flip" && room === 12
            ? "DIAL UP"
            : headlines[room],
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
        if (room > 4) {
          fixture(room, x, y, era);
          continue;
        }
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
function fixture(room, x, y, era) {
  // Keep furniture aligned with the server's four blocked footprints.
  box(x, y - 3, 96, 21, ["#82d6cd", "#f89568", "#9298e7", "#f0cc80"][room % 4]);
  if (room === 15) {
    for (let i = 0; i < 8; i++) box(x + 2 + i * 12, y - 5, 10, 20, "#bd3e62");
    return;
  }
  for (let i = 0; i < 4; i++) {
    const u = x + i * 23 + 4;
    if (room === 8) plant(u + 9, y + 2);
    else if (room === 9 || room === 18) {
      for (let j = 0; j < 4; j++)
        box(
          u + j * 5,
          y - 4 + ((i + j) % 5),
          5,
          18,
          [pink, teal, gold, paper][(j + i) % 4],
        );
    } else if ([12, 16, 20].includes(room) && era === "paper") {
      box(u + 3, y - 9, 13, 16, paper);
      r(u + 5, y - 6, 9, 1, ink);
      r(u + 5, y - 3, 6, 1, ink);
      box(u, y + 1, 19, 13, teal);
      for (let j = 0; j < 4; j++) r(u + 3 + j * 4, y + 5, 2, 3, ink);
      r(u + 5, y + 10, 10, 1, paper);
    } else if ([12, 16, 20].includes(room)) {
      box(u, y - 9, 18, 16, era === "flip" ? paper : ink);
      r(u + 2, y - 7, 14, 11, teal);
      r(u + 4, y - 5, 9, 2, paper);
      r(u + 3, y + 9, 12, 4, ink);
    } else if (room === 14) {
      for (let j = 0; j < 5; j++) {
        box(u + j * 4, y, 5, 13, paper);
        if (j !== 2) r(u + 2 + j * 4, y, 2, 7, ink);
      }
    } else if (room === 17 || room === 19) {
      r(u - 4, y - 9, 24, 7, i % 2 ? pink : paper);
      box(u, y + 1, 17, 12, i % 2 ? gold : teal);
    } else if (room === 13) {
      box(u, y, 17, 10, teal);
      box(u + 1, y + 6, 7, 7, ink);
      box(u + 12, y + 6, 7, 7, ink);
    } else if (room === 5 || room === 7) {
      box(u + 2, y, 14, 14, "#ff8542");
      r(u + 8, y, 2, 14, ink);
      r(u + 2, y + 6, 14, 2, ink);
    } else {
      box(u, y, 17, 13, paper);
      label(room === 11 ? "π" : "A", u + 8, y + 10);
    }
  }
}
const pos = new Map();
// Keep the saved mode and wire protocol compatible with existing worlds.
const modeLabel = (mode) => (mode === "AI" ? "Auto" : mode);

// One set of walls for every wing. Only draw along exposed floor edges.
function hallway(s, offset, top, width, height, open) {
  const start = Math.floor(offset / 24);
  const fits = (x, y, w, h) =>
    x >= offset && x + w <= offset + width && y >= top && y + h <= top + height;
  const era = s.hall.era;
  const color =
    { paper: "#945b3b", flip: "#28674e", modern: "#30588e" }[era] || teal;
  function bank(x, y, number) {
    if (!fits(x, y, 24, 54)) return;
    box(x, y, 24, 54, ink);
    c.save();
    c.translate(x, y - 15);
    c.scale(1.5, 1);
    locker(0, number, era);
    c.restore();
    box(x + 3, y + 18, 18, 10, paper);
    label(number, x + 12, y + 26, ink, 8);
    r(x, y + 51, 24, 2, gold);
  }
  function doorway(x, y, index) {
    box(x - 13, y - 70, 50, 70, color);
    box(x - 8, y - 55, 40, 55, "#985448");
    box(x - 3, y - 51, 30, 51, "#482f4b");
    r(x, y - 47, 24, 16, "#83dbdf");
    r(x + 2, y - 47, 4, 16, paper);
    r(x + 20, y - 20, 4, 3, gold);
    box(x - 15, y - 68, 54, 14, gold);
    label(s.hall.signs[index], x + 12, y - 58);
    r(x - 6, y, 36, 6, "#c47754");
    label("▲", x + 12, y + 6, paper);
  }
  for (
    let i = Math.max(s.hall.min, start - 2);
    i <= Math.min(s.hall.max, start + Math.ceil(width / 24) + 2);
    i++
  ) {
    const x = i * 24,
      n = i - s.hall.min;
    // A door frame takes the neighboring half-tile on each side. Leave
    // those margins clear rather than compressing another locker into them.
    const beside = (doors) => doors.some((col) => Math.abs(col - i) <= 1);
    const index = s.doors.indexOf(i);
    if (index >= 0 && open(i, 3, true)) doorway(x, 72, index);
    else if (open(i, 3) && !beside(s.doors) && i !== s.me.locker.x)
      bank(x, 18, 130 + n);
    if (open(i, 22, true) && south.includes(i)) doorway(x, 528, index);
    if (open(i, 26)) bank(x, 648, 720 + n);

    // Each partition is one full-size bank visible from either corridor.
    // Reserve the ends for the side-facing lockers at each intersection.
    if (spines.some((col) => Math.abs(col - i) <= 4)) continue;
    if (open(i, 9) || open(i, 13)) bank(x, 249, 530 + n);
    if ((open(i, 17) || open(i, 22)) && !beside(south)) bank(x, 453, 630 + n);
  }
  for (const [index, col] of spines.entries()) {
    const mid = col * 24 + 12;
    for (const [row, name] of [
      [6, s.hall.wings[index]],
      [15, "Cross Hall"],
      [24, "South Hall"],
    ]) {
      if (!open(col, row) || (row === 15 && !floor(col + 3, row))) continue;
      const y = row * 24 - 40;
      box(mid - 52, y, 104, 16, color);
      label(name.toUpperCase(), mid, y + 12, paper, 10);
      r(mid - 48, y + 3, 3, 10, gold);
      r(mid + 45, y + 3, 3, 10, gold);
    }
    for (let j = 10; j <= 21; j++)
      for (const side of [-1, 1]) {
        if (!open(col + side * 2, j) || floor(col + side * 3, j)) continue;
        const x = mid + (side < 0 ? -96 : 60),
          y = j * 24;
        if (!fits(x, y, 36, 24)) continue;
        box(x, y, 36, 24, era ? color : j % 2 ? "#5fbab0" : "#43a29e");
        r(x + 3, y + 2, 30, 2, "#98edd7");
        for (let k = 0; k < 3; k++) r(x + 5, y + 6 + 3 * k, 6, 1, ink);
        box(x + 14, y + 6, 18, 10, paper);
        label(
          800 + index * 24 + (side > 0 ? 12 : 0) + j,
          x + 23,
          y + 14,
          ink,
          8,
        );
        r(x + 7, y + 16, 4, 4, ink);
        r(x + 8, y + 16, 1, 3, gold);
      }
  }
}
function renderFloor(s, p, offset, top, width, height, open, memory) {
  const start = Math.floor(offset / 24);
  for (let i = start; i <= start + Math.ceil(width / 24); i++)
    for (
      let j = Math.max(3, Math.floor(top / 24));
      j <= Math.floor((top + height) / 24);
      j++
    ) {
      if (p.room ? i > 16 || j > 9 : !open(i, j)) continue;
      let x = i * 24,
        y = j * 24;
      const floors = {
        paper: ["#dfc184", "#e4ce9e"],
        flip: ["#afcec3", "#e4e8cd"],
        modern: ["#b8cbe1", "#ece0c9"],
      };
      r(
        x,
        y,
        24,
        24,
        (floors[s.hall.era] || ["#ffe6b5", "#ffd99a"])[(i + j) & 1],
      );
      r(x, y, 24, 1, "#ebbc86");
      r(x, y, 1, 24, "#ebbc86");
      r(x + 3, y + 3, 6, 1, paper);
    }
  if (p.room) hall(p.room, s.rooms, s.hall, s.doors);
  else hallway(s, offset, top, width, height, open);
  if (
    p.room ||
    !p.locker ||
    !(memory ? open(p.locker.x, 3) : canSee(p, p.locker.x, 3))
  )
    return [];
  const x = p.locker.x * 24 + 12,
    right = offset + width,
    bottom = top + height;
  const full = top <= 5 && bottom >= 72 && x - 12 >= offset && x + 12 <= right;
  if (
    !full &&
    (memory || x + 10 <= offset || x - 10 >= right || top >= 66 || bottom <= 5)
  )
    return [];
  // Return the actual drawn rectangles for canvas taps, including the inset tag.
  const hits = [];
  if (full) {
    box(
      x - 10,
      17,
      20,
      49,
      { Blue: "#4c9cde", Mint: "#71d4ba", Coral: "#ff8675", Plum: "#b795eb" }[
        p.locker.theme
      ],
    );
    hits.push([x - 10, 17, 20, 49]);
    for (let j = 0; j < 3; j++) r(x - 6, 22 + j * 3, 12, 1, ink);
    r(x + 4, 42, 4, 7, ink);
    if (!memory && !p.locker.read) {
      box(x - 9, 33, 18, 11, paper);
      label("✉", x, 42, ink, 12);
    }
  }
  const tag = Math.min(
    Math.floor(right) - 16,
    Math.max(Math.ceil(offset) + 16, x),
  );
  const y = full
    ? 5
    : Math.min(Math.floor(bottom) - 14, Math.max(Math.ceil(top) + 1, 5));
  box(tag - 15, y, 30, 13, gold);
  label("#" + p.locker.number, tag, y + 10);
  hits.push([tag - 15, y, 30, 13]);
  return hits;
}

// Render at the original pixel density. Magnification happens after perception.
function layer(size) {
  const image = document.createElement("canvas");
  image.width = image.height = size;
  return image.getContext("2d");
}
let scene, mid, far, softMask, farMask, edge;
function fade(ctx, from, to, color) {
  const gradient = ctx.createRadialGradient(336, 336, from, 336, 336, to);
  gradient.addColorStop(0, "transparent");
  gradient.addColorStop(1, color);
  return gradient;
}
function perception() {
  if (!mid) {
    mid = layer(672);
    far = layer(672);
    softMask = fade(mid, 75, 144, "black");
    farMask = fade(far, 135, 224, "black");
    edge = fade(scene, 94, 303, "#211e35");
    edge.addColorStop(0.64, "#29214057");
  }

  for (const g of [mid, far]) {
    g.save();
    g.clearRect(0, 0, 672, 672);
    if ("filter" in g) {
      g.filter = g === mid ? "blur(1.45px)" : "blur(2.7px)";
      g.drawImage(scene.canvas, 0, 0);
      g.filter = "none";
    } else {
      // Soft full-resolution taps for browsers without Canvas filters.
      const d = g === mid ? 1.5 : 3;
      let n = 0;
      for (const dx of [-d, 0, d])
        for (const dy of [-d, 0, d]) {
          g.globalAlpha = 1 / ++n;
          g.drawImage(scene.canvas, dx, dy);
        }
      g.globalAlpha = 1;
    }
    g.globalCompositeOperation = "destination-in";
    g.fillStyle = g === mid ? softMask : farMask;
    g.fillRect(0, 0, 672, 672);
    g.restore();
  }
  scene.drawImage(mid.canvas, 0, 0);
  scene.drawImage(far.canvas, 0, 0);
  scene.fillStyle = edge;
  scene.fillRect(0, 0, 672, 672);
}
function paint(canvas, s, now, target, partner, view) {
  const p = s.me,
    height = p.room ? 240 : 312;
  if (canvas.height !== height) canvas.height = height;
  const { left: offset, top, zoom, eyeX, eyeY } = view;
  const width = 408 / zoom,
    depth = height / zoom;
  scene ??= layer(672);
  c = scene;
  r(0, 0, 672, 672, "#211e35");
  c.save();
  c.translate(336 - eyeX, 336 - eyeY);
  const visible = (x, y) => canSee(p, x, y, 13);
  const lockerHits = p.room
    ? renderFloor(s, p, 0, 0, 408, 240, visible, false)
    : renderFloor(s, p, offset, top, width, depth, visible, false);
  if (target && target.room === p.room && canSee(p, target.x, target.y)) {
    const x = target.x * 24 + 12,
      y = target.y * 24 + 12;
    for (const dx of [-1, 1])
      for (const dy of [-1, 1]) {
        r(x + dx * 8 - 2, y + dy * 8 - 2, 5, 5, ink);
        r(x + dx * 8 - 1, y + dy * 8 - 1, 3, 3, "#71ffe0");
      }
  }
  for (const q of [...s.students, ...s.people, p].filter(
    (q) => q.room === p.room,
  )) {
    if (q !== p && !canSee(p, q.x, q.y)) {
      pos.delete(q.id);
      continue;
    }
    let x = q.x * 24 + 12,
      y = q.y * 24 + 13,
      prev = pos.get(q.id) || { x, y };
    if (prev.room === p.room && Math.hypot(x - prev.x, y - prev.y) < 49) {
      x = prev.x + (x - prev.x) * 0.24;
      y = prev.y + (y - prev.y) * 0.24;
    }
    if (q === p && !p.room) {
      x = eyeX;
      y = eyeY;
    }
    pos.set(q.id, { room: p.room, x, y });
    const other =
      partner && (q === p ? partner : q.id === partner.id ? p : null);
    if (other && other.x === q.x && other.y === q.y) x += q === p ? 10 : -10;
    let walking = Math.abs(prev.x - x) + Math.abs(prev.y - y) > 0.15;
    kid(
      x,
      y + (Math.sin(now / 370 + q.x) > 0 ? 1 : 0),
      q.look,
      walking ? Math.round(Math.sin(now / 48)) : 0,
      other && {
        x: other.x - q.x || (other.y === q.y ? (q === p ? -1 : 1) : 0),
        y: other.y - q.y,
      },
    );
    if (
      other ||
      (q !== p && Math.hypot(q.x - p.x, q.y - p.y) >= 3.9) ||
      x < offset ||
      x >= offset + 408 / zoom
    )
      continue;
    let text =
        q === p
          ? "YOU · " + modeLabel(q.mode).toUpperCase()
          : q.name + (q.mode === "NPC" ? "" : ` · ${modeLabel(q.mode)}`),
      width = text.length * 5 + 6,
      ax = Math.min(
        offset + 408 / zoom - 2 - width / 2,
        Math.max(offset + width / 2 + 2, x),
      );
    if (q === p && y - top < depth - 20) y += 40;
    box(ax - width / 2, y - 31, width, 12, q === p ? gold : ink);
    label(text, ax, y - 22, q === p ? ink : paper, 8);
    if (q.mode === "NPC" && p.helped[q.id] === s.day)
      label("♥", x + 10, y - 9, pink, 12);
  }
  c.restore();
  if (!p.room) perception();
  c = canvas.getContext("2d");
  c.imageSmoothingEnabled = zoom < 1;
  r(0, 0, 408, height, "#211e35");
  c.drawImage(
    scene.canvas,
    (eyeX - 336 - offset) * zoom,
    (eyeY - 336 - top) * zoom,
    672 * zoom,
    672 * zoom,
  );
  return lockerHits;
}
// Prologue: use the same palette and actors as the playable hall.
function stage(canvas, scene, speaker, t) {
  c = canvas.getContext("2d");
  const beat = Math.floor(t * 6),
    step = beat % 2 ? 1 : -1;
  const sky = "#9adbdc",
    grass = "#6eaf80",
    wood = "#ce8057";
  function actor(x, y, look, role, walking = false, scale = 2) {
    const active = role && role === speaker;
    c.save();
    c.translate(Math.round(x), y - (active && beat % 4 === 1 ? 2 : 0));
    c.scale(scale, scale);
    kid(0, 0, look, walking ? step : 0);
    if (role === "Johnson") {
      r(-7, -15, 14, 4, ink);
      r(-5, -16, 10, 2, ink);
      r(-5, -2, 10, 5, ink);
      label("H", 0, 3, paper, 6);
    } else if (role === "Principal" || role === "Tommy") {
      r(-6, -9, 12, 3, ink);
      r(-5, -8, 3, 1, sky);
      r(2, -8, 3, 1, sky);
      if (role === "Principal") r(-6, -14, 12, 4, "#cebec9");
    } else if (role === "Kid in the cap") {
      r(-7, -14, 14, 4, teal);
      r(-8, -11, 10, 2, paper);
    } else if (role === "May") {
      r(-5, -9, 10, 3, ink);
      r(-4, -8, 3, 1, paper);
      r(1, -8, 3, 1, paper);
    } else if (role === "Ashley") {
      r(-7, -14, 14, 4, ink);
      r(-8, -12, 3, 14, ink);
      r(5, -12, 3, 14, ink);
    } else if (role === "Quarterback") {
      r(-5, -2, 10, 5, paper);
      label("12", 0, 3, ink, 6);
    }
    if (active)
      for (let j = 0; j < 3; j++) r(j - 3, j - 22, 6 - 2 * j, 1, gold);
    c.restore();
  }
  function tree(x, y) {
    r(x - 4, y - 45, 8, 45, "#78485a");
    for (let j = 0; j < 3; j++) {
      r(x - 27 + j * 6, y - 53 - j * 10, 54 - j * 12, 26, "#357767");
      r(x - 27 + j * 6, y - 53 - j * 10, 45 - j * 12, 16, grass);
    }
  }
  function crowd(y, moving = false) {
    for (let j = 0; j < 3; j++)
      for (let i = -2; i < 20; i++) {
        const n = i + 2 + j * 19;
        kid(
          i * 19 + (j % 2) * 9 + (moving ? (t * 33) % 19 : 0),
          y + j * 15 + ((beat + n) % 3),
          n % 4,
          moving ? step : 0,
        );
      }
  }
  r(0, 0, 320, 160, sky);
  if (scene === "office") {
    r(0, 0, 320, 115, "#ddab87");
    r(0, 110, 320, 50, "#915665");
    for (let x = 0; x < 320; x += 32) r(x, 112, 2, 48, "#744663");
    for (let x = 110; x < 225; x += 39) {
      box(x, 10, 38, 57, sky);
      r(x + 2, 49, 34, 16, grass);
      r(x, 31, 38, 2, paper);
    }
    box(10, 13, 72, 34, ink);
    label("EVILLE MIDDLE", 46, 28, gold);
    label("OFFICE", 46, 40, paper, 7);
    plant(287, 113);
    actor(94, 105, 0, "Principal", false, 3);
    actor(225, 114, 1, "Johnson", false, 3);
    box(43, 111, 142, 40, wood);
    box(39, 106, 150, 9, "#ffbe76");
    box(109, 101, 40, 6, paper);
    box(56, 91, 29, 15, teal);
    label("E", 70, 102, paper);
    return;
  }
  if (scene === "gym") {
    r(0, 0, 320, 160, "#d98d5b");
    r(0, 0, 320, 88, "#534072");
    for (let i = 0; i < 320; i += 40) {
      box(i, 0, 40, 26, teal);
      label("★", i + 20, 17, gold, 13);
    }
    box(84, 4, 152, 34, ink);
    label("EVILLE MIDDLE", 160, 19, paper, 14);
    label("CHAMPIONSHIP FRIDAY", 160, 31, gold, 8);
    crowd(49);
    r(0, 93, 320, 4, paper);
    r(158, 97, 4, 63, paper);
    actor(72, 128, 2, "Quarterback", false, 2.7);
    actor(230, 128, 0, "Principal", false, 2.7);
    box(205, 126, 50, 34, wood);
    label("E", 230, 149, paper, 18);
    return;
  }
  r(0, 69, 320, 91, grass);
  if (scene === "walk") {
    for (let x = 0; x < 340; x += 104) {
      box(x, 32, 83, 60, "#ffe0a6");
      for (let i = 0; i < 7; i++)
        r(x - 5 + 5 * i, 30 - 4 * i, 93 - 10 * i, 5, "#995065");
      box(x + 13, 48, 23, 21, sky);
      box(x + 45, 52, 20, 40, teal);
      tree(x + 87, 95);
    }
    r(0, 110, 320, 44, "#f5ccaa");
    for (let i = 0; i < 320; i += 46) r(i, 110, 2, 44, wood);
    actor(87 + Math.min(111, t * 46), 128, 3, "Ashley", t < 2.4, 2.8);
    return;
  }
  box(54, 21, 212, 60, wood);
  box(119, 10, 82, 71, "#f1c495");
  for (let i = 0; i < 10; i++) box(65 + i * 19, 35, 15, 18, sky);
  box(137, 56, 46, 25, ink);
  label("EVILLE MIDDLE", 160, 26, ink, 10);
  tree(27, 86);
  tree(296, 86);
  if (scene === "exit") {
    r(0, 101, 320, 59, "#ecc28e");
    crowd(89, true);
    crowd(133, true);
    actor(50 + t * 34, 138, 1, "Johnson", true);
    actor(96 + t * 34, 141, 2, "Quarterback", true);
    return;
  }
  crowd(80);
  r(0, 114, 320, 46, "#428675");
  r(0, 137, 320, 23, "#315b60");
  [
    "Johnson",
    "Quarterback",
    "May",
    "Tommy",
    "Kid in the cap",
    "Student",
    "Allen",
  ].forEach((role, i) => {
    const x = 22 + 46 * i;
    actor(x, 129 + (i % 2) * 11, [1, 2, 3, 1, 2, 3, 0][i], role, false, 2);
    if (scene === "phones" && t > i * 0.21) {
      box(x + 9, 108, 12, 20, ink);
      r(x + 11, 110, 8, 14, sky);
    }
  });
}
// Both map entry points share the same explored-only view. Return hit rectangles in CSS pixels, not device pixels.
function drawAtlas(canvas, data, center, here, zoom, t, selected, look, s) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  c = canvas.getContext("2d");
  const X = (x) => Math.round(w / 2 + (x - center.x) * zoom),
    Y = (y) => Math.round(h / 2 + (y - center.y) * zoom);
  r(0, 0, w, h, "#101124");
  for (let a = -34; a <= 50; a += 3)
    for (let b = 0; b <= 30; b += 3) r(X(a), Y(b), 2, 2, "#232840");
  if (zoom >= 22) {
    const scale = zoom / 24,
      left = center.x * 24 + 12 - w / (2 * scale),
      top = center.y * 24 + 12 - h / (2 * scale);
    const doors = new Set(
      data.places
        .filter((p) => p.room !== "locker")
        .map((p) => `${p.x},${p.y}`),
    );
    c.save();
    c.scale(scale, scale);
    c.translate(-left, -top);
    renderFloor(
      s,
      { room: 0, locker: s.me.locker },
      left,
      top,
      w / scale,
      h / scale,
      (x, y, door = false) => (door ? doors : data.seen).has(`${x},${y}`),
      true,
    );
    c.restore();
  } else
    for (const [a, b] of data.tiles) {
      const x = X(a - 0.5),
        y = Y(b - 0.5),
        size = Math.ceil(zoom);
      r(x, y, size, size, (a + b) % 2 ? "#ffe0a8" : "#facf92");
      if (!floor(a, b - 1)) r(x, y, size, 3, "#529cc0");
      if (!floor(a, b + 1)) r(x, Y(b + 0.5) - 3, size, 3, "#529cc0");
      if (!floor(a - 1, b)) r(x, y, 3, size, teal);
      if (!floor(a + 1, b)) r(X(a + 0.5) - 3, y, 3, size, teal);
    }
  const pins = [];
  for (const place of data.places) {
    const u = X(place.x),
      y = Y(place.y),
      v = y - (zoom < 7 ? 14 : 24);
    const active = selected?.x === place.x && selected.y === place.y;
    const color = active || place.room === "locker" ? gold : "#92e1d1";
    r(u - 1, v, 3, y - v, ink);
    box(u - 4, y - 4, 9, 9, color);
    if (zoom < 7) {
      const size = place.room === "locker" ? 7 : 5;
      box(u - Math.floor(size / 2), v - 5, size, 10, color);
      pins.push({
        u,
        v,
        height: 10,
        width: Math.min(12, zoom * (place.room === "locker" ? 1 : 2)),
        place,
      });
      continue;
    }
    box(u - 8, v - 9, 17, 18, ink);
    box(u - 6, v - 7, 13, 14, color);
    if (place.room === "locker") {
      for (let i = 0; i < 3; i++) r(u - 3, v - 5 + i * 2, 7, 1, ink);
      r(u + 2, v + 2, 2, 3, ink);
    } else {
      r(u - 4, v - 4, 9, 5, "#447395");
      r(u + 2, v + 2, 2, 2, ink);
    }
    pins.push({ u, v, height: 12, width: Math.min(17, zoom * 2), place });
    if (active || zoom >= 12) {
      const text = place.name,
        width = text.length * 6 + 10;
      const left = Math.max(1, Math.min(w - width - 1, u - width / 2));
      if (u < 0 || u > w) continue;
      const top =
        v -
        28 -
        (place.room === "locker" ? 36 : (Math.floor(place.x / 4) & 1) * 18);
      box(left, top, width, 16, color);
      label(text, left + width / 2, top + 12, ink, 10);
      pins.push({
        u: left + width / 2,
        v: top + 8,
        width: width / 2,
        height: 9,
        place,
      });
    }
  }
  if (selected) {
    const cx = X(selected.x),
      cy = Y(selected.y);
    for (const [radius, color] of [
      [13, ink],
      [11, gold],
    ]) {
      c.beginPath();
      c.arc(cx, cy, radius, 0, Math.PI * 2);
      c.lineWidth = 3;
      c.strokeStyle = color;
      c.stroke();
    }
    box(cx - 3, cy - 3, 7, 7, gold);
  }
  const x = X(here.x),
    y = Y(here.y);
  c.beginPath();
  c.arc(x, y - 3, 13 + 2 * Math.sin(t / 200), 0, Math.PI * 2);
  c.lineWidth = 2;
  c.strokeStyle = pink;
  c.stroke();
  kid(x, y, look);
  return pins;
}
const rooms = [
  "Sunbeam Hall",
  "Art studio",
  "Cafeteria",
  "Office",
  "Science lab",
  "Gymnasium",
  "Athletic locker room",
  "Field house",
  "Courtyard",
  "Library",
  "Homeroom",
  "Math room",
  "Computer lab",
  "Makerspace",
  "Music room",
  "Auditorium",
  "Newsroom",
  "Student commons",
  "School store",
  "Market",
  "Venture center",
];
const layout = {
  min: -32,
  max: 48,
  wings: [
    "Athletics",
    "Academic wing",
    "Sunbeam Hall",
    "Creative wing",
    "Student plaza",
  ],
  signs: [
    "ART",
    "LUNCH",
    "OFFICE",
    "LAB",
    "GYM",
    "PE GEAR",
    "FIELD",
    "GARDEN",
    "LIBRARY",
    "CLASS",
    "MATH",
    "CODE",
    "MAKE",
    "MUSIC",
    "STAGE",
    "PRESS",
    "COMMONS",
    "STORE",
    "MARKET",
    "VENTURE",
  ],
};

const doors = [0, -32, -16, 16, 32].flatMap((start) =>
  [2, 6, 10, 14].map((x) => start + x),
);

const $ = (id) => document.getElementById(id),
  players = ["Jerome", "Pico", "Maple"],
  looks = [0, 2, 1],
  colors = ["#ffbc74", "#87e2e5", "#eca5c6"];
const themesByTag = {
  absence: "The Empty Chair",
  line: "Eleven in Line",
  clock: "Five Minutes Apart",
  promise: "A Promise Is a Promise",
  press: "In Black and White",
  question: "What Really Happened?",
  chair: "The Front Row",
  class: "Same Old Lesson",
  poster: "Room to Run",
  ballot: "One More Vote",
  shirt: "The Price of a Shirt",
};
const pad = (n) => String(Math.floor(n)).padStart(2, "0"),
  time = (m) =>
    `${Math.floor(m / 60) % 12 || 12}:${pad(m % 60)} ${m < 720 ? "AM" : "PM"}`,
  duration = (n) => `${Math.floor(n / 60)}:${pad(n % 60)}`;
function themeOf(ep) {
  const scores = {};
  for (const e of ep.events) scores[e[3]] = (scores[e[3]] || 0) + 1;
  return themesByTag[
    Object.keys(scores).sort((a, b) => scores[b] - scores[a])[0]
  ];
}
function artPanel(i, day, kind = "cover", mood = 0) {
  const id = "grad" + ++seq,
    night = day === 4,
    skin = ["#f8ad79", "#ffd09b", "#a85f45"][i],
    shade = ["#d67b60", "#dd8962", "#803d3d"][i],
    hair = ["#43263c", "#9b432e", "#222138"][i],
    tee = ["#eb5863", "#ffc250", "#45c7b0"][i],
    line = "#201c37",
    shadeSky = ["#894f70", "#467789", "#794989"][i],
    sun = night ? "#77ddde" : ["#ffab69", "#f7d58e", "#ec9ca5"][i];
  const eyes = (x, y) =>
    `<g transform="translate(${x} ${y})"><path d="M-19 4 Q-4 -11 17 0 Q7 16 -12 11Z" fill="#fff7e8"/><ellipse cx="-5" cy="4" rx="7" ry="9" fill="${line}"/><circle cx="-7" cy="1" r="2.4" fill="white"/><path d="M-19 4 Q-5 -11 17 0" fill="none" stroke="${line}" stroke-width="3"/></g>`;
  const face = `<g transform="translate(${kind === "cover" ? 735 : kind === "thumb" ? 526 : 505} ${kind === "thumb" ? 204 : 213}) rotate(${i === 2 ? -4 : 3}) scale(${kind === "thumb" ? 1.25 : 1.13})" stroke-linejoin="round">
 ${i === 2 ? `<circle cx="-72" cy="-92" r="51" fill="${hair}" stroke="${line}" stroke-width="5"/><circle cx="82" cy="-96" r="50" fill="${hair}" stroke="${line}" stroke-width="5"/><path fill="#ffbd58" d="M-94 -65L-57 -106L-45 -85L-76 -51Z M55 -96L91 -65L81 -53L45 -78Z"/>` : ""}
 <path d="M-207 245L-187 166Q-178 128 -70 109L-30 97L50 94L103 109Q162 117 185 160L219 240" fill="${tee}" stroke="${line}" stroke-width="6"/><path d="M-70 109L-41 184L0 146L40 183L81 105L50 97L-36 97Z" fill="#ffefd5" stroke="${line}" stroke-width="5"/><path d="M-17 164L0 146L16 164L11 180L22 230H-18L-9 181Z" fill="${line}"/><path d="M-29 70L-29 117L0 144L39 109L39 62Z" fill="${shade}" stroke="${line}" stroke-width="5"/>
 <path d="M-90 -39Q-114 -4 -91 17L-90 45Q-84 75 -26 96Q-3 106 25 92L70 62Q117 58 106 16Q104 4 87 9L90 -62Q0 -155 -90 -39Z" fill="${skin}" stroke="${line}" stroke-width="6"/>
 <path d="M59 -18L73 25L56 56Q35 86 -18 94L-3 98L28 88L68 59Q98 57 103 30Q105 8 88 14L73 23L74 -12Z" fill="${shade}"/><path d="M80 25Q99 12 90 39M-24 16L-31 32L-21 36" fill="none" stroke="${line}" stroke-width="3.5" stroke-linecap="round"/>
 <path d="M-94 -1L-113 -65L-97 -60L-92 -93L-81 -88Q-63 -123 -24 -117Q45 -144 91 -88L101 -91L98 -66L111 -69L92 9L72 23L65 -25L47 -48L25 -39L29 -57L-20 -31L-13 -50L-69 -29L-63 -45L-85 -29Z" fill="${hair}" stroke="${line}" stroke-width="6"/>
 <path d="M-80 -76Q-10 -118 51 -91M-39 -67L-6 -83" fill="none" stroke="#fff5c9" opacity=".19" stroke-width="8"/>
 ${i === 1 ? `<path d="M-101 -55Q-61 -131 25 -119Q87 -113 100 -59L86 -31Q20 -76 -101 -55Z" fill="#e75255" stroke="${line}" stroke-width="5"/><path d="M-52 -64Q-98 -72 -148 -51L-138 -41L-64 -45L37 -53Q6 -64 -52 -64Z" fill="#df414d" stroke="${line}" stroke-width="5"/><path d="M-15 -109L-8 -83L-25 -76" stroke="#fda270" fill="none" stroke-width="4"/>` : ""}
 ${eyes(-60, 1)}${eyes(14, 3)}<path d="M-81 -13L-46 ${mood ? -24 : -17} M-4 ${mood ? -18 : -11}L32 -21" stroke="${line}" fill="none" stroke-width="6" stroke-linecap="round"/>
 <path d="${mood ? "M-34 56 Q-16 70 6 52" : "M-32 61 Q-14 52 2 57"}" fill="none" stroke="${line}" stroke-linecap="round" stroke-width="4"/><path d="M-78 25l17 2 M18 26l22 -2" stroke="#ef6863" stroke-width="8" stroke-linecap="round" opacity=".59"/>
 <path d="M-173 150L-116 130L-90 247H-143ZM114 120L141 129L134 243H94Z" fill="${line}" opacity=".8"/><path d="M-106 128L-96 186M145 135L140 175" stroke="#fff3d9" stroke-width="4" opacity=".6"/>
 </g>`;
  const lockers = Array.from(
    { length: 10 },
    (_, n) =>
      `<g transform="translate(${n * 107 - 15} 97)"><rect width="103" height="300" rx="4" fill="${n % 2 ? "#39375b" : "#4a4068"}" stroke="#24203f" stroke-width="5"/><path d="M25 28h50M25 39h50M25 50h50M80 118v54" stroke="#211f39" stroke-width="6"/><rect x="39" y="72" width="23" height="11" fill="#e8c1a1"/></g>`,
  ).join("");
  return `<div class="artwork"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 400" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".72" y2="1"><stop stop-color="${shadeSky}"/><stop offset="1" stop-color="${sun}"/></linearGradient><pattern id="dots${id}" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".8" fill="black" opacity=".17"/></pattern></defs><rect width="1000" height="400" fill="url(#${id})"/><circle cx="690" cy="127" r="100" fill="#ffecb1" opacity=".76"/><path d="M0 110L1000 49V80L0 165Z" fill="#231d37"/><g transform="skewY(-4) translate(0 50)" opacity=".78">${lockers}</g>
 <g transform="translate(${kind === "cover" ? 470 : 236},143) rotate(-7)"><rect width="128" height="165" fill="#251e39" opacity=".3"/><rect width="123" height="157" fill="#fff1ce"/><rect x="12" y="14" width="99" height="45" fill="#ca4151"/><text x="61" y="45" text-anchor="middle" font-size="28" fill="white" font-family="sans-serif" font-weight="900">${day === 4 ? "NEWS" : day === 1 ? "★ MS" : "VOTE"}</text><path d="M13 72H107M13 88H88M13 104H107M13 120H98M13 136H56" fill="none" stroke="#4f4360" stroke-width="6"/><rect x="35" y="-9" width="51" height="19" fill="#f7d583" opacity=".88"/></g>
 <path d="M750 0H900L580 400H380ZM925 0H965L730 400H670Z" fill="#ffe2b4" opacity=".16"/><rect width="1000" height="400" fill="url(#dots${id})"/>${face}</svg></div>`;
}
let seq = 0,
  series = 0,
  season = 2,
  current,
  watch = false,
  playing = false,
  raw = false,
  playhead = 0,
  pace = 1,
  previousScene = "",
  lastTick = performance.now(),
  toastTimer;
const profile = privateView ? "My Replay" : "Public TV";
const main = $("main");
const openDay = (ep) => ep.s === 2 && ep.d === 4;
const code = (ep) => `S${pad(ep.s)} E${pad(ep.d)}`;
const key = (ep) => `${ep.i}/${ep.s}/${ep.d}`;
const title = (ep) => themeOf(ep);
const match = (i, s, d) =>
  episodes.find((v) => v.i === i && v.s === s && v.d === d);
let advanced = false;
const featured = () => match(series, season, season === 2 ? 3 : 1);
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (x) => "&#" + x.charCodeAt(0) + ";");
const button = (a, t, cls = "") =>
  `<button class="${cls}" data-do="${a}">${t}</button>`;
function readLocal(k, defaultVal) {
  try {
    return JSON.parse(localStorage.getItem("wems-" + k)) ?? defaultVal;
  } catch {
    return defaultVal;
  }
}
function store(k, x) {
  try {
    localStorage.setItem("wems-" + k, JSON.stringify(x));
    return true;
  } catch {
    return false;
  }
}
const followed = new Set(
  [0, 1, 2].filter((i) => readLocal("tv", [])?.includes?.(i)),
);
function toast(t) {
  $("toast").hidden = false;
  $("toast").textContent = t;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 3100);
}
function avatar() {
  for (const el of document.querySelectorAll(".avatar")) {
    c = el.getContext("2d");
    c.scale(3, 3);
    r(0, 0, 26, 26, colors[+el.dataset.i]);
    kid(13, 17, looks[+el.dataset.i]);
  }
}
function seriesBar() {
  return `<div class=switch>${players.map((n, i) => button("series:" + i, `<canvas data-i="${i}" width=78 height=78 class=avatar></canvas>${n}`, `who ${i === series ? "on" : ""}`)).join("")}<span class=kicker>EVILLE MIDDLE &nbsp; / &nbsp; CHANNEL 06</span></div>`;
}
function followBtn() {
  return button(
    "follow",
    followed.has(series) ? "✓ Following" : "+ Follow",
    "secondary",
  );
}
function tile(ep, different = false) {
  return button(
    "play:" + key(ep),
    `<span class=thumb>${artPanel(ep.i, ep.d, "thumb", ep.d === 1)}<span class=tag>${different ? players[ep.i] : code(ep)}</span><span class=stamp>${openDay(ep) ? "● In progress" : duration(lengthOf(ep))}</span></span><h3>${title(ep)}</h3><small>${different ? code(ep) + " · " + players[ep.i] : ep.date}</small>`,
    "tile",
  );
}
function choices(ep) {
  return `<div class="row heading"><h2>Same day, three perspectives</h2><span class=kicker>${code(ep)}</span></div><div class="tiles compare">${[0, 1, 2].map((i) => tile(match(i, ep.s, ep.d), true)).join("")}</div>`;
}
function menu() {
  document.body.style.setProperty("--tone", colors[series]);
  $("strip").innerHTML = privateView
    ? "<strong>REPLAY DEMO</strong> &nbsp; Public sample · No real user records"
    : "<strong>PUBLIC PREVIEW</strong> &nbsp; Fictional series · No sign-in needed";
  $("links").innerHTML =
    button("home", "Browse", location.hash === "#following" ? "" : "selected") +
    (privateView
      ? button("notes", "Thoughts")
      : button(
          "following",
          `Following${followed.size ? " · " + followed.size : ""}`,
          location.hash === "#following" ? "selected" : "",
        ));
  $("footer").innerHTML =
    `MegaSchool TV &nbsp; / &nbsp; ${privateView ? "Personal demo · Thoughts stay in this browser." : "Public edition · Only sample published scenes. Following stays in this browser."} <br>Prototype · Fictional calendar and scripted samples · Silent playback · <a href="https://github.com/GuyWhoKnowsTheGuy/MegaSchool/tree/2864f97e8ca5d02cd616d819d0e19cbbfb6dab91" target="_blank" rel="noopener">MegaSchool art · AGPL-3.0-only</a>`;
}
function home() {
  const ep = featured();
  main.innerHTML =
    (privateView
      ? '<div class="row subhead"><b>Jerome’s personal archive</b><small>EVILLE · 06</small></div>'
      : seriesBar()) +
    `<div class=hero><div class=cover>${artPanel(series, ep.d)}</div><div class=stamp>✓ Final cut</div><div class=heroCopy><div class=eyebrow>${players[series]} &nbsp; / &nbsp; ${code(ep)} &nbsp; / &nbsp; Grade ${ep.s + 5}</div><h1>${title(ep)}</h1><p>${ep.desc}</p><div class=actions>${button("play:" + key(ep), "▶ &nbsp;Watch The Episode", "main")}${privateView ? button("raw:" + key(ep), "Unedited Replay", "secondary") : followBtn()}</div><div class=meta>${ep.date} &nbsp; · &nbsp; ${duration(lengthOf(ep))} &nbsp; · &nbsp; Eville Middle</div></div></div>` +
    (privateView && season === 2
      ? `<div class=panel><h3>Last visit · Thursday at lunch</h3><p class=hint>Resume the school day at 11:45 AM, or watch the edited episode above.</p>${button("since", "Watch from last visit", "secondary")}</div>`
      : privateView
        ? ""
        : choices(ep)) +
    `<div class="row heading"><h2>${players[series]}’s episodes</h2><select id=season aria-label="School year">${[2, 1].map((s) => `<option value=${s} ${s === season ? "selected" : ""}>Season ${s} · Grade ${s + 5}</option>`).join("")}</select></div><div class="tiles archive">${episodes
      .filter((e) => e.i === series && e.s === season)
      .sort((a, b) => b.d - a.d)
      .map((e) => tile(e))
      .join(
        "",
      )}</div><p class=hint>Each school year is a season. Each school day is an episode. ${season === 2 ? "Friday’s story is still developing. Open E04 to advance the demo clock." : "Selected premiere from the first year."}</p>`;
  avatar();
  $("season").onchange = (e) => {
    season = +e.target.value;
    home();
  };
}
function following() {
  main.innerHTML =
    `<div class=heading><h2>Following</h2><p class=hint>Saved on this device, without an account.</p></div>` +
    (!followed.size
      ? `<div class=followingEmpty><h2>Who will you follow?</h2><p class=hint>Choose a series to get started.</p>${seriesBar()}</div>`
      : [...followed]
          .map(
            (i) =>
              `<div class="row heading"><h2>${players[i]}</h2>${button("unfollow:" + i, "Unfollow", "secondary tiny")}</div><div class=tiles>${[4, 3, 2].map((d) => tile(match(i, 2, d))).join("")}</div>`,
          )
          .join(""));
  avatar();
}
const scenesOf = (ep) =>
  ep.events.filter(
    (e) =>
      !["class", "question", "memory"].includes(e[3]) || ep.events.length <= 4,
  );
function lengthOf(ep) {
  return 4 + scenesOf(ep).reduce((n, e) => n + len(e), 0) + 5;
}
const len = (e) => Math.max(5, Math.ceil(e[4].length / 13) + 2);
function cuts() {
  let offset = 4;
  const a = [{ t: 0, stop: 4, intro: true }];
  for (const e of scenesOf(current)) {
    a.push({ t: offset, stop: offset + len(e), e });
    offset += len(e);
  }
  a.push({ t: offset, stop: offset + 5, end: true });
  return a;
}
const stampOf = (e) => (e[0] - 450) * 60;
const endOf = (ep) => (openDay(ep) ? (advanced ? 700 : 548) : 1020);
const total = () => (raw ? (endOf(current) - 450) * 60 : lengthOf(current));
const getPosition = () =>
  raw ? time(450 + playhead / 60) : duration(playhead);
function route() {
  document.body.classList.remove("watching");
  playing = watch = false;
  raw = false;
  const hash = location.hash.slice(1),
    parts = hash.split("/");
  if (parts[0] === "watch" || parts[0] === "raw") {
    const ep = match(+parts[1], +parts[2], +parts[3]);
    if (ep) {
      series = ep.i;
      season = ep.s;
      current = ep;
      menu();
      startPlayer(privateView && parts[0] === "raw", +parts[4] || 0);
      return;
    }
  }
  if (hash === "following" && !privateView) {
    menu();
    following();
    return;
  }
  if (hash === "notes" && privateView) {
    menu();
    notesPage();
    return;
  }
  if (parts[0] === "series" && players[+parts[1]] && !privateView) {
    series = +parts[1];
    season = parts[2] === "1" ? 1 : 2;
  }
  menu();
  home();
  window.scrollTo(0, 0);
}
function navigate(hash) {
  if (location.hash === "#" + hash) route();
  else location.hash = hash;
}
function watchScene() {
  if (!raw) return cuts().find((x) => playhead < x.stop) || cuts().at(-1);
  const e = current.events.filter((e) => stampOf(e) <= playhead).at(-1);
  if (e && playhead - stampOf(e) < 18) return { e, t: stampOf(e) };
  let m = 450 + playhead / 60,
    slot = dayPlan.filter((x) => m >= x[0]).at(-1);
  return {
    ambient: true,
    t: stampOf(slot),
    e: [slot[0], slot[1], players[series], "ordinary", slot[2]],
  };
}
const dayPlan = [
  [450, 0, "Arrival · Students gather in Cross Hall."],
  [480, 10, "Homeroom · Morning announcements."],
  [495, 0, "Passing period"],
  [500, 11, "Mathematics · The lecture continues."],
  [545, 0, "Passing period"],
  [550, 9, "English · Quiet reading."],
  [595, 0, "Passing period"],
  [600, 4, "Science · Lab period."],
  [645, 0, "Passing period"],
  [650, 15, "Social studies"],
  [695, 0, "Passing period"],
  [700, 2, "Lunch · The cafeteria fills up."],
  [730, 0, "Passing period"],
  [735, 5, "Physical education"],
  [780, 0, "Passing period"],
  [785, 1, "Art"],
  [830, 0, "Passing period"],
  [835, 12, "Computer science"],
  [875, 15, "Student assembly · Election speeches."],
  [888, 15, "Assembly · Closing remarks."],
  [900, 16, "After school · The newsroom."],
  [960, 17, "Student commons"],
  [1015, 0, "Heading home"],
];
function startPlayer(unedited = false, from = 0, run = true) {
  document.body.classList.add("watching");
  watch = true;
  playing = run;
  raw = unedited;
  playhead = Math.min(total(), Math.max(0, from));
  pace = raw ? 60 : 1;
  previousScene = "";
  lastTick = performance.now();
  window.scrollTo(0, 0);
  main.innerHTML = `<div class="row subhead screenTop">${button("home", "‹ &nbsp; " + players[series] + "’s series", "back")}<div class=switches>${privateView ? button("cut", "The Episode", raw ? "" : "selected") + button("all", "Unedited Replay", raw ? "selected" : "") : followBtn()}</div></div>
 <div class=player><div class=picture id=picture></div><div class=subtitle id=caption aria-live=polite></div><div class=transport><div class=progress><span id=elapsed></span><input id=scrub aria-label="Seek" type=range min=0 max=${total()} step=.05 value=0><span>${raw ? time(endOf(current)) : duration(total())}</span></div>
 <div class=actions>${button("prev", "‹ Back")}${button("toggle", "Pause", "main")}${button("next", "Next ›")}<select id=pace aria-label="Playback speed">${(raw ? [1, 2, 10, 60, 600] : [0.5, 1, 1.5, 2]).map((s) => `<option ${s === pace ? "selected" : ""} value=${s}>${s}×</option>`).join("")}</select>${raw ? button("bell", "Next bell", "secondary grow") : privateView ? button("original", "View original event", "secondary grow") : button("share", "Copy link", "secondary grow")}</div></div></div>
 <div class=subhead><div class=eyebrow>${players[series]} &nbsp; / &nbsp; ${code(current)} &nbsp; / &nbsp; ${openDay(current) ? (advanced ? "Developing · 11:40 AM" : "Developing · 9:08 AM") : "Final cut"}</div><h2 id=episodeTitle>${title(current)}</h2><p class=hint>${current.date} · ${raw ? "Private reconstruction, including ordinary time" : current.desc}</p></div>
 ${openDay(current) ? `<div class="row panel"><div><b class=mint>● Developing episode</b><p class=hint>${advanced ? "Lunch footage added. The cut now runs through 11:40 AM." : "Add the next witnessed moment to this morning’s cut."}</p></div>${advanced ? "" : button("develop", "Jump to lunch", "secondary")}</div>` : ""}<div id=rail></div>${privateView ? privateTools() : choices(current)}<div class="row heading"><h2>${raw ? "Event log" : "Scenes"}</h2><span class=kicker>${raw ? "PRIVATE" : "THE EPISODE"}</span></div><div class=list id=chapters></div>`;
  $("scrub").oninput = (e) => {
    playing = false;
    seek(+e.target.value);
  };
  $("pace").onchange = (e) => (pace = +e.target.value);
  const marks = raw
    ? current.events.map((e) => ({ e, t: stampOf(e) }))
    : cuts().filter((x) => x.e);
  $("chapters").innerHTML = marks
    .map((x) =>
      button(
        "jump:" + x.t,
        `<small>${time(x.e[0])} · ${rooms[x.e[1]]}</small>${esc(x.e[2])} · ${esc(x.e[4].slice(0, 43))}${x.e[4].length > 43 ? "…" : ""}`,
      ),
    )
    .join("");
  if (privateView) bindNotes();
  paintFrame();
}
function backdrop(item) {
  const el = $("picture"),
    e = item.e;
  if (!e) {
    el.innerHTML =
      artPanel(series, current.d, "thumb") +
      `<div class=credits><div class=eyebrow>WEMS 06 · ${code(current)}</div><h1>${item.intro ? title(current) : openDay(current) ? "To be continued…" : "End of broadcast"}</h1><b>${item.intro ? "A day with " + players[series] : "Featuring " + [...new Set([players[series], ...scenesOf(current).map((x) => x[2])])].join(" · ")}</b></div>`;
    return;
  }
  const face = players.indexOf(e[2]);
  const closeup =
    !raw &&
    face >= 0 &&
    [
      "absence",
      "promise",
      "question",
      "line",
      "clock",
      "shirt",
      "press",
    ].includes(e[3]) &&
    (e[3] === "absence" ? e[0] !== 875 : current.events.indexOf(e) % 2 !== 0);
  el.innerHTML =
    (closeup
      ? artPanel(
          face,
          current.d,
          "thumb",
          e[3] === "promise" && e[0] < 700 ? 1 : 0,
        )
      : "<canvas id=scene width=408 height=240></canvas>") +
    `<div class=letterbox></div><div class=sceneLabel>${time(e[0])} · ${rooms[e[1]]}</div>`;
}
function animate(item) {
  const el = $("scene");
  if (!el) return;
  const [, room, speaker, tag] = item.e,
    age = playhead - item.t;
  c = el.getContext("2d");
  c.imageSmoothingEnabled = false;
  r(0, 0, 408, 240, "#2e2744");
  const world = { me: { locker: { x: -8 } }, hall: layout, doors, rooms };
  renderFloor(world, { room }, 0, 0, 408, 240, (x, y) => floor(x, y), false);
  const walking = !room && item.ambient,
    step = walking ? Math.sign(Math.sin(playhead * 10)) : 0;
  function actor(n, x, y, scale, look) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    kid(0, 0, look, step);
    c.restore();
    box(x - 31, y - 16 * scale - 16, 62, 13, n === speaker ? gold : ink);
    label(n, x, y - 16 * scale - 6, n === speaker ? ink : paper, 9);
  }
  if (tag === "line")
    for (let k = 0; k < 7; k++) kid(29 + 46 * k, 187 + (k % 3) * 11, k % 4);
  if (room === 15) {
    for (let j = 0; j < 7; j++) {
      const x = 46 + j * 50;
      box(x, 177, 32, 18, "#ae6558");
      r(x + 3, 195, 4, 9, ink);
      r(x + 24, 195, 4, 9, ink);
      if (j !== 4) kid(x + 16, 175, j % 4);
      else {
        r(x + 19, 173, 9, 25, "#d6324b");
        r(x + 9, 172, 19, 6, "#ff4651");
      }
    }
  }
  if (room === 11) {
    box(135, 9, 139, 50, "#24544e");
    label("xX9+ @#7% ≠ ??", 204, 39, paper, 12);
  }
  const other = players.indexOf(speaker),
    pair = !item.ambient && speaker !== players[series];
  actor(
    players[series],
    walking ? 56 + (Math.round(age * 18) % 290) : pair ? 156 : 204,
    148 + Math.floor(Math.sin(age * 2)),
    3,
    looks[series],
  );
  if (pair)
    actor(
      speaker.split(" ").at(-1),
      253,
      143,
      3,
      other >= 0 ? looks[other] : 3,
    );
  if (item.ambient && room === 11) label("9q!%a 7@h! #X", 209, 84, ink, 11);
}
function paintFrame() {
  const item = watchScene(),
    e = item.e,
    k = [item.t, item.ambient, item.end].join(",");
  if (k !== previousScene) {
    previousScene = k;
    backdrop(item);
    $("caption").innerHTML =
      `<div class=eyebrow>${item.intro ? "Opening titles" : item.end ? "Channel 06" : item.ambient ? "School day" : esc(e[2])}</div><p>${item.intro ? esc(current.desc) : item.end ? (openDay(current) ? "The morning is still unfolding." : "That’s all for today at Eville Middle.") : esc(e[4])}</p>`;
    for (const button of $("chapters").children)
      button.classList.toggle(
        "selected",
        button.dataset.do === "jump:" + item.t && !item.ambient,
      );
    const orig = document.querySelector("[data-do=original]");
    if (orig) orig.disabled = !e;
    $("rail").innerHTML = item.end
      ? openDay(current)
        ? "<p class=hint>End of the developing cut. This is a sample, not a live stream.</p>"
        : button(
            "play:" +
              key(
                match(series, current.s, current.d + 1) || match(series, 2, 1),
              ),
            "Play next school day →",
            "main",
          )
      : "";
  }
  animate(item);
  $("elapsed").textContent = getPosition();
  $("scrub").value = playhead;
  $("scrub").setAttribute("aria-valuetext", getPosition());
  document.querySelector("[data-do=toggle]").textContent = playing
    ? "Pause"
    : playhead >= total()
      ? "Replay"
      : "Play";
}
function seek(t) {
  playhead = Math.max(0, Math.min(total(), t));
  if (playhead >= total()) playing = false;
  paintFrame();
}
function tick(now) {
  const dt = Math.min(0.25, (now - lastTick) / 1000);
  lastTick = now;
  if (watch && playing && !document.hidden) seek(playhead + dt * pace);
  requestAnimationFrame(tick);
}
function goStep(dir) {
  const marks = raw
    ? [0, ...current.events.map(stampOf), total()]
    : [...cuts().map((z) => z.t), total()];
  const dest =
    dir > 0
      ? marks.find((m) => m > playhead + 0.01)
      : marks.filter((m) => m < playhead - 0.3).at(-1);
  playing = false;
  seek(dest ?? (dir > 0 ? total() : 0));
}
function switchAt(unedited) {
  if (unedited === raw) return;
  const item = watchScene();
  let t = 0;
  if (unedited)
    t = item.e ? stampOf(item.e) : item.end ? (endOf(current) - 450) * 60 : 0;
  else
    t =
      cuts()
        .filter((x) => x.e && stampOf(x.e) <= playhead)
        .at(-1)?.t || 0;
  startPlayer(unedited, t, false);
}
window.addEventListener("hashchange", route);
document.addEventListener("keydown", (e) => {
  if (
    !watch ||
    ["TEXTAREA", "BUTTON", "INPUT", "SELECT"].includes(e.target.tagName)
  )
    return;
  if (e.code === "Space") {
    e.preventDefault();
    act("toggle");
  }
  if (e.key === "ArrowRight") act("next");
  if (e.key === "ArrowLeft") act("prev");
});
document.onclick = (e) => {
  const b = e.target.closest("[data-do]");
  if (b) act(b.dataset.do);
};
async function act(value) {
  const [a, v] = value.split(":");
  if (a === "develop" && !advanced) {
    advanced = true;
    for (const ep of episodes.filter(openDay))
      ep.events.push([
        700,
        2,
        players[ep.i],
        ["press", "scarf", "correction"][ep.i],
        [
          "I put the correction on Pico’s lunch tray. “Tell me about those eleven people.”",
          "Jerome sat down. I told him how long they’d been waiting.",
          "Across the lunchroom I saw them talking again. I couldn’t hear a word.",
        ][ep.i],
      ]);
    startPlayer(raw, raw ? stampOf(current.events.at(-1)) : cuts().at(-2).t);
    return;
  }
  if (a === "series") navigate("series/" + v);
  if (a === "home")
    navigate(privateView ? "home" : "series/" + series + "/" + season);
  if (a === "following" || a === "notes") navigate(a);
  if (a === "follow" || a === "unfollow") {
    const i = a === "follow" ? series : +v;
    if (followed.has(i)) followed.delete(i);
    else followed.add(i);
    const ok = store("tv", [...followed]);
    toast(
      ok
        ? (followed.has(i) ? "Following " : "Unfollowed ") + players[i]
        : "Saved for this session only",
    );
    if (a === "unfollow") following();
    else
      document.querySelector("[data-do=follow]").textContent = followed.has(i)
        ? "✓ Following"
        : "+ Follow";
    menu();
  }
  if (a === "play" || a === "raw")
    navigate((a === "play" ? "watch/" : "raw/") + v);
  if (a === "toggle") {
    if (playhead >= total()) seek(0);
    playing = !playing;
    paintFrame();
  }
  if (a === "prev" || a === "next") goStep(a === "next" ? 1 : -1);
  if (a === "jump") {
    playing = false;
    seek(+v);
    window.scrollTo(0, 0);
  }
  if (a === "bell") {
    playing = false;
    seek(dayPlan.map(stampOf).find((t) => t > playhead) ?? total());
  }
  if (a === "all" || a === "original" || a === "cut") switchAt(a !== "cut");
  if (a === "share") {
    try {
      await navigator.clipboard.writeText(location.href);
      toast("Episode link copied");
    } catch {
      toast("Copy this page’s address to bookmark it.");
    }
  }
  if (privateView && a === "saveNote") saveNote();
  if (privateView && a === "since") navigate("raw/0/2/3/" + (705 - 450) * 60);
}
if (privateView) thoughts = readLocal("sample-thoughts", []);
route();
requestAnimationFrame(tick);
