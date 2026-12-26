// AGPL-3.0-only • Local player for recorded Auto days. Playback never invokes a planner.
import {episodeArt as art} from './art.js';
import {receiver} from './air.js';
import {episodeSpot} from './spots.js';
const $=id=>document.getElementById(id), find=selector=>document.querySelector(selector);
const pad=n=>String(n).padStart(2,'0');
const elapsed=n=>`${pad(Math.floor(n/60))}:${pad(Math.floor(n%60))}`;
function clock(t){
  const n=27000+Math.floor(t),h=Math.floor(n/3600);
  return `${h%12||12}:${elapsed(n%3600)} ${h>=12?'PM':'AM'}`;
}
function lastAt(items,t){
  let lo=0,hi=items.length;
  while(lo+1<hi){const mid=(lo+hi)>>1;if(items[mid].at<=t)lo=mid;else hi=mid}
  return lo;
}
async function open(){
  const response=await fetch('/autoday.json',{cache:'no-store'});
  if(!response.ok)throw Error('School unavailable');
  const {school,days:traditional,tauDays,students,copy,showAds,fictionalAds}=await response.json();
  let days=tauDays,trial=tauDays,pending;
  const auto=$('tauAuto');
  school.me={};
  const canvas=find('canvas'),ctx=canvas.getContext('2d'),layer=document.createElement('canvas');
  layer.width=408;layer.height=306;const g=layer.getContext('2d');ctx.imageSmoothingEnabled=false;
  const sound=receiver(find('.airVolume')),bars=find('.airBars'),ad=find('.airAd');
  const seek=$('seek'),pause=$('pause'),rate=$('rate'),ads=$('ads');
  let date=0,ch=0,playing=true,edit=true,flash=0,prev=performance.now(),last=0,breakEnd=0,foot=-1;
  function prepare(d,world){
    const visible=new Map();
    d.frames=d.changes.map(([at,delta])=>{
      for(const [id,room,x,y] of delta){
        if(room===undefined)visible.delete(id);
        else visible.set(id,{...d.roster[id],room,x,y});
      }
      return {at,cast:[visible.get(d.id),...[...visible.values()].filter(q=>q.id!==d.id)]};
    });
    delete d.changes;
    d.duration=0;d.editPos=0;d.dayPos=0;
    for(const cut of d.cuts){cut.at=d.duration;d.duration+=cut.end-cut.start}
    d.spots=[];for(let t=60;t<d.duration-5;t+=60)d.spots.push(t);
    d.jump=d.encounters.map(e=>e.at);
    d.resumeKey=`ms:auto:${world}:${d.number}:${d.id}:${d.name}:${d.frames.length}`;
    try{d.dayPos=Math.max(0,Math.min(d.seconds,Number(sessionStorage.getItem(d.resumeKey))||0))}catch{}
  }
  const current=()=>{
    const d=days[date][ch];
    if(!d.frames)prepare(d,days===traditional?'week':days===tauDays?'tau':'delegated');
    return d;
  };
  const pos=()=>edit?current().editPos:current().dayPos;
  const limit=()=>edit?current().duration:current().seconds;
  function original(){
    const d=current(),t=pos();
    if(!edit)return Math.min(t,d.seconds-.001);
    const cut=d.cuts[lastAt(d.cuts,t)];return Math.min(cut.end-.001,cut.start+t-cut.at);
  }
  function save(){if(!edit&&(days===traditional||days===tauDays))try{sessionStorage.setItem(current().resumeKey,String(pos()))}catch{}}
  window.addEventListener('pagehide',save);
  function place(n){const d=current();d[edit?'editPos':'dayPos']=Math.min(limit(),Math.max(0,n))}
  function cancel(){ad.hidden=true;breakEnd=0;prev=performance.now()}
  function showAd(i){
    const [brand,,,icon,line,punch]=episodeSpot(fictionalAds,i);
    ad.innerHTML='<b></b><span></span><div></div><em></em><button aria-label="Skip Ad">Skip Ad <time>5</time></button>';
    [brand,icon,line,punch].forEach((v,n)=>ad.children[n].textContent=v);
    ad.lastChild.onclick=cancel;breakEnd=performance.now()+5000;ad.hidden=false;
  }
  function markers(){
    cancel();const active=edit&&ads.checked;
    $('breaks').replaceChildren();$('breaks').hidden=!active;
    if(active)for(const t of current().spots){const tick=document.createElement('i');tick.style.left=100*t/limit()+'%';$('breaks').append(tick)}
    seek.setAttribute('aria-label',active?'Playback position. Ad breaks: '+current().spots.map(elapsed).join(', '):'Playback position');
  }
  function draw(){
    const d=current(),t=original(),i=lastAt(d.frames,t),f=d.frames[i],before=d.frames[i-1];
    const slot=d.plan.findLast(v=>v.start<=t),event=d.encounters.find(v=>v.at<=t&&v.end>t);
    const line=event?.lines.findLast(v=>v.at<=t);
    const cast=f.cast.map(p=>{
      const old=before?.cast.find(v=>v.id===p.id),moving=old&&old.room===p.room&&Math.abs(old.x-p.x)+Math.abs(old.y-p.y)===1&&t-f.at<.82;
      const remaining=moving?1-(t-f.at)/.82:0;
      return {...p,px:p.x*24+12+(moving?(old.x-p.x)*24*remaining:0),py:p.y*24+12+(moving?(old.y-p.y)*24*remaining:0),moving};
    });
    const me=cast[0],speaker=cast.find(p=>p.id===line?.id);
    const left=me.room?0:Math.round(me.px-204),top=me.room?-33:Math.round(me.py-153);
    art.perspective(layer,school,me,left,top);
    const talk=!!speaker;
    if(slot.type==='class'&&me.room===slot.room)art.actor(204,82-top,3,0,0);
    for(const q of cast.slice().reverse()){
      const step=q.moving?Math.round(Math.sin(t*15)):0;
      const x=q.px-left,y=q.py-top+(Math.sin(t*3+q.id)>0?1:0);
      const peer=talk&&event.pair.includes(q.id)?cast.find(v=>v.id!==q.id&&event.pair.includes(v.id)):null;
      const dx=peer&&peer.px===q.px&&peer.py===q.py?(q===me?10:-10):0;
      art.actor(x+dx,y,q.look,step,peer?Math.sign(peer.px-q.px)||-Math.sign(dx):0);
      if(q===speaker){g.fillStyle='#422a55';g.fillRect(x+dx-4,y-24,8,6);g.fillStyle='#9bf4cd';g.fillRect(x+dx-3,y-23,6,4)}
      if(q===me){g.fillStyle='#462c4c';g.fillRect(x+dx-5,y-24,10,6);g.fillStyle='#ffda64';g.fillRect(x+dx-4,y-23,8,4)}
    }
    const zoom=talk&&edit?2.45+.12*((t-line.at)/5):me.room?1.22:1.18;
    const focus=talk&&edit?speaker:me;
    const cx=me.room&&!talk?204:focus.px-left,cy=me.room&&!talk?153:focus.py-top;
    const sx=Math.max(408-408*zoom,Math.min(0,204-cx*zoom));
    const sy=Math.max(306-306*zoom,Math.min(0,(talk?196:153)-cy*zoom));
    ctx.drawImage(layer,Math.round(sx),Math.round(sy),408*zoom,306*zoom);
    if(playing&&me.moving&&foot!==Math.floor(t*2)&&Number(rate.value)<=2){foot=Math.floor(t*2);sound(200,.15,.35)}
    const lecture=!line && slot.type==='class' && me.room===slot.room && Math.floor(t)%23<7;
    const thought=d.id===0?d.thoughts?.find(v=>v.at<=t&&v.end>t):null;
    $('thought').hidden=!thought;
    $('thought').textContent=thought?.text??'';
    $('dialogue').hidden=!line&&!lecture;
    $('speaker').textContent=speaker?.name??(lecture?slot.teacher:'');
    $('words').textContent=line?.text??(lecture?Array.from({length:18},(_,k)=>'R9$%?w27#pQ!'[(k*7+Math.floor(t/4)*(k+1))%12]).join(''):'');
    $('bug').textContent=clock(t)+' · '+(me.room?school.rooms[me.room]:'Hall');
    $('note').textContent=slot.name;
    $('elapsed').textContent=edit?elapsed(pos())+' / '+elapsed(limit()):clock(t);
    seek.value=pos();seek.setAttribute('aria-valuetext',clock(t));
    pause.textContent=playing?'Pause':pos()>=limit()?'Replay':'Play';
  }
  function skim(d){
    const mind=$('mind'),list=$('moments');
    mind.open=false;list.replaceChildren();
    mind.hidden=d.id!==0||!d.thoughts?.length;
    $('count').textContent='';
    if(mind.hidden)return;
    $('count').textContent=`${d.thoughts.length} today`;
    for(const {at,title,text} of d.thoughts){
      const button=document.createElement('button'),time=document.createElement('time');
      const heading=document.createElement('b');heading.textContent=title;
      time.textContent=clock(at);button.append(time,heading,document.createElement('br'),text);
      button.onclick=()=>{
        playing=false;edit=false;place(at);sync();save();
        mind.querySelector('summary').focus({preventScroll:true});
        $('guestTV').scrollIntoView({block:'nearest'});
      };
      list.append(button);
    }
    list.scrollTop=0;
  }
  function sync(){
    const d=current();seek.max=limit();skim(d);
    $('weeks').hidden=false;
    $('trial').setAttribute('aria-pressed',days!==traditional);
    $('traditional').setAttribute('aria-pressed',days===traditional);
    $('phone').hidden=days===traditional||d.id!==0;
    if($('phone').hidden)pending?.abort();
    const active=trial!==tauDays;
    auto.setAttribute('aria-pressed',active);
    auto.textContent=$('phoneTag').textContent=active?'Tau Auto · On':'Tau Auto · Off';
    if(!$('phone').hidden){
      const weekday=$('day').options[date].text.split(' · ')[0];
      $('snapshot').textContent=`${d.name} · End of ${weekday}`;
      $('joined').textContent=d.tau.joined?'Yes':'No';
      $('verified').textContent=d.tau.verified?'Yes':'No';
      $('attended').textContent=d.tau.daysAttended+(d.tau.daysAttended===1?' day':' days');
    }
    $('caption').textContent=edit?d.title:d.name+' · Full Day';
    $('dial').textContent=pad(ch+1);$('dial').style.setProperty('--turn',ch*90+'deg');
    $('episode').setAttribute('aria-pressed',edit);$('full').setAttribute('aria-pressed',!edit);
    $('jumps').hidden=edit;$('original').hidden=$('episodeAds').hidden=!edit;
    const speeds=edit?[.5,1,1.5,2]:[1,2,5,30,120,600];
    rate.replaceChildren(...speeds.map(n=>new Option(n+'×',String(n))));rate.value='1';
    $('bell').replaceChildren(new Option('Jump to bell',''),...d.plan.map(v=>new Option(clock(v.start)+' · '+v.name,String(v.start))));
    $('context').textContent=`${d.name} · ${ch?'NPC':copy?'Local avatar copy':'Test avatar'} · Auto · S01 E0${d.number}`;
    $('about').textContent=`${students} students · 7:30 AM to 5 PM. ${copy?'Using a copy of this local player’s Soul and Auto preferences.':'Jerome is a stand-in, with walking, chat and help enabled. No hosted account was read.'} Souls and memories carry through all five days. No live school clock is changed.`;
    markers();draw();
  }
  function change(){flash=performance.now()+380;bars.textContent='OFF THE AIR';bars.hidden=false;sound(3400,.32,.5);sync()}
  function compare(week){if(week!==days){save();days=week;change()}}
  $('trial').onclick=()=>compare(trial);
  $('traditional').onclick=()=>compare(traditional);
  auto.onclick=async()=>{
    if(trial!==tauDays){trial=tauDays;compare(trial);return}
    pending=new AbortController();auto.disabled=true;
    $('feedback').textContent='Simulating a new week…';
    try{
      const r=await fetch('/autoday.json',{method:'POST',mode:'same-origin',signal:pending.signal,
        headers:{'Content-Type':'application/json'},body:JSON.stringify({tauAuto:true})});
      if(!r.ok)throw Error();
      const result=await r.json();
      if(result.copy!==copy||result.tauDays[0][0].name!==tauDays[0][0].name)throw Error();
      if(!pending.signal.aborted){trial=result.tauDays;compare(trial)}
      $('feedback').textContent='';
    }catch{
      $('feedback').textContent=pending.signal.aborted?'':'Tau Auto is still off. Reload and try again.';
    }finally{pending=null;auto.disabled=false}
  };
  window.addEventListener('pagehide',()=>{
    pending?.abort();trial=tauDays;
    if(days!==traditional)days=tauDays;
  });
  window.addEventListener('pageshow',e=>{if(e.persisted)sync()});
  function jump(t){cancel();place(t);if(pos()>=limit())playing=false;draw();save()}
  seek.oninput=()=>jump(Number(seek.value));$('back').onclick=()=>jump(pos()-10);$('next').onclick=()=>jump(pos()+10);
  $('bell').onchange=()=>{if($('bell').value){jump(Number($('bell').value));$('bell').selectedIndex=0}};
  $('nextEvent').onclick=()=>jump(current().jump.find(t=>t>pos()+.2)??limit());
  $('prevEvent').onclick=()=>jump(current().jump.findLast(t=>t<pos()-1)??0);
  $('dial').onclick=()=>{save();ch=(ch+1)%days[date].length;change()};
  $('day').onchange=()=>{save();date=Number($('day').value);ads.checked=showAds;playing=true;edit=true;change()};
  $('full').onclick=()=>{if(edit){edit=false;sync()}};
  $('original').onclick=()=>{const to=original();edit=false;place(to);sync();save()};
  $('episode').onclick=()=>{save();edit=true;sync()};
  pause.onclick=()=>{if(pos()>=limit()){place(0);ads.checked=showAds;markers()}playing=!playing;draw();save()};
  ads.onchange=markers;
  function animate(now){
    const dt=Math.max(0,Math.min(.3,(now-prev)/1000));prev=now;
    if(now>=flash){bars.hidden=true;
      if(breakEnd){if(now>=breakEnd)cancel();else ad.querySelector('time').textContent=Math.ceil((breakEnd-now)/1000)}
      else if(playing&&!document.hidden){
        const before=pos();place(before+dt*Number(rate.value));
        if(edit&&ads.checked){const i=current().spots.findIndex(t=>before<t&&pos()>=t);if(i>=0)showAd(i+1)}
        if(pos()>=limit())playing=false;
        if(!playing||now-last>38){draw();last=now}
      }
    }
    requestAnimationFrame(animate);
  }
  ads.checked=showAds;$('panel').hidden=false;change();requestAnimationFrame(animate);
}
open().catch(error=>{console.error(error);find('.airBars').textContent='Simulation unavailable. Reload to retry.'});
