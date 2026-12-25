/**
 * layout.mjs — shared HTML shell for the generated pages:
 * icon sprite, <head>, header, footer, modals, mobile bar, lead form.
 * Everything here is build-time only (Node).
 */
import siteConfig from "../../public/site.config.js";
import models from "../../public/data/models.js";
import { CONFIG, fmtINR, escapeHtml as esc, fullAddress, telHref, mapsDirectionsUrl, mapsEmbedUrl, waLink, WA_TEXTS } from "../../public/js/core.js";

export { CONFIG, models, esc };

const h = (v) => esc(v == null ? "" : String(v));

/* ───────────────────────────── icons ───────────────────────────── */

const ICONS = {
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.2 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  whatsapp: '<path d="M3.5 20.5l1.3-4.1A8.2 8.2 0 1 1 8 19.3L3.5 20.5z"/><path d="M8.7 8.2c.2-.4.4-.5.7-.5h.5c.2 0 .4 0 .6.5l.7 1.6c.1.3 0 .5-.1.7l-.5.6c-.1.2-.2.3 0 .6.5.9 1.3 1.7 2.3 2.2.3.2.5.1.6 0l.6-.7c.2-.2.4-.2.6-.1l1.6.8c.3.1.4.3.4.5 0 .7-.5 1.6-1.2 1.8-.6.2-1.4.2-2.4-.2-1.2-.4-2.5-1.2-3.7-2.5-1-1.1-1.7-2.3-2-3.3-.3-.9-.1-1.7.3-2.2z" fill="currentColor" stroke="none"/>',
  "map-pin": '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3.5 7l8.5 6 8.5-6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/><path d="M8 14h2M14 14h2M8 17.5h2"/>',
  "arrow-right": '<path d="M4 12h16M14 6l6 6-6 6"/>',
  "arrow-up-right": '<path d="M7 17L17 7M8 7h9v9"/>',
  "check-circle": '<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.4 2.4 4.6-5.2"/>',
  check: '<path d="M4.5 12.5l5 5L19.5 6.5"/>',
  star: '<path d="M12 3.2l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17.2l-5.4 2.9 1-6.1L3.2 9.7l6.1-.9L12 3.2z" fill="currentColor" stroke="none"/>',
  shield: '<path d="M12 3l7.5 3v5.5c0 4.6-3.1 8.2-7.5 9.5-4.4-1.3-7.5-4.9-7.5-9.5V6L12 3z"/><path d="M8.7 12l2.3 2.3 4.3-4.6"/>',
  zap: '<path d="M13 2.5L4.5 13.5H11l-1 8 8.5-11H12l1-8z"/>',
  wrench: '<path d="M14.7 6.3a4.5 4.5 0 0 0-6 5.8L3 17.8V21h3.2l5.7-5.7a4.5 4.5 0 0 0 5.8-6l-2.7 2.7-2.4-.6-.6-2.4 2.7-2.7z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  send: '<path d="M21 3L10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5 21 3z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
  volume: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11"/>',
  mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  sparkles: '<path d="M12 3l1.7 4.8L18.5 9.5l-4.8 1.7L12 16l-1.7-4.8L5.5 9.5l4.8-1.7L12 3z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z"/>',
  "chevron-down": '<path d="M6 9l6 6 6-6"/>',
  rupee: '<path d="M7 4h10M7 8.5h10M7 4c5 0 7 1.8 7 4.5S12 13 7 13l8 7"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-15 0 10-5 15-13 15H5z"/><path d="M5 19c3-4 6-7 11-9"/>',
  battery: '<rect x="2.5" y="7.5" width="16" height="9" rx="2.5"/><path d="M21.5 10.5v3"/><path d="M6 11v2M9.5 11v2M13 11v2"/>',
  plug: '<path d="M9 3v5M15 3v5M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0V8zM12 17v4"/>',
  "file-text": '<path d="M6 3h8l4 4v14H6V3z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  navigation: '<path d="M3 11l18-8-8 18-2-8-8-2z"/>',
  message: '<path d="M4 5h16v11H9l-5 4V5z"/><path d="M8 9.5h8M8 12.5h5"/>',
  calculator: '<rect x="5" y="2.5" width="14" height="19" rx="3"/><path d="M8.5 7h7M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01M8.5 15h.01M12 15h.01M15.5 15h.01M8.5 18.2h.01M12 18.2h.01M15.5 18.2h.01"/>',
  award: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14l-1.5 7 5-2.6 5 2.6-1.5-7"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-3.6 3.2-6 6.5-6s6 2.4 6.5 6"/><path d="M16 5.2a3.4 3.4 0 0 1 0 6.6M18 14.2c2 .8 3.2 2.8 3.5 5.8"/>',
  "credit-card": '<rect x="2.5" y="5" width="19" height="14" rx="3"/><path d="M2.5 10h19M6.5 15h4"/>',
  percent: '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  repeat: '<path d="M4 11a7 7 0 0 1 12-4l2 2M20 13a7 7 0 0 1-12 4l-2-2"/><path d="M18 4v5h-5M6 20v-5h5"/>',
  headset: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2.5" y="13" width="4.5" height="7" rx="2"/><rect x="17" y="13" width="4.5" height="7" rx="2"/><path d="M19.5 20v.5a2.5 2.5 0 0 1-2.5 2.5h-3"/>',
  "external-link": '<path d="M13 4h7v7M20 4l-9 9M10 5H5v14h14v-5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  home: '<path d="M3.5 11L12 4l8.5 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/>',
};

export function icon(name, cls = "") {
  return `<svg class="icon${cls ? " " + cls : ""}" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;
}

export function sprite() {
  const symbols = Object.entries(ICONS)
    .map(([k, d]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${d}</symbol>`)
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true" focusable="false"><defs>${symbols}</defs></svg>`;
}

/* ───────────────────────────── meta / shell ───────────────────────────── */

export function jsonLdScript(obj) {
  return `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, "\\u003c")}</script>`;
}

export function dealerSchema() {
  const c = CONFIG.contact;
  const a = CONFIG.address;
  const base = CONFIG.url.replace(/\/$/, "");
  const addr = { "@type": "PostalAddress", addressLocality: a.village, addressRegion: a.state, addressCountry: a.country || "IN" };
  if (a.street) addr.streetAddress = a.street;
  if (a.district) addr.addressLocality = `${a.village}, ${a.block}`;
  if (a.pin) addr.postalCode = a.pin;
  return {
    "@context": "https://schema.org",
    "@type": "AutoDealer",
    "@id": `${base}/#dealer`,
    name: CONFIG.dealership.name,
    alternateName: ["Hero showroom Hansdiha", "Hero Honda Hansdiha", "VIDA Hansdiha", "Anand Hero"],
    description: CONFIG.dealership.description,
    url: base + "/",
    telephone: c.phoneE164,
    email: c.email,
    image: `${base}/assets/hero-logo.png`,
    logo: `${base}/assets/hero-logo.png`,
    priceRange: "₹₹",
    currenciesAccepted: "INR",
    paymentAccepted: "Cash, UPI, Debit Card, Credit Card, Finance",
    address: addr,
    geo: { "@type": "GeoCoordinates", latitude: a.lat, longitude: a.lng },
    hasMap: mapsDirectionsUrl(),
    areaServed: CONFIG.serviceAreas.map((name) => ({ "@type": "Place", name })),
    brand: [
      { "@type": "Brand", name: "Hero MotoCorp" },
      { "@type": "Brand", name: "VIDA" },
    ],
    openingHoursSpecification: CONFIG.hours.map((x) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: x.days.includes("–") || x.days.includes("-") ? ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] : [x.days],
      opens: x.open,
      closes: x.close,
    })),
    department: [
      { "@type": "AutoDealer", name: "Hero MotoCorp motorcycles & scooters" },
      { "@type": "AutoDealer", name: "VIDA electric scooters" },
    ],
    founder: { "@type": "Person", name: CONFIG.owner.name, jobTitle: CONFIG.owner.role },
  };
}

export function faqSchema(faqs) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export function breadcrumbSchema(items) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: CONFIG.url.replace(/\/$/, "") + it.href,
    })),
  };
}

const NAV = [
  { href: "/", label: "Home", key: "home" },
  { href: "/models.html", label: "Models", key: "models" },
  { href: "/electric.html", label: "Electric (VIDA)", key: "electric" },
  { href: "/finance.html", label: "Finance & EMI", key: "finance" },
  { href: "/about.html", label: "About Ashish", key: "about" },
  { href: "/contact.html", label: "Contact", key: "contact" },
];

/* ───────────────────────────── header / footer ───────────────────────────── */

export function header(active = "") {
  const c = CONFIG.contact;
  const hoursLine = CONFIG.hours.map((x) => `${x.days}: ${x.label}`).join(" · ");
  return `
<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header" id="siteHeader">
  <div class="topbar">
    <div class="container topbar-inner">
      <span class="topbar-item topbar-loc">${icon("map-pin")}${h(CONFIG.address.landmark)}</span>
      <span class="topbar-item topbar-hours">${icon("clock")}${h(hoursLine)}</span>
      <a class="topbar-item topbar-call" href="${telHref()}">${icon("phone")}${h(c.phoneDisplay)}</a>
    </div>
  </div>
  <div class="container nav-inner">
    <a class="brand" href="/" aria-label="${h(CONFIG.dealership.name)} — home">
      <img class="brand-logo" src="/assets/hero-logo.png" alt="Hero" width="2078" height="757">
      <span class="brand-divider" aria-hidden="true"></span>
      <span class="brand-text"><strong>Anand Hero</strong><small>MotoCorp • Hansdiha</small></span>
    </a>
    <nav class="nav-links" id="navLinks" aria-label="Main navigation">
      ${NAV.map((n) => `<a href="${n.href}"${n.key === active ? ' class="active" aria-current="page"' : ""}>${n.label}</a>`).join("")}
      <div class="nav-mobile-cta">
        <a class="btn btn-wa btn-sm" href="${waLink(WA_TEXTS.general)}" target="_blank" rel="noopener" data-wa="general">${icon("whatsapp")}WhatsApp</a>
        <a class="btn btn-ghost btn-sm" href="${telHref()}">${icon("phone")}Call now</a>
      </div>
    </nav>
    <div class="nav-actions">
      <a class="btn btn-wa btn-sm" href="${waLink(WA_TEXTS.general)}" target="_blank" rel="noopener" data-wa="general">${icon("whatsapp")}WhatsApp us</a>
      <button class="nav-toggle" id="navToggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="navLinks"><span></span><span></span><span></span></button>
    </div>
  </div>
</header>`;
}

export function footer() {
  const c = CONFIG.contact;
  const y = new Date().getFullYear();
  const popular = ["splendor-plus", "xtreme-125r", "xpulse-210", "destini-125", "vida-vx2-plus"];
  return `
<footer class="site-footer">
  <div class="container">
    <div class="footer-grid">
      <div class="footer-brand">
        <img class="footer-logo" src="/assets/hero-logo.png" alt="Hero" width="2078" height="757">
        <p>${h(CONFIG.dealership.description)}</p>
        <div class="footer-cta">
          <a class="btn btn-wa btn-sm" href="${waLink(WA_TEXTS.general)}" target="_blank" rel="noopener" data-wa="general">${icon("whatsapp")}WhatsApp Ashish</a>
          <a class="btn btn-outline-light btn-sm" href="${telHref()}">${icon("phone")}Call the showroom</a>
        </div>
        <div class="footer-social">
          <a href="${waLink(WA_TEXTS.price("Hero two-wheeler"))}" target="_blank" rel="noopener">${icon("message")}Get today's offers</a>
          <a href="/electric.html">${icon("zap")}Explore VIDA EVs</a>
        </div>
      </div>
      <div class="footer-col footer-explore">
        <h4>Explore</h4>
        <ul>
          ${NAV.map((n) => `<li><a href="${n.href}">${n.label}</a></li>`).join("")}
          <li><a href="/privacy.html">Privacy policy</a></li>
          <li><a href="/terms.html">Terms of use</a></li>
        </ul>
      </div>
      <div class="footer-col">
        <h4>Popular models</h4>
        <ul>
          ${popular.map((id) => { const m = models.find((x) => x.id === id); return m ? `<li><a href="/models.html#model-${m.id}" data-open-model="${m.id}">${h(m.name)}</a></li>` : ""; }).join("")}
          <li><a href="/models.html">View all models →</a></li>
        </ul>
      </div>
      <div class="footer-col">
        <h4>Visit the showroom</h4>
        <ul class="footer-contact">
          <li>${icon("map-pin")}<span>${h(fullAddress())}<br><small>${h(CONFIG.dealership.shortName)} • ${h(CONFIG.dealership.brand)} &amp; VIDA</small></span></li>
          <li>${icon("clock")}<span>${CONFIG.hours.map((x) => `${h(x.days)}: ${h(x.label)}`).join("<br>")}</span></li>
          <li>${icon("phone")}<a href="${telHref()}">${h(c.phoneDisplay)}</a></li>
          <li>${icon("mail")}<a href="mailto:${h(c.email)}">${h(c.email)}</a></li>
        </ul>
      </div>
    </div>
    <div class="footer-bottom">
      <span>© ${y} ${h(CONFIG.dealership.legalName)}, Hansdiha. All rights reserved.</span>
      <nav aria-label="Legal">
        <a href="/privacy.html">Privacy</a>
        <a href="/terms.html">Terms</a>
        <a href="/contact.html">Contact</a>
        <a href="${mapsDirectionsUrl()}" target="_blank" rel="noopener">Directions</a>
      </nav>
    </div>
    <p class="footer-disclaimer">Prices shown on this website are indicative ex-showroom figures and are subject to change without notice. Actual on-road price varies by variant, colour, insurance, registration and location. Mileage figures (*) are user/expert reported and EV ranges are IDC certified — real-world figures vary. EMI figures are illustrative estimates, not a loan offer; finance is subject to lender approval. Offers, if any, are time-bound and subject to terms. Hero, Hero MotoCorp, VIDA and model names are trademarks of their respective owners. This is an independent dealership website.</p>
  </div>
</footer>`;
}

export function mobileBar() {
  return `
<nav class="mobile-bar" aria-label="Quick actions">
  <a class="mobile-bar-btn" href="${telHref()}">${icon("phone")}Call</a>
  <a class="mobile-bar-btn mobile-bar-wa" href="${waLink(WA_TEXTS.general)}" target="_blank" rel="noopener" data-wa="general">${icon("whatsapp")}WhatsApp</a>
  <button class="mobile-bar-btn is-red" type="button" data-open-lead="test-ride">${icon("calendar")}Test ride</button>
</nav>`;
}

/* ───────────────────────────── lead forms ───────────────────────────── */

export function modelOptions(selected = "", { placeholder = "Not sure yet — help me choose" } = {}) {
  const groups = [
    ["Motorcycles", models.filter((m) => m.category === "bike")],
    ["Scooters", models.filter((m) => m.category === "scooter")],
    ["VIDA Electric scooters", models.filter((m) => m.category === "ev")],
  ];
  const empty = placeholder === null || placeholder === false ? "" : `<option value="">${h(placeholder)}</option>`;
  return empty + groups
    .map(([label, list]) => `<optgroup label="${h(label)}">${list.map((m) => `<option value="${m.id}"${m.id === selected ? " selected" : ""}>${h(m.name)} — from ${fmtINR(m.price)}*</option>`).join("")}</optgroup>`)
    .join("");
}

export function leadForm({
  id,
  intent = "best-price",
  source = "website",
  withModel = true,
  selectedModel = "",
  messagePlaceholder = "e.g. Interested in the drum variant, on-road price in Hansdiha",
  submitLabel = "Send my request",
  submitClass = "btn btn-red btn-lg btn-block",
  note = true,
  modelPlaceholder,
} = {}) {
  return `
<div class="lead-form-wrap">
  <form class="lead-form" id="${h(id)}" data-lead-form data-source="${h(source)}" novalidate>
    <input type="hidden" name="intent" value="${h(intent)}">
    <input type="text" name="company" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
    <div class="form-row">
      <label class="field" for="${h(id)}-name"><span>Your name</span>
        <input id="${h(id)}-name" name="name" type="text" autocomplete="name" placeholder="e.g. Rahul Kumar" maxlength="60" required data-autofocus>
        <span class="err" aria-live="polite"></span>
      </label>
      <label class="field" for="${h(id)}-phone"><span>WhatsApp / mobile number</span>
        <span class="phone-field"><span>+91</span><input id="${h(id)}-phone" name="phone" type="tel" inputmode="numeric" autocomplete="tel-national" placeholder="98765 43210" maxlength="16" required></span>
        <span class="err" aria-live="polite"></span>
      </label>
    </div>
    ${withModel ? `<label class="field" for="${h(id)}-model"><span>Model you're interested in</span>
      <select id="${h(id)}-model" name="model">${modelOptions(selectedModel, modelPlaceholder ? { placeholder: modelPlaceholder } : undefined)}</select>
    </label>` : ""}
    <label class="field" for="${h(id)}-msg"><span>Anything we should know? <em class="opt">(optional)</em></span>
      <textarea id="${h(id)}-msg" name="message" rows="2" maxlength="600" placeholder="${h(messagePlaceholder)}"></textarea>
    </label>
    <div class="form-error-banner" data-form-error role="alert"></div>
    <button class="${submitClass}" type="submit">${h(submitLabel)} ${icon("arrow-right")}</button>
    ${note ? `<p class="form-note">By submitting you agree to be contacted on call or WhatsApp about your enquiry. We never sell your details. See our <a href="/privacy.html">privacy policy</a>.</p>` : ""}
  </form>
  <div class="form-success" data-success aria-live="polite"></div>
</div>`;
}

export function modals() {
  return `
<div class="modal" id="leadModal" aria-hidden="true" role="dialog" aria-modal="true" aria-labelledby="leadModalTitle">
  <div class="modal-backdrop" data-close-modal></div>
  <div class="modal-card" role="document">
    <button class="modal-close" type="button" aria-label="Close" data-close-modal>${icon("x")}</button>
    <div class="modal-head">
      <span class="modal-context hide" id="leadModalContext"></span>
      <h3 id="leadModalTitle">Get the best price &amp; offers</h3>
      <p id="leadModalSub">Share your details and we'll send the variant-wise on-road price and today's offers.</p>
    </div>
    ${leadForm({ id: "leadModalForm", intent: "best-price", source: "modal", submitLabel: "Send my request" })}
  </div>
</div>
<div class="modal" id="modelModal" aria-hidden="true" role="dialog" aria-modal="true" aria-label="Model details">
  <div class="modal-backdrop" data-close-modal></div>
  <div class="modal-card wide" role="document">
    <button class="modal-close" type="button" aria-label="Close" data-close-modal>${icon("x")}</button>
    <div id="modelModalContent"></div>
  </div>
</div>
<div class="toast-wrap" id="toastWrap" aria-live="polite" aria-atomic="false"></div>`;
}

/* ───────────────────────────── layout ───────────────────────────── */

export function layout({
  title,
  description,
  path = "/",
  active = "",
  body = "",
  scripts = [],
  jsonLd = [],
  noindex = false,
  bodyClass = "",
  includeShell = true,
  extraCss = [],
  headExtra = "",
  schema = true,
}) {
  const base = CONFIG.url.replace(/\/$/, "");
  const canonical = base + (path === "/" ? "/" : path);
  const fullTitle = title.includes("Anand Hero") ? title : `${title} | Anand Hero MotoCorp, Hansdiha`;
  const schemas = schema ? [dealerSchema(), ...jsonLd.filter(Boolean)] : [];
  const head = `
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${h(fullTitle)}</title>
<meta name="description" content="${h(description)}">
<link rel="canonical" href="${canonical}">
<meta name="robots" content="${noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large"}">
<meta name="theme-color" content="#0c0d11">
<meta name="author" content="${h(CONFIG.dealership.name)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${h(CONFIG.dealership.name)}">
<meta property="og:title" content="${h(fullTitle)}">
<meta property="og:description" content="${h(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${base}/assets/models/xpulse-210.webp">
<meta property="og:locale" content="en_IN">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${h(fullTitle)}">
<meta name="twitter:description" content="${h(description)}">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/assets/favicon.svg">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800;900&family=Manrope:wght@400;500;600;700;800&display=swap">
<link rel="stylesheet" href="/css/base.css">
<link rel="stylesheet" href="/css/components.css">
<link rel="stylesheet" href="/css/sections.css">
<link rel="stylesheet" href="/css/chat.css">
${extraCss.map((c) => `<link rel="stylesheet" href="${c}">`).join("\n")}
<script src="/js/boot.js"></script>
${headExtra}
${schemas.map(jsonLdScript).join("\n")}`;

  if (!includeShell) {
    return `<!doctype html>
<html lang="en-IN">
<head>${head}</head>
<body${bodyClass ? ` class="${h(bodyClass)}"` : ""}>
${body}
${scripts.map((s) => `<script type="module" src="${s}"></script>`).join("\n")}
</body>
</html>`;
  }

  return `<!doctype html>
<html lang="en-IN">
<head>${head}
</head>
<body${bodyClass ? ` class="${h(bodyClass)}"` : ""}>
${sprite()}
${header(active)}
<main id="main">
${body}
</main>
${footer()}
${mobileBar()}
${modals()}
<script type="module" src="/js/app.js"></script>
${scripts.map((s) => `<script type="module" src="${s}"></script>`).join("\n")}
</body>
</html>`;
}

/* ───────────────────────────── shared section helpers ───────────────────────────── */

export function sectionHead({ eyebrow, title, text, light = false, green = false, left = false, id = "" }) {
  return `<div class="section-head${left ? " left" : ""} reveal"${id ? ` id="${id}"` : ""}>
    ${eyebrow ? `<span class="eyebrow${light ? " eyebrow-light" : ""}${green ? " eyebrow-green" : ""}">${eyebrow}</span>` : ""}
    <h2>${title}</h2>
    ${text ? `<p>${text}</p>` : ""}
  </div>`;
}

export function faqHtml(faqs) {
  return `<div class="faq-list reveal">${faqs
    .map((f) => `<details class="faq-item"><summary>${h(f.q)}</summary><p class="faq-a">${h(f.a)}</p></details>`)
    .join("\n")}</div>`;
}

export function mapCard() {
  return `<div class="map-card reveal">
    <div class="map-frame">
      <div class="map-fallback" aria-hidden="true">
        <span class="map-pin-badge">${icon("map-pin")}</span>
        <strong>${h(CONFIG.address.village)}, ${h(CONFIG.address.block)}</strong>
        <small>${h(CONFIG.address.district)}, ${h(CONFIG.address.state)} — map loading… <a href="${mapsDirectionsUrl()}" target="_blank" rel="noopener">Open in Google Maps</a></small>
      </div>
      <iframe src="${mapsEmbedUrl()}" title="Map showing Hansdiha, Saraiyahat, Dumka, Jharkhand" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
    </div>
    <div class="map-foot">
      <div><strong>${h(CONFIG.dealership.name)}</strong><span>${h(fullAddress())}</span></div>
      <a class="btn btn-dark btn-sm" href="${mapsDirectionsUrl()}" target="_blank" rel="noopener">${icon("navigation")}Get directions</a>
    </div>
  </div>`;
}

export function pageHero({ crumbs = [], eyebrow, title, lead, ctas = "", chips = "", art = "" }) {
  return `<section class="page-hero${art && art.green ? " ev-hero" : ""}">
    <div class="container">
      ${crumbs.length ? `<nav class="breadcrumbs" aria-label="Breadcrumb">${crumbs.map((c, i) => `${i ? '<span aria-hidden="true">/</span>' : ""}${c.href ? `<a href="${c.href}">${h(c.name)}</a>` : `<span aria-current="page">${h(c.name)}</span>`}`).join("")}</nav>` : ""}
      <div class="page-hero-grid${art ? "" : " single"}">
        <div>
          ${eyebrow ? `<span class="eyebrow eyebrow-light${art && art.green ? " eyebrow-green" : ""}">${eyebrow}</span>` : ""}
          <h1>${title}</h1>
          <p class="hero-lead">${lead}</p>
          ${ctas ? `<div class="hero-ctas">${ctas}</div>` : ""}
          ${chips ? `<div class="stat-chips">${chips}</div>` : ""}
        </div>
        ${art ? `<div class="page-hero-art"><img src="${art.src}" alt="${h(art.alt)}" width="952" height="536" fetchpriority="high"></div>` : ""}
      </div>
    </div>
  </section>`;
}
