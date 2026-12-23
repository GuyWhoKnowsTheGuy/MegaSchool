// AGPL-3.0-only • Mega School contributors
import {floor,spines,south} from './halls.js';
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
function locker(x, i, era) {
  const paint={paper:'#977441',flip:'#39856e',modern:'#366697'}[era];
  box(x, 17, 16, 49, paint || (i % 2 ? "#427eae" : "#529cc0"));
  r(x + 2, 19, 12, 2, "#90deeb");
  for (let j = 0; j < 3; j++) r(x + 5, 23 + 3 * j, 7, 1, ink);
  r(x + 11, 38, 3, 6, ink);
  r(x + 12, 38, 1, 4, gold);
  r(x + 1, 61, 14, 3, "#326082");
  if (i % 3 === 0) r(x + 3, 35, 6, 7, paper);
}
const themes = ['#257f71','#4269aa','#db5961','#874691','#bf5b28'];
const headlines = ['','✦ SUNRISE ✦','NOODLE DAY','★ VOTE ★','BEAN LAB',
  'HOME  24 : 21  AWAY','TEAM EVILLE','TRACK & FIELD','BEE GARDEN',
  'QUIET ZONE','WELCOME • 6TH','Y = MX + B','> HELLO WORLD',
  'STEAM PUNKS','SOUND CHECK','DEBATE NIGHT','THE FOURTH ESTATE',
  'CLUB FAIR','SUPPLIES','STUDENT STALLS','THE SIDE HUSTLERS'];
function hall(room, rooms, layout, doors) {
  const era=layout.era;
  const hue={paper:'#89522f',flip:'#206348',modern:'#213e6a'}[era];
  if (!room) {
    layout.wings.forEach((name,i)=>{
      const left=(layout.min+i*16)*24;
      const width=i===4 ? 408 : 384;
      r(left,0,width,72,['#85d5bc','#a6cced','#ffc278','#dab4e9','#ffbc8d'][i]);
      r(left,0,width,5,ink);
      r(left,46,width,26,themes[i]);r(left,66,width,6,ink);
      r(left,130,width,55,ink);r(left,133,width,49,hue||themes[i]);
      if(era){
        for(let x=left;x<left+width;x+=24){
          r(x,0,24,66,era==='flip'?'#aa6044':'#884b3f');
          for(let y=0;y<66;y+=6){r(x,y,24,1,'#d99976');r(x+y%12,y,1,6,'#d99976')}
          if(era==='paper'){r(x,135,2,45,'#d28e55');r(x,142,24,1,gold)}
        }
        box(left+22,209,76,17,hue);label(layout.school,left+60,221,paper,10);
      }
      for(const y of [136,177])r(left,y,width,2,gold);
      for(let x=left+12;x<left+width;x+=24)r(x-2,155,4,4,'#ffffff44');
      box(left+123,208,138,19,ink);label(name.toUpperCase(),left+192,221,paper,10);
      if(i)label('◀',left+132,221,gold);
      if(i<4)label('▶',left+252,221,gold);
    });
    plant(layout.min*24+11,86);plant(layout.max*24+12,86);
  } else {
  r(0, 0, 408, 72, "#ffc278");
  r(0, 0, 408, 7, ink);
  r(0, 7, 408, 3, pink);
  r(0, 46, 408, 26, "#bf6756");
  r(0, 66, 408, 6, ink);
  }
  if (!room) {
    for (let i = 0; i < doors.length; i++) {
      const x = doors[i]*24+12;
      locker(x - 42, i,era);
      locker(x + 24, i + 1,era);
      locker(x + 40, i,era);
      if(layout.school==='ETHS'){
        // Stylized stepped stone surrounds, not a building survey.
        for(const side of [-1,1]){
          for(let y=18;y<72;y+=9)box(x+side*22-3,y,7,9,'#e6c796');
          for(let k=0;k<3;k++)r(x+side*(22-5*k)-4,15-4*k,9,6,'#f4d9a6');
        }
      }
      box(x - 20, 18, 40, 55, hue||"#945047");
      box(x - 15, 22, 30, 50, "#482f4b");
      r(x - 13, 25, 26, 16, "#83dbdf");
      r(x - 12, 25, 4, 16, paper);
      r(x + 9, 49, 4, 3, gold);
      box(x - 25, 5, 50, 14, era ? (era==="modern"?"#fc984a":paper) : [gold, "#86e7c4", "#ff9683", "#b2bafa"][i%4]);
      label(layout.signs[i], x, 15);
      r(x - 18, 72, 36, 6, "#c47754");
      label("▲", x, 78, paper);
    }
  } else {
    windowPane(25);
    windowPane(338);
    windowPane(80);
    windowPane(283);
    box(137, 10, 134, 49, room>4 ? themes[Math.floor((doors[room-1]+32)/16)] : "#226465");
    label(rooms[room], 204, 29, paper, 12);
    label(
      era && room===10 ? 'GRADE '+layout.grade : era && room===6 ? layout.school :
      era==='paper' && room===12 ? 'TYPE POOL' : era==='flip' && room===12 ? 'DIAL UP' : headlines[room],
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
        if (room > 4) { fixture(room,x,y,era); continue; }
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
function fixture(room,x,y,era) {
  // Keep furniture aligned with the server's four blocked footprints.
  box(x,y-3,96,21,['#82d6cd','#f89568','#9298e7','#f0cc80'][room%4]);
  if(room===15){
    for(let i=0;i<8;i++) box(x+2+i*12,y-5,10,20,'#bd3e62');
    return;
  }
  for(let i=0;i<4;i++){
    const u=x+i*23+4;
    if(room===8)plant(u+9,y+2);
    else if(room===6){box(u,y-10,18,26,teal);r(u+5,y-6,8,2,ink);r(u+12,y+2,2,5,gold)}
    else if(room===9 || room===18){
      for(let j=0;j<4;j++)box(u+j*5,y-4+(i+j)%5,5,18,[pink,teal,gold,paper][(j+i)%4]);
    }else if([12,16,20].includes(room)&&era==='paper'){
      box(u+3,y-9,13,16,paper);r(u+5,y-6,9,1,ink);r(u+5,y-3,6,1,ink);
      box(u,y+1,19,13,teal);for(let j=0;j<4;j++)r(u+3+j*4,y+5,2,3,ink);r(u+5,y+10,10,1,paper);
    }else if([12,16,20].includes(room)){
      box(u,y-9,18,16,era==="flip"?paper:ink);r(u+2,y-7,14,11,teal);r(u+4,y-5,9,2,paper);r(u+3,y+9,12,4,ink);
    }else if(room===14){
      for(let j=0;j<5;j++){box(u+j*4,y,5,13,paper);if(j!==2)r(u+2+j*4,y,2,7,ink)}
    }else if(room===17 || room===19){
      r(u-4,y-9,24,7,i%2?pink:paper);box(u,y+1,17,12,i%2?gold:teal);
    }else if(room===13){box(u,y,17,10,teal);box(u+1,y+6,7,7,ink);box(u+12,y+6,7,7,ink)}
    else if(room===5 || room===7){box(u+2,y,14,14,'#ff8542');r(u+8,y,2,14,ink);r(u+2,y+6,14,2,ink)}
    else {box(u,y,17,13,paper);label(room===11?'π':'A',u+8,y+10)}
  }
}
const pos = new Map();
// Keep the saved mode and wire protocol compatible with existing worlds.
export const modeLabel = (mode) => mode === "AI" ? "Auto" : mode;

// Wall panels face the path. Leave the five intersections completely open.
function crossroads(s,start,top){
  const era=s.hall.era;
  for(let i=start-2;i<=start+19;i++){
    if(i<s.hall.min||i>s.hall.max)continue;
    const x=i*24, n=Math.abs(i);
    function panel(y){
      c.save();c.translate(x,y-17);c.scale(1.5,1);locker(0,n,era);c.restore();
      box(x+4,y+16,16,10,paper);label(300+n,x+12,y+24,ink,8);
    }
    if(!floor(i,10)){
      panel(240);
      if(floor(i,14)){
        box(x,289,24,23,teal);r(x,292,24,2,gold);
        panel(384);
      }
    }
    if(top<120)continue;
    panel(648);
    if(!floor(i,21)&&!south.some(col=>Math.abs(col-i)<=1))panel(479);
    if(south.includes(i)){
      const idx=s.doors.indexOf(i);
      box(x-24,456,72,72,themes[Math.floor(idx/4)]);
      box(x-8,472,40,56,'#945047');box(x-3,476,30,52,ink);
      r(x,480,24,16,'#83dbdf');r(x+2,480,4,16,paper);r(x+20,508,4,3,gold);
      box(x-20,459,64,14,gold);label(s.hall.signs[idx],x+12,469);
      label('▲',x+12,536);
    }
  }
  for(const col of spines){
    const mid=col*24+12;
    if(floor(col+3,14)){
      box(mid-41,342,82,14,teal);label('◀ CROSS HALL ▶',mid,352,paper);
    }
    for(const y of [230,548]){box(mid-19,y-7,38,13,teal);label(y===230?'▼ S':'▲ N',mid,y+3,paper)}
    for(let j=10;j<=21;j++)for(const side of [-1,1]){
      if(floor(col+side*3,j))continue;
      const x=mid+(side<0?-96:60),y=j*24;
      box(x,y,36,24,era==='paper'?'#ae8047':j%2?'#5fbab0':'#43a29e');
      r(x+3,y+2,30,2,'#98edd7');
      for(let k=0;k<3;k++)r(x+5,y+6+3*k,6,1,ink);
      box(x+14,y+6,18,10,paper);label(400+spines.indexOf(col)*24+(side>0?12:0)+j,x+23,y+14,ink,8);
      r(x+7,y+16,4,4,ink);r(x+8,y+16,1,3,gold);
    }
  }
}
export function paint(canvas, s, now, target, partner, offset=0, top=0) {
  c = canvas.getContext("2d");
  const p = s.me;
  c.save();c.translate(-offset,-top);
  if(!p.room)r(offset,top,408,240,"#403454");
  const start=Math.floor(offset/24);
  for (let i = start; i <= start+17; i++)
    for (let j = Math.max(3,Math.floor(top/24)); j <= Math.floor(top/24)+10; j++) {
      if(!p.room&&!floor(i,j))continue;
      let x = i * 24,
        y = j * 24;
      const floors={paper:['#dfc184','#e4ce9e'],flip:['#afcec3','#e4e8cd'],modern:['#b8cbe1','#ece0c9']};
      r(x,y,24,24,(floors[s.hall.era]||['#ffe6b5','#ffd99a'])[(i+j)&1]);
      r(x, y, 24, 1, "#ebbc86");
      r(x, y, 1, 24, "#ebbc86");
      r(x + 3, y + 3, 6, 1, paper);
    }
  hall(p.room,s.rooms,s.hall,s.doors);
  if(!p.room)crossroads(s,start,top);
  if(!p.room && p.locker){
    const x=p.locker.x*24+12;
    box(x-10,17,20,49,{Blue:'#4c9cde',Mint:'#71d4ba',Coral:'#ff8675',Plum:'#b795eb'}[p.locker.theme]);
    for(let j=0;j<3;j++) r(x-6,22+j*3,12,1,ink);
    box(x-15,5,30,13,gold);label('#'+p.locker.number,x,15);
    r(x+4,42,4,7,ink);
    if(!p.locker.read){box(x-9,33,18,11,paper);label('✉',x,42,ink,12)}
  }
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
    if (other || x < offset || x >= offset+408) continue;
    let text =
        q === p
          ? "YOU · " + modeLabel(q.mode).toUpperCase()
          : q.name + (q.mode === "NPC" ? "" : ` · ${modeLabel(q.mode)}`),
      width = text.length * 5 + 6,
      ax = Math.min(offset+406 - width / 2, Math.max(offset+width / 2 + 2, x));
    if (q === p && y-top < 220) y += 40;
    box(ax - width / 2, y - 31, width, 12, q === p ? gold : ink);
    label(text, ax, y - 22, q === p ? ink : paper, 8);
    if (q.mode === "NPC" && p.helped[q.id] === s.day)
      label("♥", x + 10, y - 9, pink, 12);
  }
  c.restore();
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
// Phone-only map. Return hit rectangles in CSS pixels, not device pixels.
export function drawAtlas(canvas,data,center,here,zoom,t,selected,look){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  c=canvas.getContext('2d');
  const X=x=>Math.round(w/2+(x-center.x)*zoom),Y=y=>Math.round(h/2+(y-center.y)*zoom);
  r(0,0,w,h,'#101124');
  for(let a=-34;a<=50;a+=3)for(let b=0;b<=30;b+=3)r(X(a),Y(b),2,2,'#232840');
  for(const [a,b] of data.tiles){
    const x=X(a-.5),y=Y(b-.5),size=Math.ceil(zoom);
    r(x,y,size,size,(a+b)%2?'#ffe0a8':'#facf92');
    if(!floor(a,b-1))r(x,y,size,3,'#529cc0');
    if(!floor(a,b+1))r(x,Y(b+.5)-3,size,3,'#529cc0');
    if(!floor(a-1,b))r(x,y,3,size,teal);
    if(!floor(a+1,b))r(X(a+.5)-3,y,3,size,teal);
  }
  const pins=[];
  for(const place of data.places){
    const u=X(place.x),y=Y(place.y),v=y-(zoom<7?14:24);
    const active=selected?.x===place.x&&selected.y===place.y;
    const color=active||place.room==='locker'?gold:'#92e1d1';
    r(u-1,v,3,y-v,ink);box(u-4,y-4,9,9,color);
    if(zoom<7){
      const size=place.room==='locker'?7:5;
      box(u-Math.floor(size/2),v-5,size,10,color);
      pins.push({u,v,width:Math.min(12,zoom*(place.room==='locker'?1:2)),place});
      continue;
    }
    box(u-8,v-9,17,18,ink);box(u-6,v-7,13,14,color);
    if(place.room==='locker'){
      for(let i=0;i<3;i++)r(u-3,v-5+i*2,7,1,ink);
      r(u+2,v+2,2,3,ink);
    }else{
      r(u-4,v-4,9,5,'#447395');r(u+2,v+2,2,2,ink);
    }
    pins.push({u,v,width:Math.min(17,zoom*2),place});
    if(active||zoom>=12){
      const text=place.name,width=text.length*6+10;
      const left=Math.max(1,Math.min(w-width-1,u-width/2));
      if(u<0||u>w)continue;
      const top=v-28-(place.room==='locker'?36:(Math.floor(place.x/4)&1)*18);
      box(left,top,width,16,color);label(text,left+width/2,top+12,ink,10);
      pins.push({u:left+width/2,v:top+8,width:width/2,place});
    }
  }
  const x=X(here.x),y=Y(here.y);
  c.beginPath();c.arc(x,y-3,13+2*Math.sin(t/200),0,Math.PI*2);c.lineWidth=2;c.strokeStyle=pink;c.stroke();
  kid(x,y,look);return pins;
}