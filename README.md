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

## GitHub

- Repositório único: `websitreon/telmopartilhas`
- Branch de trabalho: `rebuild/telmopartilhas`
- Não criar outro repositório.

O código novo está na branch de trabalho. O site público continuará a apresentar
a versão atualmente publicada na Cloudflare até existir um deploy do novo Worker.

## Recursos Cloudflare novos

- Worker temporário de teste: `telmopartilhas-preview`
- Worker de produção: `telmopartilhas` (só será atualizado na troca final)
- D1: `telmo-partilhas-rx-db`
- R2: `telmo-partilhas-rx-media`
- Domínio: `telmopartilhas.pt`

A configuração `wrangler.toml` contém o marcador
`REPLACE_WITH_NEW_D1_DATABASE_ID`. O deploy não ficará válido até criar a D1
nova e substituir esse marcador. Não ligar o domínio de produção durante os testes.

## Passos de instalação

1. Criar D1 `telmo-partilhas-rx-db` na conta Cloudflare.
2. Criar R2 `telmo-partilhas-rx-media` na mesma conta.
3. Substituir `REPLACE_WITH_NEW_D1_DATABASE_ID` pelo ID da nova D1 no
   `wrangler.toml`.
4. Configurar os secrets `ADMIN_PASSWORD` e `TIMING_INGEST_TOKEN` no Worker.
5. Aplicar a migração `migrations/0001_initial.sql`.
6. Executar os testes locais e publicar em `telmopartilhas-preview.workers.dev`.
7. Só depois de validar, preparar a troca do Worker de produção e do domínio
   `telmopartilhas.pt`.

Ver `docs/DEPLOY_CLOUDFLARE.md` para os comandos.

## Desenvolvimento local

Requer Node.js 20+.

```bash
npm install
cp .dev.vars.example .dev.vars
npm run check
npx wrangler dev
```

Em Windows PowerShell, copia `.dev.vars.example` para `.dev.vars` manualmente.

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

A primeira passagem de cada transponder numa sessão cria a referência. A
passagem seguinte gera a volta. Passagens repetidas são deduplicadas pelo
`pass_id`, e o tempo mínimo de volta impede registos demasiado próximos.
O adaptador para o decoder físico depende do fabricante/protocolo utilizado na prova.

## Classificações

- `laps_time`: mais voltas primeiro; em igualdade, menor tempo total acumulado.
- `best_lap`: melhor volta mais rápida primeiro.

Os resultados são provisórios até confirmação oficial pela direção de prova.
Penalizações, joker lap, bandeiras, desqualificações e regras específicas de
cada regulamento devem ser acrescentadas após confirmação.

## Segurança

- Administradores: Cloudflare Access nos caminhos `/admin*` e
  `/api/admin/*`, allowlist por email `websitreon@gmail.com`, e validação
  da identidade no Worker.
- Pilotos: passwords derivadas com PBKDF2-SHA-256 e sessões opacas em cookie
  HttpOnly/SameSite.
- Cronometragem: token separado, guardado como secret no Worker e no decoder/gateway.
- Nunca colocar tokens, passwords ou `.dev.vars` no GitHub.

## Estado

A aplicação nova está preparada para testes, mas não está publicada. A publicação
real e a integração com o decoder físico só ficam concluídas depois de criar os
recursos Cloudflare e conhecer o protocolo do decoder.
