/* PCdex: Servicio de orquestación del chatbot IA (intención, motor determinista, proveedor real y persistencia). */
import { ApiError, profiles, type Component } from '../../domain.js';
import { id as validateId, ids as validateIds, money, object, profile, text } from '../../validation.js';
import { reconstructIntentFromMessages, updateConversationIntent } from './chat.intent.js';
import { buildHardwareGrounding, guardAssistantReply } from './chat.knowledge.js';
import { CHAT_MAX_MESSAGE_LENGTH, getAiProviderStatus, getChatLimits, resolveAiProvider } from './chat.providers.js';
import { recommendConfiguration } from './chat.recommender.js';
import type { ChatRepository } from './chat.repository.js';
import {
    ChatNotFoundError,
    ChatValidationError,
    type AiChatTurn,
    type AiProvider,
    type AiProviderStatus,
    type ChatBuildContext,
    type ChatConversationDetail,
    type ChatConversationIntent,
    type ChatConversationSummary,
    type ChatGroundingSummary,
    type ChatRecommendationProposal,
} from './chat.types.js';

export interface ChatServiceDeps {
    repository: ChatRepository;
    listCatalog: () => Promise<Component[]>;
    providerResolver?: () => AiProvider;
    statusResolver?: () => AiProviderStatus;
    limitsResolver?: () => ReturnType<typeof getChatLimits>;
}

export interface SendChatMessageResult {
    conversation: ChatConversationDetail;
    reply: {
        role: 'assistant';
        content: string;
        provider: string;
        model: string;
    };
    proposal: ChatRecommendationProposal | null;
    intent: ChatConversationIntent;
    grounding: ChatGroundingSummary;
}

function parseOptionalContext(raw: unknown): ChatBuildContext | undefined {
    if (raw === undefined || raw === null) return undefined;
    try {
        const value = object(raw);
        const context: ChatBuildContext = {};
        if (value.componentIds !== undefined) {
            context.componentIds = validateIds(value.componentIds);
        }
        if (value.budget !== undefined && value.budget !== null) {
            context.budget = money(value.budget, 'budget');
        }
        if (value.profile !== undefined && value.profile !== null) {
            const parsedProfile = profile(value.profile);
            if (!profiles.includes(parsedProfile)) throw new ChatValidationError('Perfil de uso inválido.');
            context.profile = parsedProfile;
        }
        return context;
    } catch (error) {
        if (error instanceof ApiError || error instanceof ChatValidationError) {
            throw new ChatValidationError(error.message);
        }
        throw new ChatValidationError('Contexto de armado inválido.');
    }
}

function sanitizeTitle(raw: unknown, fallback = 'Nueva conversación'): string {
    if (raw === undefined || raw === null) return fallback;
    try {
        return text(raw, 'title', 120);
    } catch (error) {
        throw new ChatValidationError(error instanceof Error ? error.message : 'Título inválido.');
    }
}

function sanitizeMessage(raw: unknown): string {
    try {
        return text(raw, 'message', CHAT_MAX_MESSAGE_LENGTH);
    } catch (error) {
        throw new ChatValidationError(error instanceof Error ? error.message : 'Mensaje inválido.');
    }
}

function trimHistory(
    turns: AiChatTurn[],
    maxMessages: number,
    maxChars: number,
): AiChatTurn[] {
    const sliced = turns.slice(-maxMessages);
    const result: AiChatTurn[] = [];
    let totalChars = 0;
    for (let i = sliced.length - 1; i >= 0; i--) {
        const turn = sliced[i];
        if (!turn) continue;
        if (result.length > 0 && totalChars + turn.content.length > maxChars) break;
        result.unshift(turn);
        totalChars += turn.content.length;
    }
    return result;
}

function suggestTitleFromMessage(message: string): string {
    const singleLine = message.replace(/\s+/g, ' ').trim();
    if (singleLine.length <= 60) return singleLine;
    return `${singleLine.slice(0, 57)}...`;
}

export function createChatService(deps: ChatServiceDeps) {
    const resolveProvider = deps.providerResolver ?? (() => resolveAiProvider());
    const resolveStatus = deps.statusResolver ?? (() => getAiProviderStatus());
    const resolveLimits = deps.limitsResolver ?? (() => getChatLimits());

    return {
        getStatus(): AiProviderStatus {
            return resolveStatus();
        },

        async listConversations(userId: string): Promise<ChatConversationSummary[]> {
            return deps.repository.listConversations(userId);
        },

        async getConversation(conversationIdRaw: unknown, userId: string): Promise<ChatConversationDetail> {
            let conversationId: string;
            try {
                conversationId = validateId(conversationIdRaw);
            } catch {
                throw new ChatValidationError('Identificador de conversación inválido.');
            }
            const conversation = await deps.repository.getConversation(conversationId, userId);
            if (!conversation) throw new ChatNotFoundError();
            return conversation;
        },

        async createConversation(bodyRaw: unknown, userId: string): Promise<ChatConversationSummary> {
            let title = 'Nueva conversación';
            if (bodyRaw !== undefined && bodyRaw !== null) {
                let body: Record<string, unknown>;
                try {
                    body = object(bodyRaw);
                } catch {
                    throw new ChatValidationError('Se esperaba un objeto JSON.');
                }
                if (body.title !== undefined) title = sanitizeTitle(body.title);
            }
            return deps.repository.createConversation(userId, title);
        },

        async deleteConversation(conversationIdRaw: unknown, userId: string): Promise<{ deleted: true; id: string }> {
            let conversationId: string;
            try {
                conversationId = validateId(conversationIdRaw);
            } catch {
                throw new ChatValidationError('Identificador de conversación inválido.');
            }
            const deleted = await deps.repository.deleteConversation(conversationId, userId);
            if (!deleted) throw new ChatNotFoundError();
            return { deleted: true, id: conversationId };
        },

        async sendMessage(
            userId: string,
            bodyRaw: unknown,
            routeConversationId?: unknown,
        ): Promise<SendChatMessageResult> {
            let body: Record<string, unknown>;
            try {
                body = object(bodyRaw);
            } catch {
                throw new ChatValidationError('Se esperaba un objeto JSON.');
            }
            const message = sanitizeMessage(body.message);
            const context = parseOptionalContext(body.context);
            const targetConversationRaw = routeConversationId ?? body.conversationId;
            let conversationId: string | undefined;
            if (targetConversationRaw !== undefined && targetConversationRaw !== null && targetConversationRaw !== '') {
                try {
                    conversationId = validateId(targetConversationRaw);
                } catch {
                    throw new ChatValidationError('Identificador de conversación inválido.');
                }
            }

            // Comprueba el proveedor real antes de crear conversaciones o escribir mensajes.
            const provider = resolveProvider();
            const limits = resolveLimits();

            let existingHistory: AiChatTurn[] = [];
            let previousIntent: ChatConversationIntent | null = null;
            if (conversationId) {
                const existing = await deps.repository.getConversation(conversationId, userId);
                if (!existing) throw new ChatNotFoundError();
                existingHistory = existing.messages.map(m => ({ role: m.role, content: m.content }));
                previousIntent = existing.intent ?? reconstructIntentFromMessages(existing.messages);
            }

            const catalog = await deps.listCatalog();
            const { intent, changedConstraints, shouldRecommend, asksGreeting } = updateConversationIntent(
                previousIntent,
                message,
                context,
            );

            const proposal: ChatRecommendationProposal | null =
                shouldRecommend && intent.budgetCop !== null
                    ? recommendConfiguration(catalog, {
                        version: intent.activeProposalVersion,
                        budgetCop: intent.budgetCop,
                        profile: intent.profile ?? 'oficina',
                        wantsDedicatedGpu: intent.wantsDedicatedGpu,
                        preferences: intent.preferences,
                    })
                    : null;

            const grounding = await buildHardwareGrounding(catalog, message, context, {
                maxCatalogChars: provider.name === 'ollama' ? 2800 : undefined,
                concise: limits.maxOutputTokens <= 400,
                proposal,
                intent,
                changedConstraints,
                asksGreeting,
            });

            // Si cambiaron las restricciones de presupuesto o uso, no arrastrar respuestas obsoletas al prompt del LLM.
            const effectiveHistory = changedConstraints
                ? existingHistory.filter(turn => turn.role === 'user').slice(-2)
                : existingHistory;

            const turns = trimHistory(
                [...effectiveHistory, { role: 'user', content: message }],
                limits.maxHistoryMessages,
                limits.maxInputChars,
            );

            const generated = await provider.generateReply({
                systemPrompt: grounding.systemPrompt,
                messages: turns,
                maxOutputTokens: limits.maxOutputTokens,
                timeoutMs: limits.timeoutMs,
            });

            const guarded = guardAssistantReply(generated.content, catalog, proposal, intent, asksGreeting);

            let targetId = conversationId;
            if (!targetId) {
                const created = await deps.repository.createConversation(userId, suggestTitleFromMessage(message));
                targetId = created.id;
            }

            const updated = await deps.repository.appendExchange({
                conversationId: targetId,
                userId,
                userMessage: message,
                assistantMessage: guarded.content,
                provider: generated.provider,
                model: generated.model,
                promptTokens: generated.promptTokens,
                completionTokens: generated.completionTokens,
                suggestedTitle: suggestTitleFromMessage(message),
                intent,
                proposal,
            });

            return {
                conversation: updated,
                reply: {
                    role: 'assistant',
                    content: guarded.content,
                    provider: generated.provider,
                    model: generated.model,
                },
                proposal,
                intent,
                grounding: {
                    ...grounding.summary,
                    outputGuarded: guarded.guarded,
                },
            };
        },
    };
}

export type ChatService = ReturnType<typeof createChatService>;
