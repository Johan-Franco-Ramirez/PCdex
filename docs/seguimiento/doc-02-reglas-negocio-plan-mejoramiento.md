# DOC-02, API-02, TST-02, PROD-01 y FE-06 — Plan de Mejoramiento N.º 1 (PCdex)

**Fecha de actualización:** 9 de diciembre de 2026  
**Rama de trabajo:** `correcciones/plan-mejoramiento-nativo` (derivada de `origin/correcciones/plan-mejoramiento` en `1b76e9d`)

---

## 1. DOC-02 — Alcance y Reglas de Negocio

### Declaración expresa de alcance financiero

**PCdex no concede préstamos, no ofrece financiación y no procesa pagos.**  
No calcula cuotas, intereses, créditos ni pasarelas de compra o envío. Su finalidad es exclusivamente educativa y de orientación técnica: ayudar al usuario a explorar componentes de hardware, evaluar compatibilidad técnica determinista y estimar el costo referencial de un ensamble utilizando un **presupuesto propio expresado en pesos colombianos (COP)**.

### Entradas del sistema

1. **Presupuesto (`presupuesto` / `budget`):** número positivo en COP, finito, máximo dos decimales, mayor que `0` y hasta `1e12` (`backend/src/validation.ts` -> `money()`).
2. **Perfil de uso (`uso` / `profile`):** `gaming`, `estudio`, `trabajo`, `oficina`, `diseño`. *(El contrato legado `/api/builds/generar` admite `gaming`, `trabajo`, `ofimatica`.)*
3. **Modalidades del constructor:**
   - **Manual:** el usuario selecciona hasta 8 piezas (máximo 1 por categoría) y consulta compatibilidad y resumen económico en `POST /api/compatibility/check`.
   - **Automático:** `POST /api/v1/builds/generate` propone hasta 8 piezas (1 por categoría) compatibles dentro del presupuesto.
   - **Mixto:** `POST /api/v1/builds/mixed` conserva las piezas fijadas (`componente_ids_fijos`) y completa las categorías restantes dentro del presupuesto.
4. **Catálogo activo:** 8 categorías canónicas (`cpu`, `gpu`, `motherboard`, `ram`, `storage`, `psu`, `case`, `cooler`).

### Reglas de selección y priorización (sin porcentajes arbitrarios)

PCdex **no** utiliza porcentajes fijos asignados por categoría para repartir el presupuesto. El motor activo (`backend/src/modules/builds/builds-generation.service.ts` -> `proponerBuild`) aplica **prioridad determinista por perfil + poda por cota mínima + compatibilidad estricta**:

- `gaming`: prioriza mayor precio candidato en `['gpu', 'cpu']` y menor precio en el resto.
- `diseño`: prioriza `['ram', 'gpu']` y menor precio en el resto.
- `trabajo`: prioriza `['cpu', 'ram']` y menor precio en el resto.
- `oficina` y `estudio`: priorizan `['storage', 'ram']` y menor precio en el resto.
- En el reparto resultante (`budget-summary.ts`), `repartoPorCategoria` reporta los porcentajes reales observados (`porcentajeDelPresupuesto` y `porcentajeDelTotalConocido`) únicamente como lectura posterior de la selección real.

### Fórmulas económicas (aritmética entera en centavos)

Implementadas en `backend/src/modules/builds/budget-summary.ts` (`toCents = Math.round(amount * 100)`):

- $\text{Subtotal pieza} = \text{precio unitario} \times \text{cantidad}$ *(cantidad fija = 1 por categoría)*
- $\text{Subtotal conocido} = \frac{\sum \text{centavos conocidos}}{100}$
- $\text{Total estimado} = \text{Subtotal conocido}$ únicamente si **todas** las piezas seleccionadas tienen precio conocido (`presupuestoVerificable = true`); si falta al menos un precio (`null`), `total = null` y `estadoEconomico = 'NO_VERIFICABLE'`.
- $\text{Saldo restante} = \frac{\text{presupuesto}_{\text{cent}} - \text{total}_{\text{cent}}}{100}$ *(cuando es verificable)*
- $\text{Exceso} = \frac{\max(0,\ \text{total}_{\text{cent}} - \text{presupuesto}_{\text{cent}})}{100}$
- $\text{Porcentaje utilizado} = \text{round}_2\left(\frac{\text{total}_{\text{cent}}}{\text{presupuesto}_{\text{cent}}} \times 100\right)$
- $\text{Impacto económico} = \text{total}_{\text{nuevo}} - \text{total}_{\text{anterior}}$ (`compareSelectionImpact`)

### Tratamiento de precios desconocidos y compatibilidad

- Un precio `null` **nunca** se presenta ni calcula como `$0`.
- Una configuración con al menos una pieza sin precio se marca con `presupuestoVerificable: false`, `total: null`, `estadoEconomico: 'NO_VERIFICABLE'` y advertencia explícita; no se declara viable económicamente.
- La compatibilidad determinista (`backend/src/modules/compatibility/rules.ts`) evalúa socket CPU/placa, generación/chipset, tipo DDR, capacidad/ranuras documentadas, formato de placa/gabinete, interfaz de almacenamiento, anclaje y altura de refrigeración, margen de potencia `(TDP_CPU + TDP_GPU + 100 W) <= 0.8 * vatios_PSU`, conectores GPU y longitud GPU. Si faltan especificaciones necesarias, el estado es `UNVERIFIED` (*Requiere revisión*).
- En validación manual y guardado (`POST /api/compatibility/check`, `saveBuild`), los perfiles `oficina`, `estudio` y `trabajo` sin GPU dedicada admiten gráficos integrados únicamente cuando el CPU los documenta explícitamente (`hasDocumentedIntegratedGraphics`).
- La IA (`PCdex AI`) nunca reemplaza el motor determinista ni decide compatibilidad o precios.

---

## 2. API-02 — Autoridad Económica del Backend y Rutas Verificadas

- **Archivos responsables:**
  - `backend/src/modules/builds/budget-summary.ts`: `summarizeBudget`, `compareSelectionImpact`, `assertNoEconomicOverrides`, `PROFILE_STRATEGIES`.
  - `backend/src/modules/builds/builds-generation.service.ts`: `generarBuild`, `proponerBuild`.
  - `backend/src/modules/builds/builds.service.ts`: `saveBuild`, `buildView`, `listBuilds`, `getBuild`, `deleteBuild`, `generarBuildMain`.
  - `backend/src/modules/builds/builds.routes.ts`: `POST /api/v1/builds/generate`, `POST /api/v1/builds/mixed`, `POST /api/builds/generar`, `POST /api/builds/validar`.
  - `backend/src/app.ts`: `POST /api/compatibility/check`, `GET/POST/PUT/DELETE /api/builds`.
  - `backend/src/validation.ts`: `money`, `profile`, `ids`, `object`.
- **Autoridad del servidor:**
  - Todos los precios se leen de la base de datos / catálogo del servidor.
  - `assertNoEconomicOverrides` rechaza con HTTP `400` cualquier solicitud en `/api/compatibility/check`, `/api/builds`, `/api/v1/builds/generate` y `/api/v1/builds/mixed` que intente enviar `total`, `subtotal`, `subtotal_conocido`, `saldoRestante`, `exceso`, `porcentajeUtilizado`, `presupuestoVerificable`, `price`, `prices`, `precios`, `estimatedPrice`, `componentPrices`, `offers` u `ofertas`.

---

## 3. TST-02 — Cobertura de Pruebas y Resultados Reales

| Regla / Escenario | Archivo de prueba | Entorno | Resultado observado |
|---|---|---|---|
| Presupuesto válido, 0, negativo, no numérico, mínimo `0.01`, máximo `1e12`, >`1e12`, >2 decimales | `backend/tests/budget-rules.test.ts` | Unitario offline (Node 24 + `tsx`) | Pasó (`test:unit:all` 48/48) |
| Exactitud en centavos (`100.1 + 200.2`), exceso, saldo restante y precio `null` | `backend/tests/budget-rules.test.ts`, `builds-generation.test.ts` | Unitario / Prisma simulado | Pasó (48/48) |
| 5 perfiles (`gaming`, `oficina`, `estudio`, `trabajo`, `diseño`) e impacto al subir/bajar/eliminar pieza | `backend/tests/budget-rules.test.ts`, `builds-generation.test.ts` | Unitario / Prisma simulado | Pasó (48/48) |
| Rechazo HTTP 400 frente a manipulación de `total` / `prices` / `subtotal` desde cliente | `backend/tests/api-v1.test.ts` | HTTP local con Prisma simulado | Pasó (`test:api:v1` 3/3) |
| Eliminación de doble CAPTCHA (login/Google excluyente, registro 1 CAPTCHA con correo verificado, credenciales erróneas 401, tokens inválidos/acción cruzada) | `backend/tests/captcha.test.ts`, `backend/tests/captcha-auth-flow.test.mjs` | Unitario + HTTP con mocks | Pasó (2/2 y 1/1) |
| Etiquetas `PRECIO DEMOSTRATIVO`/`ESTIMADO`/`NO DISPONIBLE`, fuente, fecha, enlaces directos vs búsqueda | `frontend/scripts/test-store-links.mjs` | SSR Vite offline | Pasó |
| Panel económico del constructor (`BudgetSummaryPanel`) y `AuthForm` | `frontend/scripts/test-budget-and-captcha-ui.mjs` | SSR Vite offline | Pasó |
| 8 anchos responsive (`320`–`1920` px), no superposición de botón flotante, impacto en constructor, único CAPTCHA en flujo real de UI | `frontend/scripts/responsive-and-captcha.e2e.mjs` | Playwright Chromium + `vite preview` con `/api/**` y Turnstile interceptados | Ver registro en bitácora tras última ejecución |

*Limitación declarada:* Las pruebas HTTP anteriores usan Prisma y proveedores externos simulados; no equivalen a pruebas contra MySQL ni contra Cloudflare/Google/SMTP/Ollama en producción.

---

## 4. PROD-01 — Precios y Proveedores

- **Flujo implementado:**
  - Backend (`backend/src/modules/catalog/catalog.presenter.ts`): conserva `links_tiendas` y expone `proveedores_referencia` diferenciando `tipoEnlace: 'PRODUCTO_DIRECTO'` (ej. tiendas locales registradas por modelo/ID exacto: `Tauret`, `Enjoy`, `Speed Logic`) frente a `tipoEnlace: 'BUSQUEDA'` (`Amazon`, `Mercado Libre`), todos con `disponibilidad: 'DESCONOCIDA'` y `precioObservado: null`.
  - Frontend (`ComponentCard.tsx`, `CatalogDetail.tsx`, `StoresPage.tsx`, `StoreLinks.tsx`): muestra badge fiel a `priceKind` (`PRECIO DEMOSTRATIVO · COP`, `PRECIO ESTIMADO · COP` o `PRECIO NO DISPONIBLE`), fuente (`priceSource`), fecha de referencia (`priceReferenceDate`), moneda (`COP`), código SKU (`referencia_fabricante.sku`) cuando existe, y distingue explícitamente **"Enlace directo al producto"** de **"Enlace de búsqueda"**.
- **Alcance y notas sobre referencias:**
  - El esquema activo `schema.prisma` **no** implementa tablas `Provider` o `ComponentOffer` para selección interna de múltiples cotizaciones por oferta en base de datos; tampoco existe scraping en tiempo real ni garantías de existencias.
  - La referencia histórica conocida (Ryzen 5 7600, SKU `100-100001015BOX`, Tauret, `$765.000 COP` observado el `08/12/2026` frente a `$800.000 COP` demo previo) se documenta únicamente como referencia histórica de muestra y no se asume como cotización vigente sin re-comprobar la tienda.

---

## 5. FE-06 — Navegación, Constructor y Diseño Responsive

- **Correcciones realizadas:**
  - Eliminado `min-width: 360px` en `body` (`frontend/src/index.css`), causante de desbordamiento horizontal en `320 px`.
  - Añadido `padding-bottom: 96px` en `.home-shell:not(.guest) .catalog-main` (`layout.css` y `catalog.css`) para que el botón flotante de `PCdex AI` nunca tape los enlaces de tiendas ni los controles inferiores en móvil.
  - Añadido contenedor con scroll seguro en `.turnstile-wrap` y desplazamiento interno en `.confirm-dialog` (`max-height: calc(100dvh - 32px)`).
  - Reorganizado `.chat-header` en columna bajo `<= 640px`, ajustado `.chat-floating-panel` a `100dvh`, altura mínima `.chat-messages { min-height: 160px }` y botón flotante compacto en `<= 360px` (`chat.css`).
  - Integrado `BudgetSummaryPanel.tsx` e **Impacto del último cambio** en `BuilderPersisted.tsx`.
- **Limitación declarada:** la verificación responsive se realizó mediante emulación de viewport en Chromium (`Playwright`), no sobre un teléfono físico real.
