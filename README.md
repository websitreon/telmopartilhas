# Telmo Partilhas · fotografia e rallycross

Versão de testes da plataforma. A base recuperável é o commit [8d395b2](https://github.com/websitreon/telmopartilhas/commit/8d395b2927390636c80a01b2f7f6904971596b44). O domínio de produção continua sob gestão do painel Cloudflare.

## Abrir no Windows

1. Descarrega o ZIP da branch de testes e escolhe **Extrair tudo**. Usa uma pasta tua, por exemplo Documentos.
2. Com Node.js 24 ou superior instalado, abre `INICIAR.cmd` dentro da pasta extraída. O ficheiro instala as dependências fixadas no projeto e usa o Wrangler do computador para consultar o Worker, o bucket R2 e a base D1. Não envia o relatório para ninguém.
3. Aguarda a abertura de [127.0.0.1:8787](http://127.0.0.1:8787). Mantém a janela aberta durante o teste. Para terminar usa Ctrl+C. A administração continua protegida por Cloudflare Access.
4. Consulta `estado-cloudflare.txt` na mesma pasta. Só inclui estados e nomes das migrações, sem tokens, emails ou conteúdo das tabelas. «Por confirmar» pode significar uma migração aplicada manualmente. Não a voltes a executar sem conferir o esquema.

A pré-visualização usa D1 e R2 locais. O arranque não executa migrações remotas, não cria recursos na conta e não publica o site. Se quiseres apenas executar o site sem consultar a Cloudflare, usa os comandos abaixo.

## Arranque local

Usa Node 24, npm e Git. Na raiz do projeto executa

```sh
npm ci
npm test
npm run db:migrate:local
npm run dev
```

Abre [o site local](http://127.0.0.1:8787). As dez fotografias públicas do portefólio entram com a migração 0002. O domínio local aceita contactos e login sem Turnstile se a chave estiver ausente. A administração exige sempre Access. Usa o ambiente de testes protegido para entrar.

Para testar uma corrida sem dados reais, executa uma única vez numa D1 local descartável

```sh
npx wrangler d1 execute DB --local --file tests/demo.sql
```

Acede a `/classificacoes?id=s`. A prova e os pilotos da demonstração estão identificados como DEMO. Nenhum dado de demonstração integra as migrações.

## Arquitetura

- `public/` contém HTML5, CSS e JavaScript modular. `node scripts/pages.mjs` regenera os documentos HTML a partir do cabeçalho, navegação e rodapé comuns. A fonte Barlow Condensed está alojada localmente sob licença OFL.
- `src/index.ts` serve a API, o sitemap e as ligações WebSocket. O Durable Object envia avisos de atualização sem dados de piloto. A página pede a tabela atual ao Worker e reconcilia a cada 30 segundos.
- `src/access.ts` valida os JWT do Access com a biblioteca jose, evitando uma implementação própria de validação de assinaturas. `src/account.js` preserva a autenticação dos pilotos e o adaptador de passagens. `src/recovery.ts` gere a recuperação.
- `src/admin.ts` controla as operações administrativas. `public/js/schema.js` contém a lista permitida de entidades, campos e tipos. A identificação de quem pode escrever é verificada no Worker.
- `migrations/` mantém a primeira migração intacta. A D1 conserva dados, preferências e permissões. Os novos ficheiros fotográficos vão para o R2 com original, pré-visualização e miniatura. As dez imagens editoriais iniciais são públicas no GitHub. Os ficheiros originais entregues pelo fotógrafo ficam fora do repositório.
- `src/race.ts` calcula posições e pontos. Cada sessão validada congela um resultado por piloto. O campeonato agrega apenas sessões validadas de provas publicadas.

## Utilização

1. Segue o [guia de testes e publicação](docs/DEPLOY_CLOUDFLARE.md). Consulta o [contrato da API](docs/API.md) e o [adaptador de cronometragem](docs/PROTOCOLO_CRONOMETRAGEM.md).
2. Em Administração → Identidade, usa Título, Segunda linha, Subtítulo, Galerias, Cor (hexadecimal), Marca de água, Logótipo, Banner 1, Banner 2, Banner 3 e Legenda 1 a 3. Para as imagens usa o ID que aparece em Fotografias. Escolhe uma fotografia pública ativa. Ligações Instagram, Facebook e YouTube devem começar por https. Serviços, privacidade, cookies e termos admitem texto personalizado. Tudo nesta secção é público.
3. Cria o campeonato, a época, as categorias, o circuito e as equipas. Liga a prova à época e preenche o nome de campeonato e circuito para apresentação. Regista pilotos, números e inscrições. Para maior segurança gera uma palavra-passe inicial aleatória longa e entrega uma ligação de recuperação ao titular verificado. O pedido de conta em Serviços é manual e depende de aprovação.
4. Em Pontuação, cria uma escala por época e tipo de sessão. Exemplo de formato `25,18,15,12`. Sem escala a sessão não atribui pontos. Confirma o regulamento antes de validar. O desempate da sessão pode usar a melhor volta ou a grelha. A classificação geral ordena por pontos, vitórias e melhor volta.
5. Cria uma sessão, escolhe o modo, o estado e a bandeira. Sem grelha, contam todas as inscrições da prova. Se a preencheres, insere todos os participantes antes da primeira volta. Em Voltas usa milissegundos, marca Válida e regista a Joker Lap. Corrige tempos editando a volta. Em Penalizações indica tempo, dedução de pontos e motivo. Usa a grelha para DNS, DNF ou DSQ.
6. Termina a sessão, confere a classificação provisória e valida em Sessões. Para corrigir resultados reabre, corrige e valida de novo. A reabertura retira a sessão da classificação até nova validação. Em Sessões → Histórico podes consultar as últimas 20 versões retiradas após a aplicação de 0004. A notificação do piloto indica quando a sessão está em revisão. A nova validação atualiza a mesma notificação.
7. Em Álbuns cria a coleção e marca Em destaque. Em Fotografias carrega JPEG, PNG ou WebP, escolhe álbum, piloto e permissões. Verifica o destino antes de tornar pública uma fotografia. A marca de água só afeta novas cópias WebP. Arquivar oculta, mantendo os dados. Só um superadministrador pode eliminar definitivamente um novo carregamento previamente arquivado. Uma imagem incluída no Git continua acessível pelo seu URL estático mesmo arquivada.
8. Mensagens recebe contactos, pedidos RGPD, reportagens e intenções de compra. Notificações envia mensagens no portal. Não existe envio de correio nem cobrança automática.

## Comparar pilotos

Na página Pilotos, a secção Frente a frente aparece quando há resultados oficiais. Seleciona época, categoria e dois pilotos. A comparação por prova usa apenas provas em comum. A melhor volta da época pode ter sido obtida em circuitos diferentes.

## Verificação

`npm test` verifica TypeScript, sintaxe, ligações estáticas, migrações em SQLite, pontuação, penalizações, validação, recuperação e sessões. Para testes de interface, instala Playwright para Python num ambiente de testes, inicia o Worker local sem dados privados e corre

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/ui.py
```

O teste cria contactos fictícios e favoritos locais. Para verificar o pacote sem publicar usa `npx wrangler deploy --dry-run`.

## Limites antes da produção

A configuração remota, o MFA do fornecedor de identidade e o Turnstile real precisam de validação na conta. Não há ligação física a um transponder, sincronização com uma federação nem homologação desportiva. A importação CSV aceita voltas individuais, não classificações finais arbitrárias. Não assumir conformidade WCAG, jurídica ou resistência à carga de uma prova sem avaliação própria. Confirmar regulamento, licenças de fotografia, textos legais, identidade do responsável pelos dados, contactos e prazos de conservação. A métrica visitas conta carregamentos da página inicial, não pessoas únicas.

A galeria pública é paginada. As listas de seleção administrativas têm limite de 1000 registos e o portal apresenta os últimos 100 tempos e fotografias. A base do portal não é um arquivo ilimitado. A publicação de alterações ao conteúdo é visível na próxima leitura da D1. A cronometragem tem atualização automática.
