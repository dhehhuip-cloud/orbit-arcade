import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {readFile,readdir} from 'node:fs/promises';
import {chromium} from 'playwright-core';
import {Miniflare,convertV4MiniflareOptions} from 'miniflare';
const root=fileURLToPath(new URL('..',import.meta.url));
const mf=new Miniflare(convertV4MiniflareOptions({modules:true,scriptPath:join(root,'dist/server/index.js'),
  compatibilityDate:'2026-12-02',d1Databases:{DB:'fling-test'},host:'127.0.0.1',port:0,liveReload:false}));
let browser;
const failures=[];
const apiReplies=new Map();
const reloading=new Set();
async function register(context,name){
  const page=await context.newPage();
  page.on('pageerror',error=>failures.push(error.message));
  page.on('response',async response=>{
    if(!response.url().endsWith('/api/sync'))return;
    if(!response.ok()){if(!reloading.has(name)) failures.push('sync '+response.status());return;}
    try{
      const {events}=await response.json();
      if(!apiReplies.has(name)) apiReplies.set(name,{});
      const current=apiReplies.get(name);
      for(const [key,value] of events) current[key]=value;
    }catch(error){if(!page.isClosed()&&!reloading.has(name)) failures.push(error.message);}
  });
  await page.goto(String(await mf.ready));
  await page.locator('#gate-signup').click();
  await page.locator('[name="username"]').fill(name);
  await page.locator('[name="password"]').fill('FlingFixture39');
  await page.locator('#account-submit').click();
  await page.locator('[data-game="fling"]').click();
  await page.locator('#play').click();
  await page.locator('#viewport[data-mode="fling"] canvas').waitFor();
  assert.equal(await page.locator('#graphics-status').isHidden(),true);
  return page;
}
async function until(f,timeout=15000){
  const start=Date.now();
  while(!f()){
    if(Date.now()-start>timeout) throw Error('Waiting for replicated game state timed out');
    await new Promise(resolve=>setTimeout(resolve,80));
  }
}
try{
  const db=await mf.getD1Database('DB');
  for(const name of (await readdir(join(root,'drizzle'))).sort()){
    const sql=await readFile(join(root,'drizzle',name),'utf8');
    for(const part of sql.split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean)) await db.prepare(part).run();
  }
  browser=await chromium.launch({executablePath:process.env.ORBIT_CHROMIUM??'/usr/bin/chromium',headless:true,
    args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--no-sandbox']});
  const pc=await browser.newContext({viewport:{width:1024,height:700}});
  const mobile=await browser.newContext({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const a=await register(pc,'FlingDesktop');
  a.setDefaultTimeout(9500);
  const b=await register(mobile,'FlingMobile');
  b.setDefaultTimeout(9500);
  const A=()=>apiReplies.get('FlingDesktop');
  const B=()=>apiReplies.get('FlingMobile');
  await until(()=>!!A()?.['fling-state']&&!!B()?.['fling-state']);
  const aID=A().welcome.id,bID=B().welcome.id;
  if(process.env.ORBIT_FLING_SCREENSHOT){
    await a.bringToFront();
    await a.keyboard.press('p');
    await a.locator('#photo-bar').waitFor();
    await a.keyboard.down('Space');
    await a.waitForTimeout(850);
    await a.keyboard.up('Space');
    await a.locator('#viewport canvas').screenshot({path:process.env.ORBIT_FLING_SCREENSHOT,
      style:'.world > :not(#viewport){visibility:hidden!important}'});
    await a.keyboard.press('p');
  }
  assert(A().state.some(p=>p.id===bID));
  if(process.env.ORBIT_FLING_BENCHMARK){
    await a.bringToFront();
    console.log('Software WebGL desktop frame times',await a.evaluate(()=>new Promise(resolve=>{
      const frames=[];let previous;
      function tick(time){
        if(previous) frames.push(time-previous);
        previous=time;
        if(frames.length<100) requestAnimationFrame(tick);
        else {
          frames.sort((a,b)=>a-b);
          resolve({medianMs:frames[50],p95Ms:frames[94],maxMs:frames.at(-1)});
        }
      }
      requestAnimationFrame(tick);
    })));
  }
  assert.equal(A()['fling-state'].scope,B()['fling-state'].scope);
  async function place(id,x,z){
    await db.prepare("UPDATE presence SET state=json_set(state,'$.x',?,'$.z',?,'$.ground',json('true'),'$.y',0) WHERE id=?").bind(x,z,id).run();
  }
  await place(aID,-2,15.5);
  await a.bringToFront();
  await until(()=>Math.abs(A().state[0].z-15.5)<.002);
  await a.keyboard.press('e');
  await until(()=>A()['fling-state'].holds[aID]?.id===0);
  await until(()=>B()['fling-state'].holds[aID]?.id===0);
  const initial=A()['fling-state'].objects[0][2];
  await a.mouse.move(512,330);
  await a.mouse.click(512,330,{button:'right'});
  await until(()=>!A()['fling-state'].holds[aID]&&A()['fling-state'].objects[0][2]<initial-.18);
  await until(()=>!B()['fling-state'].holds[aID]&&B()['fling-state'].objects[0][2]<initial-.18);
  assert(A().profile.fling_progress&1);
  assert(A().profile.fling_progress&2);
  await a.keyboard.press('v');
  assert.match(await a.locator('#view-toggle').textContent(),/3인칭/);
  await a.keyboard.press('Escape');
  await a.locator('#world-menu[open]').waitFor();
  await a.locator('#fling-help-open').click();
  assert.equal(await a.locator('#fling-milestones li').count(),6);
  await a.locator('#fling-help-close').click();
  await b.bringToFront();
  await place(bID,2,14.1);
  await until(()=>Math.abs(B().state[0].z-14.1)<.002);
  await b.locator('#fling-action').tap();
  await until(()=>B()['fling-state'].holds[bID]?.id===1);
  await b.locator('#fling-far').tap();
  await b.locator('#fling-throw').tap();
  await until(()=>!B()['fling-state'].holds[bID]);
  const hit=b.locator('#fling-safe');
  await hit.tap();
  await until(()=>B().state[0].flingSafe===false);
  await a.bringToFront();
  await a.locator('#fling-safe').click();
  await until(()=>A().state[0].flingSafe===false);
  await place(aID,0,10.5);
  await place(bID,0,5);
  await until(()=>Math.abs(A().state[0].z-10.5)<.002&&Math.abs(B().state[0].z-5)<.002);
  await a.keyboard.press('e');
  await until(()=>A()['fling-state'].holds[aID]?.id===bID);
  await until(()=>B().state[0].flingRecover&&B()['fling-state'].dolls[bID]?.parts.length===6);
  await b.bringToFront();
  await b.locator('#fling-safe').tap();
  await until(()=>!B().state[0].flingRecover&&!B()['fling-state'].holds[aID]);
  await until(()=>B().state.some(peer=>peer.id===aID&&peer.mode==='fling'));
  await b.locator('#fling-peer-hud').tap();
  await b.locator('#fling-peers[open]').waitFor();
  await b.getByRole('button',{name:'잡기 차단',exact:true}).tap();
  await until(()=>B().notice?.includes('차단했어요'));
  await b.getByRole('button',{name:'신고',exact:true}).tap();
  await until(()=>B().notice?.includes('신고를 접수'));
  assert.equal((await db.prepare('SELECT COUNT(*) AS count FROM orbit_fling_blocks').first()).count,1);
  assert.equal((await db.prepare('SELECT COUNT(*) AS count FROM orbit_fling_reports').first()).count,1);
  const stick=await b.locator('#fling-stick').boundingBox();
  assert(stick?.width>60);
  const pointer=await mobile.newCDPSession(b);
  const point={x:stick.x+stick.width/2,y:stick.y+stick.height*.13};
  const beforeMove=B().state[0].z;
  await pointer.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
  await until(()=>B().state[0].z<beforeMove-.35);
  await pointer.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await b.locator('#hub').tap();
  await b.locator('[data-game="coast"]').waitFor();
  reloading.add('FlingMobile');
  await b.reload();
  await b.locator('[data-game="fling"]').waitFor();
  assert.equal(await b.locator('#welcome-gate').isHidden(),true);
  assert.deepEqual(failures,[]);
  console.log('PASS 2 real Chromium sessions including mobile layout, signup and persistence, hub, shared grab and throw, mobile buttons, ragdoll escape, safety, joystick, help, camera mode and exit');
}catch(error){
  for(const [name,data] of apiReplies) console.log(name,{p:data.state?.[0]?.mode,pose:data.state?.[0]&&[data.state[0].x,data.state[0].y,data.state[0].z],notice:data.notice,hold:data['fling-state']?.holds});
  console.log(failures);
  throw error;
}finally{
  await browser?.close();
  await mf.dispose();
}
