# Diagnóstico de arranque y verificación local — 2 de diciembre de 2026

## Arranque

Docker Desktop estaba cerrado. Se inició y se levantó el stack con `docker compose --env-file backend/.env.mysql -f docker-compose.mysql.yml --profile app up -d --build --wait`. El primer `up` sin perfil solo dejó MySQL activo; luego se habilitó el perfil `app` para iniciar backend y frontend. Al finalizar, `pcdex-db`, `backend` y `frontend` aparecieron `healthy`. Frontend escucha en `127.0.0.1:8081` y MySQL en `127.0.0.1:3307`.

No se aplicaron migraciones, no se borraron volúmenes y no se recreó la base. Compose reutilizó el volumen persistente `pcdex-mysql_pc...`.

## Verificaciones completadas

- `GET /` desde el host: HTTP 200.
- `GET /health/ready`: `ready`; consulta de base correcta.
- `GET /api/components?limit=100&page=1`: 75 componentes.
- Configuración pública de CAPTCHA: HTTP 200, habilitado y obligatorio; hay una site key configurada. No se leyó ni mostró el secreto.
- `npm --prefix backend test`: 3/3 pruebas pasaron (catálogo/reglas/presupuestos, recomendador y criptografía/TOTP).
- `npm --prefix frontend test`: pasó el dominio/navegación y las comprobaciones simuladas de cliente API, sesión/CSRF, servicios de cuenta y la interfaz Google.
- Comprobación después de Playwright: los tres contenedores seguían `healthy`; el servidor Vite de prueba ya no escuchaba en 5173.

## Verificación no concluyente

Se intentó `npm --prefix frontend run test:e2e`. El proceso no entregó resumen tras más de tres minutos y se interrumpió. No se concluye aprobado ni fallido. El escenario de IA real exige `E2E_ALLOW_DATA_WRITES=true`, un entorno de pruebas aislado y un proveedor configurado; el recorrido real con administrador requiere variables de prueba adicionales. No se usaron cuentas reales, no se verificó el CAPTCHA interactivo, TOTP, OAuth Google, envío de correo ni chatbot con proveedor real.

## Estado Git y seguridad de datos

Antes de iniciar había numerosos cambios locales sin commit. Se conservaron. Este diagnóstico no aplicó migraciones, no ejecutó pruebas que escriban en la base y no eliminó datos. No se hizo commit, push ni merge.

## Resultado

PCdex está corriendo localmente y frontend, backend y MySQL responden saludables. Las comprobaciones HTTP, suites locales y algunos flujos simulados pasaron. La autenticación interactiva y los proveedores externos necesitan validación manual con las cuentas y tokens autorizados del usuario; por tanto, la evidencia no equivale a certificar todas las funciones de extremo a extremo.
