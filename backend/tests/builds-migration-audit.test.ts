import test from 'node:test';
import assert from 'node:assert/strict';
import { auditMainBuilds, type BuildAuditMappings } from '../src/modules/migration-audit/builds-audit.js';

test('la auditoría detecta conflictos sin inventar datos ni devolver identidades', () => {
    const mappings: BuildAuditMappings = {
        users:new Map([['u1','local-user']]),
        components:new Map([['c1','local-cpu'], ['c2','other-cpu']]),
        builds:new Map([['b1','local-build'], ['b2','local-build']]),
        destinationUsers:new Set(['local-user']),
        destinationComponents:new Map([['local-cpu','cpu'], ['other-cpu','cpu']]),
        destinationBuilds:new Set(['local-build']),
    };
    const summary = auditMainBuilds([
        {id:'b1',ownerId:'u1',name:'Uno',budget:'1200.00',componentIds:['c1','c2']},
        {id:'b2',ownerId:'unknown',name:'x'.repeat(101),budget:null,componentIds:['missing']},
    ], mappings);
    assert.equal(summary.total, 2);
    assert.equal(summary.requierenRevision, 2);
    assert.equal(summary.motivos.metadatos_historicos_ausentes, 2);
    assert.equal(summary.motivos.id_ensamble_duplicado, 2);
    assert.equal(summary.motivos.ensamble_destino_existe, 2);
    assert.equal(summary.motivos.piezas_repetidas_o_categoria_duplicada, 1);
    assert.equal(summary.motivos.usuario_sin_equivalencia, 1);
    assert.equal(summary.motivos.componente_sin_equivalencia, 1);
    assert.equal(summary.motivos.nombre_incompatible, 1);
    assert.equal(summary.motivos.presupuesto_no_representable, 1);
    assert.doesNotMatch(JSON.stringify(summary), /local-user|local-cpu|local-build|unknown/);
});

test('la auditoría de una fuente vacía no modifica las equivalencias', () => {
    const mappings: BuildAuditMappings = {users:new Map(),components:new Map(),builds:new Map(),destinationUsers:new Set(),destinationComponents:new Map(),destinationBuilds:new Set()};
    assert.deepEqual(auditMainBuilds([], mappings), {total:0, requierenRevision:0, motivos:{}});
    assert.equal(mappings.users.size, 0);
});

test('dos cuentas o piezas distintas no deben compartir destino silenciosamente', () => {
    const mappings: BuildAuditMappings = {
        users:new Map([['u1','same'],['u2','same']]),
        components:new Map([['c1','same-piece'],['c2','same-piece']]),
        builds:new Map([['b1','one'],['b2','two']]),
        destinationUsers:new Set(['same']), destinationComponents:new Map([['same-piece','cpu']]), destinationBuilds:new Set(),
    };
    const summary = auditMainBuilds([
        {id:'b1',ownerId:'u1',name:'Uno',budget:'1.00',componentIds:['c1']},
        {id:'b2',ownerId:'u2',name:'Dos',budget:'1.00',componentIds:['c2']},
    ], mappings);
    assert.equal(summary.motivos.usuarios_comparten_destino, 2);
    assert.equal(summary.motivos.componentes_comparten_destino, 2);
});
