/**
 * ─────────────────────────────────────────────────────────────
 *  ANAND HERO MOTOCORP — SITE CONFIGURATION
 * ─────────────────────────────────────────────────────────────
 *  Edit this ONE file to update phone, WhatsApp, address, hours
 *  and owner details across the whole website, the AI assistant,
 *  the server and the generated pages.
 *
 *  ⚠️  PLACEHOLDERS TO REPLACE BEFORE GOING LIVE
 *      1. contact.phoneDisplay / phoneE164 / whatsapp  (demo: +91 00000 00000)
 *      2. contact.email
 *      3. address.street / pin                          (demo: Hansdiha, Saraiyahat)
 *      4. hours                                         (demo timings)
 *      5. url                                           (your real domain)
 *      6. owner.photo                                   (put a real photo at
 *         public/assets/ashish.jpg, then set photo to "/assets/ashish.jpg")
 *
 *  After editing, run:  npm run build   (regenerates the HTML pages)
 *  then restart the server:  npm start
 * ─────────────────────────────────────────────────────────────
 */
const siteConfig = {
  // Public production URL — used for canonical links, sitemap and structured data.
  // Currently the free Cloudflare Workers URL; switch to the custom domain once attached.
  url: "https://hero-motocorp.infotech00998877.workers.dev",

  dealership: {
    name: "Anand Hero MotoCorp",
    shortName: "Anand Hero",
    legalName: "Anand Hero MotoCorp",
    tagline: "Hero motorcycles, scooters & VIDA EVs in Hansdiha",
    description:
      "Authorised Hero MotoCorp dealership in Hansdiha (Saraiyahat, Dumka, Jharkhand) — Hero bikes, scooters, VIDA electric scooters, easy finance, exchange and genuine service, personally guided by Ashish Anand.",
    brand: "Hero MotoCorp",
    established: "", // e.g. "2012" — leave blank to hide
  },

  owner: {
    name: "Ashish Anand",
    role: "Proprietor & your bike advisor",
    // Optional: place a real photo at public/assets/ashish.jpg and set photo: "/assets/ashish.jpg".
    // When empty, the site uses the illustrated avatar at /assets/ashish-avatar.svg.
    photo: "",
    avatar: "/assets/ashish-avatar.svg",
    bio: "Ashish Anand has one simple rule for the showroom: every rider should leave on the right two-wheeler, at the right price, with no confusion. From first-time buyers to families upgrading to a scooter or going electric with VIDA, he and his team help you choose, finance and ride out with confidence.",
  },

  contact: {
    // TODO: replace these demo placeholders with the real dealership number.
    phoneDisplay: "+91 00000 00000",
    phoneE164: "+910000000000",
    // WhatsApp number in international format WITHOUT '+' or spaces.
    whatsapp: "910000000000",
    // TODO: replace with the real dealership email.
    email: "hello@anandhero.in",
  },

  address: {
    // TODO: add the exact showroom street / landmark and PIN code when confirmed.
    street: "", // e.g. "Main Road, near Hansdiha Chowk"
    village: "Hansdiha",
    block: "Saraiyahat",
    district: "Dumka",
    state: "Jharkhand",
    pin: "", // e.g. "8141xx" — left blank on purpose until confirmed
    country: "IN",
    landmark: "Hansdiha, Saraiyahat, Dumka", // short location shown in the top bar
    // Used for the Google Maps embed + directions link (no API key needed).
    mapsQuery: "Hansdiha, Saraiyahat, Dumka, Jharkhand",
    // Coordinates of Hansdiha village (OpenStreetMap). Update to the exact showroom pin.
    lat: 24.6029,
    lng: 87.0807,
  },

  // TODO: confirm the real showroom timings (24h format below).
  hours: [
    { days: "Monday – Saturday", open: "09:30", close: "19:00", label: "9:30 AM – 7:00 PM" },
    { days: "Sunday", open: "10:00", close: "16:00", label: "10:00 AM – 4:00 PM" },
  ],

  // Areas used in local SEO copy, structured data and the AI assistant.
  serviceAreas: [
    "Hansdiha",
    "Saraiyahat",
    "Dumka",
    "Jarmundi",
    "Raneshwar",
    "Jamtara",
    "Deoghar",
    "Godda",
    "Katoria",
    "Banka",
  ],

  // Digits used for the "EMI from" estimates across the site (indicative only).
  financeDefaults: {
    downPaymentPct: 20,
    interestRate: 9.5,
    tenureMonths: 36,
  },

  // Flip these to false once the real details are in place.
  demo: {
    placeholderPhone: true,
    sampleReviews: true,
  },
};

export default siteConfig;
