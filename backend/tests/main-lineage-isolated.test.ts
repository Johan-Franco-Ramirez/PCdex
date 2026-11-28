import test from 'node:test';
import assert from 'node:assert/strict';
import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'node:child_process';
import { AccountBridgeConflict, copyMainAccounts } from '../src/modules/migration-bridge/accounts.js';
import { verifyCompatiblePassword } from '../src/modules/auth/password-compatibility.js';
import { OAuth2Client } from 'google-auth-library';
import { copyMainFavorites, FavoriteBridgeConflict } from '../src/modules/migration-bridge/favorites.js';
import { copyMainComponents, ComponentBridgeConflict } from '../src/modules/migration-bridge/components.js';
import { auditMainBuildsInDatabase } from '../src/modules/migration-audit/builds-audit.database.js';
import type { ReviewedBuild } from '../src/modules/migration-bridge/builds.js';

// Solo se ejecuta en el MySQL temporal creado para esta prueba.
test('las tablas de main y sus relaciones sobreviven al agregar las tablas locales', async () => {
    assert.equal(process.env.PCDEX_FAVORITES_TEST_ISOLATED, 'yes');
    const prisma = new PrismaClient();
    try {
        const user = await prisma.usuario.findUniqueOrThrow({ where: { id: 'main-test-user' } });
        const component = await prisma.componente.findUniqueOrThrow({ where: { id: 'main-test-component' }, include: { procesador: true } });
        const favorite = await prisma.favorito.findUniqueOrThrow({ where: { usuario_id_componente_id: { usuario_id: user.id, componente_id: component.id } } });
        const build = await prisma.ensamble.findUniqueOrThrow({ where: { id: 'main-test-build' }, include: { piezas: true } });
        assert.equal(user.nombre, 'Usuario anterior de main');
        assert.equal(component.procesador?.socket, 'AM5');
        assert.equal(favorite.componente_id, component.id);
        assert.equal(build.usuario_id, user.id);
        assert.equal(build.piezas[0]?.componente_id, component.id);
        assert.equal(await prisma.component.count(), 0);
        const output = execFileSync('node', ['--import', 'tsx', '/app/scripts/audit-lineages.ts'], { encoding: 'utf8' });
        const report = JSON.parse(output) as {counts:{mainUsers:number;mainUsersWithoutPassword:number;mainComponents:number;mainFavorites:number;mainBuilds:number};review:{sharedEmails:number;sharedComponentIds:number}};
        assert.equal(report.counts.mainUsers, 3);
        assert.equal(report.counts.mainUsersWithoutPassword, 1);
        assert.equal(report.counts.mainComponents, 8);
        assert.equal(report.counts.mainFavorites, 1);
        assert.equal(report.counts.mainBuilds, 2);
        assert.equal(report.review.sharedEmails, 0);
        assert.equal(report.review.sharedComponentIds, 0);
        assert.doesNotMatch(output, /example\.invalid|main-test-user|main-test-component/);
        assert.equal(await copyMainAccounts(prisma), 3);
        const migrated = await prisma.user.findUniqueOrThrow({ where: { id: 'main-test-user' } });
        assert.ok(migrated.passwordHash);
        assert.equal(await verifyCompatiblePassword('Clave123', migrated.passwordHash), true);
        const googleOnly = await prisma.user.findUniqueOrThrow({ where: { id: 'main-google-user' }, include: { googleIdentity: true } });
        assert.equal(googleOnly.passwordHash, null);
        assert.equal(googleOnly.googleIdentity?.googleSub, 'google-prueba');
        await assert.rejects(copyMainAccounts(prisma), AccountBridgeConflict);
        assert.equal(await prisma.user.count(), 3);
        assert.equal(await prisma.usuario.count(), 3);
        const administrator = await prisma.user.findUniqueOrThrow({where:{id:'main-admin-user'},include:{roles:true}});
        assert.ok(administrator.roles.some(role=>role.roleName==='ADMIN'));
        const componentTargets = new Map([['main-test-component', 'verified-part'], ['main-test-gpu', 'verified-gpu'], ['main-test-cooler', 'verified-cooler'], ['main-test-board', 'verified-board'], ['main-test-ram', 'verified-ram'], ['main-test-storage', 'verified-storage'], ['main-test-psu', 'verified-psu'], ['main-test-case', 'verified-case']]);
        await assert.rejects(copyMainComponents(prisma, new Map()), ComponentBridgeConflict);
        assert.equal(await prisma.component.count(), 0);
        await prisma.componente.update({ where: { id: 'main-test-gpu' }, data: { precio: '1000000000000.01' } });
        await assert.rejects(copyMainComponents(prisma, componentTargets), ComponentBridgeConflict);
        assert.equal(await prisma.component.count(), 0);
        await prisma.componente.update({ where: { id: 'main-test-gpu' }, data: { precio: '100000.25' } });
        assert.equal(await copyMainComponents(prisma, componentTargets), 8);
        const migratedCpu = await prisma.component.findUniqueOrThrow({ where: { id: 'verified-part' }, include: { cpu: true } });
        assert.equal(migratedCpu.cpu?.socket, 'AM5');
        assert.equal(migratedCpu.cpu?.tdp, 65);
        const migratedGpu = await prisma.component.findUniqueOrThrow({ where: { id: 'verified-gpu' }, include: { gpu: true } });
        assert.equal(migratedGpu.gpu?.vramGB, 8);
        assert.equal(migratedGpu.gpu?.watts, null);
        assert.equal(migratedGpu.estimatedPrice?.toFixed(2), '100000.25');
        assert.match(migratedGpu.description, /TDP.*120 W/);
        const migratedCooler = await prisma.component.findUniqueOrThrow({ where: { id: 'verified-cooler' } });
        assert.match(migratedCooler.description, /180 W/);
        const migratedBoard = await prisma.component.findUniqueOrThrow({ where: { id: 'verified-board' }, include: { motherboard: true } });
        assert.equal(migratedBoard.motherboard?.memoryType, 'DDR5');
        const migratedRam = await prisma.component.findUniqueOrThrow({ where: { id: 'verified-ram' }, include: { ram: true } });
        assert.equal(migratedRam.ram?.capacityGB, 32);
        const migratedStorage = await prisma.component.findUniqueOrThrow({ where: { id: 'verified-storage' }, include: { storage: true } });
        assert.equal(migratedStorage.storage?.capacityGB, 1000);
        const migratedPsu = await prisma.component.findUniqueOrThrow({ where: { id: 'verified-psu' }, include: { psu: true } });
        assert.equal(migratedPsu.psu?.watts, 750);
        const migratedCase = await prisma.component.findUniqueOrThrow({ where: { id: 'verified-case' }, include: { case: true } });
        assert.equal(migratedCase.case?.supportedFormFactors, null);
        assert.match(migratedCase.description, /ATX/);
        assert.equal(await prisma.componente.count(), 8);
        await assert.rejects(copyMainComponents(prisma, componentTargets), ComponentBridgeConflict);
        const accountMap = new Map([['main-test-user', 'main-test-user']]);
        await assert.rejects(copyMainFavorites(prisma, accountMap, new Map()), FavoriteBridgeConflict);
        assert.equal(await prisma.favorite.count(), 0);
        const componentMap = new Map([['main-test-component', 'verified-part']]);
        assert.equal(await copyMainFavorites(prisma, accountMap, componentMap), 1);
        assert.equal(await copyMainFavorites(prisma, accountMap, componentMap), 1);
        assert.equal(await prisma.favorite.count({ where: { userId: 'main-test-user', componentId: 'verified-part' } }), 1);
        assert.equal(await prisma.favorito.count(), 1);
        const audit = await auditMainBuildsInDatabase(prisma, {
            users:accountMap, components:componentMap,
            builds:new Map([['main-test-build','build-target']]),
        });
        assert.equal(audit.total, 2);
        assert.equal(audit.requierenRevision, 2);
        assert.equal(audit.motivos.presupuesto_no_representable, 1);
        assert.equal(audit.motivos.metadatos_historicos_ausentes, 2);
        assert.equal(await prisma.ensamble.count(), 2);
        assert.equal(await prisma.pcBuild.count(), 0);
        assert.doesNotMatch(JSON.stringify(audit), /main-test-user|main-test-build|verified-part/);
        if (process.env.PCDEX_TEST_CURRENT_SOURCE === 'yes') {
            const {copyMainBuilds,BuildBridgeConflict}=await import('../src/modules/migration-bridge/builds.js');
            const buildUsers=new Map([...accountMap,['main-google-user','main-google-user']]);
            const incompletePlan={users:buildUsers,components:componentMap,builds:new Map<string,ReviewedBuild>([
                ['main-test-build',{targetId:'build-target',mode:'manual' as const,profile:'estudio' as const}],
                ['main-test-build-2',{targetId:'build-target-2',mode:'manual' as const,profile:'gaming' as const}],
            ])};
            await assert.rejects(copyMainBuilds(prisma,incompletePlan),BuildBridgeConflict);
            assert.equal(await prisma.pcBuild.count(),0);
            const completePlan={...incompletePlan,builds:new Map<string,ReviewedBuild>([
                ['main-test-build',{targetId:'build-target',mode:'manual' as const,profile:'estudio' as const,missingBudget:1000000}],
                ['main-test-build-2',{targetId:'build-target-2',mode:'manual' as const,profile:'gaming' as const}],
            ])};
            await assert.rejects(copyMainBuilds(prisma,{...completePlan,components:new Map()}),BuildBridgeConflict);
            assert.equal(await prisma.pcBuild.count(),0);
            const invalidSecond={...completePlan,builds:new Map(completePlan.builds)};
            invalidSecond.builds.set('main-test-build-2',{targetId:'build-target-2',mode:'manual',profile:'gaming',missingBudget:1});
            await assert.rejects(copyMainBuilds(prisma,invalidSecond),BuildBridgeConflict);
            assert.equal(await prisma.pcBuild.count(),0);
            assert.equal(await copyMainBuilds(prisma,completePlan),2);
            const migratedBuild=await prisma.pcBuild.findUniqueOrThrow({where:{id:'build-target'},include:{items:true}});
            assert.equal(migratedBuild.ownerId,'main-test-user');
            assert.equal(migratedBuild.items[0]?.componentId,'verified-part');
            assert.equal(migratedBuild.items[0]?.priceSnapshot,null);
            assert.match(migratedBuild.warnings,/precios históricos no estaban disponibles/i);
            assert.match(migratedBuild.warnings,/presupuesto fue indicado/i);
            const {getBuild}=await import('../src/modules/builds/builds.service.js');
            assert.equal((await getBuild('build-target','main-test-user')).id,'build-target');
            await assert.rejects(getBuild('build-target','main-google-user'));
            assert.equal((await prisma.ensamble.findUniqueOrThrow({where:{id:'main-test-build'}})).presupuesto,null);
            assert.equal((await prisma.pcBuild.findUniqueOrThrow({where:{id:'build-target-2'}})).ownerId,'main-google-user');
            await assert.rejects(copyMainBuilds(prisma,completePlan),BuildBridgeConflict);
            assert.equal(await prisma.pcBuild.count(),2);
        }
        process.env.SESSION_SECRET = 'secreto-ficticio-de-sesion-para-pruebas';
        process.env.GOOGLE_CLIENT_ID = 'cliente-ficticio';
        process.env.GOOGLE_CLIENT_SECRET = 'ficticio';
        process.env.GOOGLE_REDIRECT_URI = 'http://localhost:8081/api/auth/google/callback';
        const { createApp } = await import('../src/app.js');
        const originalToken = OAuth2Client.prototype.getToken;
        const originalVerify = OAuth2Client.prototype.verifyIdToken;
        let nonce = '';
        OAuth2Client.prototype.getToken = (async () => ({ tokens: { id_token: 'ficticio' } })) as unknown as typeof originalToken;
        OAuth2Client.prototype.verifyIdToken = (async () => ({ getPayload: () => ({ sub: 'google-prueba', email: 'main-google@example.invalid', email_verified: true, nonce }) })) as unknown as typeof originalVerify;
        const server = createApp().listen(0, '127.0.0.1');
        await new Promise<void>(resolve => server.once('listening', resolve));
        try {
            const address = server.address();
            if (!address || typeof address === 'string') throw new Error('Servidor de prueba no disponible.');
            const base = `http://127.0.0.1:${address.port}`;
            const session = await fetch(`${base}/api/auth/session`);
            const cookie = session.headers.get('set-cookie')!.split(';')[0];
            assert.ok(cookie);
            const csrf = ((await session.json()) as {data:{csrfToken:string}}).data.csrfToken;
            const login = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { cookie, 'x-csrf-token': csrf, 'content-type': 'application/json' }, body: JSON.stringify({ email: 'main-test@example.invalid', password: 'Clave123' }) });
            assert.equal(login.status, 200);
            const adminVisitor = await fetch(`${base}/api/auth/session`);
            const adminCookie = adminVisitor.headers.get('set-cookie')!.split(';')[0];
            assert.ok(adminCookie);
            const adminCsrf = ((await adminVisitor.json()) as {data:{csrfToken:string}}).data.csrfToken;
            const adminLogin = await fetch(`${base}/api/auth/login`, {method:'POST',headers:{cookie:adminCookie,'x-csrf-token':adminCsrf,'content-type':'application/json'},body:JSON.stringify({email:'admin-prueba@example.invalid',password:'Clave123'})});
            assert.equal(adminLogin.status,200);
            assert.equal(((await adminLogin.json()) as {data:{requiresTotp:boolean}}).data.requiresTotp,true);
            const loginCookie = login.headers.get('set-cookie')?.split(';')[0];
            assert.ok(loginCookie);
            const activeSession = await fetch(`${base}/api/auth/session`, { headers: { cookie: loginCookie } });
            const activeCsrf = ((await activeSession.json()) as {data:{csrfToken:string}}).data.csrfToken;
            if (process.env.PCDEX_TEST_CURRENT_SOURCE === 'yes') {
                // La equivalencia del componente fue proporcionada de forma explícita más arriba.
                const favoritesResponse = await fetch(`${base}/api/auth/favoritos`, {headers:{cookie:loginCookie}});
                assert.equal(favoritesResponse.status,200);
                const favorites = (await favoritesResponse.json()) as {data:{id:string;categoria:string}[]};
                assert.deepEqual(favorites.data.map(item=>item.id),['verified-part']);
                assert.equal(favorites.data[0]?.categoria,'CPU');
            }
            const profile = await fetch(`${base}/api/auth/perfil`, { method: 'PATCH', headers: { cookie: loginCookie, 'x-csrf-token': activeCsrf, 'content-type': 'application/json' }, body: JSON.stringify({ username: 'Nombre actualizado' }) });
            assert.equal(profile.status, 200);
            assert.equal(((await profile.json()) as {data:{user:{username:string}}}).data.user.username, 'Nombre actualizado');
            assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: 'main-google-user' } })).username, 'Usuario Google de prueba');
            const otherSession = await fetch(`${base}/api/auth/session`);
            const otherCookie = otherSession.headers.get('set-cookie')!.split(';')[0];
            assert.ok(otherCookie);
            const otherCsrf = ((await otherSession.json()) as {data:{csrfToken:string}}).data.csrfToken;
            const googleOnlyLogin = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { cookie: otherCookie, 'x-csrf-token': otherCsrf, 'content-type': 'application/json' }, body: JSON.stringify({ email: 'main-google@example.invalid', password: 'Clave123' }) });
            assert.equal(googleOnlyLogin.status, 401);
            const googleSession = await fetch(`${base}/api/auth/session`);
            const googleCookie = googleSession.headers.get('set-cookie')!.split(';')[0];
            assert.ok(googleCookie);
            const start = await fetch(`${base}/api/auth/google`, { headers: { cookie: googleCookie }, redirect: 'manual' });
            assert.equal(start.status, 302);
            const callbackCookie = start.headers.get('set-cookie')?.split(';')[0] ?? googleCookie;
            const authorization = new URL(start.headers.get('location')!);
            nonce = authorization.searchParams.get('nonce')!;
            const callback = await fetch(`${base}/api/auth/google/callback?state=${authorization.searchParams.get('state')}&code=ficticio`, { headers: { cookie: callbackCookie }, redirect: 'manual' });
            assert.equal(callback.status, 303);
            assert.match(callback.headers.get('location') ?? '', /#\/home$/);
            const activeCookie = callback.headers.get('set-cookie')!.split(';')[0];
            assert.ok(activeCookie);
            const active = await fetch(`${base}/api/auth/session`, { headers: { cookie: activeCookie } });
            assert.equal(((await active.json()) as {data:{user:{id:string}}}).data.user.id, 'main-google-user');
        } finally {
            OAuth2Client.prototype.getToken = originalToken;
            OAuth2Client.prototype.verifyIdToken = originalVerify;
            await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        }
    } finally { await prisma.$disconnect(); }
});
