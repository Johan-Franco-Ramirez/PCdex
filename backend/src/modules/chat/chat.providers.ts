/* PCdex: Adaptadores multi-proveedor de IA (Gemini, OpenAI, Groq, OpenRouter, Ollama) sin claves incrustadas ni respuestas simuladas. */
import {
    AI_PROVIDERS,
    ChatConfigError,
    ChatProviderError,
    type AiGenerateInput,
    type AiGenerateOutput,
    type AiProvider,
    type AiProviderName,
    type AiProviderStatus,
} from './chat.types.js';

export const CHAT_MAX_MESSAGE_LENGTH = 2000;

const REQUIRED_ENV_LIST = [
    'GEMINI_API_KEY (recomendado)',
    'OPENAI_API_KEY',
    'GROQ_API_KEY',
    'OPENROUTER_API_KEY',
    'OLLAMA_BASE_URL',
];

const DEFAULT_MODELS: Record<AiProviderName, string> = {
    gemini: 'gemini-2.5-flash',
    openai: 'gpt-4o-mini',
    groq: 'llama-3.3-70b-versatile',
    openrouter: 'google/gemini-2.0-flash-001',
    ollama: 'llama3.2',
};

const DEFAULT_BASE_URLS: Record<'openai' | 'groq' | 'openrouter', string> = {
    openai: 'https://api.openai.com/v1',
    groq: 'https://api.groq.com/openai/v1',
    openrouter: 'https://openrouter.ai/api/v1',
};

function boundedInt(raw: string | undefined, fallback: number, min: number, max: number): number {
    if (!raw || !raw.trim()) return fallback;
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < min || parsed > max) return fallback;
    return parsed;
}

export function getChatLimits(env: NodeJS.ProcessEnv = process.env) {
    return {
        maxOutputTokens: boundedInt(env.AI_MAX_OUTPUT_TOKENS, 700, 100, 2000),
        timeoutMs: boundedInt(env.AI_TIMEOUT_MS, 25_000, 3_000, 120_000),
        maxHistoryMessages: boundedInt(env.AI_MAX_HISTORY_MESSAGES, 12, 2, 30),
        maxInputChars: boundedInt(env.AI_MAX_INPUT_CHARS, 12_000, 2_000, 32_000),
    };
}

function normalizeHttpBaseUrl(raw: string, allowHttpLocalOnly: boolean): string {
    let parsed: URL;
    try {
        parsed = new URL(raw.trim());
    } catch {
        throw new ChatConfigError('La URL base configurada para el proveedor de IA no es válida.');
    }
    if (parsed.username || parsed.password || parsed.search || parsed.hash) {
        throw new ChatConfigError('La URL del proveedor de IA no debe contener credenciales ni parámetros.');
    }
    const isLocalHost = ['localhost', '127.0.0.1', '[::1]', 'host.docker.internal', 'ollama'].includes(parsed.hostname.toLowerCase());
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && (isLocalHost || !allowHttpLocalOnly))) {
        throw new ChatConfigError('El proveedor de IA requiere HTTPS o un host local válido.');
    }
    return parsed.toString().replace(/\/$/, '');
}

async function fetchJsonSafe(
    url: string,
    init: RequestInit,
    timeoutMs: number,
    fetchImpl: typeof fetch,
): Promise<{ status: number; data: unknown }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const response = await fetchImpl(url, { ...init, signal: controller.signal });
        const rawText = await response.text();
        let data: unknown = null;
        if (rawText) {
            try {
                data = JSON.parse(rawText) as unknown;
            } catch {
                data = null;
            }
        }
        return { status: response.status, data };
    } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
            throw new ChatProviderError(504, 'El modelo de inteligencia artificial tardó demasiado en responder. Inténtalo de nuevo.');
        }
        throw new ChatProviderError(502, 'No fue posible conectar con el proveedor de inteligencia artificial.');
    } finally {
        clearTimeout(timer);
    }
}

function mapProviderFailure(status: number, provider: AiProviderName): never {
    if (status === 401 || status === 403) {
        throw new ChatProviderError(502, `El proveedor de IA (${provider}) rechazó la credencial configurada.`);
    }
    if (status === 429) {
        throw new ChatProviderError(502, `El proveedor de IA (${provider}) alcanzó su límite de solicitudes o cuota. Intenta más tarde.`);
    }
    if (status === 504 || status === 408) {
        throw new ChatProviderError(504, `El proveedor de IA (${provider}) agotó el tiempo de espera.`);
    }
    throw new ChatProviderError(502, `El proveedor de IA (${provider}) devolvió un error (HTTP ${status}).`);
}

function createGeminiProvider(apiKey: string, model: string, fetchImpl: typeof fetch): AiProvider {
    return {
        name: 'gemini',
        model,
        async generateReply(input: AiGenerateInput): Promise<AiGenerateOutput> {
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
            const body = {
                systemInstruction: { parts: [{ text: input.systemPrompt }] },
                contents: input.messages.map(msg => ({
                    role: msg.role === 'assistant' ? 'model' : 'user',
                    parts: [{ text: msg.content }],
                })),
                generationConfig: {
                    temperature: 0.35,
                    maxOutputTokens: input.maxOutputTokens,
                },
            };
            const { status, data } = await fetchJsonSafe(
                url,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-goog-api-key': apiKey,
                    },
                    body: JSON.stringify(body),
                },
                input.timeoutMs,
                fetchImpl,
            );
            if (status < 200 || status >= 300) mapProviderFailure(status, 'gemini');
            const payload = data as {
                candidates?: Array<{ content?: { parts?: Array<{ text?: unknown }> } }>;
                usageMetadata?: { promptTokenCount?: unknown; candidatesTokenCount?: unknown };
            } | null;
            const text = payload?.candidates?.[0]?.content?.parts
                ?.map(part => (typeof part.text === 'string' ? part.text : ''))
                .join('')
                .trim();
            if (!text) {
                throw new ChatProviderError(502, 'El modelo de Gemini no devolvió contenido utilizable.');
            }
            const promptTokens = typeof payload?.usageMetadata?.promptTokenCount === 'number'
                ? payload.usageMetadata.promptTokenCount
                : undefined;
            const completionTokens = typeof payload?.usageMetadata?.candidatesTokenCount === 'number'
                ? payload.usageMetadata.candidatesTokenCount
                : undefined;
            return { content: text, provider: 'gemini', model, promptTokens, completionTokens };
        },
    };
}

function createOpenAiCompatibleProvider(
    name: Exclude<AiProviderName, 'gemini'>,
    baseUrl: string,
    apiKey: string | undefined,
    model: string,
    fetchImpl: typeof fetch,
): AiProvider {
    return {
        name,
        model,
        async generateReply(input: AiGenerateInput): Promise<AiGenerateOutput> {
            const url = `${baseUrl}/chat/completions`;
            const headers: Record<string, string> = { 'Content-Type': 'application/json' };
            if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
            const body = {
                model,
                temperature: 0.35,
                max_tokens: input.maxOutputTokens,
                messages: [
                    { role: 'system', content: input.systemPrompt },
                    ...input.messages.map(msg => ({ role: msg.role, content: msg.content })),
                ],
            };
            const { status, data } = await fetchJsonSafe(
                url,
                {
                    method: 'POST',
                    headers,
                    body: JSON.stringify(body),
                },
                input.timeoutMs,
                fetchImpl,
            );
            if (status < 200 || status >= 300) mapProviderFailure(status, name);
            const payload = data as {
                choices?: Array<{ message?: { content?: unknown } }>;
                usage?: { prompt_tokens?: unknown; completion_tokens?: unknown };
            } | null;
            const rawContent = payload?.choices?.[0]?.message?.content;
            const text = typeof rawContent === 'string' ? rawContent.trim() : '';
            if (!text) {
                throw new ChatProviderError(502, `El proveedor de IA (${name}) no devolvió una respuesta válida.`);
            }
            const promptTokens = typeof payload?.usage?.prompt_tokens === 'number'
                ? payload.usage.prompt_tokens
                : undefined;
            const completionTokens = typeof payload?.usage?.completion_tokens === 'number'
                ? payload.usage.completion_tokens
                : undefined;
            return { content: text, provider: name, model, promptTokens, completionTokens };
        },
    };
}

function buildProvider(
    name: AiProviderName,
    env: NodeJS.ProcessEnv,
    fetchImpl: typeof fetch,
): AiProvider | null {
    if (name === 'gemini') {
        const key = env.GEMINI_API_KEY?.trim();
        if (!key) return null;
        return createGeminiProvider(key, env.GEMINI_MODEL?.trim() || DEFAULT_MODELS.gemini, fetchImpl);
    }
    if (name === 'openai') {
        const key = env.OPENAI_API_KEY?.trim();
        if (!key) return null;
        const base = normalizeHttpBaseUrl(env.OPENAI_BASE_URL?.trim() || DEFAULT_BASE_URLS.openai, true);
        return createOpenAiCompatibleProvider('openai', base, key, env.OPENAI_MODEL?.trim() || DEFAULT_MODELS.openai, fetchImpl);
    }
    if (name === 'groq') {
        const key = env.GROQ_API_KEY?.trim();
        if (!key) return null;
        const base = normalizeHttpBaseUrl(env.GROQ_BASE_URL?.trim() || DEFAULT_BASE_URLS.groq, true);
        return createOpenAiCompatibleProvider('groq', base, key, env.GROQ_MODEL?.trim() || DEFAULT_MODELS.groq, fetchImpl);
    }
    if (name === 'openrouter') {
        const key = env.OPENROUTER_API_KEY?.trim();
        if (!key) return null;
        const base = normalizeHttpBaseUrl(env.OPENROUTER_BASE_URL?.trim() || DEFAULT_BASE_URLS.openrouter, true);
        return createOpenAiCompatibleProvider('openrouter', base, key, env.OPENROUTER_MODEL?.trim() || DEFAULT_MODELS.openrouter, fetchImpl);
    }
    const ollamaUrl = env.OLLAMA_BASE_URL?.trim();
    if (!ollamaUrl) return null;
    const base = normalizeHttpBaseUrl(ollamaUrl, true);
    const normalizedBase = base.endsWith('/v1') ? base : `${base}/v1`;
    return createOpenAiCompatibleProvider('ollama', normalizedBase, env.OLLAMA_API_KEY?.trim() || undefined, env.OLLAMA_MODEL?.trim() || DEFAULT_MODELS.ollama, fetchImpl);
}

/** Resuelve el proveedor de IA configurado mediante variables de entorno; nunca inventa claves ni simula respuestas. */
export function resolveAiProvider(
    env: NodeJS.ProcessEnv = process.env,
    fetchImpl: typeof fetch = fetch,
): AiProvider {
    const requested = env.AI_PROVIDER?.trim().toLowerCase();
    if (requested) {
        if (!AI_PROVIDERS.includes(requested as AiProviderName)) {
            throw new ChatConfigError(
                `AI_PROVIDER="${requested}" no es válido. Usa uno de: ${AI_PROVIDERS.join(', ')}.`,
                REQUIRED_ENV_LIST,
            );
        }
        const provider = buildProvider(requested as AiProviderName, env, fetchImpl);
        if (!provider) {
            const needed = requested === 'ollama' ? ['OLLAMA_BASE_URL'] : [`${requested.toUpperCase()}_API_KEY`];
            throw new ChatConfigError(
                `El proveedor de IA "${requested}" está seleccionado pero falta configurar ${needed.join(', ')}.`,
                needed,
            );
        }
        return provider;
    }

    for (const candidate of AI_PROVIDERS) {
        const provider = buildProvider(candidate, env, fetchImpl);
        if (provider) return provider;
    }

    throw new ChatConfigError(
        'El asistente de IA aún no tiene una clave de API configurada en el servidor. Configura GEMINI_API_KEY, OPENAI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY o OLLAMA_BASE_URL en el archivo .env.mysql del backend.',
        REQUIRED_ENV_LIST,
    );
}

/** Informa de forma segura al frontend si existe un proveedor real disponible sin exponer secretos. */
export function getAiProviderStatus(env: NodeJS.ProcessEnv = process.env): AiProviderStatus {
    try {
        const provider = resolveAiProvider(env);
        return {
            configured: true,
            provider: provider.name,
            model: provider.model,
            requiredEnvVars: [],
            maxMessageLength: CHAT_MAX_MESSAGE_LENGTH,
        };
    } catch (error) {
        const required = error instanceof ChatConfigError ? error.requiredEnvVars : REQUIRED_ENV_LIST;
        return {
            configured: false,
            provider: null,
            model: null,
            requiredEnvVars: required,
            maxMessageLength: CHAT_MAX_MESSAGE_LENGTH,
        };
    }
}
