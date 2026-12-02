import * as T from './three.js';
import {coastHeight,raceRoute,houseThemes,houseSofa,metroClues,metroGates,metroLines,metroColumns,metroTrains,secrets,vehicles} from './world.js';

function block(root,x,y,z,w,h,d,color,glow=false){
  const material=glow?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.78});
  const item=new T.Mesh(new T.BoxGeometry(w,h,d),material);
  item.position.set(x,y,z);
  root.add(item);
  return item;
}
function round(root,x,y,z,radius,depth,color,axis='y'){
  const wheel=new T.Mesh(new T.CylinderGeometry(radius,radius,depth,16),new T.MeshStandardMaterial({color}));
  wheel.position.set(x,y,z);
  if(axis==='x') wheel.rotation.z=Math.PI/2;
  root.add(wheel);
  return wheel;
}
function beam(root,start,end,width,color){
  const a=new T.Vector3(...start),b=new T.Vector3(...end);
  const item=block(root,0,0,0,width,a.distanceTo(b),width,color);
  item.position.copy(a).lerp(b,.5);
  item.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize());
}
export function vehicleModel(index){
  const root=new T.Group();
  const color=vehicles[index-1].color;
  if(index===4){
    const chassis=new T.Group();
    root.add(chassis);
    block(chassis,0,.5,0,1.95,.38,3.55,color);
    block(chassis,0,.82,-.15,1.54,.48,1.58,0x344e62);
    block(chassis,0,1.08,-.24,1.43,.11,1.47,color);
    block(chassis,0,.69,1.16,1.72,.19,1.05,color);
    const wheels=[],headlights=[],brakes=[],signals=[];
    for(const x of [-.92,.92]){
      for(const z of [-1.12,1.12]){
        const axle=new T.Group();
        chassis.add(axle);
        axle.position.set(x,.29,z);
        round(axle,0,0,0,.29,.24,0x20252e,'x');
        round(axle,Math.sign(x)*.135,0,0,.16,.025,0x647381,'x');
        for(let i=0;i<3;i++){
          const spoke=block(axle,Math.sign(x)*.155,0,0,.012,.29,.025,0xd1dde0);
          spoke.rotation.x=i*Math.PI/3;
        }
        wheels.push(axle);
      }
      headlights.push(block(chassis,x*.68,.56,1.785,.36,.13,.04,0xffedd0,true));
      brakes.push(block(chassis,x*.7,.56,-1.785,.37,.13,.04,0xff5757,true));
      const blink=[-1,1].map(side=>block(chassis,x*.964,.55,side*1.785,.14,.11,.045,0xffbc50,true));
      signals.push(blink);
    }
    const pools=[];
    for(const side of [-1,1]){
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute([
        side*.64,.075,1.64,side*2.15-1,.075,11,side*2.15+1,.075,11
      ],3));
      geometry.setAttribute('strength',new T.Float32BufferAttribute([1,0,0],1));
      const material=new T.ShaderMaterial({
        transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{night:{value:0}},
        vertexShader:`attribute float strength; varying float fade;
          void main(){fade=strength;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`uniform float night; varying float fade;
          void main(){gl_FragColor=vec4(1.,.86,.56,night*fade*fade*.37);}`
      });
      const pool=new T.Mesh(geometry,material);
      root.add(pool);
      pools.push(material);
    }
    root.userData.car={chassis,wheels,headlights,brakes,signals,pools};
  }else{
    const radius=[.35,.44,.38][index-1],width=[.125,.19,.085][index-1];
    for(const z of [-.67,.67]){
      round(root,0,radius,z,radius,width,0x22272d,'x');
      round(root,0,radius,z,radius*.73,width+.015,0xaab9bc,'x');
      for(let i=0;i<6;i++){
        const spoke=block(root,width/2+.015,radius,z,.015,radius*1.4,.015,0x6f808a);
        spoke.rotation.x=i*Math.PI/6;
      }
    }
    const a=[0,radius,-.67],b=[0,.75,-.21],c=[0,radius+.07,.05],d=[0,.88,.34],e=[0,radius,.67];
    for(const [start,end] of [[a,b],[a,c],[b,c],[b,d],[c,d],[d,e]]) beam(root,start,end,index===2?.105:.075,color);
    block(root,0,.8,-.21,.2,.085,.27,0x242b33);
    beam(root,d,[0,index===3?.93:1.12,.43],.08,color);
    block(root,0,index===3?.93:1.12,.43,index===1?.59:.48,.055,.07,0x333945);
    if(index===1) block(root,0,.68,.7,.28,.21,.24,0xc89161);
    if(index===2) block(root,0,.58,.54,.2,.13,.26,0x553e2e);
  }
  return root;
}
export function animateVehicle(vehicle,pose,speed,turn,dt,now,day){
  const car=vehicle?.userData.car;
  if(!car) return;
  for(const wheel of car.wheels) wheel.rotation.x=(wheel.rotation.x+speed*dt/.29)%(2*Math.PI);
  const tilt=T.MathUtils.clamp(-turn*speed*.008,-.16,.16);
  car.chassis.rotation.z=T.MathUtils.damp(car.chassis.rotation.z,tilt,10,dt);
  const braking=now-(pose.brakeAt??0)<780&&now>=pose.brakeAt;
  for(const lamp of car.brakes) lamp.material.color.setHex(braking?0xff6460:0x8f252e);
  const blink=Math.floor(now/360)%2===0;
  car.signals.forEach((pair,i)=>{
    for(const lamp of pair) lamp.material.color.setHex(blink&&pose.signal===(i===0?-1:1)?0xffc55b:0x755023);
  });
  for(const lamp of car.headlights) lamp.material.color.setHex(day<.69?0xffedd0:0xd6c29c);
  for(const material of car.pools) material.uniforms.night.value=1-day;
}
export function decorateCoast(group,sign,race){
  if(race) return raceRoute.map(([x,z],i)=>{
    const gate=new T.Group();
    gate.position.set(x,coastHeight(x,z),z);
    const direction=raceRoute[i+1]??raceRoute[i-1];
    gate.rotation.y=Math.atan2(direction[0]-x,direction[1]-z);
    for(const side of [-1,1]) block(gate,side*4,2.35,0,.25,4.7,.23,0x65e7d8,true);
    const bar=block(gate,0,4.7,0,8.25,.42,.24,0xffb155,true);
    sign(gate,i===0?'출발':i===raceRoute.length-1?'결승':String(i),0,5.55,0);
    group.add(gate);
    return bar;
  });
  for(const [i,{x,z,exit,lighthouse}] of secrets.entries()){
    if(lighthouse) continue;
    const y=coastHeight(x,z);
    block(group,x,y+.35,z,.48,.7,.48,0x546a6b);
    block(group,x,y+.73,z,.24,.09,.24,0x85e1d2,true);
    const [ex,ey,ez]=exit;
    if(i===1){
      for(let j=0;j<11;j++){
        const angle=j*Math.PI/10;
        const rock=round(group,ex+Math.cos(angle)*4.5,2.2+Math.sin(angle)*2,ez+1,1.05,7,0x42555e,'x');
        rock.rotation.y=Math.PI/2;
      }
      for(const side of [-1,1]){
        block(group,ex+side*3,.58,ez-2,.6,1.1,.5,0x53a799,true);
        block(group,ex+side*4,1,ez+2,1.7,2,6,0x586470);
      }
    } else {
      block(group,ex,ey-.12,ez,6.1,.24,6.1,0x697573);
      for(const side of [-1,1]){
        block(group,ex+side*2.9,ey+.61,ez,.13,1.2,5.9,0xa7bbbb);
        if(i===2){
          block(group,ex+side*2,ey+.25,ez-2,.85,.5,1.25,0xa97563);
          round(group,ex+side*2,ey+.85,ez-2,.56,.72,0x63966e);
        }
      }
    }
    sign(group,'나가기 [E]',ex,ey+2.1,ez-2.3);
  }
  sign(group,'낚시 · 불꽃놀이',209,2.4,116);
  return [];
}
function batchStaticBlocks(group,start,exclude=new Set(),chunkSize=Infinity){
  const batches=new Map();
  for(const item of group.children.slice(start)){
    if(item.geometry?.type!=='BoxGeometry'||exclude.has(item)) continue;
    const section=Number.isFinite(chunkSize)?Math.floor((item.position.z+140)/chunkSize):0;
    const key=(item.material.isMeshBasicMaterial?'lit:':'solid:')+section;
    if(!batches.has(key)) batches.set(key,[]);
    batches.get(key).push(item);
  }
  const matrix=new T.Matrix4(),scale=new T.Matrix4();
  for(const items of batches.values()){
    if(items.length<2) continue;
    const batch=new T.InstancedMesh(new T.BoxGeometry(1,1,1),
      items[0].material.clone(),items.length);
    batch.material.color.setHex(0xffffff);
    batch.instanceMatrix.setUsage(T.StaticDrawUsage);
    for(const [index,item] of items.entries()){
      const {width,height,depth}=item.geometry.parameters;
      item.updateMatrix();
      matrix.multiplyMatrices(item.matrix,scale.makeScale(width,height,depth));
      batch.setMatrixAt(index,matrix);
      batch.setColorAt(index,item.material.color);
      group.remove(item);
      item.geometry.dispose();
      item.material.dispose();
    }
    batch.computeBoundingSphere();
    group.add(batch);
  }
}

export function buildHouse(group,sign){
  const start=group.children.length;
  block(group,0,-.33,0,25,.66,21,0xbb9573);
  for(let x=-11;x<=11;x++) block(group,x,.008,0,.018,.011,21,0x92775e);
  const paint=[
    block(group,0,2.7,-10.4,25,5.4,.24,houseThemes[0]),
    block(group,-12.45,2.7,0,.22,5.4,21,houseThemes[0]),
    block(group,12.45,2.7,0,.22,5.4,21,houseThemes[0])
  ];
  block(group,0,5.4,0,25,.16,21,0xddd6c8);
  block(group,4.4,2.9,-10.16,8,3.1,.12,0x466680);
  block(group,4.4,3.15,-10.07,7.8,.55,.04,0xeeb997,true);
  for(const x of [.4,4.4,8.4]) block(group,x,2.9,-9.98,.13,3.25,.17,0xf1ead9);
  block(group,4.4,1.33,-9.97,8.25,.13,.24,0xf1ead9);
  const [sx,sz]=houseSofa;
  const couch=block(group,sx,.48,sz,4.5,.7,1.7,0x496e70);
  block(group,sx,.97,sz-1,4.5,1.1,.31,0x3d5a61);
  for(const offset of [-2.12,2.12]) block(group,sx+offset,.82,sz,.3,.77,1.68,0x3d5a61);
  const rug=block(group,-3,.022,-.7,8,.035,5.6,0xae7167);
  block(group,-3.7,.54,.1,2.9,.11,1.29,0xab855f);
  for(const x of [-4.8,-2.6]) for(const z of [-.32,.52]) block(group,x,.23,z,.12,.46,.12,0x5b4b47);
  const lamps=[];
  for(const x of [-8.5,8.5]){
    block(group,x,1.35,-7,.09,2.7,.09,0x443c3d);
    lamps.push(block(group,x,2.64,-7,.65,.53,.65,0xffcb8a,true));
  }
  for(let i=0;i<4;i++){
    block(group,9.6,1+i*.83,-8.6,3,.12,.62,0x755945);
    for(let j=0;j<5;j++) block(group,8.5+j*.32,1.26+i*.83,-8.63,.21,.41,.22,[0xc58473,0x6b94a4,0xe5c990][j%3]);
  }
  sign(group,'소파 [E]',sx,1.95,sz);
  const lighting=new T.PointLight(0xffc58c,32,34,2);
  lighting.position.set(0,4,0);
  group.add(lighting);
  batchStaticBlocks(group,start,new Set([...paint,couch,rug,...lamps]));
  return decor=>{
    const theme=decor%3,lamp=decor>=3;
    for(const wall of paint) wall.material.color.setHex(houseThemes[theme]);
    couch.material.color.setHex([0x496e70,0x50668c,0x76527d][theme]);
    rug.material.color.setHex([0xae7167,0x5b8c97,0xa773a0][theme]);
    lighting.intensity=lamp?65:3;
    for(const item of lamps) item.material.color.setHex(lamp?0xffdda4:0x847569);
  };
}

export function buildMetro(group,sign){
  const start=group.children.length;
  const cyan=0x65c5db, cream=0xd3d3c3;
  block(group,0,-.36,0,142,.72,279,0x52636c);
  block(group,0,8.8,0,143,.5,279,0x263643);
  for(const x of [-70.7,70.7]) block(group,x,4.4,0,.5,8.8,279,0x394f5e);
  for(const z of [-139.6,139.6]) block(group,0,4.4,z,142,8.8,.5,0x394f5e);
  for(const [x,z,w,d,h] of metroColumns){
    block(group,x,h/2,z,w,h,d,0x8a9da3);
    block(group,x,3.5,z,.74,.24,.74,cyan,true);
  }
  for(let z=-132;z<=132;z+=12){
    for(const x of [-44,0,44]) block(group,x,8.28,z,11,.12,.31,0xc8edf0,true);
    block(group,0,.012,z,130,.014,.055,0x758592);
  }
  for(let x=-65;x<=65;x+=5) block(group,x,.013,0,.047,.014,276,0x758592);
  for(const x of [-53,0,53]){
    block(group,x,.018,-101,3.6,.026,63,0x35424d);
    for(const side of [-.8,.8]) block(group,x+side,.072,-101,.12,.11,63,0x9ba9b4);
    for(let z=-129;z<=-70;z+=2.7) block(group,x,.043,z,2.8,.04,.24,0x6e5e59);
  }
  for(const [x,z,w,d,h] of metroTrains){
    block(group,x,1.35,z,w,h,d,cream);
    block(group,x,1.77,z,w+.05,.65,d-.7,[cyan,0xb37fac,0xe2b360][(x+48)/53]);
    for(let k=-3;k<=3;k+=2) block(group,x-1.61,1.88,z+k,.075,.48,1.35,0x253e51);
  }
  for(const [x,z,label] of metroClues){
    block(group,x,.78,z,1.55,1.56,.48,0x294251);
    block(group,x,1.05,z+.26,1.24,.59,.085,cyan,true);
    sign(group,label+' [E]',x,2.65,z);
  }
  metroGates.forEach(([x,z],i)=>{
    const color=[0x57d5bc,0xd58ac8,0xffcd72][i];
    for(const xSide of [-3.7,3.7]) block(group,x+xSide,2.3,z,.3,4.6,.33,color,true);
    block(group,x,4.6,z,7.8,.37,.34,color,true);
    sign(group,(i+1)+'번 · '+metroLines[i]+' [E]',x,5.5,z);
  });
  for(const [z,label] of [[112,'중앙 대합실'],[30,'환승 구역'],[-43,'승강장 연결 통로']]){
    sign(group,label,0,5.4,z);
    for(const x of [-16,16]){
      block(group,x,.38,z,6,.17,1.1,0xc59464);
      for(const shift of [-2,2]) block(group,x+shift,.17,z,.22,.34,.85,0x303e47);
    }
  }
  batchStaticBlocks(group,start,undefined,64);
}
