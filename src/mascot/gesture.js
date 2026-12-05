import { gsap } from "gsap";
import { copy, pick } from "../copy.js";
import { on } from "../state.js";
import { isMuted, tone } from "../fx/sfx.js";
import { prefersReducedMotion } from "../fx/text.js";

/**
 * DEEP CHROME // GESTURE ARM
 *
 * A small robotic arm extends from the mascot, rotates toward the offending
 * element (or the cursor), holds for ~1.5s, then retracts with an eye squint.
 * The whole thing is rate-limited and can be configured as censored/raw/off.
 */

export let GESTURE_MODE = "censored";

const MAX_GESTURES = copy.gesture.maxPerRun;
const COOLDOWN_MS = copy.gesture.cooldownMs;

let initialized = false;
let gestureCount = 0;
let lastGestureAt = 0;
let soundEnabled = false;
let lastPointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
let lastClickTarget = null;
let lastRageStage = "";
let hideTimer = 0;
let squintTimer = 0;
let whirrTimer = 0;
let creditsTimer = 0;
let panel = null;
let arm = null;
let hand = null;
let censor = null;
let whirr = null;
let emoji = null;
let soundButton = null;
let eyeEl = null;
let irisEl = null;
let clickCounts = new Map();
let unsubs = [];

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function reduced() {
  return prefersReducedMotion();
}

function targetPoint(target) {
  if (target?.getBoundingClientRect) {
    const rect = target.getBoundingClientRect();
    if (rect.width > 1 && rect.height > 1) {
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    }
  }
  if (target && Number.isFinite(target.x) && Number.isFinite(target.y)) {
    return { x: target.x, y: target.y };
  }
  return lastPointer;
}

function armAngle(target) {
  if (!panel) return 0;
  const parent = panel.offsetParent?.getBoundingClientRect() || panel.getBoundingClientRect();
  const origin = {
    x: parent.left + panel.offsetLeft + panel.offsetWidth * 0.09,
    y: parent.top + panel.offsetTop + panel.offsetHeight * 0.77,
  };
  const point = targetPoint(target);
  const dx = point.x - origin.x;
  const dy = point.y - origin.y;
  return clamp((Math.atan2(dy, dx) * 180) / Math.PI, -165, 45);
}

function updateSoundButton() {
  if (!soundButton) return;
  soundButton.textContent = soundEnabled ? copy.gesture.soundOn : copy.gesture.soundOff;
  soundButton.setAttribute("aria-pressed", String(soundEnabled));
  soundButton.classList.toggle("is-on", soundEnabled);
}

function playWhirr() {
  if (!soundEnabled || isMuted()) return;
  tone(118, 0.16, "sawtooth", 0.02);
  window.setTimeout(() => tone(176, 0.09, "square", 0.014), 95);
}

function showWhirr() {
  if (!whirr) return;
  whirr.classList.remove("is-pop");
  // Restart the CSS pop without forcing a layout read elsewhere.
  void whirr.offsetWidth;
  whirr.classList.add("is-pop");
  if (whirrTimer) window.clearTimeout(whirrTimer);
  whirrTimer = window.setTimeout(() => whirr?.classList.remove("is-pop"), 620);
}

function squint() {
  if (!eyeEl) return;
  eyeEl.classList.add("is-squinting");
  if (squintTimer) window.clearTimeout(squintTimer);
  squintTimer = window.setTimeout(() => eyeEl?.classList.remove("is-squinting"), 460);
}

function hideArm(delay = 0) {
  if (hideTimer) window.clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => {
    hideTimer = 0;
    if (!panel || !arm) return;
    if (reduced()) {
      panel.classList.remove("is-open");
      gsap.set(panel, { autoAlpha: 0, scale: 0.3 });
      gsap.set(arm, { opacity: 0, scaleX: 0.18 });
      squint();
      return;
    }
    gsap.to(arm, {
      scaleX: 0.18,
      opacity: 0,
      duration: 0.2,
      ease: "power2.in",
    });
    gsap.to(panel, {
      autoAlpha: 0,
      scale: 0.42,
      duration: 0.18,
      delay: 0.08,
      onComplete: () => {
        panel?.classList.remove("is-open");
        squint();
      },
    });
  }, delay);
}

function eyeRoll() {
  if (!irisEl || !eyeEl) return;
  if (reduced()) {
    squint();
  } else {
    gsap.fromTo(
      irisEl,
      { x: 0, y: 0 },
      {
        x: 9,
        y: -3,
        duration: 0.16,
        yoyo: true,
        repeat: 3,
        ease: "power1.inOut",
        overwrite: "auto",
        onComplete: () => gsap.set(irisEl, { x: 0, y: 0 }),
      },
    );
    gsap.fromTo(
      eyeEl,
      { rotation: 0 },
      {
        rotation: 7,
        duration: 0.18,
        yoyo: true,
        repeat: 1,
        ease: "power1.inOut",
        onComplete: () => gsap.set(eyeEl, { rotation: 0 }),
      },
    );
  }
  window.dispatchEvent(
    new CustomEvent("cw:rage-say", {
      detail: { message: copy.gesture.eyeRoll, duration: 3200, mood: "smug" },
    }),
  );
}

export function setGestureMode(mode) {
  if (!["censored", "raw", "off"].includes(mode)) return GESTURE_MODE;
  GESTURE_MODE = mode;
  if (censor) censor.style.display = mode === "raw" ? "none" : "";
  if (emoji) emoji.style.display = mode === "censored" ? "none" : "";
  return GESTURE_MODE;
}

export function getGestureCount() {
  return gestureCount;
}

export function flipOff(target = null) {
  const now = performance.now();
  if (gestureCount >= MAX_GESTURES) return false;
  if (now - lastGestureAt < COOLDOWN_MS) return false;

  gestureCount += 1;
  lastGestureAt = now;

  if (GESTURE_MODE === "off" || !panel || !arm) {
    eyeRoll();
    return true;
  }

  const angle = armAngle(target || lastClickTarget);
  const isReduced = reduced();

  panel.classList.add("is-open");
  panel.setAttribute("aria-hidden", "false");
  if (censor) censor.style.display = GESTURE_MODE === "raw" ? "none" : "";
  if (emoji) emoji.style.display = GESTURE_MODE === "censored" ? "none" : "";
  showWhirr();
  playWhirr();

  if (isReduced) {
    gsap.set(panel, { autoAlpha: 1, scale: 1 });
    gsap.set(arm, { rotation: angle, scaleX: 1, opacity: 1, transformOrigin: "18px 92px" });
    if (hand) gsap.set(hand, { rotation: clamp(angle * 0.12, -18, 18), transformOrigin: "50% 50%" });
    hideArm(1500);
    return true;
  }

  gsap.killTweensOf([panel, arm, hand]);
  gsap.set(panel, { autoAlpha: 0, scale: 0.3, transformOrigin: "20px 92px" });
  gsap.set(arm, { rotation: 0, scaleX: 0.16, opacity: 0, transformOrigin: "18px 92px" });
  if (hand) gsap.set(hand, { rotation: 0, transformOrigin: "50% 50%" });

  const tl = gsap.timeline();
  tl.to(panel, { autoAlpha: 1, scale: 1, duration: 0.18, ease: "power2.out" })
    .to(arm, { scaleX: 1, opacity: 1, duration: 0.24, ease: "back.out(2)" }, "-=0.06")
    .to(arm, { rotation: angle, duration: 0.34, ease: "power2.out" }, "-=0.08");
  if (hand) {
    tl.to(hand, { rotation: clamp(angle * 0.12, -18, 18), duration: 0.28, ease: "power2.out" }, "<");
  }

  hideArm(1500);
  return true;
}

function onPointerMove(event) {
  lastPointer = { x: event.clientX, y: event.clientY };
}

function isIgnoredTarget(el) {
  return Boolean(
    el?.closest?.(
      ".mascot, .cw-cookie, .cw-catapult, .cw-rick, .cw-rage-ui, .toast-stack, .cw-overload-layer, .cw-overload-popup, .cw-overload-debug, .cw-jogendar, [data-overload='ignore'], [data-cw-ui]",
    ),
  );
}

function onClick(event) {
  const el = event.target.closest?.(
    "button, a[href], [role='button'], canvas, input, [data-track]",
  );
  if (!el) return;
  // Closing an overlay is not a new insult. Do not record or react to a
  // control inside an ignored overlay; only fresh interactions count.
  if (event.target?.closest?.(".cw-rick")) return;
  if (isIgnoredTarget(el)) return;
  if (event.target?.closest?.(".cw-overload-popup, .cw-jogendar, .cw-overload-layer")) return;
  lastClickTarget = el;

  const now = performance.now();
  const entry = clickCounts.get(el);
  if (!entry || now - entry.last > 1400) {
    clickCounts.set(el, { count: 1, last: now });
    return;
  }
  entry.count += 1;
  entry.last = now;
  if (entry.count >= 3) {
    entry.count = 0;
    flipOff(el);
  }
}

function onKeyDown(event) {
  if (event.key !== "Enter" && event.key !== " ") return;
  const active = document.activeElement;
  if (!active?.matches?.("[data-hostile]")) return;
  // A keyboard close inside an overlay is dismissal, not a hostile bypass.
  if (
    active.closest?.(
      ".cw-rick, .cw-cookie, .cw-catapult, .cw-rage-ui, .cw-overload-layer, .cw-overload-popup, .cw-overload-debug, .cw-overload-chat, .cw-overload-lock, .cw-overload-crt, .cw-overload-slow, .cw-jogendar, [data-overload='ignore'], [data-cw-ui]",
    )
  ) {
    return;
  }
  flipOff(active);
}

function onRageChange(event) {
  const stage = event.detail?.stage || "";
  if (stage === lastRageStage) return;
  lastRageStage = stage;
  if (stage === "furious" || stage === "meltdown") {
    flipOff(lastClickTarget);
  }
}

function onScreen(screen) {
  if (creditsTimer) window.clearTimeout(creditsTimer);
  creditsTimer = 0;
  if (screen !== 8) return;
  creditsTimer = window.setTimeout(() => {
    creditsTimer = 0;
    flipOff(document.querySelector(".s8-credits"));
  }, 1200);
}

function resetGestures() {
  gestureCount = 0;
  lastGestureAt = 0;
  lastRageStage = "";
  clickCounts = new Map();
  if (hideTimer) window.clearTimeout(hideTimer);
  if (creditsTimer) window.clearTimeout(creditsTimer);
  hideTimer = 0;
  creditsTimer = 0;
  panel?.classList.remove("is-open");
  if (panel) gsap.set(panel, { autoAlpha: 0, scale: 0.3 });
}

export function initGestures() {
  if (initialized) return;
  const mascot = document.querySelector(".mascot");
  const body = mascot?.querySelector(".mascot__body");
  if (!mascot || !body) return;
  initialized = true;

  body.insertAdjacentHTML(
    "beforeend",
    `
    <div class="mascot__gesture cw-gesture" data-gesture-panel aria-hidden="true">
      <span class="mascot__whirr" data-gesture-whirr>${copy.gesture.whirr}</span>
      <svg class="mascot__arm" data-gesture-arm viewBox="0 0 200 120" aria-hidden="true">
        <g data-gesture-arm-inner>
          <rect x="8" y="78" width="34" height="28" rx="6" fill="#0a1b26" stroke="#00e5ff" stroke-width="1.5"/>
          <rect x="34" y="86" width="58" height="14" rx="7" fill="#123240" stroke="#00e5ff" stroke-width="1.5"/>
          <circle cx="92" cy="93" r="10" fill="#0a1b26" stroke="#00e5ff" stroke-width="1.5"/>
          <rect x="92" y="87" width="52" height="12" rx="6" fill="#123240" stroke="#00e5ff" stroke-width="1.5"/>
          <g data-gesture-hand>
            <rect x="140" y="82" width="26" height="22" rx="6" fill="#123240" stroke="#00e5ff" stroke-width="1.5"/>
            <rect x="158" y="66" width="10" height="50" rx="5" fill="#123240" stroke="#00e5ff" stroke-width="1.5"/>
            <g data-gesture-emoji>
              <text x="158" y="67" font-size="34">🖕🏻</text>
            </g>
            <g data-gesture-censor>
              <rect x="144" y="58" width="38" height="28" fill="#050a12" stroke="#e2f934" stroke-dasharray="2 2"/>
              <rect x="147" y="61" width="5" height="5" fill="#e2f934" opacity="0.75"/>
              <rect x="156" y="61" width="5" height="5" fill="#e2f934" opacity="0.4"/>
              <rect x="165" y="61" width="5" height="5" fill="#e2f934" opacity="0.75"/>
              <rect x="174" y="61" width="5" height="5" fill="#e2f934" opacity="0.4"/>
              <text x="163" y="77" text-anchor="middle" fill="#e2f934" font-size="7" font-family="'JetBrains Mono', monospace">${copy.gesture.bleep}</text>
            </g>
          </g>
        </g>
      </svg>
    </div>
    <button type="button" class="mascot__gesture-sound cw-gesture" data-gesture-sound data-cw-ui aria-pressed="false">
      ${copy.gesture.soundOff}
    </button>`,
  );

  panel = body.querySelector("[data-gesture-panel]");
  arm = body.querySelector("[data-gesture-arm-inner]");
  hand = body.querySelector("[data-gesture-hand]");
  censor = body.querySelector("[data-gesture-censor]");
  emoji = body.querySelector("[data-gesture-emoji]");
  whirr = body.querySelector("[data-gesture-whirr]");
  soundButton = body.querySelector("[data-gesture-sound]");
  eyeEl = mascot.querySelector("[data-eye]");
  irisEl = mascot.querySelector("[data-iris]");

  updateSoundButton();
  soundButton.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    updateSoundButton();
    if (soundEnabled) playWhirr();
  });

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("click", onClick, true);
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("cw:rage-change", onRageChange);
  unsubs.push(on("screen", onScreen), on("reset", resetGestures));
}

export function destroyGestures() {
  if (!initialized) return;
  initialized = false;
  window.removeEventListener("pointermove", onPointerMove);
  window.removeEventListener("click", onClick, true);
  window.removeEventListener("keydown", onKeyDown, true);
  window.removeEventListener("cw:rage-change", onRageChange);
  unsubs.forEach((unsubscribe) => unsubscribe());
  unsubs = [];
  if (hideTimer) window.clearTimeout(hideTimer);
  if (squintTimer) window.clearTimeout(squintTimer);
  if (whirrTimer) window.clearTimeout(whirrTimer);
  if (creditsTimer) window.clearTimeout(creditsTimer);
  hideTimer = 0;
  squintTimer = 0;
  whirrTimer = 0;
  creditsTimer = 0;
  panel?.remove();
  soundButton?.remove();
  panel = null;
  arm = null;
  hand = null;
  censor = null;
  emoji = null;
  whirr = null;
  soundButton = null;
  eyeEl = null;
  irisEl = null;
}

export default {
  flipOff,
  init: initGestures,
  destroy: destroyGestures,
  setMode: setGestureMode,
  get mode() {
    return GESTURE_MODE;
  },
  count: getGestureCount,
};
