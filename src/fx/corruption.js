import { on, state } from "../state.js";

/**
 * Corruption levels:
 *   0 → stable      (humanity >= 66)
 *   1 → compromised (humanity < 66)
 *   2 → deprecated  (humanity < 33)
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

let initialized = false;
let unsubscribe = null;

export function corruptionLevel(humanity = state.humanity) {
  if (humanity < 33) return 2;
  if (humanity < 66) return 1;
  return 0;
}

export function applyCorruption(humanity = state.humanity) {
  const level = String(corruptionLevel(humanity));
  if (document.body.dataset.c !== level) document.body.dataset.c = level;
  return level;
}

function ensureDefs() {
  if (document.querySelector(".cw-defs")) return;
  document.body.insertAdjacentHTML("beforeend", SVG_DEFS);
  const noise = document.querySelector("#cw-displace feTurbulence animate");
  const soft = document.querySelector("#cw-displace-soft feTurbulence animate");
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    noise?.remove();
    soft?.remove();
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

export function initCorruption() {
  if (initialized) return;
  ensureDefs();
  ensureMarkers();
  applyCorruption();
  unsubscribe = on("humanity", ({ humanity }) => applyCorruption(humanity));
  initialized = true;
}

export function destroyCorruption() {
  unsubscribe?.();
  unsubscribe = null;
  initialized = false;
}
