import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';

test('favoritos de ambos contratos comparten cuenta sin adivinar IDs',async()=>{
    assert.equal(process.env.PCDEX_PASSWORD_TEST_ISOLATED,'yes');
    assert.equal(process.env.DATABASE_URL,process.env.TEST_DATABASE_URL);
    const target=new URL(process.env.DATABASE_URL!);
    assert.match(target.hostname,/^pcdex-pass-db-[a-f0-9]+$/);
    assert.match(target.pathname,/^\/pcdex_test_[a-f0-9]+$/);
    process.env.REQUIRE_EMAIL_VERIFICATION='false';
    const {prisma}=await import('../src/config/database.js'); const {createApp}=await import('../src/app.js');
    const {createComponent}=await import('../src/modules/catalog/catalog.repository.js');
    const {seedData}=await import('../src/seed-data.js');
    const {labels}=await import('../src/domain.js');
    await prisma.role.upsert({where:{name:'USER'},create:{name:'USER'},update:{}});
    await prisma.category.upsert({where:{id:'cpu'},create:{id:'cpu',name:labels.cpu},update:{}});
    const original=seedData().components.find(item=>item.category==='cpu'); assert.ok(original);
    const id=`legacy-${randomBytes(8).toString('hex')}`;
    await createComponent({...original,id});
    const server=createApp().listen(0,'127.0.0.1'); await once(server,'listening');
    const address=server.address(); assert.ok(address&&typeof address!=='string'); const base=`http://127.0.0.1:${address.port}`;
    type State={cookie:string;csrf:string};
    const session=async():Promise<State>=>{const r=await fetch(`${base}/api/auth/session`);return {cookie:r.headers.get('set-cookie')!.split(';')[0]!,csrf:((await r.json()) as {data:{csrfToken:string}}).data.csrfToken}};
    const register=async():Promise<State>=>{
        const guest=await session(),email=`test-${randomBytes(8).toString('hex')}@example.invalid`,password=`Test-${randomBytes(20).toString('hex')}`;
        const response=await fetch(`${base}/api/auth/register`,{method:'POST',headers:{cookie:guest.cookie,'x-csrf-token':guest.csrf,'content-type':'application/json'},body:JSON.stringify({email,username:'Prueba',password})});
        assert.equal(response.status,201);return {cookie:response.headers.get('set-cookie')!.split(';')[0]!,csrf:((await response.json()) as {data:{csrfToken:string}}).data.csrfToken};
    };
    const change=(state:State,method:string,component:string,csrf=state.csrf)=>fetch(`${base}/api/auth/favoritos/${component}`,{method,headers:{cookie:state.cookie,'x-csrf-token':csrf}});
    try {
        const first=await register(),other=await register(),guest=await session();
        assert.equal((await fetch(`${base}/api/auth/favoritos`,{headers:{cookie:guest.cookie}})).status,401);
        assert.equal((await change(first,'PUT',id,'')).status,403);
        assert.equal((await change(first,'PUT','id-inexistente')).status,404);
        assert.equal((await change(first,'PUT',id)).status,200);
        const legacy=await (await fetch(`${base}/api/auth/favoritos`,{headers:{cookie:first.cookie}})).json() as {data:{id:string;categoria:string}[]};
        assert.deepEqual(legacy.data.map(x=>x.id),[id]); assert.equal(legacy.data[0]?.categoria,'CPU');
        const local=await (await fetch(`${base}/api/favorites`,{headers:{cookie:first.cookie}})).json() as {data:string[]};
        assert.deepEqual(local.data,[id]);
        const otherList=await (await fetch(`${base}/api/auth/favoritos`,{headers:{cookie:other.cookie}})).json() as {data:unknown[]};
        assert.deepEqual(otherList.data,[]);
        assert.equal((await change(first,'DELETE',id)).status,200);
        assert.deepEqual(((await (await fetch(`${base}/api/favorites`,{headers:{cookie:first.cookie}})).json()) as {data:string[]}).data,[]);
    } finally {
        await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve())); await prisma.$disconnect();
    }
});
