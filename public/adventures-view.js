import {coastMaterial} from './coast-materials.js';
import {npcClips} from './npc-clips.js';
import * as T from './three.js';
import {coastHeight,coastCrab,coastStops,mineOres,mineBench,oreTiers,eggSites,eggKinds,eggNest,eggWatchers,eggWatcherPosition} from './world.js';
const add=(parent,obj,x,y,z)=>{obj.position.set(x,y,z);parent.add(obj);return obj;};
const group=(parent,x=0,y=0,z=0)=>add(parent,new T.Group(),x,y,z);
const solid=(geometry,color,glow=0)=>new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.66,emissive:glow,emissiveIntensity:.45}));
function ball(parent,x,y,z,w,h,d,color){
  const mesh=add(parent,solid(new T.SphereGeometry(1,12,8),color),x,y,z);
  mesh.scale.set(w,h,d);
  return mesh;
}
function batch(parent,geometry,rows){
  const mesh=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({color:0xffffff,roughness:.72}),rows.length);
  const transform=new T.Object3D(),color=new T.Color();
  rows.forEach(([x,y,z,w,h,d,c,angle=0],i)=>{
    transform.position.set(x,y,z);transform.scale.set(w,h,d);transform.rotation.y=angle;
    transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);mesh.setColorAt(i,color.setHex(c));
  });
  mesh.computeBoundingSphere();parent.add(mesh);return mesh;
}
export function eggModel(parent,index,size=1){
  const kind=eggKinds[index],root=group(parent);
  root.scale.setScalar(size*kind.scale);
  ball(root,0,0,0,.43,.62,.41,kind.shell);
  add(root,solid(new T.TorusGeometry(.409,.026,6,22),kind.mark,index>=6?kind.mark:0),0,.075,0).rotateX(Math.PI/2);
  for(let i=0;i<6;i++){
    const angle=i*Math.PI/3;
    ball(root,Math.cos(angle)*.36,.22+Math.sin(i*2.4)*.08,Math.sin(angle)*.35,.06,.083,.06,kind.mark);
  }
  if(index>=4) add(root,solid(new T.OctahedronGeometry(.14),kind.mark,kind.mark),0,.69,0);
  return root;
}
function makeCrab(stage,box,sign){
  const root=group(stage,coastCrab.x,0,coastCrab.z);
  ball(root,0,.35,0,.49,.25,.38,0xec795f);
  ball(root,0,.45,0,.44,.20,.34,0xfa9c76);
  const legs=[],claws=[];
  for(const side of [-1,1]){
    ball(root,side*.175,.65,.23,.062,.18,.063,0xcf5357);
    ball(root,side*.175,.78,.25,.095,.104,.089,0xffe9c3);
    ball(root,side*.175,.789,.316,.038,.052,.028,0x192439);
    for(let i=0;i<4;i++){
      const leg=group(root,side*.35,.36,.21-i*.15);
      box(leg,side*.16,-.05,0,.36,.082,.10,0xe47468);
      box(leg,side*.31,-.15,0,.105,.20,.11,0xd66563).rotation.z=side*.24;
      legs.push([leg,side,i]);
    }
    const claw=group(root,side*.36,.36,.25);
    box(claw,side*.14,0,.17,.19,.14,.36,0xdf625b);
    ball(claw,side*.27,.07,.37,.22,.155,.21,0xffa486);
    ball(claw,side*.21,.11,.53,.103,.103,.15,0xe06066);
    ball(claw,side*.43,.11,.49,.096,.103,.136,0xc84c59);
    claws.push([claw,side]);
  }
  sign(root,coastCrab.name,0,1.26,0,'#ffe5bc',.59);
  return (time,facing)=>{
    for(const [joint,side,i] of legs) joint.rotation.y=side*Math.sin(time*.005+(i+side)*.9)*.19;
    for(const [joint,side] of claws) joint.rotation.y=side*Math.sin(time*.0038)*.26;
    root.rotation.y=facing==null?Math.sin(time*.001)*.27:facing;
  };
}
export function coastSights(stage,box,sign){
  const regions=[];
  for(const [index,palette] of [[9,[0xf399a6,0xf9d38d,0xd5aee0]],[10,[0xb4b6e1,0xe4a6aa,0x85c3c4]],[11,[0xffbf91,0xbc9fc3,0xe0959b]]]){
    const [x,z,title]=coastStops[index],y=coastHeight(x,z),root=group(stage);
    const rail=[],flowers=[];
    box(root,x,y+.10,z,13,.20,8,0xaa9079);
    for(let i=0;i<7;i++){
      rail.push([x-6+2*i,y+.44,z+4.45,.14,.88,.14,0xbeb1a5]);
      if(i<6) rail.push([x-5+2*i,y+.75,z+4.45,2.08,.11,.14,0xc48f69]);
      for(let j=0;j<4;j++) flowers.push([x-6+2*i+Math.cos(j*1.7)*.35,
        coastHeight(x-6+2*i,z-4.2)+.37,z-4.2+Math.sin(i+j)*.44,.27,.25,.29,palette[j%3]]);
    }
    for(const side of [-1,1]){
      rail.push([x+side*4.9,y+.46,z,2.4,.22,.72,0xa56950],[x+side*4.9,y+.24,z,.16,.49,.64,0x4c5964]);
      rail.push([x+side*5.2,y+1.45,z-3.9,.13,2.9,.13,0x40545a],[x+side*5.2,y+2.8,z-3.9,.61,.35,.61,0xffdea4,Math.PI/4]);
    }
    batch(root,new T.BoxGeometry(),rail);batch(root,new T.IcosahedronGeometry(1,0),flowers);
    sign(root,title,x,y+2.25,z-3.2,'#fff0cc',.68);
    regions.push([root,x,z]);
  }
  for(const [x,z,tint] of [[124,148,0xffc8a1],[129,172,0xa9d4bc],[128,258,0xeaa6b9]]){
    const root=group(stage),staves=[];
    for(let i=0;i<8;i++) staves.push([x,.105,z+i*.43,6.7,.21,.37,0xab845f]);
    batch(root,new T.BoxGeometry(),staves);
    for(const side of [-1,1]){
      box(root,x+side*2.35,1.2,z+1.36,.11,2.4,.11,0x9b7160);
      add(root,solid(new T.ConeGeometry(1.3,.63,8),tint),x+side*2.35,2.55,z+1.36);
    }
    regions.push([root,x,z]);
  }
  const animate=makeCrab(stage,box,sign);
  let last=-Infinity;
  return (time,p,talking)=>{
    if(time-last>=260){
      regions.forEach(([root,x,z])=>{root.visible=(p.x-x)**2+(p.z-z)**2<186**2;});last=time;
    }
    if(Math.hypot(p.x-coastCrab.x,p.z-coastCrab.z)<55) animate(time,talking===-1?Math.atan2(p.x-coastCrab.x,p.z-coastCrab.z):null);
  };
}

function mineTunnel(){
  const vertices=[],colors=[],triangles=[];
  const length=50,ring=28,width=ring+1;
  const stone=new T.Color();
  for(let row=0;row<=length;row++){
    const z=-38.6+row*77.2/length;
    for(let cell=0;cell<=ring;cell++){
      const angle=cell/ring*Math.PI;
      const wave=Math.sin(row*1.61+cell*1.53)*.19+Math.sin(row*.8-cell*.54)*.16;
      const x=Math.cos(angle)*(24.7+wave);
      const y=Math.sin(angle)*(9.5+2.8*wave)-.24;
      vertices.push(x,y,z);
      stone.setHex(cell%5===0?0x665652:0x51484a).multiplyScalar(1.02+wave*.42);
      colors.push(stone.r,stone.g,stone.b);
      if(row&&cell){
        const i=row*width+cell;
        triangles.push(i-width-1,i-width,i-1,i-width,i,i-1);
      }
    }
  }
  const cave=new T.BufferGeometry();
  cave.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  cave.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  cave.setIndex(triangles);
  cave.computeVertexNormals();
  return new T.Mesh(cave,coastMaterial('stone',{vertexColors:true,side:T.DoubleSide,roughness:.95}));
}

export function mineScene(stage,box,sign){
  stage.add(mineTunnel());
  const bed=new T.Mesh(new T.PlaneGeometry(50,78),coastMaterial('gravel',{color:0x625146,roughness:.97}));
  bed.rotateX(-Math.PI/2);
  bed.position.y=-.018;
  stage.add(bed);
  for(const z of [-38.4,38.4]){
    const face=box(stage,0,4.3,z,49,9.3,.37,0x504441);
    face.material.dispose();
    face.material=coastMaterial('stone',{color:0x504441,roughness:.96});
  }
  const timbers=[],sleepers=[],debris=[];
  for(let i=0;i<34;i++){
    const z=-37+i*2.21;
    sleepers.push([0,.051,z,3.1,.066,.22,i%2?0x654c38:0x745541]);
    for(const side of [-1,1]){
      debris.push([side*(17+2*Math.sin(i*2.4)),.2,z+Math.sin(i)*.48,.45,.27,.31,i%2?0x4e4442:0x766458,i*.4]);
      if(i%5===1) timbers.push([side*3.2,2.04,z,.24,4.12,.28,0x85664a]);
    }
    if(i%5===1){
      timbers.push([0,4.13,z,6.77,.25,.28,0x71563f]);
      for(const side of [-1,1]){
        const brace=box(stage,side*2.81,3.74,z,.16,1.17,.21,0x8e694c);
        brace.rotation.z=-side*.72;
      }
      add(stage,solid(new T.CylinderGeometry(.126,.16,.32,8),0xffd09b,0xc47736),.29,3.83,z+.29);
    }
  }
  batch(stage,new T.DodecahedronGeometry(1),debris);
  batch(stage,new T.BoxGeometry(),timbers.concat(sleepers));
  for(const x of [-.89,.89]){
    const rail=box(stage,x,.105,0,.08,.10,74,0x696a65);
    rail.material.roughness=.43;
    rail.material.metalness=.41;
    box(stage,x,.063,0,.17,.036,74,0x534d45);
  }
  const lamps=[-28,-7,15,30].map(z=>{
    const lamp=new T.PointLight(0xffbe80,28,15,2);
    lamp.position.set(.29,3.78,z);
    stage.add(lamp);
    return lamp;
  });
  box(stage,mineBench[0],.55,mineBench[1],3.2,1.1,1.45,0x997357);
  box(stage,mineBench[0],1.13,mineBench[1],3.3,.19,1.52,0xd8a775);
  sign(stage,'곡괭이 작업대',mineBench[0],2.7,mineBench[1],'#ffeacc',.74);
  sign(stage,'솔라 만으로',0,2.85,35.8,'#fff2d4',.67);
  sign(stage,'심층 광맥',0,3.6,-33,'#d7bcff',.77);
  const models=mineOres.map(([x,z])=>{
    const root=group(stage,x,0,z),colors=[];
    const rock=add(root,solid(new T.IcosahedronGeometry(1,1),0x645360),0,.08,0);
    rock.scale.set(1.33,.47,1.2);
    const gem=group(root);
    const crystals=Array.from({length:8},(_,i)=>[Math.cos(i*2.4)*.56,.6+(i%3)*.155,Math.sin(i*2.4)*.56,
      .29+(i%3)*.07,.71+(i%3)*.12,.25+(i%3)*.048,0xe7f6ff,i*.73]);
    const cluster=batch(gem,new T.OctahedronGeometry(1),crystals);
    colors.push(cluster.material);
    gem.visible=false;
    return {root,gem,colors,tier:-1,rock};
  });
  return (time,p)=>{
    for(const lamp of lamps) lamp.intensity=31*(1-T.MathUtils.smoothstep(Math.abs(p.z-lamp.position.z),18,36));
    for(const ore of p.oreNodes??[]){
      const model=models[ore.slot];
      model.gem.visible=ore.hp>0;
      if(model.tier!==ore.tier){
        const tier=oreTiers[ore.tier];
        model.gem.scale.setScalar(tier.scale);
        for(const mat of model.colors){mat.color.setHex(tier.color);mat.emissive.setHex(tier.color);mat.emissiveIntensity=.06+.07*ore.tier;}
        model.tier=ore.tier;
      }
      model.gem.rotation.y=p.pickHit===ore.slot&&time-p.lastPick<290?Math.sin((time-p.lastPick)*.04)*.13:0;
    }
  };
}

export function eggScene(stage,box,sign){
  const pedestals=eggSites.map(([x,z],i)=>{
    const root=group(stage,x,0,z),kind=eggKinds[i];
    add(root,solid(new T.CylinderGeometry(.95*kind.scale,1.23*kind.scale,.35,12),0x6a668b),0,.22,0);
    add(root,solid(new T.TorusGeometry(.86*kind.scale,.08,7,24),kind.mark),0,.426,0).rotateX(Math.PI/2);
    const model=eggModel(root,i);
    sign(root,kind.tier+' 알',0,2.35,0,'#fff3da',.52);
    return model;
  });
  const hatch=group(stage,eggNest[0],0,eggNest[1]);
  box(hatch,0,.38,0,5.6,.74,3.6,0x727c9d);
  add(hatch,solid(new T.TorusGeometry(1.46,.15,11,28),0xffd484,0xdd974e),0,1.06,0).rotateX(Math.PI/2);
  sign(hatch,'달빛 보육소',0,2.74,0,'#ffedc4',.7);
  const hatchlings=eggKinds.map((k,i)=>{
    const animal=group(hatch,(i-3.5)*.60,.78,1.35);
    ball(animal,0,.17,0,.18,.15,.21,k.shell);
    ball(animal,0,.32,.12,.13,.14,.13,k.shell);
    ball(animal,0,.25,.227,.08,.062,.063,k.mark);
    for(const side of [-1,1]) ball(animal,side*.055,.341,.219,.024,.027,.018,0x263246);
    return animal;
  });
  const nestEgg=eggKinds.map((_,i)=>eggModel(hatch,i,.62));
  const details=Array.from({length:55},(_,i)=>[
    (i%2?1:-1)*(19+Math.sin(i*3.4)*1.3),.57+Math.cos(i)*.24,-25+(i%28)*1.86,
    .52+(i%3)*.27,1.15+(i%6)*.16,.42+(i%5)*.17,i%2?0x685c83:0x617d92,i*.5
  ]);
  batch(stage,new T.DodecahedronGeometry(1),details);
  const watchers=eggWatchers.map((_,i)=>{
    const bird=group(stage),tint=i<2?0x74bdba:i<4?0xbc8ade:0xd98d78;
    ball(bird,0,.48,0,.58,.35,.62,tint);
    ball(bird,0,.77,.33,.31,.26,.32,0x43506e);
    box(bird,0,.79,.625,.46,.076,.09,0xffaa88);
    const wings=[-1,1].map(side=>{
      const wing=group(bird,side*.38,.54,0);
      ball(wing,side*.40,0,0,.54,.09,.32,tint);
      return wing;
    });
    return {bird,wings};
  });
  const drops=Array.from({length:10},()=>add(stage,solid(new T.SphereGeometry(.43,12,9),0xffa57d),0,0,0));
  return (time,p)=>{
    pedestals.forEach((model,i)=>{
      model.visible=p.eggCarry!==i&&p.eggHatch?.slot!==i&&!(p.mask&(1<<i));
      model.position.y=.99+Math.sin(time*.0025+i)*.115;
      model.rotation.y=time*.0005+i;
    });
    hatchlings.forEach((model,i)=>{model.visible=!!(p.egg_collection&(1<<i));model.rotation.y=.14*Math.sin(time*.003+i);});
    nestEgg.forEach((model,i)=>{
      model.visible=p.eggHatch?.slot===i;
      if(model.visible){model.position.y=1.33;model.rotation.z=Math.sin(time*.015)*.12;}
    });
    watchers.forEach(({bird,wings},i)=>{
      const seconds=time/1000;
      const [x,z]=eggWatcherPosition(i,seconds),[nx,nz]=eggWatcherPosition(i,seconds+.11);
      bird.position.set(x,.55+Math.sin(time*.006+i)*.21,z);
      bird.rotation.y=Math.atan2(nx-x,nz-z);
      wings.forEach((wing,i)=>{wing.rotation.z=(i===0?-1:1)*.23*Math.sin(time*.012);});
    });
    drops.forEach((model,i)=>{
      const drop=p.eggDrops?.[i];
      model.visible=!!drop;
      if(drop){model.position.set(drop.x,.49,drop.z);model.scale.y=1.5;model.material.color.setHex(eggKinds[drop.slot].shell);}
    });
  };
}

export function bindNpcVoice(toggle){
  const speech=window.speechSynthesis;
  const audio=typeof Audio==='function'?new Audio():null;
  let enabled=localStorage.getItem('orbit-npc-voice')!=='off',unlocked=false,sequence=0;
  const label=()=>{toggle.textContent=enabled?'NPC 음성 켜짐':'NPC 음성 꺼짐';toggle.setAttribute('aria-pressed',String(enabled));};
  const unlock=()=>{unlocked=true;speech?.getVoices();};
  const stop=()=>{sequence++;audio?.pause();speech?.cancel();};
  const speak=(speaker,line)=>{
    if(!speech||typeof SpeechSynthesisUtterance!=='function') return;
    const utterance=new SpeechSynthesisUtterance(line);
    utterance.lang='ko-KR';
    const voice=speech.getVoices().find(item=>/^ko\b/i.test(item.lang));
    if(voice) utterance.voice=voice;
    utterance.pitch=speaker.includes('꽃게')?1.24:.95;
    utterance.rate=.98;
    speech.speak(utterance);
  };
  addEventListener('pointerdown',unlock,{once:true});
  addEventListener('keydown',unlock,{once:true});
  toggle.disabled=!speech&&(!audio||!Object.keys(npcClips).length);
  toggle.onclick=()=>{
    enabled=!enabled;localStorage.setItem('orbit-npc-voice',enabled?'on':'off');
    if(!enabled) stop();
    label();
  };
  label();
  return {
    unlock,stop,
    play(speaker,line){
      if(!enabled||!unlocked||document.hidden) return;
      stop();
      if(audio&&Object.hasOwn(npcClips,line)){
        audio.src=new URL(npcClips[line],import.meta.url).href;
        const cue=sequence;
        audio.play().catch(()=>{if(cue===sequence&&!document.hidden) speak(speaker,line);});
      }else speak(speaker,line);
    }
  };
}
