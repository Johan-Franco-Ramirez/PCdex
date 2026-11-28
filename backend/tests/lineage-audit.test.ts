import test from 'node:test';
import assert from 'node:assert/strict';
import { auditLineages, type LineageSnapshot } from '../src/modules/migration-audit/lineage-audit.js';

test('la auditoría cuenta colisiones sin mostrar correos, identidades o IDs', () => {
    const local: LineageSnapshot = { users: [{id:'a',email:'ejemplo@example.invalid',googleId:'google-id'}], components:[{id:'cpu-1',category:'cpu'}], favorites:1,builds:2,sessions:1 };
    const main: LineageSnapshot = { users: [{id:'otro',email:' EJEMPLO@example.invalid ',googleId:'google-id'},{id:'a',email:'otro@example.invalid',googleId:null}], components:[{id:'cpu-1',category:'CPU'},{id:'x'.repeat(61),category:'desconocida'}], favorites:3,builds:4,sessions:0 };
    const report = auditLineages(local, main);
    assert.deepEqual(report.review, {sharedEmails:1,sameIdDifferentEmail:1,sharedGoogleIdentities:1,sharedComponentIds:1,componentIdsOver60Characters:1,usernamesOver80Characters:0,unknownCategories:1});
    assert.equal(report.sessionsRequireSeparateStrategy, true);
    const output = JSON.stringify(report);
    assert.doesNotMatch(output, /example\.invalid|google-id|cpu-1/);
});
