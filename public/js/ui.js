/**
 * ui.js — DOM helpers shared by every page: toasts, lead modal, model modal,
 * model cards and the lead-submission engine. Browser-only.
 */
import {
  CONFIG,
  MODELS,
  fmtINR,
  emiFrom,
  escapeHtml,
  getModel,
  waLink,
  waModelLink,
  WA_TEXTS,
  normalizeIndianPhone,
} from "./core.js";
import siteConfig from "../site.config.js";

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function icon(name, cls = "") {
  return `<svg class="icon${cls ? " " + cls : ""}" aria-hidden="true" focusable="false"><use href="#i-${name}"></use></svg>`;
}

/** Simple markdown-lite → safe HTML (escape first, then **bold**, _italic_, line breaks). */
export function miniMarkdown(text) {
  return escapeHtml(String(text || ""))
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s(])_(.+?)_(?=[\s.,!?)]|$)/g, "$1<em>$2</em>")
    .replace(/\n/g, "<br>");
}

/* ───────────────────────────── toasts ───────────────────────────── */

export function toast(message, type = "info") {
  const wrap = $("#toastWrap") || document.body.appendChild(Object.assign(document.createElement("div"), { id: "toastWrap", className: "toast-wrap" }));
  const el = document.createElement("div");
  el.className = `toast is-${type}`;
  el.setAttribute("role", "status");
  el.innerHTML = `${icon(type === "error" ? "x" : "check-circle")}<span>${escapeHtml(message)}</span>`;
  wrap.appendChild(el);
  setTimeout(() => {
    el.classList.add("out");
    setTimeout(() => el.remove(), 300);
  }, 4200);
}

/* ───────────────────────────── overlays ───────────────────────────── */

const openOverlays = new Set();
let lastFocus = null;

function lockScroll() {
  document.documentElement.style.overflow = openOverlays.size ? "hidden" : "";
}

export function openModal(el) {
  if (!el) return;
  if (!openOverlays.size) lastFocus = document.activeElement;
  openOverlays.add(el);
  el.classList.add("open");
  el.setAttribute("aria-hidden", "false");
  lockScroll();
  const focusable = el.querySelector("[data-autofocus], input:not([type=hidden]):not(.hp), select, button.modal-close");
  setTimeout(() => {
    try {
      (focusable || el.querySelector("button.modal-close"))?.focus({ preventScroll: true });
    } catch {}
  }, 60);
}

export function closeModal(el) {
  if (!el) return;
  openOverlays.delete(el);
  el.classList.remove("open");
  el.setAttribute("aria-hidden", "true");
  lockScroll();
  if (!openOverlays.size && lastFocus && document.contains(lastFocus)) {
    try {
      lastFocus.focus({ preventScroll: true });
    } catch {}
  }
}

export function anyModalOpen() {
  return openOverlays.size > 0;
}

function trapFocus(e) {
  const top = Array.from(openOverlays).pop();
  if (!top || e.key !== "Tab") return;
  const items = $$(
    'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]):not(.hp), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    top
  ).filter((n) => n.offsetParent !== null || n === document.activeElement);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

/* ───────────────────────────── model cards ───────────────────────────── */

export function starsHtml(n = 5) {
  return `<span class="stars" aria-label="${n} out of 5 stars">${Array.from({ length: 5 }, () => icon("star")).join("")}</span>`;
}

export function modelCard(m, { reveal = true, delay = 0 } = {}) {
  const badge = m.badge ? `<span class="badge badge-${m.badge.tone}">${escapeHtml(m.badge.text)}</span>` : "";
  const catLabel = m.category === "ev" ? "Electric" : m.category === "scooter" ? "Scooter" : "Motorcycle";
  const fuelN = m.category === "ev" ? m.battery : m.engine;
  return `<article class="model-card${reveal ? " reveal" : ""}" id="model-${m.id}" style="--delay:${delay}s" data-category="${m.category}">
    <div class="model-media" data-cat="${m.category}">
      ${badge}
      <img src="${m.image}" alt="${escapeHtml(m.alt)}" width="952" height="536" loading="lazy" decoding="async">
    </div>
    <div class="model-body">
      <div class="model-meta"><span>${catLabel}</span><span class="dot"></span><span>${escapeHtml(m.fuel)}</span><span class="dot"></span><span>${escapeHtml(fuelN)}</span></div>
      <h3><a href="/models.html#model-${m.id}" data-open-model="${m.id}">${escapeHtml(m.name)}</a></h3>
      <p class="model-tagline">${escapeHtml(m.tagline)}</p>
      <div class="model-specs">
        <div><small>${m.category === "ev" ? "IDC range" : "Mileage"}</small><strong>${escapeHtml(m.rangeText)}</strong></div>
        <div><small>EMI from</small><strong>${fmtINR(emiFrom(m))}/mo*</strong></div>
      </div>
      <div class="model-price"><span>Starting from</span><strong>${fmtINR(m.price)}*</strong><small>${escapeHtml(m.priceNote)}</small></div>
      <div class="model-actions">
        <a class="btn btn-wa btn-sm" href="${waModelLink(m, m.category === "ev" ? "ev" : "price")}" target="_blank" rel="noopener">${icon("whatsapp")}WhatsApp price</a>
        <button class="btn btn-dark btn-sm" type="button" data-open-lead="${m.category === "ev" ? "ev" : "test-ride"}" data-model="${m.id}">${icon("calendar")}Test ride</button>
      </div>
      <button class="model-details-link" type="button" data-open-model="${m.id}">View details & specs ${icon("arrow-right")}</button>
    </div>
  </article>`;
}

/* ───────────────────────────── lead modal ───────────────────────────── */

const LEAD_PRESETS = {
  "test-ride": {
    title: "Book your free test ride",
    sub: "Share your details and Ashish's team will confirm a convenient test-ride slot on WhatsApp or a call.",
    placeholder: "e.g. Free on Saturday morning, interested in the Splendor Plus",
  },
  ev: {
    title: "Book a VIDA EV test ride",
    sub: "Experience electric for yourself. Tell us your details and we'll arrange a VIDA test ride for you.",
    placeholder: "e.g. I ride about 25 km daily — which VIDA suits me?",
  },
  "best-price": {
    title: "Get the best price & offers",
    sub: "Share your details and we'll send the variant-wise on-road price and today's offers for your chosen model.",
    placeholder: "e.g. Looking for the drum variant in red, on-road price in Hansdiha",
  },
  finance: {
    title: "Check EMI & finance options",
    sub: "Tell us your preferred model or budget — we'll work out a comfortable down payment and monthly EMI plan.",
    placeholder: "e.g. I can pay ₹15,000 down — what will the EMI be?",
  },
  exchange: {
    title: "Exchange your old two-wheeler",
    sub: "Share your details and a little about your old bike. We'll give you an indicative exchange value and a great deal on your new Hero.",
    placeholder: "e.g. 2018 Splendor, good condition, RC available",
  },
  callback: {
    title: "Request a callback",
    sub: "Leave your number and the best time to call — Ashish's team will get back to you.",
    placeholder: "e.g. Please call between 6–8 PM",
  },
  enquiry: {
    title: "Send an enquiry",
    sub: "Have a question about a model, price, finance or service? Send it here and we'll get back to you.",
    placeholder: "Type your question here…",
  },
};

const INTENT_LABELS = {
  "test-ride": "Book a free test ride",
  ev: "Book a VIDA EV test ride",
  "best-price": "Best price & offers",
  finance: "EMI & finance details",
  exchange: "Exchange my old bike",
  callback: "Request a callback",
  enquiry: "General enquiry",
};

let leadCtx = { intent: "best-price", model: "" };

export function openLead(opts = {}) {
  const modal = $("#leadModal");
  const form = $("#leadModalForm");
  if (!modal || !form) return;
  const intent = LEAD_PRESETS[opts.intent] ? opts.intent : "best-price";
  const preset = LEAD_PRESETS[intent];
  leadCtx = { intent, model: opts.model || "" };

  const title = opts.title || preset.title;
  $("#leadModalTitle").textContent = title;
  $("#leadModalSub").textContent = opts.sub || preset.sub;
  const ctx = $("#leadModalContext");
  const model = leadCtx.model ? getModel(leadCtx.model) : null;
  if (ctx) {
    if (model) {
      ctx.textContent = `${model.name} • ${fmtINR(model.price)}* onwards`;
      ctx.classList.remove("hide");
    } else if (opts.context) {
      ctx.textContent = opts.context;
      ctx.classList.remove("hide");
    } else {
      ctx.classList.add("hide");
    }
  }
  form.querySelector('[name="intent"]').value = intent;
  form.querySelector('[name="model"]').value = leadCtx.model;
  // Lead forms carry their source on the <form data-source="…"> (no hidden input).
  form.dataset.source = "modal-" + intent;
  const msg = form.querySelector('[name="message"]');
  if (msg) msg.placeholder = preset.placeholder;
  resetFormView(form);
  openModal(modal);
}

export function closeAllModals() {
  $$(".modal.open").forEach((m) => closeModal(m));
}

/* ───────────────────────────── model modal ───────────────────────────── */

export function openModel(id) {
  const m = getModel(id);
  const modal = $("#modelModal");
  const host = $("#modelModalContent");
  if (!m || !modal || !host) return;
  const e = emiFrom(m);
  const specs = m.category === "ev"
    ? [
        ["Battery", m.battery],
        ["Range (IDC)", m.rangeText.replace("*", "")],
        ["Top speed", m.topSpeed || "—"],
        ["Motor", m.powerUnit],
      ]
    : [
        ["Engine", m.engine],
        ["Mileage (reported)", m.rangeText],
        ["Fuel", m.fuel],
        ["EMI from", `${fmtINR(e)}/mo*`],
      ];
  host.innerHTML = `<div class="model-modal">
    <div class="model-modal-media" data-cat="${m.category}">
      ${m.badge ? `<span class="badge badge-${m.badge.tone}">${escapeHtml(m.badge.text)}</span>` : ""}
      <img src="${m.image}" alt="${escapeHtml(m.alt)}" width="952" height="536">
    </div>
    <div class="model-modal-body">
      <div class="model-meta"><span>${m.category === "ev" ? "Electric scooter" : m.category === "scooter" ? "Scooter" : "Motorcycle"}</span><span class="dot"></span><span>Hero MotoCorp${m.category === "ev" ? " • VIDA" : ""}</span></div>
      <h3>${escapeHtml(m.name)}</h3>
      <p class="model-tagline">${escapeHtml(m.tagline)}</p>
      <p class="model-desc">${escapeHtml(m.description)}</p>
      <div class="spec-grid">
        ${specs.map(([k, v]) => `<div><small>${escapeHtml(k)}</small><strong>${escapeHtml(v)}</strong></div>`).join("")}
      </div>
      <ul class="check-list">
        ${(m.highlights || []).map((h) => `<li>${icon("check-circle")}<span>${escapeHtml(h)}</span></li>`).join("")}
      </ul>
      <div class="model-modal-price">
        <span>Starting from</span><strong>${fmtINR(m.price)}*</strong>
        <small>${escapeHtml(m.priceNote)} • Best for: ${escapeHtml(m.bestFor)}</small>
      </div>
      <div class="model-modal-actions">
        <a class="btn btn-wa" href="${waModelLink(m, m.category === "ev" ? "ev" : "price")}" target="_blank" rel="noopener">${icon("whatsapp")}WhatsApp for best price</a>
        <button class="btn btn-dark" type="button" data-open-lead="${m.category === "ev" ? "ev" : "test-ride"}" data-model="${m.id}">${icon("calendar")}Book free test ride</button>
      </div>
      <p class="form-note" style="margin-top:14px">*Indicative ex-showroom price. EMI is an estimate (20% down, 36 months @ 9.5% p.a.). Confirm the final on-road price and offers on WhatsApp.</p>
    </div>
  </div>`;
  openModal(modal);
}

/* ───────────────────────────── form helpers ───────────────────────────── */

function fieldOf(input) {
  return input?.closest(".field");
}

function setError(input, message) {
  const f = fieldOf(input);
  if (!f) return;
  f.classList.add("has-error");
  const err = f.querySelector(".err");
  if (err) err.textContent = message;
}

function clearError(input) {
  const f = fieldOf(input);
  if (!f) return;
  f.classList.remove("has-error");
}

function showBanner(form, message) {
  const banner = form.querySelector("[data-form-error]");
  if (!banner) return;
  banner.textContent = message;
  banner.classList.toggle("show", Boolean(message));
}

function validateLeadForm(form) {
  let firstBad = null;
  const nameEl = form.querySelector('[name="name"]');
  const phoneEl = form.querySelector('[name="phone"]');
  clearError(nameEl);
  clearError(phoneEl);
  showBanner(form, "");

  const name = nameEl.value.trim();
  if (name.length < 2) {
    setError(nameEl, "Please enter your name (at least 2 letters).");
    firstBad = firstBad || nameEl;
  }
  const phone = normalizeIndianPhone(phoneEl.value);
  if (!phone) {
    setError(phoneEl, "Enter a valid 10-digit Indian mobile number.");
    firstBad = firstBad || phoneEl;
  }
  if (firstBad) {
    firstBad.focus();
    return null;
  }
  return { name, phone };
}

function waMessageFor(payload) {
  const model = payload.model ? getModel(payload.model) : null;
  const want = INTENT_LABELS[payload.intent] || "Enquiry";
  const parts = [`Hi Ashish, I'm ${payload.name}.`, `I want: ${want}${model ? ` (${model.name})` : ""}.`];
  if (payload.message) parts.push(`Note: ${payload.message}`);
  parts.push(`My mobile: +91 ${payload.phone}.`);
  parts.push(payload.id ? `(Website ref ${payload.id})` : "(Sent from the website)");
  return parts.join(" ");
}

function resetFormView(form) {
  const wrap = form.parentElement;
  const success = wrap ? wrap.querySelector("[data-success]") : null;
  form.hidden = false;
  form.style.display = "";
  if (success) {
    success.classList.remove("show");
    success.innerHTML = "";
  }
  showBanner(form, "");
}

function showLeadSuccess(form, payload) {
  const wrap = form.parentElement;
  const success = wrap ? wrap.querySelector("[data-success]") : null;
  const offline = !payload.id;
  const waHref = waLink(waMessageFor(payload));
  const html = `
    <div class="success-ico">${icon(offline ? "whatsapp" : "check-circle")}</div>
    <h4>${offline ? "Almost done, " + escapeHtml(payload.name.split(" ")[0]) + "!" : "Thank you, " + escapeHtml(payload.name.split(" ")[0]) + "!"}</h4>
    <p>${
      offline
        ? "Our server couldn't be reached right now. Tap below to send your details straight to Ashish's team on WhatsApp — it's already typed for you."
        : `Your request <strong>#${escapeHtml(payload.id)}</strong> has reached Ashish's team. We'll call you on <strong>+91 ${escapeHtml(payload.phone)}</strong>. For the fastest reply, tap WhatsApp — your details are pre-filled.`
    }</p>
    <div class="btn-row">
      <a class="btn btn-wa" href="${waHref}" target="_blank" rel="noopener">${icon("whatsapp")}${offline ? "Send on WhatsApp" : "Confirm faster on WhatsApp"}</a>
      <button class="btn btn-ghost" type="button" data-reset-lead>${form.closest(".modal") ? "Done" : "Send another enquiry"}</button>
    </div>`;
  if (!success) {
    toast(offline ? "Opening WhatsApp…" : "Request received!", offline ? "info" : "success");
    window.open(waHref, "_blank", "noopener");
    form.reset();
    return;
  }
  form.hidden = true;
  success.innerHTML = html;
  success.classList.add("show");
  const done = success.querySelector("[data-reset-lead]");
  if (done) {
    done.addEventListener("click", () => {
      const modal = form.closest(".modal");
      resetFormView(form);
      form.reset();
      const source = form.querySelector('[name="source"]');
      if (source && form.id !== "leadModalForm") source.value = form.dataset.source || "website";
      if (modal) closeModal(modal);
    });
  }
  // focus the WhatsApp button for keyboard/screen-reader users
  setTimeout(() => success.querySelector("a.btn")?.focus({ preventScroll: true }), 80);
  success.scrollIntoView({ block: "nearest", behavior: "smooth" });
}

async function submitLeadPayload(payload) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 12000);
  try {
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || "Request failed");
      err.status = res.status;
      err.fields = data.fields || null;
      throw err;
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

async function handleLeadSubmit(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const btn = form.querySelector('button[type="submit"]');
  const valid = validateLeadForm(form);
  if (!valid) return;

  const modelSel = form.querySelector('[name="model"]');
  const payload = {
    name: valid.name,
    phone: valid.phone,
    model: modelSel ? modelSel.value : "",
    intent: form.querySelector('[name="intent"]')?.value || "best-price",
    message: form.querySelector('[name="message"]')?.value.trim().slice(0, 600) || "",
    source: form.dataset.source || "website",
    company: form.querySelector('[name="company"]')?.value || "",
    page: location.pathname + location.search,
  };

  if (payload.company) {
    // honeypot filled → pretend success, send nothing
    payload.id = "OK";
    showLeadSuccess(form, payload);
    return;
  }

  btn?.classList.add("is-loading");
  if (btn) btn.disabled = true;
  try {
    const data = await submitLeadPayload(payload);
    payload.id = data.id || "";
    showLeadSuccess(form, payload);
    if (data.id) toast("Request received — we'll be in touch soon!", "success");
  } catch (err) {
    if (err.status === 429) {
      showBanner(form, "Too many requests in a short time. Please wait a minute or message us on WhatsApp.");
    } else if (err.status === 400 && err.fields) {
      Object.entries(err.fields).forEach(([key, msg]) => {
        const input = form.querySelector(`[name="${key}"]`);
        if (input) setError(input, msg);
      });
    } else if (err.status && err.status < 500) {
      showBanner(form, err.message || "Please check your details and try again.");
    } else {
      // Server unreachable or errored → graceful WhatsApp fallback
      payload.id = "";
      showLeadSuccess(form, payload);
    }
  } finally {
    btn?.classList.remove("is-loading");
    if (btn) btn.disabled = false;
  }
}

export function hydrateLeadForms() {
  $$("[data-lead-form]").forEach((form) => {
    if (form.dataset.bound === "1") return;
    form.dataset.bound = "1";
    form.setAttribute("novalidate", "");
    form.addEventListener("submit", handleLeadSubmit);
    form.addEventListener("input", (e) => {
      const t = e.target;
      if (t && t.name && (t.name === "name" || t.name === "phone")) {
        clearError(t);
        showBanner(form, "");
      }
    });
  });
}

/* ───────────────────────────── data attributes & global listeners ───────────────────────────── */

export function fillWhatsAppLinks(root = document) {
  $$("[data-wa]", root).forEach((el) => {
    if (el.dataset.waBound === "1") return;
    el.dataset.waBound = "1";
    const kind = el.dataset.wa || "general";
    const model = el.dataset.model ? getModel(el.dataset.model) : null;
    let text = WA_TEXTS.general;
    if (model) {
      const fn = WA_TEXTS[kind] || WA_TEXTS.price;
      text = fn(model.name);
    } else if (kind === "ev") {
      text = "Hi Ashish, I'm interested in a VIDA electric scooter. Please share the on-road price, charging details and test-ride options in Hansdiha.";
    } else if (kind === "finance") {
      text = "Hi Ashish, I'd like to check EMI/finance options for a Hero two-wheeler in Hansdiha. Please share the details.";
    } else if (kind === "service") {
      text = "Hi Ashish, I need help with service / genuine parts for my Hero.";
    } else if (kind === "price") {
      text = "Hi Ashish, please share the best price and today's offers on Hero two-wheelers at your Hansdiha showroom.";
    }
    el.setAttribute("href", waLink(text));
    if (!el.getAttribute("target")) el.setAttribute("target", "_blank");
    el.setAttribute("rel", "noopener");
  });
}

/* ───────────────────────────── reveal-on-scroll ───────────────────────────── */

let revealObserver = null;
const revealSeen = new WeakSet();

export function activateReveals(root = document) {
  const nodes = $$(".reveal", root).filter((n) => !revealSeen.has(n) && !n.classList.contains("in"));
  if (!nodes.length) return;
  if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    nodes.forEach((n) => n.classList.add("in"));
    return;
  }
  if (!revealObserver) {
    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -6% 0px", threshold: 0.06 }
    );
  }
  nodes.forEach((n) => {
    revealSeen.add(n);
    // anything already inside the viewport shows straight away
    const r = n.getBoundingClientRect();
    if (r.top < window.innerHeight * 0.94) {
      n.classList.add("in");
    } else {
      revealObserver.observe(n);
    }
  });
}

export function initUI() {
  document.addEventListener("click", (e) => {
    const closer = e.target.closest("[data-close-modal]");
    if (closer) {
      const modal = closer.closest(".modal");
      if (modal) closeModal(modal);
      return;
    }
    const detailBtn = e.target.closest("[data-open-model]");
    if (detailBtn) {
      e.preventDefault();
      openModel(detailBtn.dataset.openModel);
      return;
    }
    const leadBtn = e.target.closest("[data-open-lead]");
    if (leadBtn) {
      e.preventDefault();
      openLead({
        intent: leadBtn.dataset.openLead || "best-price",
        model: leadBtn.dataset.model || "",
      });
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && openOverlays.size) {
      const top = Array.from(openOverlays).pop();
      closeModal(top);
    }
    trapFocus(e);
  });

  hydrateLeadForms();
  fillWhatsAppLinks();
}
