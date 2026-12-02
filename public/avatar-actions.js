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
    box(hip,0,-.115,0,.25,.235,.35,0x272946);
    box(knee,0,-.115,0,.23,.235,.33,0x272946);
    box(shoulder,0,-.251,0,.17,.50,.265,color);
    box(shoulder,0,-.52,0,.16,.105,.245,0xf7dfc7);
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
  return {legs,arms,rod};
}

const clamp=T.MathUtils.clamp;

export function animateAvatar(avatar,pose,now,dt,speed,partner,sharedTime){
  const {shell,legs,arms,rod,stride,strideStrength}=avatar;
  const pedaling=pose.ride>0&&pose.ride<4;
  const landing=pose.ground&&pose.landedAt?clamp((now-pose.landedAt)/260,0,1):1;
  const bend=Math.sin(Math.PI*landing)*.79;
  const seat=pose.seatAt?clamp((now-pose.seatAt)/230,0,1):1;
  const sit=pose.sitting?seat:pose.seatAt?1-seat:0;
  const cycle=avatar.pedal=(avatar.pedal??0)+speed*dt*1.27;
  shell.position.y=(pose.mode==='coast'?.07:.33)*sit+(pedaling?.22:0)-.18*bend;
  for(const [i,{hip,knee}] of legs.entries()){
    const gait=Math.sin(stride+i*Math.PI)*.53*strideStrength;
    hip.rotation.x=pedaling?-.94+.49*Math.sin(cycle+i*Math.PI):gait*(1-sit)-1.56*sit-.54*bend;
    knee.rotation.x=pedaling?1.15+.43*Math.cos(cycle+i*Math.PI):1.52*sit+bend;
    arms[i].rotation.set(pedaling?-1.16:-gait*.53*(1-sit)-.27*sit,0,0);
    arms[i].scale.y=1;
  }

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
