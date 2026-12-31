param([switch]$Stop,[switch]$NoBrowser)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$pg = Join-Path $PSScriptRoot 'runtime\pg\bin'
$java = Join-Path $PSScriptRoot 'runtime\java\bin\java.exe'
$jar = Join-Path $PSScriptRoot 'runtime\library.jar'
$url = 'http://127.0.0.1:3000'
$state = Join-Path $PSScriptRoot 'local-data'
New-Item -ItemType Directory -Force -Path $state | Out-Null
$db = Join-Path $state 'pgdata'
$pidFile = Join-Path $state 'app.pid'
$app = $null
if(Test-Path $pidFile) {
    $app=Get-Process -Id ([int](Get-Content $pidFile -First 1)) -ErrorAction SilentlyContinue
    if($app -and $app.Path -ne $java){$app=$null}
}
if($Stop){
    if($app){ Stop-Process -Id $app.Id -Force
        $app.WaitForExit(5000) | Out-Null }
    if(Test-Path "$db\postmaster.pid"){ & "$pg\pg_ctl.exe" -D $db -m fast -w stop }
    return
}
function New-LocalSecret {
    $bytes=New-Object byte[] 36
    $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $rng.Dispose()
    return [Convert]::ToBase64String($bytes)
}
if(!$app){
    if(Get-NetTCPConnection -State Listen -LocalPort 3000 -ErrorAction SilentlyContinue){throw 'Port 3000 is occupied.'}
    if(!(Test-Path "$state\config.json")){
        if(Test-Path "$db\PG_VERSION"){ throw 'Database configuration missing' }
        @{db=(New-LocalSecret);jwt=(New-LocalSecret)} | ConvertTo-Json | Set-Content "$state\config.json" -Encoding ASCII
    }
    $cfg=Get-Content "$state\config.json" -Raw | ConvertFrom-Json
    if(!(Test-Path "$db\PG_VERSION")){
        $temp=Join-Path $state ([IO.Path]::GetRandomFileName())
        try {
            [IO.File]::WriteAllText($temp,$cfg.db)
            & "$pg\initdb.exe" -D $db -U postgres -E UTF8 --locale=C -A scram-sha-256 "--pwfile=$temp"
            if($LASTEXITCODE){throw 'Database initialization failed'}
        }finally{[IO.File]::Delete($temp)}
    }
    & "$pg\pg_ctl.exe" -D $db status | Out-Null
    if($LASTEXITCODE){
        & "$pg\pg_ctl.exe" -D $db -l "$state\postgres.log" -o "-h 127.0.0.1 -p 5439" -w start
        if($LASTEXITCODE){throw 'Cannot start database'}
    }
    if(!(Test-Path "$state\accounts.txt")){
        $pwd0='Zy!2'+(New-LocalSecret).Substring(0,12)
        @("Librarian: librarian","Reader: reader","Author: writer","Initial password: $pwd0") | Set-Content "$state\accounts.txt" -Encoding ASCII
    }
    $env:LIBRARY_INITIAL_PASSWORD=((Get-Content "$state\accounts.txt" -Tail 1) -replace '^Initial password: ','')
    $env:DB_URL='jdbc:postgresql://127.0.0.1:5439/postgres'
    $env:DB_USERNAME='postgres'
    $env:DB_PASSWORD=$cfg.db
    $env:JWT_SECRET=$cfg.jwt
    $env:SPRING_PROFILES_ACTIVE='local-library'
    $env:SERVER_ADDRESS='127.0.0.1'
    $env:SERVER_PORT='3000'
    $env:SPRINGDOC_ENABLED='false'
    $env:CORS_ALLOWED_ORIGINS="$url,http://127.0.0.1:5173"
    $env:SPRING_WEB_RESOURCES_STATIC_LOCATIONS='file:./frontend/dist/'
    $env:LOGGING_LEVEL_COM_COMP3111='INFO'
    $qwenEnv = Join-Path $state 'qwen.env'
    if(Test-Path $qwenEnv){
        foreach($line in Get-Content $qwenEnv){
            if($line -match '^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$'){
                [Environment]::SetEnvironmentVariable($matches[1], $matches[2].Trim().Trim('"'), 'Process')
            }
        }
    }
    $app=Start-Process -FilePath $java -ArgumentList "-Dfile.encoding=UTF-8 -Xmx512m -jar ""$jar""" -WorkingDirectory "$PSScriptRoot\library-management-system" -WindowStyle Hidden -RedirectStandardOutput "$state\server.log" -RedirectStandardError "$state\errors.log" -PassThru
    $app.Id | Set-Content $pidFile
}
foreach($i in 1..60){
    if($app.HasExited){ throw "See local-data\server.log" }
    try { $ready=Invoke-RestMethod "$url/api/system/health" -TimeoutSec 2 } catch { $ready=$null }
    if($ready.status -eq 'UP'){
        Write-Output "Ready $url"
        if(!$NoBrowser){ Start-Process $url }
        return
    }
    Start-Sleep -Milliseconds 500
}
throw 'Service did not become ready. See local-data\server.log'
