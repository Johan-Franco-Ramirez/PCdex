// PCdex: Comprueba las rutas y servicios versionados de la API con los escenarios de prueba definidos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { seedData } from '../src/seed-data.js';
import { categories, type Component } from '../src/domain.js';
import { evaluarBuild } from '../src/modules/compatibility/compatibility.service.js';
import { catalogResponse } from '../src/modules/catalog/catalog.presenter.js';

const selection = ['cpu-1', 'gpu-1', 'motherboard-1', 'ram-1', 'storage-1', 'psu-1', 'case-1', 'cooler-1'];
const selected = () => seedData().components.filter(x => selection.includes(x.id));

test('los enlaces codifican el nombre y no alteran los datos guardados', () => {
    const first = seedData().components[0];
    assert.ok(first);
    const original = { ...first, name: 'CPU X & Y / 100%' };
    const response = catalogResponse(original);
    assert.equal(new URL(response.links_tiendas.amazon).searchParams.get('k'), original.name);
    assert.equal(decodeURIComponent(new URL(response.links_tiendas.mercadolibre).pathname.slice(1)), original.name);
    assert.equal('links_tiendas' in original, false);
    assert.equal(response.referencia_fabricante, null); // Un nombre distinto no hereda la ficha.
});

test('reglas: límite de potencia, errores y datos incompletos', () => {
    const items = selected();
    assert.equal(evaluarBuild(items).compatible, true);
    assert.ok(evaluarBuild(items).advertencias.some(message => message.includes('mínimo recomendado por el fabricante')));
    const cpu = items.find(x => x.category === 'cpu')!;
    const gpu = items.find(x => x.category === 'gpu')!;
    const psu = items.find(x => x.category === 'psu')!;
    const required = (cpu.specs.tdp! + gpu.specs.watts! + 100) / 0.8;
    psu.specs.watts = required;
    assert.equal(evaluarBuild(items).compatible, true);
    psu.specs.watts = required - 1;
    assert.ok(evaluarBuild(items).advertencias.some(e => e.includes('80 %')));
    psu.specs.watts = required;
    cpu.specs.socket = 'socket-incompatible';
    assert.equal(evaluarBuild(items).compatible, false);
    assert.ok(evaluarBuild(items).errores.length);
    cpu.specs.socket = 'AM5';
    const ram = items.find(x => x.category === 'ram')!;
    ram.specs.memoryType = 'DDR4';
    assert.ok(evaluarBuild(items).errores.some(e => e.includes('RAM')));
    assert.equal(evaluarBuild([]).compatible, false);
    assert.ok(evaluarBuild([]).advertencias.length);
    assert.equal(evaluarBuild([...items, cpu]).compatible, false);
});

function asRow(item: Component) {
    const details = Object.fromEntries(Object.entries(item.specs).map(([k, v]) => [k, Array.isArray(v) ? JSON.stringify(v) : v]));
    return { ...item, ...Object.fromEntries(categories.map(c => [c, c === item.category ? { componentId: item.id, ...details } : null])) };
}

test('endpoints v1: consultas, CSRF y generación con Prisma simulado', async () => {
    process.env.SESSION_SECRET = 'solo-para-pruebas-una-clave-de-mas-de-32-caracteres';
    const rows = seedData().components.map(asRow);
    const referenceGpu = seedData().components.find(item => item.id === 'gpu-1')!;
    if (referenceGpu.category !== 'gpu') throw new Error('La ficha de prueba debe ser una GPU.');
    Object.assign(referenceGpu, {
        id: 'gpu-sapphire-pulse-rx-7600-xt-16gb',
        name: 'Sapphire PULSE AMD Radeon RX 7600 XT 16GB', brand: 'Sapphire',
        model: 'PULSE AMD Radeon RX 7600 XT 16GB', estimatedPrice: null
    });
    Object.assign(referenceGpu.specs, { vramGB: 16, lengthMm: 250, watts: 192 });
    rows.push(asRow(referenceGpu));
    const referencePsu = seedData().components.find(item => item.id === 'psu-1')!;
    if (referencePsu.category !== 'psu') throw new Error('La ficha de prueba debe ser una fuente.');
    Object.assign(referencePsu, { id: 'psu-msi-mag-a650bn-pcie5-iii', name: 'MSI MAG A650BN PCIE5 III', brand: 'MSI', model: 'MAG A650BN PCIE5 III', estimatedPrice: null });
    Object.assign(referencePsu.specs, { watts: 650, certification: '80 PLUS Bronze' });
    rows.push(asRow(referencePsu));
    assert.ok(rows[0]);
    rows[0].image = 'https://example.test/componente.png';
    const sessions = new Map<string, { id: string; data: string; expiresAt: Date }>();
    const originalComponent = prisma.component;
    const originalSession = prisma.session;
    const originalUser = prisma.user;
    const matchWhere = (row: (typeof rows)[number], where: any) => (
        (where.active === undefined || row.active === where.active)
        && (!where.category || row.category === where.category)
        && (!where.id?.in || where.id.in.includes(row.id))
        && (!where.name?.contains || row.name.includes(where.name.contains))
        && (!where.OR || where.OR.some((clause: any) =>
            (clause.name?.contains && row.name.includes(clause.name.contains))
            || (clause.brand?.contains && row.brand.includes(clause.brand.contains))
            || (clause.model?.contains && row.model.includes(clause.model.contains))
            || (clause.estimatedPrice?.lte !== undefined && row.estimatedPrice !== null && row.estimatedPrice <= clause.estimatedPrice.lte)
            || (Object.hasOwn(clause, 'estimatedPrice') && clause.estimatedPrice === null && row.estimatedPrice === null)
        ))
        && (!where.estimatedPrice || (row.estimatedPrice !== null && row.estimatedPrice <= where.estimatedPrice.lte))
    );
    const fakeComponent = {
    count: async (args: any = {}) => rows.filter(row => matchWhere(row, args.where ?? {})).length,
    findMany: async (args: any = {}) => {
        const filtered = rows.filter(row => matchWhere(row, args.where ?? {}));
        const start = args.skip ?? 0;
        const end = args.take === undefined ? undefined : start + args.take;
        return filtered.slice(start, end);
    },
    findFirst: async (args: any) => rows.find(row => row.id === args.where.id && row.active === args.where.active) ?? null,
    findUnique: async (args: any) => rows.find(row => row.id === args.where.id) ?? null
    };
    const fakeSession = {
        findUnique: async (args: any) => sessions.get(args.where.id) ?? null,
        upsert: async (args: any) => { sessions.set(args.where.id, { id: args.where.id, ...args.update }); return sessions.get(args.where.id); },
        updateMany: async () => ({ count: 1 })
    };
    Object.defineProperty(prisma, 'component', { value: fakeComponent, configurable: true });
    Object.defineProperty(prisma, 'session', { value: fakeSession, configurable: true });
    const server = createApp().listen(0, '127.0.0.1');
    try {
        await once(server, 'listening');
        const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
        const list = await fetch(`${base}/api/v1/components?category=cpu&q=Ryzen`);
        assert.equal(list.status, 200);
        const result: any = await list.json();
        assert.ok(result.data.length > 0 && result.data.every((x: Component) => x.category === 'cpu' && x.name.includes('Ryzen')));
        const detail = await fetch(`${base}/api/v1/components/cpu-1`);
        assert.equal(detail.status, 200);
        const item: any = (await detail.json() as any).data;
        assert.equal(item.image, 'https://example.test/componente.png');
        assert.equal(item.referencia_fabricante.datos.tdpPredeterminadoW, 65);
        assert.match(item.referencia_fabricante.alcance, /confirma el SKU/i);
        assert.match(item.referencia_fabricante.observaciones, /88 W/);
        assert.equal(new URL(item.links_tiendas.amazon).searchParams.get('k'), item.name);
        assert.equal(decodeURIComponent(new URL(item.links_tiendas.mercadolibre).pathname.slice(1)), item.name);
        const withoutImage: any = await (await fetch(`${base}/api/v1/components/cpu-2`)).json();
        assert.equal(withoutImage.data.image, null);
        const oldList = await fetch(`${base}/api/components`);
        const oldItem: any = (await oldList.json() as any).data.find((x: Component) => x.id === 'cpu-1');
        assert.deepEqual(oldItem.links_tiendas, item.links_tiendas);
        assert.deepEqual(oldItem.referencia_fabricante, item.referencia_fabricante);
        assert.equal(oldItem.image, item.image);
        const oldDetail = await fetch(`${base}/api/components/cpu-1`);
        assert.deepEqual((await oldDetail.json() as any).data.links_tiendas, item.links_tiendas);
        assert.equal((await fetch(`${base}/api/v1/components/inexistente`)).status, 404);
        const post = (path: string, body: unknown, headers: Record<string, string> = {}) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
        assert.equal((await post('/api/v1/compatibility/validate', { componente_ids: selection })).status, 403);
        const session = await fetch(`${base}/api/auth/session`);
        const cookie = session.headers.get('set-cookie')!.split(';')[0];
        assert.ok(cookie);
        const token = (await session.json() as any).data.csrfToken;
        const headers = { Cookie: cookie, 'X-CSRF-Token': token };
        const validation = await post('/api/v1/compatibility/validate', { componente_ids: selection }, headers);
        assert.equal(validation.status, 200);
        assert.equal((await validation.json() as any).data.compatible, true);
        // Las dos rutas deben aplicar el mismo umbral para los mismos datos.
        const cpu = (rows.find(row => row.id === 'cpu-1')! as any).cpu;
        const gpu = (rows.find(row => row.id === 'gpu-1')! as any).gpu;
        const psu = (rows.find(row => row.id === 'psu-1')! as any).psu;
        const previous = { tdp: cpu.tdp, gpu: gpu.watts, psu: psu.watts };
        const memory = (rows.find(row => row.id === 'ram-1')! as any).ram;
        const previousMemory = { modules: memory.modules, capacity: memory.capacityGB };
        memory.modules = 5;
        const ramClassic = await post('/api/compatibility/check', { componentIds: selection, budget: 6000000 }, headers);
        const ramModern = await post('/api/v1/compatibility/validate', { componente_ids: selection }, headers);
        const ramClassicData: any = (await ramClassic.json() as any).data;
        const ramModernData: any = (await ramModern.json() as any).data;
        assert.equal(ramClassicData.compatibility.checks.find((check: any) => check.rule === 'Capacidad y ranuras de RAM').status, 'INCOMPATIBLE');
        assert.ok(ramModernData.errores.some((message: string) => message.includes('4 ranuras')));
        memory.modules = 2; memory.capacityGB = 257;
        const capacity = await post('/api/v1/compatibility/validate', { componente_ids: selection }, headers);
        const capacityData: any = (await capacity.json() as any).data;
        assert.ok(capacityData.advertencias.some((message: string) => message.includes('hasta 256 GB')));
        memory.modules = previousMemory.modules; memory.capacityGB = previousMemory.capacity;
        const referenceSelection = selection.map(id => id === 'gpu-1' ? referenceGpu.id : id);
        cpu.tdp = 88;
        for (const watts of [500, 599, 600]) {
            psu.watts = watts;
            const classic = await post('/api/compatibility/check', { componentIds: referenceSelection, budget: 6000000 }, headers);
            const modern = await post('/api/v1/compatibility/validate', { componente_ids: referenceSelection }, headers);
            assert.equal(classic.status, 200); assert.equal(modern.status, 200);
            const first: any = (await classic.json() as any).data;
            const second: any = (await modern.json() as any).data;
            const power = first.compatibility.checks.find((check: any) => check.rule === 'Margen de potencia');
            assert.equal(power.status, watts >= 600 ? 'COMPATIBLE' : 'UNVERIFIED');
            assert.equal(second.advertencias.some((warning: string) => warning.includes('al menos 600 W')), watts < 600);
        }
        const referenceSpec = (rows.find(row => row.id === referenceGpu.id)! as any).gpu;
        referenceSpec.watts = null;
        const review = await post('/api/v1/compatibility/validate', { componente_ids: referenceSelection }, headers);
        const reviewData: any = (await review.json() as any).data;
        assert.equal(reviewData.compatible, false);
        assert.ok(reviewData.advertencias.some((warning: string) => warning.includes('192 W de una ficha')));
        referenceSpec.watts = 192;
        const connectorSelection = referenceSelection.map(id => id === 'psu-1' ? referencePsu.id : id);
        const connectorClassic = await post('/api/compatibility/check', { componentIds: connectorSelection, budget: 6000000 }, headers);
        const connectorModern = await post('/api/v1/compatibility/validate', { componente_ids: connectorSelection }, headers);
        const connectorClassicData: any = (await connectorClassic.json() as any).data;
        const connectorModernData: any = (await connectorModern.json() as any).data;
        assert.equal(connectorClassicData.compatibility.checks.find((check: any) => check.rule === 'Conectores de alimentación GPU').status, 'UNVERIFIED');
        assert.ok(connectorModernData.advertencias.some((warning: string) => warning.includes('cables físicos')));
        const cooler = (rows.find(row => row.id === 'cooler-1')! as any).cooler;
        const previousPhysical = { length: gpu.lengthMm, coolerType: cooler.type };
        gpu.lengthMm = 350; cooler.type = 'Liquid (AIO)';
        const physicalClassic = await post('/api/compatibility/check', { componentIds: selection, budget: 6000000 }, headers);
        const physicalModern = await post('/api/v1/compatibility/validate', { componente_ids: selection }, headers);
        const physicalClassicData: any = (await physicalClassic.json() as any).data;
        const physicalModernData: any = (await physicalModern.json() as any).data;
        assert.equal(physicalClassicData.compatibility.checks.find((check: any) => check.rule === 'Longitud GPU').status, 'UNVERIFIED');
        assert.ok(physicalModernData.advertencias.some((warning: string) => warning.includes('radiador frontal')));
        gpu.lengthMm = previousPhysical.length; cooler.type = previousPhysical.coolerType;
        cpu.tdp = 120; gpu.watts = 320;
        for (const watts of [650, 674, 675, 676]) {
            psu.watts = watts;
            const classic = await post('/api/compatibility/check', { componentIds: selection, budget: 6000000 }, headers);
            const modern = await post('/api/v1/compatibility/validate', { componente_ids: selection }, headers);
            assert.equal(classic.status, 200); assert.equal(modern.status, 200);
            const first: any = (await classic.json() as any).data;
            const second: any = (await modern.json() as any).data;
            const power = first.compatibility.checks.find((check: any) => check.rule === 'Margen de potencia');
            assert.equal(power.status, watts >= 675 ? 'COMPATIBLE' : 'UNVERIFIED');
            assert.equal(second.advertencias.some((warning: string) => warning.includes('80 %')), watts < 675);
        }
        cpu.tdp = null;
        const incomplete = await post('/api/v1/compatibility/validate', { componente_ids: selection }, headers);
        const incompleteData: any = (await incomplete.json() as any).data;
        assert.equal(incompleteData.compatible, false);
        assert.ok(incompleteData.advertencias.some((message: string) => message.includes('fuente tiene suficiente potencia')));
        cpu.tdp = previous.tdp; gpu.watts = previous.gpu; psu.watts = previous.psu;
        assert.equal((await post('/api/v1/compatibility/validate', { componente_ids: ['no-existe'] }, headers)).status, 400);
        // Un CSRF válido no sustituye la sesión necesaria para generar ensambles.
        assert.equal((await post('/api/v1/builds/generate', { presupuesto: 6000000, uso: 'gaming' }, headers)).status, 401);
        assert.equal((await post('/api/v1/builds/mixed', { presupuesto: 6000000, uso: 'gaming', componente_ids_fijos: ['cpu-1'] }, headers)).status, 401);
        const storedSession = [...sessions.values()].find(row => JSON.parse(row.data).csrf === token);
        assert.ok(storedSession);
        storedSession.data = JSON.stringify({ ...JSON.parse(storedSession.data), userId: 'usuario-prueba' });
        Object.defineProperty(prisma, 'user', { value: { findUnique: async () => ({ id: 'usuario-prueba', email: 'prueba@example.invalid', username: 'Prueba', credentialVersion: 0, roles: [] }) }, configurable: true });
        const generated = await post('/api/v1/builds/generate', { presupuesto: 6000000, uso: 'gaming' }, headers);
        assert.equal(generated.status, 200);
        const build: any = (await generated.json() as any).data;
        assert.equal(build.componente_ids.length, 8);
        assert.ok(build.compatibilidad.compatible && build.total <= 6000000);
        assert.equal((await post('/api/v1/builds/generate', { presupuesto: 1, uso: 'gaming' }, headers)).status, 422);
        assert.equal((await post('/api/v1/builds/generate', { presupuesto: -1, uso: 'gaming' }, headers)).status, 400);
        const fixedIds = ['cpu-1', 'gpu-1'];
        const mixed = await post('/api/v1/builds/mixed', { presupuesto: 6000000, uso: 'gaming', componente_ids_fijos: fixedIds }, headers);
        assert.equal(mixed.status, 200);
        const mixedBuild: any = (await mixed.json() as any).data;
        assert.equal(mixedBuild.componente_ids.length, 8);
        assert.ok(fixedIds.every(id => mixedBuild.componente_ids.includes(id)));
        assert.ok(mixedBuild.total <= 6000000);
        assert.equal(mixedBuild.diagnostico.status, 'COMPATIBLE');
        assert.equal((await post('/api/v1/builds/mixed', { presupuesto: 6000000, uso: 'gaming', componente_ids_fijos: [] }, headers)).status, 400);

        // Autoridad económica del servidor: rechaza intentos de manipulación de precios/totales desde el cliente.
        for (const [path, payload] of [
            ['/api/compatibility/check', { componentIds: selection, budget: 4000000, total: 1 }],
            ['/api/compatibility/check', { componentIds: selection, budget: 4000000, prices: { 'cpu-1': 1 } }],
            ['/api/v1/builds/generate', { presupuesto: 6000000, uso: 'gaming', total: 100 }],
            ['/api/v1/builds/mixed', { presupuesto: 6000000, uso: 'gaming', componente_ids_fijos: ['cpu-1'], subtotal: 100 }],
            ['/api/builds', { name: 'Build manipulado', mode: 'manual', budget: 4000000, profile: 'gaming', componentIds: selection, total: 1 }],
        ] as const) {
            assert.equal((await post(path, payload, headers)).status, 400, `${path} debe rechazar manipulación económica`);
        }
        const checkWithSummary = await post('/api/compatibility/check', { componentIds: selection, budget: 4000000, profile: 'gaming' }, headers);
        assert.equal(checkWithSummary.status, 200);
        const checkSummaryData: any = (await checkWithSummary.json() as any).data;
        assert.equal(checkSummaryData.resumenPresupuesto.saldoRestante, 290000);
        assert.equal(checkSummaryData.resumenPresupuesto.exceso, 0);
        assert.equal(checkSummaryData.resumenPresupuesto.estrategiaPerfil.perfil, 'gaming');
    } finally {
        await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        Object.defineProperty(prisma, 'component', { value: originalComponent, configurable: true });
        Object.defineProperty(prisma, 'session', { value: originalSession, configurable: true });
        Object.defineProperty(prisma, 'user', { value: originalUser, configurable: true });
    }
});
