import * as T from './three.js';
import {windCards} from './world.js';

export function windPostScene(stage){
  const bronze=new T.MeshStandardMaterial({color:0x8c704c,metalness:.46,roughness:.51});
  const paper=new T.MeshStandardMaterial({color:0xffedca,roughness:.81});
  const wood=new T.MeshStandardMaterial({color:0x392e29,roughness:.86});
  const post=new T.CylinderGeometry(.039,.058,.78,8);
  const trim=new T.CylinderGeometry(.115,.15,.065,12);
  const housing=new T.BoxGeometry(.37,.27,.23);
  const roof=new T.CylinderGeometry(.27,.27,.32,3);
  const panel=new T.BoxGeometry(.21,.124,.012);
  const seam=new T.BoxGeometry(.116,.011,.012);
  const marker=new T.OctahedronGeometry(.069);
  const paints=new Map();
  const stands=windCards.map(card=>{
    if(!paints.has(card.color)){
      paints.set(card.color,new T.MeshStandardMaterial({color:card.color,roughness:.64,emissive:card.color,emissiveIntensity:.24}));
    }
    const paint=paints.get(card.color);
    const stand=new T.Group();
    stand.position.set(card.x,card.y,card.z);
    stand.rotation.y=card.course===0?Math.PI*.5:Math.PI*.18;
    stage.add(stand);
    function part(geometry,material,x,y,z){
      const item=new T.Mesh(geometry,material);
      item.position.set(x,y,z);
      stand.add(item);
      return item;
    }
    part(trim,bronze,0,.035,0);
    part(post,wood,0,.42,0);
    part(housing,paint,0,.87,0);
    const lid=part(roof,paint,0,1.035,0);
    lid.rotation.set(0,Math.PI,.5*Math.PI);
    lid.scale.set(.54,1.2,.58);
    for(const side of [-1,1]){
      part(panel,paper,0,.872,side*.12);
      for(const flap of [-1,1]){
        part(seam,bronze,flap*.047,.881,side*.129).rotation.z=-flap*.49;
      }
    }
    const stamp=part(marker,paint,0,1.31,0);
    stand.visible=false;
    return {stand,stamp,card};
  });
  return (time,player)=>{
    for(const {stand,stamp,card} of stands){
      stand.visible=!!player&&!player.secretArea&&Math.hypot(player.x-card.x,player.z-card.z)<85;
      if(!stand.visible) continue;
      stamp.visible=Math.hypot(player.x-card.x,player.z-card.z)<32;
      if(stamp.visible){
        stamp.position.y=1.31+Math.sin(time*.002+card.id)*.075;
        stamp.rotation.y=time*.0015+card.id;
      }
    }
  };
}
