import { Router, type Request, type RequestHandler } from 'express';

type Profile = { id: string };
type ProfileStore = { updateUsername(userId: string, username: string): Promise<boolean> };

/** Cambios del perfil vinculados exclusivamente a la cuenta autenticada. */
export function createProfileRoutes(options: {
    requireUser: RequestHandler;
    userFor: (request: Request) => Promise<Profile | null>;
    parseBody: (input: unknown) => Record<string, unknown>;
    parseText: (input: unknown, name: string, max: number) => string;
    store: ProfileStore;
}) {
    const router = Router();
    router.use(options.requireUser);
    router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
    router.patch('/', async (req, res) => {
        const user = await options.userFor(req);
        if (!user) return res.status(401).json({ success: false, error: { message: 'Inicia sesión para continuar.' } });
        const body = options.parseBody(req.body);
        if (Object.keys(body).some(key => key !== 'username') || !('username' in body)) {
            return res.status(400).json({ success: false, error: { message: 'Solo se admite el nombre de usuario.' } });
        }
        const username = options.parseText(body.username, 'username', 80);
        if (username.length < 2) return res.status(400).json({ success: false, error: { message: 'El nombre debe tener al menos dos caracteres.' } });
        if (!await options.store.updateUsername(user.id, username)) return res.status(401).json({ success: false, error: { message: 'La cuenta ya no está disponible.' } });
        return res.json({ success: true, data: { user: await options.userFor(req) } });
    });
    return router;
}
