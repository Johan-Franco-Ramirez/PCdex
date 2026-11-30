/* PCdex: Extracción determinista de intención conversacional (nombre, presupuesto COP, uso y restricciones). */
import type { Profile } from '../../domain.js';
import type { ChatBuildContext, ChatConversationIntent } from './chat.types.js';

export function normalizeText(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

const NON_NAME_WORDS = new Set([
    'de', 'del', 'la', 'el', 'un', 'una', 'para', 'con', 'sin', 'por', 'en',
    'gamer', 'usuario', 'cliente', 'estudiante', 'programador', 'desarrollador',
    'ingeniero', 'disenador', 'nuevo', 'nueva', 'amigo', 'amiga', 'pc', 'pcdex',
]);

export function extractUserName(message: string): string | null {
    const patterns = [
        /(?:mi nombre es|me llamo|puedes llamarme|ll[aá]mame)\s+([A-ZÁÉÍÓÚÑa-záéíóúñ][A-ZÁÉÍÓÚÑa-záéíóúñ'-]{1,29})/i,
        /(?:^|[,.!?]\s*)(?:hola[,.]?\s*)?soy\s+([A-ZÁÉÍÓÚÑa-záéíóúñ][A-ZÁÉÍÓÚÑa-záéíóúñ'-]{1,29})/i,
    ];
    for (const pattern of patterns) {
        const match = message.match(pattern);
        const raw = match?.[1]?.trim();
        if (!raw) continue;
        if (NON_NAME_WORDS.has(normalizeText(raw))) continue;
        return raw.charAt(0).toUpperCase() + raw.slice(1);
    }
    return null;
}

const BUDGET_REJECTION_CONTEXT = /(?:no cumple|no me sirve|supera|excede|en vez de|antes|anterior|pasado|olvida|descarta|deja de|ya no|sin|menos de)\s*(?:con\s+|de\s+|el\s+|los\s+|la\s+)?$/;
const BUDGET_ACTIVE_CONTEXT = /(?:deseo|quiero|necesito|busco|mejor|algo|cambia(?:r|lo)?\s+a|baja(?:r|lo)?\s+a|sub[ioe](?:r|lo)?\s+a|presupuesto(?:\s+de|\s+es|\s+actual)?|tengo|dispongo\s+de|hasta|maximo|con|por|para)\s*(?:de\s+|a\s+|con\s+|un\s+|algo\s+de\s+)?$/;

/** Detecta el presupuesto COP vigente, priorizando correcciones activas sobre cifras rechazadas o previas. */
export function detectBudgetCop(text: string): number | null {
    const normalized = normalizeText(text);
    const hasBudgetSignal =
        /(presupuesto|cop|pesos|millon|millones|\d+\s*[mk]\b|\$\s*\d|\d{1,3}(?:\.\d{3}){2,})/.test(normalized)
        || /(arma|genera|recomienda|configura|pc|computador|ensamble|quiero|deseo|busco|algo de)/.test(normalized);
    if (!hasBudgetSignal) return null;

    const candidates: Array<{ amount: number; score: number; index: number }> = [];
    const regex = /(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*(millones?\b|millon\b|m\b|mil\b|k\b)?/g;
    for (const match of normalized.matchAll(regex)) {
        const rawNum = match[1];
        const index = match.index ?? 0;
        if (!rawNum) continue;

        // Ignorar resoluciones o formatos pegados al número tipo 1080p, 1440p, 2x16.
        const immediateChar = normalized[index + rawNum.length] ?? '';
        if (!match[2] && (immediateChar === 'p' || immediateChar === 'x')) continue;

        const unit = match[2];
        const multiplier = !unit ? 1 : /^(mil|k)$/.test(unit) ? 1_000 : 1_000_000;
        const number = !unit || /^\d{1,3}(?:[.,]\d{3})+$/.test(rawNum)
            ? rawNum.replace(/[.,]/g, '')
            : rawNum.replace(',', '.');
        const amount = Number(number) * multiplier;
        if (!Number.isFinite(amount) || amount < 100_000 || amount > 1_000_000_000) continue;

        const prefix = normalized.slice(Math.max(0, index - 48), index);
        let score = 0;
        if (BUDGET_REJECTION_CONTEXT.test(prefix)) score -= 10;
        if (BUDGET_ACTIVE_CONTEXT.test(prefix)) score += 10;
        if (unit) score += 2;
        candidates.push({ amount: Math.round(amount), score, index });
    }

    if (!candidates.length) return null;
    candidates.sort((a, b) => (b.score - a.score) || (b.index - a.index));
    return candidates[0]!.amount;
}

const PROFILE_RULES: Array<{ profile: Profile; pattern: RegExp }> = [
    { profile: 'gaming', pattern: /\b(gaming|juego|juegos|gamer|fps|1080p|1440p|4k|streaming)\b/g },
    { profile: 'diseño', pattern: /\b(edicion|editar|video|render|blender|3d|diseno|cad|premiere|after effects|fotografia)\b/g },
    { profile: 'trabajo', pattern: /\b(programacion|programar|codigo|desarrollo|compilar|docker|virtualizacion|trabajo|software)\b/g },
    { profile: 'estudio', pattern: /\b(estudio|universidad|colegio|clases|estudiante)\b/g },
    { profile: 'oficina', pattern: /\b(oficina|ofimatica|excel|word|navegar|basico|contabilidad|administrativo)\b/g },
];

const PROFILE_REJECTION_CONTEXT = /(?:no quiero|no sea|no necesito|en vez de|antes|ya no|deja de|no es para)\s*(?:de\s+|para\s+|tipo\s+)?$/;
const PROFILE_ACTIVE_CONTEXT = /(?:tipo|para|uso\s+de|orientad[oa]\s+a|mejor|quiero|deseo|necesito|busco)\s*$/;

/** Detecta el tipo de uso principal, respetando cambios de gaming a oficina o viceversa. */
export function detectUsageProfile(text: string): Profile | null {
    const normalized = normalizeText(text);
    const hits: Array<{ profile: Profile; score: number; index: number }> = [];
    for (const rule of PROFILE_RULES) {
        for (const match of normalized.matchAll(rule.pattern)) {
            const index = match.index ?? 0;
            const prefix = normalized.slice(Math.max(0, index - 32), index);
            let score = 0;
            if (PROFILE_REJECTION_CONTEXT.test(prefix)) score -= 10;
            if (PROFILE_ACTIVE_CONTEXT.test(prefix)) score += 10;
            hits.push({ profile: rule.profile, score, index });
        }
    }
    if (!hits.length) return null;
    hits.sort((a, b) => (b.score - a.score) || (b.index - a.index));
    return hits[0]!.profile;
}

export function detectGpuPreference(text: string): boolean | null {
    const normalized = normalizeText(text);
    if (/(sin grafica dedicada|sin gpu dedicada|graficos integrados|con integrados|igpu|sin tarjeta de video|sin tarjeta grafica)/.test(normalized)) {
        return false;
    }
    if (/(con grafica dedicada|con gpu dedicada|tarjeta grafica dedicada|quiero rtx|quiero rx|con rtx|con rx|gpu dedicada)/.test(normalized)) {
        return true;
    }
    return null;
}

export function detectPreferencesAndRestrictions(text: string): { preferences: string[]; restrictions: string[] } {
    const normalized = normalizeText(text);
    const preferences: string[] = [];
    const restrictions: string[] = [];
    if (/\bamd\b|\bryzen\b/.test(normalized)) preferences.push('Plataforma AMD');
    if (/\bintel\b|\bcore i\d/.test(normalized)) preferences.push('Plataforma Intel');
    if (/\bnvidia\b|\brtx\b/.test(normalized)) preferences.push('GPU NVIDIA');
    if (/\b32\s*gb\b/.test(normalized)) preferences.push('32 GB RAM');
    if (/\b1\s*tb\b|\b1000\s*gb\b/.test(normalized)) preferences.push('1 TB almacenamiento');
    if (/(bajo consumo|eficiente|silencioso)/.test(normalized)) preferences.push('Bajo consumo');
    if (/(compacto|pequeno|micro-atx|mini-itx)/.test(normalized)) restrictions.push('Formato compacto');
    if (/(actualizable|actualizar a futuro|am5)/.test(normalized)) preferences.push('Actualizable a futuro');
    return { preferences, restrictions };
}

export function isGreetingOnlyOrIncluded(text: string): boolean {
    const normalized = normalizeText(text);
    return /(saluda|saludame|mi nombre es|me llamo|hola\b|buenos dias|buenas tardes|buenas noches)/.test(normalized);
}

export function isRecommendationRequest(text: string, changedConstraints: boolean): boolean {
    if (changedConstraints) return true;
    const normalized = normalizeText(text);
    return /(arma|armar|ensambla|ensamblar|recomienda|recomendar|recomendacion|configura|configuracion|cotiza|propuesta|presupuesto|pc|computador|equipo|alternativa|cambia|ajusta|baja|sube|mejor quiero|deseo algo)/.test(normalized);
}

export function emptyIntent(): ChatConversationIntent {
    return {
        userName: null,
        budgetCop: null,
        profile: null,
        wantsDedicatedGpu: null,
        preferences: [],
        restrictions: [],
        activeProposalVersion: 0,
    };
}

export function updateConversationIntent(
    previous: ChatConversationIntent | null,
    message: string,
    context?: ChatBuildContext,
): {
    intent: ChatConversationIntent;
    changedConstraints: boolean;
    shouldRecommend: boolean;
    asksGreeting: boolean;
} {
    const prev = previous ?? emptyIntent();
    const extractedName = extractUserName(message);
    const detectedBudget = detectBudgetCop(message);
    const detectedProfile = detectUsageProfile(message);
    const detectedGpu = detectGpuPreference(message);
    const { preferences, restrictions } = detectPreferencesAndRestrictions(message);
    const asksGreeting = isGreetingOnlyOrIncluded(message);

    // Solo usar presupuesto/perfil de context si el usuario adjuntó piezas o si la conversación aún no tiene restricción y no trae presupuesto explícito.
    const hasAttachedSelection = Boolean(context?.componentIds?.length);
    const nextBudget = detectedBudget ?? (hasAttachedSelection && context?.budget ? context.budget : prev.budgetCop);
    const nextProfile = detectedProfile ?? (hasAttachedSelection && context?.profile ? context.profile : prev.profile);

    let nextWantsDedicatedGpu = prev.wantsDedicatedGpu;
    if (detectedGpu !== null) {
        nextWantsDedicatedGpu = detectedGpu;
    } else if (detectedProfile && detectedProfile !== prev.profile) {
        // Si cambia de uso (p. ej. gaming -> oficina) sin exigir GPU dedicada, restablecer preferencia GPU al nuevo perfil.
        nextWantsDedicatedGpu = detectedProfile === 'gaming' || detectedProfile === 'diseño' ? true : false;
    }

    const changedConstraints =
        (detectedBudget !== null && detectedBudget !== prev.budgetCop)
        || (detectedProfile !== null && detectedProfile !== prev.profile)
        || (detectedGpu !== null && detectedGpu !== prev.wantsDedicatedGpu);

    const mergedPreferences = Array.from(new Set([...prev.preferences, ...preferences])).slice(0, 6);
    const mergedRestrictions = Array.from(new Set([...prev.restrictions, ...restrictions])).slice(0, 6);

    const wantsRecommendation = isRecommendationRequest(message, changedConstraints);
    const shouldRecommend = Boolean(nextBudget !== null && wantsRecommendation);
    const nextVersion = shouldRecommend || changedConstraints
        ? prev.activeProposalVersion + 1
        : prev.activeProposalVersion;

    return {
        intent: {
            userName: extractedName ?? prev.userName,
            budgetCop: nextBudget,
            profile: nextProfile,
            wantsDedicatedGpu: nextWantsDedicatedGpu,
            preferences: mergedPreferences,
            restrictions: mergedRestrictions,
            activeProposalVersion: nextVersion,
        },
        changedConstraints,
        shouldRecommend,
        asksGreeting,
    };
}

export function reconstructIntentFromMessages(
    messages: Array<{ role: string; content: string }>,
): ChatConversationIntent | null {
    let intent: ChatConversationIntent | null = null;
    for (const msg of messages) {
        if (msg.role !== 'user') continue;
        intent = updateConversationIntent(intent, msg.content).intent;
    }
    return intent;
}
