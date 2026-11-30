// PCdex: Prueba de integración real del chatbot contra MySQL y un proveedor HTTP OpenAI-compatible en loopback.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { seed } from '../src/seed.js';

if (!process.env.TEST_DATABASE_URL || process.env.DATABASE_URL !== process.env.TEST_DATABASE_URL || !/^\/pcdex_test_[a-zA-Z0-9_]+$/.test(new URL(process.env.DATABASE_URL).pathname))
    throw new Error('Ejecuta con base aislada TEST_DATABASE_URL.');

test('chatbot MySQL: 503 sin clave, respuestas reales, historial y aislamiento entre usuarios', async () => {
    await seed();

    let lastSystemPrompt = '';
    const mockAiServer = createServer((req, res) => {
        let raw = '';
        req.on('data', chunk => { raw += String(chunk); });
        req.on('end', () => {
            const parsed = JSON.parse(raw) as { messages?: Array<{ role: string; content: string }> };
            lastSystemPrompt = parsed.messages?.find(m => m.role === 'system')?.content ?? '';
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({
                choices: [{ message: { content: 'Te recomiendo Ryzen 5 7600 con B650-P WIFI del catálogo PCdex.' } }],
                usage: { prompt_tokens: 200, completion_tokens: 30 },
            }));
        });
    });
    mockAiServer.listen(0, '127.0.0.1');
    await once(mockAiServer, 'listening');
    const mockPort = (mockAiServer.address() as { port: number }).port;

    const appServer = createApp().listen(0, '127.0.0.1');
    await once(appServer, 'listening');
    const base = `http://127.0.0.1:${(appServer.address() as { port: number }).port}`;

    function makeClient() {
        let cookie = '';
        let csrf = '';
        return {
            async req(path: string, method = 'GET', body?: unknown) {
                const res = await fetch(base + path, {
                    method,
                    headers: {
                        'Content-Type': 'application/json',
                        Origin: 'http://localhost:5173',
                        ...(cookie ? { Cookie: cookie } : {}),
                        ...(method !== 'GET' ? { 'X-CSRF-Token': csrf } : {}),
                    },
                    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
                });
                const setCookie = res.headers.get('set-cookie');
                if (setCookie) cookie = setCookie.split(';')[0]!;
                const json = await res.json() as { success?: boolean; data?: unknown; error?: { message?: string; code?: string } };
                const dataRecord = json.data && typeof json.data === 'object' && !Array.isArray(json.data)
                    ? json.data as Record<string, unknown>
                    : undefined;
                if (dataRecord && typeof dataRecord.csrfToken === 'string') csrf = dataRecord.csrfToken;
                return { status: res.status, json: { ...json, dataRecord } };
            },
        };
    }

    const prevProvider = process.env.AI_PROVIDER;
    const prevKey = process.env.OPENAI_API_KEY;
    const prevBase = process.env.OPENAI_BASE_URL;

    try {
        delete process.env.AI_PROVIDER;
        delete process.env.OPENAI_API_KEY;
        delete process.env.GEMINI_API_KEY;
        delete process.env.GROQ_API_KEY;
        delete process.env.OPENROUTER_API_KEY;
        delete process.env.OLLAMA_BASE_URL;

        const userA = makeClient();
        const userB = makeClient();
        await userA.req('/api/auth/session');
        await userB.req('/api/auth/session');

        assert.equal((await userA.req('/api/chat/conversations')).status, 401);
        const guestStatus = await userA.req('/api/chat/status');
        assert.equal(guestStatus.status, 200);
        assert.equal(guestStatus.json.dataRecord?.configured, false);
        assert.equal(guestStatus.json.dataRecord?.authenticated, false);

        assert.equal((await userA.req('/api/auth/register', 'POST', {
            email: 'chata@example.invalid', username: 'ChatA', password: 'Password test 123!',
        })).status, 201);
        assert.equal((await userB.req('/api/auth/register', 'POST', {
            email: 'chatb@example.invalid', username: 'ChatB', password: 'Password test 123!',
        })).status, 201);

        // Sin API key configurada, debe rechazar con 503 y no guardar nada.
        const noKey = await userA.req('/api/chat/messages', 'POST', { message: 'Hola' });
        assert.equal(noKey.status, 503);
        assert.equal(noKey.json.error?.code, 'AI_NO_CONFIGURADA');
        assert.equal(await prisma.chatConversation.count(), 0);

        // Configurar proveedor HTTP real hacia el servidor OpenAI-compatible local.
        process.env.AI_PROVIDER = 'openai';
        process.env.OPENAI_API_KEY = 'sk-test-local-only';
        process.env.OPENAI_BASE_URL = `http://127.0.0.1:${mockPort}/v1`;

        const configuredStatus = await userA.req('/api/chat/status');
        assert.equal(configuredStatus.json.dataRecord?.configured, true);
        assert.equal(configuredStatus.json.dataRecord?.authenticated, true);

        const sent = await userA.req('/api/chat/messages', 'POST', {
            message: 'Arma un PC gaming de 4 millones',
            context: { componentIds: ['cpu-1', 'motherboard-1'], budget: 4000000, profile: 'gaming' },
        });
        assert.equal(sent.status, 200);
        const conv = sent.json.dataRecord?.conversation as { id: string; messages: Array<{ role: string; content: string }> };
        assert.ok(conv.id);
        assert.equal(conv.messages.length, 2);
        assert.match(lastSystemPrompt, /AMD Ryzen 5 7600/);
        assert.match(lastSystemPrompt, /COMPATIBLE/);

        const followup = await userA.req(`/api/chat/conversations/${conv.id}/messages`, 'POST', {
            message: 'El presupuesto anterior no cumple, deseo algo de 2 millones tipo oficina y mi nombre es Alexis',
        });
        assert.equal(followup.status, 200);
        const convAfter = followup.json.dataRecord?.conversation as {
            messages: unknown[];
            intent?: { userName?: string | null; budgetCop?: number | null; profile?: string | null; activeProposalVersion?: number };
            activeProposal?: { version: number; status: string; canLoadInBuilder: boolean } | null;
        };
        assert.equal(convAfter.messages.length, 4);
        assert.equal(convAfter.intent?.userName, 'Alexis');
        assert.equal(convAfter.intent?.budgetCop, 2_000_000);
        assert.equal(convAfter.intent?.profile, 'oficina');
        assert.equal(convAfter.activeProposal?.status, 'INSUFFICIENT_BUDGET');
        assert.equal(convAfter.activeProposal?.canLoadInBuilder, false);

        const reloaded = await userA.req(`/api/chat/conversations/${conv.id}`);
        assert.equal(reloaded.status, 200);
        const reloadedConv = reloaded.json.dataRecord as typeof convAfter;
        assert.equal(reloadedConv.intent?.userName, 'Alexis');
        assert.equal(reloadedConv.intent?.budgetCop, 2_000_000);
        assert.equal(reloadedConv.activeProposal?.status, 'INSUFFICIENT_BUDGET');
        assert.equal(reloadedConv.activeProposal?.canLoadInBuilder, false);

        // Aislamiento entre cuentas: userB no puede leer, escribir ni eliminar conversación de userA.
        assert.equal((await userB.req(`/api/chat/conversations/${conv.id}`)).status, 404);
        assert.equal((await userB.req(`/api/chat/conversations/${conv.id}/messages`, 'POST', { message: 'Intruso' })).status, 404);
        assert.equal((await userB.req(`/api/chat/conversations/${conv.id}`, 'DELETE')).status, 404);

        const listB = await userB.req('/api/chat/conversations');
        assert.equal((listB.json.data as unknown[]).length, 0);

        assert.equal((await userA.req(`/api/chat/conversations/${conv.id}`, 'DELETE')).status, 200);
        assert.equal(await prisma.chatConversation.count(), 0);
        assert.equal(await prisma.chatMessage.count(), 0);
    } finally {
        if (prevProvider === undefined) delete process.env.AI_PROVIDER; else process.env.AI_PROVIDER = prevProvider;
        if (prevKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = prevKey;
        if (prevBase === undefined) delete process.env.OPENAI_BASE_URL; else process.env.OPENAI_BASE_URL = prevBase;
        await new Promise<void>((resolve, reject) => appServer.close(err => (err ? reject(err) : resolve())));
        await new Promise<void>((resolve, reject) => mockAiServer.close(err => (err ? reject(err) : resolve())));
        await prisma.$disconnect();
    }
});
