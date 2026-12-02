# Auditoría de preparación de PCdex para despliegue — 2 de diciembre de 2026

## Dictamen

**Estado: apto para desarrollo local; no listo para publicación pública.** La interfaz, API y MySQL funcionan en Docker local y la pantalla de login carga Turnstile. Faltan decisiones y ajustes de entorno de producción, el CAPTCHA usa claves de prueba y la configuración Compose actual está ligada a localhost. Este documento es una auditoría de preparación, no una auditoría formal de seguridad ni una certificación de requisitos legales.

## Evidencia comprobada

- Rama actual `constructores-automatico-mixto`, `HEAD` en `524ab77` y sincronizada con la rama remota en ese commit; `main` local/remoto en `c4647ac`.
- El árbol de trabajo tiene modificaciones locales y archivos nuevos, incluidos los constructores y el CAPTCHA. Esos cambios no están contenidos en el commit publicado; no se hizo commit ni push durante esta revisión.
- Backend y frontend compilaron como imágenes Docker el 2 de diciembre. El backend pasó `tsc`; el frontend pasó `tsc -b` y Vite. Los tres contenedores locales aparecen saludables; `/health/ready` respondió `ready` y la portada HTTP 200.
- La API reporta Turnstile habilitado y requerido. El contenedor usa `NODE_ENV=development`, `TURNSTILE_REQUIRED=true` y `TURNSTILE_TEST_MODE=true`. La captura aportada muestra el aviso de Cloudflare **“Solo para pruebas”**. Las claves de prueba pueden completar el widget, pero no sirven como protección de producción; Cloudflare indica que su respuesta simulada siempre usa hostname `example.com` y no incluye `action` ([pruebas oficiales](https://developers.cloudflare.com/turnstile/troubleshooting/testing/)).
- El catálogo API entrega 75 componentes; 35 no tienen precio. El estado del chatbot informa `configured=false`, por lo que su API no puede ofrecer respuestas reales hasta configurar un proveedor.
- El SMTP está configurado localmente, pero `REQUIRE_EMAIL_VERIFICATION=false`. Google OAuth está configurado con callback local.
- `.env.mysql` no se leyó ni se imprimió. No se modificó MySQL, no se ejecutaron migraciones ni pruebas automatizadas. La interacción de login con token real no se completó; la captura confirma el widget visual, no una sesión autenticada.

## Bloqueadores P0 antes de publicar

1. **Preparar configuración de producción:** crear un entorno privado separado del `.env.mysql` local, establecer `NODE_ENV=production`, `COOKIE_SECURE=true`, `TURNSTILE_REQUIRED=true`, `TURNSTILE_TEST_MODE=false`, `APP_ORIGIN` con el origen HTTPS público, y `FRONTEND_ORIGIN`/URLs de callback coherentes. Rotar/crear secretos de producción de sesión, TOTP, base y códigos de correo fuera del repositorio. No usar las claves de prueba que aparecen en la captura.
2. **Corregir el envío de `FRONTEND_URL` en Compose de despliegue:** `backend/src/modules/auth/captcha.service.ts` valida el hostname contra `FRONTEND_URL`, cuyo default es `http://localhost:8081`. El `docker-compose.mysql.yml` usado localmente no pasa `FRONTEND_URL` al contenedor; por tanto, aunque el archivo de entorno contenga el dominio, el backend conservará `localhost` y rechazará tokens de Turnstile reales para el dominio publicado. Antes de desplegar hay que mapear esa variable al servicio backend usando el mismo origen HTTPS real.
3. **Exponer la aplicación de forma segura:** el Compose local liga MySQL y frontend a `127.0.0.1`, y Nginx escucha solo HTTP en el puerto 80 dentro del contenedor. Esto está bien para desarrollo local y no publica el sitio en Internet. Elegir servidor/plataforma y un hostname HTTPS público (puede ser un subdominio del proveedor), terminar TLS y redirigir HTTP a HTTPS; mantener MySQL sin puerto público. Preparar un Compose de producción o configuración de plataforma separada del Compose local, como recomienda la guía de [Compose para producción](https://docs.docker.com/compose/how-tos/production/).
4. **Ensayar instalación de base nueva:** el Compose local no ejecuta migraciones ni importa el catálogo. Documentar y ensayar, en una base vacía de staging, el despliegue de las 13 migraciones revisadas y la carga inicial de datos. Verificar conteos, login, ensambles, favoritos y chatbot; definir respaldo/restauración antes de guardar datos reales. No usar el volumen local como base productiva ni ejecutar comandos destructivos.
5. **Publicar un artefacto reproducible:** los cambios de CAPTCHA y otros cambios locales están sin commit. El servidor de despliegue no debe construir accidentalmente desde una copia manual; integrar los cambios revisados en la rama acordada y asegurar que CI pase sobre el commit exacto que se desplegará. No se hizo commit, push, PR ni merge durante la auditoría.

## Pendientes P1 para operación real

- Configurar Google OAuth con origen y callback HTTPS autorizados, y probar el retorno real. El cliente observado está preparado para localhost; no debe suponerse que esa configuración sirve en otro host.
- Definir un procedimiento seguro para crear la primera cuenta administradora y completar TOTP. Compose no crea ese usuario; existe `backend/scripts/create-admin.ts`, que requiere `ADMIN_EMAIL` y `ADMIN_PASSWORD` y no debe ejecutarse contra la base equivocada.
- Confirmar si correo de verificación será obligatorio. Si sí, activar `REQUIRE_EMAIL_VERIFICATION=true`, comprobar SMTP y el flujo de código desde el dominio publicado. Si no, dejar documentado que registro no confirma el correo.
- Elegir si PCdex AI forma parte de la entrega pública. Ahora no hay proveedor configurado y el endpoint reporta desactivado; configurar una clave en un almacén de secretos, límites de gasto/uso y comprobar respuestas, o presentar el asistente como no disponible.
- Definir fuente y presentación de precio del catálogo. Hay 75 fichas, 35 sin precio; mantener visible que el subtotal no representa presupuesto verificable en esos casos y confirmar la procedencia/actualización de los datos de hardware.
- No tratar `healthy`/`/health/ready` como prueba de esquema válido: el endpoint de readiness ejecuta `SELECT 1`, no verifica que las 13 migraciones/tablas estén presentes ni que el catálogo esté cargado. Añadir o documentar una validación de esquema/contenido para la puesta en servicio.
- Revisar el límite de autenticación por proceso antes de escalar. El limitador `express-rate-limit` actual usa almacenamiento en memoria; con varias réplicas cada una tendría su propio contador. Definir proxy confiable, retención y alertas sin registrar credenciales ni tokens.
- Habilitar copias de seguridad periódicas del almacenamiento MySQL, una política de retención y un ensayo de restauración; vigilar disponibilidad, disco, errores y expiración de certificados.
- Ejecutar auditoría actual de dependencias antes de release. El último registro de `npm ci` consignó alertas de severidad alta/crítica en backend y frontend, pero los conteos son históricos y no se repitieron en esta auditoría. Revisar compatibilidad manualmente; no ejecutar arreglos forzados.
- Revisar privacidad, condiciones de uso, contacto de soporte, retención de cuentas/conversaciones y canal de reporte de incidentes según el público/organización antes de abrir registros.

## Automatización de entrega y CI

Existe `.github/workflows/ci.yml`: instala dependencias, ejecuta Prisma, typecheck, builds, pruebas unitarias y config de Compose en `main` y pull requests. No hay workflow de publicación continua. El CI usa Node 22 mientras los Dockerfiles usan Node 24; ambos son compatibles con `engines >=22`, pero conviene alinear y verificar el runtime que se publicará. El pipeline no valida el arranque integrado de una base efímera ni el flujo real de CAPTCHA/Google/SMTP. Los Dockerfiles backend copian `node_modules` completo del stage de build, incluidas dependencias de desarrollo; valorar podarlas de la imagen runtime tras verificar Prisma y scripts requeridos.

Hay contradicciones operativas que se deben resolver: README principal y guía del backend dicen que el despliegue de migraciones está bloqueado mientras conviven dos historiales; `run-prisma-safely.ts` permite `deploy` cuando la lista actual contiene únicamente migraciones revisadas, mientras `db:push` y `migrate-dev` están bloqueados. `backend/compose.yaml` además define otro servicio/migrador/volumen frente a `docker-compose.mysql.yml`. La guía de backend afirma que la sesión dura siete días, pero `session.ts` configura cookie y fila SQL por ocho horas. Antes de producción, actualizar runbooks y probar de forma aislada las rutas de base vacía y las bases existentes; no deducir seguridad de producción del comentario ni de una ejecución local anterior.

## Secuencia sugerida

1. Confirmar dominio/hostname HTTPS del proveedor de despliegue y separar configuración local de producción.
2. Corregir Compose de producción (`FRONTEND_URL`, HTTPS/proxy, `COOKIE_SECURE`, variables reales Turnstile) y validar `docker compose config` sin mostrar secretos.
3. Preparar staging y base nueva con migraciones/importación, comprobar respaldo y restauración; ejecutar suite CI completa y flujo manual de auth.
4. Revisar avisos npm, cuentas iniciales/administrador, CAPTCHA con claves reales, Google, correo y chatbot según alcance.
5. Integrar cambios mediante PR, verificar CI del commit final y realizar despliegue controlado con plan de rollback y observabilidad.

## Jira propuesta (no creada)

**Título:** Preparar PCdex para despliegue de producción

**Descripción:** Crear una configuración de producción segura y reproducible, separada del entorno local; resolver hostname/CAPTCHA, TLS, base inicial y comprobaciones operativas.

**Pasos:** acordar host y DNS; documentar variables sin secretos; pasar `FRONTEND_URL` al backend; preparar Compose/ingress HTTPS; ensayar base vacía, migraciones, importación y restauración; probar Turnstile/Google/correo/IA; revisar dependencias; integrar por PR y validar CI.

**Criterios de aceptación:** sitio accesible por HTTPS; cookies seguras; CAPTCHA real verifica tokens y hostname del despliegue; sin claves de pruebas; MySQL no queda expuesto públicamente; migraciones y catálogo se preparan con procedimiento reproducible; funciones anunciadas pasan pruebas; el commit desplegado está en Git y el pipeline está verde; restauración y rollback documentados.

**Dependencias:** elección de plataforma y hostname, acceso a secretos de Cloudflare/Google/SMTP/proveedor IA según alcance, y responsable que apruebe el modelo de base de producción.
