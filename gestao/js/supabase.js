// Configuração pública do Supabase para o frontend.
// A chave publishable/anon pode estar no navegador somente com RLS e políticas corretas.
// NUNCA coloque a chave service_role neste arquivo.
window.USBAR_SUPABASE_URL = "https://ghqviurqsnnytasligbq.supabase.co";
window.USBAR_SUPABASE_KEY = "sb_publishable_DDO9xvW-oYTXyEmtl68VkA_MzrsvAaV";
window.USBAR_ADMIN_ID = "a5b9323b-ad92-4fee-b5d2-04784393dab5";

window.usbarSupabase = null;
if (window.supabase && window.USBAR_SUPABASE_KEY !== "COLE_AQUI_SUA_CHAVE_PUBLISHABLE_OU_ANON") {
  window.usbarSupabase = window.supabase.createClient(
    window.USBAR_SUPABASE_URL,
    window.USBAR_SUPABASE_KEY,
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: window.sessionStorage } }
  );
}
