# Propuesta Aditiva de Migración — Consentimiento Legal (`UserLegalConsent`)

> **Estado:** Propuesta documental técnica pendiente de autorización y ejecución.  
> **Importante:** Conforme a la advertencia del proyecto (`README.md` y `backend/scripts/migration-safety.ts`), existen dos historiales de migraciones sin conciliar y **no se han ejecutado** `prisma migrate dev`, `prisma migrate deploy`, `prisma migrate reset` ni `prisma db push` sobre la base de datos local `MySQL80`.

## 1. Situación actual

- En la versión actual de código, el servidor valida el consentimiento en el backend (`backend/src/modules/auth/legal.ts`, `auth.routes.ts`, `google.routes.ts`) y registra el sello de aceptación (`termsVersion`, `privacyVersion`, `acceptedAt`, `method`, `userId`) en la sesión activa (`express-session` / `SqlSessionStore`).
- La respuesta pública de `/api/auth/session`, `/api/auth/register`, `/api/auth/google/complete-registration`, `/api/auth/legal/status` y `/api/auth/legal/accept` incluye explícitamente `"persistedInDatabase": false` para evitar simular persistencia histórica en MySQL mientras no exista la tabla dedicada.

## 2. Diseño mínimo aditivo propuesto en `schema.prisma`

Una vez el equipo concilie los historiales de migración en una base aislada y respaldada, se propone añadir el siguiente modelo aditivo sin alterar datos existentes de `User`:

```prisma
model UserLegalConsent {
  id             String   @id @default(cuid())
  userId         String
  documentType   String   // "TERMS" | "PRIVACY"
  version        String
  method         String   // "register" | "google_oauth" | "profile_update"
  acceptedAt     DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, documentType, version])
  @@index([userId, acceptedAt])
}
```

### Relación aditiva en `User`

```prisma
legalConsents UserLegalConsent[]
```

## 3. Reglas de seguridad y migración

1. **Respaldo previo obligatorio:** antes de aplicar cualquier migración sobre la instancia definitiva, generar respaldo verificable con `mysqldump`.
2. **Prueba en base desechable:** validar el SQL generado en una base MySQL aislada vacía y verificar con `SELECT` que las filas de `User`, `Build` y `Component` existentes permanecen intactas.
3. **Valores controlados por el servidor:** `acceptedAt`, `version`, `method` y `userId` se asignan exclusivamente en el backend (nunca desde el cliente).
4. **Actualización progresiva:** al activarse la tabla en producción, actualizar `persistedInDatabase: true` en `legal.ts` y registrar filas en `UserLegalConsent` dentro de las transacciones de `/register`, `/google/complete-registration` y `/legal/accept`.
