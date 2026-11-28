import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { prisma } from '../src/config/database.js';
import { categories, labels } from '../src/domain.js';
import { component, id, object } from '../src/validation.js';
import { createComponent } from '../src/modules/catalog/catalog.repository.js';
import { catalogRouter, catalogRoutes } from '../src/modules/catalog/catalog.routes.js';
import { errorHandler } from '../src/shared/error-handler.js';

test('ambos contratos sirven los 75 componentes locales con paginación y filtros', async () => {
    assert.equal(process.env.PCDEX_CATALOG_TEST_ISOLATED, 'yes');
    assert.equal(process.env.DATABASE_URL, process.env.TEST_DATABASE_URL);
    assert.match(new URL(process.env.DATABASE_URL!).pathname, /^\/pcdex_test_[a-zA-Z0-9_]+$/);
    const document = JSON.parse(await readFile('/app/api/ejemplos/catalogo-verificado.json', 'utf8'));
    assert.equal(document.components.length, 75);
    await prisma.category.createMany({ data: categories.map(category => ({ id: category, name: labels[category] })), skipDuplicates: true });
    for (const raw of document.components) {
        const value = object(raw);
        await createComponent(component(value, id(value.id)));
    }
    const app = express();
    app.use('/main', catalogRouter);
    app.use('/v1', catalogRoutes);
    app.use(errorHandler);
    const server = app.listen(0, '127.0.0.1');
    try {
        await once(server, 'listening');
        const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
        const first = await (await fetch(`${base}/main?limit=20&page=1`)).json() as {data: {id: string}[]; meta: {total: number; pages: number}};
        assert.equal(first.meta.total, 75);
        assert.equal(first.meta.pages, 4);
        const rest = await Promise.all([2,3,4].map(async page => (await (await fetch(`${base}/main?limit=20&page=${page}`)).json() as {data: {id: string}[]}).data));
        assert.equal(new Set([...first.data, ...rest.flat()].map(item => item.id)).size, 75);
        const filtered = await (await fetch(`${base}/main?categoria=CPU&q=Ryzen&limit=100`)).json() as {data: {categoria: string; nombre: string}[]};
        assert.ok(filtered.data.length);
        assert.ok(filtered.data.every(item => item.categoria === 'CPU' && /Ryzen/i.test(item.nombre)));
        const main = await (await fetch(`${base}/main/cpu-1`)).json() as {data: Record<string, any>};
        const local = await (await fetch(`${base}/v1/cpu-1`)).json() as {data: Record<string, any>};
        assert.equal(main.data.nombre, local.data.name);
        assert.equal(main.data.priceKind, local.data.priceKind);
        assert.deepEqual(main.data.specs, local.data.specs);
        assert.deepEqual(main.data.links_tiendas, local.data.links_tiendas);
        assert.deepEqual(main.data.referencia_fabricante, local.data.referencia_fabricante);
        const byBrand = await (await fetch(`${base}/main?marca=${encodeURIComponent(main.data.marca)}&limit=100`)).json() as {data: {marca: string}[]};
        assert.ok(byBrand.data.length);
        assert.ok(byBrand.data.every(item => item.marca === main.data.marca));
        if (main.data.precio !== null) {
            const byPrice = await (await fetch(`${base}/main?precio_min=${main.data.precio}&precio_max=${main.data.precio}&limit=100`)).json() as {data: {id: string; precio: string}[]};
            assert.ok(byPrice.data.some(item => item.id === 'cpu-1'));
            assert.ok(byPrice.data.every(item => item.precio === main.data.precio));
        }
        const gpu = await (await fetch(`${base}/main/gpu-1`)).json() as {data: {tarjetaGrafica: Record<string, unknown>}};
        assert.equal('tdp' in gpu.data.tarjetaGrafica, false);
        assert.equal((await fetch(`${base}/main/id-inexistente`)).status, 404);
        assert.equal((await fetch(`${base}/main?limit=101`)).status, 400);
    } finally {
        await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        await prisma.$disconnect();
    }
});
