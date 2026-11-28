import test from 'node:test';
import assert from 'node:assert/strict';
import { seedData } from '../src/seed-data.js';
import { toMainCatalogResponse } from '../src/modules/catalog/catalog.main-adapter.js';

test('el adaptador conserva las ocho categorías y no inventa especificaciones', () => {
    const data = seedData().components;
    const expected = new Map([['cpu','CPU'],['gpu','GPU'],['motherboard','MOTHERBOARD'],['ram','RAM'],['storage','STORAGE'],['psu','PSU'],['case','CASE'],['cooler','COOLER']]);
    for (const [category, name] of expected) {
        const item = data.find(component => component.category === category)!;
        const result = toMainCatalogResponse(item);
        assert.equal(result.id, item.id);
        assert.equal(result.nombre, item.name);
        assert.equal(result.categoria, name);
        assert.deepEqual(result.specs, item.specs);
        assert.equal(result.precio, item.estimatedPrice === null ? null : item.estimatedPrice.toFixed(2));
        assert.equal(result.priceKind, item.priceKind);
        const details = result as typeof result & Record<string, unknown>;
        if (category === 'gpu') { assert.ok(details.tarjetaGrafica); assert.equal('tdp' in (details.tarjetaGrafica as object), false); }
        if (category === 'case') { assert.ok(details.gabinete); assert.equal('formato' in (details.gabinete as object), false); }
    }
});
