# Aula 1: as 9 checagens da tabela do cronograma, uma de cada vez, para mostrar no vídeo.
# Usa as rotas da tabela (/public/login e /users). Cria um bairro e um cliente de teste no backend
# ligado; por isso, use com o ambiente do vídeo (video\preparar-ambiente.cmd), não com o banco real.
#
#   video\checagens-aula1.cmd            uma checagem por vez (Enter avança)
#   video\checagens-aula1.cmd -Direto    tudo de uma vez, sem pausas e sem abrir o jwt.io
param([string]$Base = 'http://127.0.0.1:8080', [switch]$Direto)
$ErrorActionPreference = 'Stop'
$resultados = New-Object System.Collections.Generic.List[object]

function Wait-Enter([string]$texto = 'Enter para enviar') { if (-not $Direto) { [void](Read-Host "   [$texto]") } }
function Invoke-Api([string]$metodo, [string]$rota, $corpo = $null, [string]$token = '') {
    $p = @{ UseBasicParsing = $true; Method = $metodo; Uri = "$Base$rota"; Headers = @{} }
    if ($token) { $p.Headers.Authorization = "Bearer $token" }
    if ($null -ne $corpo) {
        $p.ContentType = 'application/json; charset=utf-8'
        $p.Body = [Text.Encoding]::UTF8.GetBytes(($corpo | ConvertTo-Json -Compress))
    }
    try {
        $r = Invoke-WebRequest @p
        return [pscustomobject]@{ Status = [int]$r.StatusCode; Texto = [Text.Encoding]::UTF8.GetString($r.RawContentStream.ToArray()) }
    } catch {
        if (-not $_.Exception.Response) { throw "Sem resposta de $Base. O backend está ligado?" }
        return [pscustomobject]@{ Status = [int]$_.Exception.Response.StatusCode; Texto = "$($_.ErrorDetails.Message)" }
    }
}
function ConvertFrom-Base64Url([string]$s) {
    $s = $s.Replace('-', '+').Replace('_', '/')
    switch ($s.Length % 4) { 2 { $s += '==' } 3 { $s += '=' } }
    [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($s))
}
function ConvertTo-Base64Url([string]$texto) {
    [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($texto)).TrimEnd('=').Replace('+', '-').Replace('/', '_')
}
function Write-Passo([int]$n, [string]$requisicao, [string]$token, [string]$esperado, [string]$mostra) {
    Write-Host ''
    Write-Host "#$n  $requisicao" -ForegroundColor Cyan
    Write-Host "    Token: $token   |   Esperado: $esperado   |   $mostra" -ForegroundColor DarkGray
}
function Write-Resultado([int]$n, [string]$requisicao, [int]$esperado, $resposta, [string]$detalhe = '') {
    $ok = $resposta.Status -eq $esperado
    $cor = if ($ok) { 'Green' } else { 'Red' }
    Write-Host "    Resposta: $($resposta.Status)  $(if ($ok) { 'OK' } else { "DIFERENTE do esperado ($esperado)" })" -ForegroundColor $cor
    if ($detalhe) { Write-Host "    $detalhe" }
    $resultados.Add([pscustomobject]@{ '#' = $n; 'Requisição' = $requisicao; Esperado = $esperado; Obtido = $resposta.Status; OK = $(if ($ok) { 'sim' } else { 'NÃO' }) })
}
function Get-Curto([string]$token) { if ($token.Length -gt 48) { $token.Substring(0, 48) + '...' } else { $token } }

Write-Host '=== Aula 1: regras de segurança da API (tabela do cronograma) ===' -ForegroundColor Yellow
Write-Host "Backend: $Base"
$marca = Get-Date -Format 'HHmmss'

# 1
Write-Passo 1 'GET /imoveis' 'nenhum' '200' 'A vitrine é pública'
Wait-Enter
$r = Invoke-Api GET '/imoveis'
$qtd = if ($r.Status -eq 200) { @(($r.Texto | ConvertFrom-Json) | ForEach-Object { $_ }).Count } else { 0 }
Write-Resultado 1 'GET /imoveis' 200 $r "Imóveis na vitrine: $qtd"

# 2
Write-Passo 2 'POST /public/login  {"email":"admin@example.com","password":"..."}' 'nenhum' '200 com token e tipo' 'Como o login responde'
Wait-Enter
$r = Invoke-Api POST '/public/login' @{ email = 'admin@example.com'; password = 'AdminTeste123!' }
$tokenAdmin = ''
if ($r.Status -eq 200) { $j = $r.Texto | ConvertFrom-Json; $tokenAdmin = $j.token }
Write-Resultado 2 'POST /public/login (admin)' 200 $r $(if ($tokenAdmin) { "token: $(Get-Curto $tokenAdmin)`n    tipo: $($j.tipo)" })

# 3
Write-Passo 3 'Colar o token no jwt.io' '-' 'sub, tipo e exp' 'O token é legível, mas não pode ser alterado'
if ($tokenAdmin) {
    $dados = ConvertFrom-Base64Url $tokenAdmin.Split('.')[1] | ConvertFrom-Json
    $expira = [DateTimeOffset]::FromUnixTimeSeconds([long]$dados.exp).LocalDateTime
    Write-Host "    Conteúdo do token: sub=$($dados.sub)  tipo=$($dados.tipo)  exp=$($dados.exp) ($($expira.ToString('dd/MM/yyyy HH:mm:ss')))"
    try { Set-Clipboard -Value $tokenAdmin; Write-Host '    O token do admin foi copiado: cole no jwt.io (Ctrl+V) e mostre sub, tipo e exp.' } catch { Write-Host "    Token completo: $tokenAdmin" }
    if (-not $Direto) { Wait-Enter 'Enter para abrir o jwt.io'; Start-Process 'https://jwt.io' }
    $ok3 = [bool]($dados.sub -and $dados.tipo -and $dados.exp)
    $resultados.Add([pscustomobject]@{ '#' = 3; 'Requisição' = 'Token no jwt.io'; Esperado = 'sub, tipo, exp'; Obtido = $(if ($ok3) { 'sub, tipo, exp' } else { 'faltando' }); OK = $(if ($ok3) { 'sim' } else { 'NÃO' }) })
}

# 4
Write-Passo 4 'POST /bairros' 'nenhum' '401' 'Rota protegida sem login'
Wait-Enter
Write-Resultado 4 'POST /bairros (sem token)' 401 (Invoke-Api POST '/bairros' @{ nome = "Bairro sem login $marca" })

# 5
$bairro = "Bairro do vídeo $marca"
Write-Passo 5 "POST /bairros  {`"nome`":`"$bairro`"}" 'admin' '201' 'Admin tem permissão'
Wait-Enter
Write-Resultado 5 'POST /bairros (admin)' 201 (Invoke-Api POST '/bairros' @{ nome = $bairro } $tokenAdmin)

# 6
$emailCliente = "cliente.video.$marca@example.com"
Write-Passo 6 "POST /users  {`"nome`":`"Cliente do Vídeo`",`"email`":`"$emailCliente`",`"password`":`"...`",`"tipo`":`"USER`"}" 'admin' '201' 'Só o admin cadastra usuários'
Wait-Enter
Write-Resultado 6 'POST /users (admin cria cliente)' 201 (Invoke-Api POST '/users' @{ nome = 'Cliente do Vídeo'; email = $emailCliente; password = 'Cliente123!'; tipo = 'USER' } $tokenAdmin)

# 7
Write-Passo 7 "POST /public/login  {`"email`":`"$emailCliente`",`"password`":`"...`"}" 'nenhum' '200 com "tipo":"USER"' 'Login do cliente criado'
Wait-Enter
$r = Invoke-Api POST '/public/login' @{ email = $emailCliente; password = 'Cliente123!' }
$tokenCliente = ''
if ($r.Status -eq 200) { $j = $r.Texto | ConvertFrom-Json; $tokenCliente = $j.token }
if ($r.Status -eq 200 -and $j.tipo -ne 'USER') { $r = [pscustomobject]@{ Status = -1; Texto = $r.Texto } }
Write-Resultado 7 'POST /public/login (cliente)' 200 $r $(if ($tokenCliente) { "tipo: $($j.tipo)" })

# 8
Write-Passo 8 'POST /bairros' 'cliente' '403' 'Logado, mas sem permissão'
Wait-Enter
Write-Resultado 8 'POST /bairros (cliente)' 403 (Invoke-Api POST '/bairros' @{ nome = "Bairro do cliente $marca" } $tokenCliente)

# 9
Write-Passo 9 'POST /bairros com o token alterado no jwt.io' 'adulterado' '401' 'Assinatura inválida'
$adulterado = ''
if (-not $Direto) {
    Write-Host '    No jwt.io, cole o token do cliente, troque "tipo" e "role" de USER para ADMIN e copie o token novo.'
    try { Set-Clipboard -Value $tokenCliente; Write-Host '    (O token do cliente já foi copiado.)' } catch { Write-Host "    Token do cliente: $tokenCliente" }
    $adulterado = (Read-Host '   Cole aqui o token alterado (ou só Enter para o script alterar sozinho)').Trim()
}
if (-not $adulterado) {
    $partes = $tokenCliente.Split('.')
    $payload = (ConvertFrom-Base64Url $partes[1]) -replace '"(role|tipo)":"USER"', '"$1":"ADMIN"'
    $adulterado = "$($partes[0]).$(ConvertTo-Base64Url $payload).$($partes[2])"
    Write-Host "    Conteúdo alterado (assinatura original mantida): $payload"
}
Write-Resultado 9 'POST /bairros (token adulterado)' 401 (Invoke-Api POST '/bairros' @{ nome = "Bairro adulterado $marca" } $adulterado)

Write-Host ''
Write-Host '=== Resumo ===' -ForegroundColor Yellow
$resultados | Format-Table -AutoSize | Out-String -Width 160 | Write-Host
$falhas = @($resultados | Where-Object { $_.OK -ne 'sim' }).Count
if ($falhas) { Write-Host "$falhas checagem(ns) diferente(s) do esperado." -ForegroundColor Red; exit 1 }
Write-Host 'Todas as 9 checagens deram o resultado esperado.' -ForegroundColor Green
