# Reopen the local Midwood review with its existing database and committee accounts.
$ErrorActionPreference = 'Stop'
$runtime = Join-Path $env:LOCALAPPDATA 'Temp/Midwood-local-api'
$frontend = Join-Path $PSScriptRoot 'frontend'
$pgData = Join-Path $runtime 'pgdata'
$api = Join-Path $runtime 'midwood-api.exe'
$node = (Get-Command node.exe -ErrorAction Stop).Source

function Test-PreviewPort([int] $Port) {
    $client = [Net.Sockets.TcpClient]::new()
    try { return $client.ConnectAsync('127.0.0.1', $Port).Wait(350) -and $client.Connected }
    catch { return $false }
    finally { $client.Dispose() }
}

function Wait-PreviewPort([int] $Port) {
    for ($i = 0; $i -lt 50; $i++) {
        if (Test-PreviewPort $Port) { return }
        Start-Sleep -Milliseconds 200
    }
    throw "The local service on port $Port did not start. Check $runtime for its logs."
}

if (!(Test-PreviewPort 55434)) {
    Start-Process (Join-Path $runtime 'postgres/bin/postgres.exe') -WindowStyle Hidden -ArgumentList '-D', ('"' + $pgData + '"'), '-h', '127.0.0.1', '-p', '55434' -RedirectStandardError (Join-Path $runtime 'postgres-preview.log')
    Wait-PreviewPort 55434
}
if (!(Test-PreviewPort 58142)) {
    # Keep the credentials in the API process and out of the frontend environment.
    $settings = @{}
    $password = [IO.File]::ReadAllText((Join-Path $runtime 'db-password.txt')).Trim()
    $settings['DATABASE_URL'] = "postgres://midwood:$password@127.0.0.1:55434/postgres?sslmode=disable"
    $settings['ALLOWED_ORIGINS'] = 'http://127.0.0.1:5174,http://localhost:5174'
    $settings['LISTEN_HOST'] = '127.0.0.1'
    $settings['PORT'] = '58142'
    $key = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($key) } finally { $rng.Dispose() }
    $settings['AUTH_JWT_SECRET'] = [Convert]::ToBase64String($key)
    $settings['AUTH_BOOTSTRAP_TOKEN'] = [IO.File]::ReadAllText((Join-Path $runtime 'committee-activation.txt')).Trim()
    $previous = @{}
    try {
        foreach ($name in $settings.Keys) {
            $previous[$name] = [Environment]::GetEnvironmentVariable($name,'Process')
            [Environment]::SetEnvironmentVariable($name,$settings[$name],'Process')
        }
        Start-Process $api -WindowStyle Hidden -RedirectStandardOutput (Join-Path $runtime 'api-preview.log') -RedirectStandardError (Join-Path $runtime 'api-preview-errors.log')
    } finally {
        foreach ($name in $previous.Keys) { [Environment]::SetEnvironmentVariable($name,$previous[$name],'Process') }
    }
    Wait-PreviewPort 58142
}
Invoke-RestMethod 'http://127.0.0.1:58142/healthz' | Out-Null
if (!(Test-PreviewPort 5174)) {
    Start-Process $node -WorkingDirectory $frontend -WindowStyle Hidden -ArgumentList 'node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5174','--strictPort'
    Wait-PreviewPort 5174
}
Write-Output 'Midwood preview: http://127.0.0.1:5174/'
