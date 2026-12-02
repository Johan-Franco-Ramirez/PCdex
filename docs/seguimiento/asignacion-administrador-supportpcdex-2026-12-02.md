# Asignación de cuenta administradora — 2 de diciembre de 2026

## Solicitud

El usuario solicitó que `supportpcdex@gmail.com` pueda abrir el panel de administración de PCdex. Confirmó después que creó una contraseña para esa cuenta.

## Comprobación y cambio

Antes del cambio, la consulta de la base local confirmó que la cuenta existía, tenía contraseña y estaba vinculada con Google; su rol era `USER` y TOTP aún no estaba habilitado.

Se añadió el rol `ADMIN` sin reemplazar el rol `USER` ni modificar las credenciales, favoritos, ensambles u otros datos. La versión de credenciales se incrementó para revocar sesiones existentes y exigir un nuevo acceso tras el cambio de privilegios. No se aplicaron migraciones ni se reconstruyeron contenedores.

La consulta posterior confirmó los roles `ADMIN` y `USER`, contraseña presente y `totpEnabled=false`. No se comprobó un inicio de sesión ni se abrió la interfaz como esa cuenta.

## Próximo acceso

La cuenta debe iniciar con su correo y contraseña (no con el botón de Google, que el flujo actual no permite para administradores). El login debe pedir configurar el TOTP de seis dígitos; después de confirmar el primer código, la sesión tendrá permisos para el panel `#/admin`. En accesos posteriores pedirá el código vigente.

## Límites

- No se consultó ni modificó ninguna contraseña o secreto.
- No se probó CAPTCHA, acceso real, configuración TOTP ni operaciones del panel con esta cuenta.
- El cambio está aplicado a la base local configurada en el contenedor Docker. No se aplicó a otras bases ni al repositorio remoto.
- Sin commit ni push.
