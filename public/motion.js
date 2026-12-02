const blend=(a,b,t)=>a+(b-a)*t;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const angleDelta=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
const maxPrediction=240;

export function createMotionClock(){
  const offsets=[];
  let offset=0;
  return {
    observe(serverTime,arrival){
      if(!Number.isFinite(serverTime)) return;
      offsets.push(serverTime-arrival);
      if(offsets.length>12) offsets.shift();
      offset=Math.max(...offsets);
    },
    now(time){return offsets.length?time+offset:Date.now();},
    reset(){offsets.length=0;offset=0;}
  };
}

function changedPose(a,b){
  return a.mode!==b.mode||a.started!==b.started||a.sitting!==b.sitting||
    a.seat!==b.seat||a.secretArea!==b.secretArea||a.passenger!==b.passenger||a.ride!==b.ride;
}

function getPose(samples,time,out){
  let index=0;
  while(index+1<samples.length&&samples[index+1].sampledAt<=time) index++;
  const from=samples[index],to=samples[index+1];
  Object.assign(out,from);
  if(time<=from.sampledAt) return;
  const age=time-from.sampledAt;
  if(!to){
    if(from.won||from.sitting||from.passenger) return;
    const predict=Math.min(age,maxPrediction);
    // Let the avatar continue briefly, then ease to a stop while waiting for the server.
    const brake=Math.max(0,predict-100);
    const dt=(predict-brake*brake/(2*(maxPrediction-100)))/1000;
    const previous=samples[index-1];
    const span=previous?(from.sampledAt-previous.sampledAt)/1000:0;
    const useDifference=span>0&&span<=.32;
    out.x+=dt*(from.moveVx??(useDifference?(from.x-previous.x)/span:0));
    out.z+=dt*(from.moveVz??(useDifference?(from.z-previous.z)/span:0));
    if(!from.ground){
      const air=predict/1000;
      const predicted=from.y+from.vy*air-8*air*air;
      const ground=['coast','race','house','metro','explore'].includes(from.mode)
        ?samples.findLast(pose=>pose.ground)?.y:undefined;
      out.y=ground===undefined?predicted:Math.max(Math.min(ground,from.y),predicted);
    }
    return;
  }
  const span=to.sampledAt-from.sampledAt;
  const t=clamp(age/span,0,1);
  out.x=blend(from.x,to.x,t);
  out.y=blend(from.y,to.y,t);
  out.z=blend(from.z,to.z,t);
  out.heading=from.heading+angleDelta(from.heading,to.heading)*t;
  if(!from.ground&&!to.ground&&!from.passenger&&!to.passenger&&span<=320){
    const squared=t*t,cubed=squared*t,seconds=span/1000;
    out.y=(2*cubed-3*squared+1)*from.y+(cubed-2*squared+t)*seconds*from.vy+
      (-2*cubed+3*squared)*to.y+(cubed-squared)*seconds*to.vy;
  }
}

export function createRemoteMotion(){
  const samples=[];
  const current={},lastDrawn={},adjustment={x:0,y:0,z:0,heading:0};
  let latest,playhead,timeDrawn=false,delay=145,cadence=75,jitter=0,age=0,settle=100;
  const clearAdjustment=()=>Object.assign(adjustment,{x:0,y:0,z:0,heading:0});
  return {
    receive(pose,serverTime){
      if(!Number.isFinite(pose.sampledAt)||pose.sampledAt<(latest?.sampledAt??0)) return;
      const prior=latest;
      latest=pose;
      if(prior?.sampledAt===pose.sampledAt) return;
      const reset=prior&&changedPose(prior,pose);
      if(reset){
        samples.length=0;
        playhead=undefined;
        timeDrawn=false;
        clearAdjustment();
      }
      if(prior){
        const gap=clamp(pose.sampledAt-prior.sampledAt,32,560);
        jitter=blend(jitter,Math.abs(gap-cadence),.18);
        cadence=blend(cadence,gap,.2);
      }
      if(Number.isFinite(serverTime)){
        const freshness=clamp(serverTime-pose.sampledAt,0,540);
        age=prior?blend(age,freshness,freshness>age?.22:.14):freshness;
      }
      const target=clamp(age+cadence*.7+jitter*.55+18,78,520);
      delay=prior?blend(delay,target,target>delay?.34:.16):target;
      if(!reset){
        const template=prior??pose;
        for(const [sampledAt,x,y,z,heading,vy,ground] of pose.motionTrail??[]){
          if(sampledAt<pose.sampledAt&&sampledAt>(samples.at(-1)?.sampledAt??0)){
            samples.push({...template,sampledAt,x,y,z,heading,vy,ground:!!ground});
          }
        }
      }
      samples.push(pose);
      while(samples.length>32) samples.shift();
      if(timeDrawn){
        getPose(samples,playhead,current);
        adjustment.x=lastDrawn.x-current.x;
        adjustment.y=lastDrawn.y-current.y;
        adjustment.z=lastDrawn.z-current.z;
        adjustment.heading=angleDelta(current.heading,lastDrawn.heading);
        settle=clamp(72+Math.hypot(adjustment.x,adjustment.y,adjustment.z)*18,72,235);
      }
    },
    draw(now,frameMs,out){
      if(!samples.length) return now;
      const desired=now-delay;
      if(playhead===undefined||frameMs>500) {
        playhead=desired;
        clearAdjustment();
      }else{
        const correction=desired-playhead-frameMs;
        playhead+=frameMs*clamp(1+correction*.004,.56,1.44);
      }
      while(samples.length>2&&samples[1].sampledAt<=playhead-300) samples.shift();
      getPose(samples,playhead,out);
      const damping=Math.exp(-frameMs/settle);
      for(const axis of ['x','y','z','heading']){
        adjustment[axis]*=damping;
        out[axis]+=adjustment[axis];
      }
      out.highFive=latest.highFive;
      Object.assign(lastDrawn,out);
      timeDrawn=true;
      return playhead;
    },
    metrics(now){
      if(!latest) return null;
      return {age:Math.max(0,now-latest.sampledAt),delay,
        prediction:clamp((playhead??latest.sampledAt)-latest.sampledAt,0,maxPrediction)};
    }
  };
}

export function positionPassenger(out,driver){
  out.x=driver.x+Math.cos(driver.heading)*.78;
  out.y=driver.y+.12;
  out.z=driver.z-Math.sin(driver.heading)*.78;
  out.heading=driver.heading;
}
