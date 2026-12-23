import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
import {makeVerifier} from './admin.mjs';
import assert from 'node:assert/strict';
const password=randomBytes(20).toString('hex');
const url='http://127.0.0.1:4299';
const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'4299',SCHOOL_PUBLIC_HOST:'',SCHOOL_INVITE:'fixture',SCHOOL_DB:':memory:',SCHOOL_ADMIN_HASH:await makeVerifier(password)}});
let browser;
try {
  await once(child.stdout,'data');
  (await import('node:fs')).mkdirSync('data',{recursive:true});
  browser=await chromium.launch({channel:'chrome'});
  async function open(path){
    const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
    p.setDefaultTimeout(6000);
    p.on('pageerror',e=>console.error(e.message));
    p.on('dialog',d=>d.accept());
    await p.goto(path);return p;
  }
  const tap=(p,name)=>p.getByRole('button',{name,exact:true}).tap();
  const a=await open(url+'/admin');
  await a.getByLabel('Password').fill(password);await tap(a,'Sign in');
  const school='Test Private School 1';
  await tap(a,school);await a.reload();await tap(a,'Invite someone');
  await a.getByRole('button',{name:'Invite guardian',exact:true}).waitFor();
  await a.screenshot({path:'data/private-admin.png'});
  await tap(a,'Invite guardian');
  await a.locator('canvas').waitFor();await a.screenshot({path:'data/qr-demo.png'});
  assert.ok(await a.locator('article').first().innerText().then(t=>t.includes(school)),'QR must identify its school');
  const invite=await a.getByLabel('One-time link').inputValue();
  const g=await open(invite);
  await g.getByLabel('Nickname').fill('Oak');
  await g.screenshot({path:'data/private-entry.png'});
  await g.locator('[type=checkbox]').check();await tap(g,'Request admission');
  await g.getByText(/Awaiting approval/).waitFor();

  async function admit(p,name){
    if(name==='Acorn'){
      await tap(a,'Home');await tap(a,'Admissions');await tap(a,'Review Acorn');
    }
    await a.getByRole('button',{name:'Approve '+name,exact:true}).waitFor();
    assert.equal(await a.locator('canvas').count(),0);
    await a.getByRole('checkbox').check();await tap(a,'Approve '+name);
    await tap(p,'Skip intro');
    await p.getByText(/Test Private School 1/).last().waitFor();
    await tap(p,'OK');await tap(p,'Phone');
    assert.equal(await p.getByText('Schoolverse',{exact:true}).count(),0);
    assert.equal(await p.getByText('Billing',{exact:true}).count(),0);
  }
  await admit(g,'Oak');await g.getByText('My Children',{exact:true}).waitFor();
  assert.equal(await g.locator('.phoneTop span').first().innerText(),'PRIVATE');
  await g.screenshot({path:'data/private-phone.png'});await tap(g,'My Children');
  await tap(g,'Authorize a child');
  await g.getByLabel('Child nickname').fill('Acorn');await g.getByLabel('Electronic signature').fill('Demo Parent');
  for(const box of await g.locator('[type=checkbox]').all())await box.check();
  await tap(g,'Submit consent');await g.getByText(/Awaiting verification/).waitFor();
  await tap(a,'Home');await tap(a,'Guardian verification');await tap(a,'Review Acorn');await a.getByRole('checkbox').check();await tap(a,'Verify Acorn');await a.getByText('Guardian verified').waitFor();await tap(g,'Refresh');await tap(g,'Invite Acorn');
  const kid=await open(await g.getByLabel('One-time link').inputValue());
  await kid.locator('[type=checkbox]').check();await tap(kid,'Request admission');
  await kid.getByText(/Awaiting approval/).waitFor();await admit(kid,'Acorn');
  assert.equal(await kid.getByText('My Children',{exact:true}).count(),0);
  await tap(g,'Refresh');await tap(g,'Suspend');await kid.getByText(/Suspended/).waitFor();
  await tap(g,'Resume');await tap(kid,'Check admission');await tap(kid,'Enter school');await kid.locator('#play').waitFor();
  await tap(g,'Withdraw consent');await kid.getByText(/Access unavailable/).waitFor();
  await tap(a,'More');await tap(a,'Sign out');assert.equal(await a.locator('canvas').count(),0);
  console.log('Passed: administrator → guardian → child, private gameplay, suspension, resume, withdrawal');
} finally {child.kill();await browser?.close()}