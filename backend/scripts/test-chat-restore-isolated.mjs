// Compara un respaldo privado con la base local y ensaya la migración del chat solo en MySQL efímero.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const tag = randomBytes(6).toString('hex');
const network = `pcdex-chat-test-net-${tag}`;
const container = `pcdex-chat-test-db-${tag}`;
const source = 'pcdex-mysql-pcdex-db-1';
const rootPassword = randomBytes(32).toString('hex');
const testEnv = { ...process.env, MYSQL_ROOT_PASSWORD: rootPassword, MYSQL_DATABASE: 'pcdex_test' };
const docker = (args, options = {}) => execFileSync('docker', args, { encoding: 'utf8', windowsHide: true, ...options });
const query = (name, database, sql) => docker(['exec', '-i', name, 'sh', '-c', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" exec mysql -h127.0.0.1 -u root --batch --skip-column-names "$1"', 'sh', database], { input: sql, stdio: ['pipe', 'pipe', 'pipe'] }).trim();
const snapshot = (name, database, names) => {
  const sql = `CHECKSUM TABLE ${names.map(table => `\`${table}\``).join(', ')};`;
  return query(name, database, sql).split('\n').map(line => line.split('\t')[1]);
};
const backupDir = resolve('backups/mysql');
const backups = readdirSync(backupDir).filter(name => /^pcdex-.*\.sql$/.test(name))
  .map(name => ({ path: resolve(backupDir, name), time: statSync(resolve(backupDir, name)).mtimeMs }))
  .sort((a, b) => b.time - a.time);
assert.ok(backups.length && statSync(backups[0].path).size > 0, 'No existe un respaldo no vacío.');
const tables = query(source, 'pcdex', 'SHOW FULL TABLES WHERE Table_type = "BASE TABLE";')
  .split('\n').map(line => line.split('\t')[0]);
assert.ok(tables.length && tables.every(name => /^[A-Za-z0-9_]+$/.test(name)), 'Lista de tablas inválida.');
assert.ok(!tables.includes('ChatConversation') && !tables.includes('ChatMessage'), 'El origen ya tiene tablas del chat; detener revisión.');
const sourceChecksums = snapshot(source, 'pcdex', tables);
let networkCreated = false, dbStarted = false;
try {
  docker(['network', 'create', '--internal', network], { stdio: 'ignore' });
  networkCreated = true;
  docker(['run', '--rm', '-d', '--network', network, '--name', container, '--tmpfs', '/var/lib/mysql:rw,size=1g', '-e', 'MYSQL_ROOT_PASSWORD', '-e', 'MYSQL_DATABASE', 'mysql:8.4'], { env: testEnv, stdio: 'ignore' });
  dbStarted = true;
  let ready = false;
  for (let i = 0; i < 90 && !ready; i++) {
    try { ready = query(container, 'pcdex_test', 'SELECT 1;') === '1'; } catch { await delay(1000); }
  }
  assert.ok(ready, 'MySQL aislado no inició.');
  docker(['cp', backups[0].path, `${container}:/tmp/restore.sql`], { stdio: 'ignore' });
  docker(['exec', container, 'sh', '-c', 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -h127.0.0.1 -u root pcdex_test < /tmp/restore.sql'], { stdio: 'ignore' });
  assert.deepEqual(snapshot(container, 'pcdex_test', tables), sourceChecksums, 'La restauración no coincide con las tablas del origen.');
  const appEnv = { ...process.env, DATABASE_URL: `mysql://root:${rootPassword}@${container}:3306/pcdex_test` };
  docker(['run', '--rm', '--network', network, '-e', 'DATABASE_URL', 'pcdex-mysql-backend', 'node', 'node_modules/prisma/build/index.js', 'migrate', 'deploy'], { env: appEnv, stdio: 'ignore' });
  const preserved = tables.filter(name => name !== '_prisma_migrations');
  assert.deepEqual(snapshot(container, 'pcdex_test', preserved), snapshot(source, 'pcdex', preserved), 'Cambió una tabla previa durante el ensayo.');
  assert.equal(query(container, 'pcdex_test', "SELECT COUNT(*) FROM _prisma_migrations WHERE migration_name='202611280001_chatbot_conversaciones' AND finished_at IS NOT NULL AND rolled_back_at IS NULL;"), '1');
  assert.equal(query(container, 'pcdex_test', "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('ChatConversation','ChatMessage');"), '2');
  console.log(`Restauración verificada frente al origen: ${tables.length} tablas; migración del chatbot aplicada en aislamiento y tablas anteriores conservadas.`);
} finally {
  if (dbStarted) docker(['stop', container], { stdio: 'ignore' });
  if (networkCreated) docker(['network', 'rm', network], { stdio: 'ignore' });
}
