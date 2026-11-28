import { spawnSync } from 'node:child_process';
import { assertCurrentMigrationHistorySafe } from './migration-safety.js';

// Los comandos de preparación habituales comparten la misma protección.
const action = process.argv[2];
if (action !== 'deploy' && action !== 'push' && action !== 'migrate-dev') throw new Error('Operación Prisma no reconocida.');
assertCurrentMigrationHistorySafe();
const args = action === 'deploy' ? ['migrate', 'deploy'] : action === 'migrate-dev' ? ['migrate', 'dev'] : ['db', 'push'];
const result = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', ...args], { stdio: 'inherit', env: process.env });
process.exit(result.status ?? 1);
