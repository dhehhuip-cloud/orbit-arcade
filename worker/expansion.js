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
    const cost=coinCost(p,event==='pet'?petCost:teleportCost);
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
  if(event==='lighthouse'&&lighthouseAction(p)){
    if(atLighthouseDeck(p)) relocate(p,lighthouseSteps[0],0,lighthouseSteps[1],now);
    else{
      relocate(p,lighthouseDeck[0],lighthouseDeck[2],lighthouseDeck[1],now);
      p.heading=Math.PI/2;
      if(!(p.discoveries&1)){
        const progress=await query('UPDATE profiles SET discoveries=discoveries|1 WHERE id=? RETURNING discoveries',account).first();
        p.discoveries=progress.discoveries;
        await refresh();
        notice('등대 전망대 발견!');
      }
    }
    return;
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
  if((event==='town-talk'||event==='town-quest')&&onCoastFoot(p)&&!p.sitting&&Number.isInteger(value)){
    const npc=value===-1?coastCrab:townNPCs[value];
    if(!npc||!canTalkTo(p,npc)) return;
    const stage=p.story??0;
    const quest=value===-1&&(stage===0||stage===2)||value===4&&stage===1;
    let line=value===-1?coastCrab.lines[Math.floor(Math.random()*coastCrab.lines.length)]:npc.line;
    if(event==='town-quest'){
      if(!quest) return;
      const reward=stage===2?60:0;
      const advanced=await query('UPDATE profiles SET story=story+1,coins=coins+? WHERE id=? AND story=?',
        reward,account,stage).run();
      await refresh();
      if(advanced.meta.changes){
        line=stage===1?'오늘 밤 별이 수평선까지 내려왔어요. 해변 꽃게 모래에게 이 소식을 전해 주세요.':crabQuestLines[stage];
      }
    }
    events.push(['npc-line',{speaker:npc.name,line,npc:value,quest:event==='town-talk'&&quest,cafe:npc.shop==='cafe',shop:Number.isInteger(npc.shop)?npc.shop:null}]);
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

async function windAction(event,value,{p,account,query,now,refresh,events,notice}){
  if(p.windRun&&(['teleport','vehicle','passenger','discover'].includes(event)||p.ride||p.passenger)){
    p.windRun=null;
    notice('타임어택이 종료됐어요. 출발 지점에서 다시 시작할 수 있어요.');
  }
  if(event==='wind-cancel'){
    p.windRun=null;
    return;
  }
  if(event==='wind-badge'){
    const badge=Number.isInteger(value)?windBadges[value]:null;
    if(!badge) return;
    const current=await refresh();
    if(!badge[3](p)) return notice('아직 도전과제 조건을 달성하지 않았어요.');
    if(current.wind_badges&(1<<value)) return notice('이미 받은 보상이에요.');
    const bit=1<<value;
    const award=await query('UPDATE profiles SET wind_badges=wind_badges|?,coins=coins+? WHERE id=? AND (wind_badges & ?)=0',
      bit,badge[2],account,bit).run();
    await refresh();
    if(award.meta.changes) notice(badge[0]+' 달성 · '+badge[2]+'코인');
    return;
  }
  if(!['wind-stamp','wind-start','wind-check'].includes(event)||!Number.isInteger(value)) return;
  const card=windCards[value];
  if(!onCoastFoot(p)||p.sitting||!nearWindCard(p,card)) return notice('엽서 소인함 가까이에서 이용해 주세요.');
  if(event==='wind-start'){
    if(card.stop!==0||p.windRun) return;
    p.windRun={course:card.course,next:card.id+1,started:now};
    notice(windRoutes[card.course].name+' 타임어택 시작!');
    return;
  }
  if(event==='wind-check'){
    const run=p.windRun;
    if(!run||run.next!==card.id) return;
    if(card.stop<3){run.next++;return;}
    p.windRun=null;
    const elapsed=Math.max(1,now-run.started);
    const path='$['+run.course+']';
    const current=await refresh();
    const old=JSON.parse(current.wind_bests)[run.course];
    if(old&&old<=elapsed) return events.push(['wind-finish',{course:run.course,elapsed,best:old,reward:0}]);
    const before=windMedalTier(run.course,old);
    const after=windMedalTier(run.course,elapsed);
    const reward=windTrialReward.slice(before,after).reduce((sum,value)=>sum+value,0);
    const changed=await query(`UPDATE profiles SET wind_bests=json_set(wind_bests,?,?), coins=coins+?
      WHERE id=? AND json_extract(wind_bests,?)=?`,path,elapsed,reward,account,path,old).run();
    const next=await refresh();
    events.push(['wind-finish',{course:run.course,elapsed,best:JSON.parse(next.wind_bests)[run.course],reward:changed.meta.changes?reward:0}]);
    return;
  }
  const bit=1<<card.id,mask=windMask(card.course);
  const claimed=await query(`UPDATE profiles SET
    coins=coins+CASE WHEN (postcards & ?)=? THEN 60 ELSE 0 END,
    postcards=postcards | ?
    WHERE id=? AND (postcards & ?)=0`,mask,mask^bit,bit,account,bit).run();
  const next=await refresh();
  events.push(['wind-card',{id:card.id,fresh:!!claimed.meta.changes,complete:(next.postcards&mask)===mask}]);
}
