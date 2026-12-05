import { gsap } from "gsap";
import { getDecay } from "./decay.js";
import { getRageSnapshot } from "../mascot/rage.js";
import { prefersReducedMotion } from "./text.js";

/**
 * Ambient full-screen glitches.
 *
 * These are the same torn-band veils used by the Launch swap and rage effects,
 * but scheduled across the whole flow. The interval tightens as decay and rage
 * rise, and screen changes have a chance to tear immediately.
 */

const MIN_INTERVAL = 5200;
const MAX_INTERVAL = 18000;
const MIN_GAP = 3200;

let initialized = false;
let timer = 0;
let lastAt = 0;
let activeVeil = null;

const rand = (min, max) => min + Math.random() * (max - min);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function makeVeil() {
  const veil = document.createElement("div");
  veil.className = "cw-glitch-veil";
  veil.setAttribute("aria-hidden", "true");

  for (let i = 0; i < 6; i += 1) {
    const band = document.createElement("i");
    band.style.top = `${Math.random() * 100}%`;
    band.style.height = `${2 + Math.random() * 14}px`;
    band.style.background =
      i % 2
        ? "linear-gradient(90deg, transparent, rgba(255,45,149,0.75), transparent)"
        : "linear-gradient(90deg, transparent, rgba(0,229,255,0.8), transparent)";
    band.style.animationDelay = `${Math.random() * 90}ms`;
    veil.appendChild(band);
  }
  return veil;
}

export function triggerFlowGlitch({ force = false } = {}) {
  if (!initialized || prefersReducedMotion()) return false;
  const now = performance.now();
  if (!force && now - lastAt < MIN_GAP) return false;
  if (activeVeil?.isConnected) return false;
  if (document.querySelector(".cw-glitch-veil")) return false;

  lastAt = now;
  const veil = makeVeil();
  activeVeil = veil;
  document.body.appendChild(veil);

  const screen = document.getElementById("screen");
  if (screen && !prefersReducedMotion()) {
    gsap.fromTo(
      screen,
      { x: 0 },
      {
        x: rand(-7, 7),
        duration: 0.05,
        repeat: 5,
        yoyo: true,
        ease: "steps(2)",
        clearProps: "x",
      },
    );
  }

  window.setTimeout(() => {
    veil.remove();
    if (activeVeil === veil) activeVeil = null;
  }, 720);
  return true;
}

function schedule() {
  if (!initialized) return;
  if (timer) window.clearTimeout(timer);
  timer = 0;
  if (prefersReducedMotion()) return;

  const decay = getDecay();
  const rage = (getRageSnapshot()?.rage || 0) / 100;
  const base = 15000 - 7600 * decay - 2600 * rage;
  const interval = clamp(base + rand(-2200, 2200), MIN_INTERVAL, MAX_INTERVAL);
  timer = window.setTimeout(() => {
    triggerFlowGlitch();
    schedule();
  }, interval);
}

export function initFlowGlitch() {
  if (initialized) return;
  initialized = true;
  window.addEventListener("cw:rage-change", schedule);
  schedule();
}

export function destroyFlowGlitch() {
  initialized = false;
  if (timer) window.clearTimeout(timer);
  timer = 0;
  activeVeil?.remove();
  activeVeil = null;
  window.removeEventListener("cw:rage-change", schedule);
}

export default {
  init: initFlowGlitch,
  trigger: triggerFlowGlitch,
  destroy: destroyFlowGlitch,
};
