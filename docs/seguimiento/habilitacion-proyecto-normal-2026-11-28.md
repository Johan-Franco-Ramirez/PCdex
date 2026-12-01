# Habilitación del proyecto normal — 28 de noviembre de 2026

## Alcance

Se habilitó la copia normal de PCdex desde `backend/compose.yaml`, usando el volumen MySQL ya existente `backend_mysql-data`. La autorización del usuario cubrió el arranque y la migración ensayada. No se publicó ningún cambio en Git.

## Respaldo y migración

- Antes del cambio se creó fuera del repositorio un respaldo privado de MySQL y se verificó restaurándolo en el volumen independiente del entorno aislado.
- La copia restaurada conservó las tablas de la versión anterior y permitió ensayar el conjunto de migraciones de la versión integrada. No se usaron `down -v`, `migrate reset`, `db push --accept-data-loss` ni comandos de borrado.
- En la base normal, Prisma aplicó seis migraciones pendientes del historial local: `202611120001_mysql_initial`, `202611180001_google_identity` y las cuatro migraciones `20261125000x` de favoritos, reautenticación Google, contraseña opcional y versión de credenciales. Las seis migraciones anteriores ya aplicadas permanecieron intactas.
- Se importó el catálogo validado desde `backend/api/ejemplos/catalogo-verificado.json`: 75 componentes. El importador no ejecuta `seed()` para evitar añadir los 40 registros de demostración o interferir con los IDs del catálogo.

## Correcciones necesarias para Docker

`backend/compose.yaml` no entregaba al proceso API los secretos de sesión y cifrado TOTP que sí requiere el código. Se añadieron referencias a `SESSION_SECRET` y `TOTP_ENCRYPTION_KEY` desde el archivo privado de entorno, junto con `FRONTEND_ORIGIN` y `REQUIRE_EMAIL_VERIFICATION`.

La API escuchaba por defecto en `127.0.0.1` dentro del contenedor, por lo que Nginx recibía 502 aunque el chequeo local de la API pasara. Compose ahora define `HOST=0.0.0.0` para el contenedor y usa el origen local del frontend en el puerto 8081 como valor predeterminado de CORS.

Para permitir solo las migraciones revisadas de ambos historiales coexistentes, `backend/scripts/migration-safety.ts` contiene una lista permitida fija y rechaza carpetas desconocidas u operaciones destructivas revisadas; `backend/scripts/run-prisma-safely.ts` conserva bloqueados `db push` y `migrate dev`. La prueba de protección de migraciones se ejecutó en un contenedor aislado y pasó.

## Verificación observada

- `docker compose config -q`: correcto, sin imprimir configuración ni secretos.
- Construcción de las imágenes backend, migrador y frontend: correcta.
- MySQL y API: contenedores saludables; frontend: contenedor activo (Compose no define healthcheck para frontend).
- `http://127.0.0.1:8081/`: HTTP 200.
- `http://127.0.0.1:3000/health/ready`: estado `ready`.
- `http://127.0.0.1:8081/api/components?limit=100&page=1`: `success=true`, 75 componentes.
- Detalle del primer componente: HTTP 200.

Google y correo no se validaron con proveedores reales en esta intervención. No se creó una cuenta de prueba ni se probó registro, inicio de sesión, favoritos o guardado de ensambles con usuario real. La verificación acredita que el frontend llega a la API y que el catálogo persistido responde, no que todas las funciones del producto estén completas.

## Cómo usarlo

Desde la carpeta `backend`:

```powershell
docker compose --env-file .env.mysql -f compose.yaml up -d --build --wait
docker compose --env-file .env.mysql -f compose.yaml ps
docker compose --env-file .env.mysql -f compose.yaml stop
```

La web se abre en `http://localhost:8081`. No usar `docker compose down -v`: eliminaría el volumen de datos.

## Cambios locales y pendientes

Los cambios permanecen en la carpeta local y no se hizo commit, push ni merge. Git reportó modificaciones en `backend/compose.yaml`, `backend/scripts/import-json.ts`, `backend/scripts/migration-safety.ts`, `backend/scripts/run-prisma-safely.ts` y `backend/tests/migration-safety.test.ts`; esta documentación también se añadió localmente.

Pendiente: revisar las alertas de npm ya registradas, probar los recorridos autenticados de extremo a extremo y acordar qué migraciones y ajustes se compartirán con el equipo. La copia aislada se detuvo sin eliminar sus volúmenes.

## Corrección del cierre de sesión — 29 de noviembre de 2026

Al reportarse que el botón no cerraba sesión, se comprobó que el `.env.mysql` local define `APP_ORIGIN=http://localhost:8081` pero también conserva `FRONTEND_ORIGIN=http://localhost:5173`. El Compose pasaba esta última al API. El middleware compara el encabezado `Origin` de cada escritura con `FRONTEND_ORIGIN`, por lo que las solicitudes desde la web normal en 8081 eran rechazadas como origen no autorizado.

Se cambió el mapeo de Compose para derivar `FRONTEND_ORIGIN` de `APP_ORIGIN`, se reconstruyó la API y se confirmó el valor efectivo `http://localhost:8081`. Con una sesión temporal anónima, el endpoint `POST /api/auth/logout` respondió HTTP 200, confirmó `loggedOut=true` y una consulta posterior creó una sesión anónima. No se usaron credenciales ni se modificó una cuenta; el frontend y la API permanecieron activos.

Al abrir la página en `http://localhost:8081`, actualizarla y volver a pulsar **Cerrar sesión** debe funcionar. La prueba ejercitó el endpoint con el origen real, pero no automatizó el clic del navegador ni validó otras cuentas autenticadas. El mismo desajuste afectaba potencialmente otras operaciones de escritura, no solo el logout.
