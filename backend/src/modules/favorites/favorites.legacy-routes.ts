import { Router, type Request, type RequestHandler } from 'express';
import type { Component } from '../../domain.js';
import { FavoriteUnavailableError, createFavoritesService, type FavoritesRepository } from './favorites.service.js';
import { toMainCatalogResponse } from '../catalog/catalog.main-adapter.js';

/** Adapta el contrato de main usando la misma cuenta y favoritos locales. */
export function createLegacyFavoritesRoutes(options:{
    requireUser:RequestHandler;
    userFor:(request:Request)=>Promise<{id:string}|null>;
    validateId:(value:unknown)=>string;
    repository:FavoritesRepository;
    getComponent:(id:string)=>Promise<Component>;
}) {
    const router=Router(), favorites=createFavoritesService(options.repository);
    router.use(options.requireUser);
    router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next()});
    router.get('/',async(req,res)=>{
        const user=await options.userFor(req);
        if(!user) return res.status(401).json({error:{message:'Inicia sesión para continuar.'}});
        const ids=await favorites.list(user.id);
        const components=await Promise.all(ids.map(id=>options.getComponent(id)));
        return res.json({data:components.map(toMainCatalogResponse)});
    });
    router.put('/:id',async(req,res)=>{
        const user=await options.userFor(req);
        if(!user) return res.status(401).json({error:{message:'Inicia sesión para continuar.'}});
        try { await favorites.add(user.id,options.validateId(req.params.id)); return res.json({ok:true}); }
        catch(error) { if(error instanceof FavoriteUnavailableError) return res.status(404).json({error:{message:error.message}}); throw error; }
    });
    router.delete('/:id',async(req,res)=>{
        const user=await options.userFor(req);
        if(!user) return res.status(401).json({error:{message:'Inicia sesión para continuar.'}});
        await favorites.remove(user.id,options.validateId(req.params.id));
        return res.json({ok:true});
    });
    return router;
}
