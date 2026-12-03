// El proveedor está simulado; esta prueba no contacta a Cloudflare.
import { test } from 'node:test';
import assert from 'node:assert/strict';
process.env.DATABASE_URL='mysql://test:test@127.0.0.1:3306/test';
process.env.EMAIL_CODE_SECRET='example-only-secret-at-least-32-characters';
process.env.NODE_ENV='production';
process.env.FRONTEND_URL='https://pcdex.example.invalid';
process.env.TURNSTILE_SITE_KEY='site-key-test';
process.env.TURNSTILE_SECRET_KEY='secret-key-test';
process.env.TURNSTILE_TEST_MODE='true';
const {captchaConfig,verifyCaptcha,verifyLoginCaptcha}=await import('../src/modules/auth/captcha.service.js');

test('CAPTCHA exige token válido, acción y dominio correctos en producción',async()=>{
 const original=globalThis.fetch;
 try{
  assert.equal(captchaConfig().required,true);
  await assert.rejects(verifyLoginCaptcha(''),{status:400});
  let received=false;
  globalThis.fetch=(async(input,init)=>{
   received=true;assert.equal(String(input),'https://challenges.cloudflare.com/turnstile/v0/siteverify');
   assert.equal(new URLSearchParams(String(init?.body)).get('response'),'token-de-prueba');
   return Response.json({success:true,action:'login',hostname:'pcdex.example.invalid'});
  }) as typeof fetch;
  await verifyLoginCaptcha('token-de-prueba');assert.equal(received,true);
  for(const payload of [
   {success:false,action:'login',hostname:'pcdex.example.invalid'},
   {success:true,action:'registro',hostname:'pcdex.example.invalid'},
   {success:true,action:'login',hostname:'otro.example.invalid'},
   {success:true,hostname:'example.com'},
  ]){
   globalThis.fetch=(async()=>Response.json(payload)) as typeof fetch;
   await assert.rejects(verifyLoginCaptcha('token-de-prueba'),{status:401});
  }
  globalThis.fetch=(async()=>new Response(null,{status:503})) as typeof fetch;
  await assert.rejects(verifyLoginCaptcha('token-de-prueba'),{status:503});
 } finally {globalThis.fetch=original}
});

test('cada formulario exige la acción correcta y rechaza tokens de otra acción', async () => {
 const original = globalThis.fetch;
 try {
  for (const action of ['login', 'register', 'recovery', 'google'] as const) {
   globalThis.fetch = (async () => Response.json({ success: true, action, hostname: 'pcdex.example.invalid' })) as typeof fetch;
   await verifyCaptcha('token-de-prueba', action);
   const other = action === 'login' ? 'google' : 'login';
   await assert.rejects(verifyCaptcha('token-de-prueba', other), { status: 401 });
  }
 } finally { globalThis.fetch = original; }
});
