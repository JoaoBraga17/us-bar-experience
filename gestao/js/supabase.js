// Ambiente de homologação do US Bar Gestão.
// Esta configuração aponta exclusivamente para o projeto de TESTES.
// A chave publishable/anon é pública e só pode ser usada com RLS ativo.
// Nunca coloque a chave service_role no frontend.
window.USBAR_ENV = "homologacao";
window.USBAR_SUPABASE_URL = "https://meththapbywwktagroej.supabase.co";
window.USBAR_SUPABASE_KEY = "sb_publishable_pYXcKsIvwYSc0koCshh1hg_wFFaRg55";

window.usbarSupabase = null;
if (window.supabase && window.USBAR_SUPABASE_KEY) {
  window.usbarSupabase = window.supabase.createClient(
    window.USBAR_SUPABASE_URL,
    window.USBAR_SUPABASE_KEY,
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: window.sessionStorage } }
  );
}
