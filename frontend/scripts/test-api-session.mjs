import assert from 'node:assert/strict'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const originalFetch = globalThis.fetch
try {
  let sessionRequests = 0, writes = 0
  globalThis.fetch = async (input, init = {}) => {
    const path = String(input), headers = new Headers(init.headers)
    assert.equal(init.credentials, 'include')
    if (path === '/api/auth/session') {
      sessionRequests++
      return Response.json({ data: { user: null, csrfToken: 'a'.repeat(64) } })
    }
    if (path === '/api/auth/login') {
      assert.equal(headers.get('x-csrf-token'), 'a'.repeat(64))
      return Response.json({ data: { csrfToken: 'b'.repeat(64) } })
    }
    if (path === '/api/test/write') {
      assert.equal(headers.get('x-csrf-token'), writes++ ? 'b'.repeat(64) : 'a'.repeat(64))
      return Response.json({ ok: true })
    }
    if (path === '/api/test/error-local') return Response.json({ error: { message: 'Error local controlado' } }, { status: 403 })
    if (path === '/api/test/error-main') return Response.json({ error: { codigo: 'PRUEBA', mensaje: 'Error main controlado' } }, { status: 400 })
    throw new Error('Ruta de prueba inesperada')
  }
  const { request, api, ApiError } = await vite.ssrLoadModule('/src/services/api.ts')
  await request('/api/test/write', { method: 'POST' })
  assert.equal(sessionRequests, 1)
  await api('/api/auth/login', 'POST', {})
  await request('/api/test/write', { method: 'PUT' })
  assert.equal(writes, 2)
  await assert.rejects(request('/api/test/error-local'), error => error instanceof ApiError && error.status === 403 && error.message === 'Error local controlado')
  await assert.rejects(request('/api/test/error-main'), error => error instanceof ApiError && error.code === 'PRUEBA' && error.message === 'Error main controlado')
  console.log('Cliente API: sesión, CSRF, rotación de token y ambos formatos de error comprobados con respuestas simuladas.')
} finally {
  globalThis.fetch = originalFetch
  await vite.close()
}
