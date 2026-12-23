/* A small stateless MCP server: one JSON answer for each request, no sessions and no streams.
   Written by hand because the free Cloudflare plan allows only 10 ms of processing for each request. */
const VERSIONS=['2025-11-25','2025-06-18','2025-03-26'];
const json=(o,status=200)=>new Response(JSON.stringify(o),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
const fail=(id,code,message,status=200)=>json({jsonrpc:'2.0',id:id??null,error:{code,message}},status);

/* Checks a value against the part of JSON Schema the tools use, and fills in defaults. */
export function check(s,v,at='input'){
 const bad=t=>{throw Error(`${at} ${t}`)};
 if(s.type==='object'){if(!v||typeof v!=='object'||Array.isArray(v))bad('must be an object.');const o={};
  for(const k in v)if(!Object.hasOwn(s.properties,k))bad(`has no field called ${k.slice(0,40)}.`);
  for(const k in s.properties){const p=s.properties[k];if(v[k]===undefined||v[k]===null){if(s.required?.includes(k))bad(`needs ${k}.`);if(p.default!==undefined)o[k]=p.default}else o[k]=check(p,v[k],k)}return o}
 if(s.type==='array'){if(!Array.isArray(v))bad('must be a list.');if(v.length<(s.minItems||0)||v.length>s.maxItems)bad(`must have ${s.minItems} to ${s.maxItems} entries.`);return v.map((x,i)=>check(s.items,x,`${at} ${i+1}`))}
 if(s.type==='boolean'){if(typeof v!=='boolean')bad('must be true or false.');return v}
 if(s.type==='string'){if(typeof v!=='string')bad('must be text.');if(s.enum&&!s.enum.includes(v))bad(`must be one of: ${s.enum.join(', ')}.`);if(s.maxLength&&v.length>s.maxLength)bad(`must be at most ${s.maxLength} characters.`);if(s.pattern&&!RegExp(s.pattern).test(v))bad('is not in the right form.');return v}
 if(typeof v!=='number'||!Number.isFinite(v)||s.type==='integer'&&!Number.isInteger(v))bad('must be a number.');if(v<s.minimum||v<=s.exclusiveMinimum||v>s.maximum)bad('is out of range.');return v}

export async function serve(req,{info,instructions,tools,context}){
 if(req.method!=='POST')return new Response(null,{status:405,headers:{allow:'POST'}});
 if(!/^application\/json\b/i.test(req.headers.get('content-type')||''))return fail(null,-32600,'Send JSON.',415);
 const text=await req.text();if(text.length>262144)return fail(null,-32600,'Too large.',413);
 let m;try{m=JSON.parse(text)}catch{return fail(null,-32700,'Not valid JSON.',400)}
 if(!m||Array.isArray(m)||m.jsonrpc!=='2.0'||typeof m.method!=='string')return m?.jsonrpc==='2.0'&&('result'in m||'error'in m)?new Response(null,{status:202}):fail(null,-32600,'Not a valid request.',400);
 if(m.id===undefined)return new Response(null,{status:202});
 const v=req.headers.get('mcp-protocol-version');
 if(v&&m.method!=='initialize'&&!VERSIONS.includes(v))return json({jsonrpc:'2.0',id:m.id,error:{code:-32022,message:'Unsupported protocol version',data:{supported:VERSIONS,requested:v}}},400);
 const ok=result=>json({jsonrpc:'2.0',id:m.id,result}),p=m.params||{};
 if(m.method==='initialize')return ok({protocolVersion:VERSIONS.includes(p.protocolVersion)?p.protocolVersion:VERSIONS[0],capabilities:{tools:{}},serverInfo:info,instructions});
 if(m.method==='ping')return ok({});
 if(m.method==='tools/list')return ok({tools:tools.map(({run,...t})=>t)});
 if(m.method==='tools/call'){const t=tools.find(t=>t.name===p.name);if(!t)return fail(m.id,-32602,'There is no such tool.');
  const say=(text,isError)=>ok({content:[{type:'text',text}],...(isError&&{isError})});
  try{const r=await t.run(check(t.inputSchema,p.arguments||{}),context());return typeof r==='string'?say(r,true):say(JSON.stringify(r))}catch(e){return say(e?.message||'Something went wrong. Try again.',true)}}
 return fail(m.id,-32601,'Method not found')}
