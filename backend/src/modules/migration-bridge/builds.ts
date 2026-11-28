import { Prisma, type PrismaClient } from '@prisma/client';
import { compatibility } from '../../compatibility.js';
import { profiles, type Profile } from '../../domain.js';
import { totals } from '../../services.js';
import { id as validateId, money } from '../../validation.js';
import { fromRow, includeSpecs } from '../catalog/catalog.repository.js';

export class BuildBridgeConflict extends Error {
    constructor() { super('Los ensambles requieren equivalencias o datos revisados; no se migró ninguno.'); }
}

export type ReviewedBuild = {
    targetId:string;
    mode:'manual'|'automatic'|'mixed';
    profile:Profile;
    /** Solo se usa si el origen no contiene presupuesto. */
    missingBudget?:number;
    /** Solo se usa si el nombre original no cabe en el destino. */
    replacementName?:string;
};

/**
 * Copia el lote completo sin borrar el origen. No deduce identidades ni piezas;
 * exige un plan revisado y conserva como desconocidos los precios históricos.
 */
export async function copyMainBuilds(prisma:PrismaClient, plan:{
    users:ReadonlyMap<string,string>;
    components:ReadonlyMap<string,string>;
    builds:ReadonlyMap<string,ReviewedBuild>;
}):Promise<number> {
    return prisma.$transaction(async tx=>{
        const source=await tx.ensamble.findMany({include:{piezas:true},orderBy:{id:'asc'}});
        const sourceOwners=[...new Set(source.map(build=>build.usuario_id))];
        const sourceComponents=[...new Set(source.flatMap(build=>build.piezas.map(piece=>piece.componente_id)))];
        const ownerIds=sourceOwners.map(id=>plan.users.get(id));
        const componentIds=sourceComponents.map(id=>plan.components.get(id));
        const buildPlans=source.map(build=>plan.builds.get(build.id));
        if(ownerIds.some(id=>!id)||componentIds.some(id=>!id)||buildPlans.some(item=>!item)||
           new Set(ownerIds).size!==ownerIds.length||new Set(componentIds).size!==componentIds.length||
           new Set(buildPlans.map(item=>item!.targetId)).size!==buildPlans.length) throw new BuildBridgeConflict();
        try { for(const item of buildPlans) validateId(item!.targetId); }
        catch { throw new BuildBridgeConflict(); }
        const [users,rows,existing]=await Promise.all([
            tx.user.count({where:{id:{in:ownerIds as string[]}}}),
            tx.component.findMany({where:{id:{in:componentIds as string[]}},include:includeSpecs}),
            tx.pcBuild.count({where:{id:{in:buildPlans.map(item=>item!.targetId)}}}),
        ]);
        if(users!==ownerIds.length||rows.length!==componentIds.length||existing) throw new BuildBridgeConflict();
        const byId=new Map(rows.map(row=>[row.id,row]));
        for(const item of source) {
            const reviewed=plan.builds.get(item.id)!;
            if(!['manual','automatic','mixed'].includes(reviewed.mode)||!profiles.includes(reviewed.profile)||item.piezas.length>8) throw new BuildBridgeConflict();
            const originalName=item.nombre.trim();
            const name=originalName.length>100 ? reviewed.replacementName?.trim() : originalName;
            if(!name||name.length>100||(originalName.length<=100&&reviewed.replacementName!==undefined)) throw new BuildBridgeConflict();
            let budget:number;
            try {
                const originalBudget=item.presupuesto===null ? undefined : Number(item.presupuesto);
                if(originalBudget!==undefined&&reviewed.missingBudget!==undefined) throw new BuildBridgeConflict();
                budget=money(originalBudget??reviewed.missingBudget,'budget');
                if(item.presupuesto!==null&&!item.presupuesto.equals(new Prisma.Decimal(budget.toFixed(2)))) throw new BuildBridgeConflict();
            } catch { throw new BuildBridgeConflict(); }
            const selected=item.piezas.map(piece=>{
                const id=plan.components.get(piece.componente_id), row=id ? byId.get(id) : undefined;
                if(!row) throw new BuildBridgeConflict();
                try { return fromRow(row); } catch { throw new BuildBridgeConflict(); }
            });
            if(new Set(selected.map(component=>component.category)).size!==selected.length) throw new BuildBridgeConflict();
            const evaluation=compatibility(selected), summary=totals(selected,budget);
            if(selected.some(component=>!component.active)) {
                evaluation.checks.push({rule:'Disponibilidad',status:'UNVERIFIED',componentIds:selected.filter(component=>!component.active).map(component=>component.id),message:'El ensamble conserva piezas desactivadas; revisa su disponibilidad.'});
                if(evaluation.status==='COMPATIBLE') evaluation.status='UNVERIFIED';
            }
            const warnings=[...summary.warnings,
                'El origen no conservaba modo ni perfil; se indicaron en el plan revisado.',
                'Los precios históricos no estaban disponibles; la ficha y el total reflejan datos actuales, no el momento original.',
                ...(item.presupuesto===null?['El presupuesto fue indicado en el plan porque faltaba en el origen.']:[]),
                ...(originalName.length>100?['Se ajustó el nombre mediante el plan revisado; el original permanece en main.']:[]),
            ];
            await tx.pcBuild.create({data:{
                id:reviewed.targetId,ownerId:plan.users.get(item.usuario_id)!,name,mode:reviewed.mode,profile:reviewed.profile,
                budget:new Prisma.Decimal(budget.toFixed(2)),total:new Prisma.Decimal(summary.total.toFixed(2)),
                compatibility:JSON.stringify(evaluation),warnings:JSON.stringify(warnings),visibility:'private',
                createdAt:item.creado_en,updatedAt:item.actualizado_en,
                items:{create:selected.map(component=>({componentId:component.id,category:component.category,priceSnapshot:null,componentSnapshot:JSON.stringify(component)}))},
            }});
        }
        return source.length;
    },{isolationLevel:'Serializable',timeout:20000});
}
