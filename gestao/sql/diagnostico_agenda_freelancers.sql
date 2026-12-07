-- US Bar Gestão | Diagnóstico somente leitura para agenda e freelancers
-- Este arquivo NÃO altera tabelas, dados, permissões ou políticas.
-- Execute no SQL Editor do Supabase quando formos iniciar o calendário.
-- Objetivo: conferir os nomes e tipos reais antes de criar horários e bloqueios.

-- 1) Colunas existentes nas tabelas operacionais.
select
  table_name,
  ordinal_position,
  column_name,
  data_type,
  is_nullable,
  column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in ('eventos', 'equipe_eventos', 'colaboradores')
order by table_name, ordinal_position;

-- 2) Chaves primárias, estrangeiras e restrições dessas tabelas.
select
  tc.table_name,
  tc.constraint_name,
  tc.constraint_type,
  kcu.column_name,
  ccu.table_name as foreign_table_name,
  ccu.column_name as foreign_column_name
from information_schema.table_constraints tc
left join information_schema.key_column_usage kcu
  on tc.constraint_schema = kcu.constraint_schema
 and tc.constraint_name = kcu.constraint_name
 and tc.table_name = kcu.table_name
left join information_schema.constraint_column_usage ccu
  on tc.constraint_schema = ccu.constraint_schema
 and tc.constraint_name = ccu.constraint_name
where tc.constraint_schema = 'public'
  and tc.table_name in ('eventos', 'equipe_eventos', 'colaboradores')
order by tc.table_name, tc.constraint_type, tc.constraint_name;

-- 3) Índices existentes, para planejar consultas de disponibilidade.
select
  tablename,
  indexname,
  indexdef
from pg_indexes
where schemaname = 'public'
  and tablename in ('eventos', 'equipe_eventos', 'colaboradores')
order by tablename, indexname;

-- 4) Políticas RLS existentes (somente leitura).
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
  and tablename in ('eventos', 'equipe_eventos', 'colaboradores')
order by tablename, policyname;
