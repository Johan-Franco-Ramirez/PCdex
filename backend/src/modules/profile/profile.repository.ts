import type { PrismaClient } from '@prisma/client';

/** Limita la actualización a la cuenta identificada por la sesión. */
export function createProfileStore(prisma: PrismaClient) {
    return {
        async updateUsername(userId: string, username: string) {
            const result = await prisma.user.updateMany({ where: { id: userId }, data: { username } });
            return result.count === 1;
        },
    };
}
