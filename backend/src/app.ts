/* PCdex: Construye la aplicación Express, sus rutas, sesiones y manejo de errores. */
import 'dotenv/config';
import express, { type ErrorRequestHandler } from 'express';
import cors from 'cors';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { prisma, frontendOrigin } from './config/database.js';
import { ApiError, categories, labels } from './domain.js';
import * as validate from './validation.js';
import { compatibility } from './compatibility.js';
import { select, recommend, totals } from './services.js';
import { sessions } from './modules/auth/session.js';
import { auth, requireAdmin, requireUser, userFor } from './modules/auth/auth.routes.js';
import * as catalog from './modules/catalog/catalog.repository.js';
import * as builds from './modules/builds/builds.service.js';
import { assertNoEconomicOverrides, summarizeBudget } from './modules/builds/budget-summary.js';
import { securityHeaders, apiRateLimiter } from './middlewares/security.js';
import { catalogRoutes, catalogRouter } from './modules/catalog/catalog.routes.js';
import { compatibilityRoutes } from './modules/compatibility/compatibility.routes.js';
import { buildsRoutes, buildsRouter } from './modules/builds/builds.routes.js';
import { catalogResponse } from './modules/catalog/catalog.presenter.js';
import { demoRoutes } from './modules/demo/demo.routes.js';
import { createProfileRoutes } from './modules/profile/profile.routes.js';
import { createProfileStore } from './modules/profile/profile.repository.js';
import { createFavoritesRoutes } from './modules/favorites/favorites.routes.js';
import { createFavoritesRepository } from './modules/favorites/favorites.repository.js';
import { createLegacyFavoritesRoutes } from './modules/favorites/favorites.legacy-routes.js';
import { errorHandler as mainErrorHandler } from './shared/error-handler.js';
import { legacyAuthContract } from './modules/auth/legacy-contract.js';
import { createChatRoutes } from './modules/chat/chat.routes.js';
import { createChatRepository } from './modules/chat/chat.repository.js';
import { createChatService } from './modules/chat/chat.service.js';
import { ChatConfigError, ChatNotFoundError, ChatProviderError, ChatValidationError } from './modules/chat/chat.types.js';
/** Crea y configura la aplicación sin abrir por sí misma un puerto de red. */
export function createApp() {
    const app = express();
    app.disable('x-powered-by');
    if (process.env.TRUST_PROXY === '1')
        app.set('trust proxy', 1);
    app.use(securityHeaders);
    app.use(cors({
        origin: frontendOrigin, credentials: true
    }));
    app.use('/api', apiRateLimiter());
    app.use(express.json({
        limit: '128kb'
    }));
    app.use(sessions());
    app.use((req, _res, next) => {
        if (['GET', 'HEAD', 'OPTIONS'].includes(req.method))
            return next();
        const origin = req.get('Origin');
        if (origin && origin !== frontendOrigin)
            throw new ApiError(403, 'Origen no autorizado.');
        const expected = req.session.csrf, actual = req.get('X-CSRF-Token');
        if (!expected || !actual || !/^[a-f0-9]{64}$/.test(actual) || expected.length !== actual.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(actual)))
            throw new ApiError(403, 'Token CSRF inválido; actualiza la sesión.');
        next();
    });
    const ok = (data: unknown) => ({
        success: true, data
    });
    // Los alias históricos pasan antes por el mismo control de sesión y CSRF.
    app.use('/api/auth', legacyAuthContract);
    app.use('/api/v1/components', catalogRoutes);
    app.use('/api/v1/compatibility', compatibilityRoutes);
    app.use('/api/v1/builds', buildsRoutes);
    app.use('/api/demo', demoRoutes);
    app.use('/api/auth/perfil', createProfileRoutes({ requireUser, userFor, parseBody: validate.object, parseText: validate.text, store: createProfileStore(prisma) }));
    app.use('/api/favorites', createFavoritesRoutes({ requireUser, userFor, validateId: validate.id, repository: createFavoritesRepository(prisma) }));
    // No se inventan equivalencias de identificadores entre catálogos históricos.
    app.use('/api/auth/favoritos', createLegacyFavoritesRoutes({ requireUser, userFor, validateId: validate.id, repository: createFavoritesRepository(prisma), getComponent: catalog.getComponent }));
    app.use('/api/chat', createChatRoutes({
        requireUser,
        userFor,
        service: createChatService({ repository: createChatRepository(prisma), listCatalog: catalog.listComponents }),
    }));
    app.use('/api/componentes', catalogRouter);
    app.use('/api/componentes', mainErrorHandler);
    // Las rutas de main y locales comparten sesión, CSRF, catálogo y motor.
    app.use('/api/builds', buildsRouter);
    app.use('/api/builds', mainErrorHandler);
    app.get('/health/ready', async (_req, res) => {
        await prisma.$queryRaw`SELECT 1`;
        res.json({ status: 'ready' });
    });
    app.get('/health', async (_req, res) => {
        await prisma.$queryRaw `SELECT 1`;
        res.json(ok({
            project: 'PCdex API', database: 'MySQL', ready: true
        }));
    });
    app.use('/api/auth', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, auth);
    app.get('/api/categories', (_req, res) => res.json(ok(categories.map(id => ({
        id, name: labels[id]
    })))));
    app.get(['/api/components', '/api/components/category/:category'], async (req, res) => {
        const rawCategory = req.params.category ?? req.query.category;
        const category = rawCategory === undefined ? undefined : validate.category(rawCategory);
        const q = req.query.q === undefined ? undefined : validate.text(req.query.q, 'q', 150);
        const page = Number(req.query.page ?? 1), limit = Number(req.query.limit ?? 50);
        if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100)
            throw new ApiError(400, 'Paginación inválida.');
        if (req.query.active !== undefined && !['true', 'false'].includes(String(req.query.active)))
            throw new ApiError(400, 'active debe ser true o false.');
        const { items, total } = await catalog.queryComponentsPage({
            active: req.query.active !== 'false',
            category,
            q,
            page,
            limit,
        });
        res.json({
            ...ok(items.map(catalogResponse)), meta: {
                total, page, limit
            }
        });
    });
    app.get('/api/components/:id', async (req, res) => res.json(ok(catalogResponse(await catalog.getComponent(validate.id(req.params.id))))));
    app.post('/api/components', requireAdmin, async (req, res) => {
        const body = validate.object(req.body);
        res.status(201).json(ok(catalogResponse(await catalog.createComponent(validate.component(body, body.id === undefined ? randomUUID() : validate.id(body.id))))));
    });
    app.put('/api/components/:id', requireAdmin, async (req, res) => res.json(ok(catalogResponse(await catalog.updateComponent(validate.component(req.body, validate.id(req.params.id)))))));
    app.delete('/api/components/:id', requireAdmin, async (req, res) => res.json(ok(await catalog.deactivateComponent(validate.id(req.params.id)))));
    app.use('/api/builds', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, requireUser);
    app.get('/api/builds', async (req, res) => res.json(ok(await builds.listBuilds((await userFor(req))!.id))));
    app.get('/api/builds/:id', async (req, res) => res.json(ok(await builds.getBuild(validate.id(req.params.id), (await userFor(req))!.id))));
    app.post('/api/builds', async (req, res) => res.status(201).json(ok(await builds.saveBuild(req.body, (await userFor(req))!.id))));
    app.put('/api/builds/:id', async (req, res) => res.json(ok(await builds.saveBuild(req.body, (await userFor(req))!.id, validate.id(req.params.id)))));
    app.delete('/api/builds/:id', async (req, res) => res.json(ok(await builds.deleteBuild(validate.id(req.params.id), (await userFor(req))!.id))));
    app.post('/api/compatibility/check', async (req, res) => {
        const v = validate.object(req.body);
        assertNoEconomicOverrides(v);
        const data = {
            version: 1 as const, components: await catalog.listComponents(), builds: []
        };
        let retained: string[] = [];
        if (v.buildId !== undefined) {
            const user = await userFor(req);
            if (!user)
                throw new ApiError(401, 'Inicia sesión para revisar un borrador privado.');
            retained = (await builds.getBuild(validate.id(v.buildId), user.id)).componentIds;
        }
        const items = select({
            ...data, components: data.components.map(x => !x.active && retained.includes(x.id) ? {
                ...x, active: true
            } : x)
        }, validate.ids(v.componentIds));
        const requestedProfile = v.profile === undefined ? undefined : validate.profile(v.profile);
        const allowIntegratedGraphics = Boolean(
            requestedProfile && ['oficina', 'estudio', 'trabajo'].includes(requestedProfile) && !items.some(x => x.category === 'gpu'),
        );
        const checks = compatibility(items, { allowIntegratedGraphics }), inactive = items.filter(x => data.components.some(c => c.id === x.id && !c.active));
        const withoutPrice = items.filter(item => item.estimatedPrice === null);
        if (withoutPrice.length) {
            checks.checks.push({ rule: 'Presupuesto', status: 'UNVERIFIED', componentIds: withoutPrice.map(item => item.id), message: 'Presupuesto no verificable: hay componentes sin precio.' });
            if (checks.status === 'COMPATIBLE') checks.status = 'UNVERIFIED';
        }
        if (inactive.length) {
            checks.checks.push({
                rule: 'Disponibilidad', status: 'UNVERIFIED', componentIds: inactive.map(x => x.id), message: 'El borrador conserva piezas desactivadas. Puedes conservarlas o sustituirlas.'
            });
            if (checks.status === 'COMPATIBLE')
                checks.status = 'UNVERIFIED';
        }
        const validatedBudget = validate.money(v.budget, 'budget');
        const subtotal = totals(items, validatedBudget);
        const resumenPresupuesto = summarizeBudget(items, validatedBudget, requestedProfile);
        res.json(ok({
            compatibility: checks, ...subtotal, total: withoutPrice.length ? null : subtotal.total,
            subtotal: subtotal.total, presupuestoVerificable: withoutPrice.length === 0,
            resumenPresupuesto
        }));
    });
    app.post('/api/recommendations', requireUser, async (req, res) => res.json(ok(recommend(req.body, {
        version: 1, components: await catalog.listComponents(), builds: []
    }))));
    app.use((_req, _res, next) => next(new ApiError(404, 'Ruta no encontrada.')));
    const errors: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
        let status = error instanceof ApiError ? error.status
            : error instanceof ChatConfigError ? error.status
            : error instanceof ChatProviderError ? error.status
            : error instanceof ChatNotFoundError ? error.status
            : error instanceof ChatValidationError ? error.status
            : typeof error === 'object' && error !== null && 'status' in error && [400, 413].includes(Number(error.status)) ? Number(error.status) : 500;
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
            status = 409;
        if (status === 500)
            console.error(error instanceof Error ? error.name : 'InternalError');
        res.status(status).json({
            success: false, error: {
                message: status === 500 ? 'No se pudo completar la operación. Comprueba la conexión con la base de datos.' : status === 409 ? 'Conflicto: el registro ya existe.' : error instanceof Error ? error.message : 'Solicitud inválida.',
                ...(error instanceof ChatConfigError ? { code: 'AI_NO_CONFIGURADA', requiredEnvVars: error.requiredEnvVars } : {}),
            }
        });
    };
    app.use(errors);
    return app;
}
