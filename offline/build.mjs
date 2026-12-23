/* Builds docs/ (the installable offline app) from ../index.html. Run: npm install && npm run build */
import{readFileSync as rd,writeFileSync as wr,mkdirSync,copyFileSync,readdirSync}from'node:fs';
import{createHash}from'node:crypto';import{fileURLToPath}from'node:url';import{createRequire}from'node:module';
import{build}from'esbuild';
const at=p=>fileURLToPath(new URL(p,import.meta.url)),TEST=!!process.env.TEST,out=process.env.OUT||at('../docs'),cfg=process.env.CONFIG||at('firebase-config.json');
mkdirSync(out,{recursive:true});
let h=rd(at('../index.html'),'utf8');
/* Every change must match exactly once, so a change to the page that breaks this build is noticed. */
const swap=(a,b)=>{const n=h.split(a).length-1;if(n!==1)throw Error(`${n} matches for: ${a.slice(0,80)}`);h=h.replace(a,()=>b)};
const cut=(a,b,x)=>{const i=h.indexOf(a),j=h.indexOf(b,i);if(i<0||j<0)throw Error('no match for: '+a.slice(0,80));h=h.slice(0,i)+x+h.slice(j)};

const api=TEST?' http://127.0.0.1:*':'';
cut('<meta name="claude:search"','<meta name="viewport"',`<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://www.google.com/images/cleardot.gif; connect-src 'self' https://*.googleapis.com${api}; base-uri 'none'; form-action 'self'; object-src 'none'">\n<meta name="robots" content="noindex">\n<meta name="referrer" content="strict-origin-when-cross-origin">\n`);
cut('<link rel="stylesheet" href="https://fonts','<style>',`<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-180.png"><link rel="icon" href="icon-192.png">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Expenses"><meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="theme-color" content="#f1f2f5" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0c0d10" media="(prefers-color-scheme: dark)">
<script src="config.js"></script><script src="cloud.js"></script>
`);
swap('<style>',`<style>
@font-face{font-family:Figtree;src:url(figtree.woff2) format("woff2");font-weight:300 900;font-display:swap}
.out body>*:not(#login){display:none!important}
#login{min-height:100dvh;display:grid;align-items:center;padding:calc(env(safe-area-inset-top,0px) + 24px) 16px calc(env(safe-area-inset-bottom,0px) + 24px)}#login>div{width:100%;max-width:440px;margin:auto;display:grid;gap:18px}#login h1{padding-inline:4px}#lerr:empty{display:none}
#sync{position:sticky;top:0;z-index:3;background:var(--soft);padding:calc(env(safe-area-inset-top,0px) + 8px) 20px 8px;font-size:14px;font-weight:600;text-align:center}
`);
swap('<html lang="en">','<html lang="en" class="out">');
swap('<section id="home">','<section id="login" hidden></section><p id="sync" role="status" hidden></p>\n<section id="home">');
swap('<dialog id="dlg"></dialog>','<dialog id="dlg"></dialog><dialog id="outDlg"></dialog>');

/* Repeating payments are added only once this device has the newest records, so one removed elsewhere does not come back. */
swap("let col=null,uid='',","let col=null,stale=false,uid='',");
swap("function repeats(){if(!loaded||","function repeats(){if(!loaded||stale||");
swap("col.onSnapshot(q=>{server={}","col.onSnapshot(q=>{stale=q.metadata.stale;server={}");

swap("dead='Your records can’t be opened here. Open this page in the Claude app while signed in.'","dead='Your records can’t be opened here. Close and reopen the app.'");
swap("dead='The connection to your records was lost. Close and reopen the page.'","dead='Your records could not be opened. Close and reopen the app.'");
swap("Your last change could not be saved to your account. Close and reopen the page.","Your last change could not be saved to your account. Close and reopen the app.");
swap("Your records are kept in your Claude account, where only you can see them. A saved copy is a separate file on your iPhone.","Your records are kept on this device and in your own Firebase account. A saved copy is a separate file on your iPhone.");
swap("Files can’t be saved here. Open this page in the Claude app or a browser.","Files can’t be saved here.");
swap("The password can’t be checked in this app. Open this page at claude.ai in a browser.","The password can’t be checked in this browser.");
swap("A password can’t be set in this app. Open this page at claude.ai in a browser.","A password can’t be set in this browser.");
swap("</select></div></div><p class=\"sm mut\" style=\"margin:14px 4px 0","</select></div>${li('Signed in',window.cloud.email(),'<button class=\"line\" type=\"button\" data-act=\"out\">Sign out</button>')}</div><p class=\"sm mut\" style=\"margin:14px 4px 0");

/* Gmail is read through Claude, so only pasting an SMS is offered here. */
swap("Gmail alerts or a pasted SMS","Paste a bank SMS");
swap("li('Bank emails and SMS','Find payments and approve them'","li('Bank SMS','Paste one to add the payment'");
cut('<div class="card pd"><h2>Find in Gmail</h2>','<div class="card pd"><h2>Paste a bank SMS</h2>','');
cut('const GERR=','function addBank()','');
swap("else if(d.act==='bfind')find();","");swap("Looking in Gmail…","Reading…");
h=h.replaceAll('window.claude','window.cloud');
const left=h.match(/.{30}(?:claude|gmail).{30}/i);if(left)throw Error('still mentions: '+left[0]);

const conf=JSON.parse(rd(cfg,'utf8'));
wr(out+'/index.html',h);wr(out+'/config.js',`/* Identifies the Firebase project. This is not a secret: the database rules decide who can read. */\nwindow.EXPENSE_FIREBASE=${JSON.stringify(conf)};\n`);
wr(out+'/manifest.webmanifest',JSON.stringify({name:'Expense tracker',short_name:'Expenses',id:'./',start_url:'./',scope:'./',display:'standalone',background_color:'#f1f2f5',theme_color:'#f1f2f5',icons:[{src:'icon-192.png',sizes:'192x192',type:'image/png'},{src:'icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'},{src:'icon-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]},null,1));
copyFileSync(createRequire(import.meta.url).resolve('@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2'),out+'/figtree.woff2');
for(const n of[180,192,512])copyFileSync(at(`icons/icon-${n}.png`),`${out}/icon-${n}.png`);
await build({entryPoints:[at('cloud.js')],bundle:true,minify:true,format:'iife',target:'safari16',outfile:out+'/cloud.js',define:{TEST:String(TEST)},legalComments:'none'});
const files={};for(const f of readdirSync(out).filter(f=>f!=='sw.js'&&!f.startsWith('.')).sort())files[f]=createHash('sha256').update(rd(out+'/'+f)).digest('hex');
wr(out+'/sw.js',rd(at('sw.js'),'utf8').replace('__FILES__',JSON.stringify(files)).replace('__VERSION__',createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0,12)));
wr(out+'/.nojekyll','');
console.log('built',Object.keys(files).join(', '));
