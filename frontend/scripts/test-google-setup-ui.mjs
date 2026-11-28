import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const server = await createServer({server:{middlewareMode:true},appType:'custom',logLevel:'error'})
const previousWindow = globalThis.window
try {
 const {default:Setup} = await server.ssrLoadModule('/src/pages/Profile/GooglePasswordSetup.tsx')
 const render = hash => {
  globalThis.window = {location:{hash}}
  return renderToStaticMarkup(createElement(Setup,{onUpdated:()=>{}}))
 }
 const initial=render('#/profile')
 assert.match(initial,/Confirmar cuenta con Google/)
 assert.doesNotMatch(initial,/<form/)
 const verified=render('#/profile?google_setup=1')
 assert.match(verified,/Crear contraseña/)
 assert.match(verified,/<form/)
 const failed=render('#/profile?google_setup_error=no_disponible')
 assert.match(failed,/No se pudo confirmar la cuenta/)
 console.log('Interfaz Google: confirmación, formulario y error verificados con renderizado simulado.')
} finally {
 globalThis.window = previousWindow
 await server.close()
}
