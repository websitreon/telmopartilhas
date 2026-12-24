# Instalação Cloudflare — Telmo Partilhas Rallycross

O repositório é o GitHub existente `websitreon/telmopartilhas`, branch
`rebuild/telmopartilhas`. O site antigo e os recursos antigos devem permanecer
intactos até os testes terminarem.

## Recursos novos existentes

- Worker de teste: `telmopartilhas-preview`
- D1: `telmo-partilhas-rx-db`
- D1 ID: `a1c448c5-903d-4fbd-a488-26a9f622f24b`
- R2 bucket: `telmo-partilhas-rx-media`

O ficheiro `wrangler.toml` já referencia os IDs/nomes da nova D1/R2.
Não criar novamente esses recursos e não usar a D1 ou R2 antigas.

## Passo 1 — aplicar a migração

Na Cloudflare:
1. Storage & Databases → D1 SQL Database.
2. Abrir `telmo-partilhas-rx-db`.
3. Escolher Console.
4. Abrir o ficheiro `migrations/0001_initial.sql` neste repositório,
   branch `rebuild/telmopartilhas`.
5. Copiar todo o SQL, colar no Console e carregar Execute.
6. Confirmar em Explore Data que existem 10 tabelas:
   `drivers`, `driver_sessions`, `events`, `event_entries`,
   `race_sessions`, `laps`, `timing_state`, `timing_ingest_log`,
   `media`, `audit_log`.

Também pode ser feito pelo terminal (na raiz do projeto):
```bash
npm install
npx wrangler login
npx wrangler d1 migrations apply DB --remote
```

Executar apenas na D1 nova.

## Passo 2 — criar Worker de teste ligado ao GitHub

Não ligar o repositório ao Worker de produção antigo. Criar uma aplicação Worker separada:
1. Workers & Pages → Create application → Workers.
2. Escolher Connect to Git.
3. Autorizar GitHub.
4. Repositório: `websitreon/telmopartilhas`.
5. Branch: `rebuild/telmopartilhas`.
6. Root directory: `/`.
7. O nome do Worker tem de ser exatamente `telmopartilhas-preview`, igual ao
   campo `name` do `wrangler.toml`.
8. Build command: `npm run check`.
9. Deploy command: `npx wrangler deploy`.
10. Primeiro deploy apenas no endereço `workers.dev`. Não adicionar domínio.

O nome de projeto do Worker tem de coincidir com o nome da configuração Wrangler;
caso contrário o Cloudflare Workers Builds falha.

## Passo 3 — secret de cronometragem

Depois de o Worker de teste existir, abrir a pasta do projeto no terminal e executar:
```bash
npx wrangler secret put TIMING_INGEST_TOKEN
```
Introduzir uma string longa, aleatória e privada quando for solicitado. Não enviar
o valor por chat nem o colocar em ficheiros do GitHub.

## Passo 4 — testar o Worker

Abrir o URL `workers.dev` apresentado no dashboard:
- `/` — homepage.
- `/api/health` — `database: true` e `media_storage: true`.
- `/pilotos.html`, `/classificacoes.html`, `/galeria.html` — páginas públicas.

A API administrativa está deliberadamente bloqueada nos hostnames `workers.dev`,
porque esses endereços não estão protegidos pelo Access da zona personalizada.
Não tentar iniciar sessão Admin no preview.

## Passo 5 — preparar produção mais tarde

Não associar ainda `telmopartilhas.pt`. Primeiro validar público, D1 e R2.
Na fase de produção, configurar Access para `websitreon@gmail.com` nos caminhos
`/admin*` e `/api/admin/*`; depois migrar o hostname sem apagar recursos antigos.
