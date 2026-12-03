# Prueba de mantenimiento. Crea un proyecto Docker nuevo; nunca usa la demo del profesor.
param([switch]$KeepRunning)
$ErrorActionPreference = 'Stop'
Set-Location (Resolve-Path (Join-Path $PSScriptRoot '..'))
$proyecto = 'micro-carmita-v2-test-inicio-' + [Guid]::NewGuid().ToString('N').Substring(0,10)
$archivo = 'output/.env.' + $proyecto
New-Item -ItemType Directory -Path output -Force | Out-Null
$bytes = New-Object byte[] 30
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
$global:clavePruebaDemo = [Convert]::ToBase64String($bytes) + [char]0x00f1
function global:Read-Host {
    param([string]$Prompt,[switch]$AsSecureString)
    if ($AsSecureString) { return (ConvertTo-SecureString $global:clavePruebaDemo -AsPlainText -Force) }
    if ($Prompt -like 'Nombre visible*') { return ('Profesora de Prueba ' + [char]0x00e1) }
    if ($Prompt -like 'Usuario*') { return 'primer_inicio' }
    throw 'Solicitud de entrada inesperada en la prueba.'
}
try {
    & "$PSScriptRoot/iniciar-demo.ps1" -ProjectName $proyecto -EnvFile $archivo -SkipBrowser
    if ($LASTEXITCODE -ne 0) { throw 'Fallo el asistente de primera instalacion.' }
    $body = @{usuario='primer_inicio';clave=$global:clavePruebaDemo} | ConvertTo-Json -Compress
    $sesion = New-Object Microsoft.PowerShell.Commands.WebRequestSession
    $respuesta = Invoke-RestMethod -Uri 'http://127.0.0.1:3000/api/auth/login' -Method Post -ContentType 'application/json; charset=utf-8' -Headers @{Origin='http://127.0.0.1:3000'} -Body ([Text.Encoding]::UTF8.GetBytes($body)) -WebSession $sesion
    if ($respuesta.usuario.rol -ne 'administrador' -or $respuesta.usuario.nombre -ne ('Profesora de Prueba ' + [char]0x00e1)) { throw 'Login o nombre Unicode incorrecto.' }
    $inventario = Invoke-RestMethod -Uri 'http://127.0.0.1:3000/api/inventory' -WebSession $sesion
    if ($inventario.productos.Count -ne 12) { throw 'Se esperaban 12 productos iniciales.' }
    if (-not (Test-Path $archivo)) { throw 'No se genero la configuracion privada.' }
    'OK: primer inicio completo, claves aleatorias, SecureString, login Unicode y 12 productos.'
} finally {
    $global:clavePruebaDemo=$null
    if (-not $KeepRunning -and (Test-Path $archivo)) {
        & docker compose --project-name $proyecto --env-file $archivo -f compose.yaml down
        if ($LASTEXITCODE -ne 0) { Write-Warning 'Revise el cierre de los contenedores de prueba.' }
    }
    Write-Host "Proyecto de prueba: $proyecto. Archivo privado: $archivo. El volumen se conserva."
}
