import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { emailProof } from './email-proof.js';
import { startAuthTest } from './integration-auth-helpers.js';

test('perfil y favoritos pertenecen a cada usuario y persisten', {skip:process.env.PCDEX_PROFILE_INTEGRATION!=='1'}, async()=>{
 const context=await startAuthTest();const {prisma,session,call,renewed}=context;
 const unique=randomUUID(); const emails=[`perfil-a-${unique}@example.test`,`perfil-b-${unique}@example.test`]; const componentId=`test-${unique}`;
 try {
  const {createComponent}=await import('../src/modules/catalog/catalog.repository.js');
  const {seedData}=await import('../src/seed-data.js');const {labels}=await import('../src/domain.js');
  await prisma.category.upsert({where:{id:'cpu'},create:{id:'cpu',name:labels.cpu},update:{}});
  const cpu=seedData().components.find(item=>item.category==='cpu');assert.ok(cpu);
  await createComponent({...cpu,id:componentId});
  async function register(email:string){const guest=await session();const codigo=await emailProof(prisma,email);const response=await call(guest,'/api/auth/registro','POST',{username:'perfil_test',email,password:'Prueba1234567',codigo});assert.equal(response.status,201);return renewed(response)}
  const guest=await session();assert.equal((await call(guest,'/api/auth/favoritos')).status,401);
  const a=await register(emails[0]!);const b=await register(emails[1]!);
  assert.equal((await call(a,'/api/auth/perfil','PATCH',{username:'Nuevo Nombre'})).status,200);
  const profile=await (await call(a,'/api/auth/sesion')).json() as {user:{username:string}};assert.equal(profile.user.username,'Nuevo Nombre');
  assert.equal((await call(a,'/api/auth/perfil','PATCH',{username:'X'})).status,400);
  assert.equal((await call(a,'/api/auth/perfil','PATCH',{username:'Rechazado'},'http://sitio-no-autorizado.test')).status,403);
  const path=`/api/auth/favoritos/${encodeURIComponent(componentId)}`;
  assert.equal((await call(a,path,'PUT')).status,200);assert.equal((await call(a,path,'PUT')).status,200);
  const fa=await (await call(a,'/api/auth/favoritos')).json() as {data:{id:string}[]};assert.deepEqual(fa.data.map(i=>i.id),[componentId]);
  const fb=await (await call(b,'/api/auth/favoritos')).json() as {data:unknown[]};assert.deepEqual(fb.data,[]);
  assert.equal((await call(b,path,'DELETE')).status,200);assert.equal(await prisma.favorite.count({where:{componentId}}),1);
  assert.equal((await call(a,'/api/auth/favoritos/inexistente','PUT')).status,404);
  assert.equal((await call(a,path,'DELETE')).status,200);assert.equal(await prisma.favorite.count({where:{componentId}}),0);
 } finally {
  await context.close();
 }
});
