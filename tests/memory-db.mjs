// Isolated fixture for local UI and handler tests only. Never imported by Vercel functions.
import {randomUUID} from 'node:crypto';
export function createMemoryDb(seed=[]){
 const state={wishes:seed.map(r=>({...r})),admin:null,sessions:new Map(),rates:new Map()};
 const recent=()=>state.wishes.filter(r=>r.status==='approved').sort((a,b)=>(a.display_rank??-1)-(b.display_rank??-1)||String(b.approved_at).localeCompare(String(a.approved_at))||b.id.localeCompare(a.id));
 const q=async(sql,p=[])=>{
  const s=sql.replace(/\s+/g,' ').trim().toLowerCase();
  if(s.startsWith('select count(*)::int as count from wishes'))return[{count:recent().length}];
  if(s.startsWith('select id,message,approved_at,pos_x as x'))return recent().slice(0,5).map(r=>({...r}));
  if(s.startsWith('select id,message,approved_at from wishes'))return recent().slice(p[0],p[0]+31);
  if(s.startsWith('insert into wishes(')){const id=randomUUID();state.wishes.push({id,message:p[0],status:'pending',created_at:new Date().toISOString(),approved_at:null,x:null,y:null});return[{id}]}
  if(s.startsWith('insert into rate_buckets')){const k=p[0]+p[1],hits=(state.rates.get(k)||0)+1;state.rates.set(k,hits);return[{hits}]}
  if(s.startsWith('select 1 from admin_account'))return state.admin?[{singleton:true}]:[];
  if(s.startsWith('insert into admin_account')){if(state.admin)return[];state.admin={username:p[0],password_hash:p[1]};return[{singleton:true}]}
  if(s.startsWith('select username,password_hash from admin_account'))return state.admin?[state.admin]:[];
  if(s.startsWith('insert into admin_sessions')){state.sessions.set(p[0],true);return[]}
  if(s.startsWith('select 1 from admin_sessions'))return state.sessions.has(p[0])?[{session:1}]:[];
  if(s.startsWith('delete from admin_sessions')){state.sessions.delete(p[0]);return[]}
  if(s.startsWith('select id,message,status,created_at,approved_at'))return (p[0]==='approved'?recent():state.wishes.filter(r=>p[0]==='all'||r.status===p[0]).sort((a,b)=>b.created_at.localeCompare(a.created_at))).slice(p[1],p[1]+31);
  if(s.startsWith('select status,count(*)'))return ['pending','approved','rejected'].map(status=>({status,count:state.wishes.filter(r=>r.status===status).length}));
  if(s.startsWith('update wishes set status=')){const r=state.wishes.find(r=>r.id===p[0]);if(!r)return[];if(r.status!==p[1]){r.approved_at=p[1]==='approved'?new Date().toISOString():null;r.display_rank=null;}r.status=p[1];return[{...r}]}
  if(s.startsWith('with queue_ranks as')){const rows=recent(),from=rows.findIndex(r=>r.id===p[0]),to=rows.findIndex(r=>r.id===p[1]);if(from<0||to<0||from===to)return[];const [row]=rows.splice(from,1);const target=rows.findIndex(r=>r.id===p[1]);rows.splice(target+(p[2]==='after'?1:0),0,row);rows.forEach((r,k)=>r.display_rank=k+1);return rows.map(r=>({id:r.id}));}
  if(s.startsWith('with ranked as')){const rows=recent(),i=rows.findIndex(r=>r.id===p[0]),j=i+p[1];if(i<0||j<0||j>=rows.length)return[];[rows[i],rows[j]]=[rows[j],rows[i]];rows.forEach((r,k)=>r.display_rank=k+1);return rows.map(r=>({id:r.id}));}
  if(s.startsWith('delete from wishes')){const i=state.wishes.findIndex(r=>r.id===p[0]);if(i<0)return[];state.wishes.splice(i,1);return[{id:p[0]}];}
  if(s.startsWith('with top as')){const values=JSON.parse(p[0]),rows=recent().slice(0,5);if(values.length!==rows.length||!values.every(v=>rows.some(r=>r.id===v.id)))return[];for(const v of values){const r=rows.find(r=>r.id===v.id);r.x=v.x;r.y=v.y;}return values.map(v=>({id:v.id}));}
  throw Error('Fixture does not support query: '+s.slice(0,70));
 };
 return {q,state};
}
export function sampleWishes(){
 const messages=['A peaceful year ahead for everyone we love.','Grateful for kind people and quiet evenings.','Wishing for courage, health and happiness.','May small acts of kindness light the way.','Thankful for family and a fresh beginning.','May all our dreams find a little light.'];
 return [...messages.map((message,i)=>({id:randomUUID(),message:'Demo: '+message,status:i<5?'approved':'pending',created_at:new Date(Date.now()-i*10000).toISOString(),approved_at:i<5?new Date(Date.now()-i*10000).toISOString():null,x:null,y:null})),{id:randomUUID(),message:'Demo: A test wish awaiting moderation.',status:'pending',created_at:new Date().toISOString(),approved_at:null,x:null,y:null}];
}
