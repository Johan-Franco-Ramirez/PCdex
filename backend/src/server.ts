/* PCdex: Conecta Prisma, inicia el servidor HTTP y cierra la conexión al recibir una señal de terminación. */
import 'dotenv/config';
import { createApp } from './app.js';
import { prisma } from './config/database.js';
const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT debe ser un número entero entre 1 y 65535.');
}
await prisma.$connect();
const server = createApp().listen(port, process.env.HOST ?? '127.0.0.1', () => console.log('PCdex API lista en el puerto ' + port));
// Limites para recibir solicitudes; no sustituyen los limites del proxy.
server.requestTimeout = 30_000;
server.headersTimeout = 15_000;
server.keepAliveTimeout = 5_000;
// Purga periódica no bloqueante de registros temporales caducados.
const cleanupTimer = setInterval(() => {
    const now = new Date();
    void Promise.all([
        prisma.session.deleteMany({ where: { expiresAt: { lte: now } } }),
        prisma.emailVerification.deleteMany({ where: { expiresAt: { lte: now } } }),
        prisma.googleReauthProof.deleteMany({ where: { expiresAt: { lte: now } } }),
    ]).catch(() => undefined);
}, 30 * 60_000);
cleanupTimer.unref();
// Se acepta una sola señal y se limita la espera al cerrar conexiones abiertas.
let stopping = false;
function shutdown() {
    if (stopping) return;
    stopping = true;
    clearInterval(cleanupTimer);
    const timer = setTimeout(() => process.exit(1), 10_000);
    timer.unref();
    server.close(() => {
        void prisma.$disconnect().then(() => {
            clearTimeout(timer);
            process.exit(0);
        }).catch(() => process.exit(1));
    });
}
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, shutdown);
