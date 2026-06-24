export const statuses = ["Aberto", "Em andamento", "Aguardando resposta", "Resolvido"];
export const priorities = ["Baixa", "Média", "Alta", "Urgente"];

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function toSlug(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function formatDate(value) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function formatShortDate(value) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(value));
}

export function unique(items) {
  return [...new Set(items)].sort((a, b) => String(a).localeCompare(String(b), "pt-BR"));
}

export function minutesSince(value) {
  const minutes = Math.max(1, Math.round((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 24) return rest ? `${hours}h ${rest}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
}

export function slaMeta(ticket) {
  const remaining = Number(ticket.slaRemainingMinutes ?? 0);
  if (ticket.status === "Resolvido") return { label: "Concluído", tone: "ok", percent: 100 };
  if (remaining <= 0) return { label: "Vencido", tone: "danger", percent: 100 };
  if (remaining <= 45) return { label: `${remaining} min`, tone: "danger", percent: 88 };
  if (remaining <= 120) return { label: `${Math.round(remaining / 60)}h`, tone: "warn", percent: 66 };
  return { label: `${Math.round(remaining / 60)}h`, tone: "ok", percent: 34 };
}

export function priorityTone(priority) {
  return {
    Urgente: "danger",
    Alta: "warn",
    Média: "mid",
    Baixa: "ok",
  }[priority] || "mid";
}

export function statusTone(status) {
  return {
    Aberto: "new",
    "Em andamento": "progress",
    "Aguardando resposta": "waiting",
    Resolvido: "ok",
  }[status] || "new";
}

export function filterTickets(tickets, filters) {
  const query = String(filters.query || "").trim().toLowerCase();
  return tickets.filter((ticket) => {
    const haystack = [
      ticket.id,
      ticket.title,
      ticket.requester,
      ticket.assignee,
      ticket.department,
      ticket.category,
    ]
      .join(" ")
      .toLowerCase();
    return (
      (!query || haystack.includes(query)) &&
      (!filters.status || filters.status === "Todos" || ticket.status === filters.status) &&
      (!filters.priority || filters.priority === "Todas" || ticket.priority === filters.priority) &&
      (!filters.department || filters.department === "Todos" || ticket.department === filters.department)
    );
  });
}

export function summarizeTickets(tickets) {
  const openLike = tickets.filter((ticket) => ticket.status !== "Resolvido");
  const urgent = tickets.filter((ticket) => ticket.priority === "Urgente" && ticket.status !== "Resolvido");
  const atRisk = openLike.filter((ticket) => slaMeta(ticket).tone === "danger");
  const resolved = tickets.filter((ticket) => ticket.status === "Resolvido");
  const byStatus = statuses.map((status) => ({
    label: status,
    value: tickets.filter((ticket) => ticket.status === status).length,
  }));
  return {
    total: tickets.length,
    open: openLike.length,
    urgent: urgent.length,
    atRisk: atRisk.length,
    resolved: resolved.length,
    avgResponse: Math.round(tickets.reduce((sum, ticket) => sum + ticket.firstResponseMinutes, 0) / tickets.length),
    sla: Math.round((tickets.filter((ticket) => ticket.slaRemainingMinutes > 0 || ticket.status === "Resolvido").length / tickets.length) * 100),
    byStatus,
  };
}

export function countBy(items, field) {
  const map = new Map();
  for (const item of items) map.set(item[field], (map.get(item[field]) || 0) + 1);
  return [...map.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
}

export function groupBy(items, field) {
  return items.reduce((groups, item) => {
    const key = item[field];
    if (!groups[key]) groups[key] = [];
    groups[key].push(item);
    return groups;
  }, {});
}

export function percent(value, max) {
  if (!max) return 0;
  return Math.round((Number(value) / Number(max)) * 100);
}

export function makeTicketId(tickets) {
  const last = Math.max(...tickets.map((ticket) => Number(ticket.id.replace(/\D/g, ""))));
  return `BD-${last + 1}`;
}
