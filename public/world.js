export const games = {
  race:{title:'솔라 만 해안 레이스',color:0xffb155,spawn:[96,0,124]},
  house:{title:'오빗 하우스',color:0xe9ac83,spawn:[0,0,8]},
  metro:{title:'지하철 막차',color:0x6abfde,spawn:[0,0,127]},
  deep:{title:'심층 광산',color:0x9f8bff,spawn:[0,0,29]},
  mine:{title:'코인 노다지',color:0xffbd63,spawn:[0,0,30]},
  egg:{title:'달빛 알 구조대',color:0xb4a0ff,spawn:[0,0,18]},
  arena:{title:'펄스 아레나',color:0x52ebe9,spawn:[0,0,20]},
  coast: {title:'솔라 만',color:0x72c6e5,spawn:[95,0,112]},
  explore: {title:'오로라 전초기지', color:0x53d9bd, spawn:[0,0,47]},
  hub: {title:'오빗 광장', color:0x8298f0, spawn:[0,0,9]},
  jump: {title:'스카이 점프', color:0x9e82f3, spawn:[0,0,10]},
  coins: {title:'코인 러시', color:0xf6bf53, spawn:[0,0,7]},
  lava: {title:'용암 탈출', color:0xf17062, spawn:[0,0,8]}
};
export const clearModes=['race','metro','explore','jump','coins','lava','egg'];
export const portals = [
  {id:'jump',x:-8,z:-5}, {id:'coins',x:0,z:-8}, {id:'lava',x:8,z:-5}
];
export const maps = {
  explore: [[0,0,0,144,126,0x233d49]],
  mine:[[0,0,0,49,76,0x413849]],
  egg:[[0,0,0,45,55,0x2c3852]],
  arena:[[0,0,0,40,48,0x1d3545]],
  hub: [[0,0,0,27,26,0x394670]],
  jump: [[0,0,9,7,6,0x6652ad],[-2,.6,3,3.4,3.2,0x8463d7],[1.7,1.2,-1.5,3.5,3.5,0x9a77ec],[-1.9,1.8,-6,3.6,3.6,0xaa81fa],[1,2.4,-11,4.2,3.5,0xa18be6],[4,3,-16,2.8,2.7,0xb597f1],[0,3.55,-21.5,4.3,3.1,0xbd9cff]],
  coins: [[0,0,0,22,20,0x705348]],
  lava: [[0,0,8,7,5,0x853e50],[-3,.5,2,4,4,0xa64b55],[2,1,-2,4,4,0xb44e56],[-1,1.5,-7,4,4,0xc7645e],[2,2,-12,3.7,3.15,0xce7769],[-1.4,2.6,-17.3,3.25,2.8,0xd8816c],[2.4,3.15,-22.6,4.1,3.2,0xe68567]]
};
export const coastShore=z=>163+27*Math.cos(z*.013)+16*Math.sin(z*.026);
const cafeX=151,cafeZ=43;
export const cafe={x:cafeX,z:cafeZ,counter:[cafeX-2,cafeZ-3]};
export const harborWalk={south:105.4,north:-279};
export const harborWalkX=z=>{
  const shore=coastShore(z);
  return shore-Math.min(28,Math.max(13,shore-110));
};
export const lighthouse={x:110,z:-292,baseRadius:5.05,deckY:36.8,deckRadius:6.40,lanternRadius:2.29,roofY:42.4};
export const lighthouseSteps=[lighthouse.x-lighthouse.baseRadius-1.5,lighthouse.z];
export const lighthouseDeck=[lighthouse.x+3.82,lighthouse.z,lighthouse.deckY];
export const coastStops=[
  [95,112,'선착장 광장'], [214,112,'솔라 피어'], [60,-46,'마리나 지구'],
  [-111,48,'팜 애비뉴'],[-165,-114,'시내 전망대'],
  [-287,-237,'노을 공원'],[...lighthouseSteps,'등대 곶'],[126,272,'서프 비치'], [cafe.x,cafe.z,'해변 카페'],[harborWalkX(2),2,'해안 산책로'],
  [harborWalkX(-248),-248,'등대 바람길'],[-248,-204,'황혼 전망대']
];
export function coastHeight(x,z) {
  const hill=Math.max(0,Math.min(1,(-x-150)/210));
  return hill*hill*(9+10*Math.sin(z*.013)**2+16*Math.exp(-(((z+205)/115)**2)));
}
export const coastBuildings=[];
for(let column=0;column<9;column++) {
  for(let row=0;row<13;row++) {
    if((column*13+row*11)%9===0||row===6||row>=11) continue;
    const x=-180+column*31,z=-180+row*31;
    const downtown=Math.max(0,1-Math.hypot(x+70,z+65)/140);
    coastBuildings.push([x,z,13+(row*7+column*3)%8,7+(column*13+row*17)%14+downtown*45,14+(row*3+column*7)%7]);
  }
}
export const atLighthouseDeck=p=>p.mode==='coast'&&p.y>=lighthouse.deckY-.09&&
  near(p,lighthouse.x,lighthouse.z,lighthouse.deckRadius+.15);
export const lighthouseAction=p=>onCoastFoot(p)&&!p.sitting&&(atLighthouseDeck(p)||near(p,...lighthouseSteps,2.2));
export const coastPier=(x,z)=>x>=124&&x<=230&&Math.abs(z-112)<=6.8;
const buildingsByPlot=new Map(coastBuildings.map(building=>{
  const [x,z]=building;
  return [x+','+z,building];
}));
export const cafeWalls=[
  [-5.8,0,.24,9,3.4], [0,-4.5,11.6,.24,3.4],
  [-3.6,4.5,4.4,.24,3.4], [3.6,4.5,4.4,.24,3.4],
  [5.8,-3.06,.24,2.88,3.4], [5.8,3.06,.24,2.88,3.4],
  [-2,-2.4,4,.85,1.05]
];
export const cafeMenu=[
  {name:'솔라 레모네이드',price:12}, {name:'바다 소금 라테',price:18}, {name:'노을 아이스티',price:15}
];
const promenadeBench=z=>[harborWalkX(z)-4.95,z,Math.PI/2,'해안 산책로'];
export const coastBenches=[
  [cafe.x+10,cafe.z-3,Math.PI/2,'카페 테라스'],[cafe.x+10,cafe.z+3,Math.PI/2,'카페 테라스'],
  [174,115.9,Math.PI/2,'솔라 피어 쉼터'],
  promenadeBench(17),promenadeBench(-243),
  [-280,-229,.8,'노을 공원 전망'],[coastShore(271)-19,271,Math.PI/2,'서프 비치']
];
export const coastSeats=coastBenches.flatMap(([x,z,heading,label],bench)=>
  [-.58,.58].map((offset,side)=>{
    const sx=x+Math.cos(heading)*offset,sz=z-Math.sin(heading)*offset;
    return {id:bench*2+side,x:sx,z:sz,y:coastHeight(sx,sz),heading,label};
  })
);
export const onCoastFoot=p=>p.mode==='coast'&&p.ground&&!p.ride&&!p.passenger&&!p.secretArea;
export const atCafeCounter=p=>onCoastFoot(p)&&!p.sitting&&Math.abs(p.x-cafe.x)<5.5&&
  Math.abs(p.z-cafe.z)<4.2&&near(p,...cafe.counter,3.3);
export function coastSolid(x,y,z,radius=.34){
  for(const shop of townShops){
    const localX=x-shop.x,localZ=z-shop.z;
    if(Math.abs(localX)>3.91+radius||Math.abs(localZ)>2.96+radius) continue;
    if(y>=3.27-radius) continue;
    const wall=shopWalls.some(([dx,dz,w,d,h])=>y<h&&Math.abs(localX-dx)<w/2+radius&&Math.abs(localZ-dz)<d/2+radius);
    if(wall) return true;
    if(shop.host) return false;
  }
  const stand=townShops[2];
  if(Math.abs(x-stand.x)<4.15+radius&&Math.abs(z-stand.z)<3.24+radius&&Math.abs(y-3.37)<.10+radius) return true;
  const towerDistance=Math.hypot(x-lighthouse.x,z-lighthouse.z);
  if(y<lighthouse.deckY&&towerDistance<Math.max(2.32,lighthouse.baseRadius-y*.070)+radius) return true;
  if(y>=lighthouse.deckY&&y<lighthouse.roofY&&towerDistance<lighthouse.lanternRadius+radius) return true;
  if(y>=lighthouse.deckY-.1&&y<lighthouse.deckY+1.21&&
      Math.abs(towerDistance-lighthouse.deckRadius)<.13+radius) return true;
  if(coastBenches.some(([bx,bz,heading])=>{
    const dx=x-bx,dz=z-bz;
    if(Math.abs(dx)>2||Math.abs(dz)>2||y>=coastHeight(bx,bz)+1) return false;
    const c=Math.cos(heading),n=Math.sin(heading);
    return Math.abs(dx*c-dz*n)<1.20+radius&&Math.abs(dx*n+dz*c)<.31+radius;
  })) return true;
  if(Math.abs(x-82)<4+radius&&Math.abs(z-103)<4+radius&&y<6) return true;
  if(Math.abs(x-cafe.x)<7&&Math.abs(z-cafe.z)<6&&
      cafeWalls.some(([dx,dz,w,d,h])=>y<h&&Math.abs(x-cafe.x-dx)<w/2+radius&&Math.abs(z-cafe.z-dz)<d/2+radius)) return true;
  if(Math.abs(x-cafe.x)<6&&Math.abs(z-cafe.z)<5&&Math.abs(y-3.45)<.14+radius) return true;
  const bx=-180+Math.round((x+180)/31)*31;
  const bz=-180+Math.round((z+180)/31)*31;
  const building=buildingsByPlot.get(bx+','+bz);
  if(!building) return false;
  const [,,w,h,d]=building;
  return Math.abs(x-bx)<w/2+radius&&Math.abs(z-bz)<d/2+radius&&y<coastHeight(bx,bz)+h;
}
export const beacons=[
  [-44,38,'착륙장'],[41,39,'수정 숲'],[-42,-9,'송신 기지'],
  [42,-14,'폐허'],[0,-43,'관측소'],[0,5,'중앙 광장'],[-61,-42,'서쪽 설비'],[61,18,'빛의 능선']
];
export const outpostBuildings=[
  [-48,-24,13,8,12],[-24,-25,8,5,10],[-45,7,9,5,10],
  [-56,26,8,4,9],[43,-31,13,6,12],[56,-12,8,8,10],
  [26,-12,8,4,12],[-13,-48,8,5,9],[13,-48,8,5,9],
  [-17,30,6,4,9],[17,30,6,4,9]
];
export const tokens = Array.from({length:16},(_,i)=>[
  Math.cos(i*Math.PI/8)*(i%2?5:8), Math.sin(i*Math.PI/8)*(i%2?5:8)
]);
export const finishes = {jump:[0,3.55,-21.5],lava:[2.4,3.15,-22.6]};
const onPlatform = (p,[x,,z,w,d]) => Math.abs(p.x-x)<=w/2+.16 && Math.abs(p.z-z)<=d/2+.16;

export function spawn(p, mode=p.mode) {
  const [x,y,z]=games[mode].spawn;
  Object.assign(p,{mode,x,y,z,vy:0,ground:true,mask:0,won:false,ride:0,passenger:null,heading:Math.PI,secretArea:0,windRun:null,clues:0,raceIndex:0,finishMs:0,raceSplits:[],newRaceBest:false,castAt:0,sitting:false,seat:null,seatAt:0,firework:0,landedAt:0,reelAt:0,gesture:null,highFiveWant:null,signal:0,driveSpeed:0,brakeAt:0,eggCarry:-1,eggHatch:null,arena:null,heldItem:null,itemUse:null});
}

function stepOnGround(p,dt,floor,canJump=true){
  if(p.ground&&p.input.jump&&canJump){
    p.vy=8.8;
    p.ground=false;
  }
  if(!p.ground){
    p.y+=p.vy*dt-8*dt*dt;
    p.vy-=16*dt;
  }
  if(p.ground||(p.vy<=0&&p.y<=floor)){
    p.y=floor;
    p.ground=true;
    p.vy=0;
  }
}
export function step(p,dt,now) {
  const ground=p.ground;
  const driving=p.ride===4&&dt>0;
  const x=p.x,z=p.z;
  const result=stepMovement(p,dt,now);
  if(!ground&&p.ground) p.landedAt=now;
  if(driving){
    const speed=Math.min(36,Math.hypot(p.x-x,p.z-z)/dt);
    if((p.driveSpeed??0)>6&&speed<3) p.brakeAt=now;
    p.driveSpeed=speed;
  }
  return result;
}
function stepMovement(p,dt,now) {
  if(p.won||(p.mode==='race'&&now<p.started)||(p.mode==='arena'&&p.arena&&(p.arena.hp===0||p.arena.phase==='prepare'||p.arena.phase==='round-over'))) return null;
  if(p.passenger||p.sitting) return null;
  const pace=p.mode==='race'?(vehicles[p.ride-1]?.speed??13):
    p.mode==='coast'?(vehicles[p.ride-1]?.speed??13):p.mode==='metro'?11:p.mode==='explore'?10:p.mode==='arena'?8.4:7.4;
  const speed=p.mode==='egg'&&p.eggCarry>=0?pace*Math.min(.98,(eggKinds[p.eggCarry]?.weight??.8)+.045*((p.hatch_rig??1)-1)):pace;
  const length=Math.max(1,Math.hypot(p.input.x,p.input.z));
  const nextX=p.x+p.input.x*speed*dt/length;
  const nextZ=p.z+p.input.z*speed*dt/length;
  if(Math.hypot(p.input.x,p.input.z)>.03) p.heading=Math.atan2(p.input.x,p.input.z);
  if(p.secretArea){
    const [x,y,z]=secrets[p.secretArea-1].exit;
    p.x=Math.max(x-2.9,Math.min(x+2.9,nextX));
    p.z=Math.max(z-2.9,Math.min(z+2.9,nextZ));
    p.y=y;
    return null;
  }
  if(p.mode==='arena'||p.mode==='egg'||isMine(p.mode)){
    const w=isMine(p.mode)?23.8:p.mode==='egg'?21.9:19.5,d=isMine(p.mode)?37.2:p.mode==='egg'?26.8:23.2;
    const solids=p.mode==='deep'?deepMineWalls:p.mode==='arena'?arenaWalls:[];
    const x=Math.max(-w,Math.min(w,nextX)),z=Math.max(-d,Math.min(d,nextZ));
    if(!solids.some(rect=>entersProp(rect,p,x,p.z))) p.x=x;
    if(!solids.some(rect=>entersProp(rect,p,p.x,z))) p.z=z;
    stepOnGround(p,dt,0);
    return null;
  }
  if(p.mode==='metro'||p.mode==='house'){
    const w=p.mode==='metro'?70:12,d=p.mode==='metro'?138:10;
    const x=Math.max(-w,Math.min(w,nextX)),z=Math.max(-d,Math.min(d,nextZ));
    const solid=p.mode==='metro'?metroSolids:houseSolids;
    if(!solid.some(rect=>entersProp(rect,p,x,p.z))) p.x=x;
    if(!solid.some(rect=>entersProp(rect,p,p.x,z))) p.z=z;
    stepOnGround(p,dt,0);
    return null;
  }
  if(atLighthouseDeck(p)){
    const deck=(x,z)=>{
      const distance=Math.hypot(x-lighthouse.x,z-lighthouse.z);
      return distance>lighthouse.lanternRadius+.34&&distance<lighthouse.deckRadius-.36;
    };
    if(deck(nextX,p.z)) p.x=nextX;
    if(deck(p.x,nextZ)) p.z=nextZ;
    stepOnGround(p,dt,lighthouseDeck[2]);
    return null;
  }
  if(p.mode==='coast'||p.mode==='race') {
    const clear=(x,z)=>Math.abs(z)<378&&x>-395&&(x<coastShore(z)-4||coastPier(x,z))&&!coastSolid(x,p.y,z);
    if(clear(nextX,p.z)) p.x=nextX;
    if(clear(p.x,nextZ)) p.z=nextZ;
    stepOnGround(p,dt,coastHeight(p.x,p.z),!p.ride&&p.mode!=='race');
    if(p.mode==='race'&&now>=p.started){
      const gate=raceRoute[p.raceIndex];
      if(gate&&near(p,...gate,6)){
        p.raceIndex++;
        p.raceSplits??=[];
        p.raceSplits.push(Math.max(1,now-p.started));
        if(p.raceIndex===raceRoute.length){
          p.finishMs=p.raceSplits.at(-1);
          return 'win';
        }
      }
    }
    return null;
  }
  if(p.mode==='explore') {
    const clear=(x,z)=>Math.abs(x)<71.5&&Math.abs(z)<62.5&&
      !outpostBuildings.some(([bx,bz,w,h,d])=>p.y<h&&Math.abs(x-bx)<w/2+.33&&Math.abs(z-bz)<d/2+.33);
    if(clear(nextX,p.z)) p.x=nextX;
    if(clear(p.x,nextZ)) p.z=nextZ;
  } else {
    p.x=nextX;
    p.z=nextZ;
  }
  const platforms=maps[p.mode].filter(b=>onPlatform(p,b));
  if(p.ground && p.input.jump) {
    p.vy=8.8;
    p.ground=false;
  }
  if(!platforms.some(b=>Math.abs(b[1]-p.y)<.01)) p.ground=false;
  if(!p.ground) {
    p.vy-=16*dt;
    const next=p.y+p.vy*dt;
    const floor=platforms.filter(b=>b[1]<=p.y+.04 && b[1]>=next).sort((a,b)=>b[1]-a[1])[0];
    if(p.vy<=0 && floor) {
      p.y=floor[1];
      p.vy=0;
      p.ground=true;
    } else p.y=next;
  }
  if(p.y<(p.mode==='lava'?-1.8:-5) || (p.mode==='lava' && now-p.started>=lavaLimit)) return 'retry';
  if(p.mode==='coins' && p.y<1.5) {
    tokens.forEach(([x,z],i)=>{ if(Math.hypot(p.x-x,p.z-z)<.85) p.mask|=1<<i; });
    if(p.mask===(1<<tokens.length)-1) return 'win';
  }
  if(p.mode==='explore'&&p.y<2) {
    beacons.forEach(([x,z],i)=>{if(Math.hypot(p.x-x,p.z-z)<2.6) p.mask|=1<<i;});
    if(p.mask===(1<<beacons.length)-1) return 'win';
  }
  const goal=finishes[p.mode];
  if(goal && p.ground && Math.abs(p.y-goal[1])<.05 && Math.hypot(p.x-goal[0],p.z-goal[2])<1.4) return 'win';
  return null;
}

export const wardrobe=[
  {name:'오빗 바이올렛',cost:0,color:0xa793ff},
  {name:'민트 재킷',cost:45,color:0x68dfc0},
  {name:'선셋 재킷',cost:90,color:0xffbd70},
  {name:'네온 핑크',cost:135,color:0xff8dae},
  {name:'우주 헬멧',cost:185,color:0x69baff},
  {name:'골드 크라운',cost:280,color:0xffd057},
  ...[
    ['마리나 네이비',0x38658c],['해변 세이지',0x75a48e],['코랄 워크 재킷',0xdb816e,'zip'],['등대 아이보리',0xe1d8c0],
    ['부두의 먹빛',0x53616e],['씨글라스 그린',0x53bbc4],['꽃집 라일락',0xb79dc2],['앰버 레인코트',0xe4a95a,'coat'],
    ['잉크 블루',0x4a5b9d],['바다 소금',0xd2d8e2],['노을 펄',0xca877e],['모래빛 카디건',0xc7b092,'zip'],
    ['올리브 오버셔츠',0x8d9970],['포말 블루',0x82b8d2],['바위 회색',0x777b85],['새벽 자색',0x745c9f],
    ['솔라 스트라이프',0xffae53],['야시장 버건디',0x9b455c],['항해사 블랙',0x44535d],['분필 라벤더',0xc5addf],
    ['스톰 그레이',0x486875],['마리나 골드',0xb5a05f],['별무리 인디고',0x4a5493],['달빛 흰코트',0xe0e7eb,'coat']
  ].map(([name,color,fit],i)=>({name,color,cost:40+i*8,fit:fit??['crew','zip','coat','vest'][i%4]}))
];

export const vehicles=[
  {name:'시티 크루저',price:45,speed:17,color:0x68c6a8},
  {name:'트레일 바이크',price:85,speed:21,color:0xf5ae57},
  {name:'로드 스프린트',price:130,speed:26,color:0x9b8dff},
  {name:'솔라 GT',price:225,speed:36,color:0xef6657}
];
export const fishSpecies=[
  {name:'은빛 전갱이',reward:4,color:0xa2d8e3},
  {name:'산호 복어',reward:6,color:0xfbb76d},
  {name:'푸른 능성어',reward:9,color:0x84b9ff},
  {name:'황금 만새기',reward:16,color:0xf8d86a}
];
export const raceRoute=[[96,112],[96,6],[-6,6],[-6,-102],[96,-102],[96,-10],[96,112]];
export const metroClues=[
  [-41,82,'중앙 매표소'],[42,4,'환승 통로'],[-43,-68,'종점 안내판']
];
export const metroGates=[[-52,-129],[0,-129],[52,-129]];
export const metroLines=['청록선','자주선','황금선'];
export const metroTerminals=['별빛항','노을공원','오로라광장'];
export const metroCorrect=started=>Math.floor(started/1000)%3;
export const secrets=[
  {name:'등대 전망대',x:lighthouseSteps[0],z:lighthouseSteps[1],exit:[lighthouseDeck[0],lighthouseDeck[2],lighthouseDeck[1]],lighthouse:true},
  {name:'물빛 동굴',x:127,z:317,exit:[139,0,327]},
  {name:'옥상 정원',x:-131,z:-57,exit:[-118,coastBuildings.find(([x,z])=>x===-118&&z===-56)[3]+.1,-56]}
];
export const near=(p,x,z,radius)=>Math.hypot(p.x-x,p.z-z)<=radius;
export const fishingPier=p=>p.mode==='coast'&&p.x>=192&&p.x<230&&Math.abs(p.z-112)<6.5&&!p.ride&&!p.passenger&&!p.secretArea&&!p.sitting;
export const houseThemes=[0xd4b391,0x6fa3b1,0xaa83b9];
export const houseSofa=[-5,-3];
export const worldScope=(room,mode,instance)=>instance?'@'+instance+':'+mode:room+':'+mode;

// Use the same dimensions for visible landmarks and movement obstacles.
export const metroColumns=Array.from({length:23},(_,i)=>-132+i*12)
  .flatMap(z=>[-62,-26,26,62].map(x=>[x,z,.66,.66,8.6]));
export const metroTrains=[-53,0,53].flatMap(x=>[-80,-70,-60].map(z=>[x+5,z,3.12,9.5,2.6]));
const metroSolids=[
  ...metroColumns,...metroTrains,
  ...[-16,16].flatMap(x=>[112,30,-43].map(z=>[x,z,6,1.1,.46])),
  ...metroClues.map(([x,z])=>[x,z,1.55,.48,1.56])
];
const houseSolids=[
  [...houseSofa,4.5,1.7,.83],[houseSofa[0],houseSofa[1]-1,4.5,.31,1.52],
  [-3.7,.1,2.9,1.29,.60],[-8.5,-7,.65,.65,2.9],[8.5,-7,.65,.65,2.9],
  [9.6,-8.6,3,.62,4]
];
function entersProp([cx,cz,w,d,top],p,x,z){
  if(p.y>=top) return false;
  const inside=(a,b)=>Math.abs(a-cx)<w/2+.32&&Math.abs(b-cz)<d/2+.32;
  return inside(x,z)&&!inside(p.x,p.z);
}

// A fixed map seed keeps the randomly selected storefronts identical for every player.
const tenantPlots=coastBuildings
  .filter(([x,z,,h])=>x>=6&&z>=-87&&z<=68&&h<29)
  .map(plot=>{
    let hash=Math.imul(plot[0]+240,0x45d9f3b)^Math.imul(plot[1]+380,0x27d4eb2d)^0x6a17;
    hash=Math.imul(hash^(hash>>>16),0x85ebca6b);
    return {plot,rank:(hash^(hash>>>13))>>>0};
  })
  .sort((a,b)=>a.rank-b.rank)
  .slice(0,2);
const tenant=(index)=>{
  const {plot}=tenantPlots[index];
  return {host:plot,x:plot[0],z:plot[1]+plot[4]/2-2.85};
};
export const townShops=[
  {name:'하버 베이커리',...tenant(0),color:0xd4ac96,item:'꿀버터 스콘',price:20},
  {name:'파도 꽃방',...tenant(1),color:0xa9b9a1,item:'노을 꽃다발',price:32},
  {name:'수평선 낚시용품점',x:152,z:70,color:0x91aece,item:'유리 찌 기념품',price:25}
];
export const coastShopHosts=new Map(townShops.filter(shop=>shop.host).map(shop=>[shop.host,shop]));
export const townNPCs=[
  {name:'안내원 하루',x:101,z:104,color:0xffb068,line:'바다가 잘 보이는 곳을 찾나요? 선착장에서 걷기부터 해봐요.'},
  {name:'제빵사 리나',x:townShops[0].x,z:townShops[0].z-1.75,shop:0,color:0xe4868c,line:'오늘은 바닷바람이 좋아요. 산책 전에 따뜻한 빵 한 조각 어때요?'},
  {name:'꽃집 주인 이안',x:townShops[1].x,z:townShops[1].z-1.75,shop:1,color:0x82c296,line:'노을에 비친 꽃잎은 낮이랑 색이 또 달라요.'},
  {name:'부두지기 윤',x:170,z:113,color:0x619ec8,line:'부두 끝에서는 낚싯바늘을 던질 수 있어요.'},
  {name:'등대지기 미라',x:100,z:-284,color:0x9c92ff,line:'등대에서 보는 밤바다는 하루의 끝을 쉬어 가기에 좋아요.'},
  {name:'카페 직원 새봄',x:cafe.x-2,z:cafe.z-3.55,color:0xf2bd83,line:'어서 오세요. 어떤 음료로 드릴까요?',shop:'cafe'},
  {name:'낚시용품점 주인 파람',x:townShops[2].x,z:townShops[2].z-1.75,shop:2,color:0x5587a0,line:'처음 낚시하러 왔나요? 부두 끝에서 낚싯대를 던져 봐요.'},
  {name:'광부 솔',x:83,z:130,color:0xe7ae52,line:'광산 안쪽에서 금빛으로 빛나는 광석을 찾아보세요.'}
];
export const shopWalls=[
  [-3.8,0,.22,5.7,3.4],[3.8,0,.22,5.7,3.4],[0,-2.85,7.6,.22,3.4],
  [-2.48,2.85,2.64,.22,3.4],[2.48,2.85,2.64,.22,3.4],[0,-1,4.3,.63,1.1]
];
export const atShopCounter=(p,shop)=>onCoastFoot(p)&&!p.sitting&&Math.abs(p.x-shop.x)<2.7&&
  p.z>shop.z-.65&&p.z<shop.z+2.55;
export const canTalkTo=(p,npc)=>near(p,npc.x,npc.z,3.65)&&
  (npc.shop==='cafe'?atCafeCounter(p):Number.isInteger(npc.shop)?atShopCounter(p,townShops[npc.shop]):p.y<5);
export const inventoryItems=[
  ...cafeMenu.map(drink=>({...drink,use:'drink'})),
  ...townShops.map((shop,index)=>({name:shop.item,price:shop.price,use:index===0?'eat':null}))
];
export const itemUseDuration=1700;
export const coastHouseDoor=[82,108];
export const mineDoor=[83,135];
export const houseExit=[0,9];
export const mineExit=[0,33];
export const mineLift=[0,-30];
export const deepLift=[0,34];
export const deepMineWalls=[[-12,-23,21,1.8,4.1],[-7,-28,3,8,3.9]];
export const isMine=mode=>mode==='mine'||mode==='deep';
export const teleportCost=750;
export const petCost=160;
export const teleportPads=[[94,115],[207,112],[64,-42],[-111,43],[-165,-105],[-285,-235],[lighthouseSteps[0],lighthouseSteps[1]+2.8],[129,266],[cafe.x,cafe.z+6],[harborWalkX(2),2],[90,-246],[-248,-204]];
export const mineOres=[
  [-6,25],[6,22],[-11,13],[12,10],[-17,5],[18,-2],[-9,-7],[9,-13],
  [-17,-17],[17,-23],[-8,-28],[6,-31],[0,-35],[-15,23],[15,20],[15,-33],
  [-20,16],[-21,0],[-21,-10],[-22,-22],[-19,-32],[-12,30],[15,30],[21,11],
  [21,-11],[13,-1],[-6,3],[7,16]
];
export const deepOres=[
  [-6,25],[6,22],[-12,15],[12,13],[-19,6],[18,3],[-10,-4],[10,-7],
  [-18,-15],[17,-16],[4,-20],[12,-28],[17,-33],[1,-34],[-17,-33],
  [-15,30],[-21,23],[-21,16],[-20,-4],[-20,-19],[-12,-14],[-7,-9],[-6,4],
  [14,28],[20,27],[21,17],[17,8],[21,-5],[21,-23],[11,-20]
];
export const deepHiddenSlot=14;
export const mineSites=mode=>mode==='deep'?deepOres:mineOres;
export const eggNest=[0,18];
export const eggHatchlings=['모래병아리','달빛오리','바람제비','산호갈매기','유리개구리','주홍쥐','태양공작','오로라 수달'];
export const eggSites=[[-12,9],[12,5],[-8,-3],[11,-4],[-17,-11],[16,-15],[-10,-21],[9,-24]];
export const eggWatchers=[[-9,4,7,6],[10,-6,7,8],[0,-16,15,5],[-9,-22,8,3],[11,-22,8,3]];
export const eggWatcherPosition=(watcher,seconds)=>{
  const [x,z,width,depth]=eggWatchers[watcher];
  return [x+Math.sin(seconds*.65+watcher*2)*width,z+Math.cos(seconds*.57+watcher)*depth];
};
export const arenaWalls=[[-8,-2,3,12,3.7],[8,2,3,12,3.7],[0,0,4,4,2.6],[-15,10,4,5,3],[15,-10,4,5,3]];
export const arenaSpawn=(team,seat=0)=>[(seat-2)*4,0,team===0?20:-20];
export const arenaSize=value=>Number.isInteger(value)&&value>=1&&value<=5?value:1;
export const arenaRosterKey=(room,p)=>worldScope(room,'arena',p.instance);
export function arenaBots(size,time,started){
  const elapsed=(time-started)/1000;
  return Array.from({length:2*size-1},(_,i)=>{
    const team=Number(i>=size-1),slot=team?i-(size-1):i;
    return {id:i,team,x:(slot-(size-1)/2)*6+Math.sin(elapsed*.8+i)*2.3,
      z:(team?-13:13)+Math.sin(elapsed*.67+i*.45)*2.4,y:0};
  });
}
export function arenaRay(x,y,z,yaw,pitch,target,maxRange=52){
  const cx=-Math.sin(yaw)*Math.cos(pitch),cy=Math.sin(pitch),cz=-Math.cos(yaw)*Math.cos(pitch);
  const ax=target.x-x,ay=target.y+.87-y,az=target.z-z;
  const distance=ax*cx+ay*cy+az*cz;
  const radius=target.radius??.62;
  if(distance<0||distance>maxRange||ax*ax+ay*ay+az*az-distance*distance>radius*radius) return Infinity;
  for(const [wx,wz,width,depth,height] of arenaWalls){
    let entry=0,exit=distance;
    for(const [origin,dir,min,max] of [[x,cx,wx-width/2,wx+width/2],[y,cy,0,height],[z,cz,wz-depth/2,wz+depth/2]]){
      if(Math.abs(dir)<.00001){
        if(origin<min||origin>max){entry=Infinity;break;}
      }else{
        const first=(min-origin)/dir,last=(max-origin)/dir;
        entry=Math.max(entry,Math.min(first,last));
        exit=Math.min(exit,Math.max(first,last));
      }
    }
    if(entry<=exit) return Infinity;
  }
  return distance;
}

export const metroLimit=180000;
export const lavaLimit=29000;
export const coastCrab={name:'해변 꽃게 모래',x:129,z:145,color:0xe56766,
  lines:[
    '안녕, 나는 해변 꽃게 모래야. 조개가 반짝이는 길을 찾아봐!',
    '해변 산책로를 따라가면 바다가 잘 보이는 자리가 있어.',
    '꽃게는 옆으로 걷지만, 친구랑 놀러 갈 때는 나도 빨라!',
    '노을이 지면 바닷물이 복숭아색으로 바뀌어. 그때 사진을 찍어봐.'
  ]};
export const crabQuestLines=[
  '등대지기 미라에게 밤바다의 소식을 물어봐 줄래?',
  '미라가 알려 준 소식을 들려줘! 우리 해변 이야기의 마지막이야.',
  '고마워! 등댓불 소식 전하기 완료. 육십 코인이야.'
];
export const scenicRoute=[0,9,8,1,7,10,6,11,5];
export const oreTiers=[
  {name:'소',weight:440,hp:12,reward:12,level:1,color:0xa8d9eb,scale:.62},
  {name:'중',weight:270,hp:30,reward:27,level:1,color:0x8befcb,scale:.83},
  {name:'대',weight:145,hp:66,reward:68,level:2,color:0x6dbeff,scale:1.06},
  {name:'거대',weight:80,hp:126,reward:148,level:3,color:0xb5a0ff,scale:1.35},
  {name:'초거대',weight:43,hp:240,reward:300,level:4,color:0xff9ac9,scale:1.74},
  {name:'신성',weight:18,hp:430,reward:610,level:5,color:0xffd479,scale:2.05},
  {name:'시크릿',weight:4,hp:780,reward:1450,level:7,color:0xf1ffff,scale:2.44}
];
export const pickaxes=[
  {name:'기본 곡괭이',damage:12,cost:0}, {name:'청동 곡괭이',damage:21,cost:80},
  {name:'철 곡괭이',damage:37,cost:160}, {name:'강철 곡괭이',damage:61,cost:350},
  {name:'별빛 곡괭이',damage:97,cost:700}, {name:'용광 곡괭이',damage:147,cost:1250},
  {name:'심연 곡괭이',damage:236,cost:2100}, {name:'오로라 곡괭이',damage:350,cost:3800}
];
export const deepTiers=[
  {name:'블루 셰일',weight:220,hp:650,reward:610,level:1,color:0x4daac8,scale:1.31},
  {name:'심층 자수정',weight:195,hp:1220,reward:1120,level:1,color:0xae64ee,scale:1.5},
  {name:'흑요 결정',weight:165,hp:2400,reward:2150,level:2,color:0x8985de,scale:1.73},
  {name:'잔광 오팔',weight:125,hp:3900,reward:3600,level:3,color:0x70e9bb,scale:1.91},
  {name:'심핵 베릴',weight:80,hp:6200,reward:5800,level:4,color:0xf69162,scale:2.07},
  {name:'중력 프리즘',weight:45,hp:9600,reward:9400,level:5,color:0xedb8ff,scale:2.28},
  {name:'공허의 왕관',weight:14,hp:15000,reward:15500,level:6,color:0xf1ca77,scale:2.52},
  {name:'무명의 심장',hp:100000,reward:250000,level:7,color:0xff7de3,scale:3.08,hidden:true},
  {name:'성운',weight:82,hp:1780,reward:1610,level:1,color:0x9f81ed,scale:1.92},
  {name:'월식',weight:48,hp:5100,reward:4900,level:3,color:0x7e99d2,scale:2.27},
  {name:'오로라 코어',weight:26,hp:12000,reward:12100,level:5,color:0x4fe0c6,scale:2.48}
];
export const deepPickaxes=[
  {name:'심층 곡괭이',damage:280,cost:0,color:0x67d6ed},
  {name:'흑요 곡괭이',damage:355,cost:3000,color:0xa08de5},
  {name:'잔광 곡괭이',damage:440,cost:6500,color:0x78e1be},
  {name:'심핵 곡괭이',damage:540,cost:11500,color:0xf99266},
  {name:'중력 곡괭이',damage:660,cost:19000,color:0xd6a2fd},
  {name:'공허 곡괭이',damage:810,cost:32000,color:0x89a0fb},
  {name:'특이점 곡괭이',damage:1000,cost:48000,color:0xff8ae2}
];
export const attunePickCost=3000;
export const attunedPickName='알 수 없는 심연의 시크릿 곡괭이';
export const mineBench=[8,30];
export function mineTool(profile,id=profile.mine_tool){
  if(!Number.isInteger(id)||!id) return null;
  if(id<0) return -id<=profile.mine_deep?deepPickaxes[-id-1]??null:null;
  if(id>profile.pickaxe) return null;
  const tool=pickaxes[id-1];
  return id===7&&profile.mine_attuned&&!profile.mine_deep?{...tool,name:attunedPickName,color:0x9873f8}:tool??null;
}
export const mineTiers=mode=>mode==='deep'?deepTiers:oreTiers;
export function rollOreTier(roll,mode='mine'){
  const tiers=mineTiers(mode);
  let bucket=Math.floor(roll*1000);
  for(const [i,tier] of tiers.entries()){
    if(tier.hidden) continue;
    bucket-=tier.weight;
    if(bucket<0) return i;
  }
  return tiers.length-1;
}
export const eggKinds=[
  {shell:0xffdb9a,mark:0xe39557,scale:.70,weight:.93,hatch:1600,coin:9,tier:'일반'},
  {shell:0xc4baef,mark:0x725bbd,scale:.86,weight:.87,hatch:1900,coin:12,tier:'일반'},
  {shell:0xaee7c9,mark:0x49aa99,scale:1,weight:.80,hatch:2400,coin:16,tier:'희귀'},
  {shell:0xf7a8b0,mark:0xb74b82,scale:1.12,weight:.76,hatch:2800,coin:20,tier:'희귀'},
  {shell:0xa9d9ff,mark:0x6057b6,scale:1.16,weight:.75,hatch:3100,coin:25,tier:'특별'},
  {shell:0xffd19d,mark:0xd2673d,scale:1.37,weight:.67,hatch:3500,coin:34,tier:'특별'},
  {shell:0xfff2b0,mark:0xe0a63b,scale:1.53,weight:.63,hatch:4200,coin:45,tier:'전설'},
  {shell:0xb6ffff,mark:0x637bc8,scale:1.7,weight:.59,hatch:5000,coin:60,tier:'비밀'}
];
export const eggGoal=(1<<eggKinds.length)-1;
export const eggRigCost=[0,110,260,540];
export const pulseTools=[
  {name:'프리즘 펄스',damage:29,ammo:10,cooldown:290,range:48,color:0x79f6e0},
  {name:'코랄 볼트',damage:42,ammo:5,cooldown:480,range:31,color:0xffb47b},
  {name:'스파크 패들',damage:43,ammo:0,cooldown:650,range:2.8,color:0xb39cf9},
  {name:'보호막',damage:0,ammo:0,cooldown:850,range:0,color:0x71b8ff}
];
export const pulseRoundTime=47000;

// Each four-stamp route keeps a permanent album and a separate replayable walking record.
export const windRoutes=[
  {name:'부두의 하루',color:0x377c9a,limits:[14,22,35],cards:[
    [123,112,'첫 배의 인사','닻을 올리는 소리에 맞춰, 아직 졸린 선착장이 하나둘 깨어난다.'],
    [152,112,'물 묻은 밧줄','매듭 사이에 남은 소금이 햇빛에 반짝인다. 배는 자리를 비워도 바다 냄새는 그대로다.'],
    [182,111,'마지막 판자','발걸음 뒤로 나뭇결이 길게 이어진다. 오늘의 바다는 부두 밑에서 조용히 호흡한다.'],
    [218,112,'수평선의 눈금','낚싯줄이 바람에 기울 때마다, 수평선도 조금씩 가까워지는 듯하다.']
  ]},
  {name:'노을 한 잔',color:0xb77b4f,limits:[23,36,60],cards:[
    [harborWalkX(99)-1.9,99,'바람의 첫 모퉁이','부두의 나무 냄새가 돌바닥의 서늘한 냄새로 바뀌는 곳. 여기서부터 천천히 걷는다.'],
    [154,76,'낚시 가게의 유리 찌','찌 안쪽의 공기 방울이 저녁 빛을 잡아 둔다. 찌 하나에 작은 바다가 들었다.'],
    [cafe.x,cafe.z+7,'카페의 빈 잔','아직 따뜻한 잔은 창턱에 놓여 있다. 오늘 마지막으로 나간 손님은 달을 보고 갔다.'],
    [harborWalkX(5)-1.9,5,'돌길에 남은 햇살','지붕 아래는 벌써 어두워도, 돌길은 낮의 온기를 조금 더 오래 간직한다.']
  ]},
  {name:'골목에서 만난 도시',color:0x7f6ab1,limits:[31,48,75],cards:[
    [91,84,'첫 번째 횡단보도','흰 선을 건너면 바다 냄새와 빵 냄새가 번갈아 인사한다.'],
    [townShops[0].x,townShops[0].z+5.8,'제과점의 새벽','오래된 상가 지붕 위로 구운 버터 냄새가 오른다. 도시의 아침은 여기서 먼저 시작된다.'],
    [22,-25,'갈라지는 골목','같은 바다를 향하는 길인데도, 모퉁이마다 서로 다른 색의 하늘이 걸려 있다.'],
    [townShops[1].x,townShops[1].z+5.8,'꽃집의 초록 리본','꽃집 주인은 오후의 바람을 리본 길이로 잰다. 오늘은 하필 조금 긴 날이다.']
  ]},
  {name:'등댓불을 따라',color:0xc39a46,limits:[32,47,75],cards:[
    [harborWalkX(-56)-1.8,-56,'첫 번째 등화','가로등의 따뜻한 원을 건너면 달이 조금 더 밝아진 것 같다.'],
    [harborWalkX(-135)-1.8,-135,'곶으로 가는 길','한쪽에서는 파도가, 다른 쪽에서는 나뭇잎이 같은 박자로 흔들린다.'],
    [harborWalkX(-219)-1.8,-219,'바람의 예고','돌길이 서서히 굽는다. 빛은 아직 안 보여도, 바람은 이미 등대 쪽에서 불어온다.'],
    [lighthouse.x+.8,lighthouse.z+4.8,'등대의 답장','오래 기다린 편지처럼, 등댓불은 같은 자리를 한 바퀴 돌아 다시 너에게 닿는다.',lighthouse.deckY]
  ]},
  {name:'모래와 조개의 노래',color:0x439879,limits:[24,36,58],cards:[
    [coastShore(151)-16,151,'밀물 뒤의 그림','파도가 오늘의 마지막 선을 긋고 물러났다. 모래 위에 남은 그림은 내일 다시 바뀐다.'],
    [coastShore(190)-15,190,'작은 소라의 방','귓가에 대면 바다가 울린다. 사실 바다는 멀리 갈 필요가 없었는지도 모른다.'],
    [coastShore(244)-16,244,'서프 비치의 노을','아무도 모르는 낮은 파도 하나가 발목에 닿고 사라졌다. 그걸로 충분한 저녁이다.'],
    [coastShore(304)-17,304,'모래 위의 별','바닷물이 마른 곳에서 별처럼 작은 조각들이 반짝인다. 별이 이렇게 낮게 내려오는 건 처음이다.']
  ]},
  {name:'숲이 건넨 편지',color:0x647e50,limits:[41,56,83],cards:[
    [-112,46,'팜 애비뉴의 그늘','길 위로 뻗은 초록 그림자가 잠깐 쉬었다 가라고 손짓한다.'],
    [-165,-113,'도시 너머의 숲','먼 건물들은 여기서 보면 나뭇잎 사이의 빛 조각이 된다.'],
    [-226,-169,'낮은 능선','언덕을 오를수록 사람들의 목소리가 작아지고 바람의 목소리가 커진다.'],
    [-286,-237,'노을 공원의 마지막 편지','모든 엽서의 끝에는 같은 말이 있었다. 다음에 또 보자, 솔라 만에서.']
  ]}
];
export const windCards=windRoutes.flatMap((route,course)=>route.cards.map(([x,z,title,line,y],stop)=>
  ({x,z,y:y??coastHeight(x,z),title,line,course,stop,id:course*4+stop,color:route.color})));
export const windMask=(course)=>15<<(course*4);
export const windCount=value=>(value??0).toString(2).replaceAll('0','').length;
export const nearWindCard=(p,card)=>!!card&&Math.abs(p.y-card.y)<1.6&&near(p,card.x,card.z,3.4);
export const windTrialReward=[25,20,15];
export const windMedalTier=(course,ms)=>!ms?0:windRoutes[course].limits.filter(seconds=>ms<=seconds*1000).length;
export const windBadges=[
  ['첫 소인','엽서 1장 완성',15,p=>windCount(p.postcards)>=1],
  ['길 위의 우체부','엽서 4장 완성',20,p=>windCount(p.postcards)>=4],
  ['해안에 남긴 흔적','엽서 8장 완성',25,p=>windCount(p.postcards)>=8],
  ['손때 묻은 엽서첩','엽서 12장 완성',35,p=>windCount(p.postcards)>=12],
  ['우체국의 단골','엽서 18장 완성',50,p=>windCount(p.postcards)>=18],
  ['솔라 만의 기록자','엽서 24장 완성',90,p=>windCount(p.postcards)>=24],
  ['첫 도장 여행','관광 명소 3곳 방문',15,p=>windCount(p.tour)>=3],
  ['해안 지도 제작자','관광 명소 8곳 방문',30,p=>windCount(p.tour)>=8],
  ['등대 방문객','등대 전망대 발견',20,p=>!!(p.discoveries&1)],
  ['은밀한 해안','비밀 장소 3곳 발견',45,p=>windCount(p.discoveries)>=3],
  ['손맛을 배운 날','어종 2개 발견',20,p=>windCount(p.fish)>=2],
  ['바다 도감 수집가','어종 5개 발견',40,p=>windCount(p.fish)>=5],
  ['한 잔의 여유','카페 음료 1종 주문',15,p=>windCount(p.drinks&7)>=1],
  ['카페의 세 가지 맛','카페 음료 3종 주문',30,p=>(p.drinks&7)===7],
  ['마리나 라이더','탈것 2종 보유',25,p=>windCount(p.vehicles)>=2],
  ['솔라 만의 차고','탈것 4종 보유',55,p=>windCount(p.vehicles)>=4],
  ['항구의 멋쟁이','의상 6종 보유',30,p=>windCount(p.owned)>=6],
  ['옥상 패션쇼','의상 12종 보유',60,p=>windCount(p.owned)>=12],
  ['결승점의 기억','해안 레이스 완주',25,p=>p.race_best>0],
  ['세 게임의 승자','서로 다른 게임 3종 클리어',35,p=>windCount(p.clears)>=3],
  ['아케이드 마스터','서로 다른 게임 6종 클리어',65,p=>windCount(p.clears)>=6],
  ['깊은 곳의 곡괭이','곡괭이 3단계',40,p=>p.pickaxe>=3],
  ['보육소 친구','알 4종 수집',45,p=>windCount(p.egg_collection)>=4],
  ['달빛 수집가','알 8종 수집',80,p=>windCount(p.egg_collection)>=8]
];
