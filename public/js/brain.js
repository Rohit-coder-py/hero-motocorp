/**
 * Ashish AI — built-in (offline) brain for the website assistant.
 *
 * Works in two places:
 *   • on the Node server  (POST /api/chat) as the default / fallback brain
 *   • in the browser       if the API is unreachable (static hosting)
 *
 * It is a deterministic, rule-based assistant that knows the model line-up,
 * indicative prices, EMI maths and the dealership's contact details from
 * site.config.js. It never invents live offers or final on-road prices.
 *
 * respond(messages) → { reply, quickReplies[], actions[], intent, modelIds[] }
 */
import siteConfig from "../site.config.js";
import models from "../data/models.js";
import { fmtINR, emiFor, getModel, waLink, telHref, mapsDirectionsUrl } from "./core.js";

/* ───────────────────────────── helpers ───────────────────────────── */

const DEFAULT_QUICK = [
  "Best bike under ₹80,000",
  "Book a free test ride",
  "EMI & finance",
  "Showroom location",
];

const EMI_QUICK = ["EMI on Splendor Plus", "Finance documents", "Best bike under ₹90,000", "Book a test ride"];

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function phraseRe(alias) {
  return new RegExp(`(^|[^a-z0-9])${escapeRe(alias)}([^a-z0-9]|$)`, "i");
}

function hasPhrase(t, aliases) {
  return aliases.some((a) => phraseRe(a).test(t));
}

function stripPunct(t) {
  return t.replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
}

function normalize(input) {
  let t = String(input || "").toLowerCase();
  t = t.replace(/(?<=\d),(?=\d)/g, "");
  t = t.replace(/[’‘]/g, "'");
  return stripPunct(t);
}

function categoryWord(m) {
  return m.category === "ev" ? "electric scooter" : m.category === "scooter" ? "scooter" : "motorcycle";
}

function specBits(m) {
  if (m.category === "ev") {
    return `${m.battery} • ${m.rangeText}${m.topSpeed ? ` • ${m.topSpeed} top speed` : ""}`;
  }
  return `${m.engine} engine • ${m.rangeText}`;
}

function modelLine(m, i) {
  return `${i + 1}. **${m.name}** — from ${fmtINR(m.price)}* • ${m.rangeText} • EMI from ${fmtINR(emiFor(m.price).emi)}/mo*`;
}

function priceNote() {
  return "*Indicative ex-showroom. Final on-road price depends on variant, colour, insurance & registration.*";
}

/* ───────────────────────────── model detection ───────────────────────────── */

/**
 * Finds models mentioned in the text, longest alias first, without matching
 * overlapping sub-aliases (so "Super Splendor" doesn't also match "Splendor").
 */
export function detectModels(input) {
  const t = normalize(input);
  const candidates = [];
  for (const m of models) {
    for (const alias of m.aliases || []) {
      const a = alias.toLowerCase();
      const re = new RegExp(`(^|[^a-z0-9])(${escapeRe(a)})([^a-z0-9]|$)`, "g");
      let match;
      while ((match = re.exec(t))) {
        const start = match.index + match[1].length;
        const end = start + match[2].length;
        candidates.push({ m, alias: a, start, end });
        re.lastIndex = start + 1;
      }
    }
  }
  candidates.sort((x, y) => y.alias.length - x.alias.length || x.start - y.start);
  const taken = [];
  const found = [];
  for (const c of candidates) {
    if (taken.some((s) => c.start < s.end && c.end > s.start)) continue;
    taken.push(c);
    if (!found.some((f) => f.m.id === c.m.id)) found.push({ m: c.m, start: c.start });
  }
  return found.sort((a, b) => a.start - b.start).map((f) => f.m);
}

/** Extracts a budget-like amount (₹80,000 / 80k / 1.2 lakh) from the text. */
export function parseBudget(input) {
  const t = normalize(input);
  const re = /(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)\s*(k|thousand|lakh|lakhs|lac|lacs|l|hazar|hazaar)?\b/gi;
  let best = null;
  let match;
  while ((match = re.exec(t))) {
    let n = parseFloat(match[1]);
    const unit = (match[2] || "").toLowerCase();
    if (!isFinite(n)) continue;
    if (unit === "k" || unit === "thousand") n *= 1000;
    else if (["lakh", "lakhs", "lac", "lacs", "l"].includes(unit)) n *= 100000;
    else if (unit === "hazar" || unit === "hazaar") n *= 1000;
    if (n >= 25000 && n <= 500000 && (!best || n > best)) best = n;
  }
  return best;
}

/* ───────────────────────────── recommendations ───────────────────────────── */

function recommend({ budget = null, categories = null, tags = null, limit = 3 } = {}) {
  let list = models.filter((m) => {
    if (categories && !categories.includes(m.category)) return false;
    if (budget != null && m.price > budget) return false;
    return true;
  });
  if (tags && tags.length) {
    const tagged = list.filter((m) => (m.tags || []).some((x) => tags.includes(x)));
    const use = tagged.length ? tagged : list;
    return [...use]
      .sort((a, b) => {
        const sa = (a.tags || []).filter((x) => tags.includes(x)).length;
        const sb = (b.tags || []).filter((x) => tags.includes(x)).length;
        return sb - sa || a.rank - b.rank;
      })
      .slice(0, limit);
  }
  return [...list].sort((a, b) => a.rank - b.rank).slice(0, limit);
}

function noBudgetFallback(budget, categories, label) {
  const pool = models.filter((m) => !categories || categories.includes(m.category));
  const cheapest = [...pool].sort((a, b) => a.price - b.price)[0];
  return {
    reply: `I couldn't find a ${label || "Hero"} strictly under ${fmtINR(budget)}* (ex-showroom). The most affordable option in that range is the **${cheapest.name}** at **${fmtINR(cheapest.price)}***, with EMI from **${fmtINR(emiFor(cheapest.price).emi)}/month***.\n\nWant me to check finance options that fit a monthly budget instead?`,
    quickReplies: ["EMI & finance", "Best bike under ₹80,000", "Book a test ride", "Showroom location"],
    actions: [
      { type: "whatsapp", label: `Ask about ${cheapest.name}`, href: waModelLink(cheapest) },
      { type: "book", label: "Book free test ride", model: cheapest.id },
    ],
    intent: "budget",
    modelIds: [cheapest.id],
  };
}

function waModelLink(m) {
  return waLink(
    `Hi Ashish, I'm interested in the ${m.name}. Please share the on-road price, current offers and EMI options at your Hansdiha showroom.`
  );
}

function waEvLink() {
  return waLink(
    "Hi Ashish, I'm interested in a VIDA electric scooter. Please share the on-road price, charging details and test-ride options in Hansdiha."
  );
}

/* ───────────────────────────── reply builders ───────────────────────────── */

function modelDetailReply(m) {
  const emi = emiFor(m.price).emi;
  const lines = [
    `Here's the quick lowdown on the **${m.name}** 👇`,
    `• ${m.tagline}`,
    `• ${specBits(m)}`,
    `• Starts at **${fmtINR(m.price)}*** (ex-showroom, indicative) • EMI from **${fmtINR(emi)}/mo***`,
    `• Best for: ${m.bestFor}`,
  ];
  if (m.id === "vida-vx2-go") {
    lines.push("", "_Also available in the VIDA VX2 Plus with 142–187 km IDC range, from ₹1,50,990*._");
  }
  lines.push("", "Want the exact on-road price or a free test ride?");
  return {
    reply: lines.join("\n"),
    quickReplies: ["Check EMI", "Book a test ride", "Exchange my old bike", "On-road price"],
    actions: [
      { type: "whatsapp", label: "WhatsApp for best price", href: waModelLink(m) },
      { type: "book", label: "Book free test ride", model: m.id },
      { type: "model", label: "View full details", model: m.id },
    ],
    intent: "model",
    modelIds: [m.id],
  };
}

function comparisonReply(a, b) {
  const ea = emiFor(a.price).emi;
  const eb = emiFor(b.price).emi;
  const diff = b.price - a.price;
  const reply = [
    `Good question — here's **${a.name}** vs **${b.name}** at a glance:`,
    `• **Price:** ${fmtINR(a.price)}* vs ${fmtINR(b.price)}* (${diff >= 0 ? `the ${b.name} is ${fmtINR(Math.abs(diff))} more` : `the ${a.name} is ${fmtINR(Math.abs(diff))} more`})`,
    `• **${a.category === "ev" ? "Range" : "Engine"}:** ${specBits(a)}  |  ${specBits(b)}`,
    `• **EMI (36 mo):** ~${fmtINR(ea)}/mo vs ~${fmtINR(eb)}/mo*`,
    `• **Best for:** ${a.bestFor} → ${b.bestFor}`,
    "",
    `My quick take: pick the **${a.name}** if "${a.tagline}" sounds like you; pick the **${b.name}** if "${b.tagline}" matters more.`,
    "Want a real test ride of both before deciding?",
  ].join("\n");
  return {
    reply,
    quickReplies: ["Book a test ride", `EMI on ${a.name}`, `EMI on ${b.name}`, "Exchange my old bike"],
    actions: [
      { type: "whatsapp", label: `Ask about ${a.name}`, href: waModelLink(a) },
      { type: "whatsapp", label: `Ask about ${b.name}`, href: waModelLink(b) },
      { type: "book", label: "Book free test ride", model: a.id },
    ],
    intent: "compare",
    modelIds: [a.id, b.id],
  };
}

function priceReply(m) {
  const emi = emiFor(m.price).emi;
  return {
    reply: [
      `The **${m.name}** starts at **${fmtINR(m.price)}*** ex-showroom (indicative), with EMI from **${fmtINR(emi)}/month*** (20% down, 36 months, 9.5% p.a. — estimate).`,
      `On-road price changes with variant, colour, insurance and registration, and offers change every month. I can't see today's live offers from here — tap WhatsApp and Ashish's team will send you the exact variant-wise quote.`,
      priceNote(),
    ].join("\n\n"),
    quickReplies: ["Book a test ride", "Check EMI", "Exchange my old bike", "Compare with another model"],
    actions: [
      { type: "whatsapp", label: "Get exact on-road price", href: waModelLink(m) },
      { type: "book", label: "Book free test ride", model: m.id },
      { type: "model", label: "View full details", model: m.id },
    ],
    intent: "price",
    modelIds: [m.id],
  };
}

function budgetReply(budget, { categories = null, tags = null, label = "Hero" } = {}) {
  let picks = recommend({ budget, categories, tags, limit: 3 });
  if (!picks.length) return noBudgetFallback(budget, categories, label);
  const filtered = categories || tags;
  const heading = filtered
    ? `On a budget of **${fmtINR(budget)}*** (ex-showroom), here are my top ${label} picks for you:`
    : `On a budget of **${fmtINR(budget)}*** (ex-showroom), here are my top picks for you:`;
  const reply = [
    heading,
    picks.map(modelLine).join("\n"),
    "",
    "Prices are indicative ex-showroom — the on-road figure depends on variant, insurance and registration. Want the exact quote on any of these?",
  ].join("\n");
  return {
    reply,
    quickReplies: combinedQuick(["Book a test ride", "EMI & finance", "Exchange my old bike", "Showroom location"]),
    actions: [
      { type: "whatsapp", label: "Get best price on WhatsApp", href: waLink(`Hi Ashish, my budget is around ${fmtINR(budget)} (ex-showroom). Please suggest the best Hero ${label === "Hero" ? "two-wheeler" : label} and share the on-road price.`) },
      { type: "book", label: "Book free test ride", model: picks[0].id },
      ...(picks[1] ? [{ type: "model", label: `View ${picks[1].name}`, model: picks[1].id }] : []),
    ],
    intent: "budget",
    modelIds: picks.map((p) => p.id),
  };
}

function combinedQuick(list) {
  return list.slice(0, 4);
}

/* ───────────────────────────── main ───────────────────────────── */

export function respond(messages = []) {
  const userMsgs = (Array.isArray(messages) ? messages : []).filter(
    (m) => m && m.role === "user" && typeof m.content === "string"
  );
  const raw = userMsgs.length ? userMsgs[userMsgs.length - 1].content : "";
  const t = normalize(raw);

  if (!t) return greet();

  const budget = parseBudget(raw);
  const found = detectModels(raw);

  /* small talk */
  if (hasPhrase(t, ["thanks", "thank you", "dhanyawad", "shukriya", "thanku", "thnx", "ok thanks"])) {
    return {
      reply: "Anytime! 🙏 If you're ever confused between two models or want the final on-road price, just message us on WhatsApp — Ashish's team will sort it out quickly.",
      quickReplies: DEFAULT_QUICK,
      actions: [
        { type: "whatsapp", label: "Chat on WhatsApp", href: waLink() },
        { type: "book", label: "Book a free test ride" },
      ],
      intent: "thanks",
      modelIds: [],
    };
  }
  if (/^(bye|goodbye|see you|alvida|ok bye|good night)/.test(t)) {
    return {
      reply: "Happy riding! 🏍️ Keep this page handy — I'm here 24×7 whenever you want to compare models, check EMI or book a test ride.",
      quickReplies: ["Best bike under ₹80,000", "Showroom location"],
      actions: [],
      intent: "bye",
      modelIds: [],
    };
  }

  /* ── test ride / booking ── */
  if (
    /\b(book|booking)\b/.test(t) ||
    /test[\s-]?ride/.test(t) ||
    hasPhrase(t, ["testride", "test drive", "ride karna", "ride chahiye", "try the bike", "try a bike", "ride lena", "trial"])
  ) {
    const m = found[0] || null;
    return {
      reply: m
        ? `Great choice! You can book a free test ride of the **${m.name}** right here — it takes about 30 seconds. Tap **Book free test ride**, share your name and mobile number, and we'll confirm a slot. Prefer WhatsApp? Tap the second button.`
        : "I'd love to set up a free test ride for you! Tap **Book free test ride** below and I'll take your name, mobile number and preferred model — takes about 30 seconds. Or message us on WhatsApp and we'll find a slot that suits you.",
      quickReplies: ["Showroom location", "What documents do I need?", "Best bike under ₹80,000"],
      actions: [
        { type: "book", label: "Book free test ride", ...(m ? { model: m.id } : {}) },
        {
          type: "whatsapp",
          label: "Book on WhatsApp instead",
          href: waLink(
            m
              ? `Hi Ashish, I'd like to book a FREE test ride of the ${m.name}. Please suggest a convenient slot at your Hansdiha showroom.`
              : "Hi Ashish, I'd like to book a FREE test ride. Please suggest a convenient slot at your Hansdiha showroom."
          ),
        },
      ],
      intent: "test_ride",
      modelIds: m ? [m.id] : [],
    };
  }

  /* ── find the showroom ── */
  if (hasPhrase(t, ["location", "address", "where are you", "where is", "showroom", "timings", "timing", "open", "close", "closing", "hours", "directions", "how to reach", "reach you", "near me", "kaha", "kahan", "pata", "dukan", "shop", "visit"])) {
    const a = siteConfig.address;
    const addr = [a.street, a.village, a.block, a.district, a.state, a.pin].filter(Boolean).join(", ");
    const hours = siteConfig.hours.map((h) => `${h.days}: ${h.label}`).join(" • ");
    return {
      reply: `📍 **${siteConfig.dealership.name}**\n${addr}\n\n🕘 ${hours}\n📞 ${siteConfig.contact.phoneDisplay}\n\nTap below for Google Maps directions — or simply message us on WhatsApp when you're on the way.`,
      quickReplies: ["Book a test ride", "Best bike under ₹80,000", "Do you sell electric scooters?"],
      actions: [
        { type: "link", label: "Open directions", href: mapsDirectionsUrl() },
        { type: "call", label: "Call the showroom", href: telHref() },
        { type: "whatsapp", label: "WhatsApp us", href: waLink() },
      ],
      intent: "location",
      modelIds: [],
    };
  }

  /* ── talk to a human ── */
  if (hasPhrase(t, ["call me", "callback", "call back", "talk to", "speak to", "human", "ashish", "owner", "your number", "phone number", "contact number", "whatsapp number", "contact"])) {
    return {
      reply: `You can reach **Ashish Anand** and the team directly:\n📞 ${siteConfig.contact.phoneDisplay}\n💬 WhatsApp: ${siteConfig.contact.phoneDisplay}\n✉️ ${siteConfig.contact.email}\n\nIf you'd like a callback, tap **Request a callback** and share your number — or just message on WhatsApp.`,
      quickReplies: ["Showroom location", "Book a test ride", "EMI & finance"],
      actions: [
        { type: "whatsapp", label: "Message on WhatsApp", href: waLink("Hi Ashish, I'd like to talk to you about buying a Hero two-wheeler.") },
        { type: "call", label: "Call now", href: telHref() },
        { type: "lead", label: "Request a callback", intent: "callback" },
      ],
      intent: "contact",
      modelIds: [],
    };
  }

  /* ── specific model(s) ── */
  if (found.length >= 2) {
    // comparison — but if the user also asked for EMI, answer that first.
    if (hasPhrase(t, ["emi", "finance", "loan", "monthly", "instalment", "installment"])) {
      return emiReply(found);
    }
    return comparisonReply(found[0], found[1]);
  }

  if (found.length === 1) {
    const m = found[0];
    if (hasPhrase(t, ["emi", "finance", "loan", "monthly", "instalment", "installment", "down payment", "kist", "kisht"])) {
      return emiReply(m);
    }
    if (hasPhrase(t, ["exchange", "old bike", "purani", "purana", "trade", "sell my", "sell"])) {
      return exchangeReply(m);
    }
    if (hasPhrase(t, ["price", "cost", "on road", "on-road", "rate", "offer", "discount", "deal", "quote", "how much", "kitna", "kitne", "paisa", "keemat"])) {
      return priceReply(m);
    }
    return modelDetailReply(m);
  }

  /* ── documents / RTO / licence (checked before finance so "documents for finance" gets the checklist) ── */
  if (hasPhrase(t, ["document", "documents", "rto", "registration", "insurance", "licence", "license", "aadhaar", "pan card", "papers", "paperwork"])) {
    return {
      reply: [
        "Paperwork shouldn't slow you down — we help with it end to end. 👍",
        "• **For buying:** Aadhaar & PAN (for finance), a passport-size photo, and bank details like a passbook or cancelled cheque.",
        "• **For finance:** Requirements can vary by lender — we'll confirm your exact list before you visit.",
        "• **Registration & insurance:** We assist with RTO registration, insurance and the required formalities.",
        "• **Riding:** You need a valid driving licence and a helmet on public roads.",
      ].join("\n"),
      quickReplies: ["EMI & finance", "Book a test ride", "Showroom location", "Best bike under ₹80,000"],
      actions: [
        { type: "whatsapp", label: "Ask a paperwork question", href: waLink("Hi Ashish, I have a question about the documents required to buy a Hero two-wheeler / for finance.") },
        { type: "link", label: "See finance details", href: "/finance.html" },
      ],
      intent: "documents",
      modelIds: [],
    };
  }

  /* ── cheapest / low budget ── */
  if (hasPhrase(t, ["sasta", "sasti", "cheap", "cheapest", "low budget", "kam paise", "kam budget", "sabse sasta", "affordable", "budget bike", "budget scooter"])) {
    const picks = [...models]
      .filter((m) => !["sporty", "performance", "adventure"].includes((m.tags || [])[0]))
      .sort((a, b) => a.price - b.price)
      .slice(0, 3);
    return {
      reply: [
        "On a tight budget, these give you the most Hero for your money:",
        picks.map(modelLine).join("\n"),
        "",
        "The HF Deluxe is the most affordable way into a new Hero, while the Splendor Plus adds legendary resale value for a little more. Want the on-road price of any of these?",
      ].join("\n"),
      quickReplies: ["Book a test ride", "EMI & finance", "Best bike under ₹80,000", "Showroom location"],
      actions: [
        { type: "whatsapp", label: "Get best price on WhatsApp", href: waModelLink(picks[0]) },
        { type: "book", label: "Book free test ride", model: picks[0].id },
        { type: "model", label: `View ${picks[1].name}`, model: picks[1].id },
      ],
      intent: "budget",
      modelIds: picks.map((p) => p.id),
    };
  }

  /* ── finance / EMI without a model ── */
  if (hasPhrase(t, ["emi", "finance", "loan", "down payment", "instalment", "installment", "interest", "kist", "kisht", "monthly payment"])) {
    if (budget) {
      const e = emiFor(budget);
      return {
        reply: [
          `Here's a quick EMI estimate on **${fmtINR(budget)}***:`,
          `• Down payment (20%): **${fmtINR(e.downAmount)}**`,
          `• Loan amount: **${fmtINR(e.loan)}** at 9.5% p.a. for 36 months`,
          `• Estimated EMI: **${fmtINR(e.emi)}/month***`,
          "",
          "That's an estimate — the final rate and tenure come from the finance partner. Typical documents: Aadhaar, PAN, a passport photo and bank details.",
        ].join("\n"),
        quickReplies: ["Finance documents", "Best bike under ₹90,000", "Book a test ride", "Scooters under ₹85,000"],
        actions: [
          { type: "link", label: "Open EMI calculator", href: "/finance.html#emi" },
          { type: "whatsapp", label: "Check finance on WhatsApp", href: waLink(`Hi Ashish, I want to check EMI/finance options for a budget of about ${fmtINR(budget)}. Please share the down payment and monthly EMI.`) },
        ],
        intent: "finance",
        modelIds: [],
      };
    }
    const e = emiFor(80000);
    return {
      reply: [
        "Happy to help with EMI! Most two-wheeler loans work like this:",
        `• Example: an ${fmtINR(80000)}* bike with 20% down payment (${fmtINR(e.downAmount)}), 9.5% p.a. for 36 months → roughly **${fmtINR(e.emi)}/month***.`,
        "• Typical documents: Aadhaar, PAN, passport-size photo and bank details.",
        "• We help you compare finance options and complete the paperwork at the showroom.",
        "",
        "Tell me a model or a budget and I'll estimate the EMI — or tap below to open the calculator.",
      ].join("\n"),
      quickReplies: ["EMI on Splendor Plus", "EMI on Xtreme 125R", "Finance documents", "Best bike under ₹90,000"],
      actions: [
        { type: "link", label: "Open EMI calculator", href: "/finance.html#emi" },
        { type: "whatsapp", label: "Check finance on WhatsApp", href: waLink("Hi Ashish, I'd like to check EMI/finance options for a Hero two-wheeler in Hansdiha. Please share the details.") },
      ],
      intent: "finance",
      modelIds: [],
    };
  }

  /* ── exchange without a model ── */
  if (hasPhrase(t, ["exchange", "old bike", "old scooter", "purani", "purana", "trade", "sell my", "sell"])) {
    return exchangeReply(null);
  }

  /* ── electric / VIDA ── */
  if (hasPhrase(t, ["electric", "ev", "vida", "battery", "charging", "charge", "range", "electric scooter", "electric bike"])) {
    let picks = recommend({ budget, categories: ["ev"], tags: ["commute", "family"], limit: 3 });
    if (!picks.length) return noBudgetFallback(budget, ["ev"], "electric scooter");
    return {
      reply: [
        "⚡ Yes! We offer **VIDA** — Hero MotoCorp's electric scooter brand — right here in Hansdiha:",
        picks.map(modelLine).join("\n"),
        "",
        "VIDA runs on a normal home socket, needs almost no petrol money, and the VX2 Go's portable battery can be charged indoors. Typical running cost is a fraction of a petrol scooter's.",
        "Want to see how much you'd save? Try the EV savings calculator, or book a free test ride.",
      ].join("\n"),
      quickReplies: ["EV savings calculator", "Book a test ride", "VIDA charging at home", "Showroom location"],
      actions: [
        { type: "whatsapp", label: "Ask about VIDA EVs", href: waEvLink() },
        { type: "link", label: "Explore VIDA range", href: "/electric.html" },
        { type: "book", label: "Book EV test ride", model: picks[0].id },
      ],
      intent: "ev",
      modelIds: picks.map((p) => p.id),
    };
  }

  /* ── scooters / family ── */
  if (hasPhrase(t, ["scooter", "scooty", "family", "wife", "ladies", "lady", "aunty", "comfort", "comfortable", "school", "college", "market", "light", "easy to ride", "women", "girl"])) {
    const isCollege = hasPhrase(t, ["college", "student", "youth", "young"]);
    let picks;
    let label;
    if (isCollege && !hasPhrase(t, ["scooter", "scooty", "family", "wife", "ladies", "lady"])) {
      picks = recommend({ budget, categories: ["bike", "scooter"], tags: ["sporty", "style"], limit: 3 });
      label = "stylish";
    } else {
      picks = recommend({ budget, categories: ["scooter"], tags: ["family", "commute"], limit: 3 });
      label = "scooter";
    }
    if (!picks.length) return noBudgetFallback(budget, isCollege ? ["bike", "scooter"] : ["scooter"], label);
    const heading =
      label === "stylish"
        ? "For college & young riders who want style, I'd look at these:"
        : "For comfortable, easy family riding, these Hero scooters are my top picks:";
    return {
      reply: [
        budget ? `With a budget of **${fmtINR(budget)}*** — ${heading.charAt(0).toLowerCase()}${heading.slice(1)}` : heading,
        picks.map(modelLine).join("\n"),
        "",
        picks[0].category === "scooter"
          ? "Scooters are easier in traffic, have storage space and are comfy for two. Want the exact on-road price or a test ride?"
          : "These give you sporty looks with sensible running costs. Want the exact on-road price or a test ride?",
      ].join("\n"),
      quickReplies: ["Book a test ride", "EMI & finance", "Exchange my old bike", "Showroom location"],
      actions: [
        { type: "whatsapp", label: "Get best price on WhatsApp", href: waModelLink(picks[0]) },
        { type: "book", label: "Book free test ride", model: picks[0].id },
        { type: "link", label: `See all ${label === "stylish" ? "models" : "scooters"}`, href: label === "stylish" ? "/models.html" : "/models.html?category=scooter" },
      ],
      intent: "family",
      modelIds: picks.map((p) => p.id),
    };
  }

  /* ── adventure ── */
  if (hasPhrase(t, ["adventure", "off road", "off-road", "offroad", "mountain", "hill", "hills", "trip", "touring", "tour", "highway", "rough road", "rough roads", "village road", "village roads", "pahad", "safar", "travel"])) {
    const picks = recommend({ budget, tags: ["adventure"], limit: 3 });
    if (!picks.length) return noBudgetFallback(budget, null, "adventure bike");
    return {
      reply: [
        budget
          ? `For adventure riding under **${fmtINR(budget)}***, here's what I'd recommend:`
          : "For rough roads, hills and weekend road trips, these are the Hero bikes I'd put you on:",
        picks.map(modelLine).join("\n"),
        "",
        "The Xpulse twins are built for exactly this — long-travel suspension, upright stance and tough builds. Want to take one out for a test ride?",
      ].join("\n"),
      quickReplies: ["Book a test ride", "EMI on Xpulse 210", "Compare Xpulse 200 vs Xpulse 210", "Showroom location"],
      actions: [
        { type: "whatsapp", label: "Ask about Xpulse", href: waModelLink(picks[0]) },
        { type: "book", label: "Book free test ride", model: picks[0].id },
        { type: "link", label: "See adventure bikes", href: "/models.html?use=adventure" },
      ],
      intent: "adventure",
      modelIds: picks.map((p) => p.id),
    };
  }

  /* ── mileage ── */
  if (hasPhrase(t, ["mileage", "average", "kitna deti", "kitna deti hai", "fuel efficiency", "fuel economy", "petrol kharch", "best mileage", "more mileage", "sabse zyada mileage"])) {
    const picks = recommend({ budget, tags: ["mileage"], limit: 4 }).sort((a, b) => (b.mileage || 0) - (a.mileage || 0) || a.rank - b.rank);
    const list = picks.length ? picks : recommend({ budget, limit: 3 });
    return {
      reply: [
        budget
          ? `For maximum mileage under **${fmtINR(budget)}***, these are the champs:`
          : "If mileage is the priority, these Hero models are the ones to beat:",
        list.map((m) => `• **${m.name}** — ${m.rangeText} • from ${fmtINR(m.price)}*`).join("\n"),
        "",
        "*Mileage figures are user/expert-reported real-world averages — your riding style, maintenance and load will change them.*",
        "The Splendor family is famous for a reason: frugal, reliable and easy to service anywhere.",
      ].join("\n"),
      quickReplies: ["Best bike under ₹80,000", "Book a test ride", "EMI & finance", "Compare Splendor vs HF Deluxe"],
      actions: [
        { type: "whatsapp", label: "Ask about mileage", href: waModelLink(list[0]) },
        { type: "book", label: "Book free test ride", model: list[0].id },
      ],
      intent: "mileage",
      modelIds: list.map((m) => m.id),
    };
  }

  /* ── sporty / performance / style ── */
  if (hasPhrase(t, ["sport", "sporty", "sports", "style", "stylish", "looks", "look", "student", "youth", "young", "race", "racing", "fast", "speed", "power", "powerful", "performance", "attitude", "cool"])) {
    const picks = recommend({ budget, tags: ["sporty", "performance", "style"], limit: 3 });
    if (!picks.length) return noBudgetFallback(budget, null, "sporty bike");
    return {
      reply: [
        budget
          ? `For style and performance under **${fmtINR(budget)}***, I'd shortlist:`
          : "For riders who want head-turning style and a bit of performance, here are my picks:",
        picks.map(modelLine).join("\n"),
        "",
        "From the peppy Xtreme 125R to the flagship Karizma XMR, there's a Hero for every level of experience. Want to feel one before deciding?",
      ].join("\n"),
      quickReplies: ["Book a test ride", "Compare Xtreme 125R vs Xtreme 160R", "EMI & finance", "Showroom location"],
      actions: [
        { type: "whatsapp", label: "Ask about these models", href: waModelLink(picks[0]) },
        { type: "book", label: "Book free test ride", model: picks[0].id },
        { type: "link", label: "See sporty models", href: "/models.html?use=sporty" },
      ],
      intent: "sporty",
      modelIds: picks.map((p) => p.id),
    };
  }

  /* ── budget-only ── */
  if (budget) {
    return budgetReply(budget, {});
  }

  /* ── service & genuine parts ── */
  if (hasPhrase(t, ["service", "servicing", "spare", "spares", "parts", "repair", "mechanic", "warranty", "periodic", "maintenance"])) {
    return {
      reply: "Yes — we support you after the sale too. We offer genuine Hero parts, periodic servicing guidance and warranty support through the dealership. For a service appointment or a parts query, message us on WhatsApp with your bike model and registration number and the team will guide you.",
      quickReplies: ["Book a test ride", "Showroom location", "Best bike under ₹80,000"],
      actions: [
        { type: "whatsapp", label: "Ask about service/parts", href: waLink("Hi Ashish, I need help with service / genuine parts for my Hero. My bike model and registration number:") },
      ],
      intent: "service",
      modelIds: [],
    };
  }

  /* ── Hero Honda question ── */
  if (hasPhrase(t, ["hero honda", "honda"])) {
    return {
      reply: "Hero Honda was renamed **Hero MotoCorp** in 2011 — same trusted Indian company, same iconic names like Splendor, Passion, Glamour and Xtreme, now with newer models and VIDA electric scooters. Looking for a Hero-Honda-era bike? Tell me your budget or favourite model and I'll point you to its modern equivalent.",
      quickReplies: ["Splendor Plus price", "Best bike under ₹80,000", "Do you sell electric scooters?", "Showroom location"],
      actions: [
        { type: "link", label: "Browse all models", href: "/models.html" },
        { type: "whatsapp", label: "Ask on WhatsApp", href: waLink() },
      ],
      intent: "hero_honda",
      modelIds: [],
    };
  }

  /* ── offers / general price question ── */
  if (hasPhrase(t, ["offer", "offers", "discount", "scheme", "deal", "deals", "cashback", "sale", "best price", "price", "cost", "rate", "kitna", "kitne", "how much", "on road", "on-road", "quote"])) {
    return {
      reply: [
        "Our Hero line-up in Hansdiha starts from **₹58,671*** ex-showroom (Hero HF Deluxe) and goes up to **₹1,86,771*** (Karizma XMR); VIDA electric scooters start from **₹1,19,990***.",
        "Offers change every month and vary by model, variant and finance scheme — I don't want to quote you something outdated. Tell me which model (or your budget) and tap WhatsApp to get today's exact price and offers from Ashish's team.",
        priceNote(),
      ].join("\n\n"),
      quickReplies: ["Best bike under ₹80,000", "Scooters under ₹85,000", "Electric scooter under ₹1.2 lakh", "Book a test ride"],
      actions: [
        { type: "whatsapp", label: "Get today's price & offers", href: waLink("Hi Ashish, I'd like to know today's best price and offers on Hero two-wheelers at your Hansdiha showroom. My budget/model is:") },
        { type: "link", label: "Browse all models", href: "/models.html" },
        { type: "lead", label: "Request a callback", intent: "best-price" },
      ],
      intent: "price_general",
      modelIds: [],
    };
  }

  /* ── generic recommendation request ── */
  if (hasPhrase(t, ["recommend", "suggest", "which bike", "which scooter", "best bike", "best scooter", "kaun si", "kaun sa", "help me choose", "confused", "what should i buy", "suitable", "good bike"])) {
    return {
      reply: "I'd love to help you choose! Tell me two things and I'll shortlist the best options:\n1️⃣ **How will you mostly ride?** (daily commute, family, sporty, adventure or electric)\n2️⃣ **What's your budget?** (ex-showroom, e.g. ₹80,000 or ₹1.2 lakh)\n\nOr pick a quick reply below to get started.",
      quickReplies: ["Best bike under ₹80,000", "Best for family", "Sporty bikes", "Electric scooter under ₹1.2 lakh"],
      actions: [{ type: "link", label: "Try the model finder", href: "/index.html#find" }],
      intent: "recommend",
      modelIds: [],
    };
  }

  /* ── greetings ── */
  if (/^(hi+|hello+|hey+|namaste|namaskar|pranam|hola|yo|good (morning|afternoon|evening))\b/.test(t) || hasPhrase(t, ["kya haal", "kaise ho", "hello ji", "namaste ji"])) {
    return greet();
  }

  /* ── fallback ── */
  return {
    reply: "I'm Ashish's AI assistant — I can help with choosing a Hero, prices, EMI, exchange, VIDA electric scooters, test rides and showroom details. Which of these would you like?",
    quickReplies: DEFAULT_QUICK,
    actions: [
      { type: "whatsapp", label: "Talk to Ashish's team on WhatsApp", href: waLink() },
    ],
    intent: "fallback",
    modelIds: [],
  };
}

function greet() {
  return {
    reply: `Namaste! 🙏 I'm **Ashish's AI assistant** at ${siteConfig.dealership.name}, Hansdiha.\n\nI can help you pick the right Hero motorcycle, scooter or VIDA electric scooter, estimate EMI, and book a free test ride — in English or Hindi.\n\nWhat are you looking for today?`,
    quickReplies: DEFAULT_QUICK,
    actions: [
      { type: "book", label: "Book a free test ride" },
      { type: "whatsapp", label: "Chat with Ashish's team", href: waLink() },
    ],
    intent: "greeting",
    modelIds: [],
  };
}

function emiReply(modelOrList) {
  const list = Array.isArray(modelOrList) ? modelOrList : [modelOrList];
  const lines = list.map((m) => {
    const e = emiFor(m.price);
    return `**${m.name}** — on-road terms may vary; based on the indicative ex-showroom price of ${fmtINR(m.price)}*:\n• Down payment (20%): ${fmtINR(e.downAmount)} • Loan: ${fmtINR(e.loan)} • 36 months @ 9.5% p.a.\n• Estimated EMI: **${fmtINR(e.emi)}/month***`;
  });
  return {
    reply: [
      ...lines,
      "",
      "This is an estimate — the final EMI depends on the finance partner's rate, processing fee and tenure. Typical documents: Aadhaar, PAN, a photo and bank details.",
    ].join("\n\n"),
    quickReplies: ["Finance documents", "Book a test ride", "Exchange my old bike", "Calculate on-road price"],
    actions: [
      { type: "whatsapp", label: "Check exact EMI on WhatsApp", href: waLink(`Hi Ashish, I'd like to check EMI/finance options for the ${list[0].name}. Please share the down payment and monthly EMI.`) },
      { type: "link", label: "Open EMI calculator", href: `/finance.html?model=${list[0].id}#emi` },
      { type: "book", label: "Book free test ride", model: list[0].id },
    ],
    intent: "finance",
    modelIds: list.map((m) => m.id),
  };
}

function exchangeReply(m) {
  const name = m ? `the **${m.name}**` : "your new Hero";
  return {
    reply: [
      `Yes — you can exchange your old two-wheeler against ${name} and pay only the difference. 🔁`,
      "• Share a few photos of your old bike and its RC on WhatsApp for a quick initial idea.",
      "• Bring the bike and original documents to the showroom for a fair physical valuation.",
      "• The exchange value is adjusted against your new bike's price.",
    ].join("\n"),
    quickReplies: ["Book a test ride", "EMI & finance", "Showroom location", "Best bike under ₹80,000"],
    actions: [
      { type: "whatsapp", label: "Get exchange estimate", href: waLink(`Hi Ashish, I want to exchange my old bike and buy ${m ? "the " + m.name : "a new Hero"}. Please guide me on the evaluation and price difference.`) },
      { type: "book", label: "Book free test ride", ...(m ? { model: m.id } : {}) },
    ],
    intent: "exchange",
    modelIds: m ? [m.id] : [],
  };
}

export default respond;

/** Quick sanity: list model ids that the assistant knows. */
export function knownModelIds() {
  return models.map((m) => m.id);
}

/** Re-export for tests / server convenience. */
export { getModel };
