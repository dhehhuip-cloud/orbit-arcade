const endpoint=document.querySelector('meta[name="orbit-api-origin"]')?.content??'';
const remote=Boolean(endpoint);
const legacyEndpoint='https://orbit-arcade.dhehhuip.chatgpt.site';
const legacyKey='orbit-arcade:account-session';
const sessionKey='orbit-arcade:account-session:'+endpoint;

export function saveAccountSession(token){
  if(!remote) return;
  if(token) localStorage.setItem(sessionKey,token);
  else localStorage.removeItem(sessionKey);
  if(endpoint===legacyEndpoint) localStorage.removeItem(legacyKey);
}

export function isAccountSessionChange(event){
  return remote&&(event.key===sessionKey||(endpoint===legacyEndpoint&&event.key===legacyKey)||event.key===null);
}

export function apiFetch(path,options={}){
  const headers=new Headers(options.headers);
  const token=remote&&(localStorage.getItem(sessionKey)||(endpoint===legacyEndpoint&&localStorage.getItem(legacyKey)));
  if(token) headers.set('Authorization','Bearer '+token);
  return fetch(endpoint+path,{
    ...options,headers,cache:'no-store',credentials:remote?'omit':'same-origin',
    referrerPolicy:'no-referrer'
  });
}
