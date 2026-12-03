import {inventoryItems,townShops,atShopCounter,games,vehicles,fishSpecies,near,fishingPier,secrets,raceRoute,coastStops,metroClues,metroGates,metroLimit,houseSofa,cafeMenu,coastSeats,atCafeCounter,onCoastFoot,windCards,windRoutes,windMask,windCount,nearWindCard,windBadges,windMedalTier} from './world.js';
import {achievements,bestSplits,raceTime} from './journal.js';
const el=id=>document.getElementById(id);
function updateLabel(id,value){
  const label=el(id);
  if(label.textContent!==value) label.textContent=value;
}
const timeText=ms=>(Math.max(0,ms)/1000).toFixed(2)+'초';
const button=(text,click)=>{
  const control=document.createElement('button');
  control.type='button';
  control.textContent=text;
  control.onclick=click;
  return control;
};

export function bindExperiences(socket,{releasePointer,clearControls,photoMode,guideWind}){
  const dialog=el('extras-dialog');
  const content=el('extras-content');
  const status=el('extras-status');
  const partyButtons=[el('party-open'),el('game-party')];
  let view='',account={},player,players=[],party={},hint='',phase='',audio;
  let windCard,windResult;
  let clueNotes=[],seatChoice=null,order=null,orderRetry,gestureKey='';
  const canGesture=p=>p&&p.mode!=='hub'&&p.ground&&!p.ride&&!p.passenger&&!p.sitting;
  function send(event,detail){socket.emit(event,detail);}
  function section(label,...items){
    const block=document.createElement('section');
    const title=document.createElement('h3');
    title.textContent=label;
    block.append(title,...items);
    return block;
  }
  const text=value=>Object.assign(document.createElement('p'),{textContent:value});
  function toggleRadio(){
    if(audio){
      audio.close();
      audio=null;
    }else{
      const Audio=window.AudioContext??window.webkitAudioContext;
      if(!Audio){status.textContent='이 브라우저에서는 라디오를 재생할 수 없어요.';return;}
      audio=new Audio();
      audio.resume().catch(()=>{});
      const volume=audio.createGain();
      volume.gain.value=.038;
      volume.connect(audio.destination);
      [130.81,164.81,196,261.63].forEach((frequency,i)=>{
        const tone=audio.createOscillator(),gain=audio.createGain();
        tone.type='sine';
        tone.frequency.value=frequency;
        gain.gain.value=.27;
        tone.connect(gain).connect(volume);
        const pulse=audio.createOscillator();
        pulse.frequency.value=.23+i*.071;
        const modulation=audio.createGain();
        modulation.gain.value=.17;
        pulse.connect(modulation).connect(gain.gain);
        pulse.start();
        tone.start();
      });
    }
    render();
  }
  function gestureTargets(){
    if(!canGesture(player)) return [];
    return players.filter(p=>p.id!==player.id&&canGesture(p)&&near(player,p.x,p.z,2.5)&&Math.abs(player.y-p.y)<=.8)
      .sort((a,b)=>Number(b.highFiveWant===player.id)-Number(a.highFiveWant===player.id));
  }
  const shopView=()=>view==='cafe'||view.startsWith('shop-');
  function sendOrder(){
    send('cafe-order',[order.item,order.receipt]);
    clearTimeout(orderRetry);
    orderRetry=setTimeout(()=>{
      if(!order) return;
      order.retry=true;
      if(shopView()){
        status.textContent='응답을 기다리고 있어요. 같은 주문을 다시 확인할 수 있어요.';
        render();
      }
    },4000);
  }
  const windMedals=['기록 없음','동','은','금'];
  const bestWind=()=>{
    try{return JSON.parse(account.wind_bests??'[]');}
    catch{return [];}
  };
  function windDirection(card){
    guideWind(card.id);
    dialog.close();
  }
  function startWind(card){
    guideWind(card.id);
    dialog.close();
    send('wind-start',card.id);
  }
  function windRouteRow(course,index){
    const row=document.createElement('details');
    row.className='wind-route';
    const label=document.createElement('summary');
    const count=windCount((account.postcards??0)&windMask(index));
    label.textContent=course.name+' · '+count+'/4';
    const [first,...others]=windCards.slice(index*4,index*4+4);
    const best=bestWind()[index]??0;
    const thresholds=course.limits.map((seconds,i)=>windMedals[3-i]+' '+seconds+'초').join(' · ');
    row.append(label,text(thresholds+' 이내'),text(best?'개인 최고 '+timeText(best)+' · '+windMedals[windMedalTier(index,best)]:'아직 완주 기록이 없어요.'));
    if(onCoastFoot(player??{})&&!player.sitting&&!player.windRun&&nearWindCard(player,first)){
      row.append(button('타임어택 시작',()=>startWind(first)));
    }
    for(const card of [first,...others]){
      const item=text(((account.postcards??0)&(1<<card.id)?'✓ ':'○ ')+card.title+' ');
      if(player?.mode==='coast') item.append(button('지도',()=>windDirection(card)));
      if((account.postcards??0)&(1<<card.id)){
        item.append(button('읽기',()=>{windCard={id:card.id};open('windCard');}));
      }
      row.append(item);
    }
    return row;
  }
  function render(){
    if(view==='garage'){
      el('extras-title').textContent='차고';
      const rows=vehicles.map((vehicle,i)=>{
        const owned=!!((account.vehicles??0)&(1<<i));
        const active=player?.ride===i+1;
        const item=button(active?'탑승 중':owned?(player?.mode==='coast'?'타기':'보유 중'):vehicle.price+'코인',()=>send('vehicle',i));
        item.disabled=active||(owned&&player?.mode!=='coast');
        const label=document.createElement('strong');
        label.textContent=vehicle.name;
        const row=document.createElement('div');
        row.className='extras-row';
        row.append(label,text(vehicle.speed+' m/s'),item);
        return row;
      });
      if(player?.ride||player?.passenger) rows.push(button('내리기 [X]',()=>send('dismount')));
      const driver=players.find(p=>p.ride===4&&p.id!==player?.id&&player&&near(player,p.x,p.z,4));
      if(driver) rows.push(button(driver.name+'의 조수석 타기',()=>send('passenger',driver.id)));
      content.replaceChildren(text('보유 코인 '+(account.coins??0)),...rows);
    }else if(shopView()){
      const shop=view==='cafe'?null:townShops[Number(view.slice(5))];
      el('extras-title').textContent=shop?.name??'솔라 해변 카페';
      const rows=inventoryItems.flatMap((drink,item)=>{
        if(shop?item!==cafeMenu.length+townShops.indexOf(shop):item>=cafeMenu.length) return [];

        const option=button(drink.price+'코인 주문',()=>{
          order={item,receipt:crypto.randomUUID()};
          status.textContent='주문 확인 중…';
          sendOrder();
          render();
        });
        option.disabled=!!order||!player||!(shop?atShopCounter(player,shop):atCafeCounter(player))||(!account.opCoins&&(account.coins??0)<drink.price);
        const row=document.createElement('div');
        row.className='extras-row';
        row.append(text(drink.name),option);
        return row;
      });
      if(order?.retry) rows.push(button('같은 주문 다시 확인',()=>{
        order.retry=false;
        sendOrder();
        render();
      }));
      content.replaceChildren(text('보유 코인 '+(account.coins??0)),...rows);
    }else if(view==='gestures'){
      el('extras-title').textContent='친구 제스처';
      const act=(event,value)=>{send(event,value);dialog.close();};
      const own=canGesture(player);
      const wave=button('손 흔들기',()=>act('gesture','wave'));
      const photo=button('단체 사진 포즈',()=>act('gesture','photo'));
      wave.disabled=photo.disabled=!own;
      const targets=gestureTargets().map(p=>button(
        p.name+(p.highFiveWant===player.id?' · 하이파이브 수락':' · 하이파이브 요청'),()=>act('high-five',p.id)));
      content.replaceChildren(wave,photo,text('사진 포즈는 7초 유지돼요. 친구와 함께 포즈를 취한 뒤 P로 촬영하세요.'),
        section('하이파이브',...(targets.length?targets:[text('서로 가까이 서면 하이파이브를 요청하거나 수락할 수 있어요.')])));
    }else if(view==='party'){
      el('extras-title').textContent='친구 파티';
      const rows=[];
      if(!party.members?.length){
        rows.push(button('파티 만들기',()=>send('party-create')));
        if(party.invites?.length) rows.push(section('받은 초대',...party.invites.map(invite=>button(invite.name+'의 초대 수락',()=>send('party-accept',invite.id)))));
        else rows.push(text('같은 서버나 온라인 친구를 초대할 수 있어요.'));
      }else{
        rows.push(section('파티원',text(party.members.map(x=>x.name+(x.leader?' (파티장)':'')).join(' · '))));
        if(party.leader){
          const chooser=document.createElement('select');
          chooser.setAttribute('aria-label','함께 갈 게임');
          for(const [key,game] of Object.entries(games)) if(key!=='deep') chooser.add(new Option(game.title,key));
          chooser.value=el('party-destination')?.value??player?.mode??'coast';
          chooser.id='party-destination';
          rows.push(section('같이 이동',chooser,button('파티와 입장',()=>{
            send('party-go',chooser.value);
            dialog.close();
          })));
          rows.push(section('친구 초대',...(party.candidates?.length?party.candidates.map(person=>button(person.name+' 초대',()=>send('party-invite',person.id))):[text('초대할 수 있는 접속자가 없어요.')])));
        }
        rows.push(button(party.leader?'파티 해산':'파티 나가기',()=>send('party-leave')));
      }
      content.replaceChildren(...rows);
    }else if(view==='journal'){
      el('extras-title').textContent='탐험 일지';
      const goals=achievements(account);
      const unlocked=goals.filter(goal=>goal.value>=goal.goal).length;
      const rows=goals.map(({title,description,value,goal})=>{
        const item=document.createElement('li');
        const label=Object.assign(document.createElement('strong'),{textContent:title});
        const progress=document.createElement('progress');
        progress.max=goal;
        progress.value=Math.min(value,goal);
        progress.setAttribute('aria-label',title+' 진행률');
        const state=Object.assign(document.createElement('span'),{
          textContent:value>=goal?'달성':value+' / '+goal
        });
        state.className=value>=goal?'goal-complete':'goal-count';
        item.append(label,state,text(description),progress);
        return item;
      });
      const list=document.createElement('ul');
      list.className='goal-list';
      list.append(...rows);
      const visited=text('명소 '+coastStops.filter((_,i)=>(account.tour??0)&(1<<i)).length+' / '+coastStops.length);
      const landmarks=document.createElement('ul');
      landmarks.className='landmark-list';
      landmarks.append(...coastStops.map(([,,name],i)=>Object.assign(document.createElement('li'),{
        textContent:((account.tour??0)&(1<<i)?'✓ ':'○ ')+name
      })));
      const best=bestSplits(account);
      const race=section('해안 레이스',text(account.race_best?'개인 최고 '+raceTime(account.race_best):'아직 완주 기록이 없어요.'));
      if(best.length) race.append(text('체크포인트 통과 '+best.map(raceTime).join(' · ')));
      content.replaceChildren(button('바람 우체국 · 엽서 '+windCount(account.postcards)+'/24',()=>open('wind')),button('새 도전 보상',()=>open('windBadges')),section('도전과제 '+unlocked+' / '+goals.length,list),section('솔라 만 여행',visited,landmarks),race);
    }else if(view==='wind'){
      el('extras-title').textContent='솔라 만 바람 우체국';
      const rows=[text('엽서 '+windCount(account.postcards)+'/24 · 소인함에서 E를 누르세요. 코스 엽서를 모두 모으면 60코인을 받아요.'),
        text('출발 소인함에서 타임어택을 시작한 뒤 순서대로 E를 누르세요. 메달마다 한 번씩 코인을 받아요.'),
        button('도전 보상',()=>open('windBadges'))];
      if(player?.windRun) rows.push(button('진행 중인 타임어택 취소',()=>{send('wind-cancel');dialog.close();}));
      content.replaceChildren(...rows,...windRoutes.map(windRouteRow));
    }else if(view==='windCard'){
      const card=windCards[windCard.id];
      el('extras-title').textContent=card.title;
      const rows=[text(windRoutes[card.course].name+' · '+(card.stop+1)+'/4'),text(card.line)];
      if(windCard.fresh&&windCard.complete) rows.push(text('코스 엽서 완성 · 60코인 획득'));
      if(card.stop===0&&!player?.windRun&&player&&nearWindCard(player,card)){
        rows.push(button('타임어택 시작',()=>startWind(card)));
      }
      content.replaceChildren(...rows,button('엽서첩',()=>open('wind')));
    }else if(view==='windResult'){
      el('extras-title').textContent=windRoutes[windResult.course].name+' 완주';
      const medal=windMedalTier(windResult.course,windResult.elapsed);
      content.replaceChildren(text(timeText(windResult.elapsed)+(medal?' · '+windMedals[medal]+'메달':'')),
        text('개인 최고 '+timeText(windResult.best)),text(windResult.reward?windResult.reward+'코인 획득':'다시 달려 개인 기록을 줄여 보세요.'),
        button('엽서첩',()=>open('wind')));
    }else if(view==='windBadges'){
      el('extras-title').textContent='솔라 만과 아케이드 도전';
      const rows=windBadges.map(([name,goal,reward,eligible],index)=>{
        const claimed=!!(account.wind_badges&(1<<index));
        const available=eligible(account);
        const claim=button(claimed?'수령 완료':available?'받기':'진행 중',()=>send('wind-badge',index));
        claim.disabled=claimed||!available;
        return section(name,text(goal+' · '+reward+'코인'),claim);
      });
      content.replaceChildren(text('보상 수령 '+windCount(account.wind_badges)+'/24'),...rows);
    }else if(view==='fishing'){
      el('extras-title').textContent='마리나 낚시 도감';
      content.replaceChildren(text('솔라 피어 끝에서 F를 눌러 찌를 던지고, 3초 뒤 F를 다시 눌러 감으세요.'),
        ...fishSpecies.map((fish,i)=>text(((account.fish??0)&(1<<i)?'✓ '+fish.name:'미발견 어종')+' · '+fish.reward+'코인')));
    }else if(view==='house'){
      el('extras-title').textContent='집 관리';
      const decor=player?.decor??0;
      const rows=[button(audio?'라디오 끄기':'라디오 켜기',toggleRadio)];
      if(player?.ownHouse){
        rows.push(button('벽·가구 테마 변경',()=>send('house-style',(decor+1)%3+(decor>=3?3:0))));
        rows.push(button(decor>=3?'조명 끄기':'조명 켜기',()=>send('house-style',decor>=3?decor-3:decor+3)));
        rows.push(button('친구 파티에서 집에 초대',()=>open('party')));
      }
      rows.push(text('소파 가까이에서 E를 누르면 앉거나 일어나요.'));
      content.replaceChildren(...rows);
    }
  }
  function open(which){
    view=which;
    releasePointer();
    clearControls();
    status.textContent='';
    if(which==='party') send('party-info');
    render();
    if(!dialog.open) dialog.showModal();
  }
  dialog.addEventListener('close',()=>{if(!dialog.open) view='';});
  el('extras-close').onclick=()=>dialog.close();
  for(const partyButton of partyButtons) partyButton.onclick=()=>open('party');
  el('garage-open').onclick=()=>open('garage');
  el('game-garage').onclick=()=>open('garage');
  el('fish-book').onclick=()=>open('fishing');
  for(const id of ['journal-open','game-journal']) el(id).onclick=()=>open('journal');
  el('game-wind').onclick=()=>open('wind');
  socket.on('wind-card',data=>{windCard=data;open('windCard');});
  socket.on('wind-finish',data=>{windResult=data;open('windResult');});
  el('house-options').onclick=()=>open('house');
  el('photo-open').onclick=()=>photoMode(true);
  el('experience-interact').onclick=()=>interact();
  el('cafe-open').onclick=()=>open('cafe');
  el('gestures-open').onclick=()=>open('gestures');
  el('bench-action').onclick=()=>interactBench();
  el('ride-exit').onclick=()=>send('dismount');
  el('signal-left').onclick=()=>send('signal',-1);
  el('signal-right').onclick=()=>send('signal',1);
  socket.on('cafe-order',({receipt})=>{
    if(order?.receipt!==receipt) return;
    clearTimeout(orderRetry);
    order=null;
    if(shopView()) render();
  });
  el('fish-cast').onclick=()=>send('fish');
  el('firework-launch').onclick=()=>send('firework');
  socket.on('party',data=>{
    const changed=JSON.stringify(data)!==JSON.stringify(party);
    party=data;
    for(const control of partyButtons){
      const label=data.invites.length?'파티 · 초대 '+data.invites.length:data.members.length?'파티 · '+data.members.length+'명':'친구 파티';
      if(control.textContent!==label) control.textContent=label;
    }
    if(changed&&view==='party') render();
  });
  socket.on('clue',data=>{
    clueNotes[data.index]=data.text;
    el('case-notes').textContent=clueNotes.filter(Boolean).join(' · ');
  });
  const poll=setInterval(()=>{if(socket.connected) send('party-info');},7000);
  addEventListener('pagehide',event=>{if(!event.persisted) clearInterval(poll);});
  function interactBench(){
    if(player?.seat!=null) send('bench',null);
    else if(seatChoice!=null) send('bench',seatChoice);
  }
  function interact(){
    if(player?.mode==='coast'&&(player.secretArea||secrets.some(s=>!s.lighthouse&&near(player,s.x,s.z,4)))) send('discover');
    else if(player?.mode==='metro') send('metro-use');
    else if(player?.mode==='house') send('sit');
  }
  function key(code){
    if(!player) return;
    if(code==='KeyE'){
      if(player.seat!=null||seatChoice!=null) interactBench();
      else if(atCafeCounter(player)) open('cafe');
      else interact();
    }
    if(code==='KeyQ'&&player.ride===4) send('signal',-1);
    if(code==='KeyR'&&player.ride===4) send('signal',1);
    if(code==='KeyF'&&fishingPier(player)) send('fish');
    if(code==='KeyX'&&(player.ride||player.passenger)) send('dismount');
    if(code==='KeyP') photoMode();
  }
  function update(p,list){
    const worldChanged=p.mode!==player?.mode||p.instance!==player?.instance;
    if(worldChanged) {
      if(audio){audio.close();audio=null;}
      clueNotes=[];
      el('case-notes').textContent='';
    }
    if(p.mode==='metro'&&p.started!==player?.started){
      clueNotes=[];
      el('case-notes').textContent='';
    }
    const counterChanged=atCafeCounter(p)!==(player&&atCafeCounter(player));
    if(worldChanged&&dialog.open&&(shopView()||view==='gestures')) dialog.close();
    const vehicleChanged=p.ride!==player?.ride||p.passenger!==player?.passenger;
    const houseChanged=p.decor!==player?.decor;
    player=p;
    el('game-wind').hidden=p.mode!=='coast';
    players=list;
    const coast=p.mode==='coast',metro=p.mode==='metro',house=p.mode==='house',race=p.mode==='race';
    el('game-garage').hidden=!coast;
    el('ride-exit').hidden=!coast||!(p.ride||p.passenger);
    el('fish-book').hidden=!coast;
    el('house-options').hidden=!house;
    el('coast-clock').hidden=!coast;
    el('coast-audio').hidden=!coast;
    el('cafe-open').hidden=!atCafeCounter(p);
    el('gestures-open').hidden=p.mode==='hub';
    const targets=gestureTargets();
    const incoming=targets.some(target=>target.highFiveWant===p.id);
    updateLabel('gestures-open',incoming?'하이파이브 요청 받음':'친구 제스처');
    const newGestureKey=JSON.stringify([!!canGesture(p),targets.map(target=>[target.id,target.highFiveWant])]);
    if(view==='gestures'&&gestureKey!==newGestureKey) render();
    gestureKey=newGestureKey;
    if(shopView()&&counterChanged) render();
    for(const [id,side] of [['signal-left',-1],['signal-right',1]]){
      const control=el(id);
      control.hidden=p.ride!==4;
      const value=String(p.signal===side);
      if(control.getAttribute('aria-pressed')!==value) control.setAttribute('aria-pressed',value);
    }
    const localSeats=onCoastFoot(p)&&p.seat==null?coastSeats.filter(seat=>
      Math.abs(p.y-seat.y)<=1.25&&near(p,seat.x,seat.z,2.5)):[];
    const used=new Set(list.filter(person=>person.id!==p.id&&person.seat!=null).map(person=>person.seat));
    const available=localSeats.filter(seat=>!used.has(seat.id)).sort((a,b)=>
      Math.hypot(p.x-a.x,p.z-a.z)-Math.hypot(p.x-b.x,p.z-b.z))[0];
    seatChoice=available?.id??null;
    const bench=el('bench-action');
    bench.hidden=p.seat==null&&!localSeats.length;
    bench.disabled=p.seat==null&&!available;
    if(!bench.hidden) updateLabel('bench-action',p.seat!=null?'일어나기 [E]':available?
      available.label+' 앉기 [E]':'벤치 사용 중');
    el('photo-open').hidden=p.mode==='hub';
    const pier=fishingPier(p);
    const waiting=p.castAt&&Date.now()-p.castAt<15000;
    el('fish-cast').hidden=!pier;
    if(pier) updateLabel('fish-cast',waiting?(Date.now()-p.castAt<3000?'입질 기다리는 중':'낚싯대 당기기 [F]'):'낚시 [F]');
    el('firework-launch').hidden=!pier;
    let next='';
    if(coast){
      if(p.secretArea) next='비밀 장소에서 나오기 [E]';
      else if(!p.ride&&!p.passenger&&secrets.some(s=>!s.lighthouse&&near(p,s.x,s.z,4))) next='수상한 표식 살펴보기 [E]';
      else if(p.passenger) next='동승 중 · X로 내리기';
      else if(p.ride) next=vehicles[p.ride-1].name+' · X로 내리기';
    }
    if(metro&&(metroClues.some(([x,z])=>near(p,x,z,7))||metroGates.some(([x,z])=>near(p,x,z,8)))) next='조사하기 [E]';
    if(house&&(p.sitting||near(p,...houseSofa,3))) next=p.sitting?'일어나기 [E]':'소파에 앉기 [E]';
    const action=next.endsWith('[E]');
    el('experience-interact').hidden=!action;
    if(action) updateLabel('experience-interact',next);
    if(next!==hint){el('experience-hint').textContent=action?'':next;hint=next;}
    if(view==='garage'&&vehicleChanged||view==='house'&&houseChanged) render();
    if(race&&p.won) updateLabel('finish-note',timeText(p.finishMs)+' · 25코인 획득'+(p.newRaceBest?' · 개인 신기록':''));
    if(!race&&p.won) updateLabel('finish-note','코인 25개 획득');
  }
  return {
    open,
    profile(value){account=value;if(dialog.open&&(view==='garage'||view==='fishing'||shopView()||['journal','windBadges'].includes(view))) render();},
    notice(value){if(dialog.open) status.textContent=value;el('experience-notice').textContent=value;},
    update,key,
    objective(p){
      if(p.mode==='race'){
        if(p.elapsed<0) return Math.ceil(-p.elapsed/1000)+'초 후 출발';
        const checkpoint=raceRoute[p.raceIndex];
        if(p.won||!checkpoint) return '완주 · '+timeText(p.finishMs);
        const [x,z]=checkpoint;
        const distance=Math.round(Math.hypot(x-p.x,z-p.z));
        const bearing=['북','북동','동','남동','남','남서','서','북서'][(Math.round(Math.atan2(x-p.x,p.z-z)*4/Math.PI)+8)%8];
        return `체크포인트 ${p.raceIndex}/${raceRoute.length} · ${bearing} ${distance}m · ${timeText(p.elapsed)}`;
      }
      if(p.mode==='metro') return '단서 '+(p.clues??0).toString(2).replaceAll('0','').length+'/3 · 막차 출발까지 '+Math.max(0,Math.ceil((metroLimit-p.elapsed)/1000))+'초';
      if(p.mode==='house') return p.ownHouse?'내 집 · 파티장을 맡아 파티와 입장하면 친구를 초대할 수 있어요.':'파티장의 집';
      return '';
    },
    day(amount){
      const label=amount>.64?'낮':amount>.2?'해질녘·새벽':'밤';
      if(label!==phase){phase=label;el('coast-clock').textContent=label;}
    }
  };
}
