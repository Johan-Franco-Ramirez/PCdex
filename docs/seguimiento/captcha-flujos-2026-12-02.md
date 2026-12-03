# Protección de autenticación con Turnstile — 2 de diciembre de 2026

## Alcance

Se preparó la ampliación del reto para inicio con contraseña, registro, solicitud de código —incluida la del cambio de correo—, recuperación de contraseña e inicio y confirmaciones con Google. Las acciones verificadas son `login`, `register`, `recovery` y `google`. El servidor comprueba resultado, acción y hostname mediante Siteverify; el cliente renueva el widget tras cada envío. No se publican secretos ni se exponen tokens en URL.

Google usa un POST protegido por CSRF que valida Turnstile y prepara OAuth en la misma solicitud; el token CAPTCHA no viaja en la URL. Se conservaron PKCE, state, nonce, sesiones, límites y TOTP. Los flujos simulados no sustituyen una prueba real con Cloudflare y Google.

## Despliegue por etapas

La protección ampliada está activa por defecto. Para evitar una interrupción mientras se publican backend y frontend por separado:

1. En Railway configurar temporalmente `AUTH_CAPTCHA_EXPANDED=false`. El CAPTCHA anterior del login con contraseña sigue activo.
2. Publicar backend y comprobar que el backend nuevo arranque y acepte tanto el frontend anterior como el nuevo.
3. Publicar frontend; probar login, registro y recuperación sin compartir contraseñas o códigos. Los tokens aún no se exigirán en los nuevos flujos hasta el paso siguiente.
4. Cambiar `AUTH_CAPTCHA_EXPANDED=true` en Railway y desplegar. Comprobar los cuatro flujos y la reautenticación Google desde perfil.
5. Comprobar que faltas de token, acción incorrecta y token vencido se rechacen. No desactivar CSRF ni Cloudflare para resolver fallas.

No se publicaron estos cambios ni se confirmó la disponibilidad real de los proveedores. El correo de recuperación en Railway necesita un proveedor por HTTPS: el código existente usa SMTP, no se cambió en esta tarea.

## Verificaciones

- Backend: generación del cliente Prisma y revisión de tipos en contenedor sin red.
- Frontend: compilación, lint y pruebas de interfaz de autenticación simuladas.
- Cloudflare, Google y sesiones simulados: rechazo sin token o con acción incorrecta, preparación protegida de Google, registro e inicio de prueba.
- No se accedió a bases reales ni se mostraron credenciales durante esas pruebas. La integración real en Railway/Vercel continúa pendiente.

## Tarea propuesta para Jira

**Título:** Validar Turnstile en flujos de autenticación publicados.

**Descripción y pasos:** desplegar por etapas, activar protección ampliada y probar registro, acceso con contraseña y Google, confirmaciones del perfil y recuperación con proveedores reales.

**Criterios de aceptación:** se rechazan retos ausentes, erróneos o vencidos; se conservan CSRF, OAuth y TOTP; los cuatro flujos responden correctamente y no aparecen tokens en URLs o registros.

**Dependencias:** credenciales privadas configuradas por el propietario, proveedor de correo por HTTPS y autorización para publicar.
