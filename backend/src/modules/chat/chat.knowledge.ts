/* PCdex: Construye el contexto real del catálogo, valida propuestas y protege la salida del modelo frente a alucinaciones. */
import { compatibility } from '../../compatibility.js';
import { categories, labels, type Component, type Profile } from '../../domain.js';
import { totals } from '../../services.js';
import { proponerBuild } from '../builds/builds-generation.service.js';
import {
    detectBudgetCop,
    detectUsageProfile,
    normalizeText,
} from './chat.intent.js';
import { formatCop } from './chat.recommender.js';
import type {
    ChatBuildContext,
    ChatConversationIntent,
    ChatGroundingSummary,
    ChatRecommendationProposal,
} from './chat.types.js';

export { detectBudgetCop, detectUsageProfile };

const MAX_CATALOG_PROMPT_CHARS = 7500;

function compactSpecs(component: Component): string {
    const entries = Object.entries(component.specs as Record<string, unknown>)
        .filter(([, val]) => val !== undefined && val !== null)
        .map(([key, val]) => `${key}=${Array.isArray(val) ? val.join('/') : String(val)}`);
    return entries.join(', ');
}

function serializeCatalogForPrompt(
    items: Component[],
    question: string,
    selected: Component[],
    recommended: Component[],
    maxChars: number,
): string {
    const words = new Set(normalizeText(question).match(/[a-z0-9]+/g));
    const groups = categories.map(category => items.filter(item => item.category === category));
    const matches = items.map(item => {
        const tokens = normalizeText([item.id, item.name, item.model, labels[item.category]].join(' ')).match(/[a-z0-9]+/g) ?? [];
        const score = [...new Set(tokens)].filter(word => word.length > 1 && words.has(word)).length;
        return { item, score };
    }).filter(entry => entry.score > 0).sort((a, b) => b.score - a.score);
    const ordered = new Set([...selected, ...recommended, ...matches.map(entry => entry.item)]);
    const largestGroup = Math.max(...groups.map(group => group.length), 0);
    for (let i = 0; i < largestGroup; i++) {
        for (const group of groups) {
            const item = group[i];
            if (item) ordered.add(item);
        }
    }
    const lines: string[] = [];
    let length = 0;
    for (const item of ordered) {
        const price = item.estimatedPrice === null ? 'SIN PRECIO' : `${formatCop(item.estimatedPrice)} (${item.priceKind})`;
        const line = `- [${item.id}] ${item.name} | ${labels[item.category]} | ${price} | ${compactSpecs(item)}`;
        if (length + line.length + 1 > maxChars) break;
        lines.push(line);
        length += line.length + 1;
    }
    if (lines.length < items.length) lines.push('(Selección parcial del catálogo para esta consulta.)');
    return lines.join('\n');
}

export interface GroundingBuildResult {
    systemPrompt: string;
    summary: ChatGroundingSummary;
}

export interface GroundingOptions {
    maxCatalogChars?: number;
    concise?: boolean;
    proposal?: ChatRecommendationProposal | null;
    intent?: ChatConversationIntent | null;
    changedConstraints?: boolean;
    asksGreeting?: boolean;
}

/** Reúne el catálogo activo, estado de intención, selección adjunta y propuesta determinista verificada. */
export async function buildHardwareGrounding(
    allComponents: Component[],
    userMessage: string,
    context?: ChatBuildContext,
    options?: GroundingOptions,
): Promise<GroundingBuildResult> {
    const active = allComponents.filter(item => item.active);
    const detectedBudget = options?.intent?.budgetCop ?? detectBudgetCop(userMessage) ?? context?.budget ?? null;
    const detectedProfile = options?.intent?.profile ?? detectUsageProfile(userMessage) ?? context?.profile ?? null;
    const maxCatalogChars = options?.maxCatalogChars && options.maxCatalogChars > 0
        ? options.maxCatalogChars
        : MAX_CATALOG_PROMPT_CHARS;

    const selectedIds = context?.componentIds ?? [];
    const selectedComponents = selectedIds
        .map(id => active.find(item => item.id === id))
        .filter((item): item is Component => item !== undefined);

    const hasExplicitProposal = options?.proposal !== undefined;
    const proposal = options?.proposal ?? null;
    let recommendedComponents: Component[] = [];
    let recommendedBuildIds: string[] = [];
    let generatedBuildSection: string | null = null;

    if (hasExplicitProposal) {
        if (proposal) {
            const sourceComponents = proposal.status === 'VALID'
                ? proposal.components
                : (proposal.minimumViableAlternative?.components ?? []);
            recommendedBuildIds = proposal.status === 'VALID' ? proposal.components.map(c => c.id) : [];
            recommendedComponents = sourceComponents
                .map(c => active.find(item => item.id === c.id))
                .filter((item): item is Component => item !== undefined);

            if (proposal.status === 'VALID') {
                const list = proposal.components
                    .map(c => `- ${c.categoryLabel}: [${c.id}] ${c.name} — ${c.estimatedPrice !== null ? formatCop(c.estimatedPrice) : 'Sin precio'} (${c.keySpecs.join(', ')})`)
                    .join('\n');
                generatedBuildSection =
                    `CONFIGURACIÓN VERIFICADA POR EL BACKEND (${proposal.title}, v${proposal.version}):\n`
                    + `Presupuesto solicitado: ${proposal.requestedBudget !== null ? formatCop(proposal.requestedBudget) : 'N/D'}\n`
                    + `Costo total verificado: ${proposal.totalCost !== null ? formatCop(proposal.totalCost) : 'N/D'}\n`
                    + `Saldo restante: ${proposal.remainingBudget !== null ? formatCop(proposal.remainingBudget) : 'N/D'}\n`
                    + `Estado de compatibilidad: ${proposal.compatibilityStatus}\n`
                    + `Componentes exactos:\n${list}\n`
                    + `Justificación: ${proposal.technicalJustification}`;
            } else {
                const altList = proposal.minimumViableAlternative
                    ? proposal.minimumViableAlternative.components
                        .map(c => `- ${c.categoryLabel}: ${c.name} — ${c.estimatedPrice !== null ? formatCop(c.estimatedPrice) : 'Sin precio'}`)
                        .join('\n')
                    : 'Sin alternativa completa disponible.';
                generatedBuildSection =
                    `DIAGNÓSTICO OFICIAL DEL BACKEND (NO VIABLE DENTRO DEL PRESUPUESTO):\n`
                    + `Presupuesto solicitado: ${proposal.requestedBudget !== null ? formatCop(proposal.requestedBudget) : 'N/D'}\n`
                    + `Uso solicitado: ${proposal.profile}\n`
                    + `Resultado: ${proposal.loadDisabledReason ?? 'Sin combinación viable.'}\n`
                    + (proposal.minimumViableAlternative
                        ? `Alternativa mínima compatible encontrada (EXCEDE el presupuesto por ${formatCop(proposal.minimumViableAlternative.deficit)}): ${formatCop(proposal.minimumViableAlternative.totalCost)}\n${altList}`
                        : '');
            }
        }
    } else if (detectedBudget && active.length > 0) {
        const usage: Profile = detectedProfile ?? 'oficina';
        try {
            const generated = proponerBuild(active, detectedBudget, usage);
            recommendedComponents = generated.componentes;
            recommendedBuildIds = generated.componentes.map(item => item.id);
            const buildLines = generated.componentes
                .map(item => `- ${item.category}: [${item.id}] ${item.name} — ${item.estimatedPrice === null ? 'Sin precio' : formatCop(item.estimatedPrice)}`)
                .join('\n');
            generatedBuildSection =
                `ENSAMBLE CALCULADO POR EL MOTOR DETERMINISTA DE PCDEX PARA ${formatCop(detectedBudget)} (criterio ${usage}):\n`
                + `${buildLines}\n`
                + (generated.presupuesto_verificable
                    ? `Total conocido: ${formatCop(generated.total!)}\n`
                    : `Subtotal de componentes con precio: ${formatCop(generated.subtotal_conocido)}\nPresupuesto no verificable: hay componentes sin precio.\n`)
                + `Compatibilidad: ${generated.compatibilidad.compatible ? 'COMPATIBLE' : 'CON OBSERVACIONES'}\n`
                + (generated.advertencias.length
                    ? `Advertencias: ${generated.advertencias.join(' | ')}`
                    : '');
        } catch (error) {
            const msg = error instanceof Error ? error.message : 'No se pudo generar una combinación completa.';
            generatedBuildSection =
                `NOTA DEL MOTOR DETERMINISTA PARA PRESUPUESTO ${formatCop(detectedBudget)} (${usage}): ${msg} Explica esta limitación con honestidad y sugiere alternativas parciales o ajustes de presupuesto usando solo piezas reales del catálogo.`;
        }
    }

    const sections: string[] = [
        'Eres PCdex AI, asesor experto de hardware y ensamblaje en Colombia (moneda COP).',
        'REGLAS ESTRICTAS DE VERACIDAD:',
        '1. El backend ya calculó los precios y la compatibilidad. NO recalcules totales ni cambies las piezas aprobadas.',
        '2. Usa ÚNICAMENTE los componentes, IDs y precios provistos en los bloques oficiales de este prompt.',
        '3. NO menciones componentes de turnos anteriores ni piezas fuera de la propuesta vigente si el usuario cambió su presupuesto o uso.',
        '4. Si el backend indica que el presupuesto es insuficiente, explica con claridad que NO alcanza sin inventar configuraciones ni omitir piezas.',
        '5. Aclara que los precios son de referencia DEMO/estimados en COP y no cotizaciones comerciales garantizadas.',
        '6. Responde siempre en español claro y profesional.',
    ];

    if (options?.intent) {
        const memoryLines = [
            options.intent.userName ? `Nombre del usuario: ${options.intent.userName}${options.asksGreeting ? ' (salúdalo amablemente por su nombre al inicio)' : ''}` : null,
            options.intent.profile ? `Uso vigente: ${options.intent.profile}` : null,
            options.intent.budgetCop ? `Presupuesto vigente: ${formatCop(options.intent.budgetCop)}` : null,
            options.changedConstraints ? 'CAMBIO DE RESTRICCIONES EN ESTE TURNO: ignora cualquier presupuesto, uso o recomendación de mensajes anteriores.' : null,
        ].filter((v): v is string => Boolean(v));
        if (memoryLines.length) {
            sections.push(`MEMORIA CONVERSACIONAL VIGENTE:\n${memoryLines.join('\n')}`);
        }
    }

    if (options?.concise) {
        sections.push('FORMATO COMPACTO: Explica brevemente en viñetas concisas (máximo 180 palabras) por qué encaja cada componente con el uso solicitado.');
    }

    if (active.length === 0) {
        sections.push('ESTADO DEL CATÁLOGO: Actualmente no hay componentes activos en la base de datos de PCdex.');
    } else if (hasExplicitProposal && proposal) {
        // Cuando ya hay una propuesta determinista, focalizar el catálogo en sus piezas para evitar alucinaciones de modelos locales pequeños.
        const focusedItems = recommendedComponents.length > 0 ? recommendedComponents : active.slice(0, 8);
        sections.push(`CATÁLOGO VERIFICADO PARA ESTA CONSULTA (${active.length} activos en MySQL):\n${serializeCatalogForPrompt(focusedItems, userMessage, selectedComponents, recommendedComponents, maxCatalogChars)}`);
    } else {
        sections.push(`CATÁLOGO REAL ACTIVO DE PCDEX (${active.length} componentes):\n${serializeCatalogForPrompt(active, userMessage, selectedComponents, recommendedComponents, maxCatalogChars)}`);
    }

    if (selectedComponents.length > 0) {
        const compat = compatibility(selectedComponents, {
            allowIntegratedGraphics: Boolean(detectedProfile && ['oficina', 'estudio', 'trabajo'].includes(detectedProfile) && !selectedComponents.some(x => x.category === 'gpu')),
        });
        const money = totals(selectedComponents, detectedBudget ?? 1e12);
        const list = selectedComponents
            .map(item => `- ${item.category}: [${item.id}] ${item.name} (${item.estimatedPrice === null ? 'Sin precio' : formatCop(item.estimatedPrice)})`)
            .join('\n');
        const checkLines = compat.checks
            .map(check => `  * [${check.status}] ${check.rule}: ${check.message}`)
            .join('\n');
        sections.push(
            `SELECCIÓN ACTUAL DEL USUARIO EN EL CONSTRUCTOR (${selectedComponents.length} piezas):\n${list}\n`
            + `Total calculado por el servidor: ${formatCop(money.total)}\n`
            + `Estado global de compatibilidad: ${compat.status}\n`
            + `Detalle de reglas del motor PCdex:\n${checkLines}`,
        );
    }

    if (generatedBuildSection) {
        sections.push(generatedBuildSection);
    }

    return {
        systemPrompt: sections.join('\n\n'),
        summary: {
            catalogCount: active.length,
            detectedBudget,
            detectedProfile,
            evaluatedSelectionCount: selectedComponents.length,
            recommendedBuildIds,
            ...(proposal ? {
                proposalVersion: proposal.version,
                proposalStatus: proposal.status,
                canLoadInBuilder: proposal.canLoadInBuilder,
            } : {}),
        },
    };
}

function buildVerifiedProposalText(
    proposal: ChatRecommendationProposal,
    intent: ChatConversationIntent,
    asksGreeting: boolean,
): string {
    const greeting = intent.userName
        ? (asksGreeting ? `¡Hola, ${intent.userName}! Con mucho gusto te ayudo.` : `Hola, ${intent.userName}.`)
        : '';

    if (proposal.status === 'INSUFFICIENT_BUDGET') {
        const lines: string[] = [];
        if (greeting) lines.push(greeting);
        lines.push(
            `Para un equipo de **${proposal.profile}** con presupuesto máximo de **${formatCop(proposal.requestedBudget ?? 0)}**, el motor determinista de PCdex verificó que **no existe ninguna configuración completa compatible** dentro de ese tope en el catálogo actual.`,
        );
        if (proposal.minimumViableAlternative) {
            const alt = proposal.minimumViableAlternative;
            const list = alt.components
                .map(c => `- **${c.categoryLabel}**: ${c.name} — ${c.estimatedPrice !== null ? formatCop(c.estimatedPrice) : 'Sin precio'}`)
                .join('\n');
            lines.push(
                `\nLa alternativa compatible más económica del catálogo (${alt.title}) suma **${formatCop(alt.totalCost)}**, es decir, supera tu presupuesto por **${formatCop(alt.deficit)}**:\n${list}`,
            );
        }
        lines.push(
            `\nPor seguridad técnica, no se habilitó la carga automática al constructor hasta ajustar el presupuesto o esperar componentes de menor costo en el catálogo. ${proposal.externalCostsNotice}`,
        );
        return lines.join('\n');
    }

    const list = proposal.components
        .map(c => `- **${c.categoryLabel}**: ${c.name} — ${c.estimatedPrice !== null ? formatCop(c.estimatedPrice) : 'Sin precio'} (${c.reason})`)
        .join('\n');

    return [
        ...(greeting ? [greeting] : []),
        `Esta es la configuración verificada para **${proposal.profile}** dentro de tu presupuesto de **${formatCop(proposal.requestedBudget ?? 0)}**:`,
        list,
        `\n**Total calculado en el servidor:** ${formatCop(proposal.totalCost ?? 0)} · **Saldo restante:** ${formatCop(proposal.remainingBudget ?? 0)} · **Estado:** ${proposal.compatibilityStatus}.`,
        proposal.technicalJustification,
        proposal.externalCostsNotice,
    ].join('\n');
}

/** Verifica la salida del LLM contra el catálogo y la propuesta del backend; reemplaza respuestas alucinadas o contradictorias. */
export function guardAssistantReply(
    llmReply: string,
    catalog: Component[],
    proposal: ChatRecommendationProposal | null,
    intent: ChatConversationIntent,
    asksGreeting: boolean,
): { content: string; guarded: boolean } {
    if (!proposal) {
        return { content: llmReply, guarded: false };
    }

    const normalizedReply = normalizeText(llmReply);
    const allowedIds = new Set([
        ...proposal.components.map(c => c.id),
        ...(proposal.minimumViableAlternative?.components.map(c => c.id) ?? []),
    ]);

    // 1. Detectar menciones a otros componentes del catálogo ajenos a la propuesta actual (p. ej. B760M-A D4 o RTX 4060).
    for (const item of catalog) {
        if (allowedIds.has(item.id)) continue;
        const nameNorm = normalizeText(item.name);
        const modelNorm = normalizeText(item.model);
        if ((nameNorm.length >= 8 && normalizedReply.includes(nameNorm))
            || (modelNorm.length >= 8 && normalizedReply.includes(modelNorm))) {
            return { content: buildVerifiedProposalText(proposal, intent, asksGreeting), guarded: true };
        }
    }

    // 2. Si el turno pidió saludo por nombre y el LLM olvidó incluir el nombre, o si contradice el estado de viabilidad.
    if (intent.userName && asksGreeting && !normalizedReply.includes(normalizeText(intent.userName))) {
        return { content: buildVerifiedProposalText(proposal, intent, asksGreeting), guarded: true };
    }

    if (proposal.status === 'INSUFFICIENT_BUDGET') {
        const claimsValid = /(cumple con tu presupuesto|dentro de tu presupuesto|es compatible con tu presupuesto|puedes cargarla)/.test(normalizedReply);
        const mentionsMinimum = proposal.minimumViableAlternative
            ? normalizedReply.includes(String(Math.round(proposal.minimumViableAlternative.totalCost / 1000)))
              || normalizedReply.includes(new Intl.NumberFormat('es-CO').format(proposal.minimumViableAlternative.totalCost).toLowerCase())
            : true;
        if (claimsValid || !mentionsMinimum) {
            return { content: buildVerifiedProposalText(proposal, intent, asksGreeting), guarded: true };
        }
    } else if (proposal.status === 'VALID' && proposal.requestedBudget !== null) {
        // Detectar cifras monetarias alucinadas que superen el presupuesto solicitado.
        for (const match of normalizedReply.matchAll(/(\d{1,3}(?:\.\d{3}){2,}|\d+(?:[.,]\d+)?\s*(?:millones?|millon))/g)) {
            const detected = detectBudgetCop(match[0]);
            if (detected !== null && detected > proposal.requestedBudget) {
                return { content: buildVerifiedProposalText(proposal, intent, asksGreeting), guarded: true };
            }
        }
        if (/\bincompatible\b/.test(normalizedReply) && !/no es incompatible/.test(normalizedReply)) {
            return { content: buildVerifiedProposalText(proposal, intent, asksGreeting), guarded: true };
        }
    }

    return { content: llmReply, guarded: false };
}
