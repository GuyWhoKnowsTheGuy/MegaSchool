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
    card(1,'P.S. 0 Middle School',`Grade 6 · ${state.ps0.time}`, 'Switch',state.ps0.active?null:()=>changeWorld('PS0'));
    card(2,'P.S. 0 High School',`Not enrolled · ${state.ps0.time}`,'Observe',high);
  }
  btn('Nominations',nominations);btn('School universes',universes);
}
import {commuterPosition} from './traffic.js';

// The same handset and /play queue as every other app. The camera follows an
// existing public classmate pose; it never borrows that character’s controls.
export function clockPanel({el,btn,handset,send,paint,schools,state,dialog,show}){
  let panel,quick;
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
    if(available(s)){
      dial.setAttribute('role','button');dial.setAttribute('aria-haspopup','dialog');dial.tabIndex=0;
      dial.title='P.S. 0 clock controls';
    }else for(const key of ['role','aria-haspopup','tabindex','title'])dial.removeAttribute(key);
    if(quick?.isConnected&&dialog.open&&(!available(s)||!s.ps0.god||quick.dataset.state!==`${s.ps0.revision}:${s.ps0.running}`))dialog.close();
    if(!panel?.isConnected)return;
    const ps=s.ps0;
    if(!ps?.active||!ps.enabled){panel.remove();return}
    if(String(ps.god)!==panel.dataset.god){
      if(!dialog.open){panel.remove();return}
      return ps.god&&panel.dataset.fromClock?timeControls():open();
    }
    if(!ps.god)return;
    const find=id=>panel.querySelector('#ps'+id);
    const busy=ps.progress<1;
    find('Stamp').textContent=ps.stamp.replace('T',' ')+(ps.running?' · 1:1':busy?'':' · Paused');
    find('Progress').hidden=!busy;find('Progress').value=ps.progress;
    find('Status').textContent=busy?`Simulating ${Math.floor(ps.progress*100)}% → ${ps.target.replace('T',' ')}`:`Timeline ${ps.line+1} · Chicago`;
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
    options('Lines',entries(ps.lines),find('Lines').dataset.active===String(ps.line)?undefined:ps.line);
    find('Lines').dataset.active=ps.line;
    options('Saves',entries(ps.saves));
  }
  function open(fromClock=false){
    handset('God Mode','app');const ps=state().ps0;
    panel=el('section','');panel.className='psPanel';panel.dataset.god=ps.god;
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
    button('Save checkpoint','save');const saves=field('select','Saves','Checkpoints');
    btn('Restore',()=>action('restore',{index:Number(saves.value)}),panel).id='psRestore';
    button('New live timeline','live');button('Reset','reset');if(!ps.hosted)button('Lock','lock');
    add('h3','Observe','Observe middle school');
    followStudents({el,btn,paint,schools,dialog,panel,middle:true});update(state());
  }
  return {open,update};
}
// Observe only while this handset page is mounted. Fetch the separate roster
// once; subsequent reads contain the selected student and visible neighbors.
export function highSchool({el,btn,handset,paint,schools,dialog}){
  handset('P.S. 0 High School','app');
  const panel=el('section','');panel.className='psPanel';
  followStudents({el,btn,paint,schools,dialog,panel});
}
function followStudents({el,btn,paint,schools,dialog,panel,middle=false}){
  const add=(tag,id,label='')=>{const node=el(tag,label,panel);node.id=(middle?'ps':'high')+id;return node};
  add('small','Admission',middle?'561 students including you · 560 classmates to follow · Grades 6–8':'825 students · Grades 9–12 · Not enrolled');
  const time=add('b','Time','Connecting…');
  const search=add('input','Search');search.type='search';search.placeholder='Name, grade (G9) or locker (#12)';
  search.setAttribute('aria-label','Find a student');
  search.autocomplete='off';search.spellcheck=false;
  const results=add('div','Results');results.hidden=true;results.className='studentHits';
  search.setAttribute('aria-controls',results.id);
  let roster,follow;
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
        follow=v.id;search.value='';search.blur();dismiss();
        focus.hidden=canvas.hidden=true;place.textContent='Following '+v.name+'…';refresh();
        search.scrollIntoView({block:'nearest'});
      },results);
      el('b',v.name,row);el('span',`Grade ${v.grade} · Locker #${v.locker}`,row);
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
  canvas.width=408;canvas.hidden=true;
  btn('My schools',schools,panel);
  let school,timer,frame,request,stopped=false;
  function stop(){
    stopped=true;cancelAnimationFrame(frame);clearTimeout(timer);request?.abort();observer.disconnect();
    dialog.removeEventListener('close',stop);
  }
  const observer=new MutationObserver(()=>{if(!panel.isConnected)stop()});
  observer.observe(panel.parentNode,{childList:true});dialog.addEventListener('close',stop);
  function render(view){
    cancelAnimationFrame(frame);
    const {stamp,running,advancing,open,next,focus:q,period,nearby,traffic}=view;
    if(view.school){
      school=view.school;
      roster=view.roster.map(v=>({...v,label:`${v.name} g${v.grade} #${v.locker}`.toLowerCase(),exact:[v.name.toLowerCase(),`#${v.locker}`]}));
      search.dataset.count=roster.length;
      search.disabled=false;filter();
    }
    const status=advancing?'Advancing':running?'Live 1:1':'Paused';
    time.textContent=`${stamp.replace('T',' ')} · ${status}`;
    canvas.hidden=!open;focus.hidden=!open;
    if(!open){
      place.textContent=`Off air · Next school day ${next} at 07:30 Chicago time.`;
      return;
    }
    focus.textContent=`${q.name} · Grade ${q.grade}`;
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
    if(document.hidden){timer=setTimeout(refresh,1000);return}
    const controller=request=new AbortController();
    try{
      const response=await fetch('/play',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({realm:'PS0',op:middle?'psFollow':'psHigh',init:!school,follow}),
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(5000)])});
      if(response.status===403&&!controller.signal.aborted){stop();location.reload();return}
      if(!response.ok)throw Error('Unavailable');
      const view=await response.json();
      if(controller.signal.aborted||!panel.isConnected)return;
      render(view);
      timer=setTimeout(refresh,view.advancing?350:view.open&&view.running?800:3000);
    }catch{
      if(controller.signal.aborted)return;
      cancelAnimationFrame(frame);
      time.textContent='Observation unavailable. Check your sign-in and try again.';
      canvas.hidden=focus.hidden=true;place.textContent='';timer=setTimeout(refresh,5000);
    }
  }
  refresh();
}
