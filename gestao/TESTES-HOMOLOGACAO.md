# US Bar Gestão — Plano de homologação

Este roteiro deve ser executado **somente no projeto Supabase descartável de testes**. Não usar o banco principal para testes de escrita.

## Regras de segurança

- Confirmar o nome e o Project Ref do projeto de testes antes de executar qualquer SQL ou operação.
- Usar somente usuários e dados fictícios.
- Não copiar registros, usuários Auth, tokens, senhas ou chaves do projeto principal.
- Não testar exclusões em massa, TRUNCATE, fechamento/reabertura ou baixa de estoque no banco principal.
- Registrar o resultado de cada caso como: Pendente, Aprovado ou Falhou.
- Ao encontrar erro, guardar a mensagem e o passo executado; não repetir operações que possam ter sido parcialmente gravadas.

## Preparação do ambiente

1. Exportar somente o schema do projeto principal, sem dados.
2. Revisar o dump antes da importação, especialmente grants, funções SECURITY DEFINER, extensões e privilégios padrão.
3. Importar no projeto de testes.
4. Conferir tabelas, views, índices, constraints, triggers, funções e políticas RLS.
5. Criar um usuário administrador exclusivo para testes e configurar o identificador administrativo no ambiente de teste.
6. Confirmar que o frontend de teste aponta exclusivamente para o projeto de teste.
7. Inserir dados fictícios mínimos: cliente, lead, fornecedor, produtos, colaborador e evento.

## Casos de teste por módulo

### 1. Acesso e segurança
- Login com administrador de teste: deve permitir acesso.
- Login com usuário não autorizado: deve negar acesso.
- Logout: deve encerrar a sessão.
- Recarregar a página com sessão válida: deve validar novamente o usuário.
- Verificar que tabelas administrativas não aceitam acesso anônimo.
- Conferir RLS e grants efetivos; RLS ativo sozinho não comprova isolamento.

### 2. Comercial
- Criar lead fictício.
- Criar cliente fictício.
- Criar orçamento com item.
- Conferir cálculo automático do total.
- Converter lead e aprovar orçamento, verificando criação de evento sem duplicidade.
- Verificar mensagens de erro e evitar repetir cadastros parcialmente concluídos.

### 3. Eventos
- Conferir listagem, calendário e ficha operacional.
- Criar evento pelo fluxo de aprovação de orçamento.
- Verificar datas, convidados e status.
- Testar fechamento somente após preparar checklist e dados de consumo/equipe.
- Testar reabertura somente com justificativa válida e depois confirmar histórico.

### 4. Estoque e compras
- Cadastrar produto e fornecedor fictícios.
- Registrar compra com item e conferir status de conferência.
- Confirmar compra uma única vez; conferir saldo, custo médio, lote e movimentação.
- Tentar confirmar novamente: deve bloquear duplicidade.
- Registrar entrada e saída manual com justificativa.
- Tentar saída maior que o saldo: deve bloquear sem alterar estoque.
- Conferir histórico e rastreabilidade.

**Bloqueio conhecido antes do teste:** a interface chama a RPC `confirmar_compra`, mas a auditoria anterior indicou que a função estava sem EXECUTE para `authenticated`. Corrigir com wrapper administrativo seguro no banco de testes antes de validar o botão. Não conceder EXECUTE diretamente à função interna sem verificação de administrador.

### 5. Financeiro
- Registrar recebimento pendente.
- Marcar recebimento como pago e conferir data/status.
- Registrar despesa vinculada a evento e despesa geral.
- Conferir totais, valores pendentes, atrasados e resultado por evento.
- Validar a regra de margem financeira com exemplos fictícios.
- Registrar pagamento de equipe e recebimento em horários próximos da meia-noite; confirmar que a data gravada corresponde ao dia civil de São Paulo.
- Conferir que a data exibida no resumo financeiro usa o mesmo fuso operacional.

### 6. Equipe
- Cadastrar freelancer fictício.
- Vincular a evento.
- Registrar pagamento parcial e total.
- Conferir histórico e valores pendentes.
- A validação de conflito de horários, bloqueios de disponibilidade e limite simultâneo de cinco eventos ainda depende da implementação da agenda.

### 7. Relatórios
- Conferir resumo, mensal, anual e comercial.
- Comparar os números com os registros fictícios inseridos.
- Verificar períodos sem dados e filtros/limites de consulta.

### 8. Experiência em dispositivos
- Testar em desktop, tablet e celular.
- Conferir navegação, formulários, tabelas, calendário e botão de privacidade.
- Confirmar que valores financeiros continuam ocultos após atualização dinâmica e troca de módulo.

## Critério para liberar

A homologação só será considerada concluída quando:
- Todos os casos críticos de acesso, RLS, compras, estoque e fechamento passarem.
- Não houver erro de console ou falha de RPC sem tratamento.
- Operações que movimentam estoque/financeiro forem idempotentes ou bloquearem duplicidade.
- O ambiente de teste estiver claramente separado do projeto principal.
- Houver revisão final antes de qualquer publicação ou migração para produção.

## Pendências técnicas já identificadas

- Corrigir o acesso seguro da RPC `confirmar_compra` para administrador autenticado.
- Conferir grants efetivos e políticas completas das 21 tabelas públicas.
- Validar atomicidade dos fluxos que criam registro principal e item em chamadas separadas (orçamento e compra).
- Implementar e validar agenda de disponibilidade e conflitos de freelancers.
- Definir a arquitetura do catálogo compartilhado de drinks após receber os resultados completos do diagnóstico de tabelas/colunas.
- Desenvolver leitura de cupom fiscal por QR Code/foto com etapa de conferência manual.
- Desenvolver histórico de drinks e avaliação de procura por evento (Alta/Média/Baixa), sem exigir contagem individual de cada drink servido.
