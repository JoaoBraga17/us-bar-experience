-- US Bar Gestão | Auditoria pós-importação do ambiente de testes
-- SOMENTE LEITURA: não cria, altera ou exclui objetos/dados.
-- Executar exclusivamente no projeto Supabase descartável, após importar o schema.

-- 1) Identificação básica do banco e extensões disponíveis
SELECT current_database() AS banco,
       current_user AS usuario_sql,
       current_setting('server_version') AS versao_postgres;

SELECT e.extname AS extensao, e.extversion AS versao, n.nspname AS schema
FROM pg_extension e
JOIN pg_namespace n ON n.oid = e.extnamespace
ORDER BY e.extname;

-- 2) Tabelas públicas: RLS, FORCE RLS e tamanho aproximado
SELECT n.nspname AS schema,
       c.relname AS tabela,
       c.relrowsecurity AS rls_ativo,
       c.relforcerowsecurity AS rls_forcado,
       pg_size_pretty(pg_total_relation_size(c.oid)) AS tamanho
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r','p')
ORDER BY c.relname;

-- 3) Definição completa das políticas RLS
SELECT schemaname, tablename, policyname, permissive, roles, cmd,
       qual AS using_expression, with_check
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- 4) Privilégios explícitos em tabelas e views para anon/authenticated/PUBLIC
SELECT table_schema, table_name, grantee, privilege_type, is_grantable
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND grantee IN ('anon','authenticated','PUBLIC')
ORDER BY table_name, grantee, privilege_type;

-- 5) Privilégios efetivos por tabela (inclui herança de grants)
SELECT n.nspname AS schema,
       c.relname AS objeto,
       r.rolname AS papel,
       has_table_privilege(r.oid, c.oid, 'SELECT') AS pode_select,
       has_table_privilege(r.oid, c.oid, 'INSERT') AS pode_insert,
       has_table_privilege(r.oid, c.oid, 'UPDATE') AS pode_update,
       has_table_privilege(r.oid, c.oid, 'DELETE') AS pode_delete,
       has_table_privilege(r.oid, c.oid, 'TRUNCATE') AS pode_truncate
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN pg_roles r
WHERE n.nspname = 'public'
  AND c.relkind IN ('r','p','v','m')
  AND r.rolname IN ('anon','authenticated')
ORDER BY c.relname, r.rolname;

-- 6) Funções públicas: segurança, search_path e permissões EXECUTE
SELECT n.nspname AS schema,
       p.proname AS funcao,
       pg_get_function_identity_arguments(p.oid) AS argumentos,
       pg_get_userbyid(p.proowner) AS proprietario,
       p.prosecdef AS security_definer,
       p.proconfig AS configuracao,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_execute,
       pg_get_functiondef(p.oid) AS definicao
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
ORDER BY p.proname, argumentos;

-- 7) Triggers e funções acionadas
SELECT n.nspname AS schema,
       c.relname AS tabela,
       t.tgname AS trigger,
       pg_get_triggerdef(t.oid, true) AS definicao_trigger,
       p.proname AS funcao
FROM pg_trigger t
JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_proc p ON p.oid = t.tgfoid
WHERE NOT t.tgisinternal AND n.nspname = 'public'
ORDER BY c.relname, t.tgname;

-- 8) Views: definição e modo de segurança
SELECT schemaname, viewname, viewowner, definition
FROM pg_views
WHERE schemaname = 'public'
ORDER BY viewname;

SELECT c.relname AS view,
       c.reloptions,
       pg_get_userbyid(c.relowner) AS proprietario
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind = 'v'
ORDER BY c.relname;

-- 9) Colunas das tabelas públicas (tipos, defaults e nulabilidade)
SELECT table_name, ordinal_position, column_name, data_type,
       udt_name, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
ORDER BY table_name, ordinal_position;

-- 10) Constraints: PK, FK, UNIQUE e CHECK
SELECT n.nspname AS schema,
       c.relname AS tabela,
       con.conname AS constraint_name,
       con.contype AS tipo,
       pg_get_constraintdef(con.oid, true) AS definicao
FROM pg_constraint con
JOIN pg_class c ON c.oid = con.conrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
ORDER BY c.relname, con.conname;

-- 11) Índices
SELECT schemaname, tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;

-- 12) Privilégios padrão configurados para objetos futuros
SELECT defaclrole::regrole AS proprietario,
       COALESCE(n.nspname, '(todos os schemas)') AS schema,
       defaclobjtype AS tipo_objeto,
       defaclacl AS acl
FROM pg_default_acl d
LEFT JOIN pg_namespace n ON n.oid = d.defaclnamespace
ORDER BY proprietario::text, schema, tipo_objeto;
