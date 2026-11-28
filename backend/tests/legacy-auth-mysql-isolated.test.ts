import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';

test('rutas históricas y locales comparten sesión y CSRF en MySQL temporal', async () => {
    assert.equal(process.env.PCDEX_PASSWORD_TEST_ISOLATED,'yes');
    assert.equal(process.env.DATABASE_URL,process.env.TEST_DATABASE_URL);
    const target=new URL(process.env.DATABASE_URL!);
    assert.match(target.hostname,/^pcdex-pass-db-[a-f0-9]+$/);
    assert.match(target.pathname,/^\/pcdex_test_[a-f0-9]+$/);
    process.env.REQUIRE_EMAIL_VERIFICATION='true'; process.env.EMAIL_CODE_SECRET=randomBytes(32).toString('hex');
    process.env.SMTP_USER='test@example.invalid'; process.env.SMTP_PASSWORD='simulado';
    const originalTransport=nodemailer.createTransport; let code='';
    nodemailer.createTransport=(()=>({sendMail:async ({text}:{text:string})=>{code=text.match(/\b\d{6}\b/)?.[0]??''},close(){}})) as unknown as typeof originalTransport;
    const {prisma}=await import('../src/config/database.js'); const {createApp}=await import('../src/app.js');
    await prisma.role.upsert({where:{name:'USER'},create:{name:'USER'},update:{}});
    const server=createApp().listen(0,'127.0.0.1'); await once(server,'listening');
    const address=server.address(); assert.ok(address && typeof address!=='string'); const base=`http://127.0.0.1:${address.port}`;
    const email=`test-${randomBytes(8).toString('hex')}@example.invalid`,password=`Test-${randomBytes(20).toString('hex')}`;
    try {
        const guest=await fetch(`${base}/api/auth/sesion`); assert.equal(guest.status,401);
        const cookie=guest.headers.get('set-cookie')!.split(';')[0]!;
        const csrf=((await guest.json()) as {data:{csrfToken:string}}).data.csrfToken;
        const post=(url:string,body:object,token=csrf)=>fetch(`${base}${url}`,{method:'POST',headers:{cookie,'x-csrf-token':token,'content-type':'application/json'},body:JSON.stringify(body)});
        assert.equal((await post('/api/auth/registro',{email,username:'Prueba',password,codigo:'000000'},'')).status,403);
        assert.equal((await post('/api/auth/verificacion/correo',{email})).status,202);
        assert.match(code,/^\d{6}$/);
        const registered=await post('/api/auth/registro',{email,username:'Prueba',password,codigo:code});
        assert.equal(registered.status,201);
        const result=await registered.json() as {user:{username:string;role:string};data:{user:{id:string}}};
        assert.equal(result.user.username,'Prueba'); assert.equal(result.user.role,'USUARIO'); assert.ok(result.data.user.id);
        const signedCookie=registered.headers.get('set-cookie')!.split(';')[0]!;
        const signed=await fetch(`${base}/api/auth/sesion`,{headers:{cookie:signedCookie}}); assert.equal(signed.status,200);
        const body=await signed.json() as {user:{role:string;hasPassword?:boolean};data:{user:{id:string}}};
        assert.equal(body.user.role,'USUARIO'); assert.equal(body.user.hasPassword,undefined); assert.equal(body.data.user.id,result.data.user.id);
    } finally {
        nodemailer.createTransport=originalTransport;
        await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
        await prisma.$disconnect();
    }
});
