import type { Component, Category } from '../../domain.js';
import { catalogResponse } from './catalog.presenter.js';

/** Nombres de categoría definidos por cada contrato; no son equivalencias entre modelos. */
export const mainCategories: Record<Category, string> = {
    cpu: 'CPU', gpu: 'GPU', motherboard: 'MOTHERBOARD', ram: 'RAM',
    storage: 'STORAGE', psu: 'PSU', case: 'CASE', cooler: 'COOLER',
};

/** Presenta una pieza del catálogo local en el contrato histórico de main. */
export function toMainCatalogResponse(component: Component) {
    const value = catalogResponse(component);
    const details: Record<string, unknown> = { componente_id: component.id };
    if (component.category === 'cpu') Object.assign(details, { socket: component.specs.socket, nucleos: component.specs.cores, tdp: component.specs.tdp });
    if (component.category === 'gpu') Object.assign(details, { vram: component.specs.vramGB });
    if (component.category === 'motherboard') Object.assign(details, { socket: component.specs.socket, tipo_ram: component.specs.memoryType, formato: component.specs.formFactor });
    if (component.category === 'ram') Object.assign(details, { tipo: component.specs.memoryType, capacidad: component.specs.capacityGB });
    if (component.category === 'storage') Object.assign(details, { tipo: component.specs.type, capacidad: component.specs.capacityGB });
    if (component.category === 'psu') Object.assign(details, { vatios: component.specs.watts, certificacion: component.specs.certification });
    if (component.category === 'cooler') Object.assign(details, { tipo: component.specs.type });
    const fields = { cpu: 'procesador', gpu: 'tarjetaGrafica', motherboard: 'placaMadre', ram: 'memoriaRAM', storage: 'almacenamiento', psu: 'fuentePoder', case: 'gabinete', cooler: 'refrigeracion' } as const;
    // La potencia de una GPU no se renombra a TDP: son datos diferentes.
    return {
        ...value, nombre: component.name, marca: component.brand, categoria: mainCategories[component.category],
        precio: component.estimatedPrice === null ? null : component.estimatedPrice.toFixed(2), moneda: component.currency,
        [fields[component.category]]: details,
    };
}
