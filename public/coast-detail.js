import * as T from './three.js';
import {coastBuildings,coastShopHosts,coastHeight,coastShore} from './world.js';

const waterfront=[0xe7c0a1,0xe6d2ae,0xd9a695,0xc6d9d4];
const residential=[0xd4d1bb,0xb5c1b8,0xe0c4a2,0xc8a99d];
const offices=[0x758e9c,0xa5b0ac,0x607b8e,0x92a2a5];
const windows=[0x314b60,0x486479,0x5e7e92,0x70949e,0x3b586c];

function buildingZone(x,z,h){
  if(h>=29) return 'tower';
  if(x>10||z>45) return 'shops';
  return 'homes';
}

export function buildDistricts(group,sign,prop){
  const box=(...args)=>prop('box',...args);
  const glow=(x,y,z,w,h,d,color)=>prop('box',x,y,z,w,h,d,color,0,0,0,true);
  const shopNames=['솔라 베이 호텔','파도 베이커리','항구 카페','산호 서프 숍','선셋 서점','비치 마켓','마리나 키친','오후의 젤라토'];
  let shopIndex=0;
  for(const [index,[x,z,w,h,d]] of coastBuildings.entries()){
    const floor=coastHeight(x,z),zone=buildingZone(x,z,h);
    const tower=zone==='tower',shop=zone==='shops';
    const palette=tower?offices:shop?waterfront:residential;
    const shell=palette[index%palette.length];
    const trim=tower?0xb5c6ca:shop?0xffe1bf:0xdccdb3;
    const front=z+d/2,roof=floor+h;
    const stripe=[0x486f73,0xa85f4f,0x427f94,0xa37a4c][index%4];

    const tenant=coastShopHosts.get(coastBuildings[index]);
    if(tenant){
      const storefront=7.82,wing=(w-storefront)/2;
      prop('stucco',x,floor+(h+3.34)/2,z,w,h-3.34,d,shell);
      prop('stucco',x,floor+1.09,z-2.90,w,4.51,d-5.8,shell);
      for(const side of [-1,1]){
        prop('stucco',x+side*(storefront+wing)/2,floor+1.09,front-2.90,wing,4.51,5.8,shell);
        box(x+side*(storefront+wing)/2,floor+1.63,front+.048,wing*.68,1.3,.082,0x557078);
      }
    }else{
      prop(tower?'box':'stucco',x,floor+h/2-.60,z,w,h+1.20,d,shell);
      box(x,floor+.11,z,w+.86,.22,d+.86,shop?0xb5aa95:0xa3a395);
    }
    box(x,floor+3.32,z,w+.20,.21,d+.20,trim);
    box(x,roof-.12,z,w+.38,.28,d+.38,trim);
    const pitched=!tower&&index%4<2;
    box(x,roof+.02,z,w-.18,.14,d-.18,tower?0x62747b:0x877566);
    if(pitched){
      const rise=1.7+(index%3)*.37;
      const slope=Math.atan2(rise,w/2);
      const length=Math.hypot(rise,(w+.76)/2)+.19;
      const tile=shop?[0x966050,0x5c6e66][index%2]:[0xa46652,0x8b6158][index%2];
      prop('gable',x,roof,z,w,rise,d+.11,shell);
      for(const side of [-1,1]){
        prop('tiles',x+side*w*.25,roof+rise*.53,z,length,.16,d+1.03,tile,0,-side*slope);
        box(x+side*(w/2+.34),roof+.10,z,.17,.16,d+1.14,tile);
      }
      prop('cylinder',x,roof+rise+.03,z,.28,d+1.1,.28,tile,0,0,Math.PI/2);
    }
    for(const side of [-1,1]){
      box(x+side*(w/2-.16),floor+h/2,z,.34,h,.34,trim);
      if(!pitched){
        box(x+side*(w/2-.18),roof+.31,z,.34,.6,d,trim);
        box(x,roof+.31,z+side*(d/2-.18),w,.6,.30,trim);
      }
    }

    if(tower){
      box(x,roof+.61,z,w*.35,1.22,d*.32,0x839498);
      box(x,roof+1.23,z,w*.37,.12,d*.34,trim);
      box(x-w*.22,roof+.24,z+d*.22,1.25,.48,1.7,0x777c75);
      box(x+w*.16,roof+1.54,z,.12,3.08,.12,0x889b9b);
      glow(x+w*.16,roof+3.1,z,.22,.20,.22,0xf19875);
    }else{
      box(x-w*.22,roof+.54+(pitched?1.12:0),z-d*.19,1.3,1.08,1.3,0x8a6c57);
      box(x-w*.22,roof+1.11+(pitched?1.12:0),z-d*.19,1.46,.12,1.46,trim);
      if(!shop) box(x+w*.26,roof+.46,z+.4,1.45,.92,1.7,0xa1a99a);
    }

    for(let level=0,y=floor+4.22;y<roof-.83;level++,y+=2.55){
      const pane=windows[(index+level)%windows.length];
      const lit=(index+level*5)%8===0;
      for(const side of [-1,1]){
        const face=z+side*(d/2+.025);
        if(tower){
          box(x,y,face,w*.84,1.62,.055,pane);
          box(x,y+.91,face,w*.86,.17,.09,trim);
          for(const mullion of [-.41,-.205,0,.205,.41]) box(x+mullion*w,y,face,.10,1.7,.09,0x94aab0);
          if(lit) glow(x+side*w*.29,y,face+side*.036,w*.17,1.32,.02,0xeace8d);
          box(x+side*(w/2+.033),y,z,.065,1.62,d*.82,windows[(index+2)%windows.length]);
          box(x+side*(w/2+.052),y-.79,z,.105,.15,d*.85,trim);
        }else{
          for(const bay of [-.29,0,.29]){
            const px=x+bay*w;
            box(px,y,face,w*.17,1.49,.06,trim);
            box(px,y+.03,face+side*.041,w*.14,1.23,.04,pane);
            box(px,y-.73,face+side*.09,w*.20,.14,.25,trim);
          }
          for(const bay of [-.24,.24]) box(x+side*(w/2+.024),y,z+bay*d,.06,1.38,d*.165,pane);
          if(!shop&&side===1&&level%2===0){
            const bx=x+(index%2?.21:-.21)*w;
            box(bx,y-.98,front+.46,w*.29,.20,.91,trim);
            box(bx,y-.48,front+.86,w*.29,.065,.08,0x3d595b);
            for(const post of [-.13,0,.13]) box(bx+post*w,y-.71,front+.86,.075,.48,.075,0x3d595b);
          }
        }
      }
    }
    if(tenant) continue;
    box(x,floor+1.16,front+.055,w*.20,2.32,.12,0x273f4c);
    box(x,floor+1.19,front+.13,.075,2.32,.045,trim);
    if(shop||tower){
      for(const side of [-1,1]){
        box(x+side*w*.26,floor+1.41,front+.057,w*.23,2.18,.12,0x46677a);
        box(x+side*w*.26,floor+1.42,front+.13,.12,2.17,.06,trim);
        glow(x+side*w*.26,floor+2.51,front+.12,w*.20,.10,.07,0xffd58e);
      }
      if(shop){
        box(x,floor+2.65,front+.60,w*.82,.16,1.22,stripe);
        for(let stripeIndex=-3;stripeIndex<=3;stripeIndex++){
          box(x+stripeIndex*w*.105,floor+2.63,front+1.23,w*.055,.22,.065,trim);
        }
        box(x,floor+3.05,front+.075,w*.58,.47,.15,stripe);
        if(shopIndex<shopNames.length&&x>=6) sign(group,shopNames[shopIndex++],x,floor+3.58,front+.29,'#fff1d7');
      }
    }
    if(index%3===0){
      for(const side of [-1,1]){
        const px=x+side*w*.37;
        box(px,floor+.32,front+.52,1.05,.64,.76,0x9e796a);
        prop('leaf',px,floor+.81,front+.54,1.12,.74,.81,0x6d8666,side);
      }
    }
  }
  for(let z=-150;z<=150;z+=30){
    for(let n=0;n<6;n++) box(89.1+n*.48,.033,z+.5,.26,.022,3.15,0xeae1ca);
    box(88.8,.15,z+4.2,.18,.30,5.9,0xa69f90);
    box(87.1,2.5,z,.13,5,.13,0x344951);
    box(87.85,4.97,z,1.56,.12,.14,0x344951);
    glow(88.45,4.86,z,.29,.14,.32,0xffdca4);
    box(86.4,.58,z+4.4,1.68,.10,.56,0xaa8769);
    box(86.4,.96,z+4.13,1.68,.36,.095,0xaa8769);
    for(const x of [85.82,86.98]) box(x,.29,z+4.4,.085,.58,.48,0x435353);
  }
}

function scallopGeometry(){
  const coords=[],indices=[],segments=18;
  for(let row=0;row<4;row++){
    const r=.045+row*.285;
    for(let col=0;col<=segments;col++){
      const phi=(col/segments-.5)*Math.PI*1.13;
      const rib=(col%2===0?1:.78);
      coords.push(Math.sin(phi)*r*.53,r*.22+Math.cos(phi)*r*.12*rim(r)*rib,Math.cos(phi)*r);
      if(row&&col){
        const i=row*(segments+1)+col;
        indices.push(i,i-segments-1,i-1,i-1,i-segments-1,i-segments-2);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
const rim=r=>.58+r*.42;

export function buildBeach(group,sign,prop){
  const box=(...args)=>prop('box',...args);
  const color=[0xeccba3,0xe5ac9c,0xf4debd,0x9c9b9d];
  for(let i=0;i<88;i++){
    const z=190+(i*29.71)%166,x=coastShore(z)-5-(i*5.78)%12;
    const size=.16+(i%8)*.045;
    prop('shell',x,.052,z,size,size,size,color[i%4],i*2.39996,Math.sin(i)*.15);
    if(i%3===0) prop('leaf',x-1.3,.04,z+.9,.36,.16,.27,0xa99479,i);
  }
  for(let i=0;i<34;i++){
    const z=195+i*4.7,x=coastShore(z)-27-(i*3.8)%10;
    prop('leaf',x,.17,z,.72,.41,.55,i%2?0x8d9b73:0x7b8f70,i*.8);
    for(let j=0;j<3;j++) prop('cone',x+(j-1)*.18,.23,z+(j%2)*.21,.14,.48,.11,0x8ea474,i,i%2?.22:-.27);
  }
  for(const z of [221,287,322]){
    const x=coastShore(z)-25;
    for(const ox of [-1.35,1.35]) for(const oz of [-1.45,1.45]){
      box(x+ox,1.7,z+oz,.16,3.4,.16,0xcdaf87);
      box(x+ox,.46,z+oz,.20,.92,.20,0x9d815e);
    }
    box(x,1.14,z,2.86,.22,3.04,0xc7a47e);
    box(x,3.44,z,3.25,.14,3.42,0x9d6757);
    box(x,3.55,z,3.33,.13,3.48,0xe5c29d);
    box(x+1.36,1.81,z,.12,1.06,2.83,0xd5a377);
    for(let i=0;i<5;i++) box(x-1.48-i*.34,1.01-i*.21,z+1.06,.35,.13,.93,0x9a795c);
    if(z===221) sign(group,'서프 비치 · 구조 초소',x,4.11,z,'#fff1d6');
  }
  sign(group,'조개와 꽃게 서식지',coastShore(267)-15,1.75,267,'#fff2d8');
}

export const BEACH_ANIMATION_RADIUS=50;

export function buildBeachLife(group){
  const geometry={
    shell:scallopGeometry(),
    oval:new T.SphereGeometry(.5,9,6),
    cone:new T.ConeGeometry(.5,1,7)
  };
  const material=new T.MeshStandardMaterial({roughness:.82,side:T.DoubleSide});
  const zones=new Map(),animals=[];
  const dummy=new T.Object3D(),root=new T.Object3D(),matrix=new T.Matrix4();
  let lastTime;
  function animal(kind,z,offset,index){
    const x=coastShore(z)-offset;
    const id=Math.floor(z/42);
    if(!zones.has(id)) zones.set(id,new Map());
    const sets=zones.get(id);
    const parts=[];
    const add=(shape,x0,y0,z0,w,h,d,color,feature='body',side=0)=>{
      if(!sets.has(shape)) sets.set(shape,[]);
      const slots=sets.get(shape);
      const part={shape,slots,index:slots.length,x:x0,y:y0,z:z0,w,h,d,color,feature,side};
      slots.push(part);
      parts.push(part);
    };
    if(kind==='crab'||kind==='hermit'){
      const hermit=kind==='hermit';
      const tint=hermit?0xcb8560:index%2?0xd67b4f:0xc16246;
      add('oval',0,.22,0,.61,.29,.47,tint);
      if(hermit) add('shell',0,.31,-.19,.91,.78,.74,0xe2c6a4);
      for(const side of [-1,1]){
        add('oval',side*.115,.36,.169,.068,.13,.072,0x533735);
        add('oval',side*.37,.18,.26,.31,.17,.24,tint,'claw',side);
        add('oval',side*.42,.18,.34,.16,.11,.14,0xe1966f,'claw',side);
        for(let j=0;j<3;j++) add('oval',side*.37,.095,.11-j*.12,.35,.062,.09,tint,'leg',side*(j+1));
      }
    }else if(kind==='clam'){
      add('shell',0,.027,0,1.12,.5,1.14,0xefb9a2,'lowerShell');
      add('shell',0,.22,0,1.12,.45,1.14,0xe1a48b,'lid');
    }else{
      add('oval',0,.40,0,.36,.27,.67,0xf3eee2);
      add('oval',0,.54,.23,.23,.23,.24,0xf4efe7);
      add('cone',0,.52,.39,.12,.18,.13,0xd49c55,'beak');
      for(const side of [-1,1]){
        add('oval',side*.12,.44,-.10,.23,.13,.49,0x616e75,'wing',side);
        add('oval',side*.086,.19,.074,.038,.19,.038,0xb88858,'birdLeg',side);
      }
    }
    animals.push({kind,x,z,index,parts,clock:0,pose:new T.Vector3(x,0,z)});
  }
  for(let i=0;i<15;i++) animal('crab',199+i*10.6,7+i%3*2.5,i);
  for(let i=0;i<9;i++) animal('hermit',205+i*17.5,10+(i%4)*1.67,i+3);
  for(let i=0;i<11;i++) animal('clam',200+i*14.6,5.2+i%4*1.52,i+5);
  for(let i=0;i<7;i++) animal('bird',210+i*22,14+i%3*2.3,i+9);

  for(const sets of zones.values()) for(const [shape,parts] of sets){
    const mesh=new T.InstancedMesh(geometry[shape],material,parts.length);
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    for(const part of parts){
      part.mesh=mesh;
      mesh.setColorAt(part.index,new T.Color(part.color));
    }
    group.add(mesh);
  }
  const changed=new Set();
  const batches=[];
  function draw(a){
    const t=a.clock, phase=t+a.index*.78, clam=a.kind==='clam', bird=a.kind==='bird';
    const drift=clam?0:Math.sin(phase*.64)*(bird?2.15:1.46);
    const z=a.z+drift;
    const x=Math.min(coastShore(z)-4, a.x+Math.sin(phase*.51)*(clam?0:.94));
    a.pose.set(x,.036,z);
    root.position.copy(a.pose);
    root.position.y+=clam?0:.016*Math.sin(phase*11);
    root.rotation.y=a.index*2.39996+(clam?0:Math.sin(phase*.58)*.65);
    root.updateMatrix();
    for(const p of a.parts){
      const swing=Math.sin(phase*12+p.side*.85);
      dummy.position.set(p.x,p.y,p.z);
      dummy.scale.set(p.w,p.h,p.d);
      dummy.rotation.set(0,0,0);
      if(p.feature==='claw'){
        dummy.position.y+=swing*.052;
        dummy.rotation.y=p.side*(.21+swing*.31);
      }else if(p.feature==='leg'){
        dummy.position.z+=swing*.065;
        dummy.rotation.y=swing*.34;
        dummy.rotation.z=-Math.sign(p.side)*.18;
      }else if(p.feature==='lid'){
        dummy.rotation.x=-.24-Math.sin(phase*.73)*.20;
      }else if(p.feature==='lowerShell'){
        dummy.rotation.x=.15;
      }else if(p.feature==='beak'){
        dummy.rotation.x=Math.PI/2;
      }else if(p.feature==='wing'){
        dummy.rotation.z=p.side*Math.sin(phase*7)*.19;
      }else if(p.feature==='birdLeg'){
        dummy.rotation.x=Math.sin(phase*10+p.side*Math.PI/2)*.29;
      }
      dummy.updateMatrix();
      matrix.multiplyMatrices(root.matrix,dummy.matrix);
      p.mesh.setMatrixAt(p.index,matrix);
      changed.add(p.mesh);
    }
  }
  for(const a of animals) draw(a);
  for(const mesh of changed){
    mesh.computeBoundingSphere();
    mesh.boundingSphere.radius+=3.5;
    mesh.instanceMatrix.needsUpdate=true;
    batches.push(mesh);
  }
  changed.clear();
  return (time,player)=>{
    const dt=Math.max(0,Math.min(.065,time-(lastTime??time)));
    lastTime=time;
    if(!player) return;
    for(const mesh of batches){
      const sphere=mesh.boundingSphere;
      const dx=sphere.center.x-player.x,dy=sphere.center.y-player.y,dz=sphere.center.z-player.z;
      mesh.visible=dx*dx+dy*dy+dz*dz<=(110+sphere.radius)**2;
    }
    if(!dt) return;
    for(const a of animals){
      const dx=a.pose.x-player.x,dy=a.pose.y-player.y,dz=a.pose.z-player.z;
      if(dx*dx+dy*dy+dz*dz>BEACH_ANIMATION_RADIUS**2) continue;
      a.clock+=dt;
      draw(a);
    }
    for(const mesh of changed) mesh.instanceMatrix.needsUpdate=true;
    changed.clear();
  };
}

export {scallopGeometry};
