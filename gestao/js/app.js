const loginView=document.getElementById("login-view");
const dashboardView=document.getElementById("dashboard-view");
const loginForm=document.getElementById("login-form");
const loginMessage=document.getElementById("login-message");
const dashboardMessage=document.getElementById("dashboard-message");
const money=value=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(value)||0);
const number=value=>new Intl.NumberFormat("pt-BR").format(Number(value)||0);

function showLogin(message=""){
  loginView.classList.remove("hidden");
  dashboardView.classList.add("hidden");
  loginMessage.textContent=message;
}
function showDashboard(user){
  loginView.classList.add("hidden");
  dashboardView.classList.remove("hidden");
  document.getElementById("user-email").textContent=user.email||"Administrador";
}
function showSection(name){
  const isHome=name==="inicio";
  document.getElementById("section-inicio").classList.toggle("hidden",!isHome);
  document.getElementById("section-placeholder").classList.toggle("hidden",isHome);
  document.getElementById("page-title").textContent=isHome?"Visão geral":({eventos:"Eventos",comercial:"Comercial",estoque:"Estoque",financeiro:"Financeiro",equipe:"Equipe",relatorios:"Relatórios"}[name]||"Módulo");
  document.getElementById("placeholder-title").textContent=document.getElementById("page-title").textContent;
  document.querySelectorAll(".nav-item").forEach(button=>button.classList.toggle("active",button.dataset.section===name));
}

async function loadDashboard(){
  const client=window.usbarSupabase;
  if(!client)return;
  dashboardMessage.textContent="Atualizando indicadores…";
  const {data,error}=await client.from("vw_dashboard_resumo_geral").select("*").limit(1).maybeSingle();
  if(error){
    dashboardMessage.textContent="Não foi possível carregar os indicadores. Verifique a configuração e as permissões do Supabase.";
    console.error("Erro ao carregar dashboard:",error);
    return;
  }
  if(data){
    document.getElementById("kpi-events").textContent=number(data.eventos_concluidos);
    document.getElementById("kpi-people").textContent=number(data.pessoas_atendidas);
    document.getElementById("kpi-received").textContent=money(data.valor_recebido);
    document.getElementById("kpi-profit").textContent=money(data.lucro_operacional);
  }
  dashboardMessage.textContent="";
}

async function checkSession(){
  const client=window.usbarSupabase;
  if(!client){showLogin("A configuração do Supabase ainda precisa ser preenchida.");return;}
  const {data,error}=await client.auth.getSession();
  if(error||!data.session){showLogin();return;}
  const user=data.session.user;
  if(user.id!==window.USBAR_ADMIN_ID){
    await client.auth.signOut();
    showLogin("Este usuário não está autorizado a acessar a Gestão.");
    return;
  }
  showDashboard(user);
  loadDashboard();
}

loginForm.addEventListener("submit",async event=>{
  event.preventDefault();
  const client=window.usbarSupabase;
  if(!client){showLogin("Configure a chave publishable/anon do Supabase antes de entrar.");return;}
  const button=loginForm.querySelector("button[type=submit]");
  button.disabled=true;button.textContent="Entrando…";
  const email=document.getElementById("email").value.trim();
  const password=document.getElementById("password").value;
  const {data,error}=await client.auth.signInWithPassword({email,password});
  button.disabled=false;button.textContent="Entrar";
  if(error){showLogin("Não foi possível entrar. Confira e-mail e senha.");return;}
  if(data.user.id!==window.USBAR_ADMIN_ID){
    await client.auth.signOut();
    showLogin("Acesso não autorizado.");
    return;
  }
  showDashboard(data.user);
  loadDashboard();
});

document.getElementById("logout-button").addEventListener("click",async()=>{
  if(window.usbarSupabase)await window.usbarSupabase.auth.signOut();
  showLogin("Sessão encerrada.");
});
document.getElementById("refresh-button").addEventListener("click",loadDashboard);
document.querySelectorAll(".nav-item").forEach(button=>button.addEventListener("click",()=>showSection(button.dataset.section)));
checkSession();
