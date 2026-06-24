import { employees, history, knowledge, slaTrend, tickets as initialTickets, weeklyFlow } from "./data/mockData.js";
import {
  countBy,
  escapeHtml,
  filterTickets,
  formatDate,
  formatShortDate,
  groupBy,
  makeTicketId,
  minutesSince,
  percent,
  priorities,
  priorityTone,
  slaMeta,
  statuses,
  statusTone,
  summarizeTickets,
  toSlug,
  unique,
} from "./lib/utils.js";

const root = document.querySelector("#root");
const brandLogo = "/public/brand/bee-mark.svg";

const routes = [
  ["dashboard", "Dashboard"],
  ["tickets", "Chamados"],
  ["kanban", "Kanban"],
  ["history", "Histórico"],
  ["people", "Colaboradores"],
  ["knowledge", "Informações"],
  ["operation", "Operação"],
];

const pathMap = {
  dashboard: "dashboard",
  chamados: "tickets",
  kanban: "kanban",
  historico: "history",
  colaboradores: "people",
  informacoes: "knowledge",
  operacao: "operation",
};

const slugMap = Object.fromEntries(Object.entries(pathMap).map(([slug, section]) => [section, slug]));

const state = {
  section: sectionFromPath(),
  tickets: initialTickets,
  selectedTicketId: "",
  newTicketOpen: false,
  mobileMenuOpen: false,
  filters: {
    query: "",
    status: "Todos",
    department: "Todos",
    priority: "Todas",
  },
  activity: [
    { at: new Date().toISOString(), text: "Fila operacional carregada." },
    { at: new Date().toISOString(), text: "Atualizações automáticas discretas a cada 120 segundos." },
  ],
  draggedTicketId: "",
};

function sectionFromPath() {
  const slug = window.location.pathname.split("/").filter(Boolean).pop();
  return pathMap[slug] || "tickets";
}

function setRoute(section, replace = false) {
  const path = `/BeeDesk/${slugMap[section] || "chamados"}`;
  if (window.location.pathname !== path) {
    window.history[replace ? "replaceState" : "pushState"]({ section }, "", path);
  }
}

function activeTickets() {
  return filterTickets(state.tickets, state.filters);
}

function employeeById(id) {
  return employees.find((employee) => employee.id === id);
}

function badge(label, tone = "mid") {
  return `<span class="badge tone-${tone}">${escapeHtml(label)}</span>`;
}

function avatarImage(employee) {
  const initials = employee.name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
    <rect width="96" height="96" rx="28" fill="#151713"/>
    <circle cx="72" cy="22" r="34" fill="${employee.imageTone}" opacity=".72"/>
    <circle cx="22" cy="76" r="30" fill="#2b2d27"/>
    <text x="48" y="57" text-anchor="middle" font-family="Arial, sans-serif" font-size="25" font-weight="800" fill="#fff">${initials}</text>
  </svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

function shell() {
  return `<div class="app-shell">
    <aside class="sidebar ${state.mobileMenuOpen ? "is-open" : ""}" aria-label="Navegação BeeDesk">
      <div class="brand">
        <img src="${brandLogo}" alt="BeeDesk" />
        <div><strong>BeeDesk</strong><span>Help desk interno</span></div>
      </div>
      <nav>
        ${routes
          .map(
            ([id, label]) => `<button class="${state.section === id ? "is-active" : ""}" data-section="${id}">
              <span>${escapeHtml(label)}</span>
            </button>`,
          )
          .join("")}
      </nav>
      <div class="sidebar-note">
        <span>SLA médio</span>
        <strong>${summarizeTickets(state.tickets).sla}%</strong>
        <small>operação monitorada</small>
      </div>
    </aside>
    <div class="main">
      <header class="topbar">
        <button class="menu-button" data-action="toggle-menu" aria-label="Abrir menu"><span></span><span></span><span></span></button>
        <div>
          <span class="crumb">BeeDesk / ${escapeHtml(routeLabel(state.section))}</span>
          <h1>${escapeHtml(routeLabel(state.section))}</h1>
        </div>
        <div class="topbar-actions">
          <button class="button button-soft" data-section="tickets">Ver fila</button>
          <button class="button button-primary" data-action="open-new-ticket">Novo chamado</button>
        </div>
      </header>
      <main id="view"></main>
    </div>
    <div id="overlay"></div>
  </div>`;
}

function routeLabel(section) {
  return routes.find(([id]) => id === section)?.[1] || "Chamados";
}

function render() {
  root.innerHTML = shell();
  renderView();
  renderOverlay();
  setRoute(state.section, true);
}

function renderView() {
  const view = document.querySelector("#view");
  if (!view) return;
  const views = {
    dashboard: dashboardView,
    tickets: ticketsView,
    kanban: kanbanView,
    history: historyView,
    people: peopleView,
    knowledge: knowledgeView,
    operation: operationView,
  };
  view.innerHTML = (views[state.section] || ticketsView)();
  updateActivityStrip();
}

function renderOverlay() {
  const overlay = document.querySelector("#overlay");
  if (!overlay) return;
  const ticket = state.tickets.find((item) => item.id === state.selectedTicketId);
  overlay.innerHTML = `${ticket ? ticketDrawer(ticket) : ""}${state.newTicketOpen ? ticketForm() : ""}`;
}

function sectionHeader(title, text, action = "") {
  return `<section class="section-head">
    <div>
      <h2>${escapeHtml(title)}</h2>
      <p>${escapeHtml(text)}</p>
    </div>
    ${action}
  </section>`;
}

function dashboardView() {
  const summary = summarizeTickets(state.tickets);
  const byDepartment = countBy(state.tickets.filter((ticket) => ticket.status !== "Resolvido"), "department");

  return `<div class="view-stack">
    ${sectionHeader("Visão operacional", "Indicadores para entender volume, SLA, prioridade e demanda por setor.")}
    <section class="kpi-grid">
      ${kpi("Fila aberta", summary.open, "chamados em atendimento")}
      ${kpi("SLA em risco", summary.atRisk, "precisam de atenção", summary.atRisk ? "danger" : "ok")}
      ${kpi("Urgentes", summary.urgent, "prioridade máxima", summary.urgent ? "warn" : "ok")}
      ${kpi("Resposta média", `${summary.avgResponse}m`, "primeiro retorno")}
      ${kpi("Resolvidos", summary.resolved, "base recente")}
      ${kpi("SLA médio", `${summary.sla}%`, "cumprimento")}
    </section>
    <section class="chart-grid">
      ${chartCard("Chamados por status", "Mostra onde a fila está concentrada.", statusBars(summary.byStatus))}
      ${chartCard("SLA ao longo do dia", "Percentual estimado de chamados dentro do prazo.", lineChart(slaTrend))}
      ${chartCard("Demanda por setor", "Áreas que mais geram chamados abertos.", horizontalBars(byDepartment))}
      ${chartCard("Entradas x resolvidos", "Comparativo semanal para avaliar backlog.", weeklyBars(weeklyFlow))}
    </section>
    <section class="activity-panel">
      <div>
        <h3>Atividade discreta</h3>
        <p>Eventos simulados entram lentamente e não reposicionam a página.</p>
      </div>
      <div id="activity-strip"></div>
    </section>
  </div>`;
}

function kpi(label, value, hint, tone = "neutral") {
  return `<article class="kpi-card tone-${tone}">
    <span>${escapeHtml(label)}</span>
    <strong>${escapeHtml(value)}</strong>
    <small>${escapeHtml(hint)}</small>
  </article>`;
}

function chartCard(title, subtitle, chart) {
  return `<article class="chart-card">
    <header>
      <div><h3>${escapeHtml(title)}</h3><p>${escapeHtml(subtitle)}</p></div>
    </header>
    ${chart}
  </article>`;
}

function statusBars(items) {
  const max = Math.max(...items.map((item) => item.value), 1);
  return `<div class="status-chart">${items
    .map(
      (item) => `<div class="bar-row">
        <span>${escapeHtml(item.label)}</span>
        <div><i style="width:${percent(item.value, max)}%"></i></div>
        <strong>${item.value}</strong>
      </div>`,
    )
    .join("")}</div>`;
}

function horizontalBars(items) {
  const max = Math.max(...items.map((item) => item.value), 1);
  return `<div class="status-chart">${items
    .map(
      (item) => `<div class="bar-row">
        <span>${escapeHtml(item.label)}</span>
        <div><i style="width:${percent(item.value, max)}%"></i></div>
        <strong>${item.value}</strong>
      </div>`,
    )
    .join("")}</div>`;
}

function lineChart(items) {
  const width = 520;
  const height = 220;
  const min = Math.min(...items.map((item) => item.value)) - 4;
  const max = Math.max(...items.map((item) => item.value)) + 4;
  const points = items
    .map((item, index) => {
      const x = 28 + index * ((width - 56) / (items.length - 1));
      const y = height - 34 - ((item.value - min) / (max - min)) * (height - 72);
      return `${x},${y}`;
    })
    .join(" ");

  return `<div class="line-chart">
    <svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Tendência de SLA">
      <line x1="28" y1="${height - 34}" x2="${width - 20}" y2="${height - 34}" />
      <line x1="28" y1="24" x2="28" y2="${height - 34}" />
      <polyline points="${points}"></polyline>
      ${items
        .map((item, index) => {
          const x = 28 + index * ((width - 56) / (items.length - 1));
          const y = height - 34 - ((item.value - min) / (max - min)) * (height - 72);
          return `<g><circle cx="${x}" cy="${y}" r="4"></circle><text x="${x}" y="${height - 10}">${escapeHtml(item.label)}</text><title>${item.value}%</title></g>`;
        })
        .join("")}
    </svg>
  </div>`;
}

function weeklyBars(items) {
  const max = Math.max(...items.flatMap((item) => [item.opened, item.resolved]), 1);
  return `<div class="weekly-bars">${items
    .map(
      (item) => `<div>
        <div class="pair-bars">
          <i title="Abertos: ${item.opened}" style="height:${percent(item.opened, max)}%"></i>
          <b title="Resolvidos: ${item.resolved}" style="height:${percent(item.resolved, max)}%"></b>
        </div>
        <span>${escapeHtml(item.label)}</span>
      </div>`,
    )
    .join("")}
    <footer><span><i></i>Abertos</span><span><b></b>Resolvidos</span></footer>
  </div>`;
}

function ticketsView() {
  const visible = activeTickets();
  return `<div class="view-stack">
    ${sectionHeader(
      "Fila de chamados",
      "Linhas horizontais para leitura rápida. Clique em um chamado para ver contexto, histórico e ações.",
      `<button class="button button-primary" data-action="open-new-ticket">Novo chamado</button>`,
    )}
    ${ticketToolbar()}
    <section class="ticket-list" aria-label="Lista de chamados">
      <div class="ticket-list-head">
        <span>Chamado</span><span>Solicitante</span><span>Setor</span><span>Prioridade</span><span>Status</span><span>Responsável</span><span>SLA</span><span>Aberto há</span>
      </div>
      ${visible.length ? visible.map(ticketRow).join("") : emptyState("Nenhum chamado encontrado", "Ajuste a busca ou os filtros para visualizar a fila.")}
    </section>
  </div>`;
}

function ticketToolbar() {
  const departments = ["Todos", ...unique(state.tickets.map((ticket) => ticket.department))];
  return `<section class="toolbar">
    <label class="search-field">
      <span>Buscar</span>
      <input data-input="query" value="${escapeHtml(state.filters.query)}" placeholder="Título, ID, colaborador..." />
    </label>
    ${selectField("Status", "status", ["Todos", ...statuses], state.filters.status)}
    ${selectField("Setor", "department", departments, state.filters.department)}
    ${selectField("Prioridade", "priority", ["Todas", ...priorities], state.filters.priority)}
  </section>`;
}

function selectField(label, input, options, active) {
  return `<label class="select-field">
    <span>${escapeHtml(label)}</span>
    <select data-input="${input}">
      ${options.map((option) => `<option ${option === active ? "selected" : ""}>${escapeHtml(option)}</option>`).join("")}
    </select>
  </label>`;
}

function ticketRow(ticket) {
  const sla = slaMeta(ticket);
  return `<article class="ticket-row" data-action="open-ticket" data-ticket-id="${ticket.id}" tabindex="0">
    <div class="ticket-title">
      <strong>${escapeHtml(ticket.id)}</strong>
      <span>${escapeHtml(ticket.title)}</span>
      <small>${escapeHtml(ticket.category)} • atualizado ${formatDate(ticket.updatedAt)}</small>
    </div>
    <span>${escapeHtml(ticket.requester)}</span>
    <span>${escapeHtml(ticket.department)}</span>
    <span>${badge(ticket.priority, priorityTone(ticket.priority))}</span>
    <span>${badge(ticket.status, statusTone(ticket.status))}</span>
    <span>${escapeHtml(ticket.assignee)}</span>
    <span><i class="sla-dot tone-${sla.tone}"></i>${escapeHtml(sla.label)}</span>
    <span>${escapeHtml(minutesSince(ticket.createdAt))}</span>
  </article>`;
}

function ticketDrawer(ticket) {
  const sla = slaMeta(ticket);
  return `<section class="drawer" role="dialog" aria-modal="true" aria-label="Detalhes do chamado">
    <button class="drawer-backdrop" data-action="close-drawer" aria-label="Fechar"></button>
    <aside class="drawer-panel">
      <header>
        <div>
          <span class="crumb">${escapeHtml(ticket.id)}</span>
          <h2>${escapeHtml(ticket.title)}</h2>
        </div>
        <button class="icon-button" data-action="close-drawer" aria-label="Fechar">×</button>
      </header>
      <div class="drawer-badges">
        ${badge(ticket.priority, priorityTone(ticket.priority))}
        ${badge(ticket.status, statusTone(ticket.status))}
        ${badge(`SLA ${sla.label}`, sla.tone)}
      </div>
      <p class="drawer-description">${escapeHtml(ticket.description)}</p>
      <dl class="detail-grid">
        <div><dt>Solicitante</dt><dd>${escapeHtml(ticket.requester)}</dd></div>
        <div><dt>Setor</dt><dd>${escapeHtml(ticket.department)}</dd></div>
        <div><dt>Responsável</dt><dd>${escapeHtml(ticket.assignee)}</dd></div>
        <div><dt>Aberto em</dt><dd>${formatDate(ticket.createdAt)}</dd></div>
      </dl>
      <label class="select-field full">
        <span>Alterar status</span>
        <select data-action="change-status" data-ticket-id="${ticket.id}">
          ${statuses.map((status) => `<option ${status === ticket.status ? "selected" : ""}>${escapeHtml(status)}</option>`).join("")}
        </select>
      </label>
      <section class="timeline">
        <h3>Histórico do chamado</h3>
        ${ticket.timeline.map((item) => `<article><i></i><span>${escapeHtml(item)}</span></article>`).join("")}
      </section>
    </aside>
  </section>`;
}

function ticketForm() {
  const departments = unique(employees.map((employee) => employee.department));
  return `<section class="modal" role="dialog" aria-modal="true" aria-label="Novo chamado">
    <button class="drawer-backdrop" data-action="close-new-ticket" aria-label="Fechar"></button>
    <form class="modal-panel" data-form="ticket">
      <header><h2>Novo chamado</h2><button class="icon-button" type="button" data-action="close-new-ticket">×</button></header>
      <label><span>Título</span><input name="title" required minlength="4" placeholder="Resumo objetivo do problema" /></label>
      <div class="form-grid">
        <label><span>Setor</span><select name="department">${departments.map((item) => `<option>${escapeHtml(item)}</option>`).join("")}</select></label>
        <label><span>Prioridade</span><select name="priority">${priorities.map((item) => `<option>${escapeHtml(item)}</option>`).join("")}</select></label>
      </div>
      <label><span>Descrição</span><textarea name="description" required minlength="10" placeholder="Contexto, impacto, prazo e anexos relevantes"></textarea></label>
      <footer><button class="button button-soft" type="button" data-action="close-new-ticket">Cancelar</button><button class="button button-primary">Enviar chamado</button></footer>
    </form>
  </section>`;
}

function kanbanView() {
  const byStatus = groupBy(state.tickets, "status");
  const columns = ["Aberto", "Em andamento", "Aguardando resposta", "Resolvido"];
  return `<div class="view-stack">
    ${sectionHeader("Kanban de atendimento", "Visão complementar para movimentar chamados entre etapas.")}
    <section class="kanban-board">
      ${columns
        .map(
          (status) => `<article class="kanban-column" data-drop-status="${status}">
            <header><h3>${escapeHtml(status)}</h3><span>${(byStatus[status] || []).length}</span></header>
            <div>${(byStatus[status] || []).map(kanbanCard).join("") || `<p class="muted">Sem chamados</p>`}</div>
          </article>`,
        )
        .join("")}
    </section>
  </div>`;
}

function kanbanCard(ticket) {
  return `<div class="kanban-card" draggable="true" data-ticket-id="${ticket.id}" data-action="open-ticket">
    <strong>${escapeHtml(ticket.id)}</strong>
    <span>${escapeHtml(ticket.title)}</span>
    <small>${escapeHtml(ticket.department)} • ${escapeHtml(ticket.assignee)}</small>
    ${badge(ticket.priority, priorityTone(ticket.priority))}
  </div>`;
}

function historyView() {
  return `<div class="view-stack">
    ${sectionHeader("Histórico", "Eventos recentes para auditoria operacional.")}
    <section class="history-list">
      ${history
        .map(
          (item) => `<article>
            <time>${formatDate(item.at)}</time>
            <div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p></div>
          </article>`,
        )
        .join("")}
    </section>
  </div>`;
}

function peopleView() {
  const groups = groupBy(employees, "department");
  return `<div class="view-stack">
    ${sectionHeader("Colaboradores por setor", "Cards simples com imagem, nome, cargo, disponibilidade e carga atual.")}
    <section class="department-groups">
      ${Object.entries(groups)
        .map(
          ([department, people]) => `<article class="department-section">
            <header><h3>${escapeHtml(department)}</h3><span>${people.length} colaboradores</span></header>
            <div class="people-grid">${people.map(employeeCard).join("")}</div>
          </article>`,
        )
        .join("")}
    </section>
  </div>`;
}

function employeeCard(employee) {
  return `<article class="person-card">
    <img src="${avatarImage(employee)}" alt="${escapeHtml(employee.name)}" />
    <div>
      <h4>${escapeHtml(employee.name)}</h4>
      <p>${escapeHtml(employee.role)}</p>
      <span>${badge(employee.status, employee.status === "Online" ? "ok" : employee.status === "Ocupado" ? "warn" : "mid")}</span>
    </div>
    <footer>
      <span><strong>${employee.active}</strong> ativos</span>
      <span><strong>${employee.resolved}</strong> resolvidos</span>
      <span><strong>${employee.response}</strong> resposta</span>
    </footer>
  </article>`;
}

function knowledgeView() {
  return `<div class="view-stack">
    ${sectionHeader("Central de informações", "Procedimentos e documentos úteis para reduzir retrabalho no atendimento.")}
    <section class="knowledge-list">
      ${knowledge
        .map(
          (item) => `<article>
            <div><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.category)} • atualizado ${escapeHtml(item.updated)}</p></div>
            <span>${escapeHtml(item.owner)}</span>
          </article>`,
        )
        .join("")}
    </section>
  </div>`;
}

function operationView() {
  const summary = summarizeTickets(state.tickets);
  const byDepartment = countBy(state.tickets.filter((ticket) => ticket.status !== "Resolvido"), "department");
  return `<div class="view-stack">
    ${sectionHeader("Sala de operação", "Painel limpo para monitor externo, sem animações agressivas.")}
    <section class="operation-grid">
      ${kpi("Abertos agora", summary.open, "fila ativa")}
      ${kpi("SLA em risco", summary.atRisk, "monitorar", summary.atRisk ? "danger" : "ok")}
      ${kpi("Urgentes", summary.urgent, "prioridade máxima", summary.urgent ? "warn" : "ok")}
      ${chartCard("Fila por setor", "Chamados abertos por área.", horizontalBars(byDepartment))}
    </section>
  </div>`;
}

function emptyState(title, text) {
  return `<div class="empty-state"><strong>${escapeHtml(title)}</strong><p>${escapeHtml(text)}</p></div>`;
}

function updateActivityStrip() {
  const strip = document.querySelector("#activity-strip");
  if (!strip) return;
  strip.innerHTML = state.activity
    .slice(0, 4)
    .map((item) => `<article><time>${formatShortDate(item.at)}</time><span>${escapeHtml(item.text)}</span></article>`)
    .join("");
}

function setSection(section) {
  state.section = section;
  state.mobileMenuOpen = false;
  setRoute(section);
  root.innerHTML = shell();
  renderView();
  renderOverlay();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function rerenderContent() {
  root.innerHTML = shell();
  renderView();
  renderOverlay();
}

document.addEventListener("click", (event) => {
  const sectionTarget = event.target.closest("[data-section]");
  if (sectionTarget) {
    setSection(sectionTarget.dataset.section);
    return;
  }

  const actionTarget = event.target.closest("[data-action]");
  if (!actionTarget) return;
  const action = actionTarget.dataset.action;

  if (action === "toggle-menu") {
    state.mobileMenuOpen = !state.mobileMenuOpen;
    rerenderContent();
  }
  if (action === "open-ticket") {
    state.selectedTicketId = actionTarget.dataset.ticketId;
    renderOverlay();
  }
  if (action === "close-drawer") {
    state.selectedTicketId = "";
    renderOverlay();
  }
  if (action === "open-new-ticket") {
    state.newTicketOpen = true;
    renderOverlay();
  }
  if (action === "close-new-ticket") {
    state.newTicketOpen = false;
    renderOverlay();
  }
});

document.addEventListener("input", (event) => {
  const input = event.target.closest("[data-input]");
  if (!input) return;
  state.filters[input.dataset.input] = input.value;
  renderView();
});

document.addEventListener("change", (event) => {
  const input = event.target.closest("[data-input]");
  if (input) {
    state.filters[input.dataset.input] = input.value;
    renderView();
    return;
  }

  const status = event.target.closest('[data-action="change-status"]');
  if (status) {
    const ticket = state.tickets.find((item) => item.id === status.dataset.ticketId);
    if (ticket) {
      ticket.status = status.value;
      ticket.updatedAt = new Date().toISOString();
      ticket.timeline = [...ticket.timeline, `Status alterado para ${status.value}`];
      rerenderContent();
    }
  }
});

document.addEventListener("submit", (event) => {
  const form = event.target.closest('[data-form="ticket"]');
  if (!form) return;
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form).entries());
  const assignee = employees.find((employee) => employee.department === data.department) || employees[0];
  const ticket = {
    id: makeTicketId(state.tickets),
    title: String(data.title).trim(),
    requester: "Usuário atual",
    requesterId: "current-user",
    department: String(data.department),
    category: "Solicitação interna",
    priority: String(data.priority),
    status: "Aberto",
    assignee: assignee.name,
    assigneeId: assignee.id,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    firstResponseMinutes: 0,
    slaRemainingMinutes: data.priority === "Urgente" ? 60 : 240,
    description: String(data.description).trim(),
    timeline: ["Chamado criado pelo formulário"],
  };
  state.tickets = [ticket, ...state.tickets];
  state.newTicketOpen = false;
  state.section = "tickets";
  setRoute("tickets");
  rerenderContent();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    state.selectedTicketId = "";
    state.newTicketOpen = false;
    renderOverlay();
  }
  if (event.key === "Enter") {
    const row = event.target.closest("[data-action='open-ticket']");
    if (row) {
      state.selectedTicketId = row.dataset.ticketId;
      renderOverlay();
    }
  }
});

document.addEventListener("dragstart", (event) => {
  const card = event.target.closest(".kanban-card");
  if (!card) return;
  state.draggedTicketId = card.dataset.ticketId;
  event.dataTransfer?.setData("text/plain", state.draggedTicketId);
});

document.addEventListener("dragover", (event) => {
  const column = event.target.closest("[data-drop-status]");
  if (!column) return;
  event.preventDefault();
  column.classList.add("is-over");
});

document.addEventListener("dragleave", (event) => {
  event.target.closest("[data-drop-status]")?.classList.remove("is-over");
});

document.addEventListener("drop", (event) => {
  const column = event.target.closest("[data-drop-status]");
  if (!column) return;
  event.preventDefault();
  const ticket = state.tickets.find((item) => item.id === state.draggedTicketId);
  if (ticket) {
    ticket.status = column.dataset.dropStatus;
    ticket.updatedAt = new Date().toISOString();
    ticket.timeline = [...ticket.timeline, `Movido no Kanban para ${ticket.status}`];
    state.draggedTicketId = "";
    renderView();
  }
  column.classList.remove("is-over");
});

window.addEventListener("popstate", () => {
  state.section = sectionFromPath();
  rerenderContent();
});

setInterval(() => {
  const sample = state.tickets.find((ticket) => ticket.status !== "Resolvido");
  if (!sample) return;
  state.activity = [
    { at: new Date().toISOString(), text: `${sample.id} revisado sem alterar sua posição na tela.` },
    ...state.activity,
  ].slice(0, 8);
  updateActivityStrip();
}, 120000);

render();
