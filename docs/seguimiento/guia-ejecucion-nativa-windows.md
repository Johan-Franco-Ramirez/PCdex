# Guía de ejecución nativa de PCdex en Windows (sin Docker)

Esta guía describe cómo clonar, configurar, ejecutar y probar PCdex directamente en Windows utilizando herramientas nativas, **sin depender de Docker Desktop, Docker Engine ni contenedores**.

> **Advertencia crítica sobre datos y migraciones:** El repositorio conserva dos historiales de migración sin conciliar (`20261111*` y `20261112*` en `backend/prisma/migrations/`). Los comandos habituales de modificación estructural (`prisma:migrate`, `db:push`, `migrate dev`, `migrate reset`, `db push`) están bloqueados intencionalmente para proteger bases existentes. **No ejecutes migraciones ni scripts de carga sobre una base existente sin haber verificado su contenido y contar con un respaldo SQL recuperable.**

---

## 1. Requisitos de software nativo

Instala únicamente desde sus sitios oficiales:

1. **Git para Windows** (`git --version`)
2. **Node.js 24 LTS o superior** (`node --version`, `npm --version`)
3. **MySQL Server 8.0 / 8.4** instalado como servicio nativo de Windows (ej. servicio `MySQL80` escuchando en `127.0.0.1:3306`)
4. *(Opcional, según configuración del backend)* Clave privada de **Google Gemini API** configurada exclusivamente en el servidor (`GEMINI_API_KEY`). *(En este entorno no se utiliza Docker ni Ollama como proveedor activo.)*

## 2. Clonación del repositorio

```powershell
git clone https://github.com/Johan-Franco-Ramirez/PCdex.git
cd PCdex
git fetch origin --tags
```

## 3. Selección de rama

```powershell
git switch --track origin/correcciones/plan-mejoramiento
git switch -c correcciones/plan-mejoramiento-nativo
```

## 4. Instalación de dependencias

Desde la raíz del repositorio (o del worktree):

```powershell
npm ci --prefix backend
npm ci --prefix frontend
```

## 5. Configuración de MySQL nativo

1. Verifica que el servicio nativo de Windows esté activo en loopback (`127.0.0.1:3306`):
   ```powershell
   sc.exe query MySQL80
   ```
2. Utiliza una base de datos aislada de desarrollo (por ejemplo `pcdex_dev`) y un usuario con privilegios limitados sobre ese esquema (distinto de `root`), accesible solo en `127.0.0.1`.
3. Nunca conectes el entorno de desarrollo contra la base de producción.

## 6. Configuración de Prisma

Genera únicamente el cliente TypeScript de Prisma (no modifica la base de datos):

```powershell
npm run prisma:generate --prefix backend
```

## 7. Advertencia sobre migraciones

- No ejecutes `npx prisma migrate dev`, `npx prisma migrate reset` ni `npx prisma db push`.
- El wrapper `backend/scripts/run-prisma-safely.ts` valida el historial en `backend/scripts/migration-safety.ts` antes de permitir `npm run db:deploy --prefix backend`.
- Aplica migraciones únicamente sobre una base nueva vacía o tras obtener un respaldo recuperable y autorización del equipo.

## 8. Variables de entorno privadas

1. Copia `backend/.env.example` a `backend/.env` (archivo excluido de Git) y configura tus credenciales privadas:
   - `NODE_ENV=development`
   - `HOST=127.0.0.1`
   - `PORT=3000`
   - `FRONTEND_ORIGIN=http://localhost:5173`
   - `CORS_ORIGIN=http://localhost:5173`
   - `FRONTEND_URL=http://localhost:5173`
   - `COOKIE_SECURE=false`
   - `DATABASE_URL=mysql://USUARIO_DEV:CLAVE_DEV@127.0.0.1:3306/pcdex_dev`
   - `SESSION_SECRET=` *(al menos 32 caracteres aleatorios)*
   - `EMAIL_CODE_SECRET=` *(al menos 32 caracteres aleatorios)*
   - `TOTP_ENCRYPTION_KEY=` *(al menos 32 caracteres aleatorios si usas TOTP/admin)*
   - Google OAuth (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI=http://localhost:5173/api/auth/google/callback`)
   - Turnstile (`TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`, `TURNSTILE_REQUIRED`, `TURNSTILE_TEST_MODE`)
   - Correo SMTP (`SMTP_USER`, `SMTP_PASSWORD`, `REQUIRE_EMAIL_VERIFICATION`)
   - Proveedor de IA (ver sección 11).
2. En `frontend/.env` (opcional, a partir de `frontend/.env.example`), si usas el proxy de Vite (`frontend/vite.config.ts`) no necesitas exponer una URL distinta para `/api`. Si conectas directo sin proxy, define `VITE_API_URL=http://localhost:3000`.
3. Nunca subas archivos `.env` a Git ni imprimas sus valores.

## 9. Inicio del backend

En la Terminal 1 (desde la raíz):

```powershell
npm run dev --prefix backend
```

Esto ejecuta `tsx watch src/server.ts` y expone Express en `http://127.0.0.1:3000`.

## 10. Inicio del frontend

En la Terminal 2 (desde la raíz):

```powershell
npm run dev --prefix frontend
```

Esto inicia Vite en `http://localhost:5173` con proxy automático de `/api` y `/health` hacia `http://127.0.0.1:3000`.

También puedes utilizar el script auxiliar `.\scripts\iniciar-nativo.ps1` para abrir ambos servicios en ventanas independientes de PowerShell sin usar Docker.

## 11. Configuración exclusiva de Google Gemini para el asistente IA

En esta rama de mejoras, el asistente IA del backend (`backend/src/modules/chat/chat.providers.ts`) está configurado para operar **exclusivamente con Google Gemini**, sin fallback automático hacia Ollama, OpenAI, Groq u OpenRouter:

1. Configura únicamente en el archivo privado del backend (`backend/.env` o `.env.mysql`, nunca en `frontend/.env` ni variables `VITE_*`):
   ```env
   AI_PROVIDER=gemini
   GEMINI_API_KEY=TU_CLAVE_PRIVADA_EN_SERVIDOR
   GEMINI_MODEL=gemini-2.5-flash
   ```
2. Reinicia el backend para aplicar las variables.
3. Comprueba el estado público sin exponer secretos desde el frontend (`#/ai`) o consultando `GET /api/chat/status`.
4. Si `GEMINI_API_KEY` aún no está configurada, el backend responde HTTP `503` controlado y la interfaz muestra el aviso temporal mientras el **constructor determinista** continúa funcionando con normalidad.
5. Si `AI_PROVIDER` apunta a otro valor (`ollama`, `openai`, `groq`, `openrouter`), el servidor rechaza la configuración con HTTP `503` sin realizar cambios silenciosos de proveedor.

## 12. URLs locales

- **Frontend (Vite):** `http://localhost:5173/#/home`
- **Asistente IA:** `http://localhost:5173/#/ai`
- **Constructor:** `http://localhost:5173/#/builder`
- **Términos y Condiciones:** `http://localhost:5173/#/terms`
- **Política de Privacidad:** `http://localhost:5173/#/privacy`
- **Backend API:** `http://127.0.0.1:3000/api/...`
- **Salud API:** `http://127.0.0.1:3000/health` y `http://127.0.0.1:3000/health/ready`

## 13. Pruebas automatizadas

Pruebas que no requieren conexión a una base de datos de producción:

```powershell
npm run typecheck --prefix backend
npm run build --prefix backend
npm test --prefix backend
npm run test:unit:all --prefix backend
npm run test:api:v1 --prefix backend
npm run lint --prefix frontend
npm run build --prefix frontend
npm test --prefix frontend
npm run test:store-links --prefix frontend
```

*(Si ejecutas `test:api:v1` o `tests/captcha-auth-flow.test.mjs` sin `backend/.env`, exporta únicamente en la sesión actual valores ficticios para `DATABASE_URL` y `EMAIL_CODE_SECRET`.)*

## 14. Solución de errores frecuentes

- **`Error: Environment variable not found: DATABASE_URL`:** falta `backend/.env` o la variable `DATABASE_URL` en el proceso.
- **Error de CORS o CSRF `403` en navegador:** comprueba que `FRONTEND_ORIGIN`, `CORS_ORIGIN` y `FRONTEND_URL` apunten exactamente a `http://localhost:5173` y recarga la sesión (`GET /api/auth/session`).
- **Google OAuth devuelve `redirect_uri_mismatch`:** registra `http://localhost:5173` como origen autorizado y `http://localhost:5173/api/auth/google/callback` como URI de redirección en Google Cloud Console.
- **Chat IA responde HTTP `503`:** falta `GEMINI_API_KEY` privada en el backend o `AI_PROVIDER` tiene un valor distinto de `gemini`. El constructor determinista sigue operando sin depender de Gemini.
- **Bloqueo al intentar migrar:** no fuerces migraciones; revisa el estado de la base en solo lectura y realiza respaldo previo.

## 15. Detención de los servicios

En cada terminal abierta (`backend` y `frontend`), presiona `Ctrl + C` para detener limpiamente Express y Vite. Si iniciaste ventanas separadas con `scripts/iniciar-nativo.ps1`, cierra ambas ventanas o detén esos procesos `node`/`tsx` específicos.
