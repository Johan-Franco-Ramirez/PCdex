/* PCdex: Motor determinista de recomendación y validación técnica de configuraciones sobre el catálogo real. */
import { compatibility } from '../../compatibility.js';
import { categories, labels, type Category, type Compatibility, type Component, type Profile } from '../../domain.js';
import { hasDocumentedIntegratedGraphics } from '../compatibility/rules.js';
import type {
    ChatProposalAlternative,
    ChatProposalComponent,
    ChatRecommendationProposal,
} from './chat.types.js';

const MAX_SEARCH_NODES = 100_000;
const SEVEN_PART_ORDER: Category[] = ['cpu', 'motherboard', 'ram', 'psu', 'case', 'storage', 'cooler'];
const EIGHT_PART_ORDER: Category[] = ['cpu', 'motherboard', 'ram', 'gpu', 'psu', 'case', 'storage', 'cooler'];

export function formatCop(value: number): string {
    return `${new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(Math.round(value))} COP`;
}

function toCents(amount: number): number {
    return Math.round(amount * 100);
}

function fromCents(cents: number): number {
    return cents / 100;
}

function buildKeySpecs(item: Component): string[] {
    if (item.category === 'cpu') {
        const parts: string[] = [];
        if (item.specs.socket) parts.push(`Socket ${item.specs.socket}`);
        if (item.specs.cores) parts.push(`${item.specs.cores} núcleos`);
        if (item.specs.tdp) parts.push(`TDP ${item.specs.tdp} W`);
        if (hasDocumentedIntegratedGraphics(item)) parts.push('Gráficos integrados');
        return parts;
    }
    if (item.category === 'gpu') {
        const parts: string[] = [];
        if (item.specs.vramGB) parts.push(`${item.specs.vramGB} GB VRAM`);
        if (item.specs.memoryType) parts.push(item.specs.memoryType);
        if (item.specs.watts) parts.push(`${item.specs.watts} W`);
        if (item.specs.lengthMm) parts.push(`${item.specs.lengthMm} mm`);
        return parts;
    }
    if (item.category === 'motherboard') {
        return [
            item.specs.socket,
            item.specs.chipset,
            item.specs.memoryType,
            item.specs.formFactor,
        ].filter((v): v is string => Boolean(v));
    }
    if (item.category === 'ram') {
        const parts: string[] = [];
        if (item.specs.memoryType) parts.push(item.specs.memoryType);
        if (item.specs.capacityGB) parts.push(`${item.specs.capacityGB} GB`);
        if (item.specs.frequencyMHz) parts.push(`${item.specs.frequencyMHz} MHz`);
        if (item.specs.modules) parts.push(`${item.specs.modules} módulos`);
        return parts;
    }
    if (item.category === 'storage') {
        const parts: string[] = [];
        if (item.specs.type) parts.push(item.specs.type);
        if (item.specs.capacityGB) parts.push(`${item.specs.capacityGB} GB`);
        if (item.specs.interface) parts.push(item.specs.interface);
        return parts;
    }
    if (item.category === 'psu') {
        return [
            item.specs.watts ? `${item.specs.watts} W` : undefined,
            item.specs.certification,
        ].filter((v): v is string => Boolean(v));
    }
    if (item.category === 'case') {
        const parts: string[] = [];
        if (item.specs.supportedFormFactors?.length) parts.push(item.specs.supportedFormFactors.join('/'));
        if (item.specs.maxGpuLengthMm) parts.push(`GPU máx ${item.specs.maxGpuLengthMm} mm`);
        if (item.specs.maxCoolerHeightMm) parts.push(`Cooler máx ${item.specs.maxCoolerHeightMm} mm`);
        return parts;
    }
    const parts: string[] = [];
    if (item.specs.type) parts.push(item.specs.type);
    if (item.specs.heightMm) parts.push(`${item.specs.heightMm} mm`);
    return parts;
}

function componentReason(item: Component, profile: Profile, usesIntegratedGraphics: boolean): string {
    if (item.category === 'cpu') {
        if (usesIntegratedGraphics) {
            return 'Incluye gráficos integrados documentados y bajo consumo para oficina/estudio sin necesidad de GPU dedicada.';
        }
        return profile === 'trabajo' || profile === 'diseño'
            ? 'Buen equilibrio multinúcleo para compilación, multitarea y cargas de trabajo sostenidas.'
            : 'Rendimiento sólido por núcleo y compatibilidad verificada con la plataforma.';
    }
    if (item.category === 'gpu') {
        return profile === 'diseño'
            ? 'Aceleración gráfica dedicada y VRAM adecuada para edición y render.'
            : 'Gráfica dedicada seleccionada para rendimiento sostenido dentro del presupuesto.';
    }
    if (item.category === 'motherboard') {
        return 'Socket, tipo de RAM, chipset y ranuras de almacenamiento verificados con el conjunto.';
    }
    if (item.category === 'ram') {
        return 'Tipo DDR compatible con la placa y capacidad adecuada para multitarea fluida.';
    }
    if (item.category === 'storage') {
        return item.specs.type === 'SSD' || item.specs.interface?.toUpperCase().includes('NVME')
            ? 'Unidad de estado sólido para arranque rápido del sistema y apertura ágil de aplicaciones.'
            : 'Almacenamiento compatible con las interfaces de la placa base.';
    }
    if (item.category === 'psu') {
        return 'Potencia verificada por debajo del 80 % de carga estimada para operar con margen térmico y eléctrico.';
    }
    if (item.category === 'case') {
        return 'Formato compatible con la motherboard y espacio libre verificado para disipador y tarjeta gráfica.';
    }
    return 'Compatible con el socket del procesador y altura admitida por el gabinete.';
}

function toProposalComponent(item: Component, profile: Profile, usesIntegratedGraphics: boolean): ChatProposalComponent {
    return {
        id: item.id,
        category: item.category,
        categoryLabel: labels[item.category],
        name: item.name,
        brand: item.brand,
        estimatedPrice: item.estimatedPrice,
        priceKind: item.priceKind,
        keySpecs: buildKeySpecs(item),
        reason: componentReason(item, profile, usesIntegratedGraphics),
    };
}

export interface SelectionValidationResult {
    valid: boolean;
    missingIds: string[];
    inactiveIds: string[];
    missingPriceIds: string[];
    duplicateCategories: Category[];
    items: Component[];
    totalCost: number | null;
    usesIntegratedGraphics: boolean;
    compatibility: Compatibility;
}

/** Valida de forma determinista IDs, precios reales, categorías duplicadas y reglas de compatibilidad. */
export function validateRecommendationSelection(
    catalog: Component[],
    componentIds: string[],
    options?: { allowIntegratedGraphics?: boolean },
): SelectionValidationResult {
    const byId = new Map(catalog.map(item => [item.id, item]));
    const missingIds: string[] = [];
    const inactiveIds: string[] = [];
    const items: Component[] = [];

    for (const id of componentIds) {
        const found = byId.get(id);
        if (!found) {
            missingIds.push(id);
            continue;
        }
        if (!found.active) inactiveIds.push(id);
        items.push(found);
    }

    const categoryCount = new Map<Category, number>();
    for (const item of items) {
        categoryCount.set(item.category, (categoryCount.get(item.category) ?? 0) + 1);
    }
    const duplicateCategories = categories.filter(c => (categoryCount.get(c) ?? 0) > 1);
    const missingPriceIds = items.filter(item => item.estimatedPrice === null || item.estimatedPrice <= 0).map(item => item.id);
    const totalCost = missingPriceIds.length === 0
        ? fromCents(items.reduce((sum, item) => sum + toCents(item.estimatedPrice!), 0))
        : null;

    const cpu = items.find(item => item.category === 'cpu');
    const hasGpu = items.some(item => item.category === 'gpu');
    const allowIntegrated = Boolean(options?.allowIntegratedGraphics && !hasGpu && hasDocumentedIntegratedGraphics(cpu));
    const compat = compatibility(items, { allowIntegratedGraphics: allowIntegrated });

    const valid =
        missingIds.length === 0
        && inactiveIds.length === 0
        && duplicateCategories.length === 0
        && missingPriceIds.length === 0
        && compat.status === 'COMPATIBLE';

    return {
        valid,
        missingIds,
        inactiveIds,
        missingPriceIds,
        duplicateCategories,
        items,
        totalCost,
        usesIntegratedGraphics: allowIntegrated,
        compatibility: compat,
    };
}

function scoreCombination(
    selected: Component[],
    profile: Profile,
    totalCents: number,
    usesIntegrated: boolean,
    minimizeCostOnly: boolean,
): number[] {
    if (minimizeCostOnly) {
        const storage = selected.find(x => x.category === 'storage');
        const isSsd = storage?.specs.type === 'SSD' || Boolean(storage?.specs.interface?.toUpperCase().includes('NVME'));
        return [isSsd ? 1 : 0, -totalCents];
    }

    const cpu = selected.find(x => x.category === 'cpu');
    const gpu = selected.find(x => x.category === 'gpu');
    const ram = selected.find(x => x.category === 'ram');
    const storage = selected.find(x => x.category === 'storage');

    const cpuCores = cpu?.specs.cores ?? 0;
    const cpuFreq = Math.round((cpu?.specs.frequencyGHz ?? 0) * 10);
    const ramGb = ram?.specs.capacityGB ?? 0;
    const gpuVram = gpu?.specs.vramGB ?? 0;
    const gpuPrice = gpu?.estimatedPrice ? toCents(gpu.estimatedPrice) : 0;
    const isSsd = storage?.specs.type === 'SSD' || Boolean(storage?.specs.interface?.toUpperCase().includes('NVME')) ? 1 : 0;
    const storageGb = storage?.specs.capacityGB ?? 0;

    if (profile === 'oficina' || profile === 'estudio') {
        // Oficina/estudio: SSD primero, luego suficiente RAM (16-32GB), iGPU preferida, menor costo total.
        const sufficientRam = ramGb >= 16 ? 1 : 0;
        return [usesIntegrated ? 1 : 0, isSsd, sufficientRam, storageGb >= 500 ? 1 : 0, -totalCents];
    }
    if (profile === 'trabajo') {
        // Programación/trabajo: núcleos CPU, RAM >= 32 GB, SSD/NVMe, capacidad SSD, luego costo.
        return [cpuCores, ramGb, isSsd, storageGb, gpu ? 1 : 0, -totalCents];
    }
    if (profile === 'diseño') {
        // Edición/diseño: RAM, VRAM GPU, núcleos CPU, SSD NVMe.
        return [ramGb, gpuVram, cpuCores, isSsd, storageGb, -totalCents];
    }
    // Gaming: VRAM GPU, nivel de GPU, núcleos CPU, RAM, frecuencia CPU, SSD.
    return [gpuVram, gpuPrice, cpuCores, ramGb, cpuFreq, isSsd, -totalCents];
}

function compareScores(next: number[], current: number[]): boolean {
    for (let i = 0; i < Math.max(next.length, current.length); i++) {
        const a = next[i] ?? 0;
        const b = current[i] ?? 0;
        if (a !== b) return a > b;
    }
    return false;
}

function searchBestBuild(
    catalog: Component[],
    budgetCents: number,
    profile: Profile,
    mode: 'igpu' | 'dedicated',
    minimizeCostOnly: boolean,
): { items: Component[]; totalCents: number; compatibility: Compatibility } | null {
    const order = mode === 'igpu' ? SEVEN_PART_ORDER : EIGHT_PART_ORDER;
    const allowIntegrated = mode === 'igpu';
    const eligible = catalog.filter(item => {
        if (!item.active || item.estimatedPrice === null || item.estimatedPrice <= 0) return false;
        if (toCents(item.estimatedPrice) > budgetCents) return false;
        if (mode === 'igpu' && item.category === 'cpu') {
            return hasDocumentedIntegratedGraphics(item);
        }
        return true;
    });

    const pools = new Map<Category, Component[]>(
        order.map(category => [
            category,
            eligible
                .filter(item => item.category === category)
                .sort((a, b) => toCents(a.estimatedPrice!) - toCents(b.estimatedPrice!) || a.id.localeCompare(b.id)),
        ]),
    );

    if (order.some(category => !pools.get(category)?.length)) {
        return null;
    }

    const minRemaining = Array<number>(order.length + 1).fill(0);
    for (let i = order.length - 1; i >= 0; i--) {
        const category = order[i]!;
        const cheapest = pools.get(category)![0]!;
        minRemaining[i] = minRemaining[i + 1]! + toCents(cheapest.estimatedPrice!);
    }

    if (minRemaining[0]! > budgetCents) {
        return null;
    }

    let nodes = 0;
    let bestItems: Component[] | null = null;
    let bestTotalCents = 0;
    let bestScore: number[] = [];

    const visit = (index: number, chosen: Component[], costCents: number): void => {
        if (++nodes > MAX_SEARCH_NODES) return;
        if (costCents + minRemaining[index]! > budgetCents) return;

        if (index === order.length) {
            const evalResult = compatibility(chosen, { allowIntegratedGraphics: allowIntegrated });
            if (evalResult.status !== 'COMPATIBLE') return;
            const candidateScore = scoreCombination(chosen, profile, costCents, allowIntegrated, minimizeCostOnly);
            if (!bestItems || compareScores(candidateScore, bestScore)) {
                bestItems = [...chosen];
                bestTotalCents = costCents;
                bestScore = candidateScore;
            }
            return;
        }

        const category = order[index]!;
        for (const candidate of pools.get(category)!) {
            if (nodes > MAX_SEARCH_NODES) return;
            const nextCost = costCents + toCents(candidate.estimatedPrice!);
            if (nextCost + minRemaining[index + 1]! > budgetCents) break;
            const nextChosen = [...chosen, candidate];
            const partial = compatibility(nextChosen, { allowIntegratedGraphics: allowIntegrated });
            if (partial.checks.some(check => check.status === 'INCOMPATIBLE')) continue;
            visit(index + 1, nextChosen, nextCost);
        }
    };

    visit(0, [], 0);
    if (!bestItems) return null;
    const finalCompat = compatibility(bestItems, { allowIntegratedGraphics: allowIntegrated });
    return { items: bestItems, totalCents: bestTotalCents, compatibility: finalCompat };
}

const PROFILE_TITLE: Record<Profile, string> = {
    oficina: 'Oficina y productividad diaria',
    estudio: 'Estudio y multitarea académica',
    trabajo: 'Programación y trabajo técnico',
    gaming: 'Gaming y alto rendimiento gráfico',
    diseño: 'Edición, diseño y creación multimedia',
};

const EXTERNAL_COSTS_NOTICE =
    'Precios de referencia DEMO/estimados en COP del catálogo PCdex; no son cotizaciones comerciales garantizadas ni incluyen monitor, periféricos, licencia de sistema operativo o envío.';

export interface RecommendRequest {
    version: number;
    budgetCop: number;
    profile: Profile;
    wantsDedicatedGpu?: boolean | null;
    preferences?: string[];
}

/** Construye una recomendación verificada y estrictamente acotada al presupuesto o informa inviabilidad real. */
export function recommendConfiguration(catalog: Component[], request: RecommendRequest): ChatRecommendationProposal {
    const budgetCents = toCents(request.budgetCop);
    const { profile, version } = request;
    const wantsDedicated = request.wantsDedicatedGpu;

    let selected: { items: Component[]; totalCents: number; compatibility: Compatibility; usesIntegrated: boolean } | null = null;

    if (profile === 'gaming' || profile === 'diseño' || wantsDedicated === true) {
        const dedicated = searchBestBuild(catalog, budgetCents, profile, 'dedicated', false);
        if (dedicated) selected = { ...dedicated, usesIntegrated: false };
    } else if (profile === 'oficina' || profile === 'estudio' || wantsDedicated === false) {
        const igpu = searchBestBuild(catalog, budgetCents, profile, 'igpu', false);
        if (igpu) {
            selected = { ...igpu, usesIntegrated: true };
        } else if (wantsDedicated !== false) {
            const dedicated = searchBestBuild(catalog, budgetCents, profile, 'dedicated', false);
            if (dedicated) selected = { ...dedicated, usesIntegrated: false };
        }
    } else {
        // Perfil trabajo / programación: evalúa iGPU y GPU dedicada, quedándose con la mejor puntuación dentro del presupuesto.
        const igpu = searchBestBuild(catalog, budgetCents, profile, 'igpu', false);
        const dedicated = searchBestBuild(catalog, budgetCents, profile, 'dedicated', false);
        if (igpu && dedicated) {
            const sIgpu = scoreCombination(igpu.items, profile, igpu.totalCents, true, false);
            const sDed = scoreCombination(dedicated.items, profile, dedicated.totalCents, false, false);
            selected = compareScores(sDed, sIgpu)
                ? { ...dedicated, usesIntegrated: false }
                : { ...igpu, usesIntegrated: true };
        } else if (dedicated) {
            selected = { ...dedicated, usesIntegrated: false };
        } else if (igpu) {
            selected = { ...igpu, usesIntegrated: true };
        }
    }

    if (selected) {
        const totalCost = fromCents(selected.totalCents);
        const remainingBudget = fromCents(budgetCents - selected.totalCents);
        const validation = validateRecommendationSelection(
            catalog,
            selected.items.map(item => item.id),
            { allowIntegratedGraphics: selected.usesIntegrated },
        );

        const isVerifiedValid = validation.valid && totalCost <= request.budgetCop;
        const status = isVerifiedValid
            ? 'VALID'
            : validation.compatibility.status === 'INCOMPATIBLE'
                ? 'INCOMPATIBLE'
                : 'UNVERIFIED';

        return {
            version,
            title: `PC ${PROFILE_TITLE[profile]}`,
            profile,
            requestedBudget: request.budgetCop,
            totalCost,
            remainingBudget,
            usesIntegratedGraphics: selected.usesIntegrated,
            status,
            compatibilityStatus: validation.compatibility.status,
            canLoadInBuilder: isVerifiedValid,
            loadDisabledReason: isVerifiedValid
                ? null
                : 'La configuración no alcanzó validación completa de compatibilidad para cargarse automáticamente.',
            components: selected.items.map(item => toProposalComponent(item, profile, selected!.usesIntegrated)),
            compatibilityChecks: validation.compatibility.checks.map(check => ({
                rule: check.rule,
                status: check.status,
                message: check.message,
            })),
            warnings: [
                ...(selected.usesIntegrated
                    ? ['Usa los gráficos integrados documentados del procesador (sin tarjeta gráfica dedicada) para priorizar estabilidad y presupuesto.']
                    : []),
                'Todos los precios y compatibilidad fueron recalculados en el servidor sobre componentes activos del catálogo.',
            ],
            technicalJustification: selected.usesIntegrated
                ? `Configuración optimizada para ${profile} con 7 componentes verificados, gráficos integrados documentados, SSD y holgura eléctrica dentro de ${formatCop(request.budgetCop)}.`
                : `Configuración de 8 componentes verificados para ${profile}, con balance CPU/GPU, fuente dentro del margen del 80 % y total de ${formatCop(totalCost)} (por debajo de ${formatCop(request.budgetCop)}).`,
            externalCostsNotice: EXTERNAL_COSTS_NOTICE,
            minimumViableAlternative: null,
        };
    }

    // Si no cabe en el presupuesto, calcular la alternativa mínima compatible real del catálogo sin marcarla como válida.
    const preferIgpuMin = (profile === 'oficina' || profile === 'estudio' || profile === 'trabajo') && wantsDedicated !== true;
    const minIgpu = preferIgpuMin
        ? searchBestBuild(catalog, Number.MAX_SAFE_INTEGER, profile, 'igpu', true)
        : null;
    const minDedicated = !minIgpu
        ? searchBestBuild(catalog, Number.MAX_SAFE_INTEGER, profile, 'dedicated', true)
        : null;
    const minCandidate = minIgpu
        ? { ...minIgpu, usesIntegrated: true }
        : minDedicated
            ? { ...minDedicated, usesIntegrated: false }
            : null;

    const minimumViableAlternative: ChatProposalAlternative | null = minCandidate
        ? {
            title: minCandidate.usesIntegrated
                ? `Alternativa mínima compatible para ${profile} (con gráficos integrados)`
                : `Alternativa mínima compatible de 8 piezas para ${profile}`,
            totalCost: fromCents(minCandidate.totalCents),
            deficit: fromCents(minCandidate.totalCents - budgetCents),
            compatibilityStatus: minCandidate.compatibility.status,
            components: minCandidate.items.map(item => toProposalComponent(item, profile, minCandidate.usesIntegrated)),
            note: `Supera el presupuesto solicitado de ${formatCop(request.budgetCop)} por ${formatCop(fromCents(minCandidate.totalCents - budgetCents))}. Se muestra solo como referencia de ajuste.`,
        }
        : null;

    const reason = minimumViableAlternative
        ? `No existe ninguna configuración compatible completa en el catálogo actual por ${formatCop(request.budgetCop)} o menos (el mínimo compatible cuesta ${formatCop(minimumViableAlternative.totalCost)}).`
        : `El catálogo activo con precio conocido no permite armar una configuración compatible dentro de ${formatCop(request.budgetCop)}.`;

    return {
        version,
        title: `Sin configuración viable en ${formatCop(request.budgetCop)} (${profile})`,
        profile,
        requestedBudget: request.budgetCop,
        totalCost: null,
        remainingBudget: null,
        usesIntegratedGraphics: Boolean(minIgpu),
        status: 'INSUFFICIENT_BUDGET',
        compatibilityStatus: 'UNVERIFIED',
        canLoadInBuilder: false,
        loadDisabledReason: reason,
        components: [],
        compatibilityChecks: [],
        warnings: [reason],
        technicalJustification: minimumViableAlternative
            ? `Con los precios actuales del catálogo en MySQL, el ensamble completo más económico compatible para ${profile} asciende a ${formatCop(minimumViableAlternative.totalCost)} (requiere aumentar ${formatCop(minimumViableAlternative.deficit)}).`
            : 'Faltan componentes activos con precio asignado para completar todas las categorías obligatorias dentro de ese presupuesto.',
        externalCostsNotice: EXTERNAL_COSTS_NOTICE,
        minimumViableAlternative,
    };
}
