# Auditoría final e informe integral de PCdex — 29 de noviembre de 2026

## Cronología de recuperación y verificación de la dirección pública

La primera consulta del 28 de noviembre encontró 18 tablas en el volumen oficial, cero componentes, cero roles y tres sesiones. Una copia de solo lectura del volumen alternativo `backend_mysql-data` carecía de tablas de aplicación. La fuente recuperable era `backend/api/ejemplos/catalogo-verificado.json`, con 75 IDs únicos. Tras respaldar la base, restaurarla y comparar las 18 tablas, se ensayaron cinco cambios de esquema y la recuperación transaccional de las fichas. El usuario autorizó el plan. En la base oficial quedaron 75 componentes activos, ocho categorías, dos roles y las tres sesiones originales, con cero diferencias en la comparación del catálogo. La huella SHA-256 del respaldo restaurado es `7453fa228f8e3bd85e4b1cef03fc0795298134a77cd1a26acd7d3b7378b01a82`. El informe inferior describe verificaciones posteriores sobre esa instalación ya recuperada.

El 29 de noviembre se volvió a desplegar la aplicación desde el repositorio actual. Solo se recrearon Nginx y Express. La comprobación de las imágenes de las fichas activas encontró 31 rutas WebP locales ausentes. La [verificación de Docker y sus URLs](correccion-docker-frontend-urls.md) registra la causa de la diferencia entre hosts, los resultados actuales, la preservación de datos y los comandos de uso diario.

**La demostración cubre 13 de 14 recorridos (92,9 %).** A los doce recorridos de catálogo e inicio, búsqueda y filtros, comparación, registro y login, sesiones y permisos con MFA, perfil y favoritos, constructor, compatibilidad, inferencia con Ollama, historial y aislamiento, despliegue Docker y desarrollo con Vite se añadió el acceso real con Google en Docker. El usuario abrió su perfil en una ventana privada con su cuenta vinculada. Sigue pendiente la entrega de un código a un buzón y su consumo. La cifra pondera por igual estos catorce recorridos. [Últimas pruebas del despliegue](correccion-docker-frontend-urls.md).

> Este informe documenta hechos verificados directamente sobre el repositorio `C:\Users\Alexi\PCdex`, la base MySQL oficial en `pcdex-mysql-pcdex-db-1`, los contenedores Docker y las pruebas ejecutadas. No expone secretos ni valores de archivos `.env`.

---

## 1. Diagnóstico inicial y recuperación del trabajo previo

Al iniciar la revisión de `C:\Users\Alexi\PCdex` (rama `main` en `85c1ad0`), el árbol de trabajo ya contenía **46 archivos modificados** y **15 archivos sin seguimiento** heredados de sesiones previas (incluido el módulo `PCdex AI` en `backend/src/modules/chat/`, la interfaz `frontend/src/pages/Chat/`, `frontend/src/services/chat.ts`, la migración aditiva `backend/prisma/migrations/202611280001_chatbot_conversaciones/`, `backend/scripts/restore-reviewed-catalog.ts`, `backend/scripts/test-mysql-isolated.mjs`, mejoras de paginación SQL y configuración Compose). Todo ese trabajo se conservó íntegramente.

### Causas raíz de los problemas reportados

1. **Catálogo aparentemente vacío en reportes previos vs estado real actual:**
   - Al inspeccionar `pcdex-mysql-pcdex-db-1` (`pcdex-mysql_pcdex-mysql-data`), la base `pcdex` **ya contiene los 75 componentes reales activos** (`Component: 75`, `Category: 8`: 7 CPU, 10 GPU, 10 Motherboard, 11 RAM, 11 Storage, 8 PSU, 9 Case, 9 Cooler) y todas las tablas del esquema activo (`Favorite`, `GoogleReauthProof`, `ChatConversation`, `ChatMessage`, `User`).
   - En `GET /api/components` y `GET /api/componentes`, la respuesta real de ambos endpoints devolvía `data` (array) y `meta: { total: 75, ... }` (en lugar de una propiedad de nivel superior `total`), y el listado paginado de `/api/components` usaba `limit=50` por defecto (50 elementos en página 1) mientras `/api/componentes` usaba `limit=20` por defecto. El frontend (`loadApiCatalog`) ya paginaba `limit=100` y mostraba 75 tarjetas.
   - Adicionalmente, 35 componentes importados de `catalogo-verificado.json` referencian rutas `/assets/images/components/*.webp` que no existen en `frontend/public/`; debido al `try_files $uri $uri/ /index.html` de `frontend/nginx.conf`, esas peticiones devolvían `index.html` con HTTP 200 en vez de HTTP 404 (donde `ComponentImage.tsx` usa `<HardwareArt />` tras el evento de error).
2. **Chatbot IA con `configured: false` y `provider: null`:**
   - `pcdex-mysql-ollama-1` ya estaba corriendo con `qwen2.5:1.5b` y `backend/.env.mysql` ya tenía `AI_PROVIDER=ollama`, `OLLAMA_BASE_URL=http://127.0.0.1:11434`, `DOCKER_OLLAMA_BASE_URL=http://ollama:11434`, `OLLAMA_MODEL=qwen2.5:1.5b`, `AI_TIMEOUT_MS=120000` y `AI_MAX_OUTPUT_TOKENS=256`.
   - **Causa raíz en Docker (`:8081`):** el contenedor `pcdex-mysql-backend-1` había sido creado ~6 minutos antes de la última actualización de `backend/.env.mysql`, conservando `AI_PROVIDER=` y `OLLAMA_BASE_URL=` vacíos en su entorno.
   - **Causa raíz en desarrollo local (`:3000` / `:5173`):** existían dos procesos `node.exe` huérfanos en el host (iniciados a las `23:38:09` del 28 de noviembre, antes de actualizar `backend/.env.mysql` a las `23:44:14`) ocupando `127.0.0.1:3000` y `[::1]:5173` con variables antiguas.
   - **Causa raíz de latencia con Ollama:** `chat.knowledge.ts` enviaba `~9.440` caracteres (~`4.047` tokens de prompt frente a `num_ctx=4096` por defecto), tardando `63.75 s` en responder y cortando la salida al llegar al límite de tokens.
3. **Google OAuth (`GOOGLE_CALLBACK_URL` vs `GOOGLE_REDIRECT_URI`):**
   - El backend **no utiliza `GOOGLE_CALLBACK_URL`**. Lee **`GOOGLE_REDIRECT_URI`** en `backend/src/modules/auth/google.routes.ts` y `backend/src/config/env.ts`, y en Docker Compose recibe `DOCKER_GOOGLE_REDIRECT_URI` (por defecto `http://localhost:8081/api/auth/google/callback`).
   - Al probar directamente contra `https://accounts.google.com/o/oauth2/v2/auth` con el `GOOGLE_CLIENT_ID` configurado:
     - `http://localhost:8081/api/auth/google/callback` → **Aceptado** por Google (HTTP 302 hacia `/v3/signin/identifier`).
     - `http://localhost:5173/api/auth/google/callback` (así como `:3000` y `127.0.0.1:*`) → **Rechazado por Google** (`/signin/oauth/error` por `redirect_uri_mismatch`).
4. **Bugs funcionales detectados en frontend y configuración:**
   - `frontend/src/services/auth.ts`: `changeEmail`, `changePassword` y `createPassword` usaban `request()` en vez de `api()` + `toDemoUser()`, por lo que recibían la forma reducida `legacyUser` de `legacyAuthContract` (sin `id`, `roles`, `mfa` ni `hasPassword`).
   - `frontend/src/routes/AppRouter.tsx`: `saved[id].added` mantenía un estado separado (`accounts`) que no se sincronizaba cuando el usuario editaba, generaba o cargaba ensambles dentro de `BuilderPersisted`; además inicializaba `selectedId` en `'CPU-0042'` (inexistente en los 75 componentes reales).
   - `frontend/src/pages/Chat/ChatPage.tsx`: el frontend no aprovechaba `grounding.recommendedBuildIds` para cargar la configuración sugerida directamente en el constructor.
   - `frontend/src/pages/Comparison/StoresPage.tsx`: mostraba enlaces a tiendas de un componente pero no permitía comparar especificaciones lado a lado entre dos piezas.
   - `frontend/vite.config.ts`: el proxy `/api` no definía `timeout`/`proxyTimeout` ampliados para modelos locales como Ollama.

---

## 2. Modificaciones implementadas en esta intervención

### Backend
- [`backend/src/modules/chat/chat.knowledge.ts`](../../backend/src/modules/chat/chat.knowledge.ts): añadido soporte de `GroundingOptions` (`maxCatalogChars`, `concise`); cálculo previo de `proponerBuild` para priorizar siempre las piezas seleccionadas y las 8 piezas recomendadas al inicio del catálogo serializado en el prompt.
- [`backend/src/modules/chat/chat.service.ts`](../../backend/src/modules/chat/chat.service.ts): uso automático de contexto compacto (`maxCatalogChars: 2800` para `ollama`, `concise: true` cuando `maxOutputTokens <= 400`).
- [`backend/src/modules/auth/google.routes.ts`](../../backend/src/modules/auth/google.routes.ts): registro seguro en consola del nombre/código/estado HTTP de fallo en `/google/callback` sin imprimir tokens ni credenciales.
- [`backend/tests/chat.test.ts`](../../backend/tests/chat.test.ts): nueva prueba unitaria verificando compactación del catálogo real de 75 piezas (`catalogo-verificado.json`) preservando selección y piezas recomendadas.

### Frontend
- [`frontend/src/services/auth.ts`](../../frontend/src/services/auth.ts): migradas `changeEmail`, `changePassword` y `createPassword` a `api()` + `toDemoUser()`, eliminando la dependencia de `request()`.
- [`frontend/scripts/test-auth-service.mjs`](../../frontend/scripts/test-auth-service.mjs): ampliada la cobertura simulada para `changeEmail`, `changePassword` y `createPassword` con verificación de CSRF, `hasPassword` y rol.
- [`frontend/src/routes/AppRouter.tsx`](../../frontend/src/routes/AppRouter.tsx): sincronización de `saved[id].added` directamente desde `selection`, corrección de `selectedId` por defecto hacia el catálogo activo e implementación de `applyAiRecommendation` para trasladar recomendaciones de `PCdex AI` al constructor.
- [`frontend/src/pages/Chat/ChatPage.tsx`](../../frontend/src/pages/Chat/ChatPage.tsx): añadido botón **«Cargar recomendación en el constructor»** cuando `grounding.recommendedBuildIds` devuelve una propuesta compatible.
- [`frontend/src/pages/Comparison/StoresPage.tsx`](../../frontend/src/pages/Comparison/StoresPage.tsx): conservada la consulta de tiendas y añadida la sección **«Comparar hardware lado a lado»** (filtro por categoría, selección A/B, precio de referencia, diferencia en COP y tabla traducida de especificaciones).
- [`frontend/vite.config.ts`](../../frontend/vite.config.ts): configurado `timeout: 135000` y `proxyTimeout: 135000` en el proxy `/api`.
- [`frontend/nginx.conf`](../../frontend/nginx.conf): añadido `location /assets/ { try_files $uri =404; }` para evitar que activos faltantes devuelvan `index.html`.
- [`frontend/scripts/functional.spec.ts`](../../frontend/scripts/functional.spec.ts): ampliados los escenarios E2E para verificar conexión real con `OLLAMA`, botón de carga al constructor y tabla comparativa lado a lado.

### Infraestructura
- [`docker-compose.mysql.yml`](../../docker-compose.mysql.yml) y [`backend/compose.yaml`](../../backend/compose.yaml): añadido passthrough de `AI_MAX_HISTORY_MESSAGES` al entorno del contenedor backend.

---

## 3. Estado actual por área

### Catálogo y MySQL
- **Estado de los 75 componentes:** presentes y activos en `pcdex-mysql-pcdex-db-1` (base `pcdex`, volumen `pcdex-mysql_pcdex-mysql-data` intacto):
  - `Component`: **75** (activos: **75**) — `cpu`: 7, `gpu`: 10, `motherboard`: 10, `ram`: 11, `storage`: 11, `psu`: 8, `case`: 9, `cooler`: 9.
  - `Category`: 8 · `Role`: 2 (`ADMIN`, `USER`) · `User`: 0 · `PcBuild`: 0 · `Favorite`: 0 · `ChatConversation`: 0 · `ChatMessage`: 0.
- **Estado de migraciones en la base oficial:** no existe tabla `_prisma_migrations` ni tablas legacy (`Componente`, `Usuario`, etc.) en `pcdex`; las 22 tablas del esquema activo sí están creadas. No se ejecutó ninguna migración ni escritura sobre la base oficial.
- **Respaldo observado:** existen respaldos previos en `backups/mysql/`, incluyendo `pcdex-2026-11-29T04-31-11-830Z-dfa365be-9649-450c-95dd-36d89a2af23d.sql` (20.380 bytes).

### Autenticación, sesiones, TOTP y correo
- **Implementado y verificado en MySQL 8.4 aislado + Playwright:** registro, login, logout, cookies `pcdex.sid` (`HttpOnly`, `SameSite=Lax`), CSRF (`X-CSRF-Token` + validación de `Origin`), hashing `scrypt` (`salt:hash`), versionado de credenciales (`credentialVersion`), roles `USER`/`ADMIN`, TOTP con `otpauth` + cifrado AES-256-GCM para administradores, perfil, cambio de contraseña, favoritos y aislamiento estricto entre cuentas.
- **Verificación de correo:** actualmente `REQUIRE_EMAIL_VERIFICATION=false` en `backend/.env.mysql` (en código está implementado el flujo SMTP con HMAC-SHA256 en `email-verification.ts`, probado con transporte simulado; no se ejecutó envío real a un buzón externo).

### Google OAuth
- **Variable utilizada por el código:** `GOOGLE_REDIRECT_URI` (no `GOOGLE_CALLBACK_URL`).
- **Configuración verificada en Google:**
  - En **Docker (`http://localhost:8081`)**: envía `redirect_uri=http://localhost:8081/api/auth/google/callback`. **Aceptado** por `accounts.google.com`.
  - En **Desarrollo local (`http://localhost:5173`)**: envía `redirect_uri=http://localhost:5173/api/auth/google/callback`. **Rechazado por Google** hasta agregarla en Google Cloud Console.
- **URIs exactas a confirmar en Google Cloud Console (Credenciales OAuth 2.0):**
  - Orígenes autorizados de JavaScript: `http://localhost:8081` y `http://localhost:5173`
  - URIs de redireccionamiento autorizadas:
    - `http://localhost:8081/api/auth/google/callback`
    - `http://localhost:5173/api/auth/google/callback`
- En Docker se verificó el 302 hacia Google con PKCE S256, `state` y `nonce`. El usuario completó el acceso en una ventana privada y abrió **Mi perfil**. La prueba automatizada del intercambio utilizó un proveedor simulado.

### Chatbot IA (`PCdex AI`)
- **Estado operativo real:** **Funcionando** con **Ollama (`qwen2.5:1.5b`)** tanto en Docker (`http://localhost:8081`) como en desarrollo local (`http://localhost:5173`).
  - `GET /api/chat/status` responde `configured: true`, `provider: "ollama"`, `model: "qwen2.5:1.5b"`.
  - Se comprobó conversación real en Chrome + Playwright sobre MySQL 8.4 aislado + `pcdex-mysql-ollama-1`, persistencia del historial tras recarga, carga de las 8 piezas recomendadas al constructor, aislamiento entre usuarios, vista móvil (`390x844`) y eliminación de conversación (`38.1 s` total del escenario).
- **Cómo cambiar a Gemini, OpenAI, Groq u OpenRouter:** editar `backend/.env.mysql` definiendo `AI_PROVIDER=gemini` (o `openai`, `groq`, `openrouter`) y su clave (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `GROQ_API_KEY` o `OPENROUTER_API_KEY`) y recrear el contenedor `backend` (o reiniciar `dev:local`).

### Estado de Docker y servicios observados
- **Stack principal actualizado (`docker-compose.mysql.yml`):**
  - `pcdex-mysql-pcdex-db-1` (`mysql:8.4`, puerto `127.0.0.1:3307->3306`, **healthy**, volumen `pcdex-mysql_pcdex-mysql-data` intacto).
  - `pcdex-mysql-ollama-1` (`ollama/ollama:latest`, puerto `127.0.0.1:11434->11434`, **healthy** con `qwen2.5:1.5b`).
  - `pcdex-mysql-backend-1` (`pcdex-mysql-backend`, **reconstruido desde `C:\Users\Alexi\PCdex`**, **healthy**).
  - `pcdex-mysql-frontend-1` (`pcdex-mysql-frontend`, **reconstruido desde `C:\Users\Alexi\PCdex`**, puerto `127.0.0.1:8081->80`, **healthy**).
- **Contenedores ajenos/huérfanos observados (no modificados):**
  - `backend-mysql-1` (`Exited (255)` de `backend/compose.yaml`, volumen `backend_mysql-data`) y `pcdex-pass-db-bbd09f8bdf2a` (`Up`, puerto `53791`, de una corrida efímera previa a esta sesión), además de contenedores detenidos antiguos de hace ~6 meses (`actividadp-*`, `*-concierto`, etc.). No se eliminaron volúmenes ni contenedores por seguridad.

---

## 4. Pruebas ejecutadas y resultados verificables (tras la última edición)

| Prueba / Comando | Entorno / Base | Resultado |
|---|---|---|
| `prisma validate` | Schema Prisma MySQL | **OK** (`0`) |
| `npm --prefix backend run typecheck` y `typecheck:main` | TypeScript backend + tests | **OK** (`0`) |
| `npm --prefix backend run build` | Compilación backend (`dist/`) | **OK** (`0`) |
| `npm --prefix backend run test:unit:all` | Unitarias (incluye `chat.test.ts` con 75 piezas) | **OK** (38/38 pasaron) |
| `npm --prefix backend run test:api:v1` | API v1 HTTP simulado | **OK** (3/3 pasaron) |
| `npm --prefix backend run test:auth-providers` | Registro correo + Google OAuth simulado | **OK** (1/1 pasó) |
| `npm --prefix backend run test:favorites` | Favoritos aislados y rutas | **OK** (2/2 pasaron) |
| `npm --prefix backend run test:main:unit` | Builds, compatibilidad e importación | **OK** (23/23 pasaron) |
| `npm --prefix backend run test:security` | Rate limit 429 y cabeceras defensivas | **OK** (1/1 pasó) |
| `npm --prefix frontend run lint` | ESLint (`strict` + react-hooks) | **OK** (`0`) |
| `npm --prefix frontend run build` | `tsc -b` + `vite build` | **OK** (`0`) |
| `npm --prefix frontend test` | Dominio + sesión/CSRF/perfil/credenciales UI | **OK** (`0`) |
| `npm --prefix frontend run test:store-links` | Enlaces a tiendas | **OK** (`0`) |
| `docker compose ... config --quiet` | Validación `docker-compose.mysql.yml` | **OK** (`0`) |
| `docker compose ... up -d --build --wait` | Stack Docker completo `:8081` | **OK** (`0`, 4 servicios healthy) |
| Sonda HTTP + Chrome en `http://localhost:8081` | Stack Docker oficial (solo lectura) | **OK** (75 piezas, 8 categorías, `OLLAMA qwen2.5:1.5b`, comparador, Google 302 `:8081`, assets faltantes 404) |
| `npm --prefix frontend run test:docker` (`smoke-docker.mjs`) | Chrome contra `http://localhost:8081` | **OK** (`0`) |
| Sonda desarrollo local (`:3000` + `:5173` → MySQL `:3307` + Ollama `:11434`) | Procesos locales temporales (solo lectura) | **OK** (75 piezas en `/api/components` y `/api/componentes`, `OLLAMA qwen2.5:1.5b`, sesión + CSRF, Google 302 `:5173`) |
| `node backend/scripts/test-mysql-isolated.mjs` | MySQL 8.4 efímero (13 migraciones) | **OK** (`chat.integration.ts`, `sql.integration.ts`, `auth.integration.ts`, `profile.integration.ts`, `credentials.integration.ts` pasaron) |
| `E2E_OLLAMA_CONTAINER=pcdex-mysql-ollama-1 ... test-mysql-isolated.mjs --browser` | MySQL 8.4 efímero + Ollama real + Chrome Playwright | **OK** (`smoke-docker.mjs` + 3/3 tests de `functional.spec.ts` en 47.4 s) |

---

## 5. Pendientes y bloqueos externos

1. **Google en desarrollo local.** Para habilitarlo en Vite, registrar `http://localhost:5173/api/auth/google/callback` en el cliente web de Google Cloud Console. El acceso real en Docker ya se verificó.
2. **Higiene de archivos de entorno (acción del usuario, sin tocar secretos automáticamente):**
   - `backend/.env.msql` (archivo previo mal nombrado) y `backend/.env` (variables obsoletas `DB_SERVER`/`DB_DATABASE` de SQL Server) siguen en disco; revisar y retirar cuando el equipo confirme que no se usan.
   - `backend/.env.mysql` tiene `SMTP_PASSWORD` duplicado (dos entradas iguales).
   - Evaluar rotación preventiva de credenciales si el equipo lo requiere (ver `docs/seguimiento/rotacion-credenciales.md`).
3. **Verificación de correo en producción:** actualmente `REQUIRE_EMAIL_VERIFICATION=false`; si se activa a `true`, validar envío SMTP real desde `backend/.env.mysql`.
4. **Conciliación formal de migraciones en la base oficial:** pendiente de autorización explícita si el equipo desea registrar `_prisma_migrations` en `pcdex` previa verificación/respaldo.
5. **Fotografías de producto.** El catálogo oficial tiene 31 fichas con rutas WebP locales cuyo archivo falta. La ilustración de categoría se muestra inmediatamente y Chrome recorrió las 75 tarjetas con cero peticiones a esos archivos ausentes.

### Tareas propuestas para Jira (no creadas automáticamente)
- **PCDEX-OPS-1 — Registrar URI de callback local `:5173` y validar login humano con Google OAuth.**
  - Registrar el callback de desarrollo y comprobar en una cuenta de prueba el acceso y las funciones del perfil desde Vite.
  - Criterio de aceptación: usuario nuevo con Google inicia sesión y persiste en MySQL.
  - Dependencias: acceso de propietario a Google Cloud Console.
- **PCDEX-DATA-1 — Incorporar las fotos WebP de las 31 fichas activas y conciliar `_prisma_migrations`.**
  - Pasos: agregar los activos bajo `frontend/public/assets/images/components/`, verificar respaldo restaurable de `pcdex-mysql_pcdex-mysql-data` y consolidar historial de migraciones.
  - La aceptación requiere comprobar que las 31 fichas muestran su fotografía y que el historial autorizado de migraciones coincide con el esquema.

---

## 6. Instrucciones de ejecución

### Modalidad 1: Desarrollo local (`:3000` + `:5173` + MySQL `:3307`)
1. Asegurar MySQL y Ollama activos en Docker:
   ```powershell
   docker compose --env-file backend/.env.mysql -f docker-compose.mysql.yml --profile ia up -d pcdex-db ollama
   ```
2. En una terminal, iniciar el backend (`127.0.0.1:3000`):
   ```powershell
   npm --prefix backend run dev:local
   ```
3. En otra terminal, iniciar el frontend (`http://localhost:5173`):
   ```powershell
   npm --prefix frontend run dev
   ```

### Modalidad 2: Docker completo (`http://localhost:8081`)
1. Levantar o reconstruir el stack completo (preservando `pcdex-mysql_pcdex-mysql-data`):
   ```powershell
   docker compose --env-file backend/.env.mysql -f docker-compose.mysql.yml --profile app --profile ia up -d --build --wait
   ```
2. Abrir `http://localhost:8081` en el navegador.

---

## 7. Nivel real de funcionamiento y calificación

- **Nivel real de funcionamiento:** **Operativo integralmente** en sus dos modalidades (Docker `:8081` y desarrollo local `:3000`/`:5173`) para catálogo real de 75 piezas, búsqueda/filtros, comparador de tiendas y especificaciones, constructor con motor de compatibilidad y generador por presupuesto en COP, registro/login/sesiones/CSRF/TOTP/perfil/favoritos y chatbot `PCdex AI` con Ollama real (`qwen2.5:1.5b`) e historial persistido.
- **Calificación justificada:** **9.0 / 10**.
  - **Motivo del 9.0:** toda la arquitectura Full Stack, la base MySQL con los 75 componentes, la autenticación, el constructor, el comparador y el chatbot con IA real (Ollama) están integrados, reconstruidos en Docker y verificados mediante pruebas unitarias, de integración MySQL real y E2E en navegador Chrome.
  - Quedan pendientes el callback de Google para Vite, la entrega de correo con verificación habilitada, las fotos WebP de 31 fichas activas y la revisión documentada del historial de migraciones y de los archivos de entorno heredados.
