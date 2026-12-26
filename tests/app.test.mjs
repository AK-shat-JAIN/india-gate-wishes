import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {cleanMessage,validPositions,collectiveSummary} from '../lib/wishes.js';
import {hashPassword,verifyPassword,sameOrigin,sha256,cookieName} from '../lib/security.js';
import {makeWishesHandler} from '../api/wishes.js';
import {makeAdminHandler} from '../api/admin.js';
import {createMemoryDb,sampleWishes} from './memory-db.mjs';
process.env.RATE_LIMIT_SECRET='testing-key-not-real'.repeat(3);
process.env.ADMIN_SETUP_TOKEN_HASH=sha256('fixture-setup-token');
function request(method,body,query={},cookie=''){return{method,body,query,headers:{host:'localhost:4174',origin:'http://localhost:4174','content-type':'application/json',cookie,'x-real-ip':'fixture-ip'}}}
async function call(handler,req){let output;const headers={};const res={code:200,status(n){this.code=n;return this;},setHeader(k,v){headers[k]=v;},json(obj){output=obj;return obj;}};await handler(req,res);return {status:res.code,body:output,headers};}
test('message validation, layout bounds and summary threshold',()=>{
 assert.equal(cleanMessage('  '),null);assert.equal(cleanMessage(' hello '),'hello');assert.equal(cleanMessage('a'.repeat(251)),null);assert.equal(collectiveSummary(2),null);assert.match(collectiveSummary(3),/3 approved/);
 const id=randomUUID();assert(validPositions([{id,x:70,y:20}]));assert(!validPositions([{id,x:100,y:20}]));assert(!validPositions([{id,x:70,y:20},{id,x:74,y:20}]));
});
test('scrypt salted hash and password checking',async()=>{const a=await hashPassword('a strong demo password');const b=await hashPassword('a strong demo password');assert.notEqual(a,b);assert(await verifyPassword('a strong demo password',a));assert.equal(await verifyPassword('wrong',a),false);});
test('origin validation',()=>{const req=request('POST',{});assert(sameOrigin(req));req.headers.origin='https://evil.example';assert(!sameOrigin(req));});
test('guest submission is pending and does not leak into approved list',async()=>{const {q,state}=createMemoryDb(sampleWishes()),handler=makeWishesHandler(q);const result=await call(handler,request('POST',{message:'test only',status:'approved'}));assert.equal(result.status,201);assert.equal(state.wishes.find(r=>r.id===result.body.id).status,'pending');const get=await call(handler,request('GET',undefined));assert.equal(get.status,200);assert.equal(get.body.approvedLanterns.length,5);assert(!get.body.approvedLanterns.some(r=>r.message==='test only'));assert(!('status' in get.body.approvedLanterns[0]));const all=await call(handler,request('GET',undefined,{all:'1'}));assert.equal(all.body.wishes.length,5);});
test('admin setup is single-use, session cookie, protected approval, layout and logout',async()=>{
 const {q,state}=createMemoryDb(sampleWishes()),handler=makeAdminHandler(q);const pending=state.wishes.find(r=>r.status==='pending');
 const unauth=await call(handler,request('PATCH',{action:'moderate',id:pending.id,status:'approved'}));assert.equal(unauth.status,401);
 const wrong=await call(handler,request('POST',{action:'setup',username:'owner',password:'a long password',setupToken:'bad'}));assert.equal(wrong.status,403);
 const ok=await call(handler,request('POST',{action:'setup',username:'Owner',password:'a long password',setupToken:'fixture-setup-token'}));assert.equal(ok.status,201);
 const cookie=ok.headers['Set-Cookie'].split(';')[0];assert(cookie.startsWith(cookieName()+'='));assert(ok.headers['Set-Cookie'].includes('HttpOnly'));assert.notEqual(state.admin.password_hash,'a long password');
 const duplicate=await call(handler,request('POST',{action:'setup',username:'other',password:'another long password',setupToken:'fixture-setup-token'}));assert.equal(duplicate.status,409);
 const moderated=await call(handler,request('PATCH',{action:'moderate',id:pending.id,status:'approved'},{},cookie));assert.equal(moderated.status,200);assert.equal(pending.status,'approved');
 const dash=await call(handler,request('GET',undefined,{mode:'dashboard',status:'all'},cookie));assert.equal(dash.status,200);assert.equal(dash.body.top[0].id,pending.id);
 const positions=dash.body.top.map((r,i)=>({id:r.id,x:50+i*5,y:12+i*4}));const moved=await call(handler,request('PATCH',{action:'layout',positions},{},cookie));assert.equal(moved.status,200);assert.equal(pending.x,50);
 const publicGet=await call(makeWishesHandler(q),request('GET',undefined));assert.equal(publicGet.body.approvedLanterns[0].id,pending.id);assert.equal(publicGet.body.approvedLanterns[0].x,50);
 const stale=await call(handler,request('PATCH',{action:'layout',positions:positions.slice(1)},{},cookie));assert.equal(stale.status,409);
 const loggedOut=await call(handler,request('POST',{action:'logout'},{},cookie));assert.equal(loggedOut.status,200);assert.equal((await call(handler,request('GET',undefined,{mode:'dashboard'},cookie))).status,401);
});
