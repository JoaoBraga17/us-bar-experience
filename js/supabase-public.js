// Configuração pública exclusiva do US Bar Experience.
// A chave publishable/anon é própria para uso no navegador; a segurança depende da RPC restrita e do RLS.
// Nunca usar a chave service_role neste arquivo.
(function () {
    const SUPABASE_URL = "https://ghqviurqsnnytasligbq.supabase.co";
    const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_DDO9xvW-oYTXyEmtl68VkA_MzrsvAaV";
    window.usbarPublicSupabase = null;
    if (window.supabase && SUPABASE_PUBLISHABLE_KEY) {
        window.usbarPublicSupabase = window.supabase.createClient(
            SUPABASE_URL,
            SUPABASE_PUBLISHABLE_KEY,
            { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
        );
    }
})();
