// AGPL-3.0-only • Private replay stays on the signed-in client.
import {episodeArt as art,paint} from './art.js';
import {npcScene,receiver} from './air.js';
import {episodeSpot} from './spots.js';

// A retained event is evidence of a moment, not a recording of the time between.
// Never fill gaps with a timetable, current bystanders or the test screenplay.
function makeDay(me){
  const allowed=new Set(['Conversation','ContributionRecorded','Bell','Attendance','Class','Ditch','Wave','Visit']);
  const events=me.log.filter(e=>e.date && e.time && allowed.has(e.type) && Number.isInteger(e.room));
  const date=me.replay?.[0]?.date??events[0]?.date;
  const full=[];
  for(const event of me.replay?.length?me.replay:events.filter(e=>e.date===date).reverse()){
    const previous=full.at(-1);
    if(event.type!=='Inner')full.push({...event});
    else if(event.response && previous && !previous.thought && previous.time===event.time && previous.room===event.room){
      previous.thought=event;
    }else full.push({...event,thought:event});
  }
  // The short edit omits morning setup and some classroom digressions.
  // Both reels point at the same retained moments, never inferred wall time.
  const edited=full.filter((e,i)=>{
    if(e.type==='Inner')return i===full.length-1 || e.feeling==='relief' || e.feeling==='anticipation' && e.room!==0;
    return i===0 || i===full.length-1 || !['Bell','Attendance','Visit'].includes(e.type) ||
      full[i-1].room!==e.room && full[i-1].type!=='Attendance';
  });
  function reel(entries){
    let length=0;
    const cuts=entries.map(event=>{
      const at=length;
      length+=Math.max(6,2+Math.ceil(Math.max(event.text.length,event.thought?.text.length??0)/13));
      return {event,at,end:length};
    });
    return {cuts,length,position:0};
  }
  return {date,episode:reel(edited),day:reel(full)};
}
const stamp=t=>[Math.floor(t/60),Math.floor(t%60)].map(n=>String(n).padStart(2,'0')).join(':');
const layout=`<link rel="stylesheet" href="/receiver.css">
<div id="content">
<div id="player">
<section id="guestTV">
<div class="airCabinet">
<div class="airScreen">
<canvas width="408" height="306">
</canvas>
<div id="dialogue">
<b id="speaker">
</b>
<span id="words">
</span>
</div>
<div id="inside" hidden></div>
<div id="bug">
</div>
<div id="slate" hidden>
</div>
<span class="airBadge">RE-RUN</span>
<div class="airBars">OFF THE AIR</div>
<div class="airAd" hidden>
</div>
</div>
<div class="airPanel">
<b>MS TV</b>
<button id="dial" aria-label="Change channel">01</button>
<button class="airVolume" role="slider" aria-label="Volume" aria-valuemin="0" aria-valuemax="100" title="Volume · tap or drag">VOL</button>
<i>
</i>
</div>
</div>
</section>
<section id="panel">
<div class="line">
<span id="caption">
</span>
<span id="elapsed">
</span>
</div>
<div class="timeline">
<input type="range" id="seek" min="0" step="0.1" value="0" aria-label="Playback position">
<div id="breaks" hidden aria-hidden="true">
</div>
</div>
<nav id="transport">
<button id="back">−10s</button>
<button id="pause">Pause</button>
<button id="next">+10s</button>
<select id="rate" aria-label="Playback speed">
</select>
</nav>
<nav class="tabs">
<button id="episode">My Episode</button>
<button id="full">Full Day</button>
</nav>
</section>
</div>
<section id="extras" aria-label="Replay extras" tabindex="0">
<div class="line">
<button id="original">View original event</button>
<span id="note">
</span>
</div>
<details id="chapters" hidden><summary>My thoughts</summary>
<p>Tap a timestamp to pause there in Full Day.</p>
<div id="entries"></div></details>
<footer>
<label id="episodeAds">
<input type="checkbox" id="ads"> AdMe - Show Episode Ads</label>
<p id="description"></p></footer>
<slot></slot>
</section></div>`;

export function mountPersonalTV(host,state,dialog){
  const root=host.shadowRoot??host.attachShadow({mode:'open'});
  root.innerHTML=layout;
  // Keep the school's own controls and listeners in light DOM. Return them
  // to their original positions when the broadcast resumes or owners change.
  const returns=[];
  for(const node of [...host.parentElement.querySelectorAll(':scope > :not(#personalTV)'),
    ...document.querySelectorAll('#bellBar, #account, #campus-label, main > footer')]){
    const place=document.createComment('replay');
    node.replaceWith(place);
    host.append(node);
    returns.push(()=>place.replaceWith(node));
  }
  const $=selector=>root.querySelector(selector);
  const {me,rooms,hall,doors}=state();
  // Notebook cuts have no historical wing. Do not fabricate locker numbers.
  const school={rooms,hall,doors,me:{},lockers:state().ps0?.active?[]:undefined};
  const {date,episode,day}=makeDay(me);
  const sound=receiver($('.airVolume')), dial=$('#dial'), slider=$('#seek'), ad=$('.airAd');
  const canvas=$('canvas'),ctx=canvas.getContext('2d'),buf=document.createElement('canvas');
  buf.width=408;buf.height=240;
  const opt=$('#ads'),rate=$('#rate'),pause=$('#pause');
  let channel=0,reel=episode,playing=true,disposed=false,signal,request,animation;
  let nextFetch=0,last=performance.now(),flash=last+480,lastDraw=0,breakEnd=0;
  const markers=[];
  for(let at=60;at<episode.length-5;at+=60){
    markers.push(at);
    const tick=document.createElement('i');tick.style.left=100*at/episode.length+'%';
    $('#breaks').append(tick);
  }
  function stopAd(){ad.hidden=true;breakEnd=0;ad.replaceChildren()}
  function updateAds(){
    stopAd();
    const enabled=!channel && reel===episode && opt.checked;
    $('#breaks').hidden=!enabled;
    slider.setAttribute('aria-label',enabled&&markers.length?'Playback position. Ad breaks: '+markers.map(stamp).join(', '):'Playback position');
  }
  function commercial(number){
    const [brand,,,icon,line,punch]=episodeSpot(state().me.fictionalAds??[],number);
    ad.innerHTML='<b></b><span></span><div></div><em></em><button aria-label="Skip Ad">Skip Ad <time>5</time></button>';
    [brand,icon,line,punch].forEach((value,i)=>ad.children[i].textContent=value);
    ad.lastChild.onclick=stopAd;ad.hidden=false;breakEnd=performance.now()+5000;
  }
  opt.checked=me.showAds===true;
  opt.onchange=updateAds;
  function current(){return reel.cuts.findLast(cut=>cut.at<=reel.position)}
  function draw(){
    const cut=current();
    if(channel || !cut)return;
    const {event,at,end}=cut, fraction=(reel.position-at)/(end-at);
    const active=reel===day ? chapterRows.get(cut) : null;
    if(active!==highlight){
      highlight?.removeAttribute('aria-current');
      active?.setAttribute('aria-current','true');
      highlight=active;
    }
    const room=event.room;
    art.bg(buf,school,room);
    // The camera moves, not the student's saved position or the school clock.
    const npc=event.npc;
    const arriving=event.type==='Attendance' || event.type==='Ditch' || event.type==='Visit';
    const walk=arriving?Math.min(fraction*3,1):1;
    const step=walk<1?Math.sign(Math.sin(walk*Math.PI*9)):0;
    const x=npc?181:204-(1-walk)*61;
    art.actor(x,150+Math.sin(fraction*Math.PI*4),event.look??me.look,step,npc||step?1:0);
    if(npc)art.actor(226,150+Math.sin(fraction*Math.PI*10)*2,npc.look,0,-1);
    const zoom=reel===episode?2.1+fraction*.45:1.65;
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(buf,Math.round(204-(npc?204+fraction*12:x)*zoom),Math.round(192-150*zoom),408*zoom,240*zoom);
    $('#inside').textContent=event.thought?.text??'';
    $('#inside').hidden=!event.thought;
    $('#dialogue').hidden=event.type==='Inner';
    const speech=npc && event.type==='Conversation';
    $('#words').textContent=event.type==='Inner'?'':speech?event.text.slice(npc.name.length+2):event.text;
    $('#speaker').textContent=speech?npc.name:event.type==='ContributionRecorded'?'Helping out':event.type;
    $('#dialogue').style.setProperty('--tail',speech?'62%':'46%');
    $('#bug').textContent=event.time+' · '+rooms[room];
    $('#elapsed').textContent=stamp(reel.position)+' / '+stamp(reel.length);
    $('#note').textContent=date;
    slider.value=reel.position;
    pause.textContent=playing?'Pause':reel.position>=reel.length?'Replay':'Play';
  }
  const chapters=day.cuts.filter(c=>c.event.thought);
  const chapterRows=new Map();
  let highlight;
  function showChapters(personal){
    const panel=$('#chapters'),entries=$('#entries');
    panel.hidden=!personal || !chapters.length;
    if(!personal){
      entries.replaceChildren();
      chapterRows.clear();highlight=null;
      for(const selector of ['#words','#speaker','#bug'])$(selector).textContent='';
      $('#inside').hidden=true;$('#inside').textContent='';
      return;
    }
    if(entries.childElementCount)return;
    for(const cut of chapters){
      const {at,event}=cut;
      const row=document.createElement('button'),time=document.createElement('time'),title=document.createElement('b');
      time.textContent=stamp(at);title.textContent=event.thought.title;
      row.append(time,title,document.createElement('br'),event.thought.text);
      row.onclick=()=>{
        playing=false;day.position=at;reel=day;sync();
      };
      chapterRows.set(cut,row);
      entries.append(row);
    }
  }
  function sync(){
    const personal=channel===0,edited=reel===episode;
    for(const selector of ['.timeline','#transport','.tabs','#dialogue','#bug'])$(selector).hidden=!personal;
    $('#original').hidden=$('#episodeAds').hidden=!personal || !edited;
    $('#caption').textContent=personal?me.name+' · '+(edited?'My Episode':'Full Day'):'Tuning in…';
    $('#elapsed').textContent=$('#note').textContent='';
    $('#description').textContent=personal?'From your school day · Gaps skipped':
      date?'Eville · NPC broadcast':'No school day recorded yet. Watching Eville until your first episode.';
    $('#episode').setAttribute('aria-pressed',edited);
    $('#full').setAttribute('aria-pressed',!edited);
    slider.max=reel.length;
    const speeds=edited?[0.5,1,1.5,2]:[1,2,5,30,120,600];
    rate.replaceChildren(...speeds.map(n=>new Option(n+'×',String(n))));rate.value='1';
    dial.textContent=String(channel+1).padStart(2,'0');dial.style.setProperty('--turn',channel*90+'deg');
    showChapters(personal);updateAds();draw();
  }
  function seek(pos){stopAd();reel.position=Math.min(reel.length,Math.max(0,pos));if(reel.position>=reel.length)playing=false;draw()}
  slider.oninput=()=>seek(+slider.value);
  $('#back').onclick=()=>seek(reel.position-10);
  $('#next').onclick=()=>seek(reel.position+10);
  pause.onclick=()=>{
    if(reel.position>=reel.length){
      if(reel===episode){opt.checked=state().me.showAds===true;updateAds()}
      seek(0);
    }
    playing=!playing;draw();
  };
  $('#episode').onclick=()=>{reel=episode;sync()};
  $('#full').onclick=()=>{reel=day;sync()};
  $('#original').onclick=()=>{
    const match=day.cuts.find(c=>c.event===current().event);
    day.position=match.at;reel=day;sync();
  };
  function tune(n){
    request?.abort();request=null;signal=null;nextFetch=0;
    channel=n;flash=performance.now()+420;$('.airBars').hidden=false;
    canvas.height=306;$('.airBadge').textContent='RE-RUN';sync();
  }
  dial.onclick=()=>{sound(3400,.32,.5);tune(channel===3?(date?0:1):channel+1)};
  async function fetchNPC(){
    const pending=request=new AbortController();
    try{
      const res=await fetch('/air.json',{credentials:'omit',signal:AbortSignal.any([pending.signal,AbortSignal.timeout(4500)])});
      if(!res.ok)throw Error('Unavailable');
      const frame=await res.json();
      if(pending.signal.aborted)return;
      const {id,period}=frame.channels[channel-1],subject=frame.cast.find(q=>q.id===id);
      signal=npcScene(frame,subject);
      $('#caption').textContent=subject.name+' · '+period;
      $('#elapsed').textContent=frame.time;$('#note').textContent=frame.rooms[subject.room];
      $('.airBadge').textContent=frame.live?'LIVE':'RE-RUN';
    }catch{
      if(!pending.signal.aborted){signal=null;$('#caption').textContent='Reconnecting…'}
    }finally{if(request===pending)request=null}
  }
  function animate(now){
    if(disposed)return;
    animation=requestAnimationFrame(animate);
    const dt=Math.min(.3,(now-last)/1000);last=now;
    if(document.hidden || dialog.open || !document.getElementById('station').hidden)return;
    if(channel && !request && now>=nextFetch){nextFetch=now+1000;fetchNPC()}
    if(now<flash)return;
    $('.airBars').hidden=!channel || !!signal;
    if(channel){
      if(signal && now-lastDraw>80){paint(canvas,signal.scene,now,null,null,signal.view);lastDraw=now}
      return;
    }
    if(breakEnd){
      if(now>=breakEnd)stopAd();else ad.querySelector('time').textContent=Math.ceil((breakEnd-now)/1000);
      return;
    }
    if(!playing)return;
    const before=reel.position;
    reel.position=Math.min(reel.length,before+dt*Number(rate.value));
    if(reel===episode && opt.checked){
      const spot=markers.findIndex(t=>before<t && reel.position>=t);
      if(spot!==-1)commercial(spot+1);
    }
    if(reel.position>=reel.length)playing=false;
    if(!playing || now-lastDraw>65){lastDraw=now;draw()}
  }
  tune(date?0:1);
  animation=requestAnimationFrame(animate);
  return {dispose(){
    for(const restore of returns)restore();
    disposed=true;cancelAnimationFrame(animation);request?.abort();root.replaceChildren();
  }};
}
