param(
    [ValidatePattern('^[a-z0-9][a-z0-9_-]+$')][string]$ProjectName = 'micro-carmita-v2-demo',
    [string]$EnvFile = '.env.demo',
    [switch]$SkipBrowser
)
$ErrorActionPreference = 'Stop'
$OutputEncoding = New-Object Text.UTF8Encoding($false)
Set-Location (Resolve-Path (Join-Path $PSScriptRoot '..'))

function Invoke-Compose([string[]]$Arguments) {
    & docker compose --project-name $ProjectName --env-file $EnvFile -f compose.yaml @Arguments
    if ($LASTEXITCODE -ne 0) { throw "Docker Compose fallo (codigo $LASTEXITCODE). Revise el error anterior; no borre los volumenes." }
}
function New-Secret {
    $bytes = New-Object byte[] 36
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    return [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+','-').Replace('/','_')
}
try {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        throw 'Falta Docker Desktop. Instalelo desde https://docs.docker.com/desktop/setup/install/windows-install/ y abra Docker Desktop.'
    }
    & docker compose version
    if ($LASTEXITCODE -ne 0) { throw 'Docker Compose no esta disponible. Actualice Docker Desktop.' }
    $motor = & docker info --format '{{.OSType}}'
    if ($LASTEXITCODE -ne 0 -or $motor -ne 'linux') { throw 'Abra Docker Desktop, active contenedores Linux y espere a que el motor este funcionando.' }
    # Detectar puerto ocupado antes de construir o crear la base. Un inicio repetido
    # admite solamente el contenedor app de este mismo proyecto ya en ejecucion.
    $ocupado = $false
    $probe = New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback,3000)
    try { $probe.Start() } catch { $ocupado = $true } finally { $probe.Stop() }
    if ($ocupado) {
        $propio = & docker ps --filter "label=com.docker.compose.project=$ProjectName" --filter 'label=com.docker.compose.service=app' --format '{{.Ports}}'
        if ($LASTEXITCODE -ne 0 -or ($propio -join '') -notmatch '127\.0\.0\.1:3000->3000/tcp') {
            throw 'El puerto 3000 esta ocupado por otra aplicacion. Cierrela manualmente o libere el puerto antes de continuar. No se han terminado procesos.'
        }
    }
    if (-not (Test-Path -LiteralPath $EnvFile)) {
        $volumen = & docker volume ls --filter "label=com.docker.compose.project=$ProjectName" --filter 'label=com.docker.compose.volume=mysql_demo_data' -q
        if ($LASTEXITCODE -ne 0) { throw 'No se pudieron comprobar los volumenes existentes.' }
        if ($volumen) { throw "Existe una base persistente pero falta $EnvFile. Restaure ese archivo original; no se cambiaran sus contrasenas ni se borraran datos." }
        $contents = "DEMO_ROOT_PASSWORD=$(New-Secret)`nDEMO_DB_PASSWORD=$(New-Secret)`n"
        [IO.File]::WriteAllText((Join-Path (Get-Location) $EnvFile), $contents, (New-Object Text.UTF8Encoding($false)))
        Write-Host 'Credenciales locales de demostracion generadas.'
    }
    Invoke-Compose -Arguments @('config','--quiet')
    Write-Host 'Preparando Micro Carmita y MySQL. La primera descarga puede tardar varios minutos...'
    Invoke-Compose -Arguments @('up','-d','--build','--wait','--wait-timeout','360')
    $estado = (& docker compose --project-name $ProjectName --env-file $EnvFile -f compose.yaml exec -T app node backend/demo-status.js | Out-String).Trim()
    if ($LASTEXITCODE -ne 0) { throw "No se pudo comprobar la cuenta inicial: $estado" }
    if ($estado -eq 'SIN_USUARIOS') {
        Write-Host 'Primera ejecucion: cree su cuenta Administrador.'
        $nombre = Read-Host 'Nombre visible'
        $usuario = Read-Host 'Usuario (letras, numeros, punto, guion; 3-30 caracteres)'
        $clave = Read-Host 'Contrasena de administrador (8-128 caracteres, evite claves comunes)' -AsSecureString
        $datos = $null
        try {
            $datos = @{ nombre=$nombre; usuario=$usuario; clave=[System.Net.NetworkCredential]::new('', $clave).Password } | ConvertTo-Json -Compress
            # Windows PowerShell 5 puede convertir stdin a ASCII. Escapar cada
            # unidad UTF-16 conserva tildes, simbolos y emojis en el JSON.
            $datos = [regex]::Replace($datos, '[^\x00-\x7F]', [Text.RegularExpressions.MatchEvaluator]{
                param($coincidencia)
                '\u{0:x4}' -f [int][char]$coincidencia.Value
            })
            # La clave viaja por stdin, no en argumentos, variables Docker ni registros.
            $datos | & docker compose --project-name $ProjectName --env-file $EnvFile -f compose.yaml exec -T app node backend/demo-bootstrap.js
            if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear el Administrador. Corrija los datos y vuelva a ejecutar INICIAR-MICRO-CARMITA.cmd.' }
        } finally { $datos = $null; $clave.Dispose() }
    } elseif ($estado -ne 'CON_USUARIOS') { throw "Estado de usuarios desconocido: $estado" }
    Write-Host 'Comprobando contenido de demostracion...'
    Invoke-Compose -Arguments @('exec','-T','app','node','backend/demo-seed.js')
    Invoke-Compose -Arguments @('exec','-T','app','node','backend/demo-status.js','--health')
    if (-not $SkipBrowser) { Start-Process 'http://127.0.0.1:3000' }
    Write-Host 'Micro Carmita disponible en http://127.0.0.1:3000'
    Write-Host 'Para detener: DETENER-MICRO-CARMITA.cmd. Los datos se conservan.'
} catch {
    Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
