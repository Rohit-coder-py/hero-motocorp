/**
 * ═══════════════════════════════════════════════════════════════════
 *  lib/notify.js — new-lead notifications (shared by server.js & worker.js)
 * ═══════════════════════════════════════════════════════════════════
 *  Zero dependencies: works in Node 18+ and Cloudflare Workers
 *  (uses only fetch, AbortController, setTimeout).
 *
 *  Every channel is optional and independent. A channel is active when
 *  its variables are set (as Worker secrets on Cloudflare, or in .env
 *  for the local Node server):
 *
 *    LEAD_WEBHOOK_URL                         generic JSON webhook (Zapier/n8n/CRM)
 *    TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID    free instant Telegram message
 *    NTFY_TOPIC (+ NTFY_URL, NTFY_TOKEN)      free push notification via ntfy
 *    RESEND_API_KEY + NOTIFY_EMAIL            free email via Resend
 *      (+ optional NOTIFY_FROM, defaults to onboarding@resend.dev)
 *
 *  Failures are logged and never thrown, so lead saving is never blocked.
 *  Each request times out after 8 seconds.
 */

import siteConfig from "../public/site.config.js";
import models from "../public/data/models.js";

const TIMEOUT_MS = 8000;
const INTENT_LABELS = {
  "test-ride": "Free test ride",
  ev: "VIDA EV test ride",
  "best-price": "Best price & offers",
  finance: "EMI & finance",
  exchange: "Exchange old bike",
  callback: "Callback request",
  enquiry: "General enquiry",
};

const MODEL_NAMES = new Map(models.map((m) => [m.id, m.name]));
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/* ───────────────────────────── helpers ───────────────────────────── */

function val(env, key) {
  return String(env?.[key] ?? "").trim();
}

function list(env, key) {
  return val(env, key)
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function formatIST(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const ist = new Date(d.getTime() + 5.5 * 3600 * 1000);
  const h24 = ist.getUTCHours();
  const h12 = h24 % 12 || 12;
  const mm = String(ist.getUTCMinutes()).padStart(2, "0");
  return `${ist.getUTCDate()} ${MONTHS[ist.getUTCMonth()]} ${ist.getUTCFullYear()}, ${h12}:${mm} ${h24 >= 12 ? "PM" : "AM"} IST`;
}

/* ntfy requires header values to be ASCII; RFC 2047 encodes UTF-8 titles. */
function rfc2047(text) {
  try {
    const bytes = new TextEncoder().encode(text);
    let bin = "";
    for (const b of bytes) bin += String.fromCharCode(b);
    return `=?UTF-8?B?${btoa(bin)}?=`;
  } catch {
    return text.replace(/[^\x20-\x7E]/g, " ").replace(/\s+/g, " ").trim() || "New lead";
  }
}

/**
 * Build the human-readable notification text for a lead.
 * Exported so it can be unit-tested.
 */
export function buildLeadNotification(lead) {
  const dealership = siteConfig.dealership.name;
  const model = lead?.model ? MODEL_NAMES.get(lead.model) || lead.model : "";
  const intent = INTENT_LABELS[lead?.intent] || lead?.intent || "Enquiry";
  const want = [intent, model].filter(Boolean).join(" · ");
  const phone = String(lead?.phone || "").replace(/\D/g, "");
  const waLink = phone.length === 10 ? `https://wa.me/91${phone}` : "";

  const lines = [
    `Name: ${lead?.name || "—"}`,
    `Phone: ${lead?.phone || "—"}`,
    `Looking for: ${want || "—"}`,
  ];
  if (lead?.message) lines.push(`Message: ${lead.message}`);
  lines.push(`Source: ${[lead?.source, lead?.page].filter(Boolean).join(" · ") || "website"}`);
  lines.push(`Lead ID: ${lead?.id || "—"}`);
  if (lead?.createdAt) lines.push(`Time: ${formatIST(lead.createdAt)}`);
  if (waLink) lines.push(`Reply on WhatsApp: ${waLink}`);

  const title = `New lead: ${lead?.name || "Website enquiry"}${model ? ` — ${model}` : ""}`;
  const text = `🔔 ${dealership} — new website lead\n\n${lines.join("\n")}`;
  return { title, text, dealership, model, intent, want, waLink };
}

/** Names of channels that are configured in this environment. */
export function configuredChannels(env) {
  const channels = [];
  if (val(env, "LEAD_WEBHOOK_URL")) channels.push("webhook");
  if (val(env, "TELEGRAM_BOT_TOKEN") && list(env, "TELEGRAM_CHAT_ID").length) channels.push("telegram");
  if (val(env, "NTFY_TOPIC")) channels.push("ntfy");
  if (val(env, "RESEND_API_KEY") && list(env, "NOTIFY_EMAIL").length) channels.push("email");
  return channels;
}

async function post(url, options, label) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...options, signal: ctrl.signal });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`${label} responded ${res.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`);
    }
  } finally {
    clearTimeout(timer);
  }
}

/* ───────────────────────────── channels ───────────────────────────── */

async function sendWebhook(env, lead) {
  await post(
    val(env, "LEAD_WEBHOOK_URL"),
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "AnandHeroWebsite/1.0" },
      body: JSON.stringify({ type: "lead.created", dealership: siteConfig.dealership.name, lead }),
    },
    "Webhook"
  );
}

async function sendTelegram(env, lead) {
  const token = val(env, "TELEGRAM_BOT_TOKEN");
  const chats = list(env, "TELEGRAM_CHAT_ID");
  if (!token || !chats.length) return;
  const { text } = buildLeadNotification(lead);
  for (const chatId of chats) {
    await post(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          disable_web_page_preview: true,
          link_preview_options: { is_disabled: true },
        }),
      },
      "Telegram"
    );
  }
}

async function sendNtfy(env, lead) {
  const topic = val(env, "NTFY_TOPIC").replace(/^\/+|\/+$/g, "");
  if (!topic) return;
  const base = (val(env, "NTFY_URL") || "https://ntfy.sh").replace(/\/+$/, "");
  const token = val(env, "NTFY_TOKEN");
  const { title, text } = buildLeadNotification(lead);

  const headers = {
    "Content-Type": "text/plain; charset=utf-8",
    Title: rfc2047(title),
    Priority: "high",
    Tags: "bell",
    Click: `${siteConfig.url}/admin.html`,
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  await post(`${base}/${encodeURIComponent(topic)}`, { method: "POST", headers, body: text }, "ntfy");
}

async function sendEmail(env, lead) {
  const key = val(env, "RESEND_API_KEY");
  const to = list(env, "NOTIFY_EMAIL");
  if (!key || !to.length) return;
  const from = val(env, "NOTIFY_FROM") || `${siteConfig.dealership.name} Leads <onboarding@resend.dev>`;
  const { title, text } = buildLeadNotification(lead);

  await post(
    "https://api.resend.com/emails",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ from, to, subject: title, text }),
    },
    "Email (Resend)"
  );
}

/**
 * Send a new-lead alert to every configured channel in parallel.
 * Never throws. Returns { ok, sent: [channels], failed: [channels] }.
 */
export async function notifyLead(env, lead) {
  const jobs = [];
  const channels = configuredChannels(env);
  if (channels.includes("webhook")) jobs.push(["webhook", sendWebhook(env, lead)]);
  if (channels.includes("telegram")) jobs.push(["telegram", sendTelegram(env, lead)]);
  if (channels.includes("ntfy")) jobs.push(["ntfy", sendNtfy(env, lead)]);
  if (channels.includes("email")) jobs.push(["email", sendEmail(env, lead)]);
  if (!jobs.length) return { ok: true, sent: [], failed: [] };

  const results = await Promise.allSettled(jobs.map(([, promise]) => promise));
  const sent = [];
  const failed = [];
  results.forEach((r, i) => {
    const name = jobs[i][0];
    if (r.status === "fulfilled") {
      sent.push(name);
    } else {
      failed.push(name);
      const err = r.reason;
      const reason = err?.name === "AbortError" ? "timeout" : err?.message || String(err);
      console.error(`[notify] ${name} failed: ${reason}`);
    }
  });
  return { ok: failed.length === 0, sent, failed };
}

export default notifyLead;
