import {broadcastUI} from './broadcast.js';
import {fed,oldMoney} from './fed.js';
import {showSilver} from './silver.js';
// AGPL-3.0-only
import {canSee,floor,entrance,spines,south,outside,discoveries} from './halls.js';
import { campusUI } from './campus.js';
import { eligibility, eligibilityWarning } from "./eligibility.js";
import { drawAtlas, paint, portrait, modeLabel } from "./art.js";
import { pilot, speech } from "./pilot.js";
let stopPilot, conversation, voice;
const $ = (id) => document.getElementById(id),
  dialog = document.querySelector("dialog"),
  content = $("content");
let s,
  look = 0,
  busy = 0,
  target = null,
  held = "",
  last = 0;
const el = (tag, text, parent = content) => {
  const e = document.createElement(tag);
  e.textContent = text;
  parent.append(e);
  return e;
};
function btn(text, fn, parent) {
  const b = el("button", text, parent);
  b.onclick = fn;
  return b;
}
let phoneOpen=false, releaseReel=null;
function show(title) {
  if(!dialog.open) phoneOpen=false;
  delete dialog.dataset.handset;
  dialog.querySelectorAll('.phoneTop,.bankTabs').forEach(node=>node.remove());
  content.scrollTop=0;
  endConversation();
  stop();
  content.replaceChildren();
  el("h2", title).id = "dialogTitle";
  dialog.scrollTop = 0;
  if (!dialog.open) dialog.showModal();
}
$("close").onclick = () => {
  if (phoneOpen && dialog.dataset.handset !== 'launcher') {
    dialog.oncancel=null;
    releaseReel?.();
    phone();
  } else dialog.close();
};
function schoolOffice(question, ...paragraphs) {
  show("★ SCHOOL OFFICE");
  el("h3", question);
  for (const paragraph of paragraphs) el("p", paragraph);
  btn("Got it!", () => dialog.close()).className = "gold";
}
$("invite-help").onclick = () =>
  schoolOffice(
    "Where do I get my invitation code?",
    "Mega School is open to invited adult playtesters only. Ask the person who invited you for your code.",
    "Running the game yourself? In the PowerShell or terminal window where you started the game, copy the code after “adult test invite:”.",
  );
const adult = $("adult");
$("statement").textContent = eligibility.wording;
const adultHelp = $("invite-help").cloneNode(true);
adultHelp.id = "adult-help";
adultHelp.setAttribute("aria-label", "Eligibility help");
$("eligibility-row").append(adultHelp);
adultHelp.onclick = () =>
  schoolOffice(
    "Why do I need to confirm my age?",
    "Your character is a sixth grader, but you must be at least 18 in real life and invited to this playtest. Only check the box if both are true.",
    "When you join, we privately save the statement, its version, the date and time, and your player ID. Other players can’t see this record.",
  );
adult.oninvalid = (event) => {
  event.preventDefault();
  if (!$("name").validity.valid || !$("invite").validity.valid) return;
  adult.setAttribute("aria-invalid", "true");
  $("adult-warning").textContent = eligibilityWarning;
  adult.focus();
};
adult.onchange = () => {
  adult.removeAttribute("aria-invalid");
  $("adult-warning").textContent = "";
};
function error(msg) {
  if (dialog.open) el("p", msg);
  else $("error").textContent = msg;
}
import {tune} from './air.js';
const entry=$('entry');
$('jump').onclick=()=>entry.showModal();
$('backTV').onclick=()=>entry.close();
const privateGame=location.pathname.startsWith('/p/');
if(privateGame)$('share-game').hidden=true;
let realm=privateGame?'Eville':sessionStorage.getItem('school-universe')||'Eville';
const campus=campusUI({state:()=>s,send,handset,btn,el,dialog,changeWorld,money:n=>(n/100).toFixed(2)+' USD equivalent'});
function changeWorld(destination){
  if(destination==='PS0'){sessionStorage.setItem('school-universe','PS0');location.assign('/');return}
  if(destination==='Eville'){
    sessionStorage.removeItem('school-universe');location.assign('/');return;
  }
  send('enterRealm',{destination},()=>{
    sessionStorage.setItem('school-universe',destination);location.reload();
  });
}
window.addEventListener('hashchange',()=>{if(!stopPilot && !dialog.open)campus.inspect()});
const broadcast=broadcastUI({state:()=>s,send,stop,handset,btn,el,dialog,closeConversation:endConversation});
let queue = Promise.resolve();
let districtEpoch=0;
function clearDistrictTV(){
  districtEpoch++;
  if(!s?.ps0?.active)return;
  delete s.me.thinking;delete s.me.replay;
  broadcast.unmount();
}
window.addEventListener('offline',clearDistrictTV);
window.addEventListener('pagehide',clearDistrictTV);
function send(op, args = {}, done) {
  const epoch=districtEpoch;
  const practice=!!s?.broadcast?.practice;
  const psRevision=s?.ps0?.active?s.ps0.revision:undefined;
  busy++;
  queue = queue
    .then(async () => {
      const res = await fetch(privateGame?"play":"/play", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ op, ...args, realm, practice, psRevision }),
      });
      if (!res.ok) {
        const message = await res.text();
        if(s?.ps0?.active&&((!op&&res.status===403)||message==='Invite needed'||message==='Not permitted'||
          message==='Unlock God Mode first.'||message==='Timeline changed. Reload before continuing.')){
          clearDistrictTV();psClock.update({});
        }
        if(practice && message.startsWith('Practice ended')){location.reload();return}
        if(privateGame && res.status===403 && (!op || message==='Not permitted')){location.replace('./');return}
        if ((!s && realm!=='Eville') || (realm==='PS0' && res.status===403 && message==='Unknown school.')) {
          sessionStorage.removeItem('school-universe');location.reload();return;
        }
        if (message === "Invite needed") {
          realm='Eville';sessionStorage.removeItem('school-universe');
          $("loading").hidden = true;
          $("start").hidden = false;
          if(!privateGame && $('guestTV').hidden){
            $('guestTV').hidden=false;
            document.body.append(entry);
            entry.append($('start'),$('error'));
            tune($('guestStation'));
            if(referral) entry.showModal();
          }
          broadcast.unmount();
          $("play").hidden = true;
          closeDialog();
          endConversation();
          stop();
          s = null;
          return;
        }
        throw Error(message);
      }
      $("loading").hidden = true;
      const initial = !s;
      const received=await res.json();
      if(received.ps0?.active&&(epoch!==districtEpoch||!navigator.onLine))return;
      if(op==='enterRealm'){done();return;}
      // Drop any open school cards/observation as soon as authority disappears.
      if(s?.ps0 && !received.ps0 && !received.broadcast?.practice){psClock.update({});location.reload();return;}
      const wasPractice=s?.broadcast?.practice;
      s = received;
      if(wasPractice&&!s.broadcast?.practice&&!privateGame)$('share-game').hidden=false;
      if(s.me.observing)s.me.mode='Observe';
      if (initial) dropReferral();
      if(entry.open)entry.close();
      if(!$('guestTV').hidden){
        $('guestTV').hidden=true;
        $('guestStation').replaceChildren();
        $('play').after($('error'));
        $('play').before($('start'));
      }
      entry.remove();
      $("start").hidden = true;
      $("play").hidden = false;
      $("error").textContent = "";
      if ((op === "enroll" || s.first) && s.me.account && !s.me.account.acknowledged && !stopPilot) {
        $("close").hidden = true;
        show("Commonwealth");
        stopPilot = pilot(dialog, content, () => {
          stopPilot = null;
          accountView(s.me.account);
        });
      }
      render();
      if (done) done();
      if (initial) welcome();
      if (!op && !s.broadcast?.practice && s.me.reflection?.due && (!s.me.reflection.firstPrompt || explored >= 60000) &&
          mapVisible() && !held && !target && !gesture && busy === 1) askQuestion(false);
    })
    .catch((e) => { if(!op&&s?.ps0?.active)clearDistrictTV();stop(); error(e.message); })
    .finally(() => (busy--));
  return queue;
}
function closeDialog() {
  stopPilot?.();
  stopPilot = null;
  dialog.close();
  dialog.classList.remove("receipt", "replay");
  dialog.oncancel = null;
  $("close").hidden = false;
}
function accountView(account) {
  $("account").hidden = !account;
  if (!account) return;
  const { fee, balance, acknowledged } = account;
  const due = s.registrationDeadline;
  const moneyDue = $("money-due");
  if (moneyDue) moneyDue.textContent = balance < 0 ? due : "Registration paid ✓";
  const amount = fed(balance);
  $("balance").textContent = amount;
  $("balance").classList.toggle("negative", balance < 0);
  $("deadline").textContent = !fee ? "School balance" : balance>=0 ? "Registration paid" : due;
  if (stopPilot && (!acknowledged || dialog.classList.contains("replay"))) return;
  if (acknowledged) {
    if (stopPilot) closeDialog();
    if (dialog.classList.contains("receipt")) closeDialog();
    return;
  }
  if (!dialog.classList.contains("receipt")) {
    dialog.classList.add("receipt");
    $("close").hidden = true;
    dialog.oncancel = (event) => event.preventDefault();
    show("★ "+(s.privateSchool||"Eville Middle School"));
    el("h3", "Welcome to sixth grade!");
    el("p", "Your registration is complete.");
    const bill = el("div", "");
    bill.className = "bill";
    el("span", "Registration fee", bill);
    el("span", fed(fee), bill);
    el("span", "Available balance", bill);
    el("span", amount, bill).className = balance < 0 ? "negative" : "";
    el("p", "").id = "notice-due";
    if (balance < 0) el("p", "Your first goal: find a way to pay the registration fee.");
    el("small", "FED is MegaSchool's fictional currency. It has no real-world monetary value.");
    const ok = btn("OK", () => send("ackRegistration",{},()=>{if(!campus.inspect())openNomination()}));
    ok.className = "gold";
    ok.focus();
  }
  $("notice-due").textContent = balance >= 0 ? "Registration paid" : due;
}
function welcome() {
  if (s.me.account && !s.me.account.acknowledged) return;
  if (campus.inspect())return;
  if (nominated)return openNomination();
  if(!privateGame && ['#nominations','#universes','#schoolverse'].includes(location.hash)){
    phoneOpen=true;
    if(location.hash==='#nominations')return schools();
    return location.hash==='#universes'?campus.index():mySchools();
  }
  if (location.hash === "#phone") return phone();
  if (!s.broadcast && s.me.mode === "AI") journal();
}
const ordinal = new Intl.PluralRules("en", { type: "ordinal" });
function gradeLabel(n) {
  return n + ({ one: "st", two: "nd", few: "rd" }[ordinal.select(n)] || "th");
}
function activityText(entry) {
  return entry.type === "Control" && entry.text === "Switched to AI"
    ? "Switched to Auto" : oldMoney(entry.text);
}
$("username").onclick = () => {
  show("Username");
  el("p", `${s.me.name} is the name other students see.`);
  if(privateGame)return;
  if(realm==='Eville')el('p',`Player ID: #${s.me.id}`);
  btn("Change Username", () => {
    show("Change Username");
    const input = el("input", "", el("label", "New username"));
    input.value = s.me.name;
    input.maxLength = 12;
    el("p", "Use 2–12 letters or digits. Start with a letter.");
    const save = btn("Save Username", () => {
      save.disabled = true;
      send("rename", { name: input.value.trim() }, () => {
        if (input.isConnected) dialog.close();
      }).finally(() => { save.disabled = false; });
    });
    input.onkeydown = (e) => {
      if (e.key === "Enter" && !e.isComposing) save.click();
    };
    input.select();
  });
};
$("grade").onclick = () => {
  if(s.campus)return campus.yearbook();
  if(s.ps0?.active){
    show(s.me.graduated?'Graduated':gradeLabel(s.me.grade)+' Grade');
    return el('p',s.me.graduated?'Open Schoolverse to observe the district or revisit earlier timelines.':'Grades advance at the first school opening on or after August 24. Grade 9 moves to High. After grade 12 you graduate.');
  }
  show(gradeLabel(s.me.grade) + " Grade");
  el("p", "You're in sixth grade. Everyone stays in sixth grade during this playtest.");
};
function goLive() {
  send("mode", { mode: "Live" }, journal);
}
$("status").onclick = () => {
  handset(modeLabel(s.me.mode),"app");
  if(s.ps0?.tauAuto!==undefined&&!s.broadcast?.practice)tauSetting(content,()=>$('status').click());
  if(s.me.observing){
    el('p','Watch your avatar without taking control. This never turns on discretionary Auto.');
    btn('Take control',()=>send('takeControl',{},()=>dialog.close()));return;
  }
  if(s.broadcast?.practice){el('p','This is a temporary copy. Nothing you do here changes your account.');return;}
  if (s.me.mode === "Live") {
    el("p", "You control your character. Switch to Auto to let your character act for you.");
    btn("Configure Auto", profile);
  } else {
    el("p", "Your character follows your instructions, even when you close the game.");
    btn("Edit Instructions", profile);
    btn("Go Live", goLive);
  }
};
function profile() {
  show("Auto instructions");
  el(
    "small",
    "Choose goals and check only the actions you allow. Answers in Soul guide how your student acts.",
  );
  const fields = {};
  for (const [k, v] of Object.entries(s.me.soul)) {
    const label = el(
      "label",
      {
        avoid: "Never enter",
        conflict: "If a choice needs approval",
        values: "Values (kind, care, support, service favor helping)",
        reflection: "Reflection for my next review • notes only",
        walk: "Travel and explore",
        chat: "Talk with NPCs",
        help: "Help NPCs",
      }[k] || k.toUpperCase(),
    );
    const choices = s.choices[k],
      field = (fields[k] = el(choices ? "select" : "input", "", label));
    field.id = k;
    if (choices) for (const opt of choices) el("option", opt, field);
    if (typeof v === "boolean") {
      field.type = "checkbox";
      field.checked = v;
    } else {
      field.value = v;
      field.maxLength = 180;
    }
  }
  el(
    "p",
    "Solo blocks conversations and help. Votes and joining clubs always require you. Auto acts every 10 seconds while away.",
  );
  function save(start) {
    const soul = Object.fromEntries(
      Object.entries(fields).map(([k, e]) => [
        k,
        e.type === "checkbox" ? e.checked : e.value,
      ]),
    );
    send("soul", { soul }, () =>
      start
        ? send("mode", { mode: "AI" }, () => dialog.close())
        : dialog.close(),
    );
  }
  btn("Save", () => save(false));
  btn("Save & start Auto", () => save(true)).className = "gold";
}
// Invitation fragments never enter HTTP request paths or referrers.
const invitationMatch=privateGame?null:/^#invite=([a-f0-9]{48})(?:&school=([1-9][0-9]{0,8}))?$/.exec(location.hash);
let referral=invitationMatch?.[1], nominated=Number(invitationMatch?.[2])||null;
function openNomination(){
  if(!nominated)return;
  const id=nominated;nominated=null;schools(id);
}
function dropReferral() {
  if(!referral)return;
  referral=undefined;
  history.replaceState(null,'',location.pathname);
  $('invited').hidden=true;
  $('code-row').hidden=false;
  $('invite').disabled=false;
}
if(nominated)$('school-hint').textContent='A school nomination will open after registration. Voting is free and optional.';
if(referral){
  $('invited').hidden=false;
  $('code-row').hidden=true;
  $('invite').disabled=true;
}
$('manual-code').onclick=()=>{dropReferral();$('invite').focus()};
$('share-game').onclick=()=>{
  show('Share MegaSchool');
  if(!s)return sharePanel();
  requestInvite('share');
};
function requestInvite(op,school=null){
  show('Share MegaSchool');
  const wait=el('p','Getting your invitation…');
  send(op,{},()=>{
    if(!dialog.open || !wait.isConnected)return;
    wait.remove();sharePanel(s.invitation,school);
  });
}
async function sharePanel(invitation,school){
  const link=new URL('/',location.origin);
  if(invitation)link.hash='invite='+invitation.code+(school?'&school='+school:'');
  if(school)el('p','Opens this nomination after registration. Each player decides whether to vote.');
  const url=link.href;
  el('small',invitation?'Invite adults you trust. Anyone with this link can enroll.':'Public link · An adult invitation is still required.');
  if(['localhost','127.0.0.1'].includes(location.hostname))el('p','Local preview: this address only works on this computer.');
  const zoom=btn('',()=>{
    const large=zoom.classList.toggle('large');
    zoom.setAttribute('aria-pressed',String(large));
  });
  zoom.id='share-qr';zoom.setAttribute('aria-label','Enlarge QR code');zoom.setAttribute('aria-pressed','false');
  const field=el('input','');field.id='share-url';field.readOnly=true;field.value=url;field.setAttribute('aria-label','Share link');field.onclick=()=>field.select();
  const feedback=el('div','');feedback.setAttribute('role','status');
  if(navigator.share)btn('Share',async()=>{
    try{await navigator.share({title:'MegaSchool',url})}
    catch(e){if(e.name!=='AbortError')feedback.textContent='Use Copy link instead.'}
  }).className='gold';
  btn('Copy link',async()=>{
    try{await navigator.clipboard.writeText(url);feedback.textContent='Link copied.'}
    catch{field.focus();field.select();feedback.textContent='Select Copy on your device.'}
  });
  if(invitation){
    el('p','Successful invitations: '+invitation.count);
    btn('Replace link',()=>{
      show('Replace invitation?');
      el('p','Previously shared links and QR codes will stop working. Existing players keep access.');
      btn('Cancel',()=>requestInvite('share',school));
      btn('Disable old link',()=>requestInvite('replaceInvite',school));
    });
  }
  try {
    await drawQR(url,zoom);
  }catch{zoom.remove();feedback.textContent='QR unavailable. You can still copy the link.'}
}
async function drawQR(url,zoom){
    const {qrcode}=await import('./qrcode.js');
    const qr=qrcode(0,'M');qr.addData(url);qr.make();
    const n=qr.getModuleCount(),canvas=el('canvas','',zoom);
    canvas.width=canvas.height=(n+8)*8;
    const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='black';
    for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))ctx.fillRect((x+4)*8,(y+4)*8,8,8);
    return canvas;
}
portrait($("face"), 0);
$("look").onclick = () => portrait($("face"), (look = (look + 1) % 4));
$("start").onsubmit = (e) => {
  e.preventDefault();
  send(
    "enroll",
    {
      adult: adult.checked,
      eligibilityVersion: eligibility.version,
      invite: $("invite").value,
      referral,
      name: $("name").value,
      look,
    },
    () => $("start").reset(),
  );
};
function nearby() {
  let p = s.me;
  return [...s.students, ...s.people].filter(
    (q) => q.room === p.room && canSee(p,q.x,q.y) && Math.abs(q.x - p.x) + Math.abs(q.y - p.y) <= 2,
  );
}
function greeting(q) {
  return (q.mode === 'NPC' ? 'Talk to ' : 'Wave to ') + q.name;
}
function board() {
  if ([3,13,16,17].includes(s.me.room)) return clubs();
  if (s.me.room===19) return market();
  if (s.me.room===20) return coop();
  if(s.broadcast)return broadcast.schedule();
  show('Bell schedule');
  s.periods.forEach((p, i) => el('article', `${8 + i}:00 · ${p}`));
}
function actions() {
  if (s.me.mode !== 'Live'||s.broadcast?.open===false) return [];
  const {room,x,y} = s.me;
  const list = nearby().map(q => [greeting(q), () => talk(q)]);
  if(atLocker())list.push(['Open locker #'+s.me.locker.number,openLocker]);
  const door = entrance(s.doors,x,y)-1;
  if (!room && door !== -1)
    list.push(['Enter ' + s.rooms[door+1], () => { recenter();target = {room,x,y,exit:'ArrowUp'}; }]);
  if (room && x === 8 && y >= 8)
    list.push(['Exit to hall', () => { recenter();target = {room,x:8,y:9,exit:'ArrowDown'}; }]);
  if (room && y === 3 && Math.abs(x-8) <= 2)
    list.push([[3,13,16,17].includes(room) ? 'View clubs' : room===19?'Student market':room===20 ? 'General Co-op' : 'Bell schedule', board]);
  return list;
}
function interact() {
  stop();
  const options=actions();
  if (!options.length) return;
  if (options.length===1) return options[0][1]();
  show('Nearby');
  for(const [label,invoke] of options) btn(label,()=>{dialog.close();invoke()});
}
function render() {
  const p = s.me;
  accountView(p.account);
  const label=$('campus-label');
  label.hidden=!s.campus&&!privateGame&&!s.ps0?.active;
  if(s.ps0?.active){
    document.title=label.textContent=p.graduated?'P.S. 0 · Graduated':p.grade>=9?'P.S. 0 High School':'P.S. 0 Middle School';
    $('share-game').hidden=true;
    label.onclick=mySchools;
  }
  if(privateGame){
    document.title=label.textContent=s.privateSchool;
    label.onclick=()=>location.assign('./');
  }
  if(s.campus){
    label.textContent=`${s.campus.id} · ${s.campus.year} · Unofficial`;
    label.onclick=campus.yearbook;
    document.title=`${s.campus.id} · MegaSchool · Unofficial`;
    document.body.dataset.era=s.campus.era;
    $('bag').textContent=s.campus.device;
  }
  updatePartner();
  syncFamily();
  if($('schoolTime')){
    $('schoolTime').textContent=s.time;
    $('schoolPeriod').textContent=`Day ${s.day} · ${s.period}`;
  }
  if (gesture && (p.room!==gesture.room || gesture.steer&&p.mode!=='Live')) stop();
  const options=actions();
  $('talk').hidden = !options.length;
  $('talk').textContent = options.length>1 ? `Nearby (${options.length})` : options[0]?.[0] ?? '';
  if(!s.broadcast)$("clock").textContent = `Day ${s.day} · ${s.time} · ${s.period}`;
  $("username").textContent = p.name;
  $("grade").textContent = s.ps0?.graduated?'Grad':gradeLabel(p.grade);
  $("status").textContent = modeLabel(p.mode);

  $("location").textContent = "◆ " + (p.room ? s.rooms[p.room] : hallName(p))+(s.ps0?.active?` · Wing ${p.wing||1}`:'');
  $("hint").textContent =
    p.mode === "AI"
      ? "Auto · " + (p.log.length ? activityText(p.log[0]) : "Watching")
      : p.room ? 'Tap board · Exit ↓ HALL' : 'Drag to look · Tap to walk · Hold your avatar, then drag to steer';
  broadcast.receive();
  layoutGame(p);
  if(s.ps0?.progress<1)nextPoll=0;
  psClock.update(s);
  if($('districtInbox')&&$('districtInbox').dataset.revision!==String(s.ps0?.revision))$('districtInbox').remove();
  if(dialog.open&&$('tauCheck')){
    if($('tauCheck').dataset.state!==verificationKey())tauPhone();
    else for(const item of $('tauCheck').querySelectorAll('[data-code]')){
      const v=s.me.verification,qr=[v?.shown,...v?.requests??[]].find(q=>q?.code===item.dataset.code);
      if(qr)item.textContent=timeLeft(qr);
    }
  }
  if($('supper'))renderSupper($('supper'));
}
// Move the original controls, retaining their handlers and the after-hours TV layout.
function layoutGame(p){
  // The offline, tick-only legacy test world has no broadcast clock.
  const active=!!s.broadcast?.open,play=$('play'),where=$('where'),strip=$('studentStrip');
  const campus=$('campus-label'),location=$('location'),face=$('studentFace');
  play.classList.toggle('playing',active);
  where.hidden=face.hidden=!active;
  if(active){
    if(location.parentNode!==where)where.append(campus,location);
    $('homeSchool').hidden=!campus.hidden;
    if(face.dataset.look!==String(p.look)){portrait(face,p.look);face.dataset.look=p.look}
  }else if(location.parentNode===where){
    play.prepend(campus);strip.prepend(location);
  }
}
function endConversation() {
  if (!conversation) return;
  conversation.window.box.remove();
  conversation = null;
  $("answers").replaceChildren();
  $("answers").hidden = true;
}
function converse(q, saved = false) {
  endConversation();
  stop();
  const done = s.me.helped[q.id] === s.day;
  try { voice ??= new AudioContext(); } catch { /* text only */ }
  const window = speech($("world"), q.name + " • NPC", done ? q.thanks : q.line, voice);
  const turn = conversation = {id:q.id, window, start:performance.now(), partner:q};
  const answers = $("answers");
  answers.hidden = false;
  if (saved) el("small", "Saved in your private notebook.", answers);
  if(!saved&&s.report?.heard)el('small',`${q.name} says: “${s.report.heard.replace(/\.$/,'')}.”`,answers);
  if(!saved&&(s.report?.game||s.report?.reply)){
    if(s.report.reply)el('small',`${q.name} asks: “Play rock, paper, scissors?”`,answers);
    const options=s.report.reply?[['Play a round','yes'],['No thanks','no']]:[['Ask to play rock, paper, scissors',true]];
    const buttons=options.map(([label,game])=>btn(label,()=>{
      buttons.forEach(button=>button.disabled=true);
      send('talk',{id:q.id,game},()=>{
        if(conversation===turn){buttons.forEach(button=>button.remove());el('small',s.report.result,answers)}
      });
    },answers));
  }
  if(!saved&&s.report?.tauShare){
    const revision=s.ps0.revision;
    const invite=btn('Share Tau invitation',()=>{
      if(s.ps0?.revision!==revision)return;
      invite.disabled=true;
      send('psTau',{action:'share',id:q.id},()=>{
        if(conversation===turn){invite.remove();el('small',s.report?.tauDelivered===true?'Tau invitation shared.':'Delivery not confirmed.',answers)}
      });
    },answers);
  }
  if(!saved&&s.report?.offer){
    const {claim,step}=s.report.offer;
    const share=btn('Share: '+claim,()=>{
      share.disabled=true;
      send('talk',{id:q.id,share:step},()=>{
        if(conversation===turn){share.remove();el('small','Report shared.',answers)}
      });
    },answers);
  }
  if (!done && q.task) {
    const help = btn("Help " + q.name, () => {
      help.disabled = true;
      send("help", {id:q.id}, () => {
        if (conversation === turn) converse(q, true);
      }).finally(() => { help.disabled = false; });
    }, answers);
    help.className = "gold";
  }
  btn("Goodbye", () => { endConversation(); $("talk").focus(); }, answers);
  for (const b of answers.querySelectorAll("button")) b.disabled = true;
  window.box.tabIndex = 0;
  window.box.onclick = () => revealTurn(Infinity);
  updatePartner();
  window.box.focus({preventScroll:true});
  answers.scrollIntoView({block:"nearest"});
}
function revealTurn(now) {
  const turn = conversation;
  if (!turn || turn.ready) return;
  if (turn.window.reveal(Math.max(0,now-turn.start)/1000, now === Infinity)) {
    turn.ready = true;
    turn.window.box.classList.add("ready");
    for (const b of $("answers").querySelectorAll("button")) b.disabled = false;
  }
}
function updatePartner() {
  if (!conversation) return;
  const q = nearby().find(person => person.id === conversation.id);
  if(!q && conversation.partner.commuter!==undefined && s.broadcast?.schedule[s.broadcast.index]?.type==='pass' && performance.now()-conversation.start<9000)return;
  if (!q || s.me.mode !== "Live") return endConversation();
  conversation.partner = q;
  const map = $("map"), scale = map.clientWidth/map.width*view.zoom;
  const overlap = q.x === s.me.x && q.y === s.me.y;
  const x = q.x*24 - view.left + (overlap ? 2 : 12), y = Math.min(q.y,s.me.y)*24 - view.top - 4;
  const {box} = conversation.window;
  const top = y*scale - box.offsetHeight - 13;
  const bottom = (Math.max(q.y,s.me.y)*24+23-view.top)*scale + 13;
  const coversFace = s.students.concat(s.people).some(other =>
    other.room === q.room && other.id !== q.id && other.y < Math.min(s.me.y,q.y) &&
    (other.y*24+12-view.top)*scale > top && Math.abs(other.x-q.x)*24*scale < box.offsetWidth/2+8*scale);
  const below = top < 0 || (coversFace && bottom+box.offsetHeight < map.clientHeight);
  box.classList.toggle("below", below);
  conversation.window.place(map.clientLeft+x*scale, map.clientTop+y*scale);
  if (below) box.style.top = `${map.clientTop+bottom}px`;
}
new ResizeObserver(updatePartner).observe($("map"));
function talk(q) {
  stop();
  if (q.mode !== 'NPC') return send('wave', {id:q.id});
  send('talk', {id:q.id}, () => {
    if (!dialog.open && s.me.mode === 'Live') converse(q);
  });
}
$('talk').onclick = interact;
const unlockedStories = [{
  title: "Commonwealth — Prologue",
  description: "One week before your first day at Eville Middle School.",
  play: pilot,
}];
function reflectionHeading(title,app=false,role=null) {
  if(app)handset(title,"app");else show(title);
  const face = document.createElement('canvas');
  face.width = face.height = 128;
  face.setAttribute('aria-hidden','true');
  const heading = $('dialogTitle');
  heading.className = 'reflection-heading';
  heading.prepend(face);
  portrait(face, role ? (s.me.look+(role==="Mom"?1:2))%4 : s.me.look);
  heading.tabIndex = -1;
  heading.focus();
}
function showSoul() {
  reflectionHeading(`${s.me.name}’s Soul`,true);
  phoneOpen=true;
  const portraits=[];
  for (const parent of [null,'Mom','Dad']) {
    const name=parent||s.me.name;
    const q=parent?s.me.family[parent]:s.me.reflection;
    if(q.summary){ portraits.push({name,q,parent});continue; }
    const tile=btn('',()=>askQuestion(true,parent));
    tile.id=parent?'soul-'+parent:'another-question';
    tile.className='discovery-tile soul-tile';
    el('b',name,tile);
    if(!parent && s.campus)el('small','Who I was',tile);
    el('span',q.prompt,tile).className='prompt';
    el('small',`${q.answered} of ${q.total} questions answered`,tile);
  }
  for(const {name,q,parent} of portraits){
    el('h3',`How ${name} Shows Up to Others`);
    const story=el('div','');story.className='reflection-story';
    for(const paragraph of q.summary)el('p',paragraph,story);
    if(!parent && s.me.comparison)btn('My reflections',()=>{
      handset('My reflections','app');
      el('p','How you remember yourself and how you want to respond. Neither is a score.');
      for(const pair of s.me.comparison){
        const row=el('article','');el('b',pair.prompt,row);
        el('p','Who I was · '+pair.past,row);el('small','Who I aspire to be · '+pair.aspiration,row);
      }
    });
  }
}
function registrationHelp(){
  if(!s.me.family)return;
  for(const parent of ['Mom','Dad']){
    const q=s.me.family[parent];
    if(q.reply)el('p',`${parent}: “${oldMoney(q.reply)}”`).className='family-reply';
    else if(s.me.mode==='Live' && s.me.account?.balance<0)btn(`Ask ${parent} about registration`,()=>{
      handset('Ask '+parent+'?','finance');
      el('p',`Share your outstanding registration balance with ${parent} and ask for help? You can ask each parent once. Only ${parent} will hear this request.`);
      btn('Not now',()=>coop());
      btn(`Tell ${parent} and ask`,event=>{
        const button=event.currentTarget;
        button.disabled=true;
        send('askFee',{parent},()=>{if(button.isConnected && dialog.open)coop()}).finally(()=>button.disabled=false);
      }).className='gold';
    });
  }
}
function askQuestion(fromSoul,parent=null) {
  const q = parent?s.me.family[parent]:s.me.reflection;
  if (q.summary) return showSoul();
  $('close').hidden = !fromSoul;
  const title = parent ? `What would ${parent} have done?` : s.campus ? 'What would you have done?' : `What would ${s.me.name} do?`;
  reflectionHeading(fromSoul ? title : 'Question of the Day',false,parent);
  if (!fromSoul) el('h3',title);

  el('p',q.prompt).className = 'situation';
  const group = el('div','');
  group.className = 'responses';
  q.options.forEach((text,choice) => btn(text, () => submit(choice), group));
  const later = btn('Later', () => submit());
  later.className = 'postpone';
  if (!fromSoul) el('small','One question a day. Answer more anytime in Soul.').className = 'daily-note';
  dialog.oncancel = event => { event.preventDefault(); later.click(); };
  function submit(choice) {
    const buttons = content.querySelectorAll('button');
    for (const b of buttons) b.disabled = true;
    if (parent && choice===undefined) {
      dialog.oncancel=null;
      $('close').hidden=false;
      return showSoul();
    }
    const op = parent?'parentAnswer':choice === undefined ? 'later' : 'answer';
    send(op, {id:q.id,choice,parent}, () => {
      if (!group.isConnected) return;
      dialog.oncancel = null;
      $('close').hidden = false;
      if (fromSoul) showSoul();
      else closeDialog();
    }).then(() => {
      if (!group.isConnected) return;
      for (const b of buttons) b.disabled = false;
      $('close').hidden = false;
      dialog.oncancel = null;
    });
  }
}
function journal() {
  handset(s.me.mode === "AI" ? "While away" : "Notebook","app");
  el("h3", "Story");
  if(s.campus)btn("Yearbook",campus.yearbook);
  for (const story of (s.campus?[]:unlockedStories)) {
    const entry = el("article", "");
    el("b", story.title, entry);
    el("p", story.description, entry);
    btn("Watch again", () => {
      $("close").hidden = true;
      show("Commonwealth");
      dialog.classList.add("replay");
      stopPilot = story.play(dialog, content, () => {
        stopPilot = null;
        dialog.classList.remove("replay");
        $("close").hidden = false;
        journal();
        $("close").focus();
      });
    }, entry);
  }
  el("small", `${s.me.soul.goal} · ${s.me.progress} Auto goal actions`);
  if (s.me.pending) {
    el("p", "Decision: join STEAM Punks? Visit Clubs to approve.");
    btn("Decline", () => send("dismiss", {}, journal));
  }
  el(
    "p",
    "Encounters: " +
      Object.entries(s.me.friends)
        .map(([k, v]) => k + " × " + v)
        .join(", "),
  );
  el("h3", "Activity");
  for (const e of s.me.log.slice(0, 10))
    el("article", `Day ${e.day} ${e.time} · ${modeLabel(e.actor)} — ${activityText(e)} (${e.why})`);
  if (s.me.ledger.length) el("h3", "Private contributions");
  for (const e of s.me.ledger)
    el(
      "article",
      `Day ${e.day} · ${modeLabel(e.actor)} · Verified in game: ${e.verified} with ${e.with}. Feedback: “${e.feedback}”`,
    );
  if (s.me.log.length > 10) {
    el("h3", "Earlier activity");
    for (const e of s.me.log.slice(10))
      el(
        "article",
        `Day ${e.day} ${e.time} · ${modeLabel(e.actor)} — ${activityText(e)} (${e.why})`,
      );
  }
}
$('bag').textContent='Phone';
$('bag').onclick=phone;
const keys = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};
function step(k) {
  if (!s || s.broadcast?.open===false || dialog.open || s.me.mode !== "Live" || !Object.hasOwn(keys, k))
    return;
  const [dx, dy] = keys[k];
  last = performance.now();
  send("move", { dx, dy });
}
window.onkeydown = (e) => {
  if (conversation) {
    if (e.key === "Escape") endConversation();
    if (["Enter", " ", "e"].includes(e.key) && e.target === conversation?.window.box) {
      e.preventDefault();
      if (!conversation.ready) revealTurn(Infinity);
      else $("answers").querySelector("button:not(:disabled)")?.focus();
    }
    return;
  }
  if (!s || s.broadcast?.open===false || dialog.open || e.repeat || s.me.mode !== "Live") return;
  const k =
    { w: "ArrowUp", a: "ArrowLeft", s: "ArrowDown", d: "ArrowRight" }[e.key] ||
    e.key;
  if (Object.hasOwn(keys, k)) {
    e.preventDefault();
    stop();
    held = k;
    step(k);
  } else if (e.key === "e") interact();
};
let routeRow=3, exploredRoute=null;
let journey = null, gesture = null;
function stop() {
  cancelAvatarTap();
  journey = null;
  exploredRoute=null;
  cancelView();
  clearTimeout(gesture?.timer);
  gesture = null;
  held = "";
  target = null;
}
window.onkeyup = () => { if (!gesture) held = ''; };
window.onblur = stop;
document.addEventListener("visibilitychange", stop);

// Search the current room only. Door transitions need one final outward step.
function direction(p, goal) {
  const min = p.room ? 0 : s.hall.min, max = p.room ? 16 : s.hall.max;
  const width = max-min+1;
  const open = [{ x: p.x, y: p.y }], seen = new Set([p.y * width + p.x]);
  for (const tile of open) {
    if (tile.x === goal.x && tile.y === goal.y) return tile.first;
    for (const [key, [dx, dy]] of Object.entries(keys)) {
      const x = tile.x + dx, y = tile.y + dy, id = y * width + x;
      if (seen.has(id) || (p.room ? x<min || x>max || y<3 || y>9 : !floor(x,y))) continue;
      if (p.room && (y === 5 || y === 8) &&
          ((x >= 2 && x <= 5) || (x >= 11 && x <= 14))) continue;
      if(!p.room && exploredRoute && !exploredRoute.has(`${x},${y}`))continue;
      seen.add(id);
      open.push({ x, y, first: tile.first || key });
    }
  }
}
function walk() {
  const p = s.me;
  if (dialog.open || p.mode !== "Live") return stop();
  if (target.room !== p.room) return journey===null ? stop() : nextLeg();
  if (target.person !== undefined) {
    const q = [...s.students, ...s.people].find(q => q.id === target.person);
    if (!q || q.room !== p.room || !canSee(p,q.x,q.y)) return stop();
    if (Math.abs(q.x-p.x) + Math.abs(q.y-p.y) <= 2) return talk(q);
    target.x = q.x;
    target.y = q.y;
  }
  if (p.x === target.x && p.y === target.y) {
    if (target.exit) step(target.exit);
    else stop();
    return;
  }
  const next = direction(p, target);
  if (next) step(next);
  else stop();
}
// Count foreground time on the live map, including pauses to look around.
// Never charge a suspended tab's entire frame gap to exploration.
let explored = 0, lastMapFrame;
function mapVisible() {
  return s?.me.mode === 'Live' && s.broadcast?.open!==false && !document.hidden && !dialog.open && !conversation && !$('play').hidden;
}
// The camera and the student's eyes are independent while looking around.
const view={zoom:1,tracking:true,left:0,top:0};
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
function follow(p){
  const v=view, changed=v.room!==p.room;
  if(changed){v.room=p.room;v.tracking=true;v.zoom=1;cancelAvatarTap()}
  const approach=(old,n)=>changed||Math.abs(n-old)>55||Math.abs(n-old)<.5?n:old+.24*(n-old);
  v.eyeX=p.room?204:approach(v.eyeX,p.x*24+12);
  v.eyeY=p.room?120:approach(v.eyeY,p.y*24+12);
  if(v.tracking){
    v.x=p.room&&v.zoom>1?p.x*24+12:v.eyeX;
    v.y=p.room&&v.zoom>1?p.y*24+12:v.eyeY;
  }
  const flexible=$('play').classList.contains('playing');
  v.height=flexible&&surface.clientWidth?Math.round(408*surface.clientHeight/surface.clientWidth):(p.room?240:312);
  v.left=v.x-204/v.zoom;v.top=v.y-v.height/2/v.zoom;
  $('recenter').hidden=v.tracking||!!conversation;
  if(surface.dataset.zoom!==v.zoom.toFixed(2))surface.dataset.zoom=v.zoom.toFixed(2);
  if(conversation)updatePartner();
}
function recenter(){cancelAvatarTap();view.tracking=true;follow(s.me)}
function magnify(value){cancelAvatarTap();view.zoom=clamp(value,.65,5);follow(s.me)}
function frame(t) {
  if (s?.me.reflection?.firstPrompt && mapVisible()) {
    if (lastMapFrame !== undefined) explored += Math.min(250, t - lastMapFrame);
    lastMapFrame = t;
  } else lastMapFrame = undefined;
  if (s) {
    broadcast.frame(t);
    if (held && !busy && t - last > 150) step(held);
    if (target && !busy && t - last > 115) walk();
    revealTurn(t);
    follow(s.me);
    if(!dialog.open&&!$('play').hidden&&s.broadcast?.open!==false)view.lockerHits=paint($("map"), s, t, target, conversation?.partner, view);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
send();
let nextPoll=0;
setInterval(()=>{
  if(!s||document.hidden||busy||held||target||performance.now()<nextPoll)return;
  nextPoll=performance.now()+(s.ps0?.progress<1?100:s.broadcast?.walking?300:1500);send();
},150);
document.addEventListener('visibilitychange',()=>{if(s&&!document.hidden&&!busy)send()});
if (!privateGame && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
const money = (cents) => fed(cents / 100);
// Touch retains native momentum. Capture a mouse only after a deliberate
// drag so short clicks still activate the original button, not its parent.
let phoneDrag=null;
content.addEventListener('pointerdown',e=>{
  if(!dialog.dataset.handset || e.pointerType!=='mouse' || e.button!==0 ||
     e.target.closest('input,textarea,select,[contenteditable],#atlas'))return;
  const chat=e.target.closest('.family-chat');
  const pane=chat && chat.scrollHeight>chat.clientHeight ? chat : content;
  if(pane.scrollHeight<=pane.clientHeight)return;
  phoneDrag={id:e.pointerId,y:e.clientY,top:pane.scrollTop,pane,active:false};
});
window.addEventListener('pointermove',e=>{
  const d=phoneDrag;
  if(!d || d.id!==e.pointerId)return;
  if(!e.buttons || !dialog.open || !dialog.dataset.handset)return endPhoneDrag();
  const dy=d.y-e.clientY;
  if(!d.active){
    if(Math.abs(dy)<6)return;
    d.active=true;
    content.setPointerCapture(d.id);
    content.classList.add('dragging');
    window.getSelection()?.removeAllRanges();
  }
  d.pane.scrollTop=d.top+dy;
});
function endPhoneDrag(e){
  if(!phoneDrag || (e?.pointerId!=null && e.pointerId!==phoneDrag.id))return;
  phoneDrag=null;
  content.classList.remove('dragging');
}
for(const event of ['pointerup','pointercancel','blur'])window.addEventListener(event,endPhoneDrag);
content.addEventListener('lostpointercapture',endPhoneDrag);
dialog.addEventListener('close',endPhoneDrag);
content.addEventListener('dragstart',e=>{if(phoneDrag)e.preventDefault()});

// The handset uses school time and game state, never device data.
function handset(title,screen){
  show(title);
  dialog.dataset.handset=screen;
  const top=document.createElement('div');top.className='phoneTop';
  if(screen==='launcher') el('span',privateGame?'PRIVATE':s.ps0?.active?'P.S. 0':s.campus?.school||'EVILLE',top);
  else btn('All apps',phone,top);
  el('span','',top).className='speaker';
  dialog.prepend(top);
}
function wallpaper(){
  const sky=el('canvas','');sky.className='wallpaper';sky.width=144;sky.height=248;
  const ctx=sky.getContext('2d');
  function box(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
  const sunset=ctx.createLinearGradient(0,0,0,220);
  ['#272164','#6952ad','#df7299','#ffa978','#32275e'].forEach((c,i)=>sunset.addColorStop(i/4,c));
  box(0,0,144,248,sunset);
  for(let i=0;i<60;i++) box((i*43)%144,(i*i*7)%115,1,1,'#fff6bc88');
  for(let y=-23;y<=23;y++){
    const x=Math.round(Math.sqrt(529-y*y));
    if(y<3 || y%4)box(107-x,144+y,x*2,1,'#ffdf94');
  }
  for(let i=0;i<15;i++)box((i*53)%144,112+(i*31)%48,5+i*2,1,'#ffd8bb75');
  for(let layer=0;layer<3;layer++)for(let x=-3;x<144;x+=11+layer*4){
    const h=(x*x+layer*7)%25+18, y=188+layer*21-h;
    const tint=['#854575','#482e68','#201d49'][layer];
    box(x,y,11+layer*4,100,tint);box(x+2,y-3,6,4,tint);
    for(let j=3;j<h;j+=5)for(let k=2;k<10;k+=4) if((x+j*k)%3)box(x+k,y+j,2,2,'#ffba7877');
  }
}
function hallName(p){
  if(p.y<=9)return wingName(p.x);
  if(p.y>=22)return 'South Hall';
  if(p.y>=13&&p.y<=17&&p.x>=-12&&p.x<=28)return 'Cross Hall';
  return ['West Hall','Library Hall','Center Hall','Studio Hall','East Hall'][spines.findIndex(col=>Math.abs(col-p.x)<=2)];
}
function wingName(x) {
  const {min,wings}=s.hall;
  return wings[Math.min(wings.length-1, Math.floor((x-min)/16))];
}
function atLocker() {
  const {room,x,y,locker}=s.me;
  return !(s.me.wing>1) && !room && x===locker.x && y===3;
}
// Each leg uses the same movement and collisions as a manual tap.
function navigateTo(destination,row=3,known=null) {
  if (s.me.mode!=='Live') return;
  dialog.close();
  stop();
  recenter();
  journey=destination;routeRow=row;
  // A locker is always available. Legacy saves may have a known door but no trail.
  if(typeof destination==='object')exploredRoute=known;
  else if(known && destination!=='locker' && known.has(`${s.doors[destination-1]},${row}`))exploredRoute=known;
  nextLeg();
}
function nextLeg() {
  const p=s.me;
  if (p.mode!=='Live' || dialog.open || journey===null) return stop();
  if (journey===p.room || (journey==='locker' && atLocker())) {
    stop();
    return;
  }
  if (p.room) target={room:p.room,x:8,y:9,exit:'ArrowDown'};
  else if (typeof journey==='object') target={room:0,x:journey.x,y:journey.y};
  else if (journey==='locker') target={room:0,x:p.locker.x,y:3};
  else target={room:0,x:s.doors[journey-1],y:routeRow,exit:'ArrowUp'};
}
function lockerRoute() {
  if (s.me.mode!=='Live') return el('small','Go Live to walk to your locker.');
  if (atLocker()) btn('Open locker #'+s.me.locker.number,openLocker).className='gold';
  else btn('Walk to my locker',()=>navigateTo('locker')).className='gold';
}
function directory(full=false){
  if(full===true){
    show('Map');dialog.dataset.handset='fullMap';
    btn('Return to game',()=>dialog.close()).className='mapReturn';
  }else handset('Maps','app');
  const note=el('small',''), canvas=el('canvas','');canvas.id='atlas';
  canvas.setAttribute('aria-label','Explored halls and destinations');
  const tools=el('div','');tools.className='mapTools';
  const hint=el('small','');
  const row=el('div','');row.className='mapActions';
  const locker=btn('Walk to my locker',()=>depart(data.places.find(p=>p.room==='locker')),row);
  const go=btn('Go here',()=>depart(selected),row);go.className='gold';
  let zoom=15,center=null,pins=[],selected=null,data,source;
  function depart(place){
    if(!place||s.me.mode!=='Live')return;
    if(place.room==='locker'&&atLocker())return openLocker();
    navigateTo(place.room??place,place.y,data.seen);
  }
  function tool(text,title,fn){btn(text,fn,tools).setAttribute('aria-label',title)}
  const adjust=f=>zoom=clamp(zoom*f,2,108);
  tool('−','Zoom out',()=>adjust(0.75));tool('+','Zoom in',()=>adjust(4/3));
  tool('Find me','Find me',()=>{selected=null;center=null;zoom=15});
  tool('Overview','Overview',()=>{selected=null;center={x:8,y:14};zoom=(canvas.clientWidth-18)/81});
  const here=()=>s.me.room?outside(s.me,s.doors):s.me;
  gestures(canvas,{
    ready:()=>dialog.open,zoom:()=>zoom,scale:value=>zoom=clamp(value,2,108),
    begin(g){const {x,y}=center||here();g.a=x;g.b=y},
    pan(g,dx,dy){center={x:clamp(g.a-dx/zoom,-32,48),y:clamp(g.b-dy/zoom,0,28)}},
    tap(e){
      const origin=center||here();
      const x=Math.round(origin.x+(e.offsetX-canvas.width/2)/zoom);
      const y=Math.round(origin.y+(e.offsetY-canvas.height/2)/zoom);
      selected=pins.find(pin=>Math.abs(e.offsetX-pin.u)<=pin.width && Math.abs(e.offsetY-pin.v)<=pin.height)?.place;
      if(!selected && data.seen.has(`${x},${y}`)&&floor(x,y))selected={x,y};
      if(selected)center={x:selected.x,y:selected.y};
    }
  });
  function refresh(t){
    if(!dialog.open||!canvas.isConnected)return;
    const p=s.me,live=p.mode==='Live';
    if(source!==s){
      source=s;data=discoveries(s);
      note.textContent='You are here · '+(p.room?s.rooms[p.room]:hallName(p));
      if(p.wing>1)data.places=data.places.filter(v=>v.room!=='locker');
      locker.disabled=!live||p.wing>1;
      locker.textContent=p.wing>1?'Locker in Wing 1':atLocker()?'Open my locker':'Walk to my locker';
    }
    go.hidden=!selected||!live;
    go.disabled=selected?.room===p.room;
    hint.textContent=!live?'Go Live to choose a route.':selected?
      (selected.name||'Hallway · '+hallName(selected)):'Tap a pin or explored floor to choose a destination.';
    pins=drawAtlas(canvas,data,center||here(),here(),zoom,t,selected,p.look,s);
    requestAnimationFrame(refresh);
  }
  refresh(performance.now());
}
function backpack(){
  handset('Backpack','app');
  const box=s.me.locker;
  const items=Object.keys(box.items).filter(item=>box.items[item]==='bag');
  for(const item of items)el('article',item);
  if(!items.length)el('p','Nothing in your bag yet.');
  el('h3',`Locker #${box.number} · ${wingName(box.x)}`);
  el('small',box.read?'Visit to move items or decorate.':'A folded note is waiting for you.');
  if(s.ps0?.active){
    btn('Campus wings',()=>{
      handset('Cross Hall lift','app');
      el('p','Your locker and scheduled classes are in Wing 1. Return to the center of Cross Hall to change wings.');
      const p=s.me;
      if(p.room||p.x!==8||p.y!==15){
        btn('Walk to lift',()=>{dialog.close();navigateTo({x:8,y:15})});return;
      }
      for(let wing=1;wing<=s.ps0.wings;wing++)btn('Wing '+wing,()=>send('wing',{wing},()=>dialog.close()));
    });
    if(s.me.wing>1)return;
  }
  el('div','');lockerRoute();
}
function openLocker(){
  if(!atLocker() || s.me.mode!=='Live')return;
  const box=s.me.locker;
  show('Locker #'+box.number);
  function change(args,done=openLocker){
    const title=$('dialogTitle');
    send('locker',args,()=>{if(dialog.open && title.isConnected)done()});
  }
  const inside=el('div','');inside.className='lockerInterior '+box.theme;
  for(const [item,place] of Object.entries(box.items))if(place==='door'){
    if(item==='Class photo'){
      const photo=el('div','',inside);photo.className='polaroid';
      for(const look of [2,s.me.look,1]){
        const face=el('canvas','',photo);face.width=face.height=128;portrait(face,look);
      }
      el('div',`${s.campus?.school||s.privateSchool||(s.ps0?.active?'P.S. 0':'Eville')} · ${s.ps0?.graduated?'Graduated':'Grade '+s.me.grade}`,photo);
    }else el('span',item==='Star sticker'?'★':'◀ '+(s.privateSchool||s.campus?.school||(s.ps0?.active?'P.S. 0':'EVILLE')),inside);
  }
  for(const theme of ['Blue','Mint','Coral','Plum']){
    const choice=btn(theme,()=>change({theme}));choice.disabled=theme===box.theme;
  }
  btn('Read notes',()=>change({read:true},()=>{
    show('Locker notes');btn('Back to locker',openLocker);
    for(const text of s.me.locker.notes)el('article',text).className='lockerNote';
  })).className=box.read?'':'gold';
  if(!box.read)el('small','New mail!');
  for(const [place,title] of [['bag','Backpack'],['shelf','Shelf'],['door','On the door']]){
    el('h3',title);
    const items=Object.keys(box.items).filter(item=>box.items[item]===place);
    if(!items.length)el('small','Empty');
    for(const item of items){
      const row=el('div','');
      function move(label,to){btn(label+' '+item,()=>change({item,from:place,to}),row)}
      if(place==='bag')move('Store','shelf');else move('Take','bag');
      if(place!=='door' && ['Class photo','Star sticker','Eville pennant','School pennant'].includes(item))move('Display','door');
    }
  }
}
function familyNotice(line) {
  return !!(line && (line.ring || line.call || Object.keys(line.unread).length));
}
function familyBadge(parent,name){
  const badge=el('span',name==='Family'?'M+D':name[0],parent);
  badge.className='familyBadge '+name;badge.setAttribute('aria-hidden','true');
}
function callBanner(parent,ring){
  const row=el('div','',parent);row.className='ring-panel';
  familyBadge(row,ring.thread);
  el('span',`${ring.thread} calling…`,row);
  for(const answer of [true,false])btn(answer?'Answer':'Decline',()=>{
    stop();
    send('familyPick',{id:ring.id,answer},()=>{
      if(!dialog.open || $('family-view'))familyThread(ring.thread);
    });
  },row);
}
function syncFamily(){
  const line=s.me.phone, live=s.me.mode==='Live';
  $('bag').classList.toggle('family-alert',familyNotice(line));
  const banner=$('incoming');
  const ring=live && (s.campus?.era!=='paper'||s.me.room===3) && line?.ring;
  banner.hidden=!ring;
  if (banner.dataset.call!==String(ring?.id)){
    banner.replaceChildren();banner.dataset.call=String(ring?.id);
    if(ring)callBanner(banner,ring);
  }
  if(!dialog.open || !line)return;
  const icon=$('family-app');
  if(icon)icon.classList.toggle('badge',familyNotice(line));
  const view=$('family-view');
  if(!view || view.dataset.version===lineVersion(line))return;
  const thread=view.dataset.thread;
  // Polling may bring a ring while the student is typing. Never move a
  // draft between threads, or turn an unsent call response into a text.
  const draft=view.querySelector('textarea');
  const focused=draft&&document.activeElement===draft;
  if(thread)familyThread(thread);else familyInbox();
  const fresh=$('family-view')?.querySelector('textarea');
  if(draft&&fresh&&draft.dataset.channel===fresh.dataset.channel){
    fresh.value=draft.value;fresh.oninput();
    if(focused){fresh.focus();fresh.setSelectionRange(draft.selectionStart,draft.selectionEnd)}
  }
}
function lineVersion(line){
  return [line.ring?.id,line.call?.id,line.events.at(-1)?.id,s.me.mode].join(':');
}
function familyScreen(title,thread=''){
  handset(title,'app');
  dialog.dataset.handset='family';
  const view=el('div','');view.id='family-view';view.dataset.thread=thread;
  view.dataset.version=lineVersion(s.me.phone);
  return view;
}
function familyInbox(){
  const line=s.me.phone, view=familyScreen('Family');
  const paper=s.campus?.era==='paper';
  el('small',paper?'Office landline · Send letters at your locker':s.campus?.era==='flip'?'SMS · Family calls · Buddy list':'In-game calls and messages · Only your household',view);
  if(s.me.mode!=='Live')el('p','Go Live to answer calls or send a message.',view);
  else if(line.ring && (!paper||s.me.room===3))callBanner(view,line.ring);
  if(line.call)btn(`Return to call · ${line.call.thread}`,()=>familyThread(line.call.thread),view).className='gold';
  for(const thread of (paper?['Mom','Dad']:['Mom','Dad','Family'])){
    const row=el('article','',view);
    const last=line.events.findLast(e=>e.thread===thread);
    const name=thread==='Family'?'Family chat':thread;
    const item=btn('',()=>familyThread(thread),row);item.className='familyContact';
    item.setAttribute('aria-label',name);familyBadge(item,thread);
    const text=el('span','',item);el('b',name,text);
    if(line.unread[thread])el('small',' ● New',text);
    el('span',last?`${last.sender}: ${last.text}`:'Start a conversation',text).className='preview';
  }
  el('small',paper?'Missed calls leave a written message at the office.':'Calls use dialogue, not your microphone. A missed call leaves a voicemail transcript.',view);
}
function familyThread(thread){
  const line=s.me.phone, live=s.me.mode==='Live', call=line.call?.thread===thread?line.call:null;
  const view=familyScreen(thread==='Family'?'Family chat':thread,thread);
  const header=el('div','',view);header.className='familyNav';
  btn('All conversations',familyInbox,header).setAttribute('aria-label','All conversations');
  el('small',thread==='Family'?'Mom, Dad and you':`Only you and ${thread}`,view);
  const paper=s.campus?.era==='paper';
  if(live && line.ring && (!paper||s.me.room===3))callBanner(view,line.ring);
  function act(op,args={}){
    if(view.dataset.busy)return;
    view.dataset.busy='yes';
    send(op,{thread,...args}).finally(()=>delete view.dataset.busy);
  }
  if(call){
    const stage=el('div','',view);stage.className='call-stage';familyBadge(stage,thread);
    el('b',`On a call with ${thread}`,stage);
    el('small',paper?'Office landline':'In-game call · No mic',stage);
    if(live)btn('Hang up',()=>act('familyEnd',{id:call.id}),stage);

  }else if(live && (!paper||s.me.room===3) && !line.call && !line.ring && thread!=='Family'){
    btn('Call '+thread,()=>act('familyCall'),header).className='gold';
  }
  const log=el('div','',view);log.className='family-chat';log.setAttribute('role','log');
  for(const e of line.events.filter(e=>e.thread===thread && (!call || (e.kind==='voice'&&e.id>call.id)))){
    if(e.kind==='ended'||e.kind==='connected'){
      el('small',e.text,log).className='callEvent';continue;
    }
    const bubble=el('div','',log);bubble.className=e.sender==='Me'?'outgoing':'incoming';
    const kind=e.kind==='voicemail'?(paper?'Office note · ':'Voicemail · '):e.kind==='voice'?'Call · ':e.kind==='letter'?'Letter · ':'';
    el('small',call?e.sender:`${kind}${e.sender} · Day ${Math.floor(e.tick/48)+1}`,bubble);
    el('div',e.text,bubble);
  }
  if(!log.childElementCount)el('small',thread==='Family'?'Both parents see this conversation.':`Messages here go to ${thread} only.`,log);
  log.scrollTop=log.scrollHeight;
  if(!live)return;
  if(line.unread[thread])send('familyRead',{thread,id:line.unread[thread]});
  if(paper && !(call?s.me.room===3:atLocker())){
    el('p','Walk to the office for calls or your locker to send letters.',view);
    btn('Walk to office',()=>navigateTo(3),view);lockerRoute();return;
  }
  const label=call?'What do you want to say?':paper?'Write a letter':s.campus?.era==='flip'?'Write an SMS':'Write a message';
  const composer=el('div','',view);composer.className='familyComposer';
  const input=el('textarea','',composer);
  input.dataset.channel=thread+':'+(call?.id??'text');
  input.rows=paper?6:2;input.maxLength=1000;input.placeholder=label;
  input.setAttribute('aria-label',label);
  const submit=btn(call?'Say':paper?'Send letter':'Send',()=>{
    if(view.dataset.busy||!input.value.trim())return;
    view.dataset.busy='yes';input.readOnly=true;submit.disabled=true;
    const text=input.value;
    send(call?'familySpeak':'familyText',{thread,text,id:call?.id},()=>{
      const field=$('family-view')?.querySelector('textarea');
      if(field&&field.dataset.channel===input.dataset.channel&&field.value===text){
        field.value='';field.oninput();
      }
    }).finally(()=>{
      delete view.dataset.busy;input.readOnly=false;input.oninput();
    });
  },composer);
  input.oninput=()=>submit.disabled=input.readOnly||!input.value.trim();input.oninput();
  el('small','Saved in the game. Leave out personal details.',view).className='composeHint';
}
import {cards,clockPanel,highSchool,showMemories,showFamily} from './schoolverse.js';
const psClock=clockPanel({el,btn,handset,send,paint,schools:mySchools,state:()=>s,dialog,show});
function renderSupper(panel){
  const meal=s.me.supper,revision=s.ps0?.revision;
  const stamp=JSON.stringify([revision,meal,s.me.mode]);
  if(panel.dataset.stamp===stamp)return;
  if(panel.dataset.stamp&&dialog.open)return mySchools();
  panel.dataset.stamp=stamp;panel.replaceChildren();
  if(!meal){el('small','Kitchen table · School days, 6:30–7 PM Chicago. Come back for supper.',panel);return}
  el('b',`Kitchen table · ${meal.slot?'Clearing up':'Supper'}`,panel);
  el('div','With '+meal.peers.map(q=>`${q.name} (G${q.grade})`).join(' and '),panel);
  for(const v of meal.lines){
    const who=v.incoming?v.name:`You → ${v.name} · ${v.mode}`;
    el('small',`${new Date(v.second*1000).toISOString().slice(11,16)} · ${who}`,panel);
    el('div',`“${v.text}”`,panel);
  }
  if(meal.canSpeak){
    el('small','Speak once or just listen. Nobody has to answer.',panel);
    for(const q of meal.peers){
      const answer=meal.lines.findLast(v=>v.id===q.id&&v.canReply);
      const speak=decline=>{
        if(s.ps0.revision!==revision)return;
        send('psSupper',{date:meal.date,slot:meal.slot,id:q.id,decline});
      };
      if(answer?.homework){
        btn(`Study with ${q.name}`,()=>speak(),panel);
        btn(`Tell ${q.name}: No thanks`,()=>speak(true),panel);
      }else btn(`${answer?'Answer':'Talk to'} ${q.name}`,()=>speak(),panel);
    }
  }else if(s.me.mode!=='Live')btn('Go Live at supper',()=>send('mode',{mode:'Live'}),panel);
  el('small',meal.slot?'Supper ends at 7 PM.':'A second chance to talk at 6:45 PM.',panel);
}
function mySchools(){
  handset('Schoolverse','app');
  if(s.ps0?.active&&s.ps0.enabled)btn('God Mode',psClock.open).className='gold';
  if(s.ps0?.active&&!s.broadcast?.practice){
    const panel=el('section','');panel.id='supper';renderSupper(panel);
    const c=s.me.concern;
    if(c){el('b','My current concern');el('div',c.text);el('small',`Since ${c.date} · ${c.time}`)}
    showFamily(el,el('section',''),s.me.house);
    showMemories(el,el('section',''),s.me.recollection,s.rooms,s.me.growth);
    btn('My episodes',()=>psClock.episodes());
  }
  const leave=hash=>{sessionStorage.removeItem('school-universe');location.hash=hash;location.reload()};
  cards({el,btn,state:s,changeWorld,
    nominations:()=>s.ps0?.active?leave('nominations'):schools(),
    universes:()=>s.ps0?.active?leave('universes'):campus.index(),
    high:()=>highSchool({el,btn,handset,paint,schools:mySchools,dialog})});
}
function schools(selected=null){
  handset('Schoolverse','app');
  const wait=el('p','Loading nominations…');
  send('schools',{},()=>{
    if(wait.isConnected && dialog.open)schoolList(s.schools,selected);
  });
}
function schoolList(rows,selected){
  handset('Schoolverse','app');
  btn('My schools',mySchools);
  btn('School universes',campus.index).className='gold';
  el('small','Free interest poll · Not enrollment or proof of attendance. No school has authorized a virtual campus here.');
  const live=s.me.mode==='Live';
  if(live)btn('Nominate a school',nominateSchool).className='gold';
  else el('p','Go Live to nominate or vote.');
  btn('Refresh votes',()=>schools(selected));
  const input=el('input','');input.type='search';input.placeholder='School, city or region';input.setAttribute('aria-label','Search nominations');
  const results=el('div','');results.className='nominations';
  const sorted=[...rows].sort((a,b)=>Number(b.id===selected)-Number(a.id===selected)||b.votes-a.votes||a.name.localeCompare(b.name));
  if(selected && !rows.some(row=>row.id===selected))el('p','This nomination is not available.');
  function renderList(){
    results.replaceChildren();
    const query=input.value.trim().toLowerCase();
    for(const row of sorted){
      if(![row.name,row.city,row.region].join(' ').toLowerCase().includes(query))continue;
      const entry=el('article','',results);
      if(row.id===selected)el('small','Selected nomination',entry);
      el('h3',row.name,entry);
      el('div',`${row.city}, ${row.region}`,entry);
      el('small',`${row.votes} vote${row.votes===1?'':'s'} · ${row.status}`,entry);
      el('div','',entry);
      if(row.mine)el('b','Voted',entry);
      else if(live)btn('Vote for this school',event=>{
        const button=event.currentTarget;button.disabled=true;
        send('schoolVote',{school:row.id},()=>{
          if(button.isConnected && dialog.open)schoolList(s.schools,row.id);
        }).finally(()=>button.disabled=false);
      },entry);
      btn('Share nomination',()=>requestInvite('share',row.id),entry);
    }
    if(!results.childElementCount)el('p',query?'No matching nominations.':'No schools nominated yet.',results);
  }
  input.oninput=renderList;renderList();
  el('small','One vote per account per school. Votes are counted separately from nominations. Player IDs are retained privately for counting.');
}
function nominateSchool(){
  handset('Nominate a school','app');
  el('p','Other playtesters will see these three fields. Use public school details only. No personal information.');
  const values={};
  for(const [key,label] of [['name','Official school name'],['city','City or town'],['region','State or region']]){
    const input=el('input','',el('label',label));input.maxLength=key==='name'?90:55;input.autocomplete='off';values[key]=input;
  }
  el('small','Five nominations per account. Nominating does not cast a vote.');
  btn('Submit nomination',event=>{
    const button=event.currentTarget;button.disabled=true;
    send('nominateSchool',Object.fromEntries(Object.entries(values).map(([k,v])=>[k,v.value])),()=>{
      if(button.isConnected && dialog.open)schoolList(s.schools,s.schools.at(-1).id);
    }).finally(()=>button.disabled=false);
  }).className='gold';
  btn('Back to search',()=>schools());
}
function tauSetting(parent,refresh){
  const {revision,tauAuto}=s.ps0;
  const card=el('article','',parent);
  el('b',`Tau Auto · ${tauAuto?'On':'Off'}`,card);
  el('p','Only during Auto, your character may consider invitations, decline, join, share invitations in permitted chats, show a fictional ID by QR, scan or attest in person. Never votes.',card);
  const button=btn(tauAuto?'Turn off Tau Auto':'Allow Tau Auto',()=>{
    if(s.ps0?.revision!==revision||!card.isConnected)return;
    button.disabled=true;
    send('psTau',{action:'auto',enabled:!tauAuto},()=>{if(dialog.open&&card.isConnected)refresh()}).finally(()=>button.disabled=false);
  },card);
}
function tauButton(parent,label,action,link){
  const revision=s.ps0.revision;
  const button=btn(label,()=>{
    if(s.ps0?.revision!==revision||!parent.isConnected)return;
    button.disabled=true;
    send('psTau',{action,link},()=>{if(dialog.open&&parent.isConnected)tauPhone()}).finally(()=>button.disabled=false);
  },parent);
}
const timeLeft=qr=>`${qr.left} simulated second${qr.left===1?'':'s'} left`;
function verificationKey(){
  const v=s.me.recollection?.tau;
  return JSON.stringify([v?.status,v?.progress,s.me.verification],(k,v)=>k==='left'?undefined:v);
}
function verification(card,v){
  const panel=el('div','',card),live=s.me.verification,revision=s.ps0.revision;
  panel.id='tauCheck';panel.dataset.state=verificationKey();
  const {direct,peers}=v.progress;
  const grade=s.me.grade;
  el('p',`Grade ${grade} · ${grade<9?direct+'/4 first members · ':''}${peers}/3 peer confirmations`,panel);
  if(!live)return el('small','Go Live and wait for the clock to catch up to check a QR.',panel);
  function act(label,action,fields){
    const button=btn(label,()=>{
      if(!panel.isConnected||s.ps0?.revision!==revision)return;
      button.disabled=true;
      send('psTau',{action,...fields}).finally(()=>button.disabled=false);
    },panel);
    return button;
  }
  function timer(qr){el('small',timeLeft(qr),panel).dataset.code=qr.code}
  if(!v.verified){
    el('p',direct<4?`Meet a verified ${grade===8?'High student':grade===6?'seventh grader':'eighth grader'}. The first four confirmations count, not the first four scans.`:
      `Meet three different verified ${grade>=9?'High students':gradeLabel(grade)+' graders'}. Confirmations never expire.`,panel);
    el('small','At school or supper, show your QR to one student. Scanning reveals the three fictional facts above. Stay nearby. A new QR replaces the last one.',panel);
    if(live.shown){
      el('b',`Showing ${live.shown.name} · simulated QR`,panel);timer(live.shown);
      drawQR(live.shown.code,panel).then(c=>c.setAttribute('aria-label','Verification QR')).catch(()=>el('small','QR preview unavailable.',panel));
      el('small','Let the district clock run for a response. They can say no or wait.',panel);
    }
    for(const q of live.nearby)act('Show QR to '+q.name,'show',{id:q.id});
    if(!live.nearby.length)el('small','Nobody eligible nearby right now.',panel);
  }else if(!live.requests.length)el('small','No verification QR shown to you right now.',panel);
  for(const qr of live.requests){
    const {id,code,identity}=qr;el('b',`${qr.name} · simulated QR`,panel);timer(qr);
    if(!identity){act('Scan QR from '+qr.name,'scan',{id,code});continue}
    el('p','Confirm only if you know this character and can vouch for each fictional fact.',panel);
    const checks=['alias','band','sex'].map((key,i)=>{
      const label=el('label','',panel),box=el('input','',label);box.type='checkbox';
      label.append(['Alias','Grade community','Biological sex'][i]+': '+identity[key]);
      box.onchange=()=>confirm.disabled=!checks.every(c=>c.checked);return box;
    });
    const confirm=act('Confirm all three facts','attest',{id,code,alias:true,band:true,sex:true});confirm.disabled=true;
    act('Refuse verification','refuse',{id,code});
  }
}
const hasTau=v=>v&&(v.link||v.opened||v.joined||['Deferred','Declined'].includes(v.status));
function tauPhone(){
  const v=s.me.recollection?.tau;
  if(!hasTau(v))return districtInbox();
  handset('Tau','app');
  const list=el('section','');list.id='districtInbox';list.dataset.revision=s.ps0.revision;
  const card=el('article','',list);
  el('b',v.joined&&!v.verified?'Pending verification':v.status,card);
  el('p',`P.S. 0 ${s.me.grade>=9?'High':'Middle'} · Fictional only`,card);
  if(v.status==='Opened')el('p','Looking for project partners? See how students can work together on Tau. You haven’t joined.',card);
  if(v.disclosure)el('p',v.disclosure,card);
  if(v.identity){
    el('div',`Character alias: ${v.identity.alias} · Band: ${v.identity.band}`,card);
    el('div',`Fictional biological sex: ${v.identity.sex}`,card);
    el('small','Generated for this character only, for later peer attestation.',card);
  }
  if(s.me.graduated)return;
  if(v.joined)verification(card,v);
  else if(s.me.mode!=='Live')el('small','Go Live to choose for yourself.',card);
  else{
    const choose=(label,action)=>tauButton(card,label,action,v.link);
    if(!v.opened&&!['Deferred','Declined'].includes(v.status))choose('Open Tau','open');
    if(v.status==='Opened')choose('Read how Tau works','read');
    if(v.status==='Informed')choose('Accept terms','accept');
    if(v.status==='Accepted')choose('Confirm character and join','confirm');
    if(['Deferred','Declined'].includes(v.status))choose('Reconsider','reconsider');
    else choose('Not now','defer');
    if(v.status!=='Declined')choose('Decline Tau','decline');
  }
  tauSetting(list,tauPhone);
  for(const d of v.decisions??[])el('small',`${d.date} · ${new Date(d.second*1000).toISOString().slice(11,16)} · ${d.reason}: ${d.text}`,list);
}
function districtInbox(){
  handset('Inbox','app');
  const list=el('section','');list.id='districtInbox';list.dataset.revision=s.ps0.revision;
  const messages=s.me.recollection?.tau?.inbox;
  if(!messages?.length){el('p','No messages yet.',list);return}
  for(const m of messages.slice().reverse()){
    const card=el('article','',list);
    el('b',`Tau · ${m.kind}`,card);
    el('div',`${m.name} · ${m.date} · ${new Date(m.second*1000).toISOString().slice(11,16)}`,card);
    el('p',`“${m.text}”`,card);
    if(m.kind==='QR')drawQR(m.link,card).then(c=>c.setAttribute('aria-label',`Tau QR from ${m.name}`)).catch(()=>el('div','QR unavailable.',card));
    const v=s.me.recollection.tau;
    el('div',m.link,card);el('small',v.link===m.link?`Tau · ${v.status}`:'P.S. 0 only · Unopened',card);
    if(hasTau(v))btn('View Tau',tauPhone,card);
    else if(s.me.mode==='Live'){
      tauButton(card,'Open Tau from '+m.name,'open',m.link);
      tauButton(card,'Not now','defer',m.link);tauButton(card,'Decline Tau','decline',m.link);
    }else el('small','Go Live to open this invitation.',card);
  }
}
function phone(){
  handset(`${s.me.name}’s ${s.campus?.device||'phone'}`,'launcher');if(s.campus?.era!=='paper')wallpaper();
  phoneOpen=true;
  if(s.campus)el('div',s.campus.id).className='school-mark';
  el('div',s.time).id='schoolTime';
  el('div',`Day ${s.day} · ${s.period}`).id='schoolPeriod';
  const grid=el('div','');grid.className='apps';
  const b=s.coop.business;
  function app(name,color,path,open,notify=false){
    const icon=btn('',open,grid);
    const art=el('span','',icon);art.style.background=color;
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 32 32');
    const shape=document.createElementNS(svg.namespaceURI,'path');shape.setAttribute('d',path);svg.append(shape);art.append(svg);
    el('div',name,icon);
    if(notify) art.className='badge';
  }
  if(s.broadcast?.practice){
    app('Schedule','#c7b4ff','M4 7H28V27H4ZM4 13H28M10 4V10M22 4V10',broadcast.schedule);
    app('Maps','#a6ec87','M3 7L12 4L21 7L29 4V25L21 28L12 25L3 28ZM12 4V25M21 7V28',()=>directory());
    app('Backpack','#ffb28e','M6 28V13Q6 6 16 6Q26 6 26 13V28ZM11 6V3H21V6M10 26V17H22V26M11 21H21',backpack);
    el('p','Practice only · Your full phone is available outside practice.');return;
  }
  app('Money','#73e3bf','M16 28V16Q4 17 4 6Q16 6 16 16Q16 3 28 3Q28 16 16 16M7 28H25M6 23H26',()=>coop(),b?.sales&&!b.buyer);
  app('Clubs','#ffac73','M11 16a5 5 0 1 0 0-10a5 5 0 1 0 0 10M3 27v-3q8-10 16 0v3ZM20 7q9 4 1 9M23 20q6 2 6 7h-5',clubs,s.me.pending);
  app('Notebook','#ffdc79','M7 4H26V28H7ZM12 4V28M4 10H9M4 16H9M4 22H9M16 11H22M16 16H20',journal);
  app('Soul','#ff90ae','M16 27L5 16C-3 5 12 0 16 10C20 0 35 5 27 16ZM12 16H20M16 12V20',showSoul);
  app('Auto','#8fcaff','M4 11H28V26H4ZM16 11V5M14 5H18M10 17V19M22 17V19M13 22H19',()=>$('status').click());
  app('Schedule','#c7b4ff','M4 7H28V27H4ZM4 13H28M10 4V10M22 4V10M10 18H12M16 18H18M22 18H23M10 22H12M16 22H18',()=>{
    if(s.broadcast)return broadcast.schedule();
    handset('Schedule','app');
    s.periods.forEach((p,i)=>el('article',`${8+i}:00 · ${p}${p===s.period?'  ◀':''}`));
  });
  app('Maps','#a6ec87','M3 7L12 4L21 7L29 4V25L21 28L12 25L3 28ZM12 4V25M21 7V28',()=>directory());
  app('Backpack','#ffb28e','M6 28V13Q6 6 16 6Q26 6 26 13V28ZM11 6V3H21V6M10 26V17H22V26M11 21H21',backpack,!s.me.locker.read);
  app('Family','#a4edff','M3 6H29V23H15L8 29V23H3ZM10 13Q13 8 16 13Q20 8 22 13L16 19Z',familyInbox,familyNotice(s.me.phone));
  grid.lastElementChild.firstElementChild.id='family-app';
  if(s.ps0?.active&&hasTau(s.me.recollection?.tau))app('Tau','#83ebec','M5 7H27M16 7V26',tauPhone);
  if(s.ps0?.active)app('Inbox','#b2e7ff','M3 7H29V25H3ZM3 7L16 18L29 7',districtInbox,!!s.me.recollection?.tau?.inbox.length);
  if(s.broadcast){
    app('Calendar','#f7ac87','M4 7H28V27H4ZM4 13H28M10 4V10M22 4V10M12 20L15 23L21 17',broadcast.calendar);
    app('Replay','#83ebec','M9 10H3V4M4 10A12 12 0 1 1 5 23M13 11L22 16L13 21Z',broadcast.replay);
  }
  if(s.guardian)app('My Children','#b9f9e5','M16 27L5 16C-3 5 12 0 16 10C20 0 35 5 27 16ZM12 16H20',()=>location.assign('./#children'));
  if(!privateGame)app('Schoolverse','#fedf9e','M3 12L16 4L29 12H3ZM6 15V25M13 15V25M19 15V25M26 15V25M3 28H29',mySchools);
  if(!privateGame)app('Billing','#abefe0','M6 3H26V29L21 26L16 29L11 26L6 29ZM11 10H21M11 16H21M11 22H16',s.ps0?.active?()=>{
    handset('Billing','app');
    el('p','Switch to Eville to manage billing. P.S. 0 time never changes account billing.');
    btn('Switch to Eville',()=>changeWorld('Eville'));
  }:campus.billing);
  if(!privateGame){
    app('TV','#ffce85','M3 9H29V27H3ZM9 3L16 9L23 3M22 14H24M22 20H24',watchTV);
    app('AdMe','#ff9cc7','M3 13H10L26 6V26L10 19H3ZM9 19L12 28H17L14 21M10 13V19',adMe);
  }
  const card=btn('',()=>coop());card.className='phoneWidget';
  el('span',b?.sales&&!b.buyer?'General Co-op · New offer':'School balance',card);
  const amount=el('div',b?.sales&&!b.buyer?'Review equity offer  →':fed(s.me.account?.balance??0)+'  →',card);
  if(!(b?.sales&&!b.buyer)&&s.me.account?.balance<0)amount.className='negative';
}
import {choices,outreach,surprise,effectiveChoices} from './spots.js';
function watchTV(){
  handset('MegaSchool TV','app');
  tune(el('div',''),()=>s?.me.showAds ? effectiveChoices(s.me.fictionalAds) : []);
}
function adMe(){
  handset('AdMe','app');
  el('p','Advertising, by invitation only.');
  el('small','Advertising may help support MegaSchool. All commercials here are fictional. Your choices only apply to fictional ads on MegaSchool TV. Uncheck anytime.');
  btn('Watch MegaSchool TV',watchTV).className='gold';
  const status=el('div','');status.setAttribute('role','status');
  const list=el('fieldset','');list.className='adChoices';
  function checked(name){return name==='Show Ads'?s.me.showAds:s.me.fictionalAds.includes(name)}
  function option(name,parent){
    const label=el('label','',parent);
    const box=el('input','',label);box.type='checkbox';box.value=name;
    box.checked=checked(name);
    label.append(name);
    box.onchange=()=>{
      const selected=Array.from(list.querySelectorAll(':checked'),node=>node.value).filter(name=>name!=='Show Ads');
      const showAds=list.querySelector('input').checked;
      list.disabled=true;status.textContent='Saving…';
      send('fictionalAds',{selected,showAds},()=>{status.textContent='Saved'}).finally(()=>{
        if(!list.isConnected)return;
        list.disabled=false;
        if(status.textContent!=='Saved'){
          status.textContent='Could not save. Try again.';
          for(const input of list.querySelectorAll('input'))input.checked=checked(input.value);
        }
      });
    };
  }
  option('Show Ads',list);
  el('small','Turn ads off without losing your subscriptions.',list);
  for(const [title,names] of choices){
    const group=el('details','',list);el('summary',title,group);
    for(const name of names)option(name,group);
  }
  option(outreach,list);
  el('small','Open invitations from fictional brands to all students. No profiling.',list);
  option(surprise,list);
  el('small','Any fictional commercial. Five seconds, always skippable.',list);
}
function finance(page,title='Money'){
  handset(title,'finance');
  const tabs=document.createElement('div');tabs.className='bankTabs';dialog.append(tabs);
  for(const label of ['Home','Business','Fund','About']){
    const item=btn(label,()=>coop(label),tabs);
    if(label===page)item.setAttribute('aria-current','page');
  }
}
function coop(page='Home',selected) {
  finance(page);
  const f=s.coop,b=f.ventures.find(v=>v.id===selected)??f.business,live=s.me.mode==='Live'&&f.eligible;
  function card(label,value){
    const row=el('div','');row.className='bankRow';el('span',label,row);el('b',value,row);return row;
  }
  function action(label,fn){btn(label,fn).className='bankAction'}
  if(page==='Home'){
    const account=s.me.account, balance=account?.balance??0;
    const hero=el('div','');hero.className='cashCard';
    el('span','School balance',hero);el('div',fed(balance),hero).classList.toggle('negative',balance<0);
    if(account?.fee){
      const bar=el('progress','',hero);bar.max=account.fee;bar.value=Math.max(0,account.fee+balance);bar.setAttribute('aria-label','Registration paid');
      el('span',balance<0?s.registrationDeadline:'Registration paid ✓',hero).id='money-due';
    }
    registrationHelp();
    el('h3','General Co-op');
    card('Dividends received',money(s.me.dividends||0));
    if(live) {
      if(f.member)btn('Manage dividends',()=>{
        finance('Home','Dividends');
        el('p',`${f.percent}% of daily lease income goes to enrolled students in equal shares. Leaving stops future payments, not your business or savings.`);
        btn('Leave dividend program',()=>send('optOut',{},coop));
      });
      else {el('p','Get a share of daily lease income until age 19. No club required.');action('Enroll for dividends',()=>send('optIn',{},coop))}
    }
    if(b?.approved){
      card(b.name,`${b.owned}% yours`);
      action(b.sales&&!b.buyer?'New offer · View business':'View business',()=>coop('Business'));
    }else if(live)btn(b?'Revise your pitch':'Start a business',pitch);
    el('small','Fictional FED only');
  }else if(page==='Business'){
    btn('Student market',market);
    for(const other of f.ventures)if(other.id!==b?.id)btn('Manage '+other.name,()=>coop('Business',other.id));
    if(!b?.approved){
      el('h3','Your first venture');
      el('p','Convince three students to pay for your first batch of supplies. The grant costs you no equity and never has to be paid back.');
      if(live)action('Pitch a venture',pitch);
    }else{
      el('h3',b.name);
      el('p',`You own ${b.owned}%`+(b.buyer?` · ${b.buyer} owns 10%`:''));
      card('Startup grant',money(b.grant));card('Units sold',String(b.units));
      card('Price per unit',fed(b.price));card('Supplies per unit',b.units>=5?fed(f.products[b.product][2]):'Grant covered');
      const refresh=()=>coop('Business',b.id);
      if(!b.listed && live){
        el('p','This older stall is private. Listing makes your game name, grant, price and ownership status visible and enables student sales.');
        btn('List my stall',()=>dispatchSale('listStall',b,refresh));
      }
      if(!b.stock)el('p','Sold out · Come back next school day.');
      else if(live){
        const wage=f.market.find(v=>v.id===b.id)?.wage;
        if(b.hiring)el('small','Shift posted');
        action(b.stock===5?'Sell five units':`Sell ${b.stock} remaining`,()=>dispatchSale('sell',b,refresh));
        if(b.listed&&!b.hiring)btn('Post a shift',()=>{
          finance('Business','Hire a student');
          el('p',`A student can sell your remaining ${b.stock} units today and earn 20% of the margin (${money(wage)} at current stock). The wage falls if stock sells first. Selling out closes the shift.`);
          btn('Cancel',refresh);btn('Confirm shift',()=>dispatchSale('hire',b,refresh)).className='bankAction';
        });
      }
      if(live&&b.sales&&!b.buyer)btn('Review offer',()=>{
        finance('Business','Your first offer');
        el('p','An outside investor offers 25 FED for 10%. General Co-op has first refusal. If the fund can match the offer, it buys the stake instead.');
        el('p','You keep 90% of future profits. This sale is permanent.');
        btn('Keep 100%',refresh);action('Sell 10% for 25 FED',()=>dispatchSale('offer',b,refresh));
      });
    }
    if(b?.approved && live && f.ventures.length<f.products.length)btn('Pitch another venture',pitch);
  }else if(page==='Fund'){
    el('h3','Community assets');
    action('Silver',()=>{
      finance('Fund','Silver');
      showSilver({el,btn,dialog,current:()=>s.coop});
    });
    card('Silver reserve',f.silver.ounces.toLocaleString('en-US')+' troy oz');
    card('Available cash',money(f.cash));
    card('Lease per school day',money(f.silver.daily*f.silver.ounces));
    card('Enrolled students',String(f.members));
    el('p',`${f.percent}% of daily lease income is shared equally among enrolled students. Rates and returns are simulated.`);
    btn('Vote on payouts',budget);btn('Market report',report);
    el('h3','Equity portfolio');el('p',f.holdings.length?f.holdings.map(n=>n+' · 10%').join(', '):'No stakes purchased yet.');
    btn('Refresh fund',()=>send(undefined,{},()=>coop('Fund')));
  }else{
    el('h3','Youth investing in youth');
    el('p','“Do I have to convince a billionaire?”');
    el('p','“No. The guy who made Tau is one of our backers. You have to convince other kids.”');
    el('p','Students aged 11–18 can join without a club. At 19 dividends end, but your savings and business stay yours.');
    action('Who controls the money?',()=>{
      finance('About','Two youth-run trusts');
    el(
      "p",
      "Each is an irrevocable, unincorporated common law trust in this story. The management trust runs the program and evaluates proposals. The asset trust holds silver, cash and equity separately to limit exposure to operating risks.",
    );
    el(
      "p",
      "Only students aged 11–18 make executive decisions. Founders cannot override them. Each board transfers at least one of five administrative seats to 18-year-olds every four years. At 19 they step down. The trust rules protect this handoff.",
    );
    el(
      "small",
      `Simulation year ${f.elapsed} · One school day per board year. This is fictional governance, not a legal guarantee.`,
    );
    for (const t of f.trusts) {
      el("h3", t.name + " Trust");
      for (const q of t.seats) el("div", q.name + " · " + q.age);
    }
    });
  }
  if(!live && ['Home','Business'].includes(page))el('p','Go Live to make decisions. Ages 11–18 only.');
}
function dispatchSale(op,v,done){
  const title=$('dialogTitle');
  send(op,{venture:v.id,stock:v.stock,period:v.stockDay},()=>{
    if(dialog.open && title.isConnected)done();
  });
}
function market(){
  finance('Business','Student market');
  const f=s.coop,live=s.me.mode==='Live' && f.eligible;
  el('small',`School balance · ${fed(s.me.account?.balance||0)} available balance`).classList.toggle('negative',s.me.account?.balance<0);
  el('p','Each stall has five units a day. A shift sells all remaining units to simulated customers. The worker earns 20% of the margin before profit sharing.');
  btn('Refresh stalls',()=>send(undefined,{},market));
  if(!f.market.length)el('p','No stalls yet. Pitch the first venture in Business.');
  for(const v of f.market){
    const row=el('article','');
    el('h3',`${v.name} · stall ${v.id+1}`,row);
    el('div',`${v.owner} · ${v.stock} left · ${fed(v.price)} each`,row);
    if(v.mine){btn('Manage stall',()=>coop('Business',v.id),row);continue}
    if(!live || !v.stock)continue;
    const order=op=>{
      finance('Business',op==='buy'?'Review purchase':'Review shift');
      el('h3',`${v.owner} · ${v.name}`);
      el('p',op==='buy'?`Spend ${fed(v.price)} from your school balance for one item? It goes in your backpack.`:
        `Sell the last ${v.stock} units and earn ${money(v.wage)} right away?`);
      btn('Cancel',market);
      btn(op==='buy'?'Confirm purchase':'Work shift',()=>dispatchSale(op,{...v,stockDay:f.period},market)).className='bankAction';
    };
    if(v.purchased)el('small','Already purchased',row);
    else if(s.me.account?.balance>=v.price)btn('Buy one',()=>order('buy'),row);
    else el('small','Earn more FED to buy one.',row);
    if(v.hiring)btn('Earn '+money(v.wage),()=>order('work'),row).className='bankAction';
  }
}
function budget(){
  finance('Fund','Payout vote');
  const f=s.coop;
  el('p',`Current allocation: ${f.percent}% of lease income for dividends. The rest stays available for grants and equity.`);
  el('p','One vote per enrolled student per school day. The middle vote takes effect next day. With an even turnout we average the two middle votes. No votes means no change.');
  el('small',`${f.voters} votes today`);
  if(f.vote)el('h3','Your vote: '+f.vote+'%');
  else if(f.member && s.me.mode==='Live'){
    for(const percent of [25,50,75])btn(percent+'% to dividends',()=>send('allocation',{period:f.period,percent},budget));
  }else el('p','Enroll for dividends and go Live to vote.');
}
function report(){
  finance('Fund','The Fourth Estate');
  const f=s.coop,r=f.report;
  el('h3','The market desk');
  el('small','Public figures since the market opened · School balance');
  el('p',`${r.purchases} student purchases · ${r.shifts} shifts · ${money(r.wages)} in wages · ${money(r.returns)} returned to the Asset Trust from sales.`);
  el('h3','Where did grants go?');
  for(const v of f.market)el('article',`${v.owner} · ${v.name} · ${money(v.grant)} in supplies · ${v.buyer?`10% owned by ${v.buyer}`:'No stake sold'}`);
  el('p','These are ledger totals, not an independent audit. Private balances and votes are not listed.');
  btn('Student market',market);
}
function panelist(name,text){
  const row=el('div','');row.className='reviewer';
  const face=el('canvas','',row);face.width=face.height=128;
  portrait(face,{Maple:3,Pico:2,Kit:0}[name]);
  el('div',`${name}: “${text}”`,row);
}
function pitch(){
  const f=s.coop;
  finance('Business','Pitch night');
  panelist('Kit','What would you like to sell? Our grant pays for the first five units, not your personal expenses.');
  for(const [product,[name]] of f.products.entries()){
    if(f.ventures.some(v=>v.product===product))continue;
    btn(name,()=>audience(product));
  }
  function audience(product){
    finance('Business','Find your customers');
    panelist('Maple',`I care about demand. Who will buy your ${f.products[product][0].toLowerCase()}?`);
    f.products.forEach(([,name],customer)=>btn(name,()=>pricing(product,customer)));
    btn('Start over',pitch);
  }
  function pricing(product,customer){
    finance('Business','Set your price');
    const [name,,cost,limit]=f.products[product];
    el('h3',name+' for '+f.products[customer][1]);
    panelist('Pico',`Each replacement costs ${fed(cost)}. Can you keep going after the grant?`);
    panelist('Kit',`I represent shoppers. Our budget is ${fed(limit)} per item.`);
    const price=el('input','',el('label','Selling price in whole FED'));
    price.type='number';price.min=1;price.max=50;price.value=f.proposal?.product===product?f.proposal.price:cost+3;
    btn('Present to panel',event=>{
      const button=event.currentTarget;button.disabled=true;
      send('pitch',{product,customer,price:+price.value},()=>{
        if(!button.isConnected || !dialog.open)return;
        const v=s.coop.ventures.find(v=>v.product===product)??s.coop.proposal;
        finance('Business',v.approved?'Grant approved':'Pitch feedback');
        const praise={Maple:'I can see your audience.',Pico:'Your price covers restocking.',Kit:'That’s within our budget.'};
        for(const [person,yes,hint] of v.votes)panelist(person,yes?praise[person]:oldMoney(hint));
        if(v.approved){
          el('p',`${money(v.grant)} paid directly for supplies. You keep 100%. Your stall, grant and equity status appear in the market report.`);
          btn('Open my stall',()=>coop('Business',v.id)).className='bankAction';
        }else{
          if(v.votes.every(q=>q[1]))el('p','The panel agrees, but the fund needs more cash. Try again later.');
          btn('Revise your pitch',pitch);
        }
      }).finally(()=>button.disabled=false);
    }).className='bankAction';
    btn('Start over',pitch);
    el('small','Approved stalls, grants, ownership status and your game name appear in the market report.');
  }
}
function clubs() {
  handset("Clubs","app");
  if (s.me.mode === "AI") el("p", "Go Live first to make decisions.");
  s.clubs.forEach((c, club) => {
    const tile=btn('',()=>clubDetails(club));
    tile.className='discovery-tile club-tile';
    el('b',c.name,tile);
    const description=c.description || 'Student-run club. Meet members and start a project.';
    el('span',description.split(/(?<=[.!?])\s+/).slice(0,2).join(' '),tile);
  });
  if (s.me.mode === "Live") {
    const name = el("input", "");
    name.placeholder = "New club name";
    const description = el("textarea", "");
    description.placeholder = "What does your club do?";
    description.maxLength = 220;
    btn("Create & join", () =>
      send(
        "create",
        { name: name.value, description: description.value },
        clubs,
      ),
    );
  }
}
function clubDetails(club) {
    const c=s.clubs[club];
    handset(c.name,'app');
    btn('All clubs',clubs);
    const refresh=()=>{if(dialog.open && row.isConnected)clubDetails(club)};
    const row = el("article", "");
    el("b", `${c.count} members`, row);
    el(
      "p",
      c.description || "Student-run club. Meet members and start a project.",
      row,
    );
    el(
      "div",
      `President: ${c.president?.name ?? "Not elected"} · ${c.npcs} NPCs`,
      row,
    );
    if (club === 1) btn("Market report",report,row);
    if (club === 2) btn("Meet General Co-op", () => coop(), row);
    el("small", `Shared mosaic • ${c.tiles} tiles`, row);
    const canvas = el("canvas", "", row);
    canvas.width = 240;
    canvas.height = 36;
    const ctx = canvas.getContext("2d");
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle =
        i < c.tiles
          ? ["#80e4c2", "#ff9369", "#ffc653", "#a09efb"][i % 4]
          : "#252142";
      ctx.fillRect((i % 20) * 12, Math.floor(i / 20) * 12, 10, 10);
    }
    if (s.me.mode === "Live") {
      if (!c.joined)
        btn("Join " + c.name, () => send("join", { club }, refresh), row);
      else {
        if (!c.worked)
          btn("Paint a tile", () => send("project", { club }, refresh), row);
        else el("small", "Tile added today!", row);
        btn("Leave", () => send("leave", { club }, refresh), row);
      }
    }
    btn("Election", () => election(club), row).className = "gold";
}
function election(club, rank = []) {
  const c = s.clubs[club],
    b = c.race,
    back = () => election(club);
  show(c.name);
  el("h3", `President · Day ${b.year + 1}`);
  const slate = JSON.stringify(b.candidates.map((q) => q.id));
  function sameBallot() {
    const now = s.clubs[club].race;
    return now.year === b.year &&
      JSON.stringify(now.candidates.map((q) => q.id)) === slate;
  }
  btn("How voting works", () =>
    tutorial(() => election(club, sameBallot() ? rank : [])),
  );
  if (c.president) el("h3", "Elected: " + c.president.name);
  if (b.winner === null) {
    el(
      "p",
      "Rank your favorites in order. Stop whenever you like. The last-listed candidate loses a tie for fewest votes.",
    );
    el(
      "small",
      b.close === null
        ? "First ballot locks nominations. Voting lasts up to 60 seconds or until day end."
        : s.broadcast ? `${b.count} ballots · ${b.close-s.tick} school ticks left (48 per school day)`
        : `${b.count} ballots · up to ${(b.close - s.tick) * 10}s left`,
    );
    if (b.voted) el("h3", "Ballot received");
    else if (c.joined && s.me.mode === "Live") {
      const args = { club, election: b.year };
      if (b.close === null && !b.candidates.some((q) => q.id === s.me.id))
        btn("Run for president", () => send("stand", args, back));
      el(
        "p",
        rank.map((i) => b.candidates[i].name).join(" → ") ||
          (b.candidates.length
            ? "Choose your first preference"
            : "You can be the first candidate."),
      );
      b.candidates.forEach((q, i) => {
        if (!rank.includes(i))
          btn(`${i + 1}. ${q.name}`, () => {
            if (!sameBallot()) return back();
            election(club, [...rank, i]);
          });
      });
      if (rank.length) {
        btn("Reset", back);
        btn("Submit ranking", () => {
          if (!sameBallot()) return back();
          send("vote", { ...args, rank, slate }, back);
        }).className = "gold";
      }
    } else el("p", "Join this club and go Live to vote.");
  }
  btn("Refresh results", () => send(undefined, {}, back));
  btn("All clubs", clubs);
  el("h3", "Election history");
  if (!c.history.length) el("small", "Finished elections will appear here.");
  for (const result of c.history) {
    const row = el(
      "article",
      `Day ${result.year + 1} · ${result.candidates[result.winner].name} · ${result.count} ballots`,
    );
    el("div", "", row);
    btn("Watch results", () => results(result, false, back), row);
    if (result.mine)
      btn("Follow My Vote", () => results(result, true, back), row).className =
        "gold";
  }
}
// A frame is prepared offscreen. Replace the picture and caption together.
function reel(title, count, draw, back, { holdLast = false } = {}) {
  show(title);
  const frame = el("div", "Loading…");
  frame.className = "reel";
  const controls = el("div", "");
  controls.className = "deck";
  let i = 0,
    timer,
    paused = false,
    muted = false,
    generation = 0,
    audio;
  const prev = btn("Back", () => step(i - 1, true), controls);
  const play = btn("Pause", () => {
    if (holdLast && i === count - 1) return step(0, false);
    step(i, !paused);
  }, controls);
  const next = btn("Next", () => step(i + 1, true), controls);
  el("div", "", controls);
  const mute = btn(
    "Mute",
    () => {
      muted = !muted;
      mute.textContent = muted ? "Unmute" : "Mute";
    },
    controls,
  );
  btn("Skip", finish, controls);
  function release() {
    releaseReel=null;
    generation++;
    clearTimeout(timer);
    audio?.close();
    dialog.removeEventListener("close", release);
  }
  function finish() {
    release();
    back();
  }
  releaseReel=release;
  dialog.addEventListener("close", release);
  async function step(index, hold) {
    clearTimeout(timer);
    if (index >= count) return finish();
    const token = ++generation,
      scene = document.createDocumentFragment();
    await draw(index, scene);
    if (token !== generation || !frame.isConnected || !dialog.open) return;
    frame.replaceChildren(scene);
    i = index;
    const atEnd = holdLast && i === count - 1;
    paused = hold || atEnd;
    prev.disabled = !i;
    play.textContent = atEnd ? "Replay" : hold ? "Play" : "Pause";
    if (!muted && window.AudioContext) {
      audio ??= new AudioContext();
      const tone = audio.createOscillator(),
        gain = audio.createGain();
      gain.gain.value = 0.025;
      tone.frequency.value = 330 + i * 30;
      tone.connect(gain).connect(audio.destination);
      tone.start();
      tone.stop(audio.currentTime + 0.085);
    }
    if (!paused) timer = setTimeout(() => step(i + 1, false), 7000);
  }
  prev.disabled = true;
  step(0, false);
}
function tutorial(back) {
  const captions = [
    "Rank favorites once. Here Sylvester is first and Bugs Bunny is second.",
    "Count first choices. Daffy leads with 38%, but winning takes more than half of active votes.",
    "Wile E. Coyote has the fewest votes. Each ballot moves to its next remaining choice.",
    "Sylvester is out. This ballot now counts for Bugs. With no remaining choice a ballot stops counting.",
    "Road Runner is out. Bugs wins with 54% even though Daffy led at first.",
  ];
  reel(
    "Ranked choice voting",
    5,
    async (i, scene) => {
      const img = new Image();
      img.alt = `FairVote Illinois · ${i + 1} of 5`;
      img.src = `/rcv/${20 + i}.png`;
      try {
        await img.decode();
        scene.append(img);
      } catch {
        el(
          "small",
          `Example ${i + 1} / 5 · local illustration unavailable`,
          scene,
        );
      }
      el("p", captions[i], scene);
    },
    back,
    { holdLast: true },
  );
}
function results(b, follow, back) {
  reel(
    follow ? "Follow My Vote" : "Election results",
    b.rounds.length,
    (i, scene) => {
      const round = b.rounds[i],
        next = b.rounds[i + 1],
        last = b.rounds[i - 1];
      const active = Object.values(round).reduce((a, n) => a + n, 0),
        need = Math.floor(active / 2) + 1;
      el("h3", `Round ${i + 1} · ${need} to win`, scene);
      el(
        "small",
        `${active} active · ${b.count - active} exhausted · ${b.count} cast`,
        scene,
      );
      b.candidates.forEach(({ name, look }, k) => {
        const row = el("div", "", scene);
        row.className = "tally";
        const face = el("canvas", "", row);
        face.width = face.height = 128;
        portrait(face, look);
        const col = el("div", "", row),
          value = round[k],
          delta = value - last?.[k];
        el(
          "div",
          `${name} · ${value ?? "out"}${delta > 0 ? " (+" + delta + ")" : ""}`,
          col,
        );
        const bar = el("progress", "", col);
        bar.max = active;
        bar.value = value ?? 0;
        if (follow && b.mine[i] === k) row.classList.add("picked");
      });
      if (follow) {
        const current = b.candidates[b.mine[i]],
          previous = b.candidates[b.mine[i - 1]];
        const moved =
          previous && previous !== current
            ? ` · ${previous.name} was eliminated`
            : "";
        el(
          "p",
          "Your vote: " +
            (current?.name ?? "No remaining choice (exhausted)") +
            moved,
          scene,
        );
      }
      if (next) {
        const out = Object.keys(round).find((k) => !(k in next));
        const tie =
          Object.values(round).filter((n) => n === round[out]).length > 1;
        el(
          "p",
          `${b.candidates[out].name} is out — ${tie ? "last listed among those tied for fewest votes" : "fewest votes"}. Ballots move to the next remaining choice.`,
          scene,
        );
      } else
        el(
          "h3",
          `${b.candidates[b.winner].name} wins the presidency with ${round[b.winner]} of ${active} active votes.`,
          scene,
        );
    },
    back,
  );
}

// Both surfaces use the same tap/pan/pinch arbitration. Losing either finger
// ends a pinch; the remaining finger must lift before a new tap can begin.
function gestures(canvas,handlers){
  const points=new Map();let g;
  const span=()=>{
    const [a,b]=points.values();return Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY));
  };
  function cancel(){clearTimeout(g?.timer);g=null;points.clear()}
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    if(e.button!==0||!handlers.ready())return;
    e.preventDefault();canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,e);
    if(points.size===1){
      g={x:e.clientX,y:e.clientY,zoom:handlers.zoom()};handlers.begin(g,e);
    }else if(points.size===2&&g){
      clearTimeout(g.timer);g.pinch=true;g.distance=span();handlers.release?.();
    }
  };
  canvas.onpointermove=e=>{
    if(!g||!points.has(e.pointerId))return;
    points.set(e.pointerId,e);
    if(g.pinch){if(points.size===2)handlers.scale(g.zoom*span()/g.distance);return}
    const dx=e.clientX-g.x,dy=e.clientY-g.y;
    if(!g.drag&&Math.hypot(dx,dy)<6)return;
    clearTimeout(g.timer);g.drag=true;handlers.pan(g,dx,dy);
  };
  canvas.onpointerup=canvas.onlostpointercapture=canvas.onpointercancel=e=>{
    if(!points.delete(e.pointerId)||!g)return;
    if(points.size)return;
    const tap=e.type==='pointerup'&&!g.drag&&!g.pinch&&!g.steer&&g;
    cancel();handlers.release?.();if(tap)handlers.tap(e,tap);
  };
  canvas.onwheel=e=>{
    if(!handlers.ready())return;
    e.preventDefault();handlers.scale(handlers.zoom()*Math.exp(-e.deltaY*.0014));
  };
  return cancel;
}
const surface=$('map');
let avatarTap;
function cancelAvatarTap(){clearTimeout(avatarTap);avatarTap=null}
function worldPoint(e){
  const rect=surface.getBoundingClientRect();
  return {x:view.left+(e.clientX-rect.left-surface.clientLeft)*408/surface.clientWidth/view.zoom,
    y:view.top+(e.clientY-rect.top-surface.clientTop)*surface.height/surface.clientHeight/view.zoom};
}
function onAvatar(e){
  const {x,y}=worldPoint(e),p=s.me;
  const radius=clamp(15*408/surface.clientWidth/view.zoom,11,20);
  return Math.hypot(x-(p.room?p.x*24+12:view.eyeX),y-(p.room?p.y*24+12:view.eyeY))<=radius;
}
$('recenter').onclick=recenter;
$('mapShortcut').onclick=()=>directory(true);
const cancelView=gestures(surface,{
  ready:()=>!!s&&!dialog.open,zoom:()=>view.zoom,scale:magnify,
  begin(g,e){
    g.secondTap=!!avatarTap;
    cancelAvatarTap();
    if(conversation)return;
    target=null;held='';journey=null;exploredRoute=null;
    gesture=g;g.room=s.me.room;g.startX=view.x;g.startY=view.y;
    if(mapVisible()&&onAvatar(e))g.timer=setTimeout(()=>{
      if(gesture===g&&mapVisible())g.steer=true;
    },300);
  },
  pan(g,dx,dy){
    if(conversation)return;
    if(g.steer){
      held=Math.hypot(dx,dy)<10?'':Math.abs(dx)>Math.abs(dy)?(dx>0?'ArrowRight':'ArrowLeft'):(dy>0?'ArrowDown':'ArrowUp');
      return;
    }
    view.tracking=false;
    const factor=408/surface.clientWidth/view.zoom;
    view.x=clamp(g.startX-dx*factor,view.eyeX-264,view.eyeX+264);
    view.y=clamp(g.startY-dy*factor,view.eyeY-264,view.eyeY+264);
  },
  release(){gesture=null;held=''},
  tap(e,g){
    const avatar=!conversation&&onAvatar(e);
    // Only a detached camera needs time to distinguish recenter from interaction.
    if(avatar&&!view.tracking){
      if(g.secondTap)return recenter();
      avatarTap=setTimeout(()=>tapMap(e,true),380);
    }else tapMap(e,avatar);
  }
});
function tapMap(e,avatar) {
  stop();
  if (!s || dialog.open) return;
  if (conversation) return revealTurn(Infinity);
  const {x,y}=worldPoint(e);
  const {room, mode} = s.me;
  if(room&&(x<0||x>=408||y<0||y>=240))return;
  if (room && y < 70 && x >= 130 && x <= 278) {
    return board();
  }
  if (mode !== "Live") return;
  if (!room && canSee(s.me,s.me.locker.x,3) && view.lockerHits?.some(([a,b,w,h])=>x>=a&&x<a+w&&y>=b&&y<b+h)) {
    if(atLocker())openLocker();else navigateTo('locker');
    return;
  }
  const row=y>=456 ? 22 : 3;
  const door = (row===22?south:s.doors).find(col => Math.abs(x - (col * 24 + 12)) <= 26);
  const person = [...s.students, ...s.people].find(q => q.room === room && canSee(s.me,q.x,q.y) &&
    Math.abs(x - (q.x * 24 + 12)) <= 12 && y >= q.y * 24 - 18 && y < q.y * 24 + 24);
  if (!room && y >= row*24-72 && y < row*24+7 && door !== undefined && canSee(s.me,door,row))
    target = { room, x: door, y: row, exit: "ArrowUp" };
  else if (room && y >= 219 && Math.abs(x - 204) <= 36)
    target = { room, x: 8, y: 9, exit: "ArrowDown" };
  else if (person)
    target = { room, x: person.x, y: person.y, person: person.id };
  else if (!avatar && y >= 72 && canSee(s.me,Math.floor(x/24),Math.floor(y/24)))
    target = { room, x: Math.floor(x / 24), y: Math.floor(y / 24) };
  if(target)recenter();
};