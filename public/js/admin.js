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

const ALERTS_KEY = "ah_admin_alerts";

function storedAlertsPref() {
  try {
    return localStorage.getItem(ALERTS_KEY) === "1";
  } catch {
    return false;
  }
}

const state = {
  token: "",
  leads: [],
  search: "",
  status: "all",
  loading: false,
  loadedAt: null,
  knownIds: null, // Set of lead ids seen so far (null until the first load completes)
  unseen: 0,
  alerts: storedAlertsPref(),
  pendingDeleteId: "",
  deletingId: "",
};
let baseTitle = "";

const TRASH_ICON =
  '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg>';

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
function flash(message, type = "ok", ms = 3200) {
  let el = $("#adminFlash");
  if (!el) return;
  el.textContent = message;
  el.dataset.type = type;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.hidden = true;
  }, ms);
}

/* ───────────── new-lead alerts (beep + desktop notification) ───────────── */

let audioCtx = null;

function unlockAudio() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  } catch {
    /* audio unsupported — alerts still work without sound */
  }
}

function beep() {
  try {
    unlockAudio();
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    [880, 1174.66].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const t = now + i * 0.19;
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  } catch {
    /* ignore */
  }
}

function updateAlertsButton() {
  const btn = $("#adminAlerts");
  const label = $("#adminAlertsLabel");
  if (label) label.textContent = state.alerts ? "Alerts: on" : "Alerts: off";
  if (btn) {
    btn.setAttribute("aria-pressed", state.alerts ? "true" : "false");
    btn.title = state.alerts
      ? "New-lead alerts are ON for this tab (beep + desktop notification)"
      : "Turn on a beep + desktop notification when a new lead arrives while this tab is open";
  }
}

function clearUnseen() {
  state.unseen = 0;
  if (baseTitle) document.title = baseTitle;
}

function announceNewLeads(fresh) {
  const first = fresh[0];
  const who = fresh.length === 1 ? `${first.name}${first.model ? " — " + modelName(first.model) : ""}` : `${fresh.length} new leads`;
  const intent = fresh.length === 1 && INTENT_LABELS[first.intent] ? ` · ${INTENT_LABELS[first.intent]}` : "";
  flash(`🔔 New lead: ${who}${intent}`, "ok", 8000);

  if (document.hidden) {
    state.unseen += fresh.length;
    document.title = `(${state.unseen}) ${baseTitle}`;
  }
  if (!state.alerts) return;

  beep();
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    const title = fresh.length === 1 ? `New lead — ${first.name}` : `${fresh.length} new leads on the website`;
    const body = fresh
      .slice(0, 3)
      .map((l) => [l.name, modelName(l.model), INTENT_LABELS[l.intent], l.phone].filter(Boolean).join(" • "))
      .join("\n");
    const n = new Notification(title, { body, tag: "anand-hero-lead-" + first.id });
    n.onclick = () => {
      try {
        window.focus();
        n.close();
      } catch {
        /* ignore */
      }
    };
  } catch {
    /* some mobile browsers need a service worker — the beep + banner still show */
  }
}

async function toggleAlerts() {
  unlockAudio();
  if (state.alerts) {
    state.alerts = false;
    try {
      localStorage.setItem(ALERTS_KEY, "0");
    } catch {
      /* ignore */
    }
    updateAlertsButton();
    flash("New-lead alerts turned off.", "ok");
    return;
  }
  state.alerts = true;
  try {
    localStorage.setItem(ALERTS_KEY, "1");
  } catch {
    /* ignore */
  }
  let note = "Alerts on — this tab will beep and show a desktop notification when a new lead arrives. Keep it open to get alerts.";
  if ("Notification" in window) {
    if (Notification.permission === "default") {
      try {
        const perm = await Notification.requestPermission();
        note =
          perm === "granted"
            ? "Alerts on — you'll get a beep + desktop notification for each new lead while this tab is open."
            : "Alerts on in this tab (beep + banner). Allow notifications for this site in browser settings to also get desktop pop-ups.";
      } catch {
        /* ignore */
      }
    } else if (Notification.permission === "denied") {
      note = "Alerts on in this tab (beep + banner). Desktop notifications are blocked for this site — allow them in browser settings to get pop-ups too.";
    }
  } else {
    note = "Alerts on in this tab (beep + banner). This browser doesn't support desktop notifications.";
  }
  updateAlertsButton();
  flash(note, "ok", 6500);
  beep();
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
      const confirming = state.pendingDeleteId === l.id;
      const deleting = state.deletingId === l.id;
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
          ${
            confirming
              ? ""
              : `<button class="abtn abtn-delete" type="button" data-delete aria-label="Delete enquiry from ${esc(l.name)}" title="Delete this enquiry permanently">${TRASH_ICON}<span>Delete</span></button>`
          }
        </div>
        ${
          confirming
            ? `<div class="alead-confirm" role="alertdialog" aria-label="Confirm delete">
                <p><strong>Delete this enquiry permanently?</strong> This removes ${esc(l.name)}${l.phone ? ` (${esc(l.phone)})` : ""} and can&rsquo;t be undone.</p>
                <div class="alead-confirm-btns">
                  <button class="abtn abtn-ghost" type="button" data-cancel-delete${deleting ? " disabled" : ""}>Cancel</button>
                  <button class="abtn abtn-danger" type="button" data-confirm-delete${deleting ? " disabled" : ""}>${deleting ? "Deleting…" : "Yes, delete"}</button>
                </div>
              </div>`
            : ""
        }
      </article>`;
    })
    .join("");
}

/* ───────────── actions ───────────── */

async function load({ silent = false } = {}) {
  if (!state.token || state.loading) return;
  state.loading = true;
  if (!silent) {
    const host = $("#adminList");
    if (host && !state.leads.length) host.innerHTML = `<p class="admin-loading">Loading leads…</p>`;
  }
  try {
    const data = await api("/api/admin/leads");
    const leads = Array.isArray(data.leads) ? data.leads : [];
    const fresh = [];
    if (state.knownIds) {
      for (const l of leads) if (!state.knownIds.has(l.id)) fresh.push(l);
    } else {
      state.knownIds = new Set();
    }
    for (const l of leads) state.knownIds.add(l.id);
    state.leads = leads;
    if (state.pendingDeleteId && !leads.some((l) => l.id === state.pendingDeleteId)) state.pendingDeleteId = "";
    state.loadedAt = new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
    renderStats();
    renderList();
    showApp(true);
    if (fresh.length) announceNewLeads(fresh);
  } catch (err) {
    if (err.status === 401) {
      showApp(false);
      showLoginError("That token didn't work. On the live Cloudflare site use the ADMIN_TOKEN Worker secret; locally use ADMIN_TOKEN from .env.");
    } else if (!silent) {
      flash(err.message || "Couldn't load leads.", "error");
    }
  } finally {
    state.loading = false;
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

function askDelete(article) {
  if (!article || state.deletingId) return;
  state.pendingDeleteId = article.dataset.id || "";
  renderList();
  $("[data-cancel-delete]")?.focus();
}

function cancelDelete() {
  if (state.deletingId) return;
  const id = state.pendingDeleteId;
  state.pendingDeleteId = "";
  renderList();
  $$(".alead")
    .find((a) => a.dataset.id === id)
    ?.querySelector("[data-delete]")
    ?.focus();
}

async function deleteLead(article) {
  const id = article?.dataset.id;
  if (!id || state.deletingId) return;
  const lead = state.leads.find((l) => l.id === id);
  state.deletingId = id;
  const confirmBtn = article.querySelector("[data-confirm-delete]");
  const cancelBtn = article.querySelector("[data-cancel-delete]");
  if (confirmBtn) {
    confirmBtn.disabled = true;
    confirmBtn.textContent = "Deleting…";
  }
  if (cancelBtn) cancelBtn.disabled = true;
  try {
    await api(`/api/admin/leads/${encodeURIComponent(id)}`, { method: "DELETE" });
    state.leads = state.leads.filter((l) => l.id !== id);
    state.knownIds?.delete(id);
    if (state.pendingDeleteId === id) state.pendingDeleteId = "";
    renderStats();
    renderList();
    flash(`Enquiry from ${lead?.name || id} deleted.`, "ok");
  } catch (err) {
    if (err.status === 401) {
      state.pendingDeleteId = "";
      showApp(false);
      showLoginError("Session expired. Please enter the admin token again.");
    } else if (err.status === 404) {
      state.leads = state.leads.filter((l) => l.id !== id);
      state.knownIds?.delete(id);
      if (state.pendingDeleteId === id) state.pendingDeleteId = "";
      renderStats();
      renderList();
      flash("That enquiry was already deleted.", "ok");
    } else {
      flash(err.message || "Couldn't delete that enquiry.", "error");
      if (confirmBtn) {
        confirmBtn.disabled = false;
        confirmBtn.textContent = "Yes, delete";
      }
      if (cancelBtn) cancelBtn.disabled = false;
    }
  } finally {
    state.deletingId = "";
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
  baseTitle = document.title || "Leads inbox";
  updateAlertsButton();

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
    unlockAudio();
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
      if (err.status === 401) showLoginError("That token didn't work. On the live Cloudflare site use the ADMIN_TOKEN Worker secret. Locally, use ADMIN_TOKEN from .env and restart the server after changing it.");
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
    state.knownIds = null;
    state.pendingDeleteId = "";
    state.deletingId = "";
    clearUnseen();
    const input = $("#adminToken");
    if (input) input.value = "";
    showApp(false);
    showLoginError("");
  });

  $("#adminAlerts")?.addEventListener("click", toggleAlerts);
  $("#adminRefresh")?.addEventListener("click", () => load());
  $("#adminExport")?.addEventListener("click", exportCsv);

  const search = $("#adminSearch");
  search?.addEventListener("input", () => {
    state.search = search.value;
    state.pendingDeleteId = "";
    renderList();
  });
  const statusSel = $("#adminStatus");
  statusSel?.addEventListener("change", () => {
    state.status = statusSel.value;
    state.pendingDeleteId = "";
    renderList();
  });

  // row actions (event delegation)
  $("#adminList")?.addEventListener("click", (e) => {
    const saveBtn = e.target.closest("[data-save]");
    if (saveBtn) {
      saveLead(saveBtn.closest(".alead"));
      return;
    }
    const deleteBtn = e.target.closest("[data-delete]");
    if (deleteBtn) {
      askDelete(deleteBtn.closest(".alead"));
      return;
    }
    if (e.target.closest("[data-cancel-delete]")) {
      cancelDelete();
      return;
    }
    const confirmBtn = e.target.closest("[data-confirm-delete]");
    if (confirmBtn) deleteLead(confirmBtn.closest(".alead"));
  });

  // restore session
  const saved = sessionStorage.getItem(TOKEN_KEY);
  if (saved) {
    state.token = saved;
    load();
  } else {
    showApp(false);
  }

  // auto-refresh while the tab is visible (20s) + immediate refresh on focus
  setInterval(() => {
    if (state.token && document.visibilityState === "visible" && !document.hidden) load({ silent: true });
  }, 20000);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    clearUnseen();
    if (state.token) load({ silent: true });
  });
  window.addEventListener("focus", () => {
    clearUnseen();
    if (state.token) load({ silent: true });
  });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();
