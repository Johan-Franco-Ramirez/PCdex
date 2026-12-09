/* PCdex: Gestiona las operaciones de configuraciones guardadas y aplica controles de propiedad y reglas de negocio. */
import { Prisma } from '@prisma/client';
export { generarBuild } from './builds-generation.service.js';
import { prisma } from '../../config/database.js';
import { ApiError, type Component, type Compatibility, type Profile } from '../../domain.js';
import { object, ids, text, money, profile } from '../../validation.js';
import { compatibility } from '../../compatibility.js';
import { totals } from '../../services.js';
import { includeSpecs, fromRow } from '../catalog/catalog.repository.js';
import { toMainCatalogResponse } from '../catalog/catalog.main-adapter.js';
import { AppError } from '../../shared/errors.js';
import { seleccionarBuildLocal } from './builds.exact.js';
import { generarBodySchema, type GenerarBody } from './builds.schemas.js';
import { assertNoEconomicOverrides, summarizeBudget } from './budget-summary.js';
const includeItems = {
    items: {
        include: {
            component: {
                include: includeSpecs
            }
        }
    }
} as const;
type Row = Prisma.PcBuildGetPayload<{
    include: typeof includeItems;
}>;
/** Transforma el registro de una configuración a la representación utilizada por el servicio. */
export function buildView(row: Row) {
    const snapshots = row.items.map(x => JSON.parse(x.componentSnapshot) as Component);
    const presupuestoVerificable = snapshots.every(item => item.estimatedPrice !== null);
    const subtotalConocido = snapshots.filter(item => item.estimatedPrice !== null)
        .reduce((sum, item) => sum + Math.round(item.estimatedPrice! * 100), 0) / 100;
    const compatibilityView = JSON.parse(row.compatibility) as Compatibility;
    const warningsView = JSON.parse(row.warnings) as string[];
    if (!presupuestoVerificable) {
        const message = 'Presupuesto no verificable: hay componentes sin precio.';
        if (!warningsView.includes(message)) warningsView.push(message);
        if (!compatibilityView.checks.some(check => check.rule === 'Presupuesto' && check.status === 'UNVERIFIED')) {
            compatibilityView.checks.push({ rule: 'Presupuesto', status: 'UNVERIFIED', componentIds: snapshots.filter(item => item.estimatedPrice === null).map(item => item.id), message });
        }
        if (compatibilityView.status === 'COMPATIBLE') compatibilityView.status = 'UNVERIFIED';
    }
    const changes = row.items.flatMap(item => {
        const old = JSON.parse(item.componentSnapshot) as Component, current = fromRow(item.component);
        return [...(!current.active ? [`${current.name}: componente desactivado; puedes conservarlo en este borrador o sustituirlo.`] : []), ...(JSON.stringify({
                ...old, active: true
            }) !== JSON.stringify({
                ...current, active: true
            }) ? [`${current.name}: su precio o ficha han cambiado desde el último guardado.`] : [])];
    });
    return {
        id: row.id, ownerId: row.ownerId, name: row.name, mode: row.mode, budget: Number(row.budget), profile: row.profile, total: presupuestoVerificable ? subtotalConocido : null, subtotal: subtotalConocido, presupuestoVerificable, visibility: row.visibility, componentIds: row.items.map(x => x.componentId), components: snapshots, priceSnapshots: row.items.map(x => ({
            componentId: x.componentId, estimatedPrice: x.priceSnapshot === null ? null : Number(x.priceSnapshot)
        })), compatibility: compatibilityView, warnings: warningsView, changes, resumenPresupuesto: summarizeBudget(snapshots, Number(row.budget), row.profile as Profile), createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(), draft: compatibilityView.status !== 'COMPATIBLE'
    };
}
/** Consulta las configuraciones disponibles para el usuario autorizado. */
export async function listBuilds(ownerId: string) {
    return (await prisma.pcBuild.findMany({
        where: {
            ownerId
        }, include: includeItems, orderBy: {
            updatedAt: 'desc'
        }
    })).map(buildView);
}
/** Obtiene una configuración concreta aplicando las comprobaciones de acceso correspondientes. */
export async function getBuild(id: string, ownerId: string) {
    const row = await prisma.pcBuild.findFirst({
        where: {
            id, ownerId
        }, include: includeItems
    });
    if (!row)
        throw new ApiError(404, 'Configuración no encontrada.');
    return buildView(row);
}
/** Valida y persiste una configuración con sus componentes para el usuario. */
export async function saveBuild(value: unknown, ownerId: string, id?: string, importId?: string) {
    const v = object(value);
    if ('ownerId' in v || 'owner' in v || 'visibility' in v)
        throw new ApiError(400, 'El propietario y la privacidad los determina el servidor.');
    assertNoEconomicOverrides(v);
    const componentIds = ids(v.componentIds), budget = money(v.budget, 'budget'), usage = profile(v.profile), name = text(v.name, 'name', 100);
    if (!['manual', 'automatic', 'mixed'].includes(String(v.mode)))
        throw new ApiError(400, 'Modalidad inválida.');
    return prisma.$transaction(async (tx) => {
        const previous = id ? await tx.pcBuild.findFirst({
            where: {
                id, ownerId
            }, include: {
                items: true
            }
        }) : null;
        if (id && !previous)
            throw new ApiError(404, 'Configuración no encontrada.');
        const rows = await tx.component.findMany({
            where: {
                id: {
                    in: componentIds
                }
            }, include: includeSpecs
        });
        const items = componentIds.map(componentId => {
            const row = rows.find(x => x.id === componentId);
            if (!row || (!row.active && !importId && !previous?.items.some(x => x.componentId === componentId)))
                throw new ApiError(400, `Componente no disponible: ${componentId}`);
            return fromRow(row);
        });
        if (new Set(items.map(x => x.category)).size !== items.length)
            throw new ApiError(400, 'Solo se admite una pieza por categoría.');
        const allowIntegratedGraphics = ['oficina', 'estudio', 'trabajo'].includes(usage) && !items.some(x => x.category === 'gpu');
        const money = totals(items, budget), checks = compatibility(items, { allowIntegratedGraphics });
        const withoutPrice = items.filter(x => x.estimatedPrice === null);
        if (withoutPrice.length) {
            checks.checks.push({ rule: 'Presupuesto', status: 'UNVERIFIED', componentIds: withoutPrice.map(x => x.id), message: 'Presupuesto no verificable: hay componentes sin precio.' });
            if (checks.status === 'COMPATIBLE') checks.status = 'UNVERIFIED';
        }
        if (items.some(x => !x.active))
            checks.checks.push({
                rule: 'Disponibilidad', status: 'UNVERIFIED', componentIds: items.filter(x => !x.active).map(x => x.id), message: 'El borrador conserva piezas desactivadas. Sustitúyelas para una selección actual.'
            });
        if (items.some(x => !x.active) && checks.status === 'COMPATIBLE')
            checks.status = 'UNVERIFIED';
        const data = {
            // El esquema histórico mantiene total como NOT NULL; aquí conserva solo el subtotal conocido.
            // buildView expone total=null cuando alguna pieza no tiene precio y devuelve subtotal por separado.
            name, mode: String(v.mode), budget: new Prisma.Decimal(budget.toFixed(2)), profile: usage, total: new Prisma.Decimal(money.total.toFixed(2)), compatibility: JSON.stringify(checks), warnings: JSON.stringify(money.warnings)
        };
        const detail = items.map(x => ({
            componentId: x.id, category: x.category, priceSnapshot: x.estimatedPrice === null ? null : new Prisma.Decimal(x.estimatedPrice.toFixed(2)), componentSnapshot: JSON.stringify(x)
        }));
        if (previous) {
            await tx.buildItem.deleteMany({
                where: {
                    buildId: previous.id
                }
            });
            return buildView(await tx.pcBuild.update({
                where: {
                    id: previous.id
                }, data: {
                    ...data, items: {
                        create: detail
                    }
                }, include: includeItems
            }));
        }
        return buildView(await tx.pcBuild.create({
            data: {
                ...data, id: importId, ownerId, items: {
                    create: detail
                }
            }, include: includeItems
        }));
    }, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable, maxWait: 10000, timeout: 20000
    });
}
/** Elimina una configuración permitida para el usuario solicitante. */
export async function deleteBuild(id: string, ownerId: string) {
    const result = await prisma.pcBuild.deleteMany({
        where: {
            id, ownerId
        }
    });
    if (!result.count)
        throw new ApiError(404, 'Configuración no encontrada.');
    return {
        id, deleted: true
    };
}

function limitFromEnv(name: string, fallback: number, minimum: number, maximum: number) {
    const raw = process.env[name];
    const value = raw === undefined || raw === '' ? fallback : Number(raw);
    if (!Number.isInteger(value) || value < minimum || value > maximum) throw new AppError(500, 'CONFIGURACION_INVALIDA', 'Los límites de generación no son válidos.');
    return value;
}

/** Contrato de main con búsqueda exacta y el catálogo y motor locales. */
export async function generarBuildMain(input: GenerarBody) {
    const body = generarBodySchema.parse(input);
    const rows = await prisma.$transaction(tx => tx.component.findMany({
        where: { active: true, estimatedPrice: { not: null, lte: new Prisma.Decimal(body.presupuesto.toFixed(2)) } },
        include: includeSpecs, orderBy: [{ category: 'asc' }, { estimatedPrice: 'asc' }, { id: 'asc' }], take: 10001,
    }), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 10000 });
    if (rows.length > 10000) throw new AppError(503, 'CATALOGO_DEMASIADO_GRANDE', 'La búsqueda admite hasta 10000 candidatos; no se truncó el resultado.');
    const result = await seleccionarBuildLocal(rows.map(fromRow), body.presupuesto, body.uso, {
        maxNodos: limitFromEnv('GENERATION_MAX_NODES', 250000, 1, 2000000),
        timeoutMs: limitFromEnv('GENERATION_TIMEOUT_MS', 3000, 50, 30000),
    });
    const budget = new Prisma.Decimal(body.presupuesto.toFixed(2));
    return {
        data: {
            componente_ids: result.componentes.map(item => item.id), componentes: result.componentes.map(toMainCatalogResponse),
            presupuesto: budget.toFixed(2), total: result.total.toFixed(2), restante: budget.sub(result.total).toFixed(2), moneda: 'COP', uso: body.uso,
            ...result.compatibilidad,
        },
        meta: {
            nodos_evaluados: result.nodos,
            criterio: body.uso === 'gaming' ? 'VRAM, núcleos, RAM; empate por menor coste' : body.uso === 'trabajo' ? 'Núcleos, RAM, VRAM; empate por menor coste' : 'Menor coste compatible',
            nota: 'Criterios de especificaciones, no benchmarks. Los precios pueden ser provisionales y no garantizan disponibilidad.',
        },
    };
}
