import * as T from './three.js';
import {cafe,townShops,lighthouse,lighthouseSteps,coastBenches,harborWalk,harborWalkX,coastHeight,coastShore,coastStops} from './world.js';
import {buildBeach,buildBeachLife,buildDistricts,scallopGeometry} from './coast-detail.js';

import {coastMaterial} from './coast-materials.js';
import {buildPalms} from './coast-palms.js';
import {skyFragment,waterFragment} from './coast-sky.js';

export function buildCoast(group,sign,{beachLife=true}={}) {
  const sun=new T.Vector3(.76,.26,-.6).normalize();
  const atmosphere={sun:{value:sun},day:{value:1},sunset:{value:0},seconds:{value:0}};
  const skyMaterial=new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,fog:false,uniforms:atmosphere,
    vertexShader:`varying vec3 direction;
      void main(){
        direction=position;
        mat4 view=viewMatrix;
        view[3]=vec4(0.,0.,0.,1.);
        gl_Position=projectionMatrix*view*vec4(position,1.);
      }`,
    fragmentShader:skyFragment
  });
  const sky=new T.Mesh(new T.SphereGeometry(1050,32,18),skyMaterial);
  sky.renderOrder=-10;
  sky.frustumCulled=false;
  group.add(sky);

  const panorama=harborDetail(group);
  const pierLights=[];
  const brightenPier=pierFittings(group,pierLights);
  const terrain=shoreGeometry(122,(u,z)=>{
    const shore=coastShore(z);
    const x=u<=1?(T.MathUtils.lerp(-432,shore,u)):shore+(u-1)*240;
    return [x,x<=shore?coastHeight(x,z):Math.max(-5,-(x-shore)*.26),z];
  },120);
  const vertices=terrain.attributes.position;
  const colors=[];
  const grass=new T.Color(0x75866d), sand=new T.Color(0xe0c197), wetSand=new T.Color(0xaf947d), stone=new T.Color(0x829389);
  const color=new T.Color();
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),z=vertices.getZ(i),shore=coastShore(z);
    const height=coastHeight(x,z);
    const blend=T.MathUtils.smoothstep(x-shore,-32,-5);
    const grain=.91+.09*Math.sin(x*.29+Math.sin(z*.21))*Math.cos(z*.42);
    const wet=T.MathUtils.smoothstep(x-shore,-8,1)*.75;
    color.copy(grass).lerp(stone,Math.min(.68,height/38)).lerp(sand,blend).lerp(wetSand,wet).multiplyScalar(grain);
    colors.push(color.r,color.g,color.b);
  }
  terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  terrain.computeVertexNormals();
  group.add(new T.Mesh(terrain,coastMaterial('sand',{vertexColors:true,roughness:.98})));

  const water=new T.ShaderMaterial({
    uniforms:atmosphere,
    vertexShader:`varying vec3 p;
      void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:waterFragment
  });
  const sea=new T.Mesh(shoreGeometry(18,(u,z)=>[coastShore(z)+1.20+u*1550,-.34,z]),water);
  group.add(sea);

  const cube=new T.BoxGeometry(1,1,1);
  const roofProfile=new T.Shape();
  roofProfile.moveTo(-.5,0);
  roofProfile.lineTo(.5,0);
  roofProfile.lineTo(0,.96);
  roofProfile.closePath();
  const gable=new T.ExtrudeGeometry(roofProfile,{depth:1,bevelEnabled:false}).translate(0,0,-.5);
  const shapes={
    planks:cube,paving:cube,flagstone:cube,stucco:cube,gable,tiles:cube,shell:scallopGeometry(),box:cube,
    cylinder:new T.CylinderGeometry(.5,.5,1,9),leaf:new T.SphereGeometry(.5,9,5),cone:new T.ConeGeometry(.5,1,8)
  };
  const lists=new Map();
  const dummy=new T.Object3D();
  function prop(shape,x,y,z,w,h,d,c,ry=0,rz=0,rx=0,glow=false){
    const key=shape+(glow?'+':'')+':'+Math.floor(x/112)+':'+Math.floor(z/112);
    if(!lists.has(key)) lists.set(key,[]);
    dummy.position.set(x,y,z);
    dummy.scale.set(w,h,d);
    dummy.rotation.set(rx,ry,rz);
    dummy.updateMatrix();
    lists.get(key).push([dummy.matrix.clone(),new T.Color(c)]);
  }
  const box=(...args)=>prop('box',...args);
  buildDistricts(group,sign,prop);
  const lightWalk=buildHarborWalk(group,prop,pierLights);
  if(beachLife) buildBeach(group,sign,prop);
  const animateWildlife=beachLife?buildBeachLife(group):null;
  function road(x,z,w,d){
    prop('paving',x,.031,z,w,.06,d,0x434b51);
    const alongZ=d>w;
    const extent=Math.max(w,d);
    for(let offset=-extent/2+3;offset<extent/2-2;offset+=7){
      const px=x+(alongZ?0:offset),pz=z+(alongZ?offset:0);
      box(px,.068,pz,alongZ?.15:2.5,.013,alongZ?2.5:.15,0xd5bd77);
    }
    for(const side of [-1,1]){
      const edge=Math.min(w,d)/2;
      box(x+(alongZ?side*edge:0),.076,z+(alongZ?0:side*edge),alongZ?.15:w,.02,alongZ?d:.15,0xe8e4d4);
    }
  }
  for(let i=1;i<=8;i++) road(-195+i*31,5,8,412);
  road(96,-38,10,586);
  for(let i=1;i<=12;i++) road(-25,-195+i*31,241,7.3);
  road(10.65,112,229.3,11);
  road(-32,6,245,12);
  const breeze=buildPalms(group);
  for(let i=0;i<46;i++){
    const z=-330+i*15;
    if(i%2===0){
      const x=87;
      box(x,2.5,z,.18,5,.18,0x364c54);
      box(x+.38,4.95,z,.85,.12,.25,0x364c54);
      box(x+.69,4.86,z,.29,.12,.36,0xffecc0,0,0,0,true);
    }
  }
  for(let i=0;i<104;i++){
    const x=-390+(i*53.29)%204,z=-370+(i*73.71)%740,y=coastHeight(x,z);
    const s=1.5+(i*1.31)%3.4;
    prop('cylinder',x,y+s*.55,z,.32,s*1.1,.32,0x665c47);
    prop('cone',x,y+s*1.25,z,s,s*2.45,s,i%2?0x4f765f:0x536e59);
    prop('cone',x,y+s*1.68,z,s*.71,s*1.6,s*.71,0x567a61);
  }
  for(let i=0;i<50;i++){
    const z=196+i*3.27,x=coastShore(z)-17-(i%5)*4.1;
    if(i%3===0){
      prop('cylinder',x,1.07,z,.09,2.14,.09,0xdaced0);
      prop('cone',x,2.02,z,3.25,.65,3.25,[0xe28467,0xdaca9e,0x6697a8][i%7%3]);
      box(x,0.2,z+1.17,.73,.25,1.64,0xd8d1ba);
    }
  }
  for(let i=0;i<283;i++){
    const x=125+i*.371;
    prop('planks',x,-.097,112,.357,.19,13.6,[0x947559,0xa28664,0x8a6e58,0xae9470][(i*17+(i>>2))%4]);
  }
  for(const dz of [-6.55,6.55]){
    const z=112+dz;
    const crossing=dz<0?harborWalkX(z):Infinity;
    const opening=4.45;
    const rail=(a,b)=>{if(b-a>.24) box((a+b)/2,1.05,z,b-a,.13,.17,0xa79178);};
    for(let x=132;x<230;x+=5.6){
      if(Math.abs(x-crossing)>=opening) box(x,.65,z,.24,1.31,.24,0x6b605b);
      const end=Math.min(x+5.6,229.85);
      rail(x,Math.min(end,crossing-opening));
      rail(Math.max(x,crossing+opening),end);
      box(x,-1.45,z,.52,3,.52,0x6b605b);
    }
    if(dz<0) for(const side of [-1,1]) box(crossing+side*opening,.65,z,.24,1.31,.24,0x6b605b);
  }
  for(let i=0;i<10;i++){
    const z=-82+i*8, x=coastShore(z)+13+(i%3)*12;
    prop('leaf',x,-.15,z,3.1,.89,7,i%2?0xe7d8bf:0xc26e60);
    box(x,0,z,2.4,.27,4.9,0xece2c9);
    box(x,.72,z,.12,2.5,.12,0xe3ded0);
    prop('cone',x,1.37,z+.52,1.9,2.55,.12,0xf7ecda);
  }
  const updateBeacon=buildLighthouse(group,sign);
  for(const [index,[x,z,label]] of coastStops.entries()){
    if(index===6||index===8) continue;
    const signX=index===0?106:index===9||index===10?x+3.65:x;
    const signZ=index===0?119:index===1?116.8:z;
    const y=coastHeight(signX,signZ);
    box(signX,y+.44,signZ,.13,.90,.13,0x425864);
    sign(group,label,signX,y+1.65,signZ,'#fff1d6',.60);
  }
  const surface=new T.MeshStandardMaterial({roughness:.86});
  const surfaces={planks:coastMaterial('wood',{roughness:.85}),
    paving:coastMaterial('asphalt',{roughness:.98}),flagstone:coastMaterial('pavers',{roughness:.94}),stucco:coastMaterial('plaster',{roughness:.88}),
    tiles:coastMaterial('tile',{roughness:.89})};
  const lamp=new T.MeshBasicMaterial({color:0xffffff});
  for(const [key,instances] of lists){
    const shape=key.split(':',1)[0];
    const glow=shape.endsWith('+');
    const geometry=shapes[shape.replace('+','')];
    const material=glow?lamp:(surfaces[shape]??surface);
    const batch=new T.InstancedMesh(geometry,material,instances.length);
    instances.forEach(([matrix,color],i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,color);});
    batch.computeBoundingSphere();
    group.add(batch);
  }
  const sparkColors=new Float32Array(240*3), positions=new Float32Array(240*3);
  const sparkGeometry=new T.BufferGeometry();
  sparkGeometry.setAttribute('position',new T.BufferAttribute(positions,3));
  sparkGeometry.setAttribute('color',new T.BufferAttribute(sparkColors,3));
  const sparkMaterial=new T.PointsMaterial({size:.66,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const sparks=new T.Points(sparkGeometry,sparkMaterial);
  sparks.frustumCulled=false;
  group.add(sparks);
  const lighting={day:1,sunset:0,sun};
  return (seconds,epoch,lastLaunch,player)=>{
    animateWildlife?.(seconds,player);
    const angle=(epoch%480000)/480000*Math.PI*2;
    const elevation=Math.sin(angle);
    const day=T.MathUtils.smoothstep(elevation,-.27,.30);
    const sunset=1-T.MathUtils.smoothstep(Math.abs(elevation),.09,.63);
    sun.set(.92-.09*Math.cos(angle),elevation*.72,Math.cos(angle)*.61-.03).normalize();
    atmosphere.day.value=lighting.day=day;
    atmosphere.sunset.value=lighting.sunset=sunset;
    atmosphere.seconds.value=seconds;
    breeze(seconds);
    panorama(seconds,day,player);
    const dusk=1-T.MathUtils.smoothstep(day,.31,.83);
    lightWalk(dusk,player);
    brightenPier(dusk);
    updateBeacon(seconds,dusk);
    lamp.color.setScalar(.48+dusk*.69);
    const natural=day<.20?(epoch%42000)/1000:99;
    const age=Math.min(natural,lastLaunch?Math.max(0,(epoch-lastLaunch)/1000):99);
    sparks.visible=age<3.7;
    if(sparks.visible){
      const fade=Math.max(0,1-age/3.7);
      sparkMaterial.opacity=fade;
      for(let i=0;i<240;i++){
        const j=i*3,k=i%3,elapsed=Math.max(0,age-k*.27);
        const theta=i*2.399963,z=2*((i*53%239)/239)-1;
        const radius=Math.sqrt(1-z*z)*elapsed*7;
        positions[j]=236+k*14+Math.cos(theta)*radius;
        positions[j+1]=30+k*5+Math.sin(theta)*radius-elapsed*elapsed*1.6;
        positions[j+2]=108+z*elapsed*7-k*6;
        sparkColors[j]=[1,.25,.97][k]; sparkColors[j+1]=[.62,.85,.27][k]; sparkColors[j+2]=[.27,1,.76][k];
      }
      sparkGeometry.attributes.position.needsUpdate=true;
      sparkGeometry.attributes.color.needsUpdate=true;
    }
    return lighting;
  };
}

function buildHarborWalk(group,prop,heads){
  const width=5.8;
  const paving=coastMaterial('pavers',{vertexColors:true,roughness:.91});
  const span=harborWalk.south-harborWalk.north;
  const vertices=[],indices=[],colors=[];
  const color=new T.Color();
  for(let i=0;i<=144;i++){
    const z=harborWalk.south-span*i/144,x=harborWalkX(z);
    const y=coastHeight(x,z);
    for(const [offset,height,tint] of [
      [-width/2-.24,.024,0xaca593],[-width/2,.11,0xada892],
      [0,.113,0xcac0aa],[width/2,.11,0xb7af9b],[width/2+.24,.024,0x988e7f]
    ]){
      vertices.push(x+offset,y+height,z);
      color.setHex(tint).multiplyScalar(.97+Math.sin(i*.77)*.036);
      colors.push(color.r,color.g,color.b);
    }
    if(i) for(let j=0;j<4;j++){
      const a=(i-1)*5+j,b=i*5+j;
      indices.push(a,a+1,b,b,a+1,b+1);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const walk=new T.Mesh(geometry,paving);
  walk.name='Lighthouse promenade';
  group.add(walk);
  const sidewalk=(x,z,w,d)=>prop('flagstone',x,.06,z,w,.12,d,0xc0b49f);
  const entries=townShops.filter(shop=>!shop.host).map(shop=>[shop.x,shop.z+4.7]);
  for(const shop of townShops.filter(shop=>shop.host)){
    const front=shop.z+2.85;
    const curb=Math.ceil((front+195)/31)*31-195-3.5;
    sidewalk(shop.x,(front+curb)/2,3.75,curb-front+.40);
  }
  entries.push([cafe.x+12.9,cafe.z]);
  for(const [x,z] of entries){
    const end=harborWalkX(Math.max(harborWalk.north,z))-width/2+.7;
    if(end>x) sidewalk((x+end)/2,z,end-x+1.2,2.8);
  }
  for(const [x,z,,label] of coastBenches){
    if(label==='해안 산책로') sidewalk(x+.77,z,3.85,3.54);
  }
  const endX=harborWalkX(harborWalk.north),endZ=harborWalk.north;
  const [towerX,footZ]=lighthouseSteps,towerZ=footZ+1.35;
  prop('flagstone',(endX+towerX)/2,.06,(endZ+towerZ)/2,3,.12,
    Math.hypot(towerX-endX,towerZ-endZ)+1,0xb9ae99,Math.atan2(towerX-endX,towerZ-endZ));
  for(let i=0;i<25;i++){
    const z=harborWalk.south-5-i*(span-9)/24;
    const x=harborWalkX(z)+2.16,y=coastHeight(x,z);
    prop('cylinder',x,y+1.55,z,.135,3.1,.135,0x4b514e);
    prop('cylinder',x,y+.18,z,.30,.35,.3,0x545853);
    prop('cylinder',x,y+3.02,z,.27,.32,.27,0xf5c58d,0,0,0,true);
    prop('cone',x,y+3.27,z,.46,.22,.46,0x404846);
    heads.push({position:new T.Vector3(x-.65,y+2.94,z),floor:y+.129});
  }
  return harborLamps(group,heads);
}

function harborLamps(group,heads){
  const glow={value:0};
  const material=new T.ShaderMaterial({
    uniforms:{glow},transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,
    vertexShader:`varying vec2 vLightUv;void main(){
      vLightUv=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
    fragmentShader:`uniform float glow;varying vec2 vLightUv;void main(){
      float r=length((vLightUv-.5)*2.);
      gl_FragColor=vec4(.83,.48,.19,pow(max(0.,1.-r),2.1)*glow*.37);
      #include <colorspace_fragment>
    }`
  });
  const patches=new T.InstancedMesh(new T.PlaneGeometry(6.2,6.2).rotateX(-Math.PI/2),material,heads.length);
  const dummy=new T.Object3D();
  heads.forEach(({position,floor},i)=>{
    dummy.position.set(position.x,floor,position.z);
    dummy.updateMatrix();
    patches.setMatrixAt(i,dummy.matrix);
  });
  patches.name='Promenade and pier lamp pools';
  patches.computeBoundingSphere();
  group.add(patches);
  const lights=Array.from({length:3},()=>{
    const light=new T.PointLight(0xffce9c,0,17,2);
    group.add(light);
    return light;
  });
  let nearby=[],last=-Infinity,lastX=0,lastZ=0;
  return (dusk,player)=>{
    glow.value=dusk;
    patches.visible=dusk>.01;
    if(!player){for(const light of lights) light.intensity=0;return;}
    const clock=performance.now();
    if(clock-last>170||(player.x-lastX)**2+(player.z-lastZ)**2>8**2){
      nearby=heads.map(({position})=>position).sort((a,b)=>
        ((a.x-player.x)**2+(a.z-player.z)**2)-((b.x-player.x)**2+(b.z-player.z)**2)).slice(0,lights.length);
      last=clock;
      lastX=player.x;
      lastZ=player.z;
    }
    nearby.forEach((position,i)=>{
      const lamp=lights[i];
      lamp.position.copy(position);
      const distance=Math.hypot(position.x-player.x,position.z-player.z);
      lamp.intensity=45*(1-T.MathUtils.smoothstep(distance,23,43))*dusk;
    });
  };
}

// Both meshes use the same regularly sampled shoreline, including their hidden overlap.
function shoreGeometry(columns,point,landColumns=columns){
  const vertices=[],triangles=[];
  const rows=200,stride=columns+1;
  for(let row=0;row<=rows;row++){
    const z=row===0?-1100:row===rows?1100:(row-rows/2)*4.1;
    for(let column=0;column<=columns;column++){
      vertices.push(...point(column/landColumns,z));
      if(row&&column){
        const end=row*stride+column;
        triangles.push(end-stride-1,end-1,end-stride,end-stride,end-1,end);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
}

function harborDetail(group){
  const clusters=[];
  const rockBase=new T.IcosahedronGeometry(1,1);
  const positions=rockBase.attributes.position;
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
    const facet=.86+.12*Math.sin(x*13.3+y*9.6+z*6.8);
    positions.setXYZ(i,x*facet,y*facet,z*facet);
  }
  rockBase.computeVertexNormals();
  const rockMaterial=coastMaterial('stone',{roughness:.91});
  const dummy=new T.Object3D(),tint=new T.Color();
  for(const mid of [-272,-142,-24,164,273]){
    const batch=new T.InstancedMesh(rockBase,rockMaterial,30);
    for(let i=0;i<30;i++){
      const z=mid+Math.sin(i*2.57)*23,x=coastShore(z)-7-Math.cos(i*8.3)*4;
      dummy.position.set(x,.07,z);
      dummy.scale.set(.38+Math.abs(Math.sin(i*4.4))*1.2,.28+Math.abs(Math.cos(i*1.43))*.61,.43+Math.abs(Math.sin(i*2.3))*.9);
      dummy.rotation.set(i*.23,i*2.37,-.41*(i%3));
      dummy.updateMatrix();
      batch.setMatrixAt(i,dummy.matrix);
      batch.setColorAt(i,tint.setHex([0x766e6b,0x91877a,0xaa9984,0x6e7475][i%4]));
    }
    batch.computeBoundingSphere();
    clusters.push([batch,coastShore(mid),mid]);
    group.add(batch);
  }
  const sailboat=new T.Group();
  const hullPoints=new T.Shape();
  hullPoints.moveTo(0,-3.8);
  hullPoints.bezierCurveTo(2,-2.55,1.68,1.76,.87,3.45);
  hullPoints.quadraticCurveTo(0,3.74,-.87,3.45);
  hullPoints.bezierCurveTo(-1.68,1.76,-2,-2.55,0,-3.8);
  const hull=new T.Mesh(new T.ExtrudeGeometry(hullPoints,{depth:.58,curveSegments:11,
    bevelEnabled:true,bevelSize:.11,bevelThickness:.12,bevelSegments:2}),new T.MeshStandardMaterial({color:0xd7ddd3,roughness:.39}));
  hull.rotation.x=-Math.PI/2;
  sailboat.add(hull);
  const mast=new T.Mesh(new T.CylinderGeometry(.045,.084,5.7,10),new T.MeshStandardMaterial({color:0x82614a}));
  mast.position.set(0,3.14,.1);
  sailboat.add(mast);
  const sheet=new T.PlaneGeometry(3.5,5.2,12,11);
  const cloth=sheet.attributes.position;
  const sail=new T.Mesh(sheet,new T.MeshStandardMaterial({color:0xf1d6a4,side:T.DoubleSide,roughness:.85}));
  sail.rotation.y=Math.PI/2;
  sail.position.set(.09,3.25,-1.55);
  sailboat.add(sail);
  group.add(sailboat);
  return (seconds,day,player)=>{
    if(!player) return;
    for(const [batch,x,z] of clusters) batch.visible=(player.x-x)**2+(player.z-z)**2<182**2;
    sailboat.visible=player.x>50&&player.z>-44&&player.z<330;
    if(!sailboat.visible) return;
    sailboat.position.set(257+Math.sin(seconds*.053)*23,-.57+Math.sin(seconds*1.4)*.15,131+Math.cos(seconds*.053)*68);
    sailboat.rotation.set(Math.cos(seconds*1.12)*.043,-seconds*.053+.36,Math.sin(seconds*1.62)*.058);
    for(let i=0;i<cloth.count;i++){
      const row=Math.floor(i/13)/11,column=i%13/12;
      cloth.setXYZ(i,-1.75+column*(.15+row*3.35),2.6-row*5.2,Math.sin(row*3+column*3.1+seconds*2)*column*.32);
    }
    cloth.needsUpdate=true;
  };
}


function buildLighthouse(stage,sign){
  const {x,z,baseRadius,deckY,deckRadius,lanternRadius,roofY}=lighthouse;
  const root=new T.Group();
  root.name='Solar Cape lighthouse';
  root.position.set(x,0,z);
  stage.add(root);
  const iron=new T.MeshStandardMaterial({color:0x3b5054,roughness:.55,metalness:.22});
  const white=coastMaterial('plaster',{color:0xe9dcca,roughness:.92});
  const red=coastMaterial('plaster',{color:0xb24e44,roughness:.88});
  const footing=coastMaterial('stone',{color:0x8f8477,roughness:.92});
  const insert=(geo,mat,px,y,pz)=>{
    const mesh=new T.Mesh(geo,mat);
    mesh.position.set(px,y,pz);
    root.add(mesh);
    return mesh;
  };
  const cylinder=(top,bottom,length,y,mat,sides=40)=>insert(new T.CylinderGeometry(top,bottom,length,sides),mat,0,y,0);
  cylinder(baseRadius+.14,baseRadius+.29,.48,.21,footing);
  const towerHeight=deckY-1.10;
  const radius=y=>Math.max(2.40,baseRadius-y*.070);
  const bands=8;
  for(let i=0;i<bands;i++){
    const low=i*towerHeight/bands,high=(i+1)*towerHeight/bands;
    cylinder(radius(high),radius(low),high-low,(high+low)/2,i%3===1?red:white);
  }
  cylinder(deckRadius-.48,radius(towerHeight),1.10,deckY-.70,footing);
  cylinder(deckRadius+.06,deckRadius+.06,.37,deckY-.185,iron).name='Lighthouse lookout deck';
  for(const level of [deckY+.28,deckY+.66,deckY+1.08]){
    const rail=insert(new T.TorusGeometry(deckRadius,.044,7,72),iron,0,level,0);
    rail.rotation.x=-Math.PI/2;
  }
  const post=new T.CylinderGeometry(.044,.065,1.09,8);
  for(let i=0;i<36;i++){
    const theta=i*Math.PI/18;
    insert(post,iron,deckRadius*Math.cos(theta),deckY+.54,deckRadius*Math.sin(theta));
  }
  const door=new T.MeshStandardMaterial({color:0x4e6463,roughness:.77});
  const frame=insert(new T.BoxGeometry(.14,2.72,1.68),footing,-baseRadius+.15,1.39,0);
  frame.rotation.z=-.029;
  insert(new T.BoxGeometry(.15,2.33,1.33),door,-baseRadius+.04,1.30,0);
  sign(root,'등대 전망대 [E]',-baseRadius-1.13,2.9,-1.80,'#ffedc8',.67);
  for(const y of [8.5,15.65,22.8,29.95]){
    const window=insert(new T.BoxGeometry(.13,1.42,.53),iron,-radius(y)-.017,y,-.05);
    window.rotation.z=-.07;
  }
  const glass=new T.MeshPhysicalMaterial({color:0x99b9af,transparent:true,opacity:.23,
    depthWrite:false,roughness:.15,side:T.DoubleSide});
  cylinder(lanternRadius,lanternRadius,.39,deckY+.18,iron);
  insert(new T.CylinderGeometry(lanternRadius-.07,lanternRadius-.07,3.45,32,1,true),glass,0,deckY+2.06,0);
  const mullion=new T.CylinderGeometry(.048,.049,3.60,8);
  for(let i=0;i<12;i++){
    const theta=i*Math.PI/6;
    insert(mullion,iron,(lanternRadius-.035)*Math.cos(theta),deckY+2.03,(lanternRadius-.035)*Math.sin(theta));
  }
  cylinder(lanternRadius+.43,lanternRadius+.43,.18,deckY+3.90,iron);
  cylinder(.36,lanternRadius+.43,1.19,deckY+4.58,iron);
  cylinder(.043,.053,.72,roofY-.22,iron,9);
  const optic=new T.MeshStandardMaterial({color:0xffe2a0,emissive:0xffb65e,emissiveIntensity:.14,roughness:.28});
  cylinder(.63,.63,.96,deckY+2.26,optic,20);
  const beam=new T.Group();
  beam.position.y=deckY+2.27;
  root.add(beam);
  const glow={value:0};
  const shaft=new T.ShaderMaterial({
    uniforms:{glow},transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 rayUV;void main(){rayUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float glow;varying vec2 rayUV;void main(){
      float fade=pow(max(0.,1.-abs(rayUV.x-.5)*2.),1.8)*(1.-smoothstep(.22,1.,rayUV.y));
      gl_FragColor=vec4(1.,.73,.38,fade*glow*.17);
      #include <colorspace_fragment>
    }`
  });
  const shape=new T.BufferGeometry();
  shape.setAttribute('position',new T.Float32BufferAttribute([-.31,0,2.1,.31,0,2.1,-8.4,0,97,8.4,0,97],3));
  shape.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1,1,1],2));
  shape.setIndex([0,1,2,1,3,2]);
  for(const theta of [0,Math.PI/2]){
    const ray=new T.Mesh(shape,shaft);
    if(theta) ray.rotation.z=theta;
    beam.add(ray);
  }
  return (seconds,dusk)=>{
    optic.emissiveIntensity=.16+3.0*dusk;
    beam.visible=dusk>.06;
    beam.rotation.y=seconds*.49;
    glow.value=dusk;
  };
}

function pierFittings(group,lampHeads){
  const iron=new T.MeshStandardMaterial({color:0x414a48,roughness:.65,metalness:.28});
  const rope=new T.MeshStandardMaterial({color:0x967d57,roughness:.96});
  const brass=new T.MeshStandardMaterial({color:0x9f794d,roughness:.64,metalness:.38});
  const posts=new T.LatheGeometry([
    new T.Vector2(.29,0),new T.Vector2(.29,.048),new T.Vector2(.18,.064),new T.Vector2(.155,.37),
    new T.Vector2(.217,.421),new T.Vector2(.214,.499),new T.Vector2(.153,.514),new T.Vector2(0,.514)
  ],12);
  const ring=new T.TorusGeometry(.141,.021,6,17);
  const stem=new T.CylinderGeometry(.065,.101,2.84,9);
  const casing=new T.LatheGeometry([
    new T.Vector2(.176,0),new T.Vector2(.176,.047),
    new T.Vector2(.121,.079),new T.Vector2(.063,.142),new T.Vector2(0,.165)
  ],12);
  const warm=new T.MeshBasicMaterial({color:0xb78548});
  const lantern=new T.CylinderGeometry(.13,.14,.219,7);
  const fitting=(geometry,material,x,y,z)=>{
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    group.add(mesh);
    return mesh;
  };
  for(let i=0;i<7;i++){
    const x=139+i*12.53;
    for(const side of [-1,1]){
      const z=112+side*5.69;
      fitting(posts,iron,x,0,z);
      fitting(ring,brass,x+.12,.205,z).rotateY(Math.PI*.58);
      if(i===2||i===4||i===6){
        const points=new T.CatmullRomCurve3([
          new T.Vector3(x,.319,z),
          new T.Vector3(x+.24,.105,z+side*.12),
          new T.Vector3(x+.62,.025,z+side*.37),
          new T.Vector3(x+.41,.008,z+side*.67)
        ]);
        fitting(new T.TubeGeometry(points,10,.027,5,false),rope,0,0,0);
      }
      if(i%2===0){
        const lampX=x+4.5,lampZ=112+side*6.39;
        if(side<0&&Math.abs(lampX-harborWalkX(lampZ))<4.7) continue;
        fitting(stem,iron,lampX,1.42,lampZ);
        fitting(casing,iron,lampX,3.012,lampZ);
        fitting(lantern,warm,lampX,2.907,lampZ);
        lampHeads.push({position:new T.Vector3(lampX,2.81,lampZ-side*2.2),floor:.023});
      }
    }
  }
  const unlit=new T.Color(0xc09463),lit=new T.Color(0xffdc9f);
  return dusk=>warm.color.copy(unlit).lerp(lit,dusk);
}
