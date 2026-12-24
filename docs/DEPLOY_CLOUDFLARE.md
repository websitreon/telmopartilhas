# Publicação — usando o GitHub existente

Este projeto é novo, mas usa o repositório GitHub existente `websitreon/telmopartilhas`. Não criar outro repositório. O procedimento substitui os ficheiros do site antigo por esta aplicação nova, mantendo o repositório.

## 0. Substituir os ficheiros no mesmo repositório

1. Abrir `https://github.com/websitreon/telmopartilhas` e clonar com GitHub Desktop.
2. Criar uma branch local `rebuild/rallycross-from-zero`.
3. Extrair o ZIP e copiar o conteúdo da pasta `telmo-partilhas-rallycross/` para a raiz da pasta local clonada. Copiar o conteúdo, não criar uma pasta aninhada.
4. Substituir ficheiros com o mesmo nome e remover os ficheiros antigos que não pertencem ao projeto novo. Manter a pasta oculta `.git`.
5. Fazer commit e Push origin. Abrir Pull Request para `main`.
6. O workflow executa `npm run check` no Pull Request. Só faz deploy quando o PR for integrado em `main`.

O domínio antigo continua no Worker anterior até à troca final. Para garantir um teste isolado, o Worker novo chama-se `telmo-partilhas-rallycross` e começa apenas em `workers.dev`.

## 1. Criar recursos Cloudflare novos

Na pasta do projeto, autenticar Wrangler: 

```bash
npm install
npx wrangler login
npx wrangler whoami
```

Criar uma D1 independente:

```bash
npx wrangler d1 create telmo-partilhas-rx-db
```

Copiar o `database_id` devolvido e substituir `REPLACE_WITH_NEW_D1_DATABASE_ID` em `wrangler.toml`. Manter `database_name = "telmo-partilhas-rx-db"`.

Criar um bucket R2 independente:

```bash
npx wrangler r2 bucket create telmo-partilhas-rx-media
```

Aplicar a migração à D1 nova:

```bash
npx wrangler d1 migrations apply DB --remote
```

A migração cria as tabelas próprias da aplicação: `drivers`, `driver_sessions`, `events`, `event_entries`, `race_sessions`, `laps`, `timing_state`, `timing_ingest_log`, `media` e `audit_log`. Não aplicar esta migração à D1 antiga.

## 2. Configurar segredos no GitHub

Em `GitHub → websitreon/telmopartilhas → Settings → Secrets and variables → Actions`, criar:

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`

O token deve ter permissão de edição de Workers na conta certa. Não colocar o token em ficheiros, commits ou mensagens.

## 3. Segredos Cloudflare

Definir o token de cronometragem:

```bash
npx wrangler secret put TIMING_INGEST_TOKEN
```

`ADMIN_EMAILS` já está declarado em `wrangler.toml` com `websitreon@gmail.com`. O `TIMING_MIN_LAP_MS` predefinido é 8000 ms.

## 4. Proteger o painel com Cloudflare Access

Antes de abrir o painel a utilizadores, criar aplicações Self-hosted no Cloudflare Zero Trust → Access → Applications:

1. Hostname `telmopartilhas.pt`, caminho `/admin*`.
2. Hostname `telmopartilhas.pt`, caminho `/api/admin/*`.
3. Política Allow com o email `websitreon@gmail.com`, sem políticas públicas/BYPASS.

Para o ambiente temporário `workers.dev`, usar também as regras de Access compatíveis com o hostname de staging, ou manter o painel indisponível publicamente até configurar a política.

## 5. Primeiro deploy de teste

A configuração inicial mantém `workers_dev = true` e o bloco de domínio desativado. Depois de criar a D1/R2, preencher o ID D1, aplicar a migração e adicionar os secrets, integrar o PR em `main`. O GitHub Actions valida e publica o novo Worker.

Abrir o endereço `workers.dev` apresentado pela Cloudflare e verificar:

- `/` — página inicial
- `/api/health` — deve indicar `database: true` e `media_storage: true`
- `/admin/` — acesso protegido
- `/classificacoes.html` — classificação
- `/galeria.html` — galeria

## 6. Trocar o domínio principal (só depois dos testes)

Quando decidires substituir o site antigo:

1. Confirmar que `telmopartilhas.pt` está ativo como zona na mesma conta Cloudflare.
2. No Worker/site antigo, remover apenas a associação do hostname `telmopartilhas.pt`; não apagar o Worker, D1 nem R2 antigos.
3. Em `wrangler.toml`, ativar `workers_dev = false` e descomentar o bloco `[[routes]]` com `pattern = "telmopartilhas.pt"` e `custom_domain = true`.
4. Fazer commit e push para `main`.
5. Confirmar Cloudflare Access em `/admin*` e `/api/admin/*`.

## 7. Primeiro arranque operacional

Depois de aceder ao painel, criar os pilotos, provas e inscrições. Para cada inscrição, atribuir um código de transponder. Criar uma sessão, iniciar a sessão e testar primeiro com entrada manual. Só depois ligar o decoder físico ao endpoint de ingestão.

## Aviso de produção

Esta versão não conhece o fabricante do decoder nem o regulamento específico da prova. A classificação implementada é provisória: em `laps_time`, mais voltas primeiro e menor tempo acumulado em igualdade; em `best_lap`, menor volta primeiro. Penalizações, joker lap, bandeiras, exclusões, mangas e progressão para finais podem exigir regras específicas adicionais.
