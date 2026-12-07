const loginView=document.getElementById("login-view");
const dashboardView=document.getElementById("dashboard-view");
const loginForm=document.getElementById("login-form");
const loginMessage=document.getElementById("login-message");
const dashboardMessage=document.getElementById("dashboard-message");
const money=value=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(value)||0);
const number=value=>new Intl.NumberFormat("pt-BR").format(Number(value)||0);
const percent=value=>`${(Number(value)||0).toLocaleString("pt-BR",{maximumFractionDigits:1})}%`;
const safeText=value=>value===null||value===undefined||value===""?"—":String(value);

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
  const labels={inicio:"Visão geral",eventos:"Eventos",comercial:"Comercial",estoque:"Estoque",financeiro:"Financeiro",equipe:"Equipe",relatorios:"Relatórios"};
  document.getElementById("page-title").textContent=labels[name]||"Módulo";
  document.getElementById("placeholder-title").textContent=labels[name]||"Módulo";
  document.querySelectorAll(".nav-item").forEach(button=>button.classList.toggle("active",button.dataset.section===name));
}
function formatDate(value){
  if(!value)return "—";
  const date=new Date(`${String(value).slice(0,10)}T00:00:00`);
  return Number.isNaN(date.getTime())?"—":new Intl.DateTimeFormat("pt-BR").format(date);
}
function formatMonth(value){
  if(!value)return "—";
  const date=new Date(`${String(value).slice(0,10)}T12:00:00`);
  return Number.isNaN(date.getTime())?String(value):new Intl.DateTimeFormat("pt-BR",{month:"short"}).format(date).replace(".","");
}
function renderMonthlyChart(rows){
  const container=document.getElementById("monthly-chart");
  container.replaceChildren();
  if(!rows||!rows.length){
    const empty=document.createElement("p");empty.className="empty-state";empty.textContent="Ainda não há períodos com dados para exibir.";container.append(empty);return;
  }
  const max=Math.max(1,...rows.flatMap(row=>[Number(row.valor_recebido)||0,Number(row.custo_total)||0]));
  rows.slice().reverse().forEach(row=>{
    const line=document.createElement("div");line.className="month-row";
    const label=document.createElement("span");label.className="month-label";label.textContent=formatMonth(row.periodo);
    const bars=document.createElement("div");bars.className="month-bars";
    [["received",row.valor_recebido],["cost",row.custo_total]].forEach(([kind,value])=>{
      const track=document.createElement("div");track.className="bar-track";track.title=money(value);
      const fill=document.createElement("div");fill.className=`bar-fill ${kind}`;fill.style.width=`${Math.max(0,(Number(value)||0)/max*100)}%`;
      track.append(fill);bars.append(track);
    });
    line.append(label,bars);container.append(line);
  });
}
function renderRecentEvents(rows){
  const body=document.getElementById("recent-events");body.replaceChildren();
  if(!rows||!rows.length){
    const tr=document.createElement("tr");const td=document.createElement("td");td.colSpan=6;td.className="empty-state";td.textContent="Nenhum evento encontrado.";tr.append(td);body.append(tr);return;
  }
  rows.forEach(event=>{
    const tr=document.createElement("tr");
    const values=[safeText(event.nome_evento),formatDate(event.data_evento),number(event.quantidade_convidados),safeText(event.status),money(event.valor_recebido),money(event.lucro_operacional)];
    values.forEach((value,index)=>{
      const td=document.createElement("td");
      if(index===3){const pill=document.createElement("span");pill.className="status-pill"+(["concluido","concluído"].includes(String(event.status||"").toLowerCase())?" done":"");pill.textContent=value;td.append(pill);}
      else td.textContent=value;
      tr.append(td);
    });
    body.append(tr);
  });
}
async function loadDashboard(){
  const client=window.usbarSupabase;
  if(!client)return;
  const refresh=document.getElementById("refresh-button");
  refresh.disabled=true;refresh.textContent="Atualizando…";
  dashboardMessage.textContent="Carregando indicadores…";
  const [summary,monthly,events,commercial]=await Promise.all([
    client.from("vw_dashboard_resumo_geral").select("*").limit(1).maybeSingle(),
    client.from("vw_dashboard_mensal").select("periodo,valor_recebido,custo_total,lucro_operacional").order("periodo",{ascending:false}).limit(6),
    client.from("vw_dashboard_eventos").select("evento_id,nome_evento,data_evento,status,quantidade_convidados,valor_recebido,lucro_operacional").order("data_evento",{ascending:false}).limit(6),
    client.from("vw_dashboard_comercial_mensal").select("periodo,total_leads,leads_convertidos,total_orcamentos,taxa_conversao_percentual").order("periodo",{ascending:false}).limit(1)
  ]);
  refresh.disabled=false;refresh.textContent="Atualizar dados";
  const failed=[summary,monthly,events,commercial].find(result=>result.error);
  if(failed){
    dashboardMessage.textContent="Não foi possível carregar todos os indicadores. Confira a configuração e as permissões das views no Supabase.";
    console.error("Erro ao carregar dashboard:",failed.error);
    return;
  }
  const data=summary.data||{};
  document.getElementById("kpi-events").textContent=number(data.eventos_concluidos);
  document.getElementById("kpi-people").textContent=number(data.pessoas_atendidas);
  document.getElementById("kpi-received").textContent=money(data.valor_recebido);
  document.getElementById("kpi-profit").textContent=money(data.lucro_operacional);
  renderMonthlyChart(monthly.data||[]);
  renderRecentEvents(events.data||[]);
  const commercialData=(commercial.data||[])[0]||{};
  document.getElementById("commercial-leads").textContent=number(commercialData.total_leads);
  document.getElementById("commercial-converted").textContent=number(commercialData.leads_convertidos);
  document.getElementById("commercial-quotes").textContent=number(commercialData.total_orcamentos);
  document.getElementById("commercial-rate").textContent=percent(commercialData.taxa_conversao_percentual);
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
  showDashboard(data.user);loadDashboard();
});
document.getElementById("logout-button").addEventListener("click",async()=>{
  if(window.usbarSupabase)await window.usbarSupabase.auth.signOut();
  showLogin("Sessão encerrada.");
});
document.getElementById("refresh-button").addEventListener("click",loadDashboard);
document.querySelectorAll(".nav-item").forEach(button=>button.addEventListener("click",()=>showSection(button.dataset.section)));
checkSession();
