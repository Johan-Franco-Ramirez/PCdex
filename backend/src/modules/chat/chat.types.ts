/* PCdex: Tipos, contratos y errores tipados del módulo de chatbot de inteligencia artificial. */
import type { Category, Profile, Status } from '../../domain.js';

export const AI_PROVIDERS = ['gemini', 'openai', 'groq', 'openrouter', 'ollama'] as const;
export type AiProviderName = (typeof AI_PROVIDERS)[number];

export type ChatRole = 'user' | 'assistant';

export interface AiChatTurn {
    role: ChatRole;
    content: string;
}

export interface AiGenerateInput {
    systemPrompt: string;
    messages: AiChatTurn[];
    maxOutputTokens: number;
    timeoutMs: number;
}

export interface AiGenerateOutput {
    content: string;
    provider: AiProviderName;
    model: string;
    promptTokens?: number;
    completionTokens?: number;
}

export interface AiProvider {
    readonly name: AiProviderName;
    readonly model: string;
    generateReply(input: AiGenerateInput): Promise<AiGenerateOutput>;
}

export interface AiProviderStatus {
    configured: boolean;
    provider: AiProviderName | null;
    model: string | null;
    requiredEnvVars: string[];
    maxMessageLength: number;
}

export interface ChatBuildContext {
    componentIds?: string[];
    budget?: number;
    profile?: Profile;
}

export interface ChatConversationIntent {
    userName: string | null;
    budgetCop: number | null;
    profile: Profile | null;
    wantsDedicatedGpu: boolean | null;
    preferences: string[];
    restrictions: string[];
    activeProposalVersion: number;
}

export interface ChatProposalComponent {
    id: string;
    category: Category;
    categoryLabel: string;
    name: string;
    brand: string;
    estimatedPrice: number | null;
    priceKind: 'DEMO' | 'ESTIMATED';
    keySpecs: string[];
    reason: string;
}

export interface ChatProposalAlternative {
    title: string;
    totalCost: number;
    deficit: number;
    compatibilityStatus: Status;
    components: ChatProposalComponent[];
    note: string;
}

export type ChatProposalStatus = 'VALID' | 'INSUFFICIENT_BUDGET' | 'INCOMPATIBLE' | 'UNVERIFIED';

export interface ChatRecommendationProposal {
    version: number;
    title: string;
    profile: Profile;
    requestedBudget: number | null;
    totalCost: number | null;
    remainingBudget: number | null;
    usesIntegratedGraphics: boolean;
    status: ChatProposalStatus;
    compatibilityStatus: Status;
    canLoadInBuilder: boolean;
    loadDisabledReason: string | null;
    components: ChatProposalComponent[];
    compatibilityChecks: Array<{ rule: string; status: Status; message: string }>;
    warnings: string[];
    technicalJustification: string;
    externalCostsNotice: string;
    minimumViableAlternative?: ChatProposalAlternative | null;
}

export interface ChatMessageDto {
    id: string;
    role: ChatRole;
    content: string;
    provider: string | null;
    model: string | null;
    createdAt: string;
    proposal?: ChatRecommendationProposal | null;
}

export interface ChatConversationSummary {
    id: string;
    title: string;
    createdAt: string;
    updatedAt: string;
    messageCount: number;
    lastMessagePreview: string | null;
}

export interface ChatConversationDetail {
    id: string;
    title: string;
    createdAt: string;
    updatedAt: string;
    messages: ChatMessageDto[];
    intent?: ChatConversationIntent | null;
    activeProposal?: ChatRecommendationProposal | null;
}

export interface ChatGroundingSummary {
    catalogCount: number;
    detectedBudget: number | null;
    detectedProfile: Profile | null;
    evaluatedSelectionCount: number;
    recommendedBuildIds: string[];
    proposalVersion?: number;
    proposalStatus?: ChatProposalStatus | null;
    canLoadInBuilder?: boolean;
    outputGuarded?: boolean;
}

export class ChatConfigError extends Error {
    readonly status = 503;
    constructor(
        message: string,
        readonly requiredEnvVars: string[] = ['GEMINI_API_KEY', 'OPENAI_API_KEY', 'GROQ_API_KEY', 'OPENROUTER_API_KEY', 'OLLAMA_BASE_URL'],
    ) {
        super(message);
        this.name = 'ChatConfigError';
    }
}

export class ChatProviderError extends Error {
    constructor(
        readonly status: 502 | 504,
        message: string,
    ) {
        super(message);
        this.name = 'ChatProviderError';
    }
}

export class ChatNotFoundError extends Error {
    readonly status = 404;
    constructor(message = 'Conversación no encontrada.') {
        super(message);
        this.name = 'ChatNotFoundError';
    }
}

export class ChatValidationError extends Error {
    readonly status = 400;
    constructor(message: string) {
        super(message);
        this.name = 'ChatValidationError';
    }
}
