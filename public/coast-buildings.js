import * as T from './three.js';
import {coastMaterial} from './coast-materials.js';
import {coastHeight,townNPCs,townShops,shopWalls} from './world.js';

const material=(color,roughness=.73)=>new T.MeshStandardMaterial({color,roughness});
const make=(root,geo,mat,x,y,z)=>{
  const mesh=new T.Mesh(geo,mat);
  mesh.position.set(x,y,z);
  root.add(mesh);
  return mesh;
};
const place=(root,x,y,z)=>{
  const group=new T.Group();
  group.position.set(x,y,z);
  root.add(group);
  return group;
};

function arch(width,height,depth){
  const shape=new T.Shape();
  shape.moveTo(-width/2,0);
  shape.lineTo(width/2,0);
  shape.lineTo(width/2,height-width/2);
  shape.absarc(0,height-width/2,width/2,0,Math.PI,false);
  shape.closePath();
  return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:9});
}

export function gabledRoof(root,{width,depth,wallWidth,wallDepth,eave,rise,tint,wall}){
  const section=new T.Shape();
  section.moveTo(-width/2,0);
  section.lineTo(0,rise);
  section.lineTo(width/2,0);
  section.lineTo(width/2,-.16);
  section.lineTo(0,rise-.18);
  section.lineTo(-width/2,-.16);
  section.closePath();
  const roof=make(root,new T.ExtrudeGeometry(section,{depth,bevelEnabled:false}),
    material(tint,.56),0,eave,-depth/2);
  roof.name='Weatherproof roof';
  const cap=new T.Shape();
  cap.moveTo(-wallWidth/2,0);
  cap.lineTo(wallWidth/2,0);
  cap.lineTo(wallWidth/2,.22);
  cap.lineTo(0,rise+.13);
  cap.lineTo(-wallWidth/2,.22);
  cap.closePath();
  const gable=new T.ExtrudeGeometry(cap,{depth:.19,bevelEnabled:false});
  for(const z of [-wallDepth/2,wallDepth/2-.19]){
    make(root,gable,wall,0,eave-.23,z).name='Closed gable';
  }
  const seam=new T.BoxGeometry(Math.hypot(width/2,rise),.034,.039);
  const fascia=material(0x454d48,.69);
  const slope=Math.atan2(rise,width/2);
  for(let i=0;i<Math.ceil(depth/.64);i++){
    for(const side of [-1,1]){
      make(root,seam,fascia,side*width/4,eave+rise/2+.024,-depth/2+.24+i*.61).rotation.z=-side*slope;
    }
  }
  const ridge=new T.CylinderGeometry(.073,.073,depth+.14,9);
  make(root,ridge,fascia,0,eave+rise,0).rotateX(Math.PI/2);
}

function cityShopUpper(root,shop,box,stucco){
  const stone=material(0xe4d6be,.84), frame=material(0x465858,.55);
  const glass=material(new T.Color(shop.color).lerp(new T.Color(0x254953),.76),.22);
  const body=make(root,new T.BoxGeometry(7.61,3.15,5.7),stucco,0,4.96,0);
  body.name='Commercial upper floor';
  const slab=new T.BoxGeometry(7.96,.18,6.05);
  for(const y of [3.60,6.55]) make(root,slab,stone,0,y,0);
  const sill=new T.BoxGeometry(1.38,.12,.23),post=new T.BoxGeometry(.19,2.74,.11);
  for(const front of [-1,1]){
    const z=front*2.90;
    for(const x of [-3.60,-1.12,1.12,3.60]) make(root,post,stone,x,4.99,z);
    for(const x of [-2.40,0,2.40]){
      make(root,new T.BoxGeometry(1.30,1.69,.08),stone,x,4.94,z);
      make(root,new T.BoxGeometry(1.11,1.48,.055),glass,x,4.94,z+front*.057);
      make(root,sill,stone,x,4.12,z+front*.09);
      make(root,new T.BoxGeometry(.055,1.49,.09),frame,x,4.94,z+front*.082);
      make(root,new T.BoxGeometry(1.12,.045,.083),frame,x,5.17,z+front*.081);
    }
  }
  const balcony=new T.BoxGeometry(2.37,.16,.83);
  make(root,balcony,stone,0,4.10,3.24);
  make(root,new T.BoxGeometry(2.22,.06,.061),frame,0,4.92,3.62);
  for(let n=0;n<9;n++) make(root,new T.BoxGeometry(.034,.69,.039),frame,(n-4)*.266,4.54,3.62);
  for(const side of [-1,1]){
    make(root,new T.BoxGeometry(.058,1.56,1.19),glass,side*3.828,4.95,.5);
    make(root,new T.BoxGeometry(.18,.094,1.38),stone,side*3.861,4.12,.5);
    box(root,0,6.78,side*2.82,7.65,.36,.18,0xa9a492);
    box(root,side*3.74,6.78,0,.20,.36,5.62,0xa9a492);
  }
  make(root,new T.BoxGeometry(7.5,.10,5.56),frame,0,6.66,0);
}

export function coastShops(stage,box,sign){
  const buildings=[];
  for(const [index,shop] of townShops.entries()){
    const root=place(stage,shop.x,coastHeight(shop.x,shop.z),shop.z);
    const building={root,shop};
    buildings.push(building);
    const wood=coastMaterial('wood',{color:0x674d40,roughness:.83});
    const plaster=material(0xf3e2cc),brass=material(0xd49b50,.38);
    const ceramic=material(0x647f74,.69);
    const stucco=coastMaterial('plaster',{color:shop.color,roughness:.92});
    box(root,0,.03,0,7.7,.14,5.9,0xbda18a);
    for(const [x,z,w,d,h] of shopWalls){
      const counter=h<2;
      const wall=box(root,x,h/2,z,w,h,d,counter?0x845b44:shop.color);
      wall.material.dispose();
      wall.material=counter?wood:stucco;
      if(counter) box(root,x,h,z,w+.12,.12,d+.16,0xe9c2a1);
    }
    if(shop.city) cityShopUpper(root,shop,box,stucco);
    else gabledRoof(root,{width:8.28,depth:6.25,wallWidth:7.82,wallDepth:5.92,eave:3.54,rise:1.23,
      tint:0x566d78,wall:stucco});
    box(root,0,3.37,0,7.81,.13,5.92,0xb7a493).name='Inside ceiling';
    box(root,0,3.2,2.87,7.81,.48,.22,shop.color);
    box(root,0,3.37,2.99,7.95,.15,.22,0xe7d6b7);
    for(const side of [-1,1]){
      make(root,arch(1.85,2.05,.15),wood,side*2.25,.63,2.84);
      make(root,arch(1.61,1.94,.027),material(index===2?0x92b4b7:0xacc3bf,.33),side*2.25,.71,2.99);
      box(root,side*2.25,1.64,3.11,.065,1.78,.07,0xc19774);
      box(root,side*2.25,1.56,3.11,1.64,.082,.08,0xc19774);
      box(root,side*2.25,.65,3.13,2.03,.13,.39,0x876658);
      make(root,new T.SphereGeometry(.16,10,7),plaster,side*1.34,2.48,3.02);
      make(root,new T.CylinderGeometry(.21,.13,.12,10),brass,side*1.34,2.61,3.02);
    }
    for(let i=0;i<7;i++){
      box(root,-3+(i*.99),.112,.2,.02,.012,5.5,0xa18a7c);
    }
    if(shop.city){
      box(root,0,2.81,3.30,7.65,.16,.93,index===0?0x634b40:0x405f57);
      box(root,0,2.69,3.75,7.65,.19,.07,index===0?0x765849:0x517266);
    }else{
      const awning=new T.PlaneGeometry(7.85,1.31,21,3);
      awning.rotateX(-Math.PI/2);
      const vertices=awning.attributes.position;
      const colors=[];
      for(let i=0;i<vertices.count;i++){
        const x=vertices.getX(i),z=vertices.getZ(i);
        vertices.setY(i,-.18*z+.048*Math.cos(x*5));
        const tint=new T.Color(Math.floor((x+3.94)/.74)%2?shop.color:0xffedce);
        colors.push(tint.r,tint.g,tint.b);
      }
      awning.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      awning.computeVertexNormals();
      make(root,awning,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.92}),0,2.96,3.55);
      building.vertices=vertices;
    }
    sign(root,shop.name,0,3.35,3.1,'#fff2cc',.64);
    for(const z of [-2.45,-.38]){
      const shelf=place(root,z===-.38?3:0,.83,z);
      if(z===-.38) shelf.rotation.y=Math.PI/2;
      for(const level of [0,.58,1.16]){
        box(shelf,0,level,0,3.3,.09,.37,0xa67b58);
        for(let i=0;i<5;i++){
          const x=-1.28+i*.64;
          const y=level+.17;
          if(index===0){
            const bread=make(shelf,new T.SphereGeometry(.14,9,6),material(i%2?0xd0924a:0xbf7847),x,y,0);
            bread.scale.set(1.4,.67,.88);
            bread.rotation.y=i*.6;
          }else if(index===1){
            make(shelf,new T.CylinderGeometry(.09,.064,.15,8),brass,x,y,0);
            for(const petal of [-1,0,1]){
              const stem=make(shelf,new T.CylinderGeometry(.011,.01,.23,5),ceramic,x+petal*.035,y+.11,0);
              stem.rotation.z=-petal*.31;
              make(shelf,new T.SphereGeometry(.056,7,5),material(i%2?0xea9e9d:0xedd0a5),x+petal*.078,y+.22,0);
            }
          }else{
            make(shelf,new T.TorusGeometry(.095,.024,6,14),i%2?brass:ceramic,x,y,0);
          }
        }
      }
    }
  }
  return (time,p)=>{
    for(const {root,shop,vertices} of buildings){
      const distance=(p.x-shop.x)**2+(p.z-shop.z)**2;
      root.visible=distance<160**2;
      if(!vertices||distance>45**2) continue;
      for(let i=0;i<vertices.count;i++){
        const x=vertices.getX(i),z=vertices.getZ(i);
        vertices.setY(i,-.18*z+.048*Math.cos(x*5)+.068*(z+.655)*Math.sin(time*.003+x*2.5));
      }
      vertices.needsUpdate=true;
    }
  };
}

function clothedNpc(stage,npc,sign,index){
  const root=place(stage,npc.x,coastHeight(npc.x,npc.z),npc.z);
  const skin=material([0xebbc97,0xe5ad8d,0xb77d62,0xc78d69][index%4]);
  const coat=material(npc.color), dark=material(0x39444d), hair=material(index===2?0x59423c:0x352e2e);
  const body=new T.LatheGeometry([new T.Vector2(.163,.54),new T.Vector2(.207,.63),new T.Vector2(.185,.88),new T.Vector2(.241,1.03),
    new T.Vector2(.226,1.12),new T.Vector2(.115,1.20),new T.Vector2(.075,1.22)],12);
  const jacket=make(root,body,coat,0,0,0);
  jacket.scale.z=.72;
  const oval=new T.SphereGeometry(1,13,9);
  make(root,oval,skin,0,1.38,.01).scale.set(.19,.235,.172);
  make(root,new T.SphereGeometry(1,13,8,0,Math.PI*2,0,1.63),hair,0,1.42,-.035).scale.set(.197,.208,.181);
  make(root,oval,skin,0,1.36,.175).scale.set(.038,.04,.036);
  const arms=[],legs=[];
  for(const side of [-1,1]){
    make(root,oval,skin,side*.183,1.363,0).scale.set(.031,.064,.038);
    make(root,oval,dark,side*.074,1.417,.162).scale.set(.024,.014,.013);
    const arm=place(root,side*.24,1.075,0);
    make(arm,new T.CapsuleGeometry(.072,.29,5,9),coat,0,-.156,0);
    make(arm,oval,skin,0,-.357,.02).scale.set(.054,.071,.047);
    arms.push(arm);
    const leg=place(root,side*.107,.58,0);
    make(leg,new T.CapsuleGeometry(.073,.403,4,9),dark,0,-.25,0);
    make(leg,oval,hair,0,-.524,.047).scale.set(.093,.058,.128);
    legs.push(leg);
  }
  if(npc.shop!=null){
    make(root,new T.CylinderGeometry(.13,.18,.30,10,1,true,0,Math.PI),material(0xffe0bf),0,.81,.045).rotateY(Math.PI/2);
  }
  sign(root,npc.name,0,1.95,0,'#fff3d2',.49);
  return {root,npc,arms,legs};
}

export function coastTownPeople(stage,sign){
  const people=townNPCs.map((npc,index)=>clothedNpc(stage,npc,sign,index));
  return (time,p,talking)=>{
    people.forEach(({root,npc,arms,legs},index)=>{
      const distance=(p.x-npc.x)**2+(p.z-npc.z)**2;
      root.visible=distance<115**2;
      if(distance>55**2) return;
      const t=time*.0022+index*2.37;
      const speaking=talking===index;
      const working=npc.shop!=null;
      const wander=speaking||working?0:.63;
      root.position.x=npc.x+Math.sin(t*.63)*wander;
      root.position.z=npc.z+Math.cos(t*.63)*wander*.65;
      root.position.y=coastHeight(root.position.x,root.position.z)+Math.abs(Math.sin(t))*wander*.046;
      root.rotation.y=speaking?Math.atan2(p.x-root.position.x,p.z-root.position.z):working?Math.sin(t*.32)*.34:Math.atan2(Math.cos(t*.63),-Math.sin(t*.63)*.65);
      arms.forEach((arm,i)=>{
        arm.rotation.x=speaking?-.08+Math.sin(t*2+i)*.14:working?-.82+Math.sin(t*1.6+i*1.8)*.34:Math.sin(t+i*Math.PI)*.39;
        arm.rotation.z=(i?1:-1)*(speaking?.18:.065);
      });
      legs.forEach((leg,i)=>{leg.rotation.x=wander*Math.sin(t+i*Math.PI)*.49;});
    });
  };
}
