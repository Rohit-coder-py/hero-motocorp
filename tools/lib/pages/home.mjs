/**
 * home page — tools/lib/pages/home.mjs (build time)
 */
import {
  icon, esc as h, CONFIG, models,
  sectionHead, faqHtml, mapCard, leadForm,
} from "../layout.mjs";
import { emiCalcHtml } from "../widgets.mjs";
import { fmtINR, fmtLakh, emiFrom, featuredModels, getModel, evModels, waLink, WA_TEXTS, mapsDirectionsUrl, telHref, fullAddress } from "../../../public/js/core.js";
import reviews from "../../../public/data/reviews.js";
import homeFaqs from "../../../public/data/faqs.js";

function hero() {
  const m = getModel("xpulse-210");
  return `<section class="hero">
  <div class="container">
    <div class="hero-grid">
      <div class="hero-copy">
        <span class="eyebrow eyebrow-light"><span class="pulse-dot"></span>Authorised Hero MotoCorp dealership • Hansdiha, Dumka</span>
        <h1>Your next <span class="text-red">Hero</span> is waiting in Hansdiha.</h1>
        <p class="hero-lead">Motorcycles, scooters and <strong>VIDA electric scooters</strong> under one roof — with straight-talking advice from <strong>Ashish Anand</strong>, easy finance, a fair exchange for your old bike and a <strong>free test ride</strong> before you decide.</p>
        <div class="hero-ctas">
          <a class="btn btn-wa btn-lg" href="${waLink(WA_TEXTS.general)}" target="_blank" rel="noopener" data-wa="price">${icon("whatsapp")}WhatsApp for best price</a>
          <a class="btn btn-outline-light btn-lg" href="/models.html">${icon("search")}Explore all models</a>
        </div>
        <ul class="hero-trust">
          <li>${icon("shield")}Genuine Hero &amp; VIDA line-up</li>
          <li>${icon("credit-card")}Easy finance &amp; exchange</li>
          <li>${icon("file-text")}RTO, insurance &amp; paperwork help</li>
          <li>${icon("calendar")}Free test rides</li>
        </ul>
        <div class="hero-proof">
          <div class="avatars" aria-hidden="true"><span>AA</span><span>RK</span><span>SD</span><span>+</span></div>
          <p><strong>Riders across Saraiyahat, Hansdiha &amp; Dumka</strong> trust Ashish's team for the right bike at the right price. Have a question? Our AI assistant replies instantly — 24×7.</p>
        </div>
      </div>
      <div class="hero-visual">
        <div class="hero-card">
          <span class="hero-card-tag">${icon("sparkles")}Adventure • Xpulse 210</span>
          <img class="hero-bike" src="${m.image}" alt="${h(m.alt)}" width="952" height="536" fetchpriority="high" decoding="async">
          <div class="hero-card-foot">
            <div><small>Hero Xpulse 210 • starting from</small><strong>${fmtINR(m.price)}*</strong></div>
          </div>
        </div>
        <div class="float-card float-card-1"><span class="float-ico is-star">★</span><div><small>Free test rides</small><strong>Book in 30 sec</strong></div></div>
        <div class="float-card float-card-2"><span class="float-ico">₹</span><div><small>EMI from</small><strong>${fmtINR(emiFrom(getModel("hf-deluxe")))}/mo*</strong></div></div>
      </div>
    </div>
    <div class="hero-stats">
      <div class="hero-stat"><strong><span data-count="21">21</span></strong><span>models — Hero motorcycles, scooters &amp; VIDA EVs</span></div>
      <div class="hero-stat"><strong><span data-count="100" data-suffix="%">100%</span></strong><span>genuine Hero &amp; VIDA vehicles, parts and warranty</span></div>
      <div class="hero-stat"><strong>₹0</strong><span>for a test ride — just bring your driving licence</span></div>
      <div class="hero-stat"><strong>24×7</strong><span>AI assistant on chat; showroom open all 7 days</span></div>
    </div>
  </div>
</section>`;
}

function finder() {
  const uses = [
    ["commute", "clock", "Daily commute"],
    ["family", "users", "Family scooter"],
    ["mileage", "rupee", "Best mileage"],
    ["sporty", "zap", "Sporty"],
    ["adventure", "navigation", "Adventure"],
    ["style", "award", "Style & tech"],
    ["ev", "leaf", "Electric (VIDA)"],
  ];
  const budgets = [
    ["any", "Any budget"],
    ["70000", "Under ₹70k"],
    ["90000", "₹70k – ₹90k"],
    ["120000", "₹90k – ₹1.2L"],
    ["160000", "₹1.2L – ₹1.6L"],
  ];
  return `<section class="section cream" id="find">
  <div class="container">
    ${sectionHead({
      eyebrow: "Find your ride",
      title: "Tell us how you ride. We'll shortlist the right Hero.",
      text: "Two quick taps and we'll show the models that fit your daily commute, your family and your budget — then you can check specs, EMI or get the on-road price on WhatsApp.",
    })}
    <div class="finder reveal" id="finder">
      <div class="finder-grid">
        <div class="finder-step">
          <h4><i>1</i>How will you ride?</h4>
          <div class="option-chips" role="group" aria-label="Ride style">
            ${uses.map(([k, ic, label], i) => `<button class="option-chip${i === 0 ? " active" : ""}" type="button" data-use="${k}" aria-pressed="${i === 0}">${icon(ic)}${label}</button>`).join("")}
          </div>
        </div>
        <div class="finder-step">
          <h4><i>2</i>Your budget <small class="opt">(ex-showroom)</small></h4>
          <div class="option-chips" role="group" aria-label="Budget">
            ${budgets.map(([k, label], i) => `<button class="option-chip${i === 0 ? " active" : ""}" type="button" data-budget="${k}" aria-pressed="${i === 0}">${icon("rupee")}${label}</button>`).join("")}
          </div>
        </div>
      </div>
      <div class="finder-result">
        <div class="finder-result-head">
          <strong id="finderHead">Top picks for you</strong>
          <span id="finderSub" aria-live="polite">Tap a model for full specs, or get the on-road price on WhatsApp.</span>
        </div>
        <div class="mini-grid" id="finderResults" aria-live="polite"></div>
        <div class="finder-ctas" id="finderCtas"></div>
      </div>
    </div>
  </div>
</section>`;
}

function popular() {
  // Six cards keep the desktop grid balanced (3 × 2); VIDA gets its own spotlight below.
  const featured = featuredModels().slice(0, 6);
  return `<section class="section" id="popular">
  <div class="container">
    ${sectionHead({
      eyebrow: "Popular in Hansdiha",
      title: "The heroes riders ask for most",
      text: "From the ever-reliable Splendor to the Xpulse 210 and the Xtreme 125R — explore the models flying out of our showroom. Every price is ex-showroom and indicative; WhatsApp us for today's on-road price and offers.",
    })}
    <div class="model-grid">
      ${featured.map((m, i) => `<article class="model-card reveal" id="model-${m.id}" data-category="${m.category}" style="--delay:${(i % 3) * 0.07}s">
        <div class="model-media" data-cat="${m.category}">
          ${m.badge ? `<span class="badge badge-${m.badge.tone}">${h(m.badge.text)}</span>` : ""}
          <img src="${m.image}" alt="${h(m.alt)}" width="952" height="536" loading="lazy" decoding="async">
        </div>
        <div class="model-body">
          <div class="model-meta"><span>${m.category === "ev" ? "Electric" : m.category === "scooter" ? "Scooter" : "Motorcycle"}</span><span class="dot"></span><span>${h(m.fuel)}</span><span class="dot"></span><span>${h(m.category === "ev" ? m.battery : m.engine)}</span></div>
          <h3><a href="/models.html#model-${m.id}" data-open-model="${m.id}">${h(m.name)}</a></h3>
          <p class="model-tagline">${h(m.tagline)}</p>
          <div class="model-specs">
            <div><small>${m.category === "ev" ? "IDC range" : "Mileage"}</small><strong>${h(m.rangeText)}</strong></div>
            <div><small>EMI from</small><strong>${fmtINR(emiFrom(m))}/mo*</strong></div>
          </div>
          <div class="model-price"><span>Starting from</span><strong>${fmtINR(m.price)}*</strong><small>${h(m.priceNote)}</small></div>
          <div class="model-actions">
            <a class="btn btn-wa btn-sm" href="${waLink((m.category === "ev" ? WA_TEXTS.ev : WA_TEXTS.price)(m.name))}" target="_blank" rel="noopener">${icon("whatsapp")}WhatsApp price</a>
            <button class="btn btn-dark btn-sm" type="button" data-open-lead="${m.category === "ev" ? "ev" : "test-ride"}" data-model="${m.id}">${icon("calendar")}Test ride</button>
          </div>
          <button class="model-details-link" type="button" data-open-model="${m.id}">View details &amp; specs ${icon("arrow-right")}</button>
        </div>
      </article>`).join("\n")}
    </div>
    <div class="section-foot">
      <a class="btn btn-dark" href="/models.html">${icon("search")}See all 21 models</a>
      <a class="btn btn-ghost" href="/electric.html">${icon("leaf")}Explore VIDA electric scooters</a>
    </div>
  </div>
</section>`;
}

function why() {
  const items = [
    ["shield", "Genuine Hero &amp; VIDA only", "Every motorcycle, scooter and VIDA EV comes through Hero MotoCorp's authorised channel — with genuine parts, warranty and after-sales support behind it."],
    ["credit-card", "Easy finance, low down payment", "Aadhaar, PAN, a photo and bank details are usually all we need. We'll show you the EMI for 12–60 months, with the down payment you're comfortable with — before you commit."],
    ["repeat", "Fair exchange for your old bike", "Bring your old two-wheeler for an on-the-spot valuation. We adjust its value against your new Hero, so you pay the difference — not the full price."],
    ["wrench", "Paperwork &amp; service handled", "Insurance, RTO registration, accessories, first service and genuine spares — Ashish's team stays with you well after the delivery photo."],
  ];
  return `<section class="section" id="why" style="padding-top:0">
  <div class="container">
    ${sectionHead({
      eyebrow: "Why buy from Anand Hero",
      title: "Buying a two-wheeler should feel simple",
      text: "No pressure, no hidden charges, no confusion between variants. Just clear answers and a deal that fits your pocket.",
    })}
    <div class="feature-grid">
      ${items.map(([ic, title, text], i) => `<div class="feature-card reveal" style="--delay:${i * 0.07}s">
        <div class="feature-ico">${icon(ic)}</div>
        <h3>${title}</h3>
        <p>${text}</p>
      </div>`).join("\n")}
    </div>
  </div>
</section>`;
}

function evSpot() {
  const evs = evModels();
  return `<section class="section ev-section" id="electric">
  <div class="container">
    <div class="ev-grid">
      <div>
        <span class="eyebrow eyebrow-green">${icon("leaf")}VIDA • Hero MotoCorp's electric brand</span>
        <h2>Go electric without giving up your daily ride.</h2>
        <p class="ev-lead">Charge at home from a regular socket, glide past petrol pumps and enjoy a smooth, silent ride. VIDA brings Hero MotoCorp's reliability to electric mobility — and we'll help you pick the pack that matches your daily kilometres.</p>
        <ul class="ev-benefits">
          <li>${icon("plug")}<span><strong>Charge at home</strong> from a normal 5A socket — the VX2 Go's 2.2 kWh battery is portable.</span></li>
          <li>${icon("rupee")}<span><strong>Ride for paise, not rupees</strong> — roughly ₹0.25–₹0.35 per km depending on your electricity tariff.</span></li>
          <li>${icon("battery")}<span><strong>IDC range from 92 km to 187 km</strong> across VX2 Go, VX2 Plus and V2 Plus.</span></li>
          <li>${icon("shield")}<span><strong>Warranty &amp; service support</strong> through our dealership — the same people who sold you the scooter.</span></li>
        </ul>
        <div class="ev-ctas">
          <a class="btn btn-white" href="/electric.html">${icon("calculator")}VIDA models &amp; savings calculator</a>
          <button class="btn btn-outline-light" type="button" data-open-lead="ev">${icon("calendar")}Book EV test ride</button>
        </div>
      </div>
      <div class="ev-list">
        ${evs.map((m) => `<button class="ev-row reveal" type="button" data-open-model="${m.id}" aria-label="View ${h(m.name)} details">
          <img src="${m.image}" alt="${h(m.alt)}" width="952" height="536" loading="lazy" decoding="async">
          <span class="ev-row-info"><strong>${h(m.name)}</strong><small>${h(m.rangeText)} • ${h(m.topSpeed || "")} top speed</small></span>
          <span class="ev-row-price"><b>${fmtINR(m.price)}*</b><span>ex-showroom</span></span>
          <span class="ev-row-arrow">${icon("arrow-right")}</span>
        </button>`).join("\n")}
        <p class="form-note" style="color:#8fbcb0;margin:2px 4px 0">*IDC range. Real-world range depends on speed, load, terrain, weather and battery condition. Prices are indicative ex-showroom.</p>
      </div>
    </div>
  </div>
</section>`;
}

function emiSection() {
  return `<section class="section" id="emi">
  <div class="container">
    ${sectionHead({
      eyebrow: "EMI calculator",
      title: "Know your EMI before you walk in",
      text: "Move the sliders to see an indicative monthly EMI for any model. Then send it to Ashish on WhatsApp and we'll check the exact plan and down payment for you.",
    })}
    ${emiCalcHtml({ selected: "splendor-plus", showGuide: true })}
    <p class="calc-footnote text-center" style="text-align:center">EMI shown is illustrative and calculated on the indicative ex-showroom price. On-road price includes insurance, registration and other charges.</p>
  </div>
</section>`;
}

function reviewSection() {
  const cards = reviews.map((r, i) => `<div class="review-card reveal" style="--delay:${(i % 4) * 0.06}s">
    <div class="review-top">
      <span class="stars" aria-label="${r.rating} out of 5 stars">${Array.from({ length: r.rating || 5 }, () => icon("star")).join("")}</span>
      ${r.tag ? `<span class="review-tag">${h(r.tag)}</span>` : ""}
    </div>
    <p class="review-text">“${h(r.text)}”</p>
    <div class="review-person">
      <span class="avatar-initials" aria-hidden="true">${h(r.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase())}</span>
      <span class="review-who"><strong>${h(r.name)}</strong><span>${h(r.area)} • ${h(r.bought)}</span></span>
    </div>
  </div>`).join("\n");
  return `<section class="section cream" id="reviews">
  <div class="container">
    ${sectionHead({
      eyebrow: "Rider stories",
      title: "What riders say about Ashish's team",
      text: "Buying your first two-wheeler is a big decision. Here's how some riders across Dumka district describe their experience.",
    })}
    <div class="review-grid">${cards}</div>
    ${CONFIG.demo.sampleReviews ? `<p class="review-note">⚠️ Preview: these four reviews are sample placeholders shown while we collect verified Google reviews from real customers. Replace them in <code>public/data/reviews.js</code> before launch.</p>` : ""}
  </div>
</section>`;
}

function localArea() {
  return `<section class="section" id="areas">
  <div class="container">
    <div class="local-grid">
      <div>
        <span class="eyebrow">${icon("map-pin")}Local &amp; nearby</span>
        <h2 style="font-size:clamp(1.9rem,3.2vw,2.6rem);letter-spacing:-0.03em;line-height:1.08;margin:0 0 16px">Looking for a Hero showroom near you in Dumka district?</h2>
        <p style="color:var(--muted);line-height:1.72">Searching for a <strong>Hero showroom near me in Hansdiha</strong>, a trusted <strong>Hero Honda showroom in Saraiyahat</strong>, or the best <strong>bike dealer in Dumka</strong> for your next motorcycle or scooter? You're in the right place. Anand Hero MotoCorp is your local stop for Hero bikes, Hero scooters and VIDA electric scooters in Hansdiha, Saraiyahat block.</p>
        <p style="color:var(--muted);line-height:1.72">Riders from across the region visit us for new purchases, exchange, finance and genuine spares — from Jarmundi and Raneshwar to Jamtara, Deoghar, Godda, Katoria and Banka. Can't come to the showroom? Message us on WhatsApp — we'll share prices, photos and EMI options before you travel.</p>
        <div class="area-chips">
          ${CONFIG.serviceAreas.map((a, i) => `<span class="area-chip">${i === 0 ? icon("map-pin") : ""}${h(a)}</span>`).join("")}
        </div>
        <div class="btn-row">
          <a class="btn btn-dark" href="${mapsDirectionsUrl()}" target="_blank" rel="noopener">${icon("navigation")}Get directions</a>
          <a class="btn btn-ghost" href="${telHref()}">${icon("phone")}Call the showroom</a>
        </div>
      </div>
      <div>
        ${mapCard()}
        <div class="note-box" style="margin-top:16px">${icon("info")}<span>Visiting for the first time? WhatsApp us before you leave — we'll share the exact pin and keep your preferred model ready for a test ride. <strong>${h(fullAddress())}</strong></span></div>
      </div>
    </div>
  </div>
</section>`;
}

function leadBand() {
  return `<section class="section cream" id="book" style="padding-top:80px">
  <div class="container">
    <div class="lead-band reveal">
      <div class="lead-copy">
        <span class="eyebrow eyebrow-light">${icon("calendar")}Book in 30 seconds</span>
        <h2>A free test ride or the best price — your choice.</h2>
        <p>Tell us what you're looking for and Ashish's team will call you back with the right option, the on-road price and today's offers. No pressure, no obligation.</p>
        <ul class="lead-perks">
          <li>${icon("check-circle")}Callback from Ashish's team — usually the same day</li>
          <li>${icon("check-circle")}Test ride at the showroom, bring your driving licence</li>
          <li>${icon("check-circle")}Variant-wise on-road price &amp; EMI options shared on WhatsApp</li>
          <li>${icon("check-circle")}Your number stays private — no spam calls from us</li>
        </ul>
      </div>
      <div class="lead-card">
        <div class="lead-card-head">
          <h3>Get a call back</h3>
          <p>Prefer to talk on WhatsApp instead? <a class="link-arrow" href="${waLink(WA_TEXTS.general)}" target="_blank" rel="noopener" style="display:inline">Message us now ${icon("arrow-right")}</a></p>
        </div>
        ${leadForm({ id: "homeLead", intent: "test-ride", source: "home-lead-band", submitLabel: "Book my free test ride" })}
      </div>
    </div>
  </div>
</section>`;
}

function faqSection() {
  return `<section class="section" id="faq">
  <div class="container">
    ${sectionHead({
      eyebrow: "Good to know",
      title: "Questions riders ask before buying",
      text: "Short, honest answers. For anything specific — variants, colours, on-road price or a model you don't see here — WhatsApp Ashish or ask the AI assistant.",
    })}
    ${faqHtml(homeFaqs)}
    <div class="section-foot">
      <button class="btn btn-dark" type="button" data-open-lead="enquiry">${icon("message")}Ask a question</button>
      <a class="btn btn-ghost" href="/finance.html">${icon("calculator")}EMI &amp; finance guide</a>
    </div>
  </div>
</section>`;
}

export function homeBody() {
  return [hero(), finder(), popular(), why(), evSpot(), emiSection(), reviewSection(), localArea(), leadBand(), faqSection()].join("\n");
}

export { homeFaqs };
