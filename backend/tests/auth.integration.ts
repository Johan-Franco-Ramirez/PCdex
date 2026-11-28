import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { emailProof } from './email-proof.js';
import { startAuthTest } from './integration-auth-helpers.js';

test('registro, sesión, credenciales y cierre con MySQL', {skip:process.env.PCDEX_AUTH_INTEGRATION !== '1'}, async()=>{
 const context=await startAuthTest();
 const {prisma,session,call,renewed}=context;
 const email=`pcdex-test-${randomUUID()}@example.test`;
 const password='PruebaSegura123';
 try {
  const guest=await session();
  const post=(path:string,body:object)=>call(guest,'/api/auth'+path,'POST',body);
  assert.equal((await post('/verificacion/correo',{email})).status,503);
  assert.equal(await prisma.emailVerification.count({where:{email}}),0);
  assert.equal((await post('/registro',{username:'prueba_pc',email,password})).status,400);
  assert.equal((await post('/registro',{username:'prueba_pc',email,password,codigo:'A'.repeat(24)})).status,400);
  const expired=await emailProof(prisma,email,Date.now()-1000);
  assert.equal((await post('/registro',{username:'prueba_pc',email,password,codigo:expired})).status,400);
  assert.equal(await prisma.user.findUnique({where:{email}}),null);
  const codigo=await emailProof(prisma,email);
  assert.equal((await post('/registro',{username:'prueba_pc',email:`otro-${email}`,password,codigo})).status,400);
  const created=await post('/registro',{username:'prueba_pc',email,password,codigo});
  assert.equal(created.status,201);
  const cookie=created.headers.get('set-cookie'); assert.ok(cookie); assert.match(cookie,/HttpOnly/i); assert.match(cookie,/SameSite=Lax/i);
  const active=await renewed(created);
  const saved=await prisma.user.findUnique({where:{email}}); assert.ok(saved?.passwordHash);
  assert.notEqual(saved.passwordHash,password); assert.match(saved.passwordHash,/^[a-f0-9]{32}:[a-f0-9]{128}$/);
  assert.equal((await call(active,'/api/auth/sesion')).status,200);
  assert.equal((await call(active,'/api/auth/registro','POST',{username:'prueba_pc',email,password,codigo})).status,409);
  const visitor=await session();
  assert.equal((await call(visitor,'/api/auth/login','POST',{email,password:'Incorrecta123'})).status,401);
  assert.equal((await call(visitor,'/api/auth/login','POST',{email,password},'http://sitio-no-autorizado.test')).status,403);
  assert.equal((await call(active,'/api/auth/logout','POST',{})).status,200);
  assert.equal((await call(active,'/api/auth/sesion')).status,401);
  const loggedIn=await call(visitor,'/api/auth/login','POST',{email,password}); assert.equal(loggedIn.status,200);
  const again=await renewed(loggedIn);
  assert.equal((await call(again,'/api/auth/sesion')).status,200);
 } finally {
  await context.close();
 }
});
