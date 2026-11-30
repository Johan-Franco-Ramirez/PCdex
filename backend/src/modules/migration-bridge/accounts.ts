import type { PrismaClient } from '@prisma/client';

export class AccountBridgeConflict extends Error {
    constructor() { super('Hay cuentas que requieren revisión antes de migrar; no se realizó ninguna escritura.'); }
}

/**
 * Copia cuentas de main conservando el origen. Solo opera sobre una transacción
 * y detiene el lote ante colisiones; el llamador debe comprobar respaldo y destino.
 * Las sesiones no se copian porque sus formatos son distintos.
 */
export async function copyMainAccounts(prisma: PrismaClient): Promise<number> {
    return prisma.$transaction(async tx => {
        const [source, users, identities] = await Promise.all([
            tx.usuario.findMany({ orderBy: { id: 'asc' } }),
            tx.user.findMany({ select: { id: true, email: true } }),
            tx.googleIdentity.findMany({ select: { googleSub: true } }),
        ]);
        const userIds = new Set(users.map(user => user.id));
        const emails = new Set(users.map(user => user.email.trim().toLowerCase()));
        const googleIds = new Set(identities.map(identity => identity.googleSub));
        for (const user of source) {
            const email = user.email.trim().toLowerCase();
            const validHash = user.password_hash === null || /^(?:scrypt:)?[0-9a-f]{32}:[0-9a-f]{128}$/i.test(user.password_hash);
            if (!email || !user.nombre.trim() || user.id.length > 60 || user.nombre.length > 80 || email.length > 254 ||
                userIds.has(user.id) || emails.has(email) || (user.google_sub !== null && googleIds.has(user.google_sub)) ||
                (!user.password_hash && !user.google_sub) || !validHash || (user.rol === 'ADMIN' && !user.password_hash)) {
                throw new AccountBridgeConflict();
            }
            userIds.add(user.id);
            emails.add(email);
            if (user.google_sub) googleIds.add(user.google_sub);
        }
        await tx.role.upsert({ where: { name: 'USER' }, create: { name: 'USER' }, update: {} });
        await tx.role.upsert({ where: { name: 'ADMIN' }, create: { name: 'ADMIN' }, update: {} });
        for (const user of source) {
            await tx.user.create({ data: {
                id: user.id, email: user.email.trim().toLowerCase(), username: user.nombre,
                passwordHash: user.password_hash, createdAt: user.creado_en,
                roles: { create: user.rol === 'ADMIN' ? [{ roleName: 'USER' }, { roleName: 'ADMIN' }] : [{ roleName: 'USER' }] },
                ...(user.google_sub ? { googleIdentity: { create: { googleSub: user.google_sub } } } : {}),
            } });
        }
        return source.length;
    }, { isolationLevel: 'Serializable', timeout: 20000 });
}
