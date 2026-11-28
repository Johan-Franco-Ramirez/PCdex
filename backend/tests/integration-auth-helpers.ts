import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomBytes } from 'node:crypto';
import { assertIsolatedDatabase } from './email-proof.js';

export type TestSession = { cookie:string; csrf:string };

// Solo crea servidores de prueba y usa una base efímera comprobada antes del primer acceso.
export async function startAuthTest() {
    assertIsolatedDatabase();
    process.env.SESSION_SECRET=randomBytes(32).toString('hex');
    process.env.EMAIL_CODE_SECRET=randomBytes(32).toString('hex');
    process.env.REQUIRE_EMAIL_VERIFICATION='true';
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASSWORD;
    const {prisma}=await import('../src/config/database.js');
    const {createApp}=await import('../src/app.js');
    await prisma.role.upsert({where:{name:'USER'},create:{name:'USER'},update:{}});
    const server=createApp().listen(0,'127.0.0.1');
    await once(server,'listening');
    const address=server.address();assert.ok(address && typeof address!=='string');
    const base=`http://127.0.0.1:${address.port}`;
    async function session(cookie?:string):Promise<TestSession> {
        const response=await fetch(base+'/api/auth/session',{headers:cookie?{cookie}:{}});
        const nextCookie=response.headers.get('set-cookie')?.split(';')[0] ?? cookie;
        assert.ok(nextCookie);
        const body=await response.json() as {data:{csrfToken:string}};
        assert.ok(body.data.csrfToken);
        return {cookie:nextCookie,csrf:body.data.csrfToken};
    }
    function call(state:TestSession,path:string,method='GET',body?:object,origin?:string) {
        return fetch(base+path,{method,headers:{cookie:state.cookie,'x-csrf-token':state.csrf,...(body?{'content-type':'application/json'}:{}),...(origin?{origin}:{})},...(body?{body:JSON.stringify(body)}:{})});
    }
    async function renewed(response:Response):Promise<TestSession> {
        const cookie=response.headers.get('set-cookie')?.split(';')[0];assert.ok(cookie);
        const body=await response.json() as {data:{csrfToken:string}};assert.ok(body.data.csrfToken);
        return {cookie,csrf:body.data.csrfToken};
    }
    async function close() {
        await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
        await prisma.$disconnect();
    }
    return {prisma,base,session,call,renewed,close};
}
