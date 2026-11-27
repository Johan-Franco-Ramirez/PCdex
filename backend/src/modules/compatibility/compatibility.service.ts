/* PCdex: Busca los componentes solicitados, distingue ausentes o inactivos y convierte los diagnósticos en errores y advertencias. */
import { prisma } from '../../config/database.js';
import { ApiError, type Component } from '../../domain.js';
import { compatibility } from '../../compatibility.js';
import { ids } from '../../validation.js';
import { fromRow, includeSpecs } from '../catalog/catalog.repository.js';

export interface ResultadoValidacion {
    compatible: boolean;
    errores: string[];
    advertencias: string[];
}

// Evalúa los datos ya consultados; no modifica ni consulta la base de datos.
/** Evalúa una selección ya cargada y separa errores de advertencias sin escribir en la base. */
export function evaluarBuild(componentes: Component[]): ResultadoValidacion {
    const errores: string[] = [];
    const advertencias: string[] = [];
    if (new Set(componentes.map(c => c.category)).size !== componentes.length)
        errores.push('Solo se admite un componente por categoría.');
    const checks = compatibility(componentes);
    // Ambas rutas comparten el mismo diagnóstico de potencia y reglas de compatibilidad.
    for (const check of checks.checks) {
        if (check.status === 'INCOMPATIBLE') errores.push(check.message);
        if (check.status === 'UNVERIFIED') advertencias.push(check.message);
    }
    // Una advertencia de reglas sin datos impide declarar compatibilidad comprobada.
    const compatible = errores.length === 0 && advertencias.length === 0;
    advertencias.push('La estimación de potencia es provisional: el TDP no refleja necesariamente el consumo máximo; no se verifican el mínimo recomendado por el fabricante, picos, BIOS, conectores ni todas las dimensiones. Consulta a los fabricantes.');
    return { compatible, errores, advertencias };
}

/** Valida identificadores, carga las piezas disponibles y evalúa sus reglas. */
export async function validarBuild(componenteIds: string[]): Promise<ResultadoValidacion> {
    // Se valida la entrada antes de consultar. Una pieza inactiva se trata como no disponible.
    // La búsqueda se hace en una sola consulta con las relaciones de especificaciones.
    const identificadores = ids(componenteIds);
    if (!identificadores.length) throw new ApiError(400, 'Se requiere al menos un ID de componente.');
    const rows = await prisma.component.findMany({ where: { id: { in: identificadores } }, include: includeSpecs });
    const disponibles = rows.filter(row => row.active);
    const faltantes = identificadores.filter(id => !disponibles.some(row => row.id === id));
    if (faltantes.length) throw new ApiError(400, `Componentes inexistentes o inactivos: ${faltantes.join(', ')}.`);
    return evaluarBuild(disponibles.map(fromRow));
}
