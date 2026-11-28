import { PrismaClient } from '@prisma/client';
import { auditLineages } from '../src/modules/migration-audit/lineage-audit.js';

// Diagnóstico de solo lectura: requiere el esquema experimental que incluye ambas familias.
// Solo imprime cantidades; nunca muestra IDs, correos, tokens ni contraseñas.
const prisma = new PrismaClient();
try {
    const [localUsers, mainUsers, localComponents, mainComponents, localFavorites, mainFavorites, localBuilds, mainBuilds, localSessions, mainSessions, mainUsersWithoutPassword] = await Promise.all([
        prisma.user.findMany({ select: { id: true, email: true, googleIdentity: { select: { googleSub: true } } } }),
        prisma.usuario.findMany({ select: { id: true, email: true, google_sub: true, nombre: true } }),
        prisma.component.findMany({ select: { id: true, category: true } }),
        prisma.componente.findMany({ select: { id: true, categoria: true } }),
        prisma.favorite.count(), prisma.favorito.count(), prisma.pcBuild.count(), prisma.ensamble.count(),
        prisma.session.count(), prisma.sesion.count(), prisma.usuario.count({ where: { password_hash: null } }),
    ]);
    const result = auditLineages({
        users: localUsers.map(user => ({ id: user.id, email: user.email, googleId: user.googleIdentity?.googleSub ?? null })),
        components: localComponents, favorites: localFavorites, builds: localBuilds, sessions: localSessions,
    }, {
        users: mainUsers.map(user => ({ id: user.id, email: user.email, googleId: user.google_sub, usernameLength: user.nombre.length })),
        components: mainComponents.map(component => ({ id: component.id, category: component.categoria })),
        favorites: mainFavorites, builds: mainBuilds, sessions: mainSessions, usersWithoutPassword: mainUsersWithoutPassword,
    });
    console.log(JSON.stringify(result, null, 2));
} finally { await prisma.$disconnect(); }
