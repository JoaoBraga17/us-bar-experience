# Especificação — operações transacionais de compras e orçamentos

## Objetivo

Evitar que uma compra ou orçamento fique parcialmente gravado quando o navegador perde conexão, uma validação falha ou uma segunda gravação não é autorizada. A operação deve ser atômica: ou cabeçalho e todos os itens são gravados, ou nada é gravado.

Esta especificação não é uma migration e não deve ser executada no Supabase. Os nomes e tipos definitivos das colunas, funções e constraints dependem da inspeção do schema completo no projeto descartável.

## 1. Compra com múltiplos produtos

### Experiência esperada
- Uma compra representa uma nota/documento de um fornecedor e uma data.
- A compra pode conter uma ou várias linhas de produtos.
- Cada linha contém produto, quantidade, unidade/medida conforme cadastro, valor unitário e subtotal.
- Permitir adicionar e remover linhas antes de salvar.
- Exibir subtotal por linha e total geral.
- Não aceitar linha sem produto, quantidade maior que zero ou valor unitário negativo.
- Mostrar divergência entre total calculado e total informado no cupom; exigir conferência/justificativa quando aplicável.
- Salvar inicialmente em estado de conferência. Nenhum estoque é alterado nesta etapa.

### Operação de banco desejada
Uma única RPC administrativa deve:
1. Validar identidade/permissão no servidor.
2. Validar fornecedor e todos os produtos.
3. Validar quantidades e valores.
4. Calcular os subtotais e total no servidor, sem confiar nos totais enviados pelo navegador.
5. Criar o cabeçalho em `compras`.
6. Criar todas as linhas em `itens_compra`.
7. Registrar uma chave de idempotência única para impedir duplicação por reenvio.
8. Retornar o ID da compra e o total calculado.

Qualquer falha deve provocar rollback integral.

### Confirmação posterior
A confirmação da compra permanece uma ação separada e deliberada. Ela deve processar os itens uma única vez, atualizar saldos/custos/lotes/movimentações e marcar a compra como processada. A correção da autorização de `confirmar_compra` deve manter a validação administrativa no servidor; não conceder EXECUTE indiscriminadamente à função interna.

## 2. Orçamento com múltiplos itens

### Experiência esperada
- Permitir várias linhas de serviços/produtos no mesmo orçamento.
- Cada linha possui descrição, quantidade e valor unitário.
- Subtotal e total geral são calculados para prévia, mas recalculados no servidor.
- Se houver lead selecionado, vincular ao cliente dentro da mesma operação.
- Criar orçamento e todos os itens atomicamente.
- Não deixar orçamento sem itens por falha parcial.
- Preservar o cálculo do total no banco e o histórico/auditoria existente.

### Operação de banco desejada
Uma RPC administrativa deve validar cliente, lead, dados do evento, validade, quantidades e valores; criar ou vincular o lead quando aplicável; inserir cabeçalho e linhas; e retornar o orçamento completo. Qualquer erro reverte todas as alterações.

A aprovação do orçamento e a criação do evento continuam no fluxo protegido existente, com validação de status e prevenção de eventos duplicados.

## 3. Idempotência e resultado incerto

- Cada envio de compra/orçamento recebe um UUID de operação gerado uma vez por tentativa lógica.
- A chave deve ser persistida e protegida por UNIQUE no banco.
- Se a resposta se perder, o frontend consulta a operação pela chave antes de oferecer novo envio.
- Não gerar uma nova chave ao clicar novamente depois de timeout sem antes verificar o resultado.
- Não implementar retry automático em operações de escrita.

A forma final de persistir a chave será escolhida após conferir as tabelas e constraints atuais. Não adicionar colunas por suposição.

## 4. Segurança

- Validar `auth.uid()` no servidor e conferir o usuário administrativo autorizado.
- Revogar acesso público/anon e evitar execução direta de funções internas.
- Usar `SECURITY DEFINER` apenas em wrappers cuidadosamente revisados, com `search_path` fixo e qualificação de objetos.
- Não expor service_role no navegador.
- Preservar RLS, triggers de proteção de compras processadas e eventos/fechamentos.
- Não alterar grants globais nem default privileges sem auditoria do impacto.

## 5. Critérios de homologação no projeto descartável

1. Compra com um item.
2. Compra com vários itens.
3. Produto inexistente ou inativo.
4. Quantidade zero/negativa e valor inválido.
5. Falha simulada ao inserir uma linha: cabeçalho e demais linhas devem sofrer rollback.
6. Reenvio com a mesma chave: não duplica compra.
7. Duas sessões tentando a mesma chave simultaneamente: apenas uma operação efetiva.
8. Compra salva não altera estoque antes da confirmação.
9. Confirmação processa estoque uma única vez.
10. Usuário não autorizado não cria nem confirma compra.
11. Orçamento com múltiplas linhas.
12. Falha em uma linha de orçamento: nenhum orçamento parcial permanece.
13. Lead vinculado corretamente sem atualização parcial.
14. Reenvio da mesma operação não duplica orçamento nem itens.
15. Aprovação posterior cria no máximo um evento.

## 6. Dependências antes de implementar

- Schema completo das tabelas `compras`, `itens_compra`, `orcamentos`, `itens_orcamento`, `leads` e `pagamentos`.
- Definições completas das funções e triggers relacionados.
- Policies RLS e grants completos dessas tabelas.
- Importação do schema no Supabase descartável e execução das auditorias.
- Confirmação da política funcional para divergência entre total da nota e soma dos itens.

**Status:** especificação criada; nenhuma alteração de banco ou fluxo de escrita foi aplicada.