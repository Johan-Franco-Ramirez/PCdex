/** Datos mínimos que permiten contar riesgos sin publicar datos personales. */
export type AuditUser = { id: string; email: string; googleId: string | null; usernameLength?: number };
export type AuditComponent = { id: string; category: string };
export type LineageSnapshot = {
    users: AuditUser[];
    components: AuditComponent[];
    favorites: number;
    builds: number;
    sessions: number;
    usersWithoutPassword?: number;
};

/** No fusiona registros: identifica casos que exigen revisión antes de migrar. */
export function auditLineages(local: LineageSnapshot, main: LineageSnapshot) {
    const normalizeEmail = (value: string) => value.trim().toLowerCase();
    const localEmails = new Map(local.users.map(user => [normalizeEmail(user.email), user.id]));
    const localUsers = new Map(local.users.map(user => [user.id, normalizeEmail(user.email)]));
    const localGoogle = new Map(local.users.filter(user => user.googleId).map(user => [user.googleId!, user.id]));
    const localParts = new Set(local.components.map(component => component.id));
    const knownCategories = new Set(['CPU', 'GPU', 'MOTHERBOARD', 'RAM', 'STORAGE', 'PSU', 'CASE', 'COOLER']);
    return {
        counts: {
            localUsers: local.users.length, mainUsers: main.users.length,
            localComponents: local.components.length, mainComponents: main.components.length,
            localFavorites: local.favorites, mainFavorites: main.favorites,
            localBuilds: local.builds, mainBuilds: main.builds,
            localSessions: local.sessions, mainSessions: main.sessions,
            mainUsersWithoutPassword: main.usersWithoutPassword ?? 0,
        },
        review: {
            sharedEmails: main.users.filter(user => localEmails.has(normalizeEmail(user.email))).length,
            sameIdDifferentEmail: main.users.filter(user => localUsers.has(user.id) && localUsers.get(user.id) !== normalizeEmail(user.email)).length,
            sharedGoogleIdentities: main.users.filter(user => user.googleId && localGoogle.has(user.googleId)).length,
            sharedComponentIds: main.components.filter(component => localParts.has(component.id)).length,
            componentIdsOver60Characters: main.components.filter(component => component.id.length > 60).length,
            usernamesOver80Characters: main.users.filter(user => (user.usernameLength ?? 0) > 80).length,
            unknownCategories: main.components.filter(component => !knownCategories.has(component.category.trim().toUpperCase())).length,
        },
        // Las sesiones son transitorias y tienen formatos distintos; no se copian automáticamente.
        sessionsRequireSeparateStrategy: local.sessions > 0 || main.sessions > 0,
    };
}
