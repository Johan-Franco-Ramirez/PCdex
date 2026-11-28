// PCdex: Prepara la base de datos del entorno configurado mediante las operaciones definidas por el proyecto.
import 'dotenv/config';
import { spawnSync } from 'node:child_process';
import { assertCurrentMigrationHistorySafe } from './migration-safety.js';

// No avanzar con los dos historiales hasta definir y validar su conciliación.
assertCurrentMigrationHistorySafe();
const source = process.env.DATABASE_URL;
if (!source || !source.startsWith('mysql://'))
    throw new Error('DATABASE_URL debe apuntar a una base MySQL existente.');
// La base se crea por separado; este comando aplica migraciones y datos demo.
for (const args of [['node_modules/prisma/build/index.js', 'migrate', 'deploy'], ['node_modules/tsx/dist/cli.mjs', 'src/seed.ts']]) {
    const result = spawnSync(process.execPath, args, { stdio: 'inherit', env: process.env });
    if (result.status !== 0) process.exit(result.status ?? 1);
}
