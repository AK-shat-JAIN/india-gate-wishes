import {query} from '../lib/db.js';
import {send,error,readBody,offsetOf,badMethod,UUID} from '../lib/http.js';
import {sameOrigin,allowRate,sha256,safeEqual,normalizedUsername,validUsername,validPassword,hashPassword,verifyPassword,authenticated,createSession,setCookie,readCookie} from '../lib/security.js';
import {TOP_SQL,APPROVED_ORDER,publicRow,validPositions} from '../lib/wishes.js';
const FILTERS=new Set(['all','pending','approved','rejected']);
async function hasAdmin(q){return Boolean((await q('SELECT 1 FROM admin_account WHERE singleton=true'))[0]);}
export function makeAdminHandler(q=query){return async(req,res)=>{
 try{
  if(req.method==='GET'){
    const mode=req.query?.mode||'status';const auth=await authenticated(req,q);
    if(mode==='status')return send(res,200,{authenticated:auth,initialized:await hasAdmin(q)});
    if(!auth)return error(res,401,'Please sign in.');
    if(mode!=='dashboard')return error(res,400,'Unknown dashboard view.');
    const filter=FILTERS.has(req.query?.status)?req.query.status:'pending',offset=offsetOf(req.query?.offset);
    const order=filter==='approved'?APPROVED_ORDER:'created_at DESC,id DESC';
    const rows=await q(`SELECT id,message,status,created_at,approved_at,pos_x AS x,pos_y AS y FROM wishes WHERE ($1='all' OR status=$1) ORDER BY ${order} LIMIT 31 OFFSET $2`,[filter,offset]);
    const counts={pending:0,approved:0,rejected:0};for(const r of await q('SELECT status,count(*)::int AS count FROM wishes GROUP BY status'))counts[r.status]=Number(r.count);
    const top=(await q(TOP_SQL)).map(publicRow);return send(res,200,{wishes:rows.slice(0,30),counts,top,nextOffset:rows.length>30?offset+30:null});
  }
  if(!['POST','PATCH'].includes(req.method))return badMethod(res,'GET, POST, PATCH');
  if(!sameOrigin(req))return error(res,403,'Origin not permitted.');
  const body=await readBody(req);
  if(req.method==='POST'){
    if(body.action==='setup'){
      if(!await allowRate(req,q,'admin-setup',900,6))return error(res,429,'Too many attempts. Try again later.');
      const configured=process.env.ADMIN_SETUP_TOKEN_HASH;
      if(!configured||typeof body.setupToken!=='string'||body.setupToken.length>128||!safeEqual(sha256(body.setupToken),configured))return error(res,403,'Setup link is invalid or unavailable.');
      const username=normalizedUsername(body.username),password=body.password;
      if(!validUsername(username))return error(res,400,'Use a username of 3–40 letters, numbers, dots, underscores or hyphens.');
      if(!validPassword(password))return error(res,400,'Choose a password with at least 12 characters.');
      if(await hasAdmin(q))return error(res,409,'Admin is already configured.');
      const digest=await hashPassword(password);
      const inserted=await q('INSERT INTO admin_account(singleton,username,password_hash) VALUES(true,$1,$2) ON CONFLICT(singleton) DO NOTHING RETURNING singleton',[username,digest]);
      if(!inserted.length)return error(res,409,'Admin is already configured.');
      await createSession(res,q);return send(res,201,{success:true});
    }
    if(body.action==='login'){
      if(!await allowRate(req,q,'admin-login',900,8))return error(res,429,'Too many attempts. Try again in 15 minutes.');
      const username=normalizedUsername(body.username),password=body.password;
      if(!validUsername(username)||typeof password!=='string'||Buffer.byteLength(password)>256)return error(res,401,'Incorrect username or password.');
      const row=(await q('SELECT username,password_hash FROM admin_account WHERE singleton=true'))[0];
      const ok=await verifyPassword(password,row?.username===username?row.password_hash:null);
      if(!ok)return error(res,401,'Incorrect username or password.');
      await createSession(res,q);return send(res,200,{success:true});
    }
    if(body.action==='logout'){const session=readCookie(req);if(session)await q('DELETE FROM admin_sessions WHERE token_hash=$1',[sha256(session)]);setCookie(res,'',0);return send(res,200,{success:true});}
    return error(res,400,'Unknown admin request.');
  }
  if(!await authenticated(req,q))return error(res,401,'Please sign in.');
  if(body.action==='moderate'){
    if(typeof body.id!=='string'||!UUID.test(body.id)||!['approved','rejected'].includes(body.status))return error(res,400,'Invalid approval decision.');
    const rows=await q("UPDATE wishes SET status=$2,approved_at=CASE WHEN $2='approved' THEN CASE WHEN status='approved' THEN approved_at ELSE now() END ELSE NULL END,display_rank=CASE WHEN status='approved' AND $2='approved' THEN display_rank ELSE NULL END,updated_at=now() WHERE id=$1 RETURNING id,status,approved_at",[body.id,body.status]);
    if(!rows.length)return error(res,404,'Wish not found.');return send(res,200,{success:true,wish:rows[0]});
  }
  if(body.action==='move'){
    if(typeof body.id!=='string'||!UUID.test(body.id)||!['up','down'].includes(body.direction))return error(res,400,'Invalid wish order.');
    // Materialize the current order, then atomically swap adjacent approved rows.
    // New approvals have NULL rank and appear ahead of previously arranged wishes.
    const sql=`WITH ranked AS (
      SELECT id,row_number() OVER (ORDER BY ${APPROVED_ORDER}) AS rank FROM wishes WHERE status='approved'
    ), target AS (
      SELECT rank FROM ranked WHERE id=$1
    ), pair AS (
      SELECT t.rank AS curr,n.rank AS next FROM target t JOIN ranked n ON n.rank=t.rank+$2::integer
    )
    UPDATE wishes w SET display_rank=CASE WHEN r.rank=p.curr THEN p.next WHEN r.rank=p.next THEN p.curr ELSE r.rank END
    FROM ranked r CROSS JOIN pair p WHERE w.id=r.id AND w.status='approved' RETURNING w.id`;
    const moved=await q(sql,[body.id,body.direction==='up'?-1:1]);
    if(!moved.length)return error(res,409,'This wish cannot move further. Refresh the list.');
    return send(res,200,{success:true});
  }
  if(body.action==='reorder'){
    if(typeof body.id!=='string'||!UUID.test(body.id)||typeof body.targetId!=='string'||!UUID.test(body.targetId)||body.id===body.targetId||!['before','after'].includes(body.placement))return error(res,400,'Invalid queue position.');
    // Remove source then insert beside the destination, preserving every other wish's relative order.
    const sql=`WITH queue_ranks AS (
      SELECT id,row_number() OVER (ORDER BY ${APPROVED_ORDER}) AS rank FROM wishes WHERE status='approved'
    ), destination AS (
      SELECT a.rank AS old_rank,b.rank+CASE WHEN $3='after' THEN 1 ELSE 0 END-CASE WHEN a.rank<b.rank THEN 1 ELSE 0 END AS new_rank
      FROM queue_ranks a CROSS JOIN queue_ranks b WHERE a.id=$1 AND b.id=$2
    )
    UPDATE wishes w SET display_rank=CASE
      WHEN r.rank=d.old_rank THEN d.new_rank
      WHEN d.old_rank<d.new_rank AND r.rank>d.old_rank AND r.rank<=d.new_rank THEN r.rank-1
      WHEN d.old_rank>d.new_rank AND r.rank>=d.new_rank AND r.rank<d.old_rank THEN r.rank+1
      ELSE r.rank END
    FROM queue_ranks r CROSS JOIN destination d WHERE w.id=r.id AND w.status='approved' RETURNING w.id`;
    const rows=await q(sql,[body.id,body.targetId,body.placement]);
    if(!rows.length)return error(res,409,'The queue changed. Refresh and try again.');
    return send(res,200,{success:true});
  }
  if(body.action==='delete'){
    if(typeof body.id!=='string'||!UUID.test(body.id)||body.confirm!==true)return error(res,400,'Confirm deletion of a specific wish.');
    const rows=await q('DELETE FROM wishes WHERE id=$1 RETURNING id',[body.id]);
    if(!rows.length)return error(res,404,'Wish not found.');
    return send(res,200,{success:true});
  }
  if(body.action==='layout'){
    if(!validPositions(body.positions)||body.positions.some(p=>!UUID.test(p.id)))return error(res,400,'Invalid lantern positions.');
    // Atomic compare against the current top set: either every latest approved lantern is updated, or none.
    const sql=`WITH top AS (SELECT id FROM wishes WHERE status='approved' ORDER BY ${APPROVED_ORDER} LIMIT 5),
      input AS (SELECT id,x,y FROM jsonb_to_recordset($1::jsonb) AS i(id uuid,x double precision,y double precision)),
      ok AS (SELECT count(*)=(SELECT count(*) FROM top) AND count(*)=(SELECT count(*) FROM input) AS yes FROM top JOIN input USING(id))
      UPDATE wishes w SET pos_x=i.x,pos_y=i.y,updated_at=now() FROM input i,ok WHERE ok.yes AND w.id=i.id AND w.status='approved' RETURNING w.id`;
    const result=await q(sql,[JSON.stringify(body.positions)]);
    if(result.length!==body.positions.length)return error(res,409,'The featured lanterns changed. Refresh and arrange again.');
    return send(res,200,{success:true});
  }
  return error(res,400,'Unknown admin request.');
 }catch(e){if(e.status)return error(res,e.status,e.message);console.error('Admin request failed:',e.code||e.name||'unknown');return error(res,503,'Administration is temporarily unavailable.');}
}}
export default makeAdminHandler();
