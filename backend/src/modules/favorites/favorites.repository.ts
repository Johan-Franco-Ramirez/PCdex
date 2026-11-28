import type { PrismaClient } from '@prisma/client';
import type { FavoritesRepository } from './favorites.service.js';
import { FavoriteUnavailableError } from './favorites.service.js';

/** Adaptador para el esquema candidato; requiere generar Prisma con ese esquema. */
export function createFavoritesRepository(prisma: PrismaClient): FavoritesRepository {
    return {
        async listByUser(userId) {
            const rows = await prisma.favorite.findMany({
                where: { userId, component: { active: true } },
                select: { componentId: true },
                orderBy: [{ createdAt: 'desc' }, { componentId: 'asc' }],
            });
            return rows.map(row => row.componentId);
        },
        async componentIsActive(componentId) {
            return !!await prisma.component.findFirst({ where: { id: componentId, active: true }, select: { id: true } });
        },
        async add(userId, componentId) {
            // Bloquear la ficha durante la inserción evita una baja concurrente
            // entre la comprobación de disponibilidad y el guardado.
            await prisma.$transaction(async tx => {
                const rows = await tx.$queryRaw<Array<{ id: string }>>`
                    SELECT id FROM Component WHERE id = ${componentId} AND active = true FOR UPDATE
                `;
                if (!rows.length) throw new FavoriteUnavailableError();
                await tx.favorite.upsert({
                    where: { userId_componentId: { userId, componentId } },
                    create: { userId, componentId },
                    update: {},
                });
            });
        },
        async remove(userId, componentId) {
            await prisma.favorite.deleteMany({ where: { userId, componentId } });
        },
    };
}
