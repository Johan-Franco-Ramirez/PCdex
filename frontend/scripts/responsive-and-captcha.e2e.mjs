// PCdex: Prueba E2E en Chromium de anchos responsive (320-1920 px), botón flotante, constructor y único CAPTCHA.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const port = 4173
const base = `http://127.0.0.1:${port}`
const viewports = [
  { width: 320, height: 640 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 414, height: 896 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
]

const catalog = [
  {
    id: 'cpu-1',
    name: 'AMD Ryzen 5 7600',
    brand: 'AMD',
    model: 'AMD Ryzen 5 7600',
    category: 'cpu',
    description: 'Procesador AM5 de 6 núcleos.',
    image: null,
    estimatedPrice: 765000,
    priceSource: 'Tauret',
    priceReferenceDate: '2026-12-08',
    priceKind: 'ESTIMATED',
    currency: 'COP',
    active: true,
    specs: { socket: 'AM5', cores: 6, threads: 12, frequencyGHz: 3.8, tdp: 65, generation: 'Ryzen 7000' },
    links_tiendas: {
      locales: [{ store: 'Tauret', url: 'https://tauretcomputadores.com/product/cpu-1' }],
      amazon: 'https://www.amazon.com/s?k=AMD+Ryzen+5+7600',
      mercadolibre: 'https://listado.mercadolibre.com.co/AMD+Ryzen+5+7600',
    },
    proveedores_referencia: [
      { proveedor: 'Tauret', tipoEnlace: 'PRODUCTO_DIRECTO', url: 'https://tauretcomputadores.com/product/cpu-1', disponibilidad: 'DESCONOCIDA', precioObservado: null, moneda: 'COP', nota: 'Enlace directo.' },
      { proveedor: 'Amazon', tipoEnlace: 'BUSQUEDA', url: 'https://www.amazon.com/s?k=AMD+Ryzen+5+7600', disponibilidad: 'DESCONOCIDA', precioObservado: null, moneda: 'COP', nota: 'Búsqueda.' },
    ],
    referencia_fabricante: {
      sku: '100-100001015BOX',
      fuenteOficial: 'https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-5-7600.html',
      datos: { tdpPredeterminadoW: 65, socket: 'AM5' },
      observaciones: 'Referencia de prueba.',
      fechaRevision: '2026-11-25',
      alcance: 'Referencia documental.',
    },
  },
  {
    id: 'cpu-2',
    name: 'AMD Ryzen 7 7700X',
    brand: 'AMD',
    model: 'AMD Ryzen 7 7700X',
    category: 'cpu',
    description: 'Procesador AM5 de 8 núcleos.',
    image: null,
    estimatedPrice: 1250000,
    priceSource: 'Valor demostrativo',
    priceReferenceDate: '2026-11-25',
    priceKind: 'DEMO',
    currency: 'COP',
    active: true,
    specs: { socket: 'AM5', cores: 8, threads: 16, frequencyGHz: 4.5, tdp: 105, generation: 'Ryzen 7000' },
    links_tiendas: { locales: [], amazon: 'https://www.amazon.com/s?k=Ryzen+7+7700X', mercadolibre: 'https://listado.mercadolibre.com.co/Ryzen+7+7700X' },
  },
]

const preview = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
  stdio: 'ignore',
})

async function waitForPreview() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(base)
      if (res.ok) return
    } catch { /* retrying */ }
    await new Promise(r => setTimeout(r, 250))
  }
  throw new Error('vite preview no respondió a tiempo')
}

function findChromiumExecutable() {
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    process.env.PLAYWRIGHT_EXECUTABLE_PATH,
    process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1243', 'chrome-win64', 'chrome.exe') : undefined,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean)
  return candidates.find(path => existsSync(path))
}

let browser
try {
  await waitForPreview()
  const executablePath = findChromiumExecutable()
  browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) })
  const context = await browser.newContext()
  const page = await context.newPage()

  let loggedUser = null
  await page.route('https://challenges.cloudflare.com/turnstile/**', route => {
    route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body: `window.turnstile = {
        render: function(el, opts) {
          var box = document.createElement('div');
          box.dataset.turnstileAction = opts.action;
          box.textContent = 'Turnstile(' + opts.action + ')';
          el.appendChild(box);
          setTimeout(function() { opts.callback('mock-token-' + opts.action); }, 10);
          return 'widget-' + opts.action;
        },
        remove: function() {}
      };`,
    })
  })

  await page.route('**/api/**', async route => {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname
    const ok = data => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data }) })

    if (path === '/api/auth/session') return ok({ user: loggedUser, csrfToken: 'a'.repeat(64), emailVerificationRequired: true })
    if (path === '/api/auth/captcha/config') return ok({ enabled: true, required: true, siteKey: '1x00000000000000000000AA' })
    if (path === '/api/auth/verification/email') return route.fulfill({ status: 202, contentType: 'application/json', body: JSON.stringify({ success: true, data: { message: 'Código enviado.', captchaVerifiedForRegister: true } }) })
    if (path === '/api/auth/register') {
      const body = req.postDataJSON()
      assert.equal(body.captchaToken, undefined, 'No debe exigir segundo captchaToken tras verificar correo')
      assert.equal(body.acceptTerms, true, 'Debe enviar acceptTerms: true')
      assert.equal(body.acceptPrivacy, true, 'Debe enviar acceptPrivacy: true')
      loggedUser = { id: 'u1', username: 'UsuarioPrueba', email: body.email, roles: ['USER'], mfa: false, hasPassword: true }
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            user: loggedUser,
            csrfToken: 'a'.repeat(64),
            legal: {
              termsVersion: '1.0.0',
              privacyVersion: '1.0.0',
              updatedAt: '2026-12-09',
              accepted: true,
              acceptedTermsVersion: '1.0.0',
              acceptedPrivacyVersion: '1.0.0',
              acceptedAt: '2026-12-09T07:00:00.000Z',
              method: 'register',
              persistedInDatabase: false,
              persistenceNote: 'Consentimiento simulado en E2E.',
            },
          },
        }),
      })
    }
    if (path === '/api/components') return ok(catalog)
    if (path === '/api/favorites') return ok([])
    if (path === '/api/builds') return ok([])
    if (path === '/api/chat/status') return ok({ configured: false, provider: null, model: null, requiredEnvVars: ['GEMINI_API_KEY'], maxMessageLength: 2000 })
    if (path === '/api/chat/conversations') return ok([])
    if (path === '/api/compatibility/check') {
      const body = req.postDataJSON()
      const selected = catalog.filter(c => body.componentIds.includes(c.id))
      const sum = selected.reduce((acc, c) => acc + c.estimatedPrice, 0)
      return ok({
        compatibility: { status: 'UNVERIFIED', scope: 'Prueba', checks: [{ rule: 'Selección completa', status: 'UNVERIFIED', componentIds: [], message: 'Faltan categorías.' }] },
        total: sum,
        subtotal: sum,
        presupuestoVerificable: true,
        warnings: [],
        resumenPresupuesto: {
          presupuesto: body.budget,
          moneda: 'COP',
          total: sum,
          subtotalConocido: sum,
          presupuestoVerificable: true,
          saldoRestante: body.budget - sum,
          exceso: Math.max(0, sum - body.budget),
          porcentajeUtilizado: Number(((sum / body.budget) * 100).toFixed(2)),
          excesoConocido: Math.max(0, sum - body.budget),
          porcentajeConocido: Number(((sum / body.budget) * 100).toFixed(2)),
          estadoEconomico: sum > body.budget ? 'EXCEDIDO' : 'DENTRO_DEL_PRESUPUESTO',
          componentesSeleccionados: selected.length,
          componentesConPrecio: selected.length,
          componentesSinPrecio: 0,
          idsSinPrecio: [],
          repartoPorCategoria: selected.map(item => ({
            categoria: item.category,
            nombreCategoria: 'Procesadores',
            componenteId: item.id,
            componenteNombre: item.name,
            precio: item.estimatedPrice,
            porcentajeDelPresupuesto: Number(((item.estimatedPrice / body.budget) * 100).toFixed(2)),
            porcentajeDelTotalConocido: 100,
            tipoPrecio: item.priceKind,
            fuentePrecio: item.priceSource,
            fechaReferencia: item.priceReferenceDate,
          })),
          estrategiaPerfil: {
            perfil: body.profile ?? 'gaming',
            tipo: 'PRIORIDAD_DETERMINISTA',
            categoriasPrioritarias: ['gpu', 'cpu'],
            descripcion: 'Prioriza GPU y CPU.',
          },
        },
      })
    }
    return ok({})
  })

  // 1. Verificar único CAPTCHA en Login y Google OAuth
  await page.goto(`${base}/#/login`)
  await page.locator('[data-turnstile-action="login"]').waitFor({ state: 'visible' })
  assert.equal(await page.locator('[aria-label="Verificación CAPTCHA"]').count(), 1)
  await page.getByRole('button', { name: 'Continuar con Google' }).click()
  await page.locator('[data-turnstile-action="google"]').waitFor({ state: 'visible' })
  assert.equal(await page.locator('[aria-label="Verificación CAPTCHA"]').count(), 1, 'Solo debe existir un widget CAPTCHA visible al abrir Google')
  await page.getByRole('button', { name: 'Cancelar' }).click()
  await page.locator('[data-turnstile-action="login"]').waitFor({ state: 'visible' })

  // 2. Verificar registro con verificación de correo en UN SOLO CAPTCHA
  await page.goto(`${base}/#/register`)
  await page.locator('[data-turnstile-action="register"]').waitFor({ state: 'visible' })
  await page.getByLabel('Nombre de usuario').fill('UsuarioPrueba')
  await page.getByLabel('Correo electrónico').fill('prueba@example.invalid')
  await page.getByRole('button', { name: 'Enviar código al correo' }).click()
  await page.getByText(/sin repetir el CAPTCHA/i).waitFor({ state: 'visible' })
  assert.equal(await page.locator('[aria-label="Verificación CAPTCHA"]').count(), 0, 'No debe mostrar un segundo widget tras verificar correo')
  await page.getByLabel('Código de verificación').fill('123456')
  await page.getByLabel('Contraseña', { exact: true }).fill('ClaveSegura1234!')
  await page.getByLabel('Confirmar contraseña').fill('ClaveSegura1234!')
  await page.getByRole('checkbox', { name: /Términos y Condiciones/i }).check()
  await page.getByRole('checkbox', { name: /Política de Privacidad/i }).check()
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  await page.getByRole('button', { name: 'Asistente IA de PCdex' }).waitFor({ state: 'visible' })

  // 3. Verificar cambio de componente e impacto en Constructor y salir limpiamente aceptando confirmación de cambios sin guardar
  await page.goto(`${base}/#/builder`)
  await page.locator('#slot-Procesadores').selectOption('cpu-1')
  await page.getByText('Saldo restante', { exact: true }).waitFor({ state: 'visible' })
  await page.locator('#slot-Procesadores').selectOption('cpu-2')
  await page.getByText(/Impacto del último cambio/i).waitFor({ state: 'visible' })
  await page.getByText(/AMD Ryzen 5 7600 → Nuevo: AMD Ryzen 7 7700X/i).waitFor({ state: 'visible' })
  await page.getByRole('link', { name: 'Inicio', exact: true }).click()
  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await page.waitForFunction(() => window.location.hash.startsWith('#/home'))

  // 4. Verificar que en todas las rutas y anchos (320-1920 px) no hay scroll horizontal ni superposición del botón flotante
  const routesToCheck = ['#/home', '#/catalog', '#/component?id=cpu-1', '#/comparison', '#/builder', '#/ai', '#/profile']
  for (const vp of viewports) {
    await page.setViewportSize(vp)
    for (const hash of routesToCheck) {
      await page.goto(`${base}/${hash}`)
      await page.waitForTimeout(80)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
      assert.equal(overflow, false, `Desbordamiento horizontal detectado en ${hash} a ${vp.width}x${vp.height}`)
    }
    if (vp.width <= 414) {
      await page.goto(`${base}/#/component?id=cpu-1`)
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      const link = page.getByRole('link', { name: /Ver en Amazon/i })
      await link.waitFor({ state: 'visible' })
      const linkBox = await link.boundingBox()
      const floatBox = await page.getByRole('button', { name: 'Asistente IA de PCdex' }).boundingBox()
      assert.ok(linkBox && floatBox)
      const overlaps = !(linkBox.x + linkBox.width <= floatBox.x || floatBox.x + floatBox.width <= linkBox.x || linkBox.y + linkBox.height <= floatBox.y || floatBox.y + floatBox.height <= linkBox.y)
      assert.equal(overlaps, false, `El botón flotante de chat tapa enlaces de tienda a ${vp.width}px`)

      await page.goto(`${base}/#/ai`)
      const textareaBox = await page.getByLabel('Escribe tu consulta de hardware para PCdex AI').boundingBox()
      const sendBox = await page.getByRole('button', { name: /Enviar/i }).boundingBox()
      assert.ok(textareaBox && sendBox && textareaBox.width >= 150 && sendBox.x + sendBox.width <= vp.width)
    }
  }

  console.log('E2E Chromium: único CAPTCHA, impacto en constructor, no superposición y 0 desbordamientos en 320–1920 px verificados.')
} finally {
  if (browser) await browser.close()
  preview.kill()
}
