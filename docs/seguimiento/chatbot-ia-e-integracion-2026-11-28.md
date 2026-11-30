# Chatbot IA real, correcciones integrales y estado técnico — 28 de noviembre de 2026

## 1. Qué se implementó y por qué

Se integró el módulo completo de asistente de inteligencia artificial **PCdex AI** conectado al backend Express, Prisma y MySQL, junto con correcciones transversales de seguridad, compilación, pruebas, Docker y frontend:

1. **Persistencia de conversaciones en Prisma y MySQL (aditiva, sin alterar tablas existentes):**
   - `backend/prisma/schema.prisma`: modelos `ChatConversation` y `ChatMessage` vinculados a `User` (`onDelete: Cascade`), con índices por usuario/actualización y conversación/fecha.
   - `backend/prisma/migrations/202611280001_chatbot_conversaciones/migration.sql`: migración puramente aditiva que crea ambas tablas.
   - La protección de `backend/scripts/migration-safety.ts` contra los dos historiales coexistentes se mantiene intacta; no se tocó el volumen previo `pcdex-mysql_pcdex-mysql-data` ni `backend-mysql-1`.

2. **Módulo backend `backend/src/modules/chat/`:**
   - `chat.types.ts`: contratos estrictos y errores tipados (`ChatConfigError` 503, `ChatProviderError` 502/504, `ChatNotFoundError` 404, `ChatValidationError` 400).
   - `chat.providers.ts`: adaptadores reales vía `fetch` nativo y `AbortSignal` para **Google Gemini** (`GEMINI_API_KEY`, cabecera `x-goog-api-key`), **OpenAI** (`OPENAI_API_KEY`), **Groq** (`GROQ_API_KEY`), **OpenRouter** (`OPENROUTER_API_KEY`) y **Ollama** (`OLLAMA_BASE_URL`), con límites configurables (`AI_MAX_OUTPUT_TOKENS`, `AI_TIMEOUT_MS`, `AI_MAX_HISTORY_MESSAGES`, `AI_MAX_INPUT_CHARS`). Sin API Key configurada responde HTTP `503` sin simular respuestas.
   - `chat.knowledge.ts`: consulta el catálogo activo real (`catalog.repository.ts`), detecta presupuestos en COP y perfiles de uso (`gaming`, `trabajo`/programación, `diseño`/edición, `estudio`, `oficina`), evalúa compatibilidad real con `compatibility()` cuando el usuario adjunta selección del constructor y calcula propuestas verificadas con `seleccionarBuildLocal()`.
   - `chat.repository.ts` y `chat.service.ts`: aislamiento estricto por `userId`, recorte de historial para control de costos y guardado transaccional.
   - `chat.routes.ts`: montado en `/api/chat` con `GET /status`, `GET/POST /conversations`, `GET/DELETE /conversations/:id`, `POST /messages` y `POST /conversations/:id/messages`, protegidos por sesión, CSRF/Origin, `Cache-Control: no-store` y rate limit específico de 20 consultas por 15 minutos.

3. **Interfaz y correcciones del frontend (`frontend/`):**
   - `src/pages/Chat/ChatPage.tsx`, `chat.css` y `src/services/chat.ts`: historial lateral, creación y eliminación de conversaciones, envío con `Enter` (`Shift+Enter` salto de línea), estado de carga/pensando, prompts sugeridos, opción de adjuntar selección y presupuesto del constructor, aviso claro cuando falta API Key o sesión y diseño responsive.
   - `src/routes/navigation.ts` y `src/routes/AppRouter.tsx`: habilitada ruta `#/ai` (`Asistente IA`), corrección de acceso a `ref` durante renderizado y actualización funcional de `accounts`.
   - `src/pages/Builder/BuilderPersisted.tsx`: botón conectado a `POST /api/v1/builds/generate` para generar configuraciones automáticas reales según presupuesto y perfil.
   - `src/pages/Admin/AdminPage.tsx`: paginación completa >100 componentes y limpieza de especificaciones tipo lista.
   - `src/pages/Profile/ProfilePage.tsx`: muestra el formulario de creación de contraseña Google o los cambios de correo/contraseña según `user.hasPassword`.
   - `tsconfig.app.json`: activado `"strict": true`.

4. **Correcciones transversales de backend, seguridad y despliegue:**
   - `src/app.ts`: montaje de `/api/chat`, protección de `POST /api/recommendations` con `requireUser`, paginación SQL real en `GET /api/components` (`queryComponentsPage` en `catalog.repository.ts`).
   - `src/services.ts`: cota de iteraciones (`50_000`) en `recommend()`.
   - `src/validation.ts`: validación de protocolo `http:`/`https:` y rutas relativas seguras en `Component.image`.
   - `src/modules/catalog/catalog.presenter.ts` y `backend/Dockerfile`: resolución dual de `api/ejemplos/catalogo-verificado.json` en `src/` y `dist/`, copiado en imagen Docker y `ENV NODE_ENV=production`.
   - `src/modules/auth/{session.ts, auth.routes.ts, email-verification.ts}`: respeto de `COOKIE_SECURE`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` y exposición de `hasPassword` en `userFor()`.
   - `src/server.ts`: purga periódica cada 30 min de `Session`, `EmailVerification` y `GoogleReauthProof` vencidos.
   - `src/modules/migration-bridge/accounts.ts` y `migration-audit/builds-audit.ts`: asignación de `USER`+`ADMIN` y validación de hashes en `accounts.ts`; alineación `trim()` en `builds-audit.ts`.
   - `scripts/backup-mysql-local.mjs`: respaldo alternativo mediante `docker exec` cuando no exista `mysqldump.exe` local.
   - `backend/.env.example`, `docker-compose.mysql.yml`, `backend/compose.yaml`, `frontend/nginx.conf` (headers CSP/seguridad y `X-Forwarded-*`) y `.github/workflows/ci.yml`.

## 2. Variables necesarias para activar el asistente IA

Configura al menos una de las siguientes en `backend/.env.mysql` (o en las variables del entorno Docker):

- **Google Gemini (recomendado):** `GEMINI_API_KEY` (opcional `GEMINI_MODEL`, por defecto `gemini-2.5-flash`).
- **OpenAI:** `OPENAI_API_KEY` (opcional `OPENAI_MODEL`, por defecto `gpt-4o-mini`).
- **Groq:** `GROQ_API_KEY` (opcional `GROQ_MODEL`, por defecto `llama-3.3-70b-versatile`).
- **OpenRouter:** `OPENROUTER_API_KEY` (opcional `OPENROUTER_MODEL`).
- **Ollama local:** `OLLAMA_BASE_URL` (ejemplo `http://127.0.0.1:11434`, opcional `OLLAMA_MODEL`).
- **Opcionales de control:** `AI_PROVIDER`, `AI_MAX_OUTPUT_TOKENS` (700), `AI_TIMEOUT_MS` (25000), `AI_MAX_HISTORY_MESSAGES` (12).

## 3. Pendientes que requieren acción o autorización externa

- **Renombrar `backend/.env.msql` → `backend/.env.mysql`** (eliminando la entrada duplicada `SMTP_PASSWORD`) o crear `backend/.env.mysql` válido desde `backend/.env.example` y retirar las variables obsoletas de SQL Server en `backend/.env`.
- **Autorizar y ejecutar la consolidación de migraciones en la base oficial** (previo respaldo verificado de `pcdex-mysql_pcdex-mysql-data` con Docker Desktop encendido), retirando las 6 migraciones del linaje antiguo una vez confirmado que no hay datos externos de `main` por migrar.
- **Configurar una API Key real de proveedor de IA** en el entorno para habilitar respuestas de lenguaje natural en producción.
- **Pruebas condicionadas a Docker Desktop:** `auth.integration.ts`, `profile.integration.ts` y `credentials.integration.ts` validan el hostname interno `pcdex-pass-db-<hex>` de Docker; requieren Docker Desktop en ejecución para correr sin cambios en su guardia.
