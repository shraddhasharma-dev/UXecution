import { gsap } from "gsap";
import { copy, pick } from "../copy.js";
import { DeepChrome } from "../mascot.js";
import { pause, resume } from "./pause.js";
import { prefersReducedMotion } from "./text.js";
import { on } from "../state.js";
import { toast } from "../hud.js";

/**
 * RICKROLL OVERLAY
 *
 * A click-only in-page overlay. The YouTube embed is loaded from
 * youtube-nocookie.com with no autoplay and no outbound navigation. The close
 * control dodges twice, then yields. Esc always closes.
 */

let active = null;
let appearances = 0;
let initialized = false;
let typedBuffer = "";
let typedAt = 0;

const MAX = copy.rickroll.maxPerRun;

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function punFor(trigger) {
  const list = copy.rickroll.puns[trigger] || copy.rickroll.puns.giveup;
  return pick(list);
}

function closeActive(reason = "closed") {
  if (!active) return;
  const { el, resolve, keyHandler, cleanup } = active;
  active = null;
  cleanup?.();
  window.removeEventListener("keydown", keyHandler, true);
  document.body.classList.remove("cw-rick-open");
  el?.remove();
  resume("rickroll");
  resolve?.({ result: reason, appearances });
}

export function openRick(options = {}) {
  const trigger = options.trigger || "giveup";

  if (active) return active.promise;
  if (appearances >= MAX) {
    toast(copy.rickroll.maxed, "warn", 4200);
    DeepChrome.say(copy.rickroll.maxed, { duration: 4200, mood: "smug" });
    return Promise.resolve({ skipped: true, appearances });
  }

  appearances += 1;
  const root = document.getElementById("rick-root") || document.body;
  const el = document.createElement("div");
  el.className = "cw-rick";
  el.dataset.cwUi = "rickroll";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-labelledby", "cw-rick-title");
  el.innerHTML = `
    <div class="cw-rick__backdrop" aria-hidden="true"></div>
    <div class="cw-rick__panel">
      <div class="cw-rick__bar">
        <span class="cw-rick__kicker">${copy.rickroll.kicker}</span>
        <span class="cw-rick__count">APPEARANCE ${appearances}/${MAX}</span>
      </div>
      <h2 class="cw-rick__title" id="cw-rick-title">${copy.rickroll.title}</h2>
      <p class="cw-rick__trigger">${copy.rickroll.triggers[trigger] || copy.rickroll.triggers.giveup}</p>
      <div class="cw-rick__media" data-rick-media>
        <iframe
          data-rick-frame
          src="${copy.rickroll.embed}"
          title="${copy.rickroll.embedTitle}"
          loading="lazy"
          referrerpolicy="strict-origin-when-cross-origin"
          allow="autoplay; accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowfullscreen
        ></iframe>
        <button type="button" class="cw-rick__play" data-rick-play>
          <strong>${copy.rickroll.play}</strong>
          <span>${copy.rickroll.playHint}</span>
        </button>
        <div class="cw-rick__fallback" data-rick-fallback hidden>
          <strong>${copy.rickroll.fallbackTitle}</strong>
          <span>${copy.rickroll.fallback}</span>
        </div>
      </div>
      <div class="cw-rick__meta">
        <span>OFFICIAL VIDEO // youtube-nocookie.com</span>
        <span>NO AUTOPLAY // CLICK THE VIDEO TO PLAY // NO LYRICS // NO NAVIGATION</span>
      </div>
      <div class="cw-rick__controls">
        <button type="button" class="cw-rick__close" data-rick-close>${copy.rickroll.muteClose}</button>
        <span class="cw-rick__hint">${copy.rickroll.closeHint}</span>
      </div>
    </div>`;

  document.body.classList.add("cw-rick-open");
  root.appendChild(el);
  pause("rickroll");

  const frame = el.querySelector("[data-rick-frame]");
  const fallback = el.querySelector("[data-rick-fallback]");
  const playButton = el.querySelector("[data-rick-play]");
  const closeButton = el.querySelector("[data-rick-close]");
  let fallbackTimer = 0;
  let loaded = false;
  let dodges = 0;
  let closing = false;

  const showFallback = () => {
    if (loaded || closing) return;
    if (fallback) fallback.hidden = false;
    if (frame) frame.style.display = "none";
  };

  const markLoaded = () => {
    loaded = true;
    if (fallbackTimer) window.clearTimeout(fallbackTimer);
    fallbackTimer = 0;
  };

  frame?.addEventListener("load", markLoaded);
  frame?.addEventListener("error", showFallback, { once: true });
  if (typeof navigator !== "undefined" && navigator.onLine === false) showFallback();
  fallbackTimer = window.setTimeout(showFallback, 12000);

  playButton?.addEventListener("click", () => {
    if (!frame) return;
    playButton.hidden = true;
    if (fallback) fallback.hidden = true;
    if (fallbackTimer) window.clearTimeout(fallbackTimer);
    fallbackTimer = 0;
    loaded = false;
    try {
      const url = new URL(copy.rickroll.embed);
      url.searchParams.set("autoplay", "1");
      frame.src = url.toString();
    } catch {
      frame.src = `${copy.rickroll.embed}&autoplay=1`;
    }
  });

  const dodge = (event) => {
    if (closing) return false;
    if (dodges >= 2) return false;
    event?.preventDefault?.();
    event?.stopPropagation?.();
    dodges += 1;
    if (dodges >= 2) {
      closeButton.textContent = copy.rickroll.closeNow;
      closeButton.classList.add("is-tired");
      return true;
    }
    closeButton.textContent = copy.rickroll.dodged;
    const panel = el.querySelector(".cw-rick__panel")?.getBoundingClientRect();
    const rect = closeButton.getBoundingClientRect();
    if (!panel) return true;
    const maxX = Math.max(12, panel.width - rect.width - 18);
    const maxY = Math.max(12, panel.height - rect.height - 18);
    gsap.to(closeButton, {
      x: clamp(gsap.utils.random(-maxX * 0.36, maxX * 0.36), -maxX * 0.4, maxX * 0.4),
      y: clamp(gsap.utils.random(-maxY * 0.2, maxY * 0.2), -maxY * 0.24, maxY * 0.24),
      duration: prefersReducedMotion() ? 0 : 0.18,
      ease: "power2.out",
      overwrite: "auto",
    });
    toast(copy.rickroll.dodged, "magenta", 2200);
    return true;
  };

  closeButton?.addEventListener("pointerenter", dodge);
  closeButton?.addEventListener("click", (event) => {
    if (dodge(event)) return;
    closeActive("closed");
  });

  const keyHandler = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeActive("esc");
      return;
    }
    if (
      (event.key === "Enter" || event.key === " ") &&
      document.activeElement?.matches?.("[data-rick-close]")
    ) {
      event.preventDefault();
      if (dodges >= 2) closeActive("keyboard");
      else {
        dodge(event);
      }
    }
  };
  window.addEventListener("keydown", keyHandler, true);

  let resolvePromise = null;
  const promise = new Promise((resolve) => {
    resolvePromise = resolve;
  });
  active = {
    el,
    resolve: resolvePromise,
    keyHandler,
    trigger,
    promise,
    cleanup: () => {
      closing = true;
      if (fallbackTimer) window.clearTimeout(fallbackTimer);
      fallbackTimer = 0;
    },
  };

  DeepChrome.say(punFor(trigger), { duration: 5400, mood: "smug" });
  closeButton?.focus({ preventScroll: true });

  return promise;
}

export function isRickOpen() {
  return Boolean(active);
}

export function initRickroll() {
  if (initialized) return;
  initialized = true;

  window.addEventListener("cw:rickroll-open", (event) => {
    openRick(event.detail || {});
  });

  window.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (
      target?.matches?.("input, textarea, select, [contenteditable='true'], [contenteditable='']")
    ) {
      return;
    }
    if (!event.key || event.key.length !== 1) return;
    const now = performance.now();
    if (now - typedAt > 1600) typedBuffer = "";
    typedAt = now;
    typedBuffer = (typedBuffer + event.key.toLowerCase()).slice(-8);
    if (typedBuffer.endsWith("rick")) {
      typedBuffer = "";
      toast(copy.rickroll.easter.typedHint, "magenta", 2800);
      openRick({ trigger: "typed" });
    }
  });

  on("reset", () => {
    closeActive("reset");
    appearances = 0;
    typedBuffer = "";
    typedAt = 0;
  });
}

export function resetRickroll() {
  closeActive("reset");
  appearances = 0;
  typedBuffer = "";
  typedAt = 0;
}

export default { open: openRick, init: initRickroll, isOpen: isRickOpen, close: closeActive };
