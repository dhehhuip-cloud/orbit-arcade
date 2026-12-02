import * as T from './three.js';

export function addAvatarLimbs(shell,box,color){
  const legs=[],arms=[];
  for(const side of [-1,1]){
    const hip=new T.Group(),knee=new T.Group(),shoulder=new T.Group();
    hip.position.set(side*.17,.46,0);
    knee.position.y=-.23;
    shoulder.position.set(side*.43,1.06,0);
    shell.add(hip,shoulder);
    hip.add(knee);
    const limb=(parent,radius,length,y,tint)=>{
      const tube=new T.Mesh(new T.CapsuleGeometry(radius,length,4,8),new T.MeshStandardMaterial({color:tint}));
      tube.position.y=y;
      parent.add(tube);
    };
    limb(hip,.124,.024,-.12,0x272946);
    limb(knee,.105,.036,-.115,0x272946);
    limb(shoulder,.102,.35,-.251,color);
    limb(shoulder,.076,.023,-.49,0xf7dfc7);
    legs.push({hip,knee});
    arms.push(shoulder);
  }
  const rod=new T.Group();
  rod.position.set(0,-.55,.02);
  arms[1].add(rod);
  const shaft=box(rod,0,.07,.76,.038,.038,1.62,0x79533e);
  shaft.rotation.x=-.085;
  box(rod,-.067,.074,.21,.12,.10,.19,0x606d78);
  rod.visible=false;
  const cup=new T.Group();
  cup.position.set(0,-.535,.17);
  const ceramic=new T.MeshStandardMaterial({color:0xe0b18c,roughness:.3});
  const drink=new T.Mesh(new T.CylinderGeometry(.071,.058,.116,12),ceramic);
  const rim=new T.Mesh(new T.TorusGeometry(.069,.008,5,12),ceramic);
  rim.position.y=.059;
  rim.rotation.x=Math.PI/2;
  cup.add(drink,rim);
  arms[1].add(cup);
  cup.visible=false;
  const bite=new T.Mesh(new T.CylinderGeometry(.082,.091,.046,7),new T.MeshStandardMaterial({color:0xc89354,roughness:.91}));
  bite.position.copy(cup.position);
  bite.visible=false;
  arms[1].add(bite);
  return {legs,arms,rod,cup,bite};
}

const clamp=T.MathUtils.clamp;

export function animateAvatar(avatar,pose,now,dt,speed,partner,sharedTime){
  const {shell,legs,arms,rod,cup,bite,stride,strideStrength}=avatar;
  const pedaling=pose.ride>0&&pose.ride<4;
  const landing=pose.ground&&pose.landedAt?clamp((now-pose.landedAt)/260,0,1):1;
  const bend=Math.sin(Math.PI*landing)*.79;
  const flight=pose.ground||pose.ride||pose.passenger?0:1;
  const lift=flight*(.42+.58*clamp((pose.vy+4)/10,0,1));
  shell.rotation.x=flight*(.075+(pose.vy??0)*.014)-.11*bend;
  const seat=pose.seatAt?clamp((now-pose.seatAt)/230,0,1):1;
  const sit=pose.sitting?seat:pose.seatAt?1-seat:0;
  const cycle=avatar.pedal=(avatar.pedal??0)+speed*dt*1.27;
  shell.position.y=(pose.mode==='coast'?.07:.33)*sit+(pedaling?.22:0)-.18*bend;
  for(const [i,{hip,knee}] of legs.entries()){
    const gait=Math.sin(stride+i*Math.PI)*.53*strideStrength;
    hip.rotation.x=pedaling?-.94+.49*Math.sin(cycle+i*Math.PI):gait*(1-sit)-1.56*sit-.54*bend+lift*(i?-.69:-.95);
    knee.rotation.x=pedaling?1.15+.43*Math.cos(cycle+i*Math.PI):1.52*sit+bend+lift*(i?.82:1.13);
    arms[i].rotation.set(pedaling?-1.16:-gait*.53*(1-sit)-.27*sit-lift*(i?.83:.96),0,flight*(i?.19:-.19));
    arms[i].scale.y=1;
  }

  cup.visible=pose.heldItem!=null&&pose.heldItem<3&&!pose.ride&&!pose.passenger;
  bite.visible=pose.heldItem===3&&!pose.ride&&!pose.passenger;
  const useTime=pose.itemUseAt?now-pose.itemUseAt:Infinity;
  if(useTime>=0&&useTime<1700&&(cup.visible||bite.visible)){
    const raise=T.MathUtils.smoothstep(useTime,0,430)*(1-T.MathUtils.smoothstep(useTime,1290,1700));
    arms[1].rotation.set(-2.15*raise,.42*raise,-.31*raise);
    cup.rotation.x=.35*raise;
    shell.rotation.x-=.09*raise;
    rod.visible=false;
    return false;
  }
  cup.rotation.x=0;
  const cast=pose.castAt?now-pose.castAt:Infinity;
  const reel=pose.reelAt?now-pose.reelAt:Infinity;
  rod.visible=false;
  if(cast>=0&&cast<15000||reel>=0&&reel<1150){
    rod.visible=true;
    arms[1].rotation.x=cast<520?-.72-Math.sin(cast/520*Math.PI)*1.38:
      reel<1150?-1.19+Math.sin(reel*.018)*.31:-1.04;
    arms[0].rotation.x=reel<1150?-.61+Math.sin(reel*.018+1.4)*.37:-.25;
    return false;
  }

  const high=pose.highFive&&partner?sharedTime-pose.highFive.at:Infinity;
  if(!pose.sitting&&!pose.ride&&!pose.passenger&&high>=0&&high<1250){
    const reach=clamp(Math.min(high/280,(1250-high)/440),0,1);
    const facing=Math.atan2(partner.x-pose.x,partner.z-pose.z);
    const delta=facing-avatar.root.rotation.y;
    avatar.root.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*17));
    const distance=Math.hypot(partner.x-pose.x,partner.z-pose.z);
    arms[1].rotation.set(-1.9*reach,-.24*reach,-.48*reach);
    arms[1].scale.y=1+reach*clamp((distance-.95)*.69,-.2,1.1);
    return true;
  }

  const elapsed=pose.gesture?now-pose.gesture.at:Infinity;
  if(elapsed>=0&&elapsed<1700&&pose.gesture.kind==='wave'){
    const amount=clamp(Math.min(elapsed/220,(1700-elapsed)/270),0,1);
    arms[1].rotation.set(-2.8*amount,0,amount*(.55+.27*Math.sin(elapsed*.023)));
  }
  if(elapsed>=0&&elapsed<7000&&pose.gesture.kind==='photo'){
    const amount=clamp(Math.min(elapsed/250,(7000-elapsed)/350),0,1);
    arms[0].rotation.set(-.48*amount,0,-.75*amount);
    arms[1].rotation.set(-2.4*amount,0,.83*amount);
  }
  return false;
}
