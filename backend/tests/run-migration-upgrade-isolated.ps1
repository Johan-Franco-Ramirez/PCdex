# Ensaya restauración y migración con datos ficticios en dos MySQL efímeros.
$ErrorActionPreference = 'Stop'
$tag = [guid]::NewGuid().ToString('N').Substring(0,12)
$network = "pcdex-upgrade-net-$tag"
$sourceDb = "pcdex-pass-db-$tag"
$targetDb = "pcdex-pass-db-a$tag"
$tempDir = Join-Path $env:TEMP "pcdex-upgrade-$tag"
New-Item -ItemType Directory -Path (Join-Path $tempDir 'previous/migrations') -Force | Out-Null
Copy-Item -LiteralPath 'backend/prisma/schema.prisma' -Destination (Join-Path $tempDir 'previous/schema.prisma')
Get-ChildItem -LiteralPath 'backend/prisma/migrations' | Where-Object { $_.Name -ne '202612020001_recuperacion_contrasena' } | Copy-Item -Destination (Join-Path $tempDir 'previous/migrations') -Recurse
$mysqlEnv=Join-Path $tempDir 'mysql.env'; $sourceEnv=Join-Path $tempDir 'source.env'; $targetEnv=Join-Path $tempDir 'target.env'
$bytes=[byte[]]::new(32);$rng=[Security.Cryptography.RandomNumberGenerator]::Create();try{$rng.GetBytes($bytes)}finally{$rng.Dispose()}
$password=[BitConverter]::ToString($bytes).Replace('-','').ToLowerInvariant()
@('MYSQL_RANDOM_ROOT_PASSWORD=yes',"MYSQL_DATABASE=pcdex_test_$tag",'MYSQL_USER=pcdex_test',"MYSQL_PASSWORD=$password") | Set-Content -LiteralPath $mysqlEnv -Encoding ascii
foreach($entry in @(@($sourceDb,$sourceEnv),@($targetDb,$targetEnv))){
 $url="mysql://pcdex_test:${password}@$($entry[0]):3306/pcdex_test_$tag"
 @("DATABASE_URL=$url","TEST_DATABASE_URL=$url",'PCDEX_PASSWORD_TEST_ISOLATED=yes') | Set-Content -LiteralPath $entry[1] -Encoding ascii
}
try {
 docker network create --internal $network | Out-Null
 if($LASTEXITCODE -ne 0){throw 'No se pudo crear la red temporal.'}
 foreach($db in @($sourceDb,$targetDb)){
  docker run -d --rm --name $db --network $network --env-file $mysqlEnv mysql:8.4 | Out-Null
  if($LASTEXITCODE -ne 0){throw 'No se pudo iniciar MySQL temporal.'}
 }
 foreach($db in @($sourceDb,$targetDb)){
  $ready=$false
  for($i=0;$i -lt 45;$i++){
   $previous=$ErrorActionPreference
   try{$ErrorActionPreference='Continue';docker exec $db mysqladmin ping -h 127.0.0.1 --silent 2>$null | Out-Null;$ping=$LASTEXITCODE}finally{$ErrorActionPreference=$previous}
   if($ping -eq 0){$ready=$true;break};Start-Sleep -Seconds 1
  }
  if(-not $ready){throw 'MySQL temporal no inició a tiempo.'}
 }
 $prisma=(Resolve-Path 'backend/prisma').Path; $tests=(Resolve-Path 'backend/tests').Path; $previous=(Resolve-Path (Join-Path $tempDir 'previous')).Path
 $image='pcdex-backend-paquetes-final-candidato-20261126'
 docker run --rm --network $network --env-file $sourceEnv --mount "type=bind,source=$prisma,target=/app/prisma,readonly" --mount "type=bind,source=$previous,target=/previous,readonly" --mount "type=bind,source=$tests,target=/app/tests,readonly" $image sh -c 'npx prisma generate && npx prisma migrate deploy --schema=/previous/schema.prisma && node --import tsx tests/migration-upgrade-isolated.ts seed'
 if($LASTEXITCODE -ne 0){throw 'No se pudo preparar el esquema anterior.'}
 # El volcado viaja solo entre los contenedores de prueba; no contiene datos reales.
 docker exec -e "TARGET_DB=$targetDb" $sourceDb bash -c 'set -o pipefail; MYSQL_PWD="$MYSQL_PASSWORD" mysqldump -h 127.0.0.1 -u "$MYSQL_USER" --single-transaction --no-tablespaces --set-gtid-purged=OFF "$MYSQL_DATABASE" | MYSQL_PWD="$MYSQL_PASSWORD" mysql -h "$TARGET_DB" -u "$MYSQL_USER" "$MYSQL_DATABASE"'
 if($LASTEXITCODE -ne 0){throw 'No se pudo restaurar el respaldo de prueba.'}
 docker run --rm --network $network --env-file $targetEnv --mount "type=bind,source=$prisma,target=/app/prisma,readonly" --mount "type=bind,source=$tests,target=/app/tests,readonly" $image sh -c 'npx prisma generate && npx prisma migrate deploy && node --import tsx tests/migration-upgrade-isolated.ts verify'
 if($LASTEXITCODE -ne 0){throw 'Falló la migración del respaldo de prueba.'}
} finally {
 foreach($db in @($sourceDb,$targetDb)){docker stop $db 2>$null | Out-Null}
 docker network rm $network 2>$null | Out-Null
 Remove-Item -LiteralPath $mysqlEnv,$sourceEnv,$targetEnv -ErrorAction SilentlyContinue
}