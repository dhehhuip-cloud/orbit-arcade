import * as T from './three.js';

// Each head is drawn in grip-local coordinates, with the blade above the grip.
const designs={
  1:{shaft:0x795036,metal:0xa5a5a1,edge:0xd0ccc0,outline:[[-.34,.49],[-.19,.65],[.04,.67],[.26,.60],[.35,.48],[.20,.52],[.03,.59],[-.19,.55]]},
  2:{shaft:0x775342,metal:0xba7042,edge:0xf3bc76,outline:[[-.39,.54],[-.26,.69],[-.02,.73],[.33,.70],[.29,.53],[.11,.56],[-.12,.59],[-.31,.57]],bands:2},
  3:{shaft:0x4f4544,metal:0x7d919c,edge:0xc5dce5,outline:[[-.42,.45],[-.33,.64],[-.11,.75],[.06,.73],[.38,.60],[.43,.48],[.16,.55],[.01,.60],[-.23,.54]],bands:2},
  4:{shaft:0x485264,metal:0x626f89,edge:0xb7c8e2,outline:[[-.45,.56],[-.25,.71],[-.14,.76],[.19,.77],[.29,.71],[.46,.66],[.32,.57],[.14,.61],[-.07,.60],[-.34,.54]],bands:3,bolts:2},
  5:{shaft:0x3e336b,metal:0x7e63af,edge:0xffdc9a,outline:[[-.44,.46],[-.33,.64],[-.13,.76],[0,.86],[.12,.76],[.33,.64],[.43,.46],[.24,.55],[.05,.65],[-.18,.57]],bands:4,bolts:2,core:'star'},
  6:{shaft:0x532e31,metal:0x73372f,edge:0xff9347,outline:[[-.45,.48],[-.4,.65],[-.25,.69],[-.19,.79],[.02,.72],[.21,.79],[.32,.72],[.46,.46],[.27,.53],[.12,.62],[-.18,.57]],bands:4,bolts:2,core:'furnace'},
  7:{shaft:0x312b4c,metal:0x4d3b76,edge:0xc197fc,outline:[[-.5,.42],[-.38,.66],[-.22,.77],[.02,.76],[.20,.83],[.34,.72],[.44,.43],[.27,.56],[.12,.64],[-.19,.57]],bands:4,bolts:3,core:'claws'},
  8:{shaft:0x244e58,metal:0x397b8c,edge:0x8fffe9,outline:[[-.51,.48],[-.33,.74],[-.16,.81],[0,.75],[.15,.87],[.36,.78],[.49,.58],[.27,.6],[.04,.61],[-.18,.6]],bands:5,bolts:3,core:'prism'},
  9:{shaft:0x34244d,metal:0x524079,edge:0xd5a6ff,outline:[[-.5,.49],[-.42,.73],[-.21,.80],[-.11,.71],[0,.85],[.10,.72],[.25,.83],[.43,.73],[.49,.48],[.20,.58],[0,.56],[-.23,.56]],bands:5,bolts:3,core:'orbit'},
  '-1':{shaft:0x31505f,metal:0x4d849a,edge:0x8de4ef,outline:[[-.43,.52],[-.24,.72],[-.05,.72],[.17,.78],[.43,.63],[.37,.53],[.12,.56],[-.16,.59]],bands:3,core:'prism'},
  '-2':{shaft:0x30283d,metal:0x45385d,edge:0xb496e7,outline:[[-.52,.42],[-.41,.63],[-.19,.8],[-.08,.72],[.17,.76],[.36,.67],[.41,.47],[.22,.58],[-.08,.56],[-.3,.53]],bands:4,bolts:2,core:'claws'},
  '-3':{shaft:0x375355,metal:0x4d8c81,edge:0x9af8cb,outline:[[-.51,.54],[-.28,.74],[-.07,.81],[.05,.72],[.28,.84],[.44,.72],[.46,.56],[.21,.61],[-.02,.62],[-.21,.57]],bands:4,bolts:2,core:'vines'},
  '-4':{shaft:0x6f393d,metal:0x94472a,edge:0xffb275,outline:[[-.49,.48],[-.42,.69],[-.19,.79],[-.11,.71],[.11,.72],[.22,.83],[.40,.72],[.50,.50],[.29,.55],[.07,.60],[-.22,.55]],bands:5,bolts:4,core:'furnace'},
  '-5':{shaft:0x413857,metal:0x62548a,edge:0xddb6ff,outline:[[-.53,.50],[-.42,.73],[-.23,.77],[-.13,.66],[.11,.67],[.28,.82],[.45,.74],[.54,.55],[.28,.60],[.12,.54],[-.12,.55],[-.33,.6]],bands:5,bolts:4,core:'orbit'},
  '-6':{shaft:0x30385c,metal:0x435396,edge:0x9fb9ff,outline:[[-.56,.41],[-.46,.69],[-.23,.82],[0,.74],[.23,.83],[.44,.7],[.55,.44],[.36,.53],[.12,.63],[-.1,.6],[-.36,.54]],bands:6,bolts:4,core:'wings'},
  '-7':{shaft:0x492746,metal:0x77518e,edge:0xffa0e3,outline:[[-.58,.44],[-.49,.70],[-.30,.84],[-.14,.73],[0,.91],[.14,.74],[.32,.85],[.49,.71],[.57,.44],[.34,.56],[.14,.6],[0,.53],[-.15,.59],[-.36,.55]],bands:7,bolts:4,core:'singularity'}
};

export function makeMinePick(parent,id){
  const d=designs[id]??designs[1];
  const pick=new T.Group();
  pick.name='곡괭이 '+id;
  const metal=new T.MeshStandardMaterial({color:d.metal,metalness:.61,roughness:.34});
  const edge=new T.MeshStandardMaterial({color:d.edge,metalness:.53,roughness:.28,emissive:d.edge,emissiveIntensity:0});
  const grip=new T.MeshStandardMaterial({color:d.shaft,roughness:.89});
  const leather=new T.MeshStandardMaterial({color:0x292635,roughness:.94});
  const add=(geometry,material,x,y,z,parent=pick)=>{
    const part=new T.Mesh(geometry,material);
    part.position.set(x,y,z);
    parent.add(part);
    return part;
  };
  add(new T.CylinderGeometry(.031,.038,.88,12),grip,0,.23,0);
  add(new T.CylinderGeometry(.048,.046,.26,12),leather,0,0,0);
  add(new T.CylinderGeometry(.057,.048,.07,12),metal,0,-.168,0);
  add(new T.CylinderGeometry(.057,.045,.11,12),metal,0,.53,0);
  for(let i=0;i<(d.bands??1);i++) add(new T.CylinderGeometry(.051,.051,.018,12),i%2?metal:edge,0,-.113+i*.033,0);
  const shape=new T.Shape();
  d.outline.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));
  shape.closePath();
  const head=add(new T.ExtrudeGeometry(shape,{depth:.071,bevelEnabled:true,bevelSize:.014,bevelThickness:.017,bevelSegments:3,steps:1}),[metal,edge],0,0,-.035);
  head.name='날';
  for(let i=0;i<(d.bolts??0);i++){
    const x=(i%2?1:-1)*(.067+Math.floor(i/2)*.09);
    const rivet=add(new T.CylinderGeometry(.022,.022,.024,8),edge,x,.656,.052);
    rivet.rotation.x=Math.PI/2;
  }
  let rotor,orbit;
  if(d.core){
    rotor=new T.Group();
    rotor.position.set(0,.668,.077);pick.add(rotor);
    const size=d.core==='singularity'?.12:d.core==='orbit'?.10:.076;
    const jewel=d.core==='furnace'?new T.DodecahedronGeometry(size,0):new T.OctahedronGeometry(size);
    add(jewel,edge,0,0,.012,rotor);
    if(['orbit','prism','singularity','star'].includes(d.core)){
      orbit=new T.Group();orbit.position.copy(rotor.position);pick.add(orbit);
      add(new T.TorusGeometry(size*1.34,.011,6,24),edge,0,0,0,orbit);
      if(d.core==='singularity') add(new T.TorusGeometry(size*1.65,.009,6,24),edge,0,0,0,orbit).rotation.y=.97;
      for(const side of [-1,1]) add(new T.OctahedronGeometry(size*.35),edge,side*size*1.4,0,0,orbit);
    }
    if(['wings','claws','vines','furnace','singularity'].includes(d.core)){
      for(const side of [-1,1])for(let index=0;index<(d.core==='claws'?2:3);index++){
        const fin=add(new T.OctahedronGeometry(.063-index*.009),edge,side*(.16+index*.082),.724-index*.024,.046);
        fin.scale.set(.59,d.core==='wings'?1.9:1.37,.44);
        fin.rotation.z=-side*(.26+index*.17);
      }
    }
  }
  pick.userData={id,edge,rotor,orbit,core:d.core};
  parent.add(pick);
  return pick;
}
const ease=value=>{const t=T.MathUtils.clamp(value,0,1);return t*t*(3-2*t);};
export function mineSwing(age){
  if(age<0||age>=420) return 0;
  if(age<103) return -.64*ease(age/103);
  if(age<211) return -.64+1.87*ease((age-103)/108);
  return 1.23*(1-ease((age-211)/209));
}
export function animatePickDetail(pick,time,swing){
  const {rotor,orbit,edge,core}=pick.userData;
  if(!rotor) return;
  const speed=core==='singularity'?.004:core==='furnace'?.0028:.00185;
  rotor.rotation.y=time*speed+swing*.75;
  rotor.rotation.z=Math.sin(time*.0028)*.24;
  rotor.scale.setScalar(1+Math.sin(time*.006)*.09+Math.max(0,swing)*.23);
  if(orbit){
    orbit.rotation.y=time*speed*.65;
    orbit.rotation.x=.45+Math.sin(time*.0015)*.50;
  }
  edge.emissiveIntensity=.34+.18*Math.sin(time*(core==='furnace'?.011:.004))+Math.max(0,swing)*.6;
}
