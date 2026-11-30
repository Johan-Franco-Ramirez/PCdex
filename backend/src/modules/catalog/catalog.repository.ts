/* PCdex: Adapta filas y relaciones Prisma al dominio y concentra las operaciones de lectura y escritura del catálogo. */
import { Prisma, type Component as Row } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { ApiError, type Component, type Category } from '../../domain.js';
import { component as validateComponent, fields } from '../../validation.js';
export const includeSpecs = {
    cpu: true, gpu: true, motherboard: true, ram: true, storage: true, psu: true, case: true, cooler: true
} as const;
type FullRow = Prisma.ComponentGetPayload<{
    include: typeof includeSpecs;
}>;
const listFields = new Set(['supportedGenerations', 'storageInterfaces', 'supportedFormFactors', 'sockets']);
/** Convierte una fila de Prisma y su relación de especificaciones a un componente validado del dominio. */
export function fromRow(row: FullRow): Component {
    // La categoría selecciona la relación 1:1 correspondiente: CPU, GPU, RAM, etc.
    // Prisma puede devolver esa relación como null si faltan especificaciones.
    const detail = row[row.category as Category];
    const specs: Record<string, unknown> = {};
    if (detail)
        for (const [key, value] of Object.entries(detail))
            if (key !== 'componentId' && value !== null)
                specs[key] = listFields.has(key) ? JSON.parse(String(value)) : value;
    return validateComponent({
        ...row, estimatedPrice: row.estimatedPrice === null ? null : Number(row.estimatedPrice), specs
    }, row.id);
}
/** Adapta las especificaciones del dominio a los valores que admite la relación Prisma. */
export function specInput(component: Component): Record<string, unknown> {
    // Las listas se guardan como JSON en columnas de texto; el resto conserva su valor.
    return Object.fromEntries(Object.keys(fields[component.category]).map(k => {
        const v = (component.specs as Record<string, unknown>)[k];
        return [k, v === undefined ? null : Array.isArray(v) ? JSON.stringify(v) : v];
    }));
}
/** Prepara campos comunes y la relación de categoría para escribir un componente con Prisma. */
export function baseInput(item: Component) {
    // El precio se convierte a Decimal para no depender de aritmética binaria en MySQL.
    const { specs: _, category, ...base } = item;
    return {
        ...base, image: item.image ?? null, estimatedPrice: item.estimatedPrice === null ? null : new Prisma.Decimal(item.estimatedPrice.toFixed(2)), categoryRecord: {
            connect: {
                id: category
            }
        }
    };
}
/** Consulta los componentes con sus especificaciones y los adapta al dominio. */
export async function listComponents() {
    return (await prisma.component.findMany({
        include: includeSpecs, orderBy: {
            id: 'asc'
        }
    })).map(fromRow);
}
/** Consulta componentes filtrados y paginados directamente en MySQL. */
export async function queryComponentsPage(options: {
    active: boolean;
    category?: Category;
    q?: string;
    page: number;
    limit: number;
}) {
    const where: Prisma.ComponentWhereInput = {
        active: options.active,
        ...(options.category ? { category: options.category } : {}),
        ...(options.q ? {
            OR: [
                { name: { contains: options.q } },
                { brand: { contains: options.q } },
                { model: { contains: options.q } },
            ],
        } : {}),
    };
    const [total, rows] = await Promise.all([
        prisma.component.count({ where }),
        prisma.component.findMany({
            where,
            include: includeSpecs,
            orderBy: { id: 'asc' },
            skip: (options.page - 1) * options.limit,
            take: options.limit,
        }),
    ]);
    return { items: rows.map(fromRow), total };
}
/** Obtiene un componente por su identificador o comunica que no existe. */
export async function getComponent(id: string) {
    const row = await prisma.component.findUnique({
        where: {
            id
        }, include: includeSpecs
    });
    if (!row)
        throw new ApiError(404, 'Componente no encontrado.');
    return fromRow(row);
}
/** Crea un componente y sus especificaciones, traduciendo conflictos conocidos a errores de la API. */
export async function createComponent(item: Component, db: Prisma.TransactionClient = prisma) {
    try {
        return fromRow(await db.component.create({
            data: {
                ...baseInput(item), [item.category]: {
                    create: specInput(item)
                }
            } as Prisma.ComponentCreateInput, include: includeSpecs
        }));
    }
    catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
            throw new ApiError(409, 'El ID ya existe.');
        throw error;
    }
}
/** Actualiza los datos permitidos del componente y sus especificaciones. */
export async function updateComponent(item: Component) {
    return prisma.$transaction(async (tx) => {
        const old = await tx.component.findUnique({
            where: {
                id: item.id
            }
        });
        if (!old)
            throw new ApiError(404, 'Componente no encontrado.');
        if (old.category !== item.category)
            throw new ApiError(400, 'No se puede cambiar la categoría de un componente existente.');
        return fromRow(await tx.component.update({
            where: {
                id: item.id
            }, data: {
                ...baseInput(item), revision: {
                    increment: 1
                }, [item.category]: {
                    upsert: {
                        create: specInput(item), update: specInput(item)
                    }
                }
            } as Prisma.ComponentUpdateInput, include: includeSpecs
        }));
    });
}
/** Desactiva un componente para que no se ofrezca como disponible. */
export async function deactivateComponent(id: string) {
    await getComponent(id);
    await prisma.component.update({
        where: {
            id
        }, data: {
            active: false, revision: {
                increment: 1
            }
        }
    });
    return {
        id, active: false
    };
}
/** Adapta la información de precio para su uso en respuestas públicas. */
export function publicPrice(row: Row) {
    return row.estimatedPrice === null ? null : Number(row.estimatedPrice);
}
