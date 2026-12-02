# Verificación en dos pasos para usuarios — 2 de diciembre de 2026

## Objetivo

Ampliar el segundo factor TOTP de seis dígitos que ya se exigía a administradores, para que una cuenta normal pueda activarlo voluntariamente desde **Mi perfil**. No se añadió un proveedor de autenticación ni se cambió el esquema Prisma: el modelo `User` ya tenía los campos `totpSecret`, `totpEnabled` y `lastTotpStep`.

## Cambios realizados

- El backend activa el desafío TOTP tras validar la contraseña cuando la cuenta es administradora o tiene TOTP habilitado.
- Una cuenta normal puede iniciar la vinculación desde el perfil. Se valida su contraseña; las cuentas sin contraseña requieren reautenticación con su cuenta Google vinculada.
- Se muestra la clave TOTP y el URI `otpauth://` para usar una aplicación compatible. La cuenta no se activa hasta que el usuario confirma un código de seis dígitos.
- El secreto permanece cifrado con AES-256-GCM mediante la clave existente `TOTP_ENCRYPTION_KEY`. Los códigos usados se rechazan por número de intervalo, y las operaciones del perfil tienen límite de intentos.
- Desactivar requiere la contraseña actual y un código TOTP, o reautenticación Google y un código TOTP si la cuenta no tiene contraseña. Se elimina el secreto y se incrementa `credentialVersion`, revocando las otras sesiones.
- Un acceso OAuth de Google para una cuenta con TOTP también queda pendiente de introducir el código, por lo que no omite el segundo factor.
- La interfaz de perfil muestra el estado, permite vincular una app compatible y confirma tanto activación como desactivación.

## Archivos

- Backend: `backend/src/modules/auth/auth.routes.ts`, `backend/src/modules/auth/google.routes.ts`, `backend/src/modules/auth/session.ts`.
- Frontend: `frontend/src/pages/Profile/TwoFactorSettings.tsx`, `frontend/src/pages/Profile/ProfilePage.tsx`, `frontend/src/pages/Login/AuthForm.tsx`, `frontend/src/services/api.ts`.

## Verificación

- `npm run build` en `backend`: correcto (TypeScript).
- `npm run build` en `frontend`: correcto (TypeScript y Vite; 2072 módulos transformados).
- No se ejecutaron suites automatizadas ni se hizo un recorrido manual de alta, login, Google o desactivación.
- Se reconstruyeron y actualizaron solo los contenedores backend y frontend con Compose; ambos quedaron `healthy`. MySQL no se recreó ni se migró. El estado de su API no se comprobó por HTTP desde esta sesión.
- No se modificó el esquema ni se aplicaron migraciones, y no se hicieron cambios Git remotos.

## Pendientes y límites

- Probar con una cuenta normal con contraseña: activar, salir, iniciar con código, rechazar un código reutilizado y desactivar.
- Probar con una cuenta Google sin contraseña: reautenticar, activar, iniciar por Google con desafío TOTP y desactivar.
- Confirmar el flujo actual de administradores después de los cambios compartidos en login.
- No hay códigos de recuperación. Si el usuario pierde el acceso a su autenticador, no se implementó aún un mecanismo específico de recuperación de TOTP.
- El URI permite abrir una app compatible o copiar manualmente la clave; no se genera una imagen QR.
- Cambios locales sin commit ni publicación.

## Corrección del botón de verificación — 2 de diciembre

Se identificó que las condiciones de deshabilitación del CAPTCHA también se evaluaban durante el desafío TOTP. Como el token CAPTCHA se limpia al completar la contraseña, el botón «Verificar código» quedaba deshabilitado. Se agrupó la regla de CAPTCHA para aplicarla solo al formulario de login, se hizo explícito `type="submit"` y se normalizó el campo a seis dígitos.

La compilación frontend TypeScript/Vite pasó y se reconstruyó únicamente el contenedor frontend; Compose lo reportó `healthy`. MySQL y backend no se recrearon. El usuario aún debe recargar el navegador y probar el botón; no se capturó el código TOTP ni se registró un acceso correcto.

## Jira propuesta (no creada)

**Descripción:** Permitir configurar TOTP de seis dígitos como segundo factor opcional para usuarios, sin debilitar el requisito administrativo.

**Pasos:** probar la inscripción desde el perfil; probar login por contraseña y OAuth; probar reuso de códigos; probar desactivación y revocación de sesiones; revisar recuperación ante pérdida del autenticador.

**Criterios de aceptación:** una cuenta habilitada debe presentar un TOTP válido después del factor principal; un código ya utilizado no debe aceptarse; activación y desactivación exigen reautenticación; las cuentas administrativas conservan su requisito actual; la pérdida del autenticador tiene un proceso acordado antes de producción.

**Dependencias:** credenciales de prueba; cuenta Google vinculada para el flujo sin contraseña; decisión del equipo sobre recuperación y si se desea añadir QR.
