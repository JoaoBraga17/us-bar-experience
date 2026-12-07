# Integração do catálogo de drinks — US Bar Experience e Gestão

Status: **planejamento técnico concluído; nenhuma alteração no banco ou no catálogo público foi feita**.

## Objetivo

Manter um catálogo único de drinks para que:
- o Experience recomende apenas drinks aprovados para exibição pública;
- a Gestão selecione drinks ao montar um evento;
- receitas e ingredientes estruturados alimentem previsão de insumos e materiais;
- alterações internas não publiquem automaticamente conteúdo sem aprovação.

## Situação observada no código atual

### Experience
O arquivo `js/drinks.js` declara um array JavaScript global chamado `drinks`.
Os objetos existentes usam campos como:
- `nome`, `base`, `sabores`, `alcoolico`, `disponivel`;
- `alergenicos`, `caracteristicas`, `versoes`;
- `descricao` e `ingredientes`.

O campo `ingredientes` é atualmente uma lista de textos, por exemplo "50 ml de vodka". Isso é suficiente para exibição, mas não é confiável para cálculo de estoque: texto livre não define de forma consistente produto, quantidade e unidade.

O arquivo `js/app.js` usa o array `drinks` para filtrar e recomendar até cinco opções, distribuindo as recomendações entre as bases selecionadas. Portanto, substituir a fonte de dados sem preservar o contrato dos campos pode quebrar o Experience.

### Gestão
O banco já possui as entidades:
- `receitas_drinks`;
- `ingredientes_receita`;
- `eventos_drinks`;
- `produtos`.

Relações já identificadas:
- `ingredientes_receita.receita_id` → `receitas_drinks.id`;
- `ingredientes_receita.produto_id` → `produtos.id`;
- `eventos_drinks.receita_id` → `receitas_drinks.id`;
- `eventos_drinks.evento_id` → `eventos.id`.

A tabela `ingredientes_receita` possui campos de quantidade e unidade de medida, o que é melhor para cálculo de consumo. Ainda é necessário receber o resultado completo do diagnóstico para conferir todas as colunas, tipos, constraints, RLS e políticas das receitas e produtos.

## Decisão de arquitetura

A fonte central deverá ser o banco Supabase, e não dois catálogos independentes.

### Cadastro interno
A Gestão será responsável por criar e editar:
- nome e descrição;
- base alcoólica;
- sabores e características;
- indicação alcoólico/sem álcool;
- alergênicos e restrições;
- disponibilidade operacional;
- ingredientes vinculados a produtos cadastrados, com quantidade e unidade;
- status de publicação.

### Publicação para o Experience
Um drink só aparece no site quando estiver explicitamente aprovado para publicação.
A camada pública deverá expor somente os campos necessários para recomendação e apresentação. Nunca expor:
- custo unitário ou custo total;
- margem, preço de compra ou fornecedor;
- saldo/quantidade de estoque;
- observações internas;
- dados de eventos, clientes ou operação.

A Gestão autenticada poderá consultar os campos internos conforme as políticas administrativas existentes.

### Compatibilidade temporária
Até a migração estar pronta e testada:
- manter `js/drinks.js` como fonte atual do Experience;
- não apagar nem renomear campos usados pelo recomendador;
- não alterar a lógica de recomendação;
- não cadastrar receitas duplicadas no banco manualmente;
- preparar uma camada de adaptação que transforme o formato público do banco no formato esperado pelo recomendador.

## Previsão de insumos por evento

Ao selecionar drinks em um evento:
1. carregar as receitas e seus ingredientes estruturados;
2. informar convidados e duração;
3. estimar quantidade de cada drink por parâmetros operacionais configuráveis;
4. multiplicar a quantidade estimada pela receita de cada drink;
5. consolidar produtos repetidos entre receitas;
6. converter unidades somente quando houver conversão segura e explícita;
7. comparar a necessidade com o estoque disponível;
8. apresentar lista de compras/insumos e permitir ajustes manuais antes de confirmar.

A previsão deve ser identificada como estimativa, não como consumo garantido. O usuário poderá ajustar a quantidade planejada por drink e os fatores de consumo.

## Histórico e popularidade

A tabela `eventos_drinks` já relaciona drinks a eventos e possui `quantidade_planejada`.
O histórico deverá guardar a seleção planejada e, no fechamento do evento, permitir registrar procura Alta, Média ou Baixa por drink, além de observações. Não exigir contagem individual de cada copo servido.

Relatórios de popularidade devem distinguir:
- frequência com que o drink foi incluído em eventos;
- classificação de procura informada no fechamento;
- quantidades planejadas;
- consumo real estimado, quando houver dados suficientes.

Não apresentar quantidade planejada como quantidade efetivamente servida.

## Fluxo de aprovação

Sugestão de estados:
- Rascunho: edição interna, não aparece no Experience.
- Em revisão: aguardando conferência.
- Aprovado/publicado: pode ser exibido no Experience.
- Pausado: permanece cadastrado, mas deixa de ser recomendado.

A nomenclatura final deverá respeitar os campos/status já existentes, após diagnóstico.

## Segurança e integridade

- Não conceder leitura pública direta às tabelas administrativas completas.
- Preferir view pública com `security_invoker` e campos explicitamente selecionados, ou função pública controlada, após validar RLS e privilégios.
- Validar no banco as relações de receita e ingrediente.
- Impedir que receita publicada contenha ingrediente sem produto/unidade válidos, conforme regra definida.
- Preservar histórico de receitas usadas em eventos; alterações futuras na receita não devem reescrever silenciosamente o que foi planejado em eventos antigos. Avaliar snapshot/versionamento de receita.
- Nunca armazenar segredos do Supabase no JavaScript público.

## Próximas etapas, após receber o diagnóstico

1. Conferir todas as colunas e constraints de `receitas_drinks`, `ingredientes_receita`, `eventos_drinks` e `produtos`.
2. Conferir as políticas RLS e permissões públicas/autenticadas.
3. Mapear os campos atuais de `js/drinks.js` para o modelo central, sem perder filtros do recomendador.
4. Definir quais campos podem ser públicos e como publicar com segurança.
5. Criar migrations e views/RPCs no projeto Supabase de testes.
6. Implementar primeiro leitura no Experience e Gestão.
7. Testar recomendação, edição, publicação, seleção em evento e previsão de insumos.
8. Só depois migrar o catálogo e preparar atualização do ambiente principal.

## Não fazer nesta etapa

- Não editar `js/drinks.js` nem `js/app.js`.
- Não criar tabelas ou alterar RLS antes do diagnóstico completo.
- Não expor a tabela `receitas_drinks` diretamente ao papel `anon`.
- Não tratar ingredientes em texto livre como fórmula de estoque.
- Não publicar automaticamente receitas novas.
