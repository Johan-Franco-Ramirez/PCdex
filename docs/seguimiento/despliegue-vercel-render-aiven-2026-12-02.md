# Preparación de despliegue: Vercel, Render y Aiven — 2 de diciembre de 2026

## Estado comprobado

El proyecto Vercel y la base Aiven aún no estaban creados según el usuario; la consulta de Aiven no respondió. El espacio Render confirmado no contenía servicios. No se ha desplegado ni se ha conectado la aplicación a Aiven. La base local y sus volúmenes no se han modificado. La configuración siguiente es una preparación y necesita verificación con las direcciones y recursos definitivos.

## Arquitectura prevista

- Frontend: Vite estático en Vercel, raíz `frontend`, compilación `npm run build` y salida `dist`. El Dockerfile de frontend sigue sirviendo para Docker local; Vercel ejecutará la compilación de Vite.
- Backend: servicio web Docker en Render, contexto `backend`, usando `backend/Dockerfile`. Configurar `HOST=0.0.0.0`; Render proporciona `PORT`. La ruta de salud es `/health/ready` y necesita conexión MySQL.
- Base de datos: Aiven for MySQL, con cifrado TLS y verificación del certificado de la entidad emisora. Usar una cuenta de aplicación con permisos limitados; no publicar URLs ni credenciales.

Para que la cookie actual `SameSite=Lax`, las rutas relativas de la API y el CSRF funcionen bajo un mismo origen de navegador, se recomienda un rewrite desde `/api/:path*` en Vercel a `https://HOST-REAL-DE-RENDER/api/:path*` y otro de `/health` al backend. La URL se sustituye por la dirección real, no por un ejemplo. Dejar `VITE_API_URL` vacío cuando la API se consuma mediante ese proxy. Confirmar en una vista previa que Vercel reenvía cookies, cabeceras, cuerpos y callback Google correctamente; no se ha probado con servicios reales. No almacenar en caché las respuestas de autenticación.

En Render configurar por su panel de variables, sin compartir los valores: `NODE_ENV=production`, `HOST=0.0.0.0`, `TRUST_PROXY=1`, `COOKIE_SECURE=true`, `FRONTEND_ORIGIN` con el origen HTTPS exacto de Vercel, `DATABASE_URL` de Aiven con TLS verificado, `SESSION_SECRET` y `TOTP_ENCRYPTION_KEY`. Configurar `EMAIL_CODE_SECRET` con un secreto aleatorio independiente de al menos 32 caracteres; la versión nueva lo exige al iniciar. Si se usa correo, configurar además `SMTP_USER`, `SMTP_PASSWORD` y las opciones SMTP. Configurar `FRONTEND_URL` con el origen HTTPS real; para el CAPTCHA nuevo, configurar sus claves y no activar el modo de prueba en producción. Para Google, configurar `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `GOOGLE_REDIRECT_URI` con la URL pública del callback `/api/auth/google/callback`, y autorizarla en el cliente Google. No cambiar secretos ya asociados a cuentas o TOTP sin un plan de recuperación.

La documentación de Prisma 6 describe `sslcert` y `sslaccept=strict`; el certificado CA debe montarse de forma privada en Render y verificarse en una conexión de prueba. La ruta efectiva del archivo y la cadena se configuran directamente en el proveedor, sin pegarlas en conversaciones ni en Git.

## Datos y arranque

La base Aiven sería un destino diferente. No copiar ni migrar datos existentes automáticamente: primero confirmar si se necesita trasladar cuentas o ensambles, la autorización, el destino y un respaldo recuperable. El historial combina 13 migraciones revisadas y el código actual comprueba su inventario; eso no sustituye la comprobación del destino ni autoriza ejecutarlas. El catálogo de ejemplo contiene 75 registros, pero no se presume importado en Aiven. Validar identidad, diferencias e importación en una base aislada antes de cualquier escritura real.

## Seguridad y pruebas antes de publicar

- El cambio de contraseña existente requiere sesión, CSRF y contraseña anterior; rota sesión y versión de credenciales. La mejora local rechaza contraseñas nuevas solo de espacios. Se probó con MySQL temporal y Google simulado; no se tocaron cuentas reales.
- `cross-spawn` pasó de 7.0.6 a 7.1.2 en ambos lockfiles tras instalación limpia y pruebas. Las auditorías posteriores no detectaron vulnerabilidades críticas ni altas en frontend (nueve moderadas); quedaron cuatro altas de Prisma en backend. Evaluar por separado; no actualizar Prisma de versión mayor sin pruebas de migración y compatibilidad.
- Verificar con una cuenta de prueba: registro, inicio/cierre, cambio de contraseña, revocación de sesiones, favoritos y constructor. Confirmar correo y Google reales; no se consideran aprobados por pruebas simuladas.
- Comprobar cookies `Secure`, origen HTTPS, ausencia de caché, cabeceras, recuperación del servicio y `/health/ready`. Probar el asistente IA con proveedor disponible; Ollama local no es automáticamente accesible desde Render.
- Vercel y Render necesitan el commit que contenga los cambios. Git volvió a mostrar el estado tras sincronizar OneDrive. Hay cambios locales y eliminaciones intencionales; esta revisión no creó ningún commit.

Referencias: [Render: servicios web](https://render.com/docs/web-services), [Render: secretos y Docker](https://render.com/docs/docker-secrets), [Vercel: rewrites](https://vercel.com/docs/routing/rewrites), [Prisma 6: MySQL y TLS](https://www.prisma.io/docs/orm/v6/overview/databases/mysql), [Aiven: certificados TLS](https://aiven.io/docs/platform/concepts/tls-ssl-certificates).
## Revisión posterior de seguridad y main

La actualización de Vite y dependencias compatibles se ensayó con npm ci, build, lint, pruebas y una prueba de navegador del constructor con respuestas simuladas; npm audit informó cero alertas críticas o altas y nueve moderadas en frontend. El backend conserva cuatro alertas altas asociadas a Prisma; no se cambió su versión mayor. GitHub main avanzó tres commits hasta c32be2 e incluye recuperación de contraseña, CAPTCHA, TOTP y una migración adicional. Esos cambios aún no están en la carpeta oficial revisada; deben conciliarse con las correcciones locales y probarse antes del despliegue. La experiencia y migración descritas por otros colaboradores se refieren a sus entornos, no a esta base.

## Pruebas adicionales sobre main remoto

La versión candidata c32be20, con las correcciones locales conciliadas, compiló y pasó lint y pruebas de frontend; también pasó las pruebas de API v1 con Prisma simulado y de generación de ensambles. En MySQL desechable se aplicaron las 14 migraciones desde cero y pasaron cuentas, credenciales y favoritos, incluyendo recuperación con token vencido, uso único y revocación de sesiones. No se probó la actualización de una base existente, ni Google, SMTP, CAPTCHA o los proveedores reales. La nueva función y el ajuste de lint siguen pendientes de integración en la carpeta oficial.

## Estado observado de Aiven

El 2 de diciembre se observó en la consola un servicio MySQL 8.4 ya creado, todavía iniciando, con copia inicial en curso. La lista de acceso de red figuraba abierta a todas las direcciones de internet. Revisar una restricción compatible con las direcciones de salida de Render y el plan elegido antes de conectar datos; no se modificó la red ni se leyó la contraseña. La cuenta mostraba una prueba temporal activa con créditos: confirmar condiciones y costo del plan antes de depender del servicio. La existencia del servicio no verifica todavía una conexión, una migración ni un respaldo recuperable.

Para restringir la red sin cortar Render: al crear el servicio de backend, consultar sus rangos de salida en Connect > Outbound y añadirlos a la lista permitida de Aiven antes de retirar el acceso abierto. Los rangos predeterminados de Render se comparten con otros servicios de la región, así que el filtro es una capa adicional, no identifica por sí solo a PCdex. Mantener TLS verificado y credenciales de aplicación limitadas. Las IP dedicadas tienen condiciones y costo adicional; no se han contratado. Consultar [Render: IP de salida](https://render.com/docs/outbound-ip-addresses) y [Aiven: restringir acceso](https://aiven.io/docs/platform/howto/restrict-access).

Actualización posterior: el backend quedó con tres alertas altas tras ensayar effect 3.22.6 sin cambiar Prisma. Se validó con instalación limpia y pruebas aisladas; la imagen de trabajo todavía debe reconstruirse. Las cifras anteriores documentan el estado previo.


El frontend incluye vercel.json con cabeceras de seguridad. No incorpora todavía el rewrite a Render ni se ha validado en un despliegue real.

## Preparación de rutas y carga de datos

Vercel usa la variable RENDER_URL como origen HTTPS de Render, sin barra final, para las rutas /api y /health. La configuración pasó la validación del esquema oficial y requiere una prueba en la vista previa real. El Dockerfile actual no incluye los scripts de importación de catálogo ni de creación de administrador: ejecutar operaciones puntuales solo tras verificar destino, respaldo y autorización, con la herramienta completa en un entorno controlado. El comando admin:create rechaza correos existentes y no asigna el rol a una cuenta ya registrada; no utilizarlo suponiendo que promoverá automáticamente una cuenta Google existente.
