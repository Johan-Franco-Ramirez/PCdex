/* PCdex: Transforma componentes del dominio en respuestas del catálogo, incluidos los enlaces externos de búsqueda. */
import type { Component } from '../../domain.js';
import { readFileSync } from 'node:fs';

type Reference = {
    id: string; nombre: string; sku: string | null; fuenteOficial: string;
    datos: Record<string, unknown>; observaciones: string;
};
type ReferenceEntry = { original: Component; reference: Reference; fechaRevision: string };

// Las fichas son documentación incluida con el backend, no datos de la base ni
// una confirmación de compatibilidad. Si faltan, el catálogo sigue disponible.
function loadReferences(): Map<string, ReferenceEntry> {
    const candidates = [
        new URL('../../../api/ejemplos/catalogo-verificado.json', import.meta.url),
        new URL('../../../../api/ejemplos/catalogo-verificado.json', import.meta.url),
    ];
    for (const file of candidates) {
        try {
            const data = JSON.parse(readFileSync(file, 'utf8'));
            const section = data.fuentes?.fichasInvestigadas20261125;
            if (!Array.isArray(data.components) || !Array.isArray(section?.fichas) || typeof section.fechaRevision !== 'string') continue;
            const result = new Map<string, ReferenceEntry>();
            for (const reference of section.fichas as Reference[]) {
                const original = data.components.find((item: Component) => item.id === reference.id) as Component | undefined;
                if (!original || typeof original.name !== 'string' || typeof original.brand !== 'string' || typeof original.model !== 'string' || typeof reference.fuenteOficial !== 'string' || typeof reference.observaciones !== 'string' || !reference.datos || typeof reference.datos !== 'object' || Array.isArray(reference.datos)) continue;
                let link: URL;
                try { link = new URL(reference.fuenteOficial); } catch { continue; }
                if (link.protocol !== 'https:' || link.username || link.password) continue;
                result.set(reference.id, { original, reference, fechaRevision: section.fechaRevision });
            }
            return result;
        } catch {
            continue;
        }
    }
    return new Map();
}
const references = loadReferences();
const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toUpperCase();

function documentedReference(component: Component) {
    const found = references.get(component.id);
    if (!found || component.category !== found.original.category
        || normalize(component.name) !== normalize(found.original.name)
        || normalize(component.brand) !== normalize(found.original.brand)
        || normalize(component.model) !== normalize(found.original.model)) return null;
    return {
        sku: found.reference.sku,
        fuenteOficial: found.reference.fuenteOficial,
        datos: found.reference.datos,
        observaciones: found.reference.observaciones,
        fechaRevision: found.fechaRevision,
        alcance: 'Referencia documental; confirma el SKU y la revisión antes de usar estos datos.'
    };
}

/** Prepara enlaces de búsqueda; no representa ofertas ni disponibilidad comprobadas. */
/** Prepara la respuesta pública del catálogo a partir de un componente del dominio. */
// Enlaces revisados por modelo; no implican precio ni disponibilidad actual.
const localStores: Record<string, {name: string; model: string; store: string; url: string}[]> = {
 'cpu-1': [{name:'AMD Ryzen 5 7600', model:'AMD Ryzen 5 7600', store:'Tauret', url:'https://tauretcomputadores.com/product/procesador-amd-ryzen-5-7600-amd-socket-am5-6-nucleos-12-hilos-38-51-ghz-graficos-amd-radeon-disipador-incluido'}],
 'motherboard-1': [{name:'MSI PRO B650-P WIFI', model:'MSI PRO B650-P WIFI', store:'Enjoy', url:'https://enjoyvideogames.com.co/product/motherboard-msi-pro-b650-p-wifi-am5-atx/'}],
 'gpu-msi-rtx-4060-ventus-2x-black-8g-oc': [{name:'MSI GeForce RTX 4060 VENTUS 2X BLACK 8G OC', model:'GeForce RTX 4060 VENTUS 2X BLACK 8G OC', store:'Speed Logic', url:'https://speedlogic.com.co/tienda/tarjetas-graficas/nvidia/tarjeta-nvidia-geforce-msi-rtx-4060-ventus-2x-negro-oc-8-gigas/'}]
};
export function catalogResponse(component: Component) {
    const query = encodeURIComponent(component.name);
    const locales = (localStores[component.id] ?? [])
        .filter(link => normalize(link.name) === normalize(component.name) && normalize(link.model) === normalize(component.model))
        .map(({ store, url }) => ({ store, url }));
    const amazon = `https://www.amazon.com/s?k=${query}`;
    const mercadolibre = `https://listado.mercadolibre.com.co/${query}`;
    const tipoPrecioCatalogo = component.estimatedPrice === null ? 'NO_DISPONIBLE' as const : component.priceKind;
    const condicionesComerciales = 'Impuestos, envío y existencias se verifican directamente en el proveedor.';
    const referenceMeta = {
        estadoVerificacion: 'PENDIENTE_VERIFICACION' as const,
        tipoPrecioCatalogo,
        fuentePrecioCatalogo: component.priceSource,
        fechaReferenciaCatalogo: component.priceReferenceDate,
        condicionesComerciales,
    };
    return {
        ...component,
        image: component.image ?? null,
        referencia_fabricante: documentedReference(component),
        links_tiendas: {
            locales,
            amazon,
            mercadolibre
        },
        proveedores_referencia: [
            ...locales.map(link => ({
                proveedor: link.store,
                tipoEnlace: 'PRODUCTO_DIRECTO' as const,
                url: link.url,
                disponibilidad: 'DESCONOCIDA' as const,
                precioObservado: null,
                moneda: 'COP' as const,
                nota: 'Enlace directo al modelo en tienda; verifica precio y existencias en el sitio.',
                ...referenceMeta,
            })),
            {
                proveedor: 'Amazon',
                tipoEnlace: 'BUSQUEDA' as const,
                url: amazon,
                disponibilidad: 'DESCONOCIDA' as const,
                precioObservado: null,
                moneda: 'COP' as const,
                nota: 'Enlace de búsqueda por nombre; confirma modelo exacto, SKU, precio y disponibilidad.',
                ...referenceMeta,
            },
            {
                proveedor: 'Mercado Libre',
                tipoEnlace: 'BUSQUEDA' as const,
                url: mercadolibre,
                disponibilidad: 'DESCONOCIDA' as const,
                precioObservado: null,
                moneda: 'COP' as const,
                nota: 'Enlace de búsqueda por nombre; confirma modelo exacto, SKU, precio y disponibilidad.',
                ...referenceMeta,
            },
        ],
    };
}
