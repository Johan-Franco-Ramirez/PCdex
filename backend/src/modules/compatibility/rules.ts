/* PCdex: Evalúa por separado reglas de hardware y conserva el estado compatible, incompatible o sin verificar de cada una. */
import { categories, type Component, type Check } from '../../domain.js';
import { estimatePower, gpuPowerReference, psuConnectorReference } from './power.js';

// Límites documentados por modelo; no se aplican a variantes o fichas distintas.
const memoryReferences = [
    { id: 'motherboard-1', name: 'MSI PRO B650-P WIFI', model: 'MSI PRO B650-P WIFI', socket: 'AM5', memory: 'DDR5', slots: 4, maxGB: 256, source: 'https://www.msi.com/Motherboard/PRO-B650-P-WIFI/Specification' },
    { id: 'mb-msi-b550m-pro-vdh-wifi', name: 'MSI B550M PRO-VDH WIFI', model: 'B550M PRO-VDH WIFI', socket: 'AM4', memory: 'DDR4', slots: 4, maxGB: 128, source: 'https://www.msi.com/Motherboard/B550M-PRO-VDH-WIFI/Specification' }
] as const;

export interface CompatibilityRuleOptions {
    allowIntegratedGraphics?: boolean;
}

/** Solo devuelve true cuando la ficha oficial documenta gráficos integrados en el procesador. */
export function hasDocumentedIntegratedGraphics(cpu: Component | undefined): boolean {
    if (!cpu || cpu.category !== 'cpu') return false;
    const normalize = (value: string | undefined) => value?.trim().replace(/\s+/g, ' ').toUpperCase() || '';
    const socket = normalize(cpu.specs.socket).replace(/^(AM|LGA)\s+(\d+[X]?)$/, '$1$2');
    return cpu.id === 'cpu-1' && normalize(cpu.name) === 'AMD RYZEN 5 7600' && normalize(cpu.brand) === 'AMD' && socket === 'AM5';
}

/** Evalúa cada regla con los datos disponibles y conserva los diagnósticos individuales. */
export function evaluateCompatibilityRules(items: Component[], options?: CompatibilityRuleOptions): Check[] {
    const checks: Check[] = [];
    const cpu = items.find(x => x.category === 'cpu');
    const board = items.find(x => x.category === 'motherboard');
    const ram = items.find(x => x.category === 'ram');
    const storage = items.find(x => x.category === 'storage');
    const psu = items.find(x => x.category === 'psu');
    const box = items.find(x => x.category === 'case');
    const cooler = items.find(x => x.category === 'cooler');
    const gpu = items.find(x => x.category === 'gpu');
    const usingIntegratedGraphics = Boolean(options?.allowIntegratedGraphics && !gpu && hasDocumentedIntegratedGraphics(cpu));

    // Faltan datos: sin verificar. Con datos: depende de si se cumple la regla.
    const add = (rule: string, known: boolean, ok: boolean, components: (Component | undefined)[], success: string, failure: string) => checks.push({
        rule,
        status: !known ? 'UNVERIFIED' : ok ? 'COMPATIBLE' : 'INCOMPATIBLE',
        componentIds: components.flatMap(x => x ? [x.id] : []),
        message: !known ? 'Faltan componentes o especificaciones para verificar: ' + rule : ok ? success : failure
    });
    // Solo presentación: no se eliminan números ni se asumen equivalencias entre modelos.
    const normalize = (value: string | undefined) => value?.trim().replace(/\s+/g, ' ').toUpperCase() || undefined;
    const normalizeSocket = (value: string | undefined) => normalize(value)?.replace(/^(AM|LGA)\s+(\d+[X]?)$/, '$1$2');
    const normalizeMemory = (value: string | undefined) => normalize(value)?.replace(/^DDR\s+([345])$/, 'DDR$1');
    // Normaliza variantes de escritura conocidas sin equiparar tamaños diferentes.
    const normalizeFormFactor = (value: string | undefined) => normalize(value)
        ?.replace(/^MICRO\s*-?\s*ATX$/, 'MICRO-ATX')
        .replace(/^MINI\s*-?\s*ATX$/, 'MINI-ATX')
        .replace(/^MINI\s*-?\s*ITX$/, 'MINI-ITX');
    const normalizeList = (values: string[] | undefined, normalizer: (value: string | undefined) => string | undefined) => values?.map(normalizer).filter((value): value is string => !!value) ?? [];
    const cpuSocket = normalizeSocket(cpu?.specs.socket), boardSocket = normalizeSocket(board?.specs.socket);
    // Conecta el procesador con el socket físico de la placa.
    const checkSocket = () => {
        add('Socket CPU / placa', !!cpuSocket && !!boardSocket, cpuSocket === boardSocket, [cpu, board], 'Los sockets coinciden.', 'El procesador y la placa tienen sockets diferentes.');
    };

    // Consulta la lista de referencia; la BIOS y el modelo exacto siguen requiriendo revisión.
    const checkGeneration = () => {
        const cpuGeneration = normalize(cpu?.specs.generation);
        const generations = normalizeList(board?.specs.supportedGenerations, normalize);
        const generationListed = !!cpuGeneration && !!normalize(board?.specs.chipset) && generations.includes(cpuGeneration);
        checks.push({
            rule: 'Generación / chipset',
            status: generationListed ? 'COMPATIBLE' : 'UNVERIFIED',
            componentIds: [cpu, board].flatMap(item => item ? [item.id] : []),
            message: generationListed
                ? 'La generación figura en la lista de referencia. La BIOS o UEFI inicia el hardware antes del sistema operativo; consulta al fabricante si su versión admite este procesador y modelo de placa.'
                : 'No hay datos suficientes para confirmar la generación. La BIOS o UEFI inicia el hardware antes del sistema operativo; consulta al fabricante si su versión admite este procesador y modelo de placa.'
        });
    };

    // Compara la generación DDR, sin equiparar tipos diferentes.
    const checkMemory = () => {
        const boardMemory = normalizeMemory(board?.specs.memoryType), ramMemory = normalizeMemory(ram?.specs.memoryType);
        add('Tipo de RAM', !!boardMemory && !!ramMemory, boardMemory === ramMemory, [board, ram], 'El tipo DDR coincide.', 'La RAM no es del tipo DDR que admite la placa.');
    };

    // Cuenta módulos y capacidad del kit; no confirma velocidad, BIOS o lista QVL.
    const checkMemoryCapacity = () => {
        const reference = memoryReferences.find(item => board?.id === item.id
            && normalize(board.name) === normalize(item.name) && normalize(board.brand) === 'MSI'
            && normalize(board.model) === normalize(item.model) && boardSocket === item.socket
            && normalizeMemory(board.specs.memoryType) === item.memory);
        if (!reference) return;
        const modules = ram?.specs.modules, capacity = ram?.specs.capacityGB;
        const modulesKnown = typeof modules === 'number' && Number.isInteger(modules) && modules > 0;
        const capacityKnown = typeof capacity === 'number' && Number.isFinite(capacity) && capacity > 0;
        const tooManyModules = modulesKnown && modules > reference.slots;
        const needsCapacityReview = capacityKnown && capacity > reference.maxGB;
        checks.push({
            rule: 'Capacidad y ranuras de RAM',
            status: tooManyModules ? 'INCOMPATIBLE' : !modulesKnown || !capacityKnown || needsCapacityReview ? 'UNVERIFIED' : 'COMPATIBLE',
            componentIds: [board, ram].flatMap(item => item ? [item.id] : []),
            message: tooManyModules
                ? `El kit tiene ${modules} módulos y la ficha de la placa indica ${reference.slots} ranuras.`
                : !modulesKnown || !capacityKnown
                    ? 'Faltan la cantidad de módulos o la capacidad del kit para comparar con la placa.'
                    : needsCapacityReview
                        ? `El kit tiene ${capacity} GB y la ficha de la placa indica hasta ${reference.maxGB} GB. Confirma el límite y la versión de BIOS.`
                        : `El número de módulos no supera las ${reference.slots} ranuras y la capacidad no supera los ${reference.maxGB} GB indicados; confirma CPU, BIOS, velocidad y lista de memoria compatible.`
        });
    };

    // Comprueba si el gabinete declara admitir el formato de la placa.
    const checkBoardSize = () => {
        const boardFormat = normalizeFormFactor(board?.specs.formFactor), caseFormats = normalizeList(box?.specs.supportedFormFactors, normalizeFormFactor);
        add('Formato de placa / gabinete', !!boardFormat && caseFormats.length > 0, !!boardFormat && caseFormats.includes(boardFormat), [board, box], 'El gabinete admite el formato de placa.', 'La placa no cabe en los formatos admitidos por el gabinete.');
    };

    // Solo confirma una interfaz listada; ranura, tamaño y conexiones necesitan más datos.
    const checkStorage = () => {
        const storageInterface = normalize(storage?.specs.interface), storageInterfaces = normalizeList(board?.specs.storageInterfaces, normalize);
        const storageListed = !!storageInterface && storageInterfaces.includes(storageInterface);
        checks.push({
            rule: 'Interfaz de almacenamiento',
            status: storageListed ? 'COMPATIBLE' : 'UNVERIFIED',
            componentIds: [storage, board].flatMap(item => item ? [item.id] : []),
            message: storageListed
                ? 'La interfaz figura en la lista de referencia; confirma también ranura, tamaño y conexiones compartidas.'
                : 'No se pudo confirmar la interfaz con los datos disponibles. Revisa protocolo, ranura y tamaño en el manual de la placa.'
        });
    };

    // Revisa el anclaje y deja LGA115x pendiente si falta el socket concreto.
    const checkCoolerSocket = () => {
        const coolerSockets = normalizeList(cooler?.specs.sockets, normalizeSocket);
        const family115x = !!cpuSocket && ['LGA1150', 'LGA1151', 'LGA1155', 'LGA1156'].includes(cpuSocket) && !!coolerSockets?.includes('LGA115X');
        if (family115x && !coolerSockets?.includes(cpuSocket!)) {
            checks.push({ rule: 'Anclaje de refrigeración', status: 'UNVERIFIED', componentIds: [cpu, cooler].flatMap(item => item ? [item.id] : []), message: 'La lista menciona LGA115x; confirma que el modelo y el kit de montaje incluyan el socket concreto.' });
        } else {
            add('Anclaje de refrigeración', !!cpuSocket && !!coolerSockets?.length, !!cpuSocket && !!coolerSockets?.includes(cpuSocket), [cpu, cooler], 'El refrigerador admite el socket; confirma que el kit de montaje esté incluido.', 'El refrigerador no admite el socket del procesador.');
        }
    };

    // Usa una estimación provisional; no comprueba picos ni conectores eléctricos.
    const checkPower = () => {
        if (usingIntegratedGraphics && cpu) {
            const cpuTdp = cpu.specs.tdp;
            const availableWatts = psu?.specs.watts;
            const validTdp = typeof cpuTdp === 'number' && Number.isFinite(cpuTdp) && cpuTdp > 0;
            const validPsu = typeof availableWatts === 'number' && Number.isFinite(availableWatts) && availableWatts > 0;
            if (!validTdp || !validPsu) {
                checks.push({
                    rule: 'Margen de potencia',
                    status: 'UNVERIFIED',
                    componentIds: [cpu, psu].flatMap(item => item ? [item.id] : []),
                    message: 'Falta información de TDP del procesador o potencia de la fuente para verificar el margen sin tarjeta gráfica dedicada.'
                });
                return;
            }
            const load = cpuTdp + 100;
            const recommendedWatts = Math.ceil(load / 0.8);
            const meetsEstimate = load <= availableWatts * 0.8;
            checks.push({
                rule: 'Margen de potencia',
                status: meetsEstimate ? 'COMPATIBLE' : 'UNVERIFIED',
                componentIds: [cpu, psu].flatMap(item => item ? [item.id] : []),
                message: meetsEstimate
                    ? `Con gráficos integrados documentados (${cpu.name}), la fuente de ${availableWatts} W cumple la estimación provisional de ${recommendedWatts} W.`
                    : `Con gráficos integrados documentados (${cpu.name}), la carga estimada supera el 80 % de la fuente (referencia provisional: ${recommendedWatts} W).`
            });
            return;
        }
        const reference = gpuPowerReference(gpu);
        // Si falta potencia propia, la ficha ayuda a orientar, pero no confirma la
        // revisión concreta ni convierte el resultado en verificado.
        const usingReferenceWatts = gpu?.specs.watts === undefined && !!reference;
        const gpuWatts = usingReferenceWatts ? reference!.referenceGpuWatts : gpu?.specs.watts;
        const power = estimatePower(cpu?.specs.tdp, gpuWatts, psu?.specs.watts);
        const availableWatts = psu?.specs.watts;
        const hasPsu = typeof availableWatts === 'number' && Number.isFinite(availableWatts) && availableWatts > 0;
        const belowReference = !!reference && hasPsu && availableWatts < reference.minimumWatts;
        checks.push({
            rule: 'Margen de potencia',
            status: power?.meetsEstimate && !belowReference && !usingReferenceWatts ? 'COMPATIBLE' : 'UNVERIFIED',
            componentIds: [cpu, gpu, psu].flatMap(item => item ? [item.id] : []),
            message: belowReference
                ? `La fuente tiene ${availableWatts} W; la ficha de referencia del modelo de GPU recomienda al menos ${reference!.minimumWatts} W. Confirma SKU, conectores y recomendaciones del fabricante.`
                : !power
                ? 'Aún no podemos calcular si la fuente tiene suficiente potencia. Selecciona procesador, tarjeta gráfica y fuente; si ya están seleccionados, falta información de consumo o potencia en alguna ficha. No significa que sean incompatibles: hay que revisar esos datos antes de elegir la fuente.'
                : usingReferenceWatts
                    ? power.meetsEstimate
                        ? `La estimación provisional usa ${reference!.referenceGpuWatts} W de una ficha del modelo; considera al menos ${Math.max(power.recommendedWatts, reference!.minimumWatts)} W, incluida la recomendación del fabricante. Confirma la revisión, el consumo real y los conectores.`
                        : `La estimación provisional usa ${reference!.referenceGpuWatts} W de una ficha del modelo; considera al menos ${Math.max(power.recommendedWatts, reference!.minimumWatts)} W y la fuente seleccionada queda por debajo. Confirma la revisión, el consumo real y los conectores.`
                : power.meetsEstimate
                    ? reference
                        ? `La fuente cumple la estimación provisional de ${power.recommendedWatts} W y la referencia de ${reference.minimumWatts} W del modelo de GPU; confirma SKU, picos y conectores.`
                        : `La fuente cumple la estimación provisional de ${power.recommendedWatts} W; no se han verificado el mínimo recomendado por el fabricante, los picos ni los conectores.`
                    : `La potencia estimada supera el 80 % de la fuente; la referencia provisional es ${power.recommendedWatts} W. Revisa picos, conectores y recomendaciones del fabricante antes de elegir.`
        });
    };

    // Las fichas solo permiten orientar: los cables presentes no se han inspeccionado.
    const checkGpuConnectors = () => {
        const gpuReference = gpuPowerReference(gpu), psuReference = psuConnectorReference(psu);
        if (!gpuReference || !psuReference) return;
        const enough = psuReference.pcie6Plus2 >= gpuReference.pcie8Required;
        checks.push({
            rule: 'Conectores de alimentación GPU', status: 'UNVERIFIED',
            componentIds: [gpu, psu].flatMap(item => item ? [item.id] : []),
            message: enough
                ? `Las fichas indican ${gpuReference.pcie8Required} ${gpuReference.pcie8Required === 1 ? 'conector' : 'conectores'} PCIe de 8 pines para la gráfica y ${psuReference.pcie6Plus2} de 6+2 pines en la fuente. Confirma las variantes y los cables físicos antes de conectar.`
                : `Las fichas indican ${gpuReference.pcie8Required} conectores PCIe de 8 pines para la gráfica y ${psuReference.pcie6Plus2} de 6+2 pines en la fuente. Revisa los cables y las opciones admitidas por el fabricante.`
        });
    };

    // Compara longitud disponible y longitud de la tarjeta gráfica.
    const checkGpuLength = () => {
        if (usingIntegratedGraphics && cpu) {
            checks.push({
                rule: 'Longitud GPU',
                status: 'COMPATIBLE',
                componentIds: [cpu, box].flatMap(item => item ? [item.id] : []),
                message: 'Configuración con gráficos integrados documentados del procesador; no requiere espacio para tarjeta gráfica dedicada.'
            });
            return;
        }
        // Corsair limita el espacio de GPU con un radiador frontal en el 4000D.
        // La selección actual no informa dónde se monta; no asumimos su posición.
        const coolerType = normalize(cooler?.specs.type);
        const liquid = !!coolerType && (coolerType.includes('LIQUID') || coolerType.includes('LÍQUID') || coolerType.includes('AIO'));
        const corsair4000d = box?.id === 'case-1' && normalize(box.brand) === 'CORSAIR'
            && normalize(box.model) === 'CORSAIR 4000D AIRFLOW' && box.specs.maxGpuLengthMm === 360;
        const length = gpu?.specs.lengthMm;
        if (liquid && corsair4000d && typeof length === 'number' && Number.isFinite(length) && length >= 340 && length <= 360) {
            checks.push({ rule: 'Longitud GPU', status: 'UNVERIFIED', componentIds: [gpu, box, cooler].flatMap(item => item ? [item.id] : []), message: 'La gráfica cabe en el límite general del gabinete, pero un radiador frontal reduce el espacio. Revisa la posición del radiador y las medidas antes de montar.' });
            return;
        }
        add('Longitud GPU', !!gpu?.specs.lengthMm && !!box?.specs.maxGpuLengthMm, (gpu?.specs.lengthMm ?? Infinity) <= (box?.specs.maxGpuLengthMm ?? 0), [gpu, box], 'La longitud de GPU cabe en el gabinete.', 'La GPU es demasiado larga para el gabinete.');
    };

    // La altura solo se compara para refrigeradores de aire; los radiadores requieren otros datos.
    const checkCoolerHeight = () => {
        const coolerType = cooler?.specs.type?.trim().toLowerCase();
        if (coolerType === 'aire' || coolerType === 'air') {
            add('Altura del refrigerador', !!cooler?.specs.heightMm && !!box?.specs.maxCoolerHeightMm, (cooler?.specs.heightMm ?? Infinity) <= (box?.specs.maxCoolerHeightMm ?? 0), [cooler, box], 'La altura del refrigerador de aire cabe en el gabinete.', 'El refrigerador de aire supera la altura admitida.');
        } else {
            checks.push({ rule: 'Altura del refrigerador', status: 'UNVERIFIED', componentIds: [cooler, box].flatMap(item => item ? [item.id] : []), message: 'Para refrigeración líquida o de tipo desconocido, comprueba radiador y posición de montaje en el gabinete.' });
        }
    };

    // Una selección incompleta necesita revisión, aunque sus piezas no se contradigan.
    const checkSelection = () => {
        const required = usingIntegratedGraphics ? categories.filter(c => c !== 'gpu') : categories;
        if (required.some(c => !items.some(x => x.category === c)))
            checks.push({
                rule: 'Selección completa',
                status: 'UNVERIFIED',
                componentIds: [],
                message: usingIntegratedGraphics
                    ? 'Selecciona las siete categorías requeridas para verificar una configuración con gráficos integrados.'
                    : 'Selecciona las ocho categorías para verificar una configuración completa.'
            });
    };

    checkSocket();
    checkGeneration();
    checkMemory();
    checkMemoryCapacity();
    checkBoardSize();
    checkStorage();
    checkCoolerSocket();
    checkPower();
    checkGpuConnectors();
    checkGpuLength();
    checkCoolerHeight();
    checkSelection();
    return checks;
}
