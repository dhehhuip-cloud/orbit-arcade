import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runFling,newFlingState} from '../worker/fling-simulation.js';
import {flingPlacements,flingTypes,flingWall,flingBuildings,flingStatic} from '../public/fling-map.js';

const first={id:'first',x:-2,y:0,z:13,flingSafe:false,started:0};
const tilt=Math.atan2(-1.05,3);
const grab=[['grab',[0,tilt]]];

test('ray picks contact away from center, server enforces ownership, released rigid body hits the world',()=>{
  let state=newFlingState();
  let result=runFling(state,.09,6000,grab,first);
  assert.equal(result.state.holds.first.id,0);
  assert(Math.abs(result.state.holds.first.pivot[2])>.25);
  result=runFling(state,0,6001,grab,{...first,id:'second'});
  assert(!result.state.holds.second);
  assert(result.changed.problem);
  result=runFling(state,.09,6090,[['throw',[0,.4]]],first);
  assert.equal(result.changed.throw,true);
  assert(!state.holds.first);
  assert(state.objects[0][9]<-10);
  assert(state.objects[0].slice(10,13).some(value=>Math.abs(value)>1));
  for(let i=1;i<=65;i++) runFling(state,.09,6090+i*90,[],first);
  assert(state.objects.every(row=>row.every(Number.isFinite)&&row[1]>.06));
});

test('out-of-bounds prop resets and expired hold is cleared',()=>{
  const state=newFlingState();
  runFling(state,0,6000,grab,first);
  state.objects[0][0]=-85;
  runFling(state,.09,8700,[],{...first,id:'second'});
  assert.deepEqual(state.objects[0].slice(0,3),[-2,.44,10]);
  assert.equal(Object.keys(state.holds).length,0);
});

test('strongest fall still collides with floor, rubber rebounds, steel stays low',()=>{
  const state=newFlingState();
  const metals=flingPlacements.find(p=>p.type.id==='steel').id;
  state.objects[0].splice(0,3,-58,4,-16);state.objects[0][8]=-36;
  state.objects[metals].splice(0,3,-57,4,-18);state.objects[metals][8]=-36;
  for(let i=0;i<2;i++) runFling(state,.09,6000+i*90,[],first);
  assert(state.objects[0][1]>.4);
  assert(state.objects[0][8]>state.objects[metals][8]+5);
});
test('protected player cannot be grabbed, an opted-in peer has six constrained bodies and can escape',()=>{
  const player={id:'owner',x:0,y:0,z:8,flingSafe:false,started:0};
  const peer={id:'peer',x:0,y:0,z:3,flingSafe:true,started:0};
  const state=newFlingState();
  runFling(state,.09,6000,[['grab',[0,-.1]]],player,[peer]);
  assert(!state.dolls.peer);
  runFling(state,.09,6090,[['grab',[0,-.1]]],player,[{...peer,flingSafe:false}]);
  assert.equal(state.holds.owner.id,'peer');
  assert.equal(state.dolls.peer.parts.length,6);
  runFling(state,.09,6180,[['escape']],peer);
  assert(!state.holds.owner);
  const result=runFling(state,.09,6600,[],peer);
  assert(!state.dolls.peer);
  assert(Array.isArray(result.recovered.peer));
  assert(state.guards.peer>6600);
});
test('each furnished building has an open entrance and every placement uses a distinct defined type',()=>{
  for(const {x,z,d} of flingBuildings) assert(!flingWall(x,.34,z+d/2));
  assert.equal(new Set(flingPlacements.map(x=>x.type.id)).size,flingTypes.length);
  assert.equal(new Set(flingPlacements.map(x=>x.id)).size,flingPlacements.length);
  for(const {x,z,type:{id,size:[pw,ph,pd]}} of flingPlacements){
    const intersects=flingStatic.slice(1).some(([cx,cy,cz,w,h,d])=>Math.abs(x-cx)<(w+pw)/2&&
      Math.abs(z-cz)<(d+pd)/2&&cy-h/2<ph);
    assert(!intersects,id+' spawn overlaps a wall');
  }
});

test('airborne objects can be caught and a constraint holds joined objects until unlink',()=>{
  const state=newFlingState();
  state.objects[0].splice(0,3,-2,2,10);
  state.objects[0][8]=-4;
  state.objects[1].splice(0,3,-1,2,10);
  const pitch=Math.atan2(.51,3);
  const result=runFling(state,0,6000,[['grab',[0,pitch]],['link']],first);
  assert.equal(result.changed.air,true);
  assert.equal(result.changed.link,true);
  assert.equal(state.joints.length,1);
  runFling(state,.09,6090,[['aim',[[0,.5],3,[.2,.12]]]],first);
  assert(state.objects[0][3]!==0||state.objects[0][4]!==0);
  assert.equal(state.joints.length,1);
  runFling(state,.09,6180,[['unlink'],['drop']],first);
  assert.equal(state.joints.length,0);
  assert.equal(Object.keys(state.holds).length,0);
});

test('maximum-speed throws meet a barrier instead of crossing it',()=>{
  const state=newFlingState();
  state.objects[0].splice(0,3,3,2,-32);
  state.objects[0][9]=-36;
  for(let i=0;i<3;i++) runFling(state,.09,6000+i*90,[],first);
  assert(state.objects[0][2]>-36.1);
  assert(state.hits>0);
});

test('a room saved before the expansion keeps old IDs and initializes new bodies',()=>{
  const state=newFlingState();
  state.objects=state.objects.slice(0,43);
  state.objects[0][0]=1.7;
  runFling(state,0,6000,[],first);
  assert.equal(flingPlacements.length,58);
  assert.equal(state.objects.length,flingPlacements.length);
  assert.equal(state.objects[0][0],1.7);
  assert.equal(state.objects[43][0],flingPlacements[43].x);
});

test('magnet attracts metal but leaves rubber alone, brake slows and vortex moves bodies',()=>{
  const state=newFlingState();
  const steel=flingPlacements.findIndex(p=>p.type.id==='steel');
  const rubber=flingPlacements.findIndex(p=>p.type.id==='rubber');
  const beach=flingPlacements.findIndex(p=>p.type.id==='beach');
  const buoy=flingPlacements.findIndex(p=>p.type.id==='buoy');
  state.objects[steel].splice(0,3,46,1.8,11);
  state.objects[steel][13]=1;
  state.objects[rubber].splice(0,3,46,1.8,13);
  state.objects[beach].splice(0,3,12,2,-20);
  state.objects[beach][7]=12;
  state.objects[buoy].splice(0,3,-52,1.6,-22);
  state.objects[buoy][13]=1;
  runFling(state,.15,6000,[],first);
  assert(state.objects[steel][7]>1);
  assert(Math.abs(state.objects[rubber][7])<.02);
  assert(state.objects[beach][7]<10);
  assert(state.objects[buoy][9]<-.35);
});
