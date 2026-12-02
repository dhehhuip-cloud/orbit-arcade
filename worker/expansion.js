const feedbackCategories=['조작','멀티플레이','화면과 분위기','게임 재미','기타'];
const wideRoom='ORBIT';
function relocate(p,x,y,z,now){
  Object.assign(p,{x,y,z,vy:0,ground:true,ack:0,budget:.35,input:idle,started:Math.max(now,p.started+1)});
  clearMotion(p);
}

async function townAction(event,value,ctx){
  const {p,query,account,now,notice,events,refresh,switchWorld,win}=ctx;
  if(event==='set-nickname'&&typeof value==='string'&&value.trim()){
    await query('UPDATE profiles SET name=? WHERE id=?',value.trim().slice(0,16),account).run();
    await refresh();
    return notice('닉네임을 저장했어요.');
  }
  if(event==='feedback'&&Array.isArray(value)){
    const [stars,category]=value;
    if(Number.isInteger(stars)&&stars>=1&&stars<=5&&feedbackCategories.includes(category)){
      await query(`INSERT INTO play_feedback(owner,stars,category,updated) VALUES(?,?,?,?)
        ON CONFLICT(owner) DO UPDATE SET stars=excluded.stars,category=excluded.category,updated=excluded.updated`,
        account,stars,category,now).run();
      notice('플레이 후기를 저장했어요.');
      event='feedback-stats';
    }
  }
  if(event==='feedback-stats'){
    const rows=await query('SELECT category,COUNT(*) AS total,ROUND(AVG(stars),1) AS average FROM play_feedback GROUP BY category ORDER BY total DESC').all();
    return events.push(['feedback-stats',rows.results]);
  }
  if(event==='pet'||event==='teleporter'){
    if(p.mode!=='hub'&&p.mode!=='coast'&&p.mode!=='house') return;
    const field=event==='pet'?'pet':'teleporter';
    const cost=event==='pet'?petCost:teleportCost;
    const bought=await query(`UPDATE profiles SET coins=coins-?,${field}=1 WHERE id=? AND ${field}=0 AND coins>=?`,cost,account,cost).run();
    const profile=await refresh();
    if(bought.meta.changes) notice(event==='pet'?'말티푸가 새 가족이 됐어요!':'텔레포터를 구입했어요.');
    else if(!profile[field]) notice('코인이 부족해요.');
    return;
  }
  if(event==='teleport'&&onCoastFoot(p)&&!p.sitting&&Number.isInteger(value)&&teleportPads[value]){
    if(!(await refresh()).teleporter) return notice('텔레포터를 먼저 구입하세요.');
    const [x,z]=teleportPads[value];
    relocate(p,x,coastHeight(x,z),z,now);
    return notice(coastStops[value][2]+' 도착');
  }
  if(event==='town-door'){
    if(onCoastFoot(p)&&!p.sitting&&near(p,...coastHouseDoor,3)) return switchWorld('house');
    if(onCoastFoot(p)&&!p.sitting&&near(p,...mineDoor,3)) return switchWorld('mine');
    if((p.mode==='house'&&near(p,...houseExit,2))||(p.mode==='mine'&&near(p,...mineExit,2.7))){
      const door=p.mode==='house'?coastHouseDoor:mineDoor;
      await switchWorld('coast');
      relocate(p,door[0],coastHeight(...door),door[1]+1.5,now);
    }
    return;
  }
  if(event==='town-talk'&&onCoastFoot(p)&&!p.sitting&&Number.isInteger(value)){
    const npc=value===-1?coastCrab:townNPCs[value];
    if(!npc||!near(p,npc.x,npc.z,4)) return;
    let line=value===-1?(p.story===1?crabQuestLines[0]:coastCrab.lines[Math.floor(Math.random()*coastCrab.lines.length)]):npc.line;
    if(value===-1&&p.story===0){
      const start=await query('UPDATE profiles SET story=1 WHERE id=? AND story=0',account).run();
      if(start.meta.changes) line=crabQuestLines[0];
      await refresh();
    }
    if(value===4&&p.story===1){
      await query('UPDATE profiles SET story=2 WHERE id=? AND story=1',account).run();
      await refresh();
      line='오늘 밤 별이 수평선까지 내려왔어요. 해변 꽃게 모래에게 이 소식을 전해 주세요.';
    }
    if(value===-1&&p.story===2){
      const done=await query('UPDATE profiles SET story=3,coins=coins+60 WHERE id=? AND story=2',account).run();
      await refresh();
      if(done.meta.changes) line=crabQuestLines[2];
    }
    events.push(['npc-line',{speaker:npc.name,line}]);
    return;
  }
  if(event==='town-shop'&&onCoastFoot(p)&&!p.sitting&&Number.isInteger(value)){
    const item=townShops[value];
    if(!item||!near(p,item.x,item.z+4,4)) return;
    const bit=1<<value;
    const bought=await query('UPDATE profiles SET coins=coins-?,town_goods=town_goods|? WHERE id=? AND (town_goods&?)=0 AND coins>=?',
      item.price,bit,account,bit,item.price).run();
    await refresh();
    return notice(bought.meta.changes?item.item+' 구매 완료':p.town_goods&bit?'소장품으로 갖고 있어요.':'코인이 부족해요.');
  }
}

async function queueMatch(query,size,now){
  const token='pulse-open-'+size+'-'+crypto.randomUUID();
  const row=await query(`INSERT INTO pulse_queue(size,token,created) VALUES(?,?,?)
    ON CONFLICT(size) DO UPDATE SET token=excluded.token,created=excluded.created
    WHERE pulse_queue.created<? OR EXISTS(SELECT 1 FROM pulse_rounds WHERE match_id='@'||pulse_queue.token||':arena')
      OR (SELECT COUNT(*) FROM pulse_players
          WHERE match_id='@'||pulse_queue.token||':arena' AND updated>?)>=? RETURNING token`,
    size,token,now,now-180000,now-12000,size*2).first();
  return row?.token??(await query('SELECT token FROM pulse_queue WHERE size=?',size).first()).token;
}

function chargePulse(a){
  a.ammo=pulseTools.map(tool=>tool.ammo);
  a.reload=0;
  a.shieldUntil=0;
  a.shieldUsed=false;
  a.lastShot=0;
  a.hitAt=0;
  a.beam=null;
}
function arenaStart(p,now,kind,size,match){
  p.instance=match;
  p.arena={kind,size,hp:100,team:0,total:[0,0],rev:now,shot:0,remaining:47,
    phase:'waiting',round:0,slot:0};
  chargePulse(p.arena);
}
function arenaRound(a,number,start){
  a.round=number;
  a.rev=start;
  a.hp=100;
  a.disabled={};
  a.botHealth={};
  a.botShot=start;
  chargePulse(a);
}
function botDamage(a,bot,damage){
  a.botHealth[bot.id]=Math.max(0,(a.botHealth[bot.id]??100)-damage);
  if(!a.botHealth[bot.id]) a.disabled[bot.id]=true;
}
function botShot(a,p,now){
  const bots=arenaBots(a.size,now,a.rev).filter(bot=>!(bot.id in a.disabled));
  const players=a.hp>0?[...bots,{...p,team:0,id:'human'}]:bots;
  for(const bot of bots){
    if(bot.id in a.disabled) continue;
    const target=players.find(other=>{
      if(other.team===bot.team||(other.id==='human'?!a.hp:other.id in a.disabled)) return false;
      const dx=other.x-bot.x,dz=other.z-bot.z,distance=Math.hypot(dx,dz);
      return distance<31&&Number.isFinite(arenaRay(bot.x,1.18,bot.z,
        Math.atan2(-dx,-dz),Math.atan2(other.y+.87-1.18,distance),other));
    });
    if(!target) continue;
    if(target.id==='human') a.hp=Math.max(0,a.hp-(a.shieldUntil>now?5:18));
    else botDamage(a,target,27);
  }
}
function decideRound(teams,hp,expired){
  if(!teams[0]||!teams[1]){
    if(teams[0]===teams[1]) return -1;
    return teams[0]?0:1;
  }
  if(!expired) return null;
  return hp[0]===hp[1]?-1:Number(hp[1]>hp[0]);
}
function phase(a,started,nextAt,now,enough=true){
  a.remaining=Math.max(0,Math.ceil((started+pulseRoundTime-now)/1000));
  a.phase=a.total.some(wins=>wins>=5)?'finished':nextAt?'round-over':!enough?'waiting':now<started?'prepare':'round';
  a.active=a.phase==='round';
}
async function updateArena(ctx){
  const {p,query,db,now,room,switchWorld,notice}=ctx;
  const a=p.arena;
  if(!a) return;
  if(!Array.isArray(a.ammo)){
    chargePulse(a);
    a.total=[0,0];
    a.round=0;
    a.slot=0;
  }
  if(a.reload&&a.reload<=now){
    a.ammo[a.reloadSlot]=pulseTools[a.reloadSlot].ammo;
    a.reload=0;
  }
  if(a.kind==='bots'){
    if(!a.round||(a.nextAt<=now&&a.nextAt&&!a.total.some(score=>score>=5))){
      arenaRound(a,(a.round??0)+1,now+1800);
      a.nextAt=0;
      relocate(p,...arenaSpawn(0,2),now);
    }
    phase(a,a.rev,a.nextAt,now);
    if(!a.active) return;
    if(now-a.botShot>1050){a.botShot=now;botShot(a,p,now);}
    const alive=[Number(a.hp>0),0],health=[a.hp,0];
    for(const bot of arenaBots(a.size,now,a.rev)){
      if(bot.id in a.disabled) continue;
      alive[bot.team]++;
      health[bot.team]+=a.botHealth[bot.id]??100;
    }
    const winner=decideRound(alive,health,now>=a.rev+pulseRoundTime);
    if(winner!==null){
      if(winner>=0) a.total[winner]++;
      a.nextAt=now+2200;
      phase(a,a.rev,a.nextAt,now);
    }
    return;
  }
  const key=arenaRosterKey(room,p);
  if(!a.joined){
    const accepted=await query(`INSERT INTO pulse_players(id,match_id,team,updated)
      SELECT ?,?,CASE WHEN COALESCE(SUM(team=0),0)<=COALESCE(SUM(team=1),0) THEN 0 ELSE 1 END,?
      FROM pulse_players WHERE match_id=? AND updated>? AND id<>? HAVING COUNT(*)<?
      ON CONFLICT(id) DO UPDATE SET match_id=excluded.match_id,team=excluded.team,hp=100,score=0,life=life+1,respawn=0,attacker=NULL,updated=excluded.updated,round_no=0
      WHERE pulse_players.match_id<>excluded.match_id RETURNING team`,p.id,key,now,key,now-12000,p.id,a.size*2).first();
    if(!accepted&&!await query('SELECT 1 FROM pulse_players WHERE id=? AND match_id=?',p.id,key).first()){
      await switchWorld('hub');
      return notice('친구 매치 정원이 가득 찼어요.');
    }
    a.joined=true;
  }
  const [board,roundRows]=await db.batch([
    query('SELECT id,team,hp,life,round_no FROM pulse_players WHERE match_id=? AND updated>? ORDER BY id',key,now-12000),
    query('SELECT * FROM pulse_rounds WHERE match_id=?',key)
  ]);
  const self=board.results.find(entry=>entry.id===p.id);
  if(!self){a.joined=false;return;}
  const teams=[0,0];
  for(const entry of board.results) teams[entry.team]++;
  a.team=self.team;
  a.teams=teams;
  const enough=teams.every(n=>n===a.size);
  let round=roundRows.results[0];
  if(!round&&enough){
    round=await query(`INSERT INTO pulse_rounds(match_id,started) VALUES(?,?) ON CONFLICT(match_id) DO UPDATE SET started=started RETURNING *`,
      key,now+2200).first();
  }
  ctx.writes.push(query('UPDATE pulse_players SET updated=? WHERE id=? AND match_id=?',now,p.id,key));
  if(!round){a.phase='waiting';a.active=false;return;}
  if(round.next_at&&now>=round.next_at&&round.wins_blue<5&&round.wins_red<5&&enough){
    round=await query(`UPDATE pulse_rounds SET round_no=round_no+1,started=?,next_at=0
      WHERE match_id=? AND round_no=? AND next_at>0 RETURNING *`,now+1900,key,round.round_no).first()??round;
  }
  if(self.round_no<round.round_no){
    await query(`UPDATE pulse_players SET hp=100,life=life+1,attacker=NULL,round_no=?
      WHERE id=? AND match_id=? AND round_no<?`,round.round_no,p.id,key,round.round_no).run();
    arenaRound(a,round.round_no,round.started);
    const slot=board.results.filter(entry=>entry.team===self.team).findIndex(entry=>entry.id===p.id);
    relocate(p,...arenaSpawn(self.team,slot),now);
  }else{
    a.round=round.round_no;
    a.hp=self.hp;
  }
  a.total=[round.wins_blue,round.wins_red];
  phase(a,round.started,round.next_at,now,enough);
  if(!a.active) return;
  const alive=[0,0],hp=[0,0];
  for(const entry of board.results){
    if(entry.round_no<round.round_no) return;
    alive[entry.team]+=Number(entry.hp>0);
    hp[entry.team]+=entry.hp;
  }
  const winner=decideRound(alive,hp,now>=round.started+pulseRoundTime);
  if(winner!==null){
    const scored=await query(`UPDATE pulse_rounds SET wins_blue=wins_blue+?,wins_red=wins_red+?,next_at=?
      WHERE match_id=? AND round_no=? AND next_at=0 RETURNING *`,
      Number(winner===0),Number(winner===1),now+2200,key,round.round_no).first();
    if(scored){a.total=[scored.wins_blue,scored.wins_red];phase(a,scored.started,scored.next_at,now);}
  }
}
async function pulseAction(event,value,ctx){
  const {p,now,query,room,notice}=ctx;
  const a=p.arena;
  if(!a||!Array.isArray(a.ammo)) return;
  if(event==='pulse-slot'&&Number.isInteger(value)&&pulseTools[value]){
    a.slot=value;
    return;
  }
  if(!a.active||a.hp<=0) return;
  const tool=pulseTools[a.slot];
  if(event==='pulse-reload'&&tool.ammo&&a.ammo[a.slot]<tool.ammo){
    if(!a.reload&&now-a.lastShot>130){a.reload=now+790;a.reloadSlot=a.slot;}
    return;
  }
  if(event!=='pulse-shot'||now-a.lastShot<tool.cooldown) return;
  if(a.slot===3){
    if(!a.shieldUsed){a.shieldUntil=now+2250;a.shieldUsed=true;a.lastShot=now;notice('2.25초 보호막');}
    return;
  }
  if((tool.ammo&&(a.reload&&a.reloadSlot===a.slot||a.ammo[a.slot]===0))||!Array.isArray(value)) return;
  const [yaw,pitch]=value;
  if(!Number.isFinite(yaw)||!Number.isFinite(pitch)||Math.abs(pitch)>1.2||Math.abs(yaw)>Math.PI+.001) return;
  a.lastShot=now;
  a.shot=now;
  if(tool.ammo) a.ammo[a.slot]--;
  const eye=p.y+1.47;
  let distance=Infinity,hit;
  a.beam=[now,p.x,eye,p.z,yaw,pitch,a.slot];
  const aim=targets=>{
    for(const target of targets){
      const length=arenaRay(p.x,eye,p.z,yaw,pitch,target,tool.range);
      if(length<distance){distance=length;hit=target;}
    }
  };
  if(a.kind==='bots'){
    aim(arenaBots(a.size,now,a.rev).filter(bot=>bot.team===1&&!(bot.id in a.disabled)));
    if(hit){a.hitAt=now;botDamage(a,hit,tool.damage);}
    return;
  }
  const key=arenaRosterKey(room,p);
  const records=await query(`SELECT a.id,a.life,s.state FROM pulse_players a
    JOIN presence s ON s.id=a.id JOIN pulse_rounds r ON r.match_id=a.match_id WHERE a.match_id=? AND a.team<>?
    AND a.round_no=? AND r.next_at=0 AND a.hp>0 AND s.updated>?`,key,a.team,a.round,now-3000).all();
  aim(records.results.map(row=>({...JSON.parse(row.state),targetLife:row.life}))
    .filter(target=>target.mode==='arena'&&target.instance===p.instance));
  if(hit){
    const damage=hit.arena?.shieldUntil>now?Math.ceil(tool.damage*.35):tool.damage;
    const tagged=await query(`UPDATE pulse_players SET hp=MAX(0,hp-?),attacker=?
      WHERE id=? AND match_id=? AND life=? AND round_no=? AND hp>0
      AND EXISTS(SELECT 1 FROM pulse_rounds WHERE match_id=? AND round_no=? AND next_at=0)`,
      damage,p.id,hit.id,key,hit.targetLife,a.round,key,a.round).run();
    if(tagged.meta.changes) a.hitAt=now;
  }
}
