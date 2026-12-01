/* PCdex: Genera configuraciones automáticas o mixtas con límites de búsqueda y reglas deterministas. */
import { prisma } from '../../config/database.js';
import { compatibility } from '../../compatibility.js';
import { ApiError, categories, type Category, type Component, type Profile } from '../../domain.js';
import { ids, money, profile } from '../../validation.js';
import { includeSpecs, fromRow } from '../catalog/catalog.repository.js';
import { evaluarBuild } from '../compatibility/compatibility.service.js';

const MAX_CANDIDATOS = 10000;
const MAX_INTENTOS = 100000;
const orden: Category[] = ['cpu', 'motherboard', 'ram', 'gpu', 'psu', 'case', 'storage', 'cooler'];

/** Consulta el catálogo; las piezas fijadas se leen aparte para no excluirlas por el presupuesto restante. */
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
    const unknownPrice = fixedItems.filter(item => item.estimatedPrice === null);
    if (unknownPrice.length)
        throw new ApiError(422, `No se puede verificar el presupuesto: falta el precio de ${unknownPrice.map(item => item.name).join(', ')}.`);

    const fixedCost = fixedItems.reduce((sum, item) => sum + Math.round(item.estimatedPrice! * 100), 0);
    if (fixedCost > limite) throw new ApiError(422, 'El costo de las piezas fijadas ya supera el presupuesto.');
    const remainingBudget = (limite - fixedCost) / 100;
    const rows = await prisma.component.findMany({
        where: { active: true, estimatedPrice: { not: null, lte: remainingBudget } },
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
    const unknownPrice = fixedItems.filter(item => item.estimatedPrice === null);
    if (unknownPrice.length)
        throw new ApiError(422, `No se puede verificar el presupuesto: falta el precio de ${unknownPrice.map(item => item.name).join(', ')}.`);

    const limite = Math.round(presupuestoValido * 100);
    const fixedCost = fixedItems.reduce((sum, item) => sum + Math.round(item.estimatedPrice! * 100), 0);
    if (fixedCost > limite) throw new ApiError(422, 'El costo de las piezas fijadas ya supera el presupuesto.');
    const remainingBudget = (limite - fixedCost) / 100;
    const fixedIdsSet = new Set(idsFijos);
    const items = catalogo.filter(item => item.active && !fixedIdsSet.has(item.id)
        && item.estimatedPrice !== null && item.estimatedPrice <= remainingBudget);
    const lockedByCategory = new Map(fixedItems.map(item => [item.category, item]));
    const prioridad: Category[] = perfil === 'gaming' ? ['gpu', 'cpu'] : perfil === 'diseño' ? ['ram', 'gpu'] : perfil === 'trabajo' ? ['cpu', 'ram'] : ['storage', 'ram'];
    const pools = new Map(orden.map(category => {
        const fixed = lockedByCategory.get(category);
        const pool = fixed ? [fixed] : items.filter(item => item.category === category);
        pool.sort((a, b) => {
            const diferencia = Math.round(a.estimatedPrice! * 100) - Math.round(b.estimatedPrice! * 100);
            return (prioridad.includes(category) ? -diferencia : diferencia) || a.id.localeCompare(b.id);
        });
        return [category, pool];
    }));

    if (categories.some(category => !pools.get(category)?.length)) {
        const message = idsFijos.length
            ? 'No hay suficientes componentes con precio para completar el armado conservando las piezas fijadas.'
            : 'No hay componentes activos con precio dentro del presupuesto para todas las categorías.';
        throw new ApiError(422, message);
    }
    const minimos = orden.map(category => Math.min(...pools.get(category)!.map(item => Math.round(item.estimatedPrice! * 100))));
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
            const nuevoCosto = costo + Math.round(candidato.estimatedPrice! * 100);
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
            ? 'No se encontró una combinación verificable dentro del presupuesto conservando las piezas fijadas. Revisa sus especificaciones o el catálogo disponible.'
            : 'No se encontró una combinación completa verificable dentro del presupuesto con los datos disponibles.';
        throw new ApiError(422, message);
    }
    const resultado = evaluarBuild(componentes);
    const tiposPrecio = new Set(componentes.map(item => item.priceKind));
    const advertencias = [
        ...resultado.advertencias,
        'La selección es una heurística determinista por perfil y precio; un precio mayor no garantiza mayor rendimiento.',
        ...(tiposPrecio.has('DEMO') ? ['La configuración contiene precios demostrativos.'] : []),
        'Los precios del catálogo no son cotizaciones actuales.'
    ];
    return {
        perfil,
        presupuesto: presupuestoValido,
        total: componentes.reduce((sum, item) => sum + Math.round(item.estimatedPrice! * 100), 0) / 100,
        moneda: 'COP' as const,
        componente_ids: componentes.map(item => item.id),
        componente_ids_fijos: idsFijos,
        componentes,
        compatibilidad: resultado,
        diagnostico: compatibility(componentes),
        advertencias
    };
}
