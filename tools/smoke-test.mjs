#!/usr/bin/env node
/**
 * smoke-test.mjs — end-to-end checks against a real server process.
 *   npm test
 * Starts server.js on a free port with a throwaway DATA_DIR, checks pages,
 * static assets, JSON-LD, links, chat, leads validation, honeypot, admin
 * auth + updates, and cleans up afterwards.
 */
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdtemp, readFile, rm, readdir } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PUBLIC = path.join(ROOT, "public");
const TOKEN = "smoke-test-admin-token-" + Math.random().toString(36).slice(2);

let passed = 0;
const failures = [];
function check(cond, label, extra = "") {
  if (cond) {
    passed++;
    console.log(`  ✓ ${label}`);
  } else {
    failures.push(label + (extra ? ` — ${extra}` : ""));
    console.log(`  ✗ ${label}${extra ? ` — ${extra}` : ""}`);
  }
}

const freePort = () =>
  new Promise((resolve, reject) => {
    const srv = createServer();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const dataDir = await mkdtemp(path.join(os.tmpdir(), "anand-hero-smoke-"));
const port = await freePort();
const base = `http://127.0.0.1:${port}`;

console.log(`\nStarting server on ${base} (data: ${dataDir})`);
const child = spawn(process.execPath, [path.join(ROOT, "server.js")], {
  cwd: ROOT,
  env: {
    ...process.env,
    PORT: String(port),
    HOST: "127.0.0.1",
    DATA_DIR: dataDir,
    ADMIN_TOKEN: TOKEN,
    LLM_API_KEY: "",
    GOOGLE_API_KEY: "",
    GROQ_API_KEY: "",
    LEAD_WEBHOOK_URL: "",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
let serverOutput = "";
child.stdout.on("data", (d) => (serverOutput += d.toString()));
child.stderr.on("data", (d) => (serverOutput += d.toString()));

async function waitForServer() {
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch(base + "/api/health");
      if (res.ok) return true;
    } catch {
      /* not ready */
    }
    await sleep(150);
  }
  return false;
}

function failEarly(msg) {
  console.error("\n" + msg);
  console.error("Server output:\n" + serverOutput.slice(-2500));
  child.kill();
  process.exit(1);
}

try {
  if (!(await waitForServer())) failEarly("Server did not become ready in time.");

  /* ── 1. pages ── */
  console.log("\n[1] Pages");
  const pages = ["/", "/models.html", "/electric.html", "/finance.html", "/about.html", "/contact.html", "/privacy.html", "/terms.html"];
  const htmlCache = {};
  for (const p of pages) {
    const res = await fetch(base + p);
    const html = await res.text();
    htmlCache[p] = html;
    check(res.status === 200, `GET ${p} → 200`, `got ${res.status}`);
    check(/<title>[^<]{10,}<\/title>/.test(html), `${p} has a <title>`);
    check(/<meta name="description" content="[^"]{50,}"/.test(html), `${p} has a meta description`);
    check(html.includes('rel="canonical"'), `${p} has canonical`);
    check(html.includes('id="siteHeader"') && html.includes("site-footer"), `${p} has header & footer`);
    check(html.includes('id="leadModal"') && html.includes('id="modelModal"'), `${p} has modals`);
    check(!/\bundefined\b|\bNaN\b|\[object Object\]/.test(html), `${p} has no undefined/NaN/[object Object]`);
    check(res.headers.get("content-security-policy")?.includes("default-src 'self'"), `${p} sends CSP header`);
    check(res.headers.get("x-content-type-options") === "nosniff", `${p} sends nosniff`);
  }

  // clean URLs
  for (const [clean, file] of [["/models", "/models.html"], ["/electric", "/electric.html"], ["/finance", "/finance.html"], ["/contact", "/contact.html"], ["/about", "/about.html"]]) {
    const res = await fetch(base + clean);
    check(res.status === 200, `Clean URL ${clean} → 200`, `got ${res.status}`);
  }
  {
    const res = await fetch(base + "/index.html", { redirect: "manual" });
    check(res.status === 301 && res.headers.get("location") === "/", "/index.html redirects to /");
  }
  {
    const res = await fetch(base + "/this-page-does-not-exist");
    const body = await res.text();
    check(res.status === 404 && body.includes("This road doesn't exist"), "Unknown page → 404 page");
  }
  {
    const res = await fetch(base + "/admin.html");
    const html = await res.text();
    check(res.status === 200 && html.includes("noindex"), "/admin.html → 200 and noindex");
    check(!html.includes('id="chatFab"') && !html.includes("/js/app.js"), "/admin.html has no chat widget/app.js");
  }
  {
    const res = await fetch(base + "/admin");
    check(res.status === 200, "Clean URL /admin → 200");
  }

  /* ── 2. assets & links ── */
  console.log("\n[2] Assets, links & structured data");
  {
    const res = await fetch(base + "/", { headers: { "Accept-Encoding": "gzip" } });
    await res.arrayBuffer();
    check(res.headers.get("content-encoding") === "gzip", "HTML is served gzip-compressed");
    const etag = res.headers.get("etag");
    check(Boolean(etag), "HTML has an ETag");
    if (etag) {
      const res2 = await fetch(base + "/", { headers: { "If-None-Match": etag } });
      check(res2.status === 304, "Conditional request → 304");
    }
  }
  {
    const res = await fetch(base + "/models.html");
    await res.arrayBuffer();
    // fetch auto-decompresses; just verify encoded response is smaller than raw
    const raw = htmlCache["/models.html"].length;
    check(raw > 10000, "models.html is non-trivial");
  }

  const linkTargets = new Set();
  for (const [p, html] of Object.entries(htmlCache)) {
    for (const m of html.matchAll(/(?:href|src)="(\/[^"#?]*)(?:[?#][^"]*)?"/g)) {
      const target = m[1];
      if (target.startsWith("/api/")) continue;
      linkTargets.add(target);
    }
  }
  let brokenLinks = [];
  for (const t of linkTargets) {
    const res = await fetch(base + t, { method: "GET" });
    if (res.status !== 200) brokenLinks.push(`${t} (${res.status})`);
    await res.arrayBuffer();
  }
  check(brokenLinks.length === 0, `All ${linkTargets.size} internal href/src targets resolve`, brokenLinks.slice(0, 8).join(", "));

  // every image referenced by the catalogue exists
  {
    const { default: models } = await import("../public/data/models.js");
    let bad = [];
    for (const m of models) {
      const res = await fetch(base + m.image);
      if (res.status !== 200) bad.push(m.image);
      await res.arrayBuffer();
    }
    check(bad.length === 0, `All ${models.length} model images resolve`, bad.join(", "));
  }

  // JSON-LD parses and contains expected types
  for (const p of ["/", "/models.html", "/electric.html", "/finance.html", "/about.html", "/contact.html"]) {
    const blocks = [...htmlCache[p].matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    let parsed = [];
    try {
      parsed = blocks.map((b) => JSON.parse(b));
    } catch (e) {
      check(false, `${p} JSON-LD parses`, e.message);
      continue;
    }
    const types = parsed.flatMap((x) => (Array.isArray(x) ? x : [x])).map((x) => x["@type"]);
    check(parsed.length >= 2 && types.includes("AutoDealer"), `${p} has valid JSON-LD (${types.join(", ")})`);
    if (p === "/") check(types.includes("FAQPage") && types.includes("WebSite"), "home JSON-LD includes FAQPage + WebSite");
    if (p === "/electric.html") check(types.includes("FAQPage"), "electric JSON-LD includes FAQPage");
    if (p === "/finance.html") check(types.includes("FAQPage"), "finance JSON-LD includes FAQPage");
  }
  check(!/aggregateRating/.test(htmlCache["/"]), "home does NOT publish sample reviews as aggregateRating");

  // sample-review disclaimer visible on home
  check(htmlCache["/"].includes("sample placeholders"), "home visibly flags sample reviews");
  check(htmlCache["/"].includes("Hero Honda"), "home mentions Hero Honda legacy");

  // static files
  for (const f of ["/robots.txt", "/sitemap.xml", "/llms.txt", "/manifest.webmanifest", "/assets/hero-logo.png", "/assets/ashish-avatar.svg", "/assets/favicon.svg", "/css/admin.css", "/js/boot.js", "/js/calc.js", "/js/admin.js"]) {
    const res = await fetch(base + f);
    check(res.status === 200, `Static ${f} → 200`, `got ${res.status}`);
    await res.arrayBuffer();
  }
  {
    const robots = await (await fetch(base + "/robots.txt")).text();
    check(robots.includes("Disallow: /admin.html") && robots.includes("Sitemap:"), "robots.txt disallows admin + lists sitemap");
    const sitemap = await (await fetch(base + "/sitemap.xml")).text();
    check(sitemap.includes("/electric.html") && !sitemap.includes("/admin"), "sitemap includes public pages, excludes admin");
  }

  /* ── 3. security / traversal ── */
  console.log("\n[3] Security basics");
  for (const bad of ["/..%2fpackage.json", "/..%2f.env", "/%2e%2e/server.js", "/assets/../../server.js", "/.env", "/data/../server.js"]) {
    const res = await fetch(base + bad);
    const body = await res.text();
    check(res.status === 404 || res.status === 400, `Traversal blocked: ${bad} → ${res.status}`);
    check(!body.includes("ADMIN_TOKEN") && !body.includes("createServer"), `No file leak for ${bad}`);
  }
  {
    const res = await fetch(base + "/api/nope");
    check(res.status === 404, "Unknown API route → 404");
  }
  {
    const res = await fetch(base + "/api/leads", { method: "GET" });
    check(res.status === 405, "GET /api/leads → 405");
  }

  /* ── 4. chat ── */
  console.log("\n[4] AI chat API");
  const postJson = (p, body, headers = {}) =>
    fetch(base + p, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });

  {
    const res = await postJson("/api/chat", { messages: [{ role: "user", content: "Best bike under 80000" }] });
    const data = await res.json();
    check(res.status === 200 && data.ok === true, "chat budget query → 200");
    check(data.source === "local", "chat uses built-in brain when no LLM key", `source=${data.source}`);
    check(/splendor/i.test(data.reply), "chat reply recommends Splendor");
    check(Array.isArray(data.actions) && data.actions.length > 0, "chat reply includes action buttons");
    check(data.intent === "budget", "chat returns intent=budget", `got ${data.intent}`);
  }
  {
    const res = await postJson("/api/chat", { messages: [{ role: "user", content: "I want to book a test ride for the Xtreme 125R" }] });
    const data = await res.json();
    check(res.status === 200 && data.intent === "test_ride", "chat test-ride query → intent test_ride", `intent=${data.intent}`);
    check(Array.isArray(data.modelIds) && data.modelIds.includes("xtreme-125r"), "chat detects Xtreme 125R");
  }
  {
    const res = await postJson("/api/chat", { messages: [{ role: "user", content: "Where is your showroom?" }] });
    const data = await res.json();
    check(res.status === 200 && /Hansdiha/i.test(data.reply), "chat location answer mentions Hansdiha");
  }
  {
    const res = await postJson("/api/chat", { messages: [] });
    check(res.status === 400, "chat with empty messages → 400");
  }
  {
    const res = await postJson("/api/chat", { messages: [{ role: "assistant", content: "hi" }] });
    check(res.status === 400, "chat ending with assistant message → 400");
  }
  {
    const res = await fetch(base + "/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{not json" });
    check(res.status === 400, "chat with invalid JSON → 400");
  }

  /* ── 5. leads ── */
  console.log("\n[5] Leads API");
  const leadOk = {
    name: "Test Riders",
    phone: "+91 98765 43210",
    model: "splendor-plus",
    intent: "test-ride",
    message: "Free on Saturday morning",
    source: "smoke-test",
    page: "/",
  };
  {
    const res = await postJson("/api/leads", { ...leadOk, name: "A", phone: "12345" });
    const data = await res.json();
    check(res.status === 400 && data.fields?.name && data.fields?.phone, "invalid lead → 400 with field errors");
    check(!existsSync(path.join(dataDir, "leads.json")), "invalid lead is not stored");
  }
  {
    const res = await postJson("/api/leads", { ...leadOk, company: "I am a bot" });
    const data = await res.json();
    check(res.status === 200 && data.id === "OK", "honeypot lead → fake success");
    check(!existsSync(path.join(dataDir, "leads.json")), "honeypot lead is not stored");
  }
  {
    const res = await postJson("/api/leads", { ...leadOk, phone: "098765-43210" });
    const data = await res.json();
    check(res.status === 201 && /^LD-\d{6}-[A-F0-9]{4}$/.test(data.id), "valid lead → 201 with LD id", JSON.stringify(data));
  }
  {
    const res = await postJson("/api/leads", {
      name: "Sunita Devi",
      phone: "9123456780",
      model: "vida-vx2-plus",
      intent: "ev",
      message: "Interested in electric <script>alert(1)</script>",
      source: "smoke-test",
      page: "/electric.html",
    });
    const data = await res.json();
    check(res.status === 201 && data.ok, "second valid lead (EV) → 201");
  }
  {
    const raw = await readFile(path.join(dataDir, "leads.json"), "utf8");
    const stored = JSON.parse(raw);
    check(Array.isArray(stored) && stored.length === 2, "leads.json contains exactly 2 leads");
    check(stored[0].phone === "9876543210", "phone stored as normalised 10 digits", stored[0].phone);
    check(stored[0].status === "new" && stored[0].notes === "", "new lead defaults to status new");
    check(String(stored[1].message).includes("<script>"), "message stored verbatim as text (escaped at render)");
  }
  {
    const res = await postJson("/api/leads", { ...leadOk, intent: "hack", model: "unknown-model", name: "  " });
    const data = await res.json();
    check(res.status === 400 && data.fields?.name, "whitespace name rejected");
  }

  /* ── 6. admin ── */
  console.log("\n[6] Admin API");
  {
    const res = await fetch(base + "/api/admin/leads");
    check(res.status === 401, "admin without token → 401");
  }
  {
    const res = await fetch(base + "/api/admin/leads", { headers: { Authorization: "Bearer wrong-token" } });
    check(res.status === 401, "admin with wrong token → 401");
  }
  let firstId = "";
  {
    const res = await fetch(base + "/api/admin/leads", { headers: { Authorization: "Bearer " + TOKEN } });
    const data = await res.json();
    check(res.status === 200 && data.leads?.length === 2, "admin with token → 200, 2 leads");
    check(data.stats?.total === 2 && data.stats?.byStatus?.new === 2, "admin stats correct");
    check(data.leads[0].createdAt >= data.leads[1].createdAt, "leads sorted newest first");
    firstId = data.leads[0].id;
  }
  {
    const res = await fetch(`${base}/api/admin/leads/${firstId}`, {
      method: "PATCH",
      headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
      body: JSON.stringify({ status: "contacted", notes: "Called, coming Sunday" }),
    });
    const data = await res.json();
    check(res.status === 200 && data.lead?.status === "contacted" && data.lead?.notes === "Called, coming Sunday", "PATCH lead status + notes works");
  }
  {
    const res = await fetch(`${base}/api/admin/leads/${firstId}`, {
      method: "PATCH",
      headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
      body: JSON.stringify({ status: "bogus" }),
    });
    check(res.status === 400, "PATCH with unknown status → 400");
  }
  {
    const res = await fetch(`${base}/api/admin/leads/LD-000000-XXXX`, {
      method: "PATCH",
      headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
      body: JSON.stringify({ status: "won" }),
    });
    check(res.status === 404, "PATCH unknown lead → 404");
  }
  {
    const stored = JSON.parse(await readFile(path.join(dataDir, "leads.json"), "utf8"));
    const updated = stored.find((l) => l.id === firstId);
    check(updated.status === "contacted" && updated.updatedAt, "PATCH persisted to leads.json");
  }
  {
    const res = await fetch(base + "/api/admin/leads", { headers: { Authorization: "Bearer " + TOKEN } });
    const data = await res.json();
    check(data.stats.byStatus.contacted === 1 && data.stats.byStatus.new === 1, "stats update after PATCH");
  }
  {
    const res = await fetch(`${base}/api/admin/leads/${firstId}`, { method: "DELETE" });
    check(res.status === 401, "DELETE without token → 401");
  }
  {
    const res = await fetch(`${base}/api/admin/leads/${firstId}`, {
      method: "PUT",
      headers: { Authorization: "Bearer " + TOKEN, "Content-Type": "application/json" },
      body: JSON.stringify({ status: "won" }),
    });
    const allow = res.headers.get("allow") || "";
    check(res.status === 405 && allow.includes("PATCH") && allow.includes("DELETE"), "PUT lead → 405 with Allow: PATCH, DELETE");
  }
  {
    const res = await fetch(`${base}/api/admin/leads/LD-000000-XXXX`, { method: "DELETE", headers: { Authorization: "Bearer " + TOKEN } });
    check(res.status === 404, "DELETE unknown lead → 404");
  }
  {
    const res = await fetch(`${base}/api/admin/leads/${firstId}`, { method: "DELETE", headers: { Authorization: "Bearer " + TOKEN } });
    const data = await res.json();
    check(res.status === 200 && data.ok === true && data.id === firstId, "DELETE lead → 200");
  }
  {
    const res = await fetch(`${base}/api/admin/leads/${firstId}`, { method: "DELETE", headers: { Authorization: "Bearer " + TOKEN } });
    check(res.status === 404, "DELETE already-deleted lead → 404");
  }
  {
    const stored = JSON.parse(await readFile(path.join(dataDir, "leads.json"), "utf8"));
    check(stored.length === 1 && !stored.some((l) => l.id === firstId), "Deleted lead removed from leads.json");
  }
  {
    const res = await fetch(base + "/api/admin/leads", { headers: { Authorization: "Bearer " + TOKEN } });
    const data = await res.json();
    check(data.total === 1 && data.count === 1 && data.leads?.length === 1 && data.leads[0].id !== firstId, "admin list returns 1 lead after DELETE");
    check(data.stats?.total === 1 && data.stats?.byStatus?.new === 1 && data.stats?.byStatus?.contacted === 0, "stats update after DELETE", JSON.stringify(data.stats));
  }

  /* ── 7. rate limit (leads: 10 / 10 min) ── */
  console.log("\n[7] Rate limiting");
  let hit429 = false;
  for (let i = 0; i < 12; i++) {
    const res = await postJson("/api/leads", { name: "Rate Tester", phone: "90000000" + String(10 + i), intent: "enquiry" });
    await res.arrayBuffer();
    if (res.status === 429) {
      hit429 = true;
      check(Boolean(res.headers.get("retry-after")), "429 includes Retry-After");
      break;
    }
  }
  check(hit429, "lead rate limit kicks in after repeated submissions");
} catch (err) {
  failures.push("Unexpected error: " + (err && err.stack ? err.stack : String(err)));
  console.error(err);
} finally {
  child.kill();
  await sleep(250);
  await rm(dataDir, { recursive: true, force: true }).catch(() => {});
}

console.log("\n──────────────────────────────────────────────");
if (failures.length) {
  console.log(`✗ ${failures.length} check(s) failed, ${passed} passed:`);
  for (const f of failures) console.log("   - " + f);
  console.log("\nServer output (tail):\n" + serverOutput.split("\n").slice(-15).join("\n"));
  process.exit(1);
} else {
  console.log(`✓ All ${passed} checks passed.`);
  process.exit(0);
}
