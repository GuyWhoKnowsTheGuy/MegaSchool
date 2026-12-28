// AGPL-3.0-only • Mega School contributors
import {canSee,floor,spines,south} from './halls.js';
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
// Benches and sports gear occupy the ordinary four obstacle footprints.
function athleticRoom(assigned){
  const navy='#203854',blue='#347582',mint='#95decc',timber='#dc9249';
  r(0,0,408,240,navy);
  for(let j=3;j<10;j++)for(let i=0;i<17;i++){
    const x=i*24,y=j*24;
    r(x,y,23,23,(i+j)%2?'#a3cbc2':'#b9d7ce');
    r(x+2,y+2,19,1,'#cee5d8');
  }
  r(0,4,408,3,gold);r(0,64,408,4,mint);
  for(let i=0;i<12;i++){
    const x=3+i*22+(i>=6?140:0);
    box(x,10,20,53,i%2?blue:'#428c96');r(x+2,12,16,2,mint);
    if(!assigned){box(x+3,17,14,10,paper);label(String(i+1).padStart(2,'0'),x+10,25,navy,8)}
    for(let j=0;j<3;j++)r(x+5,50+j*3,10,1,navy);
    r(x+13,33,4,7,ink);r(x+14,34,2,3,gold);
  }
  box(138,10,132,20,blue);label('ATHLETIC LOCKER ROOM',204,23,paper,10);
  for(const x of [145,235]){
    box(x,35,27,22,'#c9534e');r(x+4,57,19,3,gold);label('★',x+13,51,gold,16);
  }
  // Retired jersey.
  box(182,37,44,12,paper);box(191,36,26,28,paper);r(199,36,10,4,navy);label('23',204,56,blue,15);
  for(const x of [48,264])for(const y of [120,192]){
    r(x+3,y+4,96,22,'#21334d44');box(x,y,96,24,navy);
    for(const k of [4,82])r(x+k,y+15,9,8,ink);
    for(const j of [0,8]){box(x,y+j,96,8,timber);r(x+2,y+j+1,92,1,'#ffd089')}
    const u=x+((x===48)===(y===120)?12:58);
    box(u,y-4,22,23,paper);r(u+3,y-3,3,21,blue);r(u+15,y-3,3,21,blue);
    if(y===120){
      const a=x===48?x+62:x+30;
      box(a-10,y-5,20,14,'#eb7945');r(a-7,y-8,14,20,'#eb7945');
      r(a-9,y+1,18,2,navy);r(a-1,y-7,2,18,navy);
    }else{
      const a=x===48?x+12:x+55;
      box(a+8,y-7,12,9,navy);box(a,y,30,14,'#b9424d');r(a+6,y,3,13,paper);r(a+21,y,3,13,paper);
    }
  }
  box(171,225,66,15,ink);label('▼ HALL',204,236,gold);
}
function hall(room, rooms, layout, doors,assigned) {
  if(room===6)return athleticRoom(assigned);
  const era=layout.era;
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
    box(137, 10, 134, 49, room>4 ? themes[Math.floor((doors[room-1]+32)/16)] : "#226465");
    label(rooms[room], 204, 29, paper, 12);
    label(
      assigned && room===10 ? 'ADVISORY' :era && room===10 ? 'GRADE '+layout.grade :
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

// One set of walls for every wing. Only draw along exposed floor edges.
function hallway(s,offset,top,width,height,open){
  const start=Math.floor(offset/24);
  const fits=(x,y,w,h)=>x>=offset&&x+w<=offset+width&&y>=top&&y+h<=top+height;
  const era=s.hall.era;
  const color={paper:'#945b3b',flip:'#28674e',modern:'#30588e'}[era]||teal;
  function bank(x,y,number){
    if(!fits(x,y,24,54))return;
    if(s.lockers){
      const row=y===18?3:y===648?26:null;
      const assigned=row&&s.lockers.find(l=>l.x===x/24&&l.y===row);
      if(!assigned)return;
      number=assigned.number;
    }
    box(x,y,24,54,ink);
    c.save();c.translate(x,y-15);c.scale(1.5,1);locker(0,number,era);c.restore();
    box(x+3,y+18,18,10,paper);label(number,x+12,y+26,ink,8);
    r(x,y+51,24,2,gold);
  }
  function doorway(x,y,index){
    box(x-13,y-70,50,70,color);
    box(x-8,y-55,40,55,'#985448');box(x-3,y-51,30,51,'#482f4b');
    r(x,y-47,24,16,'#83dbdf');r(x+2,y-47,4,16,paper);r(x+20,y-20,4,3,gold);
    box(x-15,y-68,54,14,gold);label(s.hall.signs[index],x+12,y-58);
    r(x-6,y,36,6,'#c47754');label('▲',x+12,y+6,paper);
  }
  for(let i=Math.max(s.hall.min,start-2);i<=Math.min(s.hall.max,start+Math.ceil(width/24)+2);i++){
    const x=i*24,n=i-s.hall.min;
    // A door frame takes the neighboring half-tile on each side. Leave
    // those margins clear rather than compressing another locker into them.
    const beside=(doors)=>doors.some(col=>Math.abs(col-i)<=1);
    const index=s.doors.indexOf(i);
    if(index>=0&&open(i,3,true))doorway(x,72,index);
    else if(open(i,3)&&!beside(s.doors)&&(i!==s.me.locker?.x||s.me.wing>1))bank(x,18,130+n);
    if(open(i,22,true)&&south.includes(i))doorway(x,528,index);
    if(open(i,26))bank(x,648,720+n);

    // Each partition is one full-size bank visible from either corridor.
    // Reserve the ends for the side-facing lockers at each intersection.
    if(spines.some(col=>Math.abs(col-i)<=4))continue;
    if(open(i,9)||open(i,13))bank(x,249,530+n);
    if((open(i,17)||open(i,22))&&!beside(south))bank(x,453,630+n);
  }
  for(const [index,col] of spines.entries()){
    const mid=col*24+12;
    for(const [row,name] of [[6,s.hall.wings[index]],[15,'Cross Hall'],[24,'South Hall']]){
      if(!open(col,row)||(row===15&&!floor(col+3,row)))continue;
      const y=row*24-40;
      box(mid-52,y,104,16,color);label(name.toUpperCase(),mid,y+12,paper,10);
      r(mid-48,y+3,3,10,gold);r(mid+45,y+3,3,10,gold);
    }
    if(s.lockers)continue;
    for(let j=10;j<=21;j++)for(const side of [-1,1]){
      if(!open(col+side*2,j)||floor(col+side*3,j))continue;
      const x=mid+(side<0?-96:60),y=j*24;
      if(!fits(x,y,36,24))continue;
      box(x,y,36,24,era?color:j%2?'#5fbab0':'#43a29e');
      r(x+3,y+2,30,2,'#98edd7');
      for(let k=0;k<3;k++)r(x+5,y+6+3*k,6,1,ink);
      box(x+14,y+6,18,10,paper);label(800+index*24+(side>0?12:0)+j,x+23,y+14,ink,8);
      r(x+7,y+16,4,4,ink);r(x+8,y+16,1,3,gold);
    }
  }
}
function renderFloor(s,p,offset,top,width,height,open,memory){
  const start=Math.floor(offset/24);
  for (let i = start; i <= start+Math.ceil(width/24); i++)
    for (let j = Math.max(3,Math.floor(top/24)); j <= Math.floor((top+height)/24); j++) {
      if(p.room ? i>16||j>9 : !open(i,j))continue;
      let x = i * 24,
        y = j * 24;
      const floors={paper:['#dfc184','#e4ce9e'],flip:['#afcec3','#e4e8cd'],modern:['#b8cbe1','#ece0c9']};
      r(x,y,24,24,(floors[s.hall.era]||['#ffe6b5','#ffd99a'])[(i+j)&1]);
      r(x, y, 24, 1, "#ebbc86");
      r(x, y, 1, 24, "#ebbc86");
      r(x + 3, y + 3, 6, 1, paper);
    }
  if(p.room)hall(p.room,s.rooms,s.hall,s.doors,s.lockers);
  else hallway(s,offset,top,width,height,open);
  if(s.me.wing>1 || p.room || !p.locker || !(memory?open(p.locker.x,3):canSee(p,p.locker.x,3)))return [];
  const x=p.locker.x*24+12, right=offset+width, bottom=top+height;
  const full=top<=5 && bottom>=72 && x-12>=offset && x+12<=right;
  if(!full && (memory || x+10<=offset || x-10>=right || top>=66 || bottom<=5))return [];
  // Return the actual drawn rectangles for canvas taps, including the inset tag.
  const hits=[];
  if(full){
    box(x-10,17,20,49,{Blue:'#4c9cde',Mint:'#71d4ba',Coral:'#ff8675',Plum:'#b795eb'}[p.locker.theme]);
    hits.push([x-10,17,20,49]);
    for(let j=0;j<3;j++) r(x-6,22+j*3,12,1,ink);
    r(x+4,42,4,7,ink);
    if(!memory && !p.locker.read){box(x-9,33,18,11,paper);label('✉',x,42,ink,12)}
  }
  const tag=Math.min(Math.floor(right)-16,Math.max(Math.ceil(offset)+16,x));
  const y=full?5:Math.min(Math.floor(bottom)-14,Math.max(Math.ceil(top)+1,5));
  box(tag-15,y,30,13,gold);label('#'+p.locker.number,tag,y+10);
  hits.push([tag-15,y,30,13]);
  return hits;
}

// Decorative masonry only. Neither the pattern nor its placement samples the
// school map: the same shadow continues behind walls and beyond eyesight.
let masonry;
function wall(left,top,width,height){
  if(!masonry){
    const tile=layer(96),g=c;c=tile;
    r(0,0,96,96,'#211e35');
    for(let j=0;j<6;j++)for(let i=-1;i<2;i++){
      const x=i*48+(j%2)*24,y=j*16;
      r(x,y,47,15,(i+j)%2?'#302946':'#2e2842');
      r(x+1,y,45,1,'#3b3250');r(x+2,y+2,9,1,'#39314d');
    }
    c=g;masonry=c.createPattern(tile.canvas,'repeat');
  }
  c.fillStyle=masonry;c.fillRect(left,top,width,height);
}

// Continue the cutaway above the board and below the exit. Everything is
// anchored in room pixels, including when the camera pans past the scene.
function roomFrame(top,bottom){
  if(top<0){
    const depth=Math.ceil(-top);
    r(0,-depth,408,depth,'#826579');
    // Receding ceiling tiles and paired fluorescent strips.
    for(let y=0,row=0;y>-depth;row++){
      const h=Math.min(44,15+row*4);
      for(let x=0;x<408;x+=68){
        r(x+1,y-h,66,h-2,'#c59785');r(x+1,y-h,66,2,'#e7b591');
        r(x+1,y-4,66,2,'#ad7e78');
      }
      y-=h;
    }
    for(let y=-55;y>-depth-30;y-=128)for(const x of [55,265]){
      r(x-5,y-5,98,28,'#ffdc9066');box(x,y,88,17,'#996572');
      for(const dy of [2,8])r(x+3,y+dy,82,5,paper);
      r(x+2,y+14,84,2,'#634761');
    }
    for(let y=-125;y>-depth-24;y-=256){
      box(181,y,46,21,'#a47270');
      for(let j=3;j<19;j+=4)r(185,y+j,38,2,'#67465b');
    }
    r(0,-9,408,9,'#975562');r(0,-9,408,2,'#ed996b');
  }
  if(bottom>240){
    // Foreground wall cap, inset wood panels and skirting, not extra floor.
    r(0,240,408,108,ink);r(0,243,408,100,'#884557');
    for(let x=0;x<408;x+=68){
      box(x+4,255,60,77,'#b66356');r(x+6,257,56,3,'#df835c');
      r(x+10,264,48,60,'#793f50');r(x+12,267,46,57,'#a85652');
      r(x+12,322,46,2,'#d87a57');
    }
    r(0,243,408,8,'#cd7052');r(0,243,408,2,'#ffb670');
    r(0,336,408,3,'#be6753');r(0,348,408,9,'#18152c88');
  }
}

// Render at the original pixel density. Magnification happens after perception.
function layer(size){
  const image=document.createElement('canvas');image.width=image.height=size;
  return image.getContext('2d');
}
let scene,mid,far,softMask,farMask,edge;
function fade(ctx,from,to,color){
  const gradient=ctx.createRadialGradient(336,336,from,336,336,to);
  gradient.addColorStop(0,'transparent');gradient.addColorStop(1,color);
  return gradient;
}
function perception(framed){
  if(!mid){
    mid=layer(672);far=layer(672);
    softMask=fade(mid,75,144,'black');farMask=fade(far,135,224,'black');
    edge=fade(scene,94,303,'#211e35');edge.addColorStop(.64,'#29214057');
  }

  for(const g of [mid,far]){
    g.save();g.clearRect(0,0,672,672);
    if('filter' in g){
      g.filter=g===mid?'blur(1.45px)':'blur(2.7px)';
      g.drawImage(scene.canvas,0,0);
      g.filter='none';
    }else{
      // Soft full-resolution taps for browsers without Canvas filters.
      const d=g===mid?1.5:3;
      let n=0;
      for(const dx of [-d,0,d])for(const dy of [-d,0,d]){
        g.globalAlpha=1/++n;g.drawImage(scene.canvas,dx,dy);
      }
      g.globalAlpha=1;
    }
    g.globalCompositeOperation='destination-in';
    g.fillStyle=g===mid?softMask:farMask;g.fillRect(0,0,672,672);g.restore();
  }
  scene.drawImage(mid.canvas,0,0);scene.drawImage(far.canvas,0,0);
  // Cut away with the original opacity curve, including full occlusion
  // beyond its outer radius. Only the decorative backing shows through.
  scene.save();
  if(framed)scene.globalCompositeOperation='destination-out';
  scene.fillStyle=edge;scene.fillRect(0,0,672,672);scene.restore();
}
export function paint(canvas,s,now,target,partner,view){
  const p=s.me, height=view.height||(p.room?240:312);
  if(canvas.height!==height)canvas.height=height;
  const {left:offset,top,zoom,eyeX,eyeY}=view;
  const width=408/zoom,depth=height/zoom;
  const framed=s.broadcast?.open&&!s.campus&&!s.ps0?.active&&!s.privateSchool;
  scene??=layer(672);c=scene;
  if(framed)c.clearRect(0,0,672,672);
  else r(0,0,672,672,'#211e35');
  c.save();c.translate(336-eyeX,336-eyeY);
  const visible=(x,y)=>canSee(p,x,y,13);
  if(framed&&!p.room){
    wall(eyeX-337,eyeY-337,674,674);
    // The upper wall belongs to the visible main-hall frontage only.
    for(let i=Math.floor(offset/24);i<=Math.floor((offset+width)/24);i++){
      if(!visible(i,3))continue;
      const x=i*24;
      r(x,-78,24,150,'#9b5c5866');
      r(x,-78,24,8,ink);r(x,-76,24,2,'#cb805e');
      r(x,-14,24,14,ink);r(x,-12,24,4,'#b86756');r(x,-8,24,2,gold);
      if(i%4===0){
        r(x,-70,12,56,'#693e50');r(x+2,-70,3,56,'#93565a');
      }
    }
  }
  const lockerHits=p.room?renderFloor(s,p,0,0,408,240,visible,false)
    :renderFloor(s,p,offset,top,width,depth,visible,false);
  if (target && target.room === p.room && canSee(p,target.x,target.y)) {
    const x = target.x * 24 + 12, y = target.y * 24 + 12;
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
      r(x + dx * 8 - 2, y + dy * 8 - 2, 5, 5, ink);
      r(x + dx * 8 - 1, y + dy * 8 - 1, 3, 3, "#71ffe0");
    }
  }
  for (const q of [...s.students, ...s.people, p].filter(
    (q) => q.room === p.room,
  )) {
    if(q!==p&&!canSee(p,q.x,q.y)){pos.delete(q.id);continue}
    let x = q.x * 24 + 12,
      y = q.y * 24 + 13,
      prev = pos.get(q.id) || { x, y };
    if (prev.room === p.room && Math.hypot(x-prev.x,y-prev.y)<49) {
      x = prev.x + (x - prev.x) * 0.24;
      y = prev.y + (y - prev.y) * 0.24;
    }
    if(q===p&&!p.room){x=eyeX;y=eyeY}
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
    if (q.commuter!==undefined || q.teacher || (s.broadcast&&q.id?.startsWith?.('hall-')) || other || (q!==p&&Math.hypot(q.x-p.x,q.y-p.y)>=3.9) || x < offset || x >= offset+408/zoom) continue;
    let text =
        q === p
          ? (s.onAir ? q.name : "YOU · " + modeLabel(q.mode).toUpperCase())
          : q.name + (q.mode === "NPC" ? "" : ` · ${modeLabel(q.mode)}`),
      width = text.length * 5 + 6,
      ax = Math.min(offset+408/zoom-2 - width / 2, Math.max(offset+width / 2 + 2, x));
    if (q === p && y-top < depth-20) y += 40;
    box(ax - width / 2, y - 31, width, 12, q === p ? gold : ink);
    label(text, ax, y - 22, q === p ? ink : paper, 8);
    if (q.mode === "NPC" && p.helped[q.id] === s.day)
      label("♥", x + 10, y - 9, pink, 12);
  }
  c.restore();
  if(!p.room)perception(framed);
  c=canvas.getContext('2d');c.imageSmoothingEnabled=zoom<1;
  if(framed){
    c.save();c.scale(zoom,zoom);c.translate(-offset,-top);
    wall(offset-1,top-1,width+2,depth+2);
    if(p.room)roomFrame(top,top+depth);
    c.restore();
  }else r(0,0,408,height,'#211e35');
  c.drawImage(scene.canvas,(eyeX-336-offset)*zoom,(eyeY-336-top)*zoom,672*zoom,672*zoom);
  return lockerHits;
}
// Draw only synthetic episode scenes, never a live player snapshot.
export const episodeArt={
  perspective(canvas,school,p,left,top){
    c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
    r(0,0,canvas.width,canvas.height,ink);
    c.save();c.translate(-left,-top);
    renderFloor(school,p,left,top,canvas.width,canvas.height,(x,y)=>canSee(p,x,y,13),false);
    c.restore();
  },
  bg(canvas,school,room){
    c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
    r(0,0,408,240,ink);renderFloor(school,{room},0,0,408,240,floor,false);
  },
  actor(x,y,i,step,dir){kid(x,y,i,step,{x:dir})}
};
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
// Both map entry points share the same explored-only view. Return hit rectangles in CSS pixels, not device pixels.
export function drawAtlas(canvas,data,center,here,zoom,t,selected,look,s){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  c=canvas.getContext('2d');
  const X=x=>Math.round(w/2+(x-center.x)*zoom),Y=y=>Math.round(h/2+(y-center.y)*zoom);
  r(0,0,w,h,'#101124');
  for(let a=-34;a<=50;a+=3)for(let b=0;b<=30;b+=3)r(X(a),Y(b),2,2,'#232840');
  if(zoom>=22){
    const scale=zoom/24, left=center.x*24+12-w/(2*scale), top=center.y*24+12-h/(2*scale);
    const doors=new Set(data.places.filter(p=>p.room!=='locker').map(p=>`${p.x},${p.y}`));
    c.save();c.scale(scale,scale);c.translate(-left,-top);
    renderFloor(s,{room:0,locker:s.me.locker},left,top,w/scale,h/scale,
      (x,y,door=false)=>(door?doors:data.seen).has(`${x},${y}`),true);
    c.restore();
  }else for(const [a,b] of data.tiles){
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
      pins.push({u,v,height:10,width:Math.min(12,zoom*(place.room==='locker'?1:2)),place});
      continue;
    }
    box(u-8,v-9,17,18,ink);box(u-6,v-7,13,14,color);
    if(place.room==='locker'){
      for(let i=0;i<3;i++)r(u-3,v-5+i*2,7,1,ink);
      r(u+2,v+2,2,3,ink);
    }else{
      r(u-4,v-4,9,5,'#447395');r(u+2,v+2,2,2,ink);
    }
    pins.push({u,v,height:12,width:Math.min(17,zoom*2),place});
    if(active||zoom>=12){
      const text=place.name,width=text.length*6+10;
      const left=Math.max(1,Math.min(w-width-1,u-width/2));
      if(u<0||u>w)continue;
      const top=v-28-(place.room==='locker'?36:(Math.floor(place.x/4)&1)*18);
      box(left,top,width,16,color);label(text,left+width/2,top+12,ink,10);
      pins.push({u:left+width/2,v:top+8,width:width/2,height:9,place});
    }
  }
  if(selected){
    const cx=X(selected.x),cy=Y(selected.y);
    for(const [radius,color] of [[13,ink],[11,gold]]){
      c.beginPath();c.arc(cx,cy,radius,0,Math.PI*2);c.lineWidth=3;c.strokeStyle=color;c.stroke();
    }
    box(cx-3,cy-3,7,7,gold);
  }
  const x=X(here.x),y=Y(here.y);
  c.beginPath();c.arc(x,y-3,13+2*Math.sin(t/200),0,Math.PI*2);c.lineWidth=2;c.strokeStyle=pink;c.stroke();
  kid(x,y,look);return pins;
}
