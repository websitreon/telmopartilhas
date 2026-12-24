# Telmo Partilhas Rallycross — plataforma nova

Aplicação nova, criada de raiz. Usa o repositório GitHub existente `websitreon/telmopartilhas`, substituindo os ficheiros antigos por estes ficheiros novos. Não reutiliza código, conteúdo, esquema SQL nem dados da aplicação anterior.

## O que inclui

- Website público responsivo com identidade Telmo Partilhas.
- Diretório público de pilotos e calendário de provas.
- Classificações e página de live timing com atualização automática.
- Galeria pública servida a partir do Cloudflare R2.
- Portal reservado de pilotos com login e histórico pessoal.
- Administração protegida por Cloudflare Access, com gestão de pilotos, provas, inscrições/transponders, sessões, tempos manuais e fotografias.
- API de ingestão de passagens de transponder, protegida por `TIMING_INGEST_TOKEN`.
- Nova base de dados Cloudflare D1 e novo bucket R2, independentes dos recursos antigos.

## Recursos novos

- Worker: `telmo-partilhas-rallycross`
- D1: `telmo-partilhas-rx-db`
- R2: `telmo-partilhas-rx-media`
- Domínio pretendido: `telmopartilhas.pt`

A configuração `wrangler.toml` tem o marcador `REPLACE_WITH_NEW_D1_DATABASE_ID`. O deploy não ficará válido até criar a D1 nova e substituir esse marcador.

## Colocar estes ficheiros no GitHub existente

1. Não cries outro repositório. Abre `https://github.com/websitreon/telmopartilhas`.
2. Clona esse repositório com GitHub Desktop.
3. Cria uma branch chamada `rebuild/rallycross-from-zero`.
4. Extrai este ZIP e copia o conteúdo da pasta `telmo-partilhas-rallycross/` para a pasta local do repositório clonado. Copia o conteúdo, não a pasta exterior.
5. Substitui os ficheiros com o mesmo nome e remove os ficheiros antigos que não pertencem a este projeto novo. Não apagues a pasta oculta `.git`.
6. No GitHub Desktop, confirma que as alterações incluem adições, alterações e remoções; faz commit e `Push origin`.
7. Abre um Pull Request da branch `rebuild/rallycross-from-zero` para `main`. O workflow valida o código no PR e só publica depois de fazer merge para `main`.

O site antigo continuará a ser servido pelo Worker/domínio antigo até se fazer a troca final do domínio.

## Desenvolvimento local

Requer Node.js 20+.

```bash
npm install
cp .dev.vars.example .dev.vars
npm run check
npx wrangler dev
```

Em Windows PowerShell, copia `.dev.vars.example` para `.dev.vars` manualmente.

## Publicação

Segue `docs/DEPLOY_CLOUDFLARE.md`. A ordem importa: criar os recursos Cloudflare novos, substituir o ID D1 no `wrangler.toml`, configurar os secrets, aplicar a migração, testar em `workers.dev` e só depois trocar o domínio principal.

## Cronometragem

Endpoint: `POST /api/timing/pass`.

Cabeçalho obrigatório:

```http
Authorization: Bearer <TIMING_INGEST_TOKEN>
Content-Type: application/json
```

Exemplo de payload:

```json
{
  "pass_id": "decoder-01-event-44",
  "session_id": "UUID-DA-SESSAO-ATIVA",
  "transponder_code": "123456789",
  "passed_at": "2026-06-14T11:24:18.327Z"
}
```

A primeira passagem de cada transponder numa sessão cria a referência. A passagem seguinte gera a volta. Passagens repetidas são deduplicadas pelo `pass_id`, e o tempo mínimo de volta impede registos demasiado próximos. O adaptador para o decoder físico depende do fabricante/protocolo utilizado na prova.

## Classificações

- `laps_time`: mais voltas primeiro; em igualdade, menor tempo total acumulado.
- `best_lap`: melhor volta mais rápida primeiro.

Os resultados são provisórios enquanto a direção de prova não confirmar o resultado oficial. Penalizações, joker lap, bandeiras, desqualificações e regras específicas de cada regulamento devem ser acrescentadas quando forem confirmadas.

## Segurança

- Administradores: Cloudflare Access nos caminhos `/admin*` e `/api/admin/*`, allowlist por email `websitreon@gmail.com`, e validação da identidade no Worker.
- Pilotos: passwords derivadas com PBKDF2-SHA-256 e sessões opacas em cookie HttpOnly/SameSite.
- Cronometragem: token separado, guardado como secret no Worker e no decoder/gateway.
- Nunca colocar tokens, passwords ou `.dev.vars` no GitHub.

## Estado

É uma primeira base operacional nova. A publicação real e a integração com o decoder físico não estão concluídas até os recursos Cloudflare serem criados na conta e o protocolo do decoder ser conhecido.
