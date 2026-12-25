/**
 * catalog.js — models.html: category tabs, tag chips, search, sort.
 * URL params supported: ?category=bike|scooter|ev&tag=sporty&q=text&sort=price-asc
 */
import { $, $$, modelCard, openModel } from "./ui.js";
import { MODELS, getModel, waLink } from "./core.js";

const SORTS = {
  recommended: (a, b) => a.rank - b.rank,
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
  mileage: (a, b) => (b.mileage || Math.round((b.rangeKm || 0) / 2.2) || 0) - (a.mileage || Math.round((a.rangeKm || 0) / 2.2) || 0),
  name: (a, b) => a.name.localeCompare(b.name),
};

const CATS = ["all", "bike", "scooter", "ev"];
const TAGS = ["mileage", "first-bike", "commute", "family", "budget", "style", "sporty", "performance", "tech", "adventure", "electric"];

function init() {
  const grid = $("#catalogGrid");
  if (!grid) return;
  const tabs = $$("[data-cat]");
  const chips = $$("[data-tag]");
  const search = $("#catalogSearch");
  const sort = $("#catalogSort");
  const count = $("#catalogCount");
  const reset = $("#catalogReset");
  const activeLine = $("#catalogActive");

  const params = new URLSearchParams(location.search);
  const state = {
    cat: CATS.includes(params.get("category")) ? params.get("category") : "all",
    tag: TAGS.includes(params.get("tag")) ? params.get("tag") : TAGS.includes(params.get("use")) ? params.get("use") : "all",
    q: (params.get("q") || "").slice(0, 60),
    sort: SORTS[params.get("sort")] ? params.get("sort") : "recommended",
  };

  if (search) search.value = state.q;
  if (sort) sort.value = state.sort;

  function matches(m) {
    if (state.cat !== "all" && m.category !== state.cat) return false;
    if (state.tag !== "all" && !m.tags.includes(state.tag)) return false;
    if (state.q) {
      const hay = `${m.name} ${m.tagline} ${m.bodyLabel} ${m.fuel} ${m.aliases.join(" ")} ${m.tags.join(" ")}`.toLowerCase();
      const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  }

  function syncUrl() {
    const p = new URLSearchParams();
    if (state.cat !== "all") p.set("category", state.cat);
    if (state.tag !== "all") p.set("tag", state.tag);
    if (state.q) p.set("q", state.q);
    if (state.sort !== "recommended") p.set("sort", state.sort);
    const qs = p.toString();
    history.replaceState(null, "", location.pathname + (qs ? `?${qs}` : ""));
  }

  function render() {
    const list = MODELS.filter(matches).sort(SORTS[state.sort] || SORTS.recommended);

    tabs.forEach((t) => {
      const on = t.dataset.cat === state.cat;
      t.classList.toggle("active", on);
      t.setAttribute("aria-pressed", String(on));
    });
    chips.forEach((c) => {
      const on = c.dataset.tag === state.tag;
      c.classList.toggle("active", on);
      c.setAttribute("aria-pressed", String(on));
    });

    if (count) {
      count.innerHTML = `Showing <strong>${list.length}</strong> of ${MODELS.length} models${state.cat !== "all" ? ` in <strong>${state.cat === "ev" ? "VIDA EV" : state.cat + "s"}</strong>` : ""}`;
    }

    if (activeLine) {
      const parts = [];
      if (state.cat !== "all") parts.push(state.cat === "ev" ? "VIDA electric" : state.cat === "bike" ? "Motorcycles" : "Scooters");
      if (state.tag !== "all") parts.push(`#${state.tag}`);
      if (state.q) parts.push(`“${state.q}”`);
      activeLine.textContent = parts.length ? `Filtered by: ${parts.join(" · ")}` : "";
      activeLine.hidden = !parts.length;
    }

    if (!list.length) {
      grid.innerHTML = `<div class="no-results">
        <h3>No exact match — but Ashish can still find it for you</h3>
        <p>Try a different category or clear the filters. Or just ask on WhatsApp: if Hero makes it, we can arrange it.</p>
        <div class="btn-row" style="justify-content:center">
          <button class="btn btn-dark" type="button" id="catalogClear">Clear all filters</button>
          <a class="btn btn-wa" href="${waLink("Hi Ashish, I couldn't find the exact model on your website. Can you help me find the right Hero two-wheeler?")}" target="_blank" rel="noopener">Ask on WhatsApp</a>
        </div>
      </div>`;
      const clear = $("#catalogClear");
      clear?.addEventListener("click", resetAll);
      return;
    }

    grid.innerHTML = list.map((m) => modelCard(m, { reveal: false })).join("");
    if (reset) reset.hidden = state.cat === "all" && state.tag === "all" && !state.q && state.sort === "recommended";
    syncUrl();
  }

  function resetAll() {
    state.cat = "all";
    state.tag = "all";
    state.q = "";
    state.sort = "recommended";
    if (search) search.value = "";
    if (sort) sort.value = "recommended";
    render();
  }

  tabs.forEach((t) =>
    t.addEventListener("click", () => {
      state.cat = t.dataset.cat;
      render();
    })
  );
  chips.forEach((c) =>
    c.addEventListener("click", () => {
      state.tag = state.tag === c.dataset.tag ? "all" : c.dataset.tag;
      render();
    })
  );
  let timer = null;
  search?.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.q = search.value.trim().slice(0, 60);
      render();
    }, 140);
  });
  sort?.addEventListener("change", () => {
    state.sort = sort.value;
    render();
  });
  reset?.addEventListener("click", resetAll);

  render();

  // deep link: /models.html#model-xtreme-125r opens the detail modal
  const openFromHash = () => {
    const m = /^#model-(.+)$/.exec(location.hash);
    if (m && getModel(m[1])) openModel(m[1]);
  };
  window.addEventListener("hashchange", openFromHash);
  openFromHash();

  // cross-tab sync: if the link to models.html?category=ev is used from home
  window.addEventListener("pageshow", () => {
    const p = new URLSearchParams(location.search);
    const nextCat = CATS.includes(p.get("category")) ? p.get("category") : "all";
    if (nextCat !== state.cat) {
      state.cat = nextCat;
      render();
    }
  });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
else init();

export { init };
