// AGPL-3.0-only • Coordinates shared by collision, camera, discovery and routing.
export const crossing = Object.freeze({x:8,y:15});
export const spines = [-22,-8,8,24,36];
export function floor(x,y) {
  if (x < -32 || x > 48) return false;
  return (x>=-12 && x<=28 && y>=13 && y<=17) ||
    (y>=3 && y<=9) || (y>=22 && y<=26) ||
    (y>9 && y<22 && spines.some(col=>Math.abs(x-col)<=2));
}
// Secondary entrances use the same era-specific door permutation as the main hall.
export const south = [-30,-14,-2,14,30,42];
export function entrance(doors,x,y) {
  if(y!==3 && !(y===22 && south.includes(x)))return 0;
  return doors.indexOf(x)+1;
}
// Reveal a short distance along connected floor, never through a wall.
export function discoveries({me,doors,rooms}) {
  const trail=new Set(me.trail), seen=new Set(trail);
  const queue=[...trail].map(tile=>tile.split(',').map(Number));
  for(let depth=0,from=0;depth<3;depth++){
    const end=queue.length;
    for(;from<end;from++){
      const [x,y]=queue[from];
      for(const [a,b] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
        const key=`${a},${b}`;
        if(floor(a,b)&&!seen.has(key)){seen.add(key);queue.push([a,b])}
      }
    }
  }
  const places=[{x:me.locker.x,y:3,name:`Locker #${me.locker.number}`,room:'locker'}];
  doors.forEach((x,i)=>{
    const room=i+1;
    const nearDoor=y=>[`${x},${y}`,`${x},${y+1}`,`${x-1},${y}`,`${x+1},${y}`].some(k=>trail.has(k));
    const lower=south.includes(x)&&nearDoor(22);
    if(nearDoor(3)||me.legacyVisits?.includes(room))places.push({room,x,y:3,name:rooms[room]});
    if(lower)places.push({room,x,y:22,name:rooms[room]});
  });
  return {seen,tiles:queue,places};
}
export function outside(p,doors) {
  return {x:doors[p.room-1],y:p.entryY===22?22:3};
}
// Supercover ray between tile centers. A diagonal cannot see through a corner.
export function canSee(p,x,y,limit=11.6){
  if(![x,y,p.x,p.y].every(Number.isInteger))return false;
  if(p.room)return x>=0&&x<=16&&y>=3&&y<=9;
  const dx=x-p.x,dy=y-p.y;
  if(!floor(x,y)||Math.hypot(dx,dy)>=limit)return false;
  const sx=Math.sign(dx),sy=Math.sign(dy),nx=Math.abs(dx),ny=Math.abs(dy);
  let i=0,j=0,a=p.x,b=p.y;
  while(i<nx||j<ny){
    const delta=(1+2*i)*ny-(1+2*j)*nx;
    if(!delta&&(!floor(a+sx,b)||!floor(a,b+sy)))return false;
    if(delta<=0){a+=sx;i++}
    if(delta>=0){b+=sy;j++}
    if(!floor(a,b))return false;
  }
  return true;
}
