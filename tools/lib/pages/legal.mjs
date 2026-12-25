/**
 * legal.mjs — privacy, terms, 404 and admin page bodies (build time)
 */
import { icon, esc as h, CONFIG, pageHero, sprite, sectionHead } from "../layout.mjs";
import { waLink, WA_TEXTS, telHref, fullAddress } from "../../../public/js/core.js";

const UPDATED = "December 2026";

function proseWrap(title, lead, inner) {
  const hero = pageHero({
    crumbs: [{ name: "Home", href: "/" }, { name: title }],
    eyebrow: "Legal &amp; policies",
    title,
    lead,
  });
  return `${hero}<section class="section"><div class="container"><div class="prose reveal">
    <span class="updated">${icon("clock")}Last updated: ${UPDATED}</span>
    ${inner}
  </div></div></section>`;
}

export function privacyBody() {
  const c = CONFIG.contact;
  const inner = `
<h2>1. Who we are</h2>
<p>This website is operated by ${h(CONFIG.dealership.legalName)} (“we”, “us”, “our”), a Hero MotoCorp dealership located at ${h(fullAddress())}. For any privacy question or request, contact us on WhatsApp / phone at <a href="${telHref()}">${h(c.phoneDisplay)}</a> or by email at <a href="mailto:${h(c.email)}">${h(c.email)}</a>.</p>

<h2>2. What information we collect</h2>
<h3>Information you give us</h3>
<ul>
  <li><strong>Enquiry &amp; test-ride details</strong> — your name, mobile number, the model you are interested in, your message and the page you were on when you submitted a form.</li>
  <li><strong>AI assistant chat</strong> — the messages you type or speak to the assistant, and any name, mobile number and model you share when booking a test ride through chat.</li>
  <li><strong>WhatsApp &amp; calls</strong> — when you tap a WhatsApp or call button, your own phone/WhatsApp app opens with a pre-filled message. We only receive what you choose to send us.</li>
</ul>
<h3>Information collected automatically</h3>
<p>Like most websites, our hosting server may record basic technical information such as your IP address, browser type, the pages requested and timestamps, in standard server logs, to keep the site secure and working. We do not use advertising trackers or third-party analytics scripts on this website.</p>

<h2>3. How we use your information</h2>
<ul>
  <li>To respond to your enquiry and share prices, offers, EMI options and model details.</li>
  <li>To arrange and confirm test rides and callbacks.</li>
  <li>To help with finance, exchange, insurance, registration and service requests you ask about.</li>
  <li>To keep internal records of enquiries and follow-ups.</li>
  <li>To protect the website against spam, abuse and fraud (for example, rate limiting form submissions).</li>
</ul>
<p>We do not sell, rent or trade your personal information. We do not send marketing messages to numbers that only submitted an enquiry, unless you ask us to share offers.</p>

<h2>4. AI assistant</h2>
<p>Our chat assistant is designed to answer questions about our models, prices, EMI and showroom using a built-in rule-based “brain”. If the site administrator has connected a third-party AI provider, the messages you send in chat (and your device’s request) may be processed by that provider to generate a response. Please do not share sensitive information such as bank account numbers, OTPs, Aadhaar numbers or card details in the chat. Test-ride bookings made in chat are stored the same way as form enquiries.</p>

<h2>5. How leads are stored &amp; shared</h2>
<p>Form and chat bookings are stored on the dealership’s server in a leads file accessible only with the admin token. If the dealership has configured a lead-notification webhook, new leads are also sent to that internal tool (for example a CRM or spreadsheet). We share information with Hero MotoCorp, VIDA, finance partners or insurers only as needed to process a request you have made (for example a finance application or warranty claim), or where required by law.</p>

<h2>6. Cookies &amp; browser storage</h2>
<p>We do not use advertising cookies. The website uses your browser’s <code>sessionStorage</code> only for small conveniences: remembering whether you dismissed the chat teaser, your read-aloud preference, and (for administrators only) the admin token for the current browser tab. Fonts are loaded from Google Fonts and maps are embedded from Google Maps; those providers may receive your IP address when those resources load.</p>

<h2>7. How long we keep information</h2>
<p>Enquiry records are kept for as long as needed to respond and for reasonable business follow-up, and then deleted or archived securely. You can ask us to delete your enquiry sooner (see below).</p>

<h2>8. Your choices &amp; rights</h2>
<ul>
  <li>Ask us what information we hold about you, or ask us to correct or delete it.</li>
  <li>Ask us to stop contacting you about an enquiry.</li>
  <li>Withdraw consent for future contact at any time.</li>
</ul>
<p>To make a request, message us on WhatsApp at <a href="${waLink(WA_TEXTS.general)}" target="_blank" rel="noopener">${h(c.phoneDisplay)}</a> or email <a href="mailto:${h(c.email)}">${h(c.email)}</a>. We may ask a simple verification question (such as the number you originally used) before acting.</p>

<h2>9. Children</h2>
<p>This website is intended for people who are at least 18 years old. We do not knowingly collect personal information from children. A test ride requires a valid driving licence.</p>

<h2>10. Security</h2>
<p>We use reasonable technical measures — including token-protected access to the leads inbox and HTTPS when the site is served over HTTPS — to protect your information. No method of transmission or storage is completely secure, so please avoid sharing sensitive financial or identity documents through chat.</p>

<h2>11. Changes to this policy</h2>
<p>We may update this policy as our services or the website change. The “Last updated” date at the top will show when it was revised.</p>

<h2>12. Contact</h2>
<p>${h(CONFIG.dealership.legalName)}<br>${h(fullAddress())}<br>Phone / WhatsApp: ${h(c.phoneDisplay)}<br>Email: ${h(c.email)}</p>`;
  return proseWrap("Privacy policy", "How we handle the details you share with us — in plain language.", inner);
}

export function termsBody() {
  const c = CONFIG.contact;
  const inner = `
<h2>1. Using this website</h2>
<p>By using this website you agree to these terms. The website is an information and enquiry platform for ${h(CONFIG.dealership.legalName)} (“we”, “us”, “our”), a dealership in Hansdiha, Saraiyahat, Dumka, Jharkhand. If you do not agree with these terms, please do not use the website.</p>

<h2>2. Prices, images &amp; specifications are indicative</h2>
<ul>
  <li>All prices shown are <strong>indicative ex-showroom starting prices</strong> in Indian Rupees, collected from public sources in December 2026. They are for information only and are <strong>not a quotation or offer</strong>.</li>
  <li>The actual on-road price depends on the variant, colour, insurance, registration/RTO charges, accessories and any applicable taxes — and may change without notice.</li>
  <li>Mileage figures marked with * are user/expert-reported real-world averages. Electric ranges are IDC (Indian Driving Cycle) certified figures. Actual figures vary with riding style, load, terrain, weather, fuel quality and battery condition.</li>
  <li>Product images are illustrative and sourced from public listings; colours, graphics and variants in stock may differ. Specifications are believed accurate but may contain errors or be updated by the manufacturer.</li>
  <li>Please confirm the exact variant, price, offers and delivery timeline with our team before paying any amount.</li>
</ul>

<h2>3. Enquiries, test rides &amp; bookings</h2>
<ul>
  <li>Submitting a form or chatting with the AI assistant is a <strong>request</strong>, not a confirmed booking. A test-ride slot or callback is confirmed only when our team contacts you.</li>
  <li>Test rides are free of cost, subject to model availability, showroom timings and safety requirements — carry a valid driving licence and wear a helmet.</li>
  <li>We may call, message or WhatsApp you on the number you provide to respond to your request.</li>
</ul>

<h2>4. Finance &amp; EMI estimates</h2>
<p>EMI figures from our calculators are illustrative mathematical estimates based on the values you enter (price, down payment, interest rate, tenure). They are not a loan offer or sanction. Finance is provided by third-party lenders and is subject to their eligibility checks, documents, approved interest rate, processing fees and terms. Exchange valuations are indicative until physical inspection.</p>

<h2>5. AI assistant</h2>
<p>Our AI assistant is an automated tool that replies using our catalogue and website information, or (if configured) a third-party language model. It may make mistakes or give outdated/incorrect information, and its replies do not create any binding obligation on us. Voice input and read-aloud features depend on your browser and are not guaranteed to work on every device. Always verify prices, offers and finance terms with our team on WhatsApp or by phone.</p>

<h2>6. Acceptable use</h2>
<p>You agree not to misuse the website — including submitting false enquiries, spamming forms or chat, attempting to access admin areas without authorisation, scraping content at scale, or interfering with the website’s security or availability.</p>

<h2>7. Intellectual property &amp; trademarks</h2>
<p>Hero, Hero MotoCorp, VIDA and the model names used on this website are trademarks of their respective owners and are used here only to identify the products we deal in. This is an independent dealership website. Product images and specifications belong to their respective sources. The website’s design, text and original graphics may not be copied without permission.</p>

<h2>8. Third-party links &amp; services</h2>
<p>Links to WhatsApp, Google Maps, Google Fonts, finance partners or other third-party services are provided for convenience. We are not responsible for their content, availability or privacy practices.</p>

<h2>9. Limitation of liability</h2>
<p>We try to keep the website accurate and available, but it is provided on an “as is” and “as available” basis. To the extent permitted by law, we are not liable for any loss or damage arising from reliance on indicative prices, EMI estimates, AI assistant replies, or from the website being unavailable. Nothing in these terms limits rights you have under applicable Indian consumer protection laws.</p>

<h2>10. Governing law</h2>
<p>These terms are governed by the laws of India. Any dispute is subject to the exclusive jurisdiction of the courts at Dumka, Jharkhand.</p>

<h2>11. Changes</h2>
<p>We may update these terms from time to time. The “Last updated” date shows the latest revision.</p>

<h2>12. Contact</h2>
<p>${h(CONFIG.dealership.legalName)}<br>${h(fullAddress())}<br>Phone / WhatsApp: ${h(c.phoneDisplay)}<br>Email: ${h(c.email)}</p>`;
  return proseWrap("Terms of use", "The ground rules for using this website, our calculators and the AI assistant.", inner);
}

export function notFoundBody() {
  return `<section class="error-page">
  <div class="container">
    <div class="error-code" aria-hidden="true">404</div>
    <h1>This road doesn't exist — yet.</h1>
    <p>The page you were looking for has moved, been renamed, or never existed. Let's get you back to the showroom floor.</p>
    <div class="btn-row" style="justify-content:center">
      <a class="btn btn-red btn-lg" href="/">${icon("home")}Back to home</a>
      <a class="btn btn-white btn-lg" href="/models.html">${icon("search")}Browse models</a>
      <a class="btn btn-wa btn-lg" href="${waLink(WA_TEXTS.general)}" target="_blank" rel="noopener">${icon("whatsapp")}WhatsApp Ashish</a>
    </div>
  </div>
</section>`;
}

export function adminBody() {
  return `${sprite()}
<main class="admin-wrap" id="adminMain">
  <header class="admin-top">
    <a class="admin-brand" href="/">
      <img src="/assets/hero-logo.png" alt="Hero" width="2078" height="757">
      <span>Anand Hero <small>Leads inbox</small></span>
    </a>
    <a class="abtn abtn-ghost" href="/">← Back to website</a>
  </header>

  <section class="admin-login" id="adminLogin">
    <span class="admin-kicker">Internal • not indexed</span>
    <h1>Leads inbox</h1>
    <p>Enter your admin token to view enquiries, test-ride requests and AI-chat bookings. On the live site it is the <code>ADMIN_TOKEN</code> Worker secret; in local development it is <code>ADMIN_TOKEN</code> from <code>.env</code>. The token is stored only in this browser tab.</p>
    <form id="adminLoginForm" class="admin-login-form" autocomplete="off" novalidate>
      <label class="afield"><span>Admin token</span>
        <input id="adminToken" type="password" name="token" placeholder="Paste ADMIN_TOKEN here" autocomplete="current-password" spellcheck="false" required>
      </label>
      <p class="admin-error" id="adminLoginError" role="alert" hidden></p>
      <button class="abtn abtn-primary" type="submit">Open leads inbox</button>
    </form>
    <p class="admin-hint">${icon("info")}<span><strong>Live site (Cloudflare):</strong> use the <code>ADMIN_TOKEN</code> Worker secret you set with <code>wrangler secret put ADMIN_TOKEN</code>. <strong>Local server:</strong> use <code>ADMIN_TOKEN</code> from <code>.env</code> &mdash; or, if it isn&rsquo;t set, the random token printed in the server console at startup. See <code>README.md</code> / <code>DEPLOY-CLOUDFLARE.md</code>.</span></p>
  </section>

  <section class="admin-app" id="adminApp" hidden>
    <div class="admin-head">
      <div>
        <span class="admin-kicker">Anand Hero • internal</span>
        <h1>Leads inbox</h1>
      </div>
      <div class="admin-tools">
        <button class="abtn abtn-ghost abtn-alerts" id="adminAlerts" type="button" aria-pressed="false" title="Turn on a beep + desktop notification when a new lead arrives while this tab is open">${icon("bell")}<span id="adminAlertsLabel">Alerts: off</span></button>
        <button class="abtn abtn-ghost" id="adminRefresh" type="button">${icon("repeat")}Refresh</button>
        <button class="abtn abtn-ghost" id="adminExport" type="button">${icon("file-text")}Export CSV</button>
        <button class="abtn abtn-ghost" id="adminLogout" type="button">Lock inbox</button>
      </div>
    </div>
    <div class="admin-stats" id="adminStats"></div>
    <div class="admin-filters">
      <input id="adminSearch" type="search" placeholder="Search name, phone, model, message…" aria-label="Search leads">
      <select id="adminStatus" aria-label="Filter by status">
        <option value="all">All statuses</option>
        <option value="new">New — to call</option>
        <option value="contacted">Contacted</option>
        <option value="quoted">Quote shared</option>
        <option value="won">Booked / Won</option>
        <option value="lost">Lost / Not interested</option>
      </select>
      <span class="admin-count" id="adminCount"></span>
    </div>
    <div class="admin-flash" id="adminFlash" role="status" hidden></div>
    <div class="admin-list" id="adminList"></div>
    <div class="admin-empty" id="adminEmpty" hidden></div>
  </section>
</main>
<div class="toast-wrap" id="toastWrap" aria-live="polite"></div>
<script type="module" src="/js/admin.js?v=20261225"></script>`;
}
