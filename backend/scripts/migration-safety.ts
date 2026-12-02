import { readFileSync, readdirSync } from 'node:fs';

// These migration tracks coexist additively. The database tracks are reviewed
// one by one, including the new chat tables; new migration files still require review.
const reviewedMigrations = new Set([
    '20261111000100_mysql_inicial',
    '20261111000200_cuentas_y_ensambles',
    '20261111000300_google_login',
    '20261111000400_google_reauth',
    '202611120001_mysql_initial',
    '20261112000100_verificacion_correo',
    '20261117000100_codigo_corto_verificacion_correo',
    '202611180001_google_identity',
    '202611250001_favoritos',
    '202611250002_google_reauth',
    '202611250003_google_sin_clave',
    '202611250004_version_credenciales',
    '202611280001_chatbot_conversaciones',
    '202612020001_recuperacion_contrasena',
]);

const mainInitial = '20261111000100_mysql_inicial';
const localInitial = '202611120001_mysql_initial';

export function assertMigrationHistorySafe(migrations: readonly string[]): void {
    if (!migrations.includes(mainInitial) || !migrations.includes(localInitial)) return;

    const unreviewed = migrations.filter(name => !reviewedMigrations.has(name));
    if (unreviewed.length) {
        throw new Error(`El historial combinado contiene migraciones sin revisar (${unreviewed.join(', ')}); no se modificó la base de datos.`);
    }
}

export function assertCurrentMigrationHistorySafe(): void {
    const root = new URL('../prisma/migrations/', import.meta.url);
    const migrations = readdirSync(root, { withFileTypes: true })
        .filter(entry => entry.isDirectory()).map(entry => entry.name);
    assertMigrationHistorySafe(migrations);

    if (!migrations.includes(mainInitial) || !migrations.includes(localInitial)) return;

    for (const migration of migrations) {
        const sql = readFileSync(new URL(`${migration}/migration.sql`, root), 'utf8');
        if (/\b(?:DROP\s+TABLE|DROP\s+COLUMN|TRUNCATE\s+TABLE|RENAME\s+TABLE)\b/i.test(sql)) {
            throw new Error(`La migración ${migration} contiene una operación destructiva; no se modificó la base de datos.`);
        }
    }
}
