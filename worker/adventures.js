function stockMine(query,scope,now){
  const values=mineOres.flatMap((_,slot)=>{
    const tier=slot<2?slot:rollOreTier(Math.random());
    return [scope,slot,tier,oreTiers[tier].hp,oreTiers[tier].reward];
  });
  return query(`INSERT INTO orbit_veins(scope,slot,tier,hp,reward) VALUES ${mineOres.map(()=>'(?,?,?,?,?)').join(',')}
    ON CONFLICT(scope,slot) DO UPDATE SET tier=excluded.tier,hp=excluded.hp,reward=excluded.reward,
    cycle=orbit_veins.cycle+1,ready=0,miner=NULL WHERE orbit_veins.hp=0 AND orbit_veins.ready<=?`,...values,now);
}
async function dropEgg(p,query,scope,now){
  if(p.eggCarry<0) return;
  const slot=p.eggCarry;
  await query('INSERT INTO orbit_egg_drops(scope,id,slot,x,z,expires) VALUES(?,?,?,?,?,?)',
    scope,crypto.randomUUID(),slot,p.x,p.z,now+23000).run();
  p.eggCarry=-1;
}
async function adventureAction(event,value,ctx){
  const {p,query,account,now,room,notice,refresh}=ctx;
  const scope=worldScope(room,p.mode,p.instance);
  if(event==='pick-upgrade'&&p.mode==='mine'&&near(p,...mineBench,4)){
    const next=pickaxes[p.pickaxe];
    if(!next) return notice('곡괭이를 최고 단계까지 강화했어요.');
    const result=await query('UPDATE profiles SET pickaxe=pickaxe+1,coins=coins-? WHERE id=? AND pickaxe=? AND coins>=?',
      next.cost,account,p.pickaxe,next.cost).run();
    await refresh();
    return notice(result.meta.changes?next.name+' 강화 완료':'강화에 필요한 코인을 확인해 주세요.');
  }
  if(event==='mine-ore'&&p.mode==='mine'&&Number.isInteger(value)&&p.ground&&now-(p.lastPick??0)>=320){
    const coords=mineOres[value];
    if(!coords||!near(p,...coords,3.1)) return;
    const ore=await query('SELECT tier,hp,cycle FROM orbit_veins WHERE scope=? AND slot=?',scope,value).first();
    if(!ore?.hp) return;
    const tier=oreTiers[ore.tier];
    if(p.pickaxe<tier.level) return notice(tier.name+' 광석에는 '+tier.level+'단계 이상의 곡괭이가 필요해요.');
    const damage=pickaxes[p.pickaxe-1]?.damage??pickaxes[0].damage;
    const hit=await query(`UPDATE orbit_veins SET hp=MAX(0,hp-?),ready=CASE WHEN hp<=? THEN ? ELSE 0 END,miner=?
      WHERE scope=? AND slot=? AND cycle=? AND hp>0 RETURNING hp`,
      damage,damage,now+19000+ore.tier*2800,account,scope,value,ore.cycle).first();
    if(!hit) return;
    p.lastPick=now;
    p.pickHit=value;
    if(hit.hp===0){await refresh();notice(tier.name+' 광석 채굴 · '+tier.reward+'코인');}
    return;
  }
  if(p.mode!=='egg'||p.won||!p.ground) return;
  if(event==='hatch-upgrade'&&near(p,...eggNest,4)){
    const cost=eggRigCost[p.hatch_rig];
    if(!cost) return notice('운반 도구가 이미 최고 단계예요.');
    const bought=await query('UPDATE profiles SET hatch_rig=hatch_rig+1,coins=coins-? WHERE id=? AND hatch_rig=? AND coins>=?',
      cost,account,p.hatch_rig,cost).run();
    await refresh();
    return notice(bought.meta.changes?'운반 장비를 강화했어요.':'코인이 부족하거나 이미 강화됐어요.');
  }
  if(event==='hatch-income'&&near(p,...eggNest,4)&&p.egg_collection){
    const types=eggKinds.filter((_,i)=>p.egg_collection&(1<<i)).length;
    const pay=types*3;
    const claimed=await query('UPDATE profiles SET hatch_bonus=?,coins=coins+? WHERE id=? AND hatch_bonus<=?',
      now,pay,account,now-60000).run();
    await refresh();
    return notice(claimed.meta.changes?'보육소 수익 · '+pay+'코인':'수익은 1분에 한 번 받을 수 있어요.');
  }
  if(event==='egg-drop'&&p.eggCarry>=0&&!near(p,...eggNest,4)){
    await dropEgg(p,query,scope,now);
    return notice('이 알은 가까이 있는 플레이어가 가져갈 수 있어요.');
  }
  if(event==='egg-claim'&&p.eggCarry<0&&!p.eggHatch&&typeof value==='string'&&sessionFormat.test(value)){
    const drop=await query('SELECT slot,x,z FROM orbit_egg_drops WHERE scope=? AND id=? AND expires>?',scope,value,now).first();
    if(!drop||!near(p,drop.x,drop.z,2.3)||(p.mask&(1<<drop.slot))) return;
    const carried=await query('DELETE FROM orbit_egg_drops WHERE scope=? AND id=? AND expires>? RETURNING slot',scope,value,now).first();
    if(carried){p.eggCarry=carried.slot;notice('떨어진 '+eggKinds[carried.slot].tier+' 알을 주웠어요.');}
    return;
  }
  if(event==='egg-action'&&!p.eggHatch){
    if(p.eggCarry>=0&&near(p,...eggNest,3)){
      const slot=p.eggCarry;
      p.eggCarry=-1;
      p.eggHatch={slot,ready:now+Math.round(eggKinds[slot].hatch/(1+.24*(p.hatch_rig-1)))};
      return notice('부화가 시작됐어요.');
    }
    if(p.eggCarry<0){
      const slot=eggSites.findIndex(([x,z],i)=>!(p.mask&(1<<i))&&near(p,x,z,2.25));
      if(slot>=0){p.eggCarry=slot;notice(eggKinds[slot].tier+' 알을 발견했어요. 보육소로 운반하세요.');}
    }
  }
}
async function tickEgg(ctx){
  const {p,query,account,now,room,notice,refresh,win}=ctx;
  if(p.eggHatch?.ready<=now){
    const slot=p.eggHatch.slot;
    const saved=await query('INSERT OR IGNORE INTO orbit_hatches(owner,run,slot,pay) VALUES(?,?,?,?)',
      account,p.started,slot,eggKinds[slot].coin).run();
    p.eggHatch=null;
    p.mask|=1<<slot;
    if(saved.meta.changes) await refresh();
    if(p.mask===eggGoal) win();
    else if(saved.meta.changes) notice(eggHatchlings[slot]+' 부화 · '+eggKinds[slot].coin+'코인');
  }
  if(p.eggCarry>=0&&p.y<.8&&!near(p,...eggNest,5)&&eggWatchers.some((_,i)=>near(p,...eggWatcherPosition(i,now/1000),1.45))){
    await dropEgg(p,query,worldScope(room,'egg',p.instance),now);
    notice('수호 드론에 걸려 알을 떨어뜨렸어요.');
  }
}
