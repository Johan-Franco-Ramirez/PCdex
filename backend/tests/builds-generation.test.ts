import test from 'node:test';
import assert from 'node:assert/strict';
import { prisma } from '../src/config/database.js';
import { categories, type Component } from '../src/domain.js';
import { seedData } from '../src/seed-data.js';
import { generarBuild } from '../src/modules/builds/builds-generation.service.js';

function row(item: Component) {
    const specs = Object.fromEntries(Object.entries(item.specs).map(([key, value]) => [key, Array.isArray(value) ? JSON.stringify(value) : value]));
    return {
        ...item,
        ...Object.fromEntries(categories.map(category => [category, category === item.category ? { componentId: item.id, ...specs } : null]))
    };
}

async function withCatalog(items: Component[], action: () => Promise<void>) {
    const original = prisma.component;
    const rows = items.map(row);
    const component = {
        findMany: async (args: any) => {
            const where = args.where ?? {};
            return rows.filter(candidate =>
                (where.active === undefined || candidate.active === where.active)
                && (!where.id?.in || where.id.in.includes(candidate.id))
                && (!where.estimatedPrice || (candidate.estimatedPrice !== null && candidate.estimatedPrice <= where.estimatedPrice.lte))
            ).slice(0, args.take ?? rows.length);
        }
    };
    Object.defineProperty(prisma, 'component', { value: component, configurable: true });
    try { await action(); }
    finally { Object.defineProperty(prisma, 'component', { value: original, configurable: true }); }
}

test('genera una propuesta automática dentro del presupuesto para los cinco perfiles', async () => {
    const items = seedData().components;
    await withCatalog(items, async () => {
        for (const profile of ['gaming', 'estudio', 'trabajo', 'oficina', 'diseño']) {
            const result = await generarBuild(6_000_000, profile);
            assert.equal(result.perfil, profile);
            assert.equal(result.componentes.length, 8);
            assert.equal(new Set(result.componentes.map(item => item.category)).size, 8);
            assert.ok(result.total !== null && result.total <= result.presupuesto);
            assert.equal(result.diagnostico.status, 'COMPATIBLE');
        }
    });
});

test('valida el presupuesto exacto y la diferencia de un centavo con las piezas fijadas', async () => {
    await withCatalog(seedData().components, async () => {
        const baseline = await generarBuild(6_000_000, 'gaming');
        assert.ok(baseline.total !== null);
        const exactBudget = baseline.total!;
        const fixedIds = baseline.componente_ids;

        const exact = await generarBuild(exactBudget, 'gaming', fixedIds);
        assert.equal(exact.total, exactBudget);
        assert.equal(exact.subtotal_conocido, exactBudget);
        assert.equal(exact.presupuesto_verificable, true);

        const oneCentBelow = Number((exactBudget - 0.01).toFixed(2));
        await assert.rejects(generarBuild(oneCentBelow, 'gaming', fixedIds), /piezas fijadas ya supera el presupuesto/i);

        const oneCentAbove = Number((exactBudget + 0.01).toFixed(2));
        const above = await generarBuild(oneCentAbove, 'gaming', fixedIds);
        assert.equal(above.total, exactBudget);
        assert.equal(above.presupuesto, oneCentAbove);
        assert.ok(above.total <= above.presupuesto);
    });
});
test('la propuesta mixta conserva todos los IDs fijados y completa las ocho categorías', async () => {
    const items = seedData().components;
    const fixedIds = ['cpu-1', 'gpu-1'];
    await withCatalog(items, async () => {
        const result = await generarBuild(6_000_000, 'gaming', fixedIds);
        assert.deepEqual(new Set(result.componente_ids_fijos), new Set(fixedIds));
        assert.ok(fixedIds.every(id => result.componente_ids.includes(id)));
        assert.equal(result.componentes.length, 8);
        assert.equal(new Set(result.componentes.map(item => item.category)).size, 8);
        assert.ok(result.total !== null && result.total <= result.presupuesto);
        assert.equal(result.diagnostico.status, 'COMPATIBLE');
    });
});

test('incluye componentes sin precio y rechaza piezas inactivas, duplicadas por categoría o fuera del presupuesto', async () => {
    const source = seedData().components;
    const missingPrice = source.map(item => item.category === 'cpu' || item.id === 'motherboard-1' ? { ...item, estimatedPrice: null } as Component : item);
    await withCatalog(missingPrice, async () => {
        const automatic = await generarBuild(6_000_000, 'gaming');
        const automaticWithoutPrice = automatic.componentes.find(item => item.category === 'cpu');
        assert.equal(automaticWithoutPrice?.estimatedPrice, null);
        assert.equal(automatic.total, null);
        assert.equal(automatic.presupuesto_verificable, false);
        assert.equal(automatic.diagnostico.status, 'UNVERIFIED');
        assert.ok(automatic.advertencias.includes('Presupuesto no verificable: hay componentes sin precio.'));

        const mixed = await generarBuild(6_000_000, 'gaming', ['motherboard-1']);
        assert.ok(mixed.componente_ids.includes('motherboard-1'));
        assert.equal(mixed.total, null);
        assert.ok(mixed.subtotal_conocido <= mixed.presupuesto);
    });

    const inactive = source.map(item => item.id === 'cpu-1' ? { ...item, active: false } as Component : item);
    await withCatalog(inactive, async () => {
        await assert.rejects(generarBuild(6_000_000, 'gaming', ['cpu-1']), /inexistentes o inactivos/i);
    });

    await withCatalog(source, async () => {
        await assert.rejects(generarBuild(6_000_000, 'gaming', ['cpu-1', 'cpu-2']), /un componente por categoría/i);
        await assert.rejects(generarBuild(1, 'gaming', ['cpu-1']), /supera el presupuesto/i);
        await assert.rejects(generarBuild(6_000_000, 'gaming', ['no-existe']), /inexistentes o inactivos/i);
    });
});
