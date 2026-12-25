// AGPL-3.0-only • Isolated local replay of a fictional Tuesday.
import {episodeArt as art} from './art.js';
import {episodeSpot} from './spots.js';
import {receiver} from './air.js';
const config=await fetch('/episode.json',{cache:'no-store'});
if(!config.ok)throw Error('Could not load episode');
const {school,plans,fictionalAds,showAds}=await config.json();
const timetable=id=>plans[id-1];
function clockLabel(second) {
  const minute = Math.floor(second / 60);
  return `${Math.floor(minute / 60) % 12 || 12}:${String(minute % 60).padStart(2, "0")} ${minute < 720 ? "AM" : "PM"}`;
}

school.me={};

const $=s=>document.querySelector(s), people=['Jay','Pico','Maple','Byte'],looks=[1,2,3,0],start=27000,finish=61200;
const days=people.map((name,i)=>({name,plan:timetable([1,1,2,3][i]),events:[]}));
function encounter(time,who,lines,topic='routine'){
 let t=time*60;
 for(const [i,line] of lines.entries()){
   const actor=line[0],words=line.slice(1),duration=words?Math.max(4,Math.ceil(words.length/10)+1):3;
   const event={t,actor,words,duration,who,topic,first:i===0};
   for(const id of who)days[id].events.push(event);
   t+=duration;
 }
}
encounter(455,[0,1],['1Your backpack’s humming.','0That’s my lunch.','1You brought a bee?','0My phone’s in the same pocket.']);
encounter(462,[0,2],['2Can I ask you something?','0Yeah.','2At lunch, how do you know where to sit?','0I put my bag down. Then I get food.','2No. How do you know where you CAN sit?','-','0I guess I go where I went yesterday.','2I was home yesterday.'],'seat');
encounter(474,[1,3],['3Hold this a second.','1Why is it wet?','3Water bottle.','1Oh, good.']);
encounter(482,[0,1],['1You got a pencil?','0You still have mine from Friday.','1Oh. Here.','-','1Can I borrow it?'],'pencil');
encounter(505,[0,1],['1Is yours doing that?','0What?','1Making little holes when you erase.','0You’re using the metal part.']);
encounter(552,[0,1],['0Do you think anybody sits by the window?','1In here?','0At lunch.','1Nobody. It’s freezing over there.'],'seat');
encounter(608,[0,1],['1Don’t shake it.','-','0I didn’t.','1Okay. Now don’t tell her I shook it.']);
encounter(655,[0,1],['1What time is it?','0Ten fifty-five.','-','1What time is it now?']);
encounter(701,[0,1],['1Why are we all the way over here?','0I like the window.','1You’re wearing your coat.','-','1You want me to move your bag?','0Not yet.'],'seat');
encounter(704,[0,1,2],['2Oh. Somebody’s sitting there.','0Yeah.','-','0You.','-','2You could’ve just said that this morning.','0I didn’t think of it this morning.','-','2Are you gonna eat those?','0Half.'],'seat');
encounter(715,[0,1,2,3],['3Who ordered the square pizza?','1It’s all square.','3So how do I find mine?']);
encounter(726,[0,2],['2What do you do after school?','0I fold papers in the newsroom.','2That’s a club?','0They say it is.'],'seat');
encounter(742,[0,1],['1You’re supposed to go around the cone.','0I did.','1The other cone.']);
encounter(798,[0,1],['1Here’s your pencil.','0It got shorter.','1I had a lot of ideas.'],'pencil');
encounter(850,[0,1],['0How do you spell cafeteria?','1Look at the sign.','0It says LUNCH.']);
encounter(892,[0,3],['3Fold it the other way.','0I did the whole stack like this.','3I know.']);
encounter(929,[0,2],['2I tried it.','0Folding papers?','2No. I put my bag down.','-','2You can sit here.','0Oh, I usually sit over—','-','0Thanks.'],'seat');
encounter(963,[0,2],['0That one’s crooked.','2That one’s yours.']);
encounter(1017,[0,2],['2Tomorrow, can we sit somewhere else?','-','0Yeah.','2It’s freezing by that window.','-','0I know.'],'seat');
for(const day of days){
 for(const slot of day.plan){
   if(slot.type==='class')for(let t=slot.start+45;t<slot.end-9;t+=75){
     if(day.events.some(e=>Math.abs(e.t-t)<10))continue;
     const symbols='?4#kXR%p7+9@!';day.events.push({t,actor:'T',words:Array.from({length:18},(_,i)=>symbols[(i*7+t*i*i+t)%symbols.length]).join(''),duration:6,topic:'class'});
   }
 }
 day.events.sort((a,b)=>a.t-b.t);
}
// Keep recurring interactions and the walk into lunch. Every cut points to school seconds.
const cuts=[];let length=0;
function cut(t,d,card=''){cuts.push({t,d,at:length,card});length+=d}
cut(start,4,'The Window Seat');
for(const e of days[0].events){
 if(!['seat','pencil'].includes(e.topic))continue;
 if(e.first){
  if(e.t===701*60)cut(698*60,5);
  if(e.t===552*60)cut(550*60+45,4);
  cut(e.t-3,3);
 }
 cut(e.t,e.duration);
}
cut(finish-5,5,'End of episode');
const canvas=$('canvas'),ctx=canvas.getContext('2d'),buf=document.createElement('canvas');buf.width=408;buf.height=240;
const sound=receiver($('.airVolume')),slider=$('#seek'),rate=$('#rate'),pause=$('#pause');
let channel=0,edited=true,playing=true,positions=[0,0,0,0,0],prev=performance.now(),lastDraw=0,flashUntil=prev+480,oldStep=-1;
const idx=()=>edited?0:channel+1,pos=()=>positions[idx()],limit=()=>edited?length:finish-start;
function source(){const clip=edited?cuts.findLast(v=>v.at<=pos()):null;return {clip,t:Math.min(finish-.01,clip?clip.t+pos()-clip.at:start+pos())}}
const stamp=v=>[Math.floor(v/3600),Math.floor(v/60)%60,Math.floor(v%60)].map(n=>String(n).padStart(2,'0')).slice(v>=3600?0:1).join(':');
function draw(){
 const {clip,t}=source(),day=days[channel],slot=day.plan.findLast(v=>v.start<=t),age=t-slot.start;
 const event=day.events.find(e=>e.t<=t&&t<e.t+e.duration),near=event??day.events.find(e=>e.first&&e.t>t&&e.t-t<=3);
 const room=slot.room,walking=!room||age<7||slot.end-t<6, step=Math.floor(t*3)%2?1:-1;
 const others=near?.who?.filter(i=>i!==channel)??(slot.type==='class'&&channel<2?[1-channel]:[]);
 const x=walking?204+Math.sin(t*.36)*46:174, y=room?154:151;
 art.bg(buf,school,room);
 for(let n=0;n<10;n++){
  const px=room?[49,88,301,346,50,102,296,345,134,270][n]:(t*(n%2?27:-22)+n*65+2e6)%450-20;
  const py=room?(n<4?108:201):92+n%4*31;
  if(Math.abs(px-x)>75)art.actor(px,py,n%4,room?0:step,n%2?1:-1);
 }
 if(slot.type==='class')art.actor(202,84,3,0,0);
 const coords=[{id:channel,x,y},...others.map((id,j)=>({id,x:x+[49,-44,84][j],y:y+j*9}))];
 const speaker=coords.find(q=>q.id===Number(event?.actor));
 for(const q of coords){
  const talking=speaker===q&&Math.floor(t*4)%2;
  art.actor(q.x,q.y-talking*1.8,looks[q.id],walking?step:0,q.x>x?-1:1);
 }
 const g=buf.getContext('2d');
 if(room===2&&t<704*60+13){g.fillStyle='#312745';g.fillRect(127,149,15,17);g.fillStyle='#d5694e';g.fillRect(129,151,11,12);g.fillStyle='#ffde96';g.fillRect(131,156,7,2)}
 if(walking&&playing&&oldStep!==Math.floor(t*2)&&Number(rate.value)<=2){oldStep=Math.floor(t*2);sound(210,.12,.44)}
 const close=!!speaker&&edited,zoom=close?3.1+(t-event.t)*.075:near?2.3:1.65;
 const center=close?speaker.x:x,cy=close?y-17:room?113:129;
 ctx.imageSmoothingEnabled=false;ctx.fillStyle='#281f37';ctx.fillRect(0,0,408,306);
 ctx.drawImage(buf,Math.round(204-center*zoom),Math.round(153-cy*zoom),408*zoom,240*zoom);
 $('#dialogue').hidden=!event?.words;$('#words').textContent=event?.words||'';
 $('#speaker').textContent=event?.actor==='T'?slot.teacher:people[event?.actor]||'';
 $('#dialogue').style.setProperty('--tail',(speaker?50+(speaker.x-center)*zoom*.28:50)+'%');
 $('#bug').textContent=clockLabel(t)+' · '+slot.name;
 $('#slate').hidden=!clip?.card;if(clip?.card)$('#slate').innerHTML='<small>EVILLE MIDDLE</small>'+clip.card+'<small>SEASON 1 / EPISODE 1</small>';
 slider.max=limit();slider.value=pos();$('#elapsed').textContent=edited?stamp(pos())+' / '+stamp(length):stamp(t);
 $('#caption').textContent=edited?'The Window Seat':day.name+' · '+slot.name;
 $('#note').textContent=edited?'Jay · CH 01':clockLabel(t);
 $('#episode').setAttribute('aria-pressed',edited);$('#full').setAttribute('aria-pressed',!edited);
 $('#original').hidden=!edited;pause.textContent=playing?'Pause':pos()>=limit()?'Replay':'Play';
 $('#dial').textContent='0'+(channel+1);$('#dial').style.setProperty('--turn',channel*90+'deg');
}

let breakEnd=0;const ad=$('.airAd');
function cancel(){ad.hidden=true;breakEnd=0;prev=performance.now()}
function showAd(n){const [brand,,,icon,line,punch]=episodeSpot(fictionalAds,n);ad.innerHTML=`<b>${brand}</b><span>${icon}</span><div>${line}</div><em>${punch}</em><button aria-label="Skip Ad">Skip Ad <time>5</time></button>`;ad.hidden=false;breakEnd=performance.now()+5000;ad.querySelector('button').onclick=cancel}
// Playback and the timeline use the same episode-second offsets.
const breaks=[];
for(let at=60;at<length-5;at+=60){
  breaks.push(at);
  const tick=document.createElement('i');
  tick.style.left=`${100*at/length}%`;
  $('#breaks').append(tick);
}
function syncBreaks(){
  const visible=edited&&$('#ads').checked;
  $('#breaks').hidden=!visible;
  slider.setAttribute('aria-label',visible?'Playback position. Ad breaks at '+breaks.map(stamp).join(', '):'Playback position');
}
$('#ads').onchange=()=>{cancel();syncBreaks()};
function seek(n){cancel();positions[idx()]=Math.min(limit(),Math.max(n,0));draw()}
slider.oninput=()=>seek(+slider.value);$('#back').onclick=()=>seek(pos()-10);$('#next').onclick=()=>seek(pos()+10);
pause.onclick=()=>{if(pos()>=limit()){if(edited)beginViewing();seek(0)}playing=!playing;prev=performance.now();draw()};
function mode(n,edit,original=false){const from=source().t;cancel();channel=n;edited=edit;if(original)positions[1]=from-start;configureSpeed();draw()}
$('#episode').onclick=()=>mode(0,true);$('#full').onclick=()=>mode(channel,false,edited);$('#original').onclick=()=>mode(0,false,true);
$('#dial').onclick=()=>{const n=(channel+1)%4;flashUntil=performance.now()+380;$('.airBars').hidden=false;sound(3200,.32,.5);mode(n,!n)};
function render(now){const dt=Math.min(.3,Math.max(0,(now-prev)/1000));prev=now;
 if(now>=flashUntil){$('.airBars').hidden=true;
 if(breakEnd){if(now>=breakEnd)cancel();else ad.querySelector('time').textContent=Math.ceil((breakEnd-now)/1000)}
 else if(playing&&!document.hidden){const before=pos();positions[idx()]=Math.min(limit(),before+dt*Number(rate.value));
 if(edited&&$('#ads').checked){
   const spot=breaks.findIndex(at=>before<at && pos()>=at);
   if(spot!==-1)showAd(spot+1);
 }
 if(pos()>=limit())playing=false;
 if(!playing||now-lastDraw>60){draw();lastDraw=now}
 }}requestAnimationFrame(render)}
function configureSpeed(){
  const speeds=edited?[0.5,1,1.5,2]:[1,2,5,30,120,600];
  rate.replaceChildren(...speeds.map(n=>new Option(n+'×',String(n))));
  rate.value='1';
  $('#episodeAds').hidden=!edited;
  syncBreaks();
}
function beginViewing(){
  $('#ads').checked=showAds;
  syncBreaks();
}
window.addEventListener('pageshow',e=>{if(e.persisted){cancel();beginViewing()}});
configureSpeed();beginViewing();draw();requestAnimationFrame(render);
