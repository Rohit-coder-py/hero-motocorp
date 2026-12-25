/**
 * inner pages — models, electric, finance, about, contact (build time)
 */
import {
  icon, esc as h, CONFIG, models,
  sectionHead, faqHtml, mapCard, leadForm, pageHero, modelOptions,
} from "../layout.mjs";
import { emiCalcHtml, evCalcHtml, modelCardServer } from "../widgets.mjs";
import { fmtINR, waLink, WA_TEXTS, telHref, mapsDirectionsUrl, fullAddress } from "../../../public/js/core.js";
import { evFaqs, financeFaqs } from "../../../public/data/faqs.js";

const WA = (text) => waLink(text);

/* shared dark lead band with a form card */
function leadBand({ id = "lead", eyebrow = "Book in 30 seconds", title, text = "", perks = [], cardTitle, cardSub = "", formId, intent = "test-ride", source = "lead-band", submitLabel = "Send my request", withModel = true, selectedModel = "", messagePlaceholder, dark = true, note = true }) {
  return `<section class="section${dark ? " cream" : ""}" id="${id}">
  <div class="container">
    <div class="lead-band reveal">
      <div class="lead-copy">
        <span class="eyebrow eyebrow-light">${eyebrow}</span>
        <h2>${title}</h2>
        ${text ? `<p>${text}</p>` : ""}
        ${perks.length ? `<ul class="lead-perks">${perks.map((p) => `<li>${icon("check-circle")}${p}</li>`).join("")}</ul>` : ""}
      </div>
      <div class="lead-card">
        <div class="lead-card-head"><h3>${cardTitle}</h3>${cardSub ? `<p>${cardSub}</p>` : ""}</div>
        ${leadForm({ id: formId, intent, source, submitLabel, withModel, selectedModel, messagePlaceholder, note })}
      </div>
    </div>
  </div>
</section>`;
}

/* ═════════════════════════════ MODELS ═════════════════════════════ */

export function modelsPage() {
  const bikes = models.filter((m) => m.category === "bike");
  const scooters = models.filter((m) => m.category === "scooter");
  const evs = models.filter((m) => m.category === "ev");
  const tags = [
    ["mileage", "Best mileage"],
    ["first-bike", "First bike"],
    ["commute", "Daily commute"],
    ["family", "Family"],
    ["budget", "Budget pick"],
    ["style", "Style"],
    ["sporty", "Sporty"],
    ["performance", "Performance"],
    ["tech", "Tech"],
    ["adventure", "Adventure"],
    ["electric", "Electric"],
  ];

  const hero = pageHero({
    crumbs: [{ name: "Home", href: "/" }, { name: "Models" }],
    eyebrow: "Hero &amp; VIDA line-up",
    title: 'Every Hero under <span class="text-red">one roof</span>',
    lead: "Motorcycles for the daily commute, scooters for the family and VIDA electric scooters for the future — browse specs, indicative prices and EMI, then get the exact on-road price on WhatsApp.",
    ctas: `<a class="btn btn-wa btn-lg" href="${WA(WA_TEXTS.price("Hero two-wheeler"))}" target="_blank" rel="noopener">${icon("whatsapp")}WhatsApp for best price</a>
      <button class="btn btn-outline-light btn-lg" type="button" data-open-lead="test-ride">${icon("calendar")}Book free test ride</button>`,
    chips: `<span class="stat-chip">${icon("shield")}${models.length} models</span>
      <span class="stat-chip">${icon("repeat")}${bikes.length} motorcycles</span>
      <span class="stat-chip">${icon("users")}${scooters.length} scooters</span>
      <span class="stat-chip">${icon("leaf")}${evs.length} VIDA EVs</span>`,
    art: { src: "/assets/models/xtreme-125r.webp", alt: "Hero Xtreme 125R" },
  });

  const catalog = `<section class="section cream" style="padding-top:44px" id="catalog">
  <div class="container">
    <div class="catalog-toolbar reveal">
      <div class="catalog-tabs" role="group" aria-label="Filter by category">
        <button class="cat-tab active" type="button" data-cat="all" aria-pressed="true">All models <span>${models.length}</span></button>
        <button class="cat-tab" type="button" data-cat="bike" aria-pressed="false">Motorcycles <span>${bikes.length}</span></button>
        <button class="cat-tab" type="button" data-cat="scooter" aria-pressed="false">Scooters <span>${scooters.length}</span></button>
        <button class="cat-tab" type="button" data-cat="ev" aria-pressed="false">VIDA Electric <span>${evs.length}</span></button>
      </div>
      <div class="filter-row">
        <div class="filter-chips" role="group" aria-label="Filter by what you need">
          <button class="chip active" type="button" data-tag="all" aria-pressed="true">All needs</button>
          ${tags.map(([k, label]) => `<button class="chip" type="button" data-tag="${k}" aria-pressed="false">${label}</button>`).join("")}
        </div>
        <div class="search-box">
          ${icon("search")}
          <input type="search" id="catalogSearch" placeholder="Search Splendor, 125, scooter…" aria-label="Search models" maxlength="60" autocomplete="off">
        </div>
      </div>
    </div>
    <div class="catalog-meta">
      <span class="catalog-count" id="catalogCount">Showing <strong>${models.length}</strong> of ${models.length} models</span>
      <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
        <button class="btn btn-ghost btn-sm" id="catalogReset" type="button" hidden>Clear filters</button>
        <label class="sr-only" for="catalogSort">Sort models</label>
        <select class="sort-select" id="catalogSort">
          <option value="recommended">Sort: Recommended</option>
          <option value="price-asc">Price: Low to high</option>
          <option value="price-desc">Price: High to low</option>
          <option value="mileage">Mileage / range: High to low</option>
          <option value="name">Name: A to Z</option>
        </select>
      </div>
    </div>
    <p class="catalog-count" id="catalogActive" hidden style="margin:-8px 0 16px"></p>
    <div class="model-grid" id="catalogGrid" aria-live="polite">
      ${models.map((m) => modelCardServer(m, { reveal: false })).join("\n")}
    </div>
    <p class="calc-footnote" style="text-align:center;margin-top:30px">*Prices are indicative ex-showroom (starting price) and may change without notice. On-road price varies by variant, colour, insurance and registration. Mileage figures are user/expert reported; EV ranges are IDC certified. Ask us on WhatsApp for the exact price of your variant.</p>
  </div>
</section>`;

  const help = `<section class="section" id="help">
  <div class="container">
    ${sectionHead({
      eyebrow: "Can't decide?",
      title: "Two wheeler? Scooter? Electric? Let's make it easy.",
      text: "Tell us your daily distance, who will ride and your budget — Ashish's AI assistant gives instant guidance, or a quick WhatsApp message gets you a human reply.",
    })}
    <div class="feature-grid">
      <div class="feature-card reveal"><div class="feature-ico">${icon("clock")}</div><h3>Daily commute</h3><p>Riding 20–50 km a day? The Splendor Plus, Super Splendor XTEC 2.0 or Glamour X 125 keep fuel bills low and maintenance simple.</p></div>
      <div class="feature-card reveal" style="--delay:.07s"><div class="feature-ico">${icon("users")}</div><h3>Family &amp; first-time riders</h3><p>An easy-to-ride scooter like the Destini 125, Xoom 110 or Pleasure+ XTEC is ideal for school runs, market trips and new riders.</p></div>
      <div class="feature-card reveal" style="--delay:.14s"><div class="feature-ico">${icon("zap")}</div><h3>Sporty &amp; weekend fun</h3><p>The Xtreme 125R / 160R 4V, Karizma XMR and Xpulse 210 deliver the styling and performance that turn heads on every road.</p></div>
      <div class="feature-card reveal" style="--delay:.21s"><div class="feature-ico">${icon("leaf")}</div><h3>Going electric</h3><p>The VIDA VX2 Go, VX2 Plus and V2 Plus cover 92–187 km (IDC) on a charge — charge at home and skip the petrol pump.</p></div>
    </div>
    <div class="section-foot">
      <a class="btn btn-wa" href="${WA(WA_TEXTS.general)}" target="_blank" rel="noopener">${icon("whatsapp")}Ask Ashish on WhatsApp</a>
      <button class="btn btn-ghost" type="button" data-open-chat>${icon("sparkles")}Chat with the AI assistant</button>
    </div>
  </div>
</section>`;

  const band = leadBand({
    id: "models-lead",
    eyebrow: `${icon("whatsapp")}Fastest way to a price`,
    title: "Want the on-road price of a specific variant?",
    text: "Tell us the model and variant you have in mind. We'll reply on WhatsApp with the variant-wise price, current offers, EMI and the earliest delivery date.",
    perks: [
      "Variant-wise price &amp; colour availability",
      "Finance &amp; exchange options in the same reply",
      "Free test ride at the Hansdiha showroom",
      "No obligation — ask as many questions as you like",
    ],
    cardTitle: "Get the best price",
    cardSub: "Share your details and we'll send the on-road price and today's offers.",
    formId: "modelsLead",
    intent: "best-price",
    source: "models-page",
    submitLabel: "Send my enquiry",
  });

  return `${hero}${catalog}${help}${band}`;
}

/* ═════════════════════════════ ELECTRIC ═════════════════════════════ */

export function electricPage() {
  const evs = models.filter((m) => m.category === "ev");
  const hero = pageHero({
    green: true,
    crumbs: [{ name: "Home", href: "/" }, { name: "Electric (VIDA)" }],
    eyebrow: "VIDA • Hero MotoCorp's electric brand",
    title: 'Electric made <span style="color:#5fe0b7">simple</span>.',
    lead: "Meet the VIDA VX2 Go, VX2 Plus and V2 Plus — smooth, silent electric scooters that charge from a normal socket and cost a fraction of a petrol scooter to run. Ride one today at our Hansdiha showroom.",
    ctas: `<button class="btn btn-white btn-lg" type="button" data-open-lead="ev">${icon("calendar")}Book a VIDA test ride</button>
      <a class="btn btn-outline-light btn-lg" href="${WA(WA_TEXTS.ev("VIDA VX2 Plus"))}" target="_blank" rel="noopener">${icon("whatsapp")}WhatsApp for VIDA prices</a>`,
    chips: `<span class="stat-chip">${icon("battery")}92–187 km IDC range*</span>
      <span class="stat-chip">${icon("plug")}Charge at home</span>
      <span class="stat-chip">${icon("rupee")}≈ ₹0.25–0.35/km</span>
      <span class="stat-chip">${icon("shield")}Dealership warranty support</span>`,
    art: { src: "/assets/models/vx2.webp", alt: "VIDA VX2 Plus electric scooter", green: true },
  });

  const lineup = `<section class="section" id="lineup">
  <div class="container">
    ${sectionHead({
      eyebrow: "The VIDA line-up",
      title: "Which VIDA fits your daily ride?",
      text: "All three VIDA models share the same easy, gearless riding experience. The difference is battery size, range and performance — here's the simple comparison.",
    })}
    <div class="model-grid">
      ${evs.map((m, i) => modelCardServer(m, { reveal: true, delay: i * 0.07 })).join("\n")}
    </div>
    <p class="calc-footnote" style="text-align:center;margin-top:24px">*Ex-showroom, indicative. VX2 Plus is available with 3.4 kWh (142 km IDC) and 4.4 kWh (187 km IDC) battery packs. Ask us about the pack available at the Hansdiha showroom. IDC range is certified test-cycle range; real-world range varies with speed, load, terrain, weather and riding style.</p>
  </div>
</section>`;

  const savings = `<section class="section ev-section" id="savings">
  <div class="container">
    ${sectionHead({
      eyebrow: "EV savings calculator",
      title: "How much could you save every month?",
      text: "Slide in your daily kilometres and adjust the petrol price and electricity tariff. We'll estimate what a petrol scooter costs vs charging a VIDA at home.",
      light: true,
      green: true,
    })}
    ${evCalcHtml()}
  </div>
</section>`;

  const ownership = `<section class="section cream" id="ownership">
  <div class="container">
    <div class="split">
      <div class="split-copy">
        <span class="eyebrow">${icon("plug")}Charging &amp; ownership</span>
        <h2>Charging at home is simpler than you think.</h2>
        <p>No special wall box, no petrol station queues. Plug the charger into a regular household socket and charge while you're home — most riders top up overnight and start every day with a full battery.</p>
        <ul class="check-list">
          <li>${icon("check-circle")}<span><strong>VX2 Go:</strong> 2.2 kWh portable battery — carry it indoors to charge from any 5A socket.</span></li>
          <li>${icon("check-circle")}<span><strong>VX2 Plus:</strong> choose the 3.4 kWh (142 km IDC) or 4.4 kWh (187 km IDC) pack to match your daily distance.</span></li>
          <li>${icon("check-circle")}<span><strong>V2 Plus:</strong> 143 km IDC range and a punchy 6 kW peak motor for riders who want performance.</span></li>
          <li>${icon("check-circle")}<span><strong>Ride ready:</strong> we help with RTO registration, insurance, licence and riding basics before you leave.</span></li>
        </ul>
        <div class="btn-row">
          <button class="btn btn-red" type="button" data-open-lead="ev">${icon("calendar")}Book your EV test ride</button>
          <a class="btn btn-ghost" href="${WA(WA_TEXTS.ev("VIDA"))}" target="_blank" rel="noopener">${icon("whatsapp")}Ask a VIDA question</a>
        </div>
      </div>
      <div class="panel reveal">
        <h3 style="margin-bottom:16px">Petrol scooter vs VIDA — at a glance</h3>
        <div class="calc-rows" style="margin:0">
          <div style="color:#4b5262;border-color:var(--line)"><span>Charging</span><b style="color:var(--ink)">At home, regular socket</b></div>
          <div style="color:#4b5262;border-color:var(--line)"><span>Running cost</span><b style="color:var(--ink)">≈ ₹0.25–0.35 / km</b></div>
          <div style="color:#4b5262;border-color:var(--line)"><span>Petrol scooter running cost</span><b style="color:var(--ink)">≈ ₹2+ / km</b></div>
          <div style="color:#4b5262;border-color:var(--line)"><span>Noise &amp; fumes</span><b style="color:var(--ink)">Silent, zero exhaust</b></div>
          <div style="color:#4b5262;border-color:var(--line)"><span>Gear / clutch</span><b style="color:var(--ink)">Twist &amp; go</b></div>
          <div style="color:#4b5262;border-color:var(--line)"><span>Service</span><b style="color:var(--ink)">Fewer moving parts</b></div>
        </div>
        <div class="note-box green" style="margin-top:18px">${icon("info")}<span><strong>Honest advice:</strong> if you regularly ride more than 60–70 km a day without a charging stop, a petrol Hero may still suit you better. Tell us your routine and we'll recommend honestly — even if it isn't an EV.</span></div>
      </div>
    </div>
  </div>
</section>`;

  const faqs = `<section class="section" id="ev-faq">
  <div class="container">
    ${sectionHead({
      eyebrow: "EV questions, answered",
      title: "Everything riders ask about going electric",
      text: "Range, charging, licence, warranty — here are the answers. Still curious? Ask the AI assistant or message us on WhatsApp.",
    })}
    ${faqHtml(evFaqs)}
  </div>
</section>`;

  const band = leadBand({
    id: "book-ev",
    eyebrow: `${icon("leaf")}Experience electric`,
    title: "Take a VIDA for a spin. Feel the difference.",
    text: "The best way to understand an electric scooter is to ride one. Book a free test ride at our Hansdiha showroom — bring your driving licence and a helmet.",
    perks: [
      "Free VIDA test ride — no obligation to buy",
      "We'll calculate your running-cost savings honestly",
      "Finance &amp; exchange options for your old scooter or bike",
      "RTO registration, insurance &amp; charging guidance included",
    ],
    cardTitle: "Book a VIDA test ride",
    cardSub: "Tell us how far you ride each day and we'll suggest the right VIDA model.",
    formId: "evLead",
    intent: "ev",
    source: "electric-page",
    submitLabel: "Book my EV test ride",
    messagePlaceholder: "e.g. I ride about 25 km daily — which VIDA suits me?",
  });

  return `${hero}${lineup}${savings}${ownership}${faqs}${band}`;
}

/* ═════════════════════════════ FINANCE ═════════════════════════════ */

export function financePage() {
  const hero = pageHero({
    crumbs: [{ name: "Home", href: "/" }, { name: "Finance & EMI" }],
    eyebrow: "Finance &amp; EMI made easy",
    title: 'Ride home today. <span class="text-red">Pay comfortably</span> every month.',
    lead: "A new Hero doesn't have to wait for full cash. With low down payment options, flexible tenures from 12 to 60 months and finance partners known for quick approvals, you can start riding sooner than you think.",
    ctas: `<button class="btn btn-red btn-lg" type="button" data-open-lead="finance">${icon("calculator")}Get my finance plan checked</button>
      <a class="btn btn-outline-light btn-lg" href="${WA(WA_TEXTS.finance(""))}" target="_blank" rel="noopener">${icon("whatsapp")}WhatsApp for EMI</a>`,
    chips: `<span class="stat-chip">${icon("credit-card")}12–60 month tenures</span>
      <span class="stat-chip">${icon("percent")}Low down payment options</span>
      <span class="stat-chip">${icon("clock")}Quick processing with documents in order</span>
      <span class="stat-chip">${icon("repeat")}Exchange value adjusts your loan</span>`,
    art: { src: "/assets/models/splendor-plus.webp", alt: "Hero Splendor Plus" },
  });

  const calc = `<section class="section" id="emi">
  <div class="container">
    ${sectionHead({
      eyebrow: "EMI calculator",
      title: "See your monthly EMI in seconds",
      text: "Pick a model, choose a down payment and tenure, and see an indicative EMI. Send the plan to Ashish on WhatsApp and we'll check the exact finance offer for you.",
    })}
    ${emiCalcHtml({ selected: "splendor-plus", useQuery: true, showGuide: false })}
    <p class="calc-footnote" style="text-align:center">*Illustrative estimate only, calculated on the indicative ex-showroom price. Actual EMI depends on the on-road price (including insurance, registration and other charges), the lender's approved rate, processing fee, tenure and your credit profile.</p>
  </div>
</section>`;

  const steps = `<section class="section cream" id="how">
  <div class="container">
    ${sectionHead({
      eyebrow: "How finance works",
      title: "From ‘I wish’ to ‘I ride’ in four simple steps",
      text: "Ashish's team handles the paperwork with you — you'll never be left guessing what's happening with your file.",
    })}
    <div class="steps">
      <div class="step reveal"><div class="step-num">1</div><h3>Pick your model</h3><p>Choose the Hero motorcycle, scooter or VIDA EV that fits your daily ride and budget. Test ride it — free.</p></div>
      <div class="step reveal" style="--delay:.07s"><div class="step-num">2</div><h3>Keep 4 documents ready</h3><p>Aadhaar, PAN, a passport-size photo and your bank details (passbook or cancelled cheque) are usually enough.</p></div>
      <div class="step reveal" style="--delay:.14s"><div class="step-num">3</div><h3>Pick a comfortable plan</h3><p>We check the finance partner's current schemes and show you the down payment and monthly EMI options before you sign.</p></div>
      <div class="step reveal" style="--delay:.21s"><div class="step-num">4</div><h3>Sign &amp; ride home</h3><p>Once approved, finish the paperwork, pay the down payment and take delivery — with insurance and RTO registration handled.</p></div>
    </div>
  </div>
</section>`;

  const docs = `<section class="section" id="documents">
  <div class="container">
    <div class="split wide-left">
      <div class="split-copy">
        <span class="eyebrow">${icon("file-text")}Documents &amp; eligibility</span>
        <h2>What do you need for two-wheeler finance?</h2>
        <p>For most salaried and self-employed buyers, the document list is short. Requirements can vary a little by lender and profile — send us a WhatsApp message and we'll confirm the exact list for your case before you visit.</p>
        <ul class="check-list">
          <li>${icon("check-circle")}<span><strong>Identity proof:</strong> Aadhaar card</span></li>
          <li>${icon("check-circle")}<span><strong>PAN card</strong> (mandatory for most lenders)</span></li>
          <li>${icon("check-circle")}<span><strong>One passport-size photograph</strong></span></li>
          <li>${icon("check-circle")}<span><strong>Bank details:</strong> bank passbook or cancelled cheque</span></li>
          <li>${icon("check-circle")}<span><strong>Sometimes asked for:</strong> proof of income or address (salary slip, bank statement, electricity bill)</span></li>
        </ul>
        <div class="note-box">${icon("info")}<span><strong>No PAN or a thin credit history?</strong> Don't assume you can't get finance. Lenders have different policies — tell us your situation and we'll suggest the finance partner most likely to approve your file.</span></div>
      </div>
      <div class="panel reveal">
        <h3>Ways to lower your EMI</h3>
        <p>Small changes can make a big difference to your monthly outflow and the total interest you pay.</p>
        <ul class="check-list" style="margin-bottom:0">
          <li>${icon("check-circle")}<span><strong>Pay a higher down payment</strong> if you can — you borrow less and pay less interest.</span></li>
          <li>${icon("check-circle")}<span><strong>Pick a shorter tenure</strong> — the monthly EMI rises a little, but total interest drops.</span></li>
          <li>${icon("check-circle")}<span><strong>Exchange your old two-wheeler</strong> — its value reduces the amount you need to finance.</span></li>
          <li>${icon("check-circle")}<span><strong>Compare schemes</strong> — different lenders may offer different rates during festive periods.</span></li>
        </ul>
        <div class="btn-row" style="margin-top:22px">
          <button class="btn btn-red btn-block" type="button" data-open-lead="finance">${icon("calculator")}Check my finance options</button>
        </div>
      </div>
    </div>
  </div>
</section>`;

  const faqs = `<section class="section cream" id="finance-faq">
  <div class="container">
    ${sectionHead({
      eyebrow: "Finance questions, answered",
      title: "EMI, documents and approvals — the honest answers",
      text: "No fine print games. If something isn't clear, ask us on WhatsApp before you commit to anything.",
    })}
    ${faqHtml(financeFaqs)}
  </div>
</section>`;

  const band = leadBand({
    id: "finance-lead",
    eyebrow: `${icon("calculator")}No-obligation check`,
    title: "Tell us your budget. We'll structure the EMI.",
    text: "Share your details and the model you have in mind. Ashish's team will check the current finance schemes, work out a comfortable down payment and call you back with an EMI plan that fits your pocket.",
    perks: [
      "Personalised down payment &amp; EMI guidance",
      "Finance partner matched to your profile",
      "Exchange valuation can be adjusted against the loan",
      "Zero pressure — understand your options first",
    ],
    cardTitle: "Check my EMI plan",
    cardSub: "No documents needed for a callback. We'll only ask for what the lender requires.",
    formId: "financeLead",
    intent: "finance",
    source: "finance-page",
    submitLabel: "Get my finance plan checked",
    messagePlaceholder: "e.g. I can pay ₹15,000 down — what will the EMI be for the Splendor Plus?",
  });

  return `${hero}${calc}${steps}${docs}${faqs}${band}`;
}

/* ═════════════════════════════ ABOUT ═════════════════════════════ */

export function aboutPage() {
  const photo = CONFIG.owner.photo || CONFIG.owner.avatar;
  const hero = pageHero({
    crumbs: [{ name: "Home", href: "/" }, { name: "About Ashish" }],
    eyebrow: "The face behind Anand Hero",
    title: 'Meet <span class="text-red">Ashish Anand</span> — your bike advisor in Hansdiha.',
    lead: "Ashish believes buying a two-wheeler should feel like a conversation with a knowledgeable friend, not a sales pitch. That's the promise behind every purchase, exchange, finance file and service visit at our showroom.",
    ctas: `<a class="btn btn-wa btn-lg" href="${WA(WA_TEXTS.general)}" target="_blank" rel="noopener">${icon("whatsapp")}Talk to Ashish's team</a>
      <button class="btn btn-outline-light btn-lg" type="button" data-open-lead="callback">${icon("phone")}Request a callback</button>`,
    chips: `<span class="stat-chip">${icon("map-pin")}Hansdiha • Saraiyahat • Dumka</span>
      <span class="stat-chip">${icon("shield")}Hero MotoCorp &amp; VIDA</span>
      <span class="stat-chip">${icon("users")}Riders across 10+ nearby areas</span>`,
  });

  const story = `<section class="section" id="story">
  <div class="container">
    <div class="split wide-left">
      <div class="split-copy">
        <span class="eyebrow">${icon("message")}Our story</span>
        <h2>A showroom built on one simple rule.</h2>
        <p><strong>${h(CONFIG.owner.name)}</strong> ${h(CONFIG.owner.bio.replace(/^Ashish Anand /, ""))}</p>
        <p>Running a dealership in Hansdiha means most customers are neighbours, friends or friends of friends. That's exactly why our advice has to be straight: the right bike for your road, the right plan for your pocket and a real person to call when you need help — even after the sale.</p>
        <div class="owner-card">
          <img src="${photo}" alt="${h(CONFIG.owner.name)} — ${h(CONFIG.owner.role)}" width="58" height="58" loading="lazy">
          <div>
            <strong>${h(CONFIG.owner.name)}</strong>
            <span>${h(CONFIG.owner.role)} • ${h(CONFIG.dealership.name)}</span>
          </div>
        </div>
        <div class="note-box red" style="margin-top:18px">${icon("info")}<span><strong>Preview note:</strong> the portrait shown here is an illustrated avatar. Add a real photo of Ashish at <code>public/assets/ashish.jpg</code> and set <code>owner.photo</code> in <code>public/site.config.js</code> to replace it everywhere on the site.</span></div>
      </div>
      <div class="reveal">
        <div class="panel" style="padding-bottom:22px">
          <h3>What you can expect from us</h3>
          <ul class="check-list" style="margin-bottom:0">
            <li>${icon("check-circle")}<span><strong>Honest recommendations</strong> — including telling you when a cheaper model or even a petrol scooter is the better choice.</span></li>
            <li>${icon("check-circle")}<span><strong>Clear on-road prices</strong> — variant, insurance, registration and accessories explained before you pay.</span></li>
            <li>${icon("check-circle")}<span><strong>Finance without confusion</strong> — the down payment and EMI shown upfront, with the documents needed for your case.</span></li>
            <li>${icon("check-circle")}<span><strong>Fair exchange</strong> — a transparent valuation of your old two-wheeler adjusted against your new Hero.</span></li>
            <li>${icon("check-circle")}<span><strong>Support after the sale</strong> — genuine parts, servicing, warranty claims and paperwork help.</span></li>
          </ul>
        </div>
        <div class="mini-grid" style="margin-top:20px">
          <div class="feature-card" style="padding:20px 18px"><div class="feature-ico" style="width:44px;height:44px;margin-bottom:12px">${icon("calendar")}</div><h3 style="font-size:1rem">Free test rides</h3><p style="font-size:13.5px">Ride before you buy, on your own roads.</p></div>
          <div class="feature-card" style="padding:20px 18px"><div class="feature-ico" style="width:44px;height:44px;margin-bottom:12px">${icon("rupee")}</div><h3 style="font-size:1rem">Easy finance</h3><p style="font-size:13.5px">Plans from 12 to 60 months.</p></div>
          <div class="feature-card" style="padding:20px 18px"><div class="feature-ico" style="width:44px;height:44px;margin-bottom:12px">${icon("repeat")}</div><h3 style="font-size:1rem">Exchange</h3><p style="font-size:13.5px">Fair value for your old bike.</p></div>
        </div>
      </div>
    </div>
  </div>
</section>`;

  const ai = `<section class="section cream" id="ai-assistant">
  <div class="container">
    <div class="split">
      <div class="split-copy">
        <span class="eyebrow">${icon("sparkles")}Meet your 24×7 assistant</span>
        <h2>Ask questions anytime — Ashish's AI assistant is always on.</h2>
        <p>Not sure which bike suits a 30 km daily commute? Want to know the EMI on the Xtreme 125R or whether a VIDA can replace your petrol scooter? Ashish's AI assistant answers instantly, in plain language, with indicative prices and EMI — so you can start your research at 11 PM without waiting for the showroom to open.</p>
        <ul class="check-list">
          <li>${icon("check-circle")}<span><strong>Budget-based suggestions</strong> — “Best bike under ₹80,000” or “Scooter for my family”.</span></li>
          <li>${icon("check-circle")}<span><strong>Model comparisons</strong> — mileage, specs, EMI and who each model suits.</span></li>
          <li>${icon("check-circle")}<span><strong>Books test rides in chat</strong> — name, mobile number and model is all it takes.</span></li>
          <li>${icon("check-circle")}<span><strong>Voice-friendly</strong> — type, or use the microphone on supported browsers, and even listen to answers.</span></li>
        </ul>
        <div class="note-box">${icon("info")}<span><strong>It's an assistant, not a person.</strong> It's powered by an AI brain trained on our catalogue and website content. For final prices, offers and finance approval, always confirm with Ashish's team on WhatsApp or a call.</span></div>
        <div class="btn-row">
          <button class="btn btn-red btn-lg" type="button" data-open-chat>${icon("sparkles")}Chat with the AI assistant</button>
          <a class="btn btn-wa btn-lg" href="${WA(WA_TEXTS.general)}" target="_blank" rel="noopener">${icon("whatsapp")}Message Ashish's team</a>
        </div>
      </div>
      <div class="panel reveal" style="padding:0;overflow:hidden">
        <div class="chat-head" style="border-radius:26px 26px 0 0">
          <img src="${photo}" alt="Ashish's AI assistant" width="44" height="44">
          <div class="chat-head-txt"><strong>Ashish's AI Assistant</strong><span><i class="status-dot"></i> Online • replies instantly</span></div>
        </div>
        <div class="chat-body" style="background:linear-gradient(180deg,#faf7f2,#f4f0e8);max-height:none">
          <div class="chat-msg user"><div class="chat-bubble">Best bike under ₹80,000?</div></div>
          <div class="chat-msg bot"><div class="chat-msg-avatar"><img src="${photo}" alt=""></div><div class="chat-bubble">On a budget of <strong>₹80,000*</strong>, my top picks are the <strong>Hero Splendor Plus</strong> (from ${fmtINR(77835)}*, 63 kmpl*) and <strong>Hero HF Deluxe</strong> (from ${fmtINR(58671)}*, 65 kmpl*). Want the on-road price?</div></div>
          <div class="chat-msg user"><div class="chat-bubble">Book a test ride</div></div>
          <div class="chat-msg bot"><div class="chat-msg-avatar"><img src="${photo}" alt=""></div><div class="chat-bubble">Great! Let's get your free test ride booked — what's your name?<div class="chat-actions"><button class="chat-action primary" type="button" data-open-chat>${icon("calendar")}Book a free test ride</button></div></div></div>
        </div>
      </div>
    </div>
  </div>
</section>`;

  const visit = `<section class="section" id="visit">
  <div class="container">
    <div class="local-grid">
      <div>
        <span class="eyebrow">${icon("map-pin")}Visit us</span>
        <h2 style="font-size:clamp(1.9rem,3.2vw,2.6rem);letter-spacing:-0.03em;line-height:1.08;margin:0 0 16px">Come say hello at the Hansdiha showroom.</h2>
        <p style="color:var(--muted);line-height:1.72">We're at ${h(fullAddress())}. Walk in to see the Hero and VIDA line-up, or message us first and we'll have your preferred model ready for a test ride.</p>
        <ul class="check-list">
          ${CONFIG.hours.map((x) => `<li>${icon("clock")}<span><strong>${h(x.days)}:</strong> ${h(x.label)}</span></li>`).join("")}
          <li>${icon("phone")}<span><a href="${telHref()}"><strong>${h(CONFIG.contact.phoneDisplay)}</strong></a> (phone &amp; WhatsApp)</span></li>
          <li>${icon("mail")}<span><a href="mailto:${h(CONFIG.contact.email)}">${h(CONFIG.contact.email)}</a></span></li>
        </ul>
        <div class="btn-row">
          <a class="btn btn-dark" href="${mapsDirectionsUrl()}" target="_blank" rel="noopener">${icon("navigation")}Get directions</a>
          <a class="btn btn-wa" href="${WA(WA_TEXTS.general)}" target="_blank" rel="noopener">${icon("whatsapp")}WhatsApp before visiting</a>
        </div>
      </div>
      ${mapCard()}
    </div>
  </div>
</section>`;

  return `${hero}${story}${ai}${visit}`;
}

/* ═════════════════════════════ CONTACT ═════════════════════════════ */

export function contactPage() {
  const c = CONFIG.contact;
  const a = CONFIG.address;
  const hero = pageHero({
    crumbs: [{ name: "Home", href: "/" }, { name: "Contact" }],
    eyebrow: "We're here to help",
    title: 'Talk to us. We reply <span class="text-red">fast</span>.',
    lead: "WhatsApp is the quickest way to reach Ashish's team for prices, offers, test rides or service questions. Prefer a call or want to visit? All the details are below.",
    ctas: `<a class="btn btn-wa btn-lg" href="${WA(WA_TEXTS.general)}" target="_blank" rel="noopener">${icon("whatsapp")}WhatsApp us now</a>
      <a class="btn btn-outline-light btn-lg" href="${telHref()}">${icon("phone")}Call ${h(c.phoneDisplay)}</a>`,
    chips: `<span class="stat-chip">${icon("clock")}Open all 7 days</span>
      <span class="stat-chip">${icon("map-pin")}Hansdiha, Saraiyahat, Dumka</span>
      <span class="stat-chip">${icon("message")}Replies during showroom hours</span>`,
  });

  const cards = `<section class="section cream" id="contact-options" style="padding-bottom:64px">
  <div class="container">
    <div class="contact-grid">
      <a class="contact-card reveal" href="${WA(WA_TEXTS.general)}" target="_blank" rel="noopener">
        <div class="contact-ico green">${icon("whatsapp")}</div>
        <h3>WhatsApp (fastest)</h3>
        <p>Prices, offers, photos, EMI or a test-ride slot — send a message and we'll reply with the details. <strong>${h(c.phoneDisplay)}</strong></p>
        <span class="link-arrow">Start a WhatsApp chat ${icon("arrow-right")}</span>
      </a>
      <a class="contact-card reveal" style="--delay:.06s" href="${telHref()}">
        <div class="contact-ico">${icon("phone")}</div>
        <h3>Call the showroom</h3>
        <p>Prefer to talk? Call us during showroom hours and speak to Ashish's team directly. <strong>${h(c.phoneDisplay)}</strong></p>
        <span class="link-arrow">Call now ${icon("arrow-right")}</span>
      </a>
      <a class="contact-card reveal" style="--delay:.12s" href="${mapsDirectionsUrl()}" target="_blank" rel="noopener">
        <div class="contact-ico blue">${icon("map-pin")}</div>
        <h3>Visit the showroom</h3>
        <p>${h(fullAddress())}<br><strong>Landmark shared on WhatsApp before your visit</strong></p>
        <span class="link-arrow">Get directions ${icon("arrow-right")}</span>
      </a>
      <div class="contact-card reveal">
        <div class="contact-ico amber">${icon("clock")}</div>
        <h3>Showroom hours</h3>
        <p>${CONFIG.hours.map((x) => `<strong>${h(x.days)}:</strong> ${h(x.label)}`).join("<br>")}<br>AI assistant: 24×7 on chat</p>
      </div>
      <a class="contact-card reveal" style="--delay:.06s" href="mailto:${h(c.email)}">
        <div class="contact-ico">${icon("mail")}</div>
        <h3>Email us</h3>
        <p>For documents, invoices or detailed enquiries you can write to us anytime. <strong>${h(c.email)}</strong></p>
        <span class="link-arrow">Send an email ${icon("arrow-right")}</span>
      </a>
      <a class="contact-card reveal" style="--delay:.12s" href="${WA("Hi Ashish, I need help with service or genuine parts for my Hero two-wheeler.")}" target="_blank" rel="noopener">
        <div class="contact-ico green">${icon("wrench")}</div>
        <h3>Service &amp; genuine parts</h3>
        <p>Booking a service, genuine spares, warranty or insurance renewal? Message us with your vehicle number and what you need.</p>
        <span class="link-arrow">Message service desk ${icon("arrow-right")}</span>
      </a>
    </div>
  </div>
</section>`;

  const form = `<section class="section" id="enquiry" style="padding-top:10px">
  <div class="container">
    <div class="lead-band reveal">
      <div class="lead-copy">
        <span class="eyebrow eyebrow-light">${icon("message")}Send an enquiry</span>
        <h2>Not a fan of phone calls? Write to us.</h2>
        <p>Share your question with your preferred model and we'll get back to you on WhatsApp or a call. Prefer instant answers? The AI assistant at the bottom-right corner replies in seconds, 24×7.</p>
        <ul class="lead-perks">
          <li>${icon("check-circle")}Test ride, best price, finance, exchange or general questions</li>
          <li>${icon("check-circle")}Your details are used only to respond to this enquiry</li>
          <li>${icon("check-circle")}Usually answered the same working day</li>
        </ul>
        <div class="btn-row" style="margin-top:22px">
          <button class="btn btn-outline-light" type="button" data-open-chat>${icon("sparkles")}Ask the AI assistant</button>
        </div>
      </div>
      <div class="lead-card">
        <div class="lead-card-head">
          <h3>Send an enquiry</h3>
          <p>Fields marked optional can be left blank — we'll ask if we need them.</p>
        </div>
        ${leadForm({ id: "contactLead", intent: "enquiry", source: "contact-page", submitLabel: "Send my enquiry", messagePlaceholder: "Type your question here…", selectedModel: "" })}
      </div>
    </div>
  </div>
</section>`;

  const map = `<section class="section cream" id="reach" style="padding-top:70px">
  <div class="container">
    <div class="local-grid">
      <div>
        <span class="eyebrow">${icon("navigation")}How to reach</span>
        <h2 style="font-size:clamp(1.9rem,3.2vw,2.6rem);letter-spacing:-0.03em;line-height:1.08;margin:0 0 16px">Find us in Hansdiha, Saraiyahat.</h2>
        <p style="color:var(--muted);line-height:1.72">${h(CONFIG.dealership.name)} is located at <strong>${h(fullAddress())}</strong>. Riders visit us from across Saraiyahat block and Dumka district — including Jarmundi, Raneshwar, Jamtara, Deoghar, Godda, Katoria and Banka.</p>
        <div class="area-chips">
          ${CONFIG.serviceAreas.map((x) => `<span class="area-chip">${icon("map-pin")}${h(x)}</span>`).join("")}
        </div>
        <div class="note-box">${icon("info")}<span><strong>First visit?</strong> The map pin shows Hansdiha village. WhatsApp us before you leave and we'll share the exact showroom pin and landmark, and keep your preferred model ready for a test ride.</span></div>
        <div class="btn-row">
          <a class="btn btn-dark" href="${mapsDirectionsUrl()}" target="_blank" rel="noopener">${icon("navigation")}Open in Google Maps</a>
          <a class="btn btn-wa" href="${WA(WA_TEXTS.general)}" target="_blank" rel="noopener">${icon("whatsapp")}Ask for exact pin</a>
        </div>
      </div>
      ${mapCard()}
    </div>
  </div>
</section>`;

  return `${hero}${cards}${form}${map}`;
}

export { modelOptions };
