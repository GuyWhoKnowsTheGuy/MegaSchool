// AGPL-3.0-only · Eville, disposable student and in-memory district only.
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {chromium}=require('playwright');
const port='4487',origin='http://127.0.0.1:'+port;
(async()=>{
  const svc=spawn(process.execPath,['--import','data:text/javascript,'+encodeURIComponent(`
    globalThis.fetch=async()=>{throw Error('offline')};
    const now=Date.now,offset=Date.parse('2026-08-24T07:35:00-05:00')-now();
    Date.now=()=>now()+offset;`),'server.mjs'],{
    cwd:__dirname,env:{...process.env,PORT:port,SCHOOL_DB:':memory:',SCHOOL_PUBLIC_HOST:'',SCHOOL_INVITE:'fixture',SCHOOL_REALTIME:'1',SCHOOL_PREVIEW:'0'}
  });
  let browser;
  try{
    await Promise.race([once(svc.stdout,'data'),once(svc,'exit').then(()=>{throw Error('startup failed')})]);
    browser=await chromium.launch({channel:'chrome'});
    const p=await browser.newPage({viewport:{width:412,height:915},hasTouch:true,isMobile:true});
    const errors=[],bands=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(7000);
    const state=async(data={})=>{
      const response=await p.request.post(origin+'/play',{headers:{origin},data});
      assert.equal(response.status(),200);return response.json();
    };
    const post=async data=>(await state(data)).me;
    await post({op:'enroll',adult:true,eligibilityVersion:1,name:'Fern',look:1,invite:'fixture'});
    await post({op:'ackRegistration'});await p.goto(origin);
    const map=p.locator('#map');await map.waitFor();
    const inspect=async name=>{
      await p.waitForTimeout(350);
      const result=await map.evaluate(m=>{
        const {width:w,height:h}=m,ctx=m.getContext('2d');
        const colors=y=>new Set(new Uint32Array(ctx.getImageData(0,y,w,48).data.buffer)).size;
        return {h,aspectError:Math.abs(h-w*m.clientHeight/m.clientWidth),zoom:m.dataset.zoom,top:colors(0),bottom:colors(h-48)};
      });
      console.log(name,result);bands.push({name,...result});
      if(process.env.PS_SHOTS)await p.screenshot({path:require('node:path').join(process.env.PS_SHOTS,'viewport-'+name+'.png')});
    };
    const tap=async(dx,dy)=>{
      const [x,y]=await map.evaluate((m,[dx,dy])=>{
        const r=m.getBoundingClientRect();return [r.x+m.clientLeft+m.clientWidth*(.5+dx/m.width),r.y+m.clientTop+m.clientHeight*(.5+dy/m.height)];
      },[dx,dy]);await p.touchscreen.tap(x,y);
    };
    await inspect('crossing');
    const r=await map.boundingBox();
    await p.mouse.move(r.x+80,r.y+70);await p.mouse.down();await p.mouse.move(r.x+80,r.y+290,{steps:6});await p.mouse.up();
    await p.locator('#recenter').waitFor();await inspect('pan');
    // Compare pixels in a detached camera using this same Eville snapshot.
    // A nearby student must draw, one around a corner or too far must not.
    const visibility=await p.evaluate(async s=>{
      const {paint}=await import('/art.js');
      const canvas=document.createElement('canvas');canvas.width=408;
      const view={eyeX:204,eyeY:372,left:0,top:-148,height:600,zoom:1};
      const render=(x,y)=>{
        const students=x==null?[]:[{id:'probe',room:0,name:'Probe',mode:'NPC',look:2,x,y}];
        paint(canvas,{...s,students,people:[]},0,null,null,view);return canvas.toDataURL();
      };
      const base=render();return [[8,12],[3,9],[8,3]].map(([x,y])=>render(x,y)!==base);
    },await state());
    assert.deepEqual(visibility,[true,false,false]);await p.tap('#recenter');
    assert.equal((await post()).y,15);
    await p.locator('#recenter').waitFor({state:'hidden'});await tap(0,-216);
    for(let i=0;i<50&&(await post()).y!==6;i++)await p.waitForTimeout(80);
    assert.equal((await post()).y,6);await p.waitForTimeout(450);
    await tap(-144,-72);await p.getByText('Enter Art studio',{exact:true}).waitFor();await inspect('hall');
    await p.keyboard.press('e');await p.waitForTimeout(400);assert.equal((await post()).room,1);
    await inspect('room');await p.setViewportSize({width:390,height:844});await inspect('room390');
    await tap(0,-150);await p.waitForTimeout(250);assert.equal(await p.locator('dialog[open]').count(),0);
    await tap(0,-90);await p.locator('#personalSchedule').waitFor();await p.keyboard.press('Escape');
    await tap(0,110);await p.getByText('Enter Art studio',{exact:true}).waitFor();assert.equal((await post()).room,0);
    assert.deepEqual(errors,[]);
    for(const {name,h,aspectError,zoom,top,bottom} of bands){
      assert(h>400&&aspectError<=.51&&zoom==='1.00',name+' keeps canvas proportions and zoom');
      assert(top>=4&&bottom>=4,name+' has artwork at both vertical edges');
    }
  }finally{await browser?.close();svc.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
