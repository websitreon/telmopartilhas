$ErrorActionPreference = 'Stop'
$expected = 'https://github.com/websitreon/telmopartilhas.git'
$origin = git remote get-url origin
if ($LASTEXITCODE -ne 0) { throw 'Esta pasta não parece ser um clone Git. Clona primeiro websitreon/telmopartilhas com GitHub Desktop.' }
if ($origin -ne $expected) { throw "Remote inesperado: $origin. Esperado: $expected" }
$branch = 'rebuild/rallycross-from-zero'
git switch -c $branch
if ($LASTEXITCODE -ne 0) { throw 'Não foi possível criar a branch. Confirma se já existe.' }
git add -A
git status --short
Write-Host 'Confirma que as alterações removem o site antigo e adicionam o projeto novo.'
Write-Host 'Quando estiver correto, executa:'
Write-Host "git commit -m 'Replace old site with new Telmo Partilhas Rallycross'"
Write-Host "git push -u origin $branch"
