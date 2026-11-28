/* PCdex: Consulta y filtra componentes del catálogo usando Prisma y adapta los resultados para la API. */
import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { ApiError, type Category } from '../../domain.js';
import { fromRow, includeSpecs } from './catalog.repository.js';
import { toMainCatalogResponse } from './catalog.main-adapter.js';
import type { CatalogQuery } from './catalog.schemas.js';
import type { Categoria } from './catalog.types.js';

/** Consulta el catálogo aplicando los filtros y condiciones aceptados por el servicio. */
export async function listarComponentes(category?: Category, nombre?: string) {
    const rows = await prisma.component.findMany({
        where: { active: true, ...(category ? { category } : {}), ...(nombre ? { name: { contains: nombre } } : {}) },
        include: includeSpecs,
        orderBy: { name: 'asc' }
    });
    return rows.map(fromRow);
}

/** Consulta el detalle de una pieza identificada para devolverlo al cliente. */
export async function obtenerComponente(id: string) {
    const row = await prisma.component.findFirst({ where: { id, active: true }, include: includeSpecs });
    if (!row) throw new ApiError(404, 'Componente no encontrado o inactivo.');
    return fromRow(row);
}

const mainToLocal: Record<Categoria, Category> = {
    CPU: 'cpu', GPU: 'gpu', MOTHERBOARD: 'motherboard', RAM: 'ram', STORAGE: 'storage', PSU: 'psu', CASE: 'case', COOLER: 'cooler',
};

/** El contrato histórico de main consulta el mismo catálogo activo de PCdex. */
export async function listarCatalogoMain(query: CatalogQuery) {
    const where: Prisma.ComponentWhereInput = {
        active: true,
        ...(query.categoria ? { category: mainToLocal[query.categoria] } : {}),
        ...(query.marca ? { brand: query.marca } : {}),
        ...(query.q ? { OR: [{ name: { contains: query.q } }, { brand: { contains: query.q } }] } : {}),
        ...(query.precio_min !== undefined || query.precio_max !== undefined ? {
            estimatedPrice: {
                ...(query.precio_min !== undefined ? { gte: new Prisma.Decimal(query.precio_min) } : {}),
                ...(query.precio_max !== undefined ? { lte: new Prisma.Decimal(query.precio_max) } : {}),
            },
        } : {}),
    };
    const [total, rows] = await prisma.$transaction([
        prisma.component.count({ where }),
        prisma.component.findMany({ where, include: includeSpecs, orderBy: { id: 'asc' }, skip: (query.page - 1) * query.limit, take: query.limit }),
    ], { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return { data: rows.map(row => toMainCatalogResponse(fromRow(row))), meta: { page: query.page, limit: query.limit, total, pages: Math.ceil(total / query.limit) } };
}

/** No se infieren equivalencias para IDs que solo existan en la tabla anterior. */
export async function obtenerCatalogoMain(id: string) {
    return toMainCatalogResponse(await obtenerComponente(id));
}
