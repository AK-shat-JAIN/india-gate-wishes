import {query} from '../lib/db.js';
import {send,error,readBody,offsetOf,badMethod} from '../lib/http.js';
import {sameOrigin,allowRate} from '../lib/security.js';
import {cleanMessage,publicRow,TOP_SQL,APPROVED_ORDER,collectiveSummary} from '../lib/wishes.js';
export function makeWishesHandler(q=query){return async(req,res)=>{
 try{
  if(req.method==='GET'){
    const count=Number((await q("SELECT count(*)::int AS count FROM wishes WHERE status='approved'"))[0]?.count||0);
    if(req.query?.all==='1'){const offset=offsetOf(req.query.offset);const rows=await q(`SELECT id,message,approved_at FROM wishes WHERE status='approved' ORDER BY ${APPROVED_ORDER} LIMIT 31 OFFSET $1`,[offset]);return send(res,200,{wishes:rows.slice(0,30).map(r=>({id:r.id,message:r.message,approved_at:r.approved_at})),total:count,nextOffset:rows.length>30?offset+30:null});}
    const rows=await q(TOP_SQL);return send(res,200,{location:'India Gate, New Delhi',summary:collectiveSummary(count),approvedLanterns:rows.map(publicRow),total:count});
  }
  if(req.method!=='POST')return badMethod(res,'GET, POST');
  if(!sameOrigin(req))return error(res,403,'Origin not permitted.');
  const body=await readBody(req);const message=cleanMessage(body.message);if(!message)return error(res,400,'Enter a wish between 1 and 250 characters.');
  if(!await allowRate(req,q,'public-wish',600,6))return error(res,429,'Too many wishes. Please wait and try again.');
  const rows=await q("INSERT INTO wishes(message,status) VALUES($1,'pending') RETURNING id",[message]);return send(res,201,{success:true,id:rows[0].id});
 }catch(e){if(e.status)return error(res,e.status,e.message);console.error('Public wish request failed:',e.code||e.name||'unknown');return error(res,503,'Holiday wishes are temporarily unavailable.');}
}}
export default makeWishesHandler();
