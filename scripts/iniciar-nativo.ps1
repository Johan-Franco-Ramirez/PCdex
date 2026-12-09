# PCdex: Inicia backend (Express) y frontend (Vite) de forma nativa en Windows sin Docker.
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$backendDir = Join-Path $root 'backend'
$frontendDir = Join-Path $root 'frontend'
$envFile = Join-Path $backendDir '.env'

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw 'Node.js no está disponible en el PATH. Instala Node.js 24 LTS desde https://nodejs.org/'
}

$nodeMajor = [int]((node -v).TrimStart('v').Split('.')[0])
if ($nodeMajor -lt 22) {
    throw "Se requiere Node.js >= 22 (recomendado 24). Versión detectada: $(node -v)"
}

if (-not (Test-Path (Join-Path $backendDir 'node_modules')) -or -not (Test-Path (Join-Path $frontendDir 'node_modules'))) {
    throw 'Faltan dependencias. Ejecuta primero: npm ci --prefix backend; npm ci --prefix frontend'
}

if (-not (Test-Path $envFile)) {
    Write-Warning 'No se encontró backend/.env. Crea backend/.env desde backend/.env.example antes de conectar MySQL.'
}

Write-Host 'Iniciando backend nativo (127.0.0.1:3000) y frontend Vite (http://localhost:5173) en ventanas separadas...' -ForegroundColor Cyan

Start-Process powershell -WorkingDirectory $root -ArgumentList @(
    '-NoExit',
    '-Command',
    "npm run dev --prefix `"$backendDir`""
)

Start-Process powershell -WorkingDirectory $root -ArgumentList @(
    '-NoExit',
    '-Command',
    "npm run dev --prefix `"$frontendDir`""
)

Write-Host 'Servicios iniciados. Abre http://localhost:5173/#/home cuando ambos estén listos.' -ForegroundColor Green
