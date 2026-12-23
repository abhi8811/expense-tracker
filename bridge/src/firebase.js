/* Talks to Firebase as the signed-in owner, never as an administrator, so the database rules still decide everything. */
export class Refused extends Error{}

const post=(url,body,type='application/json')=>fetch(url,{method:'POST',headers:{'content-type':type},body});

/* Returns {uid, refresh} or a sentence to show. */
export async function signIn(env,email,password){
 const r=await post(`${env.AUTH_URL}/v1/accounts:signInWithPassword?key=${env.FIREBASE_KEY}`,JSON.stringify({email,password,returnSecureToken:true})),j=await r.json().catch(()=>({}));
 if(r.ok)return{uid:j.localId,refresh:j.refreshToken,token:j.idToken};
 const c=String(j.error?.message||'');
 return{say:/TOO_MANY/.test(c)?'Too many tries. Wait a few minutes, then try again.':/INVALID|NOT_FOUND|MISSING|DISABLED/.test(c)?'That email or password is not right. Try again.':'Could not reach your account. Try again in a moment.'}}

/* Short-lived tokens are kept in memory only. */
const tokens=new Map();
async function idToken(env,refresh){
 const c=tokens.get(refresh);if(c&&c.until>Date.now())return c.token;
 const r=await post(`${env.TOKEN_URL}/v1/token?key=${env.FIREBASE_KEY}`,new URLSearchParams({grant_type:'refresh_token',refresh_token:refresh}),'application/x-www-form-urlencoded'),j=await r.json().catch(()=>({}));
 if(!r.ok){if(r.status<500&&r.status!==429)throw new Refused('The sign-in to the expense records has ended. In Claude, open Customize, then Connectors, disconnect Expenses and connect it again.');throw Error('Firebase could not be reached. Try again in a moment.')}
 if(tokens.size>50)tokens.clear();tokens.set(refresh,{token:j.id_token,until:Date.now()+(+j.expires_in-300)*1000});return j.id_token}

const read=v=>'mapValue'in v?Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,x])=>[k,read(x)])):'arrayValue'in v?(v.arrayValue.values||[]).map(read):'integerValue'in v?+v.integerValue:'nullValue'in v?null:Object.values(v)[0];
const write=v=>typeof v==='number'?{integerValue:String(v)}:{stringValue:String(v)};

export function store(env,{uid,refresh,token}){
 const root=`projects/${env.FIREBASE_PROJECT}/databases/(default)/documents`,dir=`${root}/data/users/${uid}`;
 const call=async(verb,body)=>{const r=await fetch(`${env.STORE_URL}/v1/${root}:${verb}`,{method:'POST',headers:{authorization:`Bearer ${token||await idToken(env,refresh)}`,'content-type':'application/json'},body:JSON.stringify(body)});
  if(r.status===401||r.status===403)throw new Refused('The database refused this sign-in.');if(r.status===429)throw Error('The free daily limit of the database is used up. Try again tomorrow.');if(!r.ok)throw Error('The database could not be reached. Try again in a moment.');return r.json()};
 return{
  /* Reads the named documents; ones that do not exist are left out. */
  async get(ids,fields){const j=await call('batchGet',{documents:ids.map(i=>`${dir}/${i}`),...(fields&&{mask:{fieldPaths:fields}})});return Object.fromEntries(j.filter(x=>x.found).map(x=>[x.found.name.split('/').pop(),read({mapValue:{fields:x.found.fields}})]))},
  /* Adds items to their month. Only the new items are named in the mask, so nothing else in the month can change. */
  async add(list){const months={};for(const[id,e]of list)(months[e.d.slice(0,7)]??={})[id]=e;
   await call('commit',{writes:Object.entries(months).map(([m,items])=>({update:{name:`${dir}/m-${m}`,fields:{items:{mapValue:{fields:Object.fromEntries(Object.entries(items).map(([id,e])=>[id,{mapValue:{fields:Object.fromEntries(Object.entries(e).map(([k,v])=>[k,write(v)]))}}]))}}}},updateMask:{fieldPaths:Object.keys(items).map(id=>`items.\`${id}\``)}}))})}}}
