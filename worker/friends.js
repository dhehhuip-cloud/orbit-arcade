const validHandle=value=>typeof value==='string'&&/^[a-z0-9_]{3,24}$/.test(value.trim().toLowerCase());
const friendHandle=value=>value.trim().toLowerCase();
const reciprocal=(query,owner,friend)=>query(
  'SELECT 1 FROM friends a JOIN friends b ON b.owner=a.friend AND b.friend=a.owner WHERE a.owner=? AND a.friend=?',owner,friend).first();
async function friendRoster(query,account,now){
  const [friends,pending,sent]=await Promise.all([
    query(`SELECT a.username AS handle,p.name,p.color,EXISTS(SELECT 1 FROM presence WHERE owner=p.id AND updated>?) AS online
      FROM friends f JOIN friends b ON b.owner=f.friend AND b.friend=f.owner
      JOIN profiles p ON p.id=f.friend JOIN orbit_accounts a ON a.profile_id=p.id WHERE f.owner=? ORDER BY p.name`,now-peerGrace,account).all(),
    query(`SELECT a.username AS handle,p.name,p.color FROM orbit_friend_requests r JOIN orbit_accounts a ON a.profile_id=r.sender
      JOIN profiles p ON p.id=r.sender WHERE r.receiver=? ORDER BY r.created DESC LIMIT 30`,account).all(),
    query(`SELECT a.username AS handle,p.name,p.color FROM orbit_friend_requests r JOIN orbit_accounts a ON a.profile_id=r.receiver
      JOIN profiles p ON p.id=r.receiver WHERE r.sender=? ORDER BY r.created DESC LIMIT 30`,account).all()
  ]);
  return {users:friends.results,requests:pending.results,sent:sent.results};
}
async function friendLocation(query,friend,now){
  const row=await query('SELECT room,state FROM presence WHERE owner=? AND updated>? ORDER BY updated DESC LIMIT 1',friend,now-peerGrace).first();
  if(!row) return null;
  const state=JSON.parse(row.state);
  if(!games[state.mode]) return null;
  return {room:row.room,state,joinable:state.mode!=='deep'&&(state.mode!=='arena'||state.arena?.kind==='players')};
}
async function handleFriends(event,value,ctx){
  if(!['find-friend','friend-request','friend-answer','friends','friend-profile','friend-join'].includes(event)) return;
  const {signed,account,query,db,now,notice,events,joinFriend}=ctx;
  if(!signed){
    if(event==='friends') events.push(['friends',{users:[],requests:[],signed:false}]);
    else notice('Orbit Arcade 게임 계정에 로그인하면 친구 기능을 사용할 수 있어요.');
    return;
  }
  if(event==='friends') return events.push(['friends',{...await friendRoster(query,account,now),signed:true}]);
  if(event==='find-friend'){
    if(!validHandle(value)) return notice('친구의 게임 아이디를 영문·숫자·밑줄 3~24자로 입력하세요.');
    const found=await query(`SELECT a.username AS handle,p.name,p.color,
      EXISTS(SELECT 1 FROM friends f JOIN friends b ON b.owner=f.friend AND b.friend=f.owner WHERE f.owner=? AND f.friend=p.id) AS saved,
      EXISTS(SELECT 1 FROM orbit_friend_requests WHERE sender=? AND receiver=p.id) AS pending
      FROM orbit_accounts a JOIN profiles p ON p.id=a.profile_id WHERE a.username=? AND p.id<>?`,account,account,friendHandle(value),account).first();
    return events.push(['friend-results',found?[found]:[]]);
  }
  const handle=Array.isArray(value)?value[0]:value;
  if(!validHandle(handle)) return;
  const target=await query('SELECT p.id,p.name,p.color,a.username AS handle FROM orbit_accounts a JOIN profiles p ON p.id=a.profile_id WHERE a.username=? AND p.id<>?',friendHandle(handle),account).first();
  if(!target) return notice('이 아이디의 플레이어를 찾을 수 없어요.');
  if(event==='friend-request'){
    if(await reciprocal(query,account,target.id)) return notice('이미 서로 친구예요.');
    const outbox=await query('SELECT COUNT(*) AS count FROM orbit_friend_requests WHERE sender=?',account).first();
    if(outbox.count>=30) return notice('보낸 친구 요청이 30개 있어요. 새 요청은 수락을 기다린 뒤 보낼 수 있어요.');
    await query('INSERT OR IGNORE INTO orbit_friend_requests(sender,receiver,created) VALUES(?,?,?)',account,target.id,now).run();
    notice(target.name+' 님에게 친구 요청을 보냈어요.');
    events.push(['friend-pending',target.handle]);
    return events.push(['friends',{...await friendRoster(query,account,now),signed:true}]);
  }
  if(event==='friend-answer'){
    const accept=value?.[1]===true;
    const pending=await query('SELECT 1 FROM orbit_friend_requests WHERE sender=? AND receiver=?',target.id,account).first();
    if(!pending) return notice('처리할 친구 요청을 찾지 못했어요.');
    const confirmation=[];
    if(accept){
      for(const [owner,friend] of [[account,target.id],[target.id,account]]) confirmation.push(query(
        'INSERT OR IGNORE INTO friends(owner,friend) SELECT ?,? FROM orbit_friend_requests WHERE sender=? AND receiver=?',
        owner,friend,target.id,account));
    }
    confirmation.push(accept?
      query('DELETE FROM orbit_friend_requests WHERE (sender=? AND receiver=?) OR (sender=? AND receiver=?)',target.id,account,account,target.id):
      query('DELETE FROM orbit_friend_requests WHERE sender=? AND receiver=?',target.id,account));
    await db.batch(confirmation);
    notice(accept?target.name+' 님과 친구가 됐어요.':'친구 요청을 거절했어요.');
    return events.push(['friends',{...await friendRoster(query,account,now),signed:true}]);
  }
  if(!await reciprocal(query,account,target.id)) return notice('서로 친구가 된 뒤 사용할 수 있어요.');
  const location=await friendLocation(query,target.id,now);
  if(event==='friend-profile') return events.push(['friend-profile',{
    handle:target.handle,name:target.name,color:target.color,game:location?.state.mode??null,joinable:!!location?.joinable
  }]);
  if(location?.state.mode==='deep') return notice('심층 광산에는 코인 노다지 승강기로 들어갈 수 있어요.');
  if(!location?.joinable) return notice(location?'친구가 혼자 봇 훈련 중이에요.':'친구가 오프라인이에요.');
  await joinFriend(target,location);
  events.push(['friend-joined',target.handle]);
}

async function transferFriendCoins(value,{p,account,query,now,events,notice,refresh}){
  if(!Array.isArray(value)||!validHandle(value[0])) return;
  const [handle,amount,receipt]=value;
  const ceiling=1000000000000;
  if(!Number.isSafeInteger(amount)||amount<1||amount>ceiling||typeof receipt!=='string'||!sessionFormat.test(receipt)){
    return notice('1코인 이상 정확한 정수를 입력해 주세요.');
  }
  const target=await query('SELECT profile_id AS id,username FROM orbit_accounts WHERE username=? AND profile_id<>?',
    friendHandle(handle),account).first();
  const result=target&&await query(`INSERT OR IGNORE INTO orbit_coin_transfers(sender,receipt,receiver,amount,treasury,created)
    SELECT a.id,?,b.id,?,?,? FROM profiles a,profiles b
    WHERE a.id=? AND b.id=? AND (a.coins>=? OR ?=1) AND b.coins<=?
      AND EXISTS(SELECT 1 FROM friends f JOIN friends g ON g.owner=f.friend AND g.friend=f.owner WHERE f.owner=a.id AND f.friend=b.id)`,
    receipt,amount,Number(p.opCoins),now,account,target.id,amount,Number(p.opCoins),ceiling-amount).run();
  const existing=target&&await query('SELECT 1 FROM orbit_coin_transfers WHERE sender=? AND receipt=? AND receiver=? AND amount=?',
    account,receipt,target.id,amount).first();
  const ok=!!(result?.meta.changes||existing);
  if(ok) await refresh();
  events.push(['coin-transfer',{receipt,ok}]);
  notice(ok?'@'+target.username+' 님에게 '+amount.toLocaleString('ko-KR')+'코인을 보냈어요.':
    '이체할 수 없어요. 서로 친구인지, 보낼 잔액이 충분한지 확인해 주세요.');
}

async function grantOperatorCoins(value,{p,account,query,now,events,notice,refresh}){
  if(!p.opAllowed||!Array.isArray(value)) return;
  const [amount,receipt]=value;
  const ceiling=1000000000000;
  if(!Number.isSafeInteger(amount)||amount<1||amount>ceiling||typeof receipt!=='string'||!sessionFormat.test(receipt)){
    return notice('1코인 이상 정확한 정수를 입력해 주세요.');
  }
  const result=await query(`INSERT OR IGNORE INTO orbit_coin_transfers(sender,receipt,receiver,amount,treasury,created)
    SELECT id,?,id,?,1,? FROM profiles WHERE id=? AND coins<=?`,receipt,amount,now,account,ceiling-amount).run();
  const existing=await query('SELECT 1 FROM orbit_coin_transfers WHERE sender=? AND receipt=? AND receiver=? AND amount=? AND treasury=1',
    account,receipt,account,amount).first();
  const ok=!!(result.meta.changes||existing);
  if(ok) await refresh();
  events.push(['coin-transfer',{receipt,ok}]);
  notice(ok?amount.toLocaleString('ko-KR')+'코인을 내 잔액에 지급했어요.':'잔액에 더 담을 수 없어요.');
}
