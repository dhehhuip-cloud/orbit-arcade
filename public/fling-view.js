import * as T from './three.js';
import {flingPlacements,flingBuildings,flingStatic,flingDevices} from './fling-map.js';
const cream=0xf2d29b,ink=0x24353c,glass=0x689ea6,metal=0x889aa0,wood=0x9b6b4a;
const geometry={box:new T.BoxGeometry(),ball:new T.SphereGeometry(.5,22,14),drum:new T.CylinderGeometry(.5,.5,1,18),
  cone:new T.CylinderGeometry(.06,.5,1,18),ring:new T.TorusGeometry(.36,.14,8,22),hip:new T.CylinderGeometry(0,1,1,4)};
const materials=new Map();
function material(color,kind='matte'){
  const key=color+kind;
  if(!materials.has(key)) materials.set(key,new T.MeshStandardMaterial({
    color,roughness:kind==='metal'?.38:kind==='water'?.25:.83,metalness:kind==='metal'?.56:0,
    transparent:kind==='water',opacity:kind==='water'?.81:1,emissive:kind==='light'?color:0,emissiveIntensity:.52
  }));
  return materials.get(key);
}
function model(parent,shape,paint,x,y,z,w,h,d,finish){
  const mesh=new T.Mesh(geometry[shape],material(paint,finish));
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);
  mesh.castShadow=h>.21&&w>.13&&d>.13;
  mesh.receiveShadow=h<.75||w>2;

  return mesh;
}
const block=(parent,paint,x,y,z,w,h,d,finish)=>model(parent,'box',paint,x,y,z,w,h,d,finish);
const sphere=(parent,paint,x,y,z,w,h,d)=>model(parent,'ball',paint,x,y,z,w,h,d);
function wheel(parent,color,x,y,z,w,h,d){
  const item=model(parent,'ring',color,x,y,z,w,d,h);
  item.rotateX(Math.PI/2);return item;
}
function furniture(parent,type){
  const {size:[w,h,d],model:kind,color}=type;
  const b=(color,x,y,z,a,c,e,finish)=>block(parent,color,x,y,z,a,c,e,finish);
  const tube=(shape,color,x,y,z,a,c,e)=>model(parent,shape,color,x,y,z,a,c,e);
  const front=d/2;
  const legs=(height,diameter=.075)=>{for(const x of [-.38,.38]) for(const z of [-.37,.37]) b(wood,x*w,-h/2+height/2,z*d,diameter,height,diameter);};
  if(kind==='ball'||kind==='balloon'){
    sphere(parent,color,0,0,0,w,h,d);
    for(let i=0;i<3;i++) {
      const band=tube('ring',type.id==='basket'?ink:cream,0,0,0,w*1.02,w*1.02,w*.058);
      band.geometry=new T.TorusGeometry(.487,.012,5,24);
      band.rotation.set(i*.97,i*1.25,i*.86);
    }
    if(kind==='balloon') tube('cone',color,0,-h*.49,0,.16,.20,.16);
  }else if(kind==='crate'){
    b(color,0,0,0,w*.95,h*.96,d*.96);
    for(const z of [-front,front]){
      for(const x of [-.41,.41]) b(wood,x*w,0,z,w*.11,h,.045);
      b(cream,0,0,z,w*.92,h*.09,.035).rotation.z=.44;
    }
    if(type.id==='ice') b(0xc1e2eb,0,h*.47,0,w*.89,.07,d*.91);
  }else if(kind==='pallet'){
    for(let i=0;i<6;i++) b(i%2?color:0xc69e6e,0,h*.23,(i-2.5)*d/6,w,h*.50,d*.14);
    for(const x of [-.37,0,.37]) b(wood,x*w,-h*.23,0,w*.12,h*.53,d);
  }else if(kind==='chair'||kind==='stool'||kind==='table'){
    const height=kind==='chair'?h*.37:h*.93;
    legs(height);
    b(color,0,-h/2+height,0,w,h*.12,d);
    if(kind==='chair'){
      for(const x of [-.37,.37]) b(wood,x*w,h*.19,-front*.79,.08,h*.62,.08);
      b(color,0,h*.34,-front*.78,w*.84,h*.26,.11);
    }
  }else if(kind==='fridge'){
    b(color,0,0,0,w,h,d);
    b(0xd2eee3,0,.12,front,w*.90,h*.83,.08,'metal');
    b(ink,0,h*.19,front+.04,w*.91,.025,.025);
    for(const y of [-.2,.61]) b(metal,w*.33,y,front+.09,.075,.25,.1,'metal');
  }else if(kind==='plant'){
    tube('drum',color,0,-h*.29,0,w*.87,h*.43,d*.87);
    tube('drum',wood,0,-h*.06,0,w*.82,.04,d*.82);
    for(let i=0;i<7;i++){
      const angle=i*2.4;
      sphere(parent,i%2?0x539479:0x88ad76,Math.sin(angle)*w*.26,(i%4)*.10,Math.cos(angle)*w*.22,w*.42,h*.38,d*.28)
        .rotation.set(.39,angle,-.56);
    }
  }else if(kind==='cone'){
    tube('cone',color,0,.04,0,w*.78,h*.90,d*.78);
    b(ink,0,-h*.46,0,w,h*.09,d);
    tube('drum',cream,0,h*.04,0,w*.43,h*.10,d*.43);
  }else if(kind==='drum'){
    tube('drum',color,0,0,0,w*.94,h,d*.94);
    for(const y of [-.45,-.23,.23,.45]) tube('drum',ink,0,y*h,0,w,h*.055,d);
    tube('drum',cream,w*.25,h*.505,0,w*.16,.035,d*.18);
  }else if(kind==='tire'){
    wheel(parent,color,0,0,0,w,h,d);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      const tread=b(type.id==='tire'?0x4c4d52:cream,Math.sin(a)*w*.43,0,Math.cos(a)*d*.43,w*.10,h*.72,d*.065);
      tread.rotation.y=a;
    }
  }else if(kind==='pillow'){
    sphere(parent,color,0,0,0,w,h,d);
    sphere(parent,cream,0,0,0,w*.99,h*.12,d*.98);
  }else if(kind==='sofa'){
    b(ink,0,-h*.34,0,w,h*.28,d);
    for(const x of [-.22,.22]) sphere(parent,color,x*w,-h*.08,d*.11,w*.91,h*.43,d*.82);
    for(const x of [-.46,.46]) sphere(parent,color,x*w,.02,0,w*.19,h*.67,d);
    sphere(parent,color,0,h*.18,-d*.32,w,h*.64,d*.45);
  }else if(kind==='cart'||kind==='board'){
    b(ink,0,-h*.2,0,w*.88,h*.15,d);
    for(const x of [-.41,.41])for(const z of [-.35,.35]){
      tube('drum',ink,x*w,-h*.38,z*d,h*.23,w*.095,h*.23).rotation.z=Math.PI/2;
    }
    if(kind==='cart'){
      for(const y of [.03,.19,.33]){
        b(color,0,h*y,-front,w,h*.045,.045);
        for(const x of [-.47,.47]) b(color,w*x,h*y,0,.04,h*.045,d);
      }
      for(const x of [-.46,.46])b(color,x*w,.03,front*.88,.055,h*.82,.055);
      b(color,0,h*.42,front*.95,w,.1,.09);
    }else b(color,0,h*.07,0,w,h*.23,d);
  }else if(kind==='fan'||kind==='coil'){
    if(kind==='fan'){
      tube('drum',ink,0,-h*.44,0,w,h*.12,d);
      b(color,0,-h*.18,0,.11,h*.55,.11);
      const grid=tube('ring',metal,0,h*.21,.08,w,w,.18);
      for(let i=0;i<5;i++) b(color,0,h*.21,.08,w*.70,.05,.07).rotation.z=i*Math.PI/5;
      grid.name='fan grille';
    }else{
      for(let i=0;i<9;i++) tube('ring',color,0,(i-4)*h*.105,0,w,w,h*.18).rotateX(Math.PI/2);
    }
  }else if(kind==='ladder'){
    for(const x of [-.43,.43]) b(color,x*w,0,0,w*.12,h,d,'metal');
    for(let i=-4;i<=4;i++) b(metal,0,i*h*.099,0,w*.82,.058,d*.86,'metal');
  }else if(['bucket','bin','bobbin','canister'].includes(kind)){
    tube('drum',color,0,0,0,w*.84,h*.85,d*.84);
    for(const y of [-.44,.44]) tube('drum',kind==='bobbin'?wood:ink,0,y*h,0,w,h*.10,d);
    if(kind==='canister') b(cream,0,h*.48,0,w*.44,h*.08,d*.44,'metal');
    if(kind==='bucket') tube('ring',metal,0,h*.18,0,w*1.09,h*1.23,d*.15);
    if(kind==='bobbin') for(let i=-3;i<=3;i++) tube('drum',cream,0,i*h*.10,0,w*.85,h*.044,d*.85);
    if(kind==='bin') b(cream,0,h*.13,front*.84,w*.36,h*.16,.034);
  }else if(kind==='kettle'){
    sphere(parent,color,0,-h*.07,0,w*.78,h*.82,d);
    tube('cone',metal,-w*.42,h*.13,0,w*.29,h*.48,d*.39).rotation.z=.55;
    tube('ring',ink,w*.37,h*.08,0,w*.62,h*.73,d*.24);
    b(ink,0,h*.43,0,w*.31,.055,d*.32);
  }else if(kind==='speaker'||kind==='console'){
    b(color,0,0,0,w,h,d,kind==='console'?'metal':'matte');
    b(ink,0,h*.15,front,w*.87,h*.51,.035);
    if(kind==='speaker'){
      for(const [y,scale] of [[.28,.43],[-.16,.60]]) {
        tube('drum',metal,0,y*h,front,w*scale,.048,w*scale).rotateX(Math.PI/2);
        sphere(parent,ink,0,y*h,front+.023,w*scale*.67,w*scale*.67,.045);
      }
    }else{
      b(0x59bfab,0,h*.18,front+.034,w*.62,h*.33,.025,'light');
      for(let i=-2;i<=2;i++) b(cream,i*w*.126,-h*.21,front+.021,w*.054,h*.072,.044);
    }
  }else if(kind==='buoy'){
    sphere(parent,color,0,-h*.11,0,w,h*.78,d);
    tube('drum',cream,0,-h*.11,0,w*1.015,h*.13,d*1.015);
    tube('ring',ink,0,h*.38,0,w*.27,h*.34,d*.24);
  }else if(kind==='anchor'){
    b(color,0,0,0,w*.10,h*.87,d*.45,'metal');
    tube('ring',metal,0,h*.35,0,w*.26,h*.25,d*.37);
    for(const x of [-1,1]){
      b(color,w*.24*x,-h*.35,0,w*.55,h*.105,d*.58,'metal').rotation.z=x*.38;
      b(metal,w*.44*x,-h*.27,0,w*.16,h*.28,d,'metal').rotation.z=-x*.48;
    }
  }else if(kind==='paddle'){
    b(wood,0,0,-d*.10,w*.22,h*.77,d*.80);
    sphere(parent,color,0,0,d*.33,w,h,d*.35);
  }else if(kind==='beacon'){
    tube('drum',ink,0,-h*.43,0,w,h*.13,d);
    b(metal,0,-h*.105,0,w*.26,h*.65,d*.26,'metal');
    block(parent,0xffaa55,0,h*.31,0,w*.72,h*.29,d*.72,'light');
    b(ink,0,h*.46,0,w*.78,h*.07,d*.78);
  }else if(kind==='sign'||kind==='barrier'){
    b(color,0,h*.19,0,w,h*.35,.13);
    for(const x of [-.35,.35])b(ink,w*x,-h*.1,0,.07,h*.8,d*.55);
    for(let i=0;i<3;i++) b(cream,(i-1)*w*.29,h*.19,.075,w*.1,h*.22,.03).rotation.z=-.3;
  }else{
    b(color,0,0,0,w,h,d,kind==='beam'?'metal':'matte');
    if(kind==='beam'){
      for(const end of [-1,1]) b(ink,end*w*.501,0,0,.012,h*.74,d*.76);
      b(0xa3bbbd,0,h*.51,0,w,.013,d*.93);
    }else{
      const stripe=kind==='brick'?0xd19269:ink;
      b(stripe,0,h*.22,front,w*.84,.045,.023);
      b(metal,0,-.07,front+.025,w*.24,.08,.049,'metal');
      if(kind==='radio') for(let i=0;i<5;i++) b(cream,(i-2)*.09,0,front+.043,.027,.115,.017);
    }
  }
}
function building(stage,data,sign){
  const {x,z,w,d,h,paint,roof,style}=data;
  const group=new T.Group();group.position.set(x,0,z);stage.add(group);
  const b=(color,x,y,z,w,h,d,finish)=>block(group,color,x,y,z,w,h,d,finish);
  const reach=(w-3.8)/2;
  b(0x6d7774,0,.016,0,w-.6,.03,d-.6);
  b(paint,0,h/2,-d/2,w,h,.48);
  for(const side of [-1,1]){
    b(paint,side*w/2,h/2,0,.48,h,d);
    b(paint,side*(w+3.8)/4,h/2,d/2,reach,h,.48);
    b(ink,side*2,1.67,d/2+.2,.18,3.32,.26);
    b(cream,side*(w/2-.52),1.18,d/2+.27,.13,2.38,.13);
    const bays=style==='warehouse'?2:3;
    for(let i=0;i<bays;i++){
      const width=reach/(bays+1),u=side*(2.25+(i+.65)*width);
      b(ink,u,h*.56,d/2+.25,width*.82,h*.31,.065);
      b(glass,u,h*.56,d/2+.29,width*.68,h*.26,.07,'metal');
      b(cream,u,h*.56,d/2+.34,.055,h*.25,.035);
      b(cream,u,h*.56,d/2+.34,width*.68,.049,.034);
    }
    b(cream,side*(w-.9)/2,3.37,d/2+.20,.24,.16,.35,'light');
  }
  b(paint,0,(h+3.25)/2,d/2,3.8,h-3.25,.48);
  b(roof,0,h+.25,0,w+.65,.50,d+.7);
  b(cream,0,h-.25,d/2+.30,w+.3,.09,.20);
  if(style==='house'){
    const top=model(group,'hip',roof,0,h+1.25,0,w*.74,2.1,d*.76);
    top.rotation.y=Math.PI*.25;
  }else{
    for(let i=0;i<6;i++) b(roof,(i-2.5)*w/6,h+.57,0,.12,.15,d+.68);
    b(metal,w*.30,h+1,-d*.28,1.8,.5,1.4,'metal');
  }
  for(let i=0;i<4;i++) b(i%2?0x4e6261:0x628c84,0,.04,d/2-2+i*.46,3.5,.018,.18);
  if(style!=='house') {
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        b(wood,side*(w/2-.65),.62+i*.61,-d*.24,.65,.1,d*.44);
      }
      for(const offset of [-1,1])b(ink,side*(w/2-.65),1.18,-d*.24+offset*d*.21,.11,2.36,.11);
    }
  }
  if(style==='market') for(let i=0;i<10;i++){
    b(i%2?roof:cream,(i-4.5)*w*.089,3.39,d/2+.87,w*.09,.095,1.2).rotateX(.14);
  }
  sign(group,data.name,0,3.88,d/2+.73,'#fff0cd',.72);
}
function surfaceTexture(green){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d');
  const pixels=ctx.createImageData(128,128);
  for(let z=0;z<128;z++)for(let x=0;x<128;x++){
    const i=(z*128+x)*4;
    const base=green?185:207;
    const grain=(Math.sin(x*98.21+z*344.3)*45678)%1;
    const patch=Math.sin(Math.PI*x/32)*Math.cos(Math.PI*z/32);
    const tone=base+grain*(green?24:15)+patch*(green?15:5);
    pixels.data.set([tone,tone+(green?6:0),tone,255],i);
  }
  ctx.putImageData(pixels,0,0);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.repeat.set(green?32:28,green?27:3);
  texture.anisotropy=4;
  return texture;
}
function batchTerrain(stage,excluded){
  const batches=new Map(),stageMatrix=new T.Matrix4();
  stage.updateMatrixWorld(true);
  const inverseStage=stage.matrixWorld.clone().invert();
  const visit=node=>{
    if(excluded.has(node)) return;
    if(node.isMesh&&!node.isInstancedMesh&&!node.material.transparent&&!node.material.isShaderMaterial){
      const key=[node.geometry.id,node.material.id,node.castShadow,node.receiveShadow].join('/');
      if(!batches.has(key)) batches.set(key,[]);
      batches.get(key).push(node);
    }
    node.children.forEach(visit);
  };
  visit(stage);
  for(const meshes of batches.values()){
    if(meshes.length<4)continue;
    const first=meshes[0];
    const instances=new T.InstancedMesh(first.geometry,first.material,meshes.length);
    instances.castShadow=first.castShadow;instances.receiveShadow=first.receiveShadow;
    for(const [index,mesh] of meshes.entries()){
      instances.setMatrixAt(index,stageMatrix.multiplyMatrices(inverseStage,mesh.matrixWorld));
      mesh.removeFromParent();
    }
    instances.computeBoundingSphere();
    stage.add(instances);
  }
}
export function buildFlingView(stage,sign){
  const turf=block(stage,0x70917e,0,-.70,0,140,1.4,118);
  turf.material=turf.material.clone();turf.material.map=surfaceTexture(true);
  const asphalt=block(stage,0x67777c,0,.014,3,137,.028,7);
  asphalt.material=asphalt.material.clone();asphalt.material.map=surfaceTexture(false);
  const avenue=block(stage,0x67777c,0,.015,-10,8,.03,91);
  avenue.material=asphalt.material;
  const sky=new T.Mesh(new T.SphereGeometry(215,22,12),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 vSky; void main(){vSky=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
    fragmentShader:`varying vec3 vSky;
      void main(){
        vec3 d=normalize(vSky);
        float h=clamp(d.y,0.,1.);
        float cloud=sin(d.x*13.+sin(d.z*9.)*1.6)+cos(d.z*20.-d.x*4.)*.64;
        vec3 sky=mix(vec3(.73,.79,.80),vec3(.31,.54,.65),pow(h,.47));
        sky=mix(sky,vec3(.86,.88,.84),smoothstep(.83,1.55,cloud)*smoothstep(.03,.20,h)*.62);
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder=-10;
  stage.add(sky);
  block(stage,0x626b67,0,.02,-22,35,.04,32);
  for(let i=-11;i<=11;i++) block(stage,cream,i*6,.034,3,2.6,.018,.092);
  for(let i=-3;i<=3;i++) block(stage,0xe9dfc9,i*.8,.037,7,.44,.022,2.1);
  for(const [x,y,z,w,h,d] of flingStatic.slice(1,10)){
    block(stage,0x6e8180,x,y,z,w,h,d);block(stage,cream,x,y+h*.49,z,w+.05,.08,d+.08);
  }
  for(const [x,y,z,w,h,d] of flingStatic.slice(-6)) block(stage,0x79877e,x,y,z,w,h,d);
  for(const data of flingBuildings) building(stage,data,sign);
  const pond=model(stage,'drum',0x6aacba,-47,.036,26,17,.065,17,'water');
  const moving=[];
  for(const {key,x,z,r,color,name} of flingDevices){
    if(key!=='float') model(stage,'drum',color,x,.048,z,r*2,.06,r*2);
    const rim=wheel(stage,color,x,.10,z,r*1.8,.014,r*1.8);
    rim.geometry=new T.TorusGeometry(.55,.012,7,42);
    if(key==='target'){
      for(const [radius,paint] of [[1.9,ink],[1.56,cream],[1.2,color],[.80,cream],[.41,0xdd5e51]]){
        const panel=model(stage,'drum',paint,x,2.06,z-2.15+(.1*(2-radius)),radius*2,.11,radius*2);
        panel.rotateX(Math.PI/2);
      }
    }
    if(['magnet','airbrake','vortex'].includes(key)){
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        const strip=block(stage,cream,x+Math.sin(a)*r*.78,.089,z+Math.cos(a)*r*.78,.17,.019,r*.24);
        strip.rotation.y=a;
      }
    }
    if(key==='fan'){
      const rotor=new T.Group();rotor.position.set(x-3.55,1.55,z);stage.add(rotor);
      for(let i=0;i<5;i++){
        block(rotor,metal,0,0,0,.12,3.01,.31,'metal').rotation.x=i*Math.PI/5;
      }
      moving.push(rotor);
    }
    sign(stage,name,x,r*.12+.7,z+r*.93,'#ffe6b5',.56);
  }
  for(const [x,z] of [[-11,10],[11,10],[-10,24],[10,24],[-20,24],[18,-14],[-18,31],[35,33],[-48,5],[48,-8]]){
    model(stage,'drum',wood,x,1,z,.39,2,.38);
    for(let i=0;i<6;i++){
      const a=i*2.4;
      sphere(stage,i%2?0x69956f:0x477a64,x+Math.sin(a)*1.15,3.25+i*.10,z+Math.cos(a)*1.15,2.8,2.2,2.7);
    }
  }
  const patches=[[-12,18],[-15,26],[13,20],[13,25],[21,19],[-37,19],[-38,24],[35,11],[49,-6],[-51,35]];
  const shrubs=new T.InstancedMesh(geometry.ball,material(0x6f9977),patches.length*15);
  const frame=new T.Object3D();
  patches.forEach(([x,z],i)=>{
    for(let k=0;k<15;k++){
      const angle=k*2.39996,spread=Math.sqrt(k/14);
      frame.position.set(x+Math.sin(angle)*spread*1.5,.15+(k%3)*.085,z+Math.cos(angle)*spread);
      frame.scale.set(.58+(k%3)*.08,.43+(k%5)*.08,.42+(k%4)*.071);
      frame.rotation.y=angle;frame.updateMatrix();
      shrubs.setMatrixAt(i*15+k,frame.matrix);
    }
  });
  stage.add(shrubs);
  for(const [x,z] of [[-7,7],[7,7],[-7,-6],[7,-6],[-43,6],[38,7],[-44,-18],[42,18]]){
    model(stage,'drum',ink,x,1.62,z,.124,3.24,.124);
    block(stage,0xf4c17e,x,3.26,z,.48,.14,.40,'light');
    block(stage,ink,x,3.36,z,.52,.08,.43);
  }
  model(stage,'drum',0x628e83,0,.043,20,14,.08,14);
  wheel(stage,0xe5d6a5,0,.08,20,13,.022,13).geometry=new T.TorusGeometry(.5,.011,6,50);
  sign(stage,'리벳 만 적재장',-6,2.55,13.8,'#ffe8ad',1.1);
  sign(stage,'안전 구역',0,2.41,24.4,'#b7f3d2',.64);
  batchTerrain(stage,new Set(moving));
  const objects=flingPlacements.map(({type,x,z})=>{
    const mesh=new T.Group();
    mesh.position.set(x,type.size[1]/2+.04,z);
    stage.add(mesh);furniture(mesh,type);
    const shadow=new T.Mesh(new T.CircleGeometry(1,16),new T.MeshBasicMaterial({transparent:true,color:0x182f32,opacity:.18,depthWrite:false}));
    shadow.rotation.x=-Math.PI/2;stage.add(shadow);
    shadow.scale.set(type.size[0]*.48,type.size[2]*.5,1);
    return {mesh,shadow,type};
  });
  // Render simple silhouettes in three draw calls when extended frame times demand it.
  const simpleMaterial=new T.MeshLambertMaterial();
  const simpleMeshes=[
    new T.InstancedMesh(geometry.box,simpleMaterial,objects.length),
    new T.InstancedMesh(geometry.ball,simpleMaterial,objects.length),
    new T.InstancedMesh(geometry.drum,simpleMaterial,objects.length)
  ];
  const simpleMatrix=new T.Matrix4(),simpleScale=new T.Vector3(),simpleColor=new T.Color();
  for(const mesh of simpleMeshes){
    mesh.count=0;
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    stage.add(mesh);
  }
  function simpleProp(object){
    const {mesh,type}=object;
    const batch=simpleMeshes[['ball','balloon'].includes(type.model)?1:
      ['drum','tire','bin','bucket','canister','bobbin','buoy'].includes(type.model)?2:0];
    const i=batch.count++;
    simpleMatrix.compose(mesh.position,mesh.quaternion,simpleScale.fromArray(type.size));
    batch.setMatrixAt(i,simpleMatrix);
    batch.setColorAt(i,simpleColor.setHex(type.color));
  }
  let simple=false;
  const cables=new Map();
  const tubes=new T.CylinderGeometry(1,1,1,8);
  const a=new T.Vector3(),b=new T.Vector3(),delta=new T.Vector3(),yAxis=new T.Vector3(0,1,0),q=new T.Quaternion();
  let data,havePose=false;
  const dolls=new Map();
  function cable(key,color,start,end){
    if(!cables.has(key)){
      const line=new T.Mesh(tubes,new T.MeshBasicMaterial({color,transparent:true,opacity:.85,depthWrite:false}));
      stage.add(line);cables.set(key,line);
    }
    const line=cables.get(key);line.visible=true;
    delta.subVectors(end,start);line.position.copy(start).addScaledVector(delta,.5);
    const length=delta.length();
    line.scale.set(.033,length,.033);
    if(length>.001) line.quaternion.setFromUnitVectors(yAxis,delta.divideScalar(length));
  }
  return {
    objects,
    setSimple(value){simple=value;sky.visible=!value;},
    ragdoll(id,avatar,dt,visible){
      const pose=data?.dolls[id]?.parts;
      let doll=dolls.get(id);
      if(!pose){
        if(doll){doll.group.removeFromParent();dolls.delete(id);}
        return false;
      }
      if(!doll){
        const group=new T.Group();stage.add(group);
        const cloth=avatar.body.material.color.getHex();
        const parts=[
          sphere(group,cloth,0,0,0,.49,.60,.37),sphere(group,0xdba482,0,0,0,.36,.40,.34),
          sphere(group,cloth,0,0,0,.18,.54,.18),sphere(group,cloth,0,0,0,.18,.54,.18),
          sphere(group,0x35404c,0,0,0,.19,.68,.21),sphere(group,0x35404c,0,0,0,.19,.68,.21)
        ];
        sphere(parts[1],0x30292b,0,.32,-.09,.98,.52,.92);
        for(const part of parts.slice(4)) sphere(part,0x433830,0,-.43,.25,1,.26,1.4);
        doll={group,parts,new:true};
        dolls.set(id,doll);
      }
      doll.group.visible=visible;
      const alpha=doll.new?1:1-Math.exp(-dt*25);
      for(const [i,part] of doll.parts.entries()){
        const row=pose[i];
        part.position.lerp(a.set(row[0],row[1],row[2]),alpha);
        part.quaternion.slerp(q.set(row[3],row[4],row[5],row[6]),alpha);
      }
      doll.new=false;
      return true;
    },
    receive(packet){if(!data||packet.revision>=data.revision) data=packet;},
    render(dt,time,eye,localId,heldId,prediction,pendingGrab){
      pond.material.opacity=.75+Math.sin(time*.001)*.05;
      for(const rotor of moving) rotor.rotation.x=time*.008;
      if(!data) return;
      const blend=1-Math.exp(-dt*22);
      for(const batch of simpleMeshes) batch.count=0;
      objects.forEach(({mesh,shadow,type},i)=>{
        const row=data.objects[i];
        if(!row) return;
        a.set(row[0],row[1],row[2]);q.set(row[3],row[4],row[5],row[6]);
        if(i===heldId) a.add(prediction);
        const visible=i===heldId||a.distanceToSquared(eye)<2601;
        mesh.visible=visible&&!simple;
        shadow.visible=visible&&!simple&&a.distanceToSquared(eye)<1024;
        if(!havePose||mesh.position.distanceToSquared(a)>81){mesh.position.copy(a);mesh.quaternion.copy(q);}
        else{mesh.position.lerp(a,i===heldId?1-Math.exp(-dt*42):blend);mesh.quaternion.slerp(q,blend);}
        if(simple&&visible) simpleProp(objects[i]);
        shadow.position.set(mesh.position.x,.052,mesh.position.z);
        shadow.material.opacity=.18*T.MathUtils.clamp(1-(mesh.position.y-type.size[1]/2)/8,0,1);
      });
      for(const batch of simpleMeshes) if(batch.count){
        batch.instanceMatrix.needsUpdate=true;
        batch.instanceColor.needsUpdate=true;
      }
      havePose=true;
      for(const [id,doll] of dolls) if(!data.dolls[id]){
        doll.group.removeFromParent();
        dolls.delete(id);
      }
      const live=new Set();
      if(pendingGrab&&!data.holds[localId]){
        a.copy(eye);a.y-=.27;
        cable('pending-grab',0x90d9c9,a,pendingGrab.mesh.position);
        live.add('pending-grab');
      }
      for(const [owner,hold] of Object.entries(data.holds)){
        const object=objects[hold.id]?.mesh??dolls.get(hold.id)?.parts[0];
        if(!object)continue;
        if(owner===localId) a.copy(eye);
        else a.set(...hold.eye);
        a.y-=.27;
        b.set(...hold.pivot).applyQuaternion(object.quaternion).add(object.position);
        cable(owner,0x77ffe2,a,b);live.add(owner);
      }
      for(const [first,second] of data.joints){
        const key=first+':'+second;
        cable(key,0xffbd5b,objects[first].mesh.position,objects[second].mesh.position);live.add(key);
      }
      for(const [key,line] of cables){
        if(live.has(key))continue;
        line.removeFromParent();line.material.dispose();cables.delete(key);
      }
    },
    highlight(object){
      for(const item of objects){
        const active=object===item;
        if(active!==item.highlighted){
          item.shadow.scale.multiplyScalar(active?1.24:item.highlighted?1/1.24:1);
          item.highlighted=active;
        }
      }
    }
  };
}
