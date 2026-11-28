import type { PrismaClient } from '@prisma/client';
import { auditMainBuilds, type BuildAuditSummary } from './builds-audit.js';

/** Lee ambos esquemas en una transacción; nunca modifica cuentas ni ensambles. */
export async function auditMainBuildsInDatabase(prisma: PrismaClient, maps: {
    users: ReadonlyMap<string, string>;
    components: ReadonlyMap<string, string>;
    builds: ReadonlyMap<string, string>;
}): Promise<BuildAuditSummary> {
    return prisma.$transaction(async tx => {
        const source = await tx.ensamble.findMany({select:{id:true,usuario_id:true,nombre:true,presupuesto:true,piezas:{select:{componente_id:true}}}});
        const [users, components, builds] = await Promise.all([
            tx.user.findMany({where:{id:{in:[...new Set(maps.users.values())]}},select:{id:true}}),
            tx.component.findMany({where:{id:{in:[...new Set(maps.components.values())]}},select:{id:true,category:true}}),
            tx.pcBuild.findMany({where:{id:{in:[...new Set(maps.builds.values())]}},select:{id:true}}),
        ]);
        return auditMainBuilds(source.map(build => ({
            id:build.id, ownerId:build.usuario_id, name:build.nombre,
            budget:build.presupuesto?.toFixed(2) ?? null,
            componentIds:build.piezas.map(piece => piece.componente_id),
        })), {
            ...maps,
            destinationUsers:new Set(users.map(user => user.id)),
            destinationComponents:new Map(components.map(component => [component.id,component.category])),
            destinationBuilds:new Set(builds.map(build => build.id)),
        });
    }, {isolationLevel:'RepeatableRead', timeout:20000});
}
