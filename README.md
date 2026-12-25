# Anand Hero MotoCorp — Hansdiha, Saraiyahat, Dumka (Jharkhand)

A fast, zero-build, high-conversion local-business website for **Ashish Anand's Hero MotoCorp dealership** in Hansdiha, Saraiyahat, Dumka, Jharkhand. It sells Hero motorcycles, Hero scooters and VIDA electric scooters, and turns visitors into WhatsApp chats, enquiry leads and test-ride bookings — with an AI assistant avatar of Ashish on every page.

No framework, no bundler, **zero npm dependencies**. Everything runs on a single dependency-free Node server (`server.js`) and plain HTML/CSS/ES modules.

---

## What's inside

| Page | File | Purpose |
| --- | --- | --- |
| Home | `public/index.html` (`/`) | Hero, model finder quiz, popular models, why-buy-here, VIDA EV spotlight, EMI calculator, reviews, service areas, lead form, FAQs |
| Models | `public/models.html` | Full catalogue (21 models) with search, category/use tags, sorting, detail modal, WhatsApp CTA on every card |
| Electric (VIDA) | `public/electric.html` | VIDA VX2 Go, VX2 Plus, V2 Plus, EV savings calculator, charging & ownership, EV FAQs, EV test-ride form |
| Finance & EMI | `public/finance.html` | EMI calculator with model picker + down payment + tenure + rate, finance steps, documents, FAQs, finance lead form |
| About Ashish | `public/about.html` | Owner story, avatar/photo, trust signals, why buy from Ashish |
| Contact | `public/contact.html` | WhatsApp/call/email cards, hours, showroom map, service-area list, enquiry form |
| Privacy / Terms | `public/privacy.html`, `public/terms.html` | Policy pages with placeholders flagged |
| Leads inbox | `public/admin.html` | Token-protected internal inbox (`noindex`) — view, filter, update status/notes, delete with confirmation, export CSV |
| 404 | `public/404.html` | Friendly not-found page |

Also generated: `robots.txt`, `sitemap.xml`, `llms.txt`, `manifest.webmanifest`, `assets/favicon.svg`.

**Conversion features**

- WhatsApp deep links with pre-filled, page- and model-aware messages on every CTA (header, hero, cards, sticky mobile bar, chat, forms).
- Lead forms (inline + modal) posting to `/api/leads`, with inline validation, honeypot, rate limiting and a WhatsApp fallback if the API can't be reached.
- AI assistant "Ashish" on every page: chat widget, avatar, quick questions, voice input/output (browser Web Speech API), guided test-ride booking (name → phone → model → saved lead + ref number), and a WhatsApp confirm button.
- EMI calculator, EV savings calculator, model finder quiz, model detail modals, tap-to-call, click-to-WhatsApp.

---

## Quick start

Requirements: **Node.js 18.17 or newer** (developed on Node 26). Nothing to install.

```powershell
# 1. (optional) create your local env file
Copy-Item .env.example .env      # then edit .env as needed

# 2. start the server
npm start                        # -> http://localhost:8787

# other scripts
npm run dev                      # auto-restart on server.js changes
npm run build                    # regenerate the HTML pages + sitemap/robots/llms/manifest
npm test                         # 169-check end-to-end smoke test (isolated temp data dir, offline AI)
```

On first start the server prints the site URL, the leads inbox URL, the active AI provider, and — if `ADMIN_TOKEN` isn't set — a **temporary admin token** (see [Leads inbox](#leads-inbox-adminhtml)).

The site works immediately with a blank `.env`:
- AI assistant → built-in offline brain (`public/js/brain.js`)
- Leads → stored in `data/leads.json`

---

## Project structure

```
server.js                  Node HTTP server: static files + APIs + AI proxy + admin inbox (local dev / self-host)
worker.js                  Cloudflare Worker: same /api/* routes + static assets + D1 storage + AI proxy
wrangler.toml              Cloudflare config (Workers + D1 binding, static assets)
DEPLOY-CLOUDFLARE.md       step-by-step Cloudflare deploy guide (₹0/month, custom domain, auto-deploy, backups)
lib/notify.js              new-lead alerts (Telegram / ntfy / email / webhook) shared by server.js + worker.js
.dev.vars.example          local secrets template for `wrangler dev` (copy to .dev.vars)
package.json               scripts only (wrangler is a devDependency for deploying)
.env.example               all environment variables, documented
public/
  index.html … admin.html  generated pages (committed, ready to host statically)
  robots.txt, sitemap.xml, llms.txt, manifest.webmanifest
  site.config.js           ← single source of truth: contact, address, owner, hours, demo flags
  data/
    models.js              21 models with prices, specs, images, badges
    reviews.js             reviews shown on the home page (currently SAMPLE reviews)
    faqs.js                FAQ content for home / electric / finance
  js/
    core.js                shared pure helpers (pricing, EMI, formatting) used by browser + server
    brain.js               offline AI "brain" (bilingual, data-driven, shared with server)
    ui.js, app.js, chat.js, calc.js, home.js, catalog.js, finance.js, electric.js, admin.js, boot.js
  css/                     base.css, components.css, sections.css, chat.css, admin.css
  assets/                  logo, favicon, ashish-avatar.svg, models/*.webp
tools/
  build-pages.mjs          page generator (layout + page bodies → public/*.html + SEO files)
  lib/layout.mjs, widgets.mjs
  lib/pages/home.mjs, inner.mjs, legal.mjs
  smoke-test.mjs           end-to-end test suite against server.js (spawns its own server + temp data dir)
  cloudflare-test.mjs      end-to-end test suite against the Worker (spawns wrangler dev --local + temp D1)
data/                      runtime leads storage for server.js (git-ignored) — never commit
logo/logo.png              original logo you provided
```

---

## Editing content & rebuilding

Most changes are made in data/config files, then regenerated:

```powershell
# edit public/site.config.js or public/data/*.js or tools/lib/**
npm run build
npm start
```

| What to change | File |
| --- | --- |
| Phone, WhatsApp, email, address, hours, owner, domain, service areas, finance defaults, demo flags | `public/site.config.js` |
| Models, prices, specs, images, badges, "featured" flags | `public/data/models.js` |
| Reviews | `public/data/reviews.js` |
| FAQs | `public/data/faqs.js` |
| Page layout / copy / section order | `tools/lib/pages/home.mjs`, `inner.mjs`, `legal.mjs`, `tools/lib/layout.mjs` |

> **Important:** `site.config.js` is imported by the browser directly *and* at build time by `tools/build-pages.mjs`. After editing it (or any file under `public/data/` or `tools/lib/`), run `npm run build` so the static HTML, structured data, `sitemap.xml`, `llms.txt` and `robots.txt` pick up the change. Then restart the server if it's running.

`npm run build` prints a warning while demo placeholders are still active.

---

## AI assistant ("Ashish")

- **Avatar:** hand-built SVG at `public/assets/ashish-avatar.svg` (used in the chat launcher, chat header, about page and schema). To use a real photo, put it at `public/assets/ashish.jpg` and set `owner.photo: "/assets/ashish.jpg"` in `public/site.config.js`, then run `npm run build`. (CSP allows only local images, so use a file inside `public/assets/`, not a remote URL.)
- **Offline brain (default):** `public/js/brain.js` answers questions about models, prices, EMI, VIDA EVs, showroom location, timings, test rides, documents, exchange, service and more, in English or Hinglish, using the live config and model data. Used by the server (when no LLM key is set) and by the browser as a fallback if `/api/chat` fails.
- **LLM mode (optional):** set one key in `.env` and the server proxies chat to an OpenAI-compatible Chat Completions API with a dealership-specific system prompt (catalogue, prices, address, timings, guardrails). Provider auto-detection:

  | Priority | Env var | Base URL | Default model |
  | --- | --- | --- | --- |
  | 1 | `LLM_API_KEY` (+ optional `LLM_BASE_URL`, `LLM_MODEL`) | `LLM_BASE_URL` (default `https://api.openai.com/v1`) | `gpt-4o-mini` |
  | 2 | `GOOGLE_API_KEY` | `https://generativelanguage.googleapis.com/v1beta/openai` | `gemini-2.5-flash` |
  | 3 | `GROQ_API_KEY` | `https://api.groq.com/openai/v1` | `openai/gpt-oss-120b` |
  | 4 | — | — | built-in offline brain |

  `LLM_MODEL` overrides the default model for whichever provider is chosen. The active provider is logged at startup and exposed at `GET /api/health` (`llm.provider`). If the LLM request fails or times out, the server answers from the offline brain, so chat never breaks.
- **Guided booking in chat:** "Book a test ride" walks through name → 10-digit mobile → model (quick-pick chips) and saves the lead through the same `/api/leads` pipeline with `source: "ai-assistant"`. A success card shows the lead reference and a pre-filled WhatsApp confirm link.
- **Voice:** speaker toggle (read replies aloud) and mic input use the browser's Web Speech API where available (Chrome/Edge); they hide themselves gracefully elsewhere.
- **Honesty:** the assistant is introduced as an AI assistant for Ashish's team, not as Ashish himself typing; final prices, offers and finance approval are always confirmed by the team on WhatsApp/call.

---

## Leads, the inbox & notifications

- **Capture:** every form and chat booking posts JSON to `POST /api/leads` with `name`, `phone` (Indian 10-digit, normalised from +91/spaces/dashes), `model`, `intent` (`test-ride`, `ev`, `best-price`, `finance`, `exchange`, `callback`, `enquiry`), `message`, `source`, `page`. A hidden honeypot field (`company`) silently drops bots.
- **Storage:** `data/leads.json` (override the folder with `DATA_DIR`). Writes are atomic (temp file + rename) and serialised. Lead IDs look like `LD-261225-74FA`. Each lead starts with `status: "new"`, `notes: ""`.
- **Rate limits:** `/api/leads` 10 requests / 10 min / IP; `/api/chat` 40 / 5 min / IP; admin APIs 120 / min / IP. Set `TRUST_PROXY=1` when running behind Nginx/Caddy/a load balancer so the real client IP is used.
- **Admin alerts (optional, free):** each new lead can notify the admin on any combination of channels via `lib/notify.js` (shared by `server.js` and `worker.js`). Requests time out after 8s; failures are logged and never block the visitor:
  - **Telegram:** `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` (instant push on phone/desktop).
  - **ntfy:** `NTFY_TOPIC` (+ optional `NTFY_URL`, `NTFY_TOKEN`).
  - **Email via Resend:** `RESEND_API_KEY` + `NOTIFY_EMAIL` (+ optional `NOTIFY_FROM`).
  - **Generic webhook:** `LEAD_WEBHOOK_URL`, POSTs `{ "type": "lead.created", "dealership": "Anand Hero MotoCorp", "lead": { … } }`.
  - `GET /api/health` lists the active channels under `notifications.channels`.
- **WhatsApp fallback:** if `/api/leads` is unreachable (for example on a static-only host), the form success screen offers a pre-filled WhatsApp message instead, so no enquiry is lost.

### Leads inbox (`/admin.html`)

Open `http://localhost:8787/admin.html` and paste your `ADMIN_TOKEN`.

- If `ADMIN_TOKEN` is **not set** (or still starts with `change-me`), the server generates a random token at each startup and prints it in the console. It works, but it changes on restart.
- For a permanent token, add a long random value to `.env` and restart:
  ```powershell
  node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
  ```
  Then `ADMIN_TOKEN=<that value>` in `.env`. Restart the server after changing it.
- The token is kept only in the browser tab's `sessionStorage` and sent as `Authorization: Bearer <token>` to `GET /api/admin/leads`, `PATCH /api/admin/leads/:id` and `DELETE /api/admin/leads/:id`. Comparison is timing-safe.
- The inbox shows stats (total / new / in progress / booked / last 7 days), search, status filter, per-lead tap-to-call and WhatsApp buttons (pre-filled with the lead's name and model), status (`New`, `Contacted`, `Quote shared`, `Booked / Won`, `Lost / Not interested`), internal note, **Delete**, and **Export CSV** of the filtered list. It auto-refreshes every 20s while open, immediately on focus/visibility change, and shows the unseen count in the tab title.
- **Delete an enquiry:** click **Delete** on a lead → review the inline warning → **Yes, delete** (or **Cancel**). This permanently removes the lead from storage (`DELETE /api/admin/leads/:id`) and updates the list and stats; it cannot be undone.
- **Browser alerts while the panel is open:** click **Alerts: off → Alerts: on** in the inbox header. A new lead then triggers a short beep, an in-page banner and (if you allow browser notifications) a desktop notification. The preference is remembered in that browser. Works on desktop Chrome/Edge/Firefox; on phones it needs the tab open (and browser permission where supported).
- **Alerts that reach you when the panel is closed** come from the optional channels above (Telegram / ntfy / email / webhook); configure them as Worker secrets on Cloudflare (see [`DEPLOY-CLOUDFLARE.md`](DEPLOY-CLOUDFLARE.md)) or in `.env` locally.
- `admin.html` is `noindex, nofollow` and disallowed in `robots.txt`.

> **Privacy:** `data/` is git-ignored and lead data is personal information. Back it up securely, restrict access, and see `privacy.html` (update the policy text to match your actual practices before launch).

---

## Environment variables

| Variable | Default | Notes |
| --- | --- | --- |
| `PORT` | `8787` | HTTP port |
| `HOST` | `0.0.0.0` | Bind address; use `127.0.0.1` behind a local reverse proxy |
| `TRUST_PROXY` | `0` | `1` behind a proxy so rate limits use `X-Forwarded-For` |
| `ADMIN_TOKEN` | (random each run) | Secret for `/admin.html` and `/api/admin/*` |
| `DATA_DIR` | `./data` | Where `leads.json` lives; use a persistent disk in production |
| `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` | — | Explicit OpenAI-compatible provider (priority 1) |
| `GOOGLE_API_KEY` | — | Gemini via OpenAI-compatible endpoint (priority 2) |
| `GROQ_API_KEY` | — | Groq (priority 3) |
| `LEAD_WEBHOOK_URL` | — | Generic JSON POST target for new-lead alerts (Zapier/n8n/CRM) |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | — | Free Telegram alerts for new leads (`TELEGRAM_CHAT_ID` may be comma-separated) |
| `NTFY_TOPIC`, `NTFY_URL`, `NTFY_TOKEN` | `https://ntfy.sh` | Free ntfy push alerts for new leads |
| `RESEND_API_KEY`, `NOTIFY_EMAIL`, `NOTIFY_FROM` | `onboarding@resend.dev` sender | Free email alerts for new leads via Resend |

`.env` is read by `server.js` at startup (existing process env vars win). On Cloudflare the same names are Worker secrets (`npx wrangler secret put <NAME>`). Never commit `.env`; `.env.example` documents everything.

---

## Go-live checklist — replace these placeholders

All demo values live in **`public/site.config.js`** unless noted. After editing, run `npm run build`, then `npm test`, then restart the server.

| # | Placeholder | Current demo value | Where / how to replace |
| --- | --- | --- | --- |
| 1 | **Phone, WhatsApp** | `+91 00000 00000` / `+910000000000` / WhatsApp `910000000000` | `contact.phoneDisplay`, `contact.phoneE164`, `contact.whatsapp` (WhatsApp = digits only, country code, no `+`). Then set `demo.placeholderPhone: false`. Used across every page, AI prompt, structured data and meta tags. |
| 2 | **Email** | `hello@anandhero.in` | `contact.email` |
| 3 | **Exact showroom address** | Village + block + district + state only; no street/PIN | `address.street`, `address.pin`, optionally `address.landmark`. Then update `address.mapsQuery` to the exact Google Maps-searchable address and `address.lat` / `address.lng` to the showroom pin. |
| 4 | **Showroom hours** | Mon–Sat 9:30–19:00, Sun 10:00–16:00 | `hours[]` (`open`/`close` in 24h + human `label`). Hours flow into the pages, structured data (`openingHoursSpecification`), `llms.txt` and the AI system prompt. |
| 5 | **Production domain** | `https://www.anandhero.in` | `url`. Used for canonical URLs, Open Graph, sitemap, JSON-LD, `llms.txt`. |
| 6 | **Owner photo** | Illustrated SVG avatar | Save a real photo as `public/assets/ashish.jpg`, set `owner.photo: "/assets/ashish.jpg"`, rebuild. |
| 7 | **Reviews** | 4 clearly-labelled **sample** reviews, with a visible preview note and no review rich-result markup | Replace with real, permission-approved Google/customer reviews in `public/data/reviews.js` (same shape; remove the `"Sample review"` tag), then set `demo.sampleReviews: false`. Rebuild — aggregate rating schema is only emitted when the flag is off and real reviews exist. |
| 8 | **Offers** | None hard-coded | No fake discounts anywhere. All "today's offers" CTAs route to WhatsApp/call where the team quotes live offers. If you want a festive offer banner, add real, dated, T&C-backed copy in `tools/lib/pages/` and rebuild. |
| 9 | **Dealership details** | "Anand Hero MotoCorp", no founding year | `dealership.name`, `legalName`, `description`, and `dealership.established` (e.g. `"2012"`) |
| 10 | **Service areas** | 10 towns around Hansdiha | `serviceAreas[]` — keep only areas you genuinely serve |
| 11 | **Finance defaults** | 20% down, 9.5% p.a., 36 months | `financeDefaults` (indicative EMI estimates) |
| 12 | **Model prices / line-up** | Indicative ex-showroom starting prices and specs collected from public listings (BikeWale / VIDA price master, Dec 2026) | `public/data/models.js` — confirm variant-wise on-road prices and availability with the dealership before launch |
| 13 | **Product images** | Illustrative model photos saved locally in `public/assets/models/` (originally from BikeWale's CDN) | Replace with official Hero/VIDA press images or your own showroom photos, keeping file names in `models.js`. VIDA VX2 Go and VX2 Plus currently share one image, and V2 Plus uses the V2 image — swap in distinct photos when available. |
| 14 | **Legal pages** | Privacy policy & terms written for this site's actual behaviour | `public/privacy.html` / `public/terms.html` via `tools/lib/pages/legal.mjs` — have them reviewed once your real business details are in |
| 15 | **Admin token** | Not in `.env` (random per run) | Add a permanent `ADMIN_TOKEN` to `.env` |
| 16 | **AI provider key** | Optional | Add `LLM_API_KEY` / `GOOGLE_API_KEY` / `GROQ_API_KEY` to `.env`; otherwise the offline brain answers |

LinkedIn/Facebook/Instagram/YouTube handles and a Google Business Profile review link are **not** included because real ones weren't provided — add them to the footer/contact page only when you have real profiles.

---

## SEO & local search

- Per-page titles, meta descriptions, canonical URLs, Open Graph and Twitter cards.
- Structured data (JSON-LD): `AutoDealer` (address, geo, phone, hours, area served), `WebSite`, `Person` (Ashish), `ItemList` of models, `FAQPage` on pages with FAQs, `BreadcrumbList`. Review/aggregate-rating schema is intentionally disabled while sample reviews are shown.
- Local-intent copy naturally targets "bike dealer in Hansdiha", "Hero showroom near me / Saraiyahat / Dumka", "EV / electric scooter dealer in Dumka", "Hero Honda showroom" (addressed honestly in FAQs: Hero MotoCorp, not Hero Honda), plus service-area sections for nearby towns.
- `sitemap.xml` (with `lastmod`), `robots.txt` (blocks `/admin.html` and `/api/`), `llms.txt` (plain-language facts for AI search engines), web manifest + favicon.
- **After launch:** submit `sitemap.xml` in Google Search Console, create/claim the **Google Business Profile** with the same name, address and phone (keep NAP identical everywhere), and collect real Google reviews — then replace the samples.

---

## Deploying

### Option A — Cloudflare Workers + D1 (full features, **₹0/month**, recommended)

The whole site — pages, saved leads, `/admin.html` inbox and the Gemini-powered assistant — runs on Cloudflare's free plan with no credit card:

```powershell
# one-time: deploy tool (devDependency) + free Cloudflare login
npm.cmd install
npx.cmd wrangler login

# create the leads database and paste its database_id into wrangler.toml
npx.cmd wrangler d1 create hero-motocorp-leads

# deploy
npx.cmd wrangler deploy

# enable the inbox + Gemini (paste value at the prompt)
npx.cmd wrangler secret put ADMIN_TOKEN
npx.cmd wrangler secret put GOOGLE_API_KEY
```

`worker.js` is the Worker entry point (same `/api/*` routes as `server.js`, leads stored in **D1** instead of `data/leads.json`; table auto-created on first use). Static files in `public/` are served by Workers Static Assets with the CSP/security/cache headers from `public/_headers`; `public/_redirects` keeps `/` → `index.html` and `/index.html` → `/`.

📖 **Full step-by-step guide, custom domain, GitHub auto-deploy, backups and troubleshooting: [`DEPLOY-CLOUDFLARE.md`](DEPLOY-CLOUDFLARE.md).**

Free allowances (plenty for a dealership): 100,000 Worker API requests/day · 100,000 D1 row writes/day + millions of reads · unlimited static asset requests · free HTTPS on `*.workers.dev` and on a custom domain. Attaching a custom domain later is **free**; only buying the domain name itself costs money.

### Option B — Node host (self-hosted / VPS / cPanel, full features)

Any host that runs Node 18.17+ with a persistent disk (VPS, cPanel "Setup Node.js App", etc.):

```powershell
npm start          # or: node server.js
```

1. Set env vars in the host's dashboard (or `.env` on a VPS): `ADMIN_TOKEN`, `DATA_DIR`, and one AI key (optional).
2. Put it behind HTTPS (Nginx/Caddy or the platform's proxy) and set `TRUST_PROXY=1`; optionally `HOST=127.0.0.1`.
3. Make sure `DATA_DIR` is on persistent storage and backed up — leads live in `leads.json`.
4. Update `url` in `public/site.config.js`, run `npm run build`, and deploy.

With this option everything works: lead capture into `leads.json`, `/admin.html` inbox, server-side LLM chat proxy, security headers/CSP, gzip + ETag caching, clean URLs (`/models` also serves `models.html`).

### Option C — Static hosting only (Netlify, Vercel, Cloudflare Pages, GitHub Pages, cPanel static)

Publish the `public/` folder as-is. All internal links use `.html` paths, so no rewrites are required.

- ✅ Every page, calculator, model catalogue, quiz, WhatsApp CTA and the AI chat (offline brain in the browser) work.
- ✅ Lead forms still convert: when `/api/leads` is unavailable the visitor gets a one-tap, pre-filled WhatsApp message instead.
- ⚠️ No server inbox (`/admin.html` login needs `/api/admin/leads`), no LLM proxy (chat uses the built-in offline brain), no `leads.json` storage or webhook.
- Consider deleting `public/admin.html` from a static-only deploy so the inbox login isn't reachable.

To get full features on a static host, use **Option A** (Cloudflare Workers) instead.

---

## Content, image & price sources

- **Model data** (`public/data/models.js`): line-up, indicative ex-showroom starting prices, engine/battery, mileage/IDC range and specs were compiled from public listings (BikeWale model pages, Dec 2026) and VIDA's official price list. Prices change often and vary by variant, colour and district — treat every figure on the site as **indicative** and confirm with the dealership. Every price shown carries an asterisk and the site repeats that these are indicative ex-showroom figures.
- **Images:** model photos in `public/assets/models/` were downloaded from BikeWale's image CDN for illustration; the Hero logo and the provided `logo/logo.png` are used for the dealership branding; `ashish-avatar.svg` is an original illustration. Replace illustrative product photos with official brand assets or your own showroom photography before a large paid campaign; all trademarks belong to their respective owners.
- **Reviews:** the four reviews in `public/data/reviews.js` are **written samples**, not real customers. They are visibly tagged "Sample review" with a preview note until replaced.
- **EMI figures:** illustrative reducing-balance estimates using `financeDefaults`; not a loan offer.
- **FAQ / AI answers:** intentionally avoid inventing offers, prices or guaranteed finance approvals; they direct visitors to WhatsApp/call for final figures.

---

## Tests

```powershell
npm test              # 169 checks against server.js (Node)
npm run test:notify   # 35 unit checks for lib/notify.js (Telegram / ntfy / email / webhook payloads)
npm run test:cf       # 167 checks against the Cloudflare Worker (wrangler dev --local, temp D1)
```

`tools/smoke-test.mjs` spawns its own server on an ephemeral port with a temporary data directory and blank LLM keys (so it never touches `data/leads.json` or uses API credits). It currently runs **169 checks** covering static pages, headers/CSP, clean URLs, 404s, `robots.txt`/`sitemap.xml`/`llms.txt`, `/api/health`, `/api/chat` (offline brain), `/api/leads` validation/honeypot/rate limiting/ID format, persistence, admin auth (401/200/PATCH/DELETE + confirmation of removal and updated stats), webhook behaviour, path-traversal protection and more.

`tools/cloudflare-test.mjs` starts the real Worker runtime locally (`wrangler dev --local`) with a throwaway D1 state directory — no Cloudflare account needed — and runs **167 checks** against the same surface: static pages + `_headers` CSP/cache headers, routing (`/`, `/index.html` redirect, 404 page, `/api/*` 404 JSON, `/admin.html` `noindex`), health (incl. notification channels), chat, leads validation/honeypot/storage, admin auth/filter/PATCH/DELETE, frontend delete wiring, and rate limiting.

`tools/notify-test.mjs` stubs `fetch` and runs **35 checks** on `lib/notify.js`: message formatting (IST time, WhatsApp reply link), channel detection and exact payloads/headers for the generic webhook, Telegram, ntfy and Resend email, plus failure isolation (one failing channel never blocks the others).

---

## Notes & troubleshooting

- **Port already in use:** `$env:PORT="8790"; npm start` (or edit `.env`).
- **Admin token "didn't work":** the token is read at startup — restart the server after changing `ADMIN_TOKEN`, and make sure the value in `.env` has no quotes you didn't intend.
- **Chat gives slow or odd answers:** check `GET /api/health` → `llm.provider`. If a key is exhausted/invalid, the server falls back to the offline brain; check the server log for upstream errors. Remove or blank the key to force offline mode.
- **Chat not answering on a static host:** ensure JavaScript modules are served over HTTP(S) (not `file://`).
- **Changing `site.config.js` doesn't show up:** run `npm run build` — the HTML contains baked-in copy/schema from build time.
- **Resetting leads:** stop the server, delete `data/leads.json`, start again.
- **Windows PowerShell:** use `npm.cmd run build` if your execution policy blocks `npm.ps1`.

---

Built for **Anand Hero MotoCorp**, Hansdiha, Saraiyahat, Dumka, Jharkhand — by Ashish Anand and team.
