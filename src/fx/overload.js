import { gsap } from "gsap";
import { copy, fill, pick } from "../copy.js";
import { emit, on, state } from "../state.js";
import { hit } from "../hud.js";
import { DeepChrome } from "../mascot.js";
import { bodyCount, bodyFromElement } from "./physics.js";
import { boostDecay, clearDecayBoost, getDecay, setCursorLag } from "./decay.js";
import { getRageSnapshot, setRage } from "../mascot/rage.js";
import { prefersReducedMotion } from "./text.js";

/**
 * OVERLOAD
 *
 * A click-rate load meter (0–100) with warning, stress, overload, crash and
 * recovery phases. It never reloads or navigates: the crash is a full-screen
 * simulation, and recovery leaves the mounted screen exactly where it was.
 */

const MAX_LOAD = 100;
const CLICK_GAIN = 8;
const DRAIN_PER_SECOND = 16;
const MAX_OVERLOADS = 3;
const POPUP_LIMIT = 12;
const POPUP_GAP_MS = 120;
const DEBRIS_LIMIT = 6;

const PHASE = {
  IDLE: "idle",
  WARNING: "warning",
  STRESS: "stress",
  OVERLOAD: "overload",
  CRASH: "crash",
  RECOVERY: "recovery",
};

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const rand = (min, max) => min + Math.random() * (max - min);
const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));
const reduced = () => prefersReducedMotion();

let initialized = false;
let load = 0;
let phase = PHASE.IDLE;
let raf = 0;
let lastFrame = 0;
let lastRendered = -1;
let busy = false;
let sequenceToken = 0;
let slowUntil = 0;
let lastSlowClickAt = 0;
let lastPopupAt = 0;
let maxedAnnounced = false;
let warningChatTimer = 0;
let infoTimer = 0;
let infoLineIndex = 0;
let stressDebrisTimer = 0;
let adwareTimer = 0;
let slowEl = null;
let slowTimer = 0;
let layer = null;
let crashEl = null;
let lockEl = null;
let appEls = [];
let popupPool = [];
let livePopups = new Set();
let chatEls = [];
let jogendarEl = null;
let jogendarMouth = null;
let jogendarEaten = 0;
let jogendarSayTimer = 0;
let debris = [];
let debrisOriginals = new Set();
let lockKeyHandler = null;
let memoryTween = null;

/* --------------------------------------------------------------------------
   Pure helpers (also used by debug/tests)
   -------------------------------------------------------------------------- */

export function computePing(value = load) {
  const v = clamp(Number(value) || 0, 0, MAX_LOAD);
  return Math.round(12 + (v / MAX_LOAD) ** 2 * 1988);
}

export function tierFor(decayValue = getDecay()) {
  const d = clamp(Number(decayValue) || 0, 0, 1);
  if (d < 0.3) return "clean";
  if (d < 0.65) return "glitched";
  return "rotted";
}

/** Fraction of the smaller rect covered by the intersection. */
export function mouthOverlap(adRect, mouthRect) {
  if (!adRect || !mouthRect) return 0;
  const width = Math.max(
    0,
    Math.min(adRect.right, mouthRect.right) - Math.max(adRect.left, mouthRect.left),
  );
  const height = Math.max(
    0,
    Math.min(adRect.bottom, mouthRect.bottom) - Math.max(adRect.top, mouthRect.top),
  );
  const intersection = width * height;
  const adArea =
    Math.max(0, adRect.right - adRect.left) * Math.max(0, adRect.bottom - adRect.top);
  const mouthArea =
    Math.max(0, mouthRect.right - mouthRect.left) *
    Math.max(0, mouthRect.bottom - mouthRect.top);
  const smaller = Math.min(adArea, mouthArea);
  return smaller > 0 ? intersection / smaller : 0;
}

export function phaseFor(value, { maxed = false } = {}) {
  const v = clamp(Number(value) || 0, 0, MAX_LOAD);
  if (maxed) return v >= 40 ? PHASE.WARNING : PHASE.IDLE;
  if (v >= 100) return PHASE.OVERLOAD;
  if (v >= 70) return PHASE.STRESS;
  if (v >= 40) return PHASE.WARNING;
  return PHASE.IDLE;
}

function tierLines(group) {
  const tiers = copy.overload[group];
  if (!tiers) return [];
  return tiers[tierFor()] || tiers.clean || [];
}

function sayGroup(group, options = {}) {
  const line = pick(tierLines(group));
  if (line) DeepChrome.say(line, options);
  return line;
}

export function getOverloadSnapshot() {
  return {
    load: Math.round(load),
    phase,
    overloads: state.overloads,
    maxOverloads: MAX_OVERLOADS,
    busy,
    slowMode: performance.now() < slowUntil,
    ping: computePing(load),
    tier: tierFor(),
  };
}

export function getHostileModifiers() {
  return {
    lagMs: phase === PHASE.WARNING && !busy ? 150 : 0,
    radius:
      phase === PHASE.STRESS || phase === PHASE.OVERLOAD || phase === PHASE.CRASH
        ? 1.5
        : 1,
  };
}

function emitPhase(next) {
  emit("overload:phase", { phase: next, load: Math.round(load) });
  window.dispatchEvent(
    new CustomEvent("cw:overload-phase", {
      detail: { phase: next, load: Math.round(load) },
    }),
  );
}

function setPhase(next) {
  if (phase === next) return;
  phase = next;
  emitPhase(next);
  handlePhase(next);
}

function handlePhase(next) {
  if (next === PHASE.WARNING) {
    clearDecayBoost();
    setCursorLag(false);
    stopStress();
    startWarningChat();
    sayGroup("warning", { duration: 3800, mood: "smug" });
    return;
  }

  if (next === PHASE.STRESS) {
    stopWarningChat();
    boostDecay(0.3);
    setCursorLag(true);
    startStress();
    return;
  }

  if (next === PHASE.OVERLOAD) {
    boostDecay(0.3);
    setCursorLag(true);
    return;
  }

  stopWarningChat();
  stopStress();
  clearDecayBoost();
  setCursorLag(false);
}

function updatePhase() {
  if (!initialized || busy) return;
  if (performance.now() < slowUntil) return;

  const maxed = state.overloads >= MAX_OVERLOADS;
  if (maxed) {
    load = Math.min(load, 70);
    if (load >= 40) {
      if (!maxedAnnounced) {
        maxedAnnounced = true;
        DeepChrome.say(copy.overload.numb, { duration: 5200, mood: "cracked" });
      }
      setPhase(PHASE.WARNING);
    } else {
      setPhase(PHASE.IDLE);
    }
    return;
  }

  const next = phaseFor(load, { maxed });
  if (next === PHASE.OVERLOAD && phase !== PHASE.OVERLOAD) {
    setPhase(PHASE.OVERLOAD);
    beginOverload();
    return;
  }
  setPhase(next);
}

function renderGauge(force = false) {
  const gauge = document.querySelector("[data-overload-gauge]");
  if (!gauge) return;
  if (!force && Math.abs(load - lastRendered) < 0.35) return;
  lastRendered = load;

  const fillEl = gauge.querySelector("[data-overload-fill]");
  const valueEl = gauge.querySelector("[data-overload-value]");
  const pingEl = gauge.querySelector("[data-overload-ping]");

  if (fillEl) fillEl.style.width = `${load.toFixed(1)}%`;
  if (valueEl) valueEl.textContent = `${Math.round(load)}%`;
  if (pingEl) {
    pingEl.hidden = load < 40;
    pingEl.textContent = fill(copy.overload.ping, { ms: computePing(load) });
  }
  gauge.classList.toggle("is-warning", load >= 40 && load < 70);
  gauge.classList.toggle("is-stress", load >= 70);
  gauge.classList.toggle("is-overload", load >= 100);
}

/* --------------------------------------------------------------------------
   Load meter
   -------------------------------------------------------------------------- */

function loadPaused() {
  if (busy) return true;
  if (document.querySelector(".cw-rick")) return true;
  if (document.querySelector(".cw-cookie.is-corner")) return true;
  if (document.querySelector(".cw-rage-boot, .cw-rage-restore, .cw-overload-crash")) {
    return true;
  }
  const rage = getRageSnapshot();
  return rage.stage === "meltdown" || Boolean(rage.busy);
}

function addLoad(amount) {
  if (!initialized) return load;
  const maxed = state.overloads >= MAX_OVERLOADS;
  load = clamp(load + (Number(amount) || 0), 0, maxed ? 70 : MAX_LOAD);
  renderGauge();
  updatePhase();
  return load;
}

export function forceOverload() {
  if (!initialized) return load;
  if (state.overloads >= MAX_OVERLOADS) {
    load = 70;
    renderGauge();
    updatePhase();
    return load;
  }
  load = 100;
  renderGauge();
  updatePhase();
  return load;
}

function onPointerDown(event) {
  if (!initialized || state.screen === 0) return;
  if (event.button !== undefined && event.button !== 0) return;
  if (event.target?.closest?.('[data-overload="ignore"], .cw-cookie, .cw-catapult, .cw-rick')) return;
  if (loadPaused()) return;
  if (performance.now() < slowUntil) return;

  addLoad(CLICK_GAIN);
  if (phase === PHASE.STRESS) spawnPopupThrottled();
}

function tick(ts) {
  if (!lastFrame) lastFrame = ts;
  const dt = Math.min(0.25, Math.max(0, (ts - lastFrame) / 1000));
  lastFrame = ts;

  if (!busy && !loadPaused() && performance.now() >= slowUntil) {
    const before = load;
    load = clamp(load - DRAIN_PER_SECOND * dt, 0, MAX_LOAD);
    if (state.overloads >= MAX_OVERLOADS) load = Math.min(load, 70);
    if (Math.abs(load - before) > 0.01) {
      renderGauge();
      updatePhase();
    }
  }

  raf = window.requestAnimationFrame(tick);
}

/* --------------------------------------------------------------------------
   Warning chat + stress debris
   -------------------------------------------------------------------------- */

function ensureLayer() {
  if (layer?.isConnected) return layer;
  layer = document.createElement("div");
  layer.className = "cw-overload-layer";
  layer.dataset.overloadUi = "true";
  layer.dataset.cwUi = "overload";
  layer.dataset.overload = "ignore";
  document.body.appendChild(layer);
  return layer;
}

function spawnChat() {
  if (!initialized) return;
  const host = ensureLayer();
  while (chatEls.length >= 3) {
    chatEls.shift()?.remove();
  }
  const el = document.createElement("span");
  el.className = "cw-overload-chat";
  el.textContent = pick(copy.overload.chat);
  el.style.left = `${rand(14, Math.max(15, window.innerWidth - 230))}px`;
  el.style.top = `${rand(120, Math.max(121, window.innerHeight - 180))}px`;
  host.appendChild(el);
  chatEls.push(el);
  window.setTimeout(() => {
    el.remove();
    chatEls = chatEls.filter((node) => node !== el);
  }, 2800);
}

function spawnInfo() {
  if (!initialized || loadPaused() || busy) return;
  const host = ensureLayer();
  const el = document.createElement("span");
  el.className = "cw-overload-chat cw-overload-chat--info";
  const lines = copy.overload.informative;
  el.textContent = `ℹ ${lines[infoLineIndex % lines.length]}`;
  infoLineIndex += 1;
  el.style.left = `${rand(14, Math.max(15, window.innerWidth - 320))}px`;
  el.style.top = `${rand(120, Math.max(121, window.innerHeight - 180))}px`;
  host.appendChild(el);
  window.setTimeout(() => el.remove(), 2800);
}

function startWarningChat() {
  if (warningChatTimer) return;
  spawnChat();
  warningChatTimer = window.setInterval(() => {
    if (phase === PHASE.WARNING && !loadPaused()) spawnChat();
  }, 2300);
}

function stopWarningChat() {
  if (!warningChatTimer) return;
  window.clearInterval(warningChatTimer);
  warningChatTimer = 0;
}

function startStress() {
  if (stressDebrisTimer) return;
  spawnDecayDebris();
  spawnDecayDebris();
  stressDebrisTimer = window.setInterval(() => {
    if (phase === PHASE.STRESS || phase === PHASE.OVERLOAD) spawnDecayDebris();
  }, 1200);
}

function stopStress() {
  if (!stressDebrisTimer) return;
  window.clearInterval(stressDebrisTimer);
  stressDebrisTimer = 0;
}

function isCritical(el) {
  return Boolean(
    el?.closest?.(
      '[data-decay="critical"], button, a[href], input, select, textarea, [role="button"], .hud, .mascot, .cw-overload-layer',
    ),
  );
}

function spawnDecayDebris() {
  if (reduced()) return;
  if (bodyCount() >= 54 || debris.length >= DEBRIS_LIMIT) return;

  const candidates = [...document.querySelectorAll('[data-decay="fall"]')].filter(
    (el) =>
      el.isConnected &&
      !debrisOriginals.has(el) &&
      !isCritical(el) &&
      !el.closest(".cw-overload-layer, .cw-overload-crt, .cw-rage-ui") &&
      el.getBoundingClientRect().width > 4 &&
      el.getBoundingClientRect().height > 4,
  );
  if (!candidates.length) return;

  const original = pick(candidates);
  const rect = original.getBoundingClientRect();
  if (rect.width < 4 || rect.height < 4) return;

  const clone = original.cloneNode(true);
  clone.removeAttribute("id");
  clone.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
  clone.setAttribute("aria-hidden", "true");
  clone.dataset.cwUi = "overload";
  clone.dataset.overload = "ignore";
  clone.classList.add("cw-overload-debris");
  Object.assign(clone.style, {
    position: "fixed",
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    margin: "0",
    pointerEvents: "none",
    zIndex: "10095",
  });
  document.body.appendChild(clone);

  const body = bodyFromElement(clone, {
    vx: rand(-2.8, 2.8),
    vy: rand(-2.4, 0.2),
    angularVelocity: rand(-0.22, 0.22),
    frictionAir: 0.014,
    restitution: 0.25,
    removeOnExit: true,
    zIndex: 10095,
    label: "overload-debris",
  });

  if (!body) {
    clone.remove();
    return;
  }

  original.classList.add("is-overload-detached");
  debrisOriginals.add(original);
  debris.push({ original, clone });
}

function clearDebris() {
  debris.forEach(({ original, clone }) => {
    clone.remove();
    original.classList.remove("is-overload-detached");
  });
  debris = [];
  debrisOriginals = new Set();
}

/* --------------------------------------------------------------------------
   Popup pool + Jogendar
   -------------------------------------------------------------------------- */

function ensureJogendar() {
  if (jogendarEl?.isConnected) return jogendarEl;

  jogendarEl = document.createElement("div");
  jogendarEl.className = "cw-jogendar";
  jogendarEl.dataset.cwUi = "overload";
  jogendarEl.dataset.overload = "ignore";
  jogendarEl.setAttribute("aria-hidden", "true");
  jogendarEl.innerHTML = `
    <div class="cw-jogendar__aura"></div>
    <div class="cw-jogendar__body">
      <span class="cw-jogendar__horn cw-jogendar__horn--l" aria-hidden="true"></span>
      <span class="cw-jogendar__horn cw-jogendar__horn--r" aria-hidden="true"></span>
      <img class="cw-jogendar__portrait" src="./devga.jpeg" alt="" aria-hidden="true" />
      <span class="cw-jogendar__eye cw-jogendar__eye--l" aria-hidden="true"></span>
      <span class="cw-jogendar__eye cw-jogendar__eye--r" aria-hidden="true"></span>
      <div class="cw-jogendar__mouth" data-jogendar-mouth>
        <span class="cw-jogendar__teeth"></span>
        <span class="cw-jogendar__throat"></span>
      </div>
    </div>
    <div class="cw-jogendar__say" data-jogendar-say></div>
    <div class="cw-jogendar__label">
      <span>${copy.overload.jogendar.name}</span>
      <b>${copy.overload.jogendar.title}</b>
    </div>`;
  document.body.appendChild(jogendarEl);
  jogendarMouth = jogendarEl.querySelector("[data-jogendar-mouth]");
  jogendarSay(pick(copy.overload.jogendar.idle));
  return jogendarEl;
}

function removeJogendar() {
  if (jogendarSayTimer) window.clearTimeout(jogendarSayTimer);
  jogendarSayTimer = 0;
  jogendarEl?.remove();
  jogendarEl = null;
  jogendarMouth = null;
  jogendarEaten = 0;
}

function jogendarSay(text) {
  const bubble = jogendarEl?.querySelector("[data-jogendar-say]");
  if (!bubble || !text) return;
  bubble.textContent = text;
  bubble.classList.add("is-visible");
  if (jogendarSayTimer) window.clearTimeout(jogendarSayTimer);
  jogendarSayTimer = window.setTimeout(() => {
    bubble.classList.remove("is-visible");
    jogendarSayTimer = 0;
  }, 2600);
}

export function feedElementToJogendar(sourceEl) {
  if (!sourceEl) return false;
  ensureJogendar();
  if (!jogendarEl || !jogendarMouth) return false;

  const rect = sourceEl.getBoundingClientRect();
  const mouth = jogendarMouth.getBoundingClientRect();
  const clone = sourceEl.cloneNode(true);
  clone.setAttribute("aria-hidden", "true");
  Object.assign(clone.style, {
    position: "fixed",
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    margin: "0",
    zIndex: "10098",
    pointerEvents: "none",
  });
  document.body.appendChild(clone);
  jogendarEl.classList.add("is-hungry");

  const destX = mouth.left + mouth.width / 2 - rect.width / 2;
  const destY = mouth.top + mouth.height / 2 - rect.height / 2;

  gsap.to(clone, {
    left: destX,
    top: destY,
    scale: 0.12,
    rotation: 260,
    opacity: 0.25,
    duration: reduced() ? 0.05 : 0.48,
    ease: "power2.in",
    onComplete: () => {
      clone.remove();
      jogendarEl?.classList.remove("is-hungry");
      jogendarEl?.classList.add("is-eating");
      jogendarSay("DELICIOUS CHECKMATE. MORE.");
      noise(0.14, 0.04);
      window.setTimeout(() => {
        jogendarEl?.classList.remove("is-eating");
        if (livePopups.size === 0 && !busy) removeJogendar();
      }, 950);
    },
  });
  return true;
}

function feedJogendar(el) {
  ensureJogendar();
  if (!jogendarEl || !jogendarMouth) {
    closePopup(el, { eaten: true });
    return;
  }

  const rect = el.getBoundingClientRect();
  const mouth = jogendarMouth.getBoundingClientRect();
  const dx = mouth.left + mouth.width / 2 - (rect.left + rect.width / 2);
  const dy = mouth.top + mouth.height / 2 - (rect.top + rect.height / 2);

  jogendarEl.classList.add("is-eating");
  jogendarEaten += 1;
  jogendarEl.style.setProperty(
    "--jog-scale",
    String(1 + Math.min(0.32, jogendarEaten * 0.03)),
  );
  jogendarSay(pick(copy.overload.jogendar.eat));
  window.setTimeout(() => jogendarEl?.classList.remove("is-eating"), 620);

  if (reduced()) {
    closePopup(el, { eaten: true });
    return;
  }

  gsap.to(el, {
    x: dx,
    y: dy,
    scale: 0.08,
    opacity: 0,
    duration: 0.34,
    ease: "power2.in",
    onComplete: () => {
      closePopup(el, { eaten: true });
    },
  });
}

function bindDrag(el) {
  let drag = null;

  const onPointerMove = (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;

    const w = el.offsetWidth || 240;
    const h = el.offsetHeight || 110;
    const rect = el.getBoundingClientRect();
    const x = clamp(event.clientX - drag.offsetX, 4, Math.max(4, window.innerWidth - w - 4));
    const y = clamp(event.clientY - drag.offsetY, 4, Math.max(4, window.innerHeight - h - 4));
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;

    const near = mouthOverlap(
      el.getBoundingClientRect(),
      jogendarMouth?.getBoundingClientRect(),
    );
    jogendarEl?.classList.toggle("is-hungry", near > 0.04);
  };

  const endDrag = (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const data = drag;
    drag = null;
    document.removeEventListener("pointermove", onPointerMove);
    document.removeEventListener("pointerup", endDrag);
    document.removeEventListener("pointercancel", endDrag);
    el.removeEventListener("lostpointercapture", onPointerLost);
    el.classList.remove("is-dragging");
    jogendarEl?.classList.remove("is-hungry");
    try {
      el.releasePointerCapture?.(event.pointerId);
    } catch {
      // Older browsers may not have captured the pointer.
    }

    const overlap = mouthOverlap(
      el.getBoundingClientRect(),
      jogendarMouth?.getBoundingClientRect(),
    );
    if (overlap >= 0.18) {
      feedJogendar(el);
      return;
    }

    if (data.moved) {
      jogendarSay(pick(copy.overload.jogendar.refuse));
    }
    gsap.to(el, {
      left: data.left,
      top: data.top,
      duration: reduced() ? 0 : 0.24,
      ease: "power2.out",
      overwrite: "auto",
      onComplete: () => {
        el.style.position = "";
        if (layer?.isConnected) layer.appendChild(el);
      },
    });
  };

  const onPointerLost = () => {
    // Do not end the drag just because capture was lost; document-level
    // pointerup/pointercancel remains the source of truth.
  };

  el.addEventListener("pointerdown", (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    const rect = el.getBoundingClientRect();
    drag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      left: rect.left,
      top: rect.top,
      offsetX: clamp(event.clientX - rect.left, 0, rect.width),
      offsetY: clamp(event.clientY - rect.top, 0, rect.height),
      moved: false,
    };
    document.addEventListener("pointermove", onPointerMove);
    document.addEventListener("pointerup", endDrag);
    document.addEventListener("pointercancel", endDrag);
    el.addEventListener("lostpointercapture", onPointerLost);
    ensureJogendar();
    el.classList.add("is-dragging");
    // Clear any GSAP transform on pickup, then promote to fixed viewport
    // coordinates before reparenting to body so scrollY never shifts the ad.
    gsap.set(el, { clearProps: "transform", x: 0, y: 0, scale: 1, rotate: 0, overwrite: true });
    const cleared = el.getBoundingClientRect();
    el.style.position = "fixed";
    el.style.left = `${cleared.left}px`;
    el.style.top = `${cleared.top}px`;
    drag.offsetX = clamp(event.clientX - cleared.left, 0, cleared.width);
    drag.offsetY = clamp(event.clientY - cleared.top, 0, cleared.height);
    drag.left = cleared.left;
    drag.top = cleared.top;
    document.body.appendChild(el);
    if (jogendarEl) document.body.appendChild(jogendarEl); // keep the mouth above clutter
    try {
      el.setPointerCapture?.(event.pointerId);
    } catch {
      // Pointer capture is an enhancement, not a requirement.
    }
    event.preventDefault();
  });

  el.addEventListener("pointermove", onPointerMove);
}

function createPopup() {
  const host = ensureLayer();
  const el = document.createElement("div");
  el.className = "cw-overload-popup";
  el.dataset.cwUi = "overload";
  el.dataset.overload = "ignore";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "System popup");
  el.innerHTML = `
    <div class="cw-overload-popup__bar">
      <span>CHROMEWELL // AD</span>
    </div>
    <p class="cw-overload-popup__title" data-overload-popup-title></p>`;
  const barSpan = el.querySelector(".cw-overload-popup__bar span");
  if (barSpan) {
    const label = pick(["CHROMEWELL // AD", "ADWARE", "FREE OFFER", "SPONSORED", "CLICK HERE", "SYSTEM", "JUNK MAIL"]);
    barSpan.textContent = label;
  }
  host.appendChild(el);
  bindDrag(el);
  return el;
}

function acquirePopup() {
  const el = popupPool.pop() || createPopup();
  el.style.display = "";
  return el;
}

function spawnPopupThrottled(force = false) {
  const now = performance.now();
  if (!force && now - lastPopupAt < POPUP_GAP_MS) return;
  if (livePopups.size >= POPUP_LIMIT) return;
  lastPopupAt = now;
  spawnPopup();
}

function spawnPopup() {
  if (livePopups.size >= POPUP_LIMIT) return;
  ensureJogendar();
  const el = acquirePopup();
  const title = el.querySelector("[data-overload-popup-title]");
  if (title) title.textContent = pick(tierLines("popups"));

  // Ads may overlap, cover each other, sit half-offscreen, and be visually
  // aggressive, but they remain inside the overlay layer and draggable.
  const width = Math.min(260, Math.max(150, window.innerWidth - 12));
  el.style.width = `${Math.round(rand(150, width))}px`;
  el.style.opacity = String(rand(0.72, 1));

  const toastLike = Math.random() < 0.3;
  el.classList.toggle("cw-overload-popup--toast", toastLike);
  el.dataset.adStyle = pick(["gothic", "sticker", "cyberpunk", "scrollbait", "loud", "datacenter", "junkmail"]);
  el.classList.remove("is-shaking", "is-dragging");
  el.style.setProperty("--ad-a", pick(["#fff200", "#ff2d95", "#00e5ff", "#e2f934"]));
  el.style.setProperty("--ad-b", pick(["#ff2d95", "#00e5ff", "#e1007f", "#111111"]));
  const scatter = Math.random() < 0.5;
  const maxX = Math.max(4, window.innerWidth - 260);
  const maxY = Math.max(4, window.innerHeight - 130);
  el.style.left = `${Math.round(rand(scatter ? -34 : 4, scatter ? maxX + 46 : maxX))}px`;
  el.style.top = `${Math.round(rand(scatter ? -18 : 4, scatter ? maxY + 34 : maxY))}px`;
  gsap.set(el, { clearProps: "transform,opacity" });
  livePopups.add(el);

  if (!reduced()) {
    gsap.fromTo(
      el,
      { scale: 0.84, opacity: 0, rotate: rand(-8, 8) },
      { scale: 1, opacity: rand(0.72, 1), rotate: rand(-4, 4), duration: 0.18, ease: "back.out(2)" },
    );
  }
}

function closePopup(el, { eaten = false } = {}) {
  if (!livePopups.has(el)) return;
  livePopups.delete(el);
  gsap.set(el, { clearProps: "transform,opacity" });
  el.style.display = "none";
  el.style.width = "";
  el.style.opacity = "";
  el.style.rotate = "";
  popupPool.push(el);
  while (popupPool.length > POPUP_LIMIT) popupPool.shift()?.remove();

  if (eaten && livePopups.size === 0) {
    window.setTimeout(() => {
      if (livePopups.size === 0) removeJogendar();
    }, 1800);
  }
}

function clearPopups() {
  for (const el of [...livePopups]) {
    gsap.set(el, { clearProps: "transform,opacity" });
    el.style.display = "none";
    popupPool.push(el);
  }
  livePopups.clear();
  removeJogendar();
}

function shakePopups() {
  if (reduced()) return;
  livePopups.forEach((el) => {
    gsap.fromTo(
      el,
      { x: 0, y: 0 },
      {
        x: rand(-5, 5),
        y: rand(-3, 3),
        duration: 0.16,
        repeat: 2,
        yoyo: true,
        ease: "steps(2)",
        overwrite: "auto",
        onComplete: () => gsap.set(el, { x: 0, y: 0 }),
      },
    );
  });
}

function scheduleAdware() {
  if (adwareTimer) window.clearTimeout(adwareTimer);
  adwareTimer = 0;
  if (!initialized) return;
  adwareTimer = window.setTimeout(() => {
    adwareTimer = 0;
    if (!initialized) return;
    if (
      !loadPaused() &&
      !busy &&
      performance.now() >= slowUntil &&
      document.visibilityState === "visible"
    ) {
      const chance = 0.35 + getDecay() * 0.5 + (100 - state.humanity) / 220;
      if (Math.random() < chance) {
        const count = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < count; i += 1) {
          window.setTimeout(() => {
            if (!busy) spawnPopupThrottled(true);
          }, i * 180);
        }
      }
    }
    scheduleAdware();
  }, rand(16000, 30000));
}

/* --------------------------------------------------------------------------
   Overload sequence
   -------------------------------------------------------------------------- */

function shakeEverything() {
  if (reduced()) return;
  const targets = [
    document.getElementById("hud"),
    document.getElementById("screen"),
    document.querySelector(".site-footer"),
    document.querySelector(".mascot"),
  ].filter(Boolean);

  targets.forEach((el) => {
    gsap.fromTo(
      el,
      { x: 0, y: 0 },
      {
        x: rand(-4, 4),
        y: rand(-2, 2),
        duration: 0.18,
        repeat: 2,
        yoyo: true,
        ease: "steps(2)",
        overwrite: "auto",
        onComplete: () => gsap.set(el, { x: 0, y: 0 }),
      },
    );
  });
}

function lockKeydown(event) {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  event.preventDefault();
  event.stopImmediatePropagation();
}

async function beginOverload() {
  if (busy) return;
  busy = true;
  sequenceToken += 1;
  const token = sequenceToken;
  state.overloads += 1;
  load = MAX_LOAD;
  renderGauge(true);

  document.body.classList.add("is-overloading");
  const mascot = document.querySelector(".mascot");
  mascot?.classList.add("is-sweating");
  shakeEverything();
  shakePopups();

  lockEl = document.createElement("div");
  lockEl.className = "cw-overload-lock";
  lockEl.dataset.overloadUi = "true";
  lockEl.dataset.cwUi = "overload";
  lockEl.dataset.overload = "ignore";
  lockEl.innerHTML = `
    <div class="cw-overload-lock__box">
      <div class="kicker">DEEP CHROME // THERMAL EVENT</div>
      <strong>${copy.overload.crash.locked}</strong>
      <div class="cw-overload-lock__row">
        <span>${copy.overload.crash.memory}</span>
        <b data-overload-memory>0.0%</b>
      </div>
      <div class="cw-overload-lock__row">
        <span>${copy.overload.crash.coolant}</span>
        <b>LOW // DRIPPING</b>
      </div>
    </div>`;
  document.body.appendChild(lockEl);
  lockKeyHandler = lockKeydown;
  window.addEventListener("keydown", lockKeyHandler, true);

  const memoryEl = lockEl.querySelector("[data-overload-memory]");
  const memory = { value: 0 };
  memoryTween = gsap.to(memory, {
    value: 99.9,
    duration: 2,
    ease: "power1.in",
    onUpdate: () => {
      if (memoryEl) memoryEl.textContent = `${memory.value.toFixed(1)}%`;
    },
  });

  await wait(2000);
  memoryTween?.kill();
  memoryTween = null;
  if (token !== sequenceToken) return;

  window.removeEventListener("keydown", lockKeyHandler, true);
  lockKeyHandler = null;
  lockEl?.remove();
  lockEl = null;
  document.body.classList.remove("is-overloading");
  mascot?.classList.remove("is-sweating");

  setPhase(PHASE.CRASH);
  await runCrash(token);
}

function getAppElements() {
  return [
    document.getElementById("hud"),
    document.getElementById("screen"),
    document.querySelector(".site-footer"),
    document.getElementById("mascot-root"),
  ].filter(Boolean);
}

function crtOff(token) {
  return new Promise((resolve) => {
    appEls = getAppElements();
    crashEl = document.createElement("div");
    crashEl.className = "cw-overload-crt";
    crashEl.dataset.overloadUi = "true";
    crashEl.dataset.cwUi = "overload";
    crashEl.dataset.overload = "ignore";
    crashEl.innerHTML = `
      <i class="cw-overload-crt__line"></i>
      <i class="cw-overload-crt__dot"></i>`;
    document.body.appendChild(crashEl);

    if (reduced()) {
      gsap.to(crashEl, {
        backgroundColor: "rgba(0,0,0,1)",
        duration: 0.4,
        onComplete: () => {
          crashEl?.classList.add("is-black");
          resolve();
        },
      });
      return;
    }

    const line = crashEl.querySelector(".cw-overload-crt__line");
    const dot = crashEl.querySelector(".cw-overload-crt__dot");
    const tl = gsap.timeline({
      onComplete: () => {
        crashEl?.classList.add("is-black");
        resolve();
      },
    });
    tl.to(appEls, {
      scaleY: 0.01,
      duration: 0.48,
      ease: "power3.in",
      transformOrigin: "50% 50%",
    })
      .to(line, { scaleX: 0.03, duration: 0.16, ease: "power2.in" }, "-=0.12")
      .to(line, { opacity: 0, duration: 0.08 })
      .to(dot, { opacity: 1, scale: 1, duration: 0.1 }, "<");
  });
}

async function errorScreen(token) {
  if (!crashEl || token !== sequenceToken) return;
  crashEl.classList.add("is-black");
  crashEl.innerHTML = `
    <div class="cw-overload-error" data-overload-error>
      <div class="cw-overload-error__kicker">CHROMEWELL RECOVERY // 0x429</div>
      <h2>${copy.overload.crash.title}</h2>
      <p data-overload-error-status>${copy.overload.crash.collecting}</p>
      <div class="cw-overload-error__rail"><i data-overload-error-fill></i></div>
      <div class="cw-overload-error__meta">
        <span data-overload-error-pct>0%</span>
        <span>FATAL_0x429 // PATIENCE_EXHAUSTED</span>
      </div>
      <pre class="cw-overload-bootlog" data-overload-bootlog></pre>
    </div>`;

  const fillEl = crashEl.querySelector("[data-overload-error-fill]");
  const pctEl = crashEl.querySelector("[data-overload-error-pct]");
  const schedule = [
    [0, 6], [300, 17], [700, 37], [1200, 37], [1500, 44], [1900, 63],
    [2300, 64], [2700, 81], [3100, 81], [3400, 92], [3800, 99],
  ];

  await new Promise((resolve) => {
    const start = performance.now();
    const step = () => {
      if (token !== sequenceToken) {
        resolve();
        return;
      }
      const elapsed = performance.now() - start;
      let value = 0;
      for (const [at, v] of schedule) {
        if (elapsed >= at) value = v;
      }
      if (fillEl) fillEl.style.width = `${value}%`;
      if (pctEl) pctEl.textContent = `${value}%`;
      if (elapsed >= 4000) {
        resolve();
        return;
      }
      window.setTimeout(step, 80);
    };
    step();
  });
}

async function bootLog(token) {
  const pre = crashEl?.querySelector("[data-overload-bootlog]");
  if (!pre || token !== sequenceToken) return;
  const lines = tierLines("crashLog").slice(0, 6);

  for (const line of lines) {
    if (token !== sequenceToken) return;
    const text = `> ${line}`;
    for (let i = 0; i <= text.length; i += 1) {
      if (token !== sequenceToken) return;
      pre.textContent = `${pre.textContent.replace(/\n$/, "")}\n${text.slice(0, i)}`;
      await wait(5);
    }
    pre.textContent = `${pre.textContent}\n`;
    await wait(55);
  }
}

function crtOn(token) {
  return new Promise((resolve) => {
    if (!crashEl || token !== sequenceToken) {
      resolve();
      return;
    }

    if (reduced()) {
      gsap.to(crashEl, {
        opacity: 0,
        duration: 0.4,
        onComplete: () => {
          gsap.set(appEls, { clearProps: "transform" });
          crashEl?.remove();
          crashEl = null;
          resolve();
        },
      });
      return;
    }

    const tl = gsap.timeline({
      onComplete: () => {
        gsap.set(appEls, { clearProps: "transform" });
        crashEl?.remove();
        crashEl = null;
        resolve();
      },
    });
    tl.to(appEls, { scaleY: 1, duration: 0.45, ease: "power2.out" })
      .to(crashEl, { opacity: 0, duration: 0.3 }, "-=0.28");
  });
}

async function runCrash(token) {
  emit("overload:crash", { overloads: state.overloads });
  await crtOff(token);
  if (token !== sequenceToken) return;
  await errorScreen(token);
  if (token !== sequenceToken) return;
  await bootLog(token);
  if (token !== sequenceToken) return;
  await crtOn(token);
  if (token !== sequenceToken) return;
  recover();
}

function recover() {
  clearPopups();
  clearDebris();
  document.querySelectorAll(".toast").forEach((el) => el.remove());
  clearDecayBoost();
  setCursorLag(false);
  document.body.classList.remove("is-overloading");
  document.querySelector(".mascot")?.classList.remove("is-sweating");

  hit(5, "overload recovery");
  sayGroup("recovery", { duration: 5200, mood: "cracked" });

  load = 0;
  lastRendered = -1;
  renderGauge(true);
  slowUntil = performance.now() + 10000;
  lastSlowClickAt = 0;
  busy = false;
  setPhase(PHASE.RECOVERY);
  emit("overload:recovered", {
    overloads: state.overloads,
    humanity: state.humanity,
  });

  if (state.humanity <= 14) {
    window.setTimeout(() => {
      if (!initialized || state.humanity > 14) return;
      const rage = getRageSnapshot();
      if (rage.stage === "meltdown" || rage.busy) return;
      setRage(90);
    }, 900);
  }

  window.setTimeout(() => {
    if (!initialized) return;
    if (performance.now() >= slowUntil - 20) {
      slowUntil = 0;
      setPhase(PHASE.IDLE);
    }
  }, 10000);
}

/* --------------------------------------------------------------------------
   Slow mode
   -------------------------------------------------------------------------- */

function showSlowDown(event) {
  if (!slowEl) {
    slowEl = document.createElement("span");
    slowEl.className = "cw-overload-slow";
    slowEl.dataset.cwUi = "overload";
    slowEl.dataset.overload = "ignore";
    document.body.appendChild(slowEl);
  }
  slowEl.textContent = copy.overload.slowDown;
  slowEl.style.left = `${Math.min(window.innerWidth - 90, (event.clientX ?? window.innerWidth / 2) + 14)}px`;
  slowEl.style.top = `${Math.min(window.innerHeight - 30, (event.clientY ?? window.innerHeight / 2) + 14)}px`;
  slowEl.classList.add("is-visible");
  if (slowTimer) window.clearTimeout(slowTimer);
  slowTimer = window.setTimeout(() => slowEl?.classList.remove("is-visible"), 760);
}

function slowExempt(target) {
  return Boolean(
    target?.closest?.(
      '[data-overload="ignore"], [data-mute], .cw-rick, .cw-cookie, .cw-catapult, .cw-rage-ui, .cw-overload-layer',
    ),
  );
}

function onClickSlow(event) {
  if (performance.now() >= slowUntil) return;
  if (event.detail === 0) return; // keyboard activation stays legal
  if (slowExempt(event.target)) return;

  const now = performance.now();
  if (now - lastSlowClickAt < 800) {
    event.preventDefault();
    event.stopImmediatePropagation();
    showSlowDown(event);
    return;
  }
  lastSlowClickAt = now;
}

/* --------------------------------------------------------------------------
   Debug panel
   -------------------------------------------------------------------------- */

function mountDebug() {
  if (document.querySelector(".cw-overload-debug")) return;
  const el = document.createElement("div");
  el.className = "cw-overload-debug";
  el.dataset.overload = "ignore";
  el.dataset.cwUi = "overload";
  el.innerHTML = `
    <span>OVERLOAD DEBUG</span>
    <button type="button" data-overload-force>FORCE OVERLOAD</button>
    <button type="button" data-overload-plus>SET LOAD +25</button>
    <button type="button" data-overload-zero>RESET LOAD</button>`;
  document.body.appendChild(el);
  el.addEventListener("click", (event) => {
    if (event.target.closest("[data-overload-force]")) forceOverload();
    else if (event.target.closest("[data-overload-plus]")) addLoad(25);
    else if (event.target.closest("[data-overload-zero]")) {
      load = 0;
      renderGauge(true);
      updatePhase();
    }
  });
}

/* --------------------------------------------------------------------------
   Hand-driven loaders + ad dragging
   -------------------------------------------------------------------------- */

const LOADER_SELECTOR =
  '[aria-busy="true"], [role="progressbar"]:not([data-install-bar]), .eye__ring, .s6-blades, .progress-fill, .humanity__fill, .cw-overload-error__rail i, .cw-rage-restore__bar i';

let loaderDrag = null;

function loaderAngle(event, rect) {
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  return (Math.atan2(event.clientY - cy, event.clientX - cx) * 180) / Math.PI;
}

function onLoaderPointerDown(event) {
  if (event.target?.closest?.("[data-install-bar], .s6-rail")) return;
  const el = event.target?.closest?.(LOADER_SELECTOR);
  if (!el || event.button !== undefined && event.button !== 0) return;
  if (event.target?.closest?.(".cw-overload-popup")) return;

  const rect = el.getBoundingClientRect();
  loaderDrag = {
    el,
    id: event.pointerId,
    lastAngle: loaderAngle(event, rect),
    total: 0,
  };
  el.classList.add("is-hand-spinning");
  try {
    el.setPointerCapture?.(event.pointerId);
  } catch {
    // Pointer capture is an enhancement.
  }
  event.preventDefault();
}

function onLoaderPointerMove(event) {
  if (!loaderDrag || loaderDrag.id !== event.pointerId) return;
  const rect = loaderDrag.el.getBoundingClientRect();
  const angle = loaderAngle(event, rect);
  let delta = angle - loaderDrag.lastAngle;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  loaderDrag.total += delta;
  loaderDrag.lastAngle = angle;
  loaderDrag.el.style.transform = `rotate(${loaderDrag.total}deg)`;
  event.preventDefault();
}

function onLoaderPointerUp(event) {
  if (!loaderDrag || loaderDrag.id !== event.pointerId) return;
  loaderDrag.el.classList.remove("is-hand-spinning");
  loaderDrag = null;
}

/* --------------------------------------------------------------------------
   Lifecycle
   -------------------------------------------------------------------------- */

export function initOverload() {
  if (initialized) return;
  initialized = true;
  maxedAnnounced = false;
  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("click", onClickSlow, true);
  document.addEventListener("pointerdown", onLoaderPointerDown, true);
  document.addEventListener("pointermove", onLoaderPointerMove);
  document.addEventListener("pointerup", onLoaderPointerUp);
  document.addEventListener("pointercancel", onLoaderPointerUp);
  on("reset", resetOverload);
  ensureLayer();
  renderGauge(true);
  raf = window.requestAnimationFrame(tick);
  scheduleAdware();
  if (infoTimer) window.clearInterval(infoTimer);
  infoTimer = window.setInterval(() => {
    if (initialized) spawnInfo();
  }, 4500);

  if (new URLSearchParams(window.location.search).get("debug") === "1") {
    mountDebug();
  }
}

export function resetOverload() {
  sequenceToken += 1;
  memoryTween?.kill();
  memoryTween = null;
  if (lockKeyHandler) window.removeEventListener("keydown", lockKeyHandler, true);
  lockKeyHandler = null;
  lockEl?.remove();
  lockEl = null;
  crashEl?.remove();
  crashEl = null;
  if (appEls.length) gsap.set(appEls, { clearProps: "transform" });
  appEls = [];

  clearPopups();
  clearDebris();
  stopWarningChat();
  stopStress();
  clearDecayBoost();
  if (!initialized) {
    if (infoTimer) window.clearInterval(infoTimer);
    infoTimer = 0;
  }
  setCursorLag(false);
  document.body.classList.remove("is-overloading");
  document.querySelector(".mascot")?.classList.remove("is-sweating");

  if (slowTimer) window.clearTimeout(slowTimer);
  slowTimer = 0;
  slowEl?.classList.remove("is-visible");

  load = 0;
  lastRendered = -1;
  busy = false;
  slowUntil = 0;
  lastSlowClickAt = 0;
  lastPopupAt = 0;
  maxedAnnounced = false;
  phase = PHASE.IDLE;
  emitPhase(PHASE.IDLE);
  renderGauge(true);
  scheduleAdware();
}

export function destroyOverload() {
  if (!initialized) return;
  initialized = false;
  document.removeEventListener("pointerdown", onPointerDown, true);
  document.removeEventListener("click", onClickSlow, true);
  document.removeEventListener("pointerdown", onLoaderPointerDown, true);
  document.removeEventListener("pointermove", onLoaderPointerMove);
  document.removeEventListener("pointerup", onLoaderPointerUp);
  document.removeEventListener("pointercancel", onLoaderPointerUp);
  if (raf) window.cancelAnimationFrame(raf);
  raf = 0;
  lastFrame = 0;
  if (infoTimer) window.clearInterval(infoTimer);
  infoTimer = 0;
  resetOverload();
  layer?.remove();
  layer = null;
  slowEl?.remove();
  slowEl = null;
}
