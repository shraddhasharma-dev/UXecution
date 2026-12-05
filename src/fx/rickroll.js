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
let warmedVideo = null;
let warmedVideoUrl = null;
let warmedVideoSource = null;
let rickrollSpent = false;
let pendingGotcha = false;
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

export function warmRickroll() {
  if (typeof document === "undefined") return;
  const url = copy.rickroll.video;
  if (!url || warmedVideoUrl === url) return;
  warmedVideoUrl = url;

  if (!warmedVideo) {
    warmedVideo = document.querySelector("[data-preload-video]") || document.createElement("video");
    warmedVideo.preload = "auto";
    warmedVideo.playsInline = true;
    warmedVideo.muted = true;
    if (!warmedVideo.isConnected) {
      warmedVideo.style.cssText =
        "position:fixed;left:-99999px;top:0;width:1px;height:1px;opacity:0;pointer-events:none;";
      warmedVideo.tabIndex = -1;
      warmedVideo.setAttribute("aria-hidden", "true");
      document.body.appendChild(warmedVideo);
    }
  }

    warmedVideo.querySelectorAll("source").forEach((node) => node.remove());
  warmedVideoSource = document.createElement("source");
  warmedVideoSource.src = url;
  warmedVideo.appendChild(warmedVideoSource);
  try {
    warmedVideo.load();
  } catch {
    // Cache warming is best-effort; normal playback still works.
  }
}

export function openRick(options = {}) {
  const trigger = options.trigger || "giveup";

  if (active) return active.promise;

  const isRookTrigger = trigger === "rook";
  const forceNext = Boolean(options.forceNext || options._forceNext);

  if (rickrollSpent && !isRookTrigger && !forceNext) {
    pendingGotcha = true;
    toast("...wait for it.", "magenta", 2200);
    return Promise.resolve({ skipped: true, appearances });
  }

  if (rickrollSpent && !isRookTrigger && forceNext) {
    pendingGotcha = false;
  }

  if (appearances >= MAX && !forceNext) {
    toast(copy.rickroll.maxed, "warn", 4200);
    DeepChrome.say(copy.rickroll.maxed, { duration: 4200, mood: "smug" });
    if (!rickrollSpent) {
      rickrollSpent = true;
      pendingGotcha = true;
    }
    return Promise.resolve({ skipped: true, appearances });
  }

  appearances += 1;
  rickrollSpent = true;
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
        <span class="cw-rick__count">APPEARANCE ${Math.min(appearances, MAX)}/${MAX}</span>
      </div>
      <h2 class="cw-rick__title" id="cw-rick-title">${copy.rickroll.title}</h2>
      <p class="cw-rick__trigger">${copy.rickroll.triggers[trigger] || copy.rickroll.triggers.giveup}</p>
      <div class="cw-rick__media" data-rick-media>
        <video
          class="cw-rick__video"
          data-rick-video
          src="${copy.rickroll.video}"
          playsinline
          autoplay
          preload="auto"
        ></video>
        <div class="cw-rick__sound" data-rick-sound hidden>
          BROWSER MUTED IT // CLICK ANYWHERE FOR FULL VOLUME
        </div>
        <div class="cw-rick__fallback" data-rick-fallback hidden>
          <strong>${copy.rickroll.fallbackTitle}</strong>
          <span>${copy.rickroll.fallback}</span>
        </div>
      </div>
      <div class="cw-rick__meta">
        <span>LOCAL MEDIA // public/rickroll.mp4</span>
        <span>FULL VOLUME // NO LYRICS // NO NAVIGATION</span>
      </div>
      <div class="cw-rick__controls">
        <button type="button" class="cw-rick__close" data-rick-close>${copy.rickroll.muteClose}</button>
        <span class="cw-rick__hint">${copy.rickroll.closeHint}</span>
      </div>
    </div>`;

  document.body.classList.add("cw-rick-open");
  root.appendChild(el);
  pause("rickroll");

  const video = el.querySelector("[data-rick-video]");
  const fallback = el.querySelector("[data-rick-fallback]");
  const soundNote = el.querySelector("[data-rick-sound]");
  const closeButton = el.querySelector("[data-rick-close]");
  let dodges = 0;
  let closing = false;

  const showFallback = () => {
    if (closing) return;
    if (fallback) fallback.hidden = false;
    if (video) video.style.display = "none";
  };

  if (video) {
    video.volume = 1;
    video.muted = false;
    video.addEventListener("error", showFallback, { once: true });

    const revealSoundNote = () => {
      if (!soundNote) return;
      soundNote.hidden = false;
    };

    const playWithSound = async () => {
      video.muted = false;
      video.volume = 1;
      try {
        await video.play();
        if (soundNote) soundNote.hidden = true;
        return true;
      } catch {
        return false;
      }
    };

    const playMuted = async () => {
      video.muted = true;
      try {
        await video.play();
        revealSoundNote();
        return true;
      } catch {
        video.controls = true;
        revealSoundNote();
        return false;
      }
    };

    const start = async () => {
      const sounded = await playWithSound();
      if (!sounded) await playMuted();
    };

    start();
    video.addEventListener("canplay", () => {
      if (video.paused) start();
    });

    const unlockSound = () => {
      if (closing || !video.muted) return;
      video.muted = false;
      video.volume = 1;
      video.play().then(
        () => {
          if (soundNote) soundNote.hidden = true;
        },
        () => {
          video.controls = true;
        },
      );
    };
    el.addEventListener("pointerdown", unlockSound, { capture: true });
    el.addEventListener("keydown", unlockSound, { capture: true });
  }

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
      if (video) {
        video.pause();
      }
    },
  };

  DeepChrome.say(punFor(trigger), { duration: 5400, mood: "smug" });
  closeButton?.focus({ preventScroll: true });

  return promise;
}

export function isRickOpen() {
  return Boolean(active);
}

function rickrollGotchaTarget(event) {
  const target = event.target;
  if (!target?.closest) return true;
  if (target.closest(".cw-rick")) return false;
  if (target.closest("[data-rick-tos]")) return false;
  if (target.closest("[data-nav='rook'], [data-rickroll-nav]")) return false;
  if (event.detail === 0) return false; // keyboard activation stays legal
  return true;
}

export function initRickroll() {
  if (initialized) return;
  initialized = true;

  window.addEventListener("cw:rickroll-open", (event) => {
    openRick(event.detail || {});
  });

  window.addEventListener(
    "click",
    (event) => {
      if (active || !rickrollSpent || !pendingGotcha) return;
      if (!rickrollGotchaTarget(event)) return;

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();

      pendingGotcha = false;
      const trigger = "gotcha";
      openRick({ trigger: "giveup", sourceTrigger: trigger, forceNext: true });
    },
    true,
  );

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
    rickrollSpent = false;
    pendingGotcha = false;
    typedBuffer = "";
    typedAt = 0;
  });
}

export function resetRickroll() {
  closeActive("reset");
  appearances = 0;
  rickrollSpent = false;
  pendingGotcha = false;
  typedBuffer = "";
  typedAt = 0;
}

export default { open: openRick, init: initRickroll, isOpen: isRickOpen, close: closeActive };
