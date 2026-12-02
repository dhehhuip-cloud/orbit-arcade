const encode=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
const digest=async token=>hex(await crypto.subtle.digest('SHA-256',encode.encode(token)));
const sessionCookie='orbit_account';
const cookieToken=request=>request.headers.get('Cookie')?.match(/(?:^|;\s*)orbit_account=([a-f0-9]{64})(?:;|$)/)?.[1];
const cookie=(value,age)=>sessionCookie+'='+value+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age;
const sessionAge=34560000;
const pagesOrigin='https://dhehhuip-cloud.github.io';
const isPagesRequest=request=>request.headers.get('Origin')===pagesOrigin;
const requestSession=request=>isPagesRequest(request)?
  request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]:cookieToken(request);
const json=(data,status=200,setCookie)=>Response.json(data,{status,headers:{
  'Cache-Control':'no-store',...(setCookie?{'Set-Cookie':setCookie}:{})
}});
const sql=(db,statement,...args)=>db.prepare(statement).bind(...args);
async function sessionAccount(request,db) {
  const token=requestSession(request);
  return token?sql(db,'SELECT profile_id FROM orbit_sessions WHERE digest=?',await digest(token)).first():null;
}
async function passwordHash(password,salt) {
  const key=await crypto.subtle.importKey('raw',encode.encode(password),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:encode.encode(salt),iterations:100000},key,256));
}
function equalHash(left,right) {
  let difference=0;
  for(let i=0;i<64;i++) difference|=left.charCodeAt(i)^right.charCodeAt(i);
  return difference===0;
}
async function readJson(request,maxBytes=8192) {
  if(!request.headers.get('content-type')?.startsWith('application/json')) return null;
  const reader=request.body?.getReader();
  if(!reader) return null;
  const decoder=new TextDecoder();
  let body='',size=0;
  for(;;) {
    const {done,value}=await reader.read();
    if(done) break;
    size+=value.byteLength;
    if(size>maxBytes) {await reader.cancel();return null;}
    body+=decoder.decode(value,{stream:true});
  }
  try {return JSON.parse(body+decoder.decode());} catch {return null;}
}
async function accountRequest(request,db,action) {
  if(action==='me' && request.method==='GET') {
    const current=await sessionAccount(request,db);
    const account=current?await sql(db,'SELECT username FROM orbit_accounts WHERE profile_id=?',current.profile_id).first():null;
    const cookies=account&&!isPagesRequest(request)?cookie(cookieToken(request),sessionAge):undefined;
    return json({username:account?.username??null},200,cookies);
  }
  if(request.method!=='POST') return json({error:'지원하지 않는 요청이에요.'},405);
  const data=await readJson(request);
  if(!data) return json({error:'입력 내용을 확인해 주세요.'},400);
  const previous=requestSession(request);
  if(action==='logout') {
    if(previous) await sql(db,'DELETE FROM orbit_sessions WHERE digest=?',await digest(previous)).run();
    return json({username:null},200,isPagesRequest(request)?undefined:cookie('',0));
  }
  if(!['login','signup'].includes(action)) return json({error:'페이지를 찾을 수 없어요.'},404);
  const username=typeof data.username==='string'?data.username.trim().toLowerCase():'';
  const password=data.password;
  if(!/^[a-z0-9_]{3,24}$/.test(username)||typeof password!=='string'||password.length<8||password.length>128) {
    return json({error:'아이디는 영문·숫자·밑줄 3~24자, 비밀번호는 8~128자로 입력하세요.'},400);
  }
  const now=Date.now();
  const ip=request.headers.get('CF-Connecting-IP')||'local';
  const bucket=await digest(action+':'+ip+(action==='login'?':'+username:''));
  const limit=await sql(db,`INSERT INTO orbit_login_limits(bucket,attempts,expires) VALUES(?,1,?)
    ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN expires<=? THEN 1 ELSE attempts+1 END,
    expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING attempts`,
    bucket,now+900000,now,now).first();
  if(limit.attempts>12) return json({error:'시도가 너무 많아요. 15분 뒤 다시 시도하세요.'},429);
  if(Math.random()<.02) await sql(db,'DELETE FROM orbit_login_limits WHERE expires<=?',now).run();
  let profileId;
  const writes=[];
  if(action==='signup') {
    profileId=await digest(typeof data.token==='string'&&secretFormat.test(data.token)?data.token:secret());
    const salt=secret();
    const hash=await passwordHash(password,salt);
    writes.push(sql(db,'INSERT OR IGNORE INTO profiles(id,name) VALUES(?,?)',profileId,username));
    writes.push(sql(db,'INSERT INTO orbit_accounts(username,profile_id,salt,password_hash) VALUES(?,?,?,?)',username,profileId,salt,hash));
  } else {
    const account=await sql(db,'SELECT profile_id,salt,password_hash FROM orbit_accounts WHERE username=?',username).first();
    const hash=await passwordHash(password,account?.salt??'orbit-unused-account');
    if(!account||!equalHash(hash,account.password_hash)) return json({error:'아이디 또는 비밀번호를 확인하세요.'},401);
    profileId=account.profile_id;
  }
  const token=secret();
  writes.push(sql(db,'INSERT INTO orbit_sessions(digest,profile_id) VALUES(?,?)',await digest(token),profileId));
  if(previous) writes.push(sql(db,'DELETE FROM orbit_sessions WHERE digest=?',await digest(previous)));
  try {await db.batch(writes);} catch(error) {
    if(action==='signup'&&String(error).includes('UNIQUE')) return json({error:'이미 사용 중인 아이디이거나 계정에 연결된 게스트예요.'},409);
    throw error;
  }
  if(action==='login') await sql(db,'DELETE FROM orbit_login_limits WHERE bucket=?',bucket).run();
  if(isPagesRequest(request)) return json({username,sessionToken:token});
  return json({username},200,cookie(token,sessionAge));
}
