// AGPL-3.0-only. Deterministic lanes shared by the renderer and range checks.
import { spines } from "./halls.js";
const first = [
  "Ari",
  "Eli",
  "Bea",
  "Jo",
  "Ren",
  "Kai",
  "Noa",
  "Leo",
  "Lux",
  "Uma",
  "Sam",
  "Ira",
  "Lou",
  "Sky",
  "Cal",
  "Jin",
];
const last = "BDFGHJKLMNRSTVW";
export const extras = Array.from({ length: 144 }, (_, i) => ({
  id: `hall-${i}`,
  name: first[i % 16] + " " + last[Math.floor(i / 16)],
  look: (i + 1) % 4,
  mode: "NPC",
  commuter: i,
}));
// A circuit connects entrances, the south loop and the central crossing.
const lanes = new Map();
function circuit(i, doors, from, to) {
  const id = [i, doors[from - 1], doors[to - 1]].join();
  if (lanes.has(id)) return lanes.get(id);
  const points = [];
  let x = doors[from - 1],
    y = 3;
  function go(a, b) {
    while (x !== a || y !== b) {
      points.push({ x, y });
      if (x !== a) x += Math.sign(a - x);
      else y += Math.sign(b - y);
    }
  }
  const north = 4 + (i % 5),
    south = 22 + (i % 5),
    offset = i === 0 ? 0 : (i % 5) - 2;
  const west = spines[1] + offset,
    east = spines[3] + offset,
    middle = 8 + offset;
  go(x, north);
  const leg = i % 3 === 0 ? middle : i % 2 ? west : east;
  go(leg, north);
  if (i % 4 === 0) {
    go(x, south);
    go(spines[i % 2 ? 4 : 0] + offset, south);
  } else {
    go(x, 13 + (i % 5));
    go(leg === east ? west : east, y);
    if (i % 3 === 0) {
      go(x, south);
      go(middle, y);
    }
  }
  go(x, north);
  go(doors[to - 1], north);
  go(x, 3);
  points.push({ x, y });
  if (lanes.size > 4096) lanes.clear();
  lanes.set(id, points);
  return points;
}
// A locker stop is opt-in: ordinary commuters keep their existing route.
// Traverse only horizontal corridors and vertical spines; the stop and the
// advisory door are server assigned, never client-supplied action coordinates.
function viaLocker(q,doors,elapsed,duration){
  const {stop,...regular}=q;
  const leave=1640+(q.commuter%40),outbound=elapsed>=leave;
  const origin=outbound?stop:commuterPosition(regular,doors,1425,duration);
  const goal=outbound?{x:doors[q.to-1],y:3}:stop;
  let {x,y}=origin,steps=Math.floor(2*(elapsed-(outbound?leave:1425)));
  function go(axis,target){
    const distance=target-axis,n=Math.min(steps,Math.abs(distance));
    steps-=n;return axis+Math.sign(distance)*n;
  }
  if(y>9&&y<22&&!(y>=13&&y<=17&&x>=-12&&x<=28))y=go(y,y<13?8:23);
  if(y<=9||y>=22||y>=13&&y<=17){
    const spine=spines.reduce((a,b)=>Math.abs(x-a)<Math.abs(x-b)?a:b);
    const cross=y>=13&&y<=17?8:spine;
    x=go(x,cross);y=go(y,goal.y);x=go(x,goal.x);
  }
  if(outbound&&x===goal.x&&y===goal.y&&steps)return {room:q.to,x:8,y:8};
  return {room:0,x,y};
}
export function commuterPosition(q, doors, elapsed, duration) {
  if(q.stop&&elapsed>=1425)return viaLocker(q,doors,elapsed,duration);
  const i = q.commuter,
    path = circuit(i, doors, q.from, q.to);
  const step = Math.floor(elapsed * (2 + (i % 3)));
  const spread =
    i === 0
      ? path.findIndex((t) => Math.abs(t.x - 8) + Math.abs(t.y - 15) <= 2)
      : Math.floor(((i * 0.61803398875) % 1) * path.length);
  // Stagger ongoing foot traffic. End the final leg at the assigned door.
  const total = path.length * 2 - 2;
  const left = duration - elapsed;
  let index = (step + Math.max(0, spread)) % total;
  if (index >= path.length) index = total - index;
  if (left <= 45) {
    let last =
      (Math.floor((duration - 45) * (2 + (i % 3))) + Math.max(0, spread)) %
      total;
    if (last >= path.length) last = total - last;
    index =
      last +
      Math.floor(
        (path.length - 1 - last) *
          Math.max(0, Math.min(1, (45 - left) / (20 + (i % 25)))),
      );
    if (index === path.length - 1) return { room: q.to, x: 8, y: 8 };
  }
  return { room: 0, ...path[index] };
}
