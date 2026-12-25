# Deploy on Cloudflare — ₹0/month (Workers Free + D1 Free)

This guide deploys the **full website with everything working** — pages, WhatsApp CTAs,
saved leads, `/admin.html` leads inbox, Gemini-powered AI assistant — on Cloudflare's
**free plan** (no credit card required).

How it works: a single Cloudflare Worker (`worker.js`) serves the static site from
`public/` and handles the same `/api/*` endpoints as `server.js`. Leads are stored in
**Cloudflare D1** (free SQLite database) instead of `data/leads.json`.

```
https://hero-motocorp.<your-subdomain>.workers.dev
  ├── /, /models.html, …          static files from public/  (unlimited, free CDN)
  ├── /api/chat                   Gemini / Groq / offline brain
  ├── /api/leads                  → D1 table `leads`
  ├── /api/admin/leads[/:id]      token-protected inbox API (list, PATCH, DELETE)
  └── /admin.html                 leads inbox (ADMIN_TOKEN)
```

**Free limits (more than enough for a dealership):** 100,000 Worker requests/day ·
D1: 100,000 row writes/day, several million reads/day, hundreds of MB storage ·
unlimited static requests · free HTTPS on `*.workers.dev` and on custom domains.

---

## Before you start

- Node.js **22.19 or newer** locally (Wrangler requires it; your Node 26 is fine).
- A free **Cloudflare account** — sign up at <https://dash.cloudflare.com/sign-up> (no card needed).
- Commands below are for **Windows PowerShell**. `npm.ps1` is blocked on some PCs, so we use
  `npm.cmd` / `npx.cmd`. (On cmd/PowerShell you can also just run the `npm run …` scripts from `package.json`.)

> Run everything from the project folder:
> `cd "C:\Users\rohit\OneDrive\Desktop\mama website hero"`

---

## Step 1 — Install the deploy tool (one time)

```powershell
npm.cmd install
```

This installs **Wrangler** (Cloudflare's CLI, a dev-dependency). The website itself still
has zero runtime dependencies.

## Step 2 — Log in to Cloudflare

```powershell
npx.cmd wrangler login
```

A browser tab opens → sign in / create your free account → **Allow**. Verify:

```powershell
npx.cmd wrangler whoami
```

## Step 3 — Create the leads database (D1)

```powershell
npx.cmd wrangler d1 create hero-motocorp-leads
```

It prints a block like:

```toml
[[d1_databases]]
binding = "DB"
database_name = "hero-motocorp-leads"
database_id = "a1b2c3d4-5e6f-7a8b-9c0d-1e2f3a4b5c6d"
```

Copy your **`database_id`** value and paste it into **`wrangler.toml`**, replacing the zeros:

```toml
database_id = "a1b2c3d4-5e6f-7a8b-9c0d-1e2f3a4b5c6d"
```

That's the only edit needed. The Worker creates the `leads` table automatically on first use.

## Step 4 — Deploy

```powershell
npx.cmd wrangler deploy
```

Wait for `Uploaded hero-motocorp` and the printed URL, e.g.
`https://hero-motocorp.your-subdomain.workers.dev`.

At this point the site is live, lead forms save to D1, and chat uses the built-in offline
brain. Continue to enable the inbox and Gemini.

## Step 5 — Set secrets

**Admin token** (required for `/admin.html`). Generate a long random token first:

```powershell
node -e "console.log(require('crypto').randomBytes(24).toString('hex'))"
```

Copy the output, then:

```powershell
npx.cmd wrangler secret put ADMIN_TOKEN
```

Paste the token when prompted (input is hidden) and press **Enter**. Keep it somewhere safe —
this is the password for your leads inbox.

**Gemini key** (optional, enables the smarter AI assistant). Use the same Google AI Studio key
that's in your local `.env` (`GOOGLE_API_KEY`):

```powershell
npx.cmd wrangler secret put GOOGLE_API_KEY
```

Paste the key and press **Enter**. (Prefer OpenAI/Groq? Use `LLM_API_KEY` + optionally
`LLM_BASE_URL` / `LLM_MODEL`, or `GROQ_API_KEY` instead — same priority order as `server.js`.)

If the health check still shows `"admin": {"configured": false}` after setting secrets, run
`npx.cmd wrangler deploy` once more (secrets usually apply immediately).

## Step 6 — Verify everything

Replace `<your-url>` with your printed URL (e.g. `https://hero-motocorp.rohit.workers.dev`):

```powershell
curl.exe -s <your-url>/api/health
```

Expected highlights: `"runtime":"cloudflare-worker"`, `"storage":{"driver":"d1","bound":true}`,
`"admin":{"configured":true}`, `"llm":{"enabled":true,"provider":"google","model":"gemini-2.5-flash"}`.

Then in the browser:

1. Open `<your-url>` — click around, test the WhatsApp buttons, the calculators, the AI chat.
2. Open `<your-url>/admin.html` → paste your `ADMIN_TOKEN` → inbox opens.
3. Submit a real test enquiry on the site → it appears in the inbox within seconds.
4. Change its status (e.g. **Contacted**) and add a note → **Save** → refresh → it persisted.
5. Delete your test lead later right in the inbox (**Delete → Yes, delete**) or via the CLI (see [Managing leads and backups](#managing-leads-and-backups)).

> **Rate limits:** the free Worker keeps rate limits in memory per isolate (best-effort,
> alongside Cloudflare's built-in DDoS protection). That's plenty for a local dealership.

---

## New-lead notifications (free)

You get alerted when a new enquiry/booking arrives, in two independent ways:

### 1. Alerts in the admin panel (works right now, no setup)

Open `/admin.html` → log in → click **Alerts: off** in the header (it turns into **Alerts: on**).
Allow browser notifications when asked. While the inbox tab is open:

- It checks for new leads **every 20 seconds** and immediately when you switch back to the tab.
- On a new lead you get a **beep**, an **in-page banner**, a **desktop notification** (if allowed) and a count in the tab title when the tab is in the background.
- The setting is saved per browser, so it stays on next time.

This only fires while the tab is open. To get alerts when the panel is closed, set up a channel below.

### 2. Phone / email alerts (arrive even when the panel is closed)

Set any combination of these Worker secrets — each channel works on its own. When a lead is
saved, the Worker sends the alert in the background (8s timeout; a failed alert never blocks
the visitor's form). Lead details sent are: name, phone, looking-for (intent + model),
message, source, lead ID, time (IST) and a one-tap WhatsApp reply link.

**Telegram bot — recommended: free, instant push on phone + desktop**

1. Install Telegram and message **@BotFather** → send `/newbot` → give it a name (e.g. `Anand Hero Leads Bot`).
2. BotFather replies with a **token** like `123456789:AAH...`. Copy it.
3. Set the token on the Worker:
   ```powershell
   npx.cmd wrangler secret put TELEGRAM_BOT_TOKEN
   ```
   Paste the token, press **Enter**.
4. Open your new bot in Telegram and send it any message (e.g. `hi`) — a bot can't message you first.
5. Find your numeric **chat id**: open `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser
   and look for `"chat":{"id":123456789,...}` (or message **@userinfobot** to get your ID).
6. Save it:
   ```powershell
   npx.cmd wrangler secret put TELEGRAM_CHAT_ID
   ```
   Paste the number and press **Enter**. For a group chat, add the bot to the group and use the
   negative group id (e.g. `-1001234567890`); you can set several ids separated by commas.

**Email via Resend — free tier (100 emails/day)**

1. Sign up free at <https://resend.com> and create an **API key** (API Keys → Create API Key).
2. ```powershell
   npx.cmd wrangler secret put RESEND_API_KEY      # paste the API key
   npx.cmd wrangler secret put NOTIFY_EMAIL        # where alerts go (use your Resend signup email)
   ```
3. Until you verify your own domain in Resend, mail is sent from `onboarding@resend.dev` and
   can only go to your Resend account email — which is perfect for alerts. Later, verify a
   domain and optionally set `NOTIFY_FROM` (e.g. `Anand Hero Leads <leads@yourdomain.in>`).

**ntfy — free push app (no account needed)**

1. Install the **ntfy** app (Android / iOS / desktop) from <https://ntfy.sh> and subscribe to a
   long random topic name (treat the topic like a password — anyone who knows it can read it).
2. ```powershell
   npx.cmd wrangler secret put NTFY_TOPIC          # the same topic name
   ```
   Optional: `NTFY_URL` (self-hosted server, default `https://ntfy.sh`) and `NTFY_TOKEN`
   (if you protect the topic).

**Generic webhook** — already supported: `npx.cmd wrangler secret put LEAD_WEBHOOK_URL` (Zapier / Make / n8n / Google Apps Script). POSTs `{ "type": "lead.created", "dealership": "Anand Hero MotoCorp", "lead": { … } }`.

### Check that alerts are active

```powershell
curl.exe -s https://hero-motocorp.<your-subdomain>.workers.dev/api/health
```

Look for `"notifications":{"channels":["telegram"]}` (or `email` / `ntfy` / `webhook`; empty list
means no channel is configured yet). Then submit a test enquiry on the website — the alert
should arrive within seconds. Delete the test lead afterwards (see
[Managing leads and backups](#managing-leads-and-backups)).

> Secrets apply immediately — no redeploy needed. If an alert doesn't arrive, run
> `npx.cmd wrangler tail` while submitting a test lead; failures are logged as `[notify] <channel> failed: …`.

---

## Custom domain (free to attach)

**Yes — you can add a custom domain later at no extra Cloudflare cost.**

- If you already own a domain (e.g. `anandhero.in`), Cloudflare lets you attach it to this
  Worker free of charge, with automatic HTTPS. The easiest way is to move the domain's DNS to
  Cloudflare (free plan — change the nameservers at your registrar, then wait for it to go
  active) and then:
  **Cloudflare dashboard → Workers & Pages → `hero-motocorp` → Settings → Domains & Routes →
  Add → Custom domain** → type `anandhero.in` (or `www.anandhero.in`, or both) → **Add domain**.
  Cloudflare creates the DNS record and SSL certificate automatically.
- Domain not on Cloudflare DNS? Choose **Add route** / custom domain and add the shown CNAME
  record at your registrar. Still free on Cloudflare's side.
- The only money involved is **buying the domain name itself** if you don't already own one
  (roughly ₹700–1,200/year for a `.in`; Cloudflare Registrar sells at wholesale price, or buy
  from any registrar). Until then, the free `https://hero-motocorp.<subdomain>.workers.dev`
  address works perfectly and is fine for sharing on WhatsApp.

**After attaching the domain** (do this once):

1. Set `url: "https://www.anandhero.in"` (your real domain) in `public/site.config.js`.
2. Rebuild pages: `npm.cmd run build`
3. Redeploy: `npx.cmd wrangler deploy`

(If you also add the apex `anandhero.in` and want one canonical host, add a Redirect Rule in
the Cloudflare dashboard to send apex → `www`, or just pick one host in the custom-domain step.)

---

## Optional: auto-deploy on every GitHub push

Instead of running `wrangler deploy` manually:

1. Make sure the real `database_id` is committed in `wrangler.toml` (don't commit `.env` / `.dev.vars`).
2. Push the repo to GitHub (already at `Rohit-coder-py/hero-motocorp`).
3. Cloudflare dashboard → **Workers & Pages → Create → Import a repository** → pick the repo
   (Workers Builds; the free plan includes a monthly build-minutes allowance that's plenty here).
4. Build command: `npm run build` (optional — the HTML is already committed; running it keeps
   generated pages in sync with `site.config.js`). Deploy command: `npx wrangler deploy`.
5. Add the `ADMIN_TOKEN` and `GOOGLE_API_KEY` secrets in the Worker's dashboard settings
   (**Settings → Variables and Secrets** → Secret). D1 binding comes from `wrangler.toml`.

---

## Local development & testing

| Command | What it does |
| --- | --- |
| `npm.cmd start` | Node server on http://localhost:8787 (`server.js`, file storage in `data/leads.json`) |
| `npm.cmd run cf:dev` | Cloudflare Worker locally on http://localhost:8787 (Wrangler + local D1) |
| `npm.cmd test` | 169 checks against the Node server |
| `npm.cmd run test:cf` | 167 checks against the Worker (real `wrangler dev`, throwaway local D1, no account needed) |
| `npm.cmd run test:notify` | 35 offline checks for lead notification payloads (Telegram, ntfy, email, webhook) |
| `npm.cmd run cf:tail` | Live production logs (lead saves, LLM errors, webhook failures) |
| `npm.cmd run cf:deploy` | Deploy the Worker to Cloudflare |

**Local `cf:dev` secrets:** Wrangler loads your existing `.env` automatically (so
`GOOGLE_API_KEY` works in local Worker dev). For `ADMIN_TOKEN`, copy `.dev.vars.example` to
`.dev.vars` (git-ignored) and set a value — or skip it locally if you don't need the inbox.

The Worker binds D1 locally under `.wrangler/state` (git-ignored). To reset local Worker data,
delete that folder.

---

## Managing leads and backups

- **Dashboard:** Cloudflare dashboard → **Storage & Databases → D1 → `hero-motocorp-leads` →
  Console** — run SQL, e.g. `SELECT COUNT(*) FROM leads;`
- **CLI:**
  ```powershell
  # count
  npx.cmd wrangler d1 execute hero-motocorp-leads --remote --command "SELECT COUNT(*) AS n FROM leads"

  # list recent
  npx.cmd wrangler d1 execute hero-motocorp-leads --remote --command "SELECT id, created_at, name, phone, model, intent, status FROM leads ORDER BY created_at DESC LIMIT 20"

  # delete a test lead
  npx.cmd wrangler d1 execute hero-motocorp-leads --remote --command "DELETE FROM leads WHERE phone = '9876543210'"

  # backup (SQL dump)
  npx.cmd wrangler d1 export hero-motocorp-leads --remote --output=leads-backup.sql
  ```
- **Delete in the inbox:** each enquiry has a **Delete** button. Clicking it shows an inline
  **"Delete this enquiry permanently?"** confirmation with **Cancel** and **Yes, delete**;
  confirming removes the lead from D1 (or `data/leads.json` locally) for good and updates the
  stats. There is no undo, so export a CSV first if you want a copy.
- In the inbox, **Export CSV** downloads the currently filtered list. Take a backup occasionally
  from the dashboard or CLI.
- Lead data is personal information — keep the `ADMIN_TOKEN` private, share the inbox only with
  the dealership team, and don't publish the database.

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| `npm.ps1 cannot be loaded…` (PowerShell) | Use `npm.cmd` and `npx.cmd` as shown above |
| `wrangler login` says no account | Create the free Cloudflare account, re-run login |
| Deploy fails mentioning `database_id` / D1 not found | Complete Step 3 and paste the printed ID into `wrangler.toml` |
| `/admin.html` says inbox not configured (503) | `npx.cmd wrangler secret put ADMIN_TOKEN`, then deploy again if needed |
| AI answers but no Gemini personality | `GOOGLE_API_KEY` secret missing/invalid, or Gemini free quota hit — the offline brain takes over automatically; check `npx.cmd run cf:tail` |
| No phone/email alert on a new lead | Check `GET /api/health` → `notifications.channels`. Re-set the secret name exactly (`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `NTFY_TOPIC`, `RESEND_API_KEY` + `NOTIFY_EMAIL`, …). For Telegram, send the bot a message first and use the numeric chat id from `getUpdates`. Run `npx.cmd run cf:tail` while submitting a test lead and look for `[notify]` errors |
| Admin panel doesn't beep/pop up | Click **Alerts: on** in the inbox header and allow notifications for the site in the browser. The tab must stay open; for alerts when it's closed use Telegram / ntfy / email |
| Worker name already taken / want another URL | Change `name = "hero-motocorp"` in `wrangler.toml` and redeploy |
| Changed phone/address/domain but live site is old | Edit `public/site.config.js` → `npm.cmd run build` → `npx.cmd wrangler deploy` |
| Need to roll back | `npx.cmd wrangler deployments list` then `npx.cmd wrangler rollback [deployment-id]` |

---

## Why this costs ₹0

| Item | Free allowance | This site |
| --- | --- | --- |
| Static pages/assets (Workers Free) | Unlimited requests, free CDN | thousands/day at most |
| Worker API requests | 100,000 / day | a few hundred/day |
| D1 rows written | 100,000 / day | a handful of leads/day |
| D1 storage | Hundreds of MB | a lead ≈ 300 bytes |
| HTTPS + `*.workers.dev` | Free | used |
| Custom domain attachment | Free | later |
| Gemini API (Google AI Studio) | Free tier | a few chats/day; falls back to offline brain on quota limits |
| Credit card | Not required | — |
