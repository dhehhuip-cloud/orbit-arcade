import * as T from './three.js';
import {buildFlingView} from './fling-view.js';
import {bindFlingControls,bindFlingStick} from './fling-controls.js';
import {flingWall,flingAwards} from './fling-map.js';
import {games,maps,tokens,portals,finishes,wardrobe,step,beacons,outpostBuildings,coastStops,coastHeight,coastSolid,coastShore,atLighthouseDeck,scenicRoute,pulseTools,arenaWalls,windCards,windRoutes,nearWindCard} from './world.js';
import {buildCoast} from './coast.js';
import {vehicleModel,animateVehicle,decorateCoast,buildHouse,buildMetro} from './experiences.js';
import {createMotionClock,createRemoteMotion,positionPassenger} from './motion.js';
import {motionDiagnostics} from './diagnostics.js';
import {bindExperiences} from './extras-ui.js';
import {buildCoastSocial} from './coast-social.js';
import {bindCoastAudio} from './coast-audio.js';
import {inventoryItems,coastCrab,townNPCs,coastHeight as dialogueFloor} from './world.js';
import {addAvatarLimbs,animateAvatar} from './avatar-actions.js';
import {buildExpansion,bindExpansion,createPet,animatePet} from './expansion.js';
import {eggModel} from './adventures-view.js';
import {bindReleaseNotes} from './release-notes.js';
import {raceTime} from './journal.js';
import {apiFetch,saveAccountSession,isAccountSessionChange} from './api.js';
import {createSocket} from './transport.js';
import {bindTouchInput} from './touch-input.js';
const el=id=>document.getElementById(id);
const viewport=el('viewport');
const diagnostics=motionDiagnostics(el('motion-diagnostics'),
  new URLSearchParams(location.search).get('motionDiagnostics')==='1');
const connectionLabel=el('connection');
const palette=wardrobe.map(item=>item.color);
const chars=new Map();
const pressed=new Set();
const touchInput=bindTouchInput(el('touch'),()=>{jumpQueued=true;});
el('touch').addEventListener('pointerdown',()=>socket.wake());
let id,mode,profile={},people=[],nearest,panel='room',panelData=[];
let selected, predicted, lastFrame, jumpQueued=false,drawExpansion,priorArenaView;
let pending=[], sequence=0, elapsedFrame=0;
const visualOffset=new T.Vector3();
const localPosition=new T.Vector3();
const beforeSync=new T.Vector3();
const partialFrame={};
const motionClock=createMotionClock();
const movementTick=8;
const maxPendingTicks=400;
let coastAnimation, coastSocial, coastDay=1, districtIndex=-1, instance='', houseAppearance, houseDecor, raceFlags=[], lastFirework=0;
let photo=false, savePhoto=false, photoRequest=0, photoUrl, noticeTimer, fallbackLook=false;
const photoCameraPosition=new T.Vector3();
const dayFog=new T.Color(0x95b0c0), sunsetFog=new T.Color(0xc28d7c);
const sunDay=new T.Color(0xffedcf), sunDusk=new T.Color(0xffa36f);
const skyDay=new T.Color(0xb5d3ee), skyNight=new T.Color(0x98abd0);
const coastGround=new T.Color(0x9b826c), coastNightGround=new T.Color(0x807a76), moon=new T.Color(0xc1d2ed), defaultGround=new T.Color(0x70577b);
const bubbles=new Map();
const visited=new Set();
const route=el('coast-destination');
coastStops.forEach(([, ,name],i)=>route.add(new Option(name,String(i))));
windRoutes.forEach((course,index)=>{
  const group=document.createElement('optgroup');
  group.label=course.name;
  for(const card of windCards.slice(index*4,index*4+4)) group.append(new Option(card.title,'wind-'+card.id));
  route.append(group);
});
route.value='1';
const trail=el('coast-trail');
trail.onclick=()=>{
  const showing=trail.getAttribute('aria-pressed')!=='true';
  trail.setAttribute('aria-pressed',String(showing));
  if(showing) route.value=String(scenicRoute.find(i=>!visited.has(i))??scenicRoute[0]);
};
function guideWind(id){
  trail.setAttribute('aria-pressed','false');
  route.value='wind-'+id;
}
route.addEventListener('change',()=>{
  trail.setAttribute('aria-pressed','false');
  viewport.focus({preventScroll:true});
});
route.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();viewport.focus({preventScroll:true});}
});
const coastMap=el('coast-map');
const mapInk=coastMap.getContext('2d');
const mapSurface=document.createElement('canvas');
mapSurface.width=coastMap.width;
mapSurface.height=coastMap.height;
const surfaceInk=mapSurface.getContext('2d');
const mapX=x=>(x+400)*coastMap.width/650;
const mapZ=z=>(z+380)*coastMap.height/760;
if(surfaceInk){
  surfaceInk.fillStyle='#244864';
  surfaceInk.fillRect(0,0,coastMap.width,coastMap.height);
  surfaceInk.fillStyle='#647d72';
  surfaceInk.beginPath();
  surfaceInk.moveTo(0,0);
  for(let z=-380;z<=380;z+=5) surfaceInk.lineTo(mapX(coastShore(z)),mapZ(z));
  surfaceInk.lineTo(0,coastMap.height);
  surfaceInk.fill();
  surfaceInk.fillStyle='#b6a48c';
  surfaceInk.fillRect(mapX(125),mapZ(109),mapX(230)-mapX(125),2);
}
let lastMapUpdate=0;
const social=document.querySelector('.social');
const aside=document.querySelector('aside');
const bubbleLayer=el('bubbles');
const world=document.querySelector('.world');
const catalog=el('catalog');
const wardrobeScreen=el('wardrobe-screen');
const preview=el('avatar-preview');
let conversation=null;
let outfit=0, previewAvatar, previewYaw=.45, firstPerson=false, yaw=0, pitch=-.17;
let beaconMarkers=[], lastTravel,lastFriend,lastFriendRoster='';
const map=el('explore-map');
const mapPins=beacons.map(([x,z,name])=>{
  const pin=document.createElement('span');
  pin.title=name;
  pin.style.left=(50+x/144*100)+'%';
  pin.style.top=(50+z/126*100)+'%';
  map.append(pin);
  return pin;
});
const mapPlayer=document.createElement('b');
map.append(mapPlayer);

const descriptions={
  fling:'리벳 만의 물리 샌드박스. 좌클릭·E로 잡거나 놓고, 우클릭으로 던져 보세요. 휠로 거리, R로 회전을 조절하고 B로 물체를 연결하세요. 휴대폰은 화면 버튼으로 조작해요.',
  arena:'시안과 코랄이 겨루는 1인칭 펄스 태그 경기. 1대1부터 5대5까지 팀 규모를 고르고, 장비 네 가지를 바꿔 가며 먼저 다섯 라운드를 이기세요.',
  egg:'달빛 항구에서 순찰 드론을 피해 서로 다른 알 8종을 찾아 부화시키세요. 보육소 수익으로 운반 장비를 강화할 수 있어요.',
  mine:'기본 곡괭이로 채굴을 시작하세요. 코인석은 7등급이고 캐낸 자리에 새로 자라요. 채굴 코인으로 곡괭이를 강화해 더 큰 광맥을 캐세요.',
  race:'관광 월드와 분리된 해안 코스에서 7개 체크포인트를 순서대로 통과하세요. 보유한 탈것 중 가장 빠른 모델로 출발해요. 파티로 입장하면 친구와 같은 카운트다운으로 출발합니다.',
  house:'나만의 집에서 소파에 앉아 라디오를 켜고, 벽과 가구의 테마와 조명을 바꾸세요. 파티장이라면 파티를 집으로 데려올 수 있어요.',
  metro:'길이 280m의 지하철역을 탐색해 매표소, 환승 통로, 종점 안내판에서 단서를 모으세요. 단서가 가리키는 승강장에서 막차에 탑승하면 클리어예요.',
  coast:'석양이 비치는 해안 도시를 자유롭게 둘러보세요. 솔라 피어, 마리나, 등대, 숲길, 서프 비치와 해변 카페까지 12곳의 명소를 둘러보세요. 해변에서는 꽃게 모래의 이야기를 들을 수 있어요.',
  explore:'오로라 아래 펼쳐진 전초기지를 탐험하세요. 착륙장, 수정 숲, 관측소 등 8곳의 신호기를 찾아 활성화하면 25코인을 받아요.',
  jump:'떠 있는 발판을 하나씩 건너 초록색 결승점에 도착하세요. 발판 끝에서 점프하면 먼 간격도 건널 수 있어요.',
  coins:'맵을 돌아다니며 코인 16개를 모두 모으세요. 다른 플레이어와 함께 달려도 수집 기록은 각자 계산돼요.',
  lava:'용암 위 발판을 밟아 31초 안에 결승점에 도착하세요. 떨어지거나 시간이 끝나면 시작점에서 다시 도전할 수 있어요.'
};
function details(game){
  selected=game;
  const card=document.querySelector('[data-game="'+game+'"]');
  el('detail-art').className=card.classList[1];
  el('detail-art').replaceChildren(card.querySelector('.cover').cloneNode(true));
  el('detail-title').textContent=games[game].title;
  el('detail-copy').textContent=descriptions[game];
  el('award').hidden=['coast','house','arena','mine','fling'].includes(game);
  el('play').disabled=!socket.connected;
  el('detail-link').hidden=true;
  el('detail-status').textContent='';
  clearControls();
  releasePointer();
  el('details').showModal();
}
function renderShop(){
  const items=wardrobe.map((item,index)=>{
    const row=document.createElement('div');
    row.className='item';
    row.style.setProperty('--swatch','#'+item.color.toString(16).padStart(6,'0'));
    const swatch=document.createElement('span');
    const label=document.createElement('button');
    label.className='outfit-name';
    label.textContent=item.name;
    label.setAttribute('aria-pressed',String(outfit===index));
    label.onclick=()=>{outfit=index;renderShop();updatePreview();el('shop-items').querySelectorAll('.outfit-name')[index]?.focus();};
    const button=document.createElement('button');
    const equipped=profile.color===index;
    const owned=((profile.owned??1)&(1<<index))!==0;
    button.disabled=equipped || !socket.connected;
    button.textContent=equipped?'착용 중':owned?'착용':'◈ '+item.cost+' 구매';
    button.onclick=()=>{el('shop-status').textContent='';socket.emit('color',index);};
    row.append(swatch,label,button);
    return row;
  });
  el('shop-items').replaceChildren(...items);
  el('equipped').textContent=wardrobe[profile.color]?.name||'';
}
function recent(game){
  if(!descriptions[game]) return;
  el('recent').hidden=false;
  el('recent-game').textContent=games[game].title;
  el('recent-game').onclick=()=>details(game);
}
const socket=createSocket({auth:{},autoConnect:false});
const scene=new T.Scene();
let renderer;
try {
  renderer=new T.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.35));
  viewport.append(renderer.domElement);
} catch {
  el('graphics-status').hidden=false;
}
const camera=new T.PerspectiveCamera(66,1,.07,270);
scene.add(camera);
const heldStyle=new T.MeshStandardMaterial({color:0xffdca6,roughness:.38});
const heldCup=new T.Mesh(new T.CylinderGeometry(.068,.052,.145,16),heldStyle);
const heldRim=new T.Mesh(new T.TorusGeometry(.067,.009,6,16),heldStyle);
heldRim.rotation.x=Math.PI/2;
heldRim.position.y=.074;
heldCup.add(heldRim);
const heldFood=new T.Mesh(new T.DodecahedronGeometry(.073),new T.MeshStandardMaterial({color:0xbb8148,roughness:.85}));
heldFood.scale.y=.58;
camera.add(heldCup,heldFood);
heldCup.visible=heldFood.visible=false;
let targetFov=camera.fov;
scene.add(new T.HemisphereLight(0xdbdeff,0x70577b,2.2));
const light=new T.DirectionalLight(0xffdfcc,2.2);
light.position.set(-6,12,7);
scene.add(light);
let scenery=new T.Group(), coins=[];
scene.add(scenery);
const mat=(color,emissive=0)=>new T.MeshStandardMaterial({color,emissive,roughness:.8});
function mesh(group,geometry,color,x,y,z,glow=0) {
  const object=new T.Mesh(geometry,mat(color,glow));
  object.position.set(x,y,z);
  group.add(object);
  return object;
}
const box=(group,x,y,z,w,h,d,color)=>mesh(group,new T.BoxGeometry(w,h,d),color,x,y,z);
function sign(group,label,x,y,z,color='white',scale=1) {
  const canvas=document.createElement('canvas');
  canvas.width=512;
  canvas.height=96;
  const ink=canvas.getContext('2d');
  ink.fillStyle='#191b32';
  ink.beginPath();
  ink.roundRect(0,0,512,96,24);
  ink.fill();
  ink.fillStyle=color;
  ink.font='bold 43px system-ui';
  ink.textAlign='center';
  ink.textBaseline='middle';
  ink.fillText(label,256,48,470);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  const sprite=new T.Sprite(new T.SpriteMaterial({map:texture}));
  sprite.position.set(x,y,z);
  sprite.scale.set(3.8*scale,.71*scale,1);
  group.add(sprite);
  return sprite;
}
function updatePulseBeam(avatar,pose,time){
  const shot=pose.arenaBeam;
  if(!shot||time-shot[0]>225){if(avatar.pulseBeam) avatar.pulseBeam.visible=false;return;}
  if(!avatar.pulseBeam){
    const points=new T.Float32BufferAttribute(new Float32Array(6),3);
    const geometry=new T.BufferGeometry().setAttribute('position',points);
    avatar.pulseBeam=new T.Line(geometry,new T.LineBasicMaterial({transparent:true}));
    // Keep the beam independent of first-person avatar visibility.
    avatar.pulseBeam.frustumCulled=false;
    avatar.root.parent.add(avatar.pulseBeam);
    avatar.root.addEventListener('removed',()=>dispose(avatar.pulseBeam));
  }
  const line=avatar.pulseBeam;
  line.visible=true;
  if(avatar.lastBeam!==shot[0]){
    const [,x,y,z,angle,tilt,slot]=shot,tool=pulseTools[slot];
    const vx=-Math.sin(angle)*Math.cos(tilt),vy=Math.sin(tilt),vz=-Math.cos(angle)*Math.cos(tilt);
    let distance=tool.range;
    for(let d=.4;d<distance;d+=.24){
      const bx=x+vx*d,by=y+vy*d,bz=z+vz*d;
      if(by<.03||Math.abs(bx)>19.8||Math.abs(bz)>23.8||arenaWalls.some(([wx,wz,w,depth,h])=>by<h&&Math.abs(bx-wx)<w/2&&Math.abs(bz-wz)<depth/2)) distance=d;
    }
    const points=line.geometry.getAttribute('position');
    points.setXYZ(0,x+vx*.45,y+vy*.45-.12,z+vz*.45);
    points.setXYZ(1,x+vx*distance,y+vy*distance,z+vz*distance);
    points.needsUpdate=true;
    line.material.color.setHex(tool.color);
    avatar.lastBeam=shot[0];
  }
  line.material.opacity=T.MathUtils.clamp((225-(time-shot[0]))/175,0,1);
}

function dispose(group) {
  group.removeFromParent();
  group.traverse(obj=>{
    if(obj.isInstancedMesh) obj.dispose();
    obj.geometry?.dispose();
    obj.material?.map?.dispose();
    obj.material?.dispose();
  });
}
function syncScreens(){
  const dressing=!wardrobeScreen.hidden;
  world.hidden=dressing||mode==='hub';
  document.body.classList.toggle('playing',!world.hidden);
  if(world.hidden){
    releasePointer();
    if(document.fullscreenElement===document.documentElement) document.exitFullscreen().catch(()=>{});
  }
  environmentAudio.active(!world.hidden&&mode==='coast');
  if(world.hidden) {
    aside.insertBefore(social,el('notice'));
    el('players-toggle').removeAttribute('open');
  } else {
    el('players-toggle').append(social);
  }
  catalog.hidden=dressing||mode!=='hub';
  document.querySelector('.chat').hidden=dressing||mode==='hub';
  if(renderer) (dressing?preview:viewport).append(renderer.domElement);
  resize();
}
let flingView=null,priorFlingView,flingSimple=false;
let flingQuality=localStorage.getItem('orbit-fling-quality')??'auto';
const flingPresets={
  low:{ratio:.64,far:70,fog:.012,shadow:0},
  normal:{ratio:.9,far:112,fog:.0068,shadow:0},
  high:{ratio:1.30,far:170,fog:.0055,shadow:1024},
  ultra:{ratio:1.48,far:210,fog:.0047,shadow:1536},
  cinematic:{ratio:1.65,far:260,fog:.0041,shadow:2048}
};
const flingPreset=()=>flingPresets[flingQuality]??flingPresets[matchMedia('(pointer:coarse)').matches?'low':'normal'];
function applyFlingQuality(){
  if(!renderer)return;
  if(mode!=='fling'){
    light.castShadow=false;
    if(renderer.shadowMap.enabled) renderer.shadowMap.enabled=false;
    renderer.toneMapping=T.NoToneMapping;
    renderer.toneMappingExposure=1;
    return;
  }
  const preset=flingPreset();
  flingView?.setSimple(flingSimple||flingQuality==='low');
  camera.far=preset.far;
  camera.updateProjectionMatrix();
  scene.fog.density=preset.fog;
  light.castShadow=!!preset.shadow;
  renderer.shadowMap.enabled=!!preset.shadow;
  renderer.toneMapping=flingQuality==='cinematic'?T.ACESFilmicToneMapping:T.NoToneMapping;
  renderer.toneMappingExposure=flingQuality==='cinematic'?1.12:1;
  if(preset.shadow&&light.shadow.mapSize.x!==preset.shadow){
    light.shadow.map?.dispose();
    light.shadow.map=null;
    light.shadow.mapSize.set(preset.shadow,preset.shadow);
  }
  if(preset.shadow){
    Object.assign(light.shadow.camera,{left:-42,right:42,top:42,bottom:-42,near:5,far:130});
    light.shadow.camera.updateProjectionMatrix();
    light.shadow.normalBias=.045;
  }
  const ratio=resolutionCap();
  if(renderer.getPixelRatio()>ratio) renderer.setPixelRatio(ratio);
}
function build(next) {
  closeConversation();
  if(el('world-menu').open) el('world-menu').close();
  el('item-bar').hidden=next!=='coast';
  heldItem=null;
  drawBag();
  dispose(scenery);
  for(const avatar of chars.values()) dispose(avatar.root);
  chars.clear();
  if(mode!=='arena'&&next==='arena') priorArenaView=firstPerson;
  if(mode==='arena'&&next!=='arena'&&firstPerson!==priorArenaView) toggleView();
  if(mode==='fling'&&next!=='fling'&&firstPerson!==priorFlingView) toggleView();
  if(mode!=='fling'&&next==='fling'){
    priorFlingView=firstPerson;
    if(!firstPerson) toggleView();
  }
  mode=next;
  flingView=null;
  flingControls.enter(mode==='fling');
  updatePointerControls();
  el('view-toggle').hidden=mode==='arena';
  expansion.build(mode);
  setPhoto(false);
  houseAppearance=null;
  houseDecor=undefined;
  raceFlags=[];
  lastFirework=0;
  el('experience-notice').textContent='';
  el('lock-status').textContent='';
  predicted=null;
  pending=[];
  sequence=0;
  elapsedFrame=0;
  coastAnimation=null;
  coastSocial=null;
  coastDay=1;
  districtIndex=-1;
  visited.clear();
  clearBubbles();
  toggleChat(false);
  el('coast-guide').hidden=mode!=='coast';
  el('coast-district').textContent='';
  el('coast-route').textContent='';
  const inGame=mode!=='hub';
  if(inGame) wardrobeScreen.hidden=true;
  yaw=0;
  pitch=-.17;
  syncScreens();
  map.hidden=mode!=='explore';
  clearControls();
  el('messages').replaceChildren();
  if(inGame) {localStorage.setItem('orbit-recent',mode);recent(mode);}
  scenery=new T.Group();
  scene.add(scenery);
  coins=[];
  const sky={fling:0x9fbac6,mine:0x302934,egg:0x363e65,arena:0x233244,race:0xdcb293,house:0xc39db0,metro:0x253745,coast:0xdcb293,explore:0x151f3d,hub:0x272d55,jump:0x3a3266,coins:0x53384e,lava:0x502b42}[mode];
  scene.background=new T.Color(sky);
  const onCoast=mode==='coast'||mode==='race';
  scene.fog=new T.FogExp2(sky,onCoast?.00175:mode==='fling'?.005:mode==='explore'?.009:mode==='metro'?.012:.017);
  camera.far=onCoast?1800:mode==='metro'?340:270;
  camera.updateProjectionMatrix();
  light.position.set(...(onCoast?[75,55,-42]:[-6,12,7]));
  light.intensity=2.2;
  light.color.setHex(0xffdfcc);
  const hemisphere=scene.children.find(node=>node.isHemisphereLight);
  hemisphere.intensity=2.2;
  hemisphere.color.setHex(0xdbdeff);
  hemisphere.groundColor.copy(defaultGround);
  if(mode==='fling'){
    light.position.set(30,55,23);
    light.intensity=2.3;
    hemisphere.intensity=1.45;
    hemisphere.groundColor.setHex(0x627676);
    flingSimple=false;
    flingView=buildFlingView(scenery,sign);
    flingView.setSimple(flingQuality==='low');
  }
  if(onCoast){
    coastAnimation=buildCoast(scenery,sign,{beachLife:mode==='coast'});
    raceFlags=decorateCoast(scenery,sign,mode==='race');
    coastSocial=buildCoastSocial(scenery,sign);
  }
  if(mode==='house') houseAppearance=buildHouse(scenery,sign);
  drawExpansion=buildExpansion(scenery,mode,box,sign);
  if(mode==='metro') buildMetro(scenery,sign);
  const stars=new Float32Array(720);
  for(let i=0;i<stars.length;i+=3) {
    const angle=i*2.39996;
    const radius=24+(i%99)*.57;
    stars[i]=Math.cos(angle)*radius;
    stars[i+1]=-10+(i*17%51);
    stars[i+2]=Math.sin(angle)*radius;
  }
  const starGeometry=new T.BufferGeometry();
  starGeometry.setAttribute('position',new T.BufferAttribute(stars,3));
  if(onCoast||mode==='house'||mode==='metro'||mode==='mine'||mode==='fling') starGeometry.dispose();
  else scenery.add(new T.Points(starGeometry,new T.PointsMaterial({color:0xdedaff,size:.13})));
  if(mode==='explore') buildOutpost();
  for(const [x,y,z,w,d,c] of (mode==='explore'||mode==='mine')?[]:(maps[mode]??[])) {
    box(scenery,x,y-.52,z,w,1.04,d,c);
    box(scenery,x,y-.73,z,w+.12,.16,d+.12,games[mode].color);
    const grid=new T.GridHelper(w,Math.max(2,Math.round(w)),c,0x747da0);
    grid.scale.z=d/w;
    grid.position.set(x,y+.018,z);
    scenery.add(grid);
  }
  if(mode==='hub') {
    for(const {id:game,x,z} of portals) {
      const color=games[game].color;
      mesh(scenery,new T.CylinderGeometry(1.75,1.82,.18,12),color,x,.09,z);
      mesh(scenery,new T.TorusGeometry(1.42,.19,10,32),color,x,1.65,z,color);
      mesh(scenery,new T.CircleGeometry(1.22,32),0x343658,x,1.65,z);
      sign(scenery,games[game].title,x,3.5,z);
    }
    for(const x of [-11,-5,5,11]) {
      for(const z of [9,-11]) {
        box(scenery,x,.44,z,.36,.9,.36,0x303550);
        mesh(scenery,new T.OctahedronGeometry(.6),0xafa1ff,x,1.45,z,0x514086);
      }
    }
    const planet=mesh(scenery,new T.SphereGeometry(4,24,16),0x8674bd,-22,9,-28);
    const ring=mesh(scenery,new T.TorusGeometry(5.5,.19,8,48),0xdfa7d6,planet.position.x,9,-28);
    ring.rotation.set(1.2,.35,.2);
  }
  if(mode==='coins') coins=tokens.map(([x,z])=>{
    const coin=mesh(scenery,new T.CylinderGeometry(.39,.39,.15,12),0xffc758,x,.65,z,0x805019);
    coin.rotation.x=Math.PI/2;
    return coin;
  });
  if(mode==='lava') {
    box(scenery,0,-2,-3,60,.35,60,0xd74d45);
    for(let i=0;i<20;i++) box(scenery,Math.sin(i*5.42)*24,-1.8,i*2.1-22,4,.05,.1,0xff9a55);
  }
  if(finishes[mode]) {
    const [x,y,z]=finishes[mode];
    mesh(scenery,new T.CylinderGeometry(1.3,1.3,.12,16),0x8ff2c1,x,y+.07,z,0x277f68);
    sign(scenery,'결승점',x,y+2.1,z);
  }
  applyFlingQuality();
  viewport.dataset.mode=mode;
  world.classList.toggle('fling-world',mode==='fling');
  el('title').textContent=games[mode].title;
  el('hub').hidden=mode==='hub';
  document.querySelectorAll('[data-game]').forEach(button=>button.classList.toggle('current',button.dataset.game===mode));
}
function buildOutpost(){
  box(scenery,0,-.8,0,144,1.6,126,0x233e4c);
  const roads=[[0,0,9,126],[0,5,143,7],[0,38,143,6],[0,-16,103,5]];
  for(const [x,z,w,d] of roads) {
    box(scenery,x,.015,z,w,.03,d,0x435769);
    const alongZ=d>w;
    for(let t=-Math.max(w,d)/2+3;t<Math.max(w,d)/2;t+=5) {
      box(scenery,x+(alongZ?0:t),.04,z+(alongZ?t:0),alongZ?.13:2,.025,alongZ?2:.13,0xb1b9a6);
    }
  }
  for(const [x,z,w,h,d] of outpostBuildings) {
    const ruined=x>20&&z<0&&z>-35;
    box(scenery,x,h/2,z,w,h,d,ruined?0x46445a:0x34495f);
    box(scenery,x,h-.1,z,w+.6,.28,d+.6,ruined?0x896b8d:0x718caa);
    box(scenery,x,h*.67,z+d/2+.025,w*.72,.47,.08,ruined?0xb187ae:0x78e8dc);
    for(const side of [-1,1]) box(scenery,x+side*w*.34,h*.33,z+d/2+.03,.26,h*.57,.09,0x8399aa);
    if(!ruined){
      box(scenery,x,h+1,z,.22,2.1,.22,0x8498aa);
      mesh(scenery,new T.SphereGeometry(.22,8,6),0x73ffe2,x,h+2,z,0x3ce6c0);
    }
  }
  mesh(scenery,new T.CylinderGeometry(10,10,.14,32),0x526782,-44,.065,38);
  const landing=mesh(scenery,new T.RingGeometry(8.5,8.8,48),0x8eeed5,-44,.15,38,0x237364);
  landing.rotation.x=-Math.PI/2;
  for(let i=0;i<44;i++){
    const x=21+(i*13.73)%48,z=22+(i*7.31)%37;
    if(Math.abs(z-38)<3||Math.hypot(x-41,z-39)<4) continue;
    const size=.55+(i*2.77)%2;
    const crystal=mesh(scenery,new T.OctahedronGeometry(size),i%2?0x60caca:0x9a8be9,x,size*.8,z,i%2?0x1a615f:0x422d81);
    crystal.scale.set(.57,1.75,.63);
    crystal.rotation.z=Math.sin(i)*.25;
  }
  for(let i=0;i<36;i++){
    const angle=i*Math.PI/18;
    const radius=79+(i*2.9)%14;
    const h=6+(i*8.1)%22;
    mesh(scenery,new T.ConeGeometry(5+(i%4)*2,h,5),i%2?0x354364:0x283a55,Math.cos(angle)*radius,h/2-3,Math.sin(angle)*radius);
  }
  const planet=mesh(scenery,new T.SphereGeometry(14,32,24),0xb2a9d7,44,39,-102,0x302848);
  const ring=mesh(scenery,new T.TorusGeometry(20,.27,8,72),0xaba4ed,planet.position.x,planet.position.y,planet.position.z,0x4c4370);
  ring.rotation.set(1.03,.35,.3);
  for(let i=0;i<4;i++){
    const points=Array.from({length:30},(_,j)=>new T.Vector3(-96+j*6.6,28+i*1.6+Math.sin(j*.28+i*.12)*5,-71+i*1.5+Math.cos(j*.2)*9));
    const lightMesh=mesh(scenery,new T.TubeGeometry(new T.CatmullRomCurve3(points),64,.45,5,false),0x7cfbd2,0,0,0,0x24765f);
    lightMesh.material.transparent=true;
    lightMesh.material.opacity=.33-i*.05;
  }
  beaconMarkers=beacons.map(([x,z,name])=>{
    mesh(scenery,new T.CylinderGeometry(1.7,2,.34,8),0x677d8f,x,.17,z);
    const gem=mesh(scenery,new T.OctahedronGeometry(.58),0xffbd70,x,1.55,z,0x8a532a);
    sign(scenery,name,x,2.9,z,'#d6fff5');
    return gem;
  });
}
function makeAvatar(p,stage=scene,showName=true) {
  const root=new T.Group();
  const shell=new T.Group();
  root.add(shell);
  const cloth=new T.Color(palette[p.color]??0x7a9eae).lerp(new T.Color(0x536677),.18).getHex();
  const skin=0xdba482,hair=0x30292b;
  const fit=(geometry,color,x,y,z,sx=1,sy=1,sz=1)=>{
    const part=mesh(shell,geometry,color,x,y,z);
    part.scale.set(sx,sy,sz);
    return part;
  };
  const sphere=new T.SphereGeometry(1,18,13);
  const cut=(points)=>new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),16);
  const garment=wardrobe[p.color]?.fit;
  const hem=garment==='coat'?.60:.71;
  const waist=garment==='vest'?.216:garment==='coat'?.229:.204;
  const shoulder=garment==='vest'?.237:.268;
  const body=fit(cut([[.14,hem],[waist+.008,hem+.045],[waist,.88],[.225,1.14],[shoulder,1.25],[.242,1.31],[.107,1.35]]),cloth,0,0,0,1,1,.72);
  fit(new T.CapsuleGeometry(.094,.098,5,10),skin,0,1.345,.012,.91,1,.92);
  fit(sphere,skin,0,1.557,.013,.179,.208,.165);
  fit(sphere,skin,0,1.448,.038,.133,.092,.123);
  fit(sphere,skin,0,1.545,.171,.034,.035,.034);
  const cap=new T.SphereGeometry(1,20,11,0,Math.PI*2,0,1.66);
  fit(cap,hair,-.007,1.601,-.019,.184,.187,.174).rotation.z=-.16;
  fit(sphere,hair,-.091,1.664,.091,.108,.068,.077).rotation.z=.32;
  const limbs=addAvatarLimbs(shell,box,garment==='vest'?0x475363:cloth,skin);
  for(const side of [-1,1]){
    fit(sphere,skin,side*.169,1.551,-.001,.03,.051,.036);
    fit(sphere,0x453733,side*.066,1.611,.162,.035,.009,.018).rotation.z=side*.12;
    fit(sphere,0x302a2b,side*.061,1.580,.169,.016,.017,.012);
    fit(sphere,0xf9d6b0,side*.058,1.587,.178,.005,.005,.006);
  }
  fit(sphere,0xa96f61,0,1.488,.173,.035,.007,.012);
  const trim=new T.Color(cloth).multiplyScalar(.62).getHex();
  const piping=fit(new T.TorusGeometry(.094,.014,6,22),trim,0,1.318,.017,1,.83,1);
  piping.rotateX(Math.PI/2);
  if(garment==='crew'){
    box(shell,0,1.055,.165,.32,.028,.017,trim);
    box(shell,0,1.004,.163,.32,.016,.017,trim);
  }else if(garment==='coat'){
    for(const side of [-1,1]){
      fit(new T.BoxGeometry(.067,.125,.024),trim,side*.061,1.238,.162).rotation.z=side*.36;
      const clasp=new T.SphereGeometry(.016,8,6);
      for(let i=0;i<3;i++) fit(clasp,0xcfaa74,side*.057,1.11-i*.118,.17,1,1,.5);
    }
  }else{
    box(shell,0,1.006,.167,.013,.544,.013,trim);
    box(shell,.099,1.12,.171,.105,.076,.012,trim);
    if(garment==='vest'){
      for(const side of [-1,1]) box(shell,side*.105,.986,.173,.138,.021,.013,0xe0cc8f);
    }
  }
  if(p.color===4){
    const capMesh=fit(new T.SphereGeometry(.191,18,9,0,Math.PI*2,0,1.35),0x405f76,0,1.643,-.008,1,.87,.98);
    capMesh.rotation.z=.055;
    fit(sphere,0x405f76,.009,1.658,.135,.143,.021,.11);
  }
  if(p.color===5){
    fit(new T.CylinderGeometry(.148,.182,.082,16),0xb78851,0,1.751,0);
    fit(new T.CylinderGeometry(.228,.223,.021,22),0xc49c61,0,1.708,.011);
  }
  const tag=showName?sign(shell,p.name,0,2.0,0,'#fff7e7',expansion.settings.nick*.7):null;
  root.position.set(p.x,p.y,p.z);
  stage.add(root);
  root.rotation.y=p.heading??0;
  return {root,shell,body,tag,...limbs,name:p.name,color:p.color,ride:0,
    remoteMotion:null,pose:{},stride:0,strideStrength:0,drawnRun:p.started};
}
function exitToHub(){
  if(world.hidden) return;
  if(!travel('hub')) return;
  for(const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  toggleChat(false);
  closeConversation();
  setPhoto(false);
  clearControls();
  releasePointer();
}
function travel(next) {
  if(socket.emit('travel',next)){lastFriend=null;lastTravel=next;return true;}
  el('experience-notice').textContent='연결이 복구되면 다시 입장해 주세요.';
  return false;
}
const objectives={fling:'물체를 잡고, 연결하고, 던져 보세요.',hub:'포털에 가까이 가거나 미니게임을 선택하세요.',jump:'발판을 따라 초록색 결승점까지 도착하세요.',lava:'용암을 피해 결승점까지 달리세요.'};
socket.on('welcome',data=>{
  id=data.id;
  socket.emit('friends');
  socket.emit('inventory');
  if(lastFriend) socket.emit('friend-join',lastFriend);
  else if(lastTravel&&lastTravel!=='hub') socket.emit('travel',lastTravel);
});
socket.on('profile',data=>{
  const changedOutfit=profile.color!==data.color;
  profile=data;
  extra.profile(data);
  expansion.profile(data);
  if(changedOutfit) outfit=data.color;
  el('name').value=data.name;
  el('credits').textContent='◈ '+data.coins;
  renderShop();
  if(changedOutfit&&!wardrobeScreen.hidden) updatePreview();
  if(el('details').open) el('play').disabled=false;
});
socket.on('link',online=>{
  el('network-status').hidden=online;
  if(!online&&el('details').open) el('play').disabled=true;
  if(online&&socket.connected&&el('details').open) el('play').disabled=false;
  if(!online) connectionLabel.textContent='연결 복구 중…';
});
socket.on('timing',({elapsed,workerMs,failed,flingRoomMs,flingRosterMs})=>diagnostics.network(elapsed,workerMs,failed,flingRoomMs,flingRosterMs));
socket.on('state',list=>{
  const mine=list.find(p=>p.id===id);
  if(!mine) return;
  const received=performance.now();
  const sameWorld=list.filter(p=>p.mode===mine.mode);
  el('world-menu-count').textContent=sameWorld.length+'명 접속 중';

  motionClock.observe(mine.serverTime,received);
  const syncTime=motionClock.now(received);
  const changed=mine.mode!==mode||mine.instance!==instance;
  instance=mine.instance??'';
  if(changed) build(mine.mode);
  if(atLighthouseDeck(mine)&&!atLighthouseDeck(predicted??{})){
    yaw=-Math.PI/2;
    pitch=-.12;
  }
  if(mine.windRun&&mine.windRun.next!==predicted?.windRun?.next) guideWind(mine.windRun.next);
  if(heldItem!==mine.heldItem){heldItem=mine.heldItem;drawBag();}
  if(!predicted||predicted.started!==mine.started) {
    predicted={...mine};
    visualOffset.set(0,0,0);
    pending=[];
    sequence=mine.ack;
    elapsedFrame=0;
  } else {
    beforeSync.set(predicted.x,predicted.y,predicted.z);
    pending=pending.filter(([seq])=>seq>mine.ack);
    Object.assign(predicted,mine);
    if(!mine.won) {
      for(const sample of pending) {
        if(applySample(predicted,sample,syncTime)==='win') break;
      }
    }
    beforeSync.x-=predicted.x;
    beforeSync.y-=predicted.y;
    beforeSync.z-=predicted.z;
    diagnostics.correction(beforeSync.length());
    if(beforeSync.lengthSq()<16) visualOffset.add(beforeSync).clampLength(0,3);
    else visualOffset.set(0,0,0);
  }
  extra.update(mine,sameWorld);
  expansion.update(mine);
  if(houseAppearance&&houseDecor!==mine.decor){
    houseDecor=mine.decor;
    houseAppearance(mine.decor);
  }
  lastFirework=Math.max(lastFirework,...sameWorld.map(p=>p.firework??0));
  raceFlags.forEach((flag,i)=>flag.material.color.setHex(i===mine.raceIndex?0x8aff91:i<mine.raceIndex?0x647e93:0xffb155));
  const finishedRace=mode==='race'&&mine.won;
  el('race-results').hidden=!finishedRace;
  el('race-split-results').hidden=!finishedRace||!mine.raceSplits?.length;
  el('race-best').hidden=!finishedRace||!profile.race_best;
  if(finishedRace&&profile.race_best) el('race-best').textContent='개인 최고 '+raceTime(profile.race_best);
  if(finishedRace&&mine.raceSplits?.length){
    const splits=el('race-split-results');
    const record=mine.raceSplits.join(',');
    if(splits.dataset.record!==record){
      splits.dataset.record=record;
      const title=Object.assign(document.createElement('strong'),{textContent:'이번 레이스 체크포인트'});
      const list=document.createElement('ol');
      list.append(...mine.raceSplits.map(ms=>Object.assign(document.createElement('li'),{textContent:raceTime(ms)})));
      splits.replaceChildren(title,list);
    }
  }
  if(mode==='race'&&mine.won){
    const results=sameWorld.filter(p=>p.finishMs>0).sort((a,b)=>a.finishMs-b.finishMs);
    const record=JSON.stringify(results.map(p=>[p.name,p.finishMs]));
    if(el('race-results').dataset.record!==record){
      el('race-results').dataset.record=record;
      el('race-results').replaceChildren(...results.map(p=>Object.assign(document.createElement('li'),{textContent:p.name+' · '+(p.finishMs/1000).toFixed(2)+'초'})));
    }
  }
  const newRoster=JSON.stringify(sameWorld.map(({id,name,mode})=>[id,name,mode]).sort((a,b)=>a[0].localeCompare(b[0])));
  if(newRoster!==viewport.dataset.roster) {
    viewport.dataset.roster=newRoster;
    people=sameWorld;
    if(panel==='room') renderPanel();
  }
  const connection=sameWorld.length+'명 접속 중';
  if(connectionLabel.textContent!==connection) connectionLabel.textContent=connection;
  const count=mine.mask.toString(2).replaceAll('0','').length;
  if(mode==='coast'&&!renderer) updateDistrict(mine);
  const objective=expansion.objective(mine)||extra.objective(mine)||(mode==='coast'?'해안 도시 자유 탐험':mode==='explore'?'신호기 '+count+' / '+beacons.length+' · 미니맵의 표시를 따라가세요.':mode==='coins'?'수집한 코인 '+count+' / '+tokens.length:
    objectives[mode]+(mode==='lava'?' '+mine.time+'초 남음':''));
  if(renderer && el('objective').textContent!==objective) el('objective').textContent=objective;
  if(mode==='explore') beaconMarkers.forEach((gem,i)=>{
    const active=(mine.mask&(1<<i))!==0;
    mapPins[i].classList.toggle('active',active);
    gem.material.color.setHex(active?0x6dffd5:0xffbd70);
    gem.material.emissive.setHex(active?0x34a68a:0x8a532a);
  });
  coins.forEach((coin,i)=>coin.visible=(mine.mask & (1<<i))===0);
  nearest=mode==='hub'?portals.find(a=>Math.hypot(a.x-mine.x,a.z-mine.z)<2.1):null;
  el('portal').hidden=!nearest;
  if(nearest) el('portal').textContent=games[nearest.id].title+' 입장 [E]';
  el('finish').hidden=!mine.won;
  const visible=sameWorld;
  for(const [key,a] of chars) {
    const next=visible.find(p=>p.id===key);
    if(!next || a.name!==next.name || a.color!==next.color) {
      dispose(a.root);
      chars.delete(key);
    }
  }
  for(const p of visible) {
    if(!chars.has(p.id)) chars.set(p.id,makeAvatar(p));
    const a=chars.get(p.id);
    a.target=p;
    if(p.id!==id){
      a.remoteMotion??=createRemoteMotion();
      a.remoteMotion.receive(p,mine.serverTime);
    }
  }
});
socket.on('disconnect',()=>{
  el('connection').textContent='연결 끊김 · 재접속 중';
  renderShop();
  nearest=null;
  el('portal').hidden=true;
  for(const avatar of chars.values()) dispose(avatar.root);
  chars.clear();
  clearBubbles();
  pending=[];
  predicted=null;
  motionClock.reset();
});
function message(name,value) {
  const line=document.createElement('div');
  line.textContent=name+' · '+value;
  el('messages').append(line);
  while(el('messages').childElementCount>40) el('messages').firstChild.remove();
  el('messages').scrollTop=el('messages').scrollHeight;
}
function clearBubbles(){
  bubbleLayer.replaceChildren();
  bubbles.clear();
}
socket.on('chat',({name,text,id:sender,age})=>{
  message(name,text);
  if(!sender||age>=6500||!chars.has(sender)) return;
  bubbles.get(sender)?.label.remove();
  const label=document.createElement('div');
  label.className='chat-bubble';
  label.textContent=text;
  label.hidden=true;
  bubbleLayer.append(label);
  bubbles.set(sender,{label,expires:performance.now()+6500-age});
});
socket.on('notice',text=>{
  el(wardrobeScreen.hidden?'notice':'shop-status').textContent=text;
  extra.notice(text);
  expansion.notice(text);
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>{el('experience-notice').textContent='';},5200);
});
socket.on('rank',data=>{
  if(panel!=='rank') return;
  panelData=data;
  renderPanel();
});
socket.on('friends',data=>{
  expansion.social(data);
  const count=data.requests.length;
  const label=count?'친구 · '+count:'친구';
  for(const button of document.querySelectorAll('[data-friends-indicator]')) button.textContent=label;
  const record=JSON.stringify(data);
  if(panel==='friends'&&record!==lastFriendRoster){
    lastFriendRoster=record;panelData=data.users;renderPanel();
  }
});
function renderPanel() {
  const container=el('panel');
  container.replaceChildren();
  const row=(left,right,action)=>{
    const item=document.createElement('div');
    item.className='row';
    const label=document.createElement('span');
    label.textContent=left;
    item.append(label);
    if(right) {
      const end=document.createElement(action?'button':'span');
      end.textContent=right;
      if(action) end.onclick=action;
      item.append(end);
    }
    container.append(item);
  };
  if(panel==='room') for(const p of people) {
    if(p.id===id) row(p.name+' (나)',games[p.mode].title);
    else row(p.name,games[p.mode].title);
  }
  if(panel==='rank') panelData.forEach((p,i)=>row((i+1)+'. '+p.name,p.wins+'승'));
  if(panel==='friends') panelData.forEach(person=>{
    const item=document.createElement('div');
    item.className='row friend-panel-row';
    const label=document.createElement('span');
    label.textContent=person.name+' · '+(person.online?'접속 중':'오프라인');
    item.append(expansion.friendPortrait(person,()=>expansion.openFriend(person.handle)),label);
    container.append(item);
  });
  if(panel==='color') ['보라','민트','오렌지','핑크'].forEach((name,i)=>{
    row(name+' · '+i+'승',profile.color===i?'착용 중':'선택',profile.color===i?null:()=>socket.emit('color',i));
  });
  if(!container.childElementCount) row({room:'접속 중',friends:'친구 목록이 비어 있어요.',rank:'승리 기록이 없어요.'}[panel]);
}
document.querySelectorAll('[data-panel]').forEach(button=>button.onclick=()=>{
  panel=button.dataset.panel;
  panelData=[];lastFriendRoster='';
  document.querySelectorAll('[data-panel]').forEach(b=>b.classList.toggle('active',b===button));
  renderPanel();
  if(panel==='friends'||panel==='rank') socket.emit(panel);
});
const chatInput=el('chat').elements[0];
function toggleChat(open,focus=false){
  el('chat-body').hidden=!open;
  el('chat-toggle').setAttribute('aria-expanded',String(open));
  if(open) releasePointer();
  if(open&&focus){
    clearControls();
    chatInput.focus();
  } else if(!open) chatInput.blur();
}
el('chat-toggle').onclick=()=>toggleChat(el('chat-body').hidden,true);
el('chat').onsubmit=event=>{
  event.preventDefault();
  if(!chatInput.value.trim()) return;
  if(!socket.emit('chat',chatInput.value)){
    el('experience-notice').textContent='메시지를 아직 보내지 못했어요. 연결이 복구된 뒤 다시 시도하세요.';
    return;
  }
  chatInput.value='';
  toggleChat(false);
};
el('portal').onclick=()=>{if(nearest) details(nearest.id);};
el('hub').onclick=exitToHub;
el('retry').onclick=()=>socket.emit('retry');
document.querySelectorAll('[data-game]').forEach(button=>button.onclick=()=>details(button.dataset.game));
for(const control of document.querySelectorAll('[data-feature-game]')) control.onclick=()=>details(control.dataset.featureGame);
el('close-details').onclick=()=>el('details').close();
el('detail-share').onclick=async()=>{
  const url=new URL('.',location.href);
  url.searchParams.set('game',selected);
  const status=el('detail-status');
  if(navigator.share){
    try{
      await navigator.share({title:games[selected].title+' · Orbit Arcade',url:url.href});
      return;
    }catch(error){if(error.name==='AbortError') return;}
  }
  try{
    await navigator.clipboard.writeText(url.href);
    status.textContent='게임 링크를 복사했어요.';
  }catch{
    const field=el('detail-link');
    field.hidden=false;
    field.value=url.href;
    field.focus();
    field.select();
    status.textContent='이 주소를 복사해 친구에게 보낼 수 있어요.';
  }
};
el('home').onclick=()=>{closeWardrobe();if(mode!=='hub') travel('hub');};
el('play').onclick=()=>{
  if(!socket.connected) return;
  if(selected==='arena'){
    el('details').close();expansion.open('pulse');
  }else if(travel(selected)) el('details').close();
};
el('search').oninput=()=>{
  const term=el('search').value.trim().toLocaleLowerCase();
  let found=false;
  for(const button of document.querySelectorAll('[data-game]')){
    button.hidden=!button.textContent.toLocaleLowerCase().includes(term);
    found||=!button.hidden;
  }
  el('no-results').hidden=found;
};
recent(localStorage.getItem('orbit-recent'));
renderShop();
const controls={KeyW:'ArrowUp',KeyA:'ArrowLeft',KeyS:'ArrowDown',KeyD:'ArrowRight'};
addEventListener('keydown',e=>{
  if(e.code==='Escape'&&!world.hidden){
    e.preventDefault();
    if(!e.repeat&&!e.isComposing){
      if(mode==='fling'){
        const open=document.querySelector('dialog[open]');
        if(open) open.close(); else showWorldMenu();
      }else exitToHub();
    }
    return;
  }
  if(document.querySelector('dialog[open]')||world.hidden) return;
  if(e.code==='F2'){
    e.preventDefault();
    if(!e.repeat) diagnostics.toggle();
    return;
  }
  if(e.target.matches('input,textarea,select')) return;
  if(conversation) return;
  if(!e.repeat&&!photo&&mode==='coast'){
    if(/^Digit[0-9]$/.test(e.code)){e.preventDefault();equipSlot((Number(e.code.at(-1))+9)%10);return;}
    if(e.code==='KeyF'&&!predicted?.castAt&&inventoryItems[heldItem]?.use){useHeldItem();return;}
  }
  if(!photo&&e.code==='Enter'&&!e.target.matches('button,summary')){
    e.preventDefault();
    toggleChat(true,true);
    return;
  }
  if(e.code==='KeyV'&&!e.repeat&&mode!=='arena') toggleView();
  if(!e.repeat&&!photo&&(flingControls.key(e.code)||expansion.key(e.code))) return;
  if(e.code==='KeyC'&&!e.repeat){e.preventDefault();togglePointerLock();}
  if(!photo&&e.code==='KeyE'&&nearest) details(nearest.id);
  if(!e.repeat&&(!photo||e.code==='KeyP')) extra.key(e.code);
  if(photo&&e.code.startsWith('Shift')) pressed.add(e.code);
  const key=controls[e.code]||e.code;
  if(['ArrowUp','ArrowLeft','ArrowRight','ArrowDown','Space'].includes(key)) {
    e.preventDefault();
    pressed.add(key);
    if(!e.repeat) socket.wake();
    if(key==='Space'&&!e.repeat) jumpQueued=true;
  }
});
addEventListener('keyup',e=>pressed.delete(controls[e.code]||e.code));
function clearControls(){
  pressed.clear();
  touchInput.clear();
  flingStick.release();
  jumpQueued=false;
}
addEventListener('blur',clearControls);
addEventListener('online',()=>socket.wake());
addEventListener('pageshow',()=>socket.wake());
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) clearControls();
  else socket.wake();
});
matchMedia('(orientation: landscape)').addEventListener?.('change',clearControls);
el('retry-connection').onclick=()=>socket.wake();
function input(){
  const down=key=>pressed.has(key)||touchInput.active(key);
  const stick=mode==='fling'?flingStick.axis:null;
  const right=Number(down('ArrowRight'))-Number(down('ArrowLeft'))+(stick?.x??0);
  const forward=Number(down('ArrowUp'))-Number(down('ArrowDown'))-(stick?.y??0);
  const length=Math.max(1,Math.hypot(right,forward));
  return {x:(Math.cos(yaw)*right-Math.sin(yaw)*forward)/length,
    z:(-Math.sin(yaw)*right-Math.cos(yaw)*forward)/length,jump:down('Space')};
}
function toggleView(){
  firstPerson=!firstPerson;
  el('view-toggle').textContent=(firstPerson?'1인칭':'3인칭')+' [V]';
  el('view-toggle').setAttribute('aria-pressed',String(firstPerson));
  updatePointerControls();
}
el('view-toggle').onclick=toggleView;
const fullscreen=el('fullscreen');
fullscreen.hidden=!document.fullscreenEnabled||typeof document.documentElement.requestFullscreen!=='function';
fullscreen.onclick=async()=>{
  clearControls();
  releasePointer();
  try{
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  }catch{
    el('experience-notice').textContent='이 브라우저 창에서는 전체 화면을 열 수 없어요.';
  }
};
document.addEventListener('fullscreenchange',()=>{
  const active=!!document.fullscreenElement;
  fullscreen.textContent=active?'전체 화면 닫기':'전체 화면';
  fullscreen.setAttribute('aria-pressed',String(active));
  clearControls();
  resize();
});

function drag(element,callback){
  let pointer,startX,startY;
  element.addEventListener('pointerdown',event=>{
    if(pointer!==undefined||event.button!==0||document.pointerLockElement===element) return;
    pointer=event.pointerId;
    startX=event.clientX;
    startY=event.clientY;
    element.setPointerCapture(pointer);
  });
  element.addEventListener('pointermove',event=>{
    if(event.pointerId!==pointer) return;
    callback(event.clientX-startX,event.clientY-startY);
    startX=event.clientX;
    startY=event.clientY;
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])
    element.addEventListener(type,event=>{if(event.pointerId===pointer) pointer=undefined;});
}
function rotateView(x,y){
  if(flingControls.rotateDelta(x,y)) return;
  yaw-=x*.005;
  pitch=T.MathUtils.clamp(pitch-y*.005,-1.12,.8);
}
function releasePointer(){
  if(fallbackLook) {
    fallbackLook=false;
    el('lock-status').textContent='';
    updatePointerControls();
  }
  if(document.pointerLockElement===viewport) document.exitPointerLock();
}
function updatePointerControls(){
  const locked=document.pointerLockElement===viewport;
  el('shift-lock').setAttribute('aria-pressed',String(locked||fallbackLook));
  el('fling-lock').setAttribute('aria-pressed',String(locked||fallbackLook));
  el('fling-lock').textContent=locked?'고정 해제 [C]':fallbackLook?'드래그 조준 [C]':'마우스 고정 [C]';
  el('shift-lock').textContent=locked?'쉬프트락 해제 [C]':fallbackLook?'드래그 조준 해제 [C]':'쉬프트락 [C]';
  el('crosshair').hidden=mode!=='fling'&&!firstPerson&&!locked&&!fallbackLook;
}
function pointerLockFailed(){
  if(world.hidden||document.querySelector('dialog[open]')||!el('chat-body').hidden) return;
  fallbackLook=true;
  el('lock-status').textContent='이 창에서 마우스 고정이 거절됐어요. 화면을 드래그하거나 PC 브라우저 주소창에서 직접 열어 주세요.';
  updatePointerControls();
}
async function togglePointerLock(){
  if(world.hidden||document.querySelector('dialog[open]')) return;
  if(document.pointerLockElement===viewport||fallbackLook){
    releasePointer();
    return;
  }
  el('lock-status').textContent='';
  if(!viewport.requestPointerLock){
    pointerLockFailed();
    return;
  }
  viewport.focus({preventScroll:true});
  try{
    await viewport.requestPointerLock();
  } catch{
    pointerLockFailed();
  }
}
el('shift-lock').onclick=()=>{
  if(el('world-menu').open) el('world-menu').close();
  togglePointerLock();
};
el('fling-lock').onclick=togglePointerLock;
document.addEventListener('pointerlockerror',pointerLockFailed);
document.addEventListener('pointerlockchange',()=>{
  if(world.hidden||document.querySelector('dialog[open]')||!el('chat-body').hidden) releasePointer();
  if(document.pointerLockElement===viewport){
    fallbackLook=false;
    el('lock-status').textContent='';
  }
  updatePointerControls();
});
document.addEventListener('mousemove',event=>{
  if(document.pointerLockElement===viewport&&!world.hidden){
    rotateView(event.movementX,event.movementY);
  }
});
drag(viewport,(x,y)=>{
  if(document.pointerLockElement!==viewport) rotateView(x,y);
});
viewport.addEventListener('wheel',event=>{
  if(!renderer||world.hidden||event.ctrlKey||!event.deltaY) return;
  event.preventDefault();
  if(mode==='fling'&&flingControls.changeDistance(Math.sign(event.deltaY)*.75)) return;
  const unit=event.deltaMode===1?16:event.deltaMode===2?viewport.clientHeight:1;
  const adjustment=T.MathUtils.clamp(event.deltaY*unit*.07,-14,14);
  targetFov=T.MathUtils.clamp(targetFov+adjustment,34,96);
},{passive:false});
drag(preview,x=>{previewYaw+=x*.012;});
el('rotate-left').onclick=()=>{previewYaw-=Math.PI/4;};
el('rotate-right').onclick=()=>{previewYaw+=Math.PI/4;};
const displayScene=new T.Scene();
displayScene.background=new T.Color(0x252841);
displayScene.add(new T.HemisphereLight(0xddeaff,0x75659a,2.5));
const displayLight=new T.DirectionalLight(0xffe5d0,2.1);
displayLight.position.set(3,6,5);
displayScene.add(displayLight);
mesh(displayScene,new T.CylinderGeometry(.93,1.02,.2,48),0x6251a2,0,-.1,0);
const previewCamera=new T.PerspectiveCamera(37,1,.05,30);
previewCamera.position.set(0,1.45,3.55);
previewCamera.lookAt(0,.84,0);
function updatePreview(){
  if(previewAvatar) dispose(previewAvatar.root);
  previewAvatar=makeAvatar({color:outfit,x:0,y:0,z:0},displayScene,false);
  el('preview-name').textContent=wardrobe[outfit].name;
}
function resize(){
  const frame=wardrobeScreen.hidden?viewport:preview;
  const activeCamera=wardrobeScreen.hidden?camera:previewCamera;
  if(!renderer||!frame.clientWidth||!frame.clientHeight) return;
  activeCamera.aspect=frame.clientWidth/frame.clientHeight;
  activeCamera.updateProjectionMatrix();
  renderer.setSize(frame.clientWidth,frame.clientHeight,false);
}
function closeWardrobe(){
  wardrobeScreen.hidden=true;
  syncScreens();
}
el('wardrobe-open').onclick=()=>{
  if(!wardrobeScreen.hidden) return;
  if(mode!=='hub') travel('hub');
  clearControls();
  wardrobeScreen.hidden=false;
  outfit=profile.color??0;
  updatePreview();
  renderShop();
  syncScreens();
};
el('wardrobe-close').onclick=closeWardrobe;
function setPhoto(active=!photo){
  if(active&&(world.hidden||!renderer)) return;
  if(active===photo) return;
  photo=active;
  savePhoto=false;
  photoRequest++;
  if(photoUrl) URL.revokeObjectURL(photoUrl);
  photoUrl=undefined;
  el('photo-download').hidden=true;
  el('photo-download').removeAttribute('href');
  el('photo-save').disabled=false;
  el('photo-status').textContent='';
  clearControls();
  if(active){
    photoCameraPosition.copy(camera.position);
    toggleChat(false);
  }else releasePointer();
  world.classList.toggle('photo-mode',photo);
  el('photo-bar').hidden=!photo;
}
const environmentAudio=bindCoastAudio(el('coast-audio'));
bindReleaseNotes(releasePointer);
const extra=bindExperiences(socket,{releasePointer,clearControls,photoMode:setPhoto,guideWind});
const menu=el('world-menu');
const flingStick=bindFlingStick(el('fling-stick'));
const flingControls=bindFlingControls(socket,{
  viewport,player:()=>predicted,identity:()=>id,angles:()=>[yaw,pitch],view:()=>flingView,
  enabled:()=>mode==='fling'&&!world.hidden&&!photo&&!document.querySelector('dialog[open]')&&el('chat-body').hidden
});
const bagButtons=Array.from({length:10},(_,slot)=>{
  const button=document.createElement('button');
  button.type='button';
  button.onclick=()=>equipSlot(slot);
  el('item-slots').append(button);
  return button;
});
let bag=[],heldItem=null;
function drawBag(){
  bagButtons.forEach((button,slot)=>{
    const current=bag.find(entry=>entry.slot===slot);
    const item=current&&inventoryItems[current.item];
    const key=(slot+1)%10;
    button.textContent=item?key+' · '+item.name+(current.quantity>1?' ×'+current.quantity:''):String(key);
    button.title=item?.name??'빈 슬롯';
    button.setAttribute('aria-pressed',String(!!current&&current.item===heldItem));
  });
  el('item-use').hidden=!inventoryItems[heldItem]?.use;
  el('item-use').textContent=inventoryItems[heldItem]?.use==='eat'?'먹기 [F]':'마시기 [F]';
}
function equipSlot(slot){socket.emit('equip',slot);viewport.focus({preventScroll:true});}
function useHeldItem(){socket.emit('item-use');viewport.focus({preventScroll:true});}
socket.on('inventory',items=>{bag=items;drawBag();});
el('item-use').onclick=useHeldItem;
world.append(el('world-interactions'));
el('world-menu-tools').append(el('experience-actions'),el('view-toggle'),el('shift-lock'),el('fullscreen'));
function showWorldMenu(){
  clearControls();
  releasePointer();
  el('world-menu-id').textContent='@'+username;
  el('world-menu-reset').hidden=mode==='arena'||mode==='fling';
  el('fling-help-open').hidden=mode!=='fling';
  el('fling-peers-open').hidden=mode!=='fling';
  menu.showModal();
}
el('world-menu-open').onclick=showWorldMenu;
el('fling-help-open').onclick=()=>{
  menu.close();
  const milestones=flingAwards.map(({name,reward},index)=>Object.assign(document.createElement('li'),{
    textContent:((profile.fling_progress??0)&(1<<index)?'✓ ':'○ ')+name+' · '+reward+'코인'
  }));
  el('fling-milestones').replaceChildren(...milestones);
  el('fling-help').showModal();
};
el('fling-help-close').onclick=()=>el('fling-help').close();
el('fling-peers-close').onclick=()=>el('fling-peers').close();
function showFlingPeers(){
  if(menu.open) menu.close();
  const rows=people.filter(p=>p.id!==id&&p.mode==='fling').map(p=>{
    const row=document.createElement('li');
    const name=Object.assign(document.createElement('b'),{textContent:p.name});
    const reason=document.createElement('select');
    reason.setAttribute('aria-label',p.name+' 신고 사유');
    ['반복적인 괴롭힘','채팅 악용','기타'].forEach((value,index)=>reason.add(new Option(value,index)));
    const button=(label,action)=>Object.assign(document.createElement('button'),{type:'button',textContent:label,onclick:action});
    row.append(name,button('잡기 차단',()=>socket.emit('fling-block',p.id)),
      button('차단 해제',()=>socket.emit('fling-unblock',p.id)),reason,
      button('신고',()=>{socket.emit('fling-report',[p.id,Number(reason.value)]);el('fling-peers').close();}));
    return row;
  });
  if(!rows.length) rows.push(Object.assign(document.createElement('li'),{textContent:'같은 방에 다른 플레이어가 없어요.'}));
  el('fling-peer-list').replaceChildren(...rows);
  el('fling-peers').showModal();
}
el('fling-peers-open').onclick=showFlingPeers;
el('fling-peer-hud').onclick=showFlingPeers;
el('fling-quality').value=flingQuality;
el('fling-quality').onchange=event=>{
  flingQuality=event.target.value;
  flingSimple=false;
  localStorage.setItem('orbit-fling-quality',flingQuality);
  applyFlingQuality();
};
el('fling-volume').value=localStorage.getItem('fling-volume')??'80';
el('fling-volume').oninput=event=>localStorage.setItem('fling-volume',event.target.value);
el('world-menu-resume').onclick=()=>menu.close();
el('world-menu-reset').onclick=()=>{socket.emit('retry');menu.close();};
el('world-menu-leave').onclick=exitToHub;
el('world-menu-settings').onclick=()=>{menu.close();expansion.open('settings');};
menu.addEventListener('click',event=>{
  if(event.target.closest('#experience-actions button')) menu.close();
});
menu.addEventListener('close',()=>{if(!document.querySelector('dialog[open]')) viewport.focus({preventScroll:true});});
const conversationCard=el('npc-dialogue');
let lineTimer=0;
function closeConversation(){
  if(!conversation) return;
  clearInterval(lineTimer);
  yaw=conversation.yaw;
  pitch=conversation.pitch;
  if(firstPerson!==conversation.firstPerson) toggleView();
  conversation=null;
  conversationCard.hidden=true;
  world.classList.remove('npc-conversation');
  expansion.stopVoice();
  viewport.focus({preventScroll:true});
}
el('npc-close').onclick=closeConversation;
function showConversation({speaker,line,npc,quest,cafe,shop}){
  if(mode!=='coast'||!predicted) return;
  const target=npc===-1?coastCrab:townNPCs[npc];
  if(!target) return;
  if(!conversation){
    conversation={yaw,pitch,firstPerson};
    clearControls();
    releasePointer();
    if(!firstPerson) toggleView();
    world.classList.add('npc-conversation');
  }
  conversation.target=target;
  conversation.npc=npc;
  conversationCard.hidden=false;
  el('npc-speaker').textContent=speaker;
  el('npc-quest').hidden=!quest;
  el('npc-quest').onclick=()=>{el('npc-quest').hidden=true;socket.emit('town-quest',npc);};
  el('npc-shop').hidden=!cafe&&shop==null;
  el('npc-shop').onclick=()=>{closeConversation();extra.open(cafe?'cafe':'shop-'+shop);};
  clearInterval(lineTimer);
  const output=el('npc-line');
  output.textContent='';
  let position=0;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){output.textContent=line;return;}
  lineTimer=setInterval(()=>{
    output.textContent=line.slice(0,++position);
    if(position>=line.length) clearInterval(lineTimer);
  },29);
}
const expansion=bindExpansion(socket,{
  releasePointer,clearControls,showConversation,
  applySettings(){
    for(const avatar of chars.values()) avatar.tag?.scale.set(2.66*expansion.settings.nick,.497*expansion.settings.nick,1);
    if(renderer&&renderer.getPixelRatio()>resolutionCap()) renderer.setPixelRatio(resolutionCap());
  },
  firstPerson(){if(!firstPerson) toggleView();},
  friendList(){socket.emit('friends');},
  friendJoined(handle){lastFriend=handle;lastTravel=null;}
});
expansion.enableAim(()=>[Math.atan2(Math.sin(yaw),Math.cos(yaw)),pitch]);
viewport.addEventListener('pointerdown',event=>{
  if(mode==='arena'&&event.pointerType==='mouse'&&event.button===0&&!photo) expansion.shot();
});
function resolutionCap(){
  if(mode==='fling') return Math.min(devicePixelRatio,flingPreset().ratio);
  const quality=expansion.settings.quality;
  const touch=matchMedia('(pointer:coarse)').matches;
  return Math.min(devicePixelRatio,quality==='low'?.82:quality==='high'?1.55:touch?1.12:1.35);
}
el('photo-close').onclick=()=>setPhoto(false);
el('photo-save').onclick=()=>{
  if(!photo) return;
  savePhoto=true;
  el('photo-save').disabled=true;
  el('photo-download').hidden=true;
  el('photo-status').textContent='PNG 만드는 중…';
};
function applySample(state,[,ms,x,z,jump],now){
  state.input={x,z,jump:jump===1};
  const result=step(state,ms/1000,now);
  if(result==='win') state.won=true;
  return result;
}
socket.movement=()=>({run:predicted?.started,flingRevision:mode==='fling'?flingControls.revision():undefined,samples:pending.slice(0,200),interactive:!world.hidden&&!document.hidden});
function updateDistrict(player){
  let index=-1, distance=Infinity;
  for(let i=0;i<coastStops.length;i++){
    const [x,z]=coastStops[i];
    const d=Math.hypot(player.x-x,player.z-z);
    if(d<distance){index=i;distance=d;}
  }
  const recorded=profile.tour??0;
  coastStops.forEach(([x,z],i)=>{
    if((recorded&(1<<i))||(!player.secretArea&&Math.hypot(player.x-x,player.z-z)<=15)) visited.add(i);
  });
  if(index!==districtIndex){
    districtIndex=index;
    el('coast-district').textContent=coastStops[index][2]+' 주변';
  }
  const tourText='둘러본 명소 '+visited.size+' / '+coastStops.length;
  if(el('coast-route').textContent!==tourText) el('coast-route').textContent=tourText;
  const now=performance.now();
  if(!mapInk||now-lastMapUpdate<80) return;
  lastMapUpdate=now;
  mapInk.drawImage(mapSurface,0,0);
  if(trail.getAttribute('aria-pressed')==='true'){
    if(visited.has(Number(route.value))) route.value=String(scenicRoute.find(i=>!visited.has(i))??route.value);
    mapInk.save();
    mapInk.setLineDash([3,3]);
    mapInk.strokeStyle='#ffdb90';
    mapInk.lineWidth=1.5;
    mapInk.beginPath();
    for(const i of scenicRoute){const [x,z]=coastStops[i];mapInk.lineTo(mapX(x),mapZ(z));}
    mapInk.stroke();mapInk.restore();
  }
  coastStops.forEach(([x,z],i)=>{
    mapInk.fillStyle=visited.has(i)?'#91e3bc':i===Number(route.value)?'#ffe39b':'#efeeef';
    mapInk.beginPath();
    mapInk.arc(mapX(x),mapZ(z),i===Number(route.value)?5:3.5,0,Math.PI*2);
    mapInk.fill();
  });
  const card=route.value.startsWith('wind-')?windCards[Number(route.value.slice(5))]:null;
  if(card){
    mapInk.save();
    mapInk.translate(mapX(card.x),mapZ(card.z));
    mapInk.rotate(Math.PI*.25);
    mapInk.fillStyle='#e9cfff';
    mapInk.fillRect(-3.5,-3.5,7,7);
    mapInk.restore();
  }
  mapInk.save();
  mapInk.translate(mapX(player.x),mapZ(player.z));
  mapInk.rotate(-yaw);
  mapInk.fillStyle='#fff';
  mapInk.beginPath();
  mapInk.moveTo(0,-6);
  mapInk.lineTo(4,5);
  mapInk.lineTo(0,3);
  mapInk.lineTo(-4,5);
  mapInk.fill();
  mapInk.restore();
  const [x,z]=card?[card.x,card.z]:(coastStops[Number(route.value)]??coastStops[1]);
  const dx=x-player.x,dz=z-player.z;
  const distanceToStop=Math.round(Math.hypot(dx,dz));
  const bearings=['북','북동','동','남동','남','남서','서','북서'];
  const direction=bearings[(Math.round(Math.atan2(dx,-dz)*4/Math.PI)+8)%8];
  const directionText=card?
    (nearWindCard(player,card)?'소인함 도착 · [E]':distanceToStop<16&&card.y-player.y>2?'등대 전망대로 올라가세요':direction+' · '+distanceToStop+'m'):
    distanceToStop<15?'목적지 도착':direction+' · '+distanceToStop+'m';
  const distanceLabel=el('coast-distance');
  if(distanceLabel.textContent!==directionText) distanceLabel.textContent=directionText;
}
if(renderer) {
  build('hub');
  const observer=new ResizeObserver(resize);
  observer.observe(viewport);
  observer.observe(preview);
  const target=new T.Vector3(),look=new T.Vector3(),anchor=new T.Vector3(),forward=new T.Vector3();
  const bubblePoint=new T.Vector3();
  const ambient=scene.children.find(node=>node.isHemisphereLight);
  function positionBubbles(time){
    if(!bubbles.size) return;
    const width=viewport.clientWidth,height=viewport.clientHeight;
    for(const [sender,{label,expires}] of bubbles){
      const avatar=chars.get(sender);
      if(time>=expires||!avatar){label.remove();bubbles.delete(sender);continue;}
      bubblePoint.copy(avatar.root.position);
      bubblePoint.y+=2.52;
      const ownFirstPerson=sender===id&&firstPerson;
      if(ownFirstPerson||bubblePoint.distanceToSquared(camera.position)>3025){label.hidden=true;continue;}
      bubblePoint.project(camera);
      label.hidden=bubblePoint.z< -1||bubblePoint.z>1||Math.abs(bubblePoint.x)>1||Math.abs(bubblePoint.y)>1;
      if(!label.hidden) label.style.transform='translate('+((bubblePoint.x+1)*width/2)+'px,'+((1-bubblePoint.y)*height/2)+'px) translate(-50%,-100%)';
    }
  }
  let previousPrediction,previousView,cameraArm=4.9;
  let performanceTime=0,frameCount=0,slowFrames=0,fastWindows=0;
  renderer.setPixelRatio(resolutionCap());
  function tuneResolution(frameMs){
    if(frameMs<=0||document.hidden) return;
    frameMs=Math.min(frameMs,150);
    performanceTime+=frameMs;
    frameCount++;
    if(frameMs>23) slowFrames++;
    if(performanceTime<(mode==='fling'?420:1600)) return;
    const current=renderer.getPixelRatio(),maxRatio=resolutionCap();
    if(slowFrames/frameCount>.32){
      fastWindows=0;
      if(mode==='fling'&&flingQuality==='auto'&&!flingSimple){
        flingSimple=true;
        flingView?.setSimple(true);
      }
      const lower=Math.max(mode==='fling'?.48:.60,current-.13);
      if(lower<current) renderer.setPixelRatio(lower);
    }else if(performanceTime/frameCount<17.6){
      fastWindows++;
      if(fastWindows>=(mode==='fling'?12:4)&&current<maxRatio){
        renderer.setPixelRatio(Math.min(maxRatio,current+.1));
        fastWindows=0;
      }
    }else fastWindows=0;
    performanceTime=frameCount=slowFrames=0;
  }
  renderer.setAnimationLoop(time=>{
    const frameMs=Math.max(0,time-(lastFrame??time));
    const dt=Math.min(frameMs,100)/1000;
    lastFrame=time;
    if(document.hidden) return;
    if(!wardrobeScreen.hidden){
      if(previewAvatar) previewAvatar.root.rotation.y=previewYaw;
      renderer.render(displayScene,previewCamera);
      return;
    }
    if(world.hidden) return;
    const frameStart=performance.now();
    tuneResolution(frameMs);
    if(camera.fov!==targetFov){
      const fov=T.MathUtils.damp(camera.fov,targetFov,19,dt);
      camera.fov=Math.abs(fov-targetFov)<.05?targetFov:fov;
      camera.updateProjectionMatrix();
    }
    const movement=input();
    if(photo){
      photoCameraPosition.x+=movement.x*dt*11;
      photoCameraPosition.z+=movement.z*dt*11;
      const down=pressed.has('ShiftLeft')||pressed.has('ShiftRight');
      photoCameraPosition.y=Math.max(.22,photoCameraPosition.y+(Number(movement.jump)-Number(down))*dt*9);
    }
    if(!photo&&predicted&&!predicted.won&&socket.connected){
      const round=axis=>Math.round(axis*1000)/1000;
      const now=motionClock.now(time);
      const racingSoon=mode==='race'&&now<predicted.started;
      const x=racingSoon?0:round(movement.x),z=racingSoon?0:round(movement.z);
      const simulating=x||z||jumpQueued||!predicted.ground||predicted.input?.x||predicted.input?.z;
      elapsedFrame=simulating?elapsedFrame+Math.min(frameMs,100):0;
      while(elapsedFrame>=movementTick&&pending.length<maxPendingTicks){
        elapsedFrame-=movementTick;
        const sample=[++sequence,movementTick,x,z,jumpQueued?1:0];
        pending.push(sample);
        jumpQueued=false;
        if(applySample(predicted,sample,now)==='win') break;
      }
      // Do not replay accumulated real time as a burst after a stalled link.
      elapsedFrame%=movementTick;
      if(pending.length<maxPendingTicks&&!predicted.won){
        Object.assign(partialFrame,predicted);
        partialFrame.input={x,z,jump:false};
        step(partialFrame,elapsedFrame/1000,now);
      }else Object.assign(partialFrame,predicted);
    }else if(predicted){
      elapsedFrame=0;
      Object.assign(partialFrame,predicted);
    }
    if(predicted){
      visualOffset.multiplyScalar(Math.exp(-dt*(predicted.passenger?10:19)));
      localPosition.set(partialFrame.x,partialFrame.y,partialFrame.z).add(visualOffset);
    }
    const serverTime=motionClock.now(time);
    for(const [player,avatar] of chars){
      if(!avatar.target) continue;
      const pose=avatar.pose;
      if(player===id&&predicted){
        Object.assign(pose,partialFrame);
        pose.x=localPosition.x;
        pose.y=localPosition.y;
        pose.z=localPosition.z;
      }else if(avatar.remoteMotion){
        avatar.renderTime=avatar.remoteMotion.draw(serverTime,frameMs,pose);
        if(diagnostics.enabled()) diagnostics.peer(avatar.remoteMotion.metrics(serverTime));
      }else Object.assign(pose,avatar.target);
      const rotation=avatar.root.rotation;
      if(avatar.drawnRun!==pose.started) rotation.y=pose.heading;
      else{
        const delta=pose.heading-rotation.y;
        rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*20));
      }
      pose.heading=rotation.y;
    }
    for(const [player,avatar] of chars){
      if(!avatar.target) continue;
      const {root,shell,pose}=avatar;
      const driver=pose.passenger&&chars.get(pose.passenger)?.pose;
      if(driver?.ride===4){
        positionPassenger(pose,driver);
        if(player===id) localPosition.set(pose.x,pose.y,pose.z);
      }
      if(avatar.ride!==pose.ride){
        if(avatar.vehicle) dispose(avatar.vehicle);
        avatar.vehicle=pose.ride?vehicleModel(pose.ride):null;
        if(avatar.vehicle) root.add(avatar.vehicle);
        avatar.ride=pose.ride;
      }
      shell.visible=pose.ride!==4&&!pose.passenger;
      for(const part of shell.children) if(part.isSprite) part.visible=!photo;
      const local=player===id;
      const cameraClear=!local||!photo||Math.hypot(camera.position.x-pose.x,
        camera.position.y-pose.y-1,camera.position.z-pose.z)>1.6;
      root.visible=cameraClear&&(photo||!local||!firstPerson);
      if(mode==='fling'&&flingView?.ragdoll(player,avatar,dt,root.visible)) shell.visible=false;
      const sameRun=avatar.drawnRun===pose.started;
      const walked=sameRun?Math.hypot(pose.x-root.position.x,pose.z-root.position.z):0;
      root.position.set(pose.x,pose.y,pose.z);
      if(driver?.ride===4) root.rotation.y=pose.heading;
      avatar.drawnRun=pose.started;
      if(pose.pet&&!avatar.pet) avatar.pet=createPet(root);
      if(mode==='arena') updatePulseBeam(avatar,pose,serverTime);
      const carrying=mode==='egg'&&pose.eggCarry>=0;
      if(carrying&&avatar.eggSlot!==pose.eggCarry){
        if(avatar.egg) dispose(avatar.egg);
        avatar.egg=eggModel(root,pose.eggCarry,.58);
        avatar.egg.position.set(.13,.85,.56);
        avatar.eggSlot=pose.eggCarry;
      }
      if(avatar.egg) avatar.egg.visible=carrying&&(!local||!firstPerson);
      const speed=Math.min(42,walked/Math.max(dt,.001));
      if(avatar.pet) animatePet(avatar.pet,time,speed,!!pose.pet&&!pose.ride&&!pose.passenger&&mode!=='arena'&&(!local||!firstPerson));
      const effort=pose.ground&&!pose.passenger?Math.min(1,speed/5):0;
      avatar.strideStrength=T.MathUtils.damp(avatar.strideStrength,effort,19,dt);
      avatar.stride+=dt*(6+Math.min(14,speed)*1.35);
      const actionTime=local?serverTime:avatar.renderTime??serverTime;
      const partnerAvatar=pose.highFive&&chars.get(pose.highFive.target);
      const pairTime=Math.min(actionTime,partnerAvatar?.renderTime??serverTime);
      animateAvatar(avatar,pose,actionTime,dt,speed,partnerAvatar?.pose,pairTime);
      if(pose.ride===4){
        const turn=pose.heading-(avatar.carHeading??pose.heading);
        const angularSpeed=Math.atan2(Math.sin(turn),Math.cos(turn))/Math.max(.001,dt);
        avatar.carHeading=pose.heading;
        animateVehicle(avatar.vehicle,pose,speed,angularSpeed,dt,actionTime,coastDay);
      }else avatar.carHeading=undefined;
    }
    if(predicted){environmentAudio.update(predicted,time);drawExpansion?.(serverTime,predicted,conversation?.npc);}
    el('crosshair').classList.toggle('pulse-hit',mode==='arena'&&serverTime-(predicted?.arena?.hitAt??0)<210);
    expansion.draw();
    const mine=predicted||chars.get(id)?.root.position;
    if(mine){
      const display=predicted?localPosition:mine;
      const seatHeight=mine.seat!=null?.21:0;
      anchor.set(display.x,display.y+(firstPerson?(mode==='coast'?1.62:1.49):1.19)-seatHeight,display.z);
      forward.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
      target.copy(anchor);
      if(!firstPerson) {
        let distance=mine.ride===4||mine.passenger?7.6:mode==='house'?3.1:4.9;
        if(mode==='house'||mode==='mine'){
          // Clip the camera arm against the room's inner bounds.
          const roomBounds=mode==='mine'?[['x',-24,24],['y',.22,4.82],['z',-38.05,38.05]]:
            [['x',-12.2,12.2],['y',.22,5.1],['z',-10.13,10.2]];
          for(const [axis,lower,upper] of roomBounds){
            const component=forward[axis];
            if(component>.001) distance=Math.min(distance,(anchor[axis]-lower)/component);
            if(component<-.001) distance=Math.min(distance,(anchor[axis]-upper)/component);
          }
          distance=Math.max(.12,distance);
        }else if(mode==='explore'||mode==='coast'||mode==='race'||mode==='fling'){
          for(let probe=.45;probe<distance;probe+=.24){
            look.copy(anchor).addScaledVector(forward,-probe);
            const blocked=mode==='fling'?look.y<.22||flingWall(look.x,look.y-.72,look.z,.13):mode==='coast'||mode==='race'?
              look.y<coastHeight(look.x,look.z)+.2||coastSolid(look.x,look.y,look.z,.22):
              look.y<.18||outpostBuildings.some(([x,z,w,h,d])=>look.y<h+.2&&
                Math.abs(look.x-x)<w/2+.2&&Math.abs(look.z-z)<d/2+.2);
            if(blocked) distance=Math.max(.25,probe-.28);
          }
        }
        if(previousPrediction!==predicted||previousView!==firstPerson) cameraArm=distance;
        else cameraArm=mode!=='house'&&distance<cameraArm?distance:T.MathUtils.damp(cameraArm,distance,12,dt);
        target.addScaledVector(forward,-cameraArm);
        target.y=Math.max(target.y,display.y+.22);
      }
      const snap=firstPerson||previousPrediction!==predicted||previousView!==firstPerson;
      if(photo) camera.position.copy(photoCameraPosition);
      else if(snap||mode==='fling'||mode==='coast'&&atLighthouseDeck(mine)) camera.position.copy(target);
      else camera.position.lerp(target,1-Math.exp(-dt*22));
      if(mode==='mine'&&!photo){
        camera.position.x=T.MathUtils.clamp(camera.position.x,-24,24);
        camera.position.z=T.MathUtils.clamp(camera.position.z,-38.03,38.03);
        const roof=Math.sqrt(Math.max(.01,1-(camera.position.x/24.36)**2))*8.5-.65;
        camera.position.y=Math.min(camera.position.y,Math.max(1.67,roof));
      }
      if(mode==='house'&&!photo){
        camera.position.x=T.MathUtils.clamp(camera.position.x,-12.2,12.2);
        camera.position.y=T.MathUtils.clamp(camera.position.y,.22,5.1);
        camera.position.z=T.MathUtils.clamp(camera.position.z,-10.13,10.2);
      }
      previousPrediction=predicted;
      previousView=firstPerson;
      if(mode==='house'&&!photo&&!firstPerson) look.copy(anchor).addScaledVector(forward,2.35);
      else look.copy(camera.position).add(forward);
      if(conversation){
        const {target:npc,npc:index}=conversation;
        camera.position.set(display.x,display.y+(index===-1?1.10:1.49),display.z);
        look.set(npc.x,dialogueFloor(npc.x,npc.z)+(index===-1?.64:1.32),npc.z);
        const dx=look.x-camera.position.x,dz=look.z-camera.position.z;
        look.x-=dz*.28;
        look.z+=dx*.28;
      }
      camera.lookAt(look);
      const showingItem=firstPerson&&!conversation&&!photo&&!mine.ride&&!mine.passenger;
      const eating=mine.heldItem===3;
      heldCup.visible=showingItem&&mine.heldItem!=null&&mine.heldItem<3;
      heldFood.visible=showingItem&&eating;
      if(heldCup.visible||heldFood.visible){
        const duration=serverTime-(mine.itemUseAt||0);
        const lift=T.MathUtils.smoothstep(duration,0,430)*(1-T.MathUtils.smoothstep(duration,1290,1700));
        const model=eating?heldFood:heldCup;
        model.position.set(.245-lift*.11,-.265+lift*.145,-.49+lift*.115);
        model.rotation.x=lift*.49;
      }
      if(mode==='coast') updateDistrict(mine);
      if(mode==='fling') flingControls.draw(mine,time,dt);
      if(mode==='explore'){
        mapPlayer.style.left=(50+mine.x/144*100)+'%';
        mapPlayer.style.top=(50+mine.z/126*100)+'%';
        mapPlayer.style.rotate=(-yaw)+'rad';
        beaconMarkers.forEach((gem,i)=>{gem.rotation.y=time*.002;gem.position.y=1.55+Math.sin(time*.003+i)*.22;});
      }
    }
    for(const coin of coins) coin.rotation.z=time*.003;
    if(coastAnimation){
      const {day,sunset,sun}=coastAnimation(time/1000,Date.now(),lastFirework,predicted);
      coastDay=day;
      coastSocial?.(day,predicted);
      light.position.set(sun.x*100,Math.max(.16,sun.y)*100,sun.z*100);
      light.color.copy(sunDay).lerp(sunDusk,sunset).lerp(moon,(1-day)*.94);
      light.intensity=.25+day*(1.42+sunset*.59);
      ambient.intensity=1.10+day*.31;
      ambient.color.copy(skyNight).lerp(skyDay,day);
      ambient.groundColor.copy(coastNightGround).lerp(coastGround,day);
      const fog=scene.fog.color;
      fog.copy(dayFog).lerp(sunsetFog,sunset*.73);
      if(day<1) fog.multiplyScalar(.30+.70*day);
      extra.day(day);
    }
    renderer.render(scene,camera);
    if(savePhoto){
      savePhoto=false;
      const request=++photoRequest;
      const canvas=document.createElement('canvas');
      canvas.width=renderer.domElement.width;
      canvas.height=renderer.domElement.height;
      const context=canvas.getContext('2d');
      const complete=blob=>{
        if(!photo||request!==photoRequest) return;
        el('photo-save').disabled=false;
        if(!blob){
          el('photo-download').hidden=!photoUrl;
          el('photo-status').textContent='PNG를 만들지 못했어요. 다시 눌러 주세요.';
          return;
        }
        if(photoUrl) URL.revokeObjectURL(photoUrl);
        photoUrl=URL.createObjectURL(blob);
        const download=el('photo-download');
        download.href=photoUrl;
        download.download='Orbit-Arcade-'+Date.now()+'.png';
        download.hidden=false;
        el('photo-status').textContent='PNG 준비 완료';
      };
      try{
        if(!context) complete(null);
        else{
          context.drawImage(renderer.domElement,0,0);
          canvas.toBlob(complete,'image/png');
        }
      }catch{
        complete(null);
      }
    }
    if(!photo) positionBubbles(time);
    diagnostics.frame(frameMs,performance.now()-frameStart,pending.length*movementTick,pending.length>=maxPendingTicks);
  });
}

let username=null, accountAction='login', accountRevision=0, accountPending=false;
const accountDialog=el('account-dialog');
const accountForm=el('account-form');
const linkedGame=new URLSearchParams(location.search).get('game');
function displayAccount(){
  el('account-open').textContent=username||'계정';
  el('account-title').textContent=username?'계정 · '+username:accountAction==='signup'?'회원가입':'로그인';
  el('account-submit').textContent=accountAction==='signup'?'회원가입':'로그인';
  el('account-switch').textContent=accountAction==='signup'?'로그인으로':'회원가입';
  accountForm.elements.password.autocomplete=accountAction==='signup'?'new-password':'current-password';
  accountForm.hidden=!!username;
  el('account-switch').hidden=!!username;
  el('account-logout').hidden=!username;
}
function setAccount(next){
  if(next===username) return;
  if(username){
    socket.disconnect();
    clearControls();
    for(const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
    lastTravel=lastFriend=null;
    lastFriendRoster='';
    people=[];panelData=[];profile={};bag=[];heldItem=null;drawBag();
    el('name').value='';
    el('credits').textContent='◈ 0';
    el('wardrobe-screen').hidden=true;
    el('messages').replaceChildren();
    expansion.social({users:[],requests:[],sent:[],signed:false});
    build('hub');
    renderPanel();
  }
  username=next;
  el('welcome-gate').hidden=!!username;
  el('game-top').hidden=!username;
  el('game-shell').hidden=!username;
  displayAccount();
  if(username){
    socket.connect();
    if(Object.hasOwn(descriptions,linkedGame)) details(linkedGame);
  }
}
async function refreshAccount(){
  if(accountPending) return;
  const revision=++accountRevision;
  el('gate-status').textContent='로그인 상태를 확인하는 중…';
  el('gate-retry').hidden=true;
  try {
    const response=await apiFetch('/api/account/me');
    if(!response.ok) throw Error('계정 서버 연결 실패');
    const result=await response.json();
    if(revision!==accountRevision) return;
    setAccount(result.username??null);
    el('gate-status').textContent='';
  }catch{
    if(revision!==accountRevision) return;
    el('gate-status').textContent='계정 서버에 연결하지 못했어요.';
    el('gate-retry').hidden=false;
  }
}
function openAccount(action){
  clearControls();
  releasePointer();
  accountAction=action;
  el('account-status').textContent='';
  displayAccount();
  if(!accountDialog.open) accountDialog.showModal();
}
el('account-open').onclick=()=>openAccount('login');
el('gate-login').onclick=()=>openAccount('login');
el('gate-signup').onclick=()=>openAccount('signup');
el('gate-retry').onclick=refreshAccount;
el('account-close').onclick=()=>accountDialog.close();
accountDialog.addEventListener('close',()=>{accountForm.elements.password.value='';});
el('account-switch').onclick=()=>{
  accountAction=accountAction==='signup'?'login':'signup';
  el('account-status').textContent='';
  displayAccount();
};
async function submitAccount(action,button,data={}){
  if(accountPending) return;
  accountPending=true;
  accountRevision++;
  button.disabled=true;
  el('gate-status').textContent='';
  el('account-status').textContent='';
  try {
    const response=await apiFetch('/api/account/'+action,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
    });
    const result=await response.json();
    if(!response.ok) throw Error(result.error||'계정 요청을 처리하지 못했어요.');
    saveAccountSession(result.sessionToken);
    if(action==='signup') localStorage.removeItem('orbit-token');
    accountForm.reset();
    if(accountDialog.open) accountDialog.close();
    setAccount(result.username);
    el('gate-status').textContent='';
    el('gate-retry').hidden=true;
  } catch(error) {
    el('account-status').textContent=error.message||'서버에 연결하지 못했어요.';
  } finally {
    accountPending=false;
    button.disabled=false;
  }
}
accountForm.onsubmit=event=>{
  event.preventDefault();
  submitAccount(accountAction,el('account-submit'),{
    username:accountForm.elements.username.value,password:accountForm.elements.password.value,
    token:accountAction==='signup'?localStorage.getItem('orbit-token'):undefined
  });
};
el('account-logout').onclick=()=>submitAccount('logout',el('account-logout'));
socket.on('auth-required',()=>{
  setAccount(null);
  refreshAccount();
});
addEventListener('storage',event=>{if(isAccountSessionChange(event)) refreshAccount();});
refreshAccount();
