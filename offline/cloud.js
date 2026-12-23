/* Gives the page the same small storage interface it has as a Claude artifact, backed by the owner's own Firebase project.
   Firestore keeps a full copy of the records on the device, so everything works with no internet and syncs later. */
import{initializeApp}from'firebase/app';
import{initializeAuth,indexedDBLocalPersistence,browserLocalPersistence,onAuthStateChanged,signInWithEmailAndPassword,sendPasswordResetEmail,signOut,connectAuthEmulator}from'firebase/auth';
import{initializeFirestore,persistentLocalCache,persistentMultipleTabManager,CACHE_SIZE_UNLIMITED,collection,doc,onSnapshot,setDoc,getDocFromCache,deleteField,FieldPath,terminate,clearIndexedDbPersistence,connectFirestoreEmulator}from'firebase/firestore';

const cfg=window.EXPENSE_FIREBASE||{},ready=!!(cfg.apiKey&&cfg.projectId),root=document.documentElement,$=i=>document.getElementById(i);
const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1,installed=navigator.standalone===true||matchMedia('(display-mode: standalone)').matches;
let auth,fs,me=null,started=false,signedIn;const whenIn=new Promise(r=>signedIn=r);
const store={get:k=>{try{return localStorage.getItem(k)}catch{return null}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}},del:k=>{try{localStorage.removeItem(k)}catch{}}};
const outbox=()=>'expense-outbox-v1:'+me.uid,refused=()=>'expense-refused-v1:'+me.uid,synced=()=>'expense-synced-v1:'+me.uid;

if(ready){
 const app=initializeApp(cfg);
 auth=initializeAuth(app,{persistence:[indexedDBLocalPersistence,browserLocalPersistence]});
 fs=initializeFirestore(app,{ignoreUndefinedProperties:true,localCache:persistentLocalCache({cacheSizeBytes:CACHE_SIZE_UNLIMITED,tabManager:persistentMultipleTabManager()})});
 if(TEST){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(fs,'127.0.0.1',8080)}
}

/* ---------- storage ---------- */
const same=(a,b)=>{const c=v=>v&&typeof v==='object'?Array.isArray(v)?v.map(c):Object.fromEntries(Object.keys(v).sort().map(k=>[k,c(v[k])])):v;return JSON.stringify(c(a))===JSON.stringify(c(b))};
let settings,offline=true,pending=0,since=Date.now(),firstLoad;const loaded=new Promise(r=>firstLoad=r);
/* Resolves once the change is stored on this device. The server is told in the background, now or when it is next reachable. */
async function write(ref,data,opt,back){
 let bad=null;setDoc(ref,data,opt).catch(e=>{bad=e;keepRefused(back)});
 await getDocFromCache(ref).catch(()=>{});
 if(bad)throw{code:'not_granted'}}
/* A change the server turned down is put back in the page's outbox the next time it opens, so it is never lost silently. */
function keepRefused(b){const o=JSON.parse(store.get(refused())||'{"m":{},"s":null}');for(const m in b.m)o.m[m]={...o.m[m],...b.m[m]};o.s=b.s||o.s;store.set(refused(),JSON.stringify(o));tell()}
function bringBack(){const r=store.get(refused());if(!r)return;const a=JSON.parse(r),o=JSON.parse(store.get(outbox())||'{"m":{},"s":null}');for(const m in a.m)o.m[m]={...a.m[m],...o.m[m]};o.s??=a.s;store.set(outbox(),JSON.stringify(o));store.del(refused())}
const db={collection:path=>{const col=collection(fs,path);return{
 doc:id=>{const ref=doc(col,id);return{
  update:({items})=>write(ref,{items},{mergeFields:Object.keys(items).map(k=>new FieldPath('items',k))},{m:{[id.slice(2)]:items}}),
  /* Only the settings that changed are sent, so two devices can change different ones while offline. */
  set:async v=>{await loaded;const old=settings||{},ch={};for(const k in v)if(v[k]!==undefined&&!same(v[k],old[k]))ch[k]=v[k];for(const k in old)if(v[k]===undefined)ch[k]=deleteField();
   if(Object.keys(ch).length)await write(ref,ch,{mergeFields:Object.keys(ch)},{s:v})}}},
 onSnapshot:(next,fail)=>{let was='';onSnapshot(col,{includeMetadataChanges:true},q=>{
  const cached=q.metadata.fromCache,flag=store.get(synced());
  if(!cached)store.set(synced(),String(q.size));
  /* This device's copy counts as complete only if it has matched the server before. */
  const usable=!cached||flag!==null&&(q.size>0||flag==='0');
  settings=q.docs.find(d=>d.id==='settings')?.data();if(usable)firstLoad();
  if(cached!==offline){offline=cached;since=Date.now()}pending=q.docs.filter(d=>d.metadata.hasPendingWrites).length;tell();
  const now=cached+'/'+usable;if(q.docChanges().length||now!==was){was=now;next({docs:q.docs,metadata:{fromCache:!usable,stale:cached}})}},fail)}}}};

/* ---------- saving a file ---------- */
const downloads={async save({filename,data}){const f=new File([data],filename,{type:filename.endsWith('.csv')?'text/csv':'application/json'});
 if(ios&&navigator.canShare?.({files:[f]})){try{return await navigator.share({files:[f]})}catch(e){throw{code:e?.name==='AbortError'?'declined':'unavailable'}}}
 const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}};

window.cloud={email:()=>me?.email||'',use:async n=>{if(n==='downloads')return downloads;if(n==='db'||n==='user'){await whenIn;return n==='db'?db:{id:async()=>me.uid}}return null}};

/* ---------- the quiet line at the top ---------- */
function tell(){const b=$('sync');if(!b)return;const off=!navigator.onLine||offline&&Date.now()-since>8000,t=!me||!started?'':store.get(refused())?'Your last change was not accepted by your account. Close and reopen the app to try again.':off?pending?'No internet. Your changes are saved on this device and will sync later.':'No internet. You can still add and look at expenses.':pending&&Date.now()-lastTell>4000?'Syncing your changes…':'';
 if(!pending||off)lastTell=Date.now();b.textContent=t;b.hidden=!t}
let lastTell=Date.now();setInterval(tell,2000);addEventListener('online',tell);addEventListener('offline',tell);

/* ---------- signing in ---------- */
const SAY={'auth/invalid-credential':'That email or password is not right. Try again.','auth/wrong-password':'That email or password is not right. Try again.','auth/user-not-found':'That email or password is not right. Try again.','auth/invalid-email':'That does not look like an email address.','auth/network-request-failed':'There is no internet. Signing in needs it once, then the app works without it.','auth/too-many-requests':'Too many tries. Wait a few minutes, then try again.'};
function login(){
 $('login').innerHTML=!ready?'<div><h1>Expense tracker</h1><p class="lead">This app is not connected to its database yet.</p></div>'
 :`<div><h1>Expense tracker</h1>${ios&&!installed?'<div class="card pd"><h2>Add it to your Home Screen first</h2><p>Tap Share at the bottom of Safari, then <b>Add to Home Screen</b>. Open the new icon and sign in there.</p><p class="mut">Signing in here in Safari does not carry over to the icon.</p></div>':''}
 <form class="card pd" novalidate><h2>Sign in</h2><p class="mut">You do this once on each device. It needs the internet.</p><label>Email<input id="lm" type="email" autocomplete="username" autocapitalize="off" spellcheck="false"></label><label>Password<input id="lp" type="password" autocomplete="current-password"></label><p id="lerr" class="k" role="alert"></p><button class="primary">Sign in</button><button class="text" type="button" id="lf">Forgot your password?</button></form></div>`;
 $('login').hidden=false;const f=$('login').querySelector('form');if(!f)return;const say=(t,good)=>{$('lerr').textContent=t;$('lerr').style.color=good?'inherit':'var(--bad)'};
 f.onsubmit=async e=>{e.preventDefault();e.stopPropagation();const m=$('lm').value.trim(),p=$('lp').value;if(!m||!p)return say('Enter your email and password.');const b=f.querySelector('.primary');b.disabled=true;b.textContent='Signing in…';say('');
  try{await signInWithEmailAndPassword(auth,m,p)}catch(x){say(SAY[x.code]||'Could not sign in. Check your internet connection and try again.');b.disabled=false;b.textContent='Sign in'}};
 $('lf').onclick=async()=>{const m=$('lm').value.trim();if(!m)return say('Type your email above first.');try{await sendPasswordResetEmail(auth,m);say('Check your email for a link to choose a new password.',1)}catch(x){say(SAY[x.code]||'The email could not be sent. Try again later.')}}}
function setUser(u){
 if(u&&started){if(u.uid!==me.uid||!$('login').hidden)location.reload();return}
 if(!u){root.classList.add('out');login();return}
 me=u;started=true;bringBack();$('login').hidden=true;root.classList.remove('out');signedIn();navigator.storage?.persist?.().catch(()=>{})}
document.addEventListener('DOMContentLoaded',()=>{if(ready)onAuthStateChanged(auth,setUser);else login()});

document.addEventListener('click',e=>{if(!e.target.closest('[data-act=out]'))return;const d=$('outDlg'),wait=pending||store.get(outbox())||store.get(refused());
 d.innerHTML=`<form method="dialog"><h2 tabindex="-1" autofocus>${wait?'Not synced yet':'Sign out?'}</h2><p class="mut">${wait?'Some changes on this device have not reached your account. Connect to the internet, wait a moment, then sign out.':'This takes the records off this device. They stay in your account and come back when you sign in.'}</p>${wait?'<button class="primary">OK</button>':'<button class="primary" type="button" id="outGo">Sign out</button><button class="text">Cancel</button>'}</form>`;d.showModal();
 if(!wait)$('outGo').onclick=async()=>{const k=[outbox(),refused(),synced()];$('outGo').disabled=true;await signOut(auth);await terminate(fs);await clearIndexedDbPersistence(fs).catch(()=>{});k.forEach(store.del);location.reload()}});

/* ---------- opening with no internet ---------- */
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).then(r=>document.addEventListener('visibilitychange',()=>{if(!document.hidden)r.update().catch(()=>{})})).catch(()=>{});
