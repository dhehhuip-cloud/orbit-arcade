import * as T from './three.js';
import {cafe,townShops,harborWalk,harborWalkX,coastHeight,coastShore} from './world.js';
import {coastMaterial} from './coast-materials.js';

function palmTrunk(){
  const trunk=new T.CylinderGeometry(.112,.32,5.85,10,21);
  const position=trunk.attributes.position;
  const colors=[];
  const color=new T.Color();
  for(let i=0;i<position.count;i++){
    const y=position.getY(i)+2.925;
    const t=y/5.85;
    const ring=.98+.062*Math.cos(Math.round(t*21)*2.77);
    const x=position.getX(i)*ring+.86*t*t;
    const z=position.getZ(i)*ring-.2*t*t;
    position.setXYZ(i,x,y,z);
    color.setHex(0xa38368).multiplyScalar(.82+.16*Math.cos(y*10.76)+.08*Math.sin(x*27.+z*34.));
    colors.push(color.r,color.g,color.b);
  }
  trunk.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  trunk.computeVertexNormals();
  return trunk;
}

function palmCrown(){
  const vertices=[],colors=[],indices=[];
  const color=new T.Color();
  for(let frond=0;frond<8;frond++){
    const angle=frond*2.39996;
    const length=2.65+(frond*7%5)*.18;
    const origin=new T.Vector3(.86,5.78,-.2);
    const outward=new T.Vector3(Math.cos(angle),0,Math.sin(angle));
    const cross=new T.Vector3(-outward.z,0,outward.x);
    const root=(u)=>origin.clone().addScaledVector(outward,length*u)
      .add(new T.Vector3(0,Math.sin(Math.PI*u*.97)*(.97-frond*.045)-u*u*(.6+frond*.07),0));
    const push=(point,shade)=>{
      vertices.push(point.x,point.y,point.z);
      color.setHex(frond%2?0x66855a:0x54794e).multiplyScalar(shade);
      colors.push(color.r,color.g,color.b);
    };
    for(let i=0;i<13;i++){
      const u=(i+.65)/13.65;
      const spine=root(u);
      const reach=(.16+.62*Math.pow(Math.sin(u*Math.PI),.65))*(1.-.61*u);
      for(const side of [-1,1]){
        const start=vertices.length/3;
        const tip=spine.clone().addScaledVector(cross,side*reach).addScaledVector(outward,.28+u*.27);
        tip.y-=.2+u*.21;
        const rib=spine.clone().lerp(tip,.57);
        rib.y+=.055;
        push(spine,.72);
        push(rib.clone().addScaledVector(outward,-.082),.79);
        push(rib,1.14);
        push(rib.clone().addScaledVector(outward,.079),.93);
        push(tip,1.18);
        indices.push(start,start+1,start+2,start,start+2,start+3,start+1,start+4,start+2,start+2,start+4,start+3);
      }
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function buildPalms(stage){
  const trunk=palmTrunk(),crown=palmCrown();
  const bark=coastMaterial('wood',{vertexColors:true,roughness:.93});
  const leaves=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.75});
  const tiles=new Map();
  const shadow=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const shade=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,
    vertexShader:`varying vec2 vGroundUV;void main(){vGroundUV=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vGroundUV;void main(){
      float strength=1.-smoothstep(.04,.5,distance(vGroundUV,vec2(.5)));
      gl_FragColor=vec4(.067,.073,.06,strength*.29);
      #include <colorspace_fragment>
    }`
  });
  leaves.onBeforeCompile=shader=>{
    shader.uniforms.coastWind=wind;
    shader.vertexShader='uniform float coastWind;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float along=length(position.xz-vec2(.86,-.2));
      vec2 origin=instanceMatrix[3].xz;
      float gust=sin(coastWind*1.17+origin.x*.31+origin.y*.22+along*1.4);
      transformed.x+=along*.031*gust;
      transformed.y+=along*.048*gust;
    `);
  };
  const wind={value:0};
  for(let i=0;i<46;i++){
    const z=-330+i*15;
    const candidates=[[103,z]];
    const beachX=coastShore(z)-17;
    const byPath=z>harborWalk.north-4&&z<harborWalk.south+5&&Math.abs(beachX-harborWalkX(z))<4.5;
    if(i%3===0&&!byPath&&![cafe,...townShops].some(site=>Math.hypot(beachX-site.x,z-site.z)<13)) candidates.push([beachX,z]);
    for(const point of candidates){
      const key=Math.floor(z/96);
      if(!tiles.has(key)) tiles.set(key,[]);
      tiles.get(key).push(point);
    }
  }
  const dummy=new T.Object3D();
  for(const points of tiles.values()){
    const stems=new T.InstancedMesh(trunk,bark,points.length);
    const tops=new T.InstancedMesh(crown,leaves,points.length);
    const shades=new T.InstancedMesh(shadow,shade,points.length);
    points.forEach(([x,z],index)=>{
      const y=coastHeight(x,z);
      const size=.72+.39*(Math.sin(z*1.37)*.5+.5);
      dummy.position.set(x,y,z);
      dummy.scale.set(size,size,size);
      dummy.rotation.set(0,z*.53,0);
      dummy.updateMatrix();
      stems.setMatrixAt(index,dummy.matrix);
      tops.setMatrixAt(index,dummy.matrix);
      dummy.position.set(x,y+.013,z);
      dummy.scale.set(2.1,1,2.1);
      dummy.updateMatrix();
      shades.setMatrixAt(index,dummy.matrix);
    });
    for(const mesh of [stems,tops,shades]){mesh.computeBoundingSphere();stage.add(mesh);}
  }
  return seconds=>{wind.value=seconds;};
}
