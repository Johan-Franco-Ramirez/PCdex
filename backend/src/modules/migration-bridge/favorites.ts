import type { PrismaClient } from '@prisma/client';

export class FavoriteBridgeConflict extends Error {
    constructor() { super('Faltan equivalencias verificadas o cuentas de destino; no se migraron favoritos.'); }
}

/**
 * Copia favoritos únicamente usando equivalencias de componentes verificadas.
 * El origen se conserva; no se deducen equivalencias por nombre o parecido.
 */
export async function copyMainFavorites(prisma: PrismaClient, userMap: ReadonlyMap<string, string>, componentMap: ReadonlyMap<string, string>): Promise<number> {
    return prisma.$transaction(async tx => {
        const source = await tx.favorito.findMany();
        const mappings = source.map(item => ({ userId: userMap.get(item.usuario_id), componentId: componentMap.get(item.componente_id), createdAt: item.creado_en }));
        if (mappings.some(item => !item.userId || !item.componentId)) throw new FavoriteBridgeConflict();
        const users = [...new Set(mappings.map(item => item.userId!))];
        const components = [...new Set(mappings.map(item => item.componentId!))];
        if (users.length !== new Set(source.map(item => item.usuario_id)).size ||
            components.length !== new Set(source.map(item => item.componente_id)).size) throw new FavoriteBridgeConflict();
        const [foundUsers, foundComponents] = await Promise.all([
            tx.user.count({ where: { id: { in: users } } }),
            tx.component.count({ where: { id: { in: components } } }),
        ]);
        if (foundUsers !== users.length || foundComponents !== components.length) throw new FavoriteBridgeConflict();
        if (mappings.length) await tx.favorite.createMany({
            data: mappings.map(item => ({ userId: item.userId!, componentId: item.componentId!, createdAt: item.createdAt })),
            skipDuplicates: true,
        });
        return mappings.length;
    }, { isolationLevel: 'Serializable', timeout: 20000 });
}
