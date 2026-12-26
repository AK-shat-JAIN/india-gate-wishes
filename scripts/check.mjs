import {readFile,stat} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
const files=['public/app.js','lib/db.js','lib/security.js','lib/http.js','lib/wishes.js','api/wishes.js','api/admin.js'];
for(const name of files){const r=spawnSync(process.execPath,['--check',name],{stdio:'inherit'});if(r.status!==0)process.exit(r.status||1);}
const html=await readFile('public/index.html','utf8');for(const id of ['release','admin-toggle','admin-login','admin-panel','admin-board','wishes-panel','view-wishes','wish-hint','sound','motion'])if(!html.includes('id="'+id+'"'))throw Error('Missing '+id);
if(html.includes('AIforce League')||html.includes('orgfarm-'))throw Error('League references leaked into independent application');
for(const asset of ['india-gate.webp','evening-cafe-guitar.mp3'])if((await stat('public/assets/'+asset)).size<100000)throw Error('Asset missing or incomplete');
console.log('App structure, source syntax, and artwork/audio checked.');
