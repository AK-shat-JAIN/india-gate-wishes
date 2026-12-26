export function send(res,status,obj){res.status(status);res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('X-Content-Type-Options','nosniff');return res.json(obj);}
export function error(res,status,message){return send(res,status,{success:false,error:message});}
export async function readBody(req){const type=String(req.headers['content-type']||'').toLowerCase();if(!type.startsWith('application/json'))throw Object.assign(new Error('JSON required.'),{status:415});
 const len=Number(req.headers['content-length']);if(len>16384)throw Object.assign(new Error('Request too large.'),{status:413});
 let raw=req.body;if(raw===undefined){const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>16384)throw Object.assign(new Error('Request too large.'),{status:413});chunks.push(Buffer.from(chunk));}raw=Buffer.concat(chunks).toString('utf8');}
 if(Buffer.isBuffer(raw))raw=raw.toString('utf8');if(typeof raw==='string'){if(Buffer.byteLength(raw)>16384)throw Object.assign(new Error('Request too large.'),{status:413});try{raw=JSON.parse(raw)}catch{throw Object.assign(new Error('Invalid JSON.'),{status:400});}}else if(raw&&Buffer.byteLength(JSON.stringify(raw))>16384)throw Object.assign(new Error('Request too large.'),{status:413});
 if(!raw||Array.isArray(raw)||typeof raw!=='object')throw Object.assign(new Error('Invalid request.'),{status:400});return raw;
}
export const offsetOf=v=>{const n=Number(v);return Number.isSafeInteger(n)&&n>=0&&n<=1000000?n:0};
export const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function badMethod(res,allow){res.setHeader('Allow',allow);return error(res,405,'Method not allowed.');}
