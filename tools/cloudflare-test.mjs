#!/usr/bin/env node
/**
 * cloudflare-test.mjs — end-to-end checks for the Cloudflare Worker build.
 *   npm run test:cf
 *
 * Starts `wrangler dev --local` (real workerd runtime + local D1, no
 * Cloudflare account needed) on a free port with a throwaway persist dir,
 * then checks static assets, _headers, routing, chat, leads, admin and
 * rate limiting — the same surface as smoke-test.mjs (which tests server.js).
 */
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const WRANGLER_BIN = path.join(ROOT, "node_modules", "wrangler", "bin", "wrangler.js");
const TOKEN = "cf-test-admin-token-" + Math.random().toString(36).slice(2);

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

if (!existsSync(WRANGLER_BIN)) {
  console.error("\nWrangler is not installed. Run `npm install` first (it is a devDependency).\n");
  process.exit(1);
}

const stateDir = await mkdtemp(path.join(os.tmpdir(), "anand-hero-cf-"));
const port = await freePort();
const base = `http://127.0.0.1:${port}`;

console.log(`\nStarting Cloudflare Worker locally (wrangler dev --local) on ${base}`);
const child = spawn(
  process.execPath,
  [
    WRANGLER_BIN,
    "dev",
    "--local",
    "--ip", "127.0.0.1",
    "--port", String(port),
    "--inspector-port", "0",
    "--persist-to", stateDir,
    "--var", `ADMIN_TOKEN:${TOKEN}`,
    "--log-level", "error",
    "--show-interactive-dev-session=false",
  ],
  {
    cwd: ROOT,
    env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1", NO_COLOR: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  }
);
let workerOutput = "";
child.stdout.on("data", (d) => (workerOutput += d.toString()));
child.stderr.on("data", (d) => (workerOutput += d.toString()));

async function waitForWorker() {
  for (let i = 0; i < 240; i++) {
    if (child.exitCode !== null) return false;
    try {
      const res = await fetch(base + "/api/health");
      if (res.ok) return true;
    } catch {
      /* not ready */
    }
    await sleep(250);
  }
  return false;
}

function killTree() {
  return new Promise((resolve) => {
    if (process.platform === "win32") {
      const k = spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      k.on("exit", () => resolve());
      k.on("error", () => resolve());
    } else {
      try {
        process.kill(-child.pid, "SIGKILL");
      } catch {
        try {
          child.kill("SIGKILL");
        } catch {
          /* ignore */
        }
      }
      resolve();
    }
  });
}

const api = async (p, { method = "GET", token, body, headers = {}, redirect = "follow" } = {}) => {
  const res = await fetch(base + p, {
    method,
    redirect,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  const raw = await res.text();
  let data = null;
  try {
    data = JSON.parse(raw);
  } catch {
    /* non-JSON */
  }
  return { res, raw, data, status: res.status, headers: res.headers };
};

let exitCode = 0;
try {
  if (!(await waitForWorker())) {
    console.error("\nWorker did not become ready in time.\nOutput:\n" + workerOutput.slice(-3000));
    await killTree();
    process.exit(1);
  }

  /* ── 1. static assets + _headers ── */
  console.log("\n[1] Static pages, assets & headers");
  const pages = ["/", "/models.html", "/electric.html", "/finance.html", "/about.html", "/contact.html", "/privacy.html", "/terms.html"];
  for (const p of pages) {
    const r = await api(p);
    const html = r.raw;
    check(r.status === 200, `GET ${p} → 200`, `got ${r.status}`);
    check(/<title>[^<]{10,}<\/title>/.test(html), `${p} has a <title>`);
    check(/<meta name="description" content="[^"]{50,}"/.test(html), `${p} has a meta description`);
    check(html.includes('rel="canonical"'), `${p} has canonical`);
    check(html.includes('id="siteHeader"') && html.includes("site-footer"), `${p} has header & footer`);
    check(!/\bundefined\b|\bNaN\b|\[object Object\]/.test(html), `${p} has no undefined/NaN/[object Object]`);
    check((r.headers.get("content-security-policy") || "").includes("default-src 'self'"), `${p} sends CSP (_headers)`);
    check(r.headers.get("x-content-type-options") === "nosniff", `${p} sends nosniff`);
    check(r.headers.get("x-frame-options") === "SAMEORIGIN", `${p} sends X-Frame-Options`);
  }
  {
    const r = await api("/models.html", { redirect: "manual" });
    check(r.status === 200, "/models.html is served directly (no redirect)", `got ${r.status}`);
    const r2 = await api("/index.html", { redirect: "manual" });
    check([301, 302, 307, 308].includes(r2.status) && (r2.headers.get("location") || "").replace(/^https?:\/\/[^/]+/, "") === "/", "/index.html redirects to /", `${r2.status} ${r2.headers.get("location")}`);
    const r3 = await api("/this-page-does-not-exist");
    check(r3.status === 404 && r3.raw.includes("This road doesn't exist"), "Unknown page → 404 page");
    const r4 = await api("/api/nope");
    check(r4.status === 404 && r4.data?.ok === false, "Unknown /api route → JSON 404");
    const r5 = await api("/_headers");
    check(r5.status === 404, "_headers file is not publicly served");
    const r6 = await api("/admin.html");
    check(r6.status === 200 && r6.raw.includes("noindex"), "/admin.html → 200 & noindex");
    check((r6.headers.get("x-robots-tag") || "").includes("noindex"), "/admin.html sends X-Robots-Tag: noindex");
    check(r6.raw.includes('id="adminAlerts"'), "/admin.html has the alerts toggle");
    const r7 = await api("/css/base.css");
    check(r7.status === 200 && (r7.headers.get("content-type") || "").includes("text/css"), "CSS asset served with text/css");
    check((r7.headers.get("cache-control") || "").includes("max-age=3600"), "CSS asset has cache header from _headers");
    const r8 = await api("/js/app.js");
    check(r8.status === 200 && (r8.headers.get("content-type") || "").includes("javascript"), "JS module served with JS content-type");
    const r9 = await api("/assets/models/splendor-plus.webp");
    check(r9.status === 200 && (r9.headers.get("content-type") || "").includes("image/webp"), "Model image served as image/webp");
    check((r9.headers.get("cache-control") || "").includes("max-age=604800"), "/assets/* has long cache header");
  }
  {
    const robots = await api("/robots.txt");
    check(robots.status === 200 && robots.raw.includes("Sitemap:") && robots.raw.includes("Disallow: /admin.html"), "robots.txt served & blocks admin");
    const sitemap = await api("/sitemap.xml");
    check(sitemap.status === 200 && sitemap.raw.includes("<urlset") && sitemap.raw.includes("/models.html"), "sitemap.xml served");
    const llms = await api("/llms.txt");
    check(llms.status === 200 && llms.raw.includes("Anand Hero"), "llms.txt served");
    const manifest = await api("/manifest.webmanifest");
    check(manifest.status === 200 && manifest.raw.includes('"name"'), "manifest.webmanifest served");
    const fav = await api("/assets/favicon.svg");
    check(fav.status === 200, "favicon served");
  }

  /* ── 2. health ── */
  console.log("\n[2] /api/health");
  {
    const h = await api("/api/health");
    check(h.status === 200 && h.data?.ok === true, "GET /api/health → 200 ok");
    check(h.data?.runtime === "cloudflare-worker", "runtime is cloudflare-worker");
    check(h.data?.storage?.driver === "d1" && h.data?.storage?.bound === true, "D1 binding reported");
    check(h.data?.admin?.configured === true, "ADMIN_TOKEN configured");
    check(typeof h.data?.llm?.provider === "string" && typeof h.data?.llm?.enabled === "boolean", "llm provider reported");
    check(Array.isArray(h.data?.notifications?.channels), "notification channels reported");
    check(h.headers.get("cache-control") === "no-store", "API response is no-store");
    const head = await api("/api/health", { method: "HEAD" });
    check(head.status === 200, "HEAD /api/health → 200");
    const post = await api("/api/health", { method: "POST" });
    check(post.status === 405, "POST /api/health → 405");
    const pre = await api("/api/health", { headers: { Origin: "https://evil.example" } });
    check(!pre.headers.get("access-control-allow-origin"), "No permissive CORS header");
  }

  /* ── 3. AI chat ── */
  console.log("\n[3] /api/chat");
  const chat = (messages) => api("/api/chat", { method: "POST", body: { messages } });
  {
    const r = await chat([{ role: "user", content: "Best bike under 80000" }]);
    check(r.status === 200 && r.data?.ok === true, "POST /api/chat → 200 ok");
    check(typeof r.data?.reply === "string" && r.data.reply.length > 20, "chat returns a non-empty reply");
    check(r.data?.intent === "budget", "intent detected as budget", `got ${r.data?.intent}`);
    check(Array.isArray(r.data?.quickReplies) && r.data.quickReplies.length > 0, "quickReplies present");
    check(Array.isArray(r.data?.actions), "actions present");
    check(["local", "llm", "local-fallback"].includes(r.data?.source), "source reported", `got ${r.data?.source}`);
    check(typeof r.data?.llmEnabled === "boolean", "llmEnabled flag present");
    const r2 = await chat([{ role: "user", content: "Book a test ride" }]);
    check(r2.status === 200 && r2.data?.ok === true && r2.data?.intent === "test_ride", "Test-ride question classified as test_ride", `status=${r2.status} intent=${r2.data?.intent}`);
    check(typeof r2.data?.reply === "string" && r2.data.reply.length > 10, "Test-ride question gets a reply");
    const badHist = await chat([{ role: "assistant", content: "hi" }]);
    check(badHist.status === 400, "History not ending in a user message → 400");
    const empty = await api("/api/chat", { method: "POST", body: {} });
    check(empty.status === 400, "Empty body → 400");
    const badJson = await api("/api/chat", { method: "POST", body: "{oops" });
    check(badJson.status === 400, "Malformed JSON → 400");
    const arr = await api("/api/chat", { method: "POST", body: "[]" });
    check(arr.status === 400, "JSON array body → 400");
    const get = await api("/api/chat");
    check(get.status === 405 && (get.headers.get("allow") || "").includes("POST"), "GET /api/chat → 405 + Allow: POST");
  }

  /* ── 4. leads ── */
  console.log("\n[4] /api/leads");
  const postLead = (body) => api("/api/leads", { method: "POST", body });
  let leadId = "";
  {
    const bad = await postLead({ name: "A", phone: "123" });
    check(bad.status === 400 && bad.data?.fields?.name && bad.data?.fields?.phone, "Invalid name/phone → 400 with field errors");
    const honeypot = await postLead({ name: "Bot", phone: "9876543210", company: "spam-co" });
    check(honeypot.status === 200 && honeypot.data?.id === "OK", "Honeypot submission silently accepted");
    const ok = await postLead({
      name: "  Worker   Tester ",
      phone: "+91 98765 43210",
      model: "Splendor Plus",
      intent: "test-ride",
      message: "QA from cloudflare-test",
      source: "cf-test",
      page: "/models.html",
    });
    leadId = ok.data?.id || "";
    check(ok.status === 201 && ok.data?.ok === true, "Valid lead → 201");
    check(/^LD-\d{6}-[0-9A-F]{4}$/.test(leadId), "Lead id has LD-YYMMDD-XXXX format", leadId);
    check(typeof ok.data?.message === "string" && ok.data.message.length > 10, "Lead response has confirmation message");
    check(ok.headers.get("cache-control") === "no-store", "Lead API response is no-store");

    const ok2 = await postLead({ name: "Second Rider", phone: "9812345678", model: "not-a-real-model", intent: "nonsense" });
    check(ok2.status === 201 && /^LD-\d{6}-[0-9A-F]{4}$/.test(ok2.data?.id || ""), "Second lead saved");
    const badJson = await api("/api/leads", { method: "POST", body: "{bad" });
    check(badJson.status === 400, "Malformed JSON → 400");
    const get = await api("/api/leads");
    check(get.status === 405 && (get.headers.get("allow") || "").includes("POST"), "GET /api/leads → 405 + Allow: POST");
  }

  /* ── 5. admin inbox API ── */
  console.log("\n[5] Admin leads API");
  {
    const noAuth = await api("/api/admin/leads");
    check(noAuth.status === 401 && noAuth.data?.ok === false, "No token → 401");
    check((noAuth.headers.get("www-authenticate") || "").includes("Bearer"), "401 includes WWW-Authenticate: Bearer");
    const wrong = await api("/api/admin/leads", { token: "wrong-token" });
    check(wrong.status === 401, "Wrong token → 401");
    const list = await api("/api/admin/leads", { token: TOKEN });
    check(list.status === 200 && list.data?.ok === true, "Valid token → 200");
    check(list.data?.total === 2 && list.data?.count === 2, "Exactly 2 leads stored (honeypot not saved)", `total=${list.data?.total} count=${list.data?.count}`);
    const first = list.data?.leads?.[0] || {};
    check(first.name === "Second Rider", "Newest lead first");
    check(first.model === "" && first.intent === "enquiry", "Unknown model cleared & unknown intent → enquiry", `${first.model}/${first.intent}`);
    const found = (list.data?.leads || []).find((l) => l.id === leadId);
    check(Boolean(found), "Created lead present in inbox list");
    check(found?.name === "Worker Tester" && found?.phone === "9876543210", "Name trimmed & phone normalised");
    check(found?.model === "splendor-plus" && found?.intent === "test-ride" && found?.source === "cf-test" && found?.page === "/models.html", "Model id, intent, source, page stored");
    check(found?.status === "new" && found?.notes === "", "New lead starts with status new & empty notes");
    check(found?.message === "QA from cloudflare-test" && typeof found?.createdAt === "string", "Message & createdAt stored");
    check(list.data?.stats?.total === 2 && list.data?.stats?.byStatus?.new === 2 && list.data?.stats?.last7Days === 2, "Stats correct", JSON.stringify(list.data?.stats));

    const filtered = await api("/api/admin/leads?status=won", { token: TOKEN });
    check(filtered.status === 200 && filtered.data?.count === 0, "Status filter works (won → 0)");
    const limited = await api("/api/admin/leads?limit=1", { token: TOKEN });
    check(limited.status === 200 && limited.data?.count === 1 && limited.data?.total === 2, "limit param works, total intact");

    const patch = await api(`/api/admin/leads/${leadId}`, { method: "PATCH", token: TOKEN, body: { status: "contacted", notes: "  Called,   coming tomorrow  " } });
    check(patch.status === 200 && patch.data?.lead?.status === "contacted", "PATCH status → contacted");
    check(patch.data?.lead?.notes === "Called, coming tomorrow", "PATCH notes cleaned & saved", patch.data?.lead?.notes);
    check(typeof patch.data?.lead?.updatedAt === "string" && patch.data?.lead?.id === leadId, "PATCH returns updated lead with updatedAt");

    const after = await api("/api/admin/leads?status=contacted", { token: TOKEN });
    check(after.status === 200 && after.data?.count === 1 && after.data?.leads?.[0]?.id === leadId, "Filter status=contacted returns updated lead");
    check(after.data?.stats?.byStatus?.contacted === 1 && after.data?.stats?.byStatus?.new === 1, "Stats updated after PATCH");

    const st = await api(`/api/admin/leads/${leadId}`, { method: "PATCH", token: TOKEN, body: { status: "won" } });
    check(st.status === 200 && st.data?.lead?.status === "won" && st.data?.lead?.notes === "Called, coming tomorrow", "PATCH status only keeps notes");

    const badStatus = await api(`/api/admin/leads/${leadId}`, { method: "PATCH", token: TOKEN, body: { status: "bogus" } });
    check(badStatus.status === 400, "Unknown status → 400");
    const nothing = await api(`/api/admin/leads/${leadId}`, { method: "PATCH", token: TOKEN, body: {} });
    check(nothing.status === 400, "Empty patch → 400");
    const missing = await api("/api/admin/leads/LD-000000-0000", { method: "PATCH", token: TOKEN, body: { status: "won" } });
    check(missing.status === 404, "PATCH unknown lead → 404");
    const patchNoAuth = await api(`/api/admin/leads/${leadId}`, { method: "PATCH", body: { status: "lost" } });
    check(patchNoAuth.status === 401, "PATCH without token → 401");
    const delNoAuth = await api(`/api/admin/leads/${leadId}`, { method: "DELETE" });
    check(delNoAuth.status === 401, "DELETE without token → 401");
    const delMissing = await api("/api/admin/leads/LD-000000-0000", { method: "DELETE", token: TOKEN });
    check(delMissing.status === 404, "DELETE unknown lead → 404");
    const putLead = await api(`/api/admin/leads/${leadId}`, { method: "PUT", token: TOKEN, body: { status: "lost" } });
    check(
      putLead.status === 405 && (putLead.headers.get("allow") || "").includes("PATCH") && (putLead.headers.get("allow") || "").includes("DELETE"),
      "PUT on lead → 405 + Allow: PATCH, DELETE"
    );
    const del = await api(`/api/admin/leads/${leadId}`, { method: "DELETE", token: TOKEN });
    check(del.status === 200 && del.data?.ok === true && del.data?.id === leadId, "DELETE lead → 200 + id");
    const delAgain = await api(`/api/admin/leads/${leadId}`, { method: "DELETE", token: TOKEN });
    check(delAgain.status === 404, "DELETE already-deleted lead → 404");
    const afterDelete = await api("/api/admin/leads", { token: TOKEN });
    check(afterDelete.status === 200 && afterDelete.data?.total === 1 && afterDelete.data?.count === 1, "List total drops to 1 after DELETE", `total=${afterDelete.data?.total} count=${afterDelete.data?.count}`);
    check(!(afterDelete.data?.leads || []).some((l) => l.id === leadId), "Deleted lead no longer returned");
    check(
      afterDelete.data?.stats?.total === 1 && afterDelete.data?.stats?.byStatus?.new === 1 && afterDelete.data?.stats?.byStatus?.won === 0,
      "Stats update after DELETE",
      JSON.stringify(afterDelete.data?.stats)
    );
    const postList = await api("/api/admin/leads", { method: "POST", token: TOKEN });
    check(postList.status === 405, "POST on admin list → 405");
  }

  /* ── 6. lead rate limit ── */
  console.log("\n[6] Lead rate limit");
  {
    // 3 leads already created above (2 stored + 1 honeypot). Limit is 10 per 10 min.
    let limited = null;
    for (let i = 0; i < 10 && !limited; i++) {
      const r = await postLead({ name: `Rate Test ${i}`, phone: "9876500000", intent: "enquiry" });
      if (r.status === 429) limited = r;
    }
    check(Boolean(limited), "Rate limit kicks in after 10 submissions");
    check(limited?.data?.ok === false && /too many/i.test(limited?.data?.error || ""), "429 body explains the limit");
    check(Number(limited?.headers.get("retry-after")) > 0, "429 includes Retry-After header");
  }

  /* ── 7. page JS wiring ── */
  console.log("\n[7] Frontend wiring (served files)");
  {
    const adminJs = await api("/js/admin.js");
    check(adminJs.raw.includes("/api/admin/leads"), "admin.js calls /api/admin/leads");
    check(adminJs.raw.includes("toggleAlerts") && adminJs.raw.includes("new Notification"), "admin.js has new-lead browser alerts");
    check(adminJs.raw.includes("deleteLead") && adminJs.raw.includes('method: "DELETE"'), "admin.js has delete enquiry wiring");
    check(adminJs.raw.includes("data-confirm-delete") && adminJs.raw.includes("data-cancel-delete"), "admin.js has inline delete confirmation");
    const chatJs = await api("/js/chat.js");
    check(chatJs.raw.includes("/api/chat"), "chat.js calls /api/chat");
    const uiJs = await api("/js/ui.js");
    check(uiJs.raw.includes("/api/leads"), "ui.js calls /api/leads");
    const webmanifest = await api("/manifest.webmanifest");
    check(webmanifest.data?.start_url === "/", "manifest start_url is /");
  }
} catch (err) {
  console.error("\nTest run crashed:", err?.stack || err);
  exitCode = 1;
} finally {
  await killTree();
  await sleep(300);
  await rm(stateDir, { recursive: true, force: true }).catch(() => {});
}

console.log("\n──────────────────────────────────────────────");
if (failures.length) {
  console.log(`✗ ${failures.length} check(s) failed, ${passed} passed:`);
  for (const f of failures) console.log("   - " + f);
  console.log("\nWorker output (tail):\n" + workerOutput.slice(-2000));
  process.exit(1);
}
console.log(`✓ All ${passed} Cloudflare Worker checks passed.`);
if (exitCode) process.exit(exitCode);
