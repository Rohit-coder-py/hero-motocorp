/**
 * Shared pure helpers — safe to import in the browser AND on the Node server.
 * No DOM access in this file.
 */
import siteConfig from "../site.config.js";
import models from "../data/models.js";

export const CONFIG = siteConfig;
export const MODELS = models;

/* ───────────────────────── formatting ───────────────────────── */

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

/** ₹1,68,227 */
export function fmtINR(value) {
  return inrFormatter.format(Math.round(Number(value) || 0));
}

/** Short price label like "₹1.68L" for compact spots. */
export function fmtLakh(value) {
  const n = Number(value) || 0;
  if (n >= 100000) return `₹${(n / 100000).toFixed(2).replace(/\.00$/, "").replace(/(\.\d)0$/, "$1")} L`;
  return fmtINR(n);
}

export function escapeHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* ───────────────────────── models ───────────────────────── */

export function getModel(id) {
  return (
    models.find((m) => m.id === id) ||
    models.find((m) => m.aliases?.includes(String(id || "").toLowerCase())) ||
    null
  );
}

export function featuredModels() {
  return models.filter((m) => m.featured).sort((a, b) => a.rank - b.rank);
}

export function modelsByCategory(category) {
  if (!category || category === "all") return models;
  return models.filter((m) => m.category === category);
}

export function evModels() {
  return models.filter((m) => m.category === "ev");
}

/* ───────────────────────── EMI ───────────────────────── */

/**
 * Standard reducing-balance EMI.
 * @param {number} price  On-road / ex-showroom price
 * @param {{downPct?:number, annualRate?:number, months?:number, downAmount?:number}} opts
 */
export function emiFor(price, opts = {}) {
  const d = CONFIG.financeDefaults;
  const p = Math.max(0, Number(price) || 0);
  const annualRate = opts.annualRate ?? d.interestRate;
  const months = Math.max(1, Math.round(opts.months ?? d.tenureMonths));
  const downAmount =
    opts.downAmount !== undefined
      ? Math.min(p, Math.max(0, Number(opts.downAmount) || 0))
      : Math.min(p, (p * (opts.downPct ?? d.downPaymentPct)) / 100);

  const loan = Math.max(0, p - downAmount);
  const r = annualRate / 12 / 100;
  let emi;
  if (r === 0) {
    emi = loan / months;
  } else {
    const f = Math.pow(1 + r, months);
    emi = (loan * r * f) / (f - 1);
  }
  const totalPayable = emi * months;
  return {
    price: p,
    downAmount: Math.round(downAmount),
    loan: Math.round(loan),
    annualRate,
    months,
    emi: Math.round(emi),
    totalInterest: Math.round(totalPayable - loan),
    totalPayable: Math.round(totalPayable + downAmount),
  };
}

/** "EMI from" figure used on cards (default 20% down, 9.5%, 36 months). */
export function emiFrom(model) {
  return emiFor(model.price).emi;
}

/* ───────────────────────── WhatsApp / links ───────────────────────── */

export const WA_TEXTS = {
  general:
    "Hi Ashish, I found your website. I want to know more about Hero two-wheelers at your Hansdiha showroom.",
  price: (name) =>
    `Hi Ashish, I'm interested in the ${name}. Please share the on-road price, current offers and EMI options at your Hansdiha showroom.`,
  testRide: (name) =>
    `Hi Ashish, I'd like to book a FREE test ride of the ${name}. Please suggest a convenient slot at your Hansdiha showroom.`,
  ev: (name) =>
    `Hi Ashish, I'm interested in the ${name} electric scooter. Please share the on-road price, charging details and test-ride options in Hansdiha.`,
  exchange: (name) =>
    `Hi Ashish, I want to exchange my old bike and buy the ${name}. Please guide me on the evaluation and price difference.`,
  finance: (name) =>
    `Hi Ashish, I'd like to check EMI/finance options${name ? ` for the ${name}` : ""} in Hansdiha. Please share the down payment and monthly EMI.`,
  callback: () => "Hi Ashish, please call me back about buying a Hero two-wheeler. My preferred time is:",
};

export function waLink(text = WA_TEXTS.general) {
  return `https://wa.me/${CONFIG.contact.whatsapp}?text=${encodeURIComponent(text)}`;
}

export function waModelLink(modelOrId, kind = "price") {
  const m = typeof modelOrId === "string" ? getModel(modelOrId) : modelOrId;
  const name = m ? m.name : "Hero two-wheeler";
  const fn = WA_TEXTS[kind] || WA_TEXTS.price;
  return waLink(fn(name));
}

export function telHref() {
  return `tel:${CONFIG.contact.phoneE164}`;
}

export function fullAddress(includePin = true) {
  const a = CONFIG.address;
  const parts = [a.street, a.village, a.block, a.district, a.state].filter(Boolean);
  let out = parts.join(", ");
  if (includePin && a.pin) out += ` – ${a.pin}`;
  return out;
}

export function mapsDirectionsUrl() {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(CONFIG.address.mapsQuery)}`;
}

export function mapsSearchUrl() {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(CONFIG.address.mapsQuery)}`;
}

export function mapsEmbedUrl() {
  return `https://maps.google.com/maps?q=${encodeURIComponent(CONFIG.address.mapsQuery)}&t=&z=13&ie=UTF8&iwloc=&output=embed`;
}

/* ───────────────────────── misc ───────────────────────── */

/** Accepts "+91 98765 43210", "098765-43210", "9876543210" → "9876543210" or null. */
export function normalizeIndianPhone(input) {
  let digits = String(input || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length === 10 && /^[6-9]/.test(digits)) return digits;
  return null;
}

export function prettyPhone(digits10) {
  return `+91 ${digits10.slice(0, 5)} ${digits10.slice(5)}`;
}

export function currentYear() {
  return new Date().getFullYear();
}

export { WA_TEXTS as waTexts };
