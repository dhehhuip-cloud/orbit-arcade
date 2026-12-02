import * as T from './three.js';
import {coastHeight,coastShore,coastStops} from './world.js';
import {buildBeach,buildBeachLife,buildDistricts,scallopGeometry} from './coast-detail.js';

export function buildCoast(group,sign,{beachLife=true}={}) {
  const sunPosition=new T.Vector3(510,95,-270);
  const skyMaterial=new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false, fog:false,
    uniforms:{sun:{value:sunPosition.clone().normalize()},day:{value:1}},
    vertexShader:`varying vec3 direction;
      void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 direction;uniform vec3 sun;uniform float day;
      void main(){vec3 ray=normalize(direction);float h=max(ray.y,0.);
        vec3 sky=mix(vec3(.93,.65,.47),vec3(.20,.49,.75),pow(h,.48));
        float s=max(dot(ray,sun),0.);
        sky+=vec3(.53,.26,.09)*pow(s,22.);
        sky=mix(sky,vec3(1.,.95,.75),smoothstep(.99948,.99978,s));
        float clouds=sin(ray.x*21.+ray.z*19.+sin(ray.z*28.)*1.7)
          +sin(ray.x*37.-ray.z*34.)*.34;
        sky=mix(sky,vec3(.99,.76,.60),smoothstep(.69,1.22,clouds)*smoothstep(.025,.14,h)*(1.-smoothstep(.20,.31,h))*.42);
        vec2 cell=floor(vec2(atan(ray.z,ray.x),ray.y)*290.);
        float r=fract(sin(dot(cell,vec2(13.41,73.7)))*41265.2);
        float stars=step(.995,r)*smoothstep(.04,.25,h);
        float moon=smoothstep(.9993,.99968,dot(ray,normalize(vec3(.2,.51,-.8))));
        vec3 night=mix(vec3(.035,.050,.095),vec3(.008,.018,.049),h)+stars*.46+moon*vec3(.62,.74,.87);
        gl_FragColor=vec4(mix(night,sky,day),1.);
        #include <colorspace_fragment>
      }`
  });
  const sky=new T.Mesh(new T.SphereGeometry(1050,32,18),skyMaterial);
  sky.renderOrder=-10;
  group.add(sky);

  const terrain=new T.PlaneGeometry(620,820,124,164);
  terrain.rotateX(-Math.PI/2);
  terrain.translate(-100,0,0);
  const vertices=terrain.attributes.position;
  const colors=[];
  const grass=new T.Color(0x75866d), sand=new T.Color(0xe0c197), wetSand=new T.Color(0xaf947d), stone=new T.Color(0x829389);
  const color=new T.Color();
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),z=vertices.getZ(i),shore=coastShore(z);
    const height=coastHeight(x,z);
    vertices.setY(i,x>shore?Math.max(-5,-(x-shore)*.26):height);
    const blend=T.MathUtils.smoothstep(x-shore,-32,-5);
    const grain=.91+.09*Math.sin(x*.29+Math.sin(z*.21))*Math.cos(z*.42);
    const wet=T.MathUtils.smoothstep(x-shore,-8,1)*.75;
    color.copy(grass).lerp(stone,Math.min(.68,height/38)).lerp(sand,blend).lerp(wetSand,wet).multiplyScalar(grain);
    colors.push(color.r,color.g,color.b);
  }
  terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  terrain.computeVertexNormals();
  group.add(new T.Mesh(terrain,new T.MeshStandardMaterial({vertexColors:true,roughness:1})));

  const water=new T.ShaderMaterial({
    uniforms:{seconds:{value:0},sun:{value:sunPosition},day:{value:1}},
    vertexShader:`varying vec3 p;
      void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec3 p;uniform float seconds;uniform vec3 sun;uniform float day;
      void main(){
        float shore=163.+27.*cos(p.z*.013)+16.*sin(p.z*.026);
        float t=seconds*.9;
        vec2 q=p.xz;
        float d=max(0.,p.x-shore);
        float a=sin(q.x*.34+q.y*.12+t),b=sin(q.y*.42-q.x*.09-t*1.3);
        vec3 deep=vec3(.025,.18,.25), shallow=vec3(.075,.49,.46);
        vec3 c=mix(shallow,deep,smoothstep(0.,125.,d));
        vec3 n=normalize(vec3(.043*a+.023*sin(q.x*.15-q.y*.21+t*.63),1.,.07*b));
        vec3 v=normalize(cameraPosition-p), l=normalize(sun);
        float specular=max(dot(n,normalize(v+l)),0.);
        float gleam=pow(specular,106.)+.18*pow(specular,25.);
        c+=vec3(.65,.40,.21)*gleam;
        c+=vec3(.12,.16,.15)*(a*b*.12+.22*pow(1.-max(v.y,0.),3.));
        c=mix(c,vec3(.65,.76,.69),(1.-smoothstep(1.,16.,abs(d-2.)))*smoothstep(.35,.94,sin(d*.37+t+sin(q.y*.12)))*.57);
        gl_FragColor=vec4(c*mix(vec3(.20,.28,.46),vec3(1.),day),1.);
        #include <colorspace_fragment>
      }`
  });
  const sea=new T.Mesh(new T.PlaneGeometry(1600,1650),water);
  sea.rotation.x=-Math.PI/2;
  sea.position.set(360,-.34,0);
  group.add(sea);

  const shapes={shell:scallopGeometry(),box:new T.BoxGeometry(1,1,1),cylinder:new T.CylinderGeometry(.5,.5,1,9),leaf:new T.SphereGeometry(.5,9,5),cone:new T.ConeGeometry(.5,1,8)};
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
  if(beachLife) buildBeach(group,sign,prop);
  const animateWildlife=beachLife?buildBeachLife(group):null;
  function road(x,z,w,d){
    box(x,.031,z,w,.06,d,0x434b51);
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
  road(22,112,252,11);
  road(-32,6,245,12);
  function palm(x,z,k){
    const ground=coastHeight(x,z),h=4+k*2.5;
    prop('cylinder',x,ground+h/2,z,.33,h,.33,0x887665,0,-.045);
    for(let i=0;i<7;i++){
      const angle=i*Math.PI*2/7+k;
      prop('leaf',x+Math.sin(angle)*.91,ground+h+.04,z+Math.cos(angle)*.91,.58,.18,2.7,
        i%2?0x3f6e56:0x638751,angle,0,.24);
    }
  }
  for(let i=0;i<46;i++){
    const z=-330+i*15;
    palm(103,z,(i%7)/7);
    if(i%3===0) palm(coastShore(z)-23,z,(i%5)/5);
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
  for(let x=125;x<230;x+=1.8) box(x,-.1,112,1.78,.19,13.6,Math.round(x)%2?0x997962:0xa28464);
  for(let x=132;x<230;x+=5.6){
    for(const dz of [-6.55,6.55]){
      box(x,.65,112+dz,.24,1.31,.24,0x6b605b);
      box(x+2.8,1.05,112+dz,5.6,.13,.17,0xa79178);
      box(x,-1.45,112+dz,.52,3,.52,0x6b605b);
    }
  }
  for(let i=0;i<10;i++){
    const z=-82+i*8, x=coastShore(z)+13+(i%3)*12;
    prop('leaf',x,-.15,z,3.1,.89,7,i%2?0xe7d8bf:0xc26e60);
    box(x,0,z,2.4,.27,4.9,0xece2c9);
    box(x,.72,z,.12,2.5,.12,0xe3ded0);
    prop('cone',x,1.37,z+.52,1.9,2.55,.12,0xf7ecda);
  }
  const lighthouse=[100,-292];
  for(let i=0;i<9;i++){
    prop('cylinder',lighthouse[0]+10,1.15+i*2.3,lighthouse[1],7-i*.43,2.31,7-i*.43,
      i%3===1?0xb15d52:0xebdfc7);
  }
  prop('cylinder',110,21,-292,5.4,.65,5.4,0x354f59);
  prop('cylinder',110,22.25,-292,3.7,2.3,3.7,0xefc782,0,0,0,true);
  prop('cone',110,24,-292,5.2,2.65,5.2,0x344852);
  for(const [x,z,label] of coastStops){
    if(label==='해변 카페') continue;
    const y=coastHeight(x,z);
    box(x,y+.44,z,.17,.9,.17,0x425864);
    sign(group,label,x,y+2.12,z,'#fff1d6');
  }
  const surface=new T.MeshStandardMaterial({roughness:.86});
  const lamp=new T.MeshBasicMaterial({color:0xffffff});
  for(const [key,instances] of lists){
    const shape=key.split(':',1)[0];
    const glow=shape.endsWith('+');
    const geometry=shapes[shape.replace('+','')];
    const material=glow?lamp:surface;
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
  return (seconds,epoch,lastLaunch,player)=>{
    animateWildlife?.(seconds,player);
    const cycle=epoch%480000/480000;
    const day=T.MathUtils.smoothstep(Math.sin(cycle*Math.PI*2),-.32,.33);
    const angle=cycle*Math.PI*2;
    sunPosition.set(Math.cos(angle)*500,Math.max(.03,Math.sin(angle))*240+20,-270);
    skyMaterial.uniforms.sun.value.copy(sunPosition).normalize();
    skyMaterial.uniforms.day.value=day;
    water.uniforms.day.value=day;
    water.uniforms.seconds.value=seconds;
    lamp.color.setScalar(.25+(1-day)*.75);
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
    return day;
  };
}
