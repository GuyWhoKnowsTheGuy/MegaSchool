// AGPL-3.0-only
import {qrcode} from './qrcode.js';
const root=document.querySelector('#private');
function el(tag,text,parent=root){
  const n=document.createElement(tag);n.textContent=text;parent.append(n);return n;
}
function button(text,fn,parent=root){
  const b=el('button',text,parent);b.type='button';
  b.onclick=async()=>{
    b.disabled=true;
    try{await fn()}catch(e){problem(e)}finally{b.disabled=false}
  };
  return b;
}
function problem(e){
  if(!root.isConnected)return;
  let msg=root.querySelector('[role=alert]');
  if(!msg){msg=el('p','');msg.role='alert'}
  msg.textContent=e.message;msg.scrollIntoView({block:'nearest'});
}
function field(text,parent,type='text'){
  const label=el('label','',parent),input=el('input','',label);
  input.type=type;input.required=true;label.append(text);
  if(type==='text'){label.append(input);input.maxLength=100;input.autocomplete='off'}
  return input;
}
async function post(path,data){
  const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
  if(!r.ok){
    if(r.status===401)location.reload();
    throw Object.assign(Error((await r.text())||'Access unavailable. Ask your administrator.'),{status:r.status});
  }
  return r.json();
}
const date=n=>new Date(n).toLocaleString();
function displayLink(parent,school,{token,expires,id},label){
  const url=location.origin+'/p/'+school+'/#join='+token;
  const card=el('article','',parent);parent.prepend(card);
  el('strong',label,card);
  el('p','One use · Invite '+id.slice(0,6),card);
  el('p','Expires '+date(expires)+'. Share now. You cannot retrieve this link after leaving.',card);
  const qr=qrcode(0,'M');qr.addData(url);qr.make();
  const n=qr.getModuleCount(),canvas=el('canvas','',card);canvas.width=canvas.height=(n+8)*8;
  const c=canvas.getContext('2d');c.fillStyle='white';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='black';
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))c.fillRect((x+4)*8,(y+4)*8,8,8);
  const input=el('input','',card);input.setAttribute('aria-label','One-time link');input.value=url;input.readOnly=true;input.onclick=()=>input.select();
  button('Copy link',async()=>{input.select();await navigator.clipboard.writeText(url);input.setAttribute('aria-description','Copied');el('small','Copied',card)},card);
  if(navigator.share)button('Share',()=>navigator.share({title:'Private school invitation',url}),card);
  card.scrollIntoView({block:'nearest'});
}
const guardianStatement='I am this child’s parent or legal guardian.';
const agreement='I have read notice v1 and consent to the collection, use and in-school visibility described here.';
const notice=[
  'Private playtest · Parent notice v1. Operator: Jerome Bell. Speak to Jerome directly at the family playtest for help, review or deletion. No billing or advertising.',
  'Use a nickname, not a real name. We store a browser session identifier, nickname, avatar, game actions, progress, choices, friendships, clubs, fictional finances and simulated family interactions to run the game. Do not enter personal details. Railway hosts the game and may process connection data.',
  'Approved members can see the nickname, avatar, location in the game and shared activities including clubs and market listings. No outside schools or private player chat. Participation is optional. The administrator can inspect records and reset the school.',
  'We record your account, signature, permission, verification and admission times separately from gameplay. My Children lets you request review or deletion and stop access. Withdrawal blocks play immediately; deletion requests require administrator follow-up. Game data persists until deleted or the school is reset.'
];
const witness='I personally verified in person that the signing adult is this child’s parent or legal guardian and witnessed their informed consent to notice v1. I have checked the required privacy safeguards before authorizing an invitation.';
const labels={issued:'Link issued',consent:'Awaiting verification',verified:'Verified',pending:'Awaiting approval',approved:'Enrolled',suspended:'Suspended',withdrawn:'Consent withdrawn',revoked:'Revoked',expired:'Expired'};
const state=m=>labels[m.state]||m.state;
export {notice,guardianStatement,agreement,witness,state,displayLink,date};
let waitTimer;
async function waitForAdmission(){
  if(document.hidden){waitTimer=setTimeout(waitForAdmission,2000);return;}
  try{
    const data=await access('status');
    if(data.state==='approved'){location.replace('game');return;}
    if(data.state!=='pending'){await status();return;}
  }catch(e){
    if(e.status===403){heading('Access unavailable');el('p','Ask your administrator for another invitation.');return}
  }
  waitTimer=setTimeout(waitForAdmission,2000);
}
const schoolId=location.pathname.split('/')[2];
const access=(op,fields={})=>post('access',{op,...fields});
function heading(name){root.replaceChildren();document.title=name+' · Mega School';el('h1',name)}
async function children(){
  const {name,children:rows}=await access('children');
  heading('My Children');el('p',name);
  button('Back to school',()=>location.assign('game'));button('Refresh',children);
  button('Authorize a child',()=>{
    heading('Authorize a child');el('strong',name+' · Under 13');
    for(const text of notice)el('p',text);
    const form=el('form','');form.method='post';
    const alias=field('Child nickname',form);alias.maxLength=12;alias.pattern='[A-Za-z][A-Za-z0-9]{1,11}';
    el('small','2–12 letters or digits. Start with a letter.',form);
    const parent=field(guardianStatement,form,'checkbox'),agree=field(agreement,form,'checkbox');
    const signature=field('Electronic signature',form);signature.minLength=2;
    el('p','Type your name in front of the administrator. This does not grant admission.',form);
    const send=el('button','Submit consent',form);
    form.onsubmit=async e=>{
      e.preventDefault();send.disabled=true;
      try{await access('consent',{name:alias.value,signature:signature.value,parent:parent.checked,notice:1,agree:agree.checked});await children()}
      catch(e){problem(e);send.disabled=false}
    };
    button('Cancel',children,form);
  });
  for(const m of rows){
    const card=el('article','');el('strong',m.name+' · '+state(m),card);
    const act=async op=>{const result=await access(op,{id:m.id});await children();if(result.token)displayLink(root,schoolId,result,name+' · '+m.name)};
    if(['verified','expired'].includes(m.state))button('Invite '+m.name,()=>act('childInvite'),card);
    if(m.state==='issued')button('Revoke link',()=>act('cancel'),card);
    if(m.state==='approved')button('Suspend',()=>act('suspend'),card);
    if(m.state==='suspended')button('Resume',()=>act('resume'),card);
    if(m.state!=='withdrawn')button('Withdraw consent',()=>confirm('End access permanently for '+m.name+'?')&&act('withdraw'),card);
    if(m.reviewAt)el('p','Review requested '+date(m.reviewAt),card);
    else button('Request data review',()=>act('review'),card);
    if(m.deleteAt)el('p','Deletion requested '+date(m.deleteAt),card);
    else button('Request deletion',()=>confirm('End access now and request manual deletion?')&&act('delete'),card);
  }
}
async function status(){
  clearTimeout(waitTimer);
  const data=await access('status');
  heading(data.name);el('strong',data.alias+' · '+state(data));
  if(data.state==='approved'){
    button('Enter school',()=>location.assign('game'));
    if(data.kind==='guardian')button('My Children',children);
  }else{
    if(data.state==='pending')waitTimer=setTimeout(waitForAdmission,2000);
    el('p','Keep this page or bookmark it. Return in this same browser.');button('Check admission',status);
  }
}
async function entry(){
  const token=/^#join=([0-9a-f]{48})$/.exec(location.hash)?.[1];
  if(!token)return location.hash==='#children'?children():status();
  const {name,kind,alias}=await access('preview',{token});
  heading(name);el('strong','Private school · '+(kind==='child'?'Parent invitation':kind==='guardian'?'Guardian invitation':'Ages 13+'));
  el('p','Only invited members can participate. This separate playtest can be reset. No billing. The 200 FED registration fee is game money.');
  el('p','Members see your nickname, avatar and shared activities. Progress is saved on the server. Use this browser to return. Never share personal details.');
  const form=el('form','');form.method='post';
  const nick=field('Nickname',form);nick.maxLength=12;nick.pattern='[A-Za-z][A-Za-z0-9]{1,11}';
  if(alias){nick.value=alias;nick.readOnly=true}else el('small','Use 2–12 letters or digits. Start with a letter.',form);
  const face=el('canvas','',form);face.width=face.height=128;face.className='portrait';
  const {portrait}=await import('./art.js');let look=0;portrait(face,look);
  button('Change look',()=>portrait(face,look=(look+1)%4),form);
  const confirmBox=field(kind==='child'?'My parent invited me and I want to join.':kind==='guardian'?'I am 18 or older and the invited guardian.':'I am 13 or older and the intended recipient.',form,'checkbox');
  const send=el('button','Request admission',form);
  form.onsubmit=async e=>{
    e.preventDefault();send.disabled=true;
    try{await access('accept',{token,name:nick.value,look,confirm:confirmBox.checked});history.replaceState(null,'',location.pathname);await status()}
    catch(e){problem(e);send.disabled=false}
  };
}
if(schoolId && location.pathname.startsWith('/p/')){
  window.onpageshow=()=>entry().catch(()=>{heading('Access unavailable');el('p','Check your invitation or ask the administrator.');button('Retry',()=>location.reload())});
  window.onpagehide=()=>{clearTimeout(waitTimer);root.replaceChildren()};
}