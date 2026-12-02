import {coastNoiseGLSL} from './coast-materials.js';

const atmosphere=`
vec3 clearSky(vec3 ray,vec3 sun,float day,float sunset){
  float h=max(ray.y,0.);
  float rim=exp(-h*7.4);
  float light=max(dot(ray,sun),0.);
  vec3 horizon=mix(vec3(.33,.57,.76),vec3(1.,.52,.28),sunset);
  vec3 zenith=mix(vec3(.052,.21,.45),vec3(.056,.121,.29),sunset);
  vec3 sky=mix(zenith,horizon,rim)+vec3(1.,.47,.18)*pow(light,14.)*sunset*.38;
  vec3 night=mix(vec3(.026,.041,.08),vec3(.004,.009,.026),1.-rim);
  return mix(night,sky,day);
}
`;

export const skyFragment=`
varying vec3 direction;
uniform vec3 sun;
uniform float day;
uniform float sunset;
uniform float seconds;
${coastNoiseGLSL}
${atmosphere}
void main(){
  vec3 ray=normalize(direction);
  float h=max(ray.y,0.);
  float along=max(dot(ray,sun),0.);
  vec3 sky=clearSky(ray,sun,day,sunset);
  vec2 wind=vec2(seconds*.012,-seconds*.007);
  vec2 cloud=ray.xz/(h+.115)*vec2(1.4,2.2)+wind;
  float cover=coastNoise(cloud)*.59+coastNoise(cloud*2.03)*.28+coastNoise(cloud*4.24)*.13;
  float volume=smoothstep(.49,.68,cover);
  float silhouette=smoothstep(.019,.105,h)*(1.-smoothstep(.48,.83,h));
  vec3 silver=mix(vec3(.56,.68,.83),vec3(.85,.46,.34),sunset);
  vec3 shaded=mix(vec3(.26,.34,.48),vec3(.16,.099,.17),sunset);
  vec3 clouds=mix(shaded,silver,smoothstep(.48,.74,cover+along*.066));
  sky=mix(sky,clouds*(day*.89+.11),volume*silhouette*.82);
  float star=step(.996,coastHash(floor(vec2(atan(ray.z,ray.x),ray.y)*350.)))*smoothstep(.1,.44,h);
  sky+=star*(1.-day)*(1.-volume*.8)*.57;
  float disc=smoothstep(.99935,.9997,along)*smoothstep(-.06,.035,sun.y)*day;
  sky=mix(sky,vec3(1.35,1.03,.62),disc);
  float moon=smoothstep(.9995,.99977,dot(ray,normalize(vec3(.76,.47,.29))));
  sky+=moon*(1.-day)*vec3(.48,.58,.73);
  gl_FragColor=vec4(sky,1.);
  #include <colorspace_fragment>
}
`;

export const waterFragment=`
varying vec3 p;
uniform float seconds;
uniform vec3 sun;
uniform float day;
uniform float sunset;
${coastNoiseGLSL}
${atmosphere}
void main(){
  vec2 q=p.xz;
  float coast=q.x-coastline(q.y);
  if(coast<0.) discard;
  float t=seconds;
  float distToEye=length(cameraPosition-p);
  float swell=coastNoise(q*.027+vec2(-t*.013,t*.018))-.5;
  float longWave=sin(dot(q,vec2(.15,.079))-t*1.11+swell*3.1);
  float chop=sin(dot(q,vec2(.48,-.29))+t*1.49+swell*2.2);
  float crossWave=sin(dot(q,vec2(.83,.62))-t*1.23);
  float smallPhase=dot(q,vec2(2.54,-2.03))+t*2.1;
  float small=sin(smallPhase)*(1.-smoothstep(.27,1.65,fwidth(smallPhase)));
  float surfaceDetail=1.-smoothstep(54.,300.,distToEye);
  vec3 normal=normalize(vec3(.071*longWave+.046*crossWave*surfaceDetail,.99,.078*chop*surfaceDetail+.033*small));
  vec3 view=normalize(cameraPosition-p);
  float fresnel=.027+.83*pow(1.-max(dot(normal,view),0.),4.);
  vec3 reflected=reflect(-view,normal);
  vec3 sky=clearSky(reflected,sun,day,sunset);
  float depth=smoothstep(-2.,72.,coast);
  vec3 shallows=vec3(.059,.235,.174), deep=vec3(.006,.065,.098);
  vec3 lit=mix(shallows,deep,depth)*mix(vec3(.21,.34,.54),vec3(1.),day);
  vec3 base=mix(lit,sky,fresnel);
  float beam=max(dot(normal,normalize(view+sun)),0.);
  float spec=pow(beam,170.)*.74+pow(beam,42.)*.093;
  base+=spec*day*mix(vec3(.84,.92,1.),vec3(1.26,.57,.20),sunset);
  float band=sin(coast*1.34-t*1.74+longWave*.5);
  float broken=coastNoise(vec2(coast*1.95,q.y*.91)+vec2(t*.2,0.));
  float spindrift=smoothstep(.54,.88,band*.62+broken*.53)
    *smoothstep(-2.2,.6,coast)*(1.-smoothstep(4.,9.,coast));
  float caps=smoothstep(1.64,2.38,longWave+chop+crossWave*.54)*.17;
  base=mix(base,vec3(.66,.75,.73)*(.35+day*.65),min(.86,spindrift*.75+caps));
  base=mix(base,clearSky(normalize(vec3(-view.x,.0001,-view.z)),sun,day,sunset),smoothstep(145.,530.,distToEye)*.52);
  gl_FragColor=vec4(base,1.);
  #include <colorspace_fragment>
}
`;
