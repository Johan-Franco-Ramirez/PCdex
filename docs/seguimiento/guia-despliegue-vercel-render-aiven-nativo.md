# Guía operativa de despliegue nativo — Vercel, Render y MySQL externo (Aiven)

**Fecha:** 9 de diciembre de 2026  
**Rama de referencia:** `correcciones/plan-mejoramiento`  
**Commit base:** `b7e7a8b824cf98875ec48ce7d1b45463bc79477b`  
**Arquitectura:** Frontend en **Vercel** + Backend **Node.js nativo** en **Render** (sin Docker) + **MySQL externo (Aiven)** + **Google Gemini** exclusivo.

> **Advertencia de seguridad:** Esta guía no almacena ni solicita contraseñas, tokens, claves API ni cadenas `DATABASE_URL` reales. Configura cada secreto directamente en los paneles privados de Render y Vercel. Nunca subas archivos `.env` ni `.env.mysql` al repositorio.

---

## 1. Creación de la base de datos MySQL en Aiven (o proveedor MySQL autorizado)

1. Crea un servicio **MySQL 8** en tu cuenta de Aiven (plan gratuito disponible, o reutiliza una instancia de desarrollo autorizada distinta de producción).
2. Espera a que el servicio alcance estado `RUNNING` y descarga el certificado CA de Aiven (`ca.pem`) desde la consola de Aiven si deseas verificación estricta con `sslcert`.
3. Obtén el URI de conexión de MySQL (formato `mysql://USUARIO:CLAVE@HOST:PUERTO/defaultdb?sslaccept=strict`).
4. **Control de acceso de red:** mientras ejecutas la inicialización desde tu equipo y conectas Render Free (cuyas IP de salida son dinámicas por región), revisa las reglas de firewall en Aiven antes de restringir el acceso únicamente a los rangos de salida de Render.

---

## 2. Inicialización segura de MySQL (solo sobre una base nueva y vacía)

> **Protección de migraciones:** El repositorio conserva dos historiales de migración (`20261111*` y `20261112*`). **Nunca** ejecutes `prisma migrate dev`, `prisma migrate reset` ni `prisma db push`, y **nunca** inicialices sobre una base con usuarios o ensambles existentes sin un respaldo `mysqldump` verificable.

1. **Comprobar primero en solo lectura que la base destino tiene `0` tablas:**
   ```powershell
   $env:DATABASE_URL="mysql://USUARIO:CLAVE@HOST:PUERTO/BASE?sslaccept=strict"
   node --input-type=module -e "import { PrismaClient } from '@prisma/client'; const p = new PrismaClient(); console.log(await p.\$queryRawUnsafe('SHOW TABLES')); await p.\$disconnect();"
   ```
   *(Ejecutar desde `backend/`. Debe devolver `[]` antes de continuar.)*

2. **Aplicar únicamente las 14 migraciones versionadas revisadas mediante el wrapper seguro:**
   ```powershell
   npm run db:deploy --prefix backend
   ```
   *(Internamente ejecuta `tsx scripts/run-prisma-safely.ts deploy`, que valida las 14 carpetas permitidas y rechaza DDL destructivos.)*

3. **Cargar categorías, roles y los 72 componentes verificados:**
   ```powershell
   npm run import:json --prefix backend -- api/ejemplos/catalogo-verificado.json
   ```

4. **Verificar conteos en solo lectura:**
   ```powershell
   node --input-type=module -e "import { PrismaClient } from '@prisma/client'; const p = new PrismaClient(); console.log({ categories: await p.category.count(), roles: await p.role.count(), components: await p.component.count(), users: await p.user.count() }); await p.\$disconnect();"
   ```
   *(Esperado en base nueva: `categories: 8`, `roles: 2`, `components: 72`, `users: 0`.)*

5. **Limpiar la variable temporal de tu sesión PowerShell:**
   ```powershell
   Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
   ```

> **Nota sobre consentimiento legal (`UserLegalConsent`):** La versión actual valida y registra el consentimiento en el servidor dentro de la sesión (`SqlSessionStore`, tabla `Session`), devolviendo `persistedInDatabase: false` de forma transparente. No requiere tablas adicionales para funcionar ni bloquea el arranque en MySQL.

---

## 3. Creación del Web Service nativo en Render (`render.yaml`)

El archivo [`render.yaml`](../../render.yaml) en la raíz del repositorio define el servicio nativo sin usar Docker:

- **Tipo:** `Web Service`
- **Runtime:** `Node` *(no seleccionar Docker)*
- **Plan:** `Free`
- **Root Directory:** `backend`
- **Branch:** `correcciones/plan-mejoramiento`
- **Build Command:** `npm ci --include=dev && npm run prisma:generate && npm run build`
- **Start Command:** `npm run start`
- **Health Check Path:** `/health/ready`

Si creas el servicio manualmente desde el panel web de Render (sin Blueprint) o tras autorizar `git push`, asigna exactamente esos parámetros y las variables de la sección siguiente.

---

## 4. Variables de entorno del backend en Render

Para secretos locales en PowerShell (mínimo 32 caracteres aleatorios, genera uno distinto para cada clave):

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

| Variable | Valor requerido en Render | Obligatoria | Observación |
| --- | --- | :---: | --- |
| `NODE_VERSION` | `24.15.0` | Sí | Alinea el runtime con Node 24 LTS |
| `NODE_ENV` | `production` | Sí | Activa cookies seguras y exigencia de Turnstile |
| `HOST` | `0.0.0.0` | Sí | Requerido por `backend/src/server.ts` para escuchar tráfico externo |
| `TRUST_PROXY` | `1` | Sí | Necesario detrás del proxy TLS de Render/Vercel |
| `COOKIE_SECURE` | `true` | Sí | Exige HTTPS para la cookie `pcdex.sid` (`HttpOnly`, `SameSite=Lax`) |
| `DATABASE_URL` | `mysql://...` (Aiven TLS) | Sí | Nunca usar credenciales locales ni exponerlas |
| `SESSION_SECRET` | Secreto aleatorio >= 64 hex | Sí | No regenerar si ya existen sesiones activas |
| `EMAIL_CODE_SECRET` | Secreto aleatorio >= 64 hex | Sí | Validado al arranque por `backend/src/config/env.ts` |
| `TOTP_ENCRYPTION_KEY` | Secreto aleatorio >= 64 hex | Sí | Requerido para cifrado TOTP (`admin`/2FA). No rotar sin respaldo |
| `FRONTEND_ORIGIN` | `https://<dominio-vercel>` | Sí *(actualizar tras Preview)* | Origen HTTPS exacto de Vercel (sin barra final) |
| `CORS_ORIGIN` | `https://<dominio-vercel>` | Sí *(actualizar tras Preview)* | Debe coincidir con `FRONTEND_ORIGIN` |
| `FRONTEND_URL` | `https://<dominio-vercel>` | Sí *(actualizar tras Preview)* | Usado por `captcha.service.ts` para validar hostname Turnstile |
| `AI_PROVIDER` | `gemini` | Sí | Proveedor exclusivo sin fallback a Ollama/OpenAI/Groq/OpenRouter |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Sí | Modelo estable configurado |
| `GEMINI_API_KEY` | Clave privada de Google AI Studio | Para chat IA | Si falta, el chat responde HTTP `503` controlado y el constructor sigue operativo |
| `TURNSTILE_REQUIRED` | `true` | Sí | En producción siempre es obligatorio |
| `TURNSTILE_TEST_MODE` | `false` | Sí | Nunca usar claves ni modo de prueba en producción |
| `AUTH_CAPTCHA_EXPANDED` | `true` | Sí | Mantiene verificación única por acción (`login`, `register`, `recovery`, `google`) |
| `TURNSTILE_SITE_KEY` | Clave pública de Cloudflare Turnstile | Sí | Debe corresponder al dominio Vercel |
| `TURNSTILE_SECRET_KEY` | Clave privada de Cloudflare Turnstile | Sí | Solo en backend |
| `GOOGLE_CLIENT_ID` | Client ID OAuth Web | Para Google OAuth | Opcional mientras no se habilite Google Login |
| `GOOGLE_CLIENT_SECRET` | Client Secret OAuth Web | Para Google OAuth | Solo en backend |
| `GOOGLE_REDIRECT_URI` | `https://<dominio-vercel>/api/auth/google/callback` | Para Google OAuth | Debe coincidir exactamente con Google Cloud Console |
| `REQUIRE_EMAIL_VERIFICATION` | `false` (o `true` con SMTP) | Sí | Activar `true` solo tras validar `SMTP_USER` y `SMTP_PASSWORD` |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` | `smtp.gmail.com` / `465` / `true` | Si usa correo | Acompañado de `SMTP_USER` y `SMTP_PASSWORD` |

*(Nota temporal al iniciar Render por primera vez antes de tener la URL de Vercel Preview: puedes colocar provisionalmente `https://<tu-servicio>.onrender.com` en `FRONTEND_ORIGIN`, `CORS_ORIGIN` y `FRONTEND_URL` para que `env.ts` valide el arranque y `/health/ready` responda HTTP 200; inmediatamente después de obtener la URL de Vercel Preview, sustitúyela por `https://<tu-preview>.vercel.app`.)*

---

## 5. Integración con Vercel Preview (`frontend/vercel.json`)

1. [frontend/vercel.json](../../frontend/vercel.json) reenvía `/api`, `/api/(.*)`, `/health` y `/health/(.*)` hacia `${RENDER_URL}` con `x-vercel-enable-rewrite-caching: 0`.
2. **No definas `VITE_API_URL`** en Vercel: dejándola vacía, el navegador envía las peticiones al mismo origen (`https://<tu-preview>.vercel.app/api/...`), manteniendo `SameSite=Lax`, CSRF (`Origin` + `X-CSRF-Token`) y la cabecera CSP `connect-src 'self'`.
3. En Vercel, configura la variable `RENDER_URL` (para `preview` y `production`) con la URL HTTPS real de Render **sin barra final** (ejemplo: `https://pcdex-backend.onrender.com`).
4. Despliega primero **vista previa** (`vercel --yes` desde `frontend/`), valida las pruebas y solo ejecuta `vercel --prod` tras autorización expresa.

---

## 6. Configuración externa (Google OAuth, Cloudflare Turnstile y Google Gemini)

- **Google Cloud Console (Cliente OAuth Web):**
  - **Orígenes JavaScript autorizados:** `https://<dominio-vercel>`
  - **URI de redireccionamiento autorizados:** `https://<dominio-vercel>/api/auth/google/callback`
- **Cloudflare Turnstile:**
  - Agrega el hostname de Vercel (`<dominio-vercel>`) en **Hostname Management** del widget Turnstile (nunca uses claves de prueba en producción).
- **Google Gemini:**
  - Verifica que `GEMINI_API_KEY` sea válida en Render y confirma `GET https://<dominio-vercel>/api/chat/status` devuelve `"configured": true`, `"provider": "gemini"`, `"model": "gemini-2.5-flash"`.

---

## 7. Procedimiento de rollback antes de publicar producción

- **Rollback en Render:** desde el panel de Render → *Events / Deploys* → seleccionar el último despliegue estable previo → **Rollback to this deploy** (confirmando que el esquema MySQL sigue siendo compatible porque no se aplicaron migraciones destructivas).
- **Rollback en Vercel:** ejecutar `vercel rollback <url-o-id-despliegue-anterior> --scope <tu-scope>` o promover el despliegue previo desde el historial de Vercel Dashboard.
- **Lista mínima antes de `vercel --prod`:**
  1. `/health/ready` en HTTP 200 desde el dominio Vercel.
  2. `/api/components` devuelve los 75 componentes desde MySQL real.
  3. `/api/auth/session` entrega cookie `Secure`, `HttpOnly`, `SameSite=Lax` y token CSRF válido.
  4. Generación automática y mixta verificada contra el backend real + auto-scroll sin saltos.
  5. Sin claves privadas en `frontend/dist` ni en Git.
