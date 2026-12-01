import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { assertCurrentMigrationHistorySafe, assertMigrationHistorySafe } from '../scripts/migration-safety.js';

test('permite los dos historiales revisados y bloquea nuevas migraciones sin revisar', () => {
    const main = '20261111000100_mysql_inicial';
    const local = '202611120001_mysql_initial';
    const reviewed = [
        main,
        '20261111000200_cuentas_y_ensambles',
        '20261111000300_google_login',
        '20261111000400_google_reauth',
        local,
        '20261112000100_verificacion_correo',
        '20261117000100_codigo_corto_verificacion_correo',
        '202611180001_google_identity',
        '202611250001_favoritos',
        '202611250002_google_reauth',
        '202611250003_google_sin_clave',
        '202611250004_version_credenciales',
    ];
    assert.doesNotThrow(() => assertMigrationHistorySafe([main]));
    assert.doesNotThrow(() => assertMigrationHistorySafe([local]));
    assert.doesNotThrow(() => assertMigrationHistorySafe(reviewed));
    assert.throws(() => assertMigrationHistorySafe([...reviewed, '202611280001_new_change']), /sin revisar/);
    assert.doesNotThrow(() => assertCurrentMigrationHistorySafe());
});

test('las migraciones aplicadas no se alteran en futuros merges', () => {
    const expected: Record<string, string> = {
        '20261111000100_mysql_inicial': '21832335ad23520cf1dbfda1e69573b0e8094bc0824df1dfe02d9bc14e16ea9c',
        '20261111000200_cuentas_y_ensambles': '46b966959b2d72fbf5fc9f4371386f5fff441a4fe22d8ac10adfd9759f51693e',
        '20261111000300_google_login': '549f2ffc274b56e6b3496345904d0218db0e7824f83875a70b0db00be2aebc9f',
        '20261111000400_google_reauth': '5f151f9afd156707802c172669f86a56e7781ad8d141117fd39f7bf646150868',
        '20261112000100_verificacion_correo': '223eaf5042253608396f8488e96272100b923f1ed4a9cbe93b8827b7be1930cf',
        '202611120001_mysql_initial': '9bb58354a90db2371116601d3206e5475645af2fd3a57a542a8ab5f09bdb8e5d',
        '20261117000100_codigo_corto_verificacion_correo': 'da320995b89199c8d35d0fa4e83dadd80721531b6bc539fbce9a2069190be72c',
        '202611180001_google_identity': 'cde3747ef3a55ade6bf5edf6a66acef9bbacbf09b62aaab88c2cb86eee3ef23f',
        '202611250001_favoritos': '64525af2685bf58c1bec786d3eb9ef2f07ae3552a7ad29a7b0a75614c3fc127b',
        '202611250002_google_reauth': 'dfbfa7376daccc327801ae97c98e1594aa55e3e69107307016d815f3b548df8f',
        '202611250003_google_sin_clave': '7e9f5435cdeb77d08316baffa9d895b7bc6b13afcf162301869f138efc03af36',
        '202611250004_version_credenciales': 'ac1690c91022d7d62269bcfe94c7bf08c81d658aacb803bb4429f66f0884c95d',
        '202611280001_chatbot_conversaciones': 'b5998050e6d59e9ce231bdb3c1a8cbf8ebd53b41777f26088ddba722fda9e8ae',
    };
    for (const [name, hash] of Object.entries(expected)) {
        const sql = readFileSync(new URL(`../prisma/migrations/${name}/migration.sql`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
        assert.equal(createHash('sha256').update(sql).digest('hex'), hash, `La migración ${name} cambió: crear una nueva migración y revisar el historial.`);
    }
});
