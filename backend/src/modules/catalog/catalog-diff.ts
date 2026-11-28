import type { Component } from '../../domain.js';

type Difference = { campo: string; actual: unknown; ejemplo: unknown };
type DifferenceRow = { id: string; diferencias: Difference[] };
const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toUpperCase();

/** Describe diferencias por ID sin escribir, decidir ganadores ni modificar sus entradas. */
export function compareCatalog(current: Component[], proposed: Component[]) {
    const existing = new Map(current.map(item => [item.id, item]));
    const proposedIds = new Set(proposed.map(item => item.id));
    if (existing.size !== current.length || proposedIds.size !== proposed.length) throw new Error('Hay IDs duplicados.');
    const nuevos: string[] = [];
    const identidadDiferente: string[] = [];
    const cambios: DifferenceRow[] = [];
    for (const item of proposed) {
        const previous = existing.get(item.id);
        if (!previous) { nuevos.push(item.id); continue; }
        if (previous.category !== item.category || normalize(previous.name) !== normalize(item.name)
            || normalize(previous.brand) !== normalize(item.brand) || normalize(previous.model) !== normalize(item.model)) {
            identidadDiferente.push(item.id);
            continue;
        }
        const differences: Difference[] = [];
        const compare = (campo: string, actual: unknown, ejemplo: unknown) => {
            if (JSON.stringify(actual ?? null) !== JSON.stringify(ejemplo ?? null))
                differences.push({ campo, actual: actual ?? null, ejemplo: ejemplo ?? null });
        };
        for (const key of ['description', 'image', 'estimatedPrice', 'priceSource', 'priceReferenceDate', 'priceKind', 'currency', 'active'] as const)
            compare(key, previous[key], item[key]);
        const before = previous.specs as Record<string, unknown>;
        const after = item.specs as Record<string, unknown>;
        // Un campo ausente en el ejemplo no significa que se deba borrar en la base.
        for (const key of Object.keys(after).sort()) compare(`specs.${key}`, before[key], after[key]);
        if (differences.length) cambios.push({ id: item.id, diferencias: differences });
    }
    return {
        resumen: { existentes: current.length, ejemplos: proposed.length, nuevos: nuevos.length, identidadDiferente: identidadDiferente.length, conDiferencias: cambios.length },
        nuevos, identidadDiferente, cambios,
        soloEnBase: current.filter(item => !proposedIds.has(item.id)).map(item => item.id)
    };
}
