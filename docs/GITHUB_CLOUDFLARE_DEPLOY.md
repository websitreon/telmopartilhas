# Publicação pelo GitHub + Cloudflare

Este repositório publica o Worker `telmopartilhas` a partir da branch `main`.

## 1. Preparar os segredos do GitHub

Antes de integrar a branch de publicação em `main`, abrir:

`GitHub → websitreon/telmopartilhas → Settings → Secrets and variables → Actions`

Criar estes Repository secrets:

- `CLOUDFLARE_ACCOUNT_ID`: ID da conta Cloudflare onde já existem o Worker, a D1 e o R2.
- `CLOUDFLARE_API_TOKEN`: token Cloudflare limitado à conta necessária, com a permissão de edição de Workers (Workers Scripts: Edit / Edit Cloudflare Workers).

Nunca colocar o token no código, no `wrangler.toml`, em Issues ou em mensagens.

## 2. Confirmar recursos Cloudflare existentes

O `wrangler.toml` mantém os bindings já encontrados no repositório:

- D1 binding `DB`, database ID `80d0977f-5cd6-4efa-9e6e-e2656b6f9e59`.
- R2 binding `MEDIA`, bucket `telmo-partilhas-media`.

Não criar outra D1 nem outro bucket com estes nomes sem confirmar primeiro os recursos existentes na conta certa.

## 3. Domínio

O Worker passa a declarar `telmopartilhas.pt` como Custom Domain. O domínio tem de estar adicionado e ativo como zona na mesma conta Cloudflare. Antes do primeiro deploy, confirmar em Cloudflare → Websites que a zona está ativa e que não existe uma configuração DNS/Worker antiga incompatível para o mesmo hostname.

## 4. Palavra-passe do Admin

A autenticação atual do Admin é por palavra-passe única, não por email. No Cloudflare Dashboard:

`Workers & Pages → telmopartilhas → Settings → Variables and Secrets → Add → Secret`

Criar o secret com o nome exato `ADMIN_PASSWORD` e definir uma palavra-passe longa, única e não reutilizada. Não usar o email como password. O email `websitreon@gmail.com` ainda não é validado pelo código atual como política de autorização.

Pode ser adicionada uma camada Cloudflare Access para restringir a página `/admin.html` ao email autorizado, mantendo a autenticação de palavra-passe da aplicação como segunda barreira.

## 5. Publicação

Depois de adicionar os dois secrets ao GitHub e definir `ADMIN_PASSWORD` no Worker, integrar a branch desta alteração em `main`. O GitHub Actions executa:

1. `npm install`
2. `npm run check`
3. `npx wrangler deploy`

O Worker cria/repara as tabelas D1 através de `ensureSchema()` no arranque da API. O workflow não executa migrações destrutivas nem substitui os dados existentes.

## 6. Verificação após publicação

Abrir:

- `https://telmopartilhas.pt/`
- `https://telmopartilhas.pt/api/health`
- `https://telmopartilhas.pt/admin.html`

A rota `/api/health` indica se D1, R2 e o schema estão disponíveis. Não partilhar publicamente a resposta se acrescentar dados sensíveis no futuro.
