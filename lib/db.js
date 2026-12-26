import { neon } from '@neondatabase/serverless';
let cached;
export async function query(text,params=[]){
  if(!process.env.DATABASE_URL)throw new Error('Database unavailable');
  cached??=neon(process.env.DATABASE_URL);
  return cached.query(text,params);
}
