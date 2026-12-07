# US Bar Gestão — revisão de limites e paginação de consultas

Status: **riscos de consulta identificados por inspeção estática; nenhuma consulta ou dado foi alterado**.

A revisão encontrou vários limites fixos `.limit(...)` no frontend. Eles evitam carregar listas ilimitadas, mas alguns podem fazer a Gestão apresentar resultados incompletos sem indicar que existem mais registros.

## Achados

| Área | Limite atual | Risco |
|---|---:|---|
| Eventos | 100 | Calendário e listagem podem omitir eventos mais antigos ou futuros fora do recorte carregado. |
| Leads | 100 | Leads antigos deixam de aparecer na lista. |
| Orçamentos | 100 | Orçamentos mais antigos podem não aparecer. |
| Clientes | 500 | Pode ocultar clientes quando a base crescer além do limite. |
| Colaboradores | 500 | Cadastro de freelancers é ilimitado por regra de negócio, mas a consulta não é. |
| Eventos usados em formulários da equipe/financeiro | 300 | Eventos antigos podem não estar disponíveis nos seletores. |
| Participações da equipe | 500 | Histórico pode ficar incompleto. |
| Pagamentos | 500 | A lista pode deixar de mostrar registros antigos. |
| Despesas | 500 | A lista pode ficar incompleta. |
| Produtos e fornecedores | 500 | Cadastros podem desaparecer dos seletores quando ultrapassarem o limite. |
| Compras | 100 | Histórico de compras pode ficar incompleto. |
| Histórico de estoque | 100 | Movimentações mais antigas não aparecem. |
| Resumo financeiro | 1.000 pagamentos e 1.000 despesas | O total calculado no navegador pode ficar incorreto quando houver mais registros que o limite. |
| Relatórios mensal/anual | 120 meses e 30 anos | Limites amplos, mas ainda finitos; precisam de filtro temporal e indicação de período. |

## Prioridade de correção

### Prioridade crítica — totais financeiros

O resumo financeiro carrega até 1.000 pagamentos e 1.000 despesas e calcula totais no navegador. Ao ultrapassar esses limites, os indicadores podem ficar subestimados sem aviso.

Recomendação:
- mover somatórios para views/RPCs no banco;
- garantir que o cálculo considere todos os registros autorizados;
- filtrar por período quando aplicável;
- comparar o resultado com a consulta detalhada no ambiente de teste.

### Prioridade alta — cadastros e seletores

Clientes, freelancers, produtos, fornecedores e eventos precisam de paginação ou busca no servidor. Isso é especialmente importante porque a regra de negócio permite cadastro ilimitado de freelancers.

Recomendação:
- usar paginação por intervalo/ordenação estável;
- adicionar pesquisa por nome e filtros;
- preservar o registro selecionado ao carregar novas páginas;
- não baixar centenas ou milhares de opções de uma só vez em celulares.

### Prioridade alta — históricos

Pagamentos, despesas, compras, participações e movimentações de estoque devem ter paginação, filtros por data e ordenação estável.

### Prioridade média — calendário

O calendário mensal deve buscar eventos dentro da janela do mês exibido (incluindo dias de transição da grade), em vez de depender de uma lista geral limitada aos 100 eventos mais recentes. Assim, eventos antigos continuam aparecendo no mês correto.

## Estratégia técnica recomendada

1. Não aumentar todos os limites indiscriminadamente.
2. Implementar paginação no servidor com ordenação estável e chave única como desempate.
3. Para KPIs, preferir views/RPCs agregadas no banco.
4. Para calendário, consultar intervalo de datas específico do mês.
5. Exibir controles de página, quantidade encontrada e filtros.
6. Testar com mais registros que os limites atuais no projeto descartável.

## Casos de homologação

- Criar mais de 100 eventos e conferir calendário em meses antigos.
- Criar mais de 500 freelancers e conferir busca/seleção.
- Criar mais de 1.000 pagamentos e despesas fictícios e comparar os totais do dashboard com somatórios completos no banco.
- Criar mais de 500 produtos e fornecedores e conferir pesquisa nos formulários.
- Navegar páginas e filtros em desktop e celular sem duplicar ou perder registros.

## Limites desta revisão

- Os limites foram identificados no JavaScript; não foram testados com grandes volumes reais.
- Alguns limites podem ser intencionais para painéis resumidos, mas precisam de uma regra explícita.
- Nenhuma alteração foi feita no frontend ou banco nesta etapa.
