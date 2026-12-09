// PCdex: Cubre los escenarios críticos de presupuesto, centavos, impacto y perfiles sin abrir sockets.
import test from 'node:test';
import assert from 'node:assert/strict';
import { seedData } from '../src/seed-data.js';
import { money } from '../src/validation.js';
import { assertNoEconomicOverrides, compareSelectionImpact, summarizeBudget } from '../src/modules/builds/budget-summary.js';
import { proponerBuild } from '../src/modules/builds/builds-generation.service.js';

test('reglas de presupuesto: válidos, cero, negativos, no numéricos, límites, redondeos, perfiles y desconocidos', () => {
    const catalog = seedData().components;
    const baselineIds = ['cpu-1', 'gpu-1', 'motherboard-1', 'ram-1', 'storage-1', 'psu-1', 'case-1', 'cooler-1'];
    const items = catalog.filter(item => baselineIds.includes(item.id));

    // 1. Presupuesto válido y 7. Presupuesto exacto
    const exactTotal = 3_710_000;
    const exactSummary = summarizeBudget(items, exactTotal, 'gaming');
    assert.equal(exactSummary.total, exactTotal);
    assert.equal(exactSummary.saldoRestante, 0);
    assert.equal(exactSummary.exceso, 0);
    assert.equal(exactSummary.porcentajeUtilizado, 100);
    assert.equal(exactSummary.estadoEconomico, 'DENTRO_DEL_PRESUPUESTO');
    assert.equal(exactSummary.estrategiaPerfil?.tipo, 'PRIORIDAD_DETERMINISTA');

    // 2, 3, 4. Cero, negativo, no numérico y límite máximo excedido
    assert.throws(() => money(0, 'presupuesto'), /mayor que cero/i);
    assert.throws(() => money(-50000, 'presupuesto'), /mayor que cero/i);
    assert.throws(() => money('4000000', 'presupuesto'), /numérico/i);
    assert.throws(() => money(Number.NaN, 'presupuesto'), /numérico/i);
    assert.throws(() => money(1e12 + 1, 'presupuesto'), /mayor que cero/i);

    // 5, 6, 10. Mínimo, máximo permitido y precisión en centavos (sin deriva de punto flotante)
    assert.equal(money(0.01, 'presupuesto'), 0.01);
    assert.equal(money(1e12, 'presupuesto'), 1e12);
    assert.throws(() => money(100.129, 'presupuesto'), /dos decimales/i);
    const centItems = items.map((item, idx) => ({ ...item, estimatedPrice: idx === 0 ? 100.1 : idx === 1 ? 200.2 : 100 }));
    const centSummary = summarizeBudget(centItems, 900.3);
    assert.equal(centSummary.total, 900.3);
    assert.equal(centSummary.saldoRestante, 0);
    assert.equal(centSummary.exceso, 0);

    // 8 y 9. Presupuesto insuficiente y exceso
    const exceeded = summarizeBudget(items, 3_000_000, 'gaming');
    assert.equal(exceeded.total, 3_710_000);
    assert.equal(exceeded.saldoRestante, -710_000);
    assert.equal(exceeded.exceso, 710_000);
    assert.equal(exceeded.estadoEconomico, 'EXCEDIDO');

    // 11. Precio desconocido (null) nunca se convierte en cero
    const withNull = items.map(item => item.id === 'cpu-1' ? { ...item, estimatedPrice: null } : item);
    const nullSummary = summarizeBudget(withNull, 4_000_000, 'gaming');
    assert.equal(nullSummary.total, null);
    assert.equal(nullSummary.presupuestoVerificable, false);
    assert.equal(nullSummary.subtotalConocido, 2_910_000);
    assert.equal(nullSummary.saldoRestante, null);
    assert.equal(nullSummary.exceso, null);
    assert.equal(nullSummary.componentesSinPrecio, 1);
    assert.deepEqual(nullSummary.idsSinPrecio, ['cpu-1']);
    assert.equal(nullSummary.estadoEconomico, 'NO_VERIFICABLE');

    // 12–16. Los cinco perfiles en proponerBuild
    for (const profile of ['gaming', 'oficina', 'estudio', 'trabajo', 'diseño'] as const) {
        const proposal = proponerBuild(catalog, 6_000_000, profile);
        assert.equal(proposal.perfil, profile);
        assert.equal(proposal.resumen_presupuesto.estrategiaPerfil?.perfil, profile);
        assert.ok(proposal.total !== null && proposal.total <= proposal.presupuesto);
    }

    // 17, 18, 19. Cambio a pieza más costosa, más económica y eliminación
    const baseGpuPrice = items.find(item => item.category === 'gpu')!.estimatedPrice!;
    const priciestGpu = catalog
        .filter(item => item.category === 'gpu' && item.estimatedPrice !== null && item.estimatedPrice > baseGpuPrice)
        .sort((a, b) => b.estimatedPrice! - a.estimatedPrice!)[0]!;
    const replacedExpensive = items.map(item => item.category === 'gpu' ? priciestGpu : item);
    const impactUp = compareSelectionImpact(items, replacedExpensive, 4_000_000);
    assert.equal(impactUp.diferencia, priciestGpu.estimatedPrice! - baseGpuPrice);
    assert.ok(impactUp.diferencia! > 0);

    const impactDown = compareSelectionImpact(replacedExpensive, items, 4_000_000);
    assert.equal(impactDown.diferencia, baseGpuPrice - priciestGpu.estimatedPrice!);
    assert.ok(impactDown.diferencia! < 0);

    const removedCpu = items.filter(item => item.category !== 'cpu');
    const impactRemoved = compareSelectionImpact(items, removedCpu, 4_000_000);
    assert.equal(impactRemoved.diferencia, -800_000);

    // 20. Guardia de autoridad del servidor frente a campos manipulados
    assert.throws(() => assertNoEconomicOverrides({ total: 1 }), /exclusivamente el servidor/i);
    assert.throws(() => assertNoEconomicOverrides({ estimatedPrice: 100 }), /exclusivamente el servidor/i);
    assert.throws(() => assertNoEconomicOverrides({ prices: { 'cpu-1': 1 } }), /exclusivamente el servidor/i);

    // 21. Barras individuales por las 8 categorías, exceso real (> 100%) y estados vacíos/desconocidos
    assert.equal(exactSummary.barrasCategorias?.length, 8);
    assert.equal(exactSummary.barrasCategorias?.find(b => b.categoria === 'gpu')?.esPrioritaria, true);
    assert.equal(exactSummary.barrasCategorias?.find(b => b.categoria === 'gpu')?.prioridadOrden, 1);

    assert.ok(exceeded.porcentajeUtilizado !== null && exceeded.porcentajeUtilizado > 120);
    assert.equal(exceeded.barrasCategorias?.length, 8);

    const cpuNullBar = nullSummary.barrasCategorias?.find(b => b.categoria === 'cpu');
    assert.equal(cpuNullBar?.estadoPrecio, 'DESCONOCIDO');
    assert.equal(cpuNullBar?.porcentajeDelPresupuesto, null);

    const partialNoGpu = items.filter(item => item.category !== 'gpu' && item.category !== 'cooler');
    const officePartial = summarizeBudget(partialNoGpu, 4_000_000, 'oficina');
    const gpuEmptyBar = officePartial.barrasCategorias?.find(b => b.categoria === 'gpu');
    assert.equal(gpuEmptyBar?.seleccionado, false);
    assert.equal(gpuEmptyBar?.opcional, true);
    assert.equal(gpuEmptyBar?.porcentajeDelPresupuesto, 0);
});
