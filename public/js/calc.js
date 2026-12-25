/**
 * calc.js — EMI calculator widget (used on the home page and finance page).
 * Markup is rendered at build time with [data-emi-calc]; this wires it up.
 */
import { $, $$ } from "./ui.js";
import { fmtINR, emiFor, getModel, waLink, WA_TEXTS } from "./core.js";

function setup(root) {
  const modelSel = $("[data-emi-model]", root);
  if (!modelSel) return;
  const down = $("[data-emi-down]", root);
  const rate = $("[data-emi-rate]", root);
  const tenure = $("[data-emi-tenure]", root);
  const out = (name) => $(`[data-emi-out="${name}"]`, root);
  const res = (name) => $(`[data-emi-res="${name}"]`, root);

  const syncModelFromQuery = () => {
    if (root.dataset.useQuery !== "1") return;
    const wanted = new URLSearchParams(location.search).get("model");
    if (wanted && MODELS_HAS(wanted) && modelSel.querySelector(`option[value="${wanted}"]`)) {
      modelSel.value = wanted;
    }
  };
  const MODELS_HAS = (id) => Boolean(getModel(id));

  const render = () => {
    const model = getModel(modelSel.value) || { name: "your Hero", price: 77835, id: "" };
    const downPct = Number(down.value);
    const annualRate = Number(rate.value);
    const months = Number(tenure.value);
    const calc = emiFor(model.price, { downPct, annualRate, months });

    if (out("down")) out("down").textContent = `${downPct}% (${fmtINR(calc.downAmount)})`;
    if (out("rate")) out("rate").textContent = `${annualRate.toFixed(2).replace(/\.00$/, "")}% p.a.`;
    if (out("tenure")) out("tenure").textContent = `${months} months`;
    if (res("emi")) res("emi").innerHTML = `${fmtINR(calc.emi)} <span>/ month*</span>`;
    if (res("price")) res("price").textContent = `${fmtINR(calc.price)}*`;
    if (res("model")) res("model").textContent = model.name;
    if (res("downAmt")) res("downAmt").textContent = fmtINR(calc.downAmount);
    if (res("loan")) res("loan").textContent = fmtINR(calc.loan);
    if (res("interest")) res("interest").textContent = fmtINR(calc.totalInterest);
    if (res("total")) res("total").textContent = fmtINR(calc.totalPayable);

    const approx = Math.round(calc.emi / 10) * 10;
    const waText = `${WA_TEXTS.finance(model.name)} Approx EMI for ${months} months at ${annualRate}% with ${downPct}% down (${fmtINR(calc.downAmount)}) comes to about ${fmtINR(approx)}/month on the ex-showroom price of ${fmtINR(calc.price)}. Please confirm the exact plan.`;
    const wa = $("[data-emi-wa]", root);
    if (wa) wa.setAttribute("href", waLink(waText));
    const lead = $("[data-emi-lead]", root);
    if (lead) lead.dataset.model = model.id || "";
    const link = $("[data-emi-details]", root);
    if (link) {
      if (model.id) {
        link.dataset.openModel = model.id;
        link.hidden = false;
      } else {
        link.hidden = true;
      }
    }
  };

  [modelSel, down, rate, tenure].forEach((el) => {
    el?.addEventListener("input", render);
    el?.addEventListener("change", render);
  });
  syncModelFromQuery();
  render();
}

export function initEmiCalcs() {
  $$("[data-emi-calc]").forEach(setup);
}
