# US Bar Gestão — revisão de autenticação e fronteira de segurança

Status: **revisão estática do frontend concluída; nenhuma alteração em autenticação, RLS ou banco foi aplicada**.

Arquivo analisado: `gestao/js/supabase.js`, `gestao/js/app.js` e estrutura de `gestao/index.html`, na branch `desenvolvimento-us-bar-gestao`.

## 1. Configuração pública do Supabase

O frontend usa uma chave publishable/anon no navegador. Isso é esperado em aplicações Supabase com frontend público, desde que:
- RLS esteja habilitado nas tabelas expostas;
- políticas restrinjam cada operação corretamente;
- funções RPC tenham EXECUTE e SECURITY DEFINER configurados com cuidado;
- nenhuma chave `service_role` seja incluída no JavaScript.

A chave publishable não deve ser tratada como senha. A chave service_role, por outro lado, nunca pode ser colocada no navegador, no repositório ou em mensagens.

## 2. Controle visual de administrador no frontend

O arquivo `gestao/js/app.js` compara o ID do usuário autenticado com `window.USBAR_ADMIN_ID`:
- após login por e-mail e senha;
- ao restaurar uma sessão existente.

Usuários com outro ID recebem logout e não veem o painel.

Isso é uma boa barreira de interface, mas **não é, sozinho, uma barreira de segurança**. O navegador está sob controle do usuário e o JavaScript pode ser alterado localmente. A autorização real precisa continuar no Supabase, por RLS e verificações nas RPCs.

O ID do administrador no JavaScript é um identificador, não uma senha nem uma chave secreta. Mesmo assim, o modelo atual está acoplado a um único administrador configurado.

## 3. Modelo atual e implicação para equipe

A implementação atual aparenta ser de administrador único:
- um único UUID é aceito pelo frontend;
- as políticas auditadas anteriormente usam comparação com o UID administrativo;
- as RPCs administrativas verificam o UID do usuário.

Se futuramente funcionários precisarem acessar a Gestão com permissões diferentes, não basta adicionar os IDs no JavaScript. Será necessário desenhar autorização por função/perfil no banco, por exemplo administrador, operação, estoque e financeiro, com políticas e RPCs próprias. A interface deve apenas refletir as permissões concedidas pelo servidor.

Não foi criada essa matriz de perfis nesta revisão, porque ainda não há decisão final sobre quais funcionários terão acesso a cada módulo.

## 4. Testes de segurança obrigatórios no projeto descartável

Após importar o schema e configurar um usuário administrador fictício e outro usuário autenticado sem privilégios, testar:

1. Administrador de teste faz login e acessa os módulos autorizados.
2. Usuário autenticado comum não consegue ler tabelas administrativas.
3. Usuário comum não consegue inserir, alterar ou excluir dados administrativos.
4. Usuário comum não consegue executar RPCs administrativas.
5. Usuário anônimo não consegue ler ou alterar dados privados.
6. Alterar/remover o UUID no JavaScript não concede acesso ao banco.
7. Encerrar a sessão invalida operações subsequentes.
8. Views com `security_invoker=true` continuam respeitando as permissões subjacentes.
9. Funções SECURITY DEFINER usam `search_path` controlado e verificam autorização dentro do servidor.
10. Nenhuma função interna fica executável por anon, authenticated ou PUBLIC sem necessidade explícita.

## 5. Pontos já identificados que exigem atenção

- A auditoria anterior encontrou RLS ativo nas tabelas, mas RLS ativo não comprova que as expressões das políticas estejam corretas.
- Foi observado grant amplo para o papel `authenticated` em privilégios de tabela, incluindo operações como TRUNCATE. O RLS não filtra TRUNCATE. É necessário revisar privilégios efetivos no projeto de testes antes de liberar acesso a outros usuários.
- A RPC `confirmar_compra` estava sem EXECUTE para authenticated, embora a interface a chame. A correção deve ser um wrapper administrativo seguro, não um grant aberto à função invoker.
- Triggers e funções internas precisam ser avaliados junto com owner, SECURITY DEFINER/INVOKER, search_path e ACL; não basta olhar apenas o nome da função.

## 6. Recomendações de arquitetura

1. Manter o frontend como cliente não confiável: toda regra de acesso precisa ser imposta no banco.
2. Manter a chave service_role exclusivamente em ambiente servidor seguro, nunca no navegador.
3. Centralizar a autorização administrativa em funções auxiliares seguras ou em uma tabela de perfis, conforme a decisão sobre múltiplos usuários.
4. Revogar privilégios desnecessários, especialmente TRUNCATE, de papéis usados pelo frontend; fazer isso somente após análise do dump e testes de regressão no projeto descartável.
5. Manter políticas explícitas por tabela e por operação, evitando uma política genérica mais permissiva do que o necessário.
6. Para novas funções SECURITY DEFINER, fixar `search_path`, qualificar objetos com schema e revogar EXECUTE de PUBLIC/anon quando não forem chamadas públicas.

## Limites desta revisão

- Nenhum login foi executado por esta análise.
- Nenhum SQL foi executado.
- Nenhuma permissão, política, função ou chave foi alterada.
- As conclusões sobre RLS e grants precisam ser confirmadas com a auditoria completa executada no projeto descartável.


## Revisão complementar — formulário público Experience

Arquivo analisado: `js/app.js` e função `gestao/sql/integracao_experience_leads.sql`.

### Pontos positivos observados
- O site chama uma RPC dedicada; não recebe permissão direta de INSERT na tabela `leads`.
- A função fixa a origem como `US Bar Experience` e status como `novo`.
- A função valida nome, tipo de evento, quantidade de convidados e tamanho das observações.
- EXECUTE é revogado de PUBLIC e authenticated e concedido somente a anon.
- O `search_path` da função é fixado em `pg_catalog, public`, e as tabelas são qualificadas com schema.

### Risco — abuso automatizado da RPC pública
Como a RPC pode ser chamada pela role `anon`, um visitante ou script automatizado pode enviar muitos leads. Validação de campos não é limitação de frequência. Não foi identificado mecanismo de rate limit, CAPTCHA ou proteção equivalente no fluxo analisado.

**Ação necessária antes de abrir amplamente o site:** escolher proteção antiabuso adequada (por exemplo, CAPTCHA validado no servidor e rate limit por IP/origem numa camada confiável). Não confiar em bloqueio JavaScript no navegador, pois pode ser contornado. Evitar armazenar IP bruto sem necessidade e definir retenção mínima, considerando LGPD.

### Tratamento do botão após falha — corrigido no frontend
O envio do formulário público foi atualizado para usar `try/catch/finally`. O botão é reabilitado mesmo quando a RPC lança uma exceção inesperada, e o visitante recebe uma mensagem genérica sem detalhes internos do banco.

**Validação:** a alteração passou pelo workflow automatizado de sintaxe e verificações estáticas no commit `2c43c2106a9cd7293228e7db34b3050cf888d7b2`. Ainda é necessário testar o envio real no projeto Supabase descartável.

### Regras adicionais a validar
- Definir política para datas passadas, futuras e limites de convidados coerentes com a operação.
- Verificar se o tipo de evento enviado pelo formulário corresponde exatamente à allowlist do banco.
- Manter as observações sem dados sensíveis desnecessários; informar ao visitante a finalidade do registro e a política de privacidade.
- Considerar idempotência/controle de duplicidade para duplo clique e reenvio, sem bloquear contatos legítimos.

**Status:** achados documentados. Nenhum CAPTCHA, serviço externo, migration ou alteração de banco foi aplicado.


## Verificações estáticas adicionais — dezembro de 2026

O workflow da branch `desenvolvimento-us-bar-gestao` foi ampliado para verificar automaticamente:

- IDs HTML duplicados.
- Referências estáticas do JavaScript a IDs que não existem no HTML.
- Uso de atribuição a `innerHTML`, `insertAdjacentHTML`, `document.write`, `eval` e `new Function` no JavaScript da Gestão.
- Configuração das chaves usadas pelos dois frontends: rejeita chave `sb_secret_`, JWT com papel `service_role`, formato inesperado e placeholder não configurado. Aceita chave `sb_publishable_` ou JWT legado com papel `anon`.

Na inspeção estática atual:
- Não foram encontradas atribuições a `innerHTML`, chamadas a `insertAdjacentHTML`, `document.write`, `eval` ou `new Function` em `gestao/js/app.js`.
- Não foram encontrados atributos HTML de eventos inline no documento da Gestão.
- As duas configurações frontend analisadas usam o formato de chave publicável do Supabase; nenhum valor de chave é reproduzido neste documento.
- O workflow do commit `c8cca5c250136d1259fdd22a20da634238f6ff0b` concluiu com sucesso.

### Limites
Essas verificações são guardrails estáticos, não um teste de invasão nem uma garantia de segurança do banco. Não substituem a auditoria de RLS/grants/funções no projeto descartável, testes com usuário não autorizado, nem a validação real do fluxo Experience. Nenhuma chave, política, permissão ou dado do Supabase foi alterado nesta etapa.
