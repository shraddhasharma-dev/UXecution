import { gsap } from "gsap";
import { copy, pick } from "../copy.js";
import { on, state } from "../state.js";
import { isMuted, tone } from "../fx/sfx.js";
import { prefersReducedMotion } from "../fx/text.js";

/**
 * DEEP CHROME // GESTURE ARM
 *
 * A small robotic arm extends from the mascot, rotates toward the offending
 * element (or the cursor), holds for ~1.5s, then retracts with an eye squint.
 * The whole thing is rate-limited and can be configured as censored/raw/off.
 */

export let GESTURE_MODE = "raw";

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
let poseGroups = {};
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

function setPose(pose = "flip") {
  Object.entries(poseGroups).forEach(([key, group]) => {
    if (group) group.style.display = key === pose ? "" : "none";
  });
  if (censor) {
    censor.style.display = pose === "flip" && GESTURE_MODE === "censored" ? "" : "none";
  }
}

function showArmPose(pose, target = null, { hold = 1500, countLimit = true } = {}) {
  const now = performance.now();
  if (countLimit) {
    if (gestureCount >= MAX_GESTURES) return false;
    if (now - lastGestureAt < COOLDOWN_MS) return false;
    gestureCount += 1;
    lastGestureAt = now;
  }

  if (GESTURE_MODE === "off" || !panel || !arm) {
    eyeRoll();
    return true;
  }

  setPose(pose);
  const angle = armAngle(target || lastClickTarget);
  const isReduced = reduced();

  panel.classList.add("is-open");
  panel.setAttribute("aria-hidden", "false");
  showWhirr();
  playWhirr();

  if (isReduced) {
    gsap.set(panel, { autoAlpha: 1, scale: 1 });
    gsap.set(arm, { rotation: angle, scaleX: 1, opacity: 1, transformOrigin: "18px 92px" });
    if (hand) gsap.set(hand, { rotation: clamp(angle * 0.12, -18, 18), transformOrigin: "145px 92px" });
    hideArm(hold);
    return true;
  }

  gsap.killTweensOf([panel, arm, hand]);
  gsap.set(panel, { autoAlpha: 0, scale: 0.3, transformOrigin: "20px 92px" });
  gsap.set(arm, { rotation: 0, scaleX: 0.16, opacity: 0, transformOrigin: "18px 92px" });
  if (hand) gsap.set(hand, { rotation: 0, transformOrigin: "145px 92px" });

  const tl = gsap.timeline();
  tl.to(panel, { autoAlpha: 1, scale: 1, duration: 0.18, ease: "power2.out" })
    .to(arm, { scaleX: 1, opacity: 1, duration: 0.22, ease: "back.out(2)" }, "-=0.06")
    .to(arm, { rotation: angle, duration: 0.3, ease: "power2.out" }, "-=0.08");
  if (hand) {
    tl.to(hand, { rotation: clamp(angle * 0.12, -18, 18), duration: 0.25, ease: "power2.out" }, "<");
    if (pose === "fist") {
      tl.to(hand, { rotation: "+=14", duration: 0.08, yoyo: true, repeat: 5, ease: "power1.inOut" });
    }
  }

  hideArm(hold);
  return true;
}

export function flipOff(target = null) {
  if (state.screen === 0) return false;
  return showArmPose("flip", target);
}

export function pointAt(target = null) {
  if (state.screen === 0) return false;
  return showArmPose("point", target, { hold: 1300 });
}

export function shakeFist(target = null) {
  if (state.screen === 0) return false;
  return showArmPose("fist", target, { hold: 1400 });
}

export function slapControl(target = null) {
  if (state.screen === 0) return false;
  const ok = showArmPose("open", target, { hold: 1200 });
  if (ok && target && !reduced()) {
    const dir = Math.random() > 0.5 ? 1 : -1;
    gsap.fromTo(
      target,
      { x: 0, rotation: 0 },
      {
        x: dir * 22,
        rotation: dir * 4.5,
        duration: 0.14,
        delay: 0.26,
        yoyo: true,
        repeat: 1,
        ease: "power2.out",
        clearProps: "x,rotation",
      },
    );
  }
  return ok;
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
  if (entry.count >= 2 || el.matches?.("[data-hostile]")) {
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
      <svg class="mascot__arm" data-gesture-arm viewBox="0 0 210 120" aria-hidden="true">
        <defs>
          <linearGradient id="cw-arm-metal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1b3a4b"/>
            <stop offset="100%" stop-color="#091520"/>
          </linearGradient>
        </defs>
        <g data-gesture-arm-inner>
          <!-- Shoulder mount & hydraulic -->
          <rect x="6" y="79" width="28" height="26" rx="6" fill="#091520" stroke="#00e5ff" stroke-width="1.6"/>
          <circle cx="20" cy="92" r="5" fill="#00e5ff" opacity="0.75"/>
          <rect x="30" y="85" width="56" height="14" rx="5" fill="url(#cw-arm-metal)" stroke="#00e5ff" stroke-width="1.5"/>
          <line x1="38" y1="92" x2="78" y2="92" stroke="#00e5ff" stroke-width="1" stroke-dasharray="4 3" opacity="0.6"/>
          <!-- Elbow servo -->
          <circle cx="88" cy="92" r="10" fill="#091520" stroke="#00e5ff" stroke-width="1.6"/>
          <circle cx="88" cy="92" r="4" fill="#ff2d95"/>
          <!-- Forearm -->
          <path d="M96 86 L140 83 L140 101 L96 98 Z" fill="url(#cw-arm-metal)" stroke="#00e5ff" stroke-width="1.5" stroke-linejoin="round"/>
          <!-- Anatomical cyber-hand -->
          <g data-gesture-hand>
            <!-- Wrist cuff -->
            <path d="M137 82 C141 80, 145 80, 147 82 L147 102 C145 104, 141 104, 137 102 Z" fill="#091520" stroke="#00e5ff" stroke-width="1.4"/>

            <!-- POSE 1: Middle finger -->
            <g data-gesture-pose="flip">
              <!-- Palm -->
              <path d="M146 80 C150 72, 168 71, 176 78 C181 83, 181 98, 174 104 C166 109, 151 107, 146 101 Z" fill="url(#cw-arm-metal)" stroke="#00e5ff" stroke-width="1.5" stroke-linejoin="round"/>
              <!-- Extended middle finger (natural taper + nail) -->
              <g data-gesture-emoji>
                <path d="M157 74 L156 32 C156 26, 166 26, 166 32 L165 74 Z" fill="url(#cw-arm-metal)" stroke="#00e5ff" stroke-width="1.5" stroke-linejoin="round"/>
                <path d="M158 32 C158 29, 164 29, 164 32 L164 38 C162 39, 160 39, 158 38 Z" fill="#ff2d95" opacity="0.88"/>
                <path d="M157 46 Q161 48 165 46 M157 60 Q161 62 165 60" stroke="#00e5ff" stroke-width="1.1" fill="none" opacity="0.75"/>
              </g>
              <!-- Curled index, ring, pinky -->
              <path d="M148 78 C147 68, 155 67, 156 76 C156 82, 149 83, 148 78 Z" fill="#102736" stroke="#00e5ff" stroke-width="1.4"/>
              <path d="M166 76 C166 67, 174 68, 174 77 C173 83, 166 82, 166 76 Z" fill="#102736" stroke="#00e5ff" stroke-width="1.4"/>
              <path d="M174 80 C175 72, 182 74, 181 82 C180 87, 174 86, 174 80 Z" fill="#102736" stroke="#00e5ff" stroke-width="1.4"/>
              <!-- Folded thumb -->
              <path d="M145 94 C146 86, 158 84, 164 89 C167 92, 164 98, 157 99 C151 99, 146 97, 145 94 Z" fill="#163547" stroke="#00e5ff" stroke-width="1.4"/>
            </g>

            <!-- POSE 2: Accusing point -->
            <g data-gesture-pose="point" style="display:none">
              <path d="M146 82 C151 76, 164 76, 169 83 C172 90, 170 102, 162 105 C154 107, 147 102, 146 96 Z" fill="url(#cw-arm-metal)" stroke="#00e5ff" stroke-width="1.5"/>
              <!-- Pointing index finger -->
              <path d="M162 82 L198 78 C203 78, 203 87, 198 88 L164 91 Z" fill="url(#cw-arm-metal)" stroke="#00e5ff" stroke-width="1.5" stroke-linejoin="round"/>
              <circle cx="197" cy="83" r="2.6" fill="#e2f934"/>
              <!-- Curled lower fingers + thumb -->
              <path d="M162 91 C170 90, 172 96, 164 97 Z M160 97 C168 96, 169 102, 161 103 Z" fill="#102736" stroke="#00e5ff" stroke-width="1.3"/>
              <path d="M149 82 C151 74, 160 74, 163 80 C160 84, 152 85, 149 82 Z" fill="#163547" stroke="#00e5ff" stroke-width="1.4"/>
            </g>

            <!-- POSE 3: Open slap / shoo hand -->
            <g data-gesture-pose="open" style="display:none">
              <path d="M146 81 C150 75, 166 75, 171 82 C174 89, 172 101, 163 104 C154 106, 147 101, 146 94 Z" fill="url(#cw-arm-metal)" stroke="#00e5ff" stroke-width="1.5"/>
              <path d="M150 78 L146 52 C146 47, 152 47, 153 52 L156 76 Z" fill="url(#cw-arm-metal)" stroke="#00e5ff" stroke-width="1.3"/>
              <path d="M157 76 L158 44 C159 39, 165 39, 165 44 L164 76 Z" fill="url(#cw-arm-metal)" stroke="#00e5ff" stroke-width="1.3"/>
              <path d="M165 78 L171 49 C172 44, 178 45, 177 50 L171 80 Z" fill="url(#cw-arm-metal)" stroke="#00e5ff" stroke-width="1.3"/>
              <path d="M171 83 L182 61 C184 57, 189 59, 187 63 L175 88 Z" fill="url(#cw-arm-metal)" stroke="#00e5ff" stroke-width="1.3"/>
              <path d="M146 92 L134 78 C131 74, 136 70, 140 74 L150 86 Z" fill="#163547" stroke="#00e5ff" stroke-width="1.3"/>
            </g>

            <!-- POSE 4: Angry shaking fist -->
            <g data-gesture-pose="fist" style="display:none">
              <path d="M146 81 C150 71, 172 71, 177 80 C181 88, 179 101, 170 105 C160 108, 148 104, 146 95 Z" fill="url(#cw-arm-metal)" stroke="#ff2d95" stroke-width="1.6"/>
              <path d="M150 77 C150 70, 158 70, 158 77 M158 76 C158 69, 166 69, 166 76 M166 77 C166 70, 174 71, 173 78" stroke="#00e5ff" stroke-width="1.4" fill="none"/>
              <path d="M146 93 C148 85, 162 84, 167 90 C169 94, 164 99, 156 99 Z" fill="#163547" stroke="#ff2d95" stroke-width="1.4"/>
            </g>

            <!-- Optional censor overlay (when mode === "censored") -->
            <g data-gesture-censor>
              <rect x="144" y="34" width="34" height="30" rx="3" fill="#050a12" stroke="#e2f934" stroke-dasharray="2 2"/>
              <text x="161" y="52" text-anchor="middle" fill="#e2f934" font-size="7" font-family="'JetBrains Mono', monospace">${copy.gesture.bleep}</text>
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
  poseGroups = {
    flip: body.querySelector("[data-gesture-pose='flip']"),
    point: body.querySelector("[data-gesture-pose='point']"),
    open: body.querySelector("[data-gesture-pose='open']"),
    fist: body.querySelector("[data-gesture-pose='fist']"),
  };
  whirr = body.querySelector("[data-gesture-whirr]");
  soundButton = body.querySelector("[data-gesture-sound]");
  eyeEl = mascot.querySelector("[data-eye]");
  irisEl = mascot.querySelector("[data-iris]");

  setGestureMode(GESTURE_MODE);
  updateSoundButton();
  soundButton.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    setGestureMode(GESTURE_MODE);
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
  poseGroups = {};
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
