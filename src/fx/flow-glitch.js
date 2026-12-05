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

const MIN_INTERVAL = 2600;
const MAX_INTERVAL = 9500;
const MIN_GAP = 1800;

let initialized = false;
let timer = 0;
let lastAt = 0;
let activeVeil = null;

const rand = (min, max) => min + Math.random() * (max - min);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function makeVeil() {
  const veil = document.createElement("div");
  veil.className = "cw-glitch-veil cw-glitch-veil--flow";
  veil.setAttribute("aria-hidden", "true");

  for (let i = 0; i < 9; i += 1) {
    const band = document.createElement("i");
    band.style.top = `${Math.random() * 100}%`;
    band.style.height = `${3 + Math.random() * 22}px`;
    band.style.background =
      i % 3 === 0
        ? "linear-gradient(90deg, transparent, rgba(180,80,255,0.95), rgba(255,45,149,0.75), transparent)"
        : i % 2
          ? "linear-gradient(90deg, transparent, rgba(255,45,149,0.92), transparent)"
          : "linear-gradient(90deg, transparent, rgba(0,229,255,0.72), transparent)";
    band.style.animationDelay = `${Math.random() * 120}ms`;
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
      { x: 0, filter: "none" },
      {
        x: rand(-11, 11),
        filter: "hue-rotate(35deg) saturate(1.5)",
        duration: 0.055,
        repeat: 6,
        yoyo: true,
        ease: "steps(2)",
        clearProps: "x,filter",
      },
    );
  }

  window.setTimeout(() => {
    veil.remove();
    if (activeVeil === veil) activeVeil = null;
  }, 1000);
  return true;
}

function schedule() {
  if (!initialized) return;
  if (timer) window.clearTimeout(timer);
  timer = 0;
  if (prefersReducedMotion()) return;

  const decay = getDecay();
  const rage = (getRageSnapshot()?.rage || 0) / 100;
  const base = 9000 - 5200 * decay - 1800 * rage;
  const interval = clamp(base + rand(-1600, 1600), MIN_INTERVAL, MAX_INTERVAL);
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
