// PCdex: Prueba E2E integral en Chromium (12 resoluciones 320-2560 px, menú móvil, auto-scroll en constructor, legal, Google consent, Gemini UX y evidencias PNG).
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from '@playwright/test'

const port = 4173
const base = `http://127.0.0.1:${port}`
const evidenceDir = resolve('..', 'docs', 'seguimiento', 'evidencias')
mkdirSync(evidenceDir, { recursive: true })

const viewports = [
  { width: 320, height: 640 },
  { width: 360, height: 800 },
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 414, height: 896 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
  { width: 2560, height: 1440 },
]

const catalog = [
  {
    id: 'cpu-1',
    name: 'AMD Ryzen 5 7600',
    brand: 'AMD',
    model: 'AMD Ryzen 5 7600',
    category: 'cpu',
    description: 'Procesador AM5 de 6 núcleos y gráficos integrados.',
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
  },
  {
    id: 'gpu-1',
    name: 'NVIDIA GeForce RTX 4060',
    brand: 'NVIDIA',
    model: 'RTX 4060',
    category: 'gpu',
    description: 'Tarjeta gráfica dedicada 8GB GDDR6.',
    image: null,
    estimatedPrice: 1390000,
    priceSource: 'Valor demostrativo',
    priceReferenceDate: '2026-11-25',
    priceKind: 'DEMO',
    currency: 'COP',
    active: true,
    specs: { vram: '8 GB', tdp: 115, lengthMm: 242 },
  },
  {
    id: 'mb-1',
    name: 'MSI PRO B650M-P',
    brand: 'MSI',
    model: 'PRO B650M-P',
    category: 'motherboard',
    description: 'Placa AM5 Micro-ATX DDR5.',
    image: null,
    estimatedPrice: 540000,
    priceSource: 'Valor demostrativo',
    priceReferenceDate: '2026-11-25',
    priceKind: 'DEMO',
    currency: 'COP',
    active: true,
    specs: { socket: 'AM5', memoryType: 'DDR5', formFactor: 'mATX' },
  },
  {
    id: 'ram-1',
    name: 'Corsair Vengeance 16GB DDR5',
    brand: 'Corsair',
    model: 'CMK16GX5M1B5200C40',
    category: 'ram',
    description: 'Memoria RAM DDR5 5200MHz.',
    image: null,
    estimatedPrice: 260000,
    priceSource: 'Valor demostrativo',
    priceReferenceDate: '2026-11-25',
    priceKind: 'DEMO',
    currency: 'COP',
    active: true,
    specs: { memoryType: 'DDR5', capacityGB: 16 },
  },
  {
    id: 'ssd-1',
    name: 'Kingston NV2 1TB NVMe',
    brand: 'Kingston',
    model: 'SNV2S/1000G',
    category: 'storage',
    description: 'Unidad SSD PCIe 4.0 NVMe 1TB.',
    image: null,
    estimatedPrice: 280000,
    priceSource: 'Valor demostrativo',
    priceReferenceDate: '2026-11-25',
    priceKind: 'DEMO',
    currency: 'COP',
    active: true,
    specs: { interface: 'M.2 NVMe', capacityGB: 1000 },
  },
  {
    id: 'psu-1',
    name: 'Corsair CX650 650W 80+ Bronze',
    brand: 'Corsair',
    model: 'CX650',
    category: 'psu',
    description: 'Fuente de poder 650W certificada.',
    image: null,
    estimatedPrice: 290000,
    priceSource: 'Valor demostrativo',
    priceReferenceDate: '2026-11-25',
    priceKind: 'DEMO',
    currency: 'COP',
    active: true,
    specs: { watts: 650 },
  },
  {
    id: 'case-1',
    name: 'Corsair 4000D Airflow',
    brand: 'Corsair',
    model: '4000D',
    category: 'case',
    description: 'Gabinete ATX de alto flujo de aire.',
    image: null,
    estimatedPrice: 390000,
    priceSource: 'Valor demostrativo',
    priceReferenceDate: '2026-11-25',
    priceKind: 'DEMO',
    currency: 'COP',
    active: true,
    specs: { formFactors: ['ATX', 'mATX'], maxGpuLengthMm: 360, maxCoolerHeightMm: 170 },
  },
  {
    id: 'cooler-1',
    name: 'DeepCool AK400',
    brand: 'DeepCool',
    model: 'AK400',
    category: 'cooler',
    description: 'Disipador por aire de 120mm.',
    image: null,
    estimatedPrice: 145000,
    priceSource: 'Valor demostrativo',
    priceReferenceDate: '2026-11-25',
    priceKind: 'DEMO',
    currency: 'COP',
    active: true,
    specs: { heightMm: 155, sockets: ['AM5', 'AM4', 'LGA1700'] },
  },
]

const totalDemoPrice = catalog.reduce((sum, item) => sum + item.estimatedPrice, 0)

function makeSummary(budget, profile, selectedList = catalog) {
  const sum = selectedList.reduce((acc, item) => acc + item.estimatedPrice, 0)
  return {
    presupuesto: budget,
    moneda: 'COP',
    total: sum,
    subtotalConocido: sum,
    presupuestoVerificable: true,
    saldoRestante: budget - sum,
    exceso: Math.max(0, sum - budget),
    porcentajeUtilizado: Number(((sum / budget) * 100).toFixed(2)),
    excesoConocido: Math.max(0, sum - budget),
    porcentajeConocido: Number(((sum / budget) * 100).toFixed(2)),
    estadoEconomico: sum > budget ? 'EXCEDIDO' : 'DENTRO_DEL_PRESUPUESTO',
    componentesSeleccionados: selectedList.length,
    componentesConPrecio: selectedList.length,
    componentesSinPrecio: 0,
    idsSinPrecio: [],
    repartoPorCategoria: selectedList.map((item) => ({
      categoria: item.category,
      nombreCategoria: item.category,
      componenteId: item.id,
      componenteNombre: item.name,
      precio: item.estimatedPrice,
      porcentajeDelPresupuesto: Number(((item.estimatedPrice / budget) * 100).toFixed(2)),
      porcentajeDelTotalConocido: sum > 0 ? Number(((item.estimatedPrice / sum) * 100).toFixed(2)) : 0,
      tipoPrecio: item.priceKind,
      fuentePrecio: item.priceSource,
      fechaReferencia: item.priceReferenceDate,
    })),
    estrategiaPerfil: {
      perfil: profile ?? 'gaming',
      tipo: 'PRIORIDAD_DETERMINISTA',
      categoriasPrioritarias: ['gpu', 'cpu', 'motherboard'],
      descripcion: 'Priorización determinista de PCdex por perfil.',
    },
  }
}

function makeGenerated(budget, profile, fixedIds = []) {
  return {
    perfil: profile ?? 'gaming',
    presupuesto: budget,
    total: totalDemoPrice,
    subtotal_conocido: totalDemoPrice,
    presupuesto_verificable: true,
    moneda: 'COP',
    componente_ids: catalog.map((c) => c.id),
    componente_ids_fijos: fixedIds,
    componentes: catalog,
    compatibilidad: { compatible: true, errores: [], advertencias: [] },
    diagnostico: {
      status: 'COMPATIBLE',
      scope: 'Validación determinista sobre el catálogo.',
      checks: [{ rule: 'Socket CPU / placa', status: 'COMPATIBLE', componentIds: ['cpu-1', 'mb-1'], message: 'AM5 compatible.' }],
    },
    advertencias: [],
    resumen_presupuesto: makeSummary(budget, profile, catalog),
  }
}

function findChromiumExecutable() {
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    process.env.PLAYWRIGHT_EXECUTABLE_PATH,
    process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1243', 'chrome-win64', 'chrome.exe') : undefined,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean)
  return candidates.find((path) => existsSync(path))
}

async function waitForPreview() {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(base)
      if (res.ok) return
    } catch {}
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('vite preview no respondió a tiempo')
}

const preview = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
  { stdio: 'ignore' },
)

let browser
try {
  await waitForPreview()
  const executablePath = findChromiumExecutable()
  browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) })
  const context = await browser.newContext()
  const page = await context.newPage()

  let loggedUser = null
  let pendingGoogleConsent = null
  let legalAccepted = false
  let forceGenerateError = false

  await page.route('https://challenges.cloudflare.com/turnstile/**', (route) => {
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

  await page.route('**/api/**', async (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    const ok = (data, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ success: true, data }) })

    const currentLegal = {
      termsVersion: '1.0.0',
      privacyVersion: '1.0.0',
      updatedAt: '2026-12-09',
      accepted: legalAccepted,
      acceptedTermsVersion: legalAccepted ? '1.0.0' : null,
      acceptedPrivacyVersion: legalAccepted ? '1.0.0' : null,
      acceptedAt: legalAccepted ? '2026-12-09T07:05:00.000Z' : null,
      method: legalAccepted ? 'profile_update' : null,
      persistedInDatabase: false,
      persistenceNote: 'Consentimiento validado en sesión; migración histórica pendiente.',
    }

    if (path === '/api/auth/session') {
      return ok({
        user: loggedUser,
        csrfToken: 'a'.repeat(64),
        emailVerificationRequired: false,
        pendingGoogleConsent,
        legal: currentLegal,
      })
    }
    if (path === '/api/auth/captcha/config') {
      return ok({ enabled: true, required: true, siteKey: '1x00000000000000000000AA' })
    }
    if (path === '/api/auth/register') {
      const body = req.postDataJSON()
      assert.equal(body.acceptTerms, true)
      assert.equal(body.acceptPrivacy, true)
      loggedUser = { id: 'u-reg', username: body.username, email: body.email, roles: ['USER'], mfa: false, hasPassword: true }
      legalAccepted = true
      return ok({ user: loggedUser, csrfToken: 'a'.repeat(64), legal: { ...currentLegal, accepted: true, method: 'register', acceptedTermsVersion: '1.0.0', acceptedPrivacyVersion: '1.0.0', acceptedAt: '2026-12-09T07:05:00.000Z' } }, 201)
    }
    if (path === '/api/auth/google/complete-registration') {
      const body = req.postDataJSON()
      assert.equal(body.acceptTerms, true)
      assert.equal(body.acceptPrivacy, true)
      loggedUser = { id: 'u-google', username: pendingGoogleConsent?.name ?? 'Google', email: pendingGoogleConsent?.email ?? 'g@example.invalid', roles: ['USER'], mfa: false, hasPassword: false }
      pendingGoogleConsent = null
      legalAccepted = true
      return ok({ user: loggedUser, pendingTotp: false, csrfToken: 'a'.repeat(64), legal: { ...currentLegal, accepted: true, method: 'google_oauth', acceptedTermsVersion: '1.0.0', acceptedPrivacyVersion: '1.0.0', acceptedAt: '2026-12-09T07:05:00.000Z' } }, 201)
    }
    if (path === '/api/auth/legal/accept') {
      const body = req.postDataJSON()
      assert.equal(body.acceptTerms, true)
      assert.equal(body.acceptPrivacy, true)
      legalAccepted = true
      return ok({ ...currentLegal, accepted: true, acceptedTermsVersion: '1.0.0', acceptedPrivacyVersion: '1.0.0', acceptedAt: '2026-12-09T07:05:00.000Z', method: 'profile_update' })
    }
    if (path === '/api/components') return ok(catalog)
    if (path === '/api/favorites') return ok([])
    if (path === '/api/builds') return ok([])
    if (path === '/api/chat/status') {
      return ok({ configured: false, provider: null, model: null, requiredEnvVars: ['GEMINI_API_KEY'], maxMessageLength: 2000 })
    }
    if (path === '/api/chat/conversations') return ok([])
    if (path === '/api/chat/messages') {
      return route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, error: { code: 'AI_NOT_CONFIGURED', message: 'El asistente con Google Gemini aún no tiene GEMINI_API_KEY configurada.', requiredEnvVars: ['GEMINI_API_KEY'] } }),
      })
    }
    if (path === '/api/compatibility/check') {
      const body = req.postDataJSON()
      const selected = catalog.filter((c) => body.componentIds.includes(c.id))
      const sum = selected.reduce((acc, item) => acc + item.estimatedPrice, 0)
      return ok({
        compatibility: { status: 'UNVERIFIED', scope: 'Prueba', checks: [{ rule: 'Selección completa', status: 'UNVERIFIED', componentIds: [], message: 'Faltan piezas.' }] },
        total: sum,
        subtotal: sum,
        presupuestoVerificable: true,
        warnings: [],
        resumenPresupuesto: makeSummary(body.budget, body.profile, selected),
      })
    }
    if (path === '/api/v1/builds/generate') {
      if (forceGenerateError) {
        return route.fulfill({ status: 422, contentType: 'application/json', body: JSON.stringify({ success: false, error: { message: 'No existe una combinación compatible dentro del presupuesto.' } }) })
      }
      const body = req.postDataJSON()
      return ok(makeGenerated(body.presupuesto, body.uso, []))
    }
    if (path === '/api/v1/builds/mixed') {
      const body = req.postDataJSON()
      return ok(makeGenerated(body.presupuesto, body.uso, body.componente_ids_fijos ?? []))
    }
    return ok({})
  })

  // 1. Documentos legales públicos y evidencia PNG
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`${base}/#/terms`)
  await page.getByRole('heading', { name: /TÉRMINOS Y CONDICIONES DE USO DE PCDEX/i }).waitFor({ state: 'visible' })
  await page.screenshot({ path: join(evidenceDir, 'LEG_terminos_condiciones.png'), fullPage: false })

  await page.goto(`${base}/#/privacy`)
  await page.getByRole('heading', { name: /POLÍTICA DE PRIVACIDAD/i }).waitFor({ state: 'visible' })
  await page.screenshot({ path: join(evidenceDir, 'LEG_politica_privacidad.png'), fullPage: false })

  // Enlaces del footer desde inicio (visitante)
  await page.goto(`${base}/#/home`)
  await page.locator('footer.site-footer a[href="#/terms"]').waitFor({ state: 'visible' })
  await page.locator('footer.site-footer a[href="#/privacy"]').waitFor({ state: 'visible' })

  // 2. Registro: casillas desmarcadas, preservación de borrador al abrir Términos y volver, único CAPTCHA
  await page.goto(`${base}/#/register`)
  await page.locator('[data-turnstile-action="register"]').waitFor({ state: 'visible' })
  const termsBox = page.getByRole('checkbox', { name: /Términos y Condiciones/i })
  const privacyBox = page.getByRole('checkbox', { name: /Política de Privacidad/i })
  assert.equal(await termsBox.isChecked(), false)
  assert.equal(await privacyBox.isChecked(), false)
  assert.equal(await page.getByRole('button', { name: 'Crear cuenta' }).isDisabled(), true)
  await page.screenshot({ path: join(evidenceDir, 'LEG_aceptacion_registro.png'), fullPage: false })

  await page.getByLabel('Nombre de usuario').fill('AlexisBorrador')
  await page.getByLabel('Correo electrónico').fill('borrador@example.invalid')
  await page.locator('a[href="#/terms"]').first().click()
  await page.waitForFunction(() => window.location.hash.startsWith('#/terms'))
  await page.getByRole('button', { name: 'Volver' }).click()
  await page.waitForFunction(() => window.location.hash.startsWith('#/register'))
  assert.equal(await page.getByLabel('Nombre de usuario').inputValue(), 'AlexisBorrador')
  assert.equal(await page.getByLabel('Correo electrónico').inputValue(), 'borrador@example.invalid')

  // 3. Google OAuth usuario nuevo -> consentimiento previo
  pendingGoogleConsent = { email: 'nuevo.oauth@example.invalid', name: 'Usuario Google Nuevo' }
  await page.goto(`${base}/#/login?google_consent=1`)
  await page.getByRole('heading', { name: /Acepta los términos legales/i }).waitFor({ state: 'visible' })
  assert.equal(await page.locator('[aria-label="Verificación CAPTCHA"]').count(), 0, 'Consentimiento Google no debe agregar CAPTCHA duplicado')
  await page.getByRole('checkbox', { name: /Términos y Condiciones/i }).check()
  await page.getByRole('checkbox', { name: /Política de Privacidad/i }).check()
  await page.getByRole('button', { name: /Confirmar y crear cuenta con Google/i }).click()
  await page.waitForFunction(() => window.location.hash.startsWith('#/home'))

  // 4. Usuario existente sin consentimiento previo -> banner + aceptación desde perfil
  legalAccepted = false
  loggedUser = { id: 'u-existing', username: 'UsuarioExistente', email: 'existente@example.invalid', roles: ['USER'], mfa: false, hasPassword: true }
  await page.goto(`${base}/#/home`)
  await page.reload()
  await page.locator('.legal-banner-existing').waitFor({ state: 'visible' })
  await page.goto(`${base}/#/profile`)
  await page.locator('.profile-legal').waitFor({ state: 'visible' })
  await page.locator('.profile-legal').getByRole('checkbox', { name: /Términos y Condiciones/i }).check()
  await page.locator('.profile-legal').getByRole('checkbox', { name: /Política de Privacidad/i }).check()
  await page.getByRole('button', { name: 'Registrar mi aceptación' }).click()
  await page.getByText(/Consentimiento vigente registrado en esta sesión/i).waitFor({ state: 'visible' })

  // 5. Verificar en 390px: menú hamburguesa, ocultamiento del botón flotante, capturas 390px y auto-scroll en Builder
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${base}/#/catalog`)
  await page.getByRole('heading', { name: /Catálogo/i }).waitFor({ state: 'visible' })
  await page.screenshot({ path: join(evidenceDir, 'FE_responsive_catalogo_390px.png'), fullPage: false })

  // Menú móvil colapsable
  assert.equal(await page.locator('#main-module-nav').isVisible(), false)
  await page.locator('button.mobile-nav-toggle').click()
  assert.equal(await page.locator('#main-module-nav').isVisible(), true)
  await page.locator('button.mobile-nav-toggle').click()

  // Botón flotante oculto en /terms, /privacy, /ai
  for (const hiddenHash of ['#/terms', '#/privacy', '#/ai']) {
    await page.goto(`${base}/${hiddenHash}`)
    assert.equal(await page.locator('.chat-floating-trigger').count(), 0, `El botón flotante no debe aparecer en ${hiddenHash}`)
  }

  // Captura asistente IA 390px (Google Gemini banner + composer visible)
  await page.goto(`${base}/#/ai`)
  await page.getByText(/Google Gemini/i).first().waitFor({ state: 'visible' })
  await page.screenshot({ path: join(evidenceDir, 'FE_responsive_asistente_390px.png'), fullPage: false })

  // Constructor a 390px: captura inicial + prueba programática de auto-scroll (Auto x2, Mixto, Error, Manual)
  await page.goto(`${base}/#/builder`)
  await page.getByRole('heading', { name: /Diseña tu próxima máquina/i }).waitFor({ state: 'visible' })
  assert.equal(await page.locator('.chat-floating-trigger').count(), 1)
  await page.screenshot({ path: join(evidenceDir, 'FE_responsive_constructor_390px.png'), fullPage: false })

  // Auto generación #1: desplazarse abajo, pulsar Generar y comprobar scrollY sube a resultado
  await page.getByRole('button', { name: 'Automático', exact: true }).click()
  const genBtn = page.getByRole('button', { name: 'Generar propuesta' })
  await genBtn.scrollIntoViewIfNeeded()
  const beforeAutoY = await page.evaluate(() => window.scrollY)
  assert.ok(beforeAutoY > 150, `Se esperaba scroll hacia abajo antes de generar automático (y=${beforeAutoY})`)
  await genBtn.click()
  await page.locator('.builder-proposal').waitFor({ state: 'visible' })
  await page.waitForTimeout(80)
  const afterAutoY = await page.evaluate(() => window.scrollY)
  const autoRectTop = await page.locator('.builder-proposal').evaluate((el) => el.getBoundingClientRect().top)
  assert.ok(afterAutoY < beforeAutoY, `Auto-scroll no subió tras generación automática (before=${beforeAutoY}, after=${afterAutoY})`)
  assert.ok(autoRectTop >= 0 && autoRectTop <= 140, `Resultado automático no quedó visible debajo del navbar (top=${autoRectTop})`)
  await page.screenshot({ path: join(evidenceDir, 'FE_generacion_automatica_resultado.png'), fullPage: false })

  // Auto generación #2 consecutiva
  await genBtn.scrollIntoViewIfNeeded()
  const beforeAuto2Y = await page.evaluate(() => window.scrollY)
  await genBtn.click()
  await page.getByRole('button', { name: 'Reemplazar', exact: true }).click()
  await page.locator('.builder-proposal').waitFor({ state: 'visible' })
  await page.waitForTimeout(80)
  const afterAuto2Y = await page.evaluate(() => window.scrollY)
  assert.ok(afterAuto2Y < beforeAuto2Y, 'Auto-scroll debe funcionar también en generaciones consecutivas')

  // Error en generación: no debe perder la propuesta anterior ni hacer scroll hacia arriba
  forceGenerateError = true
  await genBtn.scrollIntoViewIfNeeded()
  const beforeErrY = await page.evaluate(() => window.scrollY)
  await genBtn.click()
  await page.getByRole('button', { name: 'Reemplazar', exact: true }).click()
  await page.getByText(/No existe una combinación compatible/i).waitFor({ state: 'visible' })
  await page.waitForTimeout(80)
  const afterErrY = await page.evaluate(() => window.scrollY)
  assert.ok(Math.abs(afterErrY - beforeErrY) < 120, 'Cuando falla la generación no debe desplazar hacia arriba')
  forceGenerateError = false

  // Modo mixto: fija una pieza, baja al botón y valida auto-scroll
  await page.getByRole('button', { name: 'Mixto', exact: true }).click()
  await page.getByRole('button', { name: 'Reemplazar', exact: true }).click()
  await page.locator('#fixed-Procesadores').selectOption('cpu-1')
  const mixedBtn = page.getByRole('button', { name: 'Completar piezas restantes' })
  await mixedBtn.scrollIntoViewIfNeeded()
  const beforeMixedY = await page.evaluate(() => window.scrollY)
  assert.ok(beforeMixedY > 200, `Se esperaba scroll hacia abajo antes de mixto (y=${beforeMixedY})`)
  await mixedBtn.click()
  await page.getByText('Pieza fijada · conservada').waitFor({ state: 'visible' })
  await page.waitForTimeout(80)
  const afterMixedY = await page.evaluate(() => window.scrollY)
  const mixedRectTop = await page.locator('.builder-proposal').evaluate((el) => el.getBoundingClientRect().top)
  assert.ok(afterMixedY < beforeMixedY, `Auto-scroll no subió en modo mixto (before=${beforeMixedY}, after=${afterMixedY})`)
  assert.ok(mixedRectTop >= 0 && mixedRectTop <= 140, `Resultado mixto no quedó visible debajo del navbar (top=${mixedRectTop})`)
  await page.screenshot({ path: join(evidenceDir, 'FE_generacion_mixta_resultado.png'), fullPage: false })

  // Modo manual: seleccionar pieza no debe saltar arriba
  await page.getByRole('button', { name: 'Manual', exact: true }).click()
  await page.getByRole('button', { name: 'Reemplazar', exact: true }).click()
  await page.locator('#slot-Almacenamiento').scrollIntoViewIfNeeded()
  const beforeManualY = await page.evaluate(() => window.scrollY)
  await page.locator('#slot-Almacenamiento').selectOption('ssd-1')
  await page.waitForTimeout(100)
  const afterManualY = await page.evaluate(() => window.scrollY)
  assert.ok(Math.abs(afterManualY - beforeManualY) < 60, `Modo manual no debe disparar auto-scroll (before=${beforeManualY}, after=${afterManualY})`)

  // Salir limpiamente del constructor confirmando el diálogo de cambios sin guardar
  await page.locator('button.mobile-nav-toggle').click()
  await page.getByRole('link', { name: 'Inicio', exact: true }).click()
  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await page.waitForFunction(() => window.location.hash.startsWith('#/home'))

  // 6. Barrido de las 12 resoluciones obligatorias sin desbordamiento horizontal
  const publicRoutes = ['#/catalog', '#/builder', '#/ai', '#/terms', '#/privacy']
  for (const vp of viewports) {
    await page.setViewportSize(vp)
    for (const hash of publicRoutes) {
      await page.goto(`${base}/${hash}`)
      await page.waitForTimeout(60)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
      assert.equal(overflow, false, `Desbordamiento horizontal detectado en ${hash} a ${vp.width}x${vp.height}`)
    }
  }

  // Logout limpio y barrido responsive en #/register
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(`${base}/#/home`)
  await page.getByRole('button', { name: /Cerrar sesión/i }).click()
  loggedUser = null
  await page.waitForFunction(() => window.location.hash.startsWith('#/home'))
  for (const vp of viewports) {
    await page.setViewportSize(vp)
    await page.goto(`${base}/#/register`)
    await page.waitForTimeout(50)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
    assert.equal(overflow, false, `Desbordamiento horizontal en #/register a ${vp.width}x${vp.height}`)
  }

  console.log('verify-improvements.e2e.mjs: 12 resoluciones, auto-scroll (auto/mixto/manual/error), menú móvil, ocultamiento flotante, legal, Google consent y 8 PNGs verificados.')
} finally {
  if (browser) await browser.close()
  preview.kill()
}
