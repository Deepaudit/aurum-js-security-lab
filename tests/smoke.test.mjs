import { test } from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
const port=18765, base=`http://127.0.0.1:${port}`;
test('Aurum workspace: basic navigation and workflows', async()=>{
 const child=spawn(process.execPath,['server.mjs'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:String(port)},stdio:['ignore','pipe','pipe']});
 try{
  await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Server exited');}),new Promise((_,reject)=>setTimeout(()=>reject(Error('Startup timeout')),5000))]);
  const req=async(path,{method='GET',data,cookie,token}={})=>{const headers={};if(cookie)headers.cookie=cookie;if(token)headers.authorization='Bearer '+token;if(data!==undefined)headers['content-type']='application/json';return fetch(base+path,{method,headers,body:data===undefined?undefined:JSON.stringify(data)});};
  for(const path of ['/','/login','/dashboard','/account','/billing','/support','/docs','/integrations','/partners','/mobile','/reports','/operations','/app.js','/style.css','/portal.bundle.js','/portal.bundle.js.map','/health']) assert.equal((await req(path)).status,200,path);
  assert.equal((await req('/api/me')).status,401);
  const login=await req('/api/login',{method:'POST',data:{email:'analyst@aurum.test',password:'Aurum-Lab-2026!'}});assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];assert.equal((await login.json()).user.id,101);
  for(const path of ['/api/me','/api/account/preferences','/api/team/directory','/api/billing/invoices','/api/support/tickets','/api/docs/download','/api/reports/summary'])assert.equal((await req(path,{cookie})).status,200,path);
  for(const mode of ['partners','mobile','reports']){const r=await req(`/api/${mode}/token`,{method:'POST',cookie,data:{}});assert.equal(r.status,200);const {token}=await r.json();assert.equal((await req(`/api/${mode}/workspace`,{token})).status,200);assert.equal((await req(`/api/${mode}/workspace`,{token:'bad'})).status,401);}
  assert.equal((await req('/api/account/preferences',{method:'PATCH',cookie,data:{appearance:{density:'compact'}}})).status,200);
  assert.equal((await (await req('/api/account/preferences',{cookie})).json()).density,'compact');
  assert.equal((await req('/api/billing/checkout',{method:'POST',cookie,data:{product:'workspace',amount:290}})).status,201);
  assert.equal((await req('/api/support/tickets',{method:'POST',cookie,data:{subject:'Smoke test',body:'Synthetic ticket'}})).status,201);
  assert.equal((await req('/api/logout',{method:'POST',cookie,data:{}})).status,200);
  assert.equal((await req('/api/me',{cookie})).status,401);
 }finally{child.kill();await once(child,'exit');}
});
