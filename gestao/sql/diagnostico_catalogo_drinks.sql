-- US Bar Gestão
-- Diagnóstico somente leitura: estrutura existente para catálogo de drinks e insumos.
-- Não cria, altera ou exclui objetos e não consulta dados de clientes.

-- 1) Tabelas existentes com nomes potencialmente relacionados ao catálogo.
select
  table_schema,
  table_name,
  table_type
from information_schema.tables
where table_schema = 'public'
  and (
    table_name ilike '%drink%'
    or table_name ilike '%receita%'
    or table_name ilike '%ingrediente%'
    or table_name ilike '%insumo%'
    or table_name ilike '%produto%'
    or table_name ilike '%evento%'
  )
order by table_name;

-- 2) Colunas dessas tabelas para identificar relações e campos já disponíveis.
select
  c.table_name,
  c.ordinal_position,
  c.column_name,
  c.data_type,
  c.is_nullable,
  c.column_default
from information_schema.columns c
where c.table_schema = 'public'
  and (
    c.table_name ilike '%drink%'
    or c.table_name ilike '%receita%'
    or c.table_name ilike '%ingrediente%'
    or c.table_name ilike '%insumo%'
    or c.table_name ilike '%produto%'
    or c.table_name ilike '%evento%'
  )
order by c.table_name, c.ordinal_position;

-- 3) Chaves estrangeiras entre as tabelas encontradas.
select
  tc.table_name,
  kcu.column_name,
  ccu.table_name as foreign_table_name,
  ccu.column_name as foreign_column_name,
  tc.constraint_name
from information_schema.table_constraints tc
join information_schema.key_column_usage kcu
  on tc.constraint_name = kcu.constraint_name
  and tc.constraint_schema = kcu.constraint_schema
join information_schema.constraint_column_usage ccu
  on ccu.constraint_name = tc.constraint_name
  and ccu.constraint_schema = tc.constraint_schema
where tc.constraint_type = 'FOREIGN KEY'
  and tc.table_schema = 'public'
  and (
    tc.table_name ilike '%drink%'
    or tc.table_name ilike '%receita%'
    or tc.table_name ilike '%ingrediente%'
    or tc.table_name ilike '%insumo%'
    or tc.table_name ilike '%produto%'
    or tc.table_name ilike '%evento%'
    or ccu.table_name ilike '%drink%'
    or ccu.table_name ilike '%receita%'
    or ccu.table_name ilike '%ingrediente%'
    or ccu.table_name ilike '%insumo%'
    or ccu.table_name ilike '%produto%'
    or ccu.table_name ilike '%evento%'
  )
order by tc.table_name, kcu.column_name;

-- 4) Políticas RLS das tabelas encontradas.
select
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
from pg_policies
where schemaname = 'public'
  and (
    tablename ilike '%drink%'
    or tablename ilike '%receita%'
    or tablename ilike '%ingrediente%'
    or tablename ilike '%insumo%'
    or tablename ilike '%produto%'
    or tablename ilike '%evento%'
  )
order by tablename, policyname;
