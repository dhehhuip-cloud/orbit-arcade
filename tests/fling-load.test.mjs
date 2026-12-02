import assert from 'node:assert/strict';
import { createHash,randomBytes,randomUUID } from 'node:crypto';
import { readFile,readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { Miniflare,convertV4MiniflareOptions } from 'miniflare';
import {newFlingState} from '../worker/fling-simulation.js';
import { flingPlacements } from '../public/fling-map.js';

test('24 authenticated clients can enter and synchronize the same expanded room', {timeout:30000},async t=>{
  const runtime=new Miniflare(convertV4MiniflareOptions({modules:true,scriptPath:'dist/server/index.js',compatibilityDate:'2026-12-02',
    d1Databases:{DB:'fling-load'},host:'127.0.0.1',port:0,liveReload:false}));
  t.after(()=>runtime.dispose());
  const db=await runtime.getD1Database('DB');
  for(const name of (await readdir('drizzle')).sort()){
    const sql=await readFile('drizzle/'+name,'utf8');
    for(const part of sql.split('--> statement-breakpoint').map(value=>value.trim()).filter(Boolean)) await db.prepare(part).run();
  }
  const statements=[];
  const clients=Array.from({length:24},(_,index)=>{
    const token=randomBytes(32).toString('hex'), id=randomUUID(), username='flingload'+index;
    const digest=createHash('sha256').update(token).digest('hex');
    statements.push(db.prepare('INSERT INTO profiles(id,name) VALUES(?,?)').bind(id,username));
    statements.push(db.prepare('INSERT INTO orbit_accounts(username,profile_id,salt,password_hash) VALUES(?,?,?,?)').bind(username,id,'fixture','fixture'));
    statements.push(db.prepare('INSERT INTO orbit_sessions(digest,profile_id) VALUES(?,?)').bind(digest,id));
    return {token};
  });
  await db.batch(statements);
  const url=new URL('/api/sync',await runtime.ready);
  const times=[];
  async function sync(client,payload={}) {
    const started=performance.now();
    const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Cookie:'orbit_account='+client.token},
      body:JSON.stringify({id:client.id,samples:[],flingRevision:client.revision,...payload})});
    assert.equal(response.status,200);
    const {events}=await response.json();
    times.push(performance.now()-started);
    const result=Object.fromEntries(events);
    if(result['fling-state']) client.revision=result['fling-state'].revision;
    return result;
  }
  await Promise.all(clients.map(async client=>{client.id=(await sync(client,{join:true})).welcome.id;}));
  assert.equal(new Set(clients.map(client=>client.id)).size,24);
  const sessions=await Promise.all(clients.map(client=>sync(client,{events:[['travel','fling']],actionBatch:1})));
  assert(sessions.every(session=>session.state[0].mode==='fling'));
  const scope=sessions[0]['fling-state'].scope;
  assert(sessions.every(session=>session['fling-state'].scope===scope));
  for(let round=0;round<6;round++){
    await Promise.all(clients.map(async client=>{
      const state=await sync(client);
      const props=state['fling-state']?.objects;
      if(props) {
        assert.equal(props.length,flingPlacements.length);
        assert(props.every(row=>row.every(Number.isFinite)));
      }
    }));
  }
  const room=await db.prepare('SELECT revision,state FROM orbit_fling_rooms WHERE scope=?').bind(scope).first();
  assert(room.revision>=1);
  assert.equal(JSON.parse(room.state).objects.length,flingPlacements.length);
  assert.equal((await db.prepare("SELECT COUNT(*) AS count FROM presence WHERE json_extract(state,'$.mode')='fling'").first()).count,24);
  times.sort((a,b)=>a-b);
  t.diagnostic(`Local Worker/D1, ${times.length} HTTP requests, median ${times[Math.floor(times.length/2)].toFixed(1)}ms, p95 ${times[Math.ceil(times.length*.95)-1].toFixed(1)}ms`);

  const [one,two]=clients;
  for(const connection of [one,two]){
    await db.prepare("UPDATE presence SET state=json_set(state,'$.x',-2,'$.y',0,'$.z',13,'$.ground',json('true')) WHERE id=?")
      .bind(connection.id).run();
    connection.batch=1;
  }
  async function lagged(connection,delayMs,options) {
    await delay(delayMs/2);
    const result=await sync(connection,options);
    await delay(delayMs/2);
    return result;
  }
  const pose=[0,Math.atan2(-1.05,3)];
  async function snapshot() {
    const row=await db.prepare('SELECT state FROM orbit_fling_rooms WHERE scope=?').bind(scope).first();
    return JSON.parse(row.state);
  }
  for(const latency of [20,50,100,200]){
    await db.prepare('UPDATE orbit_fling_rooms SET revision=revision+1,updated=?,state=? WHERE scope=?')
      .bind(Date.now(),JSON.stringify(newFlingState()),scope).run();
    await Promise.all([one,two].map(connection=>lagged(connection,latency,{
      actionBatch:++connection.batch,events:[['fling-grab',pose]]
    })));
    const held=await snapshot();
    const owners=Object.entries(held.holds).filter(([,hold])=>hold.id===0);
    assert.equal(owners.length,1,`exclusive ownership with ${latency}ms delay`);
    const owner=owners[0][0]===one.id?one:two;
    const observer=owner===one?two:one;
    const command={actionBatch:++owner.batch,events:[['fling-throw',[0,.38]]]};
    await lagged(owner,latency,command);
    await lagged(owner,latency,command); // Simulate resending an unacknowledged action batch.
    const released=await snapshot();
    assert.equal(released.holds[owner.id],undefined);
    assert(released.objects[0][9]<-5,`throw survives ${latency}ms delay and replay`);
    const observed=await lagged(observer,latency,{flingRevision:-1});
    assert.equal(observed['fling-state'].holds[owner.id],undefined);
    assert(observed['fling-state'].objects[0][2]<held.objects[0][2]);
    t.diagnostic(`PASS under ${latency}ms injected round-trip delay`);
  }
});
