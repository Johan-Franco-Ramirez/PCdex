import type { RequestHandler } from 'express';
import { ApiError } from '../../domain.js';
import { AppError } from '../../shared/errors.js';
import { validarBodySchema } from './compatibility.schemas.js';
import { validarBuild } from './compatibility.service.js';
export const validar: RequestHandler = async (req, res) => {
 const body = validarBodySchema.parse(req.body);
 try { res.json(await validarBuild(body.componente_ids)); }
 catch (error) {
  // El contrato de main conserva su formato de error al utilizar el motor local.
  if (error instanceof ApiError) throw new AppError(error.status, 'COMPATIBILIDAD_INVALIDA', error.message);
  throw error;
 }
};
