import type { RequestHandler } from 'express';
import { ApiError } from '../../domain.js';
import { AppError } from '../../shared/errors.js';
import { generarBodySchema } from './builds.schemas.js';
import { generarBuildMain } from './builds.service.js';
export const generar: RequestHandler = async (req, res) => {
 const body = generarBodySchema.parse(req.body);
 try { res.json(await generarBuildMain(body)); }
 catch (error) {
  if (error instanceof ApiError) throw new AppError(error.status, 'GENERACION_INVALIDA', error.message);
  throw error;
 }
};
