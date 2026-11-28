import { PrismaClient } from '@prisma/client';
import { randomBytes, scryptSync } from 'node:crypto';
if (process.env.PCDEX_FAVORITES_TEST_ISOLATED !== 'yes') throw new Error('Solo se permite una base temporal de prueba.');
const db = new PrismaClient();
try {
    const salt = randomBytes(16).toString('hex');
    const passwordHash = `scrypt:${salt}:${scryptSync('Clave123', salt, 64).toString('hex')}`;
    await db.usuario.create({ data: { id: 'main-test-user', nombre: 'Usuario anterior de main', email: 'main-test@example.invalid', password_hash: passwordHash } });
    await db.usuario.create({ data: { id: 'main-google-user', nombre: 'Usuario Google de prueba', email: 'main-google@example.invalid', google_sub: 'google-prueba' } });
    await db.usuario.create({ data: { id: 'main-admin-user', nombre: 'Administrador de prueba', email: 'admin-prueba@example.invalid', password_hash: passwordHash, rol: 'ADMIN' } });
    await db.componente.create({ data: { id: 'main-test-component', nombre: 'Pieza anterior de main', marca: 'Prueba', categoria: 'CPU', procesador: { create: { socket: 'AM5', nucleos: 6, tdp: 65 } } } });
    await db.componente.create({ data: { id: 'main-test-gpu', nombre: 'Gráfica de prueba', marca: 'Prueba', categoria: 'GPU', precio: '100000.25', tarjetaGrafica: { create: { vram: 8, tdp: 120 } } } });
    await db.componente.create({ data: { id: 'main-test-cooler', nombre: 'Refrigeración de prueba', marca: 'Prueba', categoria: 'COOLER', refrigeracion: { create: { tipo: 'Aire', tdp_soportado: 180 } } } });
    await db.componente.create({ data: { id: 'main-test-board', nombre: 'Placa de prueba', marca: 'Prueba', categoria: 'MOTHERBOARD', placaMadre: { create: { socket: 'AM5', tipo_ram: 'DDR5', formato: 'ATX' } } } });
    await db.componente.create({ data: { id: 'main-test-ram', nombre: 'Memoria de prueba', marca: 'Prueba', categoria: 'RAM', memoriaRAM: { create: { tipo: 'DDR5', capacidad: 32 } } } });
    await db.componente.create({ data: { id: 'main-test-storage', nombre: 'SSD de prueba', marca: 'Prueba', categoria: 'STORAGE', almacenamiento: { create: { tipo: 'NVMe', capacidad: 1000 } } } });
    await db.componente.create({ data: { id: 'main-test-psu', nombre: 'Fuente de prueba', marca: 'Prueba', categoria: 'PSU', fuentePoder: { create: { vatios: 750, certificacion: '80 PLUS Gold' } } } });
    await db.componente.create({ data: { id: 'main-test-case', nombre: 'Gabinete de prueba', marca: 'Prueba', categoria: 'CASE', gabinete: { create: { formato: 'ATX' } } } });
    await db.favorito.create({ data: { usuario_id: 'main-test-user', componente_id: 'main-test-component' } });
    await db.ensamble.create({ data: { id: 'main-test-build', usuario_id: 'main-test-user', nombre: 'Ensamble anterior de main', piezas: { create: { componente_id: 'main-test-component' } } } });
    await db.ensamble.create({ data: { id: 'main-test-build-2', usuario_id: 'main-google-user', nombre: 'Segundo ensamble de prueba', presupuesto: 900000 } });
} finally { await db.$disconnect(); }
