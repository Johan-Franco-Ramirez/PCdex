# Comprueba los contratos de cuentas con una base desechable sin puertos publicados.
$ErrorActionPreference = 'Stop'
$tag = [guid]::NewGuid().ToString('N').Substring(0, 12)
$network = "pcdex-pass-net-$tag"
$database = "pcdex-pass-db-$tag"
$mysqlEnv = Join-Path $env:TEMP "pcdex-pass-mysql-$tag.env"
$appEnv = Join-Path $env:TEMP "pcdex-pass-app-$tag.env"
$bytes = [byte[]]::new(32)
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
$password = [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
$databaseUrl = "mysql://pcdex_test:${password}@${database}:3306/pcdex_test_$tag"
@('MYSQL_RANDOM_ROOT_PASSWORD=yes', "MYSQL_DATABASE=pcdex_test_$tag", 'MYSQL_USER=pcdex_test', "MYSQL_PASSWORD=$password") | Set-Content -LiteralPath $mysqlEnv -Encoding ascii
@("DATABASE_URL=$databaseUrl", "TEST_DATABASE_URL=$databaseUrl", 'PCDEX_PASSWORD_TEST_ISOLATED=yes', 'PCDEX_AUTH_INTEGRATION=1', 'PCDEX_CREDENTIALS_INTEGRATION=1', 'PCDEX_PROFILE_INTEGRATION=1') | Set-Content -LiteralPath $appEnv -Encoding ascii
try {
    docker network create --internal $network | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear la red temporal.' }
    docker run -d --rm --name $database --network $network --env-file $mysqlEnv mysql:8.4 | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo iniciar MySQL temporal.' }
    $ready = $false
    for ($i = 0; $i -lt 45; $i++) {
        $previous = $ErrorActionPreference
        try { $ErrorActionPreference = 'Continue'; docker exec $database mysqladmin ping -h 127.0.0.1 --silent 2>$null | Out-Null; $pingExit = $LASTEXITCODE }
        finally { $ErrorActionPreference = $previous }
        if ($pingExit -eq 0) { $ready = $true; break }
        Start-Sleep -Seconds 1
    }
    if (-not $ready) { throw 'MySQL temporal no inició a tiempo.' }
    $source = (Resolve-Path 'backend/src').Path
    $tests = (Resolve-Path 'backend/tests').Path
    $prisma = (Resolve-Path 'backend/prisma').Path
    $api = (Resolve-Path 'backend/api').Path
    docker run --rm --network $network --env-file $appEnv `
      --mount "type=bind,source=$source,target=/app/src,readonly" `
      --mount "type=bind,source=$tests,target=/app/tests,readonly" `
      --mount "type=bind,source=$prisma,target=/app/prisma,readonly" `
      --mount "type=bind,source=$api,target=/app/api,readonly" `
      pcdex-backend-paquetes-final-candidato-20261126 sh -c 'npx prisma generate && npx prisma migrate deploy && node --import tsx --test --test-concurrency=1 tests/auth.integration.ts tests/credentials.integration.ts tests/profile.integration.ts'
    if ($LASTEXITCODE -ne 0) { throw 'Falló la integración de cuentas en MySQL temporal.' }
} finally {
    docker stop $database 2>$null | Out-Null
    docker network rm $network 2>$null | Out-Null
    Remove-Item -LiteralPath $mysqlEnv, $appEnv -ErrorAction SilentlyContinue
}
