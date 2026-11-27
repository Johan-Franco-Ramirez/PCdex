/* PCdex: Expone por HTTP la generación automática de configuraciones y delega la lógica al servicio. */
import { Router } from 'express';
import { object, money, profile } from '../../validation.js';
import { generarBuild } from './builds.service.js';
import { requireUser } from '../auth/auth.routes.js';

export const buildsRoutes = Router();
// La generación también requiere sesión, incluso si se llama directamente a la API.
buildsRoutes.post('/generate', requireUser, async (req, res) => {
    const body = object(req.body);
    res.json({ success: true, data: await generarBuild(money(body.presupuesto, 'presupuesto'), profile(body.uso)) });
});
