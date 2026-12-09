import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' })
const previousWindow = globalThis.window
try {
  globalThis.window = { location: { hash: '#/login' } }
  const { default: AuthForm } = await server.ssrLoadModule('/src/pages/Login/AuthForm.tsx')
  const { default: BudgetSummaryPanel } = await server.ssrLoadModule('/src/pages/Builder/BudgetSummaryPanel.tsx')

  const loginHtml = renderToStaticMarkup(createElement(AuthForm, { mode: 'login', onSuccess: () => {}, navigate: () => {} }))
  assert.match(loginHtml, /Iniciar sesión/)
  assert.match(loginHtml, /Continuar con Google/)
  assert.equal((loginHtml.match(/Verificación CAPTCHA/g) ?? []).length, 0)

  const withinHtml = renderToStaticMarkup(createElement(BudgetSummaryPanel, {
    summary: {
      presupuesto: 4_000_000,
      moneda: 'COP',
      total: 3_710_000,
      subtotalConocido: 3_710_000,
      presupuestoVerificable: true,
      saldoRestante: 290_000,
      exceso: 0,
      porcentajeUtilizado: 92.75,
      excesoConocido: 0,
      porcentajeConocido: 92.75,
      estadoEconomico: 'DENTRO_DEL_PRESUPUESTO',
      componentesSeleccionados: 8,
      componentesConPrecio: 8,
      componentesSinPrecio: 0,
      idsSinPrecio: [],
      repartoPorCategoria: [
        {
          categoria: 'cpu',
          nombreCategoria: 'Procesadores',
          componenteId: 'cpu-1',
          componenteNombre: 'AMD Ryzen 5 7600',
          precio: 800_000,
          porcentajeDelPresupuesto: 20,
          porcentajeDelTotalConocido: 21.56,
          tipoPrecio: 'DEMO',
          fuentePrecio: 'Valor demostrativo',
          fechaReferencia: '2026-11-25',
        },
      ],
      estrategiaPerfil: {
        perfil: 'gaming',
        tipo: 'PRIORIDAD_DETERMINISTA',
        categoriasPrioritarias: ['gpu', 'cpu'],
        descripcion: 'Prioriza tarjeta gráfica y procesador dentro del presupuesto.',
      },
    },
  }))
  assert.match(withinHtml, /Dentro del presupuesto/)
  assert.match(withinHtml, /92\.75 %/)
  assert.match(withinHtml, /Distribución real por categoría \(8 categorías\)/)
  assert.match(withinHtml, /AMD Ryzen 5 7600/)
  assert.match(withinHtml, /Tarjetas gráficas/)
  assert.match(withinHtml, /Refrigeración/)

  const exceededHtml = renderToStaticMarkup(createElement(BudgetSummaryPanel, {
    summary: {
      presupuesto: 3_000_000,
      moneda: 'COP',
      total: 3_710_000,
      subtotalConocido: 3_710_000,
      presupuestoVerificable: true,
      saldoRestante: -710_000,
      exceso: 710_000,
      porcentajeUtilizado: 123.67,
      excesoConocido: 710_000,
      porcentajeConocido: 123.67,
      estadoEconomico: 'EXCEDIDO',
      componentesSeleccionados: 8,
      componentesConPrecio: 8,
      componentesSinPrecio: 0,
      idsSinPrecio: [],
      repartoPorCategoria: [],
    },
  }))
  assert.match(exceededHtml, /123\.67 %/)
  assert.match(exceededHtml, /Supera el presupuesto/)

  const unverifiedHtml = renderToStaticMarkup(createElement(BudgetSummaryPanel, {
    summary: {
      presupuesto: 4_000_000,
      moneda: 'COP',
      total: null,
      subtotalConocido: 2_910_000,
      presupuestoVerificable: false,
      saldoRestante: null,
      exceso: null,
      porcentajeUtilizado: null,
      excesoConocido: 0,
      porcentajeConocido: 72.75,
      estadoEconomico: 'NO_VERIFICABLE',
      componentesSeleccionados: 8,
      componentesConPrecio: 7,
      componentesSinPrecio: 1,
      idsSinPrecio: ['cpu-1'],
      repartoPorCategoria: [],
    },
  }))
  assert.match(unverifiedHtml, /Presupuesto no verificable/)
  assert.match(unverifiedHtml, /Subtotal conocido \(7\/8\)/)
  assert.match(unverifiedHtml, /nunca equivale a cero/i)
  console.log('Interfaz de presupuesto y autenticación verificada con renderizado SSR.')
} finally {
  globalThis.window = previousWindow
  await server.close()
}
