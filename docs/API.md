# API da plataforma

Os caminhos seguintes começam por `/api/`. As chamadas de escrita usam POST de mesma origem e corpo JSON, exceto o carregamento multipart e o adaptador autenticado por Bearer. Os erros usam `error` e um estado HTTP. São possíveis 400, 401, 403, 404, 405, 409, 429, 500 e 503. Os indicadores booleanos dos formulários administrativos usam 1 e 0.

## Público

| Método e recurso | Entrada e resultado |
| --- | --- |
| GET health | Estado D1 e R2 |
| GET public/site | settings, sponsors, albums, news, drivers, events, sessions, seasons, standings e sitekey |
| GET public/search?q=texto | Pesquisa de 2 a 100 caracteres, até 40 resultados |
| GET public/gallery | Array de até 24 fotografias. Parâmetros opcionais album, event, category, championship, season, photo, q, fav e offset |
| GET media/{id} | Pré-visualização, `?thumb` para miniatura ou `?download` para ficheiro autorizado. Conteúdo privado exige a sessão do piloto associado |
| POST favorite | id, save booleano. Usa sessão do piloto ou cookie de favoritos |
| POST contact | email, kind, body, consent, token Turnstile. Guarda o pedido na administração |
| GET public/live | Sessão em direto ou null. Com `?id=UUID` devolve uma sessão publicada e as linhas ordenadas |
| WS live | Upgrade WebSocket de mesma origem. Ao receber update voltar a pedir public/live. Ao receber championship atualizar também public/site |
| POST timing/pass | Ver [protocolo](PROTOCOLO_CRONOMETRAGEM.md) |

## Conta

- POST driver/login recebe email, password e token Turnstile. Devolve cookie HttpOnly de sessão. O servidor guarda o resumo do token.
- GET driver/me identifica o piloto. GET driver/summary devolve inscrições e voltas válidas. GET driver/panel devolve fotos, notificações e resultados.
- POST driver/password recebe current_password e new_password e termina as sessões. POST driver/logout revoga a sessão atual.
- POST recover recebe token e password. A ligação privada usa o fragmento do URL, é consumida uma única vez e expira após 15 minutos.

## Administração

Todas as operações exigem um JWT Access verificado. O superadministrador gere users, permissions e audit_log. admin gere todas as áreas menos as reservadas ao superadministrador. Os perfis de fotografia, edição e cronometragem têm acesso às entidades indicadas em [schema.js](../public/js/schema.js). As permissões extra são aditivas. O resumo e as opções de relação são comuns aos colaboradores autorizados.

| Operação | Função |
| --- | --- |
| GET admin/overview | allowed, metrics, role, activity |
| GET admin/options | Referências para seletores, até 1000 por entidade |
| GET admin/{entidade}?offset=0 | 50 registos, sem hashes de piloto |
| POST admin/{entidade} | Enviar todos os campos do formulário. Sem id cria, com id atualiza. O ficheiro schema.js lista campos obrigatórios com !, referências com @ e caixas de seleção com ? |
| POST admin/upload | FormData com original, preview e thumb. As duas versões reduzidas usam WebP. Campos opcionais title, album_id, driver_id, event_id, is_public, download |
| GET admin/thumbnail?id=UUID | Revisão de imagem para o gestor de fotografia |
| POST admin/recovery | id de piloto. Devolve token, a enviar apenas ao titular verificado |
| GET admin/history?session=UUID | Últimas 20 versões reabertas e linhas da mais recente. Acrescentar revision para consultar outra versão. Requer permissão de cronometragem |
| POST admin/validate | session_id e official booleano. true valida a sessão terminada, false reabre |
| POST admin/laps | session_id, entry_id, lap_time_ms, joker, valid e note |

Para apagar registos suportados envia `{"id":"UUID","remove":true}`. O servidor restringe esta ação por entidade e função. Em fotografias o apagamento definitivo só está disponível para novos carregamentos próprios já arquivados e exige superadministrador. Se o R2 falhar depois da remoção do registo D1, podem sobrar objetos privados. Reconcilia o prefixo photos/ com o ID de auditoria.

### CSV

Em Voltas escolhe Importar CSV. Utiliza texto UTF-8 sem aspas, uma linha por volta. Os valores seguintes são fictícios e correspondem à demonstração local.

```csv
session_id,entry_id,lap_time_ms,joker
s,a,42120,0
s,b,45040,1
```

O navegador envia as linhas por ordem. Em caso de erro indica quantas foram gravadas. Retoma apenas a partir da primeira em falta. Não repitas um ficheiro já importado. Confirma os dados antes de validar. Evita misturar passagens de hardware e registos manuais na mesma sessão.
