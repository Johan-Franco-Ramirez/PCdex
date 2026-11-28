// Cambios concretos revisados el 25/11/2026. No ejecuta seed ni migraciones.
import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { Prisma } from '@prisma/client';
import { prisma } from '../src/config/database.js';
import { baseInput, fromRow, includeSpecs, specInput } from '../src/modules/catalog/catalog.repository.js';
import { component, id, object } from '../src/validation.js';

const variantId = 'cooler-arctic-liquid-freezer-iii-pro-240-argb-black';
const apply = process.argv.includes('--apply');
try {
    const target = new URL(process.env.DATABASE_URL ?? 'mysql://invalid');
    const local = target.protocol === 'mysql:' && target.hostname === 'pcdex-db' && target.pathname === '/pcdex';
    const isolated = target.protocol === 'mysql:' && target.hostname === 'pcdex-restore-db' && target.pathname === '/pcdex_restore_test';
    if (!local && !isolated) throw new Error('Destino no permitido.');
    const source = object(JSON.parse(await readFile(new URL('../api/ejemplos/catalogo-verificado.json', import.meta.url), 'utf8')));
    if (!Array.isArray(source.components)) throw new Error('Catálogo inválido.');
    const exampleCpu = component(source.components.find((row: { id?: string }) => row.id === 'cpu-1'), 'cpu-1');
    const exampleBoard = component(source.components.find((row: { id?: string }) => row.id === 'mb-msi-b550m-pro-vdh-wifi'), 'mb-msi-b550m-pro-vdh-wifi');
    if (exampleCpu.category !== 'cpu' || exampleCpu.specs.frequencyGHz !== 3.8
        || exampleBoard.category !== 'motherboard' || JSON.stringify(exampleBoard.specs.storageInterfaces) !== '["NVMe","SATA"]')
        throw new Error('El ejemplo cambió desde la revisión.');
    const raw = source.components.find((row: { id?: string }) => row.id === variantId);
    const variant = component(raw, id(variantId));
    if (variant.category !== 'cooler' || variant.brand !== 'ARCTIC'
        || variant.model !== 'Liquid Freezer III Pro 240 A-RGB Black ACFRE00182A'
        || variant.name !== 'ARCTIC Liquid Freezer III Pro 240 A-RGB Black'
        || variant.specs.type !== 'Liquid (AIO)' || Object.keys(variant.specs).length !== 1
        || variant.description !== 'Refrigeración líquida AIO de 240 mm con iluminación A-RGB. Comprueba revisión, kit de montaje y espacio de radiador en el gabinete.'
        || variant.estimatedPrice !== null || variant.priceSource !== null || variant.priceReferenceDate !== null
        || variant.priceKind !== 'DEMO' || variant.currency !== 'COP' || variant.image !== undefined || !variant.active) throw new Error('La variante difiere de la ficha revisada.');
    const result = await prisma.$transaction(async tx => {
        const rows = await tx.component.findMany({ where: { id: { in: ['cpu-1', 'mb-msi-b550m-pro-vdh-wifi', variantId] } }, include: includeSpecs });
        const cpuRow = rows.find(row => row.id === 'cpu-1');
        const boardRow = rows.find(row => row.id === 'mb-msi-b550m-pro-vdh-wifi');
        if (!cpuRow || !boardRow || rows.some(row => row.id === variantId)) throw new Error('Las piezas esperadas cambiaron; vuelve a comparar.');
        const cpu = fromRow(cpuRow), board = fromRow(boardRow);
        if (cpu.category !== 'cpu' || cpu.name !== 'AMD Ryzen 5 7600' || cpu.brand !== 'AMD'
            || cpu.model !== 'AMD Ryzen 5 7600' || cpu.specs.frequencyGHz !== 3.5
            || board.category !== 'motherboard' || board.name !== 'MSI B550M PRO-VDH WIFI'
            || board.brand !== 'MSI' || board.model !== 'B550M PRO-VDH WIFI'
            || board.specs.storageInterfaces !== undefined) throw new Error('Las fichas cambiaron desde la comparación.');
        if (apply) {
            const updatedCpu = await tx.cpuSpec.updateMany({ where: { componentId: cpu.id, frequencyGHz: 3.5 }, data: { frequencyGHz: 3.8 } });
            const updatedBoard = await tx.motherboardSpec.updateMany({ where: { componentId: board.id, storageInterfaces: null }, data: { storageInterfaces: JSON.stringify(['NVMe', 'SATA']) } });
            if (updatedCpu.count !== 1 || updatedBoard.count !== 1) throw new Error('Los datos cambiaron durante la transacción.');
            const cpuRevision = await tx.component.updateMany({ where: { id: cpu.id, revision: cpuRow.revision }, data: { revision: { increment: 1 } } });
            const boardRevision = await tx.component.updateMany({ where: { id: board.id, revision: boardRow.revision }, data: { revision: { increment: 1 } } });
            if (cpuRevision.count !== 1 || boardRevision.count !== 1) throw new Error('Las fichas cambiaron durante la transacción.');
            await tx.component.create({ data: { ...baseInput(variant), cooler: { create: specInput(variant) } } as Prisma.ComponentCreateInput });
            // No se tocan las demás propiedades ni las configuraciones guardadas.
        }
        return { frecuencia: 'cpu-1: 3.5 → 3.8 GHz', placa: 'B550M: añadir NVMe y SATA', nueva: variantId };
    });
    console.log(JSON.stringify({ aplicado: apply, cambios: result }, null, 2));
} catch {
    console.error('No se aplicaron cambios: el destino, las fichas o los datos ya no coinciden con la revisión.');
    process.exitCode = 1;
} finally {
    await prisma.$disconnect();
}
