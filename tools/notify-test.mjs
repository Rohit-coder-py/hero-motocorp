#!/usr/bin/env node
/**
 * notify-test.mjs — offline unit checks for lib/notify.js.
 *   node tools/notify-test.mjs
 * Stubs global fetch so nothing leaves the machine; verifies text formatting,
 * channel detection, payload shapes and failure isolation.
 */
import assert from "node:assert/strict";
import { buildLeadNotification, configuredChannels, notifyLead } from "../lib/notify.js";

let passed = 0;
const failures = [];
const check = (cond, label, extra = "") => {
  if (cond) {
    passed++;
    console.log(`  ✓ ${label}`);
  } else {
    failures.push(label + (extra ? ` — ${extra}` : ""));
    console.log(`  ✗ ${label}${extra ? ` — ${extra}` : ""}`);
  }
};

const LEAD = {
  id: "LD-261225-ABCD",
  createdAt: "2026-12-25T04:15:00.000Z",
  name: "Rohit Jha",
  phone: "9876543210",
  model: "splendor-plus",
  intent: "test-ride",
  message: "Sunday morning",
  source: "modal-test-ride",
  page: "/models.html",
};

/* ── 1. message formatting ── */
{
  const n = buildLeadNotification(LEAD);
  check(n.title === "New lead: Rohit Jha — Hero Splendor Plus", "title includes name & model", n.title);
  check(n.text.includes("Name: Rohit Jha"), "text has name");
  check(n.text.includes("Phone: 9876543210"), "text has phone");
  check(n.text.includes("Looking for: Free test ride · Hero Splendor Plus"), "text has intent + model name", n.text);
  check(n.text.includes("Message: Sunday morning"), "text has message");
  check(n.text.includes("Time: 25 Dec 2026, 9:45 AM IST"), "time converted to IST", n.text);
  check(n.text.includes("Reply on WhatsApp: https://wa.me/919876543210"), "includes WhatsApp reply link");
  const minimal = buildLeadNotification({ name: "A B", phone: "9000000000", intent: "nonsense", model: "ghost" });
  check(minimal.text.includes("Looking for: nonsense · ghost") && !minimal.waLink === false, "unknown intent/model handled");
  check(!minimal.text.includes("Message:"), "empty message line omitted");
}

/* ── 2. channel detection ── */
{
  check(configuredChannels({}).length === 0, "no env → no channels");
  check(JSON.stringify(configuredChannels({ LEAD_WEBHOOK_URL: "https://x.test/hook" })) === '["webhook"]', "webhook detected");
  check(JSON.stringify(configuredChannels({ TELEGRAM_BOT_TOKEN: "123:abc", TELEGRAM_CHAT_ID: "42,43" })) === '["telegram"]', "telegram detected (multiple chat ids)");
  check(configuredChannels({ TELEGRAM_BOT_TOKEN: "123:abc" }).length === 0, "telegram needs both token and chat id");
  check(JSON.stringify(configuredChannels({ NTFY_TOPIC: "topic" })) === '["ntfy"]', "ntfy detected");
  check(JSON.stringify(configuredChannels({ RESEND_API_KEY: "re_x", NOTIFY_EMAIL: "a@b.c" })) === '["email"]', "email detected");
  check(configuredChannels({ RESEND_API_KEY: "re_x" }).length === 0, "email needs NOTIFY_EMAIL");
}

/* ── 3. payloads for each channel ── */
const realFetch = globalThis.fetch;
const calls = [];
let failUrl = "";
globalThis.fetch = async (url, options = {}) => {
  calls.push({ url: String(url), options });
  if (failUrl && String(url).includes(failUrl)) return new Response("boom", { status: 500 });
  return new Response("ok", { status: 200 });
};
try {
  calls.length = 0;
  await notifyLead({ LEAD_WEBHOOK_URL: "https://hooks.test/lead" }, LEAD);
  check(calls.length === 1 && calls[0].url === "https://hooks.test/lead", "webhook called once");
  const wh = JSON.parse(calls[0].options.body);
  check(wh.type === "lead.created" && wh.dealership === "Anand Hero MotoCorp" && wh.lead.id === LEAD.id, "webhook JSON shape unchanged");

  calls.length = 0;
  await notifyLead({ TELEGRAM_BOT_TOKEN: "123:abc", TELEGRAM_CHAT_ID: "42, -10099" }, LEAD);
  check(calls.length === 2, "telegram sends one message per chat id", String(calls.length));
  check(calls[0].url === "https://api.telegram.org/bot123:abc/sendMessage", "telegram URL uses bot token");
  const tg = JSON.parse(calls[0].options.body);
  check(tg.chat_id === "42" && tg.text.includes("Rohit Jha"), "telegram payload has chat_id + text");
  check(JSON.parse(calls[1].options.body).chat_id === "-10099", "second telegram chat id sent");

  calls.length = 0;
  await notifyLead({ NTFY_TOPIC: "my-secret-topic", NTFY_TOKEN: "tk_1" }, LEAD);
  check(calls.length === 1 && calls[0].url === "https://ntfy.sh/my-secret-topic", "ntfy URL built from topic");
  check(calls[0].options.headers.Authorization === "Bearer tk_1", "ntfy token sent as Bearer");
  check(/^=\?UTF-8\?B\?.+\?=$/.test(calls[0].options.headers.Title), "ntfy title is RFC 2047 encoded");
  check(calls[0].options.headers.Priority === "high" && calls[0].options.body.includes("Rohit Jha"), "ntfy priority + body");
  calls.length = 0;
  await notifyLead({ NTFY_TOPIC: "t", NTFY_URL: "https://ntfy.example.com/" }, LEAD);
  check(calls[0].url === "https://ntfy.example.com/t", "custom NTFY_URL supported");

  calls.length = 0;
  await notifyLead({ RESEND_API_KEY: "re_test", NOTIFY_EMAIL: "owner@example.com" }, LEAD);
  check(calls.length === 1 && calls[0].url === "https://api.resend.com/emails", "resend called");
  const mail = JSON.parse(calls[0].options.body);
  check(calls[0].options.headers.Authorization === "Bearer re_test", "resend bearer key");
  check(mail.to[0] === "owner@example.com" && mail.subject.includes("Rohit Jha"), "resend to + subject");
  check(mail.from.includes("onboarding@resend.dev"), "default resend sender");
  calls.length = 0;
  await notifyLead({ RESEND_API_KEY: "re_test", NOTIFY_EMAIL: "owner@example.com", NOTIFY_FROM: "Leads <leads@anandhero.in>" }, LEAD);
  check(JSON.parse(calls[0].options.body).from === "Leads <leads@anandhero.in>", "custom NOTIFY_FROM");

  // all channels at once + one failing should not reject
  calls.length = 0;
  failUrl = "api.telegram.org";
  const res = await notifyLead(
    { LEAD_WEBHOOK_URL: "https://hooks.test/lead", TELEGRAM_BOT_TOKEN: "1:x", TELEGRAM_CHAT_ID: "42", NTFY_TOPIC: "t", RESEND_API_KEY: "k", NOTIFY_EMAIL: "a@b.c" },
    LEAD
  );
  failUrl = "";
  check(res.ok === false && res.failed.includes("telegram") && res.sent.includes("webhook") && res.sent.includes("ntfy") && res.sent.includes("email"), "one failing channel doesn't block the others", JSON.stringify(res));
  check((await notifyLead({}, LEAD)).ok === true, "notifyLead with no channels is a no-op");

  // failing fetch (network error) is caught too
  globalThis.fetch = async () => {
    throw new Error("network down");
  };
  const res2 = await notifyLead({ NTFY_TOPIC: "t" }, LEAD);
  check(res2.ok === false && res2.failed[0] === "ntfy", "network errors are caught");
} finally {
  globalThis.fetch = realFetch;
}

console.log("\n──────────────────────────────────────────────");
if (failures.length) {
  console.log(`✗ ${failures.length} check(s) failed, ${passed} passed:`);
  for (const f of failures) console.log("   - " + f);
  process.exit(1);
}
console.log(`✓ All ${passed} notification checks passed.`);
