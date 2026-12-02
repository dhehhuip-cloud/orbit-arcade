import * as T from './three.js';

export const coastNoiseGLSL=`
float coastHash(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float coastNoise(vec2 p){
  vec2 cell=floor(p),blend=fract(p);
  blend=blend*blend*(3.-2.*blend);
  return mix(mix(coastHash(cell),coastHash(cell+vec2(1.,0.)),blend.x),
    mix(coastHash(cell+vec2(0.,1.)),coastHash(cell+1.),blend.x),blend.y);
}
float coastline(float z){return 163.+27.*cos(z*.013)+16.*sin(z*.026);}
`;

const finishes={
  sand:`
    vec2 q=coastSurfacePosition.xz;
    float shore=q.x-coastline(q.y);
    float grain=coastNoise(q*19.)-.5;
    float mottling=coastNoise(q*.23)+.54*coastNoise(q*.61+12.);
    float sand=smoothstep(-36.,-14.,shore);
    float ridges=q.x*8.0+q.y*1.12+coastNoise(q*.7)*4.0;
    float ripples=sin(ridges)*(1.-smoothstep(.4,2.,fwidth(ridges)));
    float wrack=smoothstep(.81,.92,mottling)*smoothstep(-20.,-6.,shore)*(1.-smoothstep(-6.,-2.,shore));
    diffuseColor.rgb*=.87+.23*mottling+.13*grain+sand*.038*ripples;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.64,.61,.52),wrack*.68);
  `,
  wood:`
    vec3 p=coastSurfacePosition;
    vec2 q=vec2(p.x+p.y*.7,p.z+p.y*.22);
    float flow=coastNoise(q*vec2(2.2,.32))*2.42;
    float grain=coastNoise(q*vec2(38.,1.9)+flow);
    float worn=coastNoise(q*vec2(4.1,.94));
    float latewood=smoothstep(.48,.79,grain);
    diffuseColor.rgb*=mix(vec3(.67,.58,.53),vec3(1.24,1.16,1.06),.24+.66*worn)*(1.-latewood*.23);
  `,
  stone:`
    vec3 p=coastSurfacePosition;
    vec2 q=p.xz+p.y*vec2(.36,.87);
    float grain=coastNoise(q*19.);
    float seams=coastNoise(vec2(p.x+p.z,p.y*.78)*4.2+grain*.3);
    float stripe=coastNoise(vec2(p.x*.57+p.z*.61,p.y*10.));
    float moss=(1.-smoothstep(.12,.87,p.y))*smoothstep(.55,.86,coastNoise(q*.64));
    diffuseColor.rgb*=.69+grain*.23+seams*.23+stripe*.14;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.76,.48),moss*.7);
  `,
  plaster:`
    vec3 p=coastSurfacePosition;
    vec2 q=vec2(p.x+p.z*.91,p.y);
    float coarse=coastNoise(q*1.4);
    float pores=coastNoise(q*28.5);
    float salt=coastNoise(vec2(q.x*2.2,q.y*.44));
    float base=(1.-smoothstep(.18,1.3,p.y))*smoothstep(.35,.64,salt);
    diffuseColor.rgb*=.81+coarse*.14+pores*.1+salt*.12;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.61,.69,.65),base*.57);
  `,
  tile:`
    vec3 p=coastSurfacePosition;
    vec2 q=vec2(p.x*2.2+p.y*.34,p.z*3.1);
    float row=floor(q.y);
    float seam=smoothstep(.06,.17,fract(q.y))*smoothstep(.046,.12,fract(q.x+mod(row,2.)*.5));
    float fired=coastHash(vec2(floor(q.x+mod(row,2.)*.5),row));
    diffuseColor.rgb*=.55+seam*(.32+fired*.32)+coastNoise(q*9.)*.08;
  `,
  pavers:`
    vec2 path=coastSurfacePosition.xz*vec2(1.55,2.4);
    float row=floor(path.y);
    path.x+=mod(row,2.)*.5;
    vec2 tile=fract(path);
    float edge=smoothstep(.016,.073,min(min(tile.x,1.-tile.x),min(tile.y,1.-tile.y)));
    float pores=coastNoise(path*14.);
    diffuseColor.rgb*=.72+edge*(.22+coastHash(floor(path))*.14)+pores*.059;
  `,
  gravel:`
    vec2 q=coastSurfacePosition.xz;
    float track=1.-smoothstep(1.3,2.8,abs(q.x));
    float chips=coastNoise(q*14.);
    float dirt=coastNoise(q*1.3);
    diffuseColor.rgb*=.69+chips*.34+dirt*.22-track*.16;
  `,
  asphalt:`
    vec2 q=coastSurfacePosition.xz;
    float chips=coastNoise(q*36.);
    float patched=smoothstep(.42,.56,coastNoise(q*.29));
    diffuseColor.rgb*=.71+chips*.37+patched*.15;
  `
};

export function coastMaterial(finish,options={}){
  const material=new T.MeshStandardMaterial(options);
  material.customProgramCacheKey=()=>finish;
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 coastSurfacePosition;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      vec4 surfacePoint=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        surfacePoint=instanceMatrix*surfacePoint;
      #endif
      coastSurfacePosition=(modelMatrix*surfacePoint).xyz;
      #include <project_vertex>
    `);
    shader.fragmentShader='varying vec3 coastSurfacePosition;\n'+coastNoiseGLSL+shader.fragmentShader.replace(
      '#include <color_fragment>', '#include <color_fragment>\n'+finishes[finish]);
  };
  return material;
}
