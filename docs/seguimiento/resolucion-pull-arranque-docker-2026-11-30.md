# Resolución del pull y arranque Docker — 30 de noviembre de 2026

## Alcance

Se integró la actualización remota hasta `2c8e8bb` en la rama local `main`, conservando los cambios locales del constructor automático/mixto. Se aplicaron las migraciones autorizadas y se levantó el proyecto con Docker. No se creó commit ni se hizo push.

## Git y conflictos

- Referencias observadas: `main` partía de `f6d3459` y `origin/main` avanzó a `2c8e8bb`.
- Antes del fast-forward, todo el trabajo local rastreado y no rastreado se guardó en un stash. Luego se reaplicó sin eliminar el respaldo.
- Se combinaron las modificaciones en Compose, generación de ensambles, UI/pruebas del constructor, Playwright y seguimiento. El constructor mantiene los modos manual, automático y mixto, comparte perfil con el asistente IA y conserva la visualización de imágenes.
- `backend/scripts/migration-safety.ts` ahora reconoce la migración aditiva de conversaciones `202611280001_chatbot_conversaciones`, revisada en esta intervención. No se encontraron operaciones `DROP`, `TRUNCATE` o `RENAME` en el conjunto de migraciones.
- El stash local sigue disponible. Los archivos de la resolución están preparados en el índice donde Git lo requiere para cerrar conflictos, pero no hay commit ni push.

## MySQL y migraciones

- Se inició solo el servicio MySQL existente. Se confirmó que monta `pcdex-mysql_pcdex-mysql-data`; no se eliminaron ni recrearon volúmenes.
- Antes de migrar se comprobó que el esquema `pcdex` tenía cero tablas. Se creó un respaldo SQL privado fuera del repositorio y se probó su restauración en un contenedor MySQL efímero, aislado y sin volumen persistente. La restauración recuperó correctamente el estado vacío.
- Respaldo local: `C:\Users\Ronny\AppData\Local\Temp\pcdex-respaldo-20261130-172128.sql` (1.548 bytes). SHA-256: `80AE43D9F877A49FC4B6876573B0014BEB5109463F82D2A64E10ACBC65FCE6AB`. No incluye valores de configuración.
- La suite `backend/scripts/test-mysql-isolated.mjs` aplicó desde cero las 13 migraciones en MySQL temporal y pasaron las pruebas de chat, SQL y cuentas/perfil/favoritos.
- Se aplicaron las mismas 13 migraciones a MySQL normal con `node --env-file=.env.mysql --import tsx scripts/run-prisma-safely.ts deploy`.
- La comparación de solo lectura del catálogo encontró cero registros en la base y 75 en la fuente documentada, sin diferencias. Se cargaron transaccionalmente los 75 componentes, categorías y roles con `restore-reviewed-catalog.ts --apply`; la comparación posterior indicó 75/75 y cero diferencias.

## Docker y comprobación integrada

Se ejecutó:

```text
docker compose --env-file backend/.env.mysql -f docker-compose.mysql.yml --profile app up -d --build --wait
```

Se reconstruyeron las imágenes de backend y frontend. Al terminar, MySQL, backend y frontend quedaron `healthy`. Se comprobó a través de `http://127.0.0.1:8081`:

- `/`: HTTP 200.
- `/health/ready`: `ready`.
- `/api/components?limit=100&page=1`: `success=true`, 75 elementos y total 75.
- `/api/chat/status`: HTTP 200. El proveedor IA no está configurado (`configured=false`); la UI y rutas están presentes, pero no se probó una conversación con un modelo.

## Pruebas

- Backend: `typecheck`, `build` y pruebas unitarias: pasaron.
- Backend API/generación: 6/6 pruebas simuladas pasaron al permitir el servidor HTTP de prueba local.
- MySQL aislado: 13/13 migraciones y pruebas de integración de chatbot, base, sesión, MFA, cuenta, perfil y favoritos: pasaron.
- Frontend: `build`, `lint` y pruebas: pasaron.
- Playwright: la prueba focalizada del constructor automático/mixto pasó (1/1) usando API simulada. El recorrido completo que incluye asistente IA se interrumpió tras quedar prolongado sin emitir resultados; ese flujo completo no queda validado aquí.
- Compose se validó sin imprimir variables ni credenciales.

## Pendientes y límites

- Configurar un proveedor IA en la configuración privada si se quiere conversar con un modelo; no se imprimieron ni modificaron claves.
- Ejecutar el recorrido completo del chatbot con un proveedor accesible y validar inicio de sesión/cuentas reales de prueba.
- Los cambios locales siguen sin commit/push. No se modificó Jira.
