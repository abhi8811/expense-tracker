const esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const shell=b=>`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Connect Claude to your expenses</title><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><style>
:root{color-scheme:light dark;--bg:light-dark(#f1f2f5,#0c0d10);--card:light-dark(#fff,#191b20);--ink:light-dark(#14161c,#f4f5f7);--mut:light-dark(#5f6470,#9fa5b2);--edge:light-dark(#8a909d,#686e7b);--key:light-dark(#2456e6,#3565f0);--keyt:light-dark(#2456e6,#8fabff);--bad:light-dark(#c62f30,#ff8080)}
*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;padding:24px 16px;background:var(--bg);color:var(--ink);font:16px/1.4 -apple-system,system-ui,sans-serif}
main{width:100%;max-width:440px;display:grid;gap:16px}h1{margin:0;font-size:28px;line-height:1.15;letter-spacing:-.02em;text-wrap:balance}p{margin:0}.mut{color:var(--mut)}
form,.card{background:var(--card);border-radius:22px;padding:18px 16px;display:grid;gap:12px}ul{margin:0;padding-left:20px;display:grid;gap:6px}label{font-size:14px;color:var(--mut)}
input{display:block;width:100%;height:48px;margin-top:4px;border:1px solid var(--edge);border-radius:14px;padding:0 14px;background:var(--card);color:var(--ink);font:inherit}
button{min-height:52px;border:0;border-radius:18px;font:inherit;font-weight:700;cursor:pointer}.go{background:var(--key);color:#fff}.no{background:none;color:var(--keyt);min-height:44px}:focus-visible{outline:3px solid var(--keyt);outline-offset:2px}.bad{color:var(--bad);font-weight:600}</style></head><body><main>${b}</main></body></html>`;
export const message=t=>shell(`<div class="card"><p>${esc(t)}</p></div>`);
export const page=({host,handle,say,email})=>shell(`<h1>Connect Claude to your expenses</h1>
<div class="card"><p>Claude will be able to:</p><ul><li>Read your expenses, investments and budgets</li><li>Add new ones</li></ul><p class="mut">It can’t change or delete anything, or see your fixed expenses. Access goes to <b>${esc(host)}</b>.</p></div>
<form method="post"><p class="mut">Sign in with the email and password of your expense app. Claude does not see them.</p>${say?`<p class="bad" role="alert">${esc(say)}</p>`:''}
<input type="hidden" name="handle" value="${esc(handle)}"><label>Email<input name="email" type="email" autocomplete="username" autocapitalize="off" value="${esc(email)}" required></label><label>Password<input name="password" type="password" autocomplete="current-password" required></label>
<button class="go" name="decision" value="allow">Sign in and allow</button><button class="no" name="decision" value="deny" formnovalidate>Cancel</button></form>`);
