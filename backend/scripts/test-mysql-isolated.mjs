import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { createServer } from 'node:net';

const backend = fileURLToPath(new URL('../', import.meta.url));
const tag = randomBytes(6).toString('hex');
const network = 'pcdex-test-net-' + tag;
const database = 'pcdex-pass-db-' + tag;
const schema = 'pcdex_test_' + tag;
const secret = () => randomBytes(32).toString('hex');
const mysql = { MYSQL_USER: 'pcdex_test', MYSQL_PASSWORD: secret(), MYSQL_RANDOM_ROOT_PASSWORD: 'yes', MYSQL_DATABASE: schema };
const url = 'mysql://pcdex_test:' + mysql.MYSQL_PASSWORD + '@' + database + ':3306/' + schema;
const app = {
    NODE_ENV: 'test', DATABASE_URL: url, TEST_DATABASE_URL: url, FRONTEND_ORIGIN: 'http://localhost:5173',
    SESSION_SECRET: secret(), TOTP_ENCRYPTION_KEY: secret(), EMAIL_CODE_SECRET: secret(),
    PCDEX_PASSWORD_TEST_ISOLATED: 'yes', PCDEX_AUTH_INTEGRATION: '1', PCDEX_CREDENTIALS_INTEGRATION: '1', PCDEX_PROFILE_INTEGRATION: '1',
};
const envArgs = env => Object.keys(env).flatMap(key => ['-e', key]);
const docker = (args, env = {}, stdio = 'inherit') => execFileSync('docker', args, {
    cwd: backend, env: { ...process.env, ...env }, stdio, windowsHide: true,
});
const mounts = ['src', 'tests', 'scripts'].flatMap(dir => [
    '--mount', 'type=bind,source=' + fileURLToPath(new URL('../' + dir, import.meta.url)) + ',target=/app/' + dir + ',readonly',
]);
const image = 'pcdex-backend-test';
const browserMode = process.argv.includes('--browser');
const ollama = process.env.E2E_OLLAMA_CONTAINER;
const apiName = 'pcdex-test-api-' + tag;
const replacementApiName = apiName + '-replacement';
const webName = 'pcdex-test-web-' + tag;
let apiStarted = false, replacementStarted = false, webStarted = false, modelConnected = false;
let networkCreated = false, dbStarted = false;
try {
    docker(['build', '-q', '-t', image, '.']);
    docker(['network', 'create', ...(browserMode ? [] : ['--internal']), network]);
    networkCreated = true;
    docker(['run', '--rm', '-d', '--network', network, '--name', database, '--tmpfs', '/var/lib/mysql:rw,size=1g', ...envArgs(mysql), 'mysql:8.4'], mysql);
    dbStarted = true;
    let ready = false;
    for (let i = 0; i < 90 && !ready; i++) {
        try {
            docker(['exec', '-e', 'MYSQL_PWD', database, 'mysql', '-h127.0.0.1', '-upcdex_test', schema, '-e', 'SELECT 1'], { MYSQL_PWD: mysql.MYSQL_PASSWORD }, 'ignore');
            ready = true;
        } catch { await delay(1000); }
    }
    if (!ready) throw new Error('MySQL temporal no estuvo disponible.');
    const run = (command, extra = {}) => {
        const env = { ...app, ...extra };
        docker(['run', '--rm', '--network', network, ...envArgs(env), ...mounts, image, ...command], env);
    };
    run(['node', 'node_modules/prisma/build/index.js', 'migrate', 'deploy']);
    if (browserMode) {
        const frontend = fileURLToPath(new URL('../../frontend/', import.meta.url));
        docker(['build', '-q', '-t', 'pcdex-frontend-test', frontend]);
        const portProbe = createServer();
        await new Promise((resolve, reject) => portProbe.once('error', reject).listen(0, '127.0.0.1', resolve));
        const port = portProbe.address().port;
        await new Promise(resolve => portProbe.close(resolve));
        const origin = 'http://localhost:' + port;
        const credentials = { ADMIN_EMAIL: 'admin-' + tag + '@example.invalid', ADMIN_PASSWORD: secret() };
        run(['node', '--import', 'tsx', '-e', `
            import { readFileSync } from 'node:fs';
            import { prisma } from './src/config/database.js';
            import { categories, labels } from './src/domain.js';
            import { component, id, object } from './src/validation.js';
            import { createComponent } from './src/modules/catalog/catalog.repository.js';
            const parsed = JSON.parse(readFileSync('api/ejemplos/catalogo-verificado.json', 'utf8'));
            for (const key of categories) await prisma.category.upsert({ where: { id: key }, create: { id: key, name: labels[key] }, update: {} });
            for (const raw of parsed.components) {
                const item = component(raw, id(object(raw).id));
                await createComponent(item);
            }
            console.log('CATALOG_ISOLATED_COUNT=' + await prisma.component.count());
            await prisma.$disconnect();
        `]);
        run(['node', '--import', 'tsx', 'scripts/create-admin.ts'], credentials);
        const env = { ...app, HOST: '0.0.0.0', FRONTEND_ORIGIN: origin, TRUST_PROXY: '1' };
        if (ollama) {
            docker(['network', 'connect', '--alias', 'ollama', network, ollama]);
            modelConnected = true;
            Object.assign(env, { AI_PROVIDER: 'ollama', OLLAMA_BASE_URL: 'http://ollama:11434', OLLAMA_MODEL: process.env.OLLAMA_MODEL || 'qwen2.5:1.5b', AI_TIMEOUT_MS: '120000', AI_MAX_OUTPUT_TOKENS: '256' });
        }
        docker(['run', '--rm', '-d', '--network', network, '--network-alias', 'api', '--name', apiName, ...envArgs(env), image], env);
        apiStarted = true;
        docker(['run', '--rm', '-d', '--network', network, '--name', webName, '-e', 'APP_HOST_PORT=' + port, '-e', 'APP_ORIGIN=' + origin, '-p', '127.0.0.1:' + port + ':80', 'pcdex-frontend-test']);
        webStarted = true;
        let available = false;
        for (let i = 0; i < 45 && !available; i++) {
            try { available = (await fetch(origin + '/health/ready')).ok; } catch { /* inicio de Nginx */ }
            if (!available) await delay(1000);
        }
        if (!available) throw new Error('El proxy temporal no alcanzó la API.');
        const e2e = { ...process.env, E2E_BASE_URL: origin, DOCKER_APP_URL: origin, E2E_ALLOW_DATA_WRITES: 'true', E2E_WITH_LLM: String(Boolean(ollama)), E2E_ADMIN_EMAIL: credentials.ADMIN_EMAIL, E2E_ADMIN_PASSWORD: credentials.ADMIN_PASSWORD };
        execFileSync(process.execPath, ['scripts/smoke-docker.mjs'], {cwd:frontend,env:e2e,stdio:'inherit'});
        execFileSync(process.execPath, ['node_modules/@playwright/test/cli.js', 'test'], {cwd:frontend,env:e2e,stdio:'inherit'});

        // Docker asigna otra IP al sustituto mientras el primer backend sigue conectado.
        docker(['run', '--rm', '-d', '--network', network, '--network-alias', 'api', '--name', replacementApiName, ...envArgs(env), image], env);
        replacementStarted = true;
        docker(['stop', apiName]);
        apiStarted = false;
        const deadline = Date.now() + 30000;
        let recovered = false;
        while (!recovered && Date.now() < deadline) {
            try {
                const ready = await fetch(origin + '/health/ready', {signal: AbortSignal.timeout(2000)});
                const catalog = await fetch(origin + '/api/components?limit=1', {signal: AbortSignal.timeout(2000)});
                const body = await catalog.json();
                recovered = ready.ok && catalog.ok && body.meta.total === 75 && body.data.length === 1;
            } catch { /* El alias puede tardar unos segundos en apuntar al nuevo proceso. */ }
            if (!recovered) await delay(500);
        }
        if (!recovered) throw new Error('Nginx no recuperó el acceso al catálogo tras sustituir el backend.');
        console.log('Nginx recuperó /health/ready y las 75 piezas con el backend sustituto, sin reiniciar el frontend.');
    } else {
    // El chat usa el catálogo inicial. La prueba SQL posterior desactiva una de sus piezas.
    run(['node', '--import', 'tsx', '--test', 'tests/chat.integration.ts']);
    run(['node', '--import', 'tsx', '--test', 'tests/sql.integration.ts']);
    run(['node', '--import', 'tsx', '--test', '--test-concurrency=1', 'tests/auth.integration.ts', 'tests/profile.integration.ts', 'tests/credentials.integration.ts']);
    }
} finally {
    if (webStarted) docker(['stop', webName]);
    if (replacementStarted) docker(['stop', replacementApiName]);
    if (apiStarted) docker(['stop', apiName]);
    if (modelConnected) docker(['network', 'disconnect', network, ollama]);
    if (dbStarted) docker(['stop', database]);
    if (networkCreated) docker(['network', 'rm', network]);
}
