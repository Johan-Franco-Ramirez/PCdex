import test from 'node:test';
import assert from 'node:assert/strict';
import { compareCatalog } from '../src/modules/catalog/catalog-diff.js';
import { seedData } from '../src/seed-data.js';

test('compara sin mutar, identifica ausencias y bloquea una identidad distinta', () => {
    const current = seedData().components.slice(0, 3);
    const proposed = structuredClone(current.slice(0, 2));
    proposed[0].description = 'Descripción diferente';
    if (proposed[0].category !== 'cpu') throw new Error('Se esperaba CPU.');
    proposed[0].specs.frequencyGHz = 3.8;
    delete proposed[0].specs.socket; // La ausencia no propone borrar el socket existente.
    proposed[1].model = 'Modelo distinto';
    const added = structuredClone(proposed[0]);
    added.id = 'pieza-nueva';
    proposed.push(added);
    const before = structuredClone({ current, proposed });
    const result = compareCatalog(current, proposed);
    assert.deepEqual({ current, proposed }, before);
    assert.deepEqual(result.nuevos, ['pieza-nueva']);
    assert.deepEqual(result.identidadDiferente, [proposed[1].id]);
    assert.deepEqual(result.soloEnBase, [current[2].id]);
    assert.deepEqual(result.cambios[0].diferencias.map(d => d.campo), ['description', 'specs.frequencyGHz']);
    assert.throws(() => compareCatalog(current, [...proposed, proposed[0]]), /duplicados/);
});
