// AGPL-3.0-only
import {paint} from './art.js';

import {spotAt} from './spots.js';
let lastBreak;
// The NPC feed is visual. Synthesize receiver noise and footsteps locally,
// without opening a microphone or playing anything before a user gesture.
export function receiver(knob){
  let ctx,master,noise,level=0,drag;
  function sound(hz,duration,strength,loop=false){
    if(!master || !level)return;
    const source=ctx.createBufferSource(), filter=ctx.createBiquadFilter(), env=ctx.createGain();
    source.buffer=noise;source.loop=loop;
    filter.frequency.value=hz;
    env.gain.value=strength;
    source.connect(filter).connect(env).connect(master);
    const now=ctx.currentTime;
    source.start(now);
    if(!loop){
      env.gain.exponentialRampToValueAtTime(.0001,now+duration);
      source.stop(now+duration);
    }
  }
  function set(value){
    level=Math.min(100,Math.max(0,Math.round(value/5)*5));
    knob.setAttribute('aria-valuenow',level);
    knob.setAttribute('aria-valuetext',level?level+' percent':'Muted');
    knob.style.setProperty('--turn',(-135+level*2.7)+'deg');
    knob.textContent=level?level:'VOL';
    if(!ctx && level){
      ctx=new AudioContext();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
      noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
      const samples=noise.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      sound(540,0,.065,true);
    }
    if(!ctx)return;
    if(ctx.state==='suspended')ctx.resume();
    master.gain.value=level/100;
    sound(2200,.085,.33);
  }
  set(0);
  knob.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0)return;
    knob.setPointerCapture(e.pointerId);
    drag={y:e.clientY,x:e.clientX,start:level,moved:false};
  };
  knob.onpointermove=e=>{
    if(!drag || !knob.hasPointerCapture(e.pointerId))return;
    const delta=e.clientX-drag.x+drag.y-e.clientY;
    if(Math.abs(delta)>4)drag.moved=true;
    if(drag.moved && Math.round((drag.start+delta)/5)*5!==level)set(drag.start+delta);
  };
  knob.onclick=e=>{if(!e.detail || !drag?.moved)set(level===100?0:level+10)};
  knob.onkeydown=e=>{
    const value={ArrowUp:level+5,ArrowRight:level+5,ArrowDown:level-5,ArrowLeft:level-5,Home:0,End:100}[e.key];
    if(value!==undefined){e.preventDefault();e.stopPropagation();set(value)}
  };
  const visible=()=>{if(ctx)document.hidden?ctx.suspend():ctx.resume()};
  document.addEventListener('visibilitychange',visible);
  const observer=new MutationObserver(()=>{
    if(knob.isConnected && knob.closest('dialog[open],#guestTV:not([hidden])'))return;
    observer.disconnect();document.removeEventListener('visibilitychange',visible);
    ctx?.close();master=null;
  });
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','hidden']});
  return sound;
}
export function npcScene(frame,me){
    const eyeX=me.x*24+12,eyeY=me.y*24+12;
    const view={eyeX,eyeY,zoom:1,left:me.room?0:eyeX-204,top:me.room?0:eyeY-156};
    const scene={...frame,onAir:true,broadcast:true,me:{...me,helped:{}},day:frame.date,
      students:frame.cast.filter(q=>q!==me),people:[]};
    return {scene,view};
}
export function tune(root, subscriptions=()=>[]) {
  root.innerHTML=`<div class="airCabinet">
    <div class="airScreen"><canvas width="408" height="312"></canvas>
      <div class="airAd" hidden></div><span class="airBadge"></span><div class="airBars">OFF THE AIR</div>
    </div>
    <div class="airPanel"><b>MS TV</b><button aria-label="Change channel">01</button>
      <button type="button" class="airVolume" role="slider" aria-label="Volume" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" title="Volume · tap or drag up/down">VOL</button><i></i></div>
  </div><div class="airInfo">Tuning in…</div>`;
  const find=selector=>root.querySelector(selector);
  const screen=find('.airScreen'), canvas=find('canvas'), dial=find('button');
  const bars=find('.airBars'), badge=find('.airBadge'), info=find('.airInfo');
  let channel=0, frame, scene, view, last=0, tuned=false;
  const sound=receiver(find('.airVolume'));
  const ad=find('.airAd');
  let active, timer;
  function endSpot(){
    clearTimeout(timer);active=null;ad.hidden=true;ad.replaceChildren();
  }
  function commercial(){
    const match=spotAt(frame.now,subscriptions());
    if(!match)return endSpot();
    if(match.slot===lastBreak)return;
    endSpot();
    active=lastBreak=match.slot;
    const [brand,,,icon,line,punch]=match.spot;
    ad.innerHTML=`<b></b><span></span><div></div><em></em><button aria-label="Skip Ad">Skip Ad <time></time></button>`;
    [brand,icon,line,punch].forEach((text,i)=>ad.children[i].textContent=text);
    ad.lastElementChild.onclick=endSpot;
    ad.hidden=false;
    const counter=ad.querySelector('time');
    const deadline=performance.now()+5000-match.elapsed;
    function countdown(){
      const remaining=deadline-performance.now();
      if(remaining<=0)return endSpot();
      const seconds=Math.ceil(remaining/1000);
      counter.textContent=seconds;
      counter.dateTime=`PT${seconds}S`;
      timer=setTimeout(countdown,Math.ceil(remaining-(seconds-1)*1000));
    }
    countdown();
  }
  function show(){
    const {id,period}=frame.channels[channel];
    const me=frame.cast.find(q=>q.id===id);
    if(!me)throw Error('No signal');
    const prior=scene?.me;
    if(!active && prior?.id===id && (prior.x!==me.x || prior.y!==me.y))sound(230,.16,.7);
    ({view,scene}=npcScene(frame,me));
    paint(canvas,scene,performance.now(),null,null,view);
    badge.textContent=frame.live?'LIVE':'RE-RUN';
    badge.classList.toggle('live',frame.live);
    info.textContent=`${me.name} · ${period} · ${frame.time}`;
    const detail=document.createElement('small');
    detail.textContent=`${frame.rooms[me.room]} · ${frame.date}${frame.live?'':' · Reconstructed highlights'}`;
    info.append(detail);
    bars.hidden=!tuned;
  }
  function change(){
    sound(3400,.32,.5);
    tuned=true;
    bars.hidden=false;
    setTimeout(()=>{tuned=false;bars.hidden=!!scene},330);
  }
  dial.onclick=()=>{
    if(!frame)return;
    channel=(channel+1)%frame.channels.length;
    dial.textContent=String(channel+1).padStart(2,'0');
    dial.style.setProperty('--turn',channel*90+'deg');
    change();show();
  };
  async function refresh(){
    if(!screen.isConnected || !root.closest('dialog[open],#guestTV'))return;
    if(!document.hidden)try{
      const response=await fetch('/air.json',{credentials:'omit',signal:AbortSignal.timeout(4000)});
      if(!response.ok)throw Error('Station unavailable');
      const next=await response.json();
      if(!screen.isConnected)return;
      if(next.live!==frame?.live)change();
      frame=next;show();commercial();
    }catch{
      endSpot();scene=frame=null;bars.hidden=false;info.textContent='Trying to reconnect…';
    }
    setTimeout(refresh,1000);
  }
  function animate(now){
    if(!screen.isConnected || !root.closest('dialog[open],#guestTV'))return;
    if(active && !spotAt(frame.now,subscriptions()))endSpot();
    if(scene && now-last>80){paint(canvas,scene,now,null,null,view);last=now}
    requestAnimationFrame(animate);
  }
  refresh();requestAnimationFrame(animate);
}
