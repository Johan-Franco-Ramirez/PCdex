/** Auditoría sin escrituras: identifica los ensambles de main que necesitan revisión. */
export interface MainBuildForAudit {
    id: string;
    ownerId: string;
    name: string;
    budget: string | null;
    componentIds: readonly string[];
}

export interface BuildAuditMappings {
    users: ReadonlyMap<string, string>;
    components: ReadonlyMap<string, string>;
    builds: ReadonlyMap<string, string>;
    destinationUsers: ReadonlySet<string>;
    destinationComponents: ReadonlyMap<string, string>;
    destinationBuilds: ReadonlySet<string>;
}

export type BuildAuditReason =
    | 'usuario_sin_equivalencia'
    | 'usuarios_comparten_destino'
    | 'componente_sin_equivalencia'
    | 'componentes_comparten_destino'
    | 'ensamble_sin_equivalencia'
    | 'id_ensamble_duplicado'
    | 'ensamble_destino_existe'
    | 'nombre_incompatible'
    | 'presupuesto_no_representable'
    | 'piezas_excesivas'
    | 'piezas_repetidas_o_categoria_duplicada'
    | 'metadatos_historicos_ausentes';

export interface BuildAuditSummary {
    total: number;
    requierenRevision: number;
    motivos: Partial<Record<BuildAuditReason, number>>;
}

/**
 * Recibe solo datos de un inventario explícito. No emite identificadores, nombres
 * ni datos personales y no crea equivalencias ni modifica ninguna base.
 * Un ensamble puede aparecer en más de un motivo.
 */
export function auditMainBuilds(source: readonly MainBuildForAudit[], mappings: BuildAuditMappings): BuildAuditSummary {
    const summary: BuildAuditSummary = {total:source.length, requierenRevision:0, motivos:{}};
    const allTargets = source.map(item => mappings.builds.get(item.id)).filter((id): id is string => !!id);
    const duplicateTargets = new Set(allTargets.filter((id, index) => allTargets.indexOf(id) !== index));
    const repeatedDestinations = (sourceIds: readonly string[], map: ReadonlyMap<string, string>) => {
        const targets = [...new Set(sourceIds)].map(id => map.get(id)).filter((id): id is string => !!id);
        return new Set(targets.filter((id, index) => targets.indexOf(id) !== index));
    };
    const duplicateUsers = repeatedDestinations(source.map(item => item.ownerId), mappings.users);
    const duplicateComponents = repeatedDestinations(source.flatMap(item => item.componentIds), mappings.components);
    for (const build of source) {
        const reasons = new Set<BuildAuditReason>();
        const owner = mappings.users.get(build.ownerId);
        if (!owner || !mappings.destinationUsers.has(owner)) reasons.add('usuario_sin_equivalencia');
        if (owner && duplicateUsers.has(owner)) reasons.add('usuarios_comparten_destino');
        const target = mappings.builds.get(build.id);
        if (!target || !/^[a-zA-Z0-9_-]{1,60}$/.test(target)) reasons.add('ensamble_sin_equivalencia');
        if (target && duplicateTargets.has(target)) reasons.add('id_ensamble_duplicado');
        if (target && mappings.destinationBuilds.has(target)) reasons.add('ensamble_destino_existe');
        if (!build.name.trim() || build.name.trim().length > 100) reasons.add('nombre_incompatible');
        const budget = build.budget === null ? NaN : Number(build.budget);
        if (!Number.isFinite(budget) || budget <= 0 || budget > 1e12 || Math.abs(budget * 100 - Math.round(budget * 100)) > 0.001)
            reasons.add('presupuesto_no_representable');
        if (build.componentIds.length > 8) reasons.add('piezas_excesivas');
        const destinations = build.componentIds.map(id => mappings.components.get(id));
        if (destinations.some(id => !id || !mappings.destinationComponents.has(id))) reasons.add('componente_sin_equivalencia');
        if (destinations.some(id => !!id && duplicateComponents.has(id))) reasons.add('componentes_comparten_destino');
        const found = destinations.filter((id): id is string => !!id && mappings.destinationComponents.has(id));
        const categories = found.map(id => mappings.destinationComponents.get(id)!);
        if (new Set(found).size !== found.length || new Set(categories).size !== categories.length)
            reasons.add('piezas_repetidas_o_categoria_duplicada');
        // Main no conserva perfil, modo ni instantáneas históricas equivalentes.
        reasons.add('metadatos_historicos_ausentes');
        if (reasons.size) summary.requierenRevision++;
        for (const reason of reasons) summary.motivos[reason] = (summary.motivos[reason] ?? 0) + 1;
    }
    return summary;
}
