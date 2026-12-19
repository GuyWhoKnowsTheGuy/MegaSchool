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
  c.translate(turn*2,0);
  r(4, 7, 2, 3, ink);
  r(10, 7, 2, 3, ink);
  r(7, 11, 2, 1, ink);
  r(2, 10, 2, 1, pink);
  r(12, 10, 2, 1, pink);
  c.restore();
  if (turn) r(turn > 0 ? 2 : 12, 6, 2, 6, hair);
  if (facing && !turn && facing.y < 0) {
    r(2,5,12,7,hair); r(4,11,8,2,hair); r(5,13,6,5,shirt);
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

export function paint(canvas, s, now, target, partner) {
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
    const other = partner && (q === p ? partner : q.id === partner.id ? p : null);
    if (other && other.x === q.x && other.y === q.y) x += q === p ? 10 : -10;
    let walking = Math.abs(prev.x - x) + Math.abs(prev.y - y) > 0.15;
    kid(
      x,
      y + (Math.sin(now / 370 + q.x) > 0 ? 1 : 0),
      q.look,
      walking ? Math.round(Math.sin(now / 48)) : 0,
      other && {x: other.x - q.x || (other.y === q.y ? (q === p ? -1 : 1) : 0), y: other.y - q.y},
    );
    if (other) continue;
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
// Prologue: use the same palette and actors as the playable hall.
export function stage(canvas, scene, speaker, t) {
  c = canvas.getContext("2d");
  const beat = Math.floor(t * 6), step = beat % 2 ? 1 : -1;
  const sky = "#9adbdc", grass = "#6eaf80", wood = "#ce8057";
  function actor(x, y, look, role, walking = false, scale = 2) {
    const active = role && role === speaker;
    c.save();
    c.translate(Math.round(x), y - (active && beat % 4 === 1 ? 2 : 0));
    c.scale(scale, scale);
    kid(0, 0, look, walking ? step : 0);
    if (role === "Johnson") {
      r(-7,-15,14,4,ink); r(-5,-16,10,2,ink);
      r(-5,-2,10,5,ink); label("H",0,3,paper,6);
    } else if (role === "Principal" || role === "Tommy") {
      r(-6,-9,12,3,ink); r(-5,-8,3,1,sky); r(2,-8,3,1,sky);
      if (role === "Principal") r(-6,-14,12,4,"#cebec9");
    } else if (role === "Kid in the cap") {
      r(-7,-14,14,4,teal); r(-8,-11,10,2,paper);
    } else if (role === "May") {
      r(-5,-9,10,3,ink); r(-4,-8,3,1,paper); r(1,-8,3,1,paper);
    } else if (role === "Ashley") {
      r(-7,-14,14,4,ink);r(-8,-12,3,14,ink);r(5,-12,3,14,ink);
    } else if (role === "Quarterback") {
      r(-5,-2,10,5,paper);label("12",0,3,ink,6);
    }
    if (active) for(let j=0;j<3;j++) r(j-3,j-22,6-2*j,1,gold);
    c.restore();
  }
  function tree(x,y) {
    r(x-4,y-45,8,45,"#78485a");
    for(let j=0;j<3;j++) {
      r(x-27+j*6,y-53-j*10,54-j*12,26,"#357767");
      r(x-27+j*6,y-53-j*10,45-j*12,16,grass);
    }
  }
  function crowd(y, moving = false) {
    for(let j=0;j<3;j++) for(let i=-2;i<20;i++) {
      const n=i+2+j*19;
      kid(i*19+j%2*9+(moving ? (t*33)%19 : 0),y+j*15+(beat+n)%3,n%4,moving?step:0);
    }
  }
  r(0,0,320,160,sky);
  if (scene === "office") {
    r(0,0,320,115,"#ddab87");r(0,110,320,50,"#915665");
    for(let x=0;x<320;x+=32) r(x,112,2,48,"#744663");
    for(let x=110;x<225;x+=39){box(x,10,38,57,sky);r(x+2,49,34,16,grass);r(x,31,38,2,paper);}
    box(10,13,72,34,ink);label("EVILLE HIGH",46,28,gold);label("OFFICE",46,40,paper,7);
    plant(287,113);
    actor(94,105,0,"Principal",false,3);actor(225,114,1,"Johnson",false,3);
    box(43,111,142,40,wood);box(39,106,150,9,"#ffbe76");
    box(109,101,40,6,paper);box(56,91,29,15,teal);label("E",70,102,paper);
    return;
  }
  if (scene === "gym") {
    r(0,0,320,160,"#d98d5b");r(0,0,320,88,"#534072");
    for(let i=0;i<320;i+=40){box(i,0,40,26,teal);label("★",i+20,17,gold,13);}
    box(84,4,152,34,ink);label("EVILLE HIGH",160,19,paper,14);label("CHAMPIONSHIP FRIDAY",160,31,gold,8);
    crowd(49);r(0,93,320,4,paper);r(158,97,4,63,paper);
    actor(72,128,2,"Quarterback",false,2.7);actor(230,128,0,"Principal",false,2.7);
    box(205,126,50,34,wood);label("E",230,149,paper,18);
    return;
  }
  r(0,69,320,91,grass);
  if (scene === "walk") {
    for(let x=0;x<340;x+=104){
      box(x,32,83,60,"#ffe0a6");for(let i=0;i<7;i++)r(x-5+5*i,30-4*i,93-10*i,5,"#995065");
      box(x+13,48,23,21,sky);box(x+45,52,20,40,teal);tree(x+87,95);
    }
    r(0,110,320,44,"#f5ccaa");for(let i=0;i<320;i+=46)r(i,110,2,44,wood);
    actor(87+Math.min(111,t*46),128,3,"Ashley",t<2.4,2.8);
    return;
  }
  box(54,21,212,60,wood);box(119,10,82,71,"#f1c495");
  for(let i=0;i<10;i++)box(65+i*19,35,15,18,sky);
  box(137,56,46,25,ink);label("EVILLE HIGH",160,26,ink,10);
  tree(27,86);tree(296,86);
  if(scene === "exit") {
    r(0,101,320,59,"#ecc28e");crowd(89,true);crowd(133,true);
    actor(50+t*34,138,1,"Johnson",true);actor(96+t*34,141,2,"Quarterback",true);return;
  }
  crowd(80);r(0,114,320,46,"#428675");r(0,137,320,23,"#315b60");
  ["Johnson","Quarterback","May","Tommy","Kid in the cap","Student","Allen"].forEach((role,i)=>{
    const x=22+46*i;actor(x,129+i%2*11,[1,2,3,1,2,3,0][i],role,false,2);
    if(scene === "phones" && t>i*.21){box(x+9,108,12,20,ink);r(x+11,110,8,14,sky);}
  });
}