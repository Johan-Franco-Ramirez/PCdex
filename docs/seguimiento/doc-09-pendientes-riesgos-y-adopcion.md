# DOC-09, Matriz de Adopción §20.1 y Base DOC-08 — Plan de Mejoramiento N.º 1

**Fecha:** 9 de diciembre de 2026  
**Versión evaluada:** rama local `correcciones/plan-mejoramiento-nativo` (basada en `origin/correcciones/plan-mejoramiento` `1b76e9d`)

---

## 1. Matriz de Adopción (§20.1) — Códigos Focalizados

> **Nota sobre responsables:** Los nombres indicados a continuación corresponden a propuestas heredadas de `docs/seguimiento/plan-mejoramiento-1-2026-12-06.md` y figuran **pendientes de confirmación expresa del equipo** antes del cierre formal. No se declaran asignaciones definitivas sin confirmación.

| Código | Requisito | Aplica | Categoría | Responsable *(propuesto, por confirmar)* | Evidencia prevista / disponible | Justificación si no aplica |
|---|---|---|---|---|---|---|
| **DOC-02** | Alcance, exclusión de préstamos/financiación y reglas de negocio | Sí | Crítico | Alexis + Juan *(propuesto)* | [doc-02-reglas-negocio-plan-mejoramiento.md](doc-02-reglas-negocio-plan-mejoramiento.md) contrastado con código backend/frontend | N/A |
| **API-02** | Reglas de presupuesto, cálculos en centavos y autoridad del servidor | Sí | Crítico | Juan + Yeiker *(propuesto)* | `backend/src/modules/builds/budget-summary.ts`, `builds-generation.service.ts`, `app.ts`, `builds.service.ts` + pruebas `budget-rules.test.ts` y `api-v1.test.ts` | N/A |
| **TST-02** | Suite de pruebas unitarias, límites y API HTTP | Sí | Crítico | Juan + Yeiker *(propuesto)* | `test:unit:all` (48/48), `test:api:v1` (3/3), `captcha-auth-flow.test.mjs` (1/1), `test:store-links`, `test:auth-ui` y E2E Chromium | N/A |
| **PROD-01** | Precios de referencia, fuentes, fechas y enlaces a proveedores | Sí | Crítico | Jhon + Johan *(propuesto)* | `catalog.presenter.ts` (`proveedores_referencia`), `StoreLinks.tsx`, `ComponentCard.tsx`, `CatalogDetail.tsx`, `StoresPage.tsx` + `test-store-links.mjs` | N/A |
| **FE-06** | Navegación, visualización económica, impacto de cambios y responsive | Sí | Corregible | Johan + equipo *(propuesto)* | `BudgetSummaryPanel.tsx`, `BuilderPersisted.tsx`, `chat.css`, `layout.css`, `index.css` + E2E Chromium `320`–`1920` px | N/A |

---

## 2. DOC-09 — Informe de Pendientes y Riesgos Reales

| ID | Situación / Riesgo real vigente | Impacto | Mitigación / Acción requerida | Estado actual |
|---|---|---|---|---|
| **R-01** | **Dos historiales de migración Prisma sin conciliar** (`20261111*` vs `20261112*` en `backend/prisma/migrations/`). | Alto: impide usar `migrate dev` / `db push` de forma segura en bases existentes. | Mantener bloqueos (`run-prisma-safely.ts`), inspeccionar en solo lectura y respaldar antes de cualquier conciliación autorizada. | Pendiente de decisión del equipo |
| **R-02** | **Instancia nativa `MySQL80` sin base/usuario de desarrollo configurados en esta sesión** (`MySQL80` activo en puerto `3306`, sin credenciales en `.env` ni prueba sobre MySQL real ejecutada en este worktree). | Alto: las pruebas ejecutadas en esta sesión usaron Prisma simulado/mocks; falta validar persistencia en MySQL nativo real. | Solicitar credenciales de usuario limitado y autorizar creación/carga de base aislada `pcdex_dev` + ejecutar `test:sql` / recorrido E2E real. | Pendiente de credenciales / autorización |
| **R-03** | **Documento «Correccion proyecto» y libro Excel oficial (`DOC-08`) ausentes en el repositorio clonado.** | Medio: impide actualizar directamente el archivo `.xlsx` oficial en este worktree. | Entregar ubicación o archivo `.xlsx` para volcar la tabla base DOC-08 de la sección 3. | Bloqueado externamente |
| **R-04** | **Alcance de selección interna de ofertas (`Provider` / `ComponentOffer`) vs enlaces externos.** | Medio: actualmente el esquema almacena un precio referencial por componente y enlaces por tienda sin tabla de múltiples cotizaciones seleccionables en BD. | Confirmar con instructor/equipo si `proveedores_referencia` + `StoreLinks` cubre `PROD-01` o si se autoriza migración aditiva para `Provider`/`ComponentOffer`. | Pendiente de confirmación |
| **R-05** | **Ollama no instalado en Windows y proveedores externos (Cloudflare Turnstile real, Google OAuth en `:5173`, SMTP) sin probar en vivo en esta sesión.** | Medio: el asistente IA devuelve HTTP `503` controlado y Turnstile/Google/SMTP solo se comprobaron con simulaciones. | Instalar Ollama nativo (`qwen2.5:1.5b`) o configurar claves privadas en `backend/.env` y registrar `http://localhost:5173/api/auth/google/callback` en Google Cloud. | Pendiente de configuración local |
| **R-06** | **Imágenes WebP de catálogo y pruebas responsive en teléfono físico.** | Bajo: las fichas sin fotografía local muestran ilustración representativa (`HardwareArt`/WebP de categoría); la verificación responsive se ejecutó en emulación Chromium, no en teléfono físico. | Probar en dispositivo móvil físico antes de sustentación; completar activos JPG/WebP si el equipo dispone de ellos. | Limitación documentada |
| **R-07** | **Diferencia entre entorno local HTTP y producción HTTPS (Vercel/Railway/Aiven).** | Alto si se despliega sin ajustes: requiere `COOKIE_SECURE=true`, `NODE_ENV=production`, `TRUST_PROXY=1`, orígenes HTTPS, proveedor de correo HTTPS y claves productivas de Turnstile/Google. | No desplegar hasta cerrar pruebas reales locales y validar checklist de despliegue. | Fuera de alcance de esta fase local |

---

## 3. Base para Matriz de Trazabilidad DOC-08 (4 columnas oficiales)

*(Lista para copiar/importar al libro `.xlsx` oficial cuando sea suministrado; no incluye afirmaciones no comprobadas.)*

| Requisito | Implementación | Prueba | Evidencia |
|---|---|---|---|
| **DOC-02** — Alcance educativo sin préstamos ni pagos y reglas documentadas | `docs/seguimiento/doc-02-reglas-negocio-plan-mejoramiento.md`, `backend/src/modules/builds/budget-summary.ts` | Revisión documental contrastada con código y pruebas de `budget-rules.test.ts` | [doc-02-reglas-negocio-plan-mejoramiento.md](doc-02-reglas-negocio-plan-mejoramiento.md) |
| **API-02** — Autoridad económica del servidor, cálculos en centavos, perfiles y validaciones | `budget-summary.ts`, `builds-generation.service.ts`, `builds.service.ts`, `builds.routes.ts`, `app.ts` | `npm run test:unit:all --prefix backend` (48/48) y `npm run test:api:v1 --prefix backend` (3/3) | Salida local de `budget-rules.test.ts` y `api-v1.test.ts` (Prisma simulado) |
| **TST-02** — Suite automatizada de límites, perfiles, manipulación de precios y CAPTCHA | `backend/tests/budget-rules.test.ts`, `api-v1.test.ts`, `captcha-auth-flow.test.mjs`, `frontend/scripts/test-budget-and-captcha-ui.mjs` | Ejecución completa backend + frontend en Node 24 | Resultados reales registrados en `bitacora.md`; integración MySQL real **pendiente** |
| **PROD-01** — Distinción DEMO/ESTIMATED/NULL, fuente, fecha, SKU y enlace directo vs búsqueda | `catalog.presenter.ts`, `StoreLinks.tsx`, `ComponentCard.tsx`, `CatalogDetail.tsx`, `StoresPage.tsx` | `npm run test:store-links --prefix frontend` | Salida de `test-store-links.mjs` + renderizado en Chromium; cotizaciones en vivo **no aplican / pendientes** |
| **FE-06** — Responsive `320`–`1920` px, resumen económico, impacto de cambios y asistente IA | `BudgetSummaryPanel.tsx`, `BuilderPersisted.tsx`, `index.css`, `layout.css`, `chat.css`, `ChatWorkspace.tsx` | `frontend/scripts/responsive-and-captcha.e2e.mjs` (Chromium emulado) | Cero desbordamientos horizontales y cero superposición en `320`–`1920` px (emulación Chromium; dispositivo físico **pendiente**) |
| **AUTH-CAPTCHA** — Eliminación de doble CAPTCHA conservando Turnstile, CSRF, OAuth y TOTP | `session.ts`, `auth.routes.ts`, `TurnstileWidget.tsx`, `GoogleChallengeButton.tsx`, `AuthForm.tsx`, `EmailChangeForm.tsx` | `captcha.test.ts` (2/2), `captcha-auth-flow.test.mjs` (1/1) y `responsive-and-captcha.e2e.mjs` | Un único widget activo por pantalla y registro verificado con 1 reto CAPTCHA (con mocks; Cloudflare real **pendiente**) |
