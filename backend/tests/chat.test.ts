import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seedData } from '../src/seed-data.js';
import type { Component } from '../src/domain.js';
import {
    getAiProviderStatus,
    resolveAiProvider,
} from '../src/modules/chat/chat.providers.js';
import {
    buildHardwareGrounding,
    detectBudgetCop,
    detectUsageProfile,
    guardAssistantReply,
} from '../src/modules/chat/chat.knowledge.js';
import {
    extractUserName,
    updateConversationIntent,
} from '../src/modules/chat/chat.intent.js';
import {
    recommendConfiguration,
    validateRecommendationSelection,
} from '../src/modules/chat/chat.recommender.js';
import { createChatService } from '../src/modules/chat/chat.service.js';
import type { ChatRepository } from '../src/modules/chat/chat.repository.js';
import {
    ChatConfigError,
    ChatNotFoundError,
    ChatProviderError,
    ChatValidationError,
    type ChatConversationDetail,
    type ChatConversationSummary,
} from '../src/modules/chat/chat.types.js';

function createMemoryChatRepo(): ChatRepository {
    const store = new Map<string, { userId: string; detail: ChatConversationDetail }>();
    let seq = 1;
    return {
        async listConversations(userId): Promise<ChatConversationSummary[]> {
            return [...store.values()]
                .filter(item => item.userId === userId)
                .map(({ detail }) => ({
                    id: detail.id,
                    title: detail.title,
                    createdAt: detail.createdAt,
                    updatedAt: detail.updatedAt,
                    messageCount: detail.messages.length,
                    lastMessagePreview: detail.messages.at(-1)?.content.slice(0, 120) ?? null,
                }));
        },
        async getConversation(id, userId) {
            const entry = store.get(id);
            return entry && entry.userId === userId ? structuredClone(entry.detail) : null;
        },
        async createConversation(userId, title): Promise<ChatConversationSummary> {
            const id = `conv-${seq++}`;
            const now = new Date().toISOString();
            const detail: ChatConversationDetail = { id, title, createdAt: now, updatedAt: now, messages: [] };
            store.set(id, { userId, detail });
            return { id, title, createdAt: now, updatedAt: now, messageCount: 0, lastMessagePreview: null };
        },
        async deleteConversation(id, userId) {
            const entry = store.get(id);
            if (!entry || entry.userId !== userId) return false;
            store.delete(id);
            return true;
        },
        async appendExchange(input) {
            const entry = store.get(input.conversationId);
            if (!entry || entry.userId !== input.userId) throw new ChatNotFoundError();
            const now = new Date().toISOString();
            if (entry.detail.title === 'Nueva conversación') entry.detail.title = input.suggestedTitle;
            entry.detail.updatedAt = now;
            entry.detail.messages.push(
                { id: `msg-${seq++}`, role: 'user', content: input.userMessage, provider: null, model: null, createdAt: now },
                { id: `msg-${seq++}`, role: 'assistant', content: input.assistantMessage, provider: input.provider, model: input.model, createdAt: now },
            );
            return structuredClone(entry.detail);
        },
    };
}

test('resolveAiProvider exige Gemini exclusivamente y nunca hace fallback a otros proveedores', () => {
    assert.throws(() => resolveAiProvider({}), ChatConfigError);
    assert.throws(() => resolveAiProvider({ AI_PROVIDER: 'desconocido' }), ChatConfigError);
    assert.throws(() => resolveAiProvider({ AI_PROVIDER: 'openai', OPENAI_API_KEY: 'test-openai' }), ChatConfigError);
    assert.throws(() => resolveAiProvider({ AI_PROVIDER: 'ollama', OLLAMA_BASE_URL: 'http://127.0.0.1:11434' }), ChatConfigError);
    assert.throws(
        () => resolveAiProvider({ OPENAI_API_KEY: 'test-openai', OLLAMA_BASE_URL: 'http://127.0.0.1:11434' }),
        ChatConfigError,
    );
    const status = getAiProviderStatus({});
    assert.equal(status.configured, false);
    assert.equal(status.provider, null);
    assert.deepEqual(status.requiredEnvVars, ['GEMINI_API_KEY']);

    const configuredStatus = getAiProviderStatus({ GEMINI_API_KEY: 'secret-gemini-test' });
    assert.equal(configuredStatus.configured, true);
    assert.equal(configuredStatus.provider, 'gemini');
    assert.equal(configuredStatus.model, 'gemini-2.5-flash');
});

test('proveedor Gemini envía API key en cabecera HTTP y procesa respuesta y tokens', async () => {
    let capturedUrl = '';
    let capturedHeaders: Record<string, string> = {};
    const mockFetch: typeof fetch = async (input, init) => {
        capturedUrl = String(input);
        capturedHeaders = Object.fromEntries(new Headers(init?.headers).entries());
        return Response.json({
            candidates: [{ content: { parts: [{ text: 'Recomendación basada en catálogo PCdex.' }] } }],
            usageMetadata: { promptTokenCount: 120, candidatesTokenCount: 45 },
        });
    };

    const provider = resolveAiProvider({ GEMINI_API_KEY: 'secret-gemini-test' }, mockFetch);
    assert.equal(provider.name, 'gemini');
    const reply = await provider.generateReply({
        systemPrompt: 'Eres PCdex AI.',
        messages: [{ role: 'user', content: 'Hola' }],
        maxOutputTokens: 300,
        timeoutMs: 5000,
    });
    assert.equal(reply.content, 'Recomendación basada en catálogo PCdex.');
    assert.equal(reply.promptTokens, 120);
    assert.equal(reply.completionTokens, 45);
    assert.equal(capturedUrl.includes('secret-gemini-test'), false);
    assert.equal(capturedHeaders['x-goog-api-key'], 'secret-gemini-test');
});

test('proveedor Gemini traduce timeout a 504 y errores HTTP (401, 404, 429, vacio) a 502', async () => {
    const timeoutFetch: typeof fetch = async () => {
        const err = new Error('aborted');
        err.name = 'AbortError';
        throw err;
    };
    const p1 = resolveAiProvider({ GEMINI_API_KEY: 'test-gemini' }, timeoutFetch);
    await assert.rejects(
        p1.generateReply({ systemPrompt: 's', messages: [{ role: 'user', content: 'x' }], maxOutputTokens: 100, timeoutMs: 3000 }),
        (err: unknown) => err instanceof ChatProviderError && err.status === 504,
    );

    const rateLimitFetch: typeof fetch = async () => new Response('rate limit', { status: 429 });
    const p2 = resolveAiProvider({ GEMINI_API_KEY: 'test-gemini' }, rateLimitFetch);
    await assert.rejects(
        p2.generateReply({ systemPrompt: 's', messages: [{ role: 'user', content: 'x' }], maxOutputTokens: 100, timeoutMs: 3000 }),
        (err: unknown) => err instanceof ChatProviderError && err.status === 502 && /cuota|límite/i.test(err.message),
    );

    const invalidKeyFetch: typeof fetch = async () => new Response('unauthorized', { status: 401 });
    const p3 = resolveAiProvider({ GEMINI_API_KEY: 'invalid-key' }, invalidKeyFetch);
    await assert.rejects(
        p3.generateReply({ systemPrompt: 's', messages: [{ role: 'user', content: 'x' }], maxOutputTokens: 100, timeoutMs: 3000 }),
        (err: unknown) => err instanceof ChatProviderError && err.status === 502 && /clave/i.test(err.message),
    );

    const missingModelFetch: typeof fetch = async () => new Response('not found', { status: 404 });
    const p4 = resolveAiProvider({ GEMINI_API_KEY: 'test-gemini', GEMINI_MODEL: 'gemini-inexistente' }, missingModelFetch);
    await assert.rejects(
        p4.generateReply({ systemPrompt: 's', messages: [{ role: 'user', content: 'x' }], maxOutputTokens: 100, timeoutMs: 3000 }),
        (err: unknown) => err instanceof ChatProviderError && err.status === 502 && /modelo/i.test(err.message),
    );

    const emptyFetch: typeof fetch = async () => Response.json({ candidates: [] });
    const p5 = resolveAiProvider({ GEMINI_API_KEY: 'test-gemini' }, emptyFetch);
    await assert.rejects(
        p5.generateReply({ systemPrompt: 's', messages: [{ role: 'user', content: 'x' }], maxOutputTokens: 100, timeoutMs: 3000 }),
        (err: unknown) => err instanceof ChatProviderError && err.status === 502,
    );
});

test('chat.knowledge detecta presupuestos COP, usos e inyecta catálogo y compatibilidad reales', async () => {
    assert.equal(detectBudgetCop('Arma un PC con presupuesto de 4 millones'), 4_000_000);
    assert.equal(detectBudgetCop('Tengo 3.500.000 pesos para programar'), 3_500_000);
    assert.equal(detectBudgetCop('Presupuesto 2500k'), 2_500_000);
    assert.equal(detectBudgetCop('Para un Ryzen 5 con 3,5 millones de pesos'), 3_500_000);
    assert.equal(detectUsageProfile('Memoria para oficina'), 'oficina');
    assert.equal(detectUsageProfile('Lo quiero para gaming y streaming'), 'gaming');
    assert.equal(detectUsageProfile('Edición de video en Premiere y render 3D'), 'diseño');
    assert.equal(detectUsageProfile('Programación con Docker y compilación'), 'trabajo');
    assert.equal(detectUsageProfile('Solo oficina y Excel'), 'oficina');

    const components = seedData().components;
    const grounding = await buildHardwareGrounding(
        components,
        'Arma un PC gaming con presupuesto de 5 millones',
        { componentIds: ['cpu-4', 'motherboard-1'], budget: 10_000_000, profile: 'oficina' },
    );
    assert.equal(grounding.summary.catalogCount, 40);
    assert.equal(grounding.summary.detectedBudget, 5_000_000);
    assert.equal(grounding.summary.evaluatedSelectionCount, 2);
    assert.equal(grounding.summary.recommendedBuildIds.length, 8);
    assert.match(grounding.systemPrompt, /AMD Ryzen 5 7600/);
    assert.match(grounding.systemPrompt, /INCOMPATIBLE/);
    assert.match(grounding.systemPrompt, /ENSAMBLE CALCULADO POR EL MOTOR DETERMINISTA DE PCDEX/);
    assert.match(grounding.systemPrompt, /Compatibilidad: COMPATIBLE/);
});

test('chat.service valida entrada, respeta límites de historial, aísla usuarios y falla en 503 sin API key', async () => {
    const repo = createMemoryChatRepo();
    const unconfigured = createChatService({
        repository: repo,
        listCatalog: async () => seedData().components,
        providerResolver: () => resolveAiProvider({}),
        statusResolver: () => getAiProviderStatus({}),
    });
    await assert.rejects(unconfigured.sendMessage('u1', { message: 'Hola' }), ChatConfigError);
    assert.equal((await repo.listConversations('u1')).length, 0);

    let receivedHistoryLen = 0;
    const service = createChatService({
        repository: repo,
        listCatalog: async () => seedData().components,
        limitsResolver: () => ({ maxOutputTokens: 400, timeoutMs: 5000, maxHistoryMessages: 3, maxInputChars: 12000 }),
        providerResolver: () => ({
            name: 'gemini',
            model: 'gemini-2.5-flash',
            async generateReply(input) {
                receivedHistoryLen = input.messages.length;
                return { content: 'Respuesta IA real', provider: 'gemini', model: 'gemini-2.5-flash' };
            },
        }),
        statusResolver: () => ({ configured: true, provider: 'gemini', model: 'gemini-2.5-flash', requiredEnvVars: [], maxMessageLength: 2000 }),
    });

    await assert.rejects(service.sendMessage('u1', { message: '   ' }), ChatValidationError);
    await assert.rejects(service.sendMessage('u1', { message: 'x'.repeat(2001) }), ChatValidationError);

    const first = await service.sendMessage('u1', { message: 'Primera pregunta' });
    assert.equal(first.conversation.messages.length, 2);
    assert.equal(receivedHistoryLen, 1);

    const second = await service.sendMessage('u1', { message: 'Segunda pregunta' }, first.conversation.id);
    assert.equal(second.conversation.messages.length, 4);
    assert.equal(receivedHistoryLen, 3); // recorta por maxHistoryMessages = 3

    await assert.rejects(service.getConversation(first.conversation.id, 'u2'), ChatNotFoundError);
    await assert.rejects(service.deleteConversation(first.conversation.id, 'u2'), ChatNotFoundError);
    assert.equal((await service.deleteConversation(first.conversation.id, 'u1')).deleted, true);
});

test('chat.knowledge compacta el catalogo para Ollama conservando seleccion y recomendacion', async () => {
    const file = new URL('../api/ejemplos/catalogo-verificado.json', import.meta.url);
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as { components: Component[] };
    assert.ok(parsed.components.length >= 75, 'El catalogo debe conservar al menos 75 componentes');

    const standard = await buildHardwareGrounding(
        parsed.components,
        'Arma un PC gaming de 4 millones',
        { componentIds: ['cpu-1', 'motherboard-1'], budget: 4_000_000, profile: 'gaming' },
    );
    const compact = await buildHardwareGrounding(
        parsed.components,
        'Arma un PC gaming de 4 millones',
        { componentIds: ['cpu-1', 'motherboard-1'], budget: 4_000_000, profile: 'gaming' },
        { maxCatalogChars: 2800, concise: true },
    );

    assert.equal(compact.summary.catalogCount, parsed.components.length);
    assert.equal(compact.summary.recommendedBuildIds.length, 8);
    assert.ok(compact.systemPrompt.length < standard.systemPrompt.length);
    assert.match(compact.systemPrompt, /FORMATO COMPACTO/);
    for (const id of ['cpu-1', 'motherboard-1', ...compact.summary.recommendedBuildIds]) {
        assert.ok(compact.systemPrompt.includes(`[${id}]`), `Falta pieza prioritaria ${id} en prompt compacto`);
    }
});

test('regresión técnica: rechaza ASUS B760M-A D4 + Ryzen 5 7600 + DDR5 con precios actualizados', () => {
    const file = new URL('../api/ejemplos/catalogo-verificado.json', import.meta.url);
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as { components: Component[] };
    const result = validateRecommendationSelection(parsed.components, [
        'mb-asus-prime-b760m-a-d4',
        'cpu-1',
        'ram-1',
        'gpu-1',
        'psu-2',
        'case-2',
    ]);
    assert.equal(result.valid, false);
    assert.equal(result.compatibility.status, 'INCOMPATIBLE');
    assert.equal(result.missingPriceIds.includes('mb-asus-prime-b760m-a-d4'), false);
    assert.ok(result.totalCost !== null && result.totalCost > 0);
    assert.ok(result.compatibility.checks.some(c => c.rule === 'Socket CPU / placa' && c.status === 'INCOMPATIBLE'));
    assert.ok(result.compatibility.checks.some(c => c.rule === 'Tipo de RAM' && c.status === 'INCOMPATIBLE'));
});

test('intención conversacional y recomendador: 4M gaming -> 2M oficina (Alexis) -> 3M oficina iGPU', () => {
    const file = new URL('../api/ejemplos/catalogo-verificado.json', import.meta.url);
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as { components: Component[] };
    const catalog = parsed.components;

    const turn1 = updateConversationIntent(null, 'Quiero una PC gaming de 4 millones');
    assert.equal(turn1.intent.budgetCop, 4_000_000);
    assert.equal(turn1.intent.profile, 'gaming');
    assert.equal(turn1.shouldRecommend, true);
    const prop1 = recommendConfiguration(catalog, {
        version: turn1.intent.activeProposalVersion,
        budgetCop: turn1.intent.budgetCop!,
        profile: turn1.intent.profile!,
        wantsDedicatedGpu: turn1.intent.wantsDedicatedGpu,
    });
    assert.equal(prop1.status, 'VALID');
    assert.equal(prop1.canLoadInBuilder, true);
    assert.ok(prop1.totalCost !== null && prop1.totalCost <= 4_000_000);
    assert.equal(prop1.components.some(c => c.category === 'gpu'), true);

    const turn2 = updateConversationIntent(
        turn1.intent,
        'El presupuesto que me das no cumple con los 4 millones, deseo algo de 2 millones tipo oficina y me puedes saludar mi nombre es Alexis',
    );
    assert.equal(turn2.intent.budgetCop, 2_000_000);
    assert.equal(turn2.intent.profile, 'oficina');
    assert.equal(turn2.intent.userName, 'Alexis');
    assert.equal(extractUserName('mi nombre es alexis'), 'Alexis');
    assert.equal(turn2.changedConstraints, true);
    assert.ok(turn2.intent.activeProposalVersion > turn1.intent.activeProposalVersion);

    const prop2 = recommendConfiguration(catalog, {
        version: turn2.intent.activeProposalVersion,
        budgetCop: turn2.intent.budgetCop!,
        profile: turn2.intent.profile!,
        wantsDedicatedGpu: turn2.intent.wantsDedicatedGpu,
    });
    assert.equal(prop2.status, 'INSUFFICIENT_BUDGET');
    assert.equal(prop2.canLoadInBuilder, false);
    assert.equal(prop2.totalCost, null);
    assert.ok(prop2.minimumViableAlternative);
    assert.ok(prop2.minimumViableAlternative!.totalCost !== null);
    assert.ok(prop2.minimumViableAlternative!.totalCost > turn2.intent.budgetCop!);
    assert.equal(
        prop2.minimumViableAlternative!.deficit,
        prop2.minimumViableAlternative!.totalCost - turn2.intent.budgetCop!,
    );

    // La guardia bloquea una respuesta alucinada del LLM con B760M-A D4 y RTX 4060.
    const hallucinated = 'Hola Alexis, te recomiendo ASUS PRIME B760M-A D4 con AMD Ryzen 5 7600 y NVIDIA GeForce RTX 4060 por 3.320.000 COP.';
    const guarded = guardAssistantReply(hallucinated, catalog, prop2, turn2.intent, true);
    assert.equal(guarded.guarded, true);
    assert.match(guarded.content, /Alexis/);
    assert.doesNotMatch(guarded.content, /B760M-A D4/);
    assert.doesNotMatch(guarded.content, /RTX 4060/);

    const turn3 = updateConversationIntent(turn2.intent, 'Subo mi presupuesto a 3 millones');
    assert.equal(turn3.intent.budgetCop, 3_000_000);
    assert.equal(turn3.intent.profile, 'oficina');
    assert.equal(turn3.intent.userName, 'Alexis');
    const prop3 = recommendConfiguration(catalog, {
        version: turn3.intent.activeProposalVersion,
        budgetCop: turn3.intent.budgetCop!,
        profile: turn3.intent.profile!,
        wantsDedicatedGpu: turn3.intent.wantsDedicatedGpu,
    });
    assert.equal(prop3.status, 'VALID');
    assert.equal(prop3.usesIntegratedGraphics, true);
    assert.equal(prop3.compatibilityStatus, 'COMPATIBLE');
    assert.equal(prop3.canLoadInBuilder, true);
    assert.equal(prop3.components.length, 7);
    assert.ok(prop3.totalCost !== null && prop3.totalCost <= 3_000_000);
    assert.equal(prop3.components.some(c => c.category === 'gpu'), false);

    // Perfiles diferenciados sobre el mismo presupuesto de 3.5M COP.
    const gaming35M = recommendConfiguration(catalog, { version: 1, budgetCop: 3_500_000, profile: 'gaming', wantsDedicatedGpu: true });
    const office35M = recommendConfiguration(catalog, { version: 2, budgetCop: 3_500_000, profile: 'oficina', wantsDedicatedGpu: false });
    assert.equal(gaming35M.status, 'INSUFFICIENT_BUDGET');
    assert.equal(gaming35M.canLoadInBuilder, false);
    assert.equal(gaming35M.totalCost, null);
    assert.equal(office35M.status, 'VALID');
    assert.equal(office35M.components.some(c => c.category === 'gpu'), false);
    assert.ok(office35M.totalCost !== null && office35M.totalCost <= 3_500_000);
});
