// Recupera exclusivamente el catálogo documentado en una base con el esquema activo.
import { readFile } from 'node:fs/promises';
import { Prisma } from '@prisma/client';
import { prisma } from '../src/config/database.js';
import { categories, labels } from '../src/domain.js';
import { component, id, object } from '../src/validation.js';
import { createComponent, fromRow, includeSpecs } from '../src/modules/catalog/catalog.repository.js';
import { compareCatalog } from '../src/modules/catalog/catalog-diff.js';

try {
    const target = new URL(process.env.DATABASE_URL ?? '');
    const args = process.argv.slice(2);
    const apply = args.length === 1 && args[0] === '--apply';
    if ((!apply && args.length) || target.protocol !== 'mysql:' || target.hostname !== '127.0.0.1' ||
        !(target.port === '3307' && target.pathname === '/pcdex' || /^\/pcdex_test_[a-f0-9]+$/.test(target.pathname))) {
        throw new Error('Destino o argumentos inesperados.');
    }
    const file = new URL('../api/ejemplos/catalogo-verificado.json', import.meta.url);
    const source = JSON.parse(await readFile(file, 'utf8')) as { components: unknown[] };
    const items = source.components.map(raw => component(raw, id(object(raw).id)));
    if (items.length !== 75 || new Set(items.map(item => item.id)).size !== items.length) throw new Error('La fuente de recuperación ha cambiado.');
    await prisma.$transaction(async tx => {
        const read = async () => (await tx.component.findMany({ include: includeSpecs })).map(fromRow);
        const current = await read();
        const before = compareCatalog(current, items);
        console.log(JSON.stringify(before.resumen));
        if (!apply) return;
        if (before.cambios.length || before.identidadDiferente.length || before.soloEnBase.length ||
            (current.length !== 0 && current.length !== items.length)) throw new Error('El destino divergió del ensayo. Se requiere una conciliación nueva.');
        for (const key of categories) await tx.category.upsert({ where: { id: key }, create: { id: key, name: labels[key] }, update: {} });
        for (const name of ['USER', 'ADMIN']) await tx.role.upsert({ where: { name }, create: { name }, update: {} });
        if (!current.length) for (const item of items) await createComponent(item, tx);
        const after = compareCatalog(await read(), items);
        if (after.nuevos.length || after.cambios.length || after.identidadDiferente.length || after.soloEnBase.length) throw new Error('La verificación transaccional del catálogo falló.');
        console.log(JSON.stringify(after.resumen));
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 60000 });
} catch (error) {
    console.error(error instanceof Prisma.PrismaClientKnownRequestError ? error.code : error instanceof Error && error.constructor === Error ? error.message : 'Falló la recuperación del catálogo.');
    process.exitCode = 1;
} finally { await prisma.$disconnect(); }
