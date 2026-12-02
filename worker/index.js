const modes=Object.keys(games);
const safe=value=>Number.isFinite(value)?Math.max(-1,Math.min(1,value)):0;
const secret=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
const secretFormat=/^[a-f0-9]{64}$/;
const sessionFormat=/^[a-f0-9-]{36}$/;
const playerFields='name,wins,coins,color,owned,vehicles,fish,house,tour,discoveries,clears,drinks,race_best,race_splits,friend_code,pet,teleporter,story,town_goods,egg_collection,pickaxe,egg_haul,hatch_rig,postcards,wind_badges,wind_bests,fling_progress';
const profileView=p=>Object.fromEntries(playerFields.split(',').map(key=>[key,p[key]]));
const idle={x:0,z:0,jump:false};
const peerGrace=10000;
const roundMotion=value=>Math.round(value*1000)/1000;
const motionFrame=(p,time)=>[time,roundMotion(p.x),roundMotion(p.y),
  roundMotion(p.z),roundMotion(p.heading),roundMotion(p.vy),Number(p.ground)];
function clearMotion(p){
  p.motionTrail=[];
  p.moveVx=p.moveVz=0;
}

function enter(p,mode,now) {
  spawn(p,mode);
  Object.assign(p,{started:now,input:idle,ack:0,budget:.35});
  clearMotion(p);
}
const publicPlayer=(p,now,sampledAt=now)=>({
  sampledAt,
  id:p.id,name:p.name,color:p.color,mode:p.mode,x:p.x,y:p.y,z:p.z,mask:p.mask,won:p.won,vy:p.vy,ground:p.ground,started:p.started,ack:p.ack??0,
  ...experienceState(p,now),
  ...socialState(p,now),
  heldItem:p.heldItem?.item??null,itemUseAt:p.itemUse?.at??0,
  pet:p.pet,arenaTeam:p.arena?.team,arenaBeam:p.arena?.beam,eggCarry:p.eggCarry,
  time:p.mode==='lava'?Math.max(0,Math.ceil((lavaLimit-now+p.started)/1000)):0,
  hatch_rig:p.hatch_rig,egg_collection:p.egg_collection
});

async function sync(data,db,request,remote) {
  const now=Date.now();
  const query=(sql,...args)=>db.prepare(sql).bind(...args);
  const joining=data.join===true;
  const id=joining?crypto.randomUUID():data.id;
  if(typeof id!=='string'||!sessionFormat.test(id)) return Response.json({rejoin:true},{status:409});

  const session=requestSession(request,remote);
  if(!session) return signInRequired();
  const sessionDigest=await digest(session);
  let row,party,account;
  if(joining){
    const signed=await query(accountSessionQuery,sessionDigest).first();
    if(!signed) return signInRequired();
    account=signed.profile_id;
    party=await activeParty(query,account);
  }else{
    row=await query(`
      WITH session AS (${accountSessionQuery})
      SELECT s.room,s.state,s.updated,s.owner,
        party.id AS party_id,party.leader,party.mode AS party_mode,party.revision,party.arena_size,
        house.id AS house_owner,house.house AS house_decor,
        driver.room AS driver_room,driver.state AS driver_state
      FROM session i JOIN presence s ON s.id=? AND s.owner=i.profile_id
      LEFT JOIN orbit_party_members member ON member.account=s.owner
      LEFT JOIN orbit_parties party ON party.id=member.party
      LEFT JOIN profiles house ON json_extract(s.state,'$.mode')='house'
        AND house.id=CASE json_extract(s.state,'$.instance')
          WHEN 'home-'||s.owner THEN s.owner
          WHEN 'home-'||party.leader THEN party.leader
          WHEN 'home-'||json_extract(s.state,'$.visitingFriend') THEN json_extract(s.state,'$.visitingFriend')
        END
      LEFT JOIN presence driver ON driver.id=json_extract(s.state,'$.passenger') AND driver.updated>?
    `,sessionDigest,id,now-3500).first();
    if(!row){
      if(!await query(accountSessionQuery,sessionDigest).first()) return signInRequired();
      return json({rejoin:true},409);
    }
    account=row.owner;
    party=row.party_id?{id:row.party_id,leader:row.leader,mode:row.party_mode,revision:row.revision,arena_size:row.arena_size}:null;
  }
  const fetchProfile=()=>query('SELECT '+playerFields+' FROM profiles WHERE id=?',account).first();
  let room=row?.room||wideRoom;
  const events=[];
  const flingCommands=[];
  let flingDeparture,flingFrame,flingRoomMs,flingRosterMs;
  const queueFlingLeave=()=>{
    if(p?.mode==='fling') flingDeparture=worldScope(room,p.mode,p.instance);
  };

  const writes=[];
  let p;
  let profile;
  let houseOwner,tourMask=0,completion;
  const notice=text=>events.push(['notice',text]);
  const actionBatch=Number.isSafeInteger(data.actionBatch)&&data.actionBatch>0?data.actionBatch:0;
  const refresh=async()=>{
    profile=await fetchProfile();
    Object.assign(p,profile);
    p.tour|=tourMask;
    return profile;
  };
  const win=()=>{
    if(p.won) return;
    p.won=true;
    completion={
      flag:1<<clearModes.indexOf(p.mode),
      race:p.mode==='race'?p.finishMs:0,
      splits:JSON.stringify(p.raceSplits??[])
    };
  };
  const recordCompletion=async()=>{
    const {flag,race,splits}=completion;
    const previousBest=p.race_best??0;
    const [credited,accountRows]=await db.batch([
      query('INSERT OR IGNORE INTO orbit_finishes(player,run,owner,game_bit,race_ms,splits) VALUES(?,?,?,?,?,?)',
        id,p.started,account,flag,race,splits),
      query('SELECT '+playerFields+' FROM profiles WHERE id=?',account)
    ]);
    profile=accountRows.results[0];
    Object.assign(p,profile);
    p.tour|=tourMask;
    p.newRaceBest=!!(credited.meta.changes&&race&&p.race_best===race&&(!previousBest||race<previousBest));
    completion=null;
  };
  const markTour=()=>{
    if(p.mode!=='coast'||p.secretArea) return;
    const visited=coastStops.reduce((flags,[x,z],index)=>near(p,x,z,15)?flags|(1<<index):flags,p.tour??0);
    if(visited===(p.tour??0)) return;
    p.tour=visited;
    tourMask|=visited;
    profile=p;
  };
  const updateScope=async before=>{
    const after=worldScope(room,p.mode,p.instance);
    if(before===after) return;
    const latest=await query('SELECT COALESCE(MAX(seq),0) AS seq FROM messages WHERE room=?',after).first();
    p.cursor=latest.seq;
    events.push(['scope',{cursor:p.cursor}]);
  };
  const equipRace=()=>{if(p.mode==='race') p.ride=[4,3,2,1].find(i=>(p.vehicles??0)&(1<<(i-1)))??0;};
  const restart=()=>{
    const mode=p.mode;
    if(!['coast','house','mine','jump','lava','race','coins','explore','metro','egg'].includes(mode)) return;
    enter(p,mode,Math.max(now,p.started+1)+(mode==='race'?3000:0));
    equipRace();
  };
  const switchWorld=async(mode,group=null,scopeChange=true)=>{
    queueFlingLeave();
    const before=worldScope(room,p.mode,p.instance);
    if(!profile) await refresh();
    enter(p,mode,mode==='race'?(group?.revision??now)+3000:Math.max(now,p.started+1));
    p.instance=mode==='house'?'home-'+(group?.leader??account):group?.id??'';
    houseOwner=mode==='house'?(group?.leader??account):null;
    p.visitingFriend=null;
    equipRace();
    if(mode==='arena'&&group) arenaStart(p,now,'players',arenaSize(group.arena_size),'pulse-'+group.id+'-'+group.revision);
    else if(mode==='arena') arenaStart(p,now,'bots',1,'practice-'+id);
    if(scopeChange) await updateScope(before);
  };
  const joinFriend=async(target,location)=>{
    const before=worldScope(room,p.mode,p.instance);
    const friend=location.state;
    await switchWorld(friend.mode,null,false);
    room=location.room;
    p.instance=friend.instance??'';
    if(friend.mode==='house'){
      houseOwner=p.instance.slice(5);
      p.visitingFriend=houseOwner;
    }
    if(friend.mode==='arena') arenaStart(p,now,'players',arenaSize(friend.arena.size),p.instance);
    await updateScope(before);
    notice(target.name+' 님의 '+games[friend.mode].title+'에 참가했어요.');
  };
  if(joining) {
    profile=await fetchProfile();
    p={id,lastChat:0,partyRevision:party?.revision??0,...profile};
    enter(p,'hub',now);
    if(typeof data.previous==='string'&&sessionFormat.test(data.previous)) {
      writes.push(query('DELETE FROM presence WHERE id=? AND owner=?',data.previous,account));
    }
    events.push(['welcome',{id,room,signedIn:true}],['profile',profile]);
    const latest=await query('SELECT COALESCE(MAX(seq),0) AS seq FROM messages WHERE room=?',room+':hub').first();
    p.cursor=latest.seq;
  } else {
    p=JSON.parse(row.state);
    if(p.mode==='coast'){
      if(p.secretArea===1||p.y>18&&p.y<30&&near(p,lighthouse.x,lighthouse.z,6)){
        p.secretArea=0;
        relocate(p,lighthouseDeck[0],lighthouseDeck[2],lighthouseDeck[1],now);
      }
      if(p.seat!=null){
        const seat=coastSeats[p.seat];
        if(!seat||!near(p,seat.x,seat.z,.6)){
          p.seat=null;
          p.sitting=false;
          p.seatAt=now;
        }
      }
    }
    if(!Number.isInteger(p.pickaxe)||!Number.isInteger(p.hatch_rig)||!Number.isInteger(p.postcards)||!Number.isInteger(p.fling_progress)) await refresh();
    if(Number.isSafeInteger(data.cursor)) p.cursor=Math.max(p.cursor,data.cursor);
    if(p.mode==='house'){
      if(p.instance==='home-'+account) houseOwner=account;
      else if(party&&p.instance==='home-'+party.leader) houseOwner=party.leader;
      else if(p.visitingFriend&&p.instance==='home-'+p.visitingFriend) houseOwner=p.visitingFriend;
      else await switchWorld('hub');
    }
    if(party?.revision&&party.revision!==(p.partyRevision??0)){
      p.partyRevision=party.revision;
      await switchWorld(party.mode,party);
    }
    if(p.passenger){
      const driver=row.driver_state&&JSON.parse(row.driver_state);
      if(driver?.id===p.passenger&&driver.ride===4&&
          worldScope(row.driver_room,driver.mode,driver.instance)===worldScope(room,p.mode,p.instance)){
        const heading=driver.heading??0;
        Object.assign(p,{x:driver.x+Math.cos(heading)*.78,y:driver.y+.12,z:driver.z-Math.sin(heading)*.78,heading});
      }else p.passenger=null;
    }
    if(p.mode==='metro'&&!p.won&&now-p.started>=metroLimit){
      restart();
      notice('막차가 떠났어요. 중앙 대합실에서 다시 시작해요.');
    }
    const elapsed=Math.max(0,(now-row.updated)/1000);
    const samples=[];
    if(Array.isArray(data.samples)) {
      let budget=Math.min(1.6,(p.budget??.35)+elapsed*1.03);
      if(data.run===p.started) {
        for(const sample of data.samples.slice(0,200)) {
          if(!Array.isArray(sample)) continue;
          const [seq,ms,x,z,jump]=sample;
          if(!Number.isSafeInteger(seq)||seq<=(p.ack??0)||!Number.isInteger(ms)||ms<1||ms>40) continue;
          const dt=ms/1000;
          if(dt>budget) break;
          budget-=dt;
          p.ack=seq;
          samples.push({dt,x:safe(x),z:safe(z),jump:jump===1});
        }
      }
      p.budget=budget;
      if(!samples.length&&p.mode==='lava'&&now-p.started>=lavaLimit) samples.push({...idle,dt:0});
    } else {
      const dt=Math.min(.24,elapsed);
      const count=Math.max(1,Math.ceil(dt/.05));
      for(let i=0;i<count;i++) samples.push({dt:dt/count,x:safe(data.input?.x),z:safe(data.input?.z),jump:data.input?.jump===true});
    }
    const trace=p.mode==='hub'?[]:(p.motionTrail??[]).filter(frame=>frame[0]>=now-420);
    const movementMs=samples.reduce((total,sample)=>total+sample.dt*1000,0);
    const firstTime=Math.min(now,Math.max(row.updated,now-movementMs));
    let progress=0,vx=0,vz=0,moved=false;
    for(const sample of samples) {
      const {x,y,z,ground}=p;
      p.input=sample;
      const result=step(p,sample.dt,now);
      if(result==='retry') {enter(p,p.mode,now);trace.length=0;break;}
      if(result==='win') {win();break;}
      if(sample.dt>0){
        vx=(p.x-x)/sample.dt;
        vz=(p.z-z)/sample.dt;
      }
      progress+=sample.dt*1000;
      const time=movementMs?Math.round(firstTime+(now-firstTime)*progress/movementMs):now;
      const travelling=p.x!==x||p.y!==y||p.z!==z||ground!==p.ground;
      moved||=travelling;
      const last=trace.at(-1);
      if(p.mode!=='hub'&&travelling&&time>(last?.[0]??firstTime)&&
          (!last||time-last[0]>=40||ground!==p.ground)) trace.push(motionFrame(p,time));
    }
    if(p.mode!=='hub'&&moved&&(trace.at(-1)?.[0]??0)<now) trace.push(motionFrame(p,now));
    p.motionTrail=trace.slice(-8);
    p.moveVx=p.won?0:roundMotion(vx);
    p.moveVz=p.won?0:roundMotion(vz);
    const positionAfterStep=[p.started,p.x,p.y,p.z,p.sitting,p.seat,p.passenger,p.ride,p.secretArea];
    if(completion) await recordCompletion();
    markTour();
    const repeat=!!actionBatch&&actionBatch<=(p.actionAck??0);
    const actions=!repeat&&Array.isArray(data.events)?data.events.filter(Array.isArray).slice(0,8):[];
    if(p.windRun&&now-p.windRun.started>180000){
      p.windRun=null;
      notice('타임어택 시간이 끝났어요. 출발 지점에서 다시 시작할 수 있어요.');
    }
    const replyStart=events.length;
    if(repeat&&actionBatch===p.actionAck) events.push(...(p.actionReplies??[]));
    for(const [event,value] of actions) {
      if(event==='travel'&&modes.includes(value)) await switchWorld(value);
      if(event==='retry') restart();
      if(event==='arena-enter'&&Array.isArray(value)){
        const [kind,sizeValue]=value;
        const size=arenaSize(sizeValue);
        if(kind==='bots'||kind==='players'){
          if(kind==='players'&&party){
            if(party.leader!==account){notice('파티장에게 매치 시작을 요청하세요.');continue;}
            const ctx={query,account,party,now,db,room,notice};
            await partyAction('party-arena',size,ctx);
            party=ctx.party;
            if(party.revision!==p.partyRevision){
              p.partyRevision=party.revision;
              await switchWorld('arena',party);
            }
          }else{
            await switchWorld('arena');
            const key=kind==='bots'?'practice-'+p.id:await queueMatch(query,size,now);
            arenaStart(p,now,kind,size,key);
            const latest=await query('SELECT COALESCE(MAX(seq),0) AS seq FROM messages WHERE room=?',worldScope(room,p.mode,p.instance)).first();
            p.cursor=latest.seq;
            events.push(['scope',{cursor:p.cursor}]);
          }
        }
      }
      if(event==='party-info') events.push(['party',await partyInfo(query,account,party,now,room)]);
      if(typeof event==='string'&&event.startsWith('party-')&&event!=='party-info'){
        const ctx={query,account,party,now,db,room,notice};
        await partyAction(event,value,ctx);
        party=ctx.party;
        if(!party&&p.instance&&p.instance!=='home-'+account) await switchWorld('hub');
        if(party?.revision&&party.revision!==(p.partyRevision??0)){
          p.partyRevision=party.revision;
          await switchWorld(party.mode,party);
        }
        events.push(['party',await partyInfo(query,account,party,now,room)]);
      }
      if(p.mode==='fling'&&typeof event==='string'&&event.startsWith('fling-')){
        const action=event.slice(6);
        if(['block','unblock','report'].includes(action)){
          const scope=worldScope(room,p.mode,p.instance);
          await flingSafetyAction(query,scope,account,p,now,[event,value],notice);
          if(action==='block') flingCommands.push(['drop'],['escape']);
        }
        if(action==='safe'){
          if(p.flingRecover) flingCommands.push(['escape']);
          else p.flingSafe=p.flingSafe===false;
        }
        if(['grab','aim','drop','throw','link','unlink','escape'].includes(action)) flingCommands.push([action,value]);
      }
      const context={p,account,query,now,events,notice,refresh,win,houseOwner,room,switchWorld,writes};
      await inventoryAction(event,value,context);
      await windAction(event,value,context);
      await townAction(event,value,context);
      await adventureAction(event,value,{...context,room});
      await handleFriends(event,value,{...context,db,signed:true,joinFriend});
      if(typeof event==='string'&&event.startsWith('pulse-')) await pulseAction(event,value,context);
      await experienceAction(event,value,context);
      if(completion) await recordCompletion();
      await coastSocialAction(event,value,context);
      if(event==='rank') events.push(['rank',(await query('SELECT name,wins,coins FROM profiles WHERE wins>0 ORDER BY wins DESC,coins DESC LIMIT 10').all()).results]);
      if(event==='color'&&p.mode==='hub'&&Number.isInteger(value)&&wardrobe[value]) {
        const item=wardrobe[value];
        await query('UPDATE profiles SET coins=coins-CASE WHEN (owned & ?)=0 THEN ? ELSE 0 END, owned=owned | ?, color=? WHERE id=? AND ((owned & ?)<>0 OR coins>=?)',1<<value,item.cost,1<<value,value,account,1<<value,item.cost).run();
        Object.assign(p,await fetchProfile());
        if(p.color!==value) events.push(['notice','코인이 부족해요.']);
        profile=p;
      }
      if(event==='chat'&&typeof value==='string'&&value.trim()) {
        if(now-p.lastChat<1200) notice('채팅은 1.2초 간격으로 보낼 수 있어요.');
        else {
          p.lastChat=now;
          writes.push(query('INSERT OR IGNORE INTO messages(room,name,text,sent,player_id,action_batch) VALUES(?,?,?,?,?,?)',
            worldScope(room,p.mode,p.instance),p.name,value.trim().slice(0,100),now,id,actionBatch||null));
        }
      }
    }
    if(p.itemUse) await finishItemUse(p,query,account,events,now);
    if(p.mode==='arena'){
      await updateArena({p,query,db,account,now,room,switchWorld,notice,writes});
    }
    if(p.mode==='egg'){
      await tickEgg({p,query,account,now,room,notice,refresh,win});
      if(completion) await recordCompletion();
    }
    if([p.started,p.x,p.y,p.z,p.sitting,p.seat,p.passenger,p.ride,p.secretArea]
      .some((value,index)=>value!==positionAfterStep[index])||p.sitting||p.passenger) clearMotion(p);
    markTour();
    if(tourMask) writes.push(query('UPDATE profiles SET tour=tour|? WHERE id=?',tourMask,account));
    if(profile) events.push(['profile',profileView(p)]);
    if(actions.length&&actionBatch) {
      p.actionAck=actionBatch;
      p.actionReplies=events.slice(replyStart);
    }
  }
  if(p.mode==='house'&&houseOwner){
    p.ownHouse=houseOwner===account;
    if(p.ownHouse) p.decor=p.house??0;
    else if(row?.house_owner===houseOwner) p.decor=row.house_decor;
    else p.decor=(await query('SELECT house FROM profiles WHERE id=?',houseOwner).first())?.house??0;
  } else p.ownHouse=false;
  if(p.castAt&&!fishingPier(p)) p.castAt=0;
  const instance=p.instance??'';
  const scope=worldScope(room,p.mode,instance);
  if(flingDeparture) await updateFlingRoom(query,flingDeparture,p,now,[['leave'],['escape']]);
  if(p.mode==='fling'){
    if(flingCommands.length||Math.hypot(p.moveVx??0,p.moveVz??0)>.1) p.flingActiveAt=now;
    const roomStart=Date.now();
    const packet=await updateFlingRoom(query,scope,p,now,flingCommands,account);
    flingRoomMs=Date.now()-roomStart;
    const previousSupport=p.flingSupport;
    if(p.ground&&previousSupport&&packet.state.objects[previousSupport[5]]){
      const [sx,sz,sy,rx,rz,id]=previousSupport;
      const [x,y,z,qx,,qz]=packet.state.objects[id];
      const top=y+flingPlacements[id].type.size[1]/2;
      if(Math.abs(p.x-sx)<rx&&Math.abs(p.z-sz)<rz&&Math.abs(p.y-sy)<.15&&Math.abs(qx)+Math.abs(qz)<.28&&
        Math.hypot(x-sx,z-sz,top-sy)<1.8){
        const nextX=p.x+x-sx,nextZ=p.z+z-sz;
        if(!flingWall(nextX,top+.34,nextZ)) Object.assign(p,{x:nextX,y:top,z:nextZ});
      }
    }
    const support=packet.state.objects.findIndex(([x,y,z,qx,,qz],i)=>{
      const {type}=flingPlacements[i];
      return ['pallet','cart','crate','trunk'].includes(type.model)&&Math.abs(qx)+Math.abs(qz)<.27&&
        Math.abs(x-p.x)<type.size[0]*.44&&Math.abs(z-p.z)<type.size[2]*.44&&Math.abs(y+type.size[1]/2-p.y)<.48;
    });
    if(support>=0){
      const [x,y,z]=packet.state.objects[support];
      const sizes=flingPlacements[support].type.size;
      p.flingSupport=[x,z,y+sizes[1]/2,sizes[0]*.44,sizes[2]*.44,support];
    }else p.flingSupport=null;
    if(packet.changed?.problem) notice(packet.changed.problem);
    const doll=packet.state.dolls?.[p.id];
    if(doll){
      const [x,y,z]=doll.parts[0];
      Object.assign(p,{x,y:Math.max(0,y-.59),z,ground:false,vy:doll.parts[0][8],flingRecover:true});
      clearMotion(p);
    }else if(p.flingRecover){
      const [x,y,z]=packet.recovered?.[p.id]??[p.x,p.y,p.z];
      if(flingWall(x,y+.18,z)) Object.assign(p,{x:0,y:0,z:20,ground:true,vy:0});
      else Object.assign(p,{x,y,z,ground:false,vy:0});
      p.flingRecover=false;
      clearMotion(p);
    }
    const goals={...packet.changed,lookout:!doll&&p.ground&&p.y>=1.7&&Math.hypot(p.x-54,p.z-33)<3.2};
    for(const [index,{key,name,reward}] of flingAwards.entries()){
      const bit=1<<index;
      if(!goals[key]||(p.fling_progress&bit)) continue;
      const credit=await query('UPDATE profiles SET fling_progress=fling_progress|?,coins=coins+? WHERE id=? AND (fling_progress & ?)=0 RETURNING '+playerFields,bit,reward,account,bit).first();
      if(credit){
        profile=credit;
        Object.assign(p,credit);
        notice(name+' · '+reward+'코인');
      }else if(!profile) await refresh();
    }
    if(profile) events.push(['profile',profileView(p)]);
    if(packet.revision!==data.flingRevision||packet.materialSound?.length) flingFrame={...flingPacket(packet),scope};
  }
  if(p.mode==='mine'&&(p.mineScope!==scope||now-(p.mineStockAt??0)>850)){
    writes.push(stockMine(query,scope,now));
    p.mineScope=scope;
    p.mineStockAt=now;
  }
  const reads=[
    instance?
      query("SELECT s.state,s.updated,s.owner FROM presence s JOIN orbit_accounts a ON a.profile_id=s.owner WHERE json_extract(state,'$.instance')=? AND json_extract(state,'$.mode')=? AND s.owner<>? AND s.updated>? ORDER BY s.updated DESC,s.id LIMIT 23",instance,p.mode,account,now-peerGrace):
      query("SELECT s.state,s.updated,s.owner FROM presence s JOIN orbit_accounts a ON a.profile_id=s.owner WHERE s.room=? AND COALESCE(json_extract(state,'$.instance'),'')='' AND json_extract(state,'$.mode')=? AND s.owner<>? AND s.updated>? ORDER BY s.updated DESC,s.id LIMIT 23",room,p.mode,account,now-peerGrace),
    query('SELECT seq,name,text,player_id,sent FROM messages WHERE room=? AND seq>? AND sent>? ORDER BY seq LIMIT 30',scope,p.cursor,now-60000),
    ...(p.mode==='hub'?[]:[query('SELECT first,second,started FROM orbit_high_fives WHERE scope=? AND started>? ORDER BY started',scope,now-2400)])
  ];
  if(p.mode==='mine') reads.push(query('SELECT slot,tier,hp,cycle,ready FROM orbit_veins WHERE scope=? ORDER BY slot',scope));
  if(p.mode==='egg') reads.push(query('SELECT id,slot,x,z FROM orbit_egg_drops WHERE scope=? AND expires>? ORDER BY expires DESC LIMIT 10',scope,now));
  if(joining) {
    writes.push(query('DELETE FROM orbit_egg_drops WHERE expires<?',now));
    writes.push(query('DELETE FROM orbit_party_invites WHERE expires<?',now));
    writes.push(query('DELETE FROM presence WHERE updated<?',now-60000));
    writes.push(query('DELETE FROM orbit_fling_rooms WHERE updated<?',now-3600000));
    writes.push(query('DELETE FROM messages WHERE sent<?',now-86400000));
    writes.push(query('DELETE FROM orbit_high_fives WHERE started<?',now-60000));
    writes.push(query('DELETE FROM orbit_finishes WHERE run<?',now-86400000));
    writes.push(query('DELETE FROM orbit_fish_catches WHERE cast_at<?',now-86400000));
    writes.push(query('DELETE FROM pulse_players WHERE updated<?',now-3600000));
    writes.push(query('DELETE FROM pulse_rounds WHERE started<?',now-3600000));
  }
  writes.push(query('INSERT INTO presence(id,owner,room,state,updated) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET room=excluded.room,state=excluded.state,updated=excluded.updated WHERE excluded.updated>=presence.updated',id,account,room,JSON.stringify(p),now));
  const rosterStart=Date.now();
  const results=await db.batch([...writes,...reads]);
  if(p.mode==='fling') flingRosterMs=Date.now()-rosterStart;
  const [presence,chats,pairs,adventure]=results.slice(writes.length);
  const seen=new Set();
  const players=presence.results.flatMap(other=>{
    if(seen.has(other.owner)) return [];
    seen.add(other.owner);
    const peer=JSON.parse(other.state);
    return {...publicPlayer(peer,now,other.updated),motionTrail:peer.motionTrail,
      moveVx:peer.moveVx,moveVz:peer.moveVz};
  });
  players.unshift({...publicPlayer(p,now),serverTime:Date.now(),windRun:p.windRun??null,flingSupport:p.flingSupport??null,flingSafe:p.flingSafe!==false,flingRecover:!!p.flingRecover,ownHouse:p.ownHouse,raceSplits:p.raceSplits??[],newRaceBest:!!p.newRaceBest,oreNodes:p.mode==='mine'?adventure?.results:undefined,eggDrops:p.mode==='egg'?adventure?.results:undefined,eggHatch:p.eggHatch,arena:p.arena,pickaxe:p.pickaxe,pickHit:p.pickHit,lastPick:p.lastPick});
  if(pairs?.results.length){
    const roster=new Map(players.filter(player=>player.mode===p.mode).map(player=>[player.id,player]));
    for(const pair of pairs.results){
      const first=roster.get(pair.first),second=roster.get(pair.second);
      if(!first||!second) continue;
      if(first.highFiveWant===second.id) first.highFiveWant=null;
      if(second.highFiveWant===first.id) second.highFiveWant=null;
      first.highFive={at:pair.started,target:second.id};
      second.highFive={at:pair.started,target:first.id};
    }
  }
  events.push(['state',players]);
  if(flingFrame) events.push(['fling-state',flingFrame]);
  for(const {seq,name,text,player_id,sent} of chats.results) events.push(['chat',{seq,name,text,id:player_id,age:now-sent}]);
  return Response.json({events,actionAck:p.actionAck??0,workerMs:Date.now()-now,flingRoomMs,flingRosterMs},{headers:{'Cache-Control':'no-store'}});
}

async function apiRequest(request,{DB:db,ORBIT_PAGES_ORIGIN:pagesOrigin},url){
  const origin=request.headers.get('Origin');
  const pages=!!pagesOrigin&&origin===pagesOrigin&&origin!==url.origin;
  if(origin&&origin!==url.origin&&!pages) return json({error:'요청 주소를 확인해 주세요.'},403);
  const path=url.pathname;
  const allowed=path==='/api/account/me'?'GET':'POST';
  let response;
  if(request.method==='OPTIONS'&&pages&&request.headers.get('Access-Control-Request-Method')===allowed){
    response=new Response(null,{status:204,headers:{
      'Access-Control-Allow-Methods':allowed,
      'Access-Control-Allow-Headers':'Content-Type, Authorization',
      'Access-Control-Max-Age':'86400'
    }});
  }else if(request.method!==allowed) response=json({error:'지원하지 않는 요청이에요.'},405);
  else if(path==='/api/sync'){
    const data=await readJson(request,24576);
    response=data&&typeof data==='object'?await sync(data,db,request,pages):json({},400);
  }else response=await accountRequest(request,db,path.slice('/api/account/'.length),pages);
  response.headers.append('Vary','Origin');
  if(pages) response.headers.set('Access-Control-Allow-Origin',pagesOrigin);
  return response;
}

export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    const path=url.pathname;
    if(path==='/api/sync'||path.startsWith('/api/account/')) return apiRequest(request,env,url);
    if(path==='/health') return Response.json({ready:!!env.DB});
    if(path==='/Orbit-Arcade-Setup.cmd'){
      if(!['https:','http:'].includes(url.protocol)||!/^[a-z0-9.-]+$/i.test(url.hostname)) return new Response(null,{status:400});
      const installer=assets[path][1].replace('__ORBIT_ORIGIN__',url.origin);
      return new Response(installer,{headers:{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename=Orbit-Arcade-Setup.cmd','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
    }
    if(Object.hasOwn(assets,path)) {
      const [type,body,binary]=assets[path];
      return new Response(binary?Uint8Array.from(atob(body),ch=>ch.charCodeAt(0)):body,{headers:{'Content-Type':type,'Cache-Control':path.startsWith('/three')?'public,max-age=86400':'no-cache','X-Content-Type-Options':'nosniff'}});
    }
    return new Response('페이지를 찾을 수 없어요.',{status:404});
  }
};
