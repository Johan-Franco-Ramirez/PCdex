import { Router, type Request, type RequestHandler } from 'express';
import { FavoriteUnavailableError, type FavoritesRepository, createFavoritesService } from './favorites.service.js';

/** Se inyecta la autenticación existente para no aceptar identificadores de usuario del cliente. */
export function createFavoritesRoutes(options: {
    requireUser: RequestHandler;
    userFor: (request: Request) => Promise<{ id: string } | null>;
    validateId: (value: unknown) => string;
    repository: FavoritesRepository;
}) {
    const router = Router();
    const favorites = createFavoritesService(options.repository);
    router.use(options.requireUser);
    router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
    router.get('/', async (req, res) => {
        const user = await options.userFor(req);
        if (!user) return res.status(401).json({ success: false, error: { message: 'Inicia sesión para continuar.' } });
        return res.json({ success: true, data: await favorites.list(user.id) });
    });
    router.put('/:id', async (req, res) => {
        const user = await options.userFor(req);
        if (!user) return res.status(401).json({ success: false, error: { message: 'Inicia sesión para continuar.' } });
        try {
            await favorites.add(user.id, options.validateId(req.params.id));
            return res.json({ success: true, data: { favorite: true } });
        } catch (error) {
            if (error instanceof FavoriteUnavailableError) return res.status(404).json({ success: false, error: { message: error.message } });
            throw error;
        }
    });
    router.delete('/:id', async (req, res) => {
        const user = await options.userFor(req);
        if (!user) return res.status(401).json({ success: false, error: { message: 'Inicia sesión para continuar.' } });
        await favorites.remove(user.id, options.validateId(req.params.id));
        return res.json({ success: true, data: { favorite: false } });
    });
    return router;
}
