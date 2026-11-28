import test from 'node:test';
import assert from 'node:assert/strict';
import { compareCatalog } from '../src/modules/catalog/catalog-diff.js';
import { seedData } from '../src/seed-data.js';

test('compara sin mutar, identifica ausencias y bloquea una identidad distinta', () => {
    const current = seedData().components.slice(0, 3);
    const proposed = structuredClone(current.slice(0, 2));
    const first=proposed[0],second=proposed[1],third=current[2];
    assert.ok(first);assert.ok(second);assert.ok(third);
    first.description = 'Descripción diferente';
    if (first.category !== 'cpu') throw new Error('Se esperaba CPU.');
    first.specs.frequencyGHz = 3.8;
    delete first.specs.socket; // La ausencia no propone borrar el socket existente.
    second.model = 'Modelo distinto';
    const added = structuredClone(first);
    added.id = 'pieza-nueva';
    proposed.push(added);
    const before = structuredClone({ current, proposed });
    const result = compareCatalog(current, proposed);
    assert.deepEqual({ current, proposed }, before);
    assert.deepEqual(result.nuevos, ['pieza-nueva']);
    assert.deepEqual(result.identidadDiferente, [second.id]);
    assert.deepEqual(result.soloEnBase, [third.id]);
    assert.ok(result.cambios[0]);
    assert.deepEqual(result.cambios[0].diferencias.map(d => d.campo), ['description', 'specs.frequencyGHz']);
    assert.throws(() => compareCatalog(current, [...proposed, first]), /duplicados/);
});
