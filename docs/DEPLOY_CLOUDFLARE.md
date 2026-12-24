# Publicação — usar o Worker existente telmopartilhas

O projeto novo usa o repositório existente websitreon/telmopartilhas e
substituirá o código do Worker Cloudflare existente telmopartilhas.
Não criar outro repositório nem outro Worker.

## Recursos existentes que serão mantidos

- Worker: telmopartilhas
- Domínio e rotas: os que já estão associados ao Worker no Cloudflare Dashboard
- GitHub: websitreon/telmopartilhas
- Branch de trabalho: rebuild/telmopartilhas

## Recursos novos independentes

- D1: telmo-partilhas-rx-db
- D1 ID: a1c448c5-903d-4fbd-a488-26a9f622f24b
- R2: telmo-partilhas-rx-media

Não usar nem apagar a base de dados/bucket antigos.

## Configuração Wrangler

O wrangler.toml tem de conter:
- name = telmopartilhas — tem de coincidir exatamente com o Worker já ligado
  aos Builds no Dashboard.
- Binding D1 DB para a D1 nova acima.
- Binding R2 MEDIA para o bucket novo acima.
- workers_dev = false e sem bloco routes, para manter domínios e rotas
  sob gestão do Cloudflare Dashboard.

A Cloudflare exige que o nome do Worker no Dashboard coincida com o campo
name do Wrangler; divergências fazem o build falhar. Se o Wrangler declarar
rotas, elas passam a controlar as rotas do Worker. Por isso, neste projeto,
mantemos as rotas existentes geridas no Dashboard.

## Workers Builds do Worker existente

Em Cloudflare → Workers & Pages → telmopartilhas → Settings → Build:
1. Confirmar Git repository: websitreon/telmopartilhas.
2. Production branch: main.
3. Build command: npm run check.
4. Deploy command: npx wrangler deploy.
5. Ativar Preview Builds para branches que não sejam main.

A branch rebuild/telmopartilhas deve gerar uma Preview quando receber commits.
A Preview não promove a versão de produção. Testar a Preview antes de integrar
a branch em main. Quando o PR for integrado em main, o build de produção
atualiza o Worker existente telmopartilhas, que continua a servir o domínio
já configurado.

Não alterar o nome do Worker para telmopartilhas-preview nem criar um Worker
adicional.

## Verificação após build

Na Preview, verificar:
- / — homepage
- /api/health — database: true e media_storage: true
- /pilotos.html — diretório público
- /classificacoes.html — classificações
- /galeria.html — galeria

A administração fica bloqueada em workers.dev. Antes da produção, confirmar
Cloudflare Access para /admin* e /api/admin/*, Allow apenas para
websitreon@gmail.com.

## Secret de cronometragem

Na configuração do Worker, executar:
npx wrangler secret put TIMING_INGEST_TOKEN
Introduzir uma string longa, aleatória e privada. Não colocar esse valor no
GitHub nem em mensagens.

## Troca para produção

Só depois de testar e proteger a administração:
1. Confirmar a aplicação Access e a política Allow para o email autorizado.
2. Confirmar a nova D1/R2 e o health endpoint.
3. Integrar rebuild/telmopartilhas em main.
4. Confirmar que o Cloudflare Workers Build de produção terminou com sucesso.
5. Confirmar https://telmopartilhas.pt e as restantes rotas existentes.

O Worker, domínio e rotas não são recriados. Apenas o código ativo do Worker
existente é atualizado. A D1/R2 antigas permanecem intactas, mas o código novo
usa exclusivamente os recursos novos.

## Cronometragem

Endpoint: POST /api/timing/pass, com
Authorization: Bearer <TIMING_INGEST_TOKEN> e payload JSON contendo
pass_id, session_id, transponder_code e passed_at.

A integração com o decoder físico depende do fabricante/protocolo utilizado
pela organização. As classificações calculadas são provisórias até confirmação
da direção de prova.
