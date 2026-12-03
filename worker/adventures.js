function stockMine(query,scope,now,mode){
  const slots=mineSites(mode),tiers=mineTiers(mode);
  const values=slots.map((_,slot)=>{
    const tier=mode==='deep'&&slot===deepHiddenSlot?tiers.findIndex(entry=>entry.hidden):slot<2?(mode==='deep'?0:slot):rollOreTier(Math.random(),mode);
    return [slot,tier,tiers[tier].hp,tiers[tier].reward];
  });
  // Send one compact batch parameter so larger galleries fit the per-query binding limit.
  return query(`INSERT INTO orbit_veins(scope,slot,tier,hp,reward)
    SELECT ?,json_extract(value,'$[0]'),json_extract(value,'$[1]'),json_extract(value,'$[2]'),json_extract(value,'$[3]')
    FROM json_each(?) WHERE 1
    ON CONFLICT(scope,slot) DO UPDATE SET tier=excluded.tier,hp=excluded.hp,reward=excluded.reward,
    cycle=orbit_veins.cycle+1,ready=0,miner=NULL WHERE orbit_veins.hp=0 AND orbit_veins.ready<=?`,scope,JSON.stringify(values),now);
}
async function mineAction(event,value,{p,query,account,now,room,notice,refresh,switchWorld}){
  const deep=p.mode==='deep';
  const bench=near(p,...mineBench,4);
  if(event==='mine-lift'&&p.ground){
    if(deep&&near(p,...deepLift,3)){
      if(p.mine_tool<0){
        await query('UPDATE profiles SET mine_tool=pickaxe WHERE id=? AND mine_tool<0',account).run();
        await refresh();
      }
      await switchWorld('mine',null,true,p.instance??'');
      relocate(p,mineLift[0],0,mineLift[1]+4,now);
    }else if(!deep&&near(p,...mineLift,3)){
      await refresh();
      if(p.pickaxe<7||!p.mine_attuned) return notice('7단계 심연 곡괭이를 작업대에서 알 수 없는 강화해야 해요.');
      const first=await query('UPDATE profiles SET mine_deep=1,mine_tool=-1 WHERE id=? AND mine_deep=0',account).run();
      if(!first.meta.changes&&p.mine_tool>0) await query('UPDATE profiles SET mine_tool=-mine_deep WHERE id=? AND mine_tool>0',account).run();
      await switchWorld('deep',null,true,p.instance??'');
      if(first.meta.changes) notice(attunedPickName+' → 심층 곡괭이로 진화!');
    }
    return;
  }
  if(event==='pick-equip'){
    if(value!==0&&(!mineTool(p,value)||(deep?value>0:value<0))) return notice('아직 보유하지 않은 곡괭이예요.');
    await query('UPDATE profiles SET mine_tool=? WHERE id=?',value,account).run();
    await refresh();
    return;
  }
  if(event==='pick-attune'&&bench&&!deep){
    const result=await query('UPDATE profiles SET mine_attuned=1,mine_tool=7,coins=coins-? WHERE id=? AND pickaxe>=7 AND mine_attuned=0 AND coins>=?',
      coinCost(p,attunePickCost),account,coinCost(p,attunePickCost)).run();
    await refresh();
    return notice(result.meta.changes?attunedPickName+' · 단계 유지, 심층 입장 가능':'곡괭이 단계, 특수 강화 상태와 코인을 확인해 주세요.');
  }
  if(event==='pick-upgrade'&&bench){
    const level=deep?p.mine_deep:p.pickaxe;
    const next=(deep?deepPickaxes:pickaxes)[level];
    if(deep&&!level) return;
    if(!next) return notice('곡괭이를 최고 단계까지 강화했어요.');
    const column=deep?'mine_deep':'pickaxe';
    const result=await query(`UPDATE profiles SET ${column}=${column}+1,mine_tool=?,coins=coins-? WHERE id=? AND ${column}=? AND coins>=?`,
      (level+1)*(deep?-1:1),coinCost(p,next.cost),account,level,coinCost(p,next.cost)).run();
    await refresh();
    return notice(result.meta.changes?next.name+' 강화 및 장착 완료':'강화에 필요한 코인을 확인해 주세요.');
  }
  if(event!=='mine-ore'||!Number.isInteger(value)||!p.ground||now-(p.lastPick??0)<320) return;
  const coords=mineSites(p.mode)[value];
  if(!coords||!near(p,...coords,3.1)) return;
  const tool=mineTool(p);
  if(!tool) return notice('하단 아이템바에서 곡괭이를 장착해 주세요.');
  const scope=worldScope(room,p.mode,p.instance);
  const ore=await query('SELECT tier,hp,cycle,reward FROM orbit_veins WHERE scope=? AND slot=?',scope,value).first();
  if(!ore?.hp) return;
  const tier=mineTiers(p.mode)[ore.tier];
  const level=deep?-p.mine_tool:p.mine_tool;
  if(level<tier.level) return notice(tier.name+'에는 '+(deep?'심층 ':'')+tier.level+'단계 이상의 곡괭이가 필요해요.');
  const damage=tool.damage;
  const hit=await query(`UPDATE orbit_veins SET hp=MAX(0,hp-?),ready=CASE WHEN hp<=? THEN ? ELSE 0 END,miner=?
    WHERE scope=? AND slot=? AND cycle=? AND hp>0 RETURNING hp`,
    damage,damage,now+(tier.hidden?1200000:19000+ore.tier*2800),account,scope,value,ore.cycle).first();
  if(!hit) return;
  p.lastPick=now;
  p.pickHit=value;
  if(hit.hp===0){await refresh();notice(tier.name+' 채굴 · '+ore.reward.toLocaleString('ko-KR')+'코인');}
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
  if(isMine(p.mode)) return mineAction(event,value,ctx);
  if(p.mode!=='egg'||p.won||!p.ground) return;
  if(event==='hatch-upgrade'&&near(p,...eggNest,4)){
    const cost=eggRigCost[p.hatch_rig];
    if(!cost) return notice('운반 도구가 이미 최고 단계예요.');
    const bought=await query('UPDATE profiles SET hatch_rig=hatch_rig+1,coins=coins-? WHERE id=? AND hatch_rig=? AND coins>=?',
      coinCost(p,cost),account,p.hatch_rig,coinCost(p,cost)).run();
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
