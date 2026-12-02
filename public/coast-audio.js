import {coastShore} from './world.js';

const fade=(distance,range)=>{
  const t=Math.max(0,1-distance/range);
  return t*t*(3-2*t);
};

export function coastSoundLevels(x,z){
  const surf=Math.abs(x-coastShore(z)+4);
  const pier=Math.hypot(Math.max(0,174-x,x-224),z-112);
  return {wave:.21*fade(surf,85),bird:.13*fade(surf,64),
    boat:.13*fade(pier,48),rope:.19*fade(pier,34)};
}

export function bindCoastAudio(button){
  const Audio=window.AudioContext??window.webkitAudioContext;
  let enabled=localStorage.getItem('orbit-environment-audio')!=='off';
  let context,master,wave,boat,bird,rope,nextBird=0,nextRope=0;
  let active=false,lastUpdate=-Infinity;

  function label(){
    button.textContent='환경음 '+(enabled?'켜짐':'꺼짐');
    button.setAttribute('aria-pressed',String(enabled));
  }
  function noise(seconds,filter,frequency,destination,loop){
    const source=context.createBufferSource();
    const samples=context.createBuffer(1,Math.floor(context.sampleRate*seconds),context.sampleRate);
    const channel=samples.getChannelData(0);
    for(let i=0;i<channel.length;i++) channel[i]=Math.random()*2-1;
    const tone=context.createBiquadFilter();
    tone.type=filter;
    tone.frequency.value=frequency;
    source.buffer=samples;
    source.loop=loop;
    source.connect(tone).connect(destination);
    source.start();
  }
  function gain(destination,value){
    const node=context.createGain();
    node.gain.value=value;
    node.connect(destination);
    return node;
  }
  function oscillator(type,frequency,destination){
    const node=context.createOscillator();
    node.type=type;
    node.frequency.value=frequency;
    node.connect(destination);
    node.start();
    return node;
  }
  function unlock(){
    if(!Audio||!enabled||!active) return;
    if(!context){
      context=new Audio();
      master=gain(context.destination,0);
      wave=gain(master,0); boat=gain(master,0); bird=gain(master,0); rope=gain(master,0);
      const swell=gain(wave,.57);
      noise(4,'lowpass',590,swell,true);
      oscillator('sine',.19,gain(swell.gain,.36));
      oscillator('triangle',43,gain(boat,.29));
      oscillator('sine',57,gain(boat,.16));
      noise(2,'lowpass',135,gain(boat,.42),true);
    }
    context.resume().catch(()=>{});
    master.gain.setTargetAtTime(1,context.currentTime,.12);
  }
  function mute(){
    if(context) master.gain.setTargetAtTime(0,context.currentTime,.07);
  }
  function call(when){
    for(let i=0;i<3;i++){
      const t=when+i*.16;
      const envelope=gain(bird,0);
      const voice=context.createOscillator();
      voice.type='triangle';
      voice.connect(envelope);
      voice.frequency.setValueAtTime(970+i*62,t);
      voice.frequency.linearRampToValueAtTime(1460-i*72,t+.065);
      voice.frequency.exponentialRampToValueAtTime(820,t+.145);
      envelope.gain.setValueAtTime(0,t);
      envelope.gain.linearRampToValueAtTime(.5,t+.035);
      envelope.gain.exponentialRampToValueAtTime(.001,t+.15);
      voice.start(t);
      voice.stop(t+.16);
      voice.onended=()=>envelope.disconnect();
    }
  }
  function creak(t){
    const envelope=gain(rope,0);
    const voice=oscillator('triangle',190,envelope);
    voice.frequency.exponentialRampToValueAtTime(72,t+.38);
    envelope.gain.linearRampToValueAtTime(.31,t+.055);
    envelope.gain.exponentialRampToValueAtTime(.001,t+.42);
    noise(.42,'bandpass',610,envelope,false);
    voice.stop(t+.43);
    voice.onended=()=>envelope.disconnect();
  }
  button.disabled=!Audio;
  button.onclick=()=>{
    enabled=!enabled;
    localStorage.setItem('orbit-environment-audio',enabled?'on':'off');
    if(enabled) unlock(); else mute();
    label();
  };
  label();
  addEventListener('pointerdown',unlock);
  addEventListener('keydown',unlock);
  return {
    active(value){active=value;if(!active) mute();},
    update(player,time){
      if(!active||!enabled||!context||time-lastUpdate<100) return;
      lastUpdate=time;
      const t=context.currentTime;
      const levels=player.secretArea?{wave:0,boat:0,bird:0,rope:0}:coastSoundLevels(player.x,player.z);
      for(const [node,level] of [[wave,levels.wave],[boat,levels.boat],[bird,levels.bird],[rope,levels.rope]]){
        node.gain.setTargetAtTime(level,t,.19);
      }
      if(levels.bird>.017&&t>=nextBird){call(t);nextBird=t+5+Math.random()*6;}
      if(levels.rope>.015&&t>=nextRope){creak(t);nextRope=t+2+Math.random()*4;}
    }
  };
}
