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

test('manual global ranking controls visible top five, new approvals lead, and deletion is confirmed',async()=>{
 const {q,state}=createMemoryDb(sampleWishes()),admin=makeAdminHandler(q),guest=makeWishesHandler(q);
 const created=await call(admin,request('POST',{action:'setup',username:'owner',password:'a long password',setupToken:'fixture-setup-token'}));
 const cookie=created.headers['Set-Cookie'].split(';')[0];
 const getTop=async()=>(await call(guest,request('GET',undefined))).body.approvedLanterns.map(x=>x.id);
 const getOrder=async()=>(await call(admin,request('GET',undefined,{mode:'dashboard',status:'approved'},cookie))).body.wishes.map(x=>x.id);
 const move=(id,direction,c=cookie)=>call(admin,request('PATCH',{action:'move',id,direction},{},c));
 const remove=(id,confirm,c=cookie)=>call(admin,request('PATCH',{action:'delete',id,confirm},{},c));
 const start=await getTop();const pending=state.wishes.find(r=>r.status==='pending');
 assert.equal((await move(start[1],'up','')).status,401);
 assert.equal((await move(start[0],'up')).status,409);
 assert.equal((await move(pending.id,'up')).status,409);
 assert.equal((await move(start[1],'up')).status,200);
 assert.deepEqual((await getTop()).slice(0,2),[start[1],start[0]]);
 assert.equal((await call(admin,request('PATCH',{action:'moderate',id:pending.id,status:'approved'},{},cookie))).status,200);
 assert.equal((await getTop())[0],pending.id);
 const order=await getOrder();assert.equal(order.length,6);assert.equal(order[5],start[4]);
 assert.equal((await move(order[5],'up')).status,200);
 assert((await getTop()).includes(order[5]));assert(!(await getTop()).includes(order[4]));
 const archive=(await call(guest,request('GET',undefined,{all:'1'}))).body.wishes.map(r=>r.id);
 assert.deepEqual(archive,await getOrder());
 const victim=(await getTop())[0];
 assert.equal((await remove(victim,true,'')).status,401);
 assert.equal((await remove(victim,false)).status,400);
 assert.equal((await remove(victim,true)).status,200);
 assert(!state.wishes.some(r=>r.id===victim));assert(!(await getTop()).includes(victim));assert.equal((await getTop()).length,5);
 assert.equal((await remove(victim,true)).status,404);
});

test('drag queue moves distant rows atomically and protects featured order',async()=>{
 const {q,state}=createMemoryDb(sampleWishes()),admin=makeAdminHandler(q),guest=makeWishesHandler(q);
 const created=await call(admin,request('POST',{action:'setup',username:'owner',password:'a long password',setupToken:'fixture-setup-token'}));const cookie=created.headers['Set-Cookie'].split(';')[0];
 const approved=async()=>(await call(guest,request('GET',undefined,{all:'1'}))).body.wishes.map(r=>r.id);
 const move=(id,targetId,placement,c=cookie)=>call(admin,request('PATCH',{action:'reorder',id,targetId,placement},{},c));
 const pending=state.wishes.find(r=>r.status==='pending');await call(admin,request('PATCH',{action:'moderate',id:pending.id,status:'approved'},{},cookie));
 const a=await approved();assert.equal(a.length,6);
 assert.equal((await move(a[5],a[0],'before','')).status,401);
 assert.equal((await move(a[0],a[0],'before')).status,400);
 assert.equal((await move(a[0],a[1],'invalid')).status,400);
 const unapproved=state.wishes.find(r=>r.status==='pending');assert.equal((await move(unapproved.id,a[0],'before')).status,409);
 assert.equal((await move(a[5],a[0],'before')).status,200);
 assert.deepEqual(await approved(),[a[5],...a.slice(0,5)]);
 assert.deepEqual((await call(guest,request('GET',undefined))).body.approvedLanterns.map(r=>r.id),[a[5],...a.slice(0,4)]);
 assert.equal((await move(a[5],a[3],'after')).status,200);
 assert.deepEqual(await approved(),[...a.slice(0,4),a[5],a[4]]);
 assert.equal((await move(a[4],a[1],'after')).status,200);
 assert.deepEqual(await approved(),[a[0],a[1],a[4],a[2],a[3],a[5]]);
});
