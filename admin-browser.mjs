import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';
import {makeVerifier} from './admin.mjs';
import assert from 'node:assert/strict';
const password=randomBytes(20).toString('hex');
const url='http://127.0.0.1:4297';
const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:'4297',SCHOOL_PUBLIC_HOST:'',SCHOOL_INVITE:'fixture',SCHOOL_DB:':memory:',SCHOOL_ADMIN_HASH:await makeVerifier(password)}});
let browser;
try {
  await once(child.stdout,'data');
  for (const name of ['Jerome','Fern']) {
    const r=await fetch(url+'/play',{method:'POST',headers:{origin:url,'content-type':'application/json'},body:JSON.stringify({op:'enroll',adult:true,eligibilityVersion:1,invite:'fixture',name,look:1})});
    assert.equal(r.status,200);
  }
  browser=await chromium.launch({channel:"chrome"});
  const page=await browser.newPage({viewport:{width:360,height:760}});
  page.setDefaultTimeout(5000);
  await page.goto(url+'/admin');
  await page.getByLabel('Password').fill(password);
  await page.getByText('Sign in',{exact:true}).click();
  await page.getByText(/Fern/).waitFor();
  await page.getByLabel('Find student').fill('jero');
  assert.equal(await page.locator('summary').count(),1);
  await page.getByText(/Jerome/).click();
  await page.getByText('Balance: -200 FED').waitFor();
  await page.getByText(/due on Day 31/).waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await page.reload();await page.getByText(/Jerome/).waitFor();
  await page.getByText('Sign out').click();
  await page.getByLabel('Password').waitFor();
  await page.reload();await page.getByLabel('Password').waitFor();
  assert.equal(await page.locator('summary').count(),0);
  console.log('Mobile admin sign in, search, fee, reload and logout passed');
} finally {child.kill();await browser?.close();}
