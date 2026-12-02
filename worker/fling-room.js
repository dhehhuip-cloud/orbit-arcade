import {newFlingState,runFling} from './fling-simulation.js';
import {flingPlacements,flingSafe,flingTuning} from '../public/fling-map.js';

const scopeSql="(CASE WHEN COALESCE(json_extract(state,'$.instance'),'')<>'' THEN '@'||json_extract(state,'$.instance')||':fling' ELSE room||':fling' END)";
const eligibleFlingPeer=(query,scope,now,id)=>query(`SELECT owner,state FROM presence WHERE updated>? AND id=? AND
  json_extract(state,'$.mode')='fling' AND ${scopeSql}=?`,now-5000,id,scope).first();
export async function flingSafetyAction(query,scope,account,p,now,[event,value],notice){
  const id=Array.isArray(value)?value[0]:value;
  if(typeof id!=='string'||id===p.id||!/^[a-f0-9-]{36}$/.test(id)) return;
  const peer=await eligibleFlingPeer(query,scope,now,id);
  if(!peer||peer.owner===account) return notice('같은 방에 있는 플레이어만 선택할 수 있어요.');
  if(event==='fling-block'){
    const inserted=await query('INSERT OR IGNORE INTO orbit_fling_blocks(owner,target) VALUES(?,?)',account,peer.owner).run();
    if(inserted.meta.changes) notice('그 플레이어와 서로 잡을 수 없도록 차단했어요.');
    else notice('이미 차단한 플레이어예요.');
  }else if(event==='fling-unblock'){
    await query('DELETE FROM orbit_fling_blocks WHERE owner=? AND target=?',account,peer.owner).run();
    notice('차단을 풀었어요.');
  }else{
    const reasons=['반복적인 괴롭힘','채팅 악용','기타'];
    const reason=Array.isArray(value)&&Number.isInteger(value[1])?reasons[value[1]]:null;
    if(!reason)return;
    const saved=await query(`INSERT INTO orbit_fling_reports(reporter,target,scope,reason,created)
      SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM orbit_fling_reports WHERE reporter=? AND created>?)<5
      ON CONFLICT(reporter,target) DO UPDATE SET scope=excluded.scope,reason=excluded.reason,created=excluded.created
      WHERE orbit_fling_reports.created<?`,account,peer.owner,scope,reason,now,account,now-3600000,now-86400000).run();
    notice(saved.meta.changes?'신고를 접수했어요.':'최근에 신고했거나 한 시간 신고 한도에 도달했어요.');
  }
}
export async function updateFlingRoom(query,scope,p,now,commands=[],account=null){
  let row=await query('SELECT revision,updated,state FROM orbit_fling_rooms WHERE scope=?',scope).first();
  if(!row){
    await query('INSERT OR IGNORE INTO orbit_fling_rooms(scope,revision,updated,state) VALUES(?,0,?,?)',
      scope,now,JSON.stringify(newFlingState())).run();
    row=await query('SELECT revision,updated,state FROM orbit_fling_rooms WHERE scope=?',scope).first();
  }
  // Props never need a presence lookup. Player grabs are only possible outside
  // the safe zone by a player who has explicitly disabled their own protection.
  const wantPeers=p.flingSafe===false&&!flingSafe(p.x,p.z)&&commands.some(([action])=>action==='grab');
  const peers=wantPeers?(await query(`SELECT state FROM presence WHERE updated>? AND
    json_extract(state,'$.mode')='fling' AND ${scopeSql}=? AND NOT EXISTS (
      SELECT 1 FROM orbit_fling_blocks WHERE (owner=? AND target=presence.owner) OR (target=? AND owner=presence.owner))
    LIMIT 25`,now-1700,scope,account,account).all()).results.map(peer=>JSON.parse(peer.state)):[];
  for(let retry=0;retry<3;retry++){
    const state=JSON.parse(row.state);
    if(state.objects.length===flingPlacements.length&&!commands.length&&now-row.updated<flingTuning.snapshotMs&&(!state.holds[p.id]||now-state.holds[p.id].at<500)){
      return {state,revision:row.revision};
    }
    const elapsed=Math.max(0,now-row.updated)/1000;
    const {state:updated,changed,materialSound,recovered}=runFling(state,elapsed,now,commands,p,peers);
    const saved=await query('UPDATE orbit_fling_rooms SET revision=revision+1,updated=MAX(updated,?),state=? WHERE scope=? AND revision=?',
      now,JSON.stringify(updated),scope,row.revision).run();
    if(saved.meta.changes) return {state:updated,revision:row.revision+1,changed,materialSound,recovered};
    row=await query('SELECT revision,updated,state FROM orbit_fling_rooms WHERE scope=?',scope).first();
  }
  return {state:JSON.parse(row.state),revision:row.revision,changed:{problem:'지금 물체가 많이 움직이고 있어요. 다시 시도하세요.'}};
}

export function flingPacket({state,revision,materialSound}){
  return {revision,objects:state.objects.map(row=>row.slice(0,13)),holds:state.holds,joints:state.joints.map(row=>row.slice(0,2)),
    dolls:state.dolls??{},hits:state.hits,pulse:state.pulse,sounds:materialSound??[]};
}
