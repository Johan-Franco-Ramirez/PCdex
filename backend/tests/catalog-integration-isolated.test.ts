import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { Component } from '../src/domain.js';
import { catalogResponse } from '../src/modules/catalog/catalog.presenter.js';

test('el catálogo integrado conserva los registros activos y el historial sin deducir equivalencias', () => {
    const document = JSON.parse(readFileSync(new URL('../api/ejemplos/catalogo-verificado.json', import.meta.url), 'utf8'));
    assert.equal(document.components.length, 75);
    assert.equal(new Set(document.components.map((item: Component) => item.id)).size, 75);
    assert.equal(document.fuentes.historialEjemplosPreviosIntegracion.components.length, 8);
    const cpu = document.components.find((item: Component) => item.id === 'cpu-1') as Component;
    assert.ok(cpu);
    const output = catalogResponse(cpu);
    assert.equal(output.links_tiendas.locales[0]?.store, 'Tauret');
    assert.ok(output.referencia_fabricante?.fuenteOficial.startsWith('https://'));
    const different = catalogResponse({ ...cpu, model: 'Variante diferente no verificada' });
    assert.equal(different.links_tiendas.locales.length, 0);
    assert.equal(different.referencia_fabricante, null);
});
