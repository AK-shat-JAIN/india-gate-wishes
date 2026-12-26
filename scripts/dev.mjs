import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import wishes,{makeWishesHandler} from '../api/wishes.js';
import admin,{makeAdminHandler} from '../api/admin.js';
import {hashPassword} from '../lib/security.js';
const root=resolve(fileURLToPath(new URL('../public',import.meta.url)));
const fixtures=process.argv.includes('--fixture');
let wishHandler=wishes,adminHandler=admin;
if(fixtures){
 const {createMemoryDb,sampleWishes}=await import('../tests/memory-db.mjs');
 const {q,state}=createMemoryDb(sampleWishes());process.env.RATE_LIMIT_SECRET='fixture-rate-limit-key-not-production'.repeat(2);
 state.admin={username:'preview',password_hash:await hashPassword('preview-only-example')};wishHandler=makeWishesHandler(q);adminHandler=makeAdminHandler(q);
}
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.mp3':'audio/mpeg','.png':'image/png','.svg':'image/svg+xml'};
const port=Number(process.env.PORT||4174);
const headers={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"};
http.createServer(async(req,res)=>{
 for(const [k,v] of Object.entries(headers))res.setHeader(k,v);
 try{
  const u=new URL(req.url,'http://'+req.headers.host);req.query=Object.fromEntries(u.searchParams);
  res.status=code=>{res.statusCode=code;return res;};res.json=obj=>{res.end(JSON.stringify(obj));return res;};
  if(u.pathname==='/api/wishes')return await wishHandler(req,res);if(u.pathname==='/api/admin')return await adminHandler(req,res);
  if(!['GET','HEAD'].includes(req.method)){res.statusCode=405;return res.end();}
  const p=resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));if(p!==root&&!p.startsWith(root+sep)){res.statusCode=403;return res.end();}
  const b=await readFile(p);res.setHeader('Content-Type',types[extname(p)]||'application/octet-stream');res.setHeader('Content-Length',b.length);res.end(req.method==='HEAD'?undefined:b);
 }catch(e){res.statusCode=e.code==='ENOENT'?404:500;res.end('Not available');}
}).listen(port,'0.0.0.0',()=>console.log('Preview on http://127.0.0.1:'+port+(fixtures?' (isolated fixtures)':'')));
