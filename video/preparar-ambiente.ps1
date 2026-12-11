# Sobe um ambiente limpo para gravar o vídeo: backend com banco em memória e dados de demonstração,
# caixa de email local e o site React. O banco real (data/) e as fotos reais (uploads/) não são usados.
#
#   video\preparar-ambiente.cmd             sobe tudo; Enter nesta janela encerra tudo
#   video\preparar-ambiente.cmd -Manter     sobe tudo e deixa rodando
#   video\preparar-ambiente.cmd -Encerrar   encerra o que foi deixado rodando
param([switch]$Manter, [switch]$Encerrar, [switch]$SemNavegador)
$ErrorActionPreference = 'Stop'
$projeto = Split-Path -Parent $PSScriptRoot
$pasta = Join-Path $env:TEMP 'patio-video'
$arqPids = Join-Path $pasta 'processos.txt'

function Stop-Arvore([int]$id, [int]$nivel = 0) {
    if ($nivel -gt 8) { return }
    foreach ($f in @(Get-CimInstance Win32_Process -Filter "ParentProcessId=$id" -ErrorAction SilentlyContinue)) {
        Stop-Arvore $f.ProcessId ($nivel + 1)
    }
    Stop-Process -Id $id -Force -ErrorAction SilentlyContinue
}
function Stop-Ambiente {
    if (-not (Test-Path $arqPids)) { return }
    $gravado = (Get-Item $arqPids).LastWriteTime
    foreach ($linha in Get-Content $arqPids) {
        if ($linha -notmatch '^\d+$') { continue }
        $p = Get-Process -Id ([int]$linha) -ErrorAction SilentlyContinue
        # Só encerra processos iniciados antes da lista ser gravada (evita PID reaproveitado pelo Windows).
        if ($p -and $p.StartTime -le $gravado) { Stop-Arvore $p.Id }
    }
    Remove-Item $arqPids -Force
}
function Wait-Url([string]$url, [int]$segundos, $processo) {
    $fim = (Get-Date).AddSeconds($segundos)
    while ((Get-Date) -lt $fim) {
        if ($processo -and $processo.HasExited) { return $false }
        try { if ((Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 3).StatusCode -eq 200) { return $true } } catch { }
        Start-Sleep -Seconds 2
    }
    return $false
}

if ($Encerrar) { Stop-Ambiente; Write-Host 'Ambiente do vídeo encerrado.' -ForegroundColor Green; exit 0 }

$ocupadas = foreach ($porta in 8080, 5173, 2525, 8025) {
    $c = @(Get-NetTCPConnection -LocalPort $porta -State Listen -ErrorAction SilentlyContinue)
    if ($c.Count) { "  porta $porta (processo $($c[0].OwningProcess) $((Get-Process -Id $c[0].OwningProcess -ErrorAction SilentlyContinue).ProcessName))" }
}
if ($ocupadas) {
    Write-Host 'Estas portas já estão em uso:' -ForegroundColor Red
    $ocupadas | ForEach-Object { Write-Host $_ }
    Write-Host 'Feche o backend, o site (npm run dev) ou a caixa de email que estiverem abertos e rode de novo.'
    Write-Host 'Se foi este script com -Manter: video\preparar-ambiente.cmd -Encerrar'
    exit 1
}

if (Test-Path $pasta) { Remove-Item $pasta -Recurse -Force }
New-Item -ItemType Directory -Force (Join-Path $pasta 'uploads'), (Join-Path $pasta 'emails') | Out-Null
$processos = @()
try {
    Write-Host '1/4 Caixa de email local...' -ForegroundColor Cyan
    $node = (Get-Command node.exe).Source
    $processos += Start-Process $node -PassThru -WindowStyle Hidden -WorkingDirectory $PSScriptRoot `
        -ArgumentList "`"$PSScriptRoot\caixa-email-teste.mjs`" `"$pasta\emails`"" `
        -RedirectStandardOutput "$pasta\caixa.log" -RedirectStandardError "$pasta\caixa-erro.log"

    Write-Host '2/4 Backend com banco em memória (leva uns 30 segundos)...' -ForegroundColor Cyan
    $config = [ordered]@{
        'spring.datasource.url' = 'jdbc:h2:mem:patio-video;DB_CLOSE_DELAY=-1'
        'app.upload-dir' = (Join-Path $pasta 'uploads').Replace('\', '/')
        'app.admin.email' = 'admin@example.com'
        'app.admin.password' = 'AdminTeste123!'
        'app.mail.transport' = 'smtp'
        'spring.mail.host' = '127.0.0.1'
        'spring.mail.port' = 2525
        'spring.mail.username' = ''
        'spring.mail.password' = ''
        'spring.mail.properties.mail.smtp.auth' = 'false'
        'spring.mail.properties.mail.smtp.starttls.enable' = 'false'
        'spring.mail.properties.mail.smtp.starttls.required' = 'false'
        'app.mail.from' = 'imobiliaria@example.com'
        'app.mail.contato' = 'imobiliaria@example.com'
    }
    $anterior = $env:SPRING_APPLICATION_JSON
    $env:SPRING_APPLICATION_JSON = $config | ConvertTo-Json -Compress
    try {
        $backend = Start-Process cmd.exe -PassThru -WindowStyle Hidden -WorkingDirectory $projeto `
            -ArgumentList '/c', 'mvn.cmd -B "-Dmaven.repo.local=../.m2/repository" spring-boot:run' `
            -RedirectStandardOutput "$pasta\backend.log" -RedirectStandardError "$pasta\backend-erro.log"
        $processos += $backend
    } finally { $env:SPRING_APPLICATION_JSON = $anterior }

    Write-Host '3/4 Site React (Vite)...' -ForegroundColor Cyan
    $site = Start-Process cmd.exe -PassThru -WindowStyle Hidden -WorkingDirectory (Join-Path $projeto 'frontend') `
        -ArgumentList '/c', 'npm.cmd run dev' `
        -RedirectStandardOutput "$pasta\site.log" -RedirectStandardError "$pasta\site-erro.log"
    $processos += $site
    $processos.Id | Set-Content $arqPids

    if (-not (Wait-Url 'http://127.0.0.1:8080/imoveis' 240 $backend)) { throw "O backend não subiu. Veja $pasta\backend.log" }
    if (-not (Wait-Url 'http://127.0.0.1:5173/' 60 $site)) { throw "O site não subiu. Veja $pasta\site.log" }
    if (-not (Wait-Url 'http://127.0.0.1:8025/' 10 $null)) { throw "A caixa de email não subiu. Veja $pasta\caixa-erro.log" }

    Write-Host '4/4 Dados de demonstração (imóveis, fotos, cliente e corretor)...' -ForegroundColor Cyan
    & $node (Join-Path $projeto 'scripts\dados-demo.mjs')
    if ($LASTEXITCODE -ne 0) { throw 'O script de dados de demonstração falhou.' }
} catch {
    Write-Host "ERRO: $($_.Exception.Message)" -ForegroundColor Red
    Stop-Ambiente
    foreach ($p in $processos) { if ($p -and -not $p.HasExited) { Stop-Arvore $p.Id } }
    exit 1
}

Write-Host ''
Write-Host 'Ambiente do vídeo pronto (banco em memória: ao encerrar, tudo volta ao estado inicial).' -ForegroundColor Green
Write-Host '  Site ................ http://127.0.0.1:5173'
Write-Host '  Caixa de email ...... http://127.0.0.1:8025'
Write-Host '  API ................. http://127.0.0.1:8080'
Write-Host ''
Write-Host '  Administrador ....... admin@example.com     / AdminTeste123!'
Write-Host '  Corretor ............ corretor@example.com  / Corretor123!'
Write-Host '  Cliente ............. cliente@example.com   / Cliente123!   (nome: Cliente Demonstração)'
Write-Host ''
if (-not $SemNavegador) { Start-Process 'http://127.0.0.1:5173/'; Start-Process 'http://127.0.0.1:8025/' }

if ($Manter) { Write-Host 'Deixado rodando. Para encerrar: video\preparar-ambiente.cmd -Encerrar'; exit 0 }
try {
    [void](Read-Host 'Pressione Enter para encerrar tudo (não feche esta janela pelo X)')
} finally {
    Stop-Ambiente
    Write-Host 'Ambiente do vídeo encerrado.' -ForegroundColor Green
}
