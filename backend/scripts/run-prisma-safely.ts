import { spawnSync } from 'node:child_process';
import { assertCurrentMigrationHistorySafe } from './migration-safety.js';

// Los comandos de preparación habituales comparten la misma protección.
const action = process.argv[2];
if (action !== 'deploy' && action !== 'push' && action !== 'migrate-dev') throw new Error('Operación Prisma no reconocida.');
if (action !== 'deploy') throw new Error('Solo se permite desplegar migraciones versionadas revisadas; db push y migrate dev permanecen bloqueados.');
assertCurrentMigrationHistorySafe();
const args = ['migrate', 'deploy'];
const result = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', ...args], { stdio: 'inherit', env: process.env });
process.exit(result.status ?? 1);
