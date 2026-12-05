import { gsap } from "gsap";
import { copy, pick } from "./copy.js";
import { on, state } from "./state.js";
import { prefersReducedMotion, scrambleText } from "./fx/text.js";
import { gazeOffset, targetCenter } from "./mascot/gaze.js";

const MARKUP = `
<div class="mascot" data-mood="calm">
  <div class="mascot__bubble" data-bubble role="status">
    <span class="mascot__name">DEEP CHROME // PROCTOR AI</span>
    <span class="mascot__text" data-text aria-hidden="true"></span>
    <span class="sr-only" data-live aria-live="polite"></span>
  </div>
  <div class="mascot__body">
    <button type="button" class="mascot__eye" data-eye aria-label="Deep Chrome, proctor AI. Click for a taunt.">
      <span class="eye__ring" aria-hidden="true"></span>
      <span class="eye__sclera" aria-hidden="true">
        <span class="eye__iris" data-iris>
          <span class="eye__pupil"></span>
          <span class="eye__glint"></span>
        </span>
      </span>
      <span class="eye__lid" aria-hidden="true"></span>
    </button>
    <span class="mascot__tag">DEEP CHROME // PROCTOR AI</span>
  </div>
</div>`;

let els = null;
let rootEl = null;
let unsubs = [];
let hideTimer = 0;
let pointerIdleTimer = 0;
let quickX = null;
let quickY = null;
let currentScramble = null;
let currentText = "";
let bubbleHovered = false;
let clickCount = 0;
let onPointerMove = null;
let onPointerLeave = null;
let onPointerDown = null;
let onRageChange = null;
let onRageSay = null;
let onHostileYield = null;
let onGamePause = null;
let onMascotGaze = null;
let gazeHoldUntil = 0;
let gazeTimer = 0;

function moodForHumanity(humanity = state.humanity) {
  if (humanity < 33) return "cracked";
  if (humanity < 66) return "smug";
  return "calm";
}

function clearHideTimer() {
  if (hideTimer) window.clearTimeout(hideTimer);
  hideTimer = 0;
}

function scheduleHide(duration) {
  clearHideTimer();
  if (bubbleHovered) return;
  hideTimer = window.setTimeout(() => {
    hideBubble();
  }, duration);
}

function hideBubble() {
  if (!els) return;
  els.bubble.classList.remove("is-visible");
}

function showBubble() {
  if (!els) return;
  els.bubble.classList.add("is-visible");
}

function lookAt(target, { hold = 1400 } = {}) {
  if (!els || !quickX || !quickY || prefersReducedMotion()) return false;
  const point = target?.getBoundingClientRect ? targetCenter(target) : target;
  if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return false;

  const eyeRect = els.eye.getBoundingClientRect();
  const irisRect = els.iris.getBoundingClientRect();
  const offset = gazeOffset({ eyeRect, irisRect, target: point });
  quickX(offset.x);
  quickY(offset.y);
  gazeHoldUntil = performance.now() + hold;
  if (gazeTimer) window.clearTimeout(gazeTimer);
  gazeTimer = window.setTimeout(() => {
    gazeTimer = 0;
    gazeHoldUntil = 0;
  }, hold);
  return true;
}

function followPointer(event) {
  if (!els || !quickX || !quickY) return;
  if (performance.now() < gazeHoldUntil) return;
  const rect = els.eye.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const dx = event.clientX - cx;
  const dy = event.clientY - cy;
  const distance = Math.hypot(dx, dy);
  if (distance < 1) return;

  const reach = Math.min(1, distance / 260);
  const max = 5.2;
  quickX((dx / distance) * max * reach);
  quickY((dy / distance) * max * reach);

  if (pointerIdleTimer) window.clearTimeout(pointerIdleTimer);
  pointerIdleTimer = window.setTimeout(() => {
    quickX(0);
    quickY(0);
  }, 1800);
}

function resetGaze() {
  quickX?.(0);
  quickY?.(0);
}

function say(text, options = {}) {
  if (!els) return;
  const message = String(text ?? "");
  if (!message) return;

  currentText = message;
  const duration =
    options.duration ?? Math.max(4200, Math.min(11000, message.length * 62));

  showBubble();
  els.live.textContent = `${copy.mascot.name}: ${message}`;
  currentScramble?.kill();
  currentScramble = scrambleText(els.text, message, {
    duration: options.scramble === false ? 0 : 0.38,
    onComplete: () => {
      currentScramble = null;
    },
  });

  if (options.mood) mood(options.mood);
  scheduleHide(duration);
}

function mood(name) {
  if (!els) return;
  const next = copy.mascot.moods.includes(name) ? name : "calm";
  if (els.mascot.dataset.mood !== next) els.mascot.dataset.mood = next;
}

function intro(screen) {
  if (!els) return;
  const line = copy.screens[screen]?.intro;
  if (line) say(line, { duration: 6800 });
  if (screen === 7 || screen === 8) mood("cracked");
  else mood(moodForHumanity());
}

function onEyeClick() {
  if (!els) return;
  clickCount += 1;
  const tellEvery = 5;
  if (clickCount % tellEvery === 0) {
    say(pick(copy.tells), { duration: 7200 });
    mood("smug");
  } else {
    say(pick(copy.mascot.click), { duration: 5200 });
  }
  gsap.fromTo(
    els.eye,
    { scale: 0.92 },
    { scale: 1, duration: 0.35, ease: "elastic.out(1, 0.4)" },
  );
}

function onBubbleEnter() {
  bubbleHovered = true;
  clearHideTimer();
}

function onBubbleLeave() {
  bubbleHovered = false;
  if (currentText) scheduleHide(3200);
}

export const DeepChrome = {
  mount(root) {
    if (!root) return;
    rootEl = root;
    root.innerHTML = MARKUP;
    els = {
      mascot: root.querySelector(".mascot"),
      bubble: root.querySelector("[data-bubble]"),
      text: root.querySelector("[data-text]"),
      live: root.querySelector("[data-live]"),
      eye: root.querySelector("[data-eye]"),
      iris: root.querySelector("[data-iris]"),
    };

    mood(moodForHumanity());
    els.mascot.dataset.rage = "smug";

    // Rage engine stage mirror. Deep Chrome does not just track state; he
    // visibly changes posture and commentary with it.
    onRageChange = (event) => {
      if (!els) return;
      const stage = event.detail?.stage || "smug";
      els.mascot.dataset.rage = stage;
      if (stage === "furious" || stage === "meltdown") mood("cracked");
      else mood("smug");
      if (stage === "furious" || stage === "meltdown") {
        lookAt(document.querySelector("[data-rage-pill]"), { hold: 1700 });
      }
    };
    onRageSay = (event) => {
      if (!els) return;
      const message = event.detail?.message;
      if (!message) return;
      const stage = event.detail?.stage || els.mascot.dataset.rage || "smug";
      say(message, {
        duration: event.detail?.duration ?? 5200,
        mood:
          event.detail?.mood ||
          (stage === "furious" || stage === "meltdown" ? "cracked" : "smug"),
      });
      lookAt(els.bubble, { hold: 1100 });
    };
    onPointerDown = (event) => {
      if (!els) return;
      const target = event.target?.closest?.(
        "button, a[href], input, select, textarea, [role='button'], .cw-cookie__panel, .cw-catapult__panel, .cw-rick__panel, .toast, .modal, .net-window",
      );
      if (!target) return;
      lookAt(target, { hold: 1500 });
      if (target.matches("[data-nav='net']")) {
        window.setTimeout(() => lookAt(document.querySelector(".net-window"), { hold: 1900 }), 40);
      } else if (target.matches("[data-legal]")) {
        window.setTimeout(() => lookAt(document.querySelector(".modal"), { hold: 1900 }), 40);
      }
    };
    onHostileYield = (event) => {
      if (!els) return;
      lookAt(event.detail?.el, { hold: 1800 });
    };
    onGamePause = (event) => {
      if (!els || !event.detail?.paused) return;
      const overlay =
        document.querySelector(".cw-rick__panel") ||
        document.querySelector(".cw-catapult__target") ||
        document.querySelector(".cw-cookie__panel");
      lookAt(overlay, { hold: 2200 });
    };
    onMascotGaze = (event) => {
      if (!els) return;
      lookAt(event.detail?.target, { hold: event.detail?.hold ?? 1500 });
    };

    window.addEventListener("cw:rage-change", onRageChange);
    window.addEventListener("cw:rage-say", onRageSay);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("cw:hostile-yield", onHostileYield);
    window.addEventListener("cw:game-pause", onGamePause);
    window.addEventListener("cw:mascot-gaze", onMascotGaze);

    if (!prefersReducedMotion()) {
      quickX = gsap.quickTo(els.iris, "x", { duration: 0.28, ease: "power2.out" });
      quickY = gsap.quickTo(els.iris, "y", { duration: 0.28, ease: "power2.out" });
      onPointerMove = (event) => followPointer(event);
      onPointerLeave = () => resetGaze();
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      document.addEventListener("pointerleave", onPointerLeave);
    }

    els.eye.addEventListener("click", onEyeClick);
    els.bubble.addEventListener("click", hideBubble);
    els.bubble.addEventListener("pointerenter", onBubbleEnter);
    els.bubble.addEventListener("pointerleave", onBubbleLeave);

    unsubs = [
      on("humanity", ({ humanity }) => {
        if (state.screen === 7 || state.screen === 8) return;
        mood(moodForHumanity(humanity));
        lookAt(
          document.querySelector("[data-pieces]") || document.querySelector("[data-pct]"),
          { hold: 900 },
        );
      }),
      on("reset", () => {
        mood("calm");
        hideBubble();
        gazeHoldUntil = 0;
      }),
      on("screen", (screen) => {
        if (screen === 7 || screen === 8) mood("cracked");
        else mood(moodForHumanity());
        window.setTimeout(() => {
          lookAt(
            document.querySelector(".step.is-active") ||
              document.querySelector(".screen__title") ||
              document.querySelector(".screen__panel"),
            { hold: 1200 },
          );
        }, 50);
      }),
    ];
  },

  unmount() {
    unsubs.forEach((unsubscribe) => unsubscribe());
    unsubs = [];
    clearHideTimer();
    if (pointerIdleTimer) window.clearTimeout(pointerIdleTimer);
    currentScramble?.kill();
    currentScramble = null;
    if (onPointerMove) window.removeEventListener("pointermove", onPointerMove);
    if (onPointerLeave) document.removeEventListener("pointerleave", onPointerLeave);
    if (onPointerDown) window.removeEventListener("pointerdown", onPointerDown, true);
    if (onRageChange) window.removeEventListener("cw:rage-change", onRageChange);
    if (onRageSay) window.removeEventListener("cw:rage-say", onRageSay);
    if (onHostileYield) window.removeEventListener("cw:hostile-yield", onHostileYield);
    if (onGamePause) window.removeEventListener("cw:game-pause", onGamePause);
    if (onMascotGaze) window.removeEventListener("cw:mascot-gaze", onMascotGaze);
    if (gazeTimer) window.clearTimeout(gazeTimer);
    onPointerMove = null;
    onPointerLeave = null;
    onPointerDown = null;
    onRageChange = null;
    onRageSay = null;
    onHostileYield = null;
    onGamePause = null;
    onMascotGaze = null;
    gazeTimer = 0;
    gazeHoldUntil = 0;
    quickX = null;
    quickY = null;
    if (els) {
      gsap.killTweensOf(els.iris);
      gsap.killTweensOf(els.eye);
    }
    els = null;
    if (rootEl) rootEl.innerHTML = "";
    rootEl = null;
  },

  say,
  mood,
  intro,
  lookAt,

  get isMounted() {
    return Boolean(els);
  },
};
