const loginView=document.getElementById("login-view");
const dashboardView=document.getElementById("dashboard-view");
const loginForm=document.getElementById("login-form");
const loginMessage=document.getElementById("login-message");
const dashboardMessage=document.getElementById("dashboard-message");
const money=value=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(value)||0);
const number=value=>new Intl.NumberFormat("pt-BR").format(Number(value)||0);
const percent=value=>`${(Number(value)||0).toLocaleString("pt-BR",{maximumFractionDigits:1})}%`;
const safeText=value=>value===null||value===undefined||value===""?"—":String(value);
const client=()=>window.usbarSupabase;
const el=id=>document.getElementById(id);
const formData=form=>Object.fromEntries(new FormData(form).entries());
const dateOnly=value=>value?String(value).slice(0,10):"—";

function showLogin(message=""){loginView.classList.remove("hidden");dashboardView.classList.add("hidden");loginMessage.textContent=message;}
function showDashboard(user){loginView.classList.add("hidden");dashboardView.classList.remove("hidden");el("user-email").textContent=user.email||"Administrador";}
function showSection(name){
  const sections=["inicio","eventos","comercial"];
  sections.forEach(key=>el("section-"+key).classList.toggle("hidden",key!==name));
  el("section-placeholder").classList.toggle("hidden",sections.includes(name));
  const labels={inicio:"Visão geral",eventos:"Eventos",comercial:"Comercial",estoque:"Estoque",financeiro:"Financeiro",equipe:"Equipe",relatorios:"Relatórios"};
  el("page-title").textContent=labels[name]||"Módulo";
  el("placeholder-title").textContent=labels[name]||"Módulo";
  document.querySelectorAll(".nav-item").forEach(button=>button.classList.toggle("active",button.dataset.section===name));
  if(name==="eventos")loadEvents();
  if(name==="comercial")loadCommercial();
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
  rows.slice().reverse().forEach(row=>{const line=document.createElement("div");line.className="month-row";const label=document.createElement("span");label.className="month-label";label.textContent=formatMonth(row.periodo);const bars=document.createElement("div");bars.className="month-bars";[["received",row.valor_recebido],["cost",row.custo_total]].forEach(([kind,value])=>{const track=document.createElement("div");track.className="bar-track";track.title=money(value);const fill=document.createElement("div");fill.className="bar-fill "+kind;fill.style.width=Math.max(0,(Number(value)||0)/max*100)+"%";track.append(fill);bars.append(track);});line.append(label,bars);container.append(line);});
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
async function loadEvents(){
  const body=el("events-table");emptyRow(body,7,"Carregando eventos…");setMessage("events-message","");
  const {data,error}=await client().from("eventos").select("id,nome_evento,tipo_evento,data_evento,quantidade_convidados,status,valor_contratado,clientes(nome)").order("data_evento",{ascending:false}).limit(100);
  if(error){emptyRow(body,7,"Não foi possível carregar os eventos.");setMessage("events-message","Confira a permissão de leitura da tabela eventos.");console.error("Eventos:",error);return;}
  if(!data.length){emptyRow(body,7,"Nenhum evento cadastrado ainda.");return;}body.replaceChildren();
  data.forEach(event=>{const tr=document.createElement("tr");cell(tr,event.nome_evento);cell(tr,event.clientes?.nome||"—");cell(tr,formatDate(event.data_evento));cell(tr,number(event.quantidade_convidados));const status=cell(tr,event.status);status.firstChild?.classList?.add("status-pill");cell(tr,money(event.valor_contratado));const action=cell(tr,"");const button=document.createElement("button");button.type="button";button.className="table-action";button.textContent="Ver detalhes";button.addEventListener("click",()=>showEventDetails(event.id));action.append(button);body.append(tr);});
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
  button.disabled=true;button.textContent="Aprovando…";
  const {data,error}=await client().rpc("aprovar_orcamento_e_criar_evento",{p_orcamento_id:id});
  if(error){button.disabled=false;button.textContent="Aprovar e criar evento";setMessage("quotes-message","Não foi possível aprovar. Confira validade, dados do evento e permissões.");console.error("Aprovação:",error);return;}
  setMessage("quotes-message","Orçamento aprovado. O evento foi criado ou já existia.");await Promise.all([loadQuotes(),loadEvents()]);
}

el("client-form").addEventListener("submit",async event=>{event.preventDefault();const form=event.currentTarget;const v=formData(form);const button=form.querySelector("button[type=submit]");setBusy(button,true,"Salvar cliente");const payload={nome:v.nome.trim(),telefone:v.telefone.trim()||null,email:v.email.trim()||null,observacoes:v.observacoes.trim()||null};const {error}=await client().from("clientes").insert(payload);setBusy(button,false,"Salvar cliente");if(error){setMessage("client-form-message","Não foi possível salvar o cliente. Revise os dados e permissões.");console.error("Salvar cliente:",error);return;}form.reset();setMessage("client-form-message","Cliente salvo.");await loadClients();});
el("lead-origin").addEventListener("change",event=>{el("indicated-by-field").classList.toggle("hidden",event.target.value!=="Indicação");});
el("lead-form").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget;const values=formData(form);const button=form.querySelector("button[type=submit]");setBusy(button,true,"Salvar lead");setMessage("lead-form-message","");
  const payload={nome_contato:values.nome_contato.trim(),telefone:values.telefone.trim()||null,email:values.email.trim()||null,tipo_evento:values.tipo_evento.trim()||null,data_evento:values.data_evento||null,quantidade_convidados:values.quantidade_convidados?Number(values.quantidade_convidados):null,origem:values.origem,indicado_por:values.origem==="Indicação"?(values.indicado_por.trim()||null):null,observacoes:values.observacoes.trim()||null};
  const {error}=await client().from("leads").insert(payload);
  setBusy(button,false,"Salvar lead");
  if(error){setMessage("lead-form-message","Não foi possível salvar o lead. Revise os campos e permissões.");console.error("Salvar lead:",error);return;}
  form.reset();form.elements.origem.value="US Bar Experience";el("indicated-by-field").classList.add("hidden");setMessage("lead-form-message","Lead salvo.");await loadLeads();
});
el("quote-form").addEventListener("submit",async event=>{
  event.preventDefault();const form=event.currentTarget;const v=formData(form);const button=form.querySelector("button[type=submit]");setBusy(button,true,"Criar orçamento");setMessage("quote-form-message","");
  const quotePayload={cliente_id:v.cliente_id,lead_id:v.lead_id||null,nome_evento:v.nome_evento.trim(),tipo_evento:v.tipo_evento.trim()||null,data_evento:v.data_evento,quantidade_convidados:Number(v.quantidade_convidados),duracao_horas:v.duracao_horas?Number(v.duracao_horas):4,validade:v.validade||null,observacoes:v.observacoes.trim()||null,status:"em_elaboracao"};
  if(v.lead_id){const linked=await client().from("leads").update({cliente_id:v.cliente_id}).eq("id",v.lead_id);if(linked.error){setBusy(button,false,"Criar orçamento");setMessage("quote-form-message","Não foi possível vincular o lead ao cliente selecionado.");console.error("Vincular lead:",linked.error);return;}}
  const created=await client().from("orcamentos").insert(quotePayload).select("id").single();
  if(created.error){setBusy(button,false,"Criar orçamento");setMessage("quote-form-message","Não foi possível criar o orçamento. Revise os dados.");console.error("Criar orçamento:",created.error);return;}
  const itemPayload={orcamento_id:created.data.id,descricao:v.descricao_item.trim(),quantidade:Number(v.quantidade_item),valor_unitario:Number(v.valor_unitario),valor_total:Number(v.quantidade_item)*Number(v.valor_unitario)};
  const item=await client().from("itens_orcamento").insert(itemPayload);
  setBusy(button,false,"Criar orçamento");
  if(item.error){setMessage("quote-form-message","O orçamento foi criado, mas o item não foi salvo. Não envie novamente; revise o orçamento antes de continuar.");console.error("Item do orçamento:",item.error);await loadQuotes();return;}
  form.reset();setMessage("quote-form-message","Orçamento criado e total calculado pelo banco.");await Promise.all([loadQuotes(),loadLeads()]);
});
document.querySelectorAll(".subnav-button").forEach(button=>button.addEventListener("click",()=>setCommercialTab(button.dataset.commercialTab)));
el("commercial-refresh").addEventListener("click",loadCommercial);
el("events-refresh").addEventListener("click",loadEvents);
el("event-detail-close").addEventListener("click",()=>el("event-detail-panel").classList.add("hidden"));
el("lead-detail-close").addEventListener("click",()=>el("lead-detail-panel").classList.add("hidden"));
el("quote-detail-close").addEventListener("click",()=>el("quote-detail-panel").classList.add("hidden"));
el("refresh-button").addEventListener("click",loadDashboard);
el("logout-button").addEventListener("click",async()=>{if(client())await client().auth.signOut();showLogin("Sessão encerrada.");});
document.querySelectorAll(".nav-item").forEach(button=>button.addEventListener("click",()=>showSection(button.dataset.section)));
loginForm.addEventListener("submit",async event=>{
  event.preventDefault();if(!client()){showLogin("Configure a chave publishable/anon do Supabase antes de entrar.");return;}
  const button=loginForm.querySelector("button[type=submit]");button.disabled=true;button.textContent="Entrando…";
  const email=el("email").value.trim(),password=el("password").value;const {data,error}=await client().auth.signInWithPassword({email,password});
  button.disabled=false;button.textContent="Entrar";
  if(error){showLogin("Não foi possível entrar. Confira e-mail e senha.");return;}
  if(data.user.id!==window.USBAR_ADMIN_ID){await client().auth.signOut();showLogin("Acesso não autorizado.");return;}
  showDashboard(data.user);loadDashboard();
});
async function checkSession(){
  if(!client()){showLogin("A configuração do Supabase ainda precisa ser preenchida.");return;}
  const {data,error}=await client().auth.getSession();if(error||!data.session){showLogin();return;}
  if(data.session.user.id!==window.USBAR_ADMIN_ID){await client().auth.signOut();showLogin("Este usuário não está autorizado a acessar a Gestão.");return;}
  showDashboard(data.session.user);loadDashboard();
}
checkSession();