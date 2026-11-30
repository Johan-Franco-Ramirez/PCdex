/* PCdex: Repositorio transaccional en Prisma para conversaciones y mensajes del chatbot, aislado por usuario. */
import type { PrismaClient } from '@prisma/client';
import { reconstructIntentFromMessages } from './chat.intent.js';
import {
    ChatNotFoundError,
    ChatValidationError,
    type ChatConversationDetail,
    type ChatConversationIntent,
    type ChatConversationSummary,
    type ChatMessageDto,
    type ChatRecommendationProposal,
    type ChatRole,
} from './chat.types.js';

export const MAX_CONVERSATIONS_PER_USER = 50;
const META_REGEX = /\n*<!--pcdex-meta:v1:([A-Za-z0-9_-]+)-->\s*$/;

interface StoredAssistantMeta {
    intent?: ChatConversationIntent | null;
    proposal?: ChatRecommendationProposal | null;
}

export function encodeAssistantContent(content: string, meta?: StoredAssistantMeta): string {
    if (!meta || (!meta.intent && !meta.proposal)) return content;
    const payload = Buffer.from(JSON.stringify(meta), 'utf8').toString('base64url');
    return `${content}\n\n<!--pcdex-meta:v1:${payload}-->`;
}

export function decodeAssistantContent(raw: string): { content: string; meta: StoredAssistantMeta | null } {
    const match = raw.match(META_REGEX);
    if (!match || !match[1]) return { content: raw, meta: null };
    const clean = raw.slice(0, match.index).trimEnd();
    try {
        const parsed = JSON.parse(Buffer.from(match[1], 'base64url').toString('utf8')) as StoredAssistantMeta;
        if (!parsed || typeof parsed !== 'object') return { content: clean, meta: null };
        return { content: clean, meta: parsed };
    } catch {
        return { content: clean, meta: null };
    }
}

export interface ChatExchangeInput {
    conversationId: string;
    userId: string;
    userMessage: string;
    assistantMessage: string;
    provider: string;
    model: string;
    promptTokens?: number;
    completionTokens?: number;
    suggestedTitle: string;
    intent?: ChatConversationIntent | null;
    proposal?: ChatRecommendationProposal | null;
}

export interface ChatRepository {
    listConversations(userId: string): Promise<ChatConversationSummary[]>;
    getConversation(conversationId: string, userId: string): Promise<ChatConversationDetail | null>;
    createConversation(userId: string, title: string): Promise<ChatConversationSummary>;
    deleteConversation(conversationId: string, userId: string): Promise<boolean>;
    appendExchange(input: ChatExchangeInput): Promise<ChatConversationDetail>;
}

function mapMessage(row: {
    id: string;
    role: string;
    content: string;
    provider: string | null;
    model: string | null;
    createdAt: Date;
}): { dto: ChatMessageDto; intent: ChatConversationIntent | null } {
    if (row.role === 'assistant') {
        const { content, meta } = decodeAssistantContent(row.content);
        return {
            dto: {
                id: row.id,
                role: 'assistant',
                content,
                provider: row.provider,
                model: row.model,
                createdAt: row.createdAt.toISOString(),
                proposal: meta?.proposal ?? null,
            },
            intent: meta?.intent ?? null,
        };
    }
    return {
        dto: {
            id: row.id,
            role: 'user',
            content: row.content,
            provider: row.provider,
            model: row.model,
            createdAt: row.createdAt.toISOString(),
            proposal: null,
        },
        intent: null,
    };
}

function hydrateDetail(row: {
    id: string;
    title: string;
    createdAt: Date;
    updatedAt: Date;
    messages: Array<{
        id: string;
        role: string;
        content: string;
        provider: string | null;
        model: string | null;
        createdAt: Date;
    }>;
}): ChatConversationDetail {
    const mapped = row.messages.map(mapMessage);
    const messages = mapped.map(entry => entry.dto);

    let latestIntent: ChatConversationIntent | null = null;
    let latestProposal: ChatRecommendationProposal | null = null;
    for (let i = mapped.length - 1; i >= 0; i--) {
        const entry = mapped[i]!;
        if (!latestIntent && entry.intent) latestIntent = entry.intent;
        if (!latestProposal && entry.dto.proposal) latestProposal = entry.dto.proposal;
        if (latestIntent && latestProposal) break;
    }

    if (!latestIntent && messages.length > 0) {
        latestIntent = reconstructIntentFromMessages(messages);
    }

    // Solo mantener activa la última propuesta si corresponde a la versión actual de restricciones.
    const activeProposal =
        latestProposal && latestIntent && latestProposal.version === latestIntent.activeProposalVersion
            ? latestProposal
            : null;

    return {
        id: row.id,
        title: row.title,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
        messages,
        intent: latestIntent,
        activeProposal,
    };
}

export function createChatRepository(prisma: PrismaClient): ChatRepository {
    return {
        async listConversations(userId: string): Promise<ChatConversationSummary[]> {
            const rows = await prisma.chatConversation.findMany({
                where: { userId },
                orderBy: { updatedAt: 'desc' },
                take: MAX_CONVERSATIONS_PER_USER,
                include: {
                    _count: { select: { messages: true } },
                    messages: {
                        orderBy: { createdAt: 'desc' },
                        take: 1,
                        select: { role: true, content: true },
                    },
                },
            });
            return rows.map(row => {
                const last = row.messages[0];
                const rawPreview = last
                    ? (last.role === 'assistant' ? decodeAssistantContent(last.content).content : last.content).trim()
                    : '';
                return {
                    id: row.id,
                    title: row.title,
                    createdAt: row.createdAt.toISOString(),
                    updatedAt: row.updatedAt.toISOString(),
                    messageCount: row._count.messages,
                    lastMessagePreview: rawPreview ? rawPreview.slice(0, 120) : null,
                };
            });
        },

        async getConversation(conversationId: string, userId: string): Promise<ChatConversationDetail | null> {
            const row = await prisma.chatConversation.findFirst({
                where: { id: conversationId, userId },
                include: {
                    messages: { orderBy: { createdAt: 'asc' } },
                },
            });
            if (!row) return null;
            return hydrateDetail(row);
        },

        async createConversation(userId: string, title: string): Promise<ChatConversationSummary> {
            const count = await prisma.chatConversation.count({ where: { userId } });
            if (count >= MAX_CONVERSATIONS_PER_USER) {
                throw new ChatValidationError(`Alcanzaste el límite de ${MAX_CONVERSATIONS_PER_USER} conversaciones guardadas. Elimina una para crear otra.`);
            }
            const created = await prisma.chatConversation.create({
                data: { userId, title },
            });
            return {
                id: created.id,
                title: created.title,
                createdAt: created.createdAt.toISOString(),
                updatedAt: created.updatedAt.toISOString(),
                messageCount: 0,
                lastMessagePreview: null,
            };
        },

        async deleteConversation(conversationId: string, userId: string): Promise<boolean> {
            const deleted = await prisma.chatConversation.deleteMany({
                where: { id: conversationId, userId },
            });
            return deleted.count > 0;
        },

        async appendExchange(input: ChatExchangeInput): Promise<ChatConversationDetail> {
            return prisma.$transaction(async tx => {
                const existing = await tx.chatConversation.findFirst({
                    where: { id: input.conversationId, userId: input.userId },
                    select: { id: true, title: true },
                });
                if (!existing) throw new ChatNotFoundError();
                const nextTitle = existing.title === 'Nueva conversación' ? input.suggestedTitle : existing.title;
                const userCreatedAt = new Date();
                const assistantCreatedAt = new Date(userCreatedAt.getTime() + 1);
                const encodedAssistant = encodeAssistantContent(input.assistantMessage, {
                    intent: input.intent ?? null,
                    proposal: input.proposal ?? null,
                });
                await tx.chatMessage.createMany({
                    data: [
                        {
                            conversationId: existing.id,
                            role: 'user' satisfies ChatRole,
                            content: input.userMessage,
                            createdAt: userCreatedAt,
                        },
                        {
                            conversationId: existing.id,
                            role: 'assistant' satisfies ChatRole,
                            content: encodedAssistant,
                            provider: input.provider,
                            model: input.model,
                            promptTokens: input.promptTokens ?? null,
                            completionTokens: input.completionTokens ?? null,
                            createdAt: assistantCreatedAt,
                        },
                    ],
                });
                const updated = await tx.chatConversation.update({
                    where: { id: existing.id },
                    data: { title: nextTitle },
                    include: { messages: { orderBy: { createdAt: 'asc' } } },
                });
                return hydrateDetail(updated);
            });
        },
    };
}
