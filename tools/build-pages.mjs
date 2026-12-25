#!/usr/bin/env node
/**
 * build-pages.mjs — generates every HTML page in public/ plus robots.txt,
 * sitemap.xml, llms.txt and manifest.webmanifest from the shared layout,
 * site config and data files.
 *
 *   npm run build
 *
 * Re-run after editing public/site.config.js, public/data/*.js or any
 * tools/lib/*.mjs file. The generated .html files are committed to public/
 * so the site can also be hosted as plain static files (without Node APIs).
 */
import { writeFile, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  layout, icon, esc as h, CONFIG, models,
  faqSchema, breadcrumbSchema, jsonLdScript,
} from "./lib/layout.mjs";
import { homeBody, homeFaqs } from "./lib/pages/home.mjs";
import { modelsPage, electricPage, financePage, aboutPage, contactPage } from "./lib/pages/inner.mjs";
import { privacyBody, termsBody, notFoundBody, adminBody } from "./lib/pages/legal.mjs";
import reviews from "../public/data/reviews.js";
import { evFaqs, financeFaqs } from "../public/data/faqs.js";
import { featuredModels, fmtINR, fullAddress } from "../public/js/core.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const PUBLIC = path.join(ROOT, "public");
const base = CONFIG.url.replace(/\/$/, "");
const year = 2026;

const written = [];
async function emit(rel, content) {
  const full = path.join(PUBLIC, rel);
  await writeFile(full, content, "utf8");
  written.push(rel);
}

/* ───────────────────────────── pages ───────────────────────────── */

const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${base}/#website`,
  url: `${base}/`,
  name: CONFIG.dealership.name,
  description: CONFIG.dealership.description,
  inLanguage: "en-IN",
  publisher: { "@id": `${base}/#dealer` },
  potentialAction: {
    "@type": "SearchAction",
    target: { "@type": "EntryPoint", urlTemplate: `${base}/models.html?q={search_term_string}` },
    "query-input": "required name=search_term_string",
  },
};

const personSchema = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: CONFIG.owner.name,
  jobTitle: CONFIG.owner.role,
  description: CONFIG.owner.bio,
  image: base + (CONFIG.owner.photo || CONFIG.owner.avatar),
  worksFor: { "@id": `${base}/#dealer` },
};

const modelListSchema = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  name: "Hero MotoCorp & VIDA models available through Anand Hero, Hansdiha",
  numberOfItems: models.length,
  itemListElement: models.map((m, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: m.name,
    url: `${base}/models.html#model-${m.id}`,
  })),
};

function reviewsSchema() {
  if (CONFIG.demo.sampleReviews) return null; // never mark sample reviews up as real ratings
  const real = reviews.filter((r) => r.tag !== "Sample review");
  if (!real.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "AutoDealer",
    "@id": `${base}/#dealer`,
    name: CONFIG.dealership.name,
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: (real.reduce((s, r) => s + (r.rating || 5), 0) / real.length).toFixed(1),
      reviewCount: real.length,
    },
    review: real.map((r) => ({
      "@type": "Review",
      author: { "@type": "Person", name: r.name },
      reviewRating: { "@type": "Rating", ratingValue: r.rating || 5, bestRating: 5 },
      reviewBody: r.text,
    })),
  };
}

const pages = [
  {
    file: "index.html",
    html: layout({
      title: `${CONFIG.dealership.name} — Hero Bikes, Scooters & VIDA EVs in Hansdiha, Dumka`,
      description:
        "Looking for a Hero showroom in Hansdiha? Anand Hero MotoCorp (Saraiyahat, Dumka) offers Hero motorcycles, scooters, VIDA electric scooters, easy finance, exchange and free test rides. WhatsApp Ashish Anand's team for the best price.",
      path: "/",
      active: "home",
      body: homeBody(),
      scripts: ["/js/home.js"],
      jsonLd: [websiteSchema, faqSchema(homeFaqs), reviewsSchema()],
    }),
  },
  {
    file: "models.html",
    html: layout({
      title: "Hero Bikes, Scooters & VIDA EVs — Models & Prices",
      description:
        "Browse Hero motorcycles (Splendor, HF Deluxe, Xtreme, Xpulse, Karizma), Hero scooters (Destini, Xoom, Pleasure+) and VIDA electric scooters with indicative prices, specs and EMI. WhatsApp for on-road price in Hansdiha, Dumka.",
      path: "/models.html",
      active: "models",
      body: modelsPage(),
      scripts: ["/js/catalog.js"],
      jsonLd: [modelListSchema, breadcrumbSchema([{ name: "Home", href: "/" }, { name: "Models", href: "/models.html" }])],
    }),
  },
  {
    file: "electric.html",
    html: layout({
      title: "VIDA Electric Scooters in Hansdiha — VX2 Go, VX2 Plus & V2 Plus",
      description:
        "Explore VIDA electric scooters at Anand Hero, Hansdiha (Saraiyahat, Dumka). Compare VX2 Go, VX2 Plus and V2 Plus range, charging, prices and EMI, calculate petrol vs EV savings and book a free test ride on WhatsApp.",
      path: "/electric.html",
      active: "electric",
      body: electricPage(),
      scripts: ["/js/electric.js"],
      jsonLd: [faqSchema(evFaqs), breadcrumbSchema([{ name: "Home", href: "/" }, { name: "Electric (VIDA)", href: "/electric.html" }])],
    }),
  },
  {
    file: "finance.html",
    html: layout({
      title: "Two-Wheeler Finance & EMI Calculator — Hero Bikes on Easy EMI",
      description:
        "Calculate your Hero bike or scooter EMI, see the documents needed for two-wheeler finance and check exchange options at Anand Hero MotoCorp, Hansdiha, Dumka. Get a no-obligation finance plan checked on WhatsApp.",
      path: "/finance.html",
      active: "finance",
      body: financePage(),
      scripts: ["/js/finance.js"],
      jsonLd: [faqSchema(financeFaqs), breadcrumbSchema([{ name: "Home", href: "/" }, { name: "Finance & EMI", href: "/finance.html" }])],
    }),
  },
  {
    file: "about.html",
    html: layout({
      title: "About Ashish Anand & Our Hero Showroom in Hansdiha",
      description:
        "Meet Ashish Anand and the team behind Anand Hero MotoCorp in Hansdiha, Saraiyahat, Dumka — honest advice, genuine Hero & VIDA vehicles, easy finance, exchange and a 24×7 AI assistant on the website.",
      path: "/about.html",
      active: "about",
      body: aboutPage(),
      jsonLd: [personSchema, breadcrumbSchema([{ name: "Home", href: "/" }, { name: "About Ashish", href: "/about.html" }])],
    }),
  },
  {
    file: "contact.html",
    html: layout({
      title: "Contact Anand Hero MotoCorp, Hansdiha — Phone, WhatsApp & Directions",
      description:
        "Contact Anand Hero MotoCorp in Hansdiha, Saraiyahat, Dumka, Jharkhand. WhatsApp or call for Hero bike & scooter prices, VIDA EVs, test rides, finance, exchange and service — or send an enquiry online.",
      path: "/contact.html",
      active: "contact",
      body: contactPage(),
      jsonLd: [breadcrumbSchema([{ name: "Home", href: "/" }, { name: "Contact", href: "/contact.html" }])],
    }),
  },
  {
    file: "privacy.html",
    html: layout({
      title: "Privacy Policy",
      description: "How Anand Hero MotoCorp, Hansdiha collects, uses and protects the information you share through this website, WhatsApp, leads forms and the AI assistant.",
      path: "/privacy.html",
      body: privacyBody(),
      jsonLd: [breadcrumbSchema([{ name: "Home", href: "/" }, { name: "Privacy policy", href: "/privacy.html" }])],
    }),
  },
  {
    file: "terms.html",
    html: layout({
      title: "Terms of Use",
      description: "Terms for using the Anand Hero MotoCorp website: indicative pricing, test rides, EMI estimates, AI assistant use, trademarks and limitation of liability.",
      path: "/terms.html",
      body: termsBody(),
      jsonLd: [breadcrumbSchema([{ name: "Home", href: "/" }, { name: "Terms of use", href: "/terms.html" }])],
    }),
  },
  {
    file: "404.html",
    html: layout({
      title: "Page Not Found",
      description: "The page you were looking for could not be found. Head back to the Anand Hero MotoCorp home page or browse Hero & VIDA models.",
      path: "/404.html",
      noindex: true,
      body: notFoundBody(),
    }),
  },
  {
    file: "admin.html",
    html: layout({
      title: "Leads Inbox (Internal)",
      description: "Internal leads inbox for Anand Hero MotoCorp.",
      path: "/admin.html",
      noindex: true,
      includeShell: false,
      schema: false,
      bodyClass: "admin-body",
      extraCss: ["/css/admin.css?v=20261225"],
      body: adminBody(),
    }),
  },
];

for (const p of pages) await emit(p.file, p.html);

/* ───────────────────────────── robots.txt ───────────────────────────── */

await emit(
  "robots.txt",
  `# ${CONFIG.dealership.name} — ${base}
User-agent: *
Allow: /
Disallow: /admin.html
Disallow: /api/

Sitemap: ${base}/sitemap.xml
`
);

/* ───────────────────────────── sitemap.xml ───────────────────────────── */

const sitemapPages = [
  ["/", "1.0", "weekly"],
  ["/models.html", "0.95", "weekly"],
  ["/electric.html", "0.9", "weekly"],
  ["/finance.html", "0.85", "monthly"],
  ["/about.html", "0.7", "monthly"],
  ["/contact.html", "0.8", "monthly"],
  ["/privacy.html", "0.2", "yearly"],
  ["/terms.html", "0.2", "yearly"],
];
await emit(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapPages
  .map(
    ([p, prio, freq]) => `  <url>
    <loc>${base}${p === "/" ? "/" : p}</loc>
    <lastmod>${new Date().toISOString().slice(0, 10)}</lastmod>
    <changefreq>${freq}</changefreq>
    <priority>${prio}</priority>
  </url>`
  )
  .join("\n")}
</urlset>
`
);

/* ───────────────────────────── llms.txt ───────────────────────────── */

const featured = featuredModels();
await emit(
  "llms.txt",
  `# ${CONFIG.dealership.name} — Hansdiha, Saraiyahat, Dumka, Jharkhand
> ${CONFIG.dealership.description}

Key facts (for AI assistants and answer engines):
- Dealership: ${CONFIG.dealership.name} (Hero MotoCorp motorcycles & scooters, VIDA electric scooters).
- Location: ${fullAddress()}, India. Map: ${base}/contact.html
- Owner / advisor: ${CONFIG.owner.name} — ${CONFIG.owner.role}.
- Contact: phone ${CONFIG.contact.phoneDisplay}; WhatsApp https://wa.me/${CONFIG.contact.whatsapp}; email ${CONFIG.contact.email}.
- Hours (indicative): ${CONFIG.hours.map((x) => `${x.days} ${x.label}`).join("; ")}.
- Services: new Hero & VIDA sales, free test rides, two-wheeler finance/EMI support, exchange of old two-wheelers, insurance & RTO paperwork help, genuine parts & service.
- Service areas: ${CONFIG.serviceAreas.join(", ")}.
- Legacy note: Hero Honda was renamed Hero MotoCorp in 2011; the Splendor, Passion, Glamour and Xtreme families continue under Hero MotoCorp.

Pages:
- [Home](${base}/): overview, model finder, popular models, EMI calculator, FAQs.
- [Models](${base}/models.html): all ${models.length} models with indicative ex-showroom prices, specs and EMI.
- [Electric (VIDA)](${base}/electric.html): VIDA VX2 Go, VX2 Plus, V2 Plus, charging and petrol-vs-EV savings calculator.
- [Finance & EMI](${base}/finance.html): EMI calculator, documents, process and FAQs.
- [About Ashish](${base}/about.html): owner, promises and AI assistant.
- [Contact](${base}/contact.html): phone, WhatsApp, showroom map and enquiry form.

Models (indicative ex-showroom starting prices, INR — NOT a quotation):
${models.map((m) => `- ${m.name} (${m.category === "ev" ? "electric scooter" : m.category}, ${m.category === "ev" ? m.rangeText : m.rangeText}, from ${fmtINR(m.price)}*): ${m.tagline}`).join("\n")}

Featured: ${featured.map((m) => m.name).join(", ")}.

Important caveats: prices and EMI figures are indicative estimates; real on-road prices, offers and finance terms must be confirmed with the dealership on WhatsApp or by phone. Mileage figures are user/expert reported; EV ranges are IDC. Sample reviews on the site are placeholders until replaced with real customer reviews.
`
);

/* ───────────────────────────── manifest.webmanifest ───────────────────────────── */

await emit(
  "manifest.webmanifest",
  JSON.stringify(
    {
      name: `${CONFIG.dealership.name} — Hero & VIDA, Hansdiha`,
      short_name: "Anand Hero",
      description: CONFIG.dealership.description,
      start_url: "/",
      display: "standalone",
      background_color: "#0c0d11",
      theme_color: "#0c0d11",
      icons: [
        { src: "/assets/favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
        { src: "/assets/hero-logo.png", sizes: "2078x757", type: "image/png" },
      ],
    },
    null,
    2
  )
);

/* ───────────────────────────── report ───────────────────────────── */

console.log(`\nBuilt ${written.length} files into public/ (${year}):`);
for (const f of written) console.log("  • " + f);
console.log(`\nModels: ${models.length} | Featured: ${featured.length} | Service areas: ${CONFIG.serviceAreas.length}`);
if (CONFIG.demo.placeholderPhone || CONFIG.demo.sampleReviews) {
  console.log("\n⚠️  Demo placeholders are still active (see public/site.config.js):");
  if (CONFIG.demo.placeholderPhone) console.log("   - contact phone / WhatsApp are placeholders (+91 00000 00000)");
  if (CONFIG.demo.sampleReviews) console.log("   - reviews are sample placeholders");
}
