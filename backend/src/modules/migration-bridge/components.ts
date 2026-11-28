import { Prisma, type PrismaClient } from '@prisma/client';
import { baseInput, specInput } from '../catalog/catalog.repository.js';
import { component as validateComponent, id as validateId } from '../../validation.js';
import { labels } from '../../domain.js';

const include = {
    procesador: true, tarjetaGrafica: true, placaMadre: true, memoriaRAM: true,
    fuentePoder: true, almacenamiento: true, gabinete: true, refrigeracion: true,
} satisfies Prisma.ComponenteInclude;
type Source = Prisma.ComponenteGetPayload<{ include: typeof include }>;
const categoryNames = {
    CPU: 'cpu', GPU: 'gpu', MOTHERBOARD: 'motherboard', RAM: 'ram',
    STORAGE: 'storage', PSU: 'psu', CASE: 'case', COOLER: 'cooler',
} as const;

export class ComponentBridgeConflict extends Error {
    constructor() { super('El catálogo contiene IDs, categorías o datos que requieren revisión; no se migró ningún componente.'); }
}

/**
 * Copia solo piezas nuevas con un mapa uno a uno. Las piezas existentes deben
 * conciliarse por separado: no se presume identidad a partir del nombre.
 * Las tablas de main se conservan como fuente para los campos sin equivalencia.
 */
export async function copyMainComponents(prisma: PrismaClient, targetIds: ReadonlyMap<string, string>): Promise<number> {
    return prisma.$transaction(async tx => {
        const source = await tx.componente.findMany({ include, orderBy: { id: 'asc' } });
        const target: string[] = [];
        const prepared = source.map((item: Source) => {
            const key = item.categoria.trim().toUpperCase() as keyof typeof categoryNames;
            const category = categoryNames[key];
            const mappedId = targetIds.get(item.id);
            if (!category || !mappedId) throw new ComponentBridgeConflict();
            try { validateId(mappedId); } catch { throw new ComponentBridgeConflict(); }
            const price = item.precio === null ? null : Number(item.precio);
            if (price !== null && (!Number.isFinite(price) || !item.precio!.equals(new Prisma.Decimal(price.toFixed(2))))) throw new ComponentBridgeConflict();
            target.push(mappedId);
            const notes = ['Datos procedentes de main; modelo comercial y precio requieren comprobación.'];
            const specs: Record<string, unknown> = {};
            if (category === 'cpu' && item.procesador) Object.assign(specs, { socket: item.procesador.socket, cores: item.procesador.nucleos, tdp: item.procesador.tdp });
            if (category === 'gpu' && item.tarjetaGrafica) {
                specs.vramGB = Number(item.tarjetaGrafica.vram);
                notes.push(`TDP de la ficha original: ${item.tarjetaGrafica.tdp} W; no se asigna automáticamente como consumo eléctrico.`);
            }
            if (category === 'motherboard' && item.placaMadre) Object.assign(specs, { socket: item.placaMadre.socket, memoryType: item.placaMadre.tipo_ram, formFactor: item.placaMadre.formato });
            if (category === 'ram' && item.memoriaRAM) Object.assign(specs, { memoryType: item.memoriaRAM.tipo, capacityGB: item.memoriaRAM.capacidad });
            if (category === 'storage' && item.almacenamiento) Object.assign(specs, { type: item.almacenamiento.tipo, capacityGB: item.almacenamiento.capacidad });
            if (category === 'psu' && item.fuentePoder) Object.assign(specs, { watts: item.fuentePoder.vatios, certification: item.fuentePoder.certificacion });
            if (category === 'case' && item.gabinete) notes.push(`Formato indicado por la ficha original: ${item.gabinete.formato}; comprueba las placas admitidas.`);
            if (category === 'cooler' && item.refrigeracion) {
                specs.type = item.refrigeracion.tipo;
                if (item.refrigeracion.tdp_soportado !== null) notes.push(`TDP admitido indicado por la ficha original: ${item.refrigeracion.tdp_soportado} W; requiere comprobación.`);
            }
            try {
                return validateComponent({
                    id: mappedId, category, name: item.nombre, brand: item.marca, model: 'Modelo no especificado',
                    description: notes.join(' '), estimatedPrice: price,
                    priceSource: item.precio === null ? null : 'Registro de main; sin verificar', priceReferenceDate: null,
                    priceKind: 'ESTIMATED', currency: 'COP', active: true, specs,
                }, mappedId);
            } catch { throw new ComponentBridgeConflict(); }
        });
        if (new Set(target).size !== target.length) throw new ComponentBridgeConflict();
        if (await tx.component.count({ where: { id: { in: target } } })) throw new ComponentBridgeConflict();
        for (const item of prepared) {
            await tx.category.upsert({ where: { id: item.category }, create: { id: item.category, name: labels[item.category] }, update: {} });
            await tx.component.create({ data: {
                ...baseInput(item), [item.category]: { create: specInput(item) },
            } as Prisma.ComponentCreateInput });
        }
        return prepared.length;
    }, { isolationLevel: 'Serializable', timeout: 30000 });
}
