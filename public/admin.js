// AGPL-3.0-only
import {fed} from './fed.js';
import {notice,guardianStatement,agreement,witness,state,displayLink,date} from './private.js';
const $=selector=>document.querySelector(selector);
const panel=$('section'), form=$('form'), pass=$('input'), nav=$('nav'), profile=$('#profile'), alert=$('[role=status]');
const paths={home:'M3 10L12 3L21 10V21H15V14H9V21H3Z',school:'M2 21H22M4 21V9L12 4L20 9V21M9 21V15H15V21M12 4V1M11 10H13',people:'M15 21V19Q15 15 9 15T3 19V21M9 4A4 4 0 1 1 8.99 4M16 5Q22 9 16 12M18 15Q22 16 22 20',plus:'M5 12H19M12 5V19',more:'M4 12h1m6 0h1m6 0h1',go:'M9 5L16 12L9 19',back:'M15 5L8 12L15 19',check:'M4 12L10 18L21 6',shield:'M12 2L21 6V12Q21 18 12 22Q3 18 3 12V6ZM8 12L11 15L16 9',qr:'M3 3H9V9H3ZM15 3H21V9H15ZM3 15H9V21H3ZM15 15H18V18H21V21M15 21V20',lock:'M5 10H19V21H5ZM8 10V7A4 4 0 0 1 16 7V10M12 14V17',mail:'M2 5H22V19H2ZM2 6L12 13L22 6'};
const ic=k=>`<svg aria-hidden=true class=svg viewBox="0 0 24 24" fill=none stroke=currentColor stroke-width=${k==='more'?3:1.85} stroke-linecap=round stroke-linejoin=round><path d="${paths[k]}"/></svg>`;

const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const btn=(action,text,cls='',name='')=>`<button class="${cls}" data-action="${esc(action)}" ${name?'aria-label="'+esc(name)+'"':''}>${text}</button>`;
const card=(text,cls='')=>`<div class="card ${cls}">${text}</div>`;
const primary=(action,text,icon='')=>btn(action,(icon?ic(icon):'')+esc(text),'primary');
const row=(action,icon,title,sub='',tail='',tone=0,name=title)=>btn(action,
  `<span class="tile t${tone}">${ic(icon)}</span><span>${esc(title)}${sub?`<small>${esc(sub)}</small>`:''}</span>${tail}${ic('go')}`,'row',name);
const pill=n=>`<b class="${n?'pill':'good'}">${n}</b>`;
const heading=text=>`<h1>${esc(text)}</h1>`;
const label=text=>`<small class="label">${esc(text)}</small>`;
let chiefs=null,scopeId='district:PS0';
const initial={page:'home'};
let route=initial, schools=[], members=[], students=[], link, timer, epoch=0, busy=false, polling=false, installed;
let previous=[], outcome='', signature='';
const sum=key=>schools.reduce((n,s)=>n+(s[key]||0),0);
const findSchool=id=>schools.find(s=>s.id===id);
const selected=()=>findSchool(route.school);
const member=()=>members.find(m=>m.school===route.school&&m.id===route.id);
const audience={student:'Student · 13+',guardian:'Guardian',child:'Child'};
const pathsByPage={pending:'Admissions',consent:'Guardian verification',requests:'Data requests',issued:'Invitations',records:'Admission history'};
function reset(){
  chiefs=null;scopeId='district:PS0';
  epoch++; clearTimeout(timer); link=null;signature='';schools=[];students=[];members=[];previous=[];outcome='';
  panel.replaceChildren();nav.replaceChildren();pass.value=alert.textContent='';
  form.hidden=panel.hidden=nav.hidden=profile.hidden=true;
}
function login(message=''){
  reset();route=initial;history.replaceState(null,'');form.hidden=false;alert.textContent=message;
}
async function api(path,body){
  const turn=epoch;
  const r=await fetch('/admin/'+path,{cache:'no-store',signal:AbortSignal.timeout(12000),
    ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  const text=await r.text();
  if(turn!==epoch)throw new Error('');
  if(r.status===401 && path!=='login'){login();throw new Error('')}
  if(!r.ok)throw Error(r.status===429?'Please wait a minute and try again.':r.status===401?'Incorrect password.':r.status===403?'That request is no longer available. Refresh and try again.':'Admin unavailable. Try again.');
  return text?JSON.parse(text):{};
}
const manage=(op,fields={})=>api('private',{op,...fields});
function saveRoute(){
  // Keep only page and school context on reload. No invitation tokens or people.
  const safe=['qr','review','done','confirm','reset'].includes(route.page)?{page:'school',school:route.school}:route;
  history.replaceState(safe,'');
}
function go(page,school,id){
  if(['home','people','schools','more'].includes(page))previous=[];
  else if(!['qr','confirm','done','review'].includes(route.page))previous.push(route);
  if(page!=='qr'&&page!=='confirm')link=null;
  route={page,school,id};saveRoute();render();window.scrollTo(0,0);
}
function back(){
  if(route.page==='confirm'&&link){route={...route,page:'qr'};render();return}
  link=null;route=previous.pop()||initial;saveRoute();render();window.scrollTo(0,0);
}
function schoolRows(invite=false){
  return card(schools.map((s,i)=>{
    if(invite&&!i)return '';
    return row((invite?'pick:':'school:')+s.id,i?'lock':'school',s.name,
      `${i?'Private':'Public'} · ${s.count} ${s.count===1?'student':'students'}`,
      `<b class="good">${s.live} live</b>`,i);
  }).join(''));
}
function queues(s){
  const n=k=>s?s[k]:sum(k);
  return card(row('pending','people','Admissions','',pill(n('pending')),2)+
    row('consent','shield','Guardian verification','',pill(n('consent')),1)+
    (n('requests')?row('requests','mail','Data requests','',pill(n('requests')),2):''));
}
function reviewRows(page){
  const data=members.filter(m=>(!route.school||route.school===m.school)&&
    (page==='records'||(page==='requests'?m.deleteAt||m.reviewAt:m.state===page)));
  return data.length?card(data.reverse().map(m=>{
    const title=m.name||'Invite '+m.id.slice(0,6);
    const detail=page==='requests'?[m.reviewAt&&'Review',m.deleteAt&&'Deletion'].filter(Boolean).join(' + '):state(m);
    return row('review:'+m.school+':'+m.id,m.kind==='guardian'?'shield':'people',title,
      findSchool(m.school).name+' · '+audience[m.kind],`<b>${esc(detail)}</b>`,2,'Review '+title);
  }).join('')):'<p>Nothing here right now.</p>';
}
function review(m){
  if(!m)return '<p>Request no longer available.</p>';
  const title=m.name||'Invite '+m.id.slice(0,6);
  let text=heading(title)+`<p>${esc(audience[m.kind])} · ${esc(state(m))}</p>`;
  if(m.guardian){
    const parent=members.find(x=>x.school===m.school&&x.id===m.guardian);
    text+=card(`<b>Guardian: ${esc(parent?.name)}</b><p>Signed by ${esc(m.signature)} · ${date(m.signedAt)}</p>
      <details><summary>Consent record · v${esc(m.notice)}</summary>${[...notice,guardianStatement,agreement].map(n=>`<p>${esc(n)}</p>`).join('')}
      ${m.verifiedAt?`<p>${esc(m.verifiedBy)} · ${date(m.verifiedAt)} · ${esc(m.method)}</p><p>${esc(witness)}</p>`:''}</details>`,'pad');
  }
  for(const [k,t] of Object.entries({acceptedAt:'Requested',approvedAt:'Approved by school administrator',withdrawnAt:'Withdrawn',reviewAt:'Data review requested',deleteAt:'Deletion requested'}))if(m[k])text+=`<p>${t} · ${date(m[k])}</p>`;
  if(m.deleteAt||m.reviewAt)text+='<p>Manual follow-up required. A request is not proof of deletion.</p>';
  if(m.state==='consent'||m.state==='pending'){
    const verify=m.state==='consent';
    text+=card(`<label><input type="checkbox" id="witness">${verify?esc(witness):`I verified that ${esc(title)} is the intended recipient and eligible for ${esc(selected().name)}.`}</label>`,'pad');
    text+=primary(verify?'verify':'approve',(verify?'Verify ':'Approve ')+title);
  }
  if(m.state==='issued')text+=`<p>Expires ${date(m.expires)}</p>`;
  if(['pending','issued'].includes(m.state))text+=btn('confirm',m.state==='issued'?'Revoke invitation':'Decline request','quiet');
  return text;
}
function people(){
  const results=$('#results'),q=$('#search').value.trim().toLowerCase().replace(/^#/,'');
  const rows=route.school&&route.school!=='Eville'?[]:students;
  results.replaceChildren();
  for (const p of rows) {
    if (!p.name.toLowerCase().includes(q) && String(p.id) !== q.replace(/^#/,'')) continue;
    const card = document.createElement('details');
    function line(tag,text) {
      const node = document.createElement(tag);
      node.textContent = text;
      card.append(node);return node;
    }
    line('summary',`${p.name} · #${p.id} · Grade ${p.grade}`);
    line('strong',p.balance == null ? 'No balance recorded' : `Balance: ${fed(p.balance)}`).classList.toggle('negative',p.balance<0);
    line('p',!p.fee ? 'No registration fee recorded' : `Registration: ${fed(p.fee)} · ${p.balance < 0 ? fed(-p.balance)+' outstanding · '+p.registrationDeadline : 'Paid'}`);
    if (p.fee) line('p',p.acknowledged ? 'Notice acknowledged' : 'Notice not acknowledged');
    line('strong','Recent activity');
    line('p',`Control: ${p.mode === 'AI' ? 'Auto' : p.mode}`);
    for (const a of p.activity) line('p',`Day ${a.day} · ${a.type} · ${a.actor === 'AI' ? 'Auto' : a.actor}`);
    if (!p.activity.length) line('p','No recorded activity.');
    if(!route.school)card.querySelector('summary').append(' · Eville Middle');
    results.append(card);
  }
  for(const m of members){
    if(!['approved','suspended'].includes(m.state)||(route.school&&m.school!==route.school))continue;
    if(q&&!m.name.toLowerCase().includes(q)&&String(m.playerId||'')!==q)continue;
    results.insertAdjacentHTML('beforeend',row('review:'+m.school+':'+m.id,'people',m.name,
      findSchool(m.school).name+' · '+audience[m.kind],`<b>${esc(state(m))}</b>`,1));
  }
  if(!results.childElementCount)results.textContent='No students found.';
}
function chiefPanel(){
  const {players,scopes}=chiefs;
  const target=scopes.find(s=>s.id===scopeId)??scopes[0];scopeId=target.id;
  const names=new Map(players.map(p=>[p.id,p.name]));
  const who=id=>id?`#${id} · ${names.get(id)??'Unavailable'}`:'Unassigned';
  const options=scopes.map(s=>`<option value="${esc(s.id)}" ${s===target?'selected':''}>${esc(s.name)}</option>`);
  const candidates=players.map(p=>`<option value="${p.id}">${esc(who(p.id))}</option>`);
  return heading('Chief Admins')+card(`<label>District or school<select id="scope">${options.join('')}</select></label>
    <p>Current Chief: ${esc(who(target.playerId))}</p>
    ${target.founder?`<p>Founder: ${esc(who(target.founder))}</p>`:''}
    ${target.parent?`<p>Effective Chiefs (including district): ${esc(target.effective.map(who).join(', ')||'None')}</p>`:''}
    ${target.inheritedOnly?'<p>Only the P.S. 0 district Chief can enter. Change the district appointment instead.</p>':`
    <p>${target.id==='district:PS0'?'One player gets both schools and God Mode. Replacing or revoking ends their access immediately. The district avatar and its history stay with the district.':'A district appointment covers its schools. This title does not grant admission, God Mode or platform access.'}</p>
    <p>Verify the ID shown under the player’s Eville username. Only registered players are listed.</p>
    <label>Player ID<select id="chief"><option value="">Choose a player</option>${candidates.join('')}</select></label>
    ${primary('appoint','Appoint Chief')}${target.playerId?btn('revokeChief','Revoke Chief','quiet danger'):''}`}`,'pad')+btn('chiefs','Refresh appointments','quiet');
}
function render(){
  if(!schools.length)return;
  if(route.school&&!selected()){route=initial;previous=[];link=null;saveRoute()}
  const {page}=route,s=selected(),m=member();
  form.hidden=true;panel.hidden=false;profile.hidden=false;
  const invite=primary('invite','Invite someone','plus');
  const tabs=['home','schools','invite','people','more'];
  nav.hidden=page==='qr';
  nav.innerHTML=tabs.map((t,i)=>btn(t,i===2?`<span class="plus">${ic('plus')}</span>`:
    ic(t==='schools'?'school':t)+['Home','Schools','','People','More'][i],'',i===2?'New invitation':'')).join('');
  nav.children[Math.max(0,tabs.indexOf(s?'schools':page))].setAttribute('aria-current','page');
  let out=page==='home'?'':btn('back',ic('back')+(page==='qr'?'Close invitation':'Back'),'back');
  if(s&&page!=='school'&&page!=='qr')out+=label(s.name);
  if(page==='home'){
    const stats=[[schools.length,'Schools'],[sum('count'),'Students'],[sum('live'),'Live now']];
    out+=heading('Hello, Jerome')+`<div class="hero"><div class="stats">${stats.map(([n,t])=>`<div><strong>${n}</strong><small>${t}</small></div>`).join('')}</div>${invite}</div>
      ${card(row('chiefs','shield','Chief Admins','District and school appointments'))}<h2>Needs attention</h2>${queues()}<h2>Your schools</h2>${schoolRows()}`;
  }else if(page==='chiefs')out+=chiefs?chiefPanel():primary('chiefs','Load appointments');
  else if(page==='schools')out+=heading('Schools')+schoolRows();
  else if(page==='school'){
    const pub=s.id==='Eville';
    out+=label(pub?'Public · Read only':'Private · Admin controlled')+heading(s.name)+`<p>${s.count} enrolled · ${s.live} live now</p>`;
    if(!pub)out+=invite+queues(s);
    out+=card(row('roster','people','Students')+(pub?'':row('issued','qr','Invitations','',pill(s.issued),1)+
      row('records','mail','Admission history')+row('settings','lock','School settings')));
    if(!pub)out+=`<a target="_blank" rel="noopener" href="/p/${esc(s.id)}/">Open my school session ↗</a><small>To play here yourself, redeem a 13+ invitation in another tab and approve it.</small>`;
  }else if(page==='invite')out+=heading('Invite someone')+'<p>Choose a private school.</p>'+schoolRows(true);
  else if(page==='audience')out+=heading('Who’s joining?')+card(row('student','people','Invite 13+','Independent student admission')+row('guardian','shield','Invite guardian','Adult parent or legal guardian','',1))+'<p>One person per link. You’ll approve admission after they sign up.</p>';
  else if(page==='qr')out+='<div id="link"></div>'+btn('confirm','Revoke invitation','quiet');
  else if(page==='review')out+=review(m);
  else if(page==='confirm')out+=heading(m?.state==='pending'?'Decline request?':'Revoke invitation?')+`<p>${esc(m?.name||audience[m?.kind])} will need a new invitation.</p>`+btn('revoke','Confirm revocation','quiet danger')+btn('back','Cancel','quiet');
  else if(page==='done')out+=`<div class="center"><div class="success">${ic('check')}</div>${heading(outcome)}</div>`+primary('invite','Invite another person')+btn('school:'+s.id,'Return to school','quiet')+btn('home','Done','quiet');
  else if(page==='settings')out+=heading('School settings')+card('<b>Invitation only</b><p>Not listed in Schoolverse. No commercial billing. This school has its own game and roster.</p>','pad')+'<h2>Danger zone</h2>'+btn('reset','Reset school','quiet danger');
  else if(page==='reset')out+=heading('Reset school?')+`<p>This permanently removes all students, progress, consent records, requests and invitations for this school. Resolve outstanding requests first.</p><label>Type <b>${esc(s.name)}</b> to confirm<input id="confirm" autocomplete="off"></label>`+btn('erase','Permanently reset school','quiet danger')+btn('back','Cancel','quiet');
  else if(page==='people'||page==='roster')out+=heading(page==='people'?'People':'Students')+'<input id="search" type="search" autocomplete="off" placeholder="Search by name or student ID" aria-label="Find student"><div class="card" id="results"></div>';
  else if(page==='more')out+=heading('More')+card(row('issued','qr','Invitations','',pill(sum('issued')))+row('records','mail','Admission history')+row('requests','shield','Data requests','',pill(sum('requests')),1)+row('install','home','Install admin app')+row('refresh','back','Refresh'))+'<p>Live now counts active Live players seen in the last eight seconds. Auto is excluded. Counts are per school enrollment.</p>'+btn('logout','Sign out','quiet');
  else if(page==='install')out+=heading('MegaSchool Admin')+(matchMedia('(display-mode: standalone)').matches?'<p>Running in standalone mode.</p>':(installed?primary('installNow','Install app'):'')+'<p>iPhone: open this page in Safari, then Share → Add to Home Screen. Choose Open as Web App if offered.</p><p>Android: use your browser menu → Install app or Add to Home screen.</p><p>Look for the gold shield. This is separate from the game and requires an internet connection.</p>');
  else if(Object.hasOwn(pathsByPage,page))out+=heading(pathsByPage[page])+reviewRows(page);
  panel.innerHTML=out;
  if($('#scope'))$('#scope').onchange=e=>{scopeId=e.target.value;render()};
  if($('#chief')){
    const submit=$('[data-action=appoint]');submit.disabled=true;
    $('#chief').onchange=e=>{submit.disabled=!e.target.value||Number(e.target.value)===chiefs.scopes.find(s=>s.id===scopeId).playerId};
  }
  if($('#search')){$('#search').oninput=people;people()}
  if(page==='qr'&&link){
    displayLink($('#link'),s.id,link,s.name+' · '+audience[link.kind]);
    $('#link article').insertAdjacentHTML('beforeend','<p class="good">Waiting for signup…</p>');
  }
  if($('#witness')){
    const action=$('.primary');action.disabled=true;
    $('#witness').onchange=e=>action.disabled=!e.target.checked;
  }
  if($('#confirm')){
    const erase=$('[data-action=erase]');erase.disabled=true;
    $('#confirm').oninput=e=>erase.disabled=e.target.value!==s.name;
  }
}
async function sync(force=false){
  const current=epoch;
  const data=await api('dashboard');
  const next=JSON.stringify(data.schools);
  if(!force&&next===signature){alert.textContent='';return}
  const changed=data.schools.some((s,i)=>s.revision!==schools[i]?.revision);
  const list=force||changed?await manage('list'):null;
  const rows=force||data.schools[0].count!==schools[0]?.count?await api('students'):null;
  if(epoch!==current)return;
  clearTimeout(timer);timer=setTimeout(()=>login('Session expired. Sign in again.'),Math.max(0,data.remaining));
  const before=member()?.state;
  if(list)members=list.schools.flatMap(s=>s.members.map(m=>({...m,school:s.id})));
  if(rows)students=rows;
  schools=data.schools;signature=next;alert.textContent='';
  if(route.page==='qr'&&member()?.state==='pending')return go('review',route.school,route.id);
  if(route.page==='qr' && member()?.state!=='issued')return go('school',route.school);
  if(route.page==='review' && before!==member()?.state)return render();
  if(route.page==='confirm' && before && before!==member()?.state)return go('school',route.school);
  if(!force && $('#search') && list)people();
  if(force||(!selected()&&route.school)||['home','school','schools','pending','consent','requests','issued','records','more'].includes(route.page))render();
}
function error(e){if(e.message)alert.textContent=navigator.onLine?e.message:'Offline. Reconnect to continue.'}
async function refresh(){
  if(document.hidden||panel.hidden||busy||polling)return;
  const turn=epoch;polling=true;
  try{await sync()}catch(e){if(turn===epoch)error(e)}finally{polling=false}
}
async function action(value){
  const [op,school,id]=value.split(':');
  const s=selected();
  if(op==='back')return back();
  if(op==='logout'){
    reset();try{await api('logout',{});login()}catch{login('Sign out not confirmed. Reconnect and retry.')}return;
  }
  if(op==='installNow'&&installed){await installed.prompt();installed=null;render();return}
  if(op==='refresh')return sync(true);
  if(op==='chiefs'){
    chiefs=await api('chiefs',{op:'list'});
    return route.page==='chiefs'?render():go('chiefs');
  }
  if(op==='appoint'||op==='revokeChief'){
    const target=chiefs.scopes.find(s=>s.id===scopeId);
    const playerId=op==='appoint'?Number($('#chief').value):null;
    chiefs=await api('chiefs',{op:'set',scope:target.id,playerId,version:target.version});
    render();alert.textContent=playerId?'Chief appointed.':'Appointment revoked.';return;
  }
  if(op==='people'||op==='roster')students=await api('students');
  if(op==='school')return go(op,school);
  if(op==='pick')return go('audience',school);
  if(op==='invite')return s&&s.id!=='Eville'?go('audience',s.id):go('invite');
  if(op==='review')return go('review',school,id);
  if(op==='confirm' && route.page==='qr'){
    await sync();
    if(route.page!=='qr')return;
  }
  if(['student','guardian'].includes(op)){
    const issued=await manage('invite',{school:s.id,kind:op});
    link={...issued,kind:op};go('qr',s.id,issued.id);return;
  }
  if(['verify','approve','revoke'].includes(op)){
    if(op!=='revoke'&&!$('#witness')?.checked)return;
    await manage(op,{school:s.id,id:route.id,witness:op==='verify'});
    outcome=op==='verify'?'Guardian verified':op==='approve'?member().name+' admitted':'Invitation revoked';
    previous=[];go('done',s.id);await sync(true);return;
  }
  if(op==='erase'){
    if($('#confirm').value!==s.name)return;
    await manage('reset',{school:s.id,confirm:s.name});go('schools');await sync(true);return;
  }
  if(['more','home','people','schools'].includes(op))return go(op);
  go(op,route.school,route.id);
}
async function perform(fn){
  if(busy)return;
  busy=true;epoch++;alert.textContent='';
  try{await fn()}catch(e){error(e)}finally{busy=false}
}
document.onclick=e=>{
  const b=e.target.closest('[data-action]');
  if(b)perform(()=>action(b.dataset.action));
};
profile.onclick=()=>perform(()=>go('more'));
form.onsubmit=e=>{
  e.preventDefault();const password=pass.value;pass.value='';
  perform(async()=>{await api('login',{password});await sync(true)});
};
window.onpagehide=reset;
window.onpageshow=()=>{
  route=history.state?.page?history.state:initial;
  perform(async()=>{try{await sync(true)}catch(e){if(e.message)login('Cannot connect. Reconnect and sign in.')}});
};
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installed=e;if(route.page==='install')render()});
if('serviceWorker' in navigator)navigator.serviceWorker.register('/admin/worker.js',{scope:'/admin/'}).catch(()=>{});
setInterval(refresh,3000);
document.addEventListener('visibilitychange',refresh);
