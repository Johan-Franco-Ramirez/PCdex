import type { RequestHandler } from 'express';
import { ApiError } from '../../domain.js';
import { AppError } from '../../shared/errors.js';
import { catalogQuerySchema, idSchema } from './catalog.schemas.js';
import { listarCatalogoMain, obtenerCatalogoMain } from './catalog.service.js';
export const listar: RequestHandler = async (req,res) => { res.json(await listarCatalogoMain(catalogQuerySchema.parse(req.query))); };
export const detalle: RequestHandler = async (req,res) => {
 try { res.json({ data: await obtenerCatalogoMain(idSchema.parse(req.params.id)) }); }
 catch (error) {
  if (error instanceof ApiError) throw new AppError(error.status, 'COMPONENTE_NO_ENCONTRADO', error.message);
  throw error;
 }
};
