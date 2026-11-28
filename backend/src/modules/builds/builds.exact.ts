import { Prisma } from '@prisma/client';
import { setImmediate } from 'node:timers/promises';
import type { Category, Component } from '../../domain.js';
import { AppError } from '../../shared/errors.js';
import { evaluarBuild } from '../compatibility/compatibility.service.js';

type Usage = 'gaming' | 'trabajo' | 'ofimatica';
type Limits = { maxNodos: number; timeoutMs: number };
const order: Category[] = ['cpu', 'motherboard', 'ram', 'gpu', 'psu', 'cooler', 'storage', 'case'];
const positive = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0;

/** Busca el mejor resultado para criterios declarados, sin completar datos ausentes. */
export async function seleccionarBuildLocal(items: Component[], budget: number, usage: Usage, limits: Limits) {
    const limit = new Prisma.Decimal(budget.toFixed(2));
    const scored = usage !== 'ofimatica';
    const eligible = (item: Component) => {
        if (!item.active || item.estimatedPrice === null || !positive(item.estimatedPrice)) return false;
        if (!scored) return true;
        if (item.category === 'cpu') return positive(item.specs.cores);
        if (item.category === 'gpu') return positive(item.specs.vramGB);
        if (item.category === 'ram') return positive(item.specs.capacityGB);
        return true;
    };
    const pools = order.map(category => items.filter(item => item.category === category && eligible(item)).sort((a, b) => a.estimatedPrice! - b.estimatedPrice! || a.id.localeCompare(b.id)));
    const missing = order.filter((_, index) => !pools[index]?.length);
    if (missing.length) throw new AppError(422, 'CATALOGO_INSUFICIENTE', 'Faltan componentes activos con precio y datos necesarios para evaluar los criterios.', { categorias: missing });
    const minimum: Prisma.Decimal[] = Array.from({ length: order.length + 1 }, () => new Prisma.Decimal(0));
    for (let index = order.length - 1; index >= 0; index--) {
        minimum[index] = minimum[index + 1]!.add(new Prisma.Decimal(pools[index]![0]!.estimatedPrice!.toFixed(2)));
    }
    if (minimum[0]!.gt(limit)) throw new AppError(422, 'PRESUPUESTO_INSUFICIENTE', 'Los precios mínimos de las categorías superan el presupuesto.');
    let best: Component[] | undefined;
    let bestTotal = new Prisma.Decimal(0), bestScore: number[] = [], nodes = 0;
    const deadline = Date.now() + limits.timeoutMs;
    const score = (selected: Component[]) => {
        if (!scored) return [];
        const cpu = selected.find(item => item.category === 'cpu');
        const gpu = selected.find(item => item.category === 'gpu');
        const ram = selected.find(item => item.category === 'ram');
        if (cpu?.category !== 'cpu' || gpu?.category !== 'gpu' || ram?.category !== 'ram' || !positive(cpu.specs.cores) || !positive(gpu.specs.vramGB) || !positive(ram.specs.capacityGB)) throw new Error('Faltan datos para puntuar la selección.');
        return usage === 'gaming' ? [gpu.specs.vramGB, cpu.specs.cores, ram.specs.capacityGB] : [cpu.specs.cores, ram.specs.capacityGB, gpu.specs.vramGB];
    };
    const better = (next: number[], total: Prisma.Decimal) => {
        if (!best) return true;
        for (let i = 0; i < next.length; i++) if (next[i] !== bestScore[i]) return next[i]! > bestScore[i]!;
        return total.lt(bestTotal);
    };
    async function visit(index: number, selected: Component[], total: Prisma.Decimal): Promise<void> {
        if (++nodes > limits.maxNodos || Date.now() > deadline) throw new AppError(503, 'BUSQUEDA_LIMITADA', 'La búsqueda alcanzó su límite; no se puede concluir si existe otra combinación.');
        if (nodes % 512 === 0) await setImmediate();
        if (total.add(minimum[index]!).gt(limit)) return;
        if (index === order.length) {
            if (!evaluarBuild(selected).compatible) return;
            const points = score(selected);
            if (better(points, total)) { best = [...selected]; bestTotal = total; bestScore = points; }
            return;
        }
        for (const item of pools[index]!) {
            if (Date.now() > deadline) throw new AppError(503, 'BUSQUEDA_LIMITADA', 'La búsqueda alcanzó su límite de tiempo.');
            const cost = total.add(new Prisma.Decimal(item.estimatedPrice!.toFixed(2)));
            if (cost.add(minimum[index + 1]!).gt(limit)) break;
            const next = [...selected, item];
            if (evaluarBuild(next).errores.length) continue;
            await visit(index + 1, next, cost);
        }
    }
    await visit(0, [], new Prisma.Decimal(0));
    if (!best) throw new AppError(422, 'SIN_COMBINACION_VERIFICABLE', 'No se encontró una combinación completamente verificable con estos datos y presupuesto.');
    return { componentes: best, total: bestTotal, compatibilidad: evaluarBuild(best), nodos: nodes };
}
