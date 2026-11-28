import { readdirSync } from 'node:fs';

// Evita aplicar por accidente los dos historiales antes de conciliar los datos.
export function assertMigrationHistorySafe(migrations: readonly string[]): void {
    if (migrations.includes('20261111000100_mysql_inicial') && migrations.includes('202611120001_mysql_initial')) {
        throw new Error('Los historiales de migración aún deben conciliarse; no se modificó la base de datos.');
    }
}

export function assertCurrentMigrationHistorySafe(): void {
    const migrations = readdirSync(new URL('../prisma/migrations/', import.meta.url), { withFileTypes: true })
        .filter(entry => entry.isDirectory()).map(entry => entry.name);
    assertMigrationHistorySafe(migrations);
}
