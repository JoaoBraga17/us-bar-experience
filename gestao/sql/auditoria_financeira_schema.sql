-- US Bar Gestão — auditoria somente leitura do schema financeiro
-- Execute apenas no projeto Supabase de TESTES pela SQL Editor.
-- Não retorna registros de clientes, eventos, pagamentos ou despesas.
-- Não cria, altera ou remove objetos.

-- 1) Colunas, tipos, nulabilidade e defaults das tabelas e views financeiras.
select table_name, column_name, data_type, udt_name, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'eventos', 'pagamentos', 'despesas', 'compras', 'itens_compra',
    'equipe_eventos', 'vw_dashboard_eventos', 'vw_dashboard_mensal',
    'vw_dashboard_anual', 'vw_dashboard_resumo_geral'
  )
order by table_name, ordinal_position;

-- 2) Definições das views usadas nos indicadores.
select schemaname, viewname, definition
from pg_catalog.pg_views
where schemaname = 'public'
  and viewname in (
    'vw_dashboard_eventos', 'vw_dashboard_mensal',
    'vw_dashboard_anual', 'vw_dashboard_resumo_geral'
  )
order by viewname;

-- 3) Constraints das tabelas financeiras (chaves, checks e unicidade).
select tc.table_name, tc.constraint_name, tc.constraint_type,
       kcu.column_name, cc.check_clause
from information_schema.table_constraints tc
left join information_schema.key_column_usage kcu
  on kcu.constraint_schema = tc.constraint_schema
  and kcu.constraint_name = tc.constraint_name
  and kcu.table_name = tc.table_name
left join information_schema.check_constraints cc
  on cc.constraint_schema = tc.constraint_schema
  and cc.constraint_name = tc.constraint_name
where tc.constraint_schema = 'public'
  and tc.table_name in ('eventos', 'pagamentos', 'despesas', 'compras', 'itens_compra')
order by tc.table_name, tc.constraint_name, kcu.ordinal_position;

-- 4) Políticas RLS: nomes, comandos e condições (sem dados de negócio).
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_catalog.pg_policies
where schemaname = 'public'
  and tablename in ('eventos', 'pagamentos', 'despesas', 'compras', 'itens_compra')
order by tablename, policyname;
