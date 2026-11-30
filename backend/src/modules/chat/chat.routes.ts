/* PCdex: Rutas HTTP del chatbot IA protegidas por sesión, CSRF y control de tasa. */
import { Router, type Request, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { ChatService } from './chat.service.js';

export function createChatRoutes(options: {
    requireUser: RequestHandler;
    userFor: (request: Request) => Promise<{ id: string } | null>;
    service: ChatService;
    messageRateLimiter?: RequestHandler;
}) {
    const router = Router();
    const messageLimiter = options.messageRateLimiter ?? rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 20,
        standardHeaders: 'draft-7',
        legacyHeaders: false,
        message: {
            success: false,
            error: { message: 'Has alcanzado el límite temporal de consultas al asistente. Intenta nuevamente en unos minutos.' },
        },
    });

    router.use((_req, res, next) => {
        res.set('Cache-Control', 'no-store');
        next();
    });

    router.get('/status', async (req, res) => {
        const user = await options.userFor(req);
        res.json({
            success: true,
            data: {
                ...options.service.getStatus(),
                authenticated: Boolean(user),
            },
        });
    });

    router.use(options.requireUser);

    router.get('/conversations', async (req, res) => {
        const user = await options.userFor(req);
        if (!user) return res.status(401).json({ success: false, error: { message: 'Inicia sesión para continuar.' } });
        return res.json({ success: true, data: await options.service.listConversations(user.id) });
    });

    router.post('/conversations', async (req, res) => {
        const user = await options.userFor(req);
        if (!user) return res.status(401).json({ success: false, error: { message: 'Inicia sesión para continuar.' } });
        return res.status(201).json({ success: true, data: await options.service.createConversation(req.body, user.id) });
    });

    router.get('/conversations/:id', async (req, res) => {
        const user = await options.userFor(req);
        if (!user) return res.status(401).json({ success: false, error: { message: 'Inicia sesión para continuar.' } });
        return res.json({ success: true, data: await options.service.getConversation(req.params.id, user.id) });
    });

    router.delete('/conversations/:id', async (req, res) => {
        const user = await options.userFor(req);
        if (!user) return res.status(401).json({ success: false, error: { message: 'Inicia sesión para continuar.' } });
        return res.json({ success: true, data: await options.service.deleteConversation(req.params.id, user.id) });
    });

    router.post('/messages', messageLimiter, async (req, res) => {
        const user = await options.userFor(req);
        if (!user) return res.status(401).json({ success: false, error: { message: 'Inicia sesión para continuar.' } });
        return res.json({ success: true, data: await options.service.sendMessage(user.id, req.body) });
    });

    router.post('/conversations/:id/messages', messageLimiter, async (req, res) => {
        const user = await options.userFor(req);
        if (!user) return res.status(401).json({ success: false, error: { message: 'Inicia sesión para continuar.' } });
        return res.json({ success: true, data: await options.service.sendMessage(user.id, req.body, req.params.id) });
    });

    return router;
}
