/**
 * widgets.mjs — build-time markup for the EMI calculator and EV savings calculator.
 * The browser behaviour lives in public/js/calc.js and public/js/electric.js.
 */
import { icon, modelOptions, esc as h, CONFIG } from "./layout.mjs";
import { fmtINR, emiFrom, emiFor } from "../../public/js/core.js";

const TENURES = [12, 18, 24, 30, 36, 48, 60];

export function emiCalcHtml({ selected = "splendor-plus", useQuery = false, showGuide = true } = {}) {
  const d = CONFIG.financeDefaults;
  const sample = emiFor(77835, { downPct: d.downPaymentPct, annualRate: d.interestRate, months: d.tenureMonths });
  return `<div class="calc-card reveal" data-emi-calc${useQuery ? ' data-use-query="1"' : ""}>
    <div class="calc-grid">
      <div class="calc-fields">
        <div class="calc-field">
          <label for="emiModel">1. Choose your Hero</label>
          <select id="emiModel" data-emi-model>${modelOptions(selected, { placeholder: null })}</select>
        </div>
        <div class="calc-field">
          <label for="emiDown">Down payment <output data-emi-out="down">${d.downPaymentPct}%</output></label>
          <input id="emiDown" data-emi-down type="range" min="0" max="60" step="5" value="${d.downPaymentPct}">
        </div>
        <div class="calc-field">
          <label for="emiRate">Interest rate (p.a.) <output data-emi-out="rate">${d.interestRate}% p.a.</output></label>
          <input id="emiRate" data-emi-rate type="range" min="8" max="18" step="0.25" value="${d.interestRate}">
        </div>
        <div class="calc-field">
          <label for="emiTenure">Tenure <output data-emi-out="tenure">${d.tenureMonths} months</output></label>
          <select id="emiTenure" data-emi-tenure>
            ${TENURES.map((t) => `<option value="${t}"${t === d.tenureMonths ? " selected" : ""}>${t} months${t === 12 ? " (1 year)" : t === 24 ? " (2 years)" : t === 36 ? " (3 years)" : t === 48 ? " (4 years)" : t === 60 ? " (5 years)" : ""}</option>`).join("")}
          </select>
        </div>
      </div>
      <div class="calc-result">
        <small class="calc-kicker">Estimated monthly EMI</small>
        <div class="calc-emi" data-emi-res="emi">${fmtINR(sample.emi)} <span>/ month*</span></div>
        <p class="calc-sub">For <strong data-emi-res="model">Hero Splendor Plus</strong> at <span data-emi-res="price">${fmtINR(77835)}*</span> ex-showroom</p>
        <div class="calc-rows">
          <div><span>Down payment</span><b data-emi-res="downAmt">—</b></div>
          <div><span>Loan amount</span><b data-emi-res="loan">—</b></div>
          <div><span>Total interest</span><b data-emi-res="interest">—</b></div>
          <div><span>Total you pay (incl. down payment)</span><b data-emi-res="total">—</b></div>
        </div>
        <div class="calc-acts">
          <a class="btn btn-wa btn-block" data-emi-wa href="${CONFIG.contact.whatsapp ? `https://wa.me/${CONFIG.contact.whatsapp}` : "#"}" target="_blank" rel="noopener">${icon("whatsapp")}WhatsApp this EMI plan</a>
          <button class="btn btn-white btn-block" type="button" data-open-lead="finance" data-emi-lead data-model="${selected}">${icon("calculator")}Get exact finance quote</button>
        </div>
        <p class="calc-note">*Illustrative estimate on the indicative ex-showroom price. Actual EMI depends on the on-road price, lender, processing fee, rate offered and approval.</p>
      </div>
    </div>
    ${showGuide ? `<p class="calc-footnote">Tip: a higher down payment or a shorter tenure lowers your total interest. <a class="link-arrow" href="/finance.html" data-emi-details style="display:inline-flex;margin-left:6px">Read the full finance guide ${icon("arrow-right")}</a></p>` : ""}
  </div>`;
}

export function evCalcHtml() {
  return `<div class="calc-card on-dark reveal" data-ev-calc>
    <div class="calc-grid">
      <div class="calc-fields">
        <div class="calc-field">
          <label for="evDaily" style="color:#fff">Your daily ride <output data-ev-out="daily">25 km/day</output></label>
          <input id="evDaily" data-ev-daily type="range" min="5" max="120" step="5" value="25">
        </div>
        <div class="calc-field">
          <label for="evEff" style="color:#fff">VIDA model <output data-ev-out="eff">34 Wh/km</output></label>
          <select id="evEff" data-ev-eff>
            <option value="30">VIDA VX2 Go — ~30 Wh/km</option>
            <option value="34" selected>VIDA VX2 Plus — ~34 Wh/km</option>
            <option value="40">VIDA V2 Plus — ~40 Wh/km</option>
          </select>
        </div>
        <div class="calc-grid" style="gap:14px">
          <div class="calc-field">
            <label for="evPetrol" style="color:#fff">Petrol price <output data-ev-out="petrol">₹105/L</output></label>
            <div class="input-unit dark"><span>₹/L</span><input id="evPetrol" data-ev-petrol type="number" min="50" max="200" step="1" value="105" inputmode="numeric"></div>
          </div>
          <div class="calc-field">
            <label for="evRate" style="color:#fff">Electricity tariff <output data-ev-out="rate">₹8/unit</output></label>
            <div class="input-unit dark"><span>₹/unit</span><input id="evRate" data-ev-rate type="number" min="2" max="20" step="0.5" value="8" inputmode="decimal"></div>
          </div>
        </div>
        <div class="calc-field">
          <label for="evMileage" style="color:#fff">Petrol scooter mileage <output>kmpl</output></label>
          <div class="input-unit dark"><span>km/L</span><input id="evMileage" data-ev-mileage type="number" min="25" max="80" step="1" value="50" inputmode="numeric"></div>
        </div>
      </div>
      <div class="calc-result green">
        <small class="calc-kicker">Estimated saving with VIDA</small>
        <div class="calc-emi" data-ev-res="month">₹0 <span>/ month</span></div>
        <p class="calc-sub">vs a petrol scooter covering <strong data-ev-res="km">750 km</strong> a month — about <strong data-ev-res="year">₹0</strong> saved every year.</p>
        <div class="saving-compare">
          <div class="sc-row">
            <small><span>Petrol scooter <em data-ev-res="petrolKm">≈ ₹2.10/km</em></span><b data-ev-res="petrol">₹0</b></small>
            <div class="bar"><i data-ev-bar="petrol" style="width:100%"></i></div>
          </div>
          <div class="sc-row">
            <small><span>VIDA electric <em data-ev-res="evKm">≈ ₹0.27/km</em></span><b data-ev-res="ev">₹0</b></small>
            <div class="bar ev"><i data-ev-bar="ev" style="width:14%"></i></div>
          </div>
        </div>
        <div class="calc-acts" style="margin-top:22px">
          <a class="btn btn-white btn-block" href="/electric.html#book-ev" data-evsave>${icon("calendar")}Book a VIDA test ride</a>
          <a class="btn btn-outline-light btn-block" href="${CONFIG.contact.whatsapp ? `https://wa.me/${CONFIG.contact.whatsapp}` : "#"}" target="_blank" rel="noopener" data-wa="ev">${icon("whatsapp")}Ask Ashish about VIDA</a>
        </div>
        <p class="calc-note">*Illustrative running-cost estimate only. Petrol prices, electricity tariffs, real-world efficiency and riding habits vary. Ask us for a personal calculation.</p>
      </div>
    </div>
  </div>`;
}

/* Server-side equivalent of the model card rendered by public/js/ui.js */
export function modelCardServer(m, { reveal = true, delay = 0 } = {}) {
  const badge = m.badge ? `<span class="badge badge-${m.badge.tone}">${h(m.badge.text)}</span>` : "";
  const catLabel = m.category === "ev" ? "Electric" : m.category === "scooter" ? "Scooter" : "Motorcycle";
  const fuelN = m.category === "ev" ? m.battery : m.engine;
  const waText = m.category === "ev"
    ? `Hi Ashish, I'm interested in the ${m.name} electric scooter. Please share the on-road price, charging details and test-ride options in Hansdiha.`
    : `Hi Ashish, I'm interested in the ${m.name}. Please share the on-road price, current offers and EMI options at your Hansdiha showroom.`;
  return `<article class="model-card${reveal ? " reveal" : ""}" id="model-${m.id}" style="--delay:${delay}s" data-category="${m.category}">
  <div class="model-media" data-cat="${m.category}">
    ${badge}
    <img src="${m.image}" alt="${h(m.alt)}" width="952" height="536" loading="lazy" decoding="async">
  </div>
  <div class="model-body">
    <div class="model-meta"><span>${catLabel}</span><span class="dot"></span><span>${h(m.fuel)}</span><span class="dot"></span><span>${h(fuelN)}</span></div>
    <h3><a href="/models.html#model-${m.id}" data-open-model="${m.id}">${h(m.name)}</a></h3>
    <p class="model-tagline">${h(m.tagline)}</p>
    <div class="model-specs">
      <div><small>${m.category === "ev" ? "IDC range" : "Mileage"}</small><strong>${h(m.rangeText)}</strong></div>
      <div><small>EMI from</small><strong>${fmtINR(emiFrom(m))}/mo*</strong></div>
    </div>
    <div class="model-price"><span>Starting from</span><strong>${fmtINR(m.price)}*</strong><small>${h(m.priceNote)}</small></div>
    <div class="model-actions">
      <a class="btn btn-wa btn-sm" href="https://wa.me/${CONFIG.contact.whatsapp}?text=${encodeURIComponent(waText)}" target="_blank" rel="noopener">${icon("whatsapp")}WhatsApp price</a>
      <button class="btn btn-dark btn-sm" type="button" data-open-lead="${m.category === "ev" ? "ev" : "test-ride"}" data-model="${m.id}">${icon("calendar")}Test ride</button>
    </div>
    <button class="model-details-link" type="button" data-open-model="${m.id}">View details &amp; specs ${icon("arrow-right")}</button>
  </div>
</article>`;
}

export { h };
