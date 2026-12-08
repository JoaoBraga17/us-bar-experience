# Revisão de formulários e resiliência — US Bar Gestão

Data da revisão: 07/12/2026  
Branch: `desenvolvimento-us-bar-gestao`

## Escopo

Revisão estática do HTML, CSS e JavaScript da Gestão. Nenhuma operação foi executada no Supabase e nenhum dado foi alterado.

## Resultado da inspeção estática

- Os 12 formulários declarados no HTML possuem identificadores e handlers correspondentes no JavaScript.
- O arquivo principal não utiliza `innerHTML`, `outerHTML`, `eval` ou `document.write`.
- O código possui 3 chamadas RPC no frontend e 28 limites explícitos de consulta `.limit()`; os limites já estão detalhados na revisão de paginação.
- Os formulários administrativos fazem gravações diretamente por Supabase JS em tabelas protegidas por RLS.
- O login já possui `try/catch/finally` e restaura o botão mesmo após falha.
- A maioria dos formulários administrativos usa `setBusy(true)` e depois `setBusy(false)` em caminhos normais, mas não protege toda a operação com `try/finally`. Uma exceção inesperada ou falha de rede pode deixar o botão visualmente ocupado e impedir nova tentativa até recarregar a página.

## Riscos que exigem correção antes da homologação

### 1. Compras com múltiplas gravações

O formulário cria primeiro o registro em `compras` e depois grava o item em `itens_compra`. Se a segunda operação falhar, permanece uma compra sem item. A interface não deve tentar compensar isso com exclusão automática no navegador. A correção deve ser uma RPC transacional no banco, com validação de administrador, idempotência e retorno claro.

A RPC `confirmar_compra` também possui ACL restrita ao papel de banco `postgres`, enquanto o frontend autenticado tenta chamá-la diretamente. O fluxo precisa de wrapper seguro com verificação de administrador; não conceder execução irrestrita à função atual.

### 2. Orçamentos com múltiplas gravações

O fluxo pode atualizar o lead, criar o orçamento e inserir o item em operações separadas. Falha intermediária pode deixar vínculos ou registros parciais. Consolidar em uma única operação transacional no banco.

### 3. Escala e pagamentos de equipe

O cadastro de vínculo em `equipe_eventos` é uma gravação direta. Ainda não há validação transacional confirmada de conflito de agenda, limite de capacidade simultânea ou bloqueios por profissional. Pagamentos acumulados não devem depender de cálculo baseado somente no valor lido no navegador, pois operações concorrentes podem sobrescrever resultados.

### 4. Recebimentos e despesas

O frontend insere lançamentos diretamente. Mudanças de status e baixa de recebimentos precisam ser condicionais e idempotentes no banco, para impedir dupla confirmação por cliques repetidos ou concorrência.

### 5. Recuperação de erros na interface

Adicionar tratamento uniforme `try/catch/finally` aos formulários, restaurando o botão em qualquer caminho e apresentando mensagens sem expor detalhes internos do banco. Não esconder erros técnicos dos logs de desenvolvimento.

## Ordem segura de implementação

1. Importar somente o schema para o projeto Supabase de testes.
2. Confirmar colunas, constraints, funções, triggers, policies e grants no banco de testes.
3. Criar e testar RPCs transacionais para compra e orçamento.
4. Corrigir autorização de `confirmar_compra` sem ampliar permissões desnecessariamente.
5. Criar operações seguras para pagamentos e recebimentos concorrentes.
6. Aplicar tratamento uniforme de erros e estado ocupado nos formulários.
7. Executar testes de sucesso, falha intermediária, clique repetido, concorrência e permissões com dados fictícios.
8. Só depois avaliar publicação e acesso móvel.

## Limitações

Esta revisão é estática. Não comprova que as policies protegem corretamente cada operação, que as RPCs funcionam no banco atual, nem que os formulários completam gravações reais. Essas conclusões dependem da importação do schema e da homologação no projeto separado.

## Rechecagem do código atual — 07/12/2026

Na versão atual de `gestao/js/app.js`, foram confirmados 12 handlers `submit`: 11 administrativos e o login.

### Formulários administrativos com gravação simples
- colaboradores;
- equipe_eventos;
- pagamentos;
- despesas;
- produtos;
- fornecedores;
- ajustes de estoque via RPC;
- clientes;
- leads.

Esses handlers restauram o botão nos caminhos de resposta normal, mas ainda não usam uma proteção geral `try/finally`. Uma exceção inesperada antes da restauração pode deixar o botão desabilitado. Uma falha de rede também pode produzir resultado incerto: antes de permitir novo envio, a interface deve orientar a conferir se o registro foi criado, em vez de fazer retry automático.

### Fluxos que não devem receber apenas um try/finally superficial
- **Compras:** cabeçalho e item são gravados em duas chamadas; a compra pode existir sem item. O próprio frontend alerta para não repetir o envio após falha do item.
- **Orçamentos:** vínculo do lead, cabeçalho e item são operações separadas; podem existir alterações parciais.
- **Confirmação de compra:** RPC atual tem ACL incompatível com chamada direta pelo papel authenticated, conforme auditoria anterior.
- **Pagamento de equipe:** cálculo acumulado no navegador pode perder atualizações concorrentes.
- **Baixa de recebimento:** atualização direta de status ainda precisa ser condicional/idempotente no banco.

### Decisão desta etapa
Não foi feita alteração automática em todos os handlers. Colocar `try/catch/finally` em volta de um fluxo não torna suas gravações atômicas e não resolve timeout com resultado desconhecido. Antes de alterar esses fluxos, precisamos homologar as operações transacionais no projeto Supabase descartável.

**Critério para próxima implementação:** primeiro disponibilizar o schema completo no projeto de testes e conferir as definições reais de tabelas, funções, triggers, policies, grants e views. Depois, corrigir os fluxos transacionais; por último, padronizar o tratamento de exceções na interface sem ocultar a possibilidade de uma gravação já ter sido concluída.


## Atualização da revisão — 07/12/2026 (continuação)

A inspeção e as correções seguintes foram realizadas na branch de desenvolvimento:

- Login: tratamento de exceções e restauração do botão.
- Produtos e fornecedores: validações de campos, tratamento de exceções e `finally`.
- Colaboradores e vínculo de equipe: validações, tratamento de exceções e `finally`.
- Ajustes de estoque: validação de produto, tipo, quantidade, custo e motivo; chamada continua usando RPC protegida; tratamento de exceções e `finally`.
- Recebimentos previstos: validação de valor/modalidade/parcelas e tratamento de exceções.
- Clientes e leads: validação de nome, e-mail e quantidade de convidados; tratamento de exceções.
- Despesas: validação dos campos essenciais e tratamento de exceções.
- Compras: validações e recuperação de botão já adicionadas anteriormente; cabeçalho e item continuam sendo duas gravações separadas.
- Orçamentos: agora validam cliente, evento, data, convidados, duração e item; incluem `try/catch/finally` e alertam para conferir a lista antes de repetir quando o resultado for incerto.

### Limite que permanece nos orçamentos

A criação de orçamento ainda executa operações separadas: atualização opcional do lead, inserção do orçamento e inserção do item. O tratamento de interface reduz erros de validação e evita botão travado, mas **não transforma as etapas em uma única transação**. Se a criação do cabeçalho for concluída e a gravação do item falhar, o orçamento parcial deve ser corrigido na homologação, sem reenviar o formulário.

A validação automática do workflow verifica sintaxe/estrutura de código; não substitui testes integrados contra o Supabase descartável. A implementação de RPC transacional, idempotência e testes de concorrência continua bloqueada até o schema completo estar importado e auditado no projeto de testes.

### Aprovação de orçamento — proteção de interface

O handler `approveQuote` foi reforçado:
- envolve a chamada RPC em `try/catch/finally`;
- restaura o botão mesmo em exceções;
- em erro ou resposta incerta, orienta conferir as listas de orçamentos e eventos antes de repetir;
- atualiza as listas após o retorno da RPC para refletir a situação persistida.

A RPC existente continua responsável pela operação no banco. O frontend não substitui suas validações, autorização, bloqueio transacional ou idempotência. O fluxo precisa ser testado no projeto Supabase descartável, inclusive com timeout simulado e clique concorrente.

