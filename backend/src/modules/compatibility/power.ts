/* PCdex: Calcula una estimación orientativa de potencia, con un margen fijo y una utilización objetivo del 80 % de la fuente. */
import type { Component } from '../../domain.js';

// Referencias por modelo, no por familia. El identificador y los datos de la ficha
// deben coincidir para no aplicar un mínimo a una variante o ficha distinta.
const gpuReferences = [
    {
        id: 'gpu-sapphire-pulse-rx-7600-xt-16gb', brand: 'Sapphire',
        model: 'PULSE AMD Radeon RX 7600 XT 16GB', vramGB: 16, lengthMm: 250,
        minimumWatts: 600, referenceGpuWatts: 192, pcie8Required: 2,
        source: 'https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-7600-xt-16g-gddr6'
    },
    {
        id: 'gpu-msi-rtx-4060-ventus-2x-black-8g-oc', brand: 'MSI',
        model: 'GeForce RTX 4060 VENTUS 2X BLACK 8G OC', vramGB: 8, lengthMm: 199,
        // MSI publica 115 o 120 W; usar el mayor únicamente como referencia.
        minimumWatts: 550, referenceGpuWatts: 120, pcie8Required: 1,
        source: 'https://www.msi.com/Graphics-Card/GeForce-RTX-4060-VENTUS-2X-BLACK-8G-OC/Specification'
    }
] as const;

/** La referencia es una advertencia por modelo: no confirma SKU ni conectores físicos. */
export function gpuPowerReference(gpu: Component | undefined) {
    if (!gpu || gpu.category !== 'gpu') return undefined;
    const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toUpperCase();
    return gpuReferences.find(reference => reference.id === gpu.id
        && normalize(reference.brand) === normalize(gpu.brand)
        && normalize(reference.model) === normalize(gpu.model)
        && reference.vramGB === gpu.specs.vramGB
        && reference.lengthMm === gpu.specs.lengthMm);
}

/** Referencia de conectores de la fuente; no confirma los cables físicamente presentes. */
export function psuConnectorReference(psu: Component | undefined) {
    if (!psu || psu.category !== 'psu') return undefined;
    const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toUpperCase();
    if (psu.id !== 'psu-msi-mag-a650bn-pcie5-iii'
        || normalize(psu.name) !== 'MSI MAG A650BN PCIE5 III'
        || normalize(psu.brand) !== 'MSI' || normalize(psu.model) !== 'MAG A650BN PCIE5 III'
        || psu.specs.watts !== 650 || normalize(psu.specs.certification ?? '') !== '80 PLUS BRONZE') return undefined;
    return { pcie6Plus2: 2, source: 'https://www.msi.com/Power-Supply/MAG-A650BN-PCIE5-III/Specification' } as const;
}
/** Estimación provisional, no una medición ni una garantía de seguridad eléctrica. */
/** Calcula una referencia de carga y fuente recomendada; devuelve null si faltan valores válidos. */
export function estimatePower(cpuTdp: number | undefined, gpuWatts: number | undefined, psuWatts: number | undefined) {
    if (![cpuTdp, gpuWatts, psuWatts].every(value => typeof value === 'number' && Number.isFinite(value) && value > 0)) return null;
    // Margen fijo de 100 W para el resto del equipo; no mide picos ni conectores.
    const load = cpuTdp! + gpuWatts! + 100;
    // Si la carga debe ser como máximo el 80 % de la fuente, potencia mínima = carga / 0,8.
    return { estimatedLoad: load, recommendedWatts: Math.ceil(load / 0.8), meetsEstimate: load <= psuWatts! * 0.8 };
}
