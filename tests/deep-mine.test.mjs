import assert from 'node:assert/strict';
import {readdir,readFile} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';
import worker from '../dist/server/index.js';
import {attunePickCost,deepLift,deepHiddenSlot,deepOres,deepPickaxes,deepTiers,mineBench,mineLift,mineOres,mineSites,mineTiers,rollOreTier,spawn,step} from '../public/world.js';

const sql=new DatabaseSync(':memory:');
const statements=(text,args=[])=>({
  bind:(...values)=>statements(text,values),
  first:async()=>sql.prepare(text).get(...args),
  all:async()=>({results:sql.prepare(text).all(...args)}),
  run:async()=>({meta:{changes:sql.prepare(text).run(...args).changes}}),
  execute(){
    const stmt=sql.prepare(text);
    return stmt.columns().length?{results:stmt.all(...args)}:{meta:{changes:stmt.run(...args).changes}};
  }
});
const DB={prepare:statements,batch:async commands=>{
  sql.exec('BEGIN');
  try{
    const result=commands.map(command=>command.execute());
    sql.exec('COMMIT');
    return result;
  }catch(error){sql.exec('ROLLBACK');throw error;}
}};
for(const file of (await readdir(new URL('../drizzle',import.meta.url))).sort()){
  if(file.startsWith('0015')) sql.exec("INSERT INTO profiles(id,name,coins,pickaxe) VALUES('legacy-test','Legacy',12345,8)");
  if(file.startsWith('0016')) sql.exec(`INSERT INTO orbit_veins(scope,slot,tier,hp,reward,miner)
    VALUES('legacy:mine',3,7,530,735,'legacy-test'),('legacy:deep',14,7,43210,250000,'legacy-test')`);
  sql.exec(await readFile(new URL('../drizzle/'+file,import.meta.url),'utf8'));
}
assert.deepEqual({...sql.prepare("SELECT coins,pickaxe,mine_tool,mine_attuned,mine_deep FROM profiles WHERE id='legacy-test'").get()},
  {coins:12345,pickaxe:8,mine_tool:8,mine_attuned:0,mine_deep:0});

assert.equal(sql.prepare("SELECT hp FROM orbit_veins WHERE scope='legacy:mine'").get().hp,0);
assert.equal(sql.prepare("SELECT hp FROM orbit_veins WHERE scope='legacy:deep'").get().hp,43210);
let now=1796286600000;
Date.now=()=>now;
async function api(path,body,cookie){
  const res=await worker.fetch(new Request('https://local.test/api/'+path,{method:'POST',
    headers:{'content-type':'application/json',...(cookie?{cookie}:{})},body:JSON.stringify(body)}),{DB,ORBIT_OP_ACCOUNTS:'coin_admin'});
  assert.equal(res.status,200,await res.clone().text());
  return res;
}
async function signUp(username){
  const res=await api('account/signup',{username,password:'TestingMineFixture42'});
  const player={cookie:res.headers.get('set-cookie').split(';')[0],batch:0};
  await send(player);
  return player;
}
async function send(player,event,value,advance=325){
  now+=advance;
  const res=await api('sync',{join:!player.id,id:player.id,samples:[],events:event?[[event,value]]:[],actionBatch:event?++player.batch:undefined},player.cookie);
  const {events}=await res.json();
  const get=key=>events.findLast(([kind])=>kind===key)?.[1];
  player.id??=get('welcome').id;
  player.state=get('state')[0];
  player.others=get('state').slice(1);
  return get;
}
const profile=player=>sql.prepare('SELECT p.* FROM profiles p JOIN presence s ON s.owner=p.id WHERE s.id=?').get(player.id);
function position(player,[x,z]){
  sql.prepare("UPDATE presence SET state=json_set(state,'$.x',?,'$.z',?,'$.y',0,'$.ground',json('true')) WHERE id=?").run(x,z,player.id);
}
function balance(player,coins){
  sql.prepare('UPDATE profiles SET coins=? WHERE id=?').run(coins,profile(player).id);
  sql.prepare("UPDATE presence SET state=json_set(state,'$.coins',?) WHERE id=?").run(coins,player.id);
}
const a=await signUp('mine_runner'),b=await signUp('mine_peer');
await send(a,'travel','deep');
assert.equal(a.state.mode,'hub');
await send(a,'travel','mine');
await send(b,'travel','mine');
await send(a);
assert(a.others.some(peer=>peer.id===b.id));
assert.equal(a.state.oreNodes.length,mineOres.length);
position(a,mineLift);
await send(a,'mine-lift');
assert.equal(a.state.mode,'mine');
position(a,mineBench);
balance(a,390000);
await send(a,'pick-attune');
assert.equal(profile(a).mine_attuned,0);
for(let level=2;level<=7;level++){
  await send(a,'pick-upgrade');
  assert.equal(profile(a).pickaxe,level);
}
const coins=profile(a).coins;
await send(a,'pick-attune');
assert.equal(profile(a).pickaxe,7);
assert.equal(profile(a).mine_tool,7);
assert.equal(profile(a).coins,coins-attunePickCost);
await send(a,'pick-attune');
assert.equal(profile(a).coins,coins-attunePickCost);
position(a,mineLift);
await send(a,'mine-lift');
assert.equal(a.state.mode,'deep');
assert.equal(profile(a).mine_deep,1);
assert.equal(profile(a).mine_tool,-1);
assert.equal(a.state.oreNodes.length,deepOres.length);
const secret=deepHiddenSlot;
const hidden=deepTiers.find(tier=>tier.hidden);
const hp=()=>sql.prepare('SELECT hp FROM orbit_veins WHERE slot=? AND scope=?').get(secret,'ORBIT:deep').hp;
assert.equal(hp(),100000);
position(a,deepOres[secret]);
await send(a,'mine-ore',secret);
assert.equal(hp(),100000);
await send(a,'pick-equip',-7);
assert.equal(profile(a).mine_tool,-1);
position(a,mineBench);
for(let level=2;level<=deepPickaxes.length;level++){
  await send(a,'pick-upgrade');
  assert.equal(profile(a).mine_deep,level);
}
position(a,deepOres[secret]);
await send(a,'pick-equip',0);
await send(a,'mine-ore',secret);
assert.equal(hp(),100000);
await send(a,'pick-equip',-7);
const before=profile(a).coins;
for(let i=1;i<=99;i++){
  await send(a,'mine-ore',secret);
  assert.equal(hp(),100000-i*1000,i+' hits');
  if(i===1){
    await send(a,'mine-ore',secret,20);
    assert.equal(hp(),99000);
  }
}
assert.equal(profile(a).coins,before);
await send(a,'mine-ore',secret);
assert.equal(hp(),0);
assert.equal(profile(a).coins,before+hidden.reward);
await send(a,'mine-ore',secret);
assert.equal(profile(a).coins,before+hidden.reward);
position(a,deepLift);
await send(a,'mine-lift');
assert.equal(a.state.mode,'mine');
assert.equal(profile(a).mine_tool,7);
position(a,mineLift);
await send(a,'mine-lift');
assert.equal(a.state.mode,'deep');
assert.equal(profile(a).mine_tool,-7);
assert.equal(hp(),0);
await send(a,null,null,1201000);
assert.equal(hp(),100000);
for(const mode of ['mine','deep']){
  const layout=mineSites(mode);
  assert(layout.length>=28);
  const tiers=mineTiers(mode);
  const rolls=Array.from({length:1000},(_,i)=>rollOreTier((i+.5)/1000,mode));
  tiers.forEach((tier,i)=>assert.equal(rolls.filter(value=>value===i).length,tier.weight??0));
}
const pose={};
spawn(pose,'deep');
Object.assign(pose,{x:-17,z:-20,ground:true,input:{x:0,z:-1,jump:false}});
for(let i=0;i<300;i++) step(pose,.01,now);
assert(pose.z>-23,'암벽을 걸어서 통과하면 안 됨');
console.log('PASS 이전 계정 보존, 심층 입장 차단과 7단계 강화, 진화, 곡괭이 선택, 100회 타격, 250,000코인 단일 지급, 재생성, 광맥 확률, 심층 벽 충돌');

const admin=await signUp('coin_admin'),receiver=await signUp('coin_receiver'),stranger=await signUp('coin_stranger');
assert.equal((await send(admin,'op-coins',true))('profile').opCoins,true);
assert.equal((await send(receiver,'op-coins',true))('profile')?.opCoins??false,false);
await send(admin,'friend-request','coin_receiver');
await send(receiver,'friend-answer',['coin_admin',true]);
const nonce=crypto.randomUUID();
await send(admin,'coin-transfer',['coin_receiver',250000,nonce]);
await send(admin,'coin-transfer',['coin_receiver',250000,nonce]);
assert.equal(profile(receiver).coins,250000);
assert.equal(profile(admin).coins,0);
assert.equal((await send(receiver))('profile').coins,250000);
const strangerTransfer=await send(admin,'coin-transfer',['coin_stranger',5,crypto.randomUUID()]);
assert.equal(strangerTransfer('coin-transfer').ok,false);
assert.equal(profile(stranger).coins,0);
await send(admin,'travel','mine');
position(admin,mineBench);
await send(admin,'pick-upgrade');
assert.equal(profile(admin).pickaxe,2);
assert.equal(profile(admin).coins,0);
assert.equal((await send(admin,'op-coins',false))('profile').opCoins,false);
const grant=crypto.randomUUID();
await send(receiver,'op-grant',[999,crypto.randomUUID()]);
assert.equal(profile(receiver).coins,250000);
await send(admin,'op-grant',[1900,grant]);
await send(admin,'op-grant',[1900,grant]);
assert.equal(profile(admin).coins,1900);
await send(admin,'coin-transfer',['coin_receiver',100,crypto.randomUUID()]);
assert.equal(profile(admin).coins,1800);
assert.equal(profile(receiver).coins,250100);
const invalid=await send(admin,'coin-transfer',['coin_receiver',99999999,crypto.randomUUID()]);
assert.equal(invalid('coin-transfer').ok,false);
assert.equal(profile(receiver).coins,250100);
console.log('PASS OP 허용 계정, 켜기/끄기, 운영 코인 구매와 무차감 이체, 지급 보존, 일반 이체, 친구·잔액 조건과 중복 방지');
