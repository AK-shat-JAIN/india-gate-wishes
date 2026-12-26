import { createHash,createHmac,randomBytes,scrypt,timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const derive=promisify(scrypt);
const opts={N:32768,r:8,p:1,maxmem:64*1024*1024};
export const sha256=s=>createHash('sha256').update(s).digest('hex');
export function safeEqual(a,b){if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
export function normalizedUsername(s){return typeof s==='string'?s.trim().toLowerCase():''}
export function validUsername(s){return /^[a-z0-9._-]{3,40}$/.test(s)}
export function validPassword(s){return typeof s==='string'&&s.length>=12&&Buffer.byteLength(s,'utf8')<=256}
export async function hashPassword(password){
  const salt=randomBytes(16);const hash=await derive(password,salt,64,opts);return 'v1:'+salt.toString('hex')+':'+Buffer.from(hash).toString('hex');
}
export async function verifyPassword(password,stored){
  if(typeof password!=='string'||Buffer.byteLength(password,'utf8')>256)return false;
  let parts=typeof stored==='string'?stored.split(':'):[];
  const valid=parts.length===3&&parts[0]==='v1'&&/^[a-f0-9]{32}$/.test(parts[1])&&/^[a-f0-9]{128}$/.test(parts[2]);
  // Unknown accounts perform a real KDF too so username probes do not get an easy timing signal.
  const salt=valid?Buffer.from(parts[1],'hex'):Buffer.alloc(16,7);
  const got=Buffer.from(await derive(password,salt,64,opts));return valid&&timingSafeEqual(got,Buffer.from(parts[2],'hex'));
}
export function token(){return randomBytes(32).toString('base64url')}
export function cookieName(){return process.env.NODE_ENV==='production'||process.env.VERCEL==='1'?'__Host-india_gate_admin':'india_gate_admin'}
export function readCookie(req){const raw=req.headers?.cookie||'';for(const part of raw.split(';')){const i=part.indexOf('=');if(i<0)continue;if(part.slice(0,i).trim()===cookieName()){const v=part.slice(i+1).trim();return /^[A-Za-z0-9_-]{43}$/.test(v)?v:null;}}return null;}
export function setCookie(res,value,maxAge=43200){res.setHeader('Set-Cookie',cookieName()+'='+value+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+maxAge+((process.env.NODE_ENV==='production'||process.env.VERCEL==='1')?'; Secure':''));}
export async function authenticated(req,q){const value=readCookie(req);return value?Boolean((await q('SELECT 1 FROM admin_sessions WHERE token_hash=$1 AND expires_at>now() LIMIT 1',[sha256(value)]))[0]):false;}
export async function createSession(res,q){const value=token();await q('INSERT INTO admin_sessions(token_hash,expires_at) VALUES($1,now()+interval \'12 hours\')',[sha256(value)]);setCookie(res,value);}
export function sameOrigin(req){const t=req.headers?.origin;if(!t)return false;try{const u=new URL(t);return (u.protocol==='https:'||((process.env.NODE_ENV!=='production'&&process.env.VERCEL!=='1')&&u.protocol==='http:'&&(u.hostname==='localhost'||u.hostname==='127.0.0.1')))&&u.host===req.headers.host&&req.headers['sec-fetch-site']!=='cross-site';}catch{return false;}}
function ipKey(req,scope){const secret=process.env.RATE_LIMIT_SECRET;if(!secret||secret.length<32)throw new Error('Rate limit not configured');
  // Vercel supplies forwarding headers. Store a keyed digest only, never the raw address.
  const ip=String(req.headers['x-vercel-forwarded-for']||req.headers['x-real-ip']||req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim().slice(0,128);
  return createHmac('sha256',secret).update(scope+'\0'+ip).digest('hex');
}
export async function allowRate(req,q,scope,windowSeconds,limit){
  const b=Math.floor(Date.now()/1000/windowSeconds);const key=ipKey(req,scope);const expires=new Date((b+2)*windowSeconds*1000).toISOString();
  const rows=await q('INSERT INTO rate_buckets(rate_key,bucket,hits,expires_at) VALUES($1,$2,1,$3) ON CONFLICT(rate_key,bucket) DO UPDATE SET hits=rate_buckets.hits+1 RETURNING hits',[key,b,expires]);return Number(rows[0]?.hits)<=limit;
}
