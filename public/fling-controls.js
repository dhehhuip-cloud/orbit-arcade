import {flingTuning,flingSafe,flingStatic} from './fling-map.js';
import * as T from './three.js';

export function bindFlingControls(socket,{viewport,enabled,player,identity,angles,view}){
  const hud=document.getElementById('fling-hud');
  const action=document.getElementById('fling-action');
  const label=document.getElementById('fling-label');
  const escape=document.getElementById('fling-safe');
  const stats=document.getElementById('fling-stats');
  const direction=new T.Vector3(),eye=new T.Vector3(),at=new T.Vector3(),prediction=new T.Vector3(),pivotWorld=new T.Vector3(),size=new T.Vector3(),localRay=new T.Ray();
  const hit=new T.Vector3(),bounds=new T.Box3(),inverse=new T.Quaternion();
  const holdActions=['fling-throw','fling-near','fling-far','fling-rotate','fling-link','fling-unlink'].map(id=>document.getElementById(id));
  let state,rotation=false,turn=[0,0],range=6,nextSend=0,tap,hover,lastHold=null,lastInspect=0,active=false,soundTime=0,audio,pendingGrab;
  function effect(frequency,duration=.11,power=.13){
    if(!audio||audio.state!=='running') return;
    power*=Number(localStorage.getItem('fling-volume')??80)/100;
    if(power<.002) return;
    const envelope=audio.createGain(),tone=audio.createOscillator();
    tone.type='triangle';tone.frequency.setValueAtTime(frequency,audio.currentTime);
    tone.frequency.exponentialRampToValueAtTime(frequency*.49,audio.currentTime+duration);
    envelope.gain.setValueAtTime(power,audio.currentTime);
    envelope.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);
    tone.connect(envelope).connect(audio.destination);
    tone.onended=()=>{tone.disconnect();envelope.disconnect();};
    tone.start();tone.stop(audio.currentTime+duration);
  }
  function unlock(){
    const Audio=window.AudioContext??window.webkitAudioContext;
    if(Audio&&!audio) audio=new Audio();
    audio?.resume().catch(()=>{});
  }
  const hold=()=>state?.holds[identity()];
  const aim=()=>{const [yaw,pitch]=angles();return [Math.atan2(Math.sin(yaw),Math.cos(yaw)),pitch];};
  function send(action,value){if(enabled()) return socket.emit('fling-'+action,value);}
  function toggle(){
    if(!enabled()) return;
    unlock();
    if(hold()) send('drop');
    else {
      const p=player();
      const target=p?inspect(p):null;
      if(send('grab',aim())&&target){
        pendingGrab={target,until:performance.now()+420};
        label.textContent=target.type.name+' · 잡는 중…';
      }
    }
  }
  function throwProp(){if(hold()) send('throw',aim());}
  function changeDistance(n){
    if(!hold()||!enabled())return false;
    range=T.MathUtils.clamp(range+n,flingTuning.minLength,flingTuning.maxLength);
    nextSend=0;
    return true;
  }
  function rotate(){
    if(!hold()) return;
    rotation=!rotation;
    document.getElementById('fling-rotate').setAttribute('aria-pressed',String(rotation));
  }
  const gestures={
    'fling-action':toggle,'fling-throw':throwProp,'fling-near':()=>changeDistance(-1),
    'fling-far':()=>changeDistance(1),'fling-rotate':rotate,'fling-link':()=>send('link'),
    'fling-unlink':()=>send('unlink'),'fling-safe':()=>send(player()?.flingRecover?'escape':'safe')
  };
  for(const [id,fn] of Object.entries(gestures)) document.getElementById(id).onclick=fn;
  hud.addEventListener('contextmenu',event=>event.preventDefault());
  hud.addEventListener('selectstart',event=>event.preventDefault());
  viewport.addEventListener('pointerdown',event=>{
    if(!enabled()||event.pointerType==='touch') return;
    if(event.button===2){event.preventDefault();throwProp();}
    if(event.button===0&&document.pointerLockElement!==viewport) tap=[event.pointerId,event.clientX,event.clientY,0];
  });
  viewport.addEventListener('pointermove',event=>{
    if(tap&&event.pointerId===tap[0]) tap[3]+=Math.hypot(event.movementX,event.movementY);
  });
  viewport.addEventListener('pointerup',event=>{
    if(event.pointerId===tap?.[0]&&tap[3]<7&&Math.hypot(event.clientX-tap[1],event.clientY-tap[2])<7) toggle();
    tap=null;
  });
  viewport.addEventListener('pointercancel',()=>{tap=null;});
  viewport.addEventListener('contextmenu',event=>{if(active) event.preventDefault();});
  document.addEventListener('mousedown',event=>{
    if(document.pointerLockElement!==viewport||!enabled())return;
    if(event.button===0)toggle();
    if(event.button===2&&!viewport.contains(event.target))throwProp();
  });
  socket.on('fling-state',packet=>{
    if(!active||state&&state.scope===packet.scope&&packet.revision<state.revision)return;
    state=packet;
    view()?.receive(packet);
    const current=hold()?.id??null;
    if(current!==null) pendingGrab=null;
    if(current!==lastHold){
      effect(current===null?250:580);
      if(current!==null) range=hold().length;
      else{rotation=false;document.getElementById('fling-rotate').setAttribute('aria-pressed','false');}
      lastHold=current;
    }
    const now=performance.now();
    const p=player();
    if(p&&packet.sounds.length&&now>soundTime){
      const [id,speed]=packet.sounds[0];
      const prop=view()?.objects[id];
      if(prop){
        const {x,z}=prop.mesh.position,dist=Math.hypot(x-p.x,z-p.z);
        if(dist<22){
          const frequencies={metal:182,wood:125,rubber:280,plastic:226,fabric:92,ice:330};
          effect(frequencies[prop.type.surface],.15,Math.min(.15,speed*.015)/(1+dist*.3));
          soundTime=now+140;
        }
      }
    }
  });
  function directionAt(target,[yaw,pitch]){
    return target.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
  }
  function inspect(p){

    const geometry=view();
    if(!geometry) return null;
    eye.set(p.x,p.y+1.49,p.z);
    directionAt(direction,aim());
    const ray=new T.Ray(eye,direction);
    let distance=flingTuning.reach,result=null;
    for(const [x,y,z,w,h,d] of flingStatic){
      size.set(w/2,h/2,d/2);at.set(x,y,z);
      bounds.min.copy(at).sub(size);bounds.max.copy(at).add(size);
      if(ray.intersectBox(bounds,hit)) distance=Math.min(distance,hit.distanceTo(eye));
    }
    for(const object of geometry.objects){
      inverse.copy(object.mesh.quaternion).invert();
      localRay.origin.copy(eye).sub(object.mesh.position).applyQuaternion(inverse);
      localRay.direction.copy(direction).applyQuaternion(inverse);
      size.set(...object.type.size).multiplyScalar(.5);
      bounds.min.copy(size).negate();bounds.max.copy(size);
      const cursor=localRay.intersectBox(bounds,hit);
      if(!cursor) continue;
      const d=cursor.distanceTo(localRay.origin);
      if(d<distance){distance=d;result=object;}
    }
    return result;
  }
  return {
    enter(playing){
      active=playing;hud.hidden=!playing;state=undefined;rotation=false;lastHold=null;hover=null;turn=[0,0];pendingGrab=null;
      if(!playing&&audio){audio.close().catch(()=>{});audio=null;}
    },
    key(code){
      if(!enabled())return false;
      if(code==='KeyR'){rotate();return true;}
      if(code==='KeyE'){toggle();return true;}
      if(code==='KeyB'){send('link');return true;}
      if(code==='KeyN'){send('unlink');return true;}
      if(code==='KeyG'){send('escape');return true;}
      return false;
    },
    changeDistance,
    revision:()=>state?.revision,
    rotateDelta(x,y){
      if(!rotation||!hold()||!enabled())return false;
      turn[0]=T.MathUtils.clamp(turn[0]+x*.006,-.6,.6);
      turn[1]=T.MathUtils.clamp(turn[1]+y*.006,-.6,.6);
      return true;
    },
    draw(p,now,dt){
      if(!active||!p)return;
      const current=hold();
      const engaged=enabled();
      const angles=engaged&&current?aim():null;
      eye.set(p.x,p.y+1.49,p.z);
      prediction.set(0,0,0);
      if(angles&&typeof current.id==='number'){
        directionAt(direction,angles);
        const object=view()?.objects[current.id];
        const pose=state?.objects[current.id];
        if(object&&pose){
          inverse.set(pose[3],pose[4],pose[5],pose[6]);
          pivotWorld.fromArray(current.pivot).applyQuaternion(inverse);
          pivotWorld.x+=pose[0];pivotWorld.y+=pose[1];pivotWorld.z+=pose[2];
          prediction.copy(eye).addScaledVector(direction,range).sub(pivotWorld).clampLength(0,1.7);
        }
        if(flingStatic.some(([x,y,z,w,h,d])=>{
          size.set(w/2,h/2,d/2);at.set(x,y,z);
          bounds.min.copy(at).sub(size);bounds.max.copy(at).add(size);
          return localRay.set(eye,direction).intersectBox(bounds,hit)&&hit.distanceTo(eye)<range+.45;
        })) prediction.set(0,0,0);
      }
      if(pendingGrab&&now>=pendingGrab.until) pendingGrab=null;
      view()?.render(dt,now,eye,identity(),current?.id,prediction,pendingGrab?.target);
      if(angles&&now>nextSend){
        if(send('aim',[angles,range,turn])) {nextSend=now+50;turn=[0,0];}
      }
      if(now<lastInspect+55)return;
      lastInspect=now;
      const target=enabled()&&!current?inspect(p):null;
      if(target!==hover){view()?.highlight(target);hover=target;}
      const text=p.flingRecover?'잡혔어요 · G로 탈출':current?rotation?'회전 중 · R로 조준 복귀':view()?.objects[current.id]?.type.name??'플레이어':
        pendingGrab?pendingGrab.target.type.name+' · 잡는 중…':target?target.type.name+' · 잡기 [E]':'가까운 물체를 조준하세요';
      label.textContent!==text&&(label.textContent=text);
      action.textContent=current?'놓기':'잡기';
      for(const button of holdActions) button.disabled=!current;
      escape.textContent=p.flingRecover?'탈출 [G]':p.flingSafe?'안전 모드 켜짐':'안전 모드 꺼짐';
      escape.setAttribute('aria-pressed',String(p.flingSafe));
      stats.textContent=flingSafe(p.x,p.z)?'보호 구역':(state?.hits??0)+'회 표적 명중';
    }
  };
}

export function bindFlingStick(control){
  const knob=control.firstElementChild;
  const axis={x:0,y:0};
  let pointer=null;
  function release(){
    const id=pointer;
    pointer=null;
    axis.x=axis.y=0;
    knob.style.transform='';
    if(id!==null&&control.hasPointerCapture(id)) control.releasePointerCapture(id);
  }
  function update(event){
    const bounds=control.getBoundingClientRect(),radius=bounds.width*.31;
    const dx=event.clientX-(bounds.left+bounds.width/2),dy=event.clientY-(bounds.top+bounds.height/2);
    const length=Math.max(radius,Math.hypot(dx,dy));
    axis.x=dx/length;axis.y=dy/length;
    knob.style.transform='translate('+axis.x*radius+'px,'+axis.y*radius+'px)';
  }
  control.addEventListener('pointerdown',event=>{
    if(pointer!==null||event.button!==0) return;
    event.preventDefault();
    pointer=event.pointerId;
    control.setPointerCapture(pointer);
    update(event);
  });
  control.addEventListener('pointermove',event=>{
    if(event.pointerId===pointer) update(event);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture']) control.addEventListener(type,event=>{
    if(event.pointerId===pointer) release();
  });
  for(const type of ['contextmenu','selectstart','dragstart']) control.addEventListener(type,event=>event.preventDefault());
  return {axis,release};
}
