/* PCdex: Coordina la evaluación de compatibilidad de una selección y presenta el resultado conjunto de las reglas. */
import { categories, type Component, type Compatibility, type Check, type Status } from './domain.js';

/** Reúne los diagnósticos sin cambiar el contrato consumido por la API. */
/** Evalúa las reglas disponibles para la selección y devuelve sus diagnósticos agrupados. */
export function compatibility(items: Component[]): Compatibility {
    const checks: Check[] = [];
    const cpu = items.find(x => x.category === 'cpu'), board = items.find(x => x.category === 'motherboard'), ram = items.find(x => x.category === 'ram'), storage = items.find(x => x.category === 'storage'), psu = items.find(x => x.category === 'psu'), box = items.find(x => x.category === 'case'), cooler = items.find(x => x.category === 'cooler'), gpu = items.find(x => x.category === 'gpu');
    const add = (rule: string, known: boolean, ok: boolean, components: (Component | undefined)[], success: string, failure: string) => checks.push({ rule, status: !known ? 'UNVERIFIED' : ok ? 'COMPATIBLE' : 'INCOMPATIBLE', componentIds: components.flatMap(x => x ? [x.id] : []), message: !known ? 'Faltan componentes o especificaciones para verificar: ' + rule : ok ? success : failure });
    add('Socket CPU / placa', !!cpu?.specs.socket && !!board?.specs.socket, cpu?.specs.socket === board?.specs.socket, [cpu, board], 'Los sockets coinciden.', 'El procesador y la placa tienen sockets diferentes.');
    add('Generación / chipset', !!cpu?.specs.generation && !!board?.specs.chipset && !!board?.specs.supportedGenerations, !!board?.specs.supportedGenerations?.includes(cpu?.specs.generation ?? ''), [cpu, board], 'La generación figura en la lista de prueba del chipset.', 'La generación del procesador no figura como admitida por esta placa.');
    add('Tipo de RAM', !!board?.specs.memoryType && !!ram?.specs.memoryType, board?.specs.memoryType === ram?.specs.memoryType, [board, ram], 'El tipo DDR coincide.', 'La RAM no es del tipo DDR que admite la placa.');
    add('Formato de placa / gabinete', !!board?.specs.formFactor && !!box?.specs.supportedFormFactors, !!box?.specs.supportedFormFactors?.includes(board?.specs.formFactor ?? ''), [board, box], 'El gabinete admite el formato de placa.', 'La placa no cabe en los formatos admitidos por el gabinete.');
    add('Interfaz de almacenamiento', !!storage?.specs.interface && !!board?.specs.storageInterfaces, !!board?.specs.storageInterfaces?.includes(storage?.specs.interface ?? ''), [storage, board], 'La placa admite la interfaz del disco.', 'La placa no admite la interfaz de almacenamiento seleccionada.');
    add('Anclaje de refrigeración', !!cpu?.specs.socket && !!cooler?.specs.sockets, !!cooler?.specs.sockets?.includes(cpu?.specs.socket ?? ''), [cpu, cooler], 'El refrigerador admite el socket.', 'El refrigerador no admite el socket del procesador.');
    const required = Math.ceil(((cpu?.specs.tdp ?? 0) + (gpu?.specs.watts ?? 0) + 100) / 0.8);
    add('Margen de potencia', !!cpu?.specs.tdp && !!gpu?.specs.watts && !!psu?.specs.watts, (psu?.specs.watts ?? 0) >= required, [cpu, gpu, psu], `Fuente suficiente: CPU + GPU + 100 W no superan el 80 % de su capacidad (mínimo ${required} W).`, `La estimación requiere ${required} W; selecciona una fuente de mayor potencia.`);
    add('Longitud GPU', !!gpu?.specs.lengthMm && !!box?.specs.maxGpuLengthMm, (gpu?.specs.lengthMm ?? Infinity) <= (box?.specs.maxGpuLengthMm ?? 0), [gpu, box], 'La longitud de GPU cabe en el gabinete.', 'La GPU es demasiado larga para el gabinete.');
    add('Altura del refrigerador', !!cooler?.specs.heightMm && !!box?.specs.maxCoolerHeightMm, (cooler?.specs.heightMm ?? Infinity) <= (box?.specs.maxCoolerHeightMm ?? 0), [cooler, box], 'La altura del refrigerador cabe en el gabinete.', 'El refrigerador supera la altura admitida.');
    if (categories.some(c => !items.some(x => x.category === c)))
        checks.push({ rule: 'Selección completa', status: 'UNVERIFIED', componentIds: [], message: 'Selecciona las ocho categorías para verificar una configuración completa.' });
    const status: Status = checks.some(x => x.status === 'INCOMPATIBLE') ? 'INCOMPATIBLE' : checks.some(x => x.status === 'UNVERIFIED') ? 'UNVERIFIED' : 'COMPATIBLE';
    return { status, checks, scope: 'Solo reglas implementadas y datos de prueba. No verifica versión BIOS, conectores, montaje de radiadores ni todas las dimensiones; confirma con fabricantes.' };
}
