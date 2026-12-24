# Telmo Partilhas — plataforma Rallycross nova

Aplicação nova, criada de raiz. O repositório GitHub usado continua a ser
`websitreon/telmopartilhas`. Não reutiliza código, conteúdo, esquema SQL nem
dados da aplicação anterior.

## O que inclui

- Website público responsivo com identidade Telmo Partilhas.
- Diretório público de pilotos e calendário de provas.
- Classificações e página de live timing com atualização automática.
- Galeria pública servida a partir do Cloudflare R2.
- Portal reservado de pilotos com login e histórico pessoal.
- Administração protegida por Cloudflare Access, com gestão de pilotos, provas,
  inscrições/transponders, sessões, tempos manuais e fotografias.
- API de ingestão de passagens de transponder, protegida por
  `TIMING_INGEST_TOKEN`.
- Nova base de dados Cloudflare D1 e novo bucket R2, independentes dos recursos antigos.

## GitHub e branch

- Repositório: `websitreon/telmopartilhas`
- Branch de trabalho: `rebuild/telmopartilhas`
- Não criar outro repositório.

O site antigo na produção deve permanecer intacto durante a fase de teste.

## Recursos Cloudflare novos (já criados)

- Worker de teste: `telmopartilhas-preview`
- D1: `telmo-partilhas-rx-db`
- D1 ID: `a1c448c5-903d-4fbd-a488-26a9f622f24b`
- R2: `telmo-partilhas-rx-media`
- Domínio final pretendido: `telmopartilhas.pt`

A configuração `wrangler.toml` aponta para a D1 e o R2 novos. Não altera os
recursos antigos. O primeiro Worker de teste deve ser criado com o nome exato
`telmopartilhas-preview`, para corresponder ao campo `name` do Wrangler.

## Instalar a migração D1

Abrir Cloudflare → Storage & Databases → D1 SQL Database →
`telmo-partilhas-rx-db` → Console.

Copiar e executar o conteúdo de
`migrations/0001_initial.sql` a partir desta branch. A migração cria 10 tabelas:
`drivers`, `driver_sessions`, `events`, `event_entries`, `race_sessions`,
`laps`, `timing_state`, `timing_ingest_log`, `media` e `audit_log`.

Verificar no separador Explore Data que aparecem estas tabelas. Executar
**apenas** na D1 nova, nunca na antiga.

Também é possível aplicar pelo terminal, na raiz do projeto:

```bash
npm install
npx wrangler login
npx wrangler d1 migrations apply DB --remote
```

## Criar o Worker de teste com GitHub

1. Cloudflare → Workers & Pages → Create application → Workers.
2. Escolher Connect to Git.
3. Autorizar GitHub e selecionar o repositório `websitreon/telmopartilhas`.
4. Selecionar a branch `rebuild/telmopartilhas`.
5. Root directory: `/`.
6. Confirmar que o Worker criado tem o nome `telmopartilhas-preview`.
7. Deploy command: `npx wrangler deploy`; build command: `npm run check`.
8. Manter o primeiro deploy apenas em `workers.dev`; não configurar ainda
   `telmopartilhas.pt`.

O nome do projeto Worker no dashboard tem de coincidir com o `name` em
`wrangler.toml`. A Cloudflare falha o build quando estes nomes não coincidem.

## Segredos e proteção

No Worker de teste, criar o secret:

```bash
npx wrangler secret put TIMING_INGEST_TOKEN
```

O preview em `workers.dev` bloqueia as APIs administrativas. Antes de ativar
admin no domínio final, configurar Cloudflare Access em `/admin*` e
`/api/admin/*`, com política Allow apenas para `websitreon@gmail.com`.
O Worker verifica o email fornecido pelo Access e recusa os pedidos com hostname
`workers.dev`.

Nunca colocar tokens, passwords ou `.dev.vars` no GitHub.

## Verificar o primeiro deploy

Abrir o endereço `workers.dev` que a Cloudflare apresentar e testar:

- `/` — homepage
- `/api/health` — deve indicar `database: true` e `media_storage: true`
- `/pilotos.html` — diretório público de pilotos
- `/classificacoes.html` — classificações
- `/galeria.html` — galeria
- `/admin/` — interface carrega, mas API administrativa fica bloqueada no preview

## Trocar o domínio principal (só depois dos testes)

A troca de `telmopartilhas.pt` fica para uma etapa separada. Nessa altura:
1. Configurar Cloudflare Access no hostname final.
2. Confirmar que as APIs administrativas não podem ser acedidas por origem sem Access.
3. Preparar o Worker de produção e bindings finais.
4. Retirar o hostname apenas do Worker antigo, sem apagar o Worker, D1 ou R2 antigos.
5. Associar o domínio ao novo Worker e verificar DNS/HTTPS.

## Cronometragem

Endpoint: `POST /api/timing/pass`.

Cabeçalho obrigatório:

```http
Authorization: Bearer <TIMING_INGEST_TOKEN>
Content-Type: application/json
```

Payload de exemplo:

```json
{
  "pass_id": "decoder-01-event-44",
  "session_id": "UUID-DA-SESSAO-ATIVA",
  "transponder_code": "123456789",
  "passed_at": "2026-06-14T11:24:18.327Z"
}
```

A primeira passagem de cada transponder cria a referência. A passagem seguinte
gera a volta. Passagens repetidas são deduplicadas pelo `pass_id`, e o tempo
mínimo de volta impede registos demasiado próximos. O adaptador para o decoder
físico depende do fabricante/protocolo utilizado na prova.

## Classificações

- `laps_time`: mais voltas primeiro; em igualdade, menor tempo total acumulado.
- `best_lap`: melhor volta mais rápida primeiro.

Os resultados são provisórios até confirmação oficial pela direção de prova.
Penalizações, joker lap, bandeiras, desqualificações e regras específicas de
cada regulamento devem ser acrescentadas após confirmação.

## Estado

A aplicação nova está preparada para o primeiro deploy de teste. A publicação
real ainda depende da migração D1, da criação do Worker de teste na mesma conta
Cloudflare e da configuração do secret de cronometragem. A integração com o
decoder físico depende do fabricante/protocolo da organização.
