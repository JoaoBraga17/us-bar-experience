-- Integração pública do US Bar Experience com a Gestão.
-- Executar manualmente no SQL Editor do projeto Supabase.
-- Esta função aceita apenas novos leads; não concede acesso direto à tabela.

CREATE OR REPLACE FUNCTION public.usbar_site_criar_lead(
    p_nome_contato TEXT,
    p_tipo_evento TEXT,
    p_data_evento DATE,
    p_quantidade_convidados INTEGER,
    p_observacoes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_lead_id UUID;
BEGIN
    IF p_nome_contato IS NULL
       OR length(btrim(p_nome_contato)) < 2
       OR length(btrim(p_nome_contato)) > 120 THEN
        RAISE EXCEPTION 'Nome inválido.' USING ERRCODE = '22023';
    END IF;

    IF p_tipo_evento IS NULL
       OR p_tipo_evento NOT IN ('Casamento', 'Aniversário', 'Formatura', 'Confraternização', 'Outro') THEN
        RAISE EXCEPTION 'Tipo de evento inválido.' USING ERRCODE = '22023';
    END IF;

    IF p_quantidade_convidados IS NULL
       OR p_quantidade_convidados < 1
       OR p_quantidade_convidados > 10000 THEN
        RAISE EXCEPTION 'Quantidade de convidados inválida.' USING ERRCODE = '22023';
    END IF;

    IF p_observacoes IS NOT NULL AND length(p_observacoes) > 2000 THEN
        RAISE EXCEPTION 'Observações excedem o limite permitido.' USING ERRCODE = '22023';
    END IF;

    INSERT INTO public.leads (
        nome_contato,
        tipo_evento,
        data_evento,
        quantidade_convidados,
        origem,
        status,
        observacoes,
        indicado_por
    )
    VALUES (
        btrim(p_nome_contato),
        p_tipo_evento,
        p_data_evento,
        p_quantidade_convidados,
        'US Bar Experience',
        'novo',
        NULLIF(btrim(p_observacoes), ''),
        NULL
    )
    RETURNING id INTO v_lead_id;

    RETURN v_lead_id;
END;
$function$;

-- Remove EXECUTE herdado de PUBLIC e libera somente a role anônima do site.
REVOKE ALL ON FUNCTION public.usbar_site_criar_lead(TEXT, TEXT, DATE, INTEGER, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.usbar_site_criar_lead(TEXT, TEXT, DATE, INTEGER, TEXT) FROM anon;
REVOKE ALL ON FUNCTION public.usbar_site_criar_lead(TEXT, TEXT, DATE, INTEGER, TEXT) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.usbar_site_criar_lead(TEXT, TEXT, DATE, INTEGER, TEXT) TO anon;

-- Não criar policy pública nem grants de tabela para leads.
