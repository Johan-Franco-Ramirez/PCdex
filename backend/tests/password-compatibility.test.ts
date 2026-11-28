import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, scryptSync } from 'node:crypto';
import { verifyCompatiblePassword } from '../src/modules/auth/password-compatibility.js';

test('verifica las huellas de main y de la versión local y rechaza formatos inválidos', async () => {
    const salt = randomBytes(16).toString('hex');
    const hash = scryptSync('Clave-ficticia-123', salt, 64).toString('hex');
    assert.equal(await verifyCompatiblePassword('Clave-ficticia-123', `${salt}:${hash}`), true);
    assert.equal(await verifyCompatiblePassword('Clave-ficticia-123', `scrypt:${salt}:${hash}`), true);
    assert.equal(await verifyCompatiblePassword('clave-distinta', `scrypt:${salt}:${hash}`), false);
    assert.equal(await verifyCompatiblePassword('clave', `otro:${salt}:${hash}`), false);
    assert.equal(await verifyCompatiblePassword('clave', `${salt}:${hash.slice(0, -2)}`), false);
    assert.equal(await verifyCompatiblePassword('a'.repeat(129), `${salt}:${hash}`), false);
});
