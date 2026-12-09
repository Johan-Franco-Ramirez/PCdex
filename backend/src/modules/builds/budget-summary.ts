/* PCdex: Centraliza los cálculos económicos autorizados del servidor en centavos y explica la estrategia real por perfil. */
import { ApiError, categories, labels, type Category, type Component, type Profile } from '../../domain.js';

export const PROFILE_STRATEGIES: Record<Profile, { categoriasPrioritarias: Category[]; descripcion: string }> = {
    gaming: {
        categoriasPrioritarias: ['gpu', 'cpu'],
        descripcion: 'Prioriza tarjeta gráfica y procesador dentro del presupuesto; en el resto de categorías busca el menor costo compatible.',
    },
    diseño: {
        categoriasPrioritarias: ['ram', 'gpu'],
        descripcion: 'Prioriza memoria RAM y tarjeta gráfica dentro del presupuesto; en el resto de categorías busca el menor costo compatible.',
    },
    trabajo: {
        categoriasPrioritarias: ['cpu', 'ram'],
        descripcion: 'Prioriza procesador y memoria RAM dentro del presupuesto; en el resto de categorías busca el menor costo compatible.',
    },
    oficina: {
        categoriasPrioritarias: ['storage', 'ram'],
        descripcion: 'Prioriza almacenamiento y memoria RAM dentro del presupuesto; en el resto de categorías busca el menor costo compatible.',
    },
    estudio: {
        categoriasPrioritarias: ['storage', 'ram'],
        descripcion: 'Prioriza almacenamiento y memoria RAM dentro del presupuesto; en el resto de categorías busca el menor costo compatible.',
    },
};

export const FORBIDDEN_ECONOMIC_OVERRIDE_FIELDS = [
    'total',
    'subtotal',
    'subtotal_conocido',
    'saldoRestante',
    'saldo_restante',
    'exceso',
    'porcentajeUtilizado',
    'porcentaje_utilizado',
    'presupuestoVerificable',
    'presupuesto_verificable',
    'price',
    'prices',
    'precios',
    'estimatedPrice',
    'componentPrices',
    'offers',
    'ofertas',
] as const;

export interface BudgetCategoryBreakdown {
    categoria: Category;
    nombreCategoria: string;
    componenteId: string;
    componenteNombre: string;
    precio: number | null;
    porcentajeDelPresupuesto: number | null;
    porcentajeDelTotalConocido: number | null;
    tipoPrecio: Component['priceKind'];
    fuentePrecio: string | null;
    fechaReferencia: string | null;
}

export interface BudgetCategoryBar {
    categoria: Category;
    nombreCategoria: string;
    seleccionado: boolean;
    opcional: boolean;
    esPrioritaria: boolean;
    prioridadOrden: number | null;
    componenteId: string | null;
    componenteNombre: string | null;
    cantidad: number;
    precio: number | null;
    porcentajeDelPresupuesto: number | null;
    estadoPrecio: 'CONOCIDO' | 'DESCONOCIDO' | 'SIN_SELECCION';
    tipoPrecio: Component['priceKind'] | null;
    fuentePrecio: string | null;
    fechaReferencia: string | null;
    notaEstado: string;
}

export interface BudgetProfileStrategy {
    perfil: Profile;
    tipo: 'PRIORIDAD_DETERMINISTA';
    categoriasPrioritarias: Category[];
    descripcion: string;
}

export interface BudgetSummary {
    presupuesto: number;
    moneda: 'COP';
    total: number | null;
    subtotalConocido: number;
    presupuestoVerificable: boolean;
    saldoRestante: number | null;
    exceso: number | null;
    porcentajeUtilizado: number | null;
    excesoConocido: number;
    porcentajeConocido: number;
    estadoEconomico: 'DENTRO_DEL_PRESUPUESTO' | 'EXCEDIDO' | 'NO_VERIFICABLE';
    componentesSeleccionados: number;
    componentesConPrecio: number;
    componentesSinPrecio: number;
    idsSinPrecio: string[];
    repartoPorCategoria: BudgetCategoryBreakdown[];
    barrasCategorias?: BudgetCategoryBar[];
    estrategiaPerfil?: BudgetProfileStrategy;
}

export interface SelectionEconomicImpact {
    totalAnterior: number | null;
    totalNuevo: number | null;
    subtotalAnterior: number;
    subtotalNuevo: number;
    diferencia: number | null;
    diferenciaConocida: number;
    verificable: boolean;
}

function toCents(amount: number): number {
    return Math.round(amount * 100);
}

function fromCents(cents: number): number {
    return cents / 100;
}

/** Rechaza campos económicos manipulados desde el cliente para garantizar la autoridad del servidor. */
export function assertNoEconomicOverrides(body: Record<string, unknown>): void {
    const forbidden = FORBIDDEN_ECONOMIC_OVERRIDE_FIELDS.find(field => Object.hasOwn(body, field));
    if (forbidden) {
        throw new ApiError(400, `Los precios y cálculos económicos los determina exclusivamente el servidor (${forbidden}).`);
    }
}

/** Calcula de forma determinista el resumen económico completo en centavos a partir de precios autorizados. */
export function summarizeBudget(items: readonly Component[], budget: number, profile?: Profile): BudgetSummary {
    const budgetCents = toCents(budget);
    const orderedItems = [...items].sort(
        (a, b) => categories.indexOf(a.category) - categories.indexOf(b.category),
    );
    const knownItems = orderedItems.filter(item => item.estimatedPrice !== null);
    const unpricedItems = orderedItems.filter(item => item.estimatedPrice === null);
    const knownCents = knownItems.reduce((sum, item) => sum + toCents(item.estimatedPrice!), 0);
    const presupuestoVerificable = unpricedItems.length === 0;

    const total = presupuestoVerificable ? fromCents(knownCents) : null;
    const subtotalConocido = fromCents(knownCents);
    const saldoRestante = presupuestoVerificable ? fromCents(budgetCents - knownCents) : null;
    const exceso = presupuestoVerificable ? fromCents(Math.max(0, knownCents - budgetCents)) : null;
    const porcentajeUtilizado = presupuestoVerificable && budgetCents > 0
        ? Number(((knownCents / budgetCents) * 100).toFixed(2))
        : null;
    const excesoConocido = fromCents(Math.max(0, knownCents - budgetCents));
    const porcentajeConocido = budgetCents > 0
        ? Number(((knownCents / budgetCents) * 100).toFixed(2))
        : 0;

    const estadoEconomico: BudgetSummary['estadoEconomico'] = !presupuestoVerificable
        ? 'NO_VERIFICABLE'
        : knownCents > budgetCents
            ? 'EXCEDIDO'
            : 'DENTRO_DEL_PRESUPUESTO';

    const repartoPorCategoria: BudgetCategoryBreakdown[] = orderedItems.map(item => {
        const priceCents = item.estimatedPrice === null ? null : toCents(item.estimatedPrice);
        return {
            categoria: item.category,
            nombreCategoria: labels[item.category],
            componenteId: item.id,
            componenteNombre: item.name,
            precio: item.estimatedPrice,
            porcentajeDelPresupuesto: priceCents !== null && budgetCents > 0
                ? Number(((priceCents / budgetCents) * 100).toFixed(2))
                : null,
            porcentajeDelTotalConocido: priceCents !== null && knownCents > 0
                ? Number(((priceCents / knownCents) * 100).toFixed(2))
                : null,
            tipoPrecio: item.priceKind,
            fuentePrecio: item.priceSource,
            fechaReferencia: item.priceReferenceDate,
        };
    });

    const priorityList = profile ? PROFILE_STRATEGIES[profile].categoriasPrioritarias : [];
    const selectedCpu = orderedItems.find(item => item.category === 'cpu');
    const cpuSpecs = selectedCpu?.specs as Record<string, unknown> | undefined;
    const cpuIntegratedRaw = cpuSpecs?.integratedGraphics;
    const cpuHasIntegrated = typeof cpuIntegratedRaw === 'string'
        ? !['', 'no', 'ninguno', 'false', '0'].includes(cpuIntegratedRaw.trim().toLowerCase())
        : cpuIntegratedRaw === true;

    const barrasCategorias: BudgetCategoryBar[] = categories.map(categoria => {
        const itemsInCategory = orderedItems.filter(item => item.category === categoria);
        const priorityIdx = priorityList.indexOf(categoria);
        const esPrioritaria = priorityIdx !== -1;
        const prioridadOrden = esPrioritaria ? priorityIdx + 1 : null;
        const opcional = categoria === 'gpu' && (cpuHasIntegrated || profile === 'oficina' || profile === 'estudio');

        if (itemsInCategory.length === 0) {
            return {
                categoria,
                nombreCategoria: labels[categoria],
                seleccionado: false,
                opcional,
                esPrioritaria,
                prioridadOrden,
                componenteId: null,
                componenteNombre: null,
                cantidad: 0,
                precio: null,
                porcentajeDelPresupuesto: 0,
                estadoPrecio: 'SIN_SELECCION',
                tipoPrecio: null,
                fuentePrecio: null,
                fechaReferencia: null,
                notaEstado: opcional
                    ? 'Opcional (gráficos integrados o perfil de uso)'
                    : 'Sin componente seleccionado',
            };
        }

        const primary = itemsInCategory[0]!;
        const hasMissing = itemsInCategory.some(item => item.estimatedPrice === null);
        const totalCatCents = hasMissing
            ? null
            : itemsInCategory.reduce((sum, item) => sum + toCents(item.estimatedPrice!), 0);
        const precio = totalCatCents === null ? null : fromCents(totalCatCents);
        const porcentajeDelPresupuesto = totalCatCents !== null && budgetCents > 0
            ? Number(((totalCatCents / budgetCents) * 100).toFixed(2))
            : null;
        const componentNames = itemsInCategory.map(item => item.name).join(' + ');

        return {
            categoria,
            nombreCategoria: labels[categoria],
            seleccionado: true,
            opcional,
            esPrioritaria,
            prioridadOrden,
            componenteId: primary.id,
            componenteNombre: componentNames,
            cantidad: itemsInCategory.length,
            precio,
            porcentajeDelPresupuesto,
            estadoPrecio: hasMissing ? 'DESCONOCIDO' : 'CONOCIDO',
            tipoPrecio: primary.priceKind,
            fuentePrecio: primary.priceSource,
            fechaReferencia: primary.priceReferenceDate,
            notaEstado: hasMissing
                ? 'Precio desconocido (no se asume como cero)'
                : totalCatCents !== null && budgetCents > 0 && totalCatCents > budgetCents
                    ? 'Esta categoría supera por sí sola el 100 % del presupuesto'
                    : primary.priceKind === 'DEMO'
                        ? 'Precio demostrativo'
                        : 'Precio estimado',
        };
    });

    return {
        presupuesto: budget,
        moneda: 'COP',
        total,
        subtotalConocido,
        presupuestoVerificable,
        saldoRestante,
        exceso,
        porcentajeUtilizado,
        excesoConocido,
        porcentajeConocido,
        estadoEconomico,
        componentesSeleccionados: orderedItems.length,
        componentesConPrecio: knownItems.length,
        componentesSinPrecio: unpricedItems.length,
        idsSinPrecio: unpricedItems.map(item => item.id),
        repartoPorCategoria,
        barrasCategorias,
        ...(profile
            ? {
                estrategiaPerfil: {
                    perfil: profile,
                    tipo: 'PRIORIDAD_DETERMINISTA' as const,
                    ...PROFILE_STRATEGIES[profile],
                },
            }
            : {}),
    };
}

/** Calcula el impacto económico en centavos entre una selección previa y una nueva. */
export function compareSelectionImpact(
    previousItems: readonly Component[],
    nextItems: readonly Component[],
    budget: number,
): SelectionEconomicImpact {
    const previous = summarizeBudget(previousItems, budget);
    const next = summarizeBudget(nextItems, budget);
    const verificable = previous.presupuestoVerificable && next.presupuestoVerificable;
    const prevKnownCents = toCents(previous.subtotalConocido);
    const nextKnownCents = toCents(next.subtotalConocido);
    const diffCents = nextKnownCents - prevKnownCents;

    return {
        totalAnterior: previous.total,
        totalNuevo: next.total,
        subtotalAnterior: previous.subtotalConocido,
        subtotalNuevo: next.subtotalConocido,
        diferencia: verificable ? fromCents(diffCents) : null,
        diferenciaConocida: fromCents(diffCents),
        verificable,
    };
}
