# Administración de soporte mediante Google

Se preparó la asignación del rol ADMIN para supportpcdex@gmail.com después de verificar el token e identidad vinculada de Google y el correo de la cuenta. No se concede el rol por escribir el correo en el formulario de registro. Se conservan otros roles y cuentas.

Google puede iniciar el flujo de administración, pero antes de entregar una sesión administrativa se exige configurar o verificar TOTP. La interfaz prepara el registro de TOTP si la cuenta aún no lo tiene. Las rutas administrativas siguen comprobando el rol y el segundo factor.

Pasaron compilación, lint y pruebas de interfaz simuladas. Backend pasó typecheck y pruebas con Google, CAPTCHA, base y sesiones simulados; se comprobó que el rol se mantiene pendiente hasta TOTP y que se concede sesión con MFA tras verificar el código. No se probó con Google, Cloudflare o la base en línea, y no se modificó una base real ni se publicó.

Pendientes: revisar y publicar por etapas; probar el acceso real con la cuenta propietaria y una aplicación autenticadora sin compartir secretos. Se preparó la creación de contraseña tras MFA y reautenticación Google; la prueba simulada cubrió esa creación y el acceso posterior que exige MFA. El correo de recuperación en Railway sigue sin configurar.

Tarea propuesta para Jira: validar acceso administrativo real. Pasos: desplegar la versión revisada, iniciar con Google y configurar o comprobar TOTP. Criterios: solo la identidad designada obtiene el rol por este mecanismo, ninguna sesión sin MFA accede al panel y los usuarios comunes no reciben permisos. Dependencias: publicación autorizada y acceso de la persona propietaria.
