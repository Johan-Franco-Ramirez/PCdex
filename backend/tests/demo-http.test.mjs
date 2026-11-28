// PCdex: Comprueba por HTTP los escenarios definidos para el módulo de demostración.
import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { demoRoutes } from '../src/modules/demo/demo.routes.ts';

test('datos de demostración se sirven desde el backend sin consultar la base', async () => {
  const app = express();
  app.use('/api/demo', demoRoutes);
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise(resolve => server.once('listening', resolve));
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/demo`);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.data.offers.length, 4);
    assert.equal(body.data.benchmarks.length, 3);
    assert.equal(body.data.offers[0].componentId, 'CPU-0042');
  } finally { await new Promise(resolve => server.close(resolve)); }
});
