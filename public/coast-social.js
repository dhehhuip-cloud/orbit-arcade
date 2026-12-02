import * as T from './three.js';
import {coastMaterial} from './coast-materials.js';
import {cafe,cafeWalls,coastBenches,coastHeight} from './world.js';

export function buildCoastSocial(scene,sign){
  const group=new T.Group();
  group.position.set(cafe.x,0,cafe.z);
  scene.add(group);
  const wood=0x9a6245,trim=0x245653,pale=0xf0d5a4,steel=0x35414c;
  const materials=new Map();
  const batches=new Map();
  const cube=new T.BoxGeometry(1,1,1);
  const cylinder=new T.CylinderGeometry(.5,.5,1,12);
  function prop(parent,x,y,z,w,h,d,color,{shape=cube,glow=false,finish=null}={}){
    const key=glow?'lamp':color+':'+finish;
    if(!materials.has(key)){
      const options={color,roughness:glow?.32:.78,emissive:glow?0xffad66:0,emissiveIntensity:0};
      materials.set(key,finish?coastMaterial(finish,options):new T.MeshStandardMaterial(options));
    }
    const mesh=new T.Mesh(shape,materials.get(key));
    mesh.position.set(x,y,z);
    mesh.scale.set(w,h,d);
    if(!batches.has(parent)) batches.set(parent,new Map());
    const props=batches.get(parent);
    const batchKey=shape.id+':'+key;
    if(!props.has(batchKey)) props.set(batchKey,[]);
    props.get(batchKey).push(mesh);
    return mesh;
  }
  for(const [x,z,w,d,h] of cafeWalls){
    if(h<2){
      prop(group,x,.48,z,w,.96,d,trim,{finish:'wood'});
      prop(group,x,1.01,z,w+.13,.12,d+.19,0xc1b291,{finish:'stone'});
      continue;
    }
    const window=(w<.3&&d<4)||(d<.3&&w<5);
    if(window){
      prop(group,x,.49,z,w,.98,d,trim,{finish:'wood'});
      prop(group,x,2.98,z,w,.82,d,pale,{finish:'plaster'});
      const glass=new T.Mesh(cube.clone(),new T.MeshStandardMaterial({color:0x9eccbf,
        transparent:true,opacity:.18,depthWrite:false,roughness:.12,metalness:.24}));
      glass.position.set(x,1.78,z);
      glass.scale.set(w*.72,1.6,d*.72);
      group.add(glass);
      for(const offset of [-.45,0,.45]){
        prop(group,x+(w>.3?w*offset:0),1.78,z+(d>.3?d*offset:0),.13,1.6,.13,trim);
      }
      prop(group,x,1.04,z,w+.11,.076,d+.11,0xd2b088,{finish:'wood'});
      prop(group,x,1.69,z,w+.021,.037,d+.021,trim);
      prop(group,x,2.53,z,w+.05,.095,d+.05,trim);
    }else prop(group,x,h/2,z,w,h,d,pale,{finish:'plaster'});
  }
  prop(group,0,3.47,0,11.98,.24,9.5,trim);
  const standingSeam=new T.Shape();
  standingSeam.moveTo(-6.39,0);
  standingSeam.lineTo(0,.91);
  standingSeam.lineTo(6.39,0);
  standingSeam.lineTo(6.39,-.15);
  standingSeam.lineTo(0,.73);
  standingSeam.lineTo(-6.39,-.15);
  standingSeam.closePath();
  const roof=new T.Mesh(new T.ExtrudeGeometry(standingSeam,{depth:10.04,bevelEnabled:false}),
    new T.MeshStandardMaterial({color:0x3a5254,roughness:.48,metalness:.16}));
  roof.position.set(0,3.71,-5.02);
  group.add(roof);
  for(let i=0;i<17;i++){
    const z=-4.8+i*.60;
    for(const side of [-1,1]){
      const seam=prop(group,side*3.18,4.2,z,6.45,.037,.032,0x667674);
      seam.rotation.z=-side*.141;
    }
  }
  for(const x of [-4.8,4.8]){
    prop(group,x,.24,4.53,1.35,.48,.37,0x908577,{finish:'stone'});
    prop(group,x,3.42,4.57,.17,.21,.44,wood,{finish:'wood'});
  }
  for(let i=0;i<15;i++){
    prop(group,0,.022,-4.36+i*.623,11.55,.046,.61,i%3?0xc4976f:0xb2835d,{finish:'wood'});
  }
  for(let i=0;i<25;i++){
    prop(group,9.65,.018,-5.88+i*.49,7.65,.045,.478,i%3?0x9f7459:0xb48361,{finish:'wood'});
  }
  for(let i=0;i<9;i++){
    prop(group,.09+(i-4)*.31,3.04,5.25,.306,.12,1.5,i%2?0xffe3b0:0xc06552);
    prop(group,.09+(i-4)*.31,2.92,5.99,.305,.18,.075,i%2?0xffe3b0:0xc06552);
  }
  prop(group,0,.02,5.4,2.2,.045,1.42,0x557d70);
  sign(group,'솔라 해변 카페',0,4.22,5.36,'#ffe8ba',.70).material.opacity=.9;
  sign(group,'음료 주문',-2,2.35,-3.2,'#fff0ca');
  prop(group,-3.35,1.25,-2.5,.6,.45,.63,steel);
  prop(group,-3.35,1.47,-2.56,.51,.105,.45,trim);
  for(let i=0;i<6;i++) prop(group,-1.95+i*.24,1.13,-2.45,.15,.17,.15,
    i%2?0xcf755d:0xf8e8c9,{shape:cylinder});
  for(const [x,z] of [[3,-2],[3,2],[11,0]]){
    prop(group,x,.68,z,1.25,.14,1.25,wood,{shape:cylinder,finish:'wood'});
    prop(group,x,.3,z,.14,.6,.14,steel,{shape:cylinder});
    prop(group,x,.79,z,.16,.15,.15,0xffcc80,{shape:cylinder,glow:true});
  }
  for(const [x,z] of [[-3,0],[2,-1.5],[2,1.5],[7,-4.2],[7,4.2],[12,-5.3],[12,5.3]]){
    const inside=x<6;
    const height=inside?2.55:2.28;
    prop(group,x,inside?2.98:1.25,z,.08,inside?.9:2.5,.08,steel);
    prop(group,x,height,z,.43,.32,.43,pale,{shape:cylinder,glow:true});
    prop(group,x,height+.19,z,.5,.09,.5,steel,{shape:cylinder});
  }
  for(const [x,z] of [[-3.7,5.3],[3.7,5.3],[12.2,-3.8],[12.2,3.8]]){
    prop(group,x,.24,z,.52,.48,.52,0xab6045,{shape:cylinder});
    for(let i=0;i<5;i++){
      const leaf=prop(group,x+Math.sin(i*2.4)*.19,.61+i*.048,z+Math.cos(i*2.4)*.19,.16,.48,.14,0x507858,{shape:cylinder});
      leaf.rotation.z=Math.sin(i*2.4)*.54;
    }
  }
  for(const [x,z,heading] of coastBenches){
    const bench=new T.Group();
    const y=coastHeight(x,z);
    bench.position.set(x,y,z);
    bench.rotation.y=heading;
    scene.add(bench);
    for(const side of [-1,1]){
      prop(bench,side*1.03,.23,0,.11,.46,.57,steel);
      prop(bench,side*1.17,.62,-.04,.09,.32,.52,steel);
    }
    for(let i=0;i<4;i++) prop(bench,0,.46,-.24+i*.145,2.37,.08,.132,wood,{finish:'wood'});
    for(let i=0;i<3;i++) prop(bench,0,.68+i*.14,-.267,2.37,.122,.085,wood,{finish:'wood'});
  }
  for(const [parent,props] of batches){
    for(const parts of props.values()){
      const batch=new T.InstancedMesh(parts[0].geometry,parts[0].material,parts.length);
      parts.forEach((part,index)=>{
        part.updateMatrix();
        batch.setMatrixAt(index,part.matrix);
      });
      batch.computeBoundingSphere();
      parent.add(batch);
    }
  }
  const lamp=materials.get('lamp');
  const light=new T.PointLight(0xffb67e,0,23,2);
  light.position.set(4.2,2.8,0);
  group.add(light);
  return (day,player)=>{
    const night=1-day;
    lamp.emissiveIntensity=.12+night*1.1;
    const nearby=player?1-T.MathUtils.smoothstep(Math.hypot(player.x-cafe.x,player.z-cafe.z),30,58):0;
    light.intensity=night*nearby*50;
  };
}
