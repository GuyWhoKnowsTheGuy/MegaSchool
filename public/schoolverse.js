// AGPL-3.0-only • Little postcards, drawn at native pixel resolution.
export function postcard(canvas,i){
  canvas.width=144;canvas.height=38;
  const ctx=canvas.getContext('2d');
  const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
  const [sky,glow,roof,wall,shade,leaf]=[
    ['#69c9f0','#ffebac','#84415a','#ee8a60','#9b5061','#3b9882'],
    ['#a891ff','#ffc498','#413685','#9b8ae4','#605399','#347c93'],
    ['#26376d','#ee8796','#272459','#607db8','#40528b','#286278']
  ][i];
  const ink='#242344',light='#ffedbe';
  rect(0,0,144,38,sky);
  for(let y=0;y<5;y++){ctx.globalAlpha=(y+1)/6;rect(0,8+4*y,144,4,glow)}ctx.globalAlpha=1;
  rect(113,4,8,10,light);rect(112,5,10,8,light);
  for(const [x,y] of [[4,9],[29,5],[91,10],[124,13]]){
    rect(x,y,17,2,light);rect(x+5,y-2,8,2,light);
  }
  for(let x=0;x<144;x+=7){const y=15+x%9;rect(x,y,6,16,shade);rect(x+1,y+2,2,2,glow)}
  rect(0,28,144,10,leaf);rect(0,34,144,4,ink);
  function wing(x,y,w){
    rect(x-1,y,w+2,34-y,ink);rect(x,y+2,w,31-y,wall);rect(x-2,y-1,w+4,3,roof);
    rect(x,y+2,w,1,shade);rect(x,y+3,2,30-y,light);
    for(let j=x+4;j<x+w-3;j+=6)for(let k=y+5;k<31;k+=6){
      rect(j,k,4,5,shade);rect(j,k,4,4,ink);rect(j,k,3,3,(j+k)%4?light:sky);
    }
  }
  wing(32,17,80);wing(36,15-i*4,19);wing(89,15-i*4,19);wing(59,12,26);
  for(let k=0;k<7;k++)rect(57+k*2,12-k,30-k*4,2,roof);
  rect(71,0,1,7,ink);rect(72,0,7,4,'#ff5461');rect(69,13,6,6,ink);rect(70,14,4,4,light);rect(72,14,1,3,ink);
  rect(65,22,14,11,ink);rect(67,23,10,10,shade);rect(71,23,2,10,ink);rect(63,21,18,2,light);
  for(let k=0;k<3;k++)rect(64-k*4,33+k*2,16+k*8,1,light);
  for(const x of [3,14,25,118,130,139]){
    const y=14+x%9;rect(x,24,3,10,ink);rect(x-5,y+3,12,9,ink);rect(x-4,y+2,10,9,leaf);rect(x-2,y,6,4,leaf);rect(x-3,y+3,3,2,glow);
  }
}
export function cards({el,btn,state,changeWorld,nominations,universes,high}){
  function card(i,name,detail,action,go){
    const box=el('section','');box.className='schoolCard';
    postcard(el('canvas','',box),i);el('h3',name,box);el('span',detail,box);
    if(go)btn(action,go,box);else el('b','Active',box);
  }
  const active=!state.campus&&!state.ps0?.active;
  if(state.campus)el('small',`Active · ${state.campus.school} · Grade ${state.me.grade} · ${state.time}`);
  card(0,'Eville Middle School',`Grade 6 · ${state.evilleTime||state.time}`, 'Switch',active?null:()=>changeWorld('Eville'));
  if(state.ps0Unavailable)el('p','P.S. 0 save unavailable. Your Eville life is still here.');
  if(state.ps0){
    const {grade,graduated,time}=state.ps0;
    card(grade>=9?2:1,grade>=9?'P.S. 0 High School':'P.S. 0 Middle School',`${graduated?'Graduated':'Grade '+grade} · ${time}`, 'Switch',state.ps0.active?null:()=>changeWorld('PS0'));
    card(2,grade>=9?'High school camera':'P.S. 0 High School',`${grade>=9?'Observe students':'Not enrolled'} · ${time}`,'Observe',high);
  }
  btn('Nominations',nominations);btn('School universes',universes);
}
import {commuterPosition} from './traffic.js';
import {fed} from './fed.js';
import {mountPersonalTV} from './personal-tv.js';
const placeName=(rooms,id)=>id==='kitchen'?'Kitchen table':id?rooms[id]:'Hallway';

// The same handset and /play queue as every other app. The camera follows an
// existing public classmate pose; it never borrows that character’s controls.
export function clockPanel({el,btn,handset,send,paint,schools,state,dialog,show}){
  let panel,quick,review;
  function inspect(target,follow,high,school){
    review?.close();
    const revision=state().ps0.revision;
    const card=el('section','Loading student…',target);card.id='studentInspector';
    const controller=new AbortController(),{signal}=controller;
    let lease;
    function close(){
      controller.abort();clearTimeout(lease);card.remove();
      if(review?.close===close)review=null;
    }
    function check({ps0,broadcast}){
      if(!ps0?.active||!ps0.god||ps0.revision!==revision||ps0.progress!==1||broadcast?.practice||
        !card.isConnected||!dialog.open||document.hidden||!navigator.onLine)return close();
      clearTimeout(lease);lease=setTimeout(close,4000);
    }
    review={check,close};check(state());
    document.addEventListener('visibilitychange',close,{signal});
    window.addEventListener('pagehide',close,{signal});window.addEventListener('offline',close,{signal});
    fetch('/play',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({realm:'PS0',op:'psFollow',inspect:true,follow,high,psRevision:revision}),
      signal:AbortSignal.any([signal,AbortSignal.timeout(5000)])})
      .then(response=>{
        if(response.status===403&&!signal.aborted&&card.isConnected){
          close();panel.remove();dialog.close();
        }
        if(!response.ok)throw Error('Unavailable');
        return response.json();
      })
      .then(v=>{
        if(signal.aborted||!card.isConnected||!dialog.open||v.revision!==revision||v.id!==follow)return close();
        if(follow==='avatar'){
          card.replaceChildren();el('h3','District avatar',card);
          el('div',`Snapshot · ${v.stamp.replace('T',' ')} Chicago`,card);
          showMemories(el,card,v,school.rooms);
        }else showStudent(el,card,v,school.rooms);
        showFamily(el,card,v.house,v.id);
        card.scrollIntoView({block:'start'});
      }).catch(()=>{if(!signal.aborted)card.textContent='Student unavailable. Check access and try again.'});
    return close;
  }
  function episodes(follow,high,school=state()){
    const revision=state().ps0.revision;
    handset('P.S. 0 · Episodes','archive');
    const {doors,hall,rooms,lockers}=school;
    review=episodePlayer({el,btn,paint,schools,dialog,follow,high,school:{doors,hall,rooms,lockers},revision,
      release(){review=null}});
  }
  const dial=document.getElementById('clock');
  const available=s=>s?.ps0?.active&&s.ps0.enabled&&s.broadcast?.open&&!s.broadcast.practice&&s.ps0.progress===1;
  function timeControls(){
    const s=state();if(!available(s))return;
    if(!s.ps0.god)return open(true);
    show('P.S. 0 clock');
    const box=quick=el('div','');box.id='quickTime';
    const running=s.ps0.running,revision=s.ps0.revision;
    box.dataset.state=`${revision}:${running}`;
    el('p',running?'Pause time for both schools.':'Start both schools in real time. The clock keeps running when you leave.',box);
    const toggle=btn(running?'Pause':'Resume 1:1',async()=>{
      const latest=state();
      if(!available(latest)||!latest.ps0.god||latest.ps0.revision!==revision||latest.ps0.running!==running)return dialog.close();
      toggle.disabled=true;
      await send('psClock',{action:running?'pause':'resume'},()=>{if(box.isConnected)dialog.close()});
      toggle.disabled=false;
    },box);toggle.className='gold';
    btn('Cancel',()=>dialog.close(),box);
  }
  dial.onclick=()=>{if(!dialog.open)timeControls()};
  dial.onkeydown=e=>{if(dial.hasAttribute('role')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();dial.click()}};
  function update(s){
    review?.check(s);
    if(available(s)){
      dial.setAttribute('role','button');dial.setAttribute('aria-haspopup','dialog');dial.tabIndex=0;
      dial.title='P.S. 0 clock controls';
    }else for(const key of ['role','aria-haspopup','tabindex','title'])dial.removeAttribute(key);
    if(quick?.isConnected&&dialog.open&&(!available(s)||!s.ps0.god||quick.dataset.state!==`${s.ps0.revision}:${s.ps0.running}`))dialog.close();
    if(!panel?.isConnected)return;
    const ps=s.ps0;
    if(!ps?.active||!ps.enabled||s.broadcast?.practice){panel.remove();return}
    if(String(ps.god)!==panel.dataset.god||panel.dataset.revision!==String(ps.revision)){
      if(!dialog.open){panel.remove();return}
      return ps.god&&panel.dataset.fromClock?timeControls():open();
    }
    if(!ps.god||panel.dataset.high)return;
    const find=id=>panel.querySelector('#ps'+id);
    const busy=ps.progress<1;
    find('Stamp').textContent=ps.stamp.replace('T',' ')+(ps.running?' · 1:1':busy?'':' · Paused');
    find('Progress').hidden=!busy;find('Progress').value=ps.progress;
    const scenario=i=>`${ps.scenarios[i]}${ps.pairs[i]?` · Pair ${ps.pairs[i]}`:''}`;
    find('Status').textContent=busy?`Simulating ${Math.floor(ps.progress*100)}% → ${ps.target.replace('T',' ')}`:`Timeline ${ps.line+1} · Chicago · ${scenario(ps.line)}`;
    find('Run').textContent=ps.running?'Pause':'Resume 1:1';
    for(const b of panel.querySelectorAll('button'))b.disabled=busy;
    find('Restore').disabled=busy||!ps.saves.length;
    function options(id,rows,selected){
      const node=find(id),key=JSON.stringify(rows);
      if(node.dataset.key===key)return;
      const old=node.value;node.dataset.key=key;
      node.replaceChildren(...rows.map(([value,label])=>new Option(label,value)));
      if(selected!==undefined)node.value=selected;
      else if(rows.some(([value])=>String(value)===old))node.value=old;
    }
    const entries=list=>list.map((v,i)=>[i,`${i+1} · ${v.replace('T',' ')}`]);
    options('Lines',entries(ps.lines).map(([i,v])=>[i,`${v} · ${scenario(i)}`]),find('Lines').dataset.active===String(ps.line)?undefined:ps.line);
    find('Lines').dataset.active=ps.line;
    options('Saves',entries(ps.saves));
  }
  function open(fromClock=false){
    handset('God Mode','app');const ps=state().ps0;
    panel=el('section','');panel.className='psPanel';panel.dataset.god=ps.god;
    panel.dataset.revision=ps.revision;
    if(fromClock===true)panel.dataset.fromClock='1';
    const here=panel;
    const add=(tag,id,label='')=>{const e=el(tag,label,panel);e.id='ps'+id;return e};
    const action=(action,args={})=>send('psClock',{action,...args},()=>{
      if(here.isConnected&&here.querySelector('#psDate'))here.querySelector('#psDate').value=state().ps0.target;
    });
    const button=(label,op)=>btn(label,()=>action(op),panel);
    function field(tag,id,label){const node=add(tag,id);node.setAttribute('aria-label',label);return node}
    if(!ps.god){
      add('p','Intro','P.S. 0 only. Enter the local operator key. Access ends after one hour or a server restart.');
      const key=field('input','Key','Local key');key.type='password';key.placeholder='Local key';key.autocomplete='off';
      btn('Unlock',()=>{action('unlock',{key:key.value});key.value=''},panel);
      btn('My schools',schools,panel);return;
    }
    add('h3','Stamp');add('div','Status');add('progress','Progress').max=1;
    button('Next bell','bell');button('Next school day','day');button('Next week','week');
    btn('Resume 1:1',()=>action(state().ps0.running?'pause':'resume'),panel).id='psRun';
    const date=field('input','Date','Chicago date and time');date.type='datetime-local';date.step=1;date.value=ps.target;date.min='2026-08-24T07:30';
    btn('Set time',()=>action('set',{date:date.value}),panel);
    add('small','Help','New live timeline starts fresh now. Reset starts paused on Aug 24, 2026. Both keep old timelines, as do rewind and restore. Travel up to 31 days ahead.');
    const lines=field('select','Lines','Timelines');
    btn('Switch timeline',()=>action('switch',{index:Number(lines.value)}),panel);
    add('small','Compare','Start two paused timelines at the August opening with the same students and families. Play Tau first, then switch to its Traditional partner. Each keeps separate choices.');
    button('Start comparison','pair');
    button('Save checkpoint','save');const saves=field('select','Saves','Checkpoints');
    btn('Restore',()=>action('restore',{index:Number(saves.value)}),panel).id='psRestore';
    button('New live timeline','live');button('Reset','reset');if(!ps.hosted)button('Lock','lock');
    btn('Follow high school',()=>{
      handset('God Mode · High School','app');
      const high=panel=el('section','');high.className='psPanel';
      high.dataset.high='1';high.dataset.god='true';high.dataset.revision=ps.revision;
      btn('Back to middle school',()=>open(),high);
      followStudents({el,btn,paint,schools,dialog,panel:high,privateHigh:true,episodes,inspect});
    },panel);
    add('h3','Observe','Observe middle school');
    btn('Inspect avatar',()=>inspect(avatar,'avatar',undefined,state()),panel);
    const avatar=add('div','Avatar');
    followStudents({el,btn,paint,schools,dialog,panel,middle:true,episodes,inspect});update(state());
  }
  return {open,update,episodes};
}
// Observe only while this handset page is mounted. Fetch the separate roster
// once; subsequent reads contain the selected student and visible neighbors.
export function highSchool({el,btn,handset,paint,schools,dialog}){
  handset('P.S. 0 High School','app');
  const panel=el('section','');panel.className='psPanel';
  followStudents({el,btn,paint,schools,dialog,panel});
}
function followStudents({el,btn,paint,schools,dialog,panel,middle=false,privateHigh=false,episodes,inspect}){
  const personal=middle||privateHigh;
  const add=(tag,id,label='')=>{const node=el(tag,label,panel);node.id=(middle?'ps':'high')+id;return node};
  const admission=add('small','Admission');
  const time=add('b','Time','Connecting…');
  const search=add('input','Search');search.type='search';search.placeholder='Name, grade (G9) or locker (#12)';
  search.setAttribute('aria-label','Find a student');
  search.autocomplete='off';search.spellcheck=false;
  const results=add('div','Results');results.hidden=true;results.className='studentHits';
  search.setAttribute('aria-controls',results.id);
  let roster,follow,years;
  function dismiss(){results.hidden=true;results.replaceChildren()}
  function filter(){
    dismiss();const term=search.value.trim().toLowerCase();if(!term||!roster)return;
    const words=term.split(/\s+/);
    const matches=roster.filter(v=>words.every(w=>v.label.includes(w))).sort((a,b)=>
      Number(b.exact.includes(term))-Number(a.exact.includes(term))||Number(b.label.startsWith(term))-Number(a.label.startsWith(term))||a.name.localeCompare(b.name));
    results.hidden=false;
    if(!matches.length)el('small','No matches. Try another name, grade or locker.',results);
    for(const v of matches.slice(0,8)){
      const row=btn('',()=>{
        if(v.graduated)return episodes(v.id,true,school);
        panel.querySelector('#psAvatar')?.replaceChildren();
        clearThought();follow=v.id;search.value='';search.blur();dismiss();
        hideTools();
        focus.hidden=canvas.hidden=true;place.textContent='Following '+v.name+'…';refresh();
        search.scrollIntoView({block:'nearest'});
      },results);
      el('b',v.name,row);el('span',v.graduated?'Graduated · Episodes':`Grade ${v.grade} · Locker #${v.locker}`,row);
    }
    if(matches.length>8)el('small',`${matches.length} matches · Keep typing to narrow the list.`,results);
    results.scrollTop=0;
  }
  search.disabled=true;search.oninput=filter;search.onfocus=filter;
  for(const node of [search,results])node.onkeydown=e=>{
    if(results.hidden)return;
    const rows=[...results.querySelectorAll('button')],i=rows.indexOf(e.target);
    if(e.key==='Escape'){e.preventDefault();search.focus();dismiss()}
    if(e.key==='ArrowDown'){e.preventDefault();rows[Math.min(rows.length-1,i+1)]?.focus()}
    if(e.key==='ArrowUp'){e.preventDefault();(rows[i-1]||search).focus()}
    if(e.key==='Enter'&&e.target===search&&rows.length===1){e.preventDefault();rows[0].click()}
  };
  panel.addEventListener('pointerdown',e=>{if(e.target!==search&&!results.contains(e.target))dismiss()});
  const focus=add('h3','Focus'),canvas=add('canvas','Scene'),place=add('p','Place');
  const thought=personal?add('div','Thought'):null;
  const concern=personal?add('div','Concern'):null;
  const history=personal?btn('Student episodes',()=>episodes(follow,privateHigh||undefined,school),panel):null;
  let closeCard;
  const inspectButton=personal?btn('Inspect student',()=>{
    closeCard?.();closeCard=inspect(details,follow,privateHigh||undefined,school);
  },panel):null;
  const details=personal?el('div','',panel):null;
  function hideTools(){
    closeCard?.();closeCard=null;
    if(history)history.hidden=inspectButton.hidden=true;
  }
  hideTools();
  function clearThought(){
    if(!thought)return;
    thought.hidden=true;thought.replaceChildren();thought.className='';
    concern.hidden=true;concern.replaceChildren();
  }
  clearThought();
  canvas.width=408;canvas.hidden=true;
  btn('My schools',schools,panel);
  let school,timer,frame,request,stopped=false;
  function suspend(){
    clearTimeout(timer);request?.abort();hideTools();clearThought();
    time.textContent='Observation paused. Reconnect to continue.';
  }
  function connection(){
    if(document.hidden||!navigator.onLine)suspend();else refresh();
  }
  const listeners=new AbortController();
  if(personal){
    window.addEventListener('offline',suspend,{signal:listeners.signal});
    window.addEventListener('online',connection,{signal:listeners.signal});
    document.addEventListener('visibilitychange',connection,{signal:listeners.signal});
  }
  function stop(){
    listeners.abort();
    hideTools();clearThought();stopped=true;cancelAnimationFrame(frame);clearTimeout(timer);request?.abort();observer.disconnect();
    dialog.removeEventListener('close',stop);
  }
  const observer=new MutationObserver(()=>{if(!panel.isConnected)stop()});
  observer.observe(panel.parentNode,{childList:true});dialog.addEventListener('close',stop);
  function render(view){
    cancelAnimationFrame(frame);
    const {stamp,running,advancing,open,next,focus:q,period,nearby,traffic}=view;
    if(view.school){
      school=view.school;
      years=view.years;
      const count=view.roster.length;
      admission.textContent=(view.enrolled?`${count+1} students including you · ${count} classmates to follow`:`${count} students`)+(middle?' · Grades 6–8':' · Grades 9–12')+(view.enrolled?'':' · Not enrolled');
      roster=view.roster.map(v=>({...v,label:`${v.name} g${v.grade} #${v.locker}`.toLowerCase(),exact:[v.name.toLowerCase(),`#${v.locker}`]}));
      search.dataset.count=roster.length;
      for(const q of view.graduates??[])roster.push({...q,graduated:true,label:q.name.toLowerCase()+' graduated',exact:[q.name.toLowerCase()]});
      search.disabled=false;filter();
    }
    const status=advancing?'Advancing':running?'Live 1:1':'Paused';
    time.textContent=`${stamp.replace('T',' ')} · ${status}`;
    clearThought();
    if(!follow||advancing)hideTools();
    else if(history)history.hidden=inspectButton.hidden=false;
    canvas.hidden=!open;focus.hidden=!open;
    if(!open){
      if(follow){focus.hidden=false;focus.textContent=roster.find(q=>q.id===follow).name}
      place.textContent=`Off air · Next school day ${next} at 07:30 Chicago time.`;
      return;
    }
    focus.textContent=`${q.name} · Grade ${q.grade}`;
    if(thought){
      if(q.concern){concern.hidden=false;showConcern(el,concern,q.concern)}
      thought.hidden=false;
      const t=q.thought;
      if(!t)thought.textContent='No thought recorded yet.';
      else{
        thought.className=t.current?'studentBubble':'';
        el('div',`${t.current?'Now':'Latest thought'} · ${t.date} · ${t.time}`,thought);
        el('b',t.title,thought);
        el('div',t.text,thought);
      }
    }
    const room=q.room?school.rooms[q.room]:q.to?`To ${school.rooms[q.to]}`:'Hallway';
    place.textContent=`${period} · ${room}${view.section?' · Section '+view.section:''} · Wing ${view.wing} · Locker #${view.locker}`;
    const lockers=school.lockers.filter(l=>l.wing===view.wing);
    canvas.setAttribute('aria-label',`${focus.textContent}, ${place.textContent}`);
    const received=performance.now(),moving=traffic&&running&&!advancing;
    let last=-Infinity;
    function draw(now){
      if(stopped||!panel.isConnected||!dialog.open)return;
      const delta=(now-received)/1000;
      if(moving&&delta<1.5)frame=requestAnimationFrame(draw);
      if(now-last<65)return;
      last=now;
      if(moving){
        const {elapsed,duration}=traffic;
        if(elapsed+delta>=duration)return;
        for(const student of [q,...nearby]){
          if(student.commuter===undefined)continue;
          Object.assign(student,commuterPosition(student,school.doors,elapsed+delta,duration));
        }
      }
      canvas.dataset.pose=[q.room,q.x,q.y].join();
      const x=q.room?204:q.x*24+12,y=q.room?120:q.y*24+12;
      // The tracked student keeps the same gold identity label in the halls.
      paint(canvas,{...school,lockers,onAir:true,day:0,me:{...q,commuter:undefined,helped:{}},students:nearby,people:[]},
        now,null,null,{left:x-204,top:y-(q.room?120:156),zoom:1,eyeX:x,eyeY:y});
    }
    draw(received);
  }
  async function refresh(){
    clearTimeout(timer);request?.abort();
    if(stopped||!panel.isConnected||!dialog.open)return;
    if(personal&&(document.hidden||!navigator.onLine))return suspend();
    if(document.hidden){timer=setTimeout(refresh,1000);return}
    const controller=request=new AbortController();
    try{
      const response=await fetch('/play',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({realm:'PS0',op:personal?'psFollow':'psHigh',high:privateHigh||undefined,init:!school,follow}),
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(5000)])});
      if(response.status===403&&!controller.signal.aborted&&panel.isConnected){
        stop();panel.remove();dialog.close();return;
      }
      if(!response.ok)throw Error('Unavailable');
      const view=await response.json();
      if(controller.signal.aborted||!panel.isConnected||!dialog.open)return;
      // A camera read can learn of a timeline switch before the game poll.
      if(personal&&String(view.revision)!==panel.dataset.revision)return stop();
      if(school&&years!==view.years){school=null;follow=undefined;hideTools();return refresh()}
      render(view);
      timer=setTimeout(refresh,view.advancing?350:view.open&&view.running?800:3000);
    }catch{
      if(controller.signal.aborted)return;
      cancelAnimationFrame(frame);
      clearThought();time.textContent='Observation unavailable. Check your sign-in and try again.';
      hideTools();
      canvas.hidden=focus.hidden=true;place.textContent='';timer=setTimeout(refresh,5000);
    }
  }
  refresh();
}

function studentAction(type,peer){
  const action={talk:'Talked to',help:'Helped','received-talk':'Heard from','received-help':'Helped by',study:'Studied',visit:'Explored'}[type]||type;
  return peer?`${action} ${peer}`:action;
}
function showConcern(el,parent,c){
  el('b','Current concern',parent);
  el('div',c.text,parent);
  el('small',`Since ${c.date} · ${c.time}`,parent);
}
export function showFamily(el,card,h,subject='avatar'){
  if(!h)return;
  const group=el('details','',card);group.className='district-family';
  const siblings=h.children.length-1;
  el('summary',`${subject==='avatar'?'My family':'Family'} · ${siblings?siblings===1?'1 sibling':`${siblings} siblings`:'Only child'}`,group);
  for(const c of h.children){
    const who=c.id===subject?(subject==='avatar'?'You':'Student'):'Sibling';
    el('div',`${who}: ${c.name} · ${c.graduated?'Graduated':(c.grade<9?'Middle':'High')+' G'+c.grade+' · #'+c.locker}`,group);
  }
  el('b',h.married?'Parents · Married':'Parents',group);
  for(const p of h.parents){
    const details=el('details','',group);
    el('summary',`${p.role} · ${p.job} · Soul ${p.answers.length}/${p.total}`,details);
    if(p.portrait)el('div',`${p.role} ${p.portrait}.`,details);
    else el('small','Continue in Phone → Soul.',details);
    for(const a of p.answers){el('div',a.prompt,details);el('b',a.answer,details)}
  }
  el('b','Household budget',group);
  el('div',`Cash ${fed(h.cash/100)} · Daily bills ${fed(h.bills/100)} · Debt ${fed(h.debt/100)}`,group);
  el('div',`Assets ${fed(h.assets/100)} · Learning fund ${fed(h.learning/100)}`,group);
  el('b','Family history',group);
  if(!h.history.length)el('div','No changes recorded yet.',group);
  for(const e of h.history.slice().reverse())el('div',`Day ${e.day+1} · ${e.text}`,group);
}
export function showMemories(el,card,v,rooms,growth=v?.growth){
  if(!v)return;
  const section=title=>{
    const group=el('details','',card);el('summary',title,group);return group;
  };
  if(v.invitation)el('div',`${v.invitation} asked to play rock, paper, scissors. Talk to them nearby this turn to answer.`,card);
  if(growth){
    const group=section('How I’m changing');
    el('div',`Chosen goal: ${growth.goal}`,group);
    el('div',`Aspiration: ${growth.aspiration?growth.aspiration+' +'+growth.bonus:'No clear direction yet'}`,group);
    el('small','An extra pull, not a new setting. Only permitted choices count.',group);
    el('div','Soul baseline → current tendencies',group);
    for(const [k,label] of Object.entries({talk:'Talk',help:'Help',visit:'Explore',known:'Familiar',new:'New'}))
      el('div',`${label}: ${growth.baseline[k].toFixed(2)} → ${growth.current[k].toFixed(2)}`,group);
    el('small','Patterns across at least two days matter. The first choice and first approach from others on each of the last five active days count. A clear favorite gets the extra pull.',group);
    if(!growth.evidence.length)el('div','No experiences recorded yet.',group);
    for(const e of growth.evidence)el('div',`${e.date} · ${new Date(e.second*1000).toISOString().slice(11,19)} · ${e.text}`,group);
  }
  if(v.tau){
    const group=section(`Tau · ${v.tau.status}`);
    if(v.tau.auto!==undefined)el('small',`Tau Auto ${v.tau.auto?'on':'off'}`,group);
    if(v.tau.progress)el('div',`${v.tau.community} · ${v.tau.progress.direct}/4 first members · ${v.tau.progress.peers}/3 peer confirmations`,group);
    for(const d of v.tau.decisions??[])el('div',`${d.date} · ${new Date(d.second*1000).toISOString().slice(11,16)} · ${d.reason}: ${d.text}`,group);
    for(const e of v.tau.history??[]){
      el('b',`${e.name} · G${e.grade} · ${e.kind??'Conversation'}`,group);
      el('small',`${e.date} · ${new Date(e.second*1000).toISOString().slice(11,16)} · ${placeName(rooms,e.room)}`,group);
      el('div',`“${e.text}”`,group);el('div',`Private thought: ${e.reaction}`,group);
    }
    if(!v.id&&v.tau.inbox.length)el('small','Invitation saved in Phone → Inbox.',group);
  }
  if(v.heart){
    const heart=section('Private feelings');
    el('b',v.heart.status,heart);el('div',v.heart.text,heart);el('small',`${v.heart.title} · ${v.heart.date}`,heart);
  }
  if(v.reports?.length){
    const news=section(`Reports and reputation (${v.reports.length})`);
    el('small','One person’s view, not proof. A believable account can make someone worth approaching.',news);
    for(const r of v.reports){
      el('div',`${r.source?r.source+' said':'I think I saw'}: ${r.claim}`,news);
      el('small',[r.date,r.standing,r.trust,r.telling].filter(Boolean).join(' · '),news);
      if(v.id)el('small',r.recorded?`Recorded: ${r.recorded.claim} · ${new Date(r.recorded.second*1000).toISOString().slice(11,19)}`:'Recorded: no matching episode available.',news);
    }
  }
  const memories=section(`Recent memories (${v.memories.length})`);
  el('small',v.memories.length?'Personal recollection, not a transcript. Newest first · Details fade with time.':'Nothing comes to mind right now.',memories);
  for(const m of v.memories){
    const where=m.room===null?'Fading · place forgotten':placeName(rooms,m.room);
    if(m.belief){
      const thought=m.belief==='unsure'?`After that favor, I’m not sure if ${m.peer} and I just talked or helped each other back then.`:
        `I think ${m.action==='received-talk'?`${m.peer} spoke to me`:`I talked to ${m.peer}`} that time too. The chats run together.`;
      el('div',[v.id?'Belief: '+thought:thought,where,m.mode].filter(Boolean).join(' · '),memories);
      if(v.id){
        const e=m.recorded;
        el('small',e?`Recorded: ${studentAction(e.type==='ContributionRecorded'?'help':e.type,e.peer)} · ${e.date} · ${new Date(e.second*1000).toISOString().slice(11,19)}`:'Recorded: no matching episode available.',memories);
      }
      continue;
    }
    const first=m.first&&m.action.endsWith('talk')?'First hello':null;
    el('div',[studentAction(m.action,m.peer),where,first,m.mode].filter(Boolean).join(' · '),memories);
  }
  const feelings=section(`Lasting impressions (${v.impressions.length})`);
  el('small','Feelings can outlast the memory of what happened.',feelings);
  for(const i of v.impressions)el('div',`${i.peer} · ${i.feeling}`,feelings);
  const ties=section(`Relationships (${v.relationships?.length??0})`);
  el('small','One point of view. Friends may feel differently. See episodes for the moments that changed things.',ties);
  if(!v.relationships?.length)el('div','No ties have taken shape yet.',ties);
  for(const c of v.circles??[]){
    el('div',`My circle · ${c.members.join(' and ')} · ${c.date}`,ties);
  }
  for(const t of v.relationships??[]){
    const row=el('p','',ties);
    el('b',`${t.peer} · ${t.tie}`,row);
    el('div',t.reason,row);el('small',`Changed ${t.date}`,row);
  }
}
function showStudent(el,card,v,rooms){
  card.replaceChildren();
  const line=(text,parent=card)=>el('div',text,parent);
  const room=id=>placeName(rooms,id);
  function section(title){
    const group=el('details','',card);el('summary',title,group);return group;
  }
  el('h3',`${v.name} · Grade ${v.grade}`,card);
  line(`Snapshot · ${v.stamp.replace('T',' ')} Chicago`);
  if(v.concern)showConcern(el,card,v.concern);
  else line('No current concern.');
  const t=v.thought;
  if(t){
    el('b',`${t.current?'At snapshot':'Latest thought'} · ${t.feeling}`,card);
    line(`${t.date} · ${t.time}`);line(t.text);
  }else line('No thought recorded yet.');
  el('b',`Goal: ${v.goal}`,card);
  line(`${v.progress} matching actions in ${v.turns} turns`);
  line(`Interest: ${v.interest} · Social preference: ${v.social}`);
  const e=v.decision;
  el('b','Latest recorded decision',card);
  if(e){
    line(`${e.date} · ${new Date(e.second*1000).toISOString().slice(11,19)} · ${room(e.room)}`);
    line(studentAction(e.type,e.peer?.name));if(e.text)line(e.text);
    el('b','Recorded reason',card);line(e.why);
  }else line('No decision with a recorded reason yet.');
  const prefs=section('Current tendencies');
  line(`Avoid: ${v.avoid} · Conflict: ${v.conflict}`,prefs);
  line('Questionnaire bonuses when choosing an activity. Higher numbers add more weight.',prefs);
  for(const [k,label] of Object.entries({talk:'Talk',help:'Help',visit:'Explore',known:'Familiar',new:'New'}))
    line(`${label} +${v.weights[k].toFixed(2)} → +${v.growth.current[k].toFixed(2)}`,prefs);
  const people=section(`Acquaintances (${v.acquaintances.length})`);
  line('Encounter counts show familiarity, not friendship.',people);
  for(const p of v.acquaintances)line(`${p.name} · ${p.count}`,people);
  showMemories(el,card,v,rooms);
  const answers=section(`Soul answers (${v.answers.length})`);
  for(const q of v.answers){el('b',q.prompt,answers);line(q.answer??'No answer recorded.',answers)}
}

// Play recorded cuts only. No command, simulated clock change or planner call.
function episodePlayer({el,btn,paint,schools,dialog,follow,high,school,revision,release}){
  const panel=el('section','');panel.className='psPanel';
  const heading=el('h3','Loading episodes…',panel),date=el('select','',panel);
  date.hidden=true;date.setAttribute('aria-label','Episode date');
  const player=el('div','',panel);player.className='archiveTV';
  btn('My schools',schools,panel);
  let request,tv,ended=false;
  const observer=new MutationObserver(()=>{if(!panel.isConnected)stop()});
  observer.observe(panel.parentNode,{childList:true});
  dialog.addEventListener('close',stop);document.addEventListener('visibilitychange',stop);
  window.addEventListener('pagehide',stop);
  window.addEventListener('offline',stop);
  // Only successful authenticated game polls renew the display, never a
  // playback timer or a late episode response from another timeline.
  let lease=setTimeout(stop,4000);
  function reset(){tv?.dispose();tv=null;request?.abort();player.replaceChildren()}
  function stop(){
    if(ended)return;
    ended=true;reset();date.remove();heading.textContent='Episode closed. Reopen from Schoolverse.';
    observer.disconnect();dialog.removeEventListener('close',stop);
    document.removeEventListener('visibilitychange',stop);window.removeEventListener('pagehide',stop);
    window.removeEventListener('offline',stop);clearTimeout(lease);release();
  }
  function check({ps0,broadcast}){
    if(!ps0?.active||ps0.revision!==revision||ps0.progress<1||broadcast?.practice||follow&&!ps0.god)return stop();
    clearTimeout(lease);lease=setTimeout(stop,4000);
  }
  async function load(day){
    reset();if(ended)return;
    const controller=request=new AbortController();
    try{
      const response=await fetch('/play',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({realm:'PS0',op:'psReplay',psRevision:revision,follow,high,date:day}),
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(5000)])});
      if(!response.ok)throw Error('Unavailable');
      const result=await response.json();
      if(controller.signal.aborted||!panel.isConnected||!dialog.open||document.hidden)return;
      if(result.revision!==revision)return stop();
      if(!day){
        heading.textContent=`${result.name} · ${high?'High':'Middle'} School`;
        if(!result.dates.length){el('p','No episodes recorded yet.',player);return}
        date.replaceChildren(...result.dates.map(d=>new Option(d,d)));date.hidden=false;
        date.onchange=()=>load(date.value);return load(date.value);
      }
      if(!result.events.length)return stop();
      mount(result.events);
    }catch{if(!controller.signal.aborted)stop()}
  }
  function mount(events){
    const stamp=el('div','',player);
    const scene=el('div','',player);scene.id='episodeScene';
    const seek=el('input','',player);seek.type='range';seek.id='episodeSeek';seek.min=0;seek.max=events.length-1;
    seek.setAttribute('aria-label','Episode position');
    const play=btn('Play episode',()=>tv.toggle(),player);play.className='gold';play.disabled=events.length===1;
    const counter=el('span','',player);
    const decisions=events.some(e=>e.why)?el('select','',player):null;
    if(decisions){
      decisions.setAttribute('aria-label','Recorded decisions');
      decisions.add(new Option('Why? Pick a recorded decision',''));
      decisions.options[0].disabled=true;
      decisions.onchange=()=>{tv.jump(Number(decisions.value));stamp.scrollIntoView({block:'start'})};
    }
    const clock=e=>new Date(e.second*1000).toISOString().slice(11,19);
    // Ordinary relationship reasons can also say “instead of”. Only mark
    // a recorded comparison with an actual experience window.
    const changed=e=>/ instead of .* after experiences on \d{4}-\d\d-\d\d, /.test(e.why);
    let i;
    function show(n,playing,canvas){
      play.textContent=playing?'Pause episode':'Play episode';
      if(i===n)return;
      i=n;seek.value=i;counter.textContent=`${i+1} / ${events.length}`;
      const e=events[i],room=placeName(school.rooms,e.room),home=e.room==='kitchen';
      stamp.textContent=`${clock(e)} · ${room}`+(home?'':` · Wing ${e.wing}${e.section?' · Section '+e.section:''}`);
      const peer=e.peer;
      scene.replaceChildren();scene.className=e.title?'studentBubble':'';
      el('div',`${e.name} · ${e.date}`,scene);
      el('b',e.title||studentAction(e.type,peer?.name),scene);
      if(home&&peer&&e.type!=='Inner')el('div',studentAction(e.type,peer.name),scene);
      if(e.text)el('div',e.text,scene);
      if(decisions)decisions.value=e.why?String(i):'';
      if(changed(e))el('b','Changed choice',scene);
      if(e.why){if(follow)el('div','Recorded reason',scene);el('div',e.why,scene)}
      canvas.setAttribute('aria-label',`${e.name} · ${stamp.textContent}`);
    }
    seek.oninput=()=>tv.jump(Number(seek.value));
    events.forEach((e,n)=>{
      if(decisions&&e.why)decisions.add(new Option(`${clock(e)} · ${changed(e)?'Changed choice · ':''}${studentAction(e.type,e.peer?.name)}`,String(n)));
    });
    if(!events.some(e=>e.title))el('small','No thoughts recorded in this episode.',player);
    const state={...school,ps0:{active:true},me:{name:events[0].name,log:[],replay:events}};
    tv=mountPersonalTV(player,()=>state,dialog,{show});
  }
  load();return {check};
}
