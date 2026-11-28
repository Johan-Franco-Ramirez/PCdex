import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertCurrentMigrationHistorySafe, assertMigrationHistorySafe } from '../scripts/migration-safety.js';

test('bloquea únicamente la coexistencia de ambos historiales iniciales', () => {
    const main = '20261111000100_mysql_inicial';
    const local = '202611120001_mysql_initial';
    assert.doesNotThrow(() => assertMigrationHistorySafe([main]));
    assert.doesNotThrow(() => assertMigrationHistorySafe([local]));
    assert.throws(() => assertMigrationHistorySafe([main, local]), /no se modificó la base de datos/);
    assert.throws(() => assertCurrentMigrationHistorySafe(), /historiales de migración/);
});
