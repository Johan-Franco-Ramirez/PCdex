import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createFavoritesRoutes } from '../src/modules/favorites/favorites.routes.js';
import type { FavoritesRepository } from '../src/modules/favorites/favorites.service.js';

test('la API exige sesión y mantiene favoritos separados por usuario', async () => {
    const stored = new Map<string, Set<string>>();
    const repository: FavoritesRepository = {
        async listByUser(id) { return [...(stored.get(id) ?? [])]; },
        async componentIsActive(id) { return id === 'cpu-1'; },
        async add(user, id) { const items = stored.get(user) ?? new Set<string>(); items.add(id); stored.set(user, items); },
        async remove(user, id) { stored.get(user)?.delete(id); },
    };
    const app = express();
    app.use('/favorites', createFavoritesRoutes({
        requireUser: (req, res, next) => req.header('x-test-user') ? next() : void res.sendStatus(401),
        userFor: async req => req.header('x-test-user') ? { id: req.header('x-test-user')! } : null,
        validateId: value => String(value), repository,
    }));
    const server = app.listen(0, '127.0.0.1');
    await new Promise<void>(resolve => server.once('listening', resolve));
    try {
        const address = server.address();
        if (!address || typeof address === 'string') throw new Error('No se pudo iniciar la prueba');
        const base = `http://127.0.0.1:${address.port}/favorites`;
        assert.equal((await fetch(`${base}/cpu-1`, { method: 'PUT' })).status, 401);
        assert.equal((await fetch(`${base}/cpu-1`, { method: 'PUT', headers: { 'x-test-user': 'a' } })).status, 200);
        assert.equal((await fetch(`${base}/retirado`, { method: 'PUT', headers: { 'x-test-user': 'a' } })).status, 404);
        const other = await fetch(base, { headers: { 'x-test-user': 'b' } });
        assert.equal(other.headers.get('cache-control'), 'no-store');
        assert.deepEqual((await other.json() as {data: string[]}).data, []);
        const owner = await fetch(base, { headers: { 'x-test-user': 'a' } });
        assert.deepEqual((await owner.json() as {data: string[]}).data, ['cpu-1']);
    } finally { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
});
