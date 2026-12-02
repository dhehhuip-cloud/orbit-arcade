import {readFile,writeFile} from 'node:fs/promises';

const root=new URL('../',import.meta.url);
const config=JSON.parse(await readFile(new URL('wrangler.json',root),'utf8'));
const id=process.env.ORBIT_D1_DATABASE_ID?.trim();
const database=process.env.ORBIT_D1_DATABASE_NAME?.trim()||config.d1_databases[0].database_name;
const worker=process.env.ORBIT_WORKER_NAME?.trim()||config.name;

if(!id||!(/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id))||id===config.d1_databases[0].database_id)
  throw new Error('Set ORBIT_D1_DATABASE_ID to the destination Cloudflare D1 database ID.');
if(!/^[a-z0-9][a-z0-9-]{0,62}$/.test(worker))
  throw new Error('Use a lowercase Cloudflare Worker name with letters, digits and hyphens.');
if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,62}$/.test(database))
  throw new Error('Use a valid Cloudflare D1 database name.');

config.name=worker;
Object.assign(config.d1_databases[0],{database_id:id,database_name:database});
await writeFile(new URL('.wrangler.orbit.json',root),JSON.stringify(config,null,2)+'\n');
