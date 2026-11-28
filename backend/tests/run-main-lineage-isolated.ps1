# Ensaya la ruta desde una base de main en un MySQL efímero y sin puertos.
param([string]$OfficialBackendDir, [switch]$CurrentSource)
$ErrorActionPreference = 'Stop'
if ($OfficialBackendDir -and $CurrentSource) { throw 'Elige una sola fuente de backend.' }
# Sin parámetros se verifica el código integrado, no una propuesta sin seguimiento.
if (-not $OfficialBackendDir -and -not $CurrentSource) { $CurrentSource = $true }
$tag = [guid]::NewGuid().ToString('N').Substring(0, 12)
$network = "pcdex-main-test-$tag"
$database = "pcdex-main-db-$tag"
$mysqlEnv = Join-Path $env:TEMP "pcdex-main-mysql-$tag.env"
$appEnv = Join-Path $env:TEMP "pcdex-main-app-$tag.env"
$bytes = [byte[]]::new(32)
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
$password = [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
@('MYSQL_RANDOM_ROOT_PASSWORD=yes', 'MYSQL_DATABASE=pcdex_test', 'MYSQL_USER=pcdex_test', "MYSQL_PASSWORD=$password") | Set-Content -LiteralPath $mysqlEnv -Encoding ascii
@("DATABASE_URL=mysql://pcdex_test:${password}@${database}:3306/pcdex_test", 'PCDEX_FAVORITES_TEST_ISOLATED=yes') | Set-Content -LiteralPath $appEnv -Encoding ascii
try {
    docker network create --internal $network | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear la red aislada.' }
    docker run -d --rm --name $database --network $network --env-file $mysqlEnv mysql:8.4 | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo iniciar MySQL temporal.' }
    $ready = $false
    for ($i = 0; $i -lt 45; $i++) {
        # mysqladmin comprueba el servidor sin depender del formato de sus logs.
        $previousErrorAction = $ErrorActionPreference
        try { $ErrorActionPreference = 'Continue'; docker exec $database mysqladmin ping -h 127.0.0.1 --silent 2>$null | Out-Null; $pingExit = $LASTEXITCODE }
        finally { $ErrorActionPreference = $previousErrorAction }
        if ($pingExit -eq 0) { $ready = $true; break }
        Start-Sleep -Seconds 1
    }
    if (-not $ready) { throw 'MySQL temporal no inició a tiempo.' }
    # El árbol integrado usa su propio esquema; los modos históricos conservan sus candidatos.
    if ($CurrentSource) { $candidate = (Resolve-Path 'backend/prisma').Path }
    else { $candidate = (Resolve-Path 'docs/seguimiento/propuesta-integracion-datos-2026-11-25').Path }
    $main = (Resolve-Path 'backend/prisma/migrations').Path
    $local = (Resolve-Path 'backend/prisma/migrations').Path
    $fixture = (Resolve-Path 'backend/tests/main-lineage-fixture.mjs').Path
    $test = (Resolve-Path 'backend/tests/main-lineage-isolated.test.ts').Path
    $audit = (Resolve-Path 'backend/scripts/audit-lineages.ts').Path
    $auditModule = (Resolve-Path 'backend/src/modules/migration-audit').Path
    $auditTest = (Resolve-Path 'backend/tests/lineage-audit.test.ts').Path
    $bridge = (Resolve-Path 'backend/src/modules/migration-bridge').Path
    $passwordCompatibility = (Resolve-Path 'backend/src/modules/auth/password-compatibility.ts').Path
    $appCandidate = Join-Path $candidate 'app-candidato.ts'
    $cryptoCandidate = Join-Path $candidate 'crypto-candidato.ts'
    $authCandidate = Join-Path $candidate 'auth-routes-candidato.ts'
    $favorites = (Resolve-Path 'backend/src/modules/favorites').Path
    $profile = (Resolve-Path 'backend/src/modules/profile').Path
    $image = 'pcdex-backend-verificacion-tiendas-20261125'
    $extraMounts = @()
    if ($CurrentSource) {
        # Se usa el árbol candidato completo, sin sustituir la autenticación.
        $source = (Resolve-Path 'backend/src').Path
        $appCandidate = Join-Path $source 'app.ts'
        $cryptoCandidate = Join-Path $source 'modules/auth/crypto.ts'
        $authCandidate = Join-Path $source 'modules/auth/auth.routes.ts'
        $extraMounts = @('--mount', "type=bind,source=$source,target=/app/src,readonly")
        $image = 'pcdex-backend-paquetes-final-candidato-20261126'
        Add-Content -LiteralPath $appEnv -Value 'PCDEX_TEST_CURRENT_SOURCE=yes' -Encoding ascii
    }
    if ($OfficialBackendDir) {
        # Se prueban exactamente los archivos trasladados, con una base temporal.
        $officialRoot = (Resolve-Path -LiteralPath $OfficialBackendDir).Path
        $official = Join-Path $officialRoot 'src/modules/auth'
        $cryptoCandidate = Join-Path $official 'crypto.ts'
        $authCandidate = Join-Path $official 'auth.routes.ts'
        $passwordCompatibility = Join-Path $official 'password-compatibility.ts'
        $appCandidate = Join-Path $officialRoot 'src/app.ts'
        $profile = Join-Path $officialRoot 'src/modules/profile'
        $image = 'pcdex-auth-compatibilidad-prueba-20261125'
    }
    $migrationCommand = 'mkdir -p /tmp/pcdex/prisma/migrations && cp /main-migrations/migration_lock.toml /tmp/pcdex/prisma/migrations/ && cp -r /main-migrations/20261111000100_mysql_inicial /main-migrations/20261111000200_cuentas_y_ensambles /main-migrations/20261111000300_google_login /main-migrations/20261111000400_google_reauth /main-migrations/20261112000100_verificacion_correo /main-migrations/20261117000100_codigo_corto_verificacion_correo /tmp/pcdex/prisma/migrations/ && cp /proposal/schema-dual-experimental.prisma /tmp/pcdex/prisma/schema.prisma && npx prisma migrate deploy --schema /tmp/pcdex/prisma/schema.prisma && cp /proposal/schema-dual-experimental.prisma /app/prisma/schema.prisma && npx prisma generate && node /app/tests/main-lineage-fixture.mjs && cp -r /local-migrations/202611120001_mysql_initial /local-migrations/202611180001_google_identity /proposal/202611250001_favoritos /proposal/202611250002_google_reauth /proposal/202611250003_google_sin_clave /tmp/pcdex/prisma/migrations/ && npx prisma migrate deploy --schema /tmp/pcdex/prisma/schema.prisma && node --import tsx --test /app/tests/main-lineage-isolated.test.ts /app/tests/lineage-audit.test.ts && npx prisma migrate status --schema /tmp/pcdex/prisma/schema.prisma && npx prisma migrate diff --from-schema-datasource /tmp/pcdex/prisma/schema.prisma --to-schema-datamodel /tmp/pcdex/prisma/schema.prisma --exit-code && cp -r /main-migrations/202611250004_version_credenciales /tmp/pcdex/prisma/migrations/ && cp /proposal/schema-credenciales-candidato.prisma /tmp/pcdex/prisma/schema.prisma && npx prisma migrate deploy --schema /tmp/pcdex/prisma/schema.prisma && npx prisma migrate status --schema /tmp/pcdex/prisma/schema.prisma && npx prisma migrate diff --from-schema-datasource /tmp/pcdex/prisma/schema.prisma --to-schema-datamodel /tmp/pcdex/prisma/schema.prisma --exit-code'
    if ($CurrentSource) { $migrationCommand = 'mkdir -p /tmp/pcdex/prisma/migrations && cp /main-migrations/migration_lock.toml /tmp/pcdex/prisma/migrations/ && cp -r /main-migrations/20261111000100_mysql_inicial /main-migrations/20261111000200_cuentas_y_ensambles /main-migrations/20261111000300_google_login /main-migrations/20261111000400_google_reauth /main-migrations/20261112000100_verificacion_correo /main-migrations/20261117000100_codigo_corto_verificacion_correo /tmp/pcdex/prisma/migrations/ && cp /proposal/schema-dual-experimental.prisma /tmp/pcdex/prisma/schema.prisma && npx prisma migrate deploy --schema /tmp/pcdex/prisma/schema.prisma && cp /proposal/schema-dual-experimental.prisma /app/prisma/schema.prisma && npx prisma generate && node /app/tests/main-lineage-fixture.mjs && cp -r /local-migrations/202611120001_mysql_initial /local-migrations/202611180001_google_identity /proposal/202611250001_favoritos /proposal/202611250002_google_reauth /proposal/202611250003_google_sin_clave /tmp/pcdex/prisma/migrations/ && npx prisma migrate deploy --schema /tmp/pcdex/prisma/schema.prisma && cp -r /main-migrations/202611250004_version_credenciales /tmp/pcdex/prisma/migrations/ && cp /proposal/schema-credenciales-candidato.prisma /tmp/pcdex/prisma/schema.prisma && npx prisma migrate deploy --schema /tmp/pcdex/prisma/schema.prisma && cp /proposal/schema-credenciales-candidato.prisma /app/prisma/schema.prisma && npx prisma generate && npm run build && node --import tsx --test /app/tests/main-lineage-isolated.test.ts /app/tests/lineage-audit.test.ts && npx prisma migrate status --schema /tmp/pcdex/prisma/schema.prisma && npx prisma migrate diff --from-schema-datasource /tmp/pcdex/prisma/schema.prisma --to-schema-datamodel /tmp/pcdex/prisma/schema.prisma --exit-code' }
    if ($CurrentSource) {
        # Reproduce la etapa anterior a la versión de credenciales sin modificar el esquema del repositorio.
        $migrationCommand = $migrationCommand.Replace('cp /proposal/schema-dual-experimental.prisma', "sed '/^[[:space:]]*credentialVersion Int[[:space:]]*@default(0)/d' /proposal/schema.prisma >")
        $migrationCommand = $migrationCommand.Replace('/proposal/schema-credenciales-candidato.prisma', '/proposal/schema.prisma')
        $migrationCommand = $migrationCommand.Replace('/proposal/202611250001_favoritos', '/local-migrations/202611250001_favoritos').Replace('/proposal/202611250002_google_reauth', '/local-migrations/202611250002_google_reauth').Replace('/proposal/202611250003_google_sin_clave', '/local-migrations/202611250003_google_sin_clave')
    }
    docker run --rm --network $network --env-file $appEnv `
      @extraMounts `
      --mount "type=bind,source=$candidate,target=/proposal,readonly" `
      --mount "type=bind,source=$main,target=/main-migrations,readonly" `
      --mount "type=bind,source=$local,target=/local-migrations,readonly" `
      --mount "type=bind,source=$fixture,target=/app/tests/main-lineage-fixture.mjs,readonly" `
      --mount "type=bind,source=$test,target=/app/tests/main-lineage-isolated.test.ts,readonly" `
      --mount "type=bind,source=$audit,target=/app/scripts/audit-lineages.ts,readonly" `
      --mount "type=bind,source=$auditModule,target=/app/src/modules/migration-audit,readonly" `
      --mount "type=bind,source=$auditTest,target=/app/tests/lineage-audit.test.ts,readonly" `
      --mount "type=bind,source=$bridge,target=/app/src/modules/migration-bridge,readonly" `
      --mount "type=bind,source=$passwordCompatibility,target=/app/src/modules/auth/password-compatibility.ts,readonly" `
      --mount "type=bind,source=$appCandidate,target=/app/src/app.ts,readonly" `
      --mount "type=bind,source=$cryptoCandidate,target=/app/src/modules/auth/crypto.ts,readonly" `
      --mount "type=bind,source=$authCandidate,target=/app/src/modules/auth/auth.routes.ts,readonly" `
      --mount "type=bind,source=$favorites,target=/app/src/modules/favorites,readonly" `
      --mount "type=bind,source=$profile,target=/app/src/modules/profile,readonly" `
      $image sh -c $migrationCommand
    if ($LASTEXITCODE -ne 0) { throw 'Falló la prueba de migraciones desde main.' }
} finally {
    docker stop $database 2>$null | Out-Null
    docker network rm $network 2>$null | Out-Null
    Remove-Item -LiteralPath $mysqlEnv, $appEnv -ErrorAction SilentlyContinue
}
