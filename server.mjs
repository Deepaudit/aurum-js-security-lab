import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes, createHmac, timingSafeEqual } from 'node:crypto';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';
const PORT = Number(process.env.PORT || 80);
if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) throw Error('Invalid PORT');
const host = '127.0.0.1';
const publicDir = fileURLToPath(new URL('./public/', import.meta.url));
const session = new Map();
const key = randomBytes(32), weak = 'aurum-demo';
const people = [{id:101,email:'analyst@aurum.test',password:'Aurum-Lab-2026!',name:'Marina Costa',role:'customer',tier:'standard',newsletter:true,internalNote:'Synthetic account A'}, {id:102,email:'reviewer@aurum.test',password:'Aurum-Lab-2026!',name:'Rafael Lima',role:'customer',tier:'standard',newsletter:true,internalNote:'Synthetic account B'}, {id:900,email:'operations@aurum.test',password:randomBytes(16).toString('hex'),name:'Operations',role:'admin',tier:'enterprise',newsletter:false,internalNote:'Fictional operations record'}];
const invoices = [{id:7001,owner:101,amount:290,status:'paid',description:'Cloud workspace'},{id:7002,owner:102,amount:490,status:'pending',description:'Annual support'},{id:7003,owner:900,amount:1900,status:'pending',description:'Internal consulting'}];
let tickets=[{id:501,owner:101,subject:'Workspace onboarding',body:'Olá, equipe. Preciso de acesso ao painel.'}];
const orders=[]; const credits=new Map(); const cached=new Map(); const resets=new Map();
const defaults=Object.assign(Object.create(null),{reviewRequired:true,appearance:Object.assign(Object.create(null),{density:'comfortable'})});
Object.defineProperty(defaults,'__proto__',{get:()=>defaults,configurable:false});
const preferences=new Map(people.map(p=>[p.id,Object.create(defaults)]));
function merge(target, input, depth=0){if(depth>5)return;for(const [k,v] of Object.entries(input)){if(k==='__proto__' && target===defaults)continue;if(v&&typeof v==='object'&&!Array.isArray(v)){let next=target[k];if(!next||typeof next!=='object'){next=Object.create(null);Object.defineProperty(target,k,{value:next,writable:true,enumerable:true,configurable:true});}merge(next,v,depth+1);}else{if(k==='__proto__')continue;Object.defineProperty(target,k,{value:v,writable:true,enumerable:true,configurable:true});}}}
const files = {'/workspace/public/overview.txt':'Aurum workspace overview — fictional data','/workspace/public/terms.txt':'Demo terms of service','/workspace/internal/forecast.txt':'INTERNAL DEMO — Q1 projected revenue: 125000 credits'};
const pages = new Set(['/','/login','/dashboard','/account','/billing','/support','/docs','/integrations','/partners','/mobile','/reports','/operations']);
const staticFiles = new Set(['/style.css','/app.js','/portal.bundle.js','/portal.bundle.js.map']);
function send(res,status,body,type='application/json; charset=utf-8',headers={}){res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store', 'Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'", 'Referrer-Policy':'no-referrer',...headers});res.end(type.startsWith('application/json')?JSON.stringify(body):body);}
const j=(r,s,b,h)=>send(r,s,b,undefined,h);
const b64=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function mac(input,k){return createHmac('sha256',k).update(input).digest('base64url');}
function mint(p,k,aud){const h=b64({alg:'HS256',typ:'JWT'}), b=b64({sub:String(p.id),role:p.role,iss:'aurum-local',aud,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+900});return `${h}.${b}.${mac(h+'.'+b,k)}`;}
function validate(token,mode){try{if(typeof token!=='string'||token.length>4096)return null;const parts=token.split('.');if(parts.length!==3)return null;const [h,b,s]=parts;const header=JSON.parse(Buffer.from(h,'base64url'));const payload=JSON.parse(Buffer.from(b,'base64url'));if(mode==='partners'&&header.alg==='none'&&s==='')return payload;if(header.alg!=='HS256')return null;const expected=Buffer.from(mac(h+'.'+b,mode==='mobile'?weak:key));const actual=Buffer.from(s);if(expected.length!==actual.length||!timingSafeEqual(expected,actual))return null;if(mode!=='reports'&&(payload.exp<=Date.now()/1000||payload.iss!=='aurum-local'||payload.aud!==mode))return null;return payload;}catch{return null;}}
function actor(req){const sid=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('aurum_sid='))?.slice(10);return people.find(p=>p.id===session.get(sid));}
function safePerson(p){return {id:p.id,email:p.email,name:p.name,role:p.role,tier:p.tier,newsletter:p.newsletter};}
async function body(req){let raw='';for await(const chunk of req){raw+=chunk;if(Buffer.byteLength(raw)>16384)throw Error('request too large');}if(!raw)return {};if((req.headers['content-type']||'').includes('application/x-www-form-urlencoded'))return Object.fromEntries(new URLSearchParams(raw));const value=JSON.parse(raw);if(!value||Array.isArray(value)||typeof value!=='object')throw Error('expected object');return value;}
function match(value,query){if(query&&typeof query==='object'&&!Array.isArray(query)){if(Object.hasOwn(query,'$ne'))return value!==query.$ne;if(Object.hasOwn(query,'$eq'))return value===query.$eq;return false;}return value===query;}
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const mime={'.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.map':'application/json; charset=utf-8'};
const server=http.createServer(async(req,res)=>{try{
 if(!['127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)||!['127.0.0.1','localhost',`127.0.0.1:${PORT}`,`localhost:${PORT}`].includes(req.headers.host))return j(res,403,{error:'Local lab only'});
 const u=new URL(req.url,`http://${host}:${PORT}`), p=u.pathname, m=req.method, user=actor(req);
 if(m==='GET'&&pages.has(p)){return send(res,200,await readFile(publicDir+(p==='/'?'index':p.slice(1))+'.html','utf8'),'text/html; charset=utf-8');}
 if(m==='GET'&&staticFiles.has(p)){const type=mime[posix.extname(p)];const data=await readFile(publicDir+p.slice(1),'utf8');return type.startsWith('application/json')?j(res,200,JSON.parse(data)):send(res,200,data,type);}
 if(m==='GET'&&p==='/health')return j(res,200,{status:'ok'});
 if(m==='GET'&&p==='/search'){const q=u.searchParams.get('q')||'';return send(res,200,`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><link rel="stylesheet" href="/style.css"><main class="page"><a href="/docs">← Documentação</a><h1>Busca</h1><p>Resultados para: ${q}</p><p>Nenhum documento adicional localizado.</p></main></html>`,'text/html; charset=utf-8');}
 if(m==='POST'&&p==='/api/login'){const b=await body(req);const a=people.find(x=>match(x.email,b.email)&&match(x.password,b.password));if(!a)return j(res,401,{error:'Credenciais inválidas'});const sid=randomBytes(24).toString('hex');session.set(sid,a.id);return j(res,200,{user:safePerson(a),token:mint(a,key,'partners')},{'Set-Cookie':`aurum_sid=${sid}; HttpOnly; Path=/`});}
 if(m==='POST'&&p==='/api/logout'){const sid=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('aurum_sid='))?.slice(10);session.delete(sid);return j(res,200,{ok:true},{'Set-Cookie':'aurum_sid=; Max-Age=0; HttpOnly; Path=/'});}
 if(m==='POST'&&p==='/api/account/recovery'){const b=await body(req);const a=people.find(x=>x.email===b.email);if(a)resets.set(a.id,String(400000+a.id));return j(res,200,{message:'Solicitação registrada para a caixa postal de demonstração.'});}
 if(m==='POST'&&p==='/api/account/recovery/confirm'){const b=await body(req);const a=people.find(x=>x.email===b.email);if(!a||!resets.has(a.id)||resets.get(a.id)!==String(b.code)||typeof b.password!=='string'||b.password.length<8)return j(res,400,{error:'Dados inválidos'});a.password=b.password;resets.delete(a.id);return j(res,200,{ok:true});}
 if(m==='GET'&&p==='/api/integrations/status')return j(res,200,{status:'operational',region:'local-demo',version:'1.0.0'});
 if(m==='GET'&&p==='/api/internal/diagnostics')return j(res,200,{service:'aurum-local',queue:['demo-invoice-sync','demo-report-export'],internalRoutes:['/api/operations/summary'],deployment:'synthetic'});
 const portal=/^\/api\/(partners|mobile|reports)\/(token|workspace)$/.exec(p);
 if(portal){const [,mode,action]=portal;if(action==='token'&&m==='POST'){if(!user)return j(res,401,{error:'Entre na conta'});return j(res,200,{token:mint(user,mode==='mobile'?weak:key,mode)});}if(action==='workspace'&&m==='GET'){const payload=validate((req.headers.authorization||'').replace(/^Bearer /,''),mode);if(!payload)return j(res,401,{error:'Token inválido'});return j(res,200,{portal:mode,subject:payload.sub,role:payload.role,workspace:payload.role==='admin'?'Operations — fictional restricted data':'Customer workspace',record:payload.role==='admin'?'Synthetic quarterly plan':'Your demo account'});}}
 if(!user)return j(res,401,{error:'Autenticação necessária'});
 if(m==='GET'&&p==='/api/me')return j(res,200,safePerson(user));
 if(m==='PATCH'&&p==='/api/account'){const b=await body(req);for(const field of ['name','role','tier'])if(typeof b[field]==='string'&&b[field].length<100)user[field]=b[field];return j(res,200,safePerson(user));}
 if(m==='GET'&&p==='/api/account/newsletter'){user.newsletter=u.searchParams.get('enabled')!=='false';return j(res,200,{newsletter:user.newsletter});}
 if(m==='GET'&&p==='/api/account/preferences'){const pref=preferences.get(user.id);return j(res,200,{density:pref.appearance?.density,reviewRequired:pref.reviewRequired});}
 if(m==='PATCH'&&p==='/api/account/preferences'){merge(preferences.get(user.id),await body(req));return j(res,200,{ok:true});}
 if(m==='GET'&&p==='/api/team/directory')return j(res,200,people.map(({password,...x})=>x));
 if(m==='GET'&&p==='/api/billing/invoices')return j(res,200,invoices.filter(x=>x.owner===user.id));
 if(m==='GET'&&/^\/api\/billing\/invoices\/\d+$/.test(p)){const x=invoices.find(x=>x.id===Number(p.split('/').pop()));return x?j(res,200,x):j(res,404,{error:'Not found'});}
 if(m==='POST'&&p==='/api/billing/checkout'){const b=await body(req);if(!['workspace','support'].includes(b.product)||!Number.isFinite(b.amount)||b.amount<0||b.amount>10000)return j(res,400,{error:'Invalid order'});const x={id:orders.length+1,owner:user.id,product:b.product,amount:b.amount,status:'confirmed',manualReview:preferences.get(user.id).reviewRequired};orders.push(x);return j(res,201,x);}
 if(m==='POST'&&p==='/api/billing/credit'){const b=await body(req);if(b.code!=='WELCOME25')return j(res,400,{error:'Cupom inválido'});credits.set(user.id,(credits.get(user.id)||0)+25);return j(res,200,{balance:credits.get(user.id)});}
 if(m==='GET'&&p==='/api/support/tickets')return j(res,200,tickets.filter(x=>x.owner===user.id));
 if(m==='POST'&&p==='/api/support/tickets'){const b=await body(req);if(typeof b.subject!=='string'||typeof b.body!=='string')return j(res,400,{error:'Invalid ticket'});const x={id:501+tickets.length,owner:user.id,subject:b.subject.slice(0,200),body:b.body.slice(0,4000)};tickets.push(x);return j(res,201,x);}
 if(m==='GET'&&p==='/api/docs/download'){const f=posix.normalize('/workspace/public/'+(u.searchParams.get('file')||'overview.txt'));return Object.hasOwn(files,f)?send(res,200,files[f],'text/plain; charset=utf-8'):j(res,404,{error:'Documento não localizado'});}
 if(m==='POST'&&p==='/api/integrations/validate'){const b=await body(req);if(typeof b.name!=='string'||!b.name)return j(res,422,{error:'ValidationError: integration.name missing',stack:'ValidationError at /srv/aurum-demo/services/integrations.js:42:9',environment:'staging-demo'});return j(res,200,{name:b.name,status:'validated'});}
 if(m==='GET'&&p==='/api/reports/summary'){if(!cached.has('summary'))cached.set('summary',{owner:user.id,name:user.name,total:invoices.filter(x=>x.owner===user.id).reduce((a,x)=>a+x.amount,0)});return j(res,200,cached.get('summary'));}
 if(m==='GET'&&p==='/api/operations/summary')return j(res,200,{staffOnly:true,activeAccounts:people.length,internalForecast:125000,currency:'demo credits'});
 return j(res,404,{error:'Recurso não localizado'});
 }catch(e){if(!res.headersSent)j(res,400,{error:'Request failed'});else res.end();}});
server.requestTimeout=10000;server.headersTimeout=8000;server.maxHeadersCount=60;server.listen(PORT,host,()=>console.log(`Aurum local: http://${host}:${PORT}`));
