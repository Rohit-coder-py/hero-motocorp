/**
 * electric.js — VIDA page: petrol vs EV running-cost savings calculator.
 * Every figure is an illustrative estimate the visitor can adjust.
 */
import { $, $$ } from "./ui.js";
import { fmtINR, fmtLakh } from "./core.js";

function setup(root) {
  const daily = $("[data-ev-daily]", root);
  const petrol = $("[data-ev-petrol]", root);
  const mileage = $("[data-ev-mileage]", root);
  const eff = $("[data-ev-eff]", root);
  const rate = $("[data-ev-rate]", root);
  const out = (n) => $(`[data-ev-out="${n}"]`, root);
  const res = (n) => $(`[data-ev-res="${n}"]`, root);

  const num = (el, fallback) => {
    const v = Number(el?.value);
    return Number.isFinite(v) && v > 0 ? v : fallback;
  };

  function render() {
    const kmPerDay = Math.max(1, Math.min(300, num(daily, 25)));
    const petrolPrice = Math.max(30, Math.min(250, num(petrol, 105)));
    const kmpl = Math.max(15, Math.min(90, num(mileage, 50)));
    const whPerKm = Math.max(15, Math.min(80, num(eff, 34)));
    const unitRate = Math.max(1, Math.min(30, num(rate, 8)));

    const monthlyKm = kmPerDay * 30;
    const petrolCost = (monthlyKm / kmpl) * petrolPrice;
    const evCost = (monthlyKm * whPerKm) / 1000 * unitRate;
    const monthSaving = petrolCost - evCost;
    const yearSaving = monthSaving * 12;

    if (out("daily")) out("daily").textContent = `${kmPerDay} km/day`;
    if (out("petrol")) out("petrol").textContent = `₹${Math.round(petrolPrice)}/L`;
    if (out("eff")) out("eff").textContent = `${Math.round(whPerKm)} Wh/km`;
    if (out("rate")) out("rate").textContent = `₹${unitRate}/unit`;

    if (res("km")) res("km").textContent = `${monthlyKm.toLocaleString("en-IN")} km`;
    if (res("petrol")) res("petrol").textContent = fmtINR(petrolCost);
    if (res("ev")) res("ev").textContent = fmtINR(evCost);
    if (res("month")) res("month").textContent = fmtINR(Math.max(0, monthSaving));
    if (res("year")) res("year").textContent = fmtINR(Math.max(0, yearSaving));
    if (res("yearWords")) res("yearWords").textContent = yearSaving > 0 ? `about ${fmtLakh(yearSaving)} a year` : "similar running cost";
    if (res("petrolKm")) res("petrolKm").textContent = `≈ ₹${(petrolPrice / kmpl).toFixed(2)}/km`;
    if (res("evKm")) res("evKm").textContent = `≈ ₹${((whPerKm / 1000) * unitRate).toFixed(2)}/km`;

    const max = Math.max(petrolCost, evCost, 1);
    const bars = $$("[data-ev-bar]", root);
    bars.forEach((b) => {
      const key = b.dataset.evBar;
      const val = key === "petrol" ? petrolCost : evCost;
      b.style.width = `${Math.max(2, (val / max) * 100)}%`;
    });
  }

  [daily, petrol, mileage, eff, rate].forEach((el) => {
    el?.addEventListener("input", render);
    el?.addEventListener("change", render);
  });
  render();
}

function boot() {
  $$("[data-ev-calc]").forEach((root) => {
    try {
      setup(root);
    } catch (err) {
      console.warn("EV calculator failed:", err);
    }
  });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
