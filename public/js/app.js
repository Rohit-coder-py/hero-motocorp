/**
 * app.js — site-wide behaviour (header, mobile menu, reveal animations,
 * counters, UI handlers, chat widget). Loaded on every public page.
 */
import { $, $$, initUI, activateReveals } from "./ui.js";
import { initChat } from "./chat.js";

/* ───────────── header & mobile navigation ───────────── */
function initHeader() {
  const header = $("#siteHeader");
  const toggle = $("#navToggle");
  const links = $("#navLinks");
  if (!header) return;

  const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 6);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  const closeMenu = () => {
    header.classList.remove("menu-open");
    if (toggle) {
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open menu");
    }
  };
  const openMenu = () => {
    header.classList.add("menu-open");
    if (toggle) {
      toggle.setAttribute("aria-expanded", "true");
      toggle.setAttribute("aria-label", "Close menu");
    }
  };

  toggle?.addEventListener("click", () => {
    if (header.classList.contains("menu-open")) closeMenu();
    else openMenu();
  });

  links?.addEventListener("click", (e) => {
    if (e.target.closest("a")) closeMenu();
  });

  document.addEventListener("click", (e) => {
    if (header.classList.contains("menu-open") && !e.target.closest(".site-header")) closeMenu();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMenu();
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 1140) closeMenu();
  });
}

/* ───────────── animated counters (20+ models etc.) ───────────── */
function initCounters() {
  const nodes = $$("[data-count]");
  if (!nodes.length) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const run = (el) => {
    const target = Number(el.dataset.count) || 0;
    const suffix = el.dataset.suffix || "";
    if (reduce || !("requestAnimationFrame" in window)) {
      el.textContent = target + suffix;
      return;
    }
    const start = performance.now();
    const dur = 1100;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if (!("IntersectionObserver" in window)) {
    nodes.forEach(run);
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          run(entry.target);
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.4 }
  );
  nodes.forEach((n) => io.observe(n));
}

/* ───────────── boot ───────────── */
function boot() {
  initHeader();
  initUI();
  initCounters();
  activateReveals();
  try {
    initChat();
  } catch (err) {
    console.warn("Chat widget failed to start:", err);
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
