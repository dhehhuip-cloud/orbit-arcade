export const flingBounds={x:69,z:58};
export const flingSpawn=[0,0,20];
export const flingSafe=(x,z)=>Math.hypot(x,z-20)<7;
export const flingTuning={reach:17,minLength:2,maxLength:15,step:1/120,snapshotMs:90,holdMs:1500,maxSpeed:36,maxSpin:18};
export const flingBuildings=[
  {x:-29,z:1,w:18,d:17,h:5.3,style:'workshop',name:'리벳 작업장',paint:0x36646b,roof:0x183f4d},
  {x:27,z:0,w:16,d:16,h:4.7,style:'market',name:'파도 잡화점',paint:0xe1a16d,roof:0xa14748},
  {x:26,z:30,w:14,d:13,h:4.3,style:'house',name:'바람 관측소',paint:0xd9d3aa,roof:0x456e75},
  {x:-28,z:-27,w:21,d:17,h:5.8,style:'warehouse',name:'기중기 창고',paint:0x747e85,roof:0x4a4949},
  {x:40,z:-26,w:14,d:15,h:4.7,style:'lab',name:'제로룸',paint:0x7293aa,roof:0x314674},
  {x:-50,z:-3,w:15,d:12,h:4.6,style:'market',name:'수리 자재점',paint:0xc4a778,roof:0x43574d},
  {x:20,z:-39,w:15,d:11,h:4.5,style:'warehouse',name:'항만 계측소',paint:0x527781,roof:0x263b50}
];
export const flingDevices=[
  {key:'target',name:'충격 표적',x:3,z:-34,r:3,color:0xf9b344},
  {key:'spring',name:'바운스 링',x:-1,z:-14,r:3.4,color:0x56c8af},
  {key:'fan',name:'순풍 터널',x:-13,z:-26,r:4.4,color:0x73ddf7},
  {key:'low',name:'저중력 링',x:39,z:-18,r:5,color:0xb297f4},
  {key:'belt',name:'운반 벨트',x:-29,z:-14,r:4,color:0xf0a05b},
  {key:'float',name:'부력 수로',x:-47,z:26,r:8,color:0x57b4ef},
  {key:'magnet',name:'자력 집결장',x:49,z:11,r:5,color:0xe67d8b},
  {key:'airbrake',name:'감속 실험대',x:12,z:-20,r:3.8,color:0x82b79a},
  {key:'vortex',name:'회류 구역',x:-49,z:-22,r:5.7,color:0x91a3e1}
];
export const flingStatic=[
  [0,-.7,0,140,1.4,118],
  [0,1.1,-59,140,2.2,1.2],[0,1.1,59,140,2.2,1.2],[-70,1.1,0,1.2,2.2,118],[70,1.1,0,1.2,2.2,118],
  [3,2.05,-36.5,4.4,4.1,.65],[-17.4,1.55,-26.1,.64,3.1,4.5],
  [-57,1.1,27,5,2.2,6],[54,.9,33,7,1.8,6],[53,2,44,9,4,5]
];
for(const {x,z,w,d,h} of flingBuildings){
  const wall=.48, gate=3.8, side=(w-gate)/2;
  flingStatic.push([x,h/2,z-d/2,w,h,wall],[x-w/2,h/2,z,wall,h,d],
    [x+w/2,h/2,z,wall,h,d],[x-(w+gate)/4,h/2,z+d/2,side,h,wall],
    [x+(w+gate)/4,h/2,z+d/2,side,h,wall],[x,(h+3.25)/2,z+d/2,gate,h-3.25,wall],[x,h+.25,z,w+.65,.5,d+.7]);
}
for(let i=0;i<6;i++) flingStatic.push([50+i,.16*(i+1),34,1.1,.32*(i+1),3.2]);

// [id, name, dimensions, mass, friction, bounce, model, paint, surface]
export const flingTypes=[
  ['rubber','고무공',[.8,.8,.8],1,.48,.84,'ball',0xe96362,'rubber'],
  ['basket','농구공',[.72,.72,.72],1.3,.52,.73,'ball',0xea9152,'rubber'],
  ['beach','비치볼',[1.22,1.22,1.22],.4,.34,.63,'ball',0xf8d67a,'plastic'],
  ['crates','소나무 상자',[1.35,1.1,1.14],6,.60,.12,'crate',0xbd8953,'wood'],
  ['steel','공구 보관함',[1.48,.94,.94],16,.46,.18,'trunk',0x548b99,'metal'],
  ['pallet','조립 팔레트',[2.55,.3,2.1],4.6,.74,.11,'pallet',0xbf955f,'wood'],
  ['beam','철제 각관',[3.35,.28,.33],10,.39,.21,'beam',0x698390,'metal'],
  ['barrel','압력 드럼통',[1.25,1.37,1.25],10,.48,.24,'drum',0xba6248,'metal'],
  ['tire','재생 타이어',[1.34,.48,1.34],5,.86,.47,'tire',0x373a43,'rubber'],
  ['fridge','냉장고',[1.34,2,.98],22,.53,.08,'fridge',0xa9c5bf,'metal'],
  ['chair','식탁 의자',[.88,1.28,.86],3.2,.61,.11,'chair',0x986c53,'wood'],
  ['stool','작업용 스툴',[.79,.78,.79],2.5,.54,.10,'stool',0xbb605a,'metal'],
  ['table','캠핑 테이블',[1.72,.85,1.07],5,.55,.12,'table',0xdec083,'wood'],
  ['sofa','라운지 소파',[2.23,1.14,1.05],11,.78,.07,'sofa',0x628a91,'fabric'],
  ['pillow','쿠션',[.91,.31,.69],.8,.72,.13,'pillow',0xc98687,'fabric'],
  ['plant','고무나무 화분',[.81,1.28,.81],3.6,.65,.08,'plant',0xa26459,'wood'],
  ['cone','안전 콘',[.68,.94,.68],1.3,.67,.28,'cone',0xf88747,'plastic'],
  ['bollard','접이식 차단기',[1.71,.96,.51],4,.57,.16,'barrier',0xcd5549,'plastic'],
  ['float','구조 튜브',[1.63,.37,1.63],1.5,.55,.39,'tire',0xef7d68,'rubber'],
  ['cooler','보냉 상자',[1.19,.71,.72],3.8,.42,.23,'trunk',0x5da2bd,'plastic'],
  ['tool','렌치 케이스',[.93,.39,.57],2.6,.54,.12,'trunk',0xcbaa5d,'metal'],
  ['plank','목공 판재',[2.96,.17,.77],3.3,.63,.15,'pallet',0xb98c58,'wood'],
  ['balloon','기체 풍선',[.99,1.14,.99],.45,.29,.36,'balloon',0xe783ae,'plastic'],
  ['can','우유 통',[.59,.85,.59],2.1,.42,.18,'drum',0xd5d8cd,'metal'],
  ['shopping','쇼핑카트',[1.1,1.45,1.64],9.1,.19,.16,'cart',0x9faeb9,'metal'],
  ['scoot','창고 손수레',[.9,1.23,1.19],7.4,.23,.14,'cart',0xd9954a,'metal'],
  ['ice','실험용 얼음',[1.14,.82,.91],8,.025,.09,'crate',0x84c3db,'ice'],
  ['coil','완충 스프링',[.88,1,.88],4.6,.50,.63,'coil',0x929297,'metal'],
  ['cask','물 운반 탱크',[1.52,1.53,1.52],14,.53,.12,'drum',0x387f9b,'plastic'],
  ['radio','작업장 라디오',[.86,.56,.46],2.4,.62,.11,'radio',0x556973,'plastic'],
  ['trolley','플랫폼 카트',[1.54,1.05,.94],7,.22,.16,'cart',0x4d9e8a,'metal'],
  ['sign','이동식 안내판',[.98,1.4,.56],4,.5,.07,'sign',0xd1c183,'wood'],
  ['fan','휴대용 선풍기',[.76,1.31,.8],4.5,.5,.12,'fan',0x75a7af,'metal'],
  ['board','스케이트보드',[1.42,.24,.5],1.9,.15,.22,'board',0xe09a6a,'wood'],
  ['cushion','바닥 방석',[1.3,.29,1.27],1.8,.82,.07,'pillow',0x9e7998,'fabric'],
  ['brick','점토 벽돌',[.65,.3,.4],3.1,.67,.08,'brick',0xad654e,'wood'],
  ['ladder','접안 사다리',[.72,2.8,.22],6.2,.44,.12,'ladder',0xb8bdad,'metal'],
  ['bucket','작업 양동이',[.64,.71,.64],2.8,.36,.25,'bucket',0x6f98a1,'metal'],
  ['kettle','전기 주전자',[.62,.66,.54],2,.52,.14,'kettle',0xb6aa89,'metal'],
  ['bin','분리수거통',[.72,1.03,.72],4.5,.42,.22,'bin',0x518477,'plastic'],
  ['speaker','방수 스피커',[.69,.93,.56],4,.63,.16,'speaker',0x54607e,'plastic'],
  ['console','계측 콘솔',[1.32,1.27,.72],19,.50,.10,'console',0x6a817c,'metal'],
  ['buoy','부표',[.91,1.1,.91],2.6,.43,.35,'buoy',0xef865d,'plastic'],
  ['anchor','소형 닻',[1.05,1.2,.31],13,.59,.07,'anchor',0x59737a,'metal'],
  ['paddle','노',[.26,.18,2.63],1.8,.48,.17,'paddle',0xc7894d,'wood'],
  ['canister','압축 가스통',[.55,1.46,.55],12,.44,.19,'canister',0x83968b,'metal'],
  ['beacon','정비 신호등',[.48,1.42,.48],5.2,.51,.15,'beacon',0xdda563,'metal'],
  ['bobbin','로프 릴',[1.12,.81,1.12],7.8,.71,.18,'bobbin',0x987554,'wood']
].map(([id,name,size,mass,friction,bounce,model,color,surface])=>({id,name,size,mass,friction,bounce,model,color,surface}));
export const flingType=Object.fromEntries(flingTypes.map(type=>[type.id,type]));
export const flingPlacements=[
  ['rubber',-2,10],['basket',2,9],['crates',5,6],['cone',-5,6],['pallet',-4,1],['beam',4,0],
  ['barrel',-11,-8],['tire',-14,-7],['coil',3,-17],['ice',9,-25],['steel',-10,-23],
  ['plank',-26,6],['tool',-32,5],['fan',-33,-2],['radio',-29,-3],['stool',-24,0],['pallet',-31,11.6],['brick',-32,11],
  ['shopping',24,10.2],['can',23,2],['sign',33,5],['cooler',30,-4],
  ['fridge',29,27],['chair',24,31],['table',26,28],['sofa',22,27],['pillow',29,33],['plant',31,32],['cushion',26,34],
  ['cask',-32,-31],['scoot',-33,-23],['trolley',-26,-26],['bollard',-21,-15],['steel',-23,-30],
  ['balloon',40,-22],['ice',37,-26],['crates',41,-32],['beam',34,-15],
  ['beach',-42,25],['float',-44,26],['board',-46,19],['pallet',-43,16],['cone',-40,21],
  ['ladder',-53,-2],['bucket',-48,-3],['kettle',-48,-.8],['bin',-45,-5.6],
  ['speaker',-53,.8],['bobbin',-49,-16],
  ['console',17,-40],['buoy',24,-37],['anchor',23,-41],['paddle',17,-37],
  ['canister',24,-43],['beacon',20,-31.4],['pallet',47,8],['steel',51,9],['beach',14,-16]
].map(([id,x,z],index)=>({id:index,type:flingType[id],x,z}));
export function flingWall(x,y,z,r=.27){
  return flingStatic.some(([cx,cy,cz,w,h,d],i)=>i>0&&Math.abs(x-cx)<w/2+r&&Math.abs(z-cz)<d/2+r&&y<cy+h/2&&y+1.55>cy-h/2);
}
export function flingFloor(x,z,at){
  let height=0;
  for(const [cx,cy,cz,w,h,d] of flingStatic){
    if(cy+h/2<=at+.34&&at>cy-h/2&&Math.abs(x-cx)<w/2+.16&&Math.abs(z-cz)<d/2+.16) height=Math.max(height,cy+h/2);
  }
  return height;
}

export const flingAwards=[
  {key:'grab',name:'첫 그랩 라인',reward:5},
  {key:'throw',name:'첫 던지기',reward:5},
  {key:'heavy',name:'중량물 운반',reward:8},
  {key:'air',name:'공중 물체 잡기',reward:10},
  {key:'link',name:'첫 조인트 연결',reward:10},
  {key:'lookout',name:'남쪽 관측대 도착',reward:12}
];
