/**
 * home.js — "Find your ride" recommender + EMI calculator on the home page.
 */
import { $, $$, icon } from "./ui.js";
import { MODELS, fmtINR, emiFrom, waLink } from "./core.js";
import { initEmiCalcs } from "./calc.js";

const USE_TAGS = {
  commute: ["commute", "mileage", "first-bike", "budget"],
  family: ["family", "commute", "style"],
  mileage: ["mileage"],
  sporty: ["sporty", "performance", "style"],
  adventure: ["adventure", "style"],
  style: ["style", "performance"],
  ev: ["electric"],
};

const BUDGETS = {
  any: Infinity,
  "70000": 70000,
  "90000": 90000,
  "120000": 120000,
  "160000": 160000,
};

function buildWa(ev, compare, budget) {
  if (ev) {
    return waLink(
      `Hi Ashish, I'm looking for a VIDA electric scooter${budget === "any" ? "" : ` around ${fmtINR(Number(budget))}*`}. Could you help me choose between ${compare} and share the on-road prices and charging details?`
    );
  }
  return waLink(
    `Hi Ashish, I'm looking for a Hero two-wheeler${budget === "any" ? "" : ` around ${fmtINR(Number(budget))}*`}. Your website suggested ${compare}. Please share the best price, offers and EMI options at your Hansdiha showroom.`
  );
}

function initFinder() {
  const root = $("#finder");
  if (!root) return;
  const grid = $("#finderResults");
  const head = $("#finderHead");
  const sub = $("#finderSub");
  const ctas = $("#finderCtas");
  const useChips = $$("[data-use]", root);
  const budgetChips = $$("[data-budget]", root);

  let use = "commute";
  let budget = "any";

  const scoreModel = (m) => {
    const wanted = USE_TAGS[use] || [];
    if (use === "ev" && m.category !== "ev") return -1;
    let score = 0;
    wanted.forEach((tag, i) => {
      if (m.tags.includes(tag)) score += wanted.length - i;
    });
    if (score > 0 && m.featured) score += 1.5;
    return score;
  };

  function compute() {
    const limit = BUDGETS[budget] ?? Infinity;
    const scored = MODELS.map((m) => ({ m, s: scoreModel(m) })).filter((x) => x.s > 0);
    let pool = scored.filter((x) => x.m.price <= limit);
    let relaxed = false;
    if (!pool.length) {
      // Nothing matches inside that budget → show the closest options instead.
      relaxed = true;
      const source = use === "ev" ? MODELS.filter((m) => m.category === "ev") : MODELS;
      pool = source
        .map((m) => ({ m, s: Math.max(scoreModel(m), 0.2) }))
        .sort((a, b) => a.m.price - b.m.price)
        .slice(0, 3);
    } else {
      pool = pool.sort((a, b) => b.s - a.s || a.m.price - b.m.price || a.m.rank - b.m.rank).slice(0, 3);
    }
    return { picks: pool.map((x) => x.m), relaxed };
  }

  function render() {
    const { picks, relaxed } = compute();
    const budgetLabel = budget === "any" ? "any budget" : `a budget of ${fmtINR(Number(budget))}*`;
    head.textContent = relaxed ? "Closest options for you" : `Top picks for ${budgetLabel}`;
    sub.textContent = relaxed
      ? `Nothing matches that exact combination under ${fmtINR(Number(budget))}*, so here are the nearest alternatives — ask Ashish for today's best price.`
      : "Tap a model for full specs, or get the on-road price on WhatsApp.";

    grid.innerHTML = picks
      .map(
        (m) => `<button class="mini-card" type="button" data-open-model="${m.id}" aria-label="View ${m.name} details">
          <img src="${m.image}" alt="" width="952" height="536" loading="lazy" decoding="async">
          <span>
            <strong>${m.name}</strong>
            <span>${fmtINR(m.price)}* • ${m.rangeText}<br>EMI from <b>${fmtINR(emiFrom(m))}/mo*</b></span>
          </span>
        </button>`
      )
      .join("");

    const names = picks.map((m) => m.name);
    const first = picks[0];
    const compare = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
    const ev = use === "ev";

    ctas.innerHTML = `
      <a class="btn btn-wa" href="${buildWa(ev, compare, budget)}" target="_blank" rel="noopener">${icon("whatsapp")}${ev ? "Ask about VIDA on WhatsApp" : "Get best price on WhatsApp"}</a>
      <button class="btn btn-dark" type="button" data-open-lead="${ev ? "ev" : "test-ride"}" data-model="${first.id}">${icon("calendar")}Book free test ride</button>
      <a class="btn btn-ghost" href="/models.html${ev ? "?category=ev" : ""}">Browse all models ${icon("arrow-right")}</a>`;
  }

  useChips.forEach((c) =>
    c.addEventListener("click", () => {
      use = c.dataset.use;
      useChips.forEach((x) => x.classList.toggle("active", x === c));
      render();
    })
  );
  budgetChips.forEach((c) =>
    c.addEventListener("click", () => {
      budget = c.dataset.budget;
      budgetChips.forEach((x) => x.classList.toggle("active", x === c));
      render();
    })
  );

  render();
}

function boot() {
  try {
    initFinder();
  } catch (err) {
    console.warn("Finder failed:", err);
  }
  try {
    initEmiCalcs();
  } catch (err) {
    console.warn("EMI calculator failed:", err);
  }
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
