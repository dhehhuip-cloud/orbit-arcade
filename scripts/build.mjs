import {readFile,writeFile,mkdir,readdir,rm} from 'node:fs/promises';
import {build} from 'esbuild';
const files={
  '/':['public/index.html','text/html'],
  '/style.css':['public/style.css','text/css'],
  '/fling-cover.webp':['public/fling-cover.webp','image/webp',true],
  '/fling-map.js':['public/fling-map.js','text/javascript'],
  '/fling-view.js':['public/fling-view.js','text/javascript'],
  '/fling-controls.js':['public/fling-controls.js','text/javascript'],
  '/fling-cannon-license.txt':['node_modules/cannon-es/LICENSE','text/plain'],
  '/client.js':['public/client.js','text/javascript'],
  '/api.js':['public/api.js','text/javascript'],
  '/diagnostics.js':['public/diagnostics.js','text/javascript'],
  '/motion.js':['public/motion.js','text/javascript'],
  '/transport.js':['public/transport.js','text/javascript'],
  '/touch-input.js':['public/touch-input.js','text/javascript'],
  '/experiences.js':['public/experiences.js','text/javascript'],
  '/extras-ui.js':['public/extras-ui.js','text/javascript'],
  '/coast-detail.js':['public/coast-detail.js','text/javascript'],
  '/coast-buildings.js':['public/coast-buildings.js','text/javascript'],
  '/coast-materials.js':['public/coast-materials.js','text/javascript'],
  '/coast-palms.js':['public/coast-palms.js','text/javascript'],
  '/coast-sky.js':['public/coast-sky.js','text/javascript'],
  '/coast.js':['public/coast.js','text/javascript'],
  '/coast-social.js':['public/coast-social.js','text/javascript'],
  '/avatar-actions.js':['public/avatar-actions.js','text/javascript'],
  '/coast-audio.js':['public/coast-audio.js','text/javascript'],
  '/release-notes.js':['public/release-notes.js','text/javascript'],
  '/adventures-view.js':['public/adventures-view.js','text/javascript'],
  '/wind-post-view.js':['public/wind-post-view.js','text/javascript'],
  '/expansion.js':['public/expansion.js','text/javascript'],
  '/manifest.webmanifest':['public/manifest.webmanifest','application/manifest+json'],
  '/orbit-icon.svg':['public/orbit-icon.svg','image/svg+xml'],
  '/Orbit-Arcade-Setup.cmd':['public/Orbit-Arcade-Setup.cmd','text/plain'],
  '/world.js':['public/world.js','text/javascript'],
  '/journal.js':['public/journal.js','text/javascript'],
  '/three.js':['node_modules/three/build/three.module.js','text/javascript'],
  '/three.core.js':['node_modules/three/build/three.core.js','text/javascript']
};
const assets={};
for(const [url,[file,type,binary=false]] of Object.entries(files)){
  assets[url]=[binary?type:type+'; charset=utf-8',await readFile(file,binary?'base64':'utf8'),binary];
}
const audioDir='public/audio/npc/';
const dialogue=JSON.parse(await readFile(audioDir+'dialogue.json','utf8'));
const clips={};
for(const name of await readdir(audioDir)){
  if(!/^[a-z0-9-]+\.mp3$/.test(name)) continue;
  const path='/audio/npc/'+name;
  assets[path]=['audio/mpeg',await readFile(audioDir+name,'base64'),true];
  if(dialogue[name]) clips[dialogue[name]]='.'+path;
}
assets['/npc-clips.js']=['text/javascript; charset=utf-8','export const npcClips='+JSON.stringify(clips)+';\n'];
if(process.argv.includes('--pages')){
  if(!process.env.ORBIT_API_ORIGIN||!process.env.ORBIT_PAGES_URL)
    throw new Error('Set ORBIT_API_ORIGIN and ORBIT_PAGES_URL before building GitHub Pages.');
  const apiUrl=new URL(process.env.ORBIT_API_ORIGIN);
  const pageUrl=new URL(process.env.ORBIT_PAGES_URL);
  const secureOrigin=/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i;
  if(!secureOrigin.test(apiUrl.origin)||apiUrl.href!==apiUrl.origin+'/'||!secureOrigin.test(pageUrl.origin)||
      pageUrl.href!==pageUrl.origin+pageUrl.pathname||!/^[A-Za-z0-9_./-]+$/.test(pageUrl.pathname))
    throw new Error('Set ORBIT_API_ORIGIN to a bare HTTPS origin and ORBIT_PAGES_URL to the HTTPS game URL.');
  await rm('dist/pages',{recursive:true,force:true});
  await mkdir('dist/pages',{recursive:true});
  const csp="default-src 'self'; connect-src 'self' "+apiUrl.origin+"; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; object-src 'none'; base-uri 'self'; form-action 'self'";
  await Promise.all(Object.entries(assets).map(async ([url,[,body,binary]])=>{
    const name=url==='/'?'index.html':url.slice(1);
    if(url==='/') body=body.replace('<meta charset="utf-8">','<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+csp+'"><meta name="orbit-api-origin" content="'+apiUrl.origin+'">');
    if(url==='/Orbit-Arcade-Setup.cmd') body=body.replace('__ORBIT_ORIGIN__',pageUrl.href.replace(/\/$/,''));
    if(url.startsWith('/audio/')) await mkdir('dist/pages/audio/npc',{recursive:true});
    return writeFile('dist/pages/'+name,binary?Buffer.from(body,'base64'):body);
  }));
  await writeFile('dist/pages/.nojekyll','');
  process.exit(0);
}
await mkdir('dist/server',{recursive:true});
const world=assets['/world.js'][1].replace(/^import[^\n]+\n/,'').replace(/^export (?=(?:const|function)\b)/gm,'');
const physics=await build({
  stdin:{contents:"export * from './worker/fling-room.js'; export * from './public/fling-map.js';",resolveDir:process.cwd()},
  bundle:true,format:'iife',globalName:'FlingServer',platform:'neutral',mainFields:['module','main'],write:false,minify:true
});
const fling=physics.outputFiles[0].text+'\nconst {flingBounds,flingSpawn,flingFloor,flingWall,updateFlingRoom,flingSafetyAction,flingPacket,flingPlacements,flingAwards}=FlingServer;\n';
const account=await readFile('worker/account.js','utf8');
const experiences=await readFile('worker/experiences.js','utf8');
const social=await readFile('worker/coast-social.js','utf8');
const expansion=await readFile('worker/expansion.js','utf8');
const friends=await readFile('worker/friends.js','utf8');
const adventures=await readFile('worker/adventures.js','utf8');
const inventory=await readFile('worker/inventory.js','utf8');
const worker=await readFile('worker/index.js','utf8');
await writeFile('dist/server/index.js','const assets='+JSON.stringify(assets)+';\n'+fling+world+'\n'+account+'\n'+experiences+'\n'+social+'\n'+expansion+'\n'+friends+'\n'+adventures+'\n'+inventory+'\n'+worker);
