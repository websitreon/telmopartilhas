# Telmo Partilhas · Edição Paddock

Versão compatível com a migração 0001 existente. Não requer uma nova base, importação de ficheiros nem migrações em produção. O ramo de desenvolvimento teste/plataforma-rx tem outro esquema e deve ser avaliado separadamente.

## Publicação

1. Rever a pré-visualização do ramo paddock, com leitura dos dados públicos e encaminhamento da área de piloto para o domínio oficial.
2. Confirmar no Cloudflare Access as políticas de proteção de /admin e /api/admin/* no domínio e limitar a lista ADMIN_EMAILS. Esta versão depende da autenticação do Access nesses percursos. Não usar a pré-visualização como painel.
3. Integrar o pedido de alteração em main. Confirmar o resultado de Workers Builds e testar a navegação em https://telmopartilhas.pt/. Validar login e saída com uma conta de teste autorizada.
4. Se houver regressão, em Workers & Pages → telmopartilhas → Deployments repor a versão de produção anterior e reverter a integração no GitHub. A tabela adicional de capa pode ser preservada no recuo.

## Fotografia

As dez fotografias de portefólio e o logótipo estão em public/assets. A galeria acrescenta os 100 carregamentos públicos mais recentes. Para associar imagens ao piloto, escolher a conta no painel e manter desmarcada a publicação pública. Cada ficheiro é enviado separadamente. Conferir os nomes indicados em caso de falha antes de repetir. As favoritas pertencem à sessão do separador. Os pedidos de fotografias são copiados pelo visitante para enviar no Instagram ou Facebook.

## Validação

Com Node e as dependências instaladas, executar npm run check e npx wrangler deploy --dry-run. Para regenerar as páginas a partir dos modelos, executar node scripts/pages.mjs. Para os testes de interface, usar uma base local descartável, Python com Playwright e Chromium. Nunca aplicar tests/prova.sql à base remota.

```sh
npx wrangler d1 execute DB --local --file=migrations/0001_initial.sql
npx wrangler d1 execute DB --local --file=tests/prova.sql
npx wrangler dev --local --port 8787
# Em outro terminal de teste
python tests/public.py
```

## O que inclui

- Website público responsivo com identidade Telmo Partilhas.
- Diretório público de pilotos e calendário de provas.
- Classificações e página de live timing com atualização automática.
- Galeria pública servida a partir do Cloudflare R2.
- Portal reservado de pilotos com login e histórico pessoal.
- Administração protegida por Cloudflare Access.
- API de ingestão de passagens de transponder, protegida por TIMING_INGEST_TOKEN.
- Nova base de dados Cloudflare D1 e novo bucket R2, independentes dos recursos antigos.

## GitHub e Worker

- Repositório: websitreon/telmopartilhas
- Branch de trabalho: rebuild/telmopartilhas
- Worker existente que será usado: telmopartilhas
- Domínio que já está ligado ao Worker: telmopartilhas.pt

Não criar um segundo Worker. O campo name em wrangler.toml tem de permanecer
exatamente telmopartilhas. Os domínios e rotas já configurados no Cloudflare
Dashboard são mantidos sob gestão do Dashboard (workers_dev = false, sem rotas
declaradas no TOML).

## Novos recursos Cloudflare

- D1: telmo-partilhas-rx-db
- D1 ID: a1c448c5-903d-4fbd-a488-26a9f622f24b
- R2: telmo-partilhas-rx-media

Estes recursos são separados da D1/R2 antigos. Não eliminar a infraestrutura antiga.

## Estado da migração

- O SQL migrations/0001_initial.sql já foi executado na D1 nova.
- Foram confirmadas as 10 tabelas próprias da aplicação.
- O bucket R2 novo já foi criado.
- wrangler.toml aponta para os recursos novos e para o Worker existente telmopartilhas.

## Publicação pelo Cloudflare Workers Builds

O Worker telmopartilhas já está ligado ao GitHub. Em Cloudflare →
Workers & Pages → telmopartilhas → Settings → Build:
- Git repository: websitreon/telmopartilhas
- Production branch: main
- Build command: npm run check
- Deploy command: npx wrangler deploy

A branch rebuild/telmopartilhas é uma branch de trabalho/preview. Com Preview
Builds ativos, os pushes nessa branch geram uma Preview isolada; não alteram a
versão de produção. Para publicar a nova versão no Worker e domínio existentes,
é necessário integrar a branch em main depois de testar a Preview. O push em
main dispara a publicação de produção no Worker telmopartilhas.

Não criar telmopartilhas-preview nem outro Worker.

## Secrets e proteção

Configurar no Worker o secret de cronometragem:
npx wrangler secret put TIMING_INGEST_TOKEN

O administrador é identificado por Cloudflare Access através do email
websitreon@gmail.com. Antes de abrir a área administrativa, criar/confirmar
uma aplicação Access para /admin* e /api/admin/* com política Allow exclusiva
para esse email. O Worker valida o cabeçalho de identidade do Access.
No hostname workers.dev, as APIs administrativas ficam deliberadamente bloqueadas.

Nunca colocar tokens, passwords ou .dev.vars no GitHub.

## Desenvolvimento local

Requer Node.js 20+.

npm install
cp .dev.vars.example .dev.vars
npm run check
npx wrangler dev

Em Windows PowerShell, copia .dev.vars.example para .dev.vars manualmente.

## Cronometragem

Em /classificacoes#direto, «Ver em paralelo» abre o Live Timing externo da Krono Racing junto à tabela local. Apenas esta ação carrega o painel de terceiros, que pode usar cookies. Fechar o painel remove a página externa. Se o fornecedor impedir a apresentação incorporada, usa «Abrir noutro separador».

A consulta local é independente e atualiza de 10 em 10 segundos com o separador visível. O painel não importa voltas nem associa sessões. Para sincronizar é necessária uma fonte autorizada com formato documentado e identificação de provas, sessões, pilotos e correções. Validar numa sessão de teste antes de ativar a importação.

Endpoint: POST /api/timing/pass.
Cabeçalho obrigatório: Authorization: Bearer <TIMING_INGEST_TOKEN>.
O payload JSON contém pass_id, session_id, transponder_code e passed_at.

A primeira passagem de cada transponder cria a referência. A passagem seguinte
gera a volta. Passagens repetidas são deduplicadas pelo pass_id, e o tempo
mínimo de volta impede registos demasiado próximos. O adaptador para o decoder
físico depende do fabricante/protocolo utilizado na prova.

## Classificações

- laps_time: mais voltas primeiro; em igualdade, menor tempo total acumulado.
- best_lap: melhor volta mais rápida primeiro.

Os resultados são provisórios até confirmação oficial pela direção de prova.
Penalizações, joker lap, bandeiras, desqualificações e regras específicas de
cada regulamento devem ser acrescentadas após confirmação.

## Estado

A aplicação nova está na branch de trabalho e a D1/R2 novas estão preparadas.
A produção só muda quando a alteração for integrada na branch main e o
Cloudflare Workers Build de produção tiver sucesso. A integração com o decoder
físico depende do fabricante/protocolo utilizado nas provas.

## Painel Paddock

O rodapé liga a /admin/. O menu navega entre a visão geral, a capa, as fotografias e cinco áreas desportivas. Em Página inicial, escolher três fotografias distintas, rever o texto e usar Guardar e publicar. O pedido autenticado POST /api/admin/cover recebe first, second, intro, image0, image1 e image2 em JSON. Os IDs das imagens são referências do portefólio rx0 a rx9 ou identificadores de ficheiros públicos. O servidor valida as referências. A primeira gravação cria tp_home_cover na D1 existente e cada atualização grava a capa e uma entrada em audit_log na mesma transação. GET /api/public/home devolve cover ou null para a seleção editorial de origem.

A pesquisa pública consulta páginas, fotografias, pilotos e provas publicados dentro dos limites da API. A cronometragem consulta a API a cada dez segundos com o separador visível. O gráfico do piloto agrupa as últimas 100 passagens válidas por sessão. O botão Ver site abre a página pública e mantém a sessão do Access.

## Suspender e reabrir

Em wrangler.toml, MAINTENANCE = "on" suspende as páginas públicas, ficheiros de galeria, portal e API, incluindo a ingestão de tempos. Os visitantes recebem HTTP 503 e uma indicação de nova tentativa dentro de uma hora. Não existe reabertura programada. O painel no domínio oficial requer a sessão Cloudflare Access autorizada. Durante a pausa, recarregar /admin/ antes de editar. O modo não apaga cópias já descarregadas.

Para reabrir, alterar MAINTENANCE para "off" em main e aguardar Workers Builds. Confirmar a página inicial, a galeria e o portal. As pré-visualizações de versões permanecem desligadas até repor preview_urls = true. Testar a política com node tests/maintenance.mjs.

### Acesso privado durante a manutenção

O formulário no domínio oficial aceita a chave aleatória temporária. A primeira entrada cria tp_private_preview na D1. A sessão dura oito horas e cada nova entrada substitui a anterior. Para terminar antes, usar Sair da pré-visualização no fundo da página. A chave não concede permissões de administração nem de piloto. A rotação exige gerar uma nova chave aleatória de 192 bits e atualizar apenas o seu resumo SHA-256 em src/preview.js. Nunca inserir a chave em texto simples no repositório, nos URLs ou nos registos de execução. Rodar a chave antes de voltar a usar esta funcionalidade numa manutenção futura.

## Painel e arquivo de competição

- Durante a manutenção, entrar em /admin/painel/ com Cloudflare Access. A chave da pré-visualização só abre a área pública. Proteger admin/* e api/admin/* em Access antes de reabrir o site.
- Pilotos combina contas D1 com perfis de 2026 agrupados por nome e dorsal. Confirmar a identidade antes de associar uma conta, pois um piloto pode competir com vários números. Um perfil desportivo não permite iniciar sessão. A primeira inscrição ou associação materializa o perfil na D1 com credenciais vazias e um identificador interno sem endereço de email. Criar conta nesse perfil mantém as associações anteriores.
- Para registar tempos, escolher a prova em Inscrições, associar cada piloto, criar a sessão em Sessões, iniciar e abrir Cronometragem. Deixar o transponder vazio para cronometragem manual. As seis provas FPAK são guardadas na D1 à primeira utilização. Mação continua sem data. O arquivo de 2026 mostra resultados históricos, sem gerar voltas individuais ou sessões em direto.
- GET /api/admin/archive fornece as finais. GET /api/admin/media inclui o portefólio do site. POST /api/admin/portfolio recebe id, title e caption. A primeira edição cria tp_portfolio na D1. Os originais permanecem intactos. GET /api/public/gallery devolve também portfolio com os títulos e legendas guardados. Durante a manutenção, o painel usa o prefixo /admin/painel à frente das rotas da API.
- Erros P01 indicam uma falha no processamento da palavra-passe e P02 uma falha de escrita na D1. Não enviar credenciais ao suporte. As contas anteriores continuam com o formato original. O formato v2 usa três operações PBKDF2 sequenciais para respeitar o limite por chamada.
- tests/admin_catalog.py destina-se exclusivamente a uma cópia local descartável com identidade administrativa de teste, D1 e R2 vazios, pré-visualização em 127.0.0.1 e TEST_PREVIEW efémero. Nunca publicar a configuração de teste.

### Entrega de fotografias a pilotos

Em Administração → Fotografias, escolher o piloto ao carregar ficheiros ou usar Atribuir → Guardar associação numa fotografia existente. Alterar piloto permite substituir a associação ou retirar o acesso. Cada fotografia tem um destinatário de cada vez. A publicação na galeria é independente. Para entregas privadas, deixar a opção de publicação desmarcada. Retirar a associação não remove cópias já descarregadas.

O piloto entra em /portal e usa Descarregar em As minhas fotografias ou na imagem ampliada. Os carregamentos entregam o ficheiro enviado para R2. As dez imagens incluídas no site entregam o WebP disponível. A primeira atribuição de uma destas imagens cria a tabela auxiliar tp_photo_driver em D1.

- POST /api/admin/delivery recebe JSON com id e driver_id (string vazia para retirar), com sessão administrativa e origem do site.
- GET /api/driver/photos?offset=0 devolve images e next (null no fim) para o piloto autenticado.
- GET /api/driver/download/{id} entrega o ficheiro associado à conta. Sem sessão devolve 401 e sem associação devolve 404.

### Arquivo, pesquisa e pedidos

- A página Pilotos distingue as contas publicadas das participações nas finais de 2026. A lista histórica agrupa por nome e dorsal e não cria contas. O URL conserva a época, categoria e pesquisa.
- GET /api/public/gallery devolve até 48 carregamentos públicos, a propriedade next (offset numérico ou null) e o portefólio no primeiro pedido. Os parâmetros opcionais são q (título, legenda ou prova), event, ids (até 48 identificadores de carregamentos separados por vírgula) e offset. O portefólio é filtrado no navegador. Os favoritos duram a sessão do separador.
- GET /api/admin/media usa a mesma paginação e inclui também os ficheiros privados para a administração. Com o botão Carregar mais, a pesquisa na lista e as opções da capa passam a incluir as páginas já carregadas.
- Serviços permite editar e copiar mensagens. A pessoa envia a mensagem diretamente pelo Instagram ou Facebook. A plataforma não envia nem guarda estas mensagens.

Para testar a consulta e a paginação com 124 registos isolados em SQLite, executar `node tests/media-page.mjs` em Node 24. Os testes de navegador usam Chromium e Playwright. Executar os testes de administração exclusivamente com dados descartáveis em loopback, pois criam contas, provas e ficheiros.

## Aplicação instalável

Em https://telmopartilhas.pt/app pode instalar-se a aplicação web no computador ou adicionar o ícone ao ecrã principal do telemóvel. O convite de instalação depende do navegador. A página tem instruções manuais e um QR com o endereço oficial. A aplicação abre em /, usa as contas do site e recebe as mesmas atualizações. No iOS pode ser necessário voltar a entrar na aplicação instalada.

Durante a manutenção só os recursos de instalação e a página de instruções se juntam à lista de recursos públicos. A aplicação continua sujeita aos controlos de acesso do servidor. O service worker fornece uma página de recuperação em caso de falha de ligação e não grava respostas na Cache Storage. A consulta de fotografias, dados desportivos e área de piloto requer internet.

Para testar com a manutenção ligada, inicia Wrangler em localhost e executa `python tests/app.py` com Playwright e Chromium. A variável TEST_ORIGIN permite escolher a origem de teste. CHROMIUM permite indicar o executável. Antes de lançar, valida a instalação através do Safari em iOS e do Chrome no Android e no computador.
