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


## 7. Compra: limite atual de um produto por registro — prioridade alta

A tela atual de compra apresenta um único seletor de produto, quantidade e valor unitário. O frontend calcula `valor_total = quantidade × valor_unitario`, cria o cabeçalho em `compras` e insere exatamente uma linha em `itens_compra`.

Impacto:
- Uma nota fiscal/cupom com vários produtos não pode ser lançada integralmente em uma única compra pela interface atual.
- Registrar cada produto como uma compra separada fragmentaria a nota, dificultaria a conferência do total e poderia duplicar fornecedor/número da nota.
- O schema já possui relação de um cabeçalho de compra com itens por `itens_compra.compra_id`; a interface deve evoluir para uma lista dinâmica de itens, sem presumir que cada nota contém apenas um produto.

Correção recomendada:
- Permitir adicionar/remover várias linhas de produto, cada uma com quantidade e valor unitário.
- Calcular o subtotal por linha e o total geral no navegador apenas para prévia; recalcular e validar tudo no banco.
- Criar a compra e todos os itens em uma única RPC transacional.
- Na conferência, comparar o total dos itens com o total informado no documento e exigir confirmação quando houver divergência.
- Preservar o fluxo atual de confirmação separado, que só movimenta estoque depois da revisão humana.

## 8. Pagamentos parcelados — regra atual e validações pendentes

A tela permite marcar um recebimento como avulso ou parcela e informar número/total de parcelas. O frontend valida que os números sejam inteiros positivos e que a parcela não ultrapasse o total.

Limites:
- O código registra uma única linha em `pagamentos` por envio; não gera automaticamente todas as parcelas.
- A validação no navegador não substitui constraints no banco. A auditoria ainda precisa confirmar se há CHECK/UNIQUE para modalidade, número e total de parcelas.
- O fluxo registra a previsão como `pendente`; o recebimento efetivo é tratado em outra ação.

Decisão técnica recomendada:
- Manter explícito que “parcelado” identifica uma parcela individual, até que a US Bar decida se deseja geração automática do cronograma completo.
- No banco de testes, validar duplicidade de número de parcela por referência/evento, limites positivos e coerência entre número e total.
- Não criar regra de geração automática sem decisão funcional.

## 9. Tratamento de falhas assíncronas

Os formulários principais usam `setBusy` antes e depois das chamadas Supabase, mas em vários fluxos a liberação do botão depende de a Promise resolver normalmente. Uma exceção inesperada pode interromper a função antes de restaurar o botão.

Correção recomendada:
- Envolver operações críticas em `try/catch/finally`, restaurando sempre o botão no `finally`.
- Preservar mensagens específicas e registrar detalhes técnicos apenas no console.
- Não fazer retry automático de operações de escrita: em caso de timeout, o resultado pode ser incerto e repetir pode duplicar registros. Antes de permitir nova tentativa, consultar se a operação anterior foi concluída ou usar chave de idempotência no servidor.

## 10. Escopo da próxima implementação

Antes de escrever migrations:
1. Obter o schema completo de `compras`, `itens_compra`, `orcamentos`, `itens_orcamento` e `pagamentos`, incluindo constraints, triggers, índices e definições das funções relacionadas.
2. Confirmar as políticas RLS completas dessas tabelas.
3. Importar o schema no projeto Supabase descartável e executar as auditorias.
4. Desenhar as RPCs transacionais usando os tipos e nomes reais, sem adivinhar colunas.
5. Testar rollback induzido (item inválido), repetição, concorrência e tentativa por usuário não autorizado.

Nenhuma migration foi criada ou executada nesta etapa.


## 11. Auditoria dos formulários — resultado da inspeção estática

Foi feita uma varredura dos manipuladores de envio no `gestao/js/app.js`. Foram encontrados 11 formulários de cadastro/lançamento:
- colaborador;
- escala de equipe;
- recebimento;
- despesa;
- produto;
- fornecedor;
- compra;
- ajuste de estoque;
- cliente;
- lead;
- orçamento.

Resultado:
- Os 11 manipuladores não possuem bloco `try/finally` próprio.
- Os fluxos usam `setBusy` antes das chamadas e normalmente restauram o botão após respostas Supabase com sucesso ou erro.
- Uma rejeição inesperada da Promise (por exemplo, falha de rede que interrompa a cadeia antes de retornar o objeto `{data,error}`) pode pular a restauração do botão e deixar a interface presa em "Salvando…".
- Isso não significa que os 11 fluxos estejam quebrados em uso normal; é uma lacuna de resiliência a falhas excepcionais.

Correção planejada:
- Padronizar um helper para execução de operações de formulário, com `try/catch/finally` e restauração garantida do botão.
- O helper não deve repetir automaticamente nenhuma escrita.
- Mensagens ao usuário devem informar que o resultado pode precisar ser conferido antes de tentar novamente, quando houver timeout ou perda de conexão.
- Aplicar primeiro em fluxos críticos no projeto descartável, validar o comportamento e só então replicar nos demais formulários.

## 12. Proteção contra envio duplicado e resultado incerto

A maioria dos formulários desabilita o botão durante o envio, o que reduz cliques repetidos enquanto a requisição está em andamento. Isso não resolve todos os cenários:
- atualização da página durante uma requisição;
- timeout depois de o banco confirmar a gravação, mas antes de o navegador receber a resposta;
- reenvio manual após mensagem de falha genérica;
- dois operadores/sessões tentando registrar a mesma operação.

Diretriz:
- Não usar retry automático para INSERT/UPDATE financeiro ou de estoque.
- Para operações críticas, preferir uma chave de idempotência gerada no cliente e validada por índice/constraint único no banco, ou uma RPC que permita consultar o resultado da operação.
- A chave deve ser persistida junto da operação; apenas desabilitar o botão não é garantia de idempotência.
- Definir política de reconciliação para timeout: consultar a operação pelo identificador antes de permitir nova tentativa.

## 13. Situação desta auditoria

Esta etapa foi somente leitura no repositório. Não houve alteração em `app.js`, SQL, RLS, funções ou dados do Supabase. A contagem dos formulários descreve o código da branch consultada e deve ser repetida após futuras alterações.


## 14. Resiliência do acesso e inspeção de renderização — 07/12/2026

Foi reforçado o fluxo de autenticação em `gestao/js/app.js`:
- O envio do login agora trata exceções inesperadas com `try/catch`.
- O botão de login é restaurado em `finally`, inclusive quando ocorre falha de rede.
- A verificação da sessão existente também trata exceções e apresenta mensagem compreensível, sem deixar a inicialização falhar silenciosamente.
- O fluxo mantém a verificação do identificador do administrador no frontend; essa verificação é apenas uma barreira de interface e não substitui RLS/RPC no banco.

Inspeção estática adicional do arquivo:
- Nenhuma atribuição a `innerHTML` ou `outerHTML` foi encontrada.
- Nenhuma chamada a `eval()` ou `document.write()` foi encontrada.
- A renderização de valores dinâmicos inspecionada utiliza principalmente `textContent` e criação explícita de elementos DOM, reduzindo o risco de interpretar conteúdo de clientes/leads como HTML executável.
- A varredura não substitui teste dinâmico de XSS nem auditoria de todos os caminhos de dados.

Validação automatizada:
- Commit: `19c12138625bc388a437577f0803e5c408e4f5a9`.
- GitHub Actions, execução 27: concluída com sucesso.
- Job de sintaxe dos arquivos JavaScript: sucesso.

Limites:
- Os 11 formulários de cadastro/lançamento continuam precisando de padronização de `try/catch/finally`; não foi feita uma alteração ampla sem homologação porque os fluxos críticos possuem riscos de gravação parcial e resultado incerto.
- Não houve execução de operações no Supabase nem teste real de autenticação nesta etapa.

## 15. Concorrência no pagamento da equipe — 07/12/2026

O fluxo de pagamento parcial de colaborador foi reforçado no frontend:
- A atualização agora usa o valor de `valor_pago` lido na consulta como condição adicional do UPDATE.
- Quando o valor anterior era nulo, usa condição explícita `IS NULL`.
- A operação solicita o identificador atualizado com `select("id")`; se nenhuma linha retornar, entende que outra operação alterou o registro e não apresenta sucesso.
- Em conflito, recarrega participações e histórico para que o operador confira o saldo atualizado.
- Exceções e erros retornam mensagem para conferir o estado antes de tentar novamente.

Limites e validação pendente:
- A condição otimista reduz sobrescrita concorrente, mas não substitui uma RPC transacional no banco que valide saldo, some pagamentos e grave um histórico imutável.
- A tabela atual guarda o total acumulado no vínculo equipe/evento; não foi confirmado um ledger de cada pagamento parcial.
- Não houve teste concorrente real no Supabase. Validar duas sessões tentando lançar pagamento ao mesmo tempo no projeto descartável antes de homologar.
- Não alterar permissões ou funções no projeto principal para resolver esse fluxo.

Validação automatizada:
- Commit: `7b0542d0ce0855617bbae06527dd8c203041a364`.
- GitHub Actions, execução 66: concluída com sucesso.

