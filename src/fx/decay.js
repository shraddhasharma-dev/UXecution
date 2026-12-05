import { gsap } from "gsap";
import { copy, pick } from "../copy.js";
import { on, state } from "../state.js";
import { bodyFromElement } from "./physics.js";
import { glitchPulse, prefersReducedMotion, scrambleText } from "./text.js";

/**
 * CONTINUOUS DECAY ENGINE
 *
 * decay = 1 - humanity / 100.
 *
 * A self-rescheduling tick grows more frequent as decay rises and applies
 * weighted, short-lived effects to elements registered with data-decay.
 * body[data-c] remains a coarse CSS tier; --decay is the continuous value.
 *
 * Guardrails:
 *  - data-decay="critical" (and every interactive control) only wobbles.
 *  - max 3 simultaneous effects, no effect faster than 3 flashes/sec.
 *  - effects skip while a cookie/catapult interaction owns the screen.
 *  - prefers-reduced-motion: static decay only.
 */

const SVG_DEFS = `
<svg class="cw-defs" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <filter id="cw-displace" x="-8%" y="-8%" width="116%" height="116%">
      <feTurbulence type="fractalNoise" baseFrequency="0.012 0.055" numOctaves="2" seed="4" result="noise">
        <animate attributeName="seed" from="1" to="9" dur="9s" repeatCount="indefinite" />
      </feTurbulence>
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.1" xChannelSelector="R" yChannelSelector="G" />
    </filter>
    <filter id="cw-displace-soft" x="-6%" y="-6%" width="112%" height="112%">
      <feTurbulence type="fractalNoise" baseFrequency="0.02 0.09" numOctaves="1" seed="2" result="noise">
        <animate attributeName="seed" from="3" to="7" dur="12s" repeatCount="indefinite" />
      </feTurbulence>
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.2" xChannelSelector="R" yChannelSelector="G" />
    </filter>
  </defs>
</svg>`;

const MARKERS = [
  { className: "ghost-marker--a", label: "FIX THIS" },
  { className: "ghost-marker--b", label: "CLICK HERE →" },
  { className: "ghost-marker--c", label: "404 // NOTHING" },
];

const AUTO_TEXT =
  "p, li, h1, h2, h3, h4, .kicker, .screen__pct, .screen__blurb, .screen__title, .mono, .tell, .status-pill, .s2-label, .s3-clause-body, .hud__wordmark, .hud__badge, .site-footer__legal > span";
const AUTO_CONTAINER =
  ".screen__panel, .panel, .hud__brand, .site-footer__inner, .progress-rail, .humanity__bar, .s2-card, .s3-doc";
const AUTO_FALL =
  "p, li, .kicker, .screen__pct, .mono, .tell, .status-pill, .s2-label, .s3-clause-body, .hud__badge";

const MAX_ACTIVE = 3;
const MAX_FALLEN = 8;
const TICK_MAX = 8000;
const TICK_MIN = 800;

let initialized = false;
let decay = 0;
let baseDecay = 0;
let decayBoost = 0;
let reduced = false;
let timer = 0;
let active = new Map();
let scars = [];
let fallen = new Set();
let busy = new Map();
let scanned = new WeakSet();
let originalText = new WeakMap();
let cursorLag = null;
let unsubs = [];

const rand = (min, max) => min + Math.random() * (max - min);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function ensureDefs() {
  if (document.querySelector(".cw-defs")) return;
  document.body.insertAdjacentHTML("beforeend", SVG_DEFS);
  if (reduced) {
    document.querySelectorAll(".cw-defs animate").forEach((node) => node.remove());
  }
}

function ensureMarkers() {
  if (document.querySelector(".ghost-marker")) return;
  for (const marker of MARKERS) {
    const el = document.createElement("div");
    el.className = `ghost-marker ${marker.className}`;
    el.textContent = marker.label;
    el.setAttribute("aria-hidden", "true");
    document.body.appendChild(el);
  }
}

export function decayValue(humanity = state.humanity) {
  return clamp(1 - Number(humanity) / 100, 0, 1);
}

export function getDecay() {
  return decay;
}

export function getScars() {
  return scars.map((scar) => scar.type);
}

export function applyDecay(humanity = state.humanity) {
  baseDecay = decayValue(humanity);
  decay = clamp(baseDecay + decayBoost, 0, 1);
  document.body.style.setProperty("--decay", decay.toFixed(3));
  document.body.dataset.decayValue = decay.toFixed(2);
  const coarse = decay < 0.25 ? "0" : decay < 0.5 ? "1" : "2";
  if (document.body.dataset.c !== coarse) document.body.dataset.c = coarse;
  return decay;
}

/** Temporarily raise the effective decay (used by the Overload stress phase). */
export function boostDecay(amount = 0) {
  decayBoost = clamp(Number(amount) || 0, 0, 1);
  applyDecay(state.humanity);
  schedule();
  return decay;
}

export function clearDecayBoost() {
  return boostDecay(0);
}

export function getDecayBoost() {
  return decayBoost;
}

function schedule() {
  if (timer) window.clearTimeout(timer);
  timer = 0;
  if (!initialized || reduced) return;
  const interval = Math.max(TICK_MIN, TICK_MAX - (TICK_MAX - TICK_MIN) * decay);
  timer = window.setTimeout(tick, interval);
}

function interactionPaused() {
  return Boolean(
    document.querySelector(".cw-cookie, .cw-catapult, .cw-rick") ||
      document.body.classList.contains("cw-rick-open"),
  );
}

function tick() {
  timer = 0;
  if (!initialized) return;
  if (document.hidden || interactionPaused()) {
    schedule();
    return;
  }
  if (decay < 0.25 && Math.random() > 0.18 + decay * 3) {
    schedule();
    return;
  }
  if (active.size < MAX_ACTIVE) {
    runEffect(chooseEffect());
  }
  schedule();
}

function chooseEffect() {
  const tier = decay < 0.25 ? 0 : decay < 0.5 ? 1 : decay < 0.75 ? 2 : 3;
  const weights = [
    { id: "glitch", w: 0.7 },
    { id: "strip", w: 0.16 },
    { id: "drift", w: 0.14 },
  ];
  if (tier === 1) {
    weights.push(
      { id: "strip", w: 0.34 },
      { id: "glitch", w: 0.3 },
      { id: "drift", w: 0.36 },
    );
  } else if (tier === 2) {
    weights.push(
      { id: "fall", w: 0.16 },
      { id: "text", w: 0.22 },
      { id: "strip", w: 0.14 },
      { id: "glitch", w: 0.15 },
      { id: "drift", w: 0.11 },
      { id: "slice", w: 0.11 },
      { id: "layout", w: 0.06 },
      { id: "color", w: 0.05 },
    );
  } else if (tier === 3) {
    weights.push(
      { id: "fall", w: 0.14 },
      { id: "text", w: 0.18 },
      { id: "glitch", w: 0.15 },
      { id: "strip", w: 0.1 },
      { id: "drift", w: 0.1 },
      { id: "slice", w: 0.1 },
      { id: "layout", w: 0.1 },
      { id: "color", w: 0.08 },
      { id: "cursor", w: 0.05 },
    );
  }

  const total = weights.reduce((sum, item) => sum + item.w, 0);
  let roll = Math.random() * total;
  for (const item of weights) {
    roll -= item.w;
    if (roll <= 0) return item.id;
  }
  return "glitch";
}

function runEffect(id) {
  if (active.size >= MAX_ACTIVE) return;
  switch (id) {
    case "strip":
      return effectStrip();
    case "drift":
      return effectDrift();
    case "fall":
      return effectFall();
    case "text":
      return effectText();
    case "slice":
      return effectSlice();
    case "layout":
      return effectLayout();
    case "color":
      return effectColor();
    case "cursor":
      return effectCursor();
    default:
      return effectGlitch();
  }
}

function isCritical(el) {
  if (!el || el.nodeType !== 1) return true;
  if (el.dataset.decay === "critical" || el.closest('[data-decay="critical"]')) return true;
  if (
    el.closest(
      "button, a[href], input, select, textarea, [role='button'], [contenteditable='true'], [tabindex]:not([tabindex='-1'])",
    )
  ) {
    return true;
  }
  return Boolean(
    el.closest(
      ".hud__nav, .mascot, .cw-rage-ui, .cw-cookie, .cw-catapult, .cw-rick, .toast-stack, .cw-hostile-ui",
    ),
  );
}

function isVisible(el) {
  if (!el?.isConnected) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 2 && rect.height > 2;
}

function reserve(el) {
  if (!el || busy.has(el)) return false;
  busy.set(el, 1);
  return true;
}

function release(el) {
  busy.delete(el);
}

function trackEffect(cleanup, duration) {
  const id = Symbol("decay-effect");
  active.set(id, cleanup);
  window.setTimeout(() => {
    if (active.get(id) !== cleanup) return;
    active.delete(id);
    try {
      cleanup();
    } catch {
      // A dying effect must never take down the portal.
    }
  }, Math.max(120, duration));
  return id;
}

function pool(kind, selector = "[data-decay]") {
  return [...document.querySelectorAll(selector)].filter((el) => {
    if (!isVisible(el) || busy.has(el)) return false;
    if (kind && el.dataset.decay !== kind) return false;
    return true;
  });
}

function pickTarget(kind) {
  const exact = pool(kind);
  if (exact.length) return pick(exact);
  const any = pool(null);
  return any.length ? pick(any) : null;
}

function wobble(el, strength = 1) {
  if (!el || reduced) return;
  gsap.fromTo(
    el,
    { x: 0, y: 0, rotation: 0 },
    {
      x: rand(-2, 2) * strength,
      y: rand(-1, 1) * strength,
      rotation: rand(-1.4, 1.4) * strength,
      duration: 0.12,
      yoyo: true,
      repeat: 3,
      ease: "sine.inOut",
      overwrite: "auto",
      onComplete: () => gsap.set(el, { x: 0, y: 0, rotation: 0, clearProps: "x,y,rotation" }),
    },
  );
}

function effectStrip() {
  const el = pickTarget("strip");
  if (!el || !reserve(el)) return;
  if (isCritical(el)) {
    release(el);
    wobble(el);
    return;
  }

  el.classList.add("unstyled");
  const permanent = decay > 0.55 && Math.random() < 0.5 + decay * 0.3;
  if (permanent) {
    addScar(el, "strip", () => el.classList.remove("unstyled"), el);
    trackEffect(() => {}, 160);
    return;
  }

  trackEffect(() => {
    el.classList.remove("unstyled");
    release(el);
  }, rand(650, 1500));
}

function effectGlitch() {
  const el = pickTarget("glitch") || pickTarget(null);
  if (!el || !reserve(el)) return;
  if (isCritical(el)) {
    release(el);
    wobble(el);
    return;
  }

  el.classList.add("decay-rgb");
  glitchPulse(el, { distance: 2 + decay * 5, repeat: 2, duration: 0.24 });

  const textEl = textTarget(el);
  let original = null;
  if (textEl && !isCritical(textEl) && Math.random() < 0.55) {
    original = textEl.textContent;
    scrambleText(textEl, glitchString(original), { duration: 0.22 });
  }

  trackEffect(() => {
    el.classList.remove("decay-rgb");
    if (textEl && original != null) textEl.textContent = original;
    gsap.set(el, { x: 0, y: 0, clearProps: "x,y" });
    release(el);
  }, rand(380, 760));
}

function effectDrift() {
  const el = pickTarget("drift") || pickTarget(null);
  if (!el || !reserve(el)) return;
  if (isCritical(el)) {
    release(el);
    wobble(el, 0.6);
    return;
  }

  const tween = gsap.to(el, {
    x: rand(-7, 7),
    y: rand(-4, 4),
    rotation: rand(-1.6, 1.6),
    duration: rand(1.1, 2),
    yoyo: true,
    repeat: 1,
    ease: "sine.inOut",
    overwrite: "auto",
  });

  trackEffect(() => {
    tween.kill();
    gsap.set(el, { x: 0, y: 0, rotation: 0, clearProps: "x,y,rotation" });
    release(el);
  }, 2600);
}

function effectText() {
  const el = pickTarget("text") || pickTarget(null);
  if (!el || !reserve(el)) return;
  const textEl = textTarget(el);
  if (!textEl || isCritical(textEl)) {
    release(el);
    wobble(el);
    return;
  }

  const original = originalText.get(textEl) ?? textEl.textContent;
  originalText.set(textEl, original);
  const useBrainrot = decay > 0.58 && Math.random() < 0.45;
  const replacement = useBrainrot ? pick(copy.decay.brainrot) : typoString(original);
  textEl.textContent = replacement;
  textEl.classList.add("decay-text");

  const permanent = decay > 0.62 && Math.random() < 0.28;
  if (permanent) {
    addScar(
      textEl,
      useBrainrot ? "brainrot" : "text",
      () => {
        textEl.textContent = original;
        textEl.classList.remove("decay-text");
      },
      el,
    );
    trackEffect(() => {}, 160);
    return;
  }

  trackEffect(() => {
    textEl.textContent = original;
    textEl.classList.remove("decay-text");
    release(el);
  }, rand(1400, 3000));
}

function effectFall() {
  const el = pickTarget("fall") || pickTarget(null);
  if (!el || !reserve(el)) return;
  if (isCritical(el) || fallen.size >= MAX_FALLEN || !isFallSafe(el)) {
    release(el);
    wobble(el, 0.7);
    return;
  }

  const body = bodyFromElement(el, {
    vx: rand(-2.4, 2.4),
    vy: rand(-2.6, 0.2),
    angularVelocity: rand(-0.2, 0.2),
    frictionAir: 0.012,
    restitution: 0.28,
    removeOnExit: false,
    zIndex: 80 + fallen.size,
    label: "decay-debris",
  });

  if (!body) {
    release(el);
    wobble(el, 0.7);
    return;
  }

  fallen.add(el);
  el.classList.add("decay-fallen");
  trackEffect(() => {}, 120);
}

function effectSlice() {
  const el = pickTarget("slice") || pickTarget(null);
  if (!el || !reserve(el)) return;
  if (isCritical(el)) {
    release(el);
    wobble(el);
    return;
  }

  const rect = el.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) {
    release(el);
    return;
  }
  const clone = el.cloneNode(true);
  clone.removeAttribute("id");
  clone.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
  clone.setAttribute("aria-hidden", "true");
  clone.classList.add("decay-slice-clone");
  const top = rand(0, 65);
  const height = rand(8, 32);
  Object.assign(clone.style, {
    position: "fixed",
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    margin: "0",
    pointerEvents: "none",
    zIndex: "120",
    clipPath: `inset(${top}% 0 ${Math.max(0, 100 - top - height)}% 0)`,
    opacity: "0.72",
  });
  document.body.appendChild(clone);
  const tween = gsap.fromTo(
    clone,
    { x: 0, opacity: 0.72 },
    { x: rand(-18, 18), opacity: 0, duration: rand(0.18, 0.36), ease: "steps(3)" },
  );

  trackEffect(() => {
    tween.kill();
    clone.remove();
    release(el);
  }, 420);
}

function effectLayout() {
  const el = pickTarget("layout") || pickTarget(null);
  if (!el || !reserve(el)) return;
  if (isCritical(el)) {
    release(el);
    wobble(el);
    return;
  }

  const rect = el.getBoundingClientRect();
  const clone = el.cloneNode(true);
  clone.removeAttribute("id");
  clone.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
  clone.setAttribute("aria-hidden", "true");
  clone.classList.add("decay-layout-clone");
  Object.assign(clone.style, {
    position: "fixed",
    left: `${rect.left + rand(-14, 14)}px`,
    top: `${rect.top + rand(-9, 9)}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    margin: "0",
    pointerEvents: "none",
    zIndex: "118",
    opacity: "0.38",
  });
  document.body.appendChild(clone);
  el.classList.add("decay-border");

  const missing = document.createElement("span");
  missing.className = "decay-missing";
  missing.textContent = copy.decay.missing;
  missing.style.left = `${rect.left + rect.width / 2}px`;
  missing.style.top = `${rect.top + rect.height / 2}px`;
  document.body.appendChild(missing);

  const tween = gsap.to(clone, { x: rand(-8, 8), y: rand(-6, 6), opacity: 0, duration: 0.6 });

  trackEffect(() => {
    tween.kill();
    clone.remove();
    missing.remove();
    el.classList.remove("decay-border");
    release(el);
  }, 720);
}

function effectColor() {
  const el = pickTarget("color") || pickTarget(null);
  if (!el || !reserve(el)) return;
  if (isCritical(el)) {
    release(el);
    wobble(el);
    return;
  }

  const rect = el.getBoundingClientRect();
  el.classList.add("decay-color");
  const pixels = [];
  for (let i = 0; i < 5; i += 1) {
    const px = document.createElement("span");
    px.className = "decay-deadpixel";
    px.style.left = `${rect.left + rand(0, rect.width)}px`;
    px.style.top = `${rect.top + rand(0, rect.height)}px`;
    px.style.background = pick(["#00e5ff", "#e1007f", "#e2f934"]);
    document.body.appendChild(px);
    pixels.push(px);
  }

  const invert = window.setTimeout(() => el.classList.add("decay-invert"), 40);
  const uninvert = window.setTimeout(() => el.classList.remove("decay-invert"), 120);

  trackEffect(() => {
    window.clearTimeout(invert);
    window.clearTimeout(uninvert);
    el.classList.remove("decay-color", "decay-invert");
    pixels.forEach((px) => px.remove());
    release(el);
  }, 760);
}

function createLagCursor() {
  const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  const ghost = { ...target };
  const dot = document.createElement("span");
  const trail = document.createElement("span");
  dot.className = "decay-cursor";
  trail.className = "decay-cursor decay-cursor--ghost";
  document.body.append(dot, trail);

  const onMove = (event) => {
    target.x = event.clientX;
    target.y = event.clientY;
  };
  window.addEventListener("pointermove", onMove, { passive: true });

  let raf = 0;
  const loop = () => {
    ghost.x += (target.x - ghost.x) * 0.08;
    ghost.y += (target.y - ghost.y) * 0.08;
    dot.style.transform = `translate3d(${target.x}px, ${target.y}px, 0)`;
    trail.style.transform = `translate3d(${ghost.x}px, ${ghost.y}px, 0)`;
    raf = window.requestAnimationFrame(loop);
  };
  raf = window.requestAnimationFrame(loop);

  return () => {
    window.cancelAnimationFrame(raf);
    window.removeEventListener("pointermove", onMove);
    dot.remove();
    trail.remove();
  };
}

function ensureLagCursor(source) {
  if (reduced || prefersReducedMotion()) return;
  if (!cursorLag) {
    cursorLag = { cleanup: createLagCursor(), forced: false, effect: false };
  }
  cursorLag[source] = true;
}

function releaseLagCursor(source) {
  if (!cursorLag) return;
  cursorLag[source] = false;
  if (cursorLag.forced || cursorLag.effect) return;
  cursorLag.cleanup();
  cursorLag = null;
}

/** Persistent cursor lag used by Overload. */
export function setCursorLag(enabled) {
  if (enabled) ensureLagCursor("forced");
  else releaseLagCursor("forced");
}

function effectCursor() {
  if (reduced || decay < 0.45) return;
  ensureLagCursor("effect");
  trackEffect(() => releaseLagCursor("effect"), 2400);
}

function textTarget(el) {
  if (!el) return null;
  if (el.children.length === 0 && el.textContent.trim()) return el;
  const child = [...el.children].find(
    (node) => node.children.length === 0 && node.textContent.trim().length > 2,
  );
  return child || null;
}

function typoString(text) {
  const value = String(text || "");
  if (value.length < 4) return pick(copy.decay.typos);
  const index = Math.floor(Math.random() * (value.length - 1));
  const chars = value.split("");
  [chars[index], chars[index + 1]] = [chars[index + 1], chars[index]];
  return chars.join("");
}

function glitchString(text) {
  const glyphs = "!<>-_/[]{}—=+*^?#";
  return [...String(text)]
    .map((ch) => (ch === " " ? " " : Math.random() < 0.35 ? pick([...glyphs]) : ch))
    .join("");
}

function isFallSafe(el) {
  if (!el || el === document.body || el === document.documentElement) return false;
  if (el.querySelector?.("button, a[href], input, select, textarea, [role='button']")) return false;
  return el.matches?.(AUTO_FALL) || el.childElementCount <= 1;
}

function addScar(el, type, restore, busyEl = el) {
  scars.push({ el, type, restore, busyEl });
  el.dataset.decayScar = type;
}

export function healScars(fraction = 0.5) {
  const count = Math.ceil(scars.length * clamp(fraction, 0, 1));
  for (let i = 0; i < count; i += 1) {
    const index = Math.floor(Math.random() * scars.length);
    const [scar] = scars.splice(index, 1);
    if (!scar) continue;
    try {
      scar.restore?.();
    } catch {
      // Healing is best-effort.
    }
    scar.el?.removeAttribute?.("data-decay-scar");
    if (scar.busyEl) busy.delete(scar.busyEl);
  }
}

function clearEffects() {
  for (const cleanup of [...active.values()]) {
    try {
      cleanup();
    } catch {
      // Ignore.
    }
  }
  active.clear();
  releaseLagCursor("effect");
  releaseLagCursor("forced");
}

function resetDecay() {
  if (timer) window.clearTimeout(timer);
  timer = 0;
  clearEffects();
  scars.forEach((scar) => {
    try {
      scar.restore?.();
    } catch {
      // Ignore.
    }
    scar.el?.removeAttribute?.("data-decay-scar");
  });
  scars = [];
  fallen.clear();
  busy.clear();
  document.querySelectorAll(".decay-slice-clone, .decay-layout-clone, .decay-missing, .decay-deadpixel, .decay-cursor").forEach((el) => el.remove());
  decayBoost = 0;
  applyDecay(100);
  schedule();
}

export function scanDecay(root = document) {
  if (!root || root.nodeType !== 1 && root.nodeType !== 9) return 0;
  let added = 0;
  const limit = 34;

  root
    .querySelectorAll?.(
      "button, a[href], input, select, textarea, [role='button'], [contenteditable='true']",
    )
    .forEach((el) => {
      if (!el.dataset.decay) el.dataset.decay = "critical";
    });

  const skip = (el) =>
    !el ||
    scanned.has(el) ||
    el.dataset.decay ||
    el.closest(".cw-cookie, .cw-catapult, .cw-rick, .cw-rage-ui, .mascot, .toast-stack");

  for (const el of root.querySelectorAll?.(AUTO_TEXT) || []) {
    if (added >= limit) break;
    if (skip(el) || !isVisible(el)) continue;
    if (el.children.length > 0 && !el.matches("p, li")) continue;
    if (el.textContent.trim().length < 3) continue;
    const values = ["text", "strip", "glitch", "drift", "text", "fall"];
    el.dataset.decay = values[added % values.length];
    scanned.add(el);
    added += 1;
  }

  for (const el of root.querySelectorAll?.(AUTO_CONTAINER) || []) {
    if (added >= limit) break;
    if (skip(el) || !isVisible(el)) continue;
    el.dataset.decay = added % 3 === 0 ? "glitch" : "drift";
    scanned.add(el);
    added += 1;
  }

  for (const el of root.querySelectorAll?.("[data-decay]") || []) {
    scanned.add(el);
  }

  return added;
}

function onHumanity({ humanity }) {
  applyDecay(humanity);
  schedule();
}

function onHeal(event) {
  healScars(event.detail?.fraction ?? 0.5);
}

export function initDecay() {
  if (initialized) return;
  initialized = true;
  reduced = prefersReducedMotion();
  ensureDefs();
  ensureMarkers();
  applyDecay(state.humanity);
  scanDecay(document.body);
  unsubs.push(on("humanity", onHumanity), on("reset", resetDecay));
  window.addEventListener("cw:decay-heal", onHeal);
  schedule();
}

export function destroyDecay() {
  if (!initialized) return;
  initialized = false;
  if (timer) window.clearTimeout(timer);
  timer = 0;
  clearEffects();
  unsubs.forEach((unsubscribe) => unsubscribe());
  unsubs = [];
  window.removeEventListener("cw:decay-heal", onHeal);
}

export function forceDecayTick() {
  if (active.size < MAX_ACTIVE) runEffect(chooseEffect());
}

export default {
  init: initDecay,
  destroy: destroyDecay,
  scan: scanDecay,
  apply: applyDecay,
  value: getDecay,
  scars: getScars,
  heal: healScars,
  tick: forceDecayTick,
};
