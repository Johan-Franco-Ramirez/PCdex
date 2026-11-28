import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';

test('rechaza puertos inválidos antes de iniciar el servidor', async () => {
  assert.equal(process.env.PCDEX_SERVER_TEST_ISOLATED, 'yes');
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
    env: { ...process.env, PORT: '70000' }, stdio: 'ignore',
  });
  const [code] = await once(child, 'exit');
  assert.notEqual(code, 0);
});

// El ejecutor debe apuntar exclusivamente a una base temporal de pruebas.
test('el servidor responde y termina limpiamente tras SIGTERM', async () => {
  assert.equal(process.env.PCDEX_SERVER_TEST_ISOLATED, 'yes');
  assert.equal(process.env.DATABASE_URL, process.env.TEST_DATABASE_URL);
  assert.match(new URL(process.env.DATABASE_URL).pathname, /^\/pcdex_test_[a-zA-Z0-9_]+$/);
  const probe = createServer();
  probe.listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const address = probe.address();
  if (!address || typeof address === 'string') throw new Error('No se pudo reservar un puerto temporal.');
  const port = address.port;
  await new Promise((resolve, reject) => probe.close(error => error ? reject(error) : resolve()));
  const child = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
    env: { ...process.env, HOST: '127.0.0.1', PORT: String(port) }, stdio: 'ignore',
  });
  try {
    let ready = false;
    for (let attempt = 0; attempt < 100 && child.exitCode === null; attempt++) {
      try { if ((await fetch(`http://127.0.0.1:${port}/health`)).ok) { ready = true; break; } } catch { /* El servidor aún inicia. */ }
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.equal(ready, true, 'El servidor no respondió a tiempo.');
    const exited = once(child, 'exit');
    child.kill('SIGTERM');
    const [code, signal] = await exited;
    assert.equal(signal, null);
    assert.equal(code, 0);
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
  }
});
