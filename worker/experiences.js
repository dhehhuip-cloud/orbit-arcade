const activeParty=(query,account)=>query(
  'SELECT p.* FROM orbit_party_members m JOIN orbit_parties p ON p.id=m.party WHERE m.account=?',account).first();
const experienceState=(p,now)=>({
  instance:p.instance??'',ride:p.ride??0,passenger:p.passenger??null,heading:p.heading??Math.PI,
  secretArea:p.secretArea??0,clues:p.clues??0,raceIndex:p.raceIndex??0,finishMs:p.finishMs??0,
  castAt:p.castAt??0,sitting:!!p.sitting,decor:p.decor??0,firework:p.firework??0,
  elapsed:now-p.started
});

async function partyInfo(query,account,party,now,room){
  const invites=await query(`SELECT i.party AS id, a.name FROM orbit_party_invites i
    JOIN orbit_parties p ON p.id=i.party JOIN profiles a ON a.id=p.leader
    WHERE i.guest=? AND i.expires>? LIMIT 12`,account,now).all();
  const members=party?await query(`SELECT a.name, m.account=p.leader AS leader
    FROM orbit_party_members m JOIN profiles a ON a.id=m.account JOIN orbit_parties p ON p.id=m.party
    WHERE m.party=? ORDER BY leader DESC,a.name`,party.id).all():{results:[]};
  const candidates=await query(`SELECT s.id,a.name FROM presence s JOIN profiles a ON a.id=s.owner
    WHERE s.owner<>? AND s.updated>? AND EXISTS(SELECT 1 FROM friends f JOIN friends b ON b.owner=f.friend AND b.friend=f.owner WHERE f.owner=? AND f.friend=s.owner)
    AND NOT EXISTS(SELECT 1 FROM orbit_party_members m WHERE m.account=s.owner)
    GROUP BY s.owner ORDER BY s.updated DESC LIMIT 24`,account,now-6500,account).all();
  return {leader:party?.leader===account,members:members.results,invites:invites.results,candidates:candidates.results};
}

async function partyAction(event,value,ctx){
  const {query,account,now,db,room,notice}=ctx;
  const party=ctx.party;
  if(event==='party-create'&&!party){
    const key=crypto.randomUUID();
    await db.batch([
      query('INSERT INTO orbit_parties(id,leader) VALUES(?,?)',key,account),
      query('INSERT INTO orbit_party_members(account,party) VALUES(?,?)',account,key)
    ]);
  }
  if(event==='party-invite'&&party?.leader===account&&typeof value==='string'&&sessionFormat.test(value)){
    const target=await query(`SELECT s.owner FROM presence s WHERE s.id=? AND s.updated>? AND s.owner<>?
      AND (s.room=? OR EXISTS (SELECT 1 FROM friends f WHERE f.owner=? AND f.friend=s.owner))
      AND NOT EXISTS(SELECT 1 FROM orbit_party_members m WHERE m.account=s.owner)`,
      value,now-4000,account,room,account).first();
    if(target){
      await query(`INSERT INTO orbit_party_invites(guest,party,expires) VALUES(?,?,?)
        ON CONFLICT(guest,party) DO UPDATE SET expires=excluded.expires`,target.owner,party.id,now+180000).run();
      notice('파티 초대를 보냈어요.');
    }
  }
  if(event==='party-accept'&&!party&&typeof value==='string'&&sessionFormat.test(value)){
    const result=await query(`INSERT OR IGNORE INTO orbit_party_members(account,party)
      SELECT i.guest,i.party FROM orbit_party_invites i JOIN orbit_parties p ON p.id=i.party
      WHERE i.guest=? AND i.party=? AND i.expires>? AND
      (SELECT COUNT(*) FROM orbit_party_members m WHERE m.party=i.party)<10`,account,value,now).run();
    if(result.meta.changes) await query('DELETE FROM orbit_party_invites WHERE guest=?',account).run();
    else notice('초대가 만료됐거나 파티가 가득 찼어요.');
  }
  if(event==='party-leave'&&party){
    if(party.leader===account) await db.batch([
      query('DELETE FROM orbit_party_invites WHERE party=?',party.id),
      query('DELETE FROM orbit_party_members WHERE party=?',party.id),
      query('DELETE FROM orbit_parties WHERE id=?',party.id)
    ]);
    else await query('DELETE FROM orbit_party_members WHERE account=?',account).run();
  }
  if(event==='party-arena'&&party?.leader===account){
    const size=arenaSize(value);
    const count=await query('SELECT COUNT(*) AS n FROM orbit_party_members WHERE party=?',party.id).first();
    if(count.n>size*2) return notice('현재 파티 인원에 맞춰 팀 규모를 더 크게 선택하세요.');
    await query("UPDATE orbit_parties SET mode='arena',arena_size=?,revision=MAX(revision+1,?) WHERE id=?",size,now,party.id).run();
  }
  if(event==='party-go'&&party?.leader===account&&modes.includes(value)){
    await query('UPDATE orbit_parties SET mode=?,revision=MAX(revision+1,?) WHERE id=?',value,now,party.id).run();
  }
  ctx.party=await activeParty(query,account);
}

async function experienceAction(event,value,ctx){
  const {p,account,query,now,events,notice,refresh,win,houseOwner,room}=ctx;
  if(event==='vehicle'&&Number.isInteger(value)&&vehicles[value]){
    if(p.mode!=='coast'&&p.mode!=='race'&&p.mode!=='hub') return;
    if(p.secretArea||p.passenger||p.sitting) return notice('내린 상태에서 탈것을 선택하세요.');
    const item=vehicles[value],bit=1<<value;
    const result=await query(`UPDATE profiles SET coins=coins-?,vehicles=vehicles|?
      WHERE id=? AND (vehicles & ?)=0 AND coins>=?`,coinCost(p,item.price),bit,account,bit,coinCost(p,item.price)).run();
    if(result.meta.changes) notice(item.name+' 구매 완료');
    const data=await refresh();
    if(!(data.vehicles&bit)) return notice('코인이 부족해요.');
    if(p.mode!=='hub'&&!(p.mode==='race'&&now>=p.started)){
      p.ride=value+1;
      p.signal=0;
      p.driveSpeed=0;
      p.brakeAt=0;
      p.gesture=null;
      p.highFiveWant=null;
    }
  }
  if(event==='dismount'){
    if(p.mode==='race') return;
    p.ride=0;
    p.passenger=null;
    p.signal=0;
    p.driveSpeed=0;
  }
  if(event==='passenger'&&p.mode==='coast'&&!p.secretArea&&!p.sitting&&typeof value==='string'&&sessionFormat.test(value)){
    const row=await query('SELECT room,state FROM presence WHERE id=? AND owner<>? AND updated>?',value,account,now-3500).first();
    if(!row) return;
    const driver=JSON.parse(row.state);
    if(driver.mode!=='coast'||driver.ride!==4||driver.passenger||
       worldScope(row.room,driver.mode,driver.instance)!==worldScope(room,p.mode,p.instance)||!near(p,driver.x,driver.z,4)) {
      return notice('같은 월드의 솔라 GT 가까이에서 조수석에 탈 수 있어요.');
    }
    p.ride=0;
    p.passenger=value;
  }
  if(event==='discover'&&p.mode==='coast'&&!p.ride&&!p.passenger&&!p.sitting){
    if(p.secretArea){
      const exit=secrets[p.secretArea-1];
      Object.assign(p,{secretArea:0,x:exit.x,y:coastHeight(exit.x,exit.z),z:exit.z});
    }else{
      const index=secrets.findIndex(site=>!site.lighthouse&&near(p,site.x,site.z,4));
      if(index<0) return;
      const site=secrets[index];
      const [x,y,z]=site.exit;
      Object.assign(p,{secretArea:index+1,x,y,z});
      const progress=await query('UPDATE profiles SET discoveries=discoveries|? WHERE id=? RETURNING discoveries',1<<index,account).first();
      p.discoveries=progress.discoveries;
      await refresh();
      notice(site.name+' 발견!');
    }
    Object.assign(p,{started:Math.max(now,p.started+1),ack:0,vy:0,ground:true});
  }
  if(event==='fish'&&fishingPier(p)){
    if(!p.castAt||now-p.castAt>15000){
      p.castAt=now;
      return notice('찌를 던졌어요. 3초 뒤에 낚싯대를 당기세요.');
    }
    if(now-p.castAt<3000) return notice('아직 기다려야 해요.');
    const cast=p.castAt;
    p.castAt=0;
    p.reelAt=now;
    const roll=crypto.getRandomValues(new Uint8Array(1))[0];
    const species=roll<120?0:roll<196?1:roll<242?2:3;
    const fish=fishSpecies[species];
    const catchResult=await query('INSERT OR IGNORE INTO orbit_fish_catches(player,cast_at,owner,species,reward) VALUES(?,?,?,?,?)',
      p.id,cast,account,species,fish.reward).run();
    await refresh();
    if(catchResult.meta.changes) notice(fish.name+' · '+fish.reward+'코인 획득!');
  }
  if(event==='firework'&&p.mode==='coast'&&fishingPier(p)&&now-(p.firework??0)>=10000){
    p.firework=now;
  }
  if(event==='house-style'&&p.mode==='house'&&houseOwner===account&&Number.isInteger(value)&&value>=0&&value<6){
    await query('UPDATE profiles SET house=? WHERE id=?',value,account).run();
    p.decor=value;
    await refresh();
  }
  if(event==='sit'&&p.mode==='house'){
    if(p.sitting){
      p.sitting=false;
      p.x=houseSofa[0];
      p.z=houseSofa[1]+1.35;
    }else if(near(p,...houseSofa,3)){
      p.sitting=true;
      [p.x,p.z]=houseSofa;
    }
  }
  if(event==='metro-use'&&p.mode==='metro'&&!p.won){
    const clue=metroClues.findIndex(([x,z])=>near(p,x,z,7));
    if(clue>=0){
      p.clues|=1<<clue;
      const correct=metroCorrect(p.started);
      const hints=['막차 종점은 '+metroTerminals[correct]+'입니다.','운행 노선은 '+metroLines[correct]+'입니다.','승강장 '+(correct+1)+'번에서 탑승하세요.'];
      events.push(['clue',{index:clue,text:hints[clue]}]);
    }
    const gate=metroGates.findIndex(([x,z])=>near(p,x,z,8));
    if(gate>=0){
      if(p.clues!==7) return notice('단서 세 곳을 먼저 확인하세요.');
      if(gate!==metroCorrect(p.started)) return notice('이 승강장은 다른 노선이에요.');
      win();
    }
  }
}
