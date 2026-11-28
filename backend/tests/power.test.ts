// PCdex: Comprueba el cálculo orientativo de potencia y sus entradas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { estimatePower } from '../src/modules/compatibility/power.js';
import { compatibility } from '../src/compatibility.js';
import { seedData } from '../src/seed-data.js';

test('potencia: umbral, valores próximos y datos faltantes', () => {
  assert.equal(estimatePower(120, 320, 674)?.meetsEstimate, false);
  assert.equal(estimatePower(120, 320, 675)?.meetsEstimate, true);
  assert.equal(estimatePower(120, 320, 676)?.meetsEstimate, true);
  assert.equal(estimatePower(120, 320, 650)?.recommendedWatts, 675);
  assert.equal(estimatePower(undefined, 320, 675), null);
  assert.equal(estimatePower(120, undefined, 675), null);
  assert.equal(estimatePower(120, 320, undefined), null);
  assert.equal(estimatePower(120, 320, 0), null);
});

test('una estimación favorable recuerda que no se verificó el mínimo del fabricante', () => {
  const data = seedData();
  const items = data.components.filter(item => ['cpu-1', 'gpu-1', 'psu-3'].includes(item.id));
  const power = compatibility(items).checks.find(check => check.rule === 'Margen de potencia')!;
  assert.equal(power.status, 'COMPATIBLE');
  assert.match(power.message, /no se han verificado el mínimo recomendado por el fabricante/i);
});

test('refrigeración líquida no usa el límite de altura de un disipador de aire', () => {
  const data = seedData();
  const cooler = data.components.find(item => item.id === 'cooler-1')!;
  const box = data.components.find(item => item.id === 'case-1')!;
  assert.equal(cooler.category, 'cooler');
  assert.equal(box.category, 'case');
  const get = () => compatibility([cooler, box]).checks.find(check => check.rule === 'Altura del refrigerador')!;
  cooler.specs.type = 'Liquid (AIO)'; cooler.specs.heightMm = 10;
  assert.equal(get().status, 'UNVERIFIED');
  cooler.specs.heightMm = 999;
  assert.equal(get().status, 'UNVERIFIED');
  cooler.specs.type = 'Air'; cooler.specs.heightMm = box.specs.maxCoolerHeightMm;
  assert.equal(get().status, 'COMPATIBLE');
  cooler.specs.heightMm = box.specs.maxCoolerHeightMm! + 1;
  assert.equal(get().status, 'INCOMPATIBLE');
  delete cooler.specs.type;
  assert.equal(get().status, 'UNVERIFIED');
});

test('el recomendador busca otra fuente si la más barata requiere revisión', async () => {
  const { recommend } = await import('../src/services.js');
  const result = recommend({ budget: 10000000, profile: 'gaming', componentIds: ['CPU-0042', 'GPU-0001'] }, seedData());
  assert.equal(result.compatibility.status, 'COMPATIBLE');
  assert.ok(result.componentIds.includes('psu-3'));
});
