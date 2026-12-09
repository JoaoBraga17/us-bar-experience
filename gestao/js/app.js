const loginView=document.getElementById("login-view");
const dashboardView=document.getElementById("dashboard-view");
const loginForm=document.getElementById("login-form");
const loginMessage=document.getElementById("login-message");
const dashboardMessage=document.getElementById("dashboard-message");
let financialValuesHidden=false;
let pendingCompanyUser=null;
const privateTextOriginals=new WeakMap();
const money=value=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(value)||0);
function processPrivateText(node){
  if(node.nodeType===Node.TEXT_NODE){
    const current=node.nodeValue||"";
    const isMasked=current==="R$ •••••";
    if(financialValuesHidden&&/R\$\s*[\d.,]+/i.test(current)){
      if(!isMasked)privateTextOriginals.set(node,current);
      node.nodeValue="R$ •••••";
    }else if(financialValuesHidden&&privateTextOriginals.has(node)&&!isMasked){
      privateTextOriginals.delete(node);
    }else if(!financialValuesHidden&&privateTextOriginals.has(node)){
      if(isMasked)node.nodeValue=privateTextOriginals.get(node);
      privateTextOriginals.delete(node);
    }
    return;
  }
  node.childNodes?.forEach(processPrivateText);
}
function syncFinancialPrivacy(){
  const walker=document.createTreeWalker(dashboardView,NodeFilter.SHOW_TEXT);
  let node;
  while((node=walker.nextNode()))processPrivateText(node);
  const button=el("privacy-toggle");
  if(button){
    button.textContent=financialValuesHidden?"◉ Mostrar valores":"◉ Ocultar valores";
    button.setAttribute("aria-pressed",String(financialValuesHidden));
  }
}
const privacyObserver=new MutationObserver(records=>{
  if(!financialValuesHidden)return;
  records.forEach(record=>{
    if(record.type==="characterData")processPrivateText(record.target);
    record.addedNodes?.forEach(processPrivateText);
  });
});
privacyObserver.observe(dashboardView,{childList:true,characterData:true,subtree:true});
const number=value=>new Intl.NumberFormat("pt-BR").format(Number(value)||0);
const percent=value=>`${(Number(value)||0).toLocaleString("pt-BR",{maximumFractionDigits:1})}%`;
const safeText=value=>value===null||value===undefined||value===""?"—":String(value);
const client=()=>window.usbarSupabase;
const el=id=>document.getElementById(id);
const IDLE_LIMIT_MS=15*60*1000;
const LAST_ACTIVITY_KEY="usbar_gestao_last_activity";
let idleTimer=null;
function stopIdleMonitor(){
  if(idleTimer)clearTimeout(idleTimer);
  idleTimer=null;
}
function closeMobileMenu(){
  const sidebar=el("dashboard-sidebar"),backdrop=el("mobile-menu-backdrop"),toggle=el("mobile-menu-toggle");
  sidebar?.classList.remove("is-open");
  backdrop?.classList.remove("is-visible");
  toggle?.setAttribute("aria-expanded","false");
}
function openMobileMenu(){
  const sidebar=el("dashboard-sidebar"),backdrop=el("mobile-menu-backdrop"),toggle=el("mobile-menu-toggle");
  sidebar?.classList.add("is-open");
  backdrop?.classList.add("is-visible");
  toggle?.setAttribute("aria-expanded","true");
}
function scheduleIdleTimeout(){
  stopIdleMonitor();
  idleTimer=setTimeout(async()=>{
    try{if(client())await client().auth.signOut({scope:"local"});}
    catch(error){console.error("Encerrar sessão por inatividade:",error);}
    sessionStorage.clear();
    showLogin("Sua sessão foi encerrada após 15 minutos de inatividade. Entre novamente.");
  },IDLE_LIMIT_MS);
}
function registerUserActivity(){
  if(dashboardView.classList.contains("hidden"))return;
  sessionStorage.setItem(LAST_ACTIVITY_KEY,String(Date.now()));
  scheduleIdleTimeout();
}
function startIdleMonitor(){
  sessionStorage.setItem(LAST_ACTIVITY_KEY,String(Date.now()));
  scheduleIdleTimeout();
}
function validateIdleSession(){
  const last=Number(sessionStorage.getItem(LAST_ACTIVITY_KEY)||0);
  if(last&&Date.now()-last>=IDLE_LIMIT_MS)return false;
  sessionStorage.setItem(LAST_ACTIVITY_KEY,String(Date.now()));
  return true;
}

const formData=form=>Object.fromEntries(new FormData(form).entries());
const dateOnly=value=>value?String(value).slice(0,10):"—";
function localDateISO(value=new Date()){
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(value);
  const date=Object.fromEntries(parts.filter(part=>part.type!=="literal").map(part=>[part.type,part.value]));
  return `${date.year}-${date.month}-${date.day}`;
}

function showLogin(message=""){stopIdleMonitor();sessionStorage.clear();closeMobileMenu();window.USBAR_ACCESS=null;pendingCompanyUser=null;el("company-select-panel")?.classList.add("hidden");loginForm.classList.remove("hidden");loginView.classList.remove("hidden");dashboardView.classList.add("hidden");loginMessage.textContent=message;}
function accessMessage(access){
  const reasons={
    profile_not_found:"Seu cadastro ainda não foi localizado. Solicite acesso ao administrador.",
    approval_pending:"Sua conta está aguardando aprovação do administrador.",
    request_rejected:"Sua solicitação de acesso foi recusada. Entre em contato com o administrador.",
    profile_suspended:"Seu acesso está suspenso. Entre em contato com o administrador.",
    no_active_company:"Sua conta foi aprovada, mas não possui uma empresa ativa vinculada.",
    company_selection_required:"Sua conta possui mais de uma empresa. A seleção de empresa será disponibilizada na próxima etapa.",
    access_denied:"Sua conta não possui autorização para acessar o sistema."
  };
  return reasons[access?.reason]||"Não foi possível confirmar sua autorização. Tente novamente ou fale com o administrador.";
}
async function loadUserAccess(){
  const {data,error}=await client().rpc("get_my_access_status");
  if(error)throw error;
  return data;
}
function showCompanySelector(user,access){
  pendingCompanyUser=user;
  loginMessage.textContent="";
  loginForm.classList.add("hidden");
  const panel=el("company-select-panel"),select=el("company-select");
  select.replaceChildren();
  (access?.memberships||[]).forEach(membership=>{
    const option=document.createElement("option");
    option.value=membership.company_id;
    option.textContent=membership.company_name+" · "+membership.role;
    select.append(option);
  });
  panel.classList.remove("hidden");
  setMessage("company-select-message","Sua conta possui acesso a mais de uma empresa. Escolha onde deseja trabalhar.");
}
function showDashboard(user,access){
  window.USBAR_ACCESS=access||null;
  loginView.classList.add("hidden");dashboardView.classList.remove("hidden");
  const membership=(access?.memberships||[]).find(item=>item.company_id===access.active_company_id);
  const company=membership?.company_name||"Empresa";
  const role=membership?.role||"";
  el("user-email").textContent=[user.email||"Usuário",company,role].filter(Boolean).join(" · ");
  dashboardView.querySelectorAll(".form-panel").forEach(panel=>panel.classList.toggle("hidden",role==="viewer"));
  startIdleMonitor();
}
function showSection(name){
  const sections=["inicio","eventos","comercial","estoque","financeiro","equipe","relatorios"];
  sections.forEach(key=>el("section-"+key).classList.toggle("hidden",key!==name));
  el("section-placeholder").classList.add("hidden");
  const labels={inicio:"Visão geral",eventos:"Eventos",comercial:"Comercial",estoque:"Estoque",financeiro:"Financeiro",equipe:"Equipe",relatorios:"Relatórios"};
  el("page-title").textContent=labels[name]||"Módulo";
  document.querySelectorAll(".nav-item").forEach(button=>{
    const active=button.dataset.section===name;
    button.classList.toggle("active",active);
    if(active)button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  });
  if(name==="eventos")loadEvents();
  if(name==="comercial")loadCommercial();
  if(name==="estoque")loadStock();
  if(name==="financeiro")loadFinance();
  if(name==="equipe")loadTeam();
  if(name==="relatorios")loadReports();
}
function formatDate(value){if(!value)return "—";const date=new Date(String(value).slice(0,10)+"T00:00:00");return Number.isNaN(date.getTime())?"—":new Intl.DateTimeFormat("pt-BR").format(date);}
function formatMonth(value){if(!value)return "—";const date=new Date(String(value).slice(0,10)+"T12:00:00");return Number.isNaN(date.getTime())?String(value):new Intl.DateTimeFormat("pt-BR",{month:"short"}).format(date).replace(".","");}
function cell(row,value){const td=document.createElement("td");td.textContent=safeText(value);row.append(td);return td;}
function emptyRow(body,columns,message){body.replaceChildren();const tr=document.createElement("tr");const td=document.createElement("td");td.colSpan=columns;td.className="empty-state";td.textContent=message;tr.append(td);body.append(tr);}
function setMessage(id,message){el(id).textContent=message||"";}
function setBusy(button,busy,label){button.disabled=busy;button.textContent=busy?"Salvando…":label;}

function renderMonthlyChart(rows){
  const container=el("monthly-chart");container.replaceChildren();
  if(!rows||!rows.length){const empty=document.createElement("p");empty.className="empty-state";empty.textContent="Ainda não há períodos com dados para exibir.";container.append(empty);return;}
  const max=Math.max(1,...rows.flatMap(row=>[Number(row.valor_recebido)||0,Number(row.custo_total)||0]));
  rows.slice().reverse().forEach(row=>{const line=document.createElement("div");line.className="month-row";const label=document.createElement("span");label.className="month-label";label.textContent=formatMonth(row.periodo);const bars=document.createElement("div");bars.className="month-bars";[["received","Recebido",row.valor_recebido],["cost","Custos",row.custo_total]].forEach(([kind,labelText,value])=>{const track=document.createElement("div");track.className="bar-track";track.title=labelText+": "+money(value);track.setAttribute("role","img");track.setAttribute("aria-label",labelText+" em "+formatMonth(row.periodo)+": "+money(value));const fill=document.createElement("div");fill.className="bar-fill "+kind;fill.style.width=Math.max(0,(Number(value)||0)/max*100)+"%";track.append(fill);bars.append(track);});line.append(label,bars);container.append(line);});
}
function renderRecentEvents(rows){
  const body=el("recent-events");if(!rows||!rows.length){emptyRow(body,6,"Nenhum evento encontrado.");return;}body.replaceChildren();
  rows.forEach(event=>{const tr=document.createElement("tr");[safeText(event.nome_evento),formatDate(event.data_evento),number(event.quantidade_convidados),safeText(event.status),money(event.valor_recebido),money(event.lucro_operacional)].forEach((value,index)=>{const td=document.createElement("td");if(index===3){const pill=document.createElement("span");pill.className="status-pill"+(["concluido","concluído"].includes(String(event.status||"").toLowerCase())?" done":"");pill.textContent=value;td.append(pill);}else td.textContent=value;tr.append(td);});body.append(tr);});
}
async function loadDashboard(){
  if(!client())return;const refresh=el("refresh-button");refresh.disabled=true;refresh.textContent="Atualizando…";dashboardMessage.textContent="Carregando indicadores…";
  try{
    const [summary,monthly,events,commercial]=await Promise.all([
      client().from("vw_dashboard_resumo_geral").select("*").limit(1).maybeSingle(),
      client().from("vw_dashboard_mensal").select("periodo,valor_recebido,custo_total,lucro_operacional").order("periodo",{ascending:false}).limit(6),
      client().from("vw_dashboard_eventos").select("evento_id,nome_evento,data_evento,status,quantidade_convidados,valor_recebido,lucro_operacional").order("data_evento",{ascending:false}).limit(6),
      client().from("vw_dashboard_comercial_mensal").select("periodo,total_leads,leads_convertidos,total_orcamentos,taxa_conversao_percentual").order("periodo",{ascending:false}).limit(1)
    ]);
    const failed=[summary,monthly,events,commercial].find(result=>result.error);if(failed)throw failed.error;
    const data=summary.data||{};el("kpi-events").textContent=number(data.eventos_concluidos);el("kpi-people").textContent=number(data.pessoas_atendidas);el("kpi-received").textContent=money(data.valor_recebido);el("kpi-profit").textContent=money(data.lucro_operacional);
    renderMonthlyChart(monthly.data||[]);renderRecentEvents(events.data||[]);
    const c=(commercial.data||[])[0]||{};el("commercial-leads").textContent=number(c.total_leads);el("commercial-converted").textContent=number(c.leads_convertidos);el("commercial-quotes").textContent=number(c.total_orcamentos);el("commercial-rate").textContent=percent(c.taxa_conversao_percentual);dashboardMessage.textContent="";
  }catch(error){dashboardMessage.textContent="Não foi possível carregar todos os indicadores. Confira a configuração e as permissões das views no Supabase.";console.error("Dashboard:",error);}
  finally{refresh.disabled=false;refresh.textContent="Atualizar dados";}
}

function addDetailMetric(container,label,value,emphasis=false){
  const item=document.createElement("div");item.className="event-detail-metric";
  const caption=document.createElement("span");caption.textContent=label;
  const strong=document.createElement("strong");strong.textContent=value;
  if(emphasis)strong.classList.add("highlight");
  item.append(caption,strong);container.append(item);
}
async function showEventDetails(eventId){
  const panel=el("event-detail-panel"),content=el("event-detail-content");
  panel.classList.remove("hidden");content.replaceChildren();
  el("event-detail-title").textContent="Carregando detalhes…";
  el("event-detail-subtitle").textContent="";
  setMessage("event-detail-message","");
  panel.scrollIntoView({behavior:"smooth",block:"start"});
  const {data,error}=await client().from("vw_dashboard_eventos").select("evento_id,nome_evento,tipo_evento,data_evento,status,quantidade_convidados,pessoas_atendidas,valor_contratado,valor_recebido,valor_pendente,valor_atrasado,saldo_a_receber,custo_bebidas,custo_insumos,custo_equipe,custo_transporte,outras_despesas,custo_total,lucro_operacional,margem_percentual").eq("evento_id",eventId).maybeSingle();
  if(error||!data){el("event-detail-title").textContent="Detalhes indisponíveis";setMessage("event-detail-message","Não foi possível carregar os indicadores deste evento. Confira a view e as permissões.");console.error("Detalhes do evento:",error);return;}
  el("event-detail-title").textContent=safeText(data.nome_evento);
  el("event-detail-subtitle").textContent=[data.tipo_evento,formatDate(data.data_evento),safeText(data.status)].filter(Boolean).join(" • ");
  [
    ["Convidados",number(data.quantidade_convidados)],
    ["Pessoas atendidas",number(data.pessoas_atendidas)],
    ["Valor contratado",money(data.valor_contratado)],
    ["Valor recebido",money(data.valor_recebido)],
    ["Saldo a receber",money(data.saldo_a_receber)],
    ["Valor atrasado",money(data.valor_atrasado)],
    ["Custo de bebidas",money(data.custo_bebidas)],
    ["Custo de insumos",money(data.custo_insumos)],
    ["Custo de equipe",money(data.custo_equipe)],
    ["Transporte",money(data.custo_transporte)],
    ["Outras despesas",money(data.outras_despesas)],
    ["Custo total",money(data.custo_total)],
    ["Resultado operacional",money(data.lucro_operacional)],
    ["Margem operacional",percent(data.margem_percentual)]
  ].forEach((metric,index)=>addDetailMetric(content,metric[0],metric[1],index===12));
}
let eventsCalendarRows=[];
let eventsCalendarMonth=new Date(new Date().getFullYear(),new Date().getMonth(),1);
let calendarRequestId=0;
const calendarWeekdays=["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
function calendarDateKey(date){
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
}
async function loadCalendarEvents(){
  const requestId=++calendarRequestId;
  const firstDay=new Date(eventsCalendarMonth.getFullYear(),eventsCalendarMonth.getMonth(),1);
  const rangeStart=new Date(firstDay);rangeStart.setDate(firstDay.getDate()-firstDay.getDay());
  const rangeEnd=new Date(rangeStart);rangeEnd.setDate(rangeStart.getDate()+42);
  const grid=el("events-calendar"),label=el("calendar-month-label");
  if(grid)grid.setAttribute("aria-busy","true");
  if(label)label.textContent=new Intl.DateTimeFormat("pt-BR",{month:"long",year:"numeric"}).format(eventsCalendarMonth)+" · carregando";
  try{
    const {data,error}=await client().from("eventos")
      .select("id,nome_evento,data_evento,horario_inicio,horario_fim,horario_montagem")
      .gte("data_evento",calendarDateKey(rangeStart))
      .lt("data_evento",calendarDateKey(rangeEnd))
      .order("data_evento",{ascending:true});
    if(error)throw error;
    if(requestId!==calendarRequestId)return;
    eventsCalendarRows=data||[];
    renderEventsCalendar();
  }catch(error){
    if(requestId!==calendarRequestId)return;
    eventsCalendarRows=[];
    renderEventsCalendar();
    setMessage("events-message","Não foi possível carregar os eventos do calendário. Confira a permissão de leitura da tabela eventos.");
    console.error("Calendário de eventos:",error);
  }finally{
    if(requestId===calendarRequestId&&grid)grid.removeAttribute("aria-busy");
  }
}
function renderEventsCalendar(){
  const grid=el("events-calendar"),label=el("calendar-month-label");
  if(!grid||!label)return;
  label.textContent=new Intl.DateTimeFormat("pt-BR",{month:"long",year:"numeric"}).format(eventsCalendarMonth);
  grid.replaceChildren();
  calendarWeekdays.forEach(day=>{
    const heading=document.createElement("div");heading.className="calendar-weekday";heading.textContent=day;heading.setAttribute("role","columnheader");grid.append(heading);
  });
  const firstDay=new Date(eventsCalendarMonth.getFullYear(),eventsCalendarMonth.getMonth(),1);
  const start=new Date(firstDay);start.setDate(firstDay.getDate()-firstDay.getDay());
  const today=new Date();today.setHours(0,0,0,0);
  const eventsByDate=new Map();
  eventsCalendarRows.forEach(event=>{
    if(!event.data_evento)return;
    const key=String(event.data_evento).slice(0,10);
    if(!eventsByDate.has(key))eventsByDate.set(key,[]);
    eventsByDate.get(key).push(event);
  });
  for(let i=0;i<42;i++){
    const date=new Date(start);date.setDate(start.getDate()+i);
    const key=calendarDateKey(date);
    const dayEvents=eventsByDate.get(key)||[];
    const cellEl=document.createElement("div");cellEl.className="calendar-day";cellEl.setAttribute("role","gridcell");
    if(date.getMonth()!==eventsCalendarMonth.getMonth())cellEl.classList.add("outside-month");
    if(date.getTime()===today.getTime())cellEl.classList.add("today");
    const numberEl=document.createElement("span");numberEl.className="calendar-day-number";numberEl.textContent=String(date.getDate());cellEl.append(numberEl);
    if(dayEvents.length){
      cellEl.classList.add("has-events");
      const count=document.createElement("span");count.className="calendar-event-count";count.textContent=dayEvents.length===1?"1 evento":dayEvents.length+" eventos";cellEl.append(count);
      dayEvents.slice(0,2).forEach(event=>{
        const name=document.createElement("button");name.type="button";name.className="calendar-event-name calendar-event-link";const startTime=event.horario_inicio?String(event.horario_inicio).slice(0,5):"";const endTime=event.horario_fim?String(event.horario_fim).slice(0,5):"";const setupTime=event.horario_montagem?String(event.horario_montagem).slice(0,5):"";const eventTime=startTime?(startTime+(endTime?"–"+endTime:"")):(setupTime?"Montagem "+setupTime:"");name.textContent=(eventTime?eventTime+" · ":"")+event.nome_evento;name.title="Abrir detalhes: "+event.nome_evento+(eventTime?" — "+eventTime:"");name.addEventListener("click",()=>showEventDetails(event.id));cellEl.append(name);
      });
      if(dayEvents.length>2){const more=document.createElement("span");more.className="calendar-more";more.textContent="+"+(dayEvents.length-2)+" outros";cellEl.append(more);}
      cellEl.title=dayEvents.map(event=>event.nome_evento).join(" • ");
    }
    grid.append(cellEl);
  }
}
async function loadEvents(){
  const body=el("events-table");emptyRow(body,7,"Carregando eventos…");setMessage("events-message","");
  const {data,error}=await client().from("eventos").select("id,nome_evento,tipo_evento,data_evento,horario_inicio,horario_fim,horario_montagem,quantidade_convidados,status,valor_contratado,clientes(nome)").order("data_evento",{ascending:false}).limit(100);
  if(error){emptyRow(body,7,"Não foi possível carregar os eventos.");setMessage("events-message","Confira a permissão de leitura da tabela eventos.");console.error("Eventos:",error);return;}
  if(!data.length){emptyRow(body,7,"Nenhum evento cadastrado ainda.");}else body.replaceChildren();
  data.forEach(event=>{const tr=document.createElement("tr");cell(tr,event.nome_evento);cell(tr,event.clientes?.nome||"—");const eventStart=event.horario_inicio?String(event.horario_inicio).slice(0,5):"";const eventEnd=event.horario_fim?String(event.horario_fim).slice(0,5):"";const eventSetup=event.horario_montagem?String(event.horario_montagem).slice(0,5):"";const eventSchedule=eventStart?(eventStart+(eventEnd?"–"+eventEnd:"")):(eventSetup?"Montagem "+eventSetup:"Horário não informado");cell(tr,formatDate(event.data_evento)+" · "+eventSchedule);cell(tr,number(event.quantidade_convidados));const status=cell(tr,event.status);status.firstChild?.classList?.add("status-pill");cell(tr,money(event.valor_contratado));const action=cell(tr,"");const button=document.createElement("button");button.type="button";button.className="table-action";button.textContent="Ver detalhes";button.addEventListener("click",()=>showEventDetails(event.id));action.append(button);body.append(tr);});
  await loadCalendarEvents();
}

function setCommercialTab(tab){
  document.querySelectorAll(".subnav-button").forEach(button=>button.classList.toggle("active",button.dataset.commercialTab===tab));
  ["leads","clientes","orcamentos"].forEach(key=>el("commercial-"+key+"-panel").classList.toggle("hidden",key!==tab));
  if(tab==="leads")loadLeads();if(tab==="clientes")loadClients();if(tab==="orcamentos"){loadClients();loadQuotes();}
}
async function loadCommercial(){await Promise.all([loadLeads(),loadClients(),loadQuotes()]);}
function showRecordDetails(panelId,titleId,contentId,title,fields){
  const panel=el(panelId),content=el(contentId);el(titleId).textContent=safeText(title);content.replaceChildren();
  fields.forEach(([label,value])=>{const item=document.createElement("div");item.className="record-detail-item";const name=document.createElement("span");name.textContent=label;const detail=document.createElement("strong");detail.textContent=safeText(value);item.append(name,detail);content.append(item);});
  panel.classList.remove("hidden");panel.scrollIntoView({behavior:"smooth",block:"start"});
}
function showLeadDetails(lead){
  showRecordDetails("lead-detail-panel","lead-detail-title","lead-detail-content",lead.nome_contato,[
    ["Telefone",lead.telefone],["E-mail",lead.email],["Tipo de evento",lead.tipo_evento],["Data prevista",formatDate(lead.data_evento)],["Convidados",lead.quantidade_convidados?number(lead.quantidade_convidados):"Não informado"],["Status",lead.status],["Origem",lead.origem],["Quem indicou",lead.indicado_por],["Cliente vinculado",lead.cliente_id?"Sim":"Não"],["Recebido em",lead.criado_em?new Date(lead.criado_em).toLocaleString("pt-BR"):"—"],["Convertido em",lead.convertido_em?new Date(lead.convertido_em).toLocaleString("pt-BR"):"—"],["Observações",lead.observacoes]
  ]);
}
function showQuoteDetails(quote){
  showRecordDetails("quote-detail-panel","quote-detail-title","quote-detail-content",quote.nome_evento,[
    ["Cliente",quote.clientes?.nome],["Tipo de evento",quote.tipo_evento],["Data prevista",formatDate(quote.data_evento)],["Convidados",number(quote.quantidade_convidados)],["Duração",quote.duracao_horas?String(quote.duracao_horas)+" horas":"—"],["Valor total",money(quote.valor_total)],["Status",quote.status],["Validade",formatDate(quote.validade)],["Enviado em",quote.enviado_em?new Date(quote.enviado_em).toLocaleString("pt-BR"):"—"],["Aprovado em",quote.aprovado_em?new Date(quote.aprovado_em).toLocaleString("pt-BR"):"—"],["Recusado em",quote.recusado_em?new Date(quote.recusado_em).toLocaleString("pt-BR"):"—"],["Lead relacionado",quote.lead_id?"Sim":"Não"],["Observações",quote.observacoes]
  ]);
}
async function loadLeads(){
  const body=el("leads-table");emptyRow(body,6,"Carregando contatos…");setMessage("leads-message","");
  const {data,error}=await client().from("leads").select("id,nome_contato,telefone,email,tipo_evento,data_evento,quantidade_convidados,status,cliente_id,origem,indicado_por,observacoes,criado_em,convertido_em").order("criado_em",{ascending:false}).limit(100);
  if(error){emptyRow(body,6,"Não foi possível carregar os leads.");setMessage("leads-message","Confira as permissões da tabela leads.");console.error("Leads:",error);return;}
  if(!data.length){emptyRow(body,6,"Nenhum lead cadastrado. Use o formulário acima para começar.");populateLeadOptions([]);return;}body.replaceChildren();
  data.forEach(lead=>{const tr=document.createElement("tr");cell(tr,lead.nome_contato);cell(tr,lead.telefone);cell(tr,lead.tipo_evento);cell(tr,formatDate(lead.data_evento));cell(tr,lead.status);const action=cell(tr,"");const button=document.createElement("button");button.type="button";button.className="table-action";button.textContent="Ver histórico";button.addEventListener("click",()=>showLeadDetails(lead));action.append(button);body.append(tr);});populateLeadOptions(data);
}
async function loadClients(){
  const body=el("clients-table");const select=el("quote-client");if(!body)return;
  const {data,error}=await client().from("clientes").select("id,nome,telefone,email,observacoes").order("nome",{ascending:true}).limit(500);
  if(error){emptyRow(body,4,"Não foi possível carregar os clientes.");setMessage("clients-message","Confira as permissões da tabela clientes.");console.error("Clientes:",error);return;}
  if(!data.length)emptyRow(body,4,"Ainda não há clientes cadastrados.");
  else{body.replaceChildren();data.forEach(item=>{const tr=document.createElement("tr");cell(tr,item.nome);cell(tr,item.telefone);cell(tr,item.email);cell(tr,item.observacoes);body.append(tr);});}
  if(select){const previous=select.value;select.replaceChildren();const option=document.createElement("option");option.value="";option.textContent=data.length?"Selecione um cliente":"Cadastre um cliente primeiro";select.append(option);data.forEach(item=>{const opt=document.createElement("option");opt.value=item.id;opt.textContent=item.nome;select.append(opt);});if(data.some(item=>item.id===previous))select.value=previous;}
}
function populateLeadOptions(leads){const select=el("quote-lead");if(!select)return;const previous=select.value;select.replaceChildren();const first=document.createElement("option");first.value="";first.textContent="Nenhum lead vinculado";select.append(first);leads.filter(lead=>lead.status!=="convertido").forEach(lead=>{const option=document.createElement("option");option.value=lead.id;option.textContent=lead.nome_contato+" — "+(lead.tipo_evento||"Evento não informado");select.append(option);});if(leads.some(lead=>lead.id===previous))select.value=previous;}
async function loadQuotes(){
  const body=el("quotes-table");if(!body)return;emptyRow(body,6,"Carregando orçamentos…");setMessage("quotes-message","");
  const {data,error}=await client().from("orcamentos").select("id,lead_id,nome_evento,tipo_evento,data_evento,quantidade_convidados,duracao_horas,validade,valor_total,status,observacoes,enviado_em,aprovado_em,recusado_em,clientes(nome)").order("criado_em",{ascending:false}).limit(100);
  if(error){emptyRow(body,6,"Não foi possível carregar os orçamentos.");setMessage("quotes-message","Confira as permissões da tabela orcamentos.");console.error("Orçamentos:",error);return;}
  if(!data.length){emptyRow(body,6,"Nenhum orçamento cadastrado.");return;}body.replaceChildren();
  data.forEach(quote=>{const tr=document.createElement("tr");cell(tr,quote.nome_evento);cell(tr,quote.clientes?.nome||"—");cell(tr,formatDate(quote.data_evento));cell(tr,money(quote.valor_total));cell(tr,quote.status);const action=cell(tr,"");const details=document.createElement("button");details.type="button";details.className="table-action";details.textContent="Ver histórico";details.addEventListener("click",()=>showQuoteDetails(quote));action.append(details);if(quote.status!=="aprovado"){const approve=document.createElement("button");approve.type="button";approve.className="table-action";approve.textContent="Aprovar e criar evento";approve.addEventListener("click",()=>approveQuote(quote.id,approve));action.append(document.createTextNode(" "),approve);}else{action.append(document.createTextNode(" Evento gerado"));}body.append(tr);});
}
async function approveQuote(id,button){
  if(!window.confirm("Aprovar este orçamento e criar o evento correspondente? Esta ação altera os registros no sistema."))return;
  button.disabled=true;button.textContent="Aprovando…";setMessage("quotes-message","");
  try{
    const {error}=await client().rpc("aprovar_orcamento_e_criar_evento",{p_orcamento_id:id});
    if(error){
      setMessage("quotes-message","Não foi possível confirmar a aprovação. Atualize a lista e confira o histórico antes de tentar novamente.");
      console.error("Aprovação:",error);
      await Promise.all([loadQuotes(),loadEvents()]);
      return;
    }
    setMessage("quotes-message","Orçamento aprovado. O evento foi criado ou já existia.");
    await Promise.all([loadQuotes(),loadEvents()]);
  }catch(error){
    setMessage("quotes-message","A aprovação não retornou uma resposta confiável. Atualize os orçamentos e eventos antes de tentar novamente.");
    console.error("Erro na aprovação:",error);
    await Promise.all([loadQuotes(),loadEvents()]);
  }finally{
    button.disabled=false;button.textContent="Aprovar e criar evento";
  }
}



const financeTabs=["resumo","recebimentos","despesas","resultados"];
let financeEvents=[];
function setFinanceTab(tab){
  document.querySelectorAll("[data-finance-tab]").forEach(button=>button.classList.toggle("active",button.dataset.financeTab===tab));
  financeTabs.forEach(key=>el("finance-"+key+"-panel").classList.toggle("hidden",key!==tab));
  if(tab==="resumo")loadFinanceSummary();
  if(tab==="recebimentos")loadPayments();
  if(tab==="despesas")loadExpenses();
  if(tab==="resultados")loadFinanceResults();
}
const teamTabs=["colaboradores","eventos","historico"];
let teamCollaborators=[];
function setTeamTab(tab){
  document.querySelectorAll(".team-subnav-button").forEach(button=>button.classList.toggle("active",button.dataset.teamTab===tab));
  teamTabs.forEach(key=>el("team-"+key+"-panel").classList.toggle("hidden",key!==tab));
  if(tab==="colaboradores")loadCollaborators();
  if(tab==="eventos"){loadTeamEvents();loadTeamAssignments();}
  if(tab==="historico")loadTeamHistory();
}
async function loadTeam(){await Promise.all([loadCollaborators(),loadTeamEvents(),loadTeamAssignments(),loadTeamHistory()]);}
async function loadCollaborators(){
  const body=el("collaborators-table");if(!body)return;emptyRow(body,3,"Carregando colaboradores…");setMessage("collaborators-message","");
  const {data,error}=await client().from("colaboradores").select("id,nome,funcao,ativo").order("nome",{ascending:true}).limit(500);
  if(error){emptyRow(body,3,"Não foi possível carregar colaboradores.");setMessage("collaborators-message","Confira a tabela colaboradores e suas permissões.");console.error("Colaboradores:",error);return;}
  teamCollaborators=data||[];body.replaceChildren();
  if(!teamCollaborators.length)emptyRow(body,3,"Nenhum colaborador cadastrado.");
  teamCollaborators.forEach(row=>{const tr=document.createElement("tr");cell(tr,row.nome);cell(tr,row.funcao);cell(tr,row.ativo?"Ativo":"Inativo");body.append(tr);});
  fillTeamCollaborators();
}
async function loadTeamEvents(){
  const select=el("team-event-select");if(!select)return;
  const {data,error}=await client().from("eventos").select("id,nome_evento,data_evento").order("data_evento",{ascending:false}).limit(300);
  if(error){console.error("Eventos da equipe:",error);return;}
  const previous=select.value;select.replaceChildren();const first=document.createElement("option");first.value="";first.textContent="Selecione um evento";select.append(first);
  (data||[]).forEach(row=>{const option=document.createElement("option");option.value=row.id;option.textContent=row.nome_evento+" — "+formatDate(row.data_evento);select.append(option);});
  if((data||[]).some(row=>row.id===previous))select.value=previous;
}
function fillTeamCollaborators(){
  const select=el("team-collaborator-select");if(!select)return;const previous=select.value;select.replaceChildren();
  const first=document.createElement("option");first.value="";first.textContent="Selecione um colaborador";select.append(first);
  teamCollaborators.filter(row=>row.ativo).forEach(row=>{const option=document.createElement("option");option.value=row.id;option.textContent=row.nome;select.append(option);});
  if(teamCollaborators.some(row=>row.id===previous&&row.ativo))select.value=previous;
}
async function loadTeamAssignments(){
  const body=el("team-assignments-table");if(!body)return;emptyRow(body,7,"Carregando participações…");setMessage("team-assignments-message","");
  const {data,error}=await client().from("equipe_eventos").select("id,evento_id,colaborador_id,funcao,valor_combinado,status_pagamento,valor_pago,data_pagamento,forma_pagamento,observacoes,eventos(nome_evento),colaboradores(nome)").order("id",{ascending:false}).limit(500);
  if(error){emptyRow(body,7,"Não foi possível carregar as participações.");setMessage("team-assignments-message","Confira a tabela equipe_eventos e os relacionamentos com eventos/colaboradores.");console.error("Equipe por evento:",error);return;}
  if(!data?.length){emptyRow(body,7,"Nenhuma participação cadastrada.");return;}
  body.replaceChildren();data.forEach(row=>{const tr=document.createElement("tr");cell(tr,row.eventos?.nome_evento||"—");cell(tr,row.colaboradores?.nome||"—");cell(tr,row.funcao);cell(tr,money(row.valor_combinado));cell(tr,money(row.valor_pago));cell(tr,money(Math.max(0,Number(row.valor_combinado||0)-Number(row.valor_pago||0))));const action=cell(tr,"");const button=document.createElement("button");button.type="button";button.className="table-action";button.textContent="Registrar pagamento";button.addEventListener("click",()=>registerTeamPayment(row));action.append(button);body.append(tr);});
}
async function registerTeamPayment(row){
  const previousPaid=row.valor_pago;
  const due=Math.max(0,Number(row.valor_combinado||0)-Number(previousPaid||0));
  if(due<=0){alert("Este colaborador já recebeu o valor combinado.");return;}
  const amount=window.prompt("Valor pago agora (saldo: "+money(due)+")");if(amount===null)return;
  const value=Number(amount.replace(",", "."));
  if(!Number.isFinite(value)||value<=0||value>due){alert("Informe um valor válido, maior que zero e até o saldo pendente.");return;}
  const method=window.prompt("Forma de pagamento (Pix, dinheiro, transferência...)");if(method===null)return;
  const total=Number(previousPaid||0)+value,paid=total>=Number(row.valor_combinado||0);
  try{
    let update=client().from("equipe_eventos").update({valor_pago:total,data_pagamento:localDateISO(),forma_pagamento:method.trim()||null,status_pagamento:paid?"pago":"pendente"}).eq("id",row.id);
    update=previousPaid===null||previousPaid===undefined?update.is("valor_pago",null):update.eq("valor_pago",previousPaid);
    const {data,error}=await update.select("id");
    if(error)throw error;
    if(!data?.length){
      setMessage("team-assignments-message","O pagamento não foi registrado porque os dados foram alterados por outra operação. Atualize a equipe e confira o saldo antes de tentar novamente.");
      await Promise.all([loadTeamAssignments(),loadTeamHistory()]);
      return;
    }
    setMessage("team-assignments-message","Pagamento registrado.");
    await Promise.all([loadTeamAssignments(),loadTeamHistory()]);
  }catch(error){
    setMessage("team-assignments-message","Não foi possível confirmar o pagamento. Atualize a equipe e confira o saldo antes de tentar novamente.");
    console.error("Pagamento equipe:",error);
  }
}
async function loadTeamHistory(){
  const body=el("team-history-table");if(!body)return;emptyRow(body,7,"Carregando histórico…");setMessage("team-history-message","");
  const [history,earnings]=await Promise.all([
    client().from("vw_historico_trabalho_equipe").select("colaborador_id,colaborador,funcao,ativo,total_eventos_trabalhados,ultima_participacao").limit(500),
    client().from("vw_ganhos_equipe").select("colaborador_id,colaborador,total_eventos,total_combinado,total_recebido,total_pendente").limit(500)
  ]);
  if(history.error||earnings.error){emptyRow(body,7,"Não foi possível carregar o histórico.");setMessage("team-history-message","Confira as views de equipe e suas permissões.");console.error("Histórico equipe:",history.error||earnings.error);return;}
  const totals=new Map((earnings.data||[]).map(row=>[row.colaborador_id,row]));body.replaceChildren();
  if(!history.data?.length){emptyRow(body,7,"Ainda não há histórico de trabalho.");return;}
  history.data.forEach(row=>{const total=totals.get(row.colaborador_id)||{};const tr=document.createElement("tr");cell(tr,row.colaborador);cell(tr,row.funcao);cell(tr,number(row.total_eventos_trabalhados));cell(tr,formatDate(row.ultima_participacao));cell(tr,money(total.total_combinado));cell(tr,money(total.total_recebido));cell(tr,money(total.total_pendente));body.append(tr);});
}
el("collaborator-form").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,v=formData(form),button=form.querySelector("button[type=submit]");setBusy(button,true,"Cadastrar colaborador");setMessage("collaborator-form-message","");
  try{
    if(!v.nome.trim()){setMessage("collaborator-form-message","Informe o nome do colaborador.");return;}
    const {error}=await client().from("colaboradores").insert({nome:v.nome.trim(),funcao:v.funcao.trim()||null,ativo:v.ativo==="true"});
    if(error){setMessage("collaborator-form-message","Não foi possível cadastrar. Confira os campos disponíveis na tabela colaboradores.");console.error("Cadastro colaborador:",error);return;}
    form.reset();setMessage("collaborator-form-message","Colaborador cadastrado.");await loadCollaborators();
  }catch(error){
    setMessage("collaborator-form-message","Ocorreu uma falha ao cadastrar. Atualize a lista de colaboradores antes de tentar novamente.");console.error("Erro cadastro colaborador:",error);
  }finally{
    setBusy(button,false,"Cadastrar colaborador");
  }
});
el("team-assignment-form").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,v=formData(form),button=form.querySelector("button[type=submit]");setBusy(button,true,"Adicionar à equipe");setMessage("team-assignment-message","");
  try{
    const agreed=Number(v.valor_combinado);
    if(!v.evento_id||!v.colaborador_id||!v.funcao.trim()||!Number.isFinite(agreed)||agreed<0){setMessage("team-assignment-message","Selecione evento e colaborador, informe a função e um valor combinado válido.");return;}
    const {error}=await client().from("equipe_eventos").insert({evento_id:v.evento_id,colaborador_id:v.colaborador_id,funcao:v.funcao.trim(),valor_combinado:agreed,observacoes:v.observacoes.trim()||null});
    if(error){setMessage("team-assignment-message","Não foi possível adicionar o colaborador ao evento.");console.error("Vínculo equipe/evento:",error);return;}
    form.reset();setMessage("team-assignment-message","Colaborador vinculado ao evento.");await Promise.all([loadTeamAssignments(),loadTeamHistory()]);
  }catch(error){
    setMessage("team-assignment-message","Ocorreu uma falha ao adicionar. Atualize a equipe do evento antes de tentar novamente.");console.error("Erro vínculo equipe/evento:",error);
  }finally{
    setBusy(button,false,"Adicionar à equipe");
  }
});
document.querySelectorAll(".team-subnav-button").forEach(button=>button.addEventListener("click",()=>setTeamTab(button.dataset.teamTab)));
el("team-refresh").addEventListener("click",loadTeam);

const reportTabs=["resumo","mensal","anual","comercial"];
function setReportTab(tab){
  document.querySelectorAll(".report-subnav-button").forEach(button=>button.classList.toggle("active",button.dataset.reportTab===tab));
  reportTabs.forEach(key=>el("reports-"+key+"-panel").classList.toggle("hidden",key!==tab));
  if(tab==="mensal")loadMonthlyReports();if(tab==="anual")loadAnnualReports();if(tab==="comercial")loadCommercialReports();
}
async function loadReports(){await Promise.all([loadReportSummary(),loadMonthlyReports(),loadAnnualReports(),loadCommercialReports()]);}
async function loadReportSummary(){
  const {data,error}=await client().from("vw_dashboard_resumo_geral").select("eventos_concluidos,pessoas_atendidas,valor_recebido,lucro_operacional").limit(1).maybeSingle();
  if(error){setMessage("reports-message","Não foi possível carregar o resumo geral.");console.error("Resumo relatórios:",error);return;}
  const row=data||{};el("report-events").textContent=number(row.eventos_concluidos);el("report-people").textContent=number(row.pessoas_atendidas);el("report-received").textContent=money(row.valor_recebido);el("report-profit").textContent=money(row.lucro_operacional);
}
async function loadMonthlyReports(){
  const body=el("reports-monthly-table");if(!body)return;emptyRow(body,10,"Carregando dados mensais…");
  const {data,error}=await client().from("vw_dashboard_mensal").select("periodo,quantidade_eventos,eventos_concluidos,pessoas_atendidas,valor_contratado,valor_recebido,valor_pendente,custo_total,lucro_operacional,margem_percentual").order("periodo",{ascending:false}).limit(120);
  if(error){emptyRow(body,10,"Não foi possível carregar dados mensais.");console.error("Relatório mensal:",error);return;}
  if(!data?.length){emptyRow(body,10,"Sem dados mensais.");return;}body.replaceChildren();data.forEach(row=>{const tr=document.createElement("tr");cell(tr,formatDate(row.periodo));cell(tr,number(row.quantidade_eventos));cell(tr,number(row.eventos_concluidos));cell(tr,number(row.pessoas_atendidas));cell(tr,money(row.valor_contratado));cell(tr,money(row.valor_recebido));cell(tr,money(row.valor_pendente));cell(tr,money(row.custo_total));cell(tr,money(row.lucro_operacional));cell(tr,percent(row.margem_percentual));body.append(tr);});
}
async function loadAnnualReports(){
  const body=el("reports-annual-table");if(!body)return;emptyRow(body,10,"Carregando dados anuais…");
  const {data,error}=await client().from("vw_dashboard_anual").select("ano,quantidade_eventos,eventos_concluidos,pessoas_atendidas,valor_contratado,valor_recebido,valor_pendente,custo_total,lucro_operacional,margem_percentual").order("ano",{ascending:false}).limit(30);
  if(error){emptyRow(body,10,"Não foi possível carregar dados anuais.");console.error("Relatório anual:",error);return;}
  if(!data?.length){emptyRow(body,10,"Sem dados anuais.");return;}body.replaceChildren();data.forEach(row=>{const tr=document.createElement("tr");cell(tr,row.ano);cell(tr,number(row.quantidade_eventos));cell(tr,number(row.eventos_concluidos));cell(tr,number(row.pessoas_atendidas));cell(tr,money(row.valor_contratado));cell(tr,money(row.valor_recebido));cell(tr,money(row.valor_pendente));cell(tr,money(row.custo_total));cell(tr,money(row.lucro_operacional));cell(tr,percent(row.margem_percentual));body.append(tr);});
}
async function loadCommercialReports(){
  const [monthly,annual]=await Promise.all([
    client().from("vw_dashboard_comercial_mensal").select("periodo,total_leads,leads_convertidos,total_orcamentos,valor_total_orcamentos,taxa_conversao_percentual").order("periodo",{ascending:false}).limit(120),
    client().from("vw_dashboard_comercial_anual").select("ano,total_leads,leads_convertidos,total_orcamentos,valor_total_orcamentos,taxa_conversao_percentual").order("ano",{ascending:false}).limit(30)
  ]);
  const monthlyBody=el("reports-commercial-monthly-table"),annualBody=el("reports-commercial-annual-table");
  if(monthly.error||annual.error){emptyRow(monthlyBody,6,"Não foi possível carregar o relatório comercial mensal.");emptyRow(annualBody,6,"Não foi possível carregar o relatório comercial anual.");setMessage("reports-message","Confira as views comerciais e suas permissões.");console.error("Relatórios comerciais:",monthly.error||annual.error);return;}
  const render=(body,rows,period)=>{if(!rows?.length){emptyRow(body,6,"Sem dados comerciais.");return;}body.replaceChildren();rows.forEach(row=>{const tr=document.createElement("tr");cell(tr,period==="ano"?row.ano:formatDate(row.periodo));cell(tr,number(row.total_leads));cell(tr,number(row.leads_convertidos));cell(tr,number(row.total_orcamentos));cell(tr,money(row.valor_total_orcamentos));cell(tr,percent(row.taxa_conversao_percentual));body.append(tr);});};
  render(monthlyBody,monthly.data,"mes");render(annualBody,annual.data,"ano");
}
document.querySelectorAll(".report-subnav-button").forEach(button=>button.addEventListener("click",()=>setReportTab(button.dataset.reportTab)));
el("reports-refresh").addEventListener("click",loadReports);

function fillFinanceEventSelects(rows){
  financeEvents=rows||[];
  const label=row=>row.nome_evento+" — "+formatDate(row.data_evento);
  ["payment-event","expense-event"].forEach(id=>{
    const select=el(id),previous=select.value,empty=select.options[0];
    select.replaceChildren(empty);
    financeEvents.forEach(row=>{const option=document.createElement("option");option.value=row.id;option.textContent=label(row);select.append(option);});
    if(financeEvents.some(row=>row.id===previous))select.value=previous;
  });
}
async function loadFinanceEvents(){
  const {data,error}=await client().from("eventos").select("id,nome_evento,data_evento").order("data_evento",{ascending:false}).limit(300);
  if(error){console.error("Eventos para o financeiro:",error);return;}
  fillFinanceEventSelects(data||[]);
}
async function loadFinance(){
  if(!client())return;
  await loadFinanceEvents();
  await Promise.all([loadFinanceSummary(),loadPayments(),loadExpenses(),loadFinanceResults()]);
}
async function loadFinanceSummary(){
  const message=el("finance-summary-message");if(!message)return;message.textContent="Carregando resumo…";
  const [payments,expenses]=await Promise.all([
    client().from("pagamentos").select("valor,status,data_vencimento").limit(1000),
    client().from("despesas").select("valor").limit(1000)
  ]);
  if(payments.error||expenses.error){message.textContent="Não foi possível carregar o resumo financeiro. Confira as permissões das tabelas.";console.error("Resumo financeiro:",payments.error||expenses.error);return;}
  const today=localDateISO(),rows=payments.data||[],expenseRows=expenses.data||[];
  const received=rows.filter(row=>row.status==="pago").reduce((sum,row)=>sum+Number(row.valor||0),0);
  const pending=rows.filter(row=>row.status==="pendente").reduce((sum,row)=>sum+Number(row.valor||0),0);
  const overdue=rows.filter(row=>row.status==="pendente"&&row.data_vencimento&&row.data_vencimento<today).reduce((sum,row)=>sum+Number(row.valor||0),0);
  const expenseTotal=expenseRows.reduce((sum,row)=>sum+Number(row.valor||0),0);
  el("finance-received").textContent=money(received);el("finance-pending").textContent=money(pending);el("finance-overdue").textContent=money(overdue);el("finance-expenses").textContent=money(expenseTotal);el("finance-cash-result").textContent=money(received-expenseTotal);message.textContent="";
}
async function loadPayments(){
  const body=el("payments-table");if(!body)return;emptyRow(body,7,"Carregando recebimentos…");setMessage("payments-message","");
  const {data,error}=await client().from("pagamentos").select("id,evento_id,descricao,valor,forma_pagamento,status,data_vencimento,data_pagamento,modalidade,parcela_numero,total_parcelas,referencia,observacoes,criado_em").order("data_vencimento",{ascending:true}).limit(500);
  if(error){emptyRow(body,7,"Não foi possível carregar os recebimentos.");setMessage("payments-message","Confira as permissões da tabela pagamentos.");console.error("Recebimentos:",error);return;}
  if(!data?.length){emptyRow(body,7,"Nenhum recebimento registrado.");return;}
  const eventNames=new Map(financeEvents.map(row=>[row.id,row.nome_evento]));body.replaceChildren();
  data.forEach(payment=>{
    const tr=document.createElement("tr");cell(tr,payment.descricao);cell(tr,eventNames.get(payment.evento_id)||"—");cell(tr,formatDate(payment.data_vencimento));cell(tr,money(payment.valor));
    cell(tr,payment.modalidade==="parcela"?String(payment.parcela_numero)+"/"+String(payment.total_parcelas):"Avulso");
    const statusCell=cell(tr,payment.status);statusCell.firstChild?.classList?.add("status-pill");
    const action=cell(tr,"");
    if(payment.status==="pendente"){
      const button=document.createElement("button");button.type="button";button.className="table-action";button.textContent="Marcar como pago";
      button.addEventListener("click",()=>markPaymentAsPaid(payment.id));action.append(button);
    }else action.textContent="—";
    body.append(tr);
  });
}
async function markPaymentAsPaid(paymentId){
  if(!window.confirm("Confirmar que este recebimento foi pago?"))return;
  setMessage("payments-message","");
  try{
    const {data,error}=await client().from("pagamentos").update({status:"pago",data_pagamento:localDateISO()}).eq("id",paymentId).eq("status","pendente").select("id");
    if(error){setMessage("payments-message","Não foi possível atualizar o recebimento.");console.error("Atualizar pagamento:",error);return;}
    if(!data?.length){setMessage("payments-message","Este recebimento já foi atualizado ou não está mais pendente. A lista será atualizada.");await loadPayments();return;}
    setMessage("payments-message","Recebimento atualizado como pago.");await Promise.all([loadPayments(),loadFinanceSummary()]);
  }catch(error){
    setMessage("payments-message","Não foi possível confirmar o resultado da atualização. Atualize a lista antes de tentar novamente.");console.error("Erro ao atualizar recebimento:",error);
  }
}
async function loadExpenses(){
  const body=el("expenses-table");if(!body)return;emptyRow(body,6,"Carregando despesas…");setMessage("expenses-message","");
  const {data,error}=await client().from("despesas").select("id,evento_id,categoria,descricao,valor,data_despesa,forma_pagamento,observacoes,criado_em").order("data_despesa",{ascending:false}).limit(500);
  if(error){emptyRow(body,6,"Não foi possível carregar as despesas.");setMessage("expenses-message","Confira as permissões da tabela despesas.");console.error("Despesas:",error);return;}
  if(!data?.length){emptyRow(body,6,"Nenhuma despesa registrada.");return;}
  const eventNames=new Map(financeEvents.map(row=>[row.id,row.nome_evento]));body.replaceChildren();
  data.forEach(expense=>{const tr=document.createElement("tr");cell(tr,formatDate(expense.data_despesa));cell(tr,expense.categoria);cell(tr,expense.descricao);cell(tr,eventNames.get(expense.evento_id)||"Despesa geral");cell(tr,expense.forma_pagamento);cell(tr,money(expense.valor));body.append(tr);});
}
async function loadFinanceResults(){
  const body=el("finance-results-table");if(!body)return;emptyRow(body,8,"Carregando resultados…");setMessage("finance-results-message","");
  const {data,error}=await client().from("vw_dashboard_eventos").select("evento_id,nome_evento,data_evento,valor_contratado,valor_recebido,saldo_a_receber,custo_total,lucro_operacional,margem_percentual").order("data_evento",{ascending:false}).limit(300);
  if(error){emptyRow(body,8,"Não foi possível carregar os resultados.");setMessage("finance-results-message","Confira a view vw_dashboard_eventos e suas permissões.");console.error("Resultados por evento:",error);return;}
  if(!data?.length){emptyRow(body,8,"Nenhum evento com resultado disponível.");return;}
  body.replaceChildren();data.forEach(row=>{const tr=document.createElement("tr");cell(tr,row.nome_evento);cell(tr,formatDate(row.data_evento));cell(tr,money(row.valor_contratado));cell(tr,money(row.valor_recebido));cell(tr,money(row.saldo_a_receber));cell(tr,money(row.custo_total));cell(tr,money(row.lucro_operacional));cell(tr,percent(row.margem_percentual));body.append(tr);});
}
el("payment-modality").addEventListener("change",event=>{
  const installment=event.target.value==="parcela";
  el("payment-installment-number-field").classList.toggle("hidden",!installment);
  el("payment-installment-total-field").classList.toggle("hidden",!installment);
  el("payment-form").elements.parcela_numero.required=installment;
  el("payment-form").elements.total_parcelas.required=installment;
});
el("payment-form").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,v=formData(form),button=form.querySelector("button[type=submit]");setBusy(button,true,"Registrar recebimento");setMessage("payment-form-message","");
  try{
    const modality=v.modalidade,installment=modality==="parcela",amount=Number(v.valor),part=installment?Number(v.parcela_numero):null,total=installment?Number(v.total_parcelas):null;
    if(!v.descricao.trim()||!Number.isFinite(amount)||amount<=0){setMessage("payment-form-message","Informe uma descrição e um valor positivo válido.");return;}
    if(!["avulso","parcela"].includes(modality)){setMessage("payment-form-message","Selecione uma modalidade de recebimento válida.");return;}
    if(installment&&(!Number.isInteger(part)||!Number.isInteger(total)||part<1||total<1||part>total)){setMessage("payment-form-message","Confira o número e o total de parcelas.");return;}
    const payload={evento_id:v.evento_id||null,descricao:v.descricao.trim(),valor:amount,forma_pagamento:v.forma_pagamento.trim()||null,status:"pendente",data_vencimento:v.data_vencimento||null,modalidade,parcela_numero:part,total_parcelas:total,referencia:v.referencia.trim()||null,observacoes:v.observacoes.trim()||null};
    const {error}=await client().from("pagamentos").insert(payload);
    if(error){setMessage("payment-form-message","Não foi possível registrar o recebimento. Revise os dados e permissões.");console.error("Novo recebimento:",error);return;}
    form.reset();el("payment-modality").value="avulso";el("payment-installment-number-field").classList.add("hidden");el("payment-installment-total-field").classList.add("hidden");form.elements.parcela_numero.required=false;form.elements.total_parcelas.required=false;
    setMessage("payment-form-message","Recebimento previsto registrado.");await Promise.all([loadPayments(),loadFinanceSummary()]);
  }catch(error){
    setMessage("payment-form-message","Ocorreu uma falha ao registrar. Atualize os recebimentos antes de tentar novamente.");console.error("Erro novo recebimento:",error);
  }finally{setBusy(button,false,"Registrar recebimento");}
});
el("expense-form").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,v=formData(form),button=form.querySelector("button[type=submit]");setBusy(button,true,"Salvar despesa");setMessage("expense-form-message","");
  try{
    const amount=Number(v.valor);
    if(!v.categoria.trim()||!v.descricao.trim()||!v.data_despesa||!Number.isFinite(amount)||amount<=0){setMessage("expense-form-message","Informe categoria, descrição, data e um valor maior que zero.");return;}
    const payload={evento_id:v.evento_id||null,categoria:v.categoria.trim(),descricao:v.descricao.trim(),valor:amount,data_despesa:v.data_despesa,forma_pagamento:v.forma_pagamento.trim()||null,observacoes:v.observacoes.trim()||null};
    const {error}=await client().from("despesas").insert(payload);
    if(error){setMessage("expense-form-message","Não foi possível salvar a despesa. Revise os dados e permissões.");console.error("Nova despesa:",error);return;}
    form.reset();setMessage("expense-form-message","Despesa registrada.");await Promise.all([loadExpenses(),loadFinanceSummary()]);
  }catch(error){
    setMessage("expense-form-message","Ocorreu uma falha ao salvar. Atualize a lista de despesas antes de tentar novamente.");console.error("Erro ao salvar despesa:",error);
  }finally{
    setBusy(button,false,"Salvar despesa");
  }
});
document.querySelectorAll("[data-finance-tab]").forEach(button=>button.addEventListener("click",()=>setFinanceTab(button.dataset.financeTab)));
el("finance-refresh").addEventListener("click",loadFinance);

const stockTabs=["produtos","fornecedores","compras","saidas","movimentacoes"];
let stockProducts=[],stockSuppliers=[];
function setStockTab(tab){
  document.querySelectorAll("[data-stock-tab]").forEach(button=>button.classList.toggle("active",button.dataset.stockTab===tab));
  stockTabs.forEach(key=>el("stock-"+key+"-panel").classList.toggle("hidden",key!==tab));
  if(tab==="produtos")loadProducts();
  if(tab==="fornecedores")loadSuppliers();
  if(tab==="compras"){loadSuppliers();loadProducts();loadPurchases();}
  if(tab==="saidas"){loadProducts();loadStockHistory();}
  if(tab==="movimentacoes"){loadProducts();loadStockHistory();}
}
async function loadStock(){await Promise.all([loadProducts(),loadSuppliers(),loadPurchases(),loadStockHistory()]);}
function fillSelect(selectId,rows,placeholder,labelFn){
  const select=el(selectId),previous=select.value;select.replaceChildren();
  const first=document.createElement("option");first.value="";first.textContent=placeholder;select.append(first);
  rows.forEach(row=>{const option=document.createElement("option");option.value=row.id;option.textContent=labelFn(row);select.append(option);});
  if(rows.some(row=>row.id===previous))select.value=previous;
}
async function stopPurchaseQrScanner(){
  if(window.purchaseQrScanner){
    try{await window.purchaseQrScanner.stop();}catch(_){}
    try{await window.purchaseQrScanner.clear();}catch(_){}
    window.purchaseQrScanner=null;
  }
  el("purchase-qr-reader")?.classList.add("hidden");
}
function normalizeDocument(value){return String(value||"").replace(/\D/g,"");}
function applyInvoiceQrValue(value){
  const raw=String(value||"").trim();
  let accessKey="";
  try{
    const url=new URL(raw);
    for(const key of ["chNFe","chave","p"]){
      const candidate=(url.searchParams.get(key)||"").replace(/\D/g,"");
      if(candidate.length===44){accessKey=candidate;break;}
    }
  }catch(_){}
  if(!accessKey){
    const match=raw.match(/\d{44}/);
    if(match)accessKey=match[0];
  }
  if(accessKey){
    const cnpj=accessKey.slice(6,20),invoiceNumber=String(Number(accessKey.slice(25,34)));
    const supplier=stockSuppliers.find(item=>normalizeDocument(item.document)===cnpj);
    if(supplier)el("purchase-supplier").value=supplier.id;
    if(invoiceNumber&&invoiceNumber!=="0")el("purchase-form").elements.numero_nota.value=invoiceNumber;
    setMessage("purchase-reader-message",`QR Code lido. Chave de acesso identificada${supplier?"; fornecedor localizado":"; confira o fornecedor"}.`);
  }else{
    setMessage("purchase-reader-message","QR Code lido. Confira o conteúdo e complete os dados da compra manualmente.");
  }
  const result=el("purchase-ocr-result");
  result.classList.remove("hidden");
  result.textContent="Conteúdo do QR Code: "+raw;
}
async function startPurchaseQrScanner(){
  if(!window.Html5Qrcode){setMessage("purchase-reader-message","O leitor de QR Code não carregou. Atualize a página e tente novamente.");return;}
  await stopPurchaseQrScanner();
  const reader=el("purchase-qr-reader");
  reader.classList.remove("hidden");
  try{
    const scanner=new Html5Qrcode("purchase-qr-reader");
    window.purchaseQrScanner=scanner;
    await scanner.start({facingMode:"environment"},{fps:10,qrbox:{width:230,height:230}},async decoded=>{
      await stopPurchaseQrScanner();
      applyInvoiceQrValue(decoded);
    },()=>{});
    setMessage("purchase-reader-message","Aponte a câmera para o QR Code da nota.");
  }catch(error){
    await stopPurchaseQrScanner();
    setMessage("purchase-reader-message","Não foi possível abrir a câmera. Verifique a permissão do navegador e tente anexar uma foto do QR Code.");
    console.error("Leitor QR Code:",error);
  }
}
function extractInvoiceFields(text){
  const clean=String(text||"").replace(/\s+/g," ");
  const cnpjMatch=clean.match(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/);
  const dateMatch=clean.match(/\b(\d{2})[\/.-](\d{2})[\/.-](20\d{2})\b/);
  const numberMatch=clean.match(/(?:NF-?E|NFC-?E|NOTA\s+FISCAL|N[º°.]?\s*)\D{0,18}(\d{1,9})/i);
  const totalMatch=clean.match(/(?:VALOR\s+TOTAL|TOTAL\s+A\s+PAGAR|VALOR\s+A\s+PAGAR|TOTAL\s+NOTA)\D{0,24}(\d{1,3}(?:\.\d{3})*,\d{2})/i);
  return {cnpj:cnpjMatch?.[0]||"",date:dateMatch?dateMatch[3]+"-"+dateMatch[2]+"-"+dateMatch[1]:"",number:numberMatch?.[1]||"",total:totalMatch?.[1]||""};
}
async function readPurchaseInvoice(file){
  if(!file)return;
  const status=el("purchase-reader-message"),result=el("purchase-ocr-result");
  if(!file.type.startsWith("image/")){setMessage("purchase-reader-message","Selecione uma imagem da nota (JPG, PNG ou foto).");return;}
  if(!window.Tesseract){setMessage("purchase-reader-message","O leitor de notas não carregou. Atualize a página e tente novamente.");return;}
  if(file.size>12*1024*1024){setMessage("purchase-reader-message","A imagem deve ter até 12 MB.");return;}
  setMessage("purchase-reader-message","Lendo a imagem da nota… isso pode levar alguns segundos.");
  result.classList.remove("hidden");result.textContent="Processando imagem…";
  try{
    const {data}=await Tesseract.recognize(file,"por");
    const found=extractInvoiceFields(data.text||"");
    if(found.date)el("purchase-form").elements.data_compra.value=found.date;
    if(found.number)el("purchase-form").elements.numero_nota.value=found.number;
    if(found.cnpj){
      const doc=normalizeDocument(found.cnpj);
      const supplier=stockSuppliers.find(item=>normalizeDocument(item.document)===doc);
      if(supplier)el("purchase-supplier").value=supplier.id;
    }
    const summary=[
      found.cnpj?"CNPJ: "+found.cnpj:"",
      found.date?"Data: "+found.date:"",
      found.number?"Número da nota: "+found.number:"",
      found.total?"Total identificado: R$ "+found.total:""
    ].filter(Boolean);
    result.textContent=summary.length?summary.join(" • ")+"\n\nConfira os campos preenchidos.": "Não foi possível identificar os campos automaticamente. Preencha os dados manualmente.";
    setMessage("purchase-reader-message","Leitura concluída. Confira e corrija os dados antes de salvar.");
  }catch(error){
    result.textContent="Não foi possível interpretar esta imagem. Tente uma foto mais nítida e bem iluminada.";
    setMessage("purchase-reader-message","Falha na leitura da nota.");
    console.error("Leitura OCR da nota:",error);
  }
}
function renderProductsTable(){
  const body=el("products-table");if(!body)return;
  const filter=el("products-category-filter")?.value||"";
  const visible=stockProducts.filter(product=>!filter||product.categoria===filter);
  if(!visible.length){emptyRow(body,8,stockProducts.length?"Nenhum produto nesta categoria.":"Nenhum produto cadastrado.");return;}
  body.replaceChildren();
  visible.forEach(product=>{
    const tr=document.createElement("tr");cell(tr,product.nome);cell(tr,product.categoria);cell(tr,product.marca);cell(tr,product.unidade_medida);cell(tr,number(product.quantidade_atual));cell(tr,number(product.estoque_minimo));cell(tr,money(product.custo_unitario));
    const status=product.ativo===false?"Inativo":Number(product.quantidade_atual)<=Number(product.estoque_minimo)?"Estoque baixo":"Ativo";cell(tr,status);body.append(tr);
  });
}
async function loadProducts(){
  const body=el("products-table");if(!body)return;
  const {data,error}=await client().from("produtos").select("id,nome,categoria,marca,unidade_medida,quantidade_atual,estoque_minimo,custo_unitario,ativo").order("nome",{ascending:true}).limit(500);
  if(error){emptyRow(body,8,"Não foi possível carregar os produtos.");setMessage("products-message","Confira as permissões da tabela produtos.");console.error("Produtos:",error);return;}
  stockProducts=data||[];
  const categoryFilter=el("products-category-filter");
  if(categoryFilter){
    const previous=categoryFilter.value;
    const categories=[...new Set(stockProducts.map(product=>product.categoria).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"pt-BR"));
    categoryFilter.replaceChildren();
    const all=document.createElement("option");all.value="";all.textContent="Todas as categorias";categoryFilter.append(all);
    categories.forEach(category=>{const option=document.createElement("option");option.value=category;option.textContent=category;categoryFilter.append(option);});
    if(categories.includes(previous))categoryFilter.value=previous;
  }
  renderProductsTable();
  fillSelect("purchase-product",stockProducts.filter(p=>p.ativo!==false),"Selecione um produto",p=>p.nome+" ("+p.unidade_medida+")");
  fillSelect("adjustment-product",stockProducts.filter(p=>p.ativo!==false),"Selecione um produto",p=>p.nome+" ("+p.unidade_medida+")");
  fillSelect("stock-exit-product",stockProducts.filter(p=>p.ativo!==false),"Selecione um produto",p=>p.nome+" ("+p.unidade_medida+")");
}
async function loadSuppliers(){
  const body=el("suppliers-table");if(!body)return;
  const {data,error}=await client().from("fornecedores").select("id,nome,documento,telefone,email").order("nome",{ascending:true}).limit(500);
  if(error){emptyRow(body,4,"Não foi possível carregar os fornecedores.");setMessage("suppliers-message","Confira as permissões da tabela fornecedores.");console.error("Fornecedores:",error);return;}
  stockSuppliers=data||[];if(!data.length)emptyRow(body,4,"Nenhum fornecedor cadastrado.");
  else{body.replaceChildren();data.forEach(supplier=>{const tr=document.createElement("tr");cell(tr,supplier.nome);cell(tr,supplier.documento);cell(tr,supplier.telefone);cell(tr,supplier.email);body.append(tr);});}
  fillSelect("purchase-supplier",stockSuppliers,"Selecione um fornecedor",s=>s.nome);
}
async function loadPurchases(){
  const body=el("purchases-table");if(!body)return;
  const {data,error}=await client().from("compras").select("id,fornecedor,fornecedor_id,numero_nota,data_compra,valor_total,status,estoque_processado").order("data_compra",{ascending:false}).limit(100);
  if(error){emptyRow(body,6,"Não foi possível carregar as compras.");setMessage("purchases-message","Confira as permissões da tabela compras.");console.error("Compras:",error);return;}
  if(!data.length){emptyRow(body,6,"Nenhuma compra registrada.");return;}body.replaceChildren();
  data.forEach(purchase=>{const tr=document.createElement("tr");cell(tr,formatDate(purchase.data_compra));cell(tr,purchase.fornecedor);cell(tr,purchase.numero_nota);cell(tr,money(purchase.valor_total));cell(tr,purchase.status);const action=cell(tr,"");if(!purchase.estoque_processado&&purchase.status!=="cancelada"){const button=document.createElement("button");button.type="button";button.className="table-action";button.textContent="Confirmar compra";button.addEventListener("click",()=>confirmPurchase(purchase.id,button));action.append(button);}else action.textContent="—";body.append(tr);});
}
async function confirmPurchase(id,button){
  if(!window.confirm("Confirmar esta compra e lançar os itens no estoque? Esta ação atualiza saldos, custos médios, lotes e histórico e não deve ser repetida."))return;
  button.disabled=true;button.textContent="Confirmando…";
  try{
    const {error}=await client().rpc("confirmar_compra",{p_compra_id:id});
    if(error){setMessage("purchases-message","Não foi possível confirmar a compra. Revise os itens e as permissões.");console.error("Confirmar compra:",error);return;}
    setMessage("purchases-message","Compra confirmada e processada.");await Promise.all([loadProducts(),loadPurchases(),loadStockHistory()]);
  }catch(error){
    setMessage("purchases-message","A confirmação não retornou uma resposta confiável. Atualize a lista antes de tentar novamente.");console.error("Erro ao confirmar compra:",error);
  }finally{
    button.disabled=false;button.textContent="Confirmar compra";
  }
}
function renderGenericHistory(rows){
  const head=el("stock-history-head"),body=el("stock-history-table");head.replaceChildren();
  if(!rows||!rows.length){emptyRow(body,1,"Nenhuma movimentação encontrada.");return;}
  const keys=Object.keys(rows[0]).slice(0,8),header=document.createElement("tr");
  const labels={nome_produto:"Produto",produto:"Produto",tipo:"Tipo",quantidade:"Quantidade",custo_unitario:"Custo unitário",custo_total:"Custo total",motivo:"Motivo",data_movimentacao:"Data",observacoes:"Observações"};
  keys.forEach(key=>{const th=document.createElement("th");th.textContent=labels[key]||key.replaceAll("_"," ");header.append(th);});head.append(header);body.replaceChildren();
  rows.forEach(row=>{const tr=document.createElement("tr");keys.forEach(key=>{let value=row[key];if(/data|_em$/.test(key)&&value)value=formatDate(value);else if(/custo|valor/.test(key)&&value!==null)value=money(value);else if(typeof value==="object"&&value!==null)value=JSON.stringify(value);cell(tr,value);});body.append(tr);});
}
async function loadStockHistory(){
  const body=el("stock-history-table");if(!body)return;emptyRow(body,1,"Carregando histórico…");
  const {data,error}=await client().from("vw_historico_estoque").select("*").limit(100);
  if(error){emptyRow(body,1,"Não foi possível carregar o histórico.");setMessage("stock-history-message","Confira a view vw_historico_estoque e suas permissões.");console.error("Histórico de estoque:",error);return;}
  renderGenericHistory(data||[]);setMessage("stock-history-message","");
}
el("product-form").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,v=formData(form),button=form.querySelector("button[type=submit]");setBusy(button,true,"Cadastrar produto");setMessage("product-form-message","");
  try{
    const minimum=v.estoque_minimo===""?0:Number(v.estoque_minimo);
    if(!v.nome.trim()||!v.unidade_medida.trim()||!Number.isFinite(minimum)||minimum<0){setMessage("product-form-message","Informe nome, unidade de medida e estoque mínimo válido (zero ou maior).");return;}
    const payload={nome:v.nome.trim(),categoria:v.categoria.trim()||null,marca:v.marca.trim()||null,unidade_medida:v.unidade_medida.trim(),estoque_minimo:minimum,observacoes:v.observacoes.trim()||null};
    const {error}=await client().from("produtos").insert(payload);
    if(error){setMessage("product-form-message","Não foi possível cadastrar o produto. Revise os dados.");console.error("Cadastrar produto:",error);return;}
    form.reset();form.elements.estoque_minimo.value="0";setMessage("product-form-message","Produto cadastrado.");await loadProducts();
  }catch(error){
    setMessage("product-form-message","Ocorreu uma falha ao cadastrar. Atualize a lista de produtos antes de tentar novamente.");console.error("Erro ao cadastrar produto:",error);
  }finally{
    setBusy(button,false,"Cadastrar produto");
  }
});
el("supplier-form").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,v=formData(form),button=form.querySelector("button[type=submit]");setBusy(button,true,"Cadastrar fornecedor");setMessage("supplier-form-message","");
  try{
    if(!v.nome.trim()){setMessage("supplier-form-message","Informe o nome ou a razão social do fornecedor.");return;}
    const email=v.email.trim();
    if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){setMessage("supplier-form-message","Confira o formato do e-mail informado.");return;}
    const payload={nome:v.nome.trim(),documento:v.documento.trim()||null,telefone:v.telefone.trim()||null,email:email||null,observacoes:v.observacoes.trim()||null};
    const {error}=await client().from("fornecedores").insert(payload);
    if(error){setMessage("supplier-form-message","Não foi possível cadastrar o fornecedor. Revise os dados.");console.error("Cadastrar fornecedor:",error);return;}
    form.reset();setMessage("supplier-form-message","Fornecedor cadastrado.");await loadSuppliers();
  }catch(error){
    setMessage("supplier-form-message","Ocorreu uma falha ao cadastrar. Atualize a lista de fornecedores antes de tentar novamente.");console.error("Erro ao cadastrar fornecedor:",error);
  }finally{
    setBusy(button,false,"Cadastrar fornecedor");
  }
});
window.addEventListener("beforeunload",()=>{if(window.purchaseQrScanner)window.purchaseQrScanner.stop().catch(()=>{});});
el("purchase-invoice-toggle").addEventListener("click",()=>{
  const options=el("purchase-invoice-options"),button=el("purchase-invoice-toggle");
  const opening=options.classList.contains("hidden");
  options.classList.toggle("hidden",!opening);
  button.setAttribute("aria-expanded",String(opening));
  if(!opening)stopPurchaseQrScanner();
});
el("purchase-qr-start").addEventListener("click",startPurchaseQrScanner);
el("purchase-invoice-camera").addEventListener("change",event=>readPurchaseInvoice(event.target.files?.[0]));
el("purchase-invoice-image").addEventListener("change",event=>readPurchaseInvoice(event.target.files?.[0]));
el("purchase-form").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,v=formData(form),button=form.querySelector("button[type=submit]");setBusy(button,true,"Salvar compra em conferência");setMessage("purchase-form-message","");
  try{
    const supplier=stockSuppliers.find(item=>item.id===v.fornecedor_id),product=stockProducts.find(item=>item.id===v.produto_id);
    const qty=Number(v.quantidade),unit=Number(v.valor_unitario),total=qty*unit;
    if(!supplier||!product){setMessage("purchase-form-message","Selecione um fornecedor e um produto válidos.");return;}
    if(!v.data_compra||!Number.isFinite(qty)||qty<=0||!Number.isFinite(unit)||unit<0||!Number.isFinite(total)||total<0){setMessage("purchase-form-message","Informe data, quantidade maior que zero e valor unitário válido.");return;}
    const purchasePayload={fornecedor:supplier.nome,fornecedor_id:supplier.id,numero_nota:v.numero_nota.trim()||null,data_compra:v.data_compra,valor_total:total,forma_pagamento:v.forma_pagamento.trim()||null,observacoes:v.observacoes.trim()||null,status:"registrada"};
    const created=await client().from("compras").insert(purchasePayload).select("id").single();
    if(created.error){setMessage("purchase-form-message","Não foi possível registrar a compra.");console.error("Registrar compra:",created.error);return;}
    const item={compra_id:created.data.id,produto_id:product.id,quantidade:qty,valor_unitario:unit,valor_total:total};
    const saved=await client().from("itens_compra").insert(item);
    if(saved.error){setMessage("purchase-form-message","A compra foi criada, mas o item não foi salvo. Não repita o cadastro; revise a compra no banco antes de continuar.");console.error("Item da compra:",saved.error);await loadPurchases();return;}
    form.reset();setMessage("purchase-form-message","Compra registrada em conferência. O estoque ainda não foi alterado.");await loadPurchases();
  }catch(error){
    setMessage("purchase-form-message","Ocorreu uma falha durante o registro. Confira a lista de compras antes de tentar novamente.");console.error("Erro ao registrar compra:",error);
  }finally{
    setBusy(button,false,"Salvar compra em conferência");
  }
});
el("adjustment-type").addEventListener("change",event=>{
  const field=el("adjustment-cost-field"),input=field.querySelector("input");const isEntry=event.target.value==="entrada";
  field.classList.toggle("hidden",!isEntry);input.required=isEntry;
});
el("stock-exit-form").addEventListener("submit",async event=>{
  event.preventDefault();
  const form=event.currentTarget,v=formData(form),button=form.querySelector('button[type="submit"]');
  setBusy(button,true,"Registrando saída");setMessage("stock-exit-message","");
  try{
    const qty=Number(v.quantidade);
    if(!v.produto_id||!Number.isFinite(qty)||qty<=0||v.motivo.trim().length<3){
      setMessage("stock-exit-message","Selecione o produto, informe uma quantidade positiva e o motivo da saída.");return;
    }
    const product=stockProducts.find(item=>item.id===v.produto_id);
    if(!window.confirm("Registrar a saída de "+number(qty)+" "+(product?.unidade_medida||"unidade(s)")+" de "+(product?.nome||"produto")+"? O sistema verificará o saldo disponível."))return;
    const {error}=await client().rpc("registrar_ajuste_estoque",{p_produto_id:v.produto_id,p_tipo:"saida",p_quantidade:qty,p_motivo:v.motivo.trim(),p_custo_unitario:null});
    if(error){setMessage("stock-exit-message","Não foi possível registrar a saída. Confira o saldo e as permissões.");console.error("Saída de estoque:",error);return;}
    form.reset();setMessage("stock-exit-message","Saída registrada com sucesso.");
    await Promise.all([loadProducts(),loadStockHistory()]);
  }catch(error){
    setMessage("stock-exit-message","Ocorreu uma falha ao registrar. Atualize o estoque antes de tentar novamente.");console.error("Erro saída estoque:",error);
  }finally{setBusy(button,false,"Registrar saída");}
});
el("adjustment-form").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,v=formData(form),button=form.querySelector("button[type=submit]");setBusy(button,true,"Registrar ajuste");setMessage("adjustment-form-message","");
  try{
    const qty=Number(v.quantidade),cost=v.custo_unitario===""?null:Number(v.custo_unitario);
    if(!v.produto_id||!["entrada","saida"].includes(v.tipo)||!Number.isFinite(qty)||qty<=0||v.motivo.trim().length<3){setMessage("adjustment-form-message","Selecione o produto, informe quantidade positiva e um motivo com pelo menos 3 caracteres.");return;}
    if(v.tipo==="entrada"&&(cost===null||!Number.isFinite(cost)||cost<0)){setMessage("adjustment-form-message","Informe um custo unitário válido (zero ou maior) para uma entrada.");return;}
    if(v.tipo==="saida"&&!window.confirm("Registrar esta saída manual? O sistema verificará o saldo e consumirá os lotes pela ordem FIFO."))return;
    const {error}=await client().rpc("registrar_ajuste_estoque",{p_produto_id:v.produto_id,p_tipo:v.tipo,p_quantidade:qty,p_motivo:v.motivo.trim(),p_custo_unitario:cost});
    if(error){setMessage("adjustment-form-message","Não foi possível registrar o ajuste. Confira o saldo e os dados.");console.error("Ajuste de estoque:",error);return;}
    form.reset();el("adjustment-type").value="entrada";el("adjustment-cost-field").classList.remove("hidden");el("adjustment-cost-field").querySelector("input").required=true;
    setMessage("adjustment-form-message","Ajuste registrado.");await Promise.all([loadProducts(),loadStockHistory()]);
  }catch(error){
    setMessage("adjustment-form-message","Ocorreu uma falha ao registrar. Atualize o estoque antes de tentar novamente.");console.error("Erro ajuste estoque:",error);
  }finally{setBusy(button,false,"Registrar ajuste");}
});
el("products-category-filter").addEventListener("change",renderProductsTable);
document.querySelectorAll("[data-stock-tab]").forEach(button=>button.addEventListener("click",()=>setStockTab(button.dataset.stockTab)));
el("stock-refresh").addEventListener("click",loadStock);

el("client-form").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,v=formData(form),button=form.querySelector("button[type=submit]");setBusy(button,true,"Salvar cliente");setMessage("client-form-message","");
  try{
    const email=v.email.trim();if(!v.nome.trim()){setMessage("client-form-message","Informe o nome do cliente.");return;}
    if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){setMessage("client-form-message","Confira o formato do e-mail informado.");return;}
    const payload={nome:v.nome.trim(),telefone:v.telefone.trim()||null,email:email||null,observacoes:v.observacoes.trim()||null};
    const {error}=await client().from("clientes").insert(payload);
    if(error){setMessage("client-form-message","Não foi possível salvar o cliente. Revise os dados e permissões.");console.error("Salvar cliente:",error);return;}
    form.reset();setMessage("client-form-message","Cliente salvo.");await loadClients();
  }catch(error){
    setMessage("client-form-message","Ocorreu uma falha ao salvar. Atualize a carteira de clientes antes de tentar novamente.");console.error("Erro salvar cliente:",error);
  }finally{setBusy(button,false,"Salvar cliente");}
});
el("lead-origin").addEventListener("change",event=>{el("indicated-by-field").classList.toggle("hidden",event.target.value!=="Indicação");});
el("lead-form").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,values=formData(form),button=form.querySelector("button[type=submit]");setBusy(button,true,"Salvar lead");setMessage("lead-form-message","");
  try{
    const guests=values.quantidade_convidados===""?null:Number(values.quantidade_convidados),email=values.email.trim();
    if(!values.nome_contato.trim()||!values.origem){setMessage("lead-form-message","Informe o nome do contato e a origem.");return;}
    if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){setMessage("lead-form-message","Confira o formato do e-mail informado.");return;}
    if(guests!==null&&(!Number.isInteger(guests)||guests<1)){setMessage("lead-form-message","A quantidade de convidados deve ser um número inteiro maior que zero.");return;}
    const payload={nome_contato:values.nome_contato.trim(),telefone:values.telefone.trim()||null,email:email||null,tipo_evento:values.tipo_evento.trim()||null,data_evento:values.data_evento||null,quantidade_convidados:guests,origem:values.origem,indicado_por:values.origem==="Indicação"?(values.indicado_por.trim()||null):null,observacoes:values.observacoes.trim()||null};
    const {error}=await client().from("leads").insert(payload);
    if(error){setMessage("lead-form-message","Não foi possível salvar o lead. Revise os campos e permissões.");console.error("Salvar lead:",error);return;}
    form.reset();form.elements.origem.value="US Bar Experience";el("indicated-by-field").classList.add("hidden");setMessage("lead-form-message","Lead salvo.");await loadLeads();
  }catch(error){
    setMessage("lead-form-message","Ocorreu uma falha ao salvar. Atualize o funil comercial antes de tentar novamente.");console.error("Erro salvar lead:",error);
  }finally{setBusy(button,false,"Salvar lead");}
});
el("quote-form").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget,v=formData(form),button=form.querySelector("button[type=submit]");setBusy(button,true,"Criar orçamento");setMessage("quote-form-message","");
  try{
    const guests=Number(v.quantidade_convidados),duration=v.duracao_horas===""?4:Number(v.duracao_horas),quantity=Number(v.quantidade_item),unit=Number(v.valor_unitario),total=quantity*unit;
    if(!v.cliente_id||!v.nome_evento.trim()||!v.data_evento||!Number.isInteger(guests)||guests<1){setMessage("quote-form-message","Selecione o cliente e informe evento, data e quantidade inteira de convidados.");return;}
    if(!Number.isFinite(duration)||duration<1||!v.descricao_item.trim()||!Number.isFinite(quantity)||quantity<=0||!Number.isFinite(unit)||unit<0||!Number.isFinite(total)){setMessage("quote-form-message","Confira duração, descrição, quantidade e valor unitário do item.");return;}
    const quotePayload={cliente_id:v.cliente_id,lead_id:v.lead_id||null,nome_evento:v.nome_evento.trim(),tipo_evento:v.tipo_evento.trim()||null,data_evento:v.data_evento,quantidade_convidados:guests,duracao_horas:duration,validade:v.validade||null,observacoes:v.observacoes.trim()||null,status:"em_elaboracao"};
    if(v.lead_id){
      const linked=await client().from("leads").update({cliente_id:v.cliente_id}).eq("id",v.lead_id);
      if(linked.error){setMessage("quote-form-message","Não foi possível vincular o lead ao cliente selecionado. Nenhum orçamento foi criado.");console.error("Vincular lead:",linked.error);return;}
    }
    const created=await client().from("orcamentos").insert(quotePayload).select("id").single();
    if(created.error){setMessage("quote-form-message","Não foi possível confirmar a criação do orçamento. Atualize a lista antes de tentar novamente.");console.error("Criar orçamento:",created.error);await loadQuotes();return;}
    const itemPayload={orcamento_id:created.data.id,descricao:v.descricao_item.trim(),quantidade,valor_unitario:unit,valor_total:total};
    const item=await client().from("itens_orcamento").insert(itemPayload);
    if(item.error){setMessage("quote-form-message","O orçamento foi criado, mas o item não foi salvo. Não envie novamente; localize o orçamento na lista e corrija o item.");console.error("Item do orçamento:",item.error);await loadQuotes();return;}
    form.reset();form.elements.duracao_horas.value="4";form.elements.quantidade_item.value="1";setMessage("quote-form-message","Orçamento criado e total calculado pelo banco.");await Promise.all([loadQuotes(),loadLeads()]);
  }catch(error){
    setMessage("quote-form-message","Ocorreu uma falha durante a criação. Atualize a lista de orçamentos antes de tentar novamente para evitar duplicidade.");console.error("Erro criar orçamento:",error);await loadQuotes();
  }finally{setBusy(button,false,"Criar orçamento");}
});
document.querySelectorAll(".subnav-button").forEach(button=>button.addEventListener("click",()=>setCommercialTab(button.dataset.commercialTab)));
el("commercial-refresh").addEventListener("click",loadCommercial);
el("events-refresh").addEventListener("click",loadEvents);
el("calendar-prev").addEventListener("click",()=>{eventsCalendarMonth=new Date(eventsCalendarMonth.getFullYear(),eventsCalendarMonth.getMonth()-1,1);loadCalendarEvents();});
el("calendar-next").addEventListener("click",()=>{eventsCalendarMonth=new Date(eventsCalendarMonth.getFullYear(),eventsCalendarMonth.getMonth()+1,1);loadCalendarEvents();});
el("calendar-today").addEventListener("click",()=>{eventsCalendarMonth=new Date(new Date().getFullYear(),new Date().getMonth(),1);loadCalendarEvents();});
el("event-detail-close").addEventListener("click",()=>el("event-detail-panel").classList.add("hidden"));
el("lead-detail-close").addEventListener("click",()=>el("lead-detail-panel").classList.add("hidden"));
el("quote-detail-close").addEventListener("click",()=>el("quote-detail-panel").classList.add("hidden"));
document.addEventListener("keydown",event=>{
  if(event.key!=="Escape")return;
  const panels=["event-detail-panel","lead-detail-panel","quote-detail-panel"];
  panels.forEach(id=>{
    const panel=el(id);
    if(panel&&!panel.classList.contains("hidden")){
      panel.classList.add("hidden");
    }
  });
});
el("refresh-button").addEventListener("click",loadDashboard);
el("mobile-menu-toggle").addEventListener("click",()=>el("dashboard-sidebar").classList.contains("is-open")?closeMobileMenu():openMobileMenu());
el("mobile-menu-close").addEventListener("click",closeMobileMenu);
el("mobile-menu-backdrop").addEventListener("click",closeMobileMenu);
document.querySelectorAll(".nav-item,[data-home-nav]").forEach(button=>button.addEventListener("click",closeMobileMenu));
["pointerdown","keydown","touchstart","scroll"].forEach(type=>document.addEventListener(type,registerUserActivity,{passive:true}));
document.addEventListener("visibilitychange",()=>{
  if(document.visibilityState==="visible"&&!dashboardView.classList.contains("hidden")){
    const last=Number(sessionStorage.getItem(LAST_ACTIVITY_KEY)||0);
    if(last&&Date.now()-last>=IDLE_LIMIT_MS){
      client()?.auth.signOut({scope:"local"}).catch(error=>console.error("Encerrar sessão expirada:",error));
      showLogin("Sua sessão foi encerrada após 15 minutos de inatividade. Entre novamente.");
    }else scheduleIdleTimeout();
  }
});
el("logout-button").addEventListener("click",async()=>{
  const button=el("logout-button");button.disabled=true;
  try{
    if(client()){
      const {error}=await client().auth.signOut();
      if(error)throw error;
    }
    showLogin("Sessão encerrada.");
  }catch(error){
    setMessage("login-message","Não foi possível confirmar o encerramento da sessão. Feche esta janela e entre novamente apenas após verificar o estado do acesso.");
    console.error("Encerrar sessão:",error);
  }finally{
    button.disabled=false;
  }
});
document.querySelectorAll(".nav-item").forEach(button=>button.addEventListener("click",()=>showSection(button.dataset.section)));
document.querySelectorAll("[data-home-nav]").forEach(button=>button.addEventListener("click",()=>showSection("inicio")));
el("privacy-toggle").addEventListener("click",()=>{
  financialValuesHidden=!financialValuesHidden;
  syncFinancialPrivacy();
});
loginForm.addEventListener("submit",async event=>{
  event.preventDefault();
  if(!client()){showLogin("Configure a chave publishable/anon do Supabase antes de entrar.");return;}
  const button=loginForm.querySelector("button[type=submit]");
  button.disabled=true;button.textContent="Entrando…";
  try{
    const email=el("email").value.trim(),password=el("password").value;
    const {data,error}=await client().auth.signInWithPassword({email,password});
    if(error||!data?.user){showLogin("Não foi possível entrar. Confira e-mail e senha.");return;}
    let access;
    try{access=await loadUserAccess();}
    catch(accessError){await client().auth.signOut();showLogin("Não foi possível verificar suas permissões. Tente novamente.");console.error("Verificar permissões:",accessError);return;}
    if(!access?.has_access && access?.reason==="company_selection_required"){
      showCompanySelector(data.user,access);
      return;
    }
    if(!access?.has_access){
      await client().auth.signOut();
      showLogin(accessMessage(access));
      return;
    }
    showDashboard(data.user,access);
    await loadDashboard();
  }catch(error){
    console.error("Login:",error);
    showLogin("Não foi possível concluir o acesso. Verifique sua conexão e tente novamente.");
  }finally{
    button.disabled=false;
    button.textContent="Entrar";
  }
});
el("company-select-button").addEventListener("click",async()=>{
  if(!pendingCompanyUser)return;
  const button=el("company-select-button");
  button.disabled=true;button.textContent="Verificando…";
  try{
    const companyId=el("company-select").value;
    if(!companyId){setMessage("company-select-message","Selecione uma empresa.");return;}
    const {error}=await client().rpc("set_my_active_company",{p_company_id:companyId});
    if(error)throw error;
    const access=await loadUserAccess();
    if(!access?.has_access){setMessage("company-select-message",accessMessage(access));return;}
    const user=pendingCompanyUser;
    pendingCompanyUser=null;
    el("company-select-panel").classList.add("hidden");
    loginForm.classList.remove("hidden");
    showDashboard(user,access);
    await loadDashboard();
  }catch(error){
    console.error("Selecionar empresa:",error);
    setMessage("company-select-message","Não foi possível selecionar a empresa. Tente novamente.");
  }finally{
    button.disabled=false;button.textContent="Continuar";
  }
});
el("company-select-back").addEventListener("click",async()=>{
  try{await client().auth.signOut({scope:"local"});}catch(error){console.error("Encerrar seleção:",error);}
  showLogin("Entre novamente para selecionar uma empresa.");
});
async function checkSession(){
  if(!client()){showLogin("A configuração do Supabase ainda precisa ser preenchida.");return;}
  try{
    const {data,error}=await client().auth.getSession();
    if(error)throw error;
    if(!data?.session){showLogin();return;}
    if(!validateIdleSession()){await client().auth.signOut();showLogin("Sua sessão foi encerrada após 15 minutos de inatividade. Entre novamente.");return;}
    const access=await loadUserAccess();
    if(!access?.has_access && access?.reason==="company_selection_required"){
      showCompanySelector(data.session.user,access);
      return;
    }
    if(!access?.has_access){
      await client().auth.signOut();
      showLogin(accessMessage(access));
      return;
    }
    showDashboard(data.session.user,access);
    await loadDashboard();
  }catch(error){
    console.error("Verificar sessão:",error);
    showLogin("Não foi possível verificar a sessão. Confira sua conexão e tente novamente.");
  }
}
checkSession();