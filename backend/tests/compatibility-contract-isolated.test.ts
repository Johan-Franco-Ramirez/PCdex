import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { prisma } from '../src/config/database.js';
import { seedData } from '../src/seed-data.js';
import { categories, type Component } from '../src/domain.js';
import { compatibilityRoutes, compatibilityRouter } from '../src/modules/compatibility/compatibility.routes.js';
import { errorHandler } from '../src/shared/error-handler.js';

test('ambos contratos consultan el catálogo local y obtienen el mismo diagnóstico', async () => {
    const rows = seedData().components.map((item: Component) => {
        const specs = Object.fromEntries(Object.entries(item.specs).map(([key, value]) => [key, Array.isArray(value) ? JSON.stringify(value) : value]));
        return { ...item, ...Object.fromEntries(categories.map(category => [category, category === item.category ? { componentId: item.id, ...specs } : null])) };
    });
    const original = prisma.component;
    Object.defineProperty(prisma, 'component', { configurable: true, value: { findMany: async (query: {where: {id: {in: string[]}}}) => rows.filter(row => query.where.id.in.includes(row.id)) } });
    const app = express();
    app.use(express.json());
    app.use('/v1', compatibilityRoutes);
    app.use('/main', compatibilityRouter);
    app.use(errorHandler);
    const server = app.listen(0, '127.0.0.1');
    try {
        await once(server, 'listening');
        const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
        async function compare(ids: string[]) {
            const post = (path: string) => fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ componente_ids: ids }) });
            const [local, main] = await Promise.all([post('/v1/validate'), post('/main')]);
            assert.equal(local.status, 200);
            assert.equal(main.status, 200);
            const localBody = await local.json() as { data: unknown };
            const mainBody = await main.json();
            assert.deepEqual(mainBody, localBody.data);
            return mainBody as { compatible: boolean; errores: string[]; advertencias: string[] };
        }
        const ids = ['cpu-1','gpu-1','motherboard-1','ram-1','storage-1','psu-1','case-1','cooler-1'];
        assert.equal((await compare(ids)).compatible, true);
        const partial = await compare(['cpu-1']);
        assert.equal(partial.compatible, false);
        assert.ok(partial.advertencias.length);
        const cpu = rows.find(row => row.id === 'cpu-1')!;
        assert.ok('cpu' in cpu);
        (cpu.cpu as { socket: string }).socket = 'SOCKET-INCOMPATIBLE';
        assert.ok((await compare(ids)).errores.some(message => /socket/i.test(message)));
        const missing = await fetch(`${base}/main`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ componente_ids: ['id-inexistente'] }) });
        assert.equal(missing.status, 400);
        assert.equal(((await missing.json()) as { error: { codigo: string } }).error.codigo, 'COMPATIBILIDAD_INVALIDA');
        const malformed = await fetch(`${base}/main`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ componente_ids: [] }) });
        assert.equal(malformed.status, 400);
    } finally {
        Object.defineProperty(prisma, 'component', { configurable: true, value: original });
        await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        await prisma.$disconnect();
    }
});
