import {World,Body,Box,Sphere,Cylinder,Material,SAPBroadphase,Vec3,Quaternion,RaycastResult,PointToPointConstraint,ConeTwistConstraint} from 'cannon-es';
import {flingPlacements,flingStatic,flingDevices,flingBounds,flingSafe,flingTuning as tune} from '../public/fling-map.js';

const up=new Vec3(0,1,0);
const vector=values=>new Vec3(...values);
const quantize=value=>Math.round(value*1000)/1000;
const tuple=value=>value.toArray().map(quantize);
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const bounded=(v,max)=>{
  const len=v.length();
  if(len>max) v.scale(max/len,v);
  return v;
};
const aimDirection=([yaw,pitch])=>new Vec3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
const staticBodies=flingStatic.map(([x,y,z,w,h,d])=>({position:[x,y,z],extents:[w/2,h/2,d/2]}));
export const validFlingAim=value=>Array.isArray(value)&&value.length===2&&value.every(Number.isFinite)&&Math.abs(value[0])<=Math.PI+.001&&Math.abs(value[1])<=1.48;
const initialProp=({type,x,z})=>[x,type.size[1]/2+.04,z,0,0,0,1,0,0,0,0,0,0,0,0];
export const newFlingState=()=>({objects:flingPlacements.map(initialProp),holds:{},dolls:{},guards:{},joints:[],hits:0,pulse:0,clock:0});
const baseMaterial=new Material({friction:.77,restitution:.99});
const materials=new Map();
const shapes=new Map();
function shapeFor(type){
  if(shapes.has(type.id)) return shapes.get(type.id);
  const [w,h,d]=type.size;
  let shape;
  if(['ball','balloon'].includes(type.model)) shape=new Sphere(w/2);
  else if(['drum','tire','cone','coil','plant','bucket','bin','buoy','canister','bobbin'].includes(type.model)){
    const top=type.model==='cone'?.04:w*.5;
    shape=new Cylinder(top,w*.5,h,12);
  }else shape=new Box(new Vec3(w/2,h/2,d/2));
  shapes.set(type.id,shape);
  return shape;
}
const dollParts=[
  {offset:[0,1.06,0],size:[.39,.49,.31],mass:5},
  {offset:[0,1.51,0],size:[.33,.35,.33],mass:1.35},
  {offset:[-.32,1.02,0],size:[.14,.43,.15],mass:.8},
  {offset:[.32,1.02,0],size:[.14,.43,.15],mass:.8},
  {offset:[-.112,.44,0],size:[.18,.58,.20],mass:1.35},
  {offset:[.112,.44,0],size:[.18,.58,.20],mass:1.35}
];
const dollMaterial=new Material({friction:.51,restitution:.16});
function startDoll(world,person){
  const data=dollParts.map(({offset})=>[person.x+offset[0],person.y+offset[1],person.z+offset[2],0,0,0,1,0,0,0,0,0,0]);
  return createDoll(world,data);
}
function createDoll(world,data){
  const limbs=data.map((row,i)=>{
    const part=dollParts[i];
    const body=new Body({mass:part.mass,position:vector(row.slice(0,3)),quaternion:new Quaternion(...row.slice(3,7)).normalize(),
      velocity:vector(row.slice(7,10)),angularVelocity:vector(row.slice(10,13)),
      material:dollMaterial,shape:new Box(vector(part.size).scale(.5)),linearDamping:.24,angularDamping:.60,
      collisionFilterGroup:8,collisionFilterMask:3});
    world.addBody(body);
    return body;
  });
  const pivots=[
    [[0,.27,0],[0,-.18,0]], [[-.23,.16,0],[.08,.20,0]],[[.23,.16,0],[-.08,.20,0]],
    [[-.112,-.30,0],[0,.32,0]],[[.112,-.30,0],[0,.32,0]]
  ];
  for(const [i,[axisA,axisB]] of pivots.entries()){
    world.addConstraint(new ConeTwistConstraint(limbs[0],limbs[i+1],{
      pivotA:vector(axisA),pivotB:vector(axisB),axisA:up,axisB:up,
      angle:i===0?.45:.96,twistAngle:i===0?.45:.69,maxForce:500,collideConnected:false
    }));
  }
  return limbs;
}
const bodyRow=body=>[...tuple(body.position),...tuple(body.quaternion),...tuple(body.velocity),...tuple(body.angularVelocity)];
export function runFling(state,elapsed,now,commands,player,peers=[]){
  const world=new World({gravity:new Vec3(0,-17,0),allowSleep:true});
  world.broadphase=new SAPBroadphase(world);
  world.solver.iterations=8;
  for(const bounds of staticBodies){
    world.addBody(new Body({mass:0,material:baseMaterial,position:vector(bounds.position),
      shape:new Box(vector(bounds.extents)),collisionFilterGroup:1}));
  }
  const bodies=flingPlacements.map((placement,id)=>{
    const {type}=placement;
    const data=state.objects[id]??initialProp(placement);
    if(!materials.has(type.id)) materials.set(type.id,new Material({friction:type.friction,restitution:type.bounce}));
    const body=new Body({mass:type.mass,material:materials.get(type.id),shape:shapeFor(type),
      position:vector(data.slice(0,3)),quaternion:new Quaternion(...data.slice(3,7)).normalize(),
      velocity:vector(data.slice(7,10)),angularVelocity:vector(data.slice(10,13)),
      linearDamping:.18,angularDamping:.35,sleepSpeedLimit:.37,sleepTimeLimit:1.8,collisionFilterGroup:2});
    body.flingID=id;
    world.addBody(body);
    if(data[13]) body.sleep();
    body.quiet=data[14]??0;
    return body;
  });
  const holds=state.holds;
  const dolls=new Map();
  const nowState=state.dolls??={};
  const guards=state.guards??={};
  const recovered={};
  for(const [id,doll] of Object.entries(nowState)){
    if(doll.until>now){
      dolls.set(id,createDoll(world,doll.parts));
    }else{
      for(const [owner,hold] of Object.entries(holds)) if(hold.id===id) delete holds[owner];
      const [x,y,z]=doll.parts[0];
      recovered[id]=[x,Math.max(0,y-.57),z];
      guards[id]=now+3300;
      delete nowState[id];
    }
  }
  for(const [id,until] of Object.entries(guards)) if(until<=now) delete guards[id];
  const proxies=[];
  for(const peer of peers){
    if(peer.id===player.id||peer.flingSafe!==false||dolls.has(peer.id)||guards[peer.id]||
      now-peer.started<3300||now-(peer.flingActiveAt??peer.started)>45000||flingSafe(peer.x,peer.z)) continue;
    const proxy=new Body({mass:0,type:Body.KINEMATIC,position:new Vec3(peer.x,peer.y+.84,peer.z),
      shape:new Box(new Vec3(.30,.82,.235)),collisionFilterGroup:4,collisionFilterMask:1,collisionResponse:false});
    proxy.flingPeer=peer;
    world.addBody(proxy);
    proxies.push(proxy);
  }
  const getBody=id=>typeof id==='string'?dolls.get(id)?.[0]:bodies[id];
  const active=id=>Object.values(holds).some(hold=>hold.id===id);
  const leave=()=>{delete holds[player.id];};
  for(const [owner,hold] of Object.entries(holds)) if(now-hold.at>tune.holdMs||!getBody(hold.id)) delete holds[owner];
  if(holds[player.id]){
    const hold=holds[player.id];
    hold.eye=[player.x,player.y+1.49,player.z];
    hold.at=now;
  }
  const joints=new Map();
  const pairKey=(a,b)=>Math.min(a,b)+':'+Math.max(a,b);
  const connect=([a,b,v1,v2])=>{
    const constraint=new PointToPointConstraint(bodies[a],vector(v1),bodies[b],vector(v2),850);
    constraint.collideConnected=true;
    world.addConstraint(constraint);
    joints.set(pairKey(a,b),{constraint,row:[a,b,v1,v2]});
  };
  for(const link of state.joints) connect(link);
  const disconnect=key=>{
    const link=joints.get(key);
    if(!link) return;
    world.removeConstraint(link.constraint);
    joints.delete(key);
  };
  const changed={};
  const eye=()=>new Vec3(player.x,player.y+1.49,player.z);
  const ray=(position,direction,length,mask)=>{
    const hit=new RaycastResult();
    world.raycastClosest(position,position.vadd(direction.scale(length)),{collisionFilterMask:mask,checkCollisionResponse:false},hit);
    return hit;
  };
  for(const [event,value] of commands){
    const hold=holds[player.id];
    if(event==='leave'||event==='drop'){leave();continue;}
    if(event==='escape'){
      if(dolls.has(player.id)){
        nowState[player.id].until=Math.min(nowState[player.id].until,now+240);
        for(const [owner,hold] of Object.entries(holds)) if(hold.id===player.id) delete holds[owner];
      }
      continue;
    }
    if(dolls.has(player.id)) continue;
    if(event==='grab'&&!hold&&validFlingAim(value)){
      const hit=ray(eye(),aimDirection(value),tune.reach,7);
      const candidate=hit.body?.flingPeer;
      let id=hit.body?.flingID;
      if(candidate&&hit.distance<11&&!dolls.has(candidate.id)&&!player.flingSafe&&!flingSafe(player.x,player.z)){
        id=candidate.id;
        delete holds[id];
        const parts=startDoll(world,candidate);
        dolls.set(id,parts);
        nowState[id]={parts:parts.map(bodyRow),until:now+3100};
        world.removeBody(hit.body);
      }
      if(id==null||active(id)){changed.problem=id==null?'잡기 범위에 있는 물체를 조준하세요.':'다른 플레이어가 잡고 있어요.';continue;}
      const pivot=getBody(id).pointToLocalFrame(hit.hitPointWorld);
      holds[player.id]={id,pivot:tuple(pivot),eye:eye().toArray(),aim:value,length:clamp(hit.distance,tune.minLength,tune.maxLength),at:now};
      changed.grab=typeof id==='number';
      if(changed.grab){
        const floor=flingPlacements[id].type.size[1]/2;
        if(bodies[id].position.y>floor+1&&Math.abs(bodies[id].velocity.y)>1.5) changed.air=true;
        if(bodies[id].mass>=15) changed.heavy=true;
      }
      continue;
    }
    if(!hold) continue;
    const body=getBody(hold.id);
    if(!body){leave();continue;}
    if(event==='aim'&&Array.isArray(value)&&validFlingAim(value[0])&&Number.isFinite(value[1])){
      hold.aim=value[0];
      hold.length=clamp(value[1],tune.minLength,tune.maxLength);
      const rotation=value[2];
      if(Array.isArray(rotation)&&rotation.length===2&&rotation.every(Number.isFinite)){
        body.angularVelocity.x=clamp(body.angularVelocity.x+clamp(rotation[1],-.6,.6)*6,-8,8);
        body.angularVelocity.y=clamp(body.angularVelocity.y+clamp(rotation[0],-.6,.6)*6,-8,8);
      }
    }
    if(event==='throw'&&validFlingAim(value)){
      const speed=clamp(24/(body.mass**.33),7.9,23);
      const impulse=aimDirection(value).scale(body.mass*speed);
      body.applyImpulse(impulse,body.vectorToWorldFrame(vector(hold.pivot)));
      bounded(body.velocity,tune.maxSpeed);
      bounded(body.angularVelocity,tune.maxSpin);
      leave();
      changed.throw=typeof hold.id==='number';
    }
    if(typeof hold.id!=='number') continue;
    if(event==='unlink'){
      for(const [key,{row}] of joints) if(row[0]===hold.id||row[1]===hold.id) disconnect(key);
    }
    if(event==='link'&&joints.size<18){
      const near=bodies.filter(other=>other!==body&&!active(other.flingID)&&!joints.has(pairKey(hold.id,other.flingID)))
        .map(other=>[other,body.position.distanceTo(other.position)]).filter(([,d])=>d<2.25).sort((a,b)=>a[1]-b[1])[0];
      if(!near){changed.problem='연결할 물체를 옆에 놓으세요.';continue;}
      const other=near[0];
      const point=body.position.vadd(other.position).scale(.5);
      connect([hold.id,other.flingID,tuple(body.pointToLocalFrame(point)),tuple(other.pointToLocalFrame(point))]);
      body.wakeUp();other.wakeUp();
      changed.link=true;
    }
  }
  for(const proxy of proxies) if(proxy.world) world.removeBody(proxy);
  const materialSound=[];
  for(const body of bodies) body.addEventListener('collide',event=>{
    const speed=Math.abs(event.contact.getImpactVelocityAlongNormal());
    if(speed>2.8&&materialSound.length<6) materialSound.push([body.flingID,quantize(speed)]);
    if(event.body===world.bodies[5]&&speed>6.5&&now-state.pulse>400){state.hits++;state.pulse=now;}
  });
  const holdList=Object.values(holds);
  state.clock+=Math.min(.18,Math.max(0,elapsed));
  while(state.clock>=tune.step){
    for(const hold of holdList){
      const body=getBody(hold.id),origin=vector(hold.eye),direction=aimDirection(hold.aim);
      const stop=ray(origin,direction,hold.length,1);
      const reach=stop.hasHit?Math.max(.5,stop.distance-.42):hold.length;
      const desired=origin.vadd(direction.scale(reach));
      desired.y=Math.min(desired.y,22);
      const r=body.vectorToWorldFrame(vector(hold.pivot));
      const pivot=body.position.vadd(r);
      const velocity=body.angularVelocity.cross(r).vadd(body.velocity);
      const force=desired.vsub(pivot).scale(102).vsub(velocity.scale(14));
      force.y+=body.mass*17*.83;
      body.applyForce(bounded(force,230+body.mass*38),r);
    }
    for(const body of bodies){
      const type=flingPlacements[body.flingID].type;
      const {x,y,z}=body.position;
      if(type.id==='balloon'&&y<9) body.applyForce(up.scale(9.3));
      for(const {key,x:dx,z:dz,r} of flingDevices){
        if(y>10||Math.hypot(x-dx,z-dz)>r) continue;
        if(key==='spring'&&body.velocity.y<1&&y<1.55){body.velocity.y=10+5/body.mass;body.wakeUp();}
        if(key==='fan') body.applyForce(new Vec3(body.mass*18,body.mass*13,0));
        if(key==='low') body.applyForce(up.scale(body.mass*15.6));
        if(key==='magnet'&&type.surface==='metal'&&y<3.5){
          if(Math.hypot(x-dx,z-dz)>.25) body.wakeUp();
          const force=new Vec3(dx-x,0,dz-z).scale(body.mass*5);
          body.applyForce(bounded(force,body.mass*15));
        }
        if(key==='airbrake'&&y<4){
          body.applyForce(bounded(body.velocity.scale(-2.8*body.mass),body.mass*26));
          body.applyTorque(bounded(body.angularVelocity.scale(-1.3*body.mass),body.mass*15));
        }
        if(key==='vortex'&&y<6){
          body.wakeUp();
          const radius=new Vec3(x-dx,0,z-dz);
          body.applyForce(bounded(new Vec3(-radius.z-radius.x*.35,7,radius.x-radius.z*.35).scale(body.mass*2),body.mass*18));
        }
        if(key==='belt'&&y<2.8) body.applyForce(new Vec3(body.mass*4,0,body.mass*8.2));
        if(key==='float'&&y<2.6) body.applyForce(new Vec3(-body.velocity.x*.7,body.mass*(y<.8?23:15),-body.velocity.z*.7));
      }
      bounded(body.velocity,tune.maxSpeed);bounded(body.angularVelocity,tune.maxSpin);
    }
    for(const parts of dolls.values()) for(const body of parts){
      bounded(body.velocity,30);bounded(body.angularVelocity,13);
    }
    world.step(tune.step);
    state.clock-=tune.step;
  }
  for(const body of bodies){
    const id=body.flingID;
    const broken=![...body.position.toArray(),...body.velocity.toArray(),...body.quaternion.toArray()].every(Number.isFinite)||
      Math.abs(body.position.x)>flingBounds.x+3||Math.abs(body.position.z)>flingBounds.z+3||body.position.y< -2||body.position.y>44;
    if(!broken) continue;
    for(const [owner,hold] of Object.entries(holds)) if(hold.id===id) delete holds[owner];
    for(const [key,{row}] of joints) if(row[0]===id||row[1]===id) disconnect(key);
    const original=flingPlacements[id];
    body.position.set(original.x,original.type.size[1]/2+.04,original.z);
    body.velocity.setZero();body.angularVelocity.setZero();body.quaternion.set(0,0,0,1);
    body.quiet=0;
  }
  state.objects=bodies.map(body=>{
    const moving=body.velocity.lengthSquared()+body.angularVelocity.lengthSquared();
    const quiet=moving<.032&&!active(body.flingID)?Math.min(2500,body.quiet+elapsed*1000):0;
    return [...bodyRow(body),Number(quiet>1800),quantize(quiet)];
  });
  for(const [id,parts] of dolls){
    const [x,y,z]=parts[0].position.toArray();
    if(![x,y,z].every(Number.isFinite)||Math.abs(x)>flingBounds.x+2||Math.abs(z)>flingBounds.z+2||y<-.7||y>35){
      for(const [owner,hold] of Object.entries(holds)) if(hold.id===id) delete holds[owner];
      recovered[id]=[0,0,20];guards[id]=now+3300;delete nowState[id];
    }else nowState[id].parts=parts.map(bodyRow);
  }
  state.joints=[...joints.values()].map(link=>link.row);
  return {state,changed,materialSound,recovered};
}
