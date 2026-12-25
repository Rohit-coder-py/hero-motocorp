/**
 * admin.js — leads inbox at /admin.html (noindex).
 * The token is kept in sessionStorage and sent as a Bearer token to
 * /api/admin/leads. Nothing is stored on the server besides the leads file.
 */
import { $, $$ } from "./ui.js";
import { MODELS, fmtINR } from "./core.js";

const TOKEN_KEY = "ah_admin_token";
const STATUSES = [
  ["new", "New"],
  ["contacted", "Contacted"],
  ["quoted", "Quote shared"],
  ["won", "Booked / Won"],
  ["lost", "Lost / Not interested"],
];
const INTENT_LABELS = {
  "test-ride": "Free test ride",
  ev: "VIDA EV test ride",
  "best-price": "Best price & offers",
  finance: "EMI & finance",
  exchange: "Exchange old bike",
  callback: "Callback request",
  enquiry: "General enquiry",
};

const state = { token: "", leads: [], search: "", status: "all", loading: false, loadedAt: null };

/* ───────────── helpers ───────────── */

const esc = (s) =>
  String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

function modelName(id) {
  if (!id) return "";
  const m = MODELS.find((x) => x.id === id);
  return m ? `${m.name} (${fmtINR(m.price)}*)` : id;
}

function fmtDate(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return iso || "";
  return d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
}

let toastTimer = null;
function flash(message, type = "ok") {
  let el = $("#adminFlash");
  if (!el) return;
  el.textContent = message;
  el.dataset.type = type;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, 3200);
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(state.token ? { Authorization: `Bearer ${state.token}` } : {}),
      ...(options.headers || {}),
    },
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    /* ignore non-JSON */
  }
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

/* ───────────── rendering ───────────── */

function stats(leads) {
  const weekAgo = Date.now() - 7 * 24 * 3600 * 1000;
  return {
    total: leads.length,
    fresh: leads.filter((l) => l.status === "new").length,
    contacted: leads.filter((l) => l.status === "contacted" || l.status === "quoted").length,
    won: leads.filter((l) => l.status === "won").length,
    week: leads.filter((l) => new Date(l.createdAt).getTime() >= weekAgo).length,
  };
}

function renderStats() {
  const s = stats(state.leads);
  const host = $("#adminStats");
  if (!host) return;
  host.innerHTML = [
    ["Total leads", s.total],
    ["New — to call", s.fresh],
    ["In progress", s.contacted],
    ["Booked", s.won],
    ["Last 7 days", s.week],
  ]
    .map(([label, value]) => `<div class="astat"><strong>${value}</strong><span>${esc(label)}</span></div>`)
    .join("");
}

function filtered() {
  const q = state.search.trim().toLowerCase();
  return state.leads.filter((l) => {
    if (state.status !== "all" && l.status !== state.status) return false;
    if (!q) return true;
    return [l.id, l.name, l.phone, l.model, modelName(l.model), l.intent, l.message, l.source].join(" ").toLowerCase().includes(q);
  });
}

function renderList() {
  const host = $("#adminList");
  const empty = $("#adminEmpty");
  const count = $("#adminCount");
  if (!host) return;
  const list = filtered();
  if (count) {
    count.textContent = `${list.length} of ${state.leads.length} leads${state.loadedAt ? ` • updated ${state.loadedAt}` : ""}`;
  }
  if (!list.length) {
    host.innerHTML = "";
    if (empty) {
      empty.hidden = false;
      empty.textContent = state.leads.length
        ? "No leads match these filters."
        : "No leads yet. New enquiries from the website, WhatsApp buttons and the AI assistant will appear here.";
    }
    return;
  }
  if (empty) empty.hidden = true;

  host.innerHTML = list
    .map((l) => {
      const phone = String(l.phone || "").replace(/\D/g, "");
      const model = modelName(l.model);
      const status = STATUSES.some(([k]) => k === l.status) ? l.status : "new";
      const page = [l.source, l.page].filter(Boolean).join(" • ");
      return `<article class="alead" data-id="${esc(l.id)}">
        <div class="alead-top">
          <div>
            <h3>${esc(l.name)} <span class="apill apill-${status}">${esc((STATUSES.find(([k]) => k === status) || [, status])[1])}</span></h3>
            <p class="alead-sub">#${esc(l.id)} • ${esc(fmtDate(l.createdAt))}</p>
          </div>
          <div class="alead-contact">
            <a class="abtn abtn-call" href="tel:+91${esc(phone)}">${esc(l.phone)}</a>
            <a class="abtn abtn-wa" href="https://wa.me/91${esc(phone)}?text=${encodeURIComponent(`Namaste ${l.name.split(" ")[0]}, this is Ashish from Anand Hero MotoCorp, Hansdiha. You enquired about ${model || "a Hero two-wheeler"} on our website.`)}" target="_blank" rel="noopener">WhatsApp</a>
          </div>
        </div>
        <dl class="alead-meta">
          <div><dt>Looking for</dt><dd>${esc(INTENT_LABELS[l.intent] || l.intent || "—")}</dd></div>
          <div><dt>Model</dt><dd>${esc(model || "Not sure yet")}</dd></div>
          <div><dt>Source</dt><dd>${esc(page || "—")}</dd></div>
          ${l.message ? `<div class="alead-wide"><dt>Message</dt><dd>${esc(l.message)}</dd></div>` : ""}
        </dl>
        <div class="alead-actions">
          <label class="afield"><span>Status</span>
            <select data-status>${STATUSES.map(([k, v]) => `<option value="${k}"${k === status ? " selected" : ""}>${v}</option>`).join("")}</select>
          </label>
          <label class="afield afield-grow"><span>Internal note</span>
            <input type="text" data-note maxlength="300" placeholder="e.g. Called, coming tomorrow at 11 AM" value="${esc(l.notes || "")}">
          </label>
          <button class="abtn abtn-save" type="button" data-save>Save</button>
        </div>
      </article>`;
    })
    .join("");
}

/* ───────────── actions ───────────── */

async function load({ silent = false } = {}) {
  if (!state.token) return;
  if (!silent) {
    const host = $("#adminList");
    if (host && !state.leads.length) host.innerHTML = `<p class="admin-loading">Loading leads…</p>`;
  }
  try {
    const data = await api("/api/admin/leads");
    state.leads = Array.isArray(data.leads) ? data.leads : [];
    state.loadedAt = new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
    renderStats();
    renderList();
    showApp(true);
  } catch (err) {
    if (err.status === 401) {
      showApp(false);
      showLoginError("That token didn't work. Check ADMIN_TOKEN in your .env file.");
    } else if (!silent) {
      flash(err.message || "Couldn't load leads.", "error");
    }
  }
}

async function saveLead(article) {
  const id = article.dataset.id;
  const status = article.querySelector("[data-status]")?.value || "new";
  const notes = article.querySelector("[data-note]")?.value || "";
  const btn = article.querySelector("[data-save]");
  btn.disabled = true;
  btn.textContent = "Saving…";
  try {
    const data = await api(`/api/admin/leads/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ status, notes }),
    });
    const lead = data.lead || { ...state.leads.find((l) => l.id === id), status, notes };
    state.leads = state.leads.map((l) => (l.id === id ? lead : l));
    renderStats();
    renderList();
    flash(`Lead #${id} updated.`, "ok");
  } catch (err) {
    if (err.status === 401) {
      showApp(false);
      showLoginError("Session expired. Please enter the admin token again.");
    } else {
      flash(err.message || "Couldn't save that change.", "error");
      btn.disabled = false;
      btn.textContent = "Save";
    }
  }
}

function exportCsv() {
  const list = filtered();
  const cols = ["id", "createdAt", "name", "phone", "model", "intent", "message", "source", "page", "status", "notes"];
  const cell = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
  const csv = [cols.join(","), ...list.map((l) => cols.map((c) => cell(c === "model" ? modelName(l.model) || l.model : l[c])).join(","))].join("\r\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `anand-hero-leads-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function showApp(on) {
  const login = $("#adminLogin");
  const app = $("#adminApp");
  if (login) login.hidden = on;
  if (app) app.hidden = !on;
}

function showLoginError(msg) {
  const el = $("#adminLoginError");
  if (!el) return;
  el.textContent = msg || "";
  el.hidden = !msg;
}

/* ───────────── boot ───────────── */

function init() {
  const loginForm = $("#adminLoginForm");
  if (!loginForm) return;

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = $("#adminToken");
    const token = input.value.trim();
    if (!token) {
      showLoginError("Enter the admin token.");
      input.focus();
      return;
    }
    state.token = token;
    const btn = loginForm.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = "Checking…";
    showLoginError("");
    try {
      await api("/api/admin/leads");
      sessionStorage.setItem(TOKEN_KEY, token);
      await load();
    } catch (err) {
      state.token = "";
      if (err.status === 401) showLoginError("That token didn't work. Check ADMIN_TOKEN in your .env file (and restart the server after changing it).");
      else showLoginError(err.message || "Couldn't reach the server.");
    } finally {
      btn.disabled = false;
      btn.textContent = "Open leads inbox";
    }
  });

  $("#adminLogout")?.addEventListener("click", () => {
    sessionStorage.removeItem(TOKEN_KEY);
    state.token = "";
    state.leads = [];
    const input = $("#adminToken");
    if (input) input.value = "";
    showApp(false);
    showLoginError("");
  });

  $("#adminRefresh")?.addEventListener("click", () => load());
  $("#adminExport")?.addEventListener("click", exportCsv);

  const search = $("#adminSearch");
  search?.addEventListener("input", () => {
    state.search = search.value;
    renderList();
  });
  const statusSel = $("#adminStatus");
  statusSel?.addEventListener("change", () => {
    state.status = statusSel.value;
    renderList();
  });

  // row actions (event delegation)
  $("#adminList")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-save]");
    if (btn) saveLead(btn.closest(".alead"));
  });

  // restore session
  const saved = sessionStorage.getItem(TOKEN_KEY);
  if (saved) {
    state.token = saved;
    load();
  } else {
    showApp(false);
  }

  // gentle auto-refresh while the tab is visible
  setInterval(() => {
    if (state.token && document.visibilityState === "visible" && !document.hidden) load({ silent: true });
  }, 60000);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
