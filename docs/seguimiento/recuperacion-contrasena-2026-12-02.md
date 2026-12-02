# Recuperación de contraseña — 2 de diciembre de 2026

## Alcance

Se implementó el flujo para cuentas PCdex que tienen contraseña. Las cuentas que iniciaron sesión solo con Google reciben la misma respuesta pública, pero no reciben un enlace de contraseña: deben recuperar el acceso desde Google.

## Flujo preparado

1. Desde el acceso, la persona selecciona **¿Olvidaste tu contraseña?** e ingresa su correo.
2. La API responde `202` con un mensaje genérico, sin confirmar si la cuenta existe. El envío se procesa en segundo plano; un límite por IP permite cinco solicitudes cada 15 minutos y el servicio aplica una espera de 60 segundos por cuenta.
3. Para una cuenta local elegible, se genera un token aleatorio, se persiste únicamente su SHA-256 y se manda un enlace con vencimiento a los 30 minutos. El token viaja en el fragmento de URL del frontend.
4. La pantalla permite definir y confirmar una contraseña de 12 a 128 caracteres.
5. El backend consume el token y actualiza la contraseña en una transacción. Al aumentar `credentialVersion`, las sesiones anteriores dejan de ser válidas. El token no se puede reutilizar.

El endpoint de confirmación limita intentos a diez por IP cada 15 minutos. Ambas rutas mantienen el control CSRF ya existente. El correo de aviso tras un cambio es una operación secundaria: un fallo al notificar no revierte la contraseña ya guardada.

## Archivos

- `backend/src/modules/auth/password-reset.ts`: emisión, almacenamiento seguro, vencimiento, consumo y revocación indirecta de sesiones.
- `backend/src/modules/auth/auth.routes.ts`: endpoints con límites y respuestas públicas uniformes.
- `backend/prisma/schema.prisma`: modelo `PasswordReset` ligado a `User`.
- `backend/prisma/migrations/202612020001_recuperacion_contrasena/migration.sql`: migración aditiva que crea la tabla, índices y relación.
- `backend/scripts/migration-safety.ts`: inclusión de la migración en la lista revisada.
- `frontend/src/pages/Login/AuthForm.tsx`: solicitud del enlace y formulario para guardar contraseña nueva.

## Estado y comprobaciones

- **Migración aislada:** se restauró el respaldo de la base local en una instancia temporal (39 tablas, 13 migraciones completadas) y `prisma migrate deploy` aplicó únicamente la nueva migración. La instancia temporal se cerró después de comprobar la restauración.
- **Respaldo privado:** se creó y se restauró correctamente `C:\Users\Ronny\AppData\Local\PCdex\backups\pcdex-before-password-reset-20261202.sql`, fuera del repositorio.
- **MySQL local:** la base seleccionada fue `pcdex` en `127.0.0.1:3307`; antes de aplicar tenía 13 migraciones completadas, sin migraciones fallidas y sin tabla `PasswordReset`. Se aplicó únicamente `202612020001_recuperacion_contrasena`. Después se verificaron la tabla, sus dos índices adicionales, la clave foránea y el registro exitoso en `_prisma_migrations`.
- **Arranque integrado:** Docker reconstruyó backend/frontend y recreó los contenedores con el volumen MySQL conservado. Los tres servicios quedaron `healthy`.
- **Comprobación HTTP:** sesión `200`; solicitud con dirección ficticia `example.invalid` devolvió `202` y el mensaje uniforme esperado. MySQL confirmó cero filas en `PasswordReset` después de esa solicitud.
- **Compilación:** Prisma Client se generó desde el esquema; `npm run build --prefix backend` y `npm run build --prefix frontend` terminaron correctamente. `git diff --check` pasó.
- **Pendiente de comprobar:** no se ejecutaron suites automatizadas ni se probó la entrega real de correo o el recorrido de una cuenta existente. La confirmación de recuperación tiene compilación, pero no recorrido real.
- **Configuración necesaria:** SMTP funcional y `FRONTEND_URL` apuntando al frontend accesible. No se leyeron ni modificaron archivos `.env`.
- No se hizo commit, push, cambio de rama ni operación Git remota.

## Tarea propuesta para Jira (no creada)

**Resumen:** Habilitar recuperación segura de contraseña para cuentas PCdex

**Descripción:** Como usuario con cuenta PCdex basada en correo y contraseña, quiero solicitar un enlace temporal para recuperar el acceso si olvido mi contraseña.

**Criterios de aceptación:**

- La solicitud devuelve el mismo texto y estado exista o no la cuenta, y no emite enlaces para cuentas solo Google.
- El token aleatorio se guarda como hash, vence a los 30 minutos y solo puede consumirse una vez.
- La nueva contraseña cumple entre 12 y 128 caracteres y se almacena mediante el hash existente.
- Tras cambiarla, las sesiones iniciadas antes de la recuperación ya no autorizan acciones.
- Las rutas limitan solicitudes e intentos y mantienen CSRF.
- El flujo se valida con MySQL aislado y SMTP simulado/real antes de activarlo con la base del equipo.

**Dependencias:** revisar respaldo y aplicar la migración aditiva; confirmar configuración de SMTP y `FRONTEND_URL`.
