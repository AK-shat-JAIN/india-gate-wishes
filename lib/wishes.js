export const APPROVED_ORDER='display_rank ASC NULLS FIRST,approved_at DESC,id DESC';
export const TOP_SQL=`SELECT id,message,approved_at,pos_x AS x,pos_y AS y FROM wishes WHERE status='approved' ORDER BY ${APPROVED_ORDER} LIMIT 5`;
export function cleanMessage(v){if(typeof v!=='string')return null;const m=v.trim();return m.length>0&&m.length<=250?m:null;}
export function publicRow(row){return {id:row.id,message:row.message,approved_at:row.approved_at,x:row.x==null?null:Number(row.x),y:row.y==null?null:Number(row.y)};}
export function collectiveSummary(count){return count>=3?count+' approved wishes now light up India Gate. Each anonymous note adds a little warmth to our collective holiday story.':null;}
export function validPositions(v){
 if(!Array.isArray(v)||v.length<1||v.length>5)return false;const ids=new Set();
 return v.every(p=>{if(!p||typeof p.id!=='string'||!/^[a-f0-9-]{36}$/i.test(p.id)||ids.has(p.id))return false;ids.add(p.id);return typeof p.x==='number'&&Number.isFinite(p.x)&&p.x>=4&&p.x<=94&&typeof p.y==='number'&&Number.isFinite(p.y)&&p.y>=5&&p.y<=83;});
}
