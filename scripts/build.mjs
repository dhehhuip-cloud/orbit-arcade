import {readFile,writeFile,mkdir} from 'node:fs/promises';
const files={
  '/':['public/index.html','text/html'],
  '/style.css':['public/style.css','text/css'],
  '/client.js':['public/client.js','text/javascript'],
  '/api.js':['public/api.js','text/javascript'],
  '/diagnostics.js':['public/diagnostics.js','text/javascript'],
  '/motion.js':['public/motion.js','text/javascript'],
  '/transport.js':['public/transport.js','text/javascript'],
  '/experiences.js':['public/experiences.js','text/javascript'],
  '/extras-ui.js':['public/extras-ui.js','text/javascript'],
  '/coast-detail.js':['public/coast-detail.js','text/javascript'],
  '/coast.js':['public/coast.js','text/javascript'],
  '/coast-social.js':['public/coast-social.js','text/javascript'],
  '/avatar-actions.js':['public/avatar-actions.js','text/javascript'],
  '/coast-audio.js':['public/coast-audio.js','text/javascript'],
  '/release-notes.js':['public/release-notes.js','text/javascript'],
  '/adventures-view.js':['public/adventures-view.js','text/javascript'],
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
for(const [url,[file,type]] of Object.entries(files)) assets[url]=[type+'; charset=utf-8',await readFile(file,'utf8')];
if(process.argv.includes('--pages')){
  await mkdir('dist/pages',{recursive:true});
  const csp="default-src 'self'; connect-src 'self' https://orbit-arcade.dhehhuip.chatgpt.site; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; object-src 'none'; base-uri 'self'; form-action 'self'";
  await Promise.all(Object.entries(assets).map(([url,[,body]])=>{
    const name=url==='/'?'index.html':url.slice(1);
    if(url==='/') body=body.replace('<meta charset="utf-8">','<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+csp+'">');
    if(url==='/Orbit-Arcade-Setup.cmd') body=body.replace('__ORBIT_ORIGIN__','https://dhehhuip-cloud.github.io/orbit-arcade');
    return writeFile('dist/pages/'+name,body);
  }));
  await writeFile('dist/pages/.nojekyll','');
  process.exit(0);
}
await mkdir('dist/server',{recursive:true});
const world=assets['/world.js'][1];
const account=await readFile('worker/account.js','utf8');
const experiences=await readFile('worker/experiences.js','utf8');
const social=await readFile('worker/coast-social.js','utf8');
const expansion=await readFile('worker/expansion.js','utf8');
const friends=await readFile('worker/friends.js','utf8');
const adventures=await readFile('worker/adventures.js','utf8');
const worker=await readFile('worker/index.js','utf8');
await writeFile('dist/server/index.js','const assets='+JSON.stringify(assets)+';\n'+world+'\n'+account+'\n'+experiences+'\n'+social+'\n'+expansion+'\n'+friends+'\n'+adventures+'\n'+worker);
