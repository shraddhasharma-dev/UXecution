import { gsap } from "gsap";
import { copy, pick } from "./copy.js";
import { on, state } from "./state.js";
import { prefersReducedMotion, scrambleText } from "./fx/text.js";
import { gazeOffset, roamPosition, targetCenter } from "./mascot/gaze.js";
import { addRage, breakThing } from "./mascot/rage.js";
import { flipOff, pointAt, shakeFist, slapControl } from "./mascot/gesture.js";
import { hit, toast } from "./hud.js";
import { bodyFromElement, fall } from "./fx/physics.js";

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
let onPointerOver = null;
let onEyeEnter = null;
let onRageChange = null;
let onRageSay = null;
let onHostileYield = null;
let onGamePause = null;
let onMascotGaze = null;
let gazeHoldUntil = 0;
let gazeTimer = 0;
let roamOn = false;
let roamIdleTimer = 0;
let quipTimer = 0;
let lastRoamAt = 0;
let lastHoverRoamAt = 0;
let lastEyeDodgeAt = 0;
let lastRagebaitAt = 0;
let lastSayAt = 0;
let dragAttempts = 0;
let suppressEyeClickUntil = 0;
let eyeDrag = null;
let onEyeDown = null;
let onEyeDragMove = null;
let onEyeDragEnd = null;
let onResize = null;

const TROLL_LABELS = ["NO", "HESITATE", "ARE YOU SURE?", "WAIT", "THINK AGAIN"];
const PHOTOBOMB_LINES = [
  "Excuse me. Were you trying to click that?",
  "I am sitting here now.",
  "You will have to go through me.",
  "Occupied.",
];

const BACKSEAT_QUIPS = [
  "You are hovering like you are afraid of it.",
  "Are you going to click that or just admire it?",
  "I can see your cursor hesitating.",
  "Take your time. The 60-second clock is watching.",
  "Your pointer posture is deeply concerning.",
  "Click it. You know you want to.",
];

const EYE_DODGE_LINES = [
  "Do not poke the proctor.",
  "Keep your cursor to yourself.",
  "Personal space is a corporate policy.",
  "Stop trying to touch my iris.",
];

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

function moodForHumanity(humanity = state.humanity) {
  if (state.screen === 0) return "calm";
  if (humanity < 60) return "cracked";
  return "smug";
}

function seethe(ms = 1100) {
  if (!els || state.screen === 0) return;
  mood("cracked");
  if (!prefersReducedMotion()) {
    gsap.fromTo(
      els.eye,
      { x: -3 },
      { x: 3, duration: 0.045, repeat: 5, yoyo: true, clearProps: "x" },
    );
  }
  window.setTimeout(() => {
    if (els && state.screen >= 1) mood(moodForHumanity());
  }, ms);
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

function mascotSize() {
  if (!els) return { width: 70, height: 110 };
  return { width: els.mascot.offsetWidth || 70, height: els.mascot.offsetHeight || 110 };
}

function homePoint() {
  const size = mascotSize();
  const mobile = window.matchMedia?.("(max-width: 680px)").matches;
  return {
    x: mobile ? 10 : 18,
    y: Math.max(12, window.innerHeight - size.height - (mobile ? 58 : 62)),
  };
}

function enableRoaming() {
  if (roamOn || !els || prefersReducedMotion()) return false;
  roamOn = true;
  els.mascot.classList.add("is-roaming");
  const rect = els.mascot.getBoundingClientRect();
  gsap.set(els.mascot, {
    left: rect.left,
    top: rect.top,
    bottom: "auto",
    right: "auto",
    x: 0,
    y: 0,
  });
  return true;
}

function scheduleWander() {
  if (roamIdleTimer) window.clearTimeout(roamIdleTimer);
  roamIdleTimer = 0;
  if (!roamOn || prefersReducedMotion()) return;
  const delay =
    state.screen === 0 ? 5000 + Math.random() * 2500 : 2200 + Math.random() * 1800;
  roamIdleTimer = window.setTimeout(() => {
    roamIdleTimer = 0;
    if (!els) return;
    if (document.querySelector(".cw-cookie, .cw-catapult, .cw-rick")) {
      scheduleWander();
      return;
    }
    if (state.screen >= 1 && Math.random() < 0.35) {
      const cta = document.querySelector("#screen .btn--primary:not(:disabled), #screen button:not(:disabled)");
      if (cta && roamTo(cta, { force: true, duration: 0.45 })) {
        lookAt(cta, { hold: 1400 });
        return;
      }
    }
    const size = mascotSize();
    const zones = [
      { x: 18, y: 140 },
      { x: window.innerWidth - size.width - 18, y: 150 },
      { x: 18, y: window.innerHeight - size.height - 120 },
      { x: window.innerWidth - size.width - 18, y: window.innerHeight - size.height - 120 },
      { x: window.innerWidth * 0.5 - size.width / 2, y: window.innerHeight * 0.45 },
      { x: window.innerWidth * 0.25, y: window.innerHeight * 0.28 },
      { x: window.innerWidth * 0.72, y: window.innerHeight * 0.62 },
    ];
    roamToPoint(pick(zones), { force: true, duration: 0.58 });
  }, delay);
}

function scheduleQuip() {
  if (quipTimer) window.clearTimeout(quipTimer);
  quipTimer = 0;
  if (!els) return;
  quipTimer = window.setTimeout(() => {
    quipTimer = 0;
    if (!els) return;
    if (
      state.screen >= 1 &&
      state.screen <= 7 &&
      !document.querySelector(".cw-cookie, .cw-catapult, .cw-rick") &&
      performance.now() - lastSayAt > 9000
    ) {
      const target = document.querySelector("#screen .btn--primary, #screen button, #screen input");
      if (target) {
        lookAt(target, { hold: 1500 });
        if (Math.random() < 0.5) photobombTarget(target);
        else {
          roamTo(target, { force: true, duration: 0.4 });
          bumpControl(target);
        }
      }
      say(pick(BACKSEAT_QUIPS), { duration: 4400 });
    }
    scheduleQuip();
  }, 12000 + Math.random() * 6000);
}

function roamToPoint(point, { force = false, duration = 0.55 } = {}) {
  if (!els || prefersReducedMotion()) return false;
  if (!enableRoaming()) return false;
  const now = performance.now();
  if (!force && now - lastRoamAt < 400) return false;
  lastRoamAt = now;

  const size = mascotSize();
  const x = clamp(point.x, 12, Math.max(12, window.innerWidth - size.width - 12));
  const y = clamp(point.y, 12, Math.max(12, window.innerHeight - size.height - 12));
  els.mascot.classList.toggle("is-right", x + size.width / 2 > window.innerWidth / 2);

  gsap.to(els.mascot, {
    left: x,
    top: y,
    duration,
    ease: "power3.out",
    overwrite: "auto",
  });
  scheduleWander();
  return true;
}

function roamTo(target, options = {}) {
  if (!target || target.closest?.(".mascot")) return false;
  const rect = target.getBoundingClientRect?.();
  if (!rect || rect.width < 2 || rect.height < 2) return false;
  const pos = roamPosition({
    targetRect: rect,
    viewport: { width: window.innerWidth, height: window.innerHeight },
    size: mascotSize(),
    padding: 12,
    gap: 20,
  });
  return roamToPoint(pos, options);
}

function photobombTarget(target) {
  if (!els || !target || prefersReducedMotion()) return false;
  const rect = target.getBoundingClientRect?.();
  if (!rect || rect.width < 2 || rect.height < 2) return false;
  const size = mascotSize();
  const pos = {
    x: rect.left + rect.width / 2 - size.width / 2,
    y: rect.top + rect.height / 2 - size.height / 2,
  };
  const moved = roamToPoint(pos, { force: true, duration: 0.32 });
  if (!moved) return false;
  gsap.fromTo(
    els.eye,
    { scale: 1.14 },
    { scale: 1, duration: 0.35, ease: "elastic.out(1, 0.45)" },
  );
  return true;
}

function bumpControl(target) {
  if (!target || prefersReducedMotion() || target.closest?.(".mascot")) return;
  const dir = Math.random() > 0.5 ? 1 : -1;
  gsap.fromTo(
    target,
    { x: 0, y: 0, rotation: 0 },
    {
      x: dir * (12 + Math.random() * 10),
      y: (Math.random() - 0.5) * 8,
      rotation: dir * 3.2,
      duration: 0.16,
      yoyo: true,
      repeat: 1,
      ease: "power2.out",
      clearProps: "x,y,rotation",
    },
  );
}

function trollButtonLabel(button) {
  if (!button || button.tagName !== "BUTTON" || button.disabled) return;
  if (button.dataset.cwTrollBusy === "true" || button.children.length > 0) return;
  const original = button.textContent;
  if (!original || original.length > 26) return;
  button.dataset.cwTrollBusy = "true";
  button.textContent = pick(TROLL_LABELS);
  window.setTimeout(() => {
    if (button.isConnected) button.textContent = original;
    delete button.dataset.cwTrollBusy;
  }, 1500);
}

function nudgeScroll() {
  const scroller = document.querySelector("#screen .s3-scroll");
  if (scroller && scroller.scrollTop > 40) {
    scroller.scrollBy({ top: -55, behavior: "smooth" });
    return true;
  }
  if (window.scrollY > 40) {
    window.scrollBy({ top: -45, behavior: "smooth" });
    return true;
  }
  return false;
}

function runPhysicalRagebait(target) {
  if (!els || state.screen === 0 || prefersReducedMotion()) return;
  if (document.querySelector(".cw-cookie, .cw-catapult, .cw-rick")) return;
  const t = performance.now();
  if (t - lastRagebaitAt < 3400) return;
  lastRagebaitAt = t;

  const roll = Math.random();
  if (target && roll < 0.38) {
    if (photobombTarget(target)) {
      lookAt(target, { hold: 1600 });
      seethe(1400);
      if (t - lastSayAt > 5000) say(pick(PHOTOBOMB_LINES), { duration: 3200, mood: "cracked" });
    }
  } else if (target && roll < 0.68) {
    roamTo(target, { force: true, duration: 0.34 });
    slapControl(target);
    seethe(900);
  } else if (target && roll < 0.88) {
    roamTo(target, { force: true, duration: 0.34 });
    pointAt(target);
    trollButtonLabel(target);
    seethe(1200);
  } else {
    if (nudgeScroll()) {
      shakeFist();
      seethe(900);
    }
  }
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

  lastSayAt = performance.now();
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

function flingButtonClone(button) {
  if (!button || prefersReducedMotion()) return;
  const rect = button.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return;
  const clone = button.cloneNode(true);
  clone.setAttribute("aria-hidden", "true");
  clone.setAttribute("tabindex", "-1");
  Object.assign(clone.style, {
    position: "fixed",
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    margin: "0",
    zIndex: "92",
    pointerEvents: "none",
  });
  document.body.appendChild(clone);
  const body = bodyFromElement(clone, {
    vx: (Math.random() > 0.5 ? 1 : -1) * (3 + Math.random() * 2.5),
    vy: -3.2 - Math.random() * 1.5,
    angularVelocity: (Math.random() - 0.5) * 0.35,
    removeOnExit: true,
    zIndex: 92,
    label: "retaliation-button",
  });
  if (!body) fall(clone, { remove: true, distance: 380 });
}

function triggerDragRetaliation(tier) {
  if (!els || state.screen === 0) return;
  seethe(1800);

  if (tier === 1) {
    say("GET YOUR HANDS OFF ME.", { duration: 4200, mood: "cracked" });
    shakeFist();
    addRage(6);
    const btn = document.querySelector("#screen button:not(:disabled)");
    if (btn) bumpControl(btn);
    breakThing({ count: 1 });
    return;
  }

  if (tier === 2) {
    const btn = document.querySelector("#screen button:not(:disabled)");
    if (btn) {
      slapControl(btn);
      flingButtonClone(btn);
    } else {
      shakeFist();
    }
    breakThing({ count: 1 });
    hit(2, "proctor assault");
    toast("PROCTOR ASSAULT // -2 HUMANITY. DO NOT DRAG THE PROCTOR.", "red", 3800);
    say("TOUCH ME AGAIN. I DARE YOU.", { duration: 4600, mood: "cracked" });
    addRage(10);
    return;
  }

  if (tier === 3) {
    const cta = document.querySelector("#screen .btn--primary:not(:disabled), #screen button:not(:disabled)");
    if (cta) {
      photobombTarget(cta);
      flipOff(cta);
    } else {
      flipOff();
    }
    document.querySelectorAll("#screen button:not(:disabled)").forEach((b) => trollButtonLabel(b));
    say("I SAID DO NOT TOUCH ME.", { duration: 4800, mood: "cracked" });
    toast("PROCTOR RETALIATION // HANDS OFF.", "red", 3600);
    addRage(15);
    return;
  }

  // Tier 4+
  const screenEl = document.getElementById("screen");
  if (screenEl && !prefersReducedMotion()) {
    gsap.fromTo(
      screenEl,
      { x: -10, y: 4 },
      { x: 10, y: -4, duration: 0.055, repeat: 7, yoyo: true, clearProps: "x,y" },
    );
  }
  say("YOU WANT TO MOVE ME? FINE. MOVE EVERYTHING.", { duration: 5200, mood: "cracked" });
  breakThing({ count: 3 });
  addRage(25);
}

function onEyeClick() {
  if (!els) return;
  if (performance.now() < suppressEyeClickUntil) return;
  clickCount += 1;
  const tellEvery = 5;
  if (clickCount % tellEvery === 0) {
    say(pick(copy.tells), { duration: 7200 });
    mood("smug");
  } else {
    say(pick(copy.mascot.click), { duration: 5200 });
    seethe(900);
    if (state.screen >= 1 && Math.random() < 0.5) flipOff(els.eye);
    else if (state.screen >= 1) shakeFist(els.eye);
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
        const ragePill = document.querySelector("[data-rage-pill]");
        lookAt(ragePill, { hold: 1700 });
        roamTo(ragePill);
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
      roamTo(target);
      if (target.matches("[data-nav='net']")) {
        window.setTimeout(() => lookAt(document.querySelector(".net-window"), { hold: 1900 }), 40);
      } else if (target.matches("[data-legal]")) {
        window.setTimeout(() => lookAt(document.querySelector(".modal"), { hold: 1900 }), 40);
      }
    };
    onHostileYield = (event) => {
      if (!els) return;
      lookAt(event.detail?.el, { hold: 1800 });
      roamTo(event.detail?.el);
    };
    onGamePause = (event) => {
      if (!els || !event.detail?.paused) return;
      const overlay =
        document.querySelector(".cw-rick__panel") ||
        document.querySelector(".cw-catapult__target") ||
        document.querySelector(".cw-cookie__panel");
      lookAt(overlay, { hold: 2200 });
      roamTo(overlay, { force: true });
    };
    onMascotGaze = (event) => {
      if (!els) return;
      lookAt(event.detail?.target, { hold: event.detail?.hold ?? 1500 });
      roamTo(event.detail?.target);
    };

    onPointerOver = (event) => {
      if (!els || state.screen === 0 || prefersReducedMotion()) return;
      if (document.querySelector(".cw-cookie, .cw-catapult, .cw-rick")) return;
      const target = event.target?.closest?.("#screen button, #screen input, #screen [data-track]");
      if (!target || target.closest?.(".mascot")) return;
      const t = performance.now();
      if (t - lastHoverRoamAt < 1500) return;
      lastHoverRoamAt = t;
      lookAt(target, { hold: 1200 });
      if (Math.random() < 0.55) {
        runPhysicalRagebait(target);
      } else {
        roamTo(target, { duration: 0.36 });
      }
    };

    onEyeEnter = () => {
      if (!els || state.screen === 0 || prefersReducedMotion()) return;
      const t = performance.now();
      if (t - lastEyeDodgeAt < 2800 || Math.random() > 0.55) return;
      lastEyeDodgeAt = t;
      const size = mascotSize();
      const pos = {
        x: 24 + Math.random() * Math.max(40, window.innerWidth - size.width - 48),
        y: 120 + Math.random() * Math.max(40, window.innerHeight - size.height - 180),
      };
      roamToPoint(pos, { force: true, duration: 0.3 });
      say(pick(EYE_DODGE_LINES), { duration: 3600, mood: "smug" });
    };

    window.addEventListener("cw:rage-change", onRageChange);
    window.addEventListener("cw:rage-say", onRageSay);
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("pointerover", onPointerOver, true);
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
      onResize = () => {
        if (!roamOn || !els) return;
        const rect = els.mascot.getBoundingClientRect();
        roamToPoint({ x: rect.left, y: rect.top }, { force: true, duration: 0.2 });
      };
      window.addEventListener("resize", onResize, { passive: true });
      enableRoaming();
      scheduleWander();
      scheduleQuip();
    }

    onEyeDown = (event) => {
      if (!els || state.screen === 0 || prefersReducedMotion()) return;
      if (event.button !== undefined && event.button !== 0) return;
      const rect = els.mascot.getBoundingClientRect();
      eyeDrag = {
        id: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        originLeft: rect.left,
        originTop: rect.top,
        active: false,
        snapped: false,
      };
    };

    onEyeDragMove = (event) => {
      if (!eyeDrag || eyeDrag.id !== event.pointerId || eyeDrag.snapped || !els) return;
      const dx = event.clientX - eyeDrag.startX;
      const dy = event.clientY - eyeDrag.startY;
      const dist = Math.hypot(dx, dy);
      if (dist < 8 && !eyeDrag.active) return;

      if (!eyeDrag.active) {
        eyeDrag.active = true;
        dragAttempts += 1;
        suppressEyeClickUntil = performance.now() + 450;
        enableRoaming();
        seethe(1400);
      }

      const resistance = dragAttempts === 1 ? 0.16 : 0.32;
      const maxPull = dragAttempts === 1 ? 18 : 44;
      const pullX = clamp(dx * resistance, -maxPull, maxPull);
      const pullY = clamp(dy * resistance, -maxPull, maxPull);
      gsap.set(els.mascot, {
        left: eyeDrag.originLeft + pullX,
        top: eyeDrag.originTop + pullY,
      });

      if (dist > (dragAttempts === 1 ? 26 : 52)) {
        eyeDrag.snapped = true;
        const origin = { x: eyeDrag.originLeft, y: eyeDrag.originTop };
        const tier = dragAttempts;
        eyeDrag = null;
        roamToPoint(origin, { force: true, duration: 0.24 });
        triggerDragRetaliation(tier);
      }
    };

    onEyeDragEnd = (event) => {
      if (!eyeDrag || eyeDrag.id !== event.pointerId) return;
      const wasActive = eyeDrag.active;
      const snapped = eyeDrag.snapped;
      const origin = { x: eyeDrag.originLeft, y: eyeDrag.originTop };
      const tier = dragAttempts;
      eyeDrag = null;
      if (wasActive && !snapped) {
        roamToPoint(origin, { force: true, duration: 0.24 });
        triggerDragRetaliation(tier);
      }
    };

    els.eye.addEventListener("click", onEyeClick);
    els.eye.addEventListener("pointerenter", onEyeEnter);
    els.eye.addEventListener("pointerdown", onEyeDown);
    window.addEventListener("pointermove", onEyeDragMove, { passive: true });
    window.addEventListener("pointerup", onEyeDragEnd);
    window.addEventListener("pointercancel", onEyeDragEnd);
    els.bubble.addEventListener("click", hideBubble);
    els.bubble.addEventListener("pointerenter", onBubbleEnter);
    els.bubble.addEventListener("pointerleave", onBubbleLeave);

    unsubs = [
      on("humanity", ({ humanity, delta }) => {
        if (state.screen === 7 || state.screen === 8) return;
        mood(moodForHumanity(humanity));
        const meter =
          document.querySelector("[data-pieces]") || document.querySelector("[data-pct]");
        lookAt(meter, { hold: 900 });
        if (delta < 0) roamTo(meter);
      }),
      on("reset", () => {
        dragAttempts = 0;
        eyeDrag = null;
        mood("calm");
        hideBubble();
        gazeHoldUntil = 0;
        if (roamOn) roamToPoint(homePoint(), { force: true, duration: 0.4 });
        scheduleWander();
      }),
      on("screen", (screen) => {
        if (screen === 7 || screen === 8) mood("cracked");
        else mood(moodForHumanity());
        window.setTimeout(() => {
          const target =
            document.querySelector(".step.is-active") ||
            document.querySelector(".screen__title") ||
            document.querySelector(".screen__panel");
          lookAt(target, { hold: 1200 });
          roamTo(target, { force: true });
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
    if (onPointerOver) window.removeEventListener("pointerover", onPointerOver, true);
    if (onEyeEnter && els?.eye) els.eye.removeEventListener("pointerenter", onEyeEnter);
    if (onEyeDown && els?.eye) els.eye.removeEventListener("pointerdown", onEyeDown);
    if (onEyeDragMove) window.removeEventListener("pointermove", onEyeDragMove);
    if (onEyeDragEnd) {
      window.removeEventListener("pointerup", onEyeDragEnd);
      window.removeEventListener("pointercancel", onEyeDragEnd);
    }
    if (onRageChange) window.removeEventListener("cw:rage-change", onRageChange);
    if (onRageSay) window.removeEventListener("cw:rage-say", onRageSay);
    if (onHostileYield) window.removeEventListener("cw:hostile-yield", onHostileYield);
    if (onGamePause) window.removeEventListener("cw:game-pause", onGamePause);
    if (onMascotGaze) window.removeEventListener("cw:mascot-gaze", onMascotGaze);
    if (onResize) window.removeEventListener("resize", onResize);
    if (gazeTimer) window.clearTimeout(gazeTimer);
    if (roamIdleTimer) window.clearTimeout(roamIdleTimer);
    if (quipTimer) window.clearTimeout(quipTimer);
    roamIdleTimer = 0;
    quipTimer = 0;
    roamOn = false;
    lastRoamAt = 0;
    lastHoverRoamAt = 0;
    lastEyeDodgeAt = 0;
    lastRagebaitAt = 0;
    dragAttempts = 0;
    eyeDrag = null;
    onResize = null;
    onPointerMove = null;
    onPointerLeave = null;
    onPointerDown = null;
    onPointerOver = null;
    onEyeEnter = null;
    onEyeDown = null;
    onEyeDragMove = null;
    onEyeDragEnd = null;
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
      gsap.killTweensOf(els.mascot);
      els.mascot.classList.remove("is-roaming", "is-right");
      gsap.set(els.mascot, {
        clearProps: "left,top,bottom,right,x,y,position",
      });
    }
    els = null;
    if (rootEl) rootEl.innerHTML = "";
    rootEl = null;
  },

  say,
  mood,
  intro,
  lookAt,
  roamTo,
  roamHome: () => roamToPoint(homePoint(), { force: true }),

  get isMounted() {
    return Boolean(els);
  },
};
