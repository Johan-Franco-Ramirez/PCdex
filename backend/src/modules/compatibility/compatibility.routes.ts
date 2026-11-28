/* PCdex: Recibe solicitudes HTTP de validación y delega la comprobación al servicio de compatibilidad. */
import { Router } from 'express';
import { object, ids } from '../../validation.js';
import { validarBuild } from './compatibility.service.js';
import { validar } from './compatibility.controller.js';

export const compatibilityRoutes = Router();
compatibilityRoutes.post('/validate', async (req, res) => {
    const body = object(req.body);
    res.json({ success: true, data: await validarBuild(ids(body.componente_ids)) });
});
export const compatibilityRouter=Router();
compatibilityRouter.post('/',validar);
