/* PCdex: Genera configuraciones automáticas o mixtas con límites de búsqueda y reglas deterministas. */
import { prisma } from '../../config/database.js';
import { compatibility } from '../../compatibility.js';
import { ApiError, categories, type Category, type Component, type Profile } from '../../domain.js';
import { ids, money, profile } from '../../validation.js';
import { includeSpecs, fromRow } from '../catalog/catalog.repository.js';
import { evaluarBuild } from '../compatibility/compatibility.service.js';
import { summarizeBudget } from './budget-summary.js';

const MAX_CANDIDATOS = 10000;
const MAX_INTENTOS = 100000;
const orden: Category[] = ['cpu', 'motherboard', 'ram', 'gpu', 'psu', 'case', 'storage', 'cooler'];

/** Consulta piezas con precio y sin precio; las fijadas se leen aparte del presupuesto restante. */
export async function generarBuild(presupuesto: number, uso: string, componenteIdsFijos: readonly string[] = []) {
    const presupuestoValido = money(presupuesto, 'presupuesto');
    const perfil = profile(uso);
    const idsFijos = ids([...componenteIdsFijos]);
    const limite = Math.round(presupuestoValido * 100);
    const fixedRows = idsFijos.length
        ? await prisma.component.findMany({ where: { id: { in: idsFijos }, active: true }, include: includeSpecs })
        : [];
    const fixedItems = fixedRows.map(fromRow);
    const missingIds = idsFijos.filter(id => !fixedItems.some(item => item.id === id));
    if (missingIds.length) throw new ApiError(400, `Componentes fijados inexistentes o inactivos: ${missingIds.join(', ')}.`);
    if (new Set(fixedItems.map(item => item.category)).size !== fixedItems.length)
        throw new ApiError(400, 'Solo puedes fijar un componente por categoría.');
    const fixedCost = fixedItems.reduce((sum, item) => sum + (item.estimatedPrice === null ? 0 : Math.round(item.estimatedPrice * 100)), 0);
    if (fixedCost > limite) throw new ApiError(422, 'El costo de las piezas fijadas ya supera el presupuesto.');
    const remainingBudget = (limite - fixedCost) / 100;
    const rows = await prisma.component.findMany({
        where: { active: true, OR: [{ estimatedPrice: { lte: remainingBudget } }, { estimatedPrice: null }] },
        include: includeSpecs,
        orderBy: [{ category: 'asc' }, { name: 'asc' }, { id: 'asc' }],
        take: MAX_CANDIDATOS + 1
    });
    if (rows.length > MAX_CANDIDATOS)
        throw new ApiError(503, 'Hay demasiados candidatos para completar la búsqueda; reduce el presupuesto o pagina el catálogo.');

    return proponerBuild([...rows.map(fromRow), ...fixedItems], presupuestoValido, perfil, idsFijos);
}

/** Motor puro compartido por PCdex AI y la API; permite probar recomendaciones sin acceder a MySQL. */
export function proponerBuild(catalogo: Component[], presupuestoValido: number, perfil: Profile, componenteIdsFijos: readonly string[] = []) {
    const idsFijos = ids([...componenteIdsFijos]);
    const fixedItems = idsFijos.map(id => catalogo.find(item => item.id === id && item.active)).filter((item): item is Component => Boolean(item));
    const missingIds = idsFijos.filter(id => !fixedItems.some(item => item.id === id));
    if (missingIds.length) throw new ApiError(400, `Componentes fijados inexistentes o inactivos: ${missingIds.join(', ')}.`);
    if (new Set(fixedItems.map(item => item.category)).size !== fixedItems.length)
        throw new ApiError(400, 'Solo puedes fijar un componente por categoría.');
    const limite = Math.round(presupuestoValido * 100);
    const fixedCost = fixedItems.reduce((sum, item) => sum + (item.estimatedPrice === null ? 0 : Math.round(item.estimatedPrice * 100)), 0);
    if (fixedCost > limite) throw new ApiError(422, 'El costo de las piezas fijadas ya supera el presupuesto.');
    const remainingBudget = (limite - fixedCost) / 100;
    const fixedIdsSet = new Set(idsFijos);
    const items = catalogo.filter(item => item.active && !fixedIdsSet.has(item.id)
        && (item.estimatedPrice === null || item.estimatedPrice <= remainingBudget));
    const lockedByCategory = new Map(fixedItems.map(item => [item.category, item]));
    const prioridad: Category[] = perfil === 'gaming' ? ['gpu', 'cpu'] : perfil === 'diseño' ? ['ram', 'gpu'] : perfil === 'trabajo' ? ['cpu', 'ram'] : ['storage', 'ram'];
    const pools = new Map(orden.map(category => {
        const fixed = lockedByCategory.get(category);
        const pool = fixed ? [fixed] : items.filter(item => item.category === category);
        pool.sort((a, b) => {
            // Los precios conocidos se ordenan primero; desconocido nunca se interpreta como cero.
            if (a.estimatedPrice === null || b.estimatedPrice === null) {
                if (a.estimatedPrice === null && b.estimatedPrice !== null) return 1;
                if (a.estimatedPrice !== null && b.estimatedPrice === null) return -1;
                return a.id.localeCompare(b.id);
            }
            const diferencia = Math.round(a.estimatedPrice * 100) - Math.round(b.estimatedPrice * 100);
            return (prioridad.includes(category) ? -diferencia : diferencia) || a.id.localeCompare(b.id);
        });
        return [category, pool];
    }));

    if (categories.some(category => !pools.get(category)?.length)) {
        const message = idsFijos.length
            ? 'No hay suficientes componentes activos para completar el armado conservando las piezas fijadas.'
            : 'No hay componentes activos para completar todas las categorías.';
        throw new ApiError(422, message);
    }
    // Esta cota es del subtotal conocido. Una pieza sin precio aporta cero a lo conocido,
    // pero su precio permanece null y hace que el presupuesto final sea no verificable.
    const subtotalConocidoDe = (item: Component) => item.estimatedPrice === null ? 0 : Math.round(item.estimatedPrice * 100);
    const minimos = orden.map(category => Math.min(...pools.get(category)!.map(subtotalConocidoDe)));
    if (minimos.reduce((sum, value) => sum + value, 0) > limite) {
        const message = idsFijos.length
            ? 'El presupuesto restante no alcanza para completar las categorías sin reemplazar las piezas fijadas.'
            : 'El presupuesto es insuficiente para cubrir el precio mínimo de todas las categorías.';
        throw new ApiError(422, message);
    }
    const restantes = Array(orden.length + 1).fill(0) as number[];
    for (let i = orden.length - 1; i >= 0; i--) {
        const next = restantes[i + 1], minimum = minimos[i];
        if (next === undefined || minimum === undefined) throw new Error('Límites de búsqueda incompletos.');
        restantes[i] = next + minimum;
    }

    let intentos = 0;
    let agotado = false;
    const buscar = (indice: number, elegidos: Component[], costo: number): Component[] | undefined => {
        if (indice === orden.length) return evaluarBuild(elegidos).compatible ? elegidos : undefined;
        const categoria = orden[indice], minimoRestante = restantes[indice + 1];
        if (!categoria || minimoRestante === undefined) throw new Error('Límites de búsqueda incompletos.');
        for (const candidato of pools.get(categoria) ?? []) {
            if (++intentos > MAX_INTENTOS) { agotado = true; return undefined; }
            const nuevoCosto = costo + subtotalConocidoDe(candidato);
            if (nuevoCosto + minimoRestante > limite) continue;
            const seleccion = [...elegidos, candidato];
            if (evaluarBuild(seleccion).errores.length) continue;
            const resultado = buscar(indice + 1, seleccion, nuevoCosto);
            if (resultado || agotado) return resultado;
        }
        return undefined;
    };
    const componentes = buscar(0, [], 0);
    if (agotado) throw new ApiError(503, 'La búsqueda alcanzó su límite; no se puede concluir si existe una combinación compatible.');
    if (!componentes) {
        const message = idsFijos.length
            ? 'No se encontró una combinación compatible conservando las piezas fijadas, incluso considerando componentes sin precio.'
            : 'No se encontró una combinación completa compatible, incluso considerando componentes sin precio.';
        throw new ApiError(422, message);
    }
    const resultado = evaluarBuild(componentes);
    const tiposPrecio = new Set(componentes.map(item => item.priceKind));
    const presupuestoVerificable = componentes.every(item => item.estimatedPrice !== null);
    const subtotalConocido = componentes.reduce((sum, item) => sum + (item.estimatedPrice === null ? 0 : Math.round(item.estimatedPrice * 100)), 0) / 100;
    const diagnostico = compatibility(componentes);
    if (!presupuestoVerificable) {
        diagnostico.checks.push({
            rule: 'Presupuesto', status: 'UNVERIFIED', componentIds: componentes.filter(item => item.estimatedPrice === null).map(item => item.id),
            message: 'Presupuesto no verificable: hay componentes sin precio.'
        });
        if (diagnostico.status === 'COMPATIBLE') diagnostico.status = 'UNVERIFIED';
    }
    const advertencias = [
        ...resultado.advertencias,
        'La selección es una heurística determinista por perfil y precio; un precio mayor no garantiza mayor rendimiento.',
        ...(tiposPrecio.has('DEMO') ? ['La configuración contiene precios demostrativos.'] : []),
        'Los precios del catálogo no son cotizaciones actuales.',
        ...(!presupuestoVerificable ? ['Presupuesto no verificable: hay componentes sin precio.'] : [])
    ];
    return {
        perfil,
        presupuesto: presupuestoValido,
        total: presupuestoVerificable ? subtotalConocido : null,
        subtotal_conocido: subtotalConocido,
        presupuesto_verificable: presupuestoVerificable,
        moneda: 'COP' as const,
        componente_ids: componentes.map(item => item.id),
        componente_ids_fijos: idsFijos,
        componentes,
        compatibilidad: resultado,
        diagnostico,
        advertencias,
        resumen_presupuesto: summarizeBudget(componentes, presupuestoValido, perfil)
    };
}
