/* PCdex: Expone por HTTP la generación automática de configuraciones y delega la lógica al servicio. */
import { Router } from 'express';
import { object, money, profile } from '../../validation.js';
import { generarBuild } from './builds.service.js';
import { requireUser } from '../auth/auth.routes.js';
import { compatibilityRouter } from '../compatibility/compatibility.routes.js';
import { generar } from './builds.controller.js';

export const buildsRoutes = Router();
// La generación también requiere sesión, incluso si se llama directamente a la API.
buildsRoutes.post('/generate', requireUser, async (req, res) => {
    const body = object(req.body);
    res.json({ success: true, data: await generarBuild(money(body.presupuesto, 'presupuesto'), profile(body.uso)) });
});
export const buildsRouter=Router();
buildsRouter.use('/validar',compatibilityRouter);
// El contrato de main también exige sesión al generar un ensamble.
buildsRouter.post('/generar',requireUser,generar);
