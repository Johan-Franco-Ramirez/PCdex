// PCdex: Auditoría integral E2E en Chromium (13+ resoluciones, zoom, orientación, breakpoint 760px, PROD-01, 8 barras presupuesto, recorrido 10 pasos del historial IA y capturas PNG).
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from '@playwright/test'

const port = 4173
const base = `http://127.0.0.1:${port}`
const evidenceDir = resolve('..', 'docs', 'seguimiento', 'evidencias')
mkdirSync(evidenceDir, { recursive: true })

const viewports13 = [
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 414, height: 896 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1366, height: 768 },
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
    specs: { socket: 'AM5', cores: 6, threads: 12, frequencyGHz: 3.8, tdp: 65, generation: 'Ryzen 7000', integratedGraphics: 'Radeon Graphics' },
    links_tiendas: {
      locales: [{ store: 'Tauret', url: 'https://tauretcomputadores.com/product/cpu-1' }],
      amazon: 'https://www.amazon.com/s?k=AMD+Ryzen+5+7600',
      mercadolibre: 'https://listado.mercadolibre.com.co/AMD+Ryzen+5+7600',
    },
    proveedores_referencia: [
      {
        proveedor: 'Tauret',
        tipoEnlace: 'PRODUCTO_DIRECTO',
        url: 'https://tauretcomputadores.com/product/cpu-1',
        disponibilidad: 'DESCONOCIDA',
        precioObservado: null,
        moneda: 'COP',
        nota: 'Enlace directo al modelo en tienda; verifica precio y existencias en el sitio.',
        estadoVerificacion: 'PENDIENTE_VERIFICACION',
        tipoPrecioCatalogo: 'ESTIMATED',
        fuentePrecioCatalogo: 'Tauret',
        fechaReferenciaCatalogo: '2026-12-08',
        condicionesComerciales: 'Impuestos, envío y existencias se verifican directamente en el proveedor.',
      },
      {
        proveedor: 'Amazon',
        tipoEnlace: 'BUSQUEDA',
        url: 'https://www.amazon.com/s?k=AMD+Ryzen+5+7600',
        disponibilidad: 'DESCONOCIDA',
        precioObservado: null,
        moneda: 'COP',
        nota: 'Enlace de búsqueda por nombre; confirma modelo exacto, SKU, precio y disponibilidad.',
        estadoVerificacion: 'PENDIENTE_VERIFICACION',
        tipoPrecioCatalogo: 'ESTIMATED',
        fuentePrecioCatalogo: 'Tauret',
        fechaReferenciaCatalogo: '2026-12-08',
        condicionesComerciales: 'Impuestos, envío y existencias se verifican directamente en el proveedor.',
      },
    ],
    referencia_fabricante: {
      sku: '100-100001015BOX',
      fuenteOficial: 'https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-5-7600.html',
      datos: { tdpPredeterminadoW: 65, socket: 'AM5' },
      observaciones: 'Referencia documental.',
      fechaRevision: '2026-11-25',
      alcance: 'Referencia documental.',
    },
  },
  { id: 'gpu-1', name: 'NVIDIA GeForce RTX 4060', brand: 'NVIDIA', model: 'RTX 4060', category: 'gpu', description: 'GPU 8GB GDDR6.', image: null, estimatedPrice: 1390000, priceSource: 'Valor demostrativo', priceReferenceDate: '2026-11-25', priceKind: 'DEMO', currency: 'COP', active: true, specs: { vramGB: 8, watts: 115 } },
  { id: 'motherboard-1', name: 'MSI PRO B650-P WIFI', brand: 'MSI', model: 'PRO B650-P WIFI', category: 'motherboard', description: 'Placa AM5 DDR5.', image: null, estimatedPrice: 540000, priceSource: 'Valor demostrativo', priceReferenceDate: '2026-11-25', priceKind: 'DEMO', currency: 'COP', active: true, specs: { socket: 'AM5', memoryType: 'DDR5' } },
  { id: 'ram-1', name: 'Corsair Vengeance 16GB DDR5', brand: 'Corsair', model: 'CMK16GX5M1B5200C40', category: 'ram', description: 'RAM 16GB DDR5.', image: null, estimatedPrice: 260000, priceSource: 'Valor demostrativo', priceReferenceDate: '2026-11-25', priceKind: 'DEMO', currency: 'COP', active: true, specs: { memoryType: 'DDR5' } },
  { id: 'storage-1', name: 'Kingston NV2 1TB NVMe', brand: 'Kingston', model: 'SNV2S/1000G', category: 'storage', description: 'SSD 1TB.', image: null, estimatedPrice: 280000, priceSource: 'Valor demostrativo', priceReferenceDate: '2026-11-25', priceKind: 'DEMO', currency: 'COP', active: true, specs: { interface: 'M.2 NVMe' } },
  { id: 'psu-1', name: 'Corsair CX650 650W', brand: 'Corsair', model: 'CX650', category: 'psu', description: 'Fuente 650W.', image: null, estimatedPrice: 290000, priceSource: 'Valor demostrativo', priceReferenceDate: '2026-11-25', priceKind: 'DEMO', currency: 'COP', active: true, specs: { watts: 650 } },
  { id: 'case-1', name: 'Corsair 4000D Airflow', brand: 'Corsair', model: '4000D', category: 'case', description: 'Gabinete ATX.', image: null, estimatedPrice: 390000, priceSource: 'Valor demostrativo', priceReferenceDate: '2026-11-25', priceKind: 'DEMO', currency: 'COP', active: true, specs: { formFactor: 'ATX' } },
  { id: 'cooler-1', name: 'DeepCool AK400', brand: 'DeepCool', model: 'AK400', category: 'cooler', description: 'Disipador 120mm.', image: null, estimatedPrice: 145000, priceSource: 'Valor demostrativo', priceReferenceDate: '2026-11-25', priceKind: 'DEMO', currency: 'COP', active: true, specs: { sockets: ['AM5'] } },
  { id: 'cooler-noprice', name: 'Noctua NH-D15 Sin Cotizar', brand: 'Noctua', model: 'NH-D15', category: 'cooler', description: 'Disipador doble torre sin precio.', image: null, estimatedPrice: null, priceSource: null, priceReferenceDate: null, priceKind: 'DEMO', currency: 'COP', active: true, specs: { sockets: ['AM5'] } },
]

const baseEight = catalog.slice(0, 8)
const categoryNames = {
  cpu: 'Procesadores', gpu: 'Tarjetas gráficas', motherboard: 'Motherboards', ram: 'Memoria RAM',
  storage: 'Almacenamiento', psu: 'Fuentes de poder', case: 'Gabinetes', cooler: 'Refrigeración',
}

function summarizeMock(itemsList, budget, profile = 'gaming') {
  const known = itemsList.filter(i => i.estimatedPrice !== null)
  const missing = itemsList.filter(i => i.estimatedPrice === null)
  const subtotal = known.reduce((s, i) => s + i.estimatedPrice, 0)
  const verifiable = missing.length === 0
  const total = verifiable ? subtotal : null
  const pct = budget > 0 ? Number(((subtotal / budget) * 100).toFixed(2)) : 0
  const priorities = profile === 'gaming' ? ['gpu', 'cpu'] : ['storage', 'ram']
  return {
    presupuesto: budget,
    moneda: 'COP',
    total,
    subtotalConocido: subtotal,
    presupuestoVerificable: verifiable,
    saldoRestante: verifiable ? budget - subtotal : null,
    exceso: verifiable ? Math.max(0, subtotal - budget) : null,
    porcentajeUtilizado: verifiable ? pct : null,
    excesoConocido: Math.max(0, subtotal - budget),
    porcentajeConocido: pct,
    estadoEconomico: !verifiable ? 'NO_VERIFICABLE' : subtotal > budget ? 'EXCEDIDO' : 'DENTRO_DEL_PRESUPUESTO',
    componentesSeleccionados: itemsList.length,
    componentesConPrecio: known.length,
    componentesSinPrecio: missing.length,
    idsSinPrecio: missing.map(i => i.id),
    repartoPorCategoria: itemsList.map(i => ({
      categoria: i.category,
      nombreCategoria: categoryNames[i.category],
      componenteId: i.id,
      componenteNombre: i.name,
      precio: i.estimatedPrice,
      porcentajeDelPresupuesto: i.estimatedPrice !== null ? Number(((i.estimatedPrice / budget) * 100).toFixed(2)) : null,
      porcentajeDelTotalConocido: i.estimatedPrice !== null && subtotal > 0 ? Number(((i.estimatedPrice / subtotal) * 100).toFixed(2)) : null,
      tipoPrecio: i.priceKind,
      fuentePrecio: i.priceSource,
      fechaReferencia: i.priceReferenceDate,
    })),
    barrasCategorias: Object.entries(categoryNames).map(([cat, label]) => {
      const item = itemsList.find(x => x.category === cat)
      const pIdx = priorities.indexOf(cat)
      if (!item) {
        return {
          categoria: cat, nombreCategoria: label, seleccionado: false, opcional: cat === 'gpu',
          esPrioritaria: pIdx !== -1, prioridadOrden: pIdx !== -1 ? pIdx + 1 : null,
          componenteId: null, componenteNombre: null, cantidad: 0, precio: null,
          porcentajeDelPresupuesto: 0, estadoPrecio: 'SIN_SELECCION', tipoPrecio: null,
          fuentePrecio: null, fechaReferencia: null, notaEstado: 'Sin componente seleccionado',
        }
      }
      return {
        categoria: cat, nombreCategoria: label, seleccionado: true, opcional: false,
        esPrioritaria: pIdx !== -1, prioridadOrden: pIdx !== -1 ? pIdx + 1 : null,
        componenteId: item.id, componenteNombre: item.name, cantidad: 1, precio: item.estimatedPrice,
        porcentajeDelPresupuesto: item.estimatedPrice !== null ? Number(((item.estimatedPrice / budget) * 100).toFixed(2)) : null,
        estadoPrecio: item.estimatedPrice === null ? 'DESCONOCIDO' : 'CONOCIDO',
        tipoPrecio: item.priceKind, fuentePrecio: item.priceSource, fechaReferencia: item.priceReferenceDate,
        notaEstado: item.estimatedPrice === null ? 'Precio desconocido (no se asume como cero)' : 'Precio verificado',
      }
    }),
    estrategiaPerfil: {
      perfil: profile,
      tipo: 'PRIORIDAD_DETERMINISTA',
      categoriasPrioritarias: priorities,
      descripcion: 'Priorización determinista de PCdex por perfil.',
    },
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
  return candidates.find(path => existsSync(path))
}

async function waitForPreview() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(base)
      if (r.ok) return
    } catch {}
    await new Promise(r => setTimeout(r, 250))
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

  let loggedUser = { id: 'u1', username: 'UsuarioAuditoria', email: 'audit@example.invalid', roles: ['USER', 'ADMIN'], mfa: true, hasPassword: true }
  const conversationGets = []
  let chatMessagesPosted = 0
  let convSeq = 2

  const conversationDetails = {
    c1: {
      id: 'c1',
      title: 'PC Gaming 4M COP',
      createdAt: '2026-12-09T06:00:00.000Z',
      updatedAt: '2026-12-09T06:05:00.000Z',
      messages: [
        { id: 'm1', role: 'user', content: 'Arma un PC gaming con 4 millones', provider: null, model: null, createdAt: '2026-12-09T06:00:00.000Z' },
        { id: 'm2', role: 'assistant', content: 'Sugiero **AMD Ryzen 5 7600** + **RTX 4060** según compatibilidad determinista.', provider: 'gemini', model: 'gemini-2.5-flash', createdAt: '2026-12-09T06:01:00.000Z' },
      ],
    },
    c2: {
      id: 'c2',
      title: 'Oficina 2.5M COP',
      createdAt: '2026-12-09T05:00:00.000Z',
      updatedAt: '2026-12-09T05:10:00.000Z',
      messages: [
        { id: 'm3', role: 'user', content: 'PC de oficina de 2.5 millones', provider: null, model: null, createdAt: '2026-12-09T05:00:00.000Z' },
        { id: 'm4', role: 'assistant', content: 'Usa gráficos integrados Radeon en Ryzen 5 7600 para optimizar el presupuesto.', provider: 'gemini', model: 'gemini-2.5-flash', createdAt: '2026-12-09T05:02:00.000Z' },
      ],
    },
  }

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
    const path = new URL(req.url()).pathname
    const method = req.method()
    const ok = (data, status = 200) =>
      route.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ success: true, data }) })

    if (path === '/api/auth/session') {
      return ok({
        user: loggedUser,
        csrfToken: 'a'.repeat(64),
        emailVerificationRequired: false,
        legal: {
          termsVersion: '1.0.0', privacyVersion: '1.0.0', updatedAt: '2026-12-09',
          accepted: true, acceptedTermsVersion: '1.0.0', acceptedPrivacyVersion: '1.0.0',
          acceptedAt: '2026-12-09T07:05:00.000Z', method: 'register',
          persistedInDatabase: false, persistenceNote: 'Sesión auditada.',
        },
      })
    }
    if (path === '/api/auth/captcha/config') return ok({ enabled: true, required: true, siteKey: '1x00000000000000000000AA' })
    if (path === '/api/components') return ok(catalog)
    if (path === '/api/favorites' || path === '/api/builds') return ok([])
    if (path === '/api/chat/status') return ok({ configured: true, provider: 'gemini', model: 'gemini-2.5-flash', requiredEnvVars: [], maxMessageLength: 2000 })
    if (path === '/api/chat/conversations' && method === 'GET') {
      return ok(Object.values(conversationDetails).map(c => ({
        id: c.id, title: c.title, createdAt: c.createdAt, updatedAt: c.updatedAt,
        messageCount: c.messages.length, lastMessagePreview: c.messages.at(-1)?.content ?? null,
      })))
    }
    if (path === '/api/chat/conversations' && method === 'POST') {
      const id = `c${++convSeq}`
      conversationDetails[id] = { id, title: 'Nueva conversación', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), messages: [] }
      return ok({ id, title: 'Nueva conversación', createdAt: conversationDetails[id].createdAt, updatedAt: conversationDetails[id].updatedAt, messageCount: 0, lastMessagePreview: null }, 201)
    }
    if (path.startsWith('/api/chat/conversations/') && method === 'GET') {
      const id = path.split('/').pop()
      conversationGets.push(id)
      const detail = conversationDetails[id]
      if (!detail) return route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ success: false, error: { message: 'No encontrada' } }) })
      return ok(detail)
    }
    if (path === '/api/chat/messages') {
      chatMessagesPosted++
      return ok({ conversation: conversationDetails.c1 })
    }
    if (path === '/api/compatibility/check') {
      const body = req.postDataJSON()
      const selected = catalog.filter(c => body.componentIds.includes(c.id))
      const summary = summarizeMock(selected, body.budget, body.profile ?? 'gaming')
      return ok({
        compatibility: { status: 'UNVERIFIED', scope: 'Prueba auditoría.', checks: [{ rule: 'Selección', status: 'UNVERIFIED', componentIds: [], message: 'Faltan piezas.' }] },
        total: summary.total, subtotal: summary.subtotalConocido, presupuestoVerificable: summary.presupuestoVerificable, warnings: [], resumenPresupuesto: summary,
      })
    }
    if (path === '/api/v1/builds/generate') {
      const body = req.postDataJSON()
      const summary = summarizeMock(baseEight, body.presupuesto, body.uso ?? 'gaming')
      return ok({
        perfil: body.uso ?? 'gaming', presupuesto: body.presupuesto, total: summary.total,
        subtotal_conocido: summary.subtotalConocido, presupuesto_verificable: summary.presupuestoVerificable, moneda: 'COP',
        componente_ids: baseEight.map(c => c.id), componente_ids_fijos: [], componentes: baseEight,
        compatibilidad: { compatible: true, errores: [], advertencias: [] },
        diagnostico: { status: 'COMPATIBLE', scope: 'Validación determinista.', checks: [{ rule: 'Socket AM5', status: 'COMPATIBLE', componentIds: ['cpu-1', 'motherboard-1'], message: 'Compatible.' }] },
        advertencias: [], resumen_presupuesto: summary,
      })
    }
    return ok({})
  })

  // 1. Breakpoint exacto del menú hamburguesa (761px oculto vs 760px visible) y captura 1440px / 390px + cambio de resolución dinámico
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${base}/#/home`)
  await page.getByRole('heading', { name: /Explora hardware/i }).waitFor({ state: 'visible' }).catch(() => {})
  assert.equal(await page.locator('.mobile-nav-toggle').isVisible(), false, 'Hamburguesa debe estar oculta en 1440px')
  assert.equal(await page.locator('#main-module-nav').isVisible(), true, 'Navbar completo visible en 1440px')
  await page.screenshot({ path: join(evidenceDir, 'NAV_escritorio_1440_sin_hamburguesa.png'), fullPage: false })

  await page.setViewportSize({ width: 761, height: 800 })
  await page.waitForTimeout(50)
  assert.equal(await page.locator('.mobile-nav-toggle').isVisible(), false, 'Hamburguesa debe estar oculta justo encima del breakpoint (761px)')

  await page.setViewportSize({ width: 760, height: 800 })
  await page.waitForTimeout(50)
  assert.equal(await page.locator('.mobile-nav-toggle').isVisible(), true, 'Hamburguesa visible exactamente en breakpoint 760px')

  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(50)
  assert.equal(await page.locator('#main-module-nav').isVisible(), false)
  await page.screenshot({ path: join(evidenceDir, 'NAV_movil_390_menu_cerrado.png'), fullPage: false })

  await page.locator('button.mobile-nav-toggle').click()
  assert.equal(await page.locator('#main-module-nav').isVisible(), true)
  await page.screenshot({ path: join(evidenceDir, 'NAV_movil_390_menu_abierto.png'), fullPage: false })

  // Al ampliar ventana a 1440px con menú abierto, se restablece menú móvil (y si volvemos a 390px, permanece cerrado)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.waitForTimeout(80)
  assert.equal(await page.locator('.mobile-nav-toggle').isVisible(), false)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(80)
  assert.equal(await page.locator('#main-module-nav').isVisible(), false, 'Al volver a móvil el menú debe quedar restablecido cerrado')

  // Escape cierra menú móvil
  await page.locator('button.mobile-nav-toggle').click()
  assert.equal(await page.locator('#main-module-nav').isVisible(), true)
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('#main-module-nav').isVisible(), false)

  // 2. Proveedores PROD-01 en 1440px y 390px + no superposición del botón flotante
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${base}/#/component?id=cpu-1`)
  await page.getByText('Pendiente de verificación en tienda').first().waitFor({ state: 'visible' })
  await page.getByText('Fuente: Tauret · Referencia: 2026-12-08').first().waitFor({ state: 'visible' })
  await page.locator('section[aria-label="Enlaces a tiendas"]').scrollIntoViewIfNeeded()
  await page.screenshot({ path: join(evidenceDir, 'PRO_proveedor_fuente_fecha.png'), fullPage: false })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.waitForTimeout(80)
  const storeLinkBox = await page.getByRole('link', { name: /Ver en Amazon/i }).boundingBox()
  const floatBtnBox = await page.locator('.chat-floating-trigger').boundingBox()
  assert.ok(storeLinkBox && floatBtnBox)
  const overlapsStore = !(storeLinkBox.x + storeLinkBox.width <= floatBtnBox.x || floatBtnBox.x + floatBtnBox.width <= storeLinkBox.x || storeLinkBox.y + storeLinkBox.height <= floatBtnBox.y || floatBtnBox.y + floatBtnBox.height <= storeLinkBox.y)
  assert.equal(overlapsStore, false, 'El botón flotante tapa enlaces de tiendas en 390px')
  await page.screenshot({ path: join(evidenceDir, 'PRO_consulta_movil_390.png'), fullPage: false })
  await page.screenshot({ path: join(evidenceDir, 'IA_boton_flotante_sin_superposicion.png'), fullPage: false })

  // 3. Barras de presupuesto (1440px, 390px, exceso > 100%, precio desconocido y auto-scroll)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${base}/#/builder`)
  await page.getByRole('button', { name: 'Automático', exact: true }).click()
  await page.getByRole('button', { name: 'Generar propuesta' }).click()
  await page.locator('.budget-category-bars').waitFor({ state: 'visible' })
  assert.equal(await page.locator('.budget-cat-item').count(), 8, 'Deben mostrarse las 8 barras individuales por categoría')
  await page.locator('.budget-summary').scrollIntoViewIfNeeded()
  await page.screenshot({ path: join(evidenceDir, 'PRE_barras_presupuesto_1440.png'), fullPage: false })

  // Presupuesto excedido (> 100%)
  await page.getByLabel('Presupuesto máximo (COP)').fill('2500000')
  await page.getByRole('button', { name: 'Reemplazar', exact: true }).click()
  await page.getByRole('button', { name: 'Generar propuesta' }).click()
  await page.getByText('Supera el presupuesto', { exact: true }).waitFor({ state: 'visible' })
  await page.getByText(/162\.40 %/).first().waitFor({ state: 'visible' })
  await page.locator('.budget-summary').scrollIntoViewIfNeeded()
  await page.screenshot({ path: join(evidenceDir, 'PRE_presupuesto_excedido.png'), fullPage: false })

  // Móvil 390px: auto-scroll y barras de presupuesto
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByLabel('Presupuesto máximo (COP)').fill('10000000')
  await page.getByRole('button', { name: 'Reemplazar', exact: true }).click()
  const genBtn = page.getByRole('button', { name: 'Generar propuesta' })
  await genBtn.scrollIntoViewIfNeeded()
  const beforeAutoY = await page.evaluate(() => window.scrollY)
  await genBtn.click()
  await page.locator('.builder-proposal').waitFor({ state: 'visible' })
  await page.waitForTimeout(80)
  const afterAutoY = await page.evaluate(() => window.scrollY)
  assert.ok(afterAutoY < beforeAutoY, 'Debe desplazarse arriba tras generar')
  await page.screenshot({ path: join(evidenceDir, 'CON_generacion_automatica_resultado.png'), fullPage: false })
  await page.locator('.budget-categories-section').scrollIntoViewIfNeeded()
  await page.screenshot({ path: join(evidenceDir, 'PRE_barras_presupuesto_390.png'), fullPage: false })

  // Precio desconocido en modo manual
  await page.getByRole('button', { name: 'Manual', exact: true }).click()
  await page.getByRole('button', { name: 'Reemplazar', exact: true }).click()
  await page.locator('#slot-Procesadores').selectOption('cpu-1')
  await page.locator('#slot-Refrigeración').selectOption('cooler-noprice')
  await page.getByText(/nunca equivale a cero/i).waitFor({ state: 'visible' })
  await page.locator('.budget-summary').scrollIntoViewIfNeeded()
  await page.screenshot({ path: join(evidenceDir, 'PRE_precio_desconocido.png'), fullPage: false })

  // Salir del constructor confirmando diálogo
  await page.locator('button.mobile-nav-toggle').click()
  await page.getByRole('link', { name: 'Inicio', exact: true }).click()
  await page.getByRole('button', { name: 'Salir', exact: true }).click()
  await page.waitForFunction(() => window.location.hash.startsWith('#/home'))

  // 4. Recorrido exacto de 10 pasos del historial IA desde el botón flotante en 1440px, 768px y 390px
  for (const vp of [{ width: 1440, height: 900 }, { width: 768, height: 1024 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(vp)
    conversationGets.length = 0
    chatMessagesPosted = 0
    // Paso 1-3: abrir asistente desde el botón flotante
    await page.locator('.chat-floating-trigger').click()
    await page.locator('.chat-floating-panel').waitFor({ state: 'visible' })
    // Paso 4: abrir Historial
    await page.locator('.chat-floating-panel').getByRole('button', { name: /Historial/i }).click()
    await page.locator('.chat-floating-history-panel').waitFor({ state: 'visible' })
    assert.equal(await page.locator('.chat-floating-history-panel').isVisible(), true)
    if (vp.width === 1440) {
      await page.screenshot({ path: join(evidenceDir, 'IA_historial_despues_1440.png'), fullPage: false })
    }
    if (vp.width === 390) {
      await page.screenshot({ path: join(evidenceDir, 'IA_historial_despues_390.png'), fullPage: false })
    }
    // Paso 5: seleccionar conversación c1 -> exactamente 1 fetch GET, 0 POST mensajes IA
    await page.locator('.chat-floating-history-panel .chat-history-select', { hasText: 'PC Gaming 4M COP' }).click()
    await page.locator('.chat-floating-panel .chat-messages').getByText(/Ryzen 5 7600.*RTX 4060/i).waitFor({ state: 'visible' })
    assert.equal(conversationGets.filter(x => x === 'c1').length, 1, `Solo 1 solicitud GET para c1 en ${vp.width}px`)
    assert.equal(chatMessagesPosted, 0, 'Abrir conversación no debe disparar respuestas IA')
    if (vp.width === 390) {
      await page.screenshot({ path: join(evidenceDir, 'IA_conversacion_activa_390.png'), fullPage: false })
    }
    // Paso 6-7: volver al historial y abrir c2
    if (vp.width < 1024) {
      await page.locator('.chat-floating-panel').getByRole('button', { name: /Historial/i }).click()
      await page.locator('.chat-floating-history-panel').waitFor({ state: 'visible' })
    }
    await page.locator('.chat-floating-history-panel .chat-history-select', { hasText: 'Oficina 2.5M COP' }).click()
    await page.locator('.chat-floating-panel .chat-messages').getByText(/gráficos integrados Radeon/i).waitFor({ state: 'visible' })
    // Paso 8: crear conversación nueva
    await page.locator('.chat-floating-panel').getByRole('button', { name: /Nuevo chat/i }).click()
    await page.locator('.chat-floating-panel .chat-messages').getByText(/¿Qué PC quieres diseñar o validar hoy\?/i).waitFor({ state: 'visible' })
    // Paso 9-10: cerrar asistente y volver a abrirlo
    await page.getByRole('button', { name: 'Minimizar chatbot' }).click()
    await page.locator('.chat-floating-trigger').waitFor({ state: 'visible' })
    await page.locator('.chat-floating-trigger').click()
    await page.locator('.chat-floating-panel').waitFor({ state: 'visible' })
    await page.getByRole('button', { name: 'Minimizar chatbot' }).click()
    await page.locator('.chat-floating-trigger').waitFor({ state: 'visible' })
  }

  // 5. Capturas legales móvil 390px y barrido de las 13 resoluciones + orientación horizontal (844x390) + zoom (125%, 150%, 200%)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${base}/#/terms`)
  await page.getByRole('heading', { name: /TÉRMINOS Y CONDICIONES DE USO DE PCDEX/i }).waitFor({ state: 'visible' })
  await page.screenshot({ path: join(evidenceDir, 'LEG_terminos_movil.png'), fullPage: false })

  await page.goto(`${base}/#/privacy`)
  await page.getByRole('heading', { name: /POLÍTICA DE PRIVACIDAD/i }).waitFor({ state: 'visible' })
  await page.screenshot({ path: join(evidenceDir, 'LEG_privacidad_movil.png'), fullPage: false })

  const routes12 = ['#/home', '#/catalog', '#/component?id=cpu-1', '#/comparison', '#/builder', '#/ai', '#/profile', '#/admin', '#/terms', '#/privacy']
  for (const vp of [...viewports13, { width: 844, height: 390 }]) {
    await page.setViewportSize(vp)
    for (const hash of routes12) {
      await page.goto(`${base}/${hash}`)
      await page.waitForTimeout(45)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
      assert.equal(overflow, false, `Desbordamiento horizontal detectado en ${hash} a ${vp.width}x${vp.height}`)
    }
  }

  // Comprobar zoom CSS 125%, 150%, 200% sobre pantallas clave sin desbordar horizontalmente
  await page.setViewportSize({ width: 1280, height: 800 })
  for (const zoomPct of ['1.25', '1.5', '2']) {
    for (const hash of ['#/catalog', '#/builder', '#/terms']) {
      await page.goto(`${base}/${hash}`)
      await page.evaluate(z => { document.documentElement.style.zoom = z }, zoomPct)
      await page.waitForTimeout(40)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2)
      assert.equal(overflow, false, `Desbordamiento con zoom ${Number(zoomPct) * 100}% en ${hash}`)
      await page.evaluate(() => { document.documentElement.style.zoom = '1' })
    }
  }

  // Login / Register (visitante) en móvil 390px y 13 resoluciones
  loggedUser = null
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${base}/#/home`)
  await page.reload()
  await page.goto(`${base}/#/register`)
  await page.locator('[data-turnstile-action="register"]').waitFor({ state: 'visible' })
  await page.screenshot({ path: join(evidenceDir, 'LEG_registro_aceptacion.png'), fullPage: false })

  for (const vp of viewports13) {
    await page.setViewportSize(vp)
    for (const authHash of ['#/login', '#/register']) {
      await page.goto(`${base}/${authHash}`)
      await page.waitForTimeout(35)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
      assert.equal(overflow, false, `Desbordamiento horizontal en ${authHash} a ${vp.width}x${vp.height}`)
    }
  }

  console.log('audit-full-ux.e2e.mjs: 13 resoluciones, zoom 125/150/200%, breakpoint 760/761px, PROD-01, 8 barras, 10 pasos historial IA (1440/768/390) y 17 capturas PNG verificados.')
} finally {
  if (browser) await browser.close()
  preview.kill()
}
