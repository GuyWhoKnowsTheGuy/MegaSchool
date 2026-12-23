const $ = selector => document.querySelector(selector);
const form = $('form'), panel = $('section'), search = $('input[type=search]');
const results = $('#results'), statusLine = $('[role=status]'), password = $('input[type=password]');
const usd = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
let rows = [], generation = 0, timer;
function clear() {
  generation++;
  clearTimeout(timer);
  rows = [];
  results.replaceChildren();
  $("#private").replaceChildren();
  search.value = password.value = statusLine.textContent = '';
  panel.hidden = form.hidden = true;
}
function render() {
  results.replaceChildren();
  const q = search.value.trim().toLowerCase();
  for (const p of rows) {
    if (!p.name.toLowerCase().includes(q) && String(p.id) !== q.replace(/^#/,'')) continue;
    const card = document.createElement('details');
    function line(tag,text) {
      const node = document.createElement(tag);
      node.textContent = text;
      card.append(node);
    }
    line('summary',`${p.name} · #${p.id} · Grade ${p.grade}`);
    line('strong',p.balance == null ? 'No balance recorded' : `Balance: ${usd.format(p.balance)}`);
    line('p',!p.fee ? 'No registration fee recorded' : `Registration: ${usd.format(p.fee)} · ${p.balance < 0 ? usd.format(-p.balance)+' due on Day '+p.dueDay : 'Paid'}`);
    if (p.fee) line('p',p.acknowledged ? 'Notice acknowledged' : 'Notice not acknowledged');
    line('strong','Recent activity');
    line('p',`Control: ${p.mode === 'AI' ? 'Auto' : p.mode}`);
    for (const a of p.activity) line('p',`Day ${a.day} · ${a.type} · ${a.actor === 'AI' ? 'Auto' : a.actor}`);
    if (!p.activity.length) line('p','No recorded activity.');
    results.append(card);
  }
  if (!results.childElementCount) results.textContent = 'No students found.';
}
const post = (path,body) => fetch('/admin/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
async function load(action) {
  const value = password.value;
  clear();
  const current = generation;
  try {
    if (action) {
      const r = await post(action,action === 'login' ? {password:value} : {});
      if (current !== generation) return;
      if (!r.ok) throw Error(r.status === 429 ? 'Please wait a minute before trying again.' : r.status === 401 ? 'Incorrect password.' : 'Admin unavailable.');
      if (action === 'logout') { form.hidden = false; return; }
    }
    const r = await fetch('/admin/students');
    if (current !== generation) return;
    if (r.status === 401) { form.hidden = false; return; }
    if (!r.ok) throw Error('Admin unavailable.');
    const data = await r.json();
    if (current !== generation) return;
    rows = data;
    panel.hidden = false;
    render();
    import('/private.js').then(({directory})=>{if(current===generation)return directory()}).catch(()=>{if(current===generation)statusLine.textContent='Private schools unavailable. Refresh to retry.'});
    timer = setTimeout(()=>{clear();form.hidden=false;},30*60000);
  } catch (e) {
    if (current !== generation) return;
    form.hidden = false;
    statusLine.textContent = action === 'logout' ? 'Sign out not confirmed. Reconnect and retry.' : e.message;
  }
}
form.onsubmit = e => {e.preventDefault();load('login');};
$('#logout').onclick = ()=>load('logout');
$('#refresh').onclick = ()=>load();
search.oninput = render;
window.onpagehide = clear;
window.onpageshow = ()=>load();