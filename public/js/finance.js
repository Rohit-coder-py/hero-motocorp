/**
 * finance.js — finance.html: EMI calculator (supports ?model=<id>).
 */
import { initEmiCalcs } from "./calc.js";

function boot() {
  try {
    initEmiCalcs();
  } catch (err) {
    console.warn("EMI calculator failed:", err);
  }
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
