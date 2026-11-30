// PCdex: Verifica las 75 imágenes del catálogo (manifiesto, archivos WebP, canal alfa, coherencia y modo vivo --live).
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const frontendDir = path.resolve(__dirname, '..')
const publicDir = path.join(frontendDir, 'public')
const liveMode = process.argv.includes('--live')
const baseUrl = (process.env.DOCKER_APP_URL ?? 'http://localhost:8081').replace(/\/$/, '')

function isWebpMagic(buf) {
  return buf.length > 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP'
}

const vite = await createServer({
  root: frontendDir,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
})

try {
  const { CATALOG_IMAGE_MANIFEST } = await vite.ssrLoadModule('/src/data/catalogImageManifest.ts')
  const manifestEntries = Object.values(CATALOG_IMAGE_MANIFEST)

  let catalogItems
  if (liveMode) {
    const res = await fetch(`${baseUrl}/api/components?limit=100`)
    assert.equal(res.status, 200, `API ${baseUrl}/api/components debe responder 200`)
    const payload = await res.json()
    catalogItems = payload.data
  } else {
    const jsonPath = path.resolve(frontendDir, '../backend/api/ejemplos/catalogo-verificado.json')
    const raw = JSON.parse(await fs.readFile(jsonPath, 'utf8'))
    catalogItems = raw.components
  }

  assert.equal(catalogItems.length, 75, `Se esperaban 75 componentes en catálogo, llegaron ${catalogItems.length}`)
  assert.equal(manifestEntries.length, 75, `El manifiesto debe tener exactamente 75 entradas, tiene ${manifestEntries.length}`)

  const localFiles = new Set()
  let officialCount = 0
  let illustrationCount = 0

  for (const item of catalogItems) {
    const entry = CATALOG_IMAGE_MANIFEST[item.id]
    assert.ok(entry, `Falta entrada de manifiesto para componente ${item.id}`)
    assert.equal(entry.category, item.category, `Categoría inconsistente en manifiesto para ${item.id}`)
    assert.equal(entry.transparent, true, `Entrada ${item.id} debe declarar transparent: true`)

    if (entry.kind === 'official-photo') {
      assert.equal(entry.exactModelPhoto, true, `${item.id} es official-photo pero exactModelPhoto !== true`)
      assert.match(entry.src, /^https:\/\//, `${item.id} official-photo debe ser HTTPS`)
      assert.ok(entry.fallbackSrc.startsWith('/images/catalog/'), `${item.id} requiere fallback local válido`)
      officialCount++
    } else {
      assert.equal(entry.exactModelPhoto, false, `${item.id} no debe marcar exactModelPhoto en ilustración`)
      assert.ok(entry.src.startsWith('/images/catalog/'), `${item.id} ilustración debe apuntar a /images/catalog/`)
      illustrationCount++
    }

    // Reglas estrictas de coherencia técnica para evitar cruces de producto (Sección 5 / 12)
    if (item.category === 'ram') {
      const mem = String(item.specs?.memoryType ?? item.name).toUpperCase()
      if (mem.includes('DDR4')) assert.equal(entry.archetype, 'ram-ddr4-kit', `${item.id} es DDR4`)
      if (mem.includes('DDR5')) assert.equal(entry.archetype, 'ram-ddr5-kit', `${item.id} es DDR5`)
    }
    if (item.category === 'cooler') {
      const typeStr = String(item.specs?.type ?? '').toUpperCase()
      if (typeStr.includes('LIQUID')) assert.equal(entry.archetype, 'cooler-aio-240', `${item.id} es líquido AIO`)
      else assert.match(entry.archetype, /^cooler-air-/, `${item.id} es disipador por aire`)
    }
    if (item.category === 'storage') {
      const stType = String(item.specs?.type ?? '').toUpperCase()
      const stIface = String(item.specs?.interface ?? '').toUpperCase()
      if (stType.includes('HDD')) assert.equal(entry.archetype, 'storage-hdd-sata', `${item.id} es HDD`)
      else if (stIface === 'SATA') assert.equal(entry.archetype, 'storage-sata-ssd', `${item.id} es SSD SATA`)
      else assert.equal(entry.archetype, 'storage-nvme-m2', `${item.id} es SSD NVMe`)
    }
    if (item.category === 'motherboard' && entry.kind === 'category-illustration') {
      const ff = String(item.specs?.formFactor ?? '').toUpperCase()
      if (ff.includes('MICRO-ATX')) assert.equal(entry.archetype, 'motherboard-matx', `${item.id} es Micro-ATX`)
      else if (ff === 'ATX') assert.equal(entry.archetype, 'motherboard-atx', `${item.id} es ATX`)
    }

    for (const relPath of [entry.src, entry.fallbackSrc]) {
      if (relPath.startsWith('/')) localFiles.add(relPath)
    }
  }

  // Verificar archivos locales WebP, firmas mágicas y unicidad SHA-256
  const hashes = new Map()
  const webpBuffers = []
  for (const rel of [...localFiles].sort()) {
    const abs = path.join(publicDir, rel.replace(/^\//, ''))
    const buf = await fs.readFile(abs)
    assert.ok(buf.length > 2048, `Archivo WebP demasiado pequeño o vacío: ${rel} (${buf.length} bytes)`)
    assert.ok(isWebpMagic(buf), `Firma binaria RIFF/WEBP inválida en ${rel}`)
    const sha = crypto.createHash('sha256').update(buf).digest('hex')
    assert.ok(!hashes.has(sha), `Duplicación accidental detectada: ${rel} coincide en hash con ${hashes.get(sha)}`)
    hashes.set(sha, rel)
    webpBuffers.push({ rel, dataUrl: `data:image/webp;base64,${buf.toString('base64')}` })
  }

  // Validación real de píxeles, dimensiones y canal alfa con Chrome (si está disponible o en modo --live)
  const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  let chromeChecked = 0
  let liveSummary = null

  let hasChrome = false
  try {
    await fs.access(executablePath)
    hasChrome = true
  } catch {
    hasChrome = false
  }

  if (liveMode && !hasChrome) {
    throw new Error(`No se encontró Chrome en ${executablePath} para verificación --live.`)
  }

  if (hasChrome) {
    const { chromium } = await import('@playwright/test')
    const browser = await chromium.launch({ executablePath, headless: true })
    try {
      const page = await browser.newPage()
      for (const file of webpBuffers) {
        const metrics = await page.evaluate(async (url) => {
          const img = new Image()
          img.src = url
          await img.decode()
          const c = document.createElement('canvas')
          c.width = img.naturalWidth
          c.height = img.naturalHeight
          const ctx = c.getContext('2d')
          ctx.drawImage(img, 0, 0)
          const d = ctx.getImageData(0, 0, c.width, c.height).data
          let transparent = 0
          for (let i = 3; i < d.length; i += 4) if (d[i] <= 8) transparent++
          const alphaAt = (x, y) => d[(y * c.width + x) * 4 + 3]
          return {
            width: c.width,
            height: c.height,
            transparentRatio: transparent / (c.width * c.height),
            corners: [alphaAt(0, 0), alphaAt(c.width - 1, 0), alphaAt(0, c.height - 1), alphaAt(c.width - 1, c.height - 1)],
          }
        }, file.dataUrl)
        assert.equal(metrics.width, 600, `${file.rel} ancho esperado 600, obtenido ${metrics.width}`)
        assert.equal(metrics.height, 600, `${file.rel} alto esperado 600, obtenido ${metrics.height}`)
        assert.ok(metrics.transparentRatio >= 0.1, `${file.rel} sin canal alfa suficiente (${metrics.transparentRatio})`)
        assert.deepEqual(metrics.corners, [0, 0, 0, 0], `${file.rel} debe tener las 4 esquinas transparentes`)
        chromeChecked++
      }

      if (liveMode) {
        const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 } })
        const livePage = await ctx.newPage()
        const failedImages = []
        const seenImages = new Map()
        livePage.on('response', res => {
          const url = res.url()
          if (/\.(webp|png|jpe?g|svg)(\?|$)/i.test(url) || url.includes('/images/catalog/')) {
            seenImages.set(url, res.status())
            if (res.status() >= 400) failedImages.push({ url, status: res.status() })
          }
        })
        const pageErrors = []
        livePage.on('pageerror', err => pageErrors.push(err.message))

        await livePage.goto(`${baseUrl}/#/home`, { waitUntil: 'networkidle' })
        await livePage.locator('.catalog-card').first().waitFor({ timeout: 15000 })

        await livePage.goto(`${baseUrl}/#/catalog`, { waitUntil: 'networkidle' })
        const cardCount = await livePage.locator('.catalog-card').count()
        assert.equal(cardCount, 75, `En #/catalog se esperaban 75 tarjetas, encontradas ${cardCount}`)

        // Desplazarse por todas las tarjetas para activar lazy-loading real y comprobar decodificación de 75 <img>
        const cards = livePage.locator('.catalog-card')
        for (let i = 0; i < cardCount; i += 3) {
          await cards.nth(i).scrollIntoViewIfNeeded()
        }
        await livePage.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
        await livePage.waitForTimeout(800)

        const imgStates = await livePage.evaluate(() =>
          Array.from(document.querySelectorAll('.catalog-card img')).map(img => ({
            alt: img.alt,
            src: img.currentSrc || img.src,
            complete: img.complete,
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
          })),
        )
        assert.equal(imgStates.length, 75, `Se esperaban 75 etiquetas <img> renderizadas en #/catalog, encontradas ${imgStates.length}`)
        for (const st of imgStates) {
          assert.ok(st.complete && st.naturalWidth > 0 && st.naturalHeight > 0, `Imagen no cargada: ${st.alt} (${st.src})`)
        }
        assert.equal(imgStates.filter(st => new URL(st.src).pathname.startsWith('/assets/images/components/')).length, 74, 'Las 74 imágenes locales anteriores deben aparecer en el catálogo')

        // Verificar ficha oficial y una imagen local anterior.
        await livePage.goto(`${baseUrl}/#/component?id=motherboard-1`, { waitUntil: 'networkidle' })
        const mbDetail = await livePage.evaluate(() => {
          const img = document.querySelector('.generic-detail-grid img')
          return img ? { complete: img.complete, w: img.naturalWidth, h: img.naturalHeight, text: document.body.innerText } : null
        })
        assert.ok(mbDetail && mbDetail.complete && mbDetail.w >= 400, 'Detalle motherboard-1 debe cargar imagen oficial')
        assert.match(mbDetail.text, /Fotografía oficial/i)

        await livePage.goto(`${baseUrl}/#/component?id=cpu-1`, { waitUntil: 'networkidle' })
        const cpuDetail = await livePage.evaluate(() => {
          const img = document.querySelector('.generic-detail-grid img')
          return img ? { complete: img.complete, w: img.naturalWidth, h: img.naturalHeight, src: img.currentSrc, text: document.body.innerText } : null
        })
        assert.ok(cpuDetail && cpuDetail.complete && cpuDetail.w > 0 && new URL(cpuDetail.src).pathname === '/assets/images/components/cpu-1.jpg', 'Detalle cpu-1 debe cargar su imagen local')
        assert.match(cpuDetail.text, /Imagen de referencia/i)

        // Verificar comparador (#/comparison -> StoresPage) con miniaturas visibles
        await livePage.goto(`${baseUrl}/#/comparison`, { waitUntil: 'networkidle' })
        const compareThumbs = await livePage.evaluate(() =>
          Array.from(document.querySelectorAll('.compare-item-head img')).map(i => i.complete && i.naturalWidth > 0),
        )
        assert.ok(compareThumbs.length >= 2 && compareThumbs.every(Boolean), 'StoresPage debe mostrar miniaturas válidas en comparador')

        // Verificar ausencia de desbordamiento horizontal en 3 viewports clave
        for (const vp of [
          { width: 390, height: 844 },
          { width: 768, height: 1024 },
          { width: 1366, height: 768 },
        ]) {
          await livePage.setViewportSize(vp)
          await livePage.goto(`${baseUrl}/#/catalog`, { waitUntil: 'networkidle' })
          const overflow = await livePage.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
          assert.equal(overflow, false, `Desbordamiento horizontal en #/catalog a ${vp.width}x${vp.height}`)
        }

        // Verificar 404 real para ruta inexistente en /images/catalog/
        const missingImgRes = await ctx.request.get(`${baseUrl}/images/catalog/illustrations/__no_existe__.webp`)
        assert.equal(missingImgRes.status(), 404, 'Nginx debe devolver 404 real para imágenes inexistentes bajo /images/')

        assert.deepEqual(failedImages, [], `Errores HTTP en imágenes: ${JSON.stringify(failedImages)}`)
        assert.deepEqual(pageErrors, [], `Excepciones JS en navegador: ${JSON.stringify(pageErrors)}`)
        liveSummary = {
          renderedCatalogImgs: imgStates.length,
          networkImagesChecked: seenImages.size,
          failedImages: failedImages.length,
          pageErrors: pageErrors.length,
        }
        await ctx.close()
      }
    } finally {
      await browser.close()
    }
  }

  console.log(
    JSON.stringify(
      {
        mode: liveMode ? 'live' : 'static',
        totalComponents: catalogItems.length,
        manifestEntries: manifestEntries.length,
        uniqueLocalWebpFiles: localFiles.size,
        officialExactPhotos: officialCount,
        categoryIllustrations: illustrationCount,
        brokenOrMissing: 0,
        chromeAlphaVerifiedFiles: chromeChecked,
        liveSummary,
      },
      null,
      2,
    ),
  )
} finally {
  await vite.close()
}
