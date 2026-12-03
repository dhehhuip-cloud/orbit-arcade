import * as T from './three.js';
import {coastShops,coastTownPeople} from './coast-buildings.js';
import {townNPCs,canTalkTo,lighthouseAction,atLighthouseDeck,coastHouseDoor,mineDoor,houseExit,mineExit,mineSites,mineLift,deepLift,isMine,mineTool,eggSites,eggNest,eggHatchlings,
  arenaWalls,arenaBots,arenaSize,coastStops,coastHeight,near,onCoastFoot,cafe,teleportCost,petCost,coastCrab,
  mineTiers,pickaxes,deepPickaxes,attunePickCost,mineBench,eggKinds,eggRigCost,pulseTools,games,wardrobe,windCards,nearWindCard,windRoutes} from './world.js';
import {coastSights,mineScene,eggScene,bindNpcVoice} from './adventures-view.js';

import {windPostScene} from './wind-post-view.js';

const el=id=>document.getElementById(id);
const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
const button=(text,action)=>Object.assign(node('button',text),{type:'button',onclick:action});
const choices=(label,options)=>{
  const select=document.createElement('select');
  select.setAttribute('aria-label',label);
  options.forEach(([value,text])=>select.add(new Option(text,value)));
  return select;
};
const around=(p,x,z,radius)=>!!p&&near(p,x,z,radius);
const groupAt=(parent,x,y,z)=>{
  const group=new T.Group();
  group.position.set(x,y,z);
  parent.add(group);
  return group;
};
function orb(parent,x,y,z,width,height,depth,color){
  const mesh=new T.Mesh(new T.SphereGeometry(1,12,9),new T.MeshStandardMaterial({color,roughness:.72}));
  mesh.position.set(x,y,z);
  mesh.scale.set(width,height,depth);
  parent.add(mesh);
  return mesh;
}

export function createPet(parent){
  const root=groupAt(parent,1.14,.02,-.78);
  const cream=0xffe4bd,shade=0xd6a678;
  orb(root,0,.37,0,.30,.24,.44,cream);
  orb(root,0,.55,.33,.28,.28,.27,cream);
  orb(root,0,.45,.56,.16,.105,.15,0xffefd7);
  orb(root,0,.49,.675,.073,.058,.049,0x4b3440);
  const ears=[];
  for(const side of [-1,1]){
    orb(root,.11*side,.57,.549,.031,.037,.025,0x372b3d);
    const ear=orb(root,.243*side,.53,.35,.102,.2,.12,shade);
    ear.rotation.z=side*.25;
    ears.push(ear);
  }
  const legs=[];
  for(const x of [-.187,.187]) for(const z of [-.26,.26]) {
    const pivot=groupAt(root,x,.3,z);
    orb(pivot,0,-.12,0,.074,.19,.077,cream);
    orb(pivot,0,-.254,.035,.083,.055,.1,0xf5d6af);
    legs.push(pivot);
  }
  const tail=groupAt(root,0,.49,-.34);
  orb(tail,0,.17,-.12,.082,.22,.087,shade).rotation.x=-.57;
  const collar=new T.Mesh(new T.TorusGeometry(.208,.024,6,18),new T.MeshStandardMaterial({color:0x5cacb0}));
  collar.rotation.x=Math.PI/2;
  collar.position.set(0,.417,.26);
  root.add(collar);
  return {root,tail,legs,ears};
}
export function animatePet(pet,time,speed,standing){
  pet.root.visible=standing;
  if(!standing) return;
  const gait=Math.min(1,speed/4.8),phase=time*(.008+gait*.003);
  pet.root.position.y=.012+Math.abs(Math.sin(phase))*.055*gait;
  pet.root.rotation.x=Math.sin(phase)*gait*.05;
  pet.tail.rotation.y=Math.sin(time*.012)*(.24+gait*.23);
  pet.legs.forEach((leg,i)=>{leg.rotation.x=Math.sin(phase+((i===0||i===3)?0:Math.PI))*.52*gait;});
  pet.ears.forEach((ear,i)=>{ear.rotation.x=Math.sin(phase+i*.45)*gait*.13;});
}

export function buildExpansion(stage,mode,box,sign){
  if(mode==='coast'||mode==='race'){
    const animateShops=coastShops(stage,box,sign);
    const [x,z]=coastHouseDoor;
    const house=groupAt(stage,x,0,z-5);
    box(house,0,2,0,8,4,8,0xf0d5b4);
    const roof=new T.Mesh(new T.ConeGeometry(6.25,2.2,4),new T.MeshStandardMaterial({color:0x446578}));
    roof.position.y=5.0;
    roof.rotation.y=Math.PI/4;
    house.add(roof);
    box(house,0,1.3,4.05,1.7,2.6,.2,0x33666d);
    for(const side of [-1,1]) {
      box(house,side*2.55,1.9,4.08,1.7,1.24,.14,0x859fa1);
      box(house,side*2.55,1.16,4.28,1.85,.23,.48,0xb87b59);
      for(let i=0;i<3;i++) orb(house,side*2.55+(i-1)*.42,1.45,4.3,.23,.26,.21,0x749e64);
    }
    sign(house,'오빗 하우스',0,3.28,4.17,'#ffedcc',.66);
    const [mx,mz]=mineDoor;
    const entrance=groupAt(stage,mx,0,mz+2);
    for(let i=0;i<9;i++){
      const theta=Math.PI*i/8;
      orb(entrance,Math.cos(theta)*2.36,Math.sin(theta)*2.5,0,.62,.72,.85,i%2?0x746571:0x615662);
    }
    box(entrance,0,1.2,.55,3.4,2.4,.21,0x272436);
    sign(entrance,'코인 노다지',0,3.1,-.4,'#ffe0a4',.66);
    if(mode==='race') return animateShops;
    const animatePeople=coastTownPeople(stage,sign);
    const animateSights=coastSights(stage,box,sign);
    const animateWind=windPostScene(stage);
    return (time,player,talking)=>{
      animateShops(time,player);
      animatePeople(time,player,talking);
      animateSights(time,player,talking);
      animateWind(time,player);
    };
  }
  if(mode==='house') sign(stage,'솔라 만으로',0,2.48,8.7,'#fbe8c8',.68);
  if(isMine(mode)) return mineScene(stage,box,sign,mode);
  if(mode==='egg') return eggScene(stage,box,sign);
  if(mode==='arena'){
    for(const [x,z,w,d,h] of arenaWalls){
      box(stage,x,h/2,z,w,h,d,0x34485c);
      box(stage,x,h+.04,z,w,.1,d,0x65d1cf);
      box(stage,x,h*.67,z+d/2+.015,w*.7,.12,.03,0x59748e);
    }
    for(const side of [-1,1]){
      box(stage,0,.035,side*20,38,.07,4,side>0?0x3e91ab:0xa44769);
      box(stage,side*19.92,1.3,0,.18,2.6,48,0x41596b);
      box(stage,0,1.3,side*23.88,40,2.6,.18,0x435a78);
    }
    for(const side of [-1,1]){
      box(stage,side*18.7,3.25,0,.16,.18,46,side>0?0x68ebdf:0xf193b0);
      for(const z of [-22,-11,0,11,22]){
        box(stage,side*19.29,2.7,z,.8,5.4,.65,0x536b83);
        box(stage,side*19,3.25,z,.2,.25,2.1,side>0?0x68ebdf:0xf193b0);
      }
    }
    const bots=Array.from({length:9},()=>robot(stage,0xe96190,box));
    return (time,p)=>{
      const a=p.arena;
      const visible=a?.kind==='bots'?arenaBots(a.size,time,a.rev):[];
      bots.forEach((bot,i)=>{
        const model=visible[i];
        bot.visible=!!model&&!a.disabled?.[model.id];
        if(!model) return;
        bot.position.set(model.x,.2+Math.sin(time*.004+i)*.14,model.z);
        bot.userData.eye.material.color.setHex(model.team?0xff7eac:0x8ae7ee);
      });
    };
  }
}
function robot(stage,color,box){
  const root=groupAt(stage,0,0,0);
  orb(root,0,.74,0,.58,.47,.49,0x64748d);
  orb(root,0,.4,0,.38,.17,.35,0x324658);
  root.userData.eye=box(root,0,.85,.46,.69,.11,.086,color);
  for(const side of [-1,1]) orb(root,side*.52,.76,0,.19,.24,.20,0xd1dce0);
  return root;
}

function cafeMusic(){
  const Audio=window.AudioContext??window.webkitAudioContext;
  let audio,master,next=0,note=0,lastActive;
  const progression=[[60,64,67,72],[57,60,64,69],[53,57,60,65],[55,59,62,67]];
  const order=[0,1,2,3,2,1,2,1];
  function unlock(){
    if(!Audio) return;
    if(!audio){audio=new Audio();master=audio.createGain();master.gain.value=0;master.connect(audio.destination);}
    if(audio.state!=='running') audio.resume().catch(()=>{});
  }
  return {unlock,update(active){
    if(!audio||audio.state!=='running') return;
    const t=audio.currentTime;
    if(active!==lastActive){master.gain.setTargetAtTime(active?.12:0,t,.24);lastActive=active;}
    if(!active) return;
    next=Math.max(next,t+.03);
    if(next>t+.45) return;
    const tones=progression[Math.floor(note/order.length)%progression.length];
    const voice=audio.createOscillator();
    voice.type=note%4===0?'triangle':'sine';
    voice.frequency.value=440*2**((tones[order[note%order.length]]-69)/12);
    const envelope=audio.createGain();
    envelope.gain.setValueAtTime(.001,next);
    envelope.gain.exponentialRampToValueAtTime(.44,next+.025);
    envelope.gain.exponentialRampToValueAtTime(.001,next+1.14);
    voice.connect(envelope).connect(master);
    voice.start(next);voice.stop(next+1.16);
    voice.onended=()=>envelope.disconnect();
    next+=.29;note++;
  }};
}

function friendPortrait(person,action){
  const portrait=button(Array.from(person.name.normalize().trim())[0]??'?',action);
  portrait.className='friend-portrait';
  portrait.setAttribute('aria-label',person.name+' 프로필');
  portrait.style.setProperty('--portrait','#'+(wardrobe[person.color]?.color??0x8268b7).toString(16).padStart(6,'0'));
  return portrait;
}

export function bindExpansion(socket,{clearControls,releasePointer,applySettings,firstPerson,friendList,friendJoined,showConversation,startMineSwing}){
  const dialog=el('expansion-dialog'),content=el('expansion-content');
  const interaction=el('expansion-interact'),legends=el('arena-controls');
  const speech=el('town-speech');
  const sceneMusic=cafeMusic();
  const voiceControl=el('npc-voice'),voice=bindNpcVoice(voiceControl);
  const eggDrop=el('egg-drop'),eggGear=el('egg-gear');
  const loadout=[...document.querySelectorAll('[data-pulse-slot]')];
  let roster={users:[],requests:[],sent:[],signed:false}, selectedFriend=null, friendCard=null, searched=false;
  let crabLine=-1,crabNearby=false;
  const countHatches=mask=>eggKinds.filter((_,i)=>mask&(1<<i)).length;
  let player,account={},view='',action=null,results=[],feedback=[],world='hub',nextSpeech=0,hideSpeech=0,nearCafe=false;
  const settings={
    nick:Math.max(.42,Math.min(1.12,Number(localStorage.getItem('orbit-name-scale'))||.68)),
    quality:localStorage.getItem('orbit-graphics')||'auto',
    classical:localStorage.getItem('orbit-cafe-music')!=='off'
  };
  let pendingCoin;
  function coinForm(event,receiver){
    const form=document.createElement('form');
    form.className='coin-form';
    const amount=document.createElement('input');
    Object.assign(amount,{type:'text',inputMode:'numeric',pattern:'[0-9]{1,13}',required:true,maxLength:13,placeholder:'코인 수량'});
    amount.setAttribute('aria-label','코인 수량');
    const submit=Object.assign(node('button',receiver?'보내기':'내 잔액에 지급'),{type:'submit'});
    const progress=node('output','');
    form.append(amount,submit,progress);
    form.onsubmit=e=>{
      e.preventDefault();
      const value=Number(amount.value);
      if(pendingCoin){progress.textContent='처리 중이에요.';return;}
      if(!Number.isSafeInteger(value)||value<1||value>1000000000000){
        progress.textContent='1코인 이상 입력해 주세요.';
        return;
      }
      const receipt=crypto.randomUUID();
      if(!socket.emit(event,receiver?[receiver,value,receipt]:[value,receipt])){
        progress.textContent='연결을 확인한 뒤 다시 시도해 주세요.';
        return;
      }
      pendingCoin={receipt,submit,progress,amount};
      submit.disabled=true;progress.textContent='처리 중…';
    };
    return form;
  }
  socket.on('coin-transfer',result=>{
    if(pendingCoin?.receipt!==result.receipt) return;
    pendingCoin.submit.disabled=false;
    pendingCoin.progress.textContent=result.ok?'완료':'잔액과 친구 상태를 확인해 주세요.';
    if(result.ok) pendingCoin.amount.value='';
    pendingCoin=undefined;
  });
  function render(){
    if(!dialog.open) return;
    const labels={settings:'환경 설정',friend:'친구',friendCard:'친구 프로필',coinTransfer:'코인 보내기',mineGear:'곡괭이 작업대',mineTool:'곡괭이 선택',eggGear:'달빛 보육소',shop:'솔라 만 장비',pulse:'펄스 아레나',feedback:'플레이 후기',install:'설치하기'};
    el('expansion-title').textContent=labels[view];
    if(view==='settings'){
      const size=document.createElement('input');
      Object.assign(size,{type:'range',min:.42,max:1.12,step:.02,value:settings.nick});
      const value=node('output',Math.round(settings.nick*100)+'%');
      const sizeLabel=node('label','캐릭터 닉네임 크기 ');
      sizeLabel.append(size,value);
      size.oninput=()=>{settings.nick=Number(size.value);value.textContent=Math.round(settings.nick*100)+'%';localStorage.setItem('orbit-name-scale',size.value);applySettings();};
      const quality=choices('그래픽 품질',[['auto','자동'],['low','가벼운 모드'],['high','선명하게']]);
      quality.value=settings.quality;
      quality.onchange=()=>{settings.quality=quality.value;localStorage.setItem('orbit-graphics',quality.value);applySettings();};
      const qualityLabel=node('label','그래픽 품질 ');
      qualityLabel.append(quality);
      const music=button(settings.classical?'카페 음악 끄기':'카페 음악 켜기',()=>{
        settings.classical=!settings.classical;localStorage.setItem('orbit-cafe-music',settings.classical?'on':'off');render();
      });
      const nick=document.createElement('input');
      Object.assign(nick,{value:account.name??'',maxLength:16,placeholder:'닉네임'});
      nick.setAttribute('aria-label','닉네임');
      const rename=document.createElement('form');
      rename.append(nick,Object.assign(node('button','닉네임 저장'),{type:'submit'}));
      rename.onsubmit=e=>{e.preventDefault();socket.emit('set-nickname',nick.value);};
      const npcVoice=button(voiceControl.textContent,()=>{voiceControl.click();render();});
      npcVoice.disabled=voiceControl.disabled;
      content.replaceChildren(rename,sizeLabel,qualityLabel,music,npcVoice);
      if(account.opAllowed){
        const toggle=button(account.opCoins?'OP 모드 끄기':'OP 모드 켜기',()=>socket.emit('op-coins',!account.opCoins));
        toggle.setAttribute('aria-pressed',String(!!account.opCoins));
        content.append(node('h3','관리자 코인'),toggle,Object.assign(node('p','내 잔액 '+account.coins.toLocaleString('ko-KR')+
          '코인 · OP를 꺼도 직접 지급한 코인은 남아요.'),{id:'op-wallet'}),coinForm('op-grant'));
      }
    }else if(view==='friend'){
      const form=document.createElement('form');
      const search=document.createElement('input');
      Object.assign(search,{type:'search',placeholder:'친구의 게임 아이디',maxLength:24,required:true,minLength:3,spellcheck:false});
      search.setAttribute('aria-label','친구의 게임 아이디');
      search.autocapitalize='none';
      const submit=Object.assign(node('button','검색'),{type:'submit'});
      form.append(search,submit);
      form.onsubmit=e=>{e.preventDefault();searched=true;socket.emit('find-friend',search.value);};
      const list=document.createElement('section');list.id='friend-results';
      const requests=document.createElement('section');requests.id='friend-requests';
      const sent=document.createElement('section');sent.id='friend-outbox';
      const friends=document.createElement('section');friends.id='friend-roster';
      content.replaceChildren(form,list,requests,sent,friends);
      renderFriends();
    }else if(view==='friendCard'){
      if(!friendCard){content.replaceChildren(node('p','친구의 접속 상태를 확인하는 중…'));return;}
      const {name,handle,game,joinable}=friendCard;
      const portrait=friendPortrait(friendCard,()=>socket.emit('friend-profile',handle));
      const join=button('들어가기',()=>socket.emit('friend-join',handle));
      join.disabled=!joinable;
      content.replaceChildren(portrait,node('h3',name),node('p','@'+handle),
        node('p',game==='hub'?'허브에 접속 중':game?'플레이 중 · '+games[game].title:'오프라인'),join,
        button('코인 보내기',()=>open('coinTransfer')),
        button('친구 목록',()=>open('friend')));
    }else if(view==='coinTransfer'){
      if(!friendCard) return;
      content.replaceChildren(node('p',friendCard.name+' · @'+friendCard.handle),
        node('p',account.opCoins?'OP 운영 코인으로 보냅니다.':'내 잔액 '+(account.coins??0).toLocaleString('ko-KR')+'코인'),
        coinForm('coin-transfer',friendCard.handle),button('친구 프로필',()=>open('friendCard')));
    }else if(view==='mineTool'){
      el('expansion-title').textContent='곡괭이 선택';
      const deep=world==='deep';
      const owned=(deep?deepPickaxes:pickaxes).slice(0,deep?account.mine_deep:account.pickaxe??1);
      const rows=owned.map((_,index)=>{
        const id=(index+1)*(deep?-1:1),tool=mineTool(account,id);
        const selected=account.mine_tool===id;
        const select=button(tool.name+' · 타격 '+tool.damage+(selected?' · 장착 중':''),()=>{
          socket.emit('pick-equip',id);dialog.close();
        });
        select.setAttribute('aria-pressed',String(selected));
        return select;
      });
      content.replaceChildren(node('p','이 층에서 사용할 곡괭이를 한 개 고르세요.'),...rows,
        button('장착 해제',()=>{socket.emit('pick-equip',0);dialog.close();}));
    }else if(view==='mineGear'){
      const deep=world==='deep',tools=deep?deepPickaxes:pickaxes;
      const level=deep?account.mine_deep:account.pickaxe??1;
      const tool=mineTool(account,level*(deep?-1:1))??tools[0],next=tools[level];
      const upgrade=button(next?'강화 · '+next.name+' · '+next.cost.toLocaleString('ko-KR')+'코인':'최고 단계',()=>socket.emit('pick-upgrade'));
      upgrade.disabled=!next||(!account.opCoins&&account.coins<next.cost);
      const rates=node('ul','');rates.className='ore-rates';
      for(const tier of mineTiers(world).filter(tier=>!tier.hidden)){
        const row=node('li',tier.name+' · HP '+tier.hp.toLocaleString('ko-KR')+' · '+tier.weight/10+'% · '+tier.level+'단계');
        row.style.setProperty('--ore-color','#'+tier.color.toString(16).padStart(6,'0'));
        rates.append(row);
      }
      const items=[node('p','보유 '+(account.coins??0).toLocaleString('ko-KR')+'코인'),
        node('p',level+'단계 '+tool.name+' · 타격 '+tool.damage),upgrade];
      if(!deep){
        if(account.mine_attuned) items.push(node('p','심층 승강기 개방 · 철길 끝에서 내려갈 수 있어요.'));
        else{
          const attune=button('알 수 없는 강화 · '+attunePickCost.toLocaleString('ko-KR')+'코인',()=>socket.emit('pick-attune'));
          attune.disabled=level<7||(!account.opCoins&&account.coins<attunePickCost);
          items.push(node('p','7단계 심연 곡괭이에서 특수 강화가 열려요. 강화해도 단계는 그대로예요.'),attune);
        }
      }
      content.replaceChildren(...items,node('h3','일반 광맥 출현률'),rates);
    }else if(view==='eggGear'){
      const level=account.hatch_rig??1,cost=eggRigCost[level],found=countHatches(account.egg_collection);
      const upgrade=button(cost?'운반 장비 강화 · '+cost+'코인':'운반 장비 최고 단계',()=>socket.emit('hatch-upgrade'));
      upgrade.disabled=!cost||(!account.opCoins&&account.coins<cost);
      const income=button('보육소 수익 받기 · '+found*3+'코인',()=>socket.emit('hatch-income'));
      income.disabled=!found;
      content.replaceChildren(node('p','알은 크고 희귀할수록 무거워요. 장비를 강화하면 더 빨리 운반하고 부화시킬 수 있어요.'),
        node('p','운반 장비 '+level+'단계 · 보유 '+(account.coins??0)+'코인'),upgrade,income,
        node('p','수익은 1분마다 받을 수 있어요.'),node('h3','부화 도감 '+found+'/'+eggKinds.length),
        ...eggHatchlings.map((name,i)=>node('p',account.egg_collection&(1<<i)?name+' · '+eggKinds[i].tier:'미발견 · '+eggKinds[i].tier)));
    }else if(view==='shop'){
      const rows=[];
      const pet=button(account.pet?'말티푸 입양 완료':petCost+'코인 · 말티푸 입양',()=>socket.emit('pet'));
      pet.disabled=!!account.pet;
      rows.push(node('h3','반려동물'),pet);
      const teleporter=button(account.teleporter?'텔레포터 보유':teleportCost+'코인 · 텔레포터 구입',()=>socket.emit('teleporter'));
      teleporter.disabled=!!account.teleporter;
      rows.push(node('h3','부화 도감'),node('p',eggHatchlings.map((name,i)=>account.egg_collection&(1<<i)?name:'미발견').join(' · ')));
      rows.push(node('h3','텔레포터'),teleporter);
      if(account.teleporter&&player?.mode==='coast'){
        const select=choices('텔레포트 목적지',coastStops.map((site,i)=>[i,site[2]]));
        rows.push(select,button('이동',()=>{socket.emit('teleport',Number(select.value));dialog.close();}));
      }else if(account.teleporter) rows.push(node('p','솔라 만에서 텔레포터 목적지를 고를 수 있어요.'));
      content.replaceChildren(node('p','보유 '+(account.coins??0)+'코인'),...rows);
    }else if(view==='pulse'){
      const size=choices('팀 규모',Array.from({length:5},(_,i)=>[i+1,(i+1)+' 대 '+(i+1)]));
      const enter=kind=>{
        if(socket.emit('arena-enter',[kind,arenaSize(Number(size.value))])) dialog.close();
      };
      content.replaceChildren(node('p','먼저 5라운드를 이기는 팀이 승리해요. 친구 대전은 양 팀이 채워지면 시작합니다.'),size,
        button('친구 대전',()=>enter('players')),button('봇 훈련',()=>enter('bots')));
    }else if(view==='feedback'){
      const score=choices('별점',[[5,'별 5개'],[4,'별 4개'],[3,'별 3개'],[2,'별 2개'],[1,'별 1개']]);
      const category=choices('피드백 분야',['조작','멀티플레이','화면과 분위기','게임 재미','기타'].map(x=>[x,x]));
      content.replaceChildren(node('p','분야와 별점을 고르면 집계에 반영돼요.'),category,score,
        button('후기 저장',()=>socket.emit('feedback',[Number(score.value),category.value])),
        ...feedback.map(item=>node('p',item.category+' · '+item.average+'/5 · '+item.total+'명')));
    }else if(view==='install'){
      const download=Object.assign(node('a','Windows Setup 다운로드'),{href:'./Orbit-Arcade-Setup.cmd',download:''});
      content.replaceChildren(node('p','Windows에서는 Setup을 실행하면 시작 메뉴에 Orbit Arcade가 추가돼요.'),
        download,node('p','Android Chrome에서는 메뉴에서 홈 화면에 추가를 선택하세요. iPhone Safari에서는 공유 메뉴의 홈 화면에 추가를 사용하세요.'));
    }
  }
  function openFriend(handle){
    selectedFriend=handle;
    friendCard=null;
    open('friendCard');
    socket.emit('friend-profile',handle);
  }
  function friendRow(person,controls=[]){
    const row=node('div','');row.className='friend-row';
    const name=node('span',person.name);
    name.append(node('small','@'+person.handle+(person.online===undefined?'':person.online?' · 접속 중':' · 오프라인')));
    row.append(...(person.saved||person.online!==undefined?[friendPortrait(person,()=>openFriend(person.handle))]:[]),name,...controls);
    return row;
  }
  function renderFriends(){
    const list=el('friend-results'),requests=el('friend-requests'),sent=el('friend-outbox'),friends=el('friend-roster');
    if(view!=='friend'||!list) return;
    list.replaceChildren();
    if(searched&&!results.length) list.append(node('p','검색 결과가 없어요.'));
    if(!roster.signed) list.replaceChildren(node('p','Orbit Arcade 게임 계정에 로그인하면 친구를 추가할 수 있어요.'));
    for(const person of results){
      const add=button(person.saved?'친구 프로필':person.pending?'요청 보냄':'친구 추가',
        ()=>person.saved?openFriend(person.handle):socket.emit('friend-request',person.handle));
      add.disabled=!!person.pending&&!person.saved;
      list.append(friendRow(person,[add]));
    }
    requests.replaceChildren(node('h3','받은 친구 요청'),...roster.requests.map(person=>friendRow(person,[
      button('수락',()=>socket.emit('friend-answer',[person.handle,true])),
      button('거절',()=>socket.emit('friend-answer',[person.handle,false]))
    ])));
    if(!roster.requests.length) requests.append(node('p','받은 요청이 없어요.'));
    const waiting=roster.sent??[];
    sent.replaceChildren(node('h3','보낸 친구 요청'),...waiting.map(person=>friendRow(person,[node('small','수락 대기 중')])));
    if(!waiting.length) sent.append(node('p','수락을 기다리는 요청이 없어요.'));
    friends.replaceChildren(node('h3','내 친구'),...roster.users.map(person=>friendRow(person)));
    if(!roster.users.length) friends.append(node('p','추가된 친구가 없어요.'));
  }
  function open(next){
    clearControls();releasePointer();
    if(next==='friend'&&view!=='friend'){searched=false;results=[];}
    view=next;
    if(!dialog.open) dialog.showModal();
    render();
    el('expansion-status').textContent='';
    if(next==='feedback') socket.emit('feedback-stats');
    if(next==='friend') socket.emit('friends');
  }
  el('expansion-close').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{view='';});
  for(const control of document.querySelectorAll('[data-expansion]')) control.onclick=()=>open(control.dataset.expansion);
  socket.on('friend-results',data=>{results=data;renderFriends();});
  socket.on('friend-pending',handle=>{
    results=results.map(person=>person.handle===handle?{...person,pending:true}:person);renderFriends();
  });
  socket.on('friend-profile',profile=>{
    if(profile.handle===selectedFriend&&JSON.stringify(friendCard)!==JSON.stringify(profile)){friendCard=profile;if(view==='friendCard') render();}
  });
  socket.on('friend-joined',handle=>{friendJoined(handle);if(view==='friendCard') dialog.close();});
  setInterval(()=>{
    if(document.hidden) return;
    if(view==='friendCard'&&selectedFriend) socket.emit('friend-profile',selectedFriend);
    if(roster.signed||view==='friend') friendList();
  },6500);
  socket.on('feedback-stats',data=>{feedback=data;if(view==='feedback') render();});
  const use=()=>{
    if(!action) return;
    if(action[0]==='dialog') open(action[1]);
    else if(action[0]==='mine-ore'){
      if(socket.emit(action[0],action[1])&&player?.mineTool) startMineSwing();
    }else {voice.unlock();socket.emit(action[0],action[1]);}
  };
  const showDialogue=(speaker,line)=>{
    if(world!=='coast') return;
    speech.textContent=speaker+' · '+line;
    speech.hidden=false;
    hideSpeech=Date.now()+Math.max(5400,line.length*125);
    nextSpeech=hideSpeech+10000+Math.random()*14000;
    voice.play(speaker,line);
  };
  socket.on('npc-line',data=>{
    if(world!=='coast') return;
    nextSpeech=Date.now()+30000;
    speech.hidden=true;
    showConversation(data);
    voice.play(data.speaker,data.line);
  });
  eggDrop.onclick=()=>socket.emit('egg-drop');
  interaction.onclick=use;
  const mineBar=el('mine-item-bar'),mineSlot=el('mine-item-slot');
  mineSlot.onclick=()=>open('mineTool');
  let getAim;
  const shot=()=>{if(getAim&&player?.arena?.active) socket.emit('pulse-shot',getAim());};
  el('pulse-fire').onclick=shot;
  el('pulse-reload').onclick=()=>socket.emit('pulse-reload');
  loadout.forEach((control,i)=>{
    control.onclick=()=>socket.emit('pulse-slot',i);
    control.setAttribute('aria-label',pulseTools[i].name+' ['+(i+1)+']');
  });
  const unlockMusic=()=>{if(world==='coast'&&settings.classical) sceneMusic.unlock();};
  addEventListener('pointerdown',unlockMusic);
  addEventListener('keydown',unlockMusic);
  function findAction(p){
    if(onCoastFoot(p)&&!p.sitting){
      const checkpoint=windCards[p.windRun?.next];
      if(nearWindCard(p,checkpoint)) return ['wind-check',checkpoint.id,'체크포인트 '+(checkpoint.stop+1)+'/4'];
      const mailbox=windCards.find(card=>nearWindCard(p,card));
      if(mailbox) return ['wind-stamp',mailbox.id,(account.postcards&(1<<mailbox.id))?'엽서 읽기':'엽서 소인 찍기'];
      if(lighthouseAction(p)) return ['lighthouse',null,atLighthouseDeck(p)?'등대 아래로 내려가기':'등대 전망대에 오르기'];
      if(near(p,...coastHouseDoor,3)) return ['town-door',null,'집으로 들어가기'];
      if(near(p,...mineDoor,3)) return ['town-door',null,'광산으로 들어가기'];

      if(near(p,coastCrab.x,coastCrab.z,3.7)) return ['town-talk',-1,'해변 꽃게와 대화'];
      const npc=townNPCs.findIndex(person=>canTalkTo(p,person));
      if(npc>=0) return ['town-talk',npc,townNPCs[npc].name+'와 대화'];
    }
    if(p.mode==='house'&&near(p,...houseExit,2)) return ['town-door',null,'솔라 만으로 나가기'];
    if(isMine(p.mode)){
      if(p.mode==='mine'&&near(p,...mineExit,2.7)) return ['town-door',null,'솔라 만으로 나가기'];
      const lift=p.mode==='deep'?deepLift:mineLift;
      if(near(p,...lift,3)) return ['mine-lift',null,p.mode==='deep'?'코인 노다지로 올라가기':account.mine_attuned?'심층 광산으로 내려가기':'잠긴 심층 승강기'];
      if(near(p,...mineBench,3.2)) return ['dialog','mineGear','곡괭이 강화'];
      const sites=mineSites(p.mode);
      const ore=p.oreNodes?.find(item=>item.hp&&sites[item.slot]&&near(p,...sites[item.slot],3));
      if(ore){
        const tier=mineTiers(p.mode)[ore.tier];
        return ['mine-ore',ore.slot,tier.name+' · '+ore.hp.toLocaleString('ko-KR')+' / '+tier.hp.toLocaleString('ko-KR')+' HP'];
      }
    }
    if(p.mode==='egg'&&!p.won&&!p.eggHatch){
      if(p.eggCarry>=0&&near(p,...eggNest,3)) return ['egg-action',null,'부화기에 넣기'];
      if(p.eggCarry<0){
        const drop=p.eggDrops?.find(item=>!(p.mask&(1<<item.slot))&&near(p,item.x,item.z,2.25));
        if(drop) return ['egg-claim',drop.id,'떨어진 알 줍기'];
        if(near(p,...eggNest,4)) return ['dialog','eggGear','보육소 열기'];
        const slot=eggSites.findIndex(([x,z],i)=>!(p.mask&(1<<i))&&near(p,x,z,2.2));
        if(slot>=0) return ['egg-action',null,eggKinds[slot].tier+' 알 들기'];
      }
    }
    return null;
  }
  return {open,stopVoice:()=>voice.stop(),openFriend,friendPortrait,settings,
    social(data){
      if(JSON.stringify(data)===JSON.stringify(roster)) return;
      roster=data;
      results=results.map(person=>({...person,saved:data.users.some(friend=>friend.handle===person.handle),
        pending:(data.sent??[]).some(request=>request.handle===person.handle)}));
      renderFriends();
    },
    notice(text){if(dialog.open) el('expansion-status').textContent=text;},
    profile(next){
      const opChanged=next.opAllowed!==account.opAllowed||next.opCoins!==account.opCoins;
      account=next;
      const wallet=el('op-wallet');
      if(wallet) wallet.textContent='내 잔액 '+account.coins.toLocaleString('ko-KR')+'코인 · OP를 꺼도 직접 지급한 코인은 남아요.';
      if(['shop','mineGear','mineTool','eggGear'].includes(view)||view==='settings'&&opChanged) render();
    },
    build(mode){world=mode;player=null;action=null;nearCafe=false;crabNearby=false;speech.hidden=true;voice.stop();
      if(mode==='arena') firstPerson();
    },
    update(p){
      player=p;
      mineBar.hidden=!isMine(p.mode);
      if(!mineBar.hidden){
        const tool=mineTool(account,p.mineTool);
        const label=tool?.name??'곡괭이 선택';
        if(mineSlot.textContent!==label) mineSlot.textContent=label;
      }
      action=findAction(p);
      interaction.hidden=!action;
      if(action&&interaction.textContent!==action[2]+' [E]') interaction.textContent=action[2]+' [E]';
      legends.hidden=p.mode!=='arena';
      voiceControl.hidden=p.mode!=='coast';
      eggDrop.hidden=p.mode!=='egg'||p.eggCarry<0||near(p,...eggNest,4);
      eggGear.hidden=p.mode!=='egg'||!near(p,...eggNest,4);
      el('game-equipment').hidden=p.mode!=='coast'&&p.mode!=='house';
      nearCafe=p.mode==='coast'&&!p.secretArea&&Math.abs(p.x-cafe.x)<5.55&&Math.abs(p.z-cafe.z)<4.35;
      if(p.arena){
        const a=p.arena;
        const tool=pulseTools[a.slot??0];
        const detail=tool.ammo?a.reload?'충전 중':(a.ammo?.[a.slot]??tool.ammo)+'/'+tool.ammo:a.slot===3?(a.shieldUsed?'사용 완료':'사용 가능'):'근접';
        const label=(a.team?'코랄':'시안')+' '+a.hp+' HP · '+tool.name+' '+detail;
        el('pulse-fire').disabled=!a.active||!a.hp;
        el('pulse-reload').disabled=!tool.ammo||!!a.reload||!a.hp;
        el('pulse-fire').textContent=a.slot===3?'보호막':a.slot===2?'태그':'발사';
        loadout.forEach((control,i)=>control.setAttribute('aria-pressed',String(i===a.slot)));
        if(el('pulse-ammo').textContent!==label) el('pulse-ammo').textContent=label;
      }
    },
    key(code){
      if(isMine(world)&&code==='Digit1'){open('mineTool');return true;}
      if(code==='KeyE'&&action){use();return true;}
      if(world==='egg'&&code==='KeyG'&&!eggDrop.hidden){socket.emit('egg-drop');return true;}
      if(world==='arena'&&code==='KeyR'){socket.emit('pulse-reload');return true;}
      if(world==='arena'&&/^Digit[1-4]$/.test(code)){socket.emit('pulse-slot',Number(code.at(-1))-1);return true;}
      return false;
    },
    mineStrike(){if(action?.[0]==='mine-ore') use();},
    enableAim(callback){getAim=callback;},
    shot,
    draw(){
      sceneMusic.update(nearCafe&&settings.classical);
      const now=Date.now();
      if(!speech.hidden&&now>=hideSpeech) speech.hidden=true;
      const close=world==='coast'&&player&&!player.secretArea&&around(player,coastCrab.x,coastCrab.z,16);
      if(close&&!crabNearby) nextSpeech=now+10000+Math.random()*20000;
      crabNearby=!!close;
      if(!close||now<nextSpeech) return;
      crabLine=(crabLine+1+Math.floor(Math.random()*(coastCrab.lines.length-1)))%coastCrab.lines.length;
      showDialogue(coastCrab.name,coastCrab.lines[crabLine]);
    },
    objective(p){
      if(p.mode==='egg'){
        const status=p.eggHatch?'부화 중 · '+Math.max(0,Math.ceil((p.eggHatch.ready-(p.serverTime??Date.now()))/1000))+'초':
          p.eggCarry>=0?eggKinds[p.eggCarry].tier+' 알을 보육소로 옮기세요.':'순찰을 피해 알을 찾으세요.';
        return '구조 '+countHatches(p.mask)+'/'+eggKinds.length+' · '+status;
      }
      if(isMine(p.mode)) return p.mode==='deep'?'심층 광맥 · 갈라진 암벽 너머에 빛이 새어나와요.':
        '철길 끝에 심층 승강기가 있어요. 입장하려면 작업대에서 7단계 특수 강화가 필요해요.';
      if(p.mode==='coast'&&p.windRun){
        const next=windCards[p.windRun.next];
        const elapsed=Math.max(0,Math.floor(((p.serverTime??Date.now())-p.windRun.started)/1000));
        return windRoutes[next.course].name+' · '+(next.stop+1)+'/4 '+next.title+' · '+elapsed+'초';
      }
      if(p.mode==='coast'&&account.story===1) return '등댓불 소식 · 등대지기 미라를 만나세요.';
      if(p.mode==='coast'&&account.story===2) return '등댓불 소식 · 해변 꽃게 모래에게 돌아가세요.';
      if(p.mode==='arena'&&p.arena){
        const a=p.arena;
        const score='시안 '+a.total[0]+' : '+a.total[1]+' 코랄';
        if(a.phase==='finished') return '매치 종료 · '+score;
        if(a.phase==='waiting') return '인원 기다리는 중 · 시안 '+(a.teams?.[0]??0)+'/'+a.size+' · 코랄 '+(a.teams?.[1]??0)+'/'+a.size;
        if(a.phase==='prepare') return a.round+'라운드 준비 · '+score;
        if(a.phase==='round-over') return a.round+'라운드 종료 · '+score;
        return a.round+'라운드 · '+score+' · '+a.remaining+'초'+(a.hp?'':' · 탈락 · 다음 라운드 대기');
      }
      return '';
    }
  };
}
