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
  "WELCOME • 6TH",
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
  screenEl = $("screen"),
  phone = document.querySelector("dialog"),
  secDay = 86400;
const btn = (key, text, cl = "") =>
  `<button class="${cl}" data-a="${key}">${text}</button>`;
const safe = (v) =>
  String(v).replace(/[&<>"']/g, (t) => "&#" + t.charCodeAt(0) + ";");
const pad = (n) => String(n).padStart(2, "0");
function hour(n, seconds = false) {
  let m = Math.floor(n / 60) % 1440;
  return `${Math.floor(m / 60) % 12 || 12}:${pad(m % 60)}${seconds ? ":" + pad(Math.floor(n) % 60) : ""} ${m < 720 ? "AM" : "PM"}`;
}
const calendarDate = (d) => new Date(d * 86400000),
  iso = (d) => calendarDate(d).toISOString().slice(0, 10);
function dayName(d, long = false) {
  return calendarDate(d).toLocaleDateString("en-US", {
    weekday: long ? "long" : "short",
    month: long ? "long" : "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
const holidays = {
  "01-01": "New Year’s Day",
  "07-04": "Independence Day",
  "12-25": "Christmas Day",
  "09-07": "Labor Day (2026)",
  "11-26": "Thanksgiving (2026)",
};
function closed(d) {
  const date = iso(d);
  return d < opening
    ? "Before opening"
    : ((date.startsWith("2026") ||
        !["09-07", "11-26"].includes(date.slice(5))) &&
        holidays[date.slice(5)]) ||
        ([0, 6].includes(calendarDate(d).getUTCDay()) ? "Weekend" : "");
}
function schoolAfter(d) {
  d = Math.max(opening, d + 1);
  while (closed(d)) d++;
  return d;
}
const subjects = [
  ["Homeroom", "Ms. Vega", 10],
  ["Mathematics", "Mrs. Henderson", 11],
  ["English", "Mr. Thompson", 9],
  ["Science", "Dr. Kim", 4],
  ["Social studies", "Ms. Patel", 15],
  ["Lunch", "Cafeteria", 2],
  ["Physical education", "Coach Ellis", 5],
  ["Art", "Ms. Bell", 1],
  ["Computer science", "Mr. Watts", 12],
  ["After school", "Student press", 16],
];
const times = [480, 500, 550, 600, 650, 700, 735, 785, 835, 880];
function timetable(pico = false) {
  let plans = [];
  const put = (m, name, type, teacher = "", room = 0) =>
    plans.push({ start: m * 60, name, type, teacher, room });
  put(450, "Arrival", "arrival");
  times.forEach((t, i) => {
    if (i && i !== 9) put(t - 5, "Passing period", "pass");
    const [name, teacher, room] =
      subjects[pico ? [0, 1, 3, 2, 6, 5, 4, 8, 7, 9][i] : i];
    put(
      t,
      name,
      i === 9 ? "club" : i === 5 ? "lunch" : i === 0 ? "home" : "class",
      teacher,
      room,
    );
  });
  plans.forEach((v, i) => {
    v.end = plans[i + 1]?.start || 61200;
    v.i = i;
  });
  return plans;
}
const schedule = timetable(),
  picoPlan = timetable(true),
  at = (t) => schedule.find((v) => t >= v.start && t < v.end);
const alias = "Jerome";
let opening = Date.parse("2026-09-08") / 86400000,
  zone = "America/Chicago",
  day = opening,
  seconds = 27000,
  speed = 1,
  paused = false,
  wall = false,
  phase = "intro",
  elapsed = 0,
  live = false,
  slot = at(seconds),
  skipped = false,
  said = "",
  lesson = 0,
  story = [],
  queued = [],
  delivered = [],
  catalog = [],
  replaying = false,
  frameNo = 0,
  film = false,
  filmTime = 0,
  chapter = null,
  handset = "",
  bell = 0,
  modeTime = 0,
  nowMs = 0,
  last = Date.now(),
  noticeTimer,
  dirty = true,
  muted = false;
const me = {
  id: 0,
  name: alias,
  look: 0,
  mode: "Observe",
  room: 0,
  x: 8,
  y: 15,
  helped: {},
  locker: { x: -8, number: 106, theme: "Mint", read: true },
  trail: ["8,15"],
};
const world = {
  doors,
  rooms,
  hall: layout,
  me,
  students: [],
  people: [],
  day: 1,
};
let route = [],
  manual = false,
  walkTime = 0,
  eye = { x: 204, y: 373 },
  view = {},
  mapZoom = 8,
  mapCenter,
  chosen,
  marked = [],
  panning = null;
function remember() {
  if (!me.room) {
    const id = me.x + "," + me.y;
    if (!me.trail.includes(id)) me.trail.push(id);
  }
}
function relocate(x, y, room = 0) {
  Object.assign(me, { x, y, room });
  eye = { x: x * 24 + 12, y: y * 24 + 13 };
  remember();
  route = [];
  pos.clear();
}
function pathTo(x, y) {
  let q = [[me.x, me.y, []]],
    seen = new Set();
  for (let k = 0; k < q.length; k++) {
    const [a, b, steps] = q[k],
      id = a + "," + b;
    if (seen.has(id)) continue;
    seen.add(id);
    if (a === x && b === y) return steps;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, -1],
      [0, 1],
    ])
      if (floor(a + dx, b + dy))
        q.push([a + dx, b + dy, steps.concat([[a + dx, b + dy]])]);
  }
  return [];
}
function routine() {
  if (!slot || slot.type !== "pass" || manual || me.room) return;
  route = pathTo(doors[schedule[slot.i + 1].room - 1], 3);
}
function toast(text) {
  $("notice").hidden = false;
  $("notice").textContent = text;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => ($("notice").hidden = true), 2800);
}
function record(title, who, line, look = 0, room = me.room) {
  story.push({
    title,
    who,
    line,
    look,
    room,
    time: seconds,
    x: me.x,
    y: me.y,
    day,
    school: slot?.name,
  });
  dirty = true;
}
function addThought(text) {
  if (!text.trim()) return;
  queued.push({ text: text.trim(), due: schoolAfter(day) });
  if (phone.open) phone.close();
  toast("Saved for " + dayName(schoolAfter(day)) + " · 7:30 AM");
  dirty = true;
}
function startDay(d) {
  if (!replaying && phone.open) phone.close();
  day = d;
  seconds = 27000;
  phase = "opening";
  elapsed = 0;
  slot = at(seconds);
  story = [];
  delivered = queued.filter((n) => n.due <= d);
  queued = queued.filter((n) => n.due > d);
  relocate(8, 15);
  skipped = manual = false;
  said = "";
  dirty = true;
  bell = 0;
  live = false;
  me.mode = "Observe";
  modeTime = 0;
  record(
    "The morning bell",
    "Pico",
    "Hey, Jerome! Meet me at lunch. I’ve got an idea for math class.",
    2,
  );
  for (const n of delivered)
    record("A thought on the way in", "Jerome", n.text);
}
function setSlot(v) {
  const old = slot;
  slot = v;
  seconds = v.start;
  bell = 3;
  modeTime = 0;
  manual = false;
  skipped = false;
  said = "";
  lesson = 0;
  dirty = true;
  if (v.type === "pass") {
    if (me.room) relocate(doors[me.room - 1], 3);
    else route = [];
    routine();
    record(
      "Between bells",
      "Jerome",
      "Five minutes to get to " + schedule[v.i + 1].name + ".",
    );
  } else {
    relocate(8, 6, v.room);
    if (v.type === "home")
      record(
        "Roll call",
        "Ms. Vega",
        "Jerome? Good. You’re here. Now, 4$# @Q77!",
        3,
      );
    if (v.type === "class") record(v.name, v.teacher, "“" + gib(v.i) + "”", 3);
    if (v.type === "lunch")
      record(
        "A question over lunch",
        "Pico",
        "What if we asked them to teach us how to price something at our store?",
        2,
      );
    if (v.type === "club")
      record(
        "After the last bell",
        "Maple",
        "The school paper needs a story. What actually happened in class today?",
        1,
      );
  }
}
function finish() {
  if (phone.open && handset !== "influence") phone.close();
  seconds = 61200;
  phase = "closing";
  elapsed = 0;
  route = [];
  bell = 0;
  dirty = true;
  catalog.unshift({ day, story: [...story] });
  if (catalog.length > 7) catalog.pop();
  if (!replaying) anthem();
}
function offAir() {
  phase = "off";
  dirty = true;
  stopMusic();
}
function reach(d, t) {
  if (d !== day) {
    stopMusic();
    day = d;
    seconds = 0;
    phase = "off";
    slot = null;
    story = [];
    dirty = true;
  }
  if (closed(day) || t < 27000) {
    seconds = t;
    return;
  }
  if (phase === "off" && seconds < 27000) {
    startDay(day);
    if (t > 27007) phase = "school";
  }
  if (phase === "opening" && t > 27007) {
    phase = "school";
    dirty = true;
  }
  if (phase === "school" || phase === "opening") {
    for (const v of schedule) if (v.start > seconds && v.start <= t) setSlot(v);
    if (t >= 61200) {
      finish();
      if (t > 61265) offAir();
    }
  }
  seconds = t;
}
function jump(a) {
  stopMusic();
  stopReplay();
  if (phone.open) phone.close();
  wall = false;
  paused = false;
  last = Date.now();
  if (a === "restart" || a === "wall") {
    const selected = Date.parse($("opening").value) / 86400000;
    if (!Number.isFinite(selected) || selected < 0 || selected > 100000)
      return toast("Select an opening date.");
    zone = $("zone").value;
    opening = selected;
    catalog = [];
    queued = [];
    delivered = [];
    story = [];
    me.trail = ["8,15"];
    if (a === "wall") {
      wall = true;
      speed = 1;
      day = -1;
      syncWall();
      return;
    }
    startDay(schoolAfter(opening - 1));
    return;
  }
  if (phase === "intro") {
    startDay(schoolAfter(opening - 1));
    if (a === "tomorrow") return;
  }
  if (a === "tomorrow") {
    if (phase === "school" || phase === "opening") reach(day, 61200);
    stopMusic();
    startDay(schoolAfter(seconds < 27000 ? day - 1 : day));
    return;
  }
  if (phase === "off" || phase === "closing") {
    startDay(schoolAfter(seconds < 27000 ? day - 1 : day));
  }
  phase = "school";
  let target =
    { plus: seconds + 300, dismiss: 52800, end: 61200, lunch: 42000 }[a] ??
    schedule.find((v) => v.start > seconds && (a === "next" || v.type === a))
      ?.start;
  if (target == null || target <= seconds) {
    if (a === "next") target = 61200;
    else {
      toast("That part of today is over. Try Next school day.");
      return;
    }
  }
  reach(day, Math.min(target, 61200));
  dirty = true;
}
function syncWall() {
  const cols = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts()
      .map((v) => [v.type, v.value]),
  );
  reach(
    Date.UTC(+cols.year, +cols.month - 1, +cols.day) / 86400000,
    +cols.hour * 3600 + cols.minute * 60 + +cols.second,
  );
}
function gib(seed) {
  const chars = "@#$%&?!+0123456789bTxYwKLZpQ";
  let n = seed * 271 + 71;
  return [5, 3, 4, 3]
    .map((k) =>
      Array.from({ length: k }, () => {
        n = (n * 16807) % 2147483647;
        return chars[n % chars.length];
      }).join(""),
    )
    .join(" ");
}
function interact() {
  if (phase !== "school") return;
  if (!live) {
    live = true;
    me.mode = "Live";
  }
  if (skipped) {
    skipped = false;
    relocate(8, 6, slot.room);
    record("Back in class", "Jerome", "I slipped back into my seat.");
    said = "Back in class.";
  } else if (slot.type === "pass") {
    manual = false;
    said = "";
    routine();
    toast("Heading to " + schedule[slot.i + 1].name);
  } else if (slot.type === "arrival") {
    if (Math.hypot(me.x - 9, me.y - 15) > 2) {
      walk(8, 15);
      toast("Walking back to Pico. Tap Talk when you arrive.");
      return;
    }
    said =
      "Pico: “How much should a school shirt cost? Nobody’s taught me how to work it out.”";
    record("The first question", "Pico", said, 2);
  } else if (slot.type === "class" || slot.type === "home") {
    lesson++;
    said =
      lesson % 2
        ? "Jerome: “Is this going to be on the test?”"
        : "“Absolutely.”";
    record(
      "The question",
      lesson % 2 ? "Jerome" : slot.teacher,
      said,
      lesson % 2 ? 0 : 3,
    );
  } else if (slot.type === "lunch") {
    said = "Pico: “Let’s take the idea to the school paper.”";
    record("A lunch agreement", "Pico", said, 2);
  } else {
    said = "Maple: “Let’s print your suggestion in tomorrow’s edition.”";
    record("A letter to the editor", "Maple", said, 1);
  }
  dirty = true;
}
function ditch() {
  live = true;
  me.mode = "Live";
  skipped = true;
  relocate(doors[slot.room - 1], 3);
  said = "The hallway is empty. The class is still going on.";
  record(
    "An empty hall",
    "Jerome",
    "I walked out of " + slot.name + ". I might miss something.",
  );
  dirty = true;
}
function walk(x, y) {
  if (phase !== "school" || replaying || me.room || !floor(x, y)) return;
  live = true;
  me.mode = "Live";
  manual = true;
  route = pathTo(x, y);
  dirty = true;
}
function advance(dt) {
  if (paused || phase === "intro") return;
  elapsed += dt;
  modeTime += dt;
  bell = Math.max(0, bell - dt);
  if (phase === "closing") {
    seconds += dt;
    if (elapsed >= endTime) offAir();
    return;
  }
  if (phase === "opening") {
    seconds += dt;
    if (elapsed >= 6) {
      phase = "school";
      dirty = true;
      elapsed = 0;
    }
    return;
  }
  if (wall) syncWall();
  else {
    let t = seconds + dt * speed;
    while (t >= secDay) {
      reach(day, secDay - 1);
      t -= secDay;
      reach(day + 1, 0);
    }
    reach(day, t);
  }
  if (phase === "school" && !me.room) {
    walkTime += dt * Math.max(1, speed / 40);
    while (walkTime > 0.155 && route.length) {
      walkTime -= 0.155;
      [me.x, me.y] = route.shift();
      remember();
      if (!route.length) dirty = true;
    }
    if (!route.length) walkTime = 0;
  }
}

// Public domain: John Stafford Smith, The Star-Spangled Banner, standardized melody,
// G. Schirmer 1918. Opening strain, single melody line transposed to C.
const strain = [
  [67, 0.75],
  [64, 0.25],
  [60, 1],
  [64, 1],
  [67, 1],
  [72, 2],
  [76, 0.75],
  [74, 0.25],
  [72, 1],
  [76, 1],
  [78, 1],
  [79, 2],
  [79, 0.5],
  [79, 0.5],
  [76, 1.5],
  [74, 0.5],
  [72, 1],
  [71, 2],
  [69, 0.5],
  [71, 0.5],
  [72, 2],
];
const endTime = 4 + strain.reduce((a, b) => a + b[1] * 0.68, 0);
let ac, voice;
function stopMusic() {
  if (voice) {
    try {
      voice.stop();
    } catch {}
    voice = null;
  }
}
function anthem() {
  stopMusic();
  if (!ac || muted || elapsed > endTime - 2) return;
  voice = ac.createOscillator();
  const env = ac.createGain();
  voice.type = "triangle";
  voice.connect(env);
  env.connect(ac.destination);
  let t = ac.currentTime + 0.07;
  env.gain.value = 0;
  let at = 0;
  for (const [m, d] of strain) {
    let len = d * 0.68;
    at += len;
    if (at < elapsed) continue;
    len = Math.min(len, at - elapsed);
    voice.frequency.setValueAtTime(440 * 2 ** ((m - 69) / 12), t);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.102, t + 0.025);
    env.gain.exponentialRampToValueAtTime(0.07, t + len * 0.68);
    env.gain.linearRampToValueAtTime(0, t + len * 0.99);
    t += len;
  }
  voice.start();
  voice.stop(t);
}
function canvasSize(w, h) {
  if (screenEl.width !== w || screenEl.height !== h) {
    screenEl.width = w;
    screenEl.height = h;
  }
  c = screenEl.getContext("2d");
  c.imageSmoothingEnabled = false;
}
function testcard() {
  canvasSize(408, 240);
  const colors = [
    "#eee9d7",
    "#f7cc53",
    "#59dad1",
    "#69b77a",
    "#c472b4",
    "#dd5c5b",
    "#4961b2",
  ];
  colors.forEach((s, i) => r(i * 59, 0, 59, 183, s));
  colors.reverse().forEach((s, i) => r(i * 59, 183, 59, 19, i % 2 ? ink : s));
  r(0, 202, 408, 38, "#151429");
  r(0, 202, 63, 38, "#32336a");
  r(63, 202, 76, 38, paper);
  r(139, 202, 70, 38, "#7c3e71");
  box(70, 65, 268, 103, "#19172f");
  r(78, 73, 252, 1, gold);
  r(78, 158, 252, 1, gold);
  label("★  W E M S  •  0 6  ★", 204, 94, gold, 12);
  label("MEGA SCHOOL", 204, 127, paper, 29);
  label("E V I L L E   M I D D L E", 204, 148, "#8eedd4", 10);
  label("S T A N D   B Y", 303, 226, paper, 9);
}
function exterior(t) {
  canvasSize(320, 160);
  stage(screenEl, "exit", null, t);
  c = screenEl.getContext("2d");
  r(0, 102, 320, 58, "#635a73");
  for (let i = 0; i < 9; i++) r(i * 40, 134, 23, 3, paper);
  const x = Math.round(Math.min(173, -134 + 98 * t));
  c.save();
  c.translate(x, 106);
  box(0, 0, 112, 30, gold);
  box(108, 11, 16, 19, gold);
  r(1, 19, 108, 3, ink);
  for (let j = 0; j < 8; j++) box(4 + j * 13, 4, 11, 12, "#487991");
  for (let j of [15, 94]) {
    box(j, 25, 14, 14, ink);
    r(j + 4, 29, 6, 6, "#c1bedb");
  }
  label("EVILLE", 58, 29, ink, 7);
  c.restore();
  label("GOOD MORNING, EVILLE", 74, 150, paper, 10);
}
function flag(t) {
  canvasSize(408, 240);
  r(0, 0, 408, 240, "#264681");
  for (let i = 0; i < 24; i++)
    r(0, i * 10, 408, 10, `hsl(${217 - i},55%,${32 + i * 1.6}%)`);
  for (let i = 0; i < 5; i++) {
    let x = ((i * 117 + t * 3) % 540) - 95;
    r(x, 30 + 27 * i, 77, 6, "#f9ecce55");
    r(x + 14, 23 + 27 * i, 32, 10, "#fffded55");
  }
  r(52, 26, 5, 214, "#e1d4bb");
  r(56, 26, 2, 214, "#817d90");
  box(50, 21, 10, 10, gold);
  for (let x = 0; x < 268; x++) {
    let y = 38 + Math.round((x / 268) * 10 * Math.sin(x / 33 - t * 2.7));
    for (let j = 0; j < 13; j++)
      r(58 + x, y + j * 11, 1, 11, j % 2 ? "#fff5dc" : "#b22d47");
    if (x < 109) r(58 + x, y, 1, 77, "#253669");
    if (Math.sin(x / 33 - t * 2.7) > 0.2) r(58 + x, y, 1, 143, "#100e221f");
  }
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < (j % 2 ? 5 : 6); i++) {
      const x = 9 + i * 18 + (j % 2) * 9,
        y =
          45 + j * 8 + Math.round((x / 268) * 10 * Math.sin(x / 33 - t * 2.7));
      r(x + 56, y, 5, 1, paper);
      r(58 + x, y - 2, 1, 5, paper);
    }
  r(0, 204, 408, 36, "#15132cdd");
  label("GOOD NIGHT, EVILLE", 204, 227, paper, 14);
  if (t > endTime - 1.3) {
    const h = Math.max(0, (endTime - t - 0.25) * 125);
    r(0, 0, 408, 120 - h, "#000");
    r(0, 120 + h, 408, 120, "#000");
    if (h < 3) r(190, 119, 28, 2, "#fff");
  }
}
function passers() {
  let crowd = [];
  const many = slot.type === "pass" || slot.type === "arrival";
  if (!me.room) {
    if (many) {
      let z = modeTime;
      for (let j = 0; j < 3; j++)
        for (let k = 0; k < 36; k++) {
          let x =
              ((((k * 7 +
                Math.floor(z * (2 + (j % 2))) * (k % 2 ? 1 : -1) +
                84000) %
                81) +
                81) %
                81) -
              32,
            y = [6, 15, 24][j] + (k % 5) - 2;
          if (
            floor(x, y) &&
            !(x === 9 && y === 15) &&
            !(x === me.x && y === me.y)
          )
            crowd.push({
              x,
              y,
              name: ["June", "Ash", "Kit", "Kai", "Jo", "Mo", "Cole", "Luz"][
                k % 8
              ],
              room: 0,
              id: 100 + j * 40 + k,
              look: k % 4,
              mode: "NPC",
            });
        }
      for (const col of spines)
        for (let k = 0; k < 8; k++) {
          const y = 3 + ((k * 3 + Math.floor(z * 3)) % 24);
          if (y === 15 && col === 8) continue;
          crowd.push({
            id: 300 + col * 10 + k + 300,
            x: col + (k % 5) - 2,
            y,
            room: 0,
            look: k % 4,
            name: ["Jin", "Remy", "Sam", "Lee"][k % 4],
            mode: "NPC",
          });
        }
      if (slot.type === "arrival")
        crowd.push({
          id: 2,
          name: "Pico",
          room: 0,
          x: 9,
          y: 15,
          look: 2,
          mode: "NPC",
        });
    }
    return crowd;
  }
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 6; i++) {
      let x = [2, 3, 5, 11, 13, 14][i],
        y = 4 + j * 3;
      crowd.push({
        id: 10 + j * 10 + i,
        x,
        y,
        room: me.room,
        look:
          i === 0 && j === 0 && picoPlan[slot.i].room === slot.room
            ? 2
            : (i + j) % 4,
        name:
          i === 0 && j === 0 && picoPlan[slot.i].room === slot.room
            ? "Pico"
            : [
                ["Moss", "June", "Ash", "Will", "Kit", "Max"],
                ["Drew", "Ari", "Lee", "Jo", "Luz", "Kim"],
              ][j][i],
        mode: "NPC",
      });
    }
  return crowd;
}
function bubble(x, y, text) {
  const w = Math.min(385, text.length * 6.7 + 20);
  x = Math.max(w / 2 + 3, Math.min(405 - w / 2, x));
  box(x - w / 2, y, w, 23, paper);
  for (let n = 0; n < 5; n++) r(x + n, y + 22 + n, 8 - n, 1, ink);
  label(text, x, y + 15, ink, 11);
}
function liveScene() {
  const broad = !me.room;
  canvasSize(408, broad ? 312 : 240);
  world.students = passers();
  for (let k of ["x", "y"])
    eye[k] += (me[k] * 24 + (k === "x" ? 12 : 13) - eye[k]) * 0.24;
  view = {
    eyeX: eye.x,
    eyeY: eye.y,
    zoom: 1,
    left: broad ? Math.round(eye.x) - 204 : 0,
    top: broad ? Math.round(eye.y) - 156 : 0,
  };
  paint(screenEl, world, nowMs, null, null, view);
  if (!broad) {
    if (slot.type === "class" || slot.type === "home") {
      box(136, 9, 136, 52, "#225851");
      label(slot.name, 204, 26, paper, 11);
      label(gib(slot.i + 9), 204, 44, "#9ee6bf", 9);
      r(142, 55, 123, 3, "#e9a564");
      kid(164, 94, 3, 0);
      r(158, 85, 12, 2, ink);
      r(159, 85, 3, 2, teal);
      r(166, 85, 3, 2, teal);
      const word =
        lesson % 2
          ? "Is this going to be on the test?"
          : lesson
            ? "Absolutely."
            : gib(slot.i + Math.floor(modeTime / 4));
      bubble(lesson % 2 ? 204 : 164, lesson % 2 ? 108 : 50, word);
    } else
      bubble(
        204,
        65,
        slot.type === "lunch"
          ? "How much would you charge?"
          : "Can we run the story?",
      );
  }
}
function cinematic(f) {
  canvasSize(408, 240);
  const tint = f.room ? "#436479" : "#50496e";
  r(0, 0, 408, 240, tint);
  c.save();
  c.globalAlpha = 0.65;
  if (f.room)
    renderFloor(world, { room: f.room }, 0, 0, 408, 240, () => true, false);
  else {
    c.translate(-f.x * 24 + 192, -f.y * 24 + 108);
    renderFloor(
      world,
      me.room ? { room: 0 } : me,
      f.x * 24 - 192,
      f.y * 24 - 108,
      408,
      240,
      (x, y) => floor(x, y),
      true,
    );
  }
  c.restore();
  r(0, 0, 408, 240, "#16132b55");
  r(0, 0, 408, 27, "#100f21");
  r(0, 211, 408, 29, "#100f21");
  c.save();
  c.translate(204, 155);
  let scale = 5 + Math.min(1, filmTime * 0.14);
  c.scale(scale, scale);
  kid(0, 0, f.look, 0);
  c.restore();
  label(f.who, 204, 229, paper, 12);
  label(hour(f.time), 350, 18, gold, 10);
}
function draw() {
  const tv = replaying || phase !== "school";
  $("stage").className =
    (tv ? "tv" : "") +
    (!tv && !me.room ? " wide" : "") +
    (!replaying && phase === "off" ? " still" : "");
  if (replaying) cinematic(chapter[frameNo]);
  else if (phase === "intro" || (phase === "opening" && elapsed < 1.5))
    testcard();
  else if (phase === "opening") exterior(elapsed - 1.5);
  else if (phase === "closing") flag(elapsed);
  else if (phase === "school") liveScene();
  else {
    canvasSize(408, 240);
    r(0, 0, 408, 240, "#000");
  }
}

const icons = {
  Schedule: [
    "#c7b4ff",
    "M4 7H28V27H4ZM4 13H28M10 4V10M22 4V10M10 18H12M16 18H18M22 18H23M10 22H12M16 22H18",
  ],
  Maps: ["#a6ec87", "M3 7L12 4L21 7L29 4V25L21 28L12 25L3 28ZM12 4V25M21 7V28"],
  Calendar: [
    "#ffb38b",
    "M4 7H28V27H4ZM4 13H28M10 4V10M22 4V10M12 20L15 23L21 17",
  ],
  Replay: ["#82e3ff", "M9 10H3V4M4 10A12 12 0 1 1 5 23M13 11L22 16L13 21Z"],
  Influence: [
    "#ffdb74",
    "M11 23Q11 20 8 16A10 10 0 1 1 24 16Q21 20 21 23ZM12 27H20M15 30H17",
  ],
  Notebook: [
    "#ff8fa9",
    "M7 4H26V28H7ZM12 4V28M4 10H9M4 16H9M4 22H9M16 11H22M16 16H20",
  ],
};
const loc = (v) => (v?.room ? rooms[v.room] : "Cross Hall");
function remaining() {
  let v = Math.max(0, Math.ceil(slot.end - seconds));
  return `${pad(Math.floor(v / 60))}:${pad(v % 60)}`;
}
function timetableHTML() {
  return (
    `<div class=eyebrow>${dayName(day, true)} · Grade 6</div><h1>Schedule</h1><div id=lessonNow></div><div class=flex>${btn("calendar", "Calendar")}${btn("map", "Maps")}</div><h3 class="gap">Jerome’s day</h3>` +
    schedule
      .map(
        (v) =>
          `<div class="item ${v === slot ? "now" : ""}"><small>${hour(v.start)} – ${hour(v.end)}</small><b>${v.name}${v === slot ? " ◀" : ""}</b>${v.room ? `<small>${v.teacher} · ${loc(v)}</small>` : ""}</div>`,
      )
      .join("") +
    "<small>School closes at 5:00 PM.</small>"
  );
}
function calendarHTML() {
  const d = calendarDate(day),
    month = d.getUTCMonth(),
    from = Date.UTC(d.getUTCFullYear(), month, 1) / 86400000,
    until = Date.UTC(d.getUTCFullYear(), month + 1, 1) / 86400000;
  let dates = "";
  for (let i = from; i < until; i++)
    dates += `<span class="${day === i ? "today" : closed(i) ? "off" : ""}">${i - from + 1}</span>`;
  return (
    `<div class=eyebrow>Sample school calendar</div><h1>${d.toLocaleString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })}</h1><div class=days>${"SMTWTFS"
      .split("")
      .map((x) => `<b>${x}</b>`)
      .join(
        "",
      )}${"<i></i>".repeat(calendarDate(from).getUTCDay())}${dates}</div><p>Gold: today · Dark: no school</p><div class=item>First day · ${dayName(opening, true)}<small>Monday–Friday · 7:30 AM – 5 PM<br>${zone}</small></div>` +
    Object.entries(holidays)
      .filter(([date]) => date.startsWith(pad(month + 1)))
      .map(([date, t]) => `<small>${date} · ${t}</small>`)
      .join("") +
    btn("schedule", "Schedule", "mint")
  );
}
function openPanel(key) {
  handset = key;
  if (!phone.open) phone.showModal();
  let out = "";
  $("content").scrollTop = 0;
  if (key === "phone")
    out =
      `<div class=tab><div class=big id=phoneTime></div><small>${dayName(day, true)} · Jerome</small></div><div class=apps>` +
      Object.entries(icons)
        .map(([name, [color, path]]) =>
          btn(
            name === "Maps" ? "map" : name.toLowerCase(),
            `<span class="icon${name}"><svg viewBox="0 0 32 32"><path d="${path}"/></svg></span>${name}`,
          ),
        )
        .join("") +
      "</div><small>Grade 6 · Eville Middle</small>";
  if (key === "schedule") out = timetableHTML();
  if (key === "calendar") out = calendarHTML();
  if (key === "map") {
    mapCenter = me.room ? outside(me, doors) : { x: me.x, y: me.y };
    mapZoom = 9;
    chosen = null;
    out = `<h1>Maps</h1><canvas id=atlas></canvas><div class=flex>${btn("minus", "−")}${btn("center", "Recenter")}${btn("zoom", "+")}</div><p id=selection>Drag to pan. Select a visited hallway tile.</p>${btn("locker", "Walk to my locker", "mint")}<p><small>Only remembered places are shown. Return to the hall to walk to a destination.</small></p>`;
  }
  if (key === "notebook")
    out =
      "<h1>Notebook</h1><small>What I remember today</small>" +
      story
        .slice()
        .reverse()
        .map(
          (f) =>
            `<div class=item><small>${hour(f.time)} · ${safe(f.who)}</small>${safe(f.line)}</div>`,
        )
        .join("");
  if (key === "influence") {
    film = false;
    out = `<div class=eyebrow>For ${dayName(schoolAfter(day))} · 7:30 AM</div><h1>Leave a thought</h1><p>Something for Jerome to consider, not a command or a change to the past.</p><label>A thought for the next school morning<textarea maxlength=220 id=thought placeholder="Maybe ask Pico what he meant at lunch."></textarea></label><div class=flex>${btn("suggest", "Use example")}${btn("send", "Leave thought", "gold")}</div><h2 class="gap">Waiting for morning</h2>${queued.map((n) => `<div class=item>${safe(n.text)}</div>`).join("") || "<small>No thoughts queued yet.</small>"}`;
  }
  if (key === "episodes")
    out =
      `<h1>Replay</h1><p>Reconstructed moments from Jerome’s point of view.</p>` +
      episodes()
        .map((v, i) =>
          btn(
            "ep" + i,
            `${dayName(v.day, true)}<small>${v.story.length} moments · ${v.day === day ? "Today" : "Earlier episode"}</small>`,
            "item",
          ),
        )
        .join("");
  $("content").innerHTML = out;
  phone.querySelector("[data-a=phone]").hidden =
    key === "phone" || phase === "off" || replaying;
  if (key === "map") {
    atlasHandlers();
    drawMap();
  }
  updatePanel();
}
function updatePanel() {
  if (!phone.open) return;
  if ($("phoneTime")) $("phoneTime").textContent = hour(seconds);
  if ($("lessonNow") && slot) {
    const v = schedule[slot.i + 1];
    $("lessonNow").dataset.slot = slot.i;
    $("lessonNow").innerHTML =
      `<div class="item now"><small>NOW · ${remaining()} left</small><b>${slot.name}</b>${slot.teacher ? slot.teacher + " · " : ""}${slot.type === "pass" ? "Change classes" : loc(slot)}<p>Next: ${v ? v.name + " · " + loc(v) : "Sign-off"}</p></div><small>Pico now · ${picoPlan[slot.i].name} · ${slot.type === "pass" ? "Next: " + picoPlan[slot.i + 1].name : loc(picoPlan[slot.i])}</small>`;
  }
}
function drawMap() {
  const el = $("atlas");
  if (!el) return;
  const here = me.room ? outside(me, doors) : me;
  marked = drawAtlas(
    el,
    discoveries(world),
    mapCenter,
    here,
    mapZoom,
    nowMs,
    chosen,
    me.look,
    world,
  );
}
function atlasHandlers() {
  const el = $("atlas");
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    panning = [e.offsetX, e.offsetY, mapCenter.x, mapCenter.y, false];
  };
  el.onpointermove = (e) => {
    if (!panning) return;
    let dx = e.offsetX - panning[0],
      dy = e.offsetY - panning[1];
    if (Math.hypot(dx, dy) > 6) panning[4] = true;
    if (panning[4]) {
      mapCenter = {
        x: panning[2] - dx / mapZoom,
        y: panning[3] - dy / mapZoom,
      };
      drawMap();
    }
  };
  el.onpointercancel = () => (panning = null);
  el.onpointerup = (e) => {
    if (!panning || panning[4]) {
      panning = null;
      return;
    }
    panning = null;
    const px = e.offsetX,
      py = e.offsetY,
      pin = marked.find(
        (o) => Math.abs(px - o.u) <= o.width && Math.abs(py - o.v) <= o.height,
      );
    let x = Math.round((px - el.width / 2) / mapZoom + mapCenter.x),
      y = Math.round((py - el.height / 2) / mapZoom + mapCenter.y);
    if (pin) {
      x = pin.place.x;
      y = pin.place.y;
    }
    if (!pin && !discoveries(world).seen.has(x + "," + y)) return;
    chosen = { x, y };
    $("selection").innerHTML =
      (pin?.place.name || "Hallway") + " " + btn("go", "Go here", "gold");
    drawMap();
  };
}
function episodes() {
  return story.length && catalog[0]?.day !== day
    ? [{ day, story }, ...catalog]
    : catalog;
}
function playEpisode(index = 0) {
  const ep = episodes()[index];
  if (!ep) return;
  chapter = ep.story.slice();
  frameNo = 0;
  filmTime = 0;
  film = true;
  replaying = true;
  dirty = true;
  stopMusic();
  phone.close();
  window.scrollTo(0, 0);
}
function stopReplay() {
  replaying = false;
  film = false;
  dirty = true;
}
function frameBy(n) {
  film = false;
  frameNo = Math.min(chapter.length - 1, Math.max(0, frameNo + n));
  filmTime = 0;
  dirty = true;
}
function update() {
  const active = phase === "school" && !replaying,
    off = phase === "off" && !replaying;
  $("advance").hidden = !active;
  $("nav").hidden = !active;
  $("off").hidden = !off;
  $("reel").hidden = !episodes().length || phase === "closing" || replaying;
  $("sound").textContent = muted ? "Anthem: Off" : "Anthem: On";
  $("sound").hidden = off || replaying;
  $("date").textContent =
    dayName(replaying ? chapter[frameNo].day : day) +
    " · " +
    zone.split("/").pop().replaceAll("_", " ");
  $("mode").textContent = live ? "Switch to Observe" : "Take control · Live";
  $("pause").textContent = paused ? "Resume" : "Pause";
  $("rate").textContent = paused ? "Paused" : wall ? "Wall clock" : speed + "×";
  let deck = "",
    place = "",
    bug = "WEMS 06",
    next = schedule[(slot?.i ?? 0) + 1];
  if (replaying) {
    const f = chapter[frameNo];
    place = "Previously on MegaSchool";
    bug = "▶ REPLAY · " + (frameNo + 1) + " / " + chapter.length;
    deck = `<div class=eyebrow>${safe(f.school)} · ${hour(f.time)}</div><h2>${safe(f.title)}</h2><p><b class=accent>${safe(f.who)}:</b> ${safe(f.line)}</p><div class=flex>${btn("prev", "‹ Back")}${btn("play", film ? "Pause" : frameNo === chapter.length - 1 ? "Replay" : "Play", "gold")}${btn("forward", "Next ›")}</div><div class=flex>${btn("influence", "Leave a thought", "mint")}${btn("return", "Return to broadcast")}</div>`;
  } else if (phase === "intro") {
    place = "Eville Middle";
    deck = `<div class=eyebrow>Channel 06 · The broadcast day</div><h2>Welcome to sixth grade, Jerome.</h2><p>Watch a day unfold, step in when you want, then revisit it after sign-off.</p><div class=flex>${btn("start", "▶ Tune in · 7:30 AM", "gold")}${btn("demo", "Start at math", "outline")}</div><div class=flex>${btn("bustle", "Passing period · Cross Hall", "mint")}</div><small class="gap">1× real time · Use Next bell or Studio controls to jump ahead.</small>`;
  } else if (phase === "opening") {
    place = "Good morning, Eville";
    bug = "SIGN-ON";
    deck = `<div class=eyebrow>WEMS · Studio 06</div><h2>School is back on the air.</h2><p>${delivered.length ? "A thought crosses your mind…" : "Buses are pulling up. First stop: Cross Hall."}</p>${btn("skip", "Skip sign-on")}`;
  } else if (phase === "closing") {
    place = "Good night, Eville";
    bug = "SIGN-OFF";
    deck = `<h2>This concludes today’s broadcast.</h2><p>We return ${dayName(schoolAfter(day), true)} at 7:30 AM.</p><small>The Star-Spangled Banner · Opening strain · G. Schirmer, 1918</small>${btn("skip", "Skip to off-air")}`;
  } else if (off) {
    place = "Eville Middle";
    bug = "WEMS 06";
    const d = schoolAfter(seconds < 27000 ? day - 1 : day);
    $("off").innerHTML =
      `<div class=bars></div><strong>OFF THE AIR</strong><p>${closed(day) || "School is closed"}</p><small>Next broadcast · ${dayName(d)} · 7:30 AM</small>`;
    deck = `<div class=eyebrow>After hours</div><h2>${episodes().length ? "Catch up on Jerome’s day." : "No episodes yet."}</h2><p>${queued.length ? queued.length + " thought(s) waiting for morning." : "No school activity until sign-on."}</p><div class=flex>${episodes().length ? btn("replay", "▶ Watch replay", "gold") + btn("episodes", "Episodes") : ""}${btn("influence", "Leave a thought")}</div>${btn("tomorrow", "Studio: Next school day ▸", "outline")}`;
  } else {
    place = slot.name;
    bug = paused ? "Ⅱ PAUSED" : live ? "● LIVE" : "◉ OBSERVE";
    const inHall = !me.room,
      lecture = slot.type === "class" || slot.type === "home";
    let feed =
      said ||
      {
        arrival:
          "Pico is waiting beside you. Tap the hall to walk, or watch Jerome follow his schedule.",
        pass: `The bell rings. ${manual ? "You’ve taken a detour." : !route.length ? "At the door. Class starts at " + hour(next?.start ?? 61200) + "." : "Jerome is walking to the " + loc(next ?? slot) + "."}`,
        lunch: "Pico slides a sketch of a shirt across the table.",
        club: "Dismissal. Maple is collecting stories for the school paper.",
      }[slot.type] ||
      "The teacher fills the board. Everyone starts taking notes.";
    if (delivered.length && slot.type === "arrival" && !said)
      feed = delivered.map((v) => "“" + v.text + "”").join(" ");
    const here = inHall
      ? me.y >= 22
        ? "South Hall"
        : me.y > 9
          ? "Cross Hall"
          : "Main hall"
      : loc(slot);
    deck = `<div class=eyebrow>${safe(here)}${!inHall && slot.teacher ? " · " + slot.teacher : ""}</div><h2>${slot.type === "arrival" && delivered.length && !said ? "A thought pops into my head…" : skipped ? "Out of class" : slot.type === "pass" ? "Next: " + next.name : slot.type === "arrival" ? (day === schoolAfter(opening - 1) ? "First day at Eville" : "Before the bell") : slot.type === "lunch" ? "The price of a shirt" : slot.type === "club" ? "Student press" : "Period " + (slot.type === "home" ? "• Homeroom" : times.indexOf(slot.start / 60) - (slot.i > 10 ? 1 : 0))}</h2><p>${safe(feed)}</p><div class=row><small id=left></small>${btn("schedule", "Schedule", "outline")}</div>`;
    $("act").textContent = skipped
      ? "Return to class"
      : slot.type === "pass"
        ? "Follow route"
        : lecture
          ? "Raise hand"
          : slot.type === "club"
            ? "Pitch idea"
            : "Talk to Pico";
    $("act").dataset.a = "interact";
    if (lecture && !skipped) deck += btn("ditch", "Ditch class", "outline");
  }
  $("place").textContent = place;
  $("bug").textContent = bug;
  $("deck").innerHTML = deck;
  dirty = false;
  if (
    phone.open &&
    handset === "schedule" &&
    $("lessonNow")?.dataset.slot !== String(slot?.i)
  )
    openPanel(handset);
}

function refresh() {
  if (dirty) update();
  let f = replaying ? chapter[frameNo] : null;
  $("clock").innerHTML =
    hour(f ? f.time : seconds, true) +
    `<small>${replaying ? "REPLAY" : phase === "school" ? speed + "× · " + (live ? "Live" : "Observe") : "CH 06"}</small>`;
  $("bell").hidden = bell <= 0 || replaying || phase !== "school";
  $("bell").textContent =
    "◆ BELL · " + (slot?.type === "pass" ? "PASSING" : "NOW");
  if ($("left") && slot) {
    const next = schedule[slot.i + 1];
    $("left").textContent =
      remaining() +
      " left · " +
      (next ? next.name + " at " + hour(next.start) : "Sign-off at 5 PM");
  }
  $("progress").firstChild.style.width =
    (replaying
      ? (frameNo + Math.min(1, filmTime / 6)) / chapter.length
      : phase === "school"
        ? 1 - (slot.end - seconds) / (slot.end - slot.start)
        : phase === "closing"
          ? elapsed / endTime
          : phase === "opening"
            ? elapsed / 6
            : 0) *
      100 +
    "%";
  updatePanel();
  draw();
}
function tick() {
  const current = Date.now(),
    dt = Math.max(0, (current - last) / 1000);
  last = current;
  nowMs += paused ? 0 : dt * 1000;
  advance(dt);
  if (replaying && film) {
    filmTime += dt;
    if (filmTime >= 6) {
      if (frameNo === chapter.length - 1) film = false;
      else {
        frameNo++;
        filmTime = 0;
      }
      dirty = true;
    }
  }
  refresh();
}
function unlock() {
  if (!window.AudioContext) return;
  ac ??= new AudioContext();
  if (ac.state === "suspended" && !paused) ac.resume();
}
function action(k) {
  unlock();
  if (
    [
      "schedule",
      "phone",
      "calendar",
      "map",
      "influence",
      "notebook",
      "episodes",
    ].includes(k)
  )
    openPanel(k);
  else if (k === "close") phone.close();
  else if (k === "bustle") {
    speed = 1;
    paused = wall = false;
    startDay(schoolAfter(opening - 1));
    jump("pass");
    relocate(8, 15);
    manual = true;
    route = [];
    said = "Tap the hallway to walk. Follow route takes you to math.";
    record(
      "Cross Hall",
      "Jerome",
      "I stopped at the crossing on the way to math.",
    );
  } else if (k === "start" || k === "demo") {
    paused = false;
    ac?.resume();
    startDay(schoolAfter(opening - 1));
    if (k === "demo") jump("class");
  } else if (k === "skip") {
    if (phase === "opening") {
      phase = "school";
      elapsed = 0;
    } else offAir();
  } else if (k === "sound") {
    muted = !muted;
    if (muted) stopMusic();
    else if (phase === "closing") anthem();
  } else if (k === "interact") interact();
  else if (k === "ditch") ditch();
  else if (k === "mode") {
    live = !live;
    me.mode = live ? "Live" : "Observe";
    manual = live;
    route = [];
    if (!live) routine();
  } else if (k === "pause") {
    paused = !paused;
    wall = false;
    if (ac) paused ? ac.suspend() : ac.resume();
  } else if (k.startsWith("speed")) {
    speed = Number(k.slice(5));
    wall = paused = false;
    ac?.resume();
    if (phase === "intro") startDay(schoolAfter(opening - 1));
  } else if (k === "replay") playEpisode();
  else if (k.startsWith("ep")) playEpisode(+k.slice(2));
  else if (k === "play") {
    if (!film && frameNo === chapter.length - 1) {
      frameNo = 0;
      filmTime = 0;
    }
    film = !film;
  } else if (k === "return") stopReplay();
  else if (k === "prev" || k === "forward") frameBy(k === "prev" ? -1 : 1);
  else if (k === "suggest")
    $("thought").value = "Maybe ask Pico what he meant at lunch.";
  else if (k === "send") {
    if (!$("thought").value.trim()) {
      $("thought").focus();
      return;
    }
    addThought($("thought").value);
  } else if (["minus", "zoom", "center"].includes(k)) {
    if (k === "center")
      mapCenter = me.room ? outside(me, doors) : { x: me.x, y: me.y };
    else mapZoom = Math.max(3, Math.min(30, mapZoom + (k === "zoom" ? 3 : -3)));
    drawMap();
  } else if (k === "go" || k === "locker") {
    if (me.room) {
      $("selection").textContent = "Return to the hallway first.";
      return;
    }
    const p = k === "locker" ? { x: me.locker.x, y: 3 } : chosen;
    phone.close();
    walk(p.x, p.y);
  } else {
    ac?.resume();
    jump(k);
  }
  dirty = true;
  refresh();
}
document.addEventListener("click", (e) => {
  const key = e.target.closest("[data-a]")?.dataset.a;
  if (key) action(key);
});
screenEl.onclick = (e) => {
  if (replaying || phase !== "school" || me.room) return;
  const rect = screenEl.getBoundingClientRect();
  const x = Math.floor(
      (view.left + ((e.clientX - rect.left) * 408) / rect.width) / 24,
    ),
    y = Math.floor(
      (view.top + ((e.clientY - rect.top) * 312) / rect.height) / 24,
    );
  if (floor(x, y) && canSee(me, x, y)) walk(x, y);
  else toast("Tap a visible hallway tile.");
};
window.addEventListener("keydown", (e) => {
  if (
    phone.open ||
    replaying ||
    phase !== "school" ||
    me.room ||
    ["SELECT", "INPUT"].includes(e.target.tagName)
  )
    return;
  const dir = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    w: [0, -1],
    a: [-1, 0],
    s: [0, 1],
    d: [1, 0],
  }[e.key];
  if (!dir) return;
  e.preventDefault();
  walk(me.x + dir[0], me.y + dir[1]);
});
refresh();
setInterval(tick, 50);
