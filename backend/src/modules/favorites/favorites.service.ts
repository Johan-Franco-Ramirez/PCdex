/** Operaciones privadas de favoritos, independientes del esquema de persistencia. */
export interface FavoritesRepository {
    listByUser(userId: string): Promise<string[]>;
    componentIsActive(componentId: string): Promise<boolean>;
    add(userId: string, componentId: string): Promise<void>;
    remove(userId: string, componentId: string): Promise<void>;
}

export class FavoriteUnavailableError extends Error {
    constructor() { super('El componente no existe o no está disponible.'); }
}

/** El usuario siempre se recibe de la sesión, nunca del cuerpo de la solicitud. */
export function createFavoritesService(repository: FavoritesRepository) {
    return {
        list: (userId: string) => repository.listByUser(userId),
        async add(userId: string, componentId: string) {
            if (!await repository.componentIsActive(componentId)) throw new FavoriteUnavailableError();
            await repository.add(userId, componentId);
        },
        remove: (userId: string, componentId: string) => repository.remove(userId, componentId),
    };
}
