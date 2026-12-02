# CAPTCHA y mapa de validaciones — 2 de diciembre de 2026

## Alcance

Se integró Cloudflare Turnstile al inicio de sesión con correo y contraseña. El registro, el inicio con Google y el paso TOTP posterior al primer factor no muestran este reto. El servidor consulta Siteverify antes de buscar la cuenta; no confía en que el navegador haya mostrado el widget. El token se limita por tamaño, se verifica con acción `login`, hostname previsto y un tiempo de espera de cinco segundos. La ruta de login conserva el limitador de intentos existente.

La configuración usa `TURNSTILE_SITE_KEY` (pública), `TURNSTILE_SECRET_KEY` (secreta) y `TURNSTILE_REQUIRED`. La API publica solo la site key y si la verificación está habilitada/requerida. En producción el servidor la exige aunque falten las claves; si la configuración está incompleta o Siteverify falla, el acceso falla de forma cerrada. En desarrollo sin claves la API reporta CAPTCHA desactivado para permitir el trabajo local. Para activarlo, crea el widget en Cloudflare, configura sus dos claves en el archivo privado `.env.mysql` utilizado por Compose y reconstruye el backend y el frontend. No se modificó ni leyó ese archivo privado y no se incorporaron claves de prueba o reales al repositorio.

Para las claves de prueba oficiales se activa `TURNSTILE_TEST_MODE=true` solo en desarrollo. Compose toma `NODE_ENV` del archivo local (por ejemplo `development`); la excepción acepta exclusivamente la respuesta de prueba conocida (`hostname: example.com`, sin `action`). Si `NODE_ENV=production`, esa excepción no aplica aunque `TURNSTILE_TEST_MODE` esté activado. No uses claves de prueba en despliegues.

La CSP de Nginx permite `https://challenges.cloudflare.com` en `script-src` y `frame-src`, según la guía oficial de [CSP para Turnstile](https://developers.cloudflare.com/turnstile/reference/content-security-policy/). Cloudflare requiere verificar cada token en el servidor mediante [Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/); los tokens vencen a los 300 segundos y no se pueden reutilizar. Para desarrollo local pueden usarse las claves de prueba descritas por [Cloudflare](https://developers.cloudflare.com/turnstile/troubleshooting/testing/), guardándolas solo en la configuración local.

## Mapa de validaciones observado en código

Este mapa es una revisión estática de rutas y validadores; no significa que cada flujo se haya probado durante esta tarea.

| Área | Ya existe según código | Refuerzo recomendado |
|---|---|---|
| Solicitudes HTTP | Límite global de cuerpo JSON (128 KB), CORS, verificación de origen en escrituras, token CSRF de sesión, cabeceras de seguridad y límite global de API. | Revisar el límite global por endpoint y configurar reportes CSP en un entorno publicado. No abrir CORS a comodines con cookies. |
| Inicio de sesión | Formato y longitud de correo, límites de contraseña, respuesta genérica para credenciales erróneas, límite de 30 solicitudes por ventana para auth y ahora CAPTCHA del lado servidor. | Vigilar intentos distribuidos entre IPs y ajustar límites según telemetría; considerar alertas sin registrar contraseñas, tokens CAPTCHA ni secretos. |
| Registro y códigos por correo | Validación de correo, contraseña, nombre de usuario; código de verificación de un solo uso y caducidad cuando la verificación está activa; límites en rutas auth. | Añadir límites específicos por correo/IP, retraso progresivo y comprobar longitudes/caracteres del usuario con una regla de producto acordada. |
| Google OAuth | Comprobación de state, nonce, PKCE, expiración, firma/audience del ID token, correo verificado y callback permitido. | Mantener pruebas para reuso/expiración y confirmar el flujo real con cuenta de prueba autorizada. |
| TOTP de administración | Código de seis dígitos, sesión de segundo factor con caducidad y rechazo de un paso ya usado. | Añadir limitador específico de intentos TOTP y política de recuperación/códigos de respaldo, si el equipo decide ofrecerlos. |
| Perfil y credenciales | Reautenticación para cambiar contraseña/correo, longitud de contraseña, código de correo y control de versión para invalidar sesiones previas. | Confirmar que cambios de email y contraseña generan notificación de seguridad, si se define como requisito. |
| Catálogo y compatibilidad | Validadores centrales restringen categorías, IDs, moneda, precio, especificaciones, tipos, URL y paginación; rutas administrativas exigen rol. | Para enlaces de tienda exigir HTTPS salvo dominios locales controlados y validar referencias externas. Verificar unicidad y límites de imagen en todos los adaptadores. |
| Generación y ensambles | Esquemas de generación limitan presupuesto, perfil y componentes; se valida compatibilidad, cantidades/IDs y el borrador pertenece a la cuenta. | Mantener casos límite para presupuesto nulo/no verificable, componentes inactivos y diferencias entre subtotal y total; no convertir desconocido a cero. |
| Favoritos | Rutas requieren usuario, ID validado y persistencia asociada al usuario. | Añadir límites de frecuencia si se observan abusos; mantener pruebas de aislamiento entre cuentas. |
| Chat IA | Mensaje, historial, concurrencia/tiempos, presupuesto de salida e historia están acotados; rutas requieren usuario y limitan mensajes. | Añadir límites por cuenta/IP y política de retención; tratar la respuesta del proveedor como contenido no confiable y sanitizar al presentarla. No confiar en prompt del sistema para controles de autorización. |

## Prioridad sugerida

1. **P0 — Configurar y probar Turnstile** con claves de prueba en entorno local; confirmar rechazo de token ausente, vencido, reutilizado, hostname/acción incorrectos y fallo de red; luego configurar claves de producción en el gestor seguro del despliegue.
2. **P1 — Limitar por ruta y por identidad** las operaciones sensibles: login, registro, envío/verificación de códigos, TOTP y chatbot. La limitación general existente ayuda, pero comparte el presupuesto entre rutas de autenticación.
3. **P1 — Definir reglas del nombre de usuario** y validación consistente de esquemas para que todos los endpoints rechacen campos desconocidos y formatos distintos de forma predecible.
4. **P2 — Completar casos de seguridad de sesión y recuperación**: alertas de cambios de credenciales, recuperación de cuenta y política de retención de conversaciones si forman parte del alcance.
5. **P2 — Revisar salida y entradas externas**: URLs del catálogo, contenido del chatbot mostrado al usuario y límites de proveedores, manteniendo las reglas de negocio actuales.

No se cambió el alcance funcional oficial; los puntos de refuerzo son recomendaciones para acordar con el equipo. No se hizo migración de base de datos.

## Archivos de esta intervención

- `backend/src/modules/auth/captcha.service.ts`, `backend/src/modules/auth/auth.routes.ts` y `backend/src/config/env.ts`: configuración no secreta, verificación remota y guardia de login.
- `frontend/src/pages/Login/AuthForm.tsx` y `frontend/src/pages/Login/TurnstileWidget.tsx`: widget condicionado al modo login y envío del token.
- `frontend/src/services/auth.ts`: admite el token en el adaptador de login.
- `frontend/nginx.conf`: permisos CSP necesarios para el widget.
- `backend/compose.yaml`, `docker-compose.mysql.yml` y `backend/.env.example`: paso de claves por entorno y documentación de nombres de variables.
- Índices, estado y bitácora en `docs`.

## Estado de verificación

- **Implementado, pendiente de prueba:** código frontend/backend, propagación de variables Compose y CSP.
- **Configuración del entorno observada:** Compose informa `NODE_ENV=development`, `TURNSTILE_REQUIRED=true` y `TURNSTILE_TEST_MODE=true`. La ruta `/api/auth/captcha/config` devolvió CAPTCHA habilitado/requerido y site key configurada; sus valores no se imprimieron. `.env.mysql` no se leyó ni modificó.
- **Compilación Docker:** backend TypeScript y frontend TypeScript/Vite compilaron correctamente. Se actualizaron únicamente los contenedores backend y frontend. Los tres servicios (incluido MySQL) aparecen saludables.
- **Reinicio posterior:** se reiniciaron backend y frontend sin reiniciar MySQL; ambos volvieron a healthy. `/health/ready` devolvió `ready`, la página respondió HTTP 200, la CSP incluyó Turnstile y `/api/auth/captcha/config` informó `enabled=true`, `required=true` y una site key configurada. El navegador local siguió sin estar disponible.
- **Pendiente de prueba visual/flujo:** la API pública y el estado de los servicios se comprobaron, pero la herramienta de navegador no estaba disponible en esta sesión. No se completó el reto CAPTCHA ni un inicio de sesión. No se ejecutaron suites automatizadas, migraciones ni escrituras en MySQL.
- **Sin cambios:** datos MySQL, migraciones, Git remoto, commits y Docker en ejecución.

## Jira propuesta (no creada)

**Título:** Validar CAPTCHA Turnstile en el inicio de sesión

**Descripción:** Configurar Turnstile en un entorno de prueba y comprobar que solo se inicia sesión con tokens válidos verificados por el servidor.

**Pasos:** configurar claves de prueba fuera de Git; reconstruir frontend y backend; probar token válido, ausente, vencido/reutilizado y fallo de Siteverify; confirmar que registro, Google y TOTP no cambian; documentar configuración segura de producción.

**Criterios de aceptación:** la interfaz muestra el widget en login con contraseña; el backend valida Siteverify, acción y hostname; nunca acepta un token faltante/inválido cuando CAPTCHA es requerido; un fallo del proveedor bloquea el login; no hay secretos en bundle, logs ni Git; registros, Google y TOTP mantienen sus recorridos.

**Dependencias:** acceso del equipo a Cloudflare Turnstile y a un gestor seguro de variables; entorno de prueba con HTTPS/hostname permitido o claves de prueba para localhost.
