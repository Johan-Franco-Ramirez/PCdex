import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import { emailProof } from './email-proof.js';
import { startAuthTest } from './integration-auth-helpers.js';

test('cambios de correo y contraseña requieren contraseña y mantienen la cuenta', {skip:process.env.PCDEX_CREDENTIALS_INTEGRATION!=='1'}, async()=>{
 process.env.GOOGLE_CLIENT_ID='cliente-simulado';process.env.GOOGLE_CLIENT_SECRET='secreto-simulado';
 process.env.GOOGLE_REDIRECT_URI='http://localhost:8081/api/auth/google/callback';
 const context=await startAuthTest();const {prisma,base,session,call,renewed}=context;
 const suffix=randomUUID();const original=`cuenta-${suffix}@example.test`, replacement=`nueva-${suffix}@example.test`, taken=`usada-${suffix}@example.test`,googleEmail=`google-${suffix}@example.test`;const componentId=`test-${suffix}`;
 const originalToken=OAuth2Client.prototype.getToken,originalVerify=OAuth2Client.prototype.verifyIdToken;
 let nonce='';const googleSubject=`test-${suffix}`;
 OAuth2Client.prototype.getToken=(async()=>({tokens:{id_token:'simulado'}})) as unknown as typeof originalToken;
 OAuth2Client.prototype.verifyIdToken=(async()=>({getPayload:()=>({sub:googleSubject,email:googleEmail,email_verified:true,nonce})})) as unknown as typeof originalVerify;
 try{
  const {createComponent}=await import('../src/modules/catalog/catalog.repository.js');
  const {seedData}=await import('../src/seed-data.js');const {labels}=await import('../src/domain.js');
  await prisma.category.upsert({where:{id:'cpu'},create:{id:'cpu',name:labels.cpu},update:{}});
  const cpu=seedData().components.find(item=>item.category==='cpu');assert.ok(cpu);await createComponent({...cpu,id:componentId});
  const guest=await session();
  const registroCodigo=await emailProof(prisma,original);
  const first=await call(guest,'/api/auth/registro','POST',{username:'cuenta_test',email:original,password:'Original12345',codigo:registroCodigo});assert.equal(first.status,201);const active=await renewed(first);
  const user=await prisma.user.findUniqueOrThrow({where:{email:original}});await prisma.user.create({data:{email:taken,username:'Otro',passwordHash:user.passwordHash}});
  const otherGuest=await session();const otherLogin=await call(otherGuest,'/api/auth/login','POST',{email:original,password:'Original12345'});assert.equal(otherLogin.status,200);const other=await renewed(otherLogin);
  assert.equal((await call(active,'/api/auth/favoritos/'+componentId,'PUT')).status,200);
  // Un enlace emitido para el correo anterior no debe sobrevivir al cambio de correo.
  const oldEmailToken=randomBytes(32).toString('base64url');
  const oldEmailHash=createHash('sha256').update(oldEmailToken).digest('hex');
  await prisma.passwordReset.create({data:{userId:user.id,tokenHash:oldEmailHash,expiresAt:new Date(Date.now()+60000)}});
  const codigo=await emailProof(prisma,replacement);const takenCodigo=await emailProof(prisma,taken);
  assert.equal((await call(active,'/api/auth/perfil/correo','PATCH',{email:replacement,currentPassword:'incorrecta12345',codigo})).status,401);
  assert.equal((await call(active,'/api/auth/perfil/correo','PATCH',{email:taken,currentPassword:'Original12345',codigo:takenCodigo})).status,409);
  assert.equal((await call(active,'/api/auth/perfil/correo','PATCH',{email:replacement,currentPassword:'Original12345',codigo},'http://sitio-no-autorizado.test')).status,403);
  const changed=await call(active,'/api/auth/perfil/correo','PATCH',{email:replacement.toUpperCase(),currentPassword:'Original12345',codigo});assert.equal(changed.status,200);const changedSession=await renewed(changed);
  assert.equal((await prisma.user.findUnique({where:{id:user.id}}))?.email,replacement);
  const resetVisitor=await session();
  assert.equal((await call(resetVisitor,'/api/auth/password-reset/confirm','POST',{token:oldEmailToken,newPassword:'CambioSeguro12345'})).status,400);
  const favorites=await (await call(changedSession,'/api/auth/favoritos')).json() as {data:{id:string}[]};assert.equal(favorites.data[0]?.id,componentId);
  assert.equal((await call(changedSession,'/api/auth/perfil/contrasena','PATCH',{currentPassword:'incorrecta12345',newPassword:'Nueva123456789'})).status,401);
  assert.equal((await call(changedSession,'/api/auth/perfil/contrasena','PATCH',{currentPassword:'Original12345',newPassword:'            '})).status,400);
  // Un cambio autenticado de contraseña también invalida enlaces anteriores.
  const oldPasswordToken=randomBytes(32).toString('base64url');
  const oldPasswordHash=createHash('sha256').update(oldPasswordToken).digest('hex');
  await prisma.passwordReset.create({data:{userId:user.id,tokenHash:oldPasswordHash,expiresAt:new Date(Date.now()+60000)}});
  const passwordChange=await call(changedSession,'/api/auth/perfil/contrasena','PATCH',{currentPassword:'Original12345',newPassword:'Nueva123456789'});assert.equal(passwordChange.status,200);const current=await renewed(passwordChange);
  assert.equal((await call(resetVisitor,'/api/auth/password-reset/confirm','POST',{token:oldPasswordToken,newPassword:'CambioSeguro12345'})).status,400);
  assert.equal((await call(current,'/api/auth/sesion')).status,200);assert.equal((await call(other,'/api/auth/sesion')).status,401);
  const visitor=await session();assert.equal((await call(visitor,'/api/auth/login','POST',{email:replacement,password:'Original12345'})).status,401);
  assert.equal((await call(visitor,'/api/auth/login','POST',{email:replacement,password:'Nueva123456789'})).status,200);
  // Prueba la recuperación con tokens generados en una base aislada, sin enviar correo real.
  const resetGuest=await session();const token=randomBytes(32).toString('base64url');const tokenHash=createHash('sha256').update(token).digest('hex');
  await prisma.passwordReset.create({data:{userId:user.id,tokenHash,expiresAt:new Date(Date.now()-1000)}});
  assert.equal((await call(resetGuest,'/api/auth/password-reset/confirm','POST',{token,newPassword:'Recuperada12345'})).status,400);
  await prisma.passwordReset.update({where:{userId:user.id},data:{expiresAt:new Date(Date.now()+60000)}});
  assert.equal((await call(resetGuest,'/api/auth/password-reset/confirm','POST',{token,newPassword:'            '})).status,400);
  assert.equal((await call(resetGuest,'/api/auth/password-reset/confirm','POST',{token,newPassword:'Recuperada12345'})).status,200);
  assert.equal((await call(resetGuest,'/api/auth/password-reset/confirm','POST',{token,newPassword:'Recuperada12345'})).status,400);
  assert.equal((await call(current,'/api/auth/sesion')).status,401);
  assert.equal((await call(resetGuest,'/api/auth/login','POST',{email:replacement,password:'Recuperada12345'})).status,200);
  await prisma.user.create({data:{email:googleEmail,username:'Google',passwordHash:null,roles:{create:{roleName:'USER'}},googleIdentity:{create:{googleSub:googleSubject}}}});
  const googleGuest=await session();const start=await fetch(base+'/api/auth/google',{headers:{cookie:googleGuest.cookie},redirect:'manual'});
  assert.equal(start.status,302);const url=new URL(start.headers.get('location')!);nonce=url.searchParams.get('nonce')!;
  const googleCookie=start.headers.get('set-cookie')?.split(';')[0]??googleGuest.cookie;
  const callback=await fetch(`${base}/api/auth/google/callback?state=${url.searchParams.get('state')}&code=simulado`,{headers:{cookie:googleCookie},redirect:'manual'});assert.equal(callback.status,303);
  const loggedCookie=callback.headers.get('set-cookie')?.split(';')[0];assert.ok(loggedCookie);const googleSession=await session(loggedCookie);
  const googleProfile=await (await call(googleSession,'/api/auth/sesion')).json() as {user:{hasPassword?:boolean}};assert.equal(googleProfile.user.hasPassword,undefined);
  assert.equal((await call(googleSession,'/api/auth/perfil/correo','PATCH',{email:original,currentPassword:'cualquier123',codigo})).status,401);
 }finally{
  OAuth2Client.prototype.getToken=originalToken;OAuth2Client.prototype.verifyIdToken=originalVerify;
  await context.close();
 }
});
