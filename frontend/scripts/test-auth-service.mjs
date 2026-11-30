import assert from 'node:assert/strict'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const originalFetch = globalThis.fetch
try {
  let mfa = false, secondFactor = false, favoriteWritten = false
  const user = () => ({ id:'test',username:'Prueba',email:'test@example.invalid',roles:['ADMIN'],mfa })
  const item = { id:'cpu-test',name:'Procesador',brand:'Prueba',model:'Modelo',category:'cpu',description:'Prueba',estimatedPrice:null,priceSource:null,priceReferenceDate:null,priceKind:'DEMO',currency:'COP',active:true,specs:{} }
  globalThis.fetch = async (input, init = {}) => {
    const path = String(input), headers = new Headers(init.headers)
    assert.equal(init.credentials, 'include')
    if (path === '/api/auth/session') return Response.json({data:{user:user(),csrfToken:'a'.repeat(64)}})
    if (path === '/api/favorites' && init.method === 'GET') return Response.json({data:['cpu-test']})
    if (path.startsWith('/api/components?')) return Response.json({data:[item]})
    if (path === '/api/favorites/cpu-test' && init.method === 'PUT') { favoriteWritten = headers.get('x-csrf-token') === 'a'.repeat(64); return Response.json({data:{favorite:true}}) }
    if (path === '/api/auth/login') return Response.json({data:secondFactor?{requiresTotp:true,csrfToken:'a'.repeat(64)}:{user:user(),csrfToken:'a'.repeat(64)}})
    if (path === '/api/auth/perfil') return Response.json({data:{user:{...user(),username:'Nuevo'}}})
    if (path === '/api/auth/perfil/correo' && init.method === 'PATCH') {
      assert.equal(headers.get('x-csrf-token'), 'a'.repeat(64))
      return Response.json({data:{user:{...user(),email:'nuevo@example.invalid',hasPassword:true}}})
    }
    if (path === '/api/auth/perfil/contrasena' && init.method === 'PATCH') {
      assert.equal(headers.get('x-csrf-token'), 'a'.repeat(64))
      return Response.json({data:{ok:true,csrfToken:'b'.repeat(64)}})
    }
    if (path === '/api/auth/perfil/contrasena/crear' && init.method === 'POST') {
      assert.equal(headers.get('x-csrf-token'), 'b'.repeat(64))
      return Response.json({data:{user:{...user(),hasPassword:true},csrfToken:'c'.repeat(64)}})
    }
    if (path === '/api/auth/logout') return Response.json({data:{ok:true}})
    throw new Error('Ruta simulada inesperada')
  }
  const auth = await vite.ssrLoadModule('/src/services/auth.ts')
  assert.equal((await auth.getSession()).user.role, 'USUARIO')
  mfa = true
  assert.equal((await auth.getSession()).user.role, 'ADMIN')
  assert.equal((await auth.listFavorites())[0].id, 'cpu-test')
  await auth.setFavorite('cpu-test', true)
  assert.equal(favoriteWritten, true)
  assert.equal((await auth.updateProfile('Nuevo')).user.username, 'Nuevo')
  const updatedEmail = await auth.changeEmail('nuevo@example.invalid', 'ClaveActual123', '123456')
  assert.equal(updatedEmail.user.email, 'nuevo@example.invalid')
  assert.equal(updatedEmail.user.role, 'ADMIN')
  assert.equal(updatedEmail.user.hasPassword, true)
  assert.equal((await auth.changePassword('ClaveActual123', 'ClaveNueva1234')).ok, true)
  const createdPass = await auth.createPassword('ClaveGoogle1234')
  assert.equal(createdPass.user.hasPassword, true)
  assert.equal(createdPass.user.role, 'ADMIN')
  secondFactor = true
  await assert.rejects(auth.signIn('test@example.invalid','clave-ficticia'), /segundo factor/)
  await auth.signOut()
  console.log('Cliente de cuenta: sesión, MFA, perfil, credenciales y favoritos comprobados con API simulada.')
} finally {
  globalThis.fetch = originalFetch
  await vite.close()
}
