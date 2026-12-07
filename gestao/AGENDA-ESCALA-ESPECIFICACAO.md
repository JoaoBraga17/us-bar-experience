# US Bar Gestão — Especificação funcional da agenda e escala

Status: **especificação preparada; implementação depende do diagnóstico real do banco**.

## Objetivo

Permitir que a US Bar aceite eventos simultâneos quando houver capacidade operacional e profissionais livres, sem transformar freelancers em equipes fixas.

## Regras confirmadas

1. Cadastro de freelancers sem limite fixo.
2. Escala montada individualmente para cada evento.
3. Capacidade inicial de até **5 eventos simultâneos**, configurável futuramente.
4. O limite é de eventos simultâneos, não de eventos por dia nem de profissionais cadastrados.
5. Uma pessoa não pode ser escalada em dois eventos cujas janelas de trabalho se sobreponham.
6. A janela de cada evento deve considerar montagem, atendimento e desmontagem.
7. Deve ser possível reservar indisponibilidade individual de um freelancer.
8. Deve ser possível bloquear a operação inteira em datas/horários definidos.
9. Se houver conflito, a tela informa o profissional ocupado e permite selecionar outra pessoa.
10. O servidor/banco deve validar conflitos e capacidade; validação apenas no JavaScript não é suficiente.

## Janela operacional

A janela considerada para disponibilidade será:

- Início: horário de montagem, quando informado; caso contrário, horário de início do evento.
- Fim: horário de desmontagem, quando informado; caso contrário, horário de fim do evento.

Se a desmontagem não for informada, a interface deve solicitar a duração estimada ou aplicar uma configuração operacional definida pela US Bar. Não inventar duração silenciosamente.

Eventos que atravessam a meia-noite precisam ser tratados com data e hora completas, e não apenas comparando campos time.

## Fluxo de escala

1. Abrir evento e visualizar data, horários, endereço e situação.
2. Informar/confirmar montagem e desmontagem.
3. Selecionar freelancers ativos, um a um, com função e valor combinado.
4. Ao selecionar cada pessoa, consultar a disponibilidade na janela inteira.
5. Exibir resultado: disponível, conflito com outro evento ou bloqueio pessoal.
6. Mostrar quantos eventos já estão simultâneos e se a capacidade de cinco foi atingida.
7. Salvar escala somente depois de nova validação no servidor.
8. Se duas pessoas tentarem ocupar a última vaga simultaneamente, o servidor deve impedir que a capacidade seja ultrapassada.

## Calendário

O calendário deve distinguir:

- Evento comercial/operacional confirmado.
- Evento em negociação ou orçamento, sem ocupar capacidade operacional automaticamente.
- Bloqueio geral da US Bar.
- Indisponibilidade individual do freelancer.

Ao abrir um dia, exibir lista de eventos e horários. Ao abrir um evento, permitir visualizar a equipe escalada e a janela operacional.

## Google Agenda

Integração futura, opcional e mediante autorização explícita do usuário:
- Consultar apenas intervalos ocupados, sem importar títulos, descrições ou detalhes pessoais.
- Não criar, editar ou excluir compromissos pessoais.
- Exibir apenas "Indisponível — agenda pessoal".
- Permitir desconectar a integração e revogar o acesso.

A integração não deve ser iniciada antes de confirmar a conta/calendário e a autorização.

## Modelo de dados a avaliar após diagnóstico

Não criar tabelas ou colunas até conferir o schema existente.

Possíveis entidades, caso não existam equivalentes:
- bloqueios_disponibilidade: bloqueios individuais por colaborador, com início/fim, motivo privado opcional e status.
- bloqueios_operacionais: bloqueios gerais da empresa, com início/fim e motivo.
- Campos de data/hora completos para a janela operacional do evento, ou tabela de janelas se houver múltiplas janelas por evento.
- Configuração central de capacidade simultânea, inicialmente 5.

A tabela equipe_eventos permanece responsável por relacionar colaborador e evento; não duplicar a escala em outra tabela sem necessidade.

## Regras técnicas de integridade

- Armazenar intervalos como timestamptz (ou derivá-los de data + hora + fuso de forma consistente).
- Definir fuso operacional America/Sao_Paulo.
- Tratar intervalos como semiabertos [início, fim), permitindo que um serviço comece exatamente quando outro termina, se a logística realmente permitir.
- Impedir sobreposição por colaborador no banco, com transação/constraint ou RPC transacional; não confiar em consulta prévia do navegador.
- Validar bloqueios pessoais e gerais no mesmo fluxo.
- Garantir a capacidade simultânea em transação serializável ou mecanismo de lock apropriado; contar eventos confirmados cujas janelas se sobreponham ao intervalo solicitado.
- Ignorar eventos cancelados/recusados e definir explicitamente quais status ocupam capacidade.
- Revalidar ao editar horários, cancelar evento ou alterar escala.
- Manter trilha de auditoria para alterações de horário e escala.

## Casos de teste obrigatórios

1. Um evento e uma pessoa disponível: escala permitida.
2. Dois eventos simultâneos com pessoas diferentes: permitido.
3. Dois eventos sobrepostos com a mesma pessoa: bloqueado.
4. Evento termina às 18h e outro começa às 18h: permitido somente se a regra de desmontagem não criar sobreposição.
5. Montagem de um evento coincide com atendimento de outro: conflito.
6. Desmontagem de um evento coincide com montagem de outro: conflito.
7. Evento atravessa meia-noite: conflito detectado corretamente.
8. Freelancer com bloqueio pessoal: não pode ser escalado.
9. Bloqueio geral: impede novas escalas no período.
10. Cinco eventos simultâneos: permitido.
11. Sexto evento simultâneo: bloqueado com mensagem clara.
12. Dois usuários tentam salvar o sexto evento ao mesmo tempo: apenas um pode ser aceito.
13. Evento cancelado deixa de ocupar capacidade.
14. Alteração de horário que cria conflito: bloqueada até resolver a escala.
15. Freelancer inativo não aparece para novas escalas, mas seu histórico antigo permanece.

## Dependências antes de implementar

- Executar gestao/sql/diagnostico_agenda_freelancers.sql no projeto de testes após importar o schema.
- Confirmar tipos de data_evento, horario_inicio, horario_fim, horario_montagem e estrutura de equipe_eventos.
- Confirmar se já existem colunas de desmontagem, status que ocupam capacidade, timezone e regras de exclusão.
- Definir com a US Bar a duração padrão de desmontagem quando não houver horário informado.
- Só então preparar migration SQL, RPCs e interface, testando primeiro no projeto descartável.
