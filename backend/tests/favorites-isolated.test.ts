import test from 'node:test';
import assert from 'node:assert/strict';
import { createFavoritesService, FavoriteUnavailableError, type FavoritesRepository } from '../src/modules/favorites/favorites.service.js';

test('favoritos pertenecen a cada cuenta y no admiten componentes inactivos', async () => {
    const data = new Map<string, Set<string>>();
    const repository: FavoritesRepository = {
        async listByUser(user) { return [...(data.get(user) ?? [])]; },
        async componentIsActive(id) { return id === 'cpu-1'; },
        async add(user, id) { const list = data.get(user) ?? new Set<string>(); list.add(id); data.set(user, list); },
        async remove(user, id) { data.get(user)?.delete(id); },
    };
    const favorites = createFavoritesService(repository);
    await favorites.add('persona-a', 'cpu-1');
    await favorites.add('persona-b', 'cpu-1');
    await favorites.remove('persona-a', 'cpu-1');
    assert.deepEqual(await favorites.list('persona-a'), []);
    assert.deepEqual(await favorites.list('persona-b'), ['cpu-1']);
    await assert.rejects(favorites.add('persona-a', 'retirado'), FavoriteUnavailableError);
    assert.deepEqual(await favorites.list('persona-a'), []);
});
