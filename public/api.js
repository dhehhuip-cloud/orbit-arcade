const pages=location.origin==='https://dhehhuip-cloud.github.io';
const endpoint=pages?'https://orbit-arcade.dhehhuip.chatgpt.site':'';
const sessionKey='orbit-arcade:account-session';

export function saveAccountSession(token){
  if(!pages) return;
  if(token) localStorage.setItem(sessionKey,token);
  else localStorage.removeItem(sessionKey);
}

export function apiFetch(path,options={}){
  const headers=new Headers(options.headers);
  const token=pages&&localStorage.getItem(sessionKey);
  if(token) headers.set('Authorization','Bearer '+token);
  return fetch(endpoint+path,{
    ...options,headers,cache:'no-store',credentials:pages?'omit':'same-origin',
    referrerPolicy:'no-referrer'
  });
}
