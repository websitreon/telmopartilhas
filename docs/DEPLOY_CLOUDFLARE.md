# Cloudflare · preparação e publicação

## 1. Confirmar a conta e os custos

No [painel](https://dash.cloudflare.com/) seleciona a conta de telmopartilhas.pt. Em Workers & Pages abre telmopartilhas. Guarda o ID da versão ativa em Deployments e confirma Settings → Domains & Routes, Build, Bindings e Variables and Secrets. Não substituas o domínio nem elimines serviços existentes.

O repositório identifica a D1 telmo-partilhas-rx-db, o bucket telmo-partilhas-rx-media e o Worker telmopartilhas. Compara os identificadores com wrangler.toml. Se não coincidirem, reconcilia a configuração antes de migrar. Um nome no código não comprova o estado atual do serviço.

Confirma os limites em [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [R2](https://developers.cloudflare.com/r2/pricing/), [D1](https://developers.cloudflare.com/d1/platform/pricing/) e [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/). Os originais e duas cópias ocupam armazenamento. Operações, consultas durante provas, CPU de autenticação e WebSockets podem consumir as quotas. Mede CPU e concorrência em testes antes de optar por um plano pago. Se for pedida ativação paga, interrompe e decide o orçamento.

## 2. Preparar o computador

No PowerShell, com Git e Node 24 instalados

```powershell
git clone --branch teste/plataforma-rx https://github.com/websitreon/telmopartilhas.git
cd telmopartilhas
npm ci
npm test
npx wrangler login
npx wrangler whoami
npx wrangler d1 list
npx wrangler r2 bucket list
npx wrangler d1 migrations list DB --remote
npx wrangler d1 execute DB --remote --command "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
```

Guarda qualquer exportação fora do Git. Nunca coloques segredos no chat, no código, em fotografias ou no histórico de comandos. `.env.example` é um inventário. Para desenvolvimento copia-o para `.dev.vars` e usa apenas valores de teste. Deixa os campos Turnstile vazios se testares em localhost sem o widget.

## 3. Ambiente de testes

Podes usar apenas o ambiente local para validar a interface pública. Para validar Access, MFA, SSL e Turnstile usa recursos separados. O gerador de configuração de testes impede a reutilização do UUID de produção. Só cria recursos se ainda não existirem e se o custo estiver autorizado.

```powershell
npx wrangler d1 create telmo-partilhas-stage-db
npx wrangler r2 bucket create telmo-partilhas-stage-media
```

Copia o UUID devolvido pelo primeiro comando para o lugar de UUID_D1_TESTES. Confirma que testes.telmopartilhas.pt está livre.

```powershell
node scripts/staging.mjs UUID_D1_TESTES testes.telmopartilhas.pt
npx wrangler d1 migrations apply DB --remote --config wrangler.stage.toml
npx wrangler deploy --dry-run --config wrangler.stage.toml
npx wrangler deploy --config wrangler.stage.toml
```

A configuração mantém workers.dev desligado. No Worker telmopartilhas-stage adiciona apenas o domínio de testes em Settings → Domains & Routes → Add → Custom Domain. Verifica o certificado e HTTPS. Não associes a este Worker a rota de produção. A pré-visualização workers.dev não serve para testar a administração e não deve receber dados reais.

## 4. Primeiro superadministrador e autenticação

1. Em Zero Trust → Access → Applications cria uma aplicação Self-hosted para o domínio de testes. Na mesma aplicação protege os dois caminhos `/admin*` e `/api/admin/*`. Usa uma política Allow para os emails exatos da equipa. Ativa MFA no fornecedor de identidade e exige-o na política quando suportado. Não uses Bypass.
2. Copia o Application Audience (AUD) da aplicação e o domínio da equipa, por exemplo `https://equipa.cloudflareaccess.com` sem barra final.
3. Em Turnstile cria um widget Managed para o domínio de testes. Copia site key e secret key em separado. Não reutilizes as chaves de testes em produção.
4. Abre o Worker de testes → Settings → Variables and Secrets. Adiciona os campos abaixo. Para evitar alterações por outros sistemas, usa o tipo Secret nos campos privados. A chave pública é devolvida ao navegador.
5. Abre `/admin/`, inicia sessão no Access com o email inicial e confirma que o painel mostra Superadministrador. A ausência de JWT assinado válido fecha o acesso. Verifica que a API exige a mesma aplicação Access que o HTML.

| Campo | Valor |
| --- | --- |
| ACCESS_ISSUER | URL da equipa |
| ACCESS_AUD | AUD da aplicação |
| ADMIN_EMAILS | Email do primeiro superadministrador |
| TURNSTILE_SITE_KEY | Chave pública do widget |
| TURNSTILE_SECRET | Chave privada do widget |
| TIMING_INGEST_TOKEN | Segredo aleatório exclusivo, apenas ao ativar um emissor autorizado |

Em alternativa, executa por cada campo `npx wrangler secret put NOME --config wrangler.stage.toml` e introduz o valor quando solicitado. Usa apenas credenciais exclusivas de teste.

Em Acessos adiciona o email, escolhe a função e ativa a conta. Autoriza o mesmo email na política Access e comunica a ligação privada ao colaborador. Não há envio automático de convites. Em Permissões extra concede apenas as áreas necessárias. Para revogar, desativa a conta, retira o email da política e termina a sessão no Access. Confirma sempre que existe outro superadministrador funcional antes de retirar o inicial. A administração e as contas de piloto são independentes.

## 5. Ensaiar antes de integrar

Verifica `/api/health`, carregamentos em lote, visibilidade pública e privada, sessão de piloto, recuperação, publicação de notícias e alterações do banner em dois dispositivos. Abre a tabela de tempos noutro navegador. Cria dois pilotos fictícios no ambiente de testes, inicia uma sessão, testa voltas, Joker Lap, bandeira, penalização, validação e reabertura. Valida o regulamento e mede a carga. Nunca uses o ficheiro demo em produção.

## 6. Salvaguarda e migração de produção

Em Workers & Pages → telmopartilhas confirma que a origem é websitreon/telmopartilhas, a branch de produção é main e outras branches não executam o deploy de produção. Mantém a gestão de domínio no Dashboard. No painel D1 confirma as tabelas e o histórico de migrações. Se 0001 já tiver sido aplicada manualmente, compara primeiro o esquema com o ficheiro. A primeira migração usa IF NOT EXISTS. As seguintes acrescentam colunas e só devem correr uma vez.

```powershell
New-Item -ItemType Directory -Force backup
npx wrangler d1 export DB --remote --output=backup/antes-rx.sql
npx wrangler d1 migrations list DB --remote
npx wrangler d1 execute DB --remote --command "PRAGMA foreign_key_check"
```

Guarda o SQL cifrado fora da pasta de trabalho. Verifica a recuperação importando numa base de testes vazia sem dados de terceiros. O SQL contém dados pessoais e referências aos objetos, não contém as imagens. Mantém outra cópia privada dos originais e dos objetos R2, incluindo os caminhos. Para guardar um objeto usa `npx wrangler r2 object get telmo-partilhas-rx-media/CHAVE --remote --file=backup/ficheiro`. Não uses sincronização com eliminação. Na ausência de uma instalação anterior, os comandos para criar os recursos são `npm run db:create` e `npm run r2:create`. Só nesse caso atualiza o UUID de D1 em wrangler.toml.

Prepara a aplicação Access e um widget Turnstile específicos para telmopartilhas.pt. Introduz os campos da secção 4 no Worker existente numa janela de manutenção. Confirma que o email inicial também é aceite pela versão anterior. Mantém os segredos existentes. Não configures STAGING_HOST em produção.

Depois de obter aprovação para o lançamento, executa na raiz com a configuração principal

```powershell
npm run db:migrate:remote
npx wrangler d1 migrations list DB --remote
npx wrangler d1 execute DB --remote --command "PRAGMA foreign_key_check"
npx wrangler deploy --dry-run
```

## 7. GitHub e manutenção

Usa a integração existente Workers Builds. Em Build configura Node 24, branch main, comando de build `npm run check` e comando de publicação `npx wrangler deploy`. Não automatizes migrações destrutivas. A integração da branch em main pode publicar imediatamente. Só integra após os testes anteriores. Verifica os logs, a versão ativa, o domínio personalizado e o certificado. Em Cache Rules ignora cache para `/api/*`, `/portal*` e `/admin*`. O ficheiro _headers define a política para os recursos estáticos.

Se a nova versão der problemas, interrompe as escritas e guarda uma exportação atualizada. Em Deployments verifica se o rollback é compatível com as migrações de Durable Objects. Se não for, publica uma correção compatível mantendo o binding e a classe. Evita repor cegamente o SQL anterior. Para recuperar dados usa uma D1 separada, reconcilia as escritas entretanto recebidas e valida os objetos antes de mudar referências. Ensaia este procedimento em testes e revê mensalmente permissões, custos, retenção de contactos e cópias.

Referências oficiais — [D1](https://developers.cloudflare.com/d1/wrangler-commands/), [Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/), [Turnstile](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/), [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/).
