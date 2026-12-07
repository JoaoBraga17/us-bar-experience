# US Bar Gestão — revisão técnica dos fluxos de cadastro

Status: **revisão estática do frontend concluída; nenhuma alteração no banco ou nos fluxos foi aplicada**.

Esta revisão foi feita na branch `desenvolvimento-us-bar-gestao`, no arquivo `gestao/js/app.js`. Os pontos abaixo são riscos observados no código e devem ser validados no projeto Supabase descartável antes de qualquer correção.

## 1. Compra e item da compra — prioridade crítica

Fluxo atual:
1. Insere o registro em `compras`.
2. Recebe o ID.
3. Insere o item em `itens_compra` em uma segunda chamada.
4. Somente depois o usuário poderá confirmar a compra e movimentar o estoque.

Risco:
- Se a primeira chamada funcionar e a segunda falhar, fica uma compra sem item.
- A interface já avisa para não repetir o cadastro, o que evita duplicação, mas exige intervenção manual para corrigir o registro incompleto.
- O processo não é atômico porque são duas requisições independentes.

Correção recomendada:
- Criar uma RPC transacional para registrar compra e item juntos.
- Validar fornecedor, produto, quantidade e valor no banco.
- Manter a confirmação da compra como etapa separada, com sua própria RPC administrativa segura.
- Não conceder permissões amplas diretamente às funções internas.

## 2. Orçamento e item — prioridade crítica

Fluxo atual:
1. Se houver lead relacionado, atualiza o lead com o cliente selecionado.
2. Insere o orçamento.
3. Insere o item do orçamento em uma segunda chamada.
4. O total é recalculado pelo banco.

Riscos:
- Se o orçamento falhar, o lead pode permanecer vinculado ao cliente apesar de não existir orçamento.
- Se o item falhar, o orçamento fica criado sem item.
- A interface alerta o usuário para não repetir quando o item falha, mas não desfaz o orçamento incompleto.

Correção recomendada:
- Criar RPC transacional para vincular lead, criar orçamento e inserir o primeiro item na mesma transação.
- Preservar o cálculo do total no banco.
- Validar os campos e as permissões no servidor.
- Testar também orçamento sem lead relacionado.

## 3. Pagamentos de equipe — prioridade alta

Fluxo atual:
- A interface soma o valor já pago com o novo valor informado e atualiza `equipe_eventos`.
- O status é definido no navegador como pago quando o total atinge o valor combinado.

Riscos a validar:
- Duas atualizações simultâneas podem sobrescrever uma à outra.
- Não há histórico individual de cada parcela visível neste fluxo; o registro atual mantém o acumulado.
- É necessário conferir constraints e regras do banco para impedir valor pago acima do combinado, se essa for a regra desejada.

Correção recomendada:
- Considerar uma RPC transacional para registrar cada pagamento e manter um histórico imutável de parcelas, caso o schema já comporte essa estrutura ou após desenhar uma migration.
- Não alterar a regra de pagamento parcial sem confirmação da US Bar.

## 4. Data de pagamento — prioridade média

Alguns fluxos usam `new Date().toISOString().slice(0,10)` para registrar a data local.

Risco:
- `toISOString()` converte para UTC. Próximo da meia-noite no fuso de São Paulo, a data gravada pode ser diferente da data local esperada.

Correção recomendada:
- Definir uma função única para obter a data civil em `America/Sao_Paulo`, ou usar data informada/gerada no banco com regra explícita.
- Testar em horários próximos à virada do dia.

## 5. Bloqueio de botão e tratamento de erro — prioridade média

Os formulários principais desabilitam o botão durante o envio e exibem mensagens quando uma operação falha. Isso é positivo.

Pontos para revisar:
- Garantir que todos os caminhos de erro e exceção liberem o botão novamente.
- Usar `try/finally` nos fluxos assíncronos mais importantes para evitar botão permanentemente desabilitado se ocorrer uma exceção inesperada.
- Evitar mostrar sucesso antes de recarregar/confirmar os dados.

## 6. Ordem de correção sugerida

1. Importar o schema no projeto descartável e executar a auditoria pós-importação.
2. Corrigir a RPC `confirmar_compra` com verificação administrativa segura.
3. Criar RPC transacional de compra + item.
4. Criar RPC transacional de orçamento + item + vínculo de lead.
5. Revisar pagamentos de equipe e histórico de parcelas.
6. Padronizar datas civis em `America/Sao_Paulo`.
7. Executar os testes de falha parcial, duplicidade e concorrência.

## Limites desta revisão

- Não foi feita conexão ao Supabase.
- Nenhuma consulta ou alteração foi executada no banco.
- Nenhum arquivo de aplicação foi alterado.
- Os riscos descritos são inferidos do fluxo do frontend; constraints, triggers, RPCs e políticas podem mitigar parte deles. A auditoria do schema e os testes no projeto descartável são necessários antes de implementar correções.
