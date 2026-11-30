/* PCdex: Coordina la evaluación de compatibilidad de una selección y presenta el resultado conjunto de las reglas. */
import { type Component, type Compatibility, type Status } from './domain.js';
import { evaluateCompatibilityRules, type CompatibilityRuleOptions } from './modules/compatibility/rules.js';

/** Reúne los diagnósticos sin cambiar el contrato consumido por la API. */
/** Evalúa las reglas disponibles para la selección y devuelve sus diagnósticos agrupados. */
export function compatibility(items: Component[], options?: CompatibilityRuleOptions): Compatibility {
    const checks = evaluateCompatibilityRules(items, options);
    const status: Status = checks.some(x => x.status === 'INCOMPATIBLE') ? 'INCOMPATIBLE' : checks.some(x => x.status === 'UNVERIFIED') ? 'UNVERIFIED' : 'COMPATIBLE';
    return { status, checks, scope: 'Solo reglas implementadas y datos de prueba. No verifica versión BIOS, conectores, montaje de radiadores ni todas las dimensiones; confirma con fabricantes.' };
}
