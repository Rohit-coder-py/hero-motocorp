/**
 * chat.js — "Ashish AI" assistant widget.
 *
 * • Talks to POST /api/chat (LLM if configured server-side, otherwise the
 *   built-in brain). If the API is unreachable, it answers in the browser
 *   with the same built-in brain, so the assistant works even on static hosts.
 * • Renders action buttons (WhatsApp, call, directions, model details) and
 *   quick replies returned by the brain.
 * • Includes a guided test-ride booking flow that captures name → phone →
 *   model and posts the lead to /api/leads.
 * • Voice input (Web Speech API) and read-aloud answers when supported.
 */
import { respond, detectModels } from "./brain.js";
import {
  CONFIG,
  fmtINR,
  getModel,
  waLink,
  waModelLink,
  normalizeIndianPhone,
  prettyPhone,
} from "./core.js";
import { $, icon, miniMarkdown, openLead, openModel, anyModalOpen, toast } from "./ui.js";

const AVATAR = CONFIG.owner.photo || CONFIG.owner.avatar;

const state = {
  inited: false,
  open: false,
  busy: false,
  voiceOut: false,
  voiceIn: false,
  history: [],
  lead: null,
  recognition: null,
};

let els = {};

/* ───────────────────────────── markup ───────────────────────────── */

function buildMarkup() {
  const wrap = document.createElement("div");
  wrap.innerHTML = `
    <button class="chat-teaser" id="chatTeaser" type="button" aria-label="Open chat with Ashish's AI assistant">
      Hi! I'm Ashish's AI assistant 👋
      <small>Ask me for the best bike under your budget.</small>
    </button>
    <button class="chat-fab" id="chatFab" type="button" aria-label="Chat with Ashish's AI assistant" aria-expanded="false" aria-controls="chatPanel">
      <img src="${AVATAR}" alt="" width="64" height="64">
      <span class="fab-badge">${icon("sparkles")}</span>
      <span class="fab-dot" aria-hidden="true"></span>
    </button>
    <section class="chat-panel" id="chatPanel" role="dialog" aria-modal="false" aria-label="Chat with Ashish's AI assistant" aria-hidden="true">
      <header class="chat-head">
        <img src="${AVATAR}" alt="Ashish's AI assistant">
        <div class="chat-head-txt">
          <strong>Ashish's AI Assistant</strong>
          <span><i class="status-dot"></i> Online • replies instantly</span>
        </div>
        <div class="chat-head-actions">
          <button class="chat-icon-btn" id="chatSound" type="button" aria-label="Read answers aloud" aria-pressed="false" title="Read answers aloud">${icon("volume")}</button>
          <button class="chat-icon-btn" id="chatClose" type="button" aria-label="Close chat" title="Close">${icon("x")}</button>
        </div>
      </header>
      <div class="chat-body" id="chatBody" aria-live="polite"></div>
      <footer class="chat-foot">
        <form class="chat-form" id="chatForm" autocomplete="off" novalidate>
          <input id="chatInput" type="text" maxlength="500" placeholder="Ask about models, price, EMI…" aria-label="Type your message">
          <button type="button" class="chat-mic" id="chatMic" aria-label="Speak your question" title="Speak your question" hidden>${icon("mic")}</button>
          <button type="submit" class="chat-send" id="chatSend" aria-label="Send message">${icon("send")}</button>
        </form>
        <p class="chat-disclaimer">AI assistant • May make mistakes. Confirm prices &amp; offers with Ashish's team on WhatsApp.</p>
      </footer>
    </section>`;
  document.body.appendChild(wrap);
  els = {
    fab: $("#chatFab"),
    teaser: $("#chatTeaser"),
    panel: $("#chatPanel"),
    body: $("#chatBody"),
    form: $("#chatForm"),
    input: $("#chatInput"),
    mic: $("#chatMic"),
    sound: $("#chatSound"),
    close: $("#chatClose"),
  };
}

/* ───────────────────────────── rendering ───────────────────────────── */

function scrollToEnd() {
  els.body.scrollTop = els.body.scrollHeight;
}

function clearQuickReplies() {
  els.body.querySelectorAll(".chat-quick").forEach((n) => n.remove());
}

function addUserMessage(text) {
  clearQuickReplies();
  const row = document.createElement("div");
  row.className = "chat-msg user";
  row.innerHTML = `<div class="chat-bubble">${miniMarkdown(text)}</div>`;
  els.body.appendChild(row);
  scrollToEnd();
}

function actionHref(a) {
  return a.href || "#";
}

function renderActions(actions) {
  if (!actions || !actions.length) return "";
  return `<div class="chat-actions">${actions
    .map((a) => {
      const label = `${icon(a.type === "whatsapp" ? "whatsapp" : a.type === "call" ? "phone" : a.type === "book" ? "calendar" : a.type === "lead" ? "phone" : a.type === "model" ? "arrow-up-right" : a.type === "link" && /electric/.test(a.href || "") ? "zap" : "arrow-right")}<span>${a.label}</span>`;
      if (a.type === "whatsapp" || a.type === "call" || a.type === "link") {
        const external = a.type !== "link" || /^https?:/i.test(a.href || "");
        return `<a class="chat-action${a.type === "whatsapp" ? " wa" : ""}" href="${actionHref(a)}"${external ? ' target="_blank" rel="noopener"' : ""}>${label}</a>`;
      }
      if (a.type === "book") {
        return `<button class="chat-action primary" type="button" data-chat-book data-model="${a.model || ""}">${label}</button>`;
      }
      if (a.type === "lead") {
        return `<button class="chat-action" type="button" data-chat-lead="${a.intent || "callback"}">${label}</button>`;
      }
      if (a.type === "model") {
        return `<button class="chat-action" type="button" data-chat-model="${a.model}">${label}</button>`;
      }
      return "";
    })
    .join("")}</div>`;
}

function addBotMessage({ reply, actions = [], quickReplies = [], speak = true }) {
  const row = document.createElement("div");
  row.className = "chat-msg bot";
  row.innerHTML = `<div class="chat-msg-avatar"><img src="${AVATAR}" alt=""></div><div class="chat-bubble">${miniMarkdown(reply)}${renderActions(actions)}</div>`;
  els.body.appendChild(row);
  if (quickReplies && quickReplies.length) {
    const q = document.createElement("div");
    q.className = "chat-quick";
    quickReplies.forEach((text) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = text;
      b.addEventListener("click", () => sendMessage(text));
      q.appendChild(b);
    });
    q.dataset.after = String(els.body.children.length);
    els.body.appendChild(q);
  }
  scrollToEnd();
  if (speak && state.voiceOut) speakText(reply);
}

function showTyping() {
  const row = document.createElement("div");
  row.className = "chat-msg bot";
  row.id = "chatTyping";
  row.innerHTML = `<div class="chat-msg-avatar"><img src="${AVATAR}" alt=""></div><div class="chat-bubble"><span class="chat-typing" aria-label="Assistant is typing"><i></i><i></i><i></i></span></div>`;
  els.body.appendChild(row);
  scrollToEnd();
  return row;
}

/* ───────────────────────────── voice ───────────────────────────── */

function speakText(text) {
  if (!("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const clean = String(text)
      .replace(/\*\*/g, "")
      .replace(/[_#>`]/g, "")
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
      .replace(/\n+/g, ". ")
      .slice(0, 600);
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = "en-IN";
    u.rate = 1.02;
    window.speechSynthesis.speak(u);
  } catch {
    /* ignore */
  }
}

function stopSpeaking() {
  try {
    window.speechSynthesis?.cancel();
  } catch {}
}

function setupVoiceOut() {
  if (!("speechSynthesis" in window)) {
    els.sound.hidden = true;
    return;
  }
  state.voiceOut = sessionStorage.getItem("ah_voice_out") === "1";
  const sync = () => {
    els.sound.classList.toggle("active", state.voiceOut);
    els.sound.setAttribute("aria-pressed", String(state.voiceOut));
    els.sound.setAttribute("aria-label", state.voiceOut ? "Turn off read-aloud" : "Read answers aloud");
    els.sound.innerHTML = icon(state.voiceOut ? "volume" : "mute");
  };
  sync();
  els.sound.addEventListener("click", () => {
    state.voiceOut = !state.voiceOut;
    sessionStorage.setItem("ah_voice_out", state.voiceOut ? "1" : "0");
    if (!state.voiceOut) stopSpeaking();
    sync();
    if (state.voiceOut) speakText("Read aloud is on. I'll read my answers to you.");
  });
}

function setupVoiceIn() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    els.mic.hidden = true;
    return;
  }
  const rec = new SR();
  rec.lang = "en-IN";
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  state.recognition = rec;
  els.mic.hidden = false;

  rec.addEventListener("result", (e) => {
    const text = e.results?.[0]?.[0]?.transcript || "";
    if (text) {
      els.input.value = text;
      sendMessage(text);
    }
  });
  rec.addEventListener("end", () => {
    state.voiceIn = false;
    els.mic.classList.remove("rec");
  });
  rec.addEventListener("error", (e) => {
    state.voiceIn = false;
    els.mic.classList.remove("rec");
    if (e.error === "not-allowed" || e.error === "service-not-allowed") {
      toast("Microphone access is blocked. Please allow it in your browser settings.", "error");
    }
  });
  els.mic.addEventListener("click", () => {
    if (state.voiceIn) {
      rec.stop();
      return;
    }
    stopSpeaking();
    try {
      rec.start();
      state.voiceIn = true;
      els.mic.classList.add("rec");
    } catch {
      /* already running */
    }
  });
}

/* ───────────────────────────── booking flow (inside chat) ───────────────────────────── */

const BOOK_MODEL_CHIPS = ["Hero Splendor Plus", "Hero Xtreme 125R", "Hero Xpulse 210", "Hero Destini 125", "Not sure yet"];

function bookingSummary() {
  const l = state.lead;
  const m = l.model ? getModel(l.model) : null;
  return `Hi Ashish, I'd like to book a FREE test ride${m ? ` of the ${m.name}` : ""}. My name is ${l.name} and my mobile number is +91 ${l.phone}. I started this booking with your AI assistant.`;
}

function startBooking(modelId = "") {
  const m = modelId ? getModel(modelId) : null;
  state.lead = { step: "name", name: "", phone: "", model: m ? m.id : "" };
  addBotMessage({
    reply: m
      ? `Great choice! Let's book your free test ride of the **${m.name}** — it takes about 30 seconds.\n\nWhat's your name?`
      : "Great! Let's get your free test ride booked — it takes about 30 seconds.\n\nWhat's your name?",
    quickReplies: ["Cancel"],
  });
}

function cancelBooking(silent = false) {
  state.lead = null;
  if (!silent) {
    addBotMessage({
      reply: "No problem — I've cancelled that booking. What else can I help you with?",
      quickReplies: ["Best bike under ₹80,000", "Showroom location", "EMI & finance"],
      speak: false,
    });
  }
}

async function submitBooking() {
  const l = state.lead;
  l.step = "submitting";
  const typer = showTyping();
  const payload = {
    name: l.name,
    phone: l.phone,
    model: l.model || "",
    intent: "test-ride",
    message: "Test ride booked through the AI assistant chat.",
    source: "ai-assistant",
    page: location.pathname + location.search,
  };
  let id = "";
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json().catch(() => ({}));
      id = data.id || "";
    }
  } catch {
    id = "";
  }
  typer.remove();
  const first = l.name.split(" ")[0];
  const summary = bookingSummary(); // read state.lead before clearing it
  state.lead = null;
  const waHref = waLink(id ? `${summary} (Ref ${id})` : summary);
  if (id) {
    state.history.push({ role: "assistant", content: `Test ride request received for ${l.name} (${l.model || "any model"}).` });
    addBotMessage({
      reply: `✅ Done, **${first}**! Your test-ride request is in — reference **#${id}**.\n\nAshish's team will call you on **${prettyPhone(l.phone)}** to confirm a convenient slot. Want it confirmed even faster? Tap WhatsApp below — your details are already filled in.`,
      actions: [
        { type: "whatsapp", label: "Confirm on WhatsApp", href: waHref },
        { type: "call", label: "Call the showroom", href: `tel:${CONFIG.contact.phoneE164}` },
      ],
      quickReplies: ["Showroom location", "Explore VIDA EVs", "Best bike under ₹80,000"],
    });
  } else {
    addBotMessage({
      reply: `I couldn't save that automatically just now — sorry about that, **${first}**! No need to retype anything: tap **Send on WhatsApp** below and your booking details go straight to Ashish's team.`,
      actions: [{ type: "whatsapp", label: "Send booking on WhatsApp", href: waHref }],
      quickReplies: ["Showroom location", "Call the showroom"],
    });
  }
}

async function handleLeadFlow(text) {
  if (/^(cancel|stop|exit|reset|restart|never ?mind|chhodo|cancel karo)\b/i.test(text.trim())) {
    cancelBooking();
    return;
  }
  const l = state.lead;

  if (l.step === "name") {
    // If the visitor changed the subject ("price of Splendor?"), drop the flow and answer normally.
    if (/[?]|\b(price|emi|mileage|kitna|showroom|address|location|offer|scooter|electric|vida|documents|finance|loan)\b/i.test(text)) {
      state.lead = null;
      return false;
    }
    const name = text.replace(/[^a-zA-Z\u0900-\u097F .'-]/g, "").replace(/\s+/g, " ").trim();
    if (name.length < 2) {
      addBotMessage({ reply: "Please tell me your name (at least 2 letters) so I can book your test ride.", quickReplies: ["Cancel"], speak: false });
      return;
    }
    l.name = name.slice(0, 60);
    l.step = "phone";
    if (l.model) {
      const m = getModel(l.model);
      addBotMessage({
        reply: `Nice to meet you, **${l.name.split(" ")[0]}**! 📱 What's your 10-digit mobile number? Ashish's team will call or WhatsApp you to confirm the **${m.name}** test ride.`,
        quickReplies: ["Cancel"],
      });
    } else {
      addBotMessage({
        reply: `Nice to meet you, **${l.name.split(" ")[0]}**! 📱 What's your 10-digit mobile number? Ashish's team will call or WhatsApp you to confirm your slot.`,
        quickReplies: ["Cancel"],
      });
    }
    return;
  }

  if (l.step === "phone") {
    const phone = normalizeIndianPhone(text);
    if (!phone) {
      addBotMessage({
        reply: "Hmm, that doesn't look like a valid 10-digit Indian mobile number. Could you send it again? For example: **98765 43210**.",
        quickReplies: ["Cancel"],
        speak: false,
      });
      return;
    }
    l.phone = phone;
    if (l.model) {
      return submitBooking();
    }
    l.step = "model";
    addBotMessage({
      reply: "Almost done! Which model would you like to test ride? Pick one below or type its name — or choose **Not sure yet** and we'll help you decide.",
      quickReplies: BOOK_MODEL_CHIPS,
    });
    return;
  }

  if (l.step === "model") {
    if (/not sure|don'?t know|no idea|help|any|whatever|decide|confirm/i.test(text)) {
      l.model = "";
      return submitBooking();
    }
    const found = detectModels(text);
    if (!found.length) {
      addBotMessage({
        reply: "I didn't catch a model name there. Pick one from the chips below, or type the model (for example, **Splendor Plus** or **Xpulse 210**).",
        quickReplies: BOOK_MODEL_CHIPS,
        speak: false,
      });
      return;
    }
    l.model = found[0].id;
    return submitBooking();
  }
}

/* ───────────────────────────── messaging ───────────────────────────── */

async function callServer() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: state.history.slice(-12) }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error("chat api " + res.status);
    const data = await res.json();
    if (!data || typeof data.reply !== "string") throw new Error("bad chat response");
    return data;
  } finally {
    clearTimeout(timer);
  }
}

async function sendMessage(rawText) {
  const text = String(rawText || "").trim();
  if (!text || state.busy) return;
  els.input.value = "";
  addUserMessage(text);
  state.history.push({ role: "user", content: text });
  state.busy = true;
  els.form.classList.add("busy");

  try {
    // guided booking flow intercepts the conversation while active
    if (state.lead) {
      if (state.lead.step === "submitting") return;
      const handled = await handleLeadFlow(text);
      if (handled !== false) {
        // keep history sensible for the LLM once the flow finishes
        if (!state.lead) state.history.push({ role: "assistant", content: "Booking flow completed." });
        return;
      }
    }

    const typer = showTyping();
    const started = performance.now();
    let data;
    let source = "local";
    try {
      data = await callServer();
      source = data.source || "llm";
    } catch {
      data = respond(state.history);
      source = "local";
    }
    const wait = Math.max(0, 520 - (performance.now() - started));
    if (wait) await new Promise((r) => setTimeout(r, wait));
    typer.remove();

    // A direct request to book a test ride starts the guided flow right away.
    if (data.intent === "test_ride") {
      const modelId = data.modelIds?.[0] || "";
      state.history.push({ role: "assistant", content: "Starting guided test-ride booking." });
      startBooking(modelId);
      return;
    }

    state.history.push({ role: "assistant", content: data.reply });
    addBotMessage({
      reply: data.reply,
      actions: data.actions || [],
      quickReplies: data.quickReplies || [],
    });
    if (source === "local-fallback") console.info("AI provider unavailable — answered with the built-in brain.");
  } finally {
    state.busy = false;
    els.form.classList.remove("busy");
    if (state.open) {
      setTimeout(() => {
        if (window.innerWidth > 600) els.input.focus({ preventScroll: true });
      }, 30);
    }
  }
}

/* ───────────────────────────── open / close ───────────────────────────── */

function seedWelcome() {
  const first = "Namaste! 🙏 I'm **Ashish's AI assistant** — here 24×7 to help you choose the right Hero motorcycle, scooter or VIDA electric scooter.";
  const second = "Ask me about prices, EMI, offers, exchange or test rides. What are you looking for today?";
  addBotMessage({
    reply: `${first}\n\n${second}`,
    actions: [{ type: "book", label: "Book a free test ride" }],
    quickReplies: ["Best bike under ₹80,000", "Scooters for family", "Electric scooter (VIDA)", "Showroom location"],
    speak: false,
  });
  state.history.push({ role: "assistant", content: first + " " + second });
}

function openChat() {
  if (state.open) return;
  state.open = true;
  els.panel.classList.add("open");
  els.panel.setAttribute("aria-hidden", "false");
  els.fab.setAttribute("aria-expanded", "true");
  els.teaser.classList.remove("show");
  document.body.classList.add("chat-open");
  if (!els.body.children.length) seedWelcome();
  setTimeout(() => {
    if (window.innerWidth > 600) els.input.focus({ preventScroll: true });
    scrollToEnd();
  }, 200);
}

function closeChat() {
  if (!state.open) return;
  state.open = false;
  els.panel.classList.remove("open");
  els.panel.setAttribute("aria-hidden", "true");
  els.fab.setAttribute("aria-expanded", "false");
  document.body.classList.remove("chat-open");
  stopSpeaking();
  if (state.recognition && state.voiceIn) {
    try {
      state.recognition.stop();
    } catch {}
  }
  els.fab.focus({ preventScroll: true });
}

/* ───────────────────────────── init ───────────────────────────── */

export function initChat() {
  if (state.inited) return;
  state.inited = true;
  buildMarkup();
  setupVoiceOut();
  setupVoiceIn();

  els.fab.addEventListener("click", () => (state.open ? closeChat() : openChat()));
  els.close.addEventListener("click", closeChat);
  els.teaser.addEventListener("click", () => openChat());
  els.form.addEventListener("submit", (e) => {
    e.preventDefault();
    sendMessage(els.input.value);
  });

  // clicks on dynamically rendered action buttons inside bot messages
  els.body.addEventListener("click", (e) => {
    const book = e.target.closest("[data-chat-book]");
    if (book) {
      if (state.busy || state.lead) return;
      clearQuickReplies();
      stopSpeaking();
      startBooking(book.dataset.model || "");
      return;
    }
    const lead = e.target.closest("[data-chat-lead]");
    if (lead) {
      openLead({ intent: lead.dataset.chatLead || "callback" });
      return;
    }
    const model = e.target.closest("[data-chat-model]");
    if (model) {
      openModel(model.dataset.chatModel);
    }
  });

  // Other parts of the site can open the assistant with [data-open-chat]
  document.addEventListener("click", (e) => {
    const opener = e.target.closest("[data-open-chat]");
    if (opener) {
      e.preventDefault();
      openChat();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.open && !anyModalOpen()) closeChat();
  });

  // Teaser bubble (once per session, never on top of a modal)
  if (sessionStorage.getItem("ah_chat_teaser") !== "hidden") {
    setTimeout(() => {
      if (!state.open && !anyModalOpen()) els.teaser.classList.add("show");
    }, 4200);
  }
  setTimeout(() => els.teaser.classList.remove("show"), 18000);
}

export default initChat;
