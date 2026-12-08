# US Bar Gestão — auditoria de integridade dos fluxos de escrita

Status: **auditoria estática concluída; correções de banco dependem do projeto descartável e do schema completo.**

Arquivo analisado: `gestao/js/app.js` na branch `desenvolvimento-us-bar-gestao`.
Esta revisão não executa operações no Supabase e não altera registros.

## Achados prioritários

### Crítico — compra pode ficar parcialmente registrada
O formulário atual cria primeiro o cabeçalho em `compras` e depois insere uma única linha em `itens_compra`. Se a segunda chamada falhar, a compra permanece sem item. A interface avisa para não repetir, mas exige correção manual.

**Correção necessária:** RPC transacional para criar cabeçalho e todas as linhas em uma única transação; múltiplos itens; chave de idempotência; validação administrativa no servidor. A confirmação de estoque deve continuar separada e protegida.

### Crítico — orçamento e item são gravados em chamadas separadas
O fluxo atual atualiza o lead, cria o orçamento e depois cria o item em três operações. Falha posterior pode deixar lead vinculado sem orçamento, ou orçamento sem item.

**Correção necessária:** RPC transacional que vincule o lead, crie orçamento e itens atomicamente. A aprovação deve permanecer no RPC administrativo já existente, após revisão das definições completas.

### Alto — pagamento de equipe sujeito a atualização concorrente
O fluxo lê `valor_pago` no navegador, calcula o novo total e atualiza a linha. Duas sessões podem ler o mesmo saldo e gravar valores concorrentes, sobrescrevendo um pagamento.

**Correção necessária:** operação no banco que bloqueie a linha (`FOR UPDATE`), valide saldo restante, some o pagamento e atualize status em transação. Idealmente, registrar cada pagamento como movimento próprio, mantendo histórico imutável; a migração deve respeitar o modelo atual e ser desenhada após leitura do schema.

### Alto — confirmação de pagamento sem condição de estado
O botão marca recebimento como pago por atualização direta da linha. O fluxo não inclui condição `status = 'pendente'` nem confirmação de quantidade de linhas alteradas. Duas ações simultâneas ou uma tela desatualizada podem produzir confirmação concorrente.

**Correção necessária:** RPC transacional com bloqueio/condição de estado, registro de data e responsável, idempotência e retorno explícito de já pago/não encontrado.

### Alto — exceções podem deixar botões permanentemente ocupados
Os formulários e ações aguardam operações assíncronas e restauram os botões em sequência normal. Se uma Promise rejeitar por falha inesperada, a restauração pode não ocorrer. A auditoria anterior identificou 11 formulários sem proteção local `try/finally`; o login também restaura o botão apenas após a chamada.

**Correção necessária:** padronizar submissões com tratamento `try/catch/finally`, mensagens amigáveis e logs técnicos sem expor dados sensíveis. Não fazer retry automático de escritas.

## Outros pontos observados

- O cadastro atual de compra aceita apenas um produto por nota; não atende compras com vários itens.
- Pagamentos parcelados são registrados individualmente, uma parcela por vez. Isso pode ser mantido na interface, desde que haja validação contra parcelas repetidas e totais inconsistentes no banco.
- Os formulários de compra e orçamento não possuem idempotência; um duplo envio ou resposta perdida pode gerar duplicidade.
- A escala de equipe insere vínculo diretamente; não há verificação visível de conflito de horário no frontend. A regra deve ser validada no banco para impedir dois vínculos incompatíveis.
- A alocação de profissional não pode depender somente da disponibilidade exibida na tela: concorrência exige bloqueio/validação transacional.
- O fluxo de aprovação de orçamento já chama RPC protegida e atualiza a tela após sucesso; revisar a função e a política de autorização no projeto de teste antes de liberar.
- O ajuste de estoque chama RPC, mas a segurança depende da implementação e ACL do wrapper; manter revisão do banco como pré-requisito.
- As operações de leitura com limites fixos e o resumo financeiro truncado foram registrados em `REVISAO-PAGINACAO-CONSULTAS.md`. A solução correta é paginação e agregação no banco, não aumentar arbitrariamente os limites.

## Ordem de correção recomendada

1. Importar schema no Supabase descartável e concluir auditoria de tabelas, constraints, funções, triggers, RLS e grants.
2. Corrigir wrapper/ACL de confirmação de compra sem liberar a função interna.
3. Implementar RPC transacional de compra com múltiplos itens e idempotência.
4. Implementar RPC transacional de orçamento com múltiplos itens e idempotência.
5. Implementar registro transacional de pagamentos de equipe e recebimentos.
6. Adicionar validações de escala e conflitos no banco.
7. Padronizar tratamento de erros e estado dos botões no frontend.
8. Testar concorrência, reenvio, falhas intermediárias e permissões com usuários autorizados/não autorizados.
9. Só então integrar com o projeto principal, após revisão e autorização explícita.

## Critérios de segurança

- Nenhuma função interna deve receber EXECUTE de `anon` ou `authenticated` diretamente.
- Wrappers `SECURITY DEFINER` devem verificar identidade/autoridade, fixar `search_path` e qualificar objetos.
- Não expor service_role no browser.
- Preservar RLS, triggers de fechamento e proteção de compras processadas.
- Não usar dados reais no ambiente de homologação.
- Não executar migrations no projeto principal durante a fase de desenvolvimento.

**Limitação desta auditoria:** não foram inspecionadas aqui as definições SQL completas de todas as tabelas, constraints, policies e funções. As correções de banco não devem ser geradas como SQL executável até esses detalhes serem conferidos no projeto descartável.

## Atualização — pagamento parcial de equipe (07/12/2026)

A revisão do handler `registerTeamPayment(row)` confirmou um risco concorrente específico:

- O frontend calcula o saldo usando o valor de `row.valor_pago` carregado anteriormente.
- Em seguida, grava o novo total com `UPDATE equipe_eventos` por ID.
- Se dois lançamentos forem feitos quase ao mesmo tempo a partir do mesmo saldo antigo, ambos podem calcular o mesmo total e a última gravação pode sobrescrever a primeira.
- A validação no navegador impede valor acima do saldo que a tela conhece, mas não protege contra concorrência nem substitui validação no banco.
- A operação também não registra um lançamento individual de pagamento; atualiza apenas o acumulado da linha de equipe. Não presumir que exista trilha detalhada de cada parcela paga.

**Correção necessária na homologação:** criar RPC transacional protegida por verificação de administrador. A função deve bloquear a linha de `equipe_eventos` (`FOR UPDATE`), reler o saldo atual dentro da transação, validar o valor recebido, atualizar o acumulado e registrar histórico detalhado do lançamento (se a estrutura de auditoria permitir). A resposta deve informar o novo saldo e o status. Não corrigir concedendo permissão ampla de UPDATE nem confiar no valor enviado pelo navegador.

**Status:** risco confirmado por inspeção estática; nenhuma operação real foi executada. Correção depende do schema completo e de testes no projeto Supabase descartável.

## Atualização — revisão financeira do frontend (07/12/2026)

- O indicador do módulo Financeiro é apresentado corretamente como **“Movimento de caixa registrado”**. A descrição informa que representa recebimentos pagos menos despesas lançadas e que não substitui o lucro operacional dos eventos. Portanto, não renomear esse indicador como lucro.
- O resumo financeiro consulta até 1.000 pagamentos e 1.000 despesas e soma os resultados no navegador. Acima desse limite, os valores podem ficar incompletos sem aviso. A correção definitiva exige agregação/paginação no banco, com validação de permissões e filtros definidos.
- O resultado operacional por evento, os indicadores mensais/anuais e o dashboard dependem das views `vw_dashboard_eventos`, `vw_dashboard_mensal`, `vw_dashboard_anual` e `vw_dashboard_resumo_geral`.
- As definições SQL dessas views e o schema completo das tabelas financeiras não estão versionados na pasta `gestao/` deste repositório. Assim, não é possível auditar com segurança a composição de `custo_total`, `lucro_operacional` e `margem_percentual`, nem confirmar se compras de estoque e despesas estão sendo contabilizadas uma única vez.
- **Bloqueio para correção dos cálculos:** obter uma exportação do schema e das definições das views do projeto Supabase de testes (sem dados pessoais/financeiros reais). Não executar migrações nem alterações no banco de produção nesta etapa.
- Nenhum cálculo financeiro ou dado de produção foi alterado nesta revisão.
