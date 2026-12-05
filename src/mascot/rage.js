/**
 * DEEP CHROME — RAGE ENGINE
 *
 * Consumes signals from brain.js, applies the rule table in copy.rage.rules,
 * and runs the stage retaliations:
 *
 *   smug     0–30   no retaliation, just watching
 *   irritated 30–60 shake / clear a field / hijack cursor / bigger bubble
 *   furious   60–85 wipe current screen / remove a Humanity piece / cracks /
 *                  mascot growth / fake unresponsive dialog
 *   meltdown  85–100 fake reload -> Matter collapse -> BREAKOUT recovery
 *
 * Fairness:
 *   - checkpoints are written on every screen mount
 *   - meltdown restores the checkpoint, not the run start
 *   - 3 meltdowns per run; the third offers a skip
 *   - all full-screen effects have reduced-motion static equivalents
 *   - flash rate stays below 3 per second
 *   - Tab/Enter are never trapped; overlays are ordinary DOM with focusable
 *     buttons and no focus loop
 */

import { gsap } from "gsap";
import { copy, fill, pick } from "../copy.js";
import { on, state } from "../state.js";
import { bodyFromElement, collapseAll, fall } from "../fx/physics.js";
import { prefersReducedMotion } from "../fx/text.js";
import { isMuted, noise, tone, toggleMuted } from "../fx/sfx.js";
import { createBrain } from "./brain.js";

const MAX = copy.rage.max;
const STAGES = copy.rage.stages;
const STAGE_EFFECTS = {
  irritated: ["shake", "breakThing", "clearField", "hijackCursor", "bigBubble"],
  furious: ["crack", "breakThings", "slam", "growMascot", "unresponsive", "removePiece", "wipe"],
};

const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));
const now = () => performance.now();
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const reduced = () => prefersReducedMotion();

let hooks = {};
let brain = null;
let rage = copy.rage.start;
let stageIndex = 0;
let meltdowns = 0;
let busy = false;
let lastReactionAt = 0;
let checkpoint = { screen: 1 };

const ruleCooldowns = new Map();
const stageTriggers = new Map();
const overlayEntries = new Set();
const effectTimers = new Set();
const unsubs = [];

/* --------------------------------------------------------------------------
   Copy helpers
   -------------------------------------------------------------------------- */

function rawLine(key) {
  const parts = key.split(".");
  let node = copy.rage.lines;
  for (const part of parts) node = node?.[part];
  return node;
}

function lineFor(key, vars = {}) {
  const source = rawLine(key);
  if (!source) return "";
  const template = Array.isArray(source) ? pick(source) : String(source);
  return fill(template, {
    n: 1,
    label: "that",
    screen: state.screen,
    humanity: state.humanity,
    seconds: 0,
    count: 1,
    ...vars,
  });
}

function say(text, options = {}) {
  if (!text) return;
  window.dispatchEvent(
    new CustomEvent("cw:rage-say", {
      detail: {
        message: text,
        stage: stageFor(rage).id,
        duration: options.duration ?? 5200,
        mood: options.mood,
      },
    }),
  );
  if (!document.querySelector(".mascot")) hooks.say?.(text, options);
}

function stageFor(value) {
  let index = 0;
  for (let i = 0; i < STAGES.length; i += 1) {
    if (value >= STAGES[i].min) index = i;
  }
  return { ...STAGES[index], index };
}

/* --------------------------------------------------------------------------
   HUD + events
   -------------------------------------------------------------------------- */

function updatePill(stage) {
  const pill = document.querySelector("[data-rage-pill]");
  if (!pill) return;
  pill.dataset.stage = stage.id;
  const value = pill.querySelector("[data-rage-value]");
  if (value) value.textContent = String(Math.round(rage));
  const bar = pill.querySelector("[data-rage-fill]");
  if (bar) bar.style.width = `${rage}%`;
  pill.setAttribute(
    "aria-label",
    `Deep Chrome rage: ${Math.round(rage)} percent, ${stage.label.toLowerCase()}`,
  );
}

function broadcast() {
  const stage = stageFor(rage);
  updatePill(stage);
  window.dispatchEvent(
    new CustomEvent("cw:rage-change", {
      detail: {
        rage: Math.round(rage),
        stage: stage.id,
        label: stage.label,
        meltdowns,
        maxMeltdowns: copy.rage.maxMeltdowns,
      },
    }),
  );
}

export function setRage(value, { silent = false, triggerStage = true } = {}) {
  const beforeIndex = stageIndex;
  rage = clamp(Number(value) || 0, 0, MAX);
  const stage = stageFor(rage);
  stageIndex = stage.index;
  broadcast();

  if (triggerStage && stage.index > beforeIndex) {
    enterStage(stage);
  }
  if (!silent && stage.index > beforeIndex) {
    tone(stage.id === "meltdown" ? 70 : 130, 0.12, "sawtooth", 0.025);
  }
  return rage;
}

export function addRage(delta) {
  if (!Number.isFinite(delta) || delta === 0) return rage;
  return setRage(rage + delta);
}

function enterStage(stage) {
  const t = now();
  if (t - (stageTriggers.get(stage.id) || 0) < 10000) return;
  stageTriggers.set(stage.id, t);

  const line = lineFor(`stage.${stage.id}`);
  if (line) say(line);

  if (stage.id === "meltdown") {
    startMeltdown();
    return;
  }

  const effects = STAGE_EFFECTS[stage.id] || [];
  effects.forEach((action, index) => {
    schedule(() => runAction(action, { source: "stage", stage: stage.id }), index * 190);
  });
}

/* --------------------------------------------------------------------------
   Signals + rules
   -------------------------------------------------------------------------- */

function meets(rule, signal) {
  if (rule.min !== undefined && Number(signal.value) < rule.min) return false;
  if (rule.max !== undefined && Number(signal.value) > rule.max) return false;
  return true;
}

function buildVars(signal) {
  const snap = brain?.snapshot || {};
  return {
    n: signal.n ?? signal.value ?? 1,
    label: signal.label ?? "the control",
    count: signal.count ?? signal.value ?? 1,
    screen: signal.screen ?? snap.screen ?? state.screen,
    humanity: signal.humanity ?? snap.humanity ?? state.humanity,
    seconds: signal.seconds ?? signal.n ?? snap.timeOnScreen ?? 0,
  };
}

function handleSignal(signal) {
  const candidates = copy.rage.rules
    .filter((rule) => rule.when === signal.type && meets(rule, signal))
    .sort((a, b) => (b.min ?? 0) - (a.min ?? 0));

  if (!candidates.length) return;

  const rule = candidates[0];
  const t = now();
  if (t - (ruleCooldowns.get(rule.id) || 0) < rule.cooldown) return;
  if (signal.type !== "tabAway" && t - lastReactionAt < copy.rage.reactionGapMs) return;

  ruleCooldowns.set(rule.id, t);
  lastReactionAt = t;

  const vars = buildVars(signal);
  const line = lineFor(rule.line, vars);
  if (line) say(line);

  if (Number(rule.rageDelta)) {
    const beforeBusy = busy;
    addRage(Number(rule.rageDelta));
    // A rule that just tipped us into meltdown should not also fire its little
    // action on top of the full sequence.
    if (!busy || beforeBusy) runAction(rule.action, { rule, signal, vars, line });
    return;
  }

  runAction(rule.action, { rule, signal, vars, line });
}

/* --------------------------------------------------------------------------
   Overlay helpers
   -------------------------------------------------------------------------- */

function track(el, cleanup) {
  const entry = { el, cleanup };
  overlayEntries.add(entry);
  return entry;
}

function release(entry) {
  if (!entry) return;
  try {
    entry.cleanup?.();
  } finally {
    entry.el?.remove();
    overlayEntries.delete(entry);
  }
}

function makeOverlay(className) {
  const el = document.createElement("div");
  el.className = `${className} cw-rage-ui`;
  el.dataset.cwRageUi = "true";
  document.body.appendChild(el);
  return el;
}

function schedule(fn, ms) {
  const id = window.setTimeout(() => {
    effectTimers.delete(id);
    fn();
  }, ms);
  effectTimers.add(id);
  return id;
}

export function clearTransientEffects() {
  [...overlayEntries].forEach(release);
  effectTimers.forEach((id) => window.clearTimeout(id));
  effectTimers.clear();
  document.body.classList.remove("cw-hide-cursor");
  document
    .querySelectorAll(".cw-rage-shake, .cw-rage-slam")
    .forEach((el) => el.classList.remove("cw-rage-shake", "cw-rage-slam"));
  document
    .querySelectorAll(".cw-rage-cleared")
    .forEach((el) => el.classList.remove("cw-rage-cleared"));
  document.querySelector(".mascot__bubble")?.classList.remove("is-rage");
  const mascot = document.querySelector(".mascot");
  if (mascot) {
    gsap.killTweensOf(mascot);
    gsap.set(mascot, { clearProps: "transform" });
  }
  gsap.set("#screen", { clearProps: "clipPath,filter" });
}

function showStatic(label, duration = 520) {
  const el = makeOverlay("cw-rage-static");
  el.innerHTML = `<span>${label}</span>`;
  const entry = track(el);
  schedule(() => release(entry), duration);
}

function toneForStage(stage = stageFor(rage).id) {
  if (stage === "meltdown") tone(65, 0.18, "sawtooth", 0.03);
  else if (stage === "furious") tone(110, 0.1, "square", 0.025);
}

/* --------------------------------------------------------------------------
   Retaliation actions
   -------------------------------------------------------------------------- */

function shakeUI() {
  if (reduced()) {
    showStatic("UI DESTABILIZED");
    return;
  }
  toneForStage();
  ["screen", "hud"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("cw-rage-shake");
    void el.offsetWidth;
    el.classList.add("cw-rage-shake");
    schedule(() => el.classList.remove("cw-rage-shake"), 650);
  });
}

function clearField() {
  window.dispatchEvent(new CustomEvent("cw:rage-clear-field"));

  const fields = [...document.querySelectorAll("input, textarea, [contenteditable='true']")]
    .filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 2 && rect.height > 2;
    });

  const target = fields.find((el) => el === document.activeElement) || fields[0];
  if (target && "value" in target) {
    target.value = "";
    target.dispatchEvent(new Event("input", { bubbles: true }));
    target.dispatchEvent(new Event("change", { bubbles: true }));
    target.classList.add("cw-rage-cleared");
    schedule(() => target.classList.remove("cw-rage-cleared"), 1000);
    tone(320, 0.05, "sine", 0.02);
  }
}

function hijackCursor() {
  if (reduced()) {
    showStatic("CURSOR HIJACKED");
    return;
  }

  const eye = makeOverlay("cw-eye-cursor");
  eye.innerHTML = '<span class="cw-eye-cursor__sclera"><i></i></span>';
  document.body.classList.add("cw-hide-cursor");

  const move = (event) => {
    eye.style.transform = `translate(${event.clientX - 17}px, ${event.clientY - 17}px)`;
  };
  move({ clientX: window.innerWidth / 2, clientY: window.innerHeight / 2 });
  window.addEventListener("pointermove", move, { passive: true });

  const entry = track(eye, () => {
    window.removeEventListener("pointermove", move);
    document.body.classList.remove("cw-hide-cursor");
  });
  schedule(() => release(entry), 1100);
  tone(520, 0.05, "square", 0.018);
}

function bigBubble() {
  const bubble = document.querySelector(".mascot__bubble");
  if (!bubble) return;
  bubble.classList.remove("is-rage");
  void bubble.offsetWidth;
  bubble.classList.add("is-rage");
  schedule(() => bubble.classList.remove("is-rage"), 5600);
}

function crack() {
  const canvas = document.createElement("canvas");
  canvas.className = "cw-rage-crack cw-rage-ui";
  canvas.dataset.cwRageUi = "true";
  document.body.appendChild(canvas);

  const width = window.innerWidth;
  const height = window.innerHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext("2d");
  ctx.scale(dpr, dpr);

  const drawCrack = (x, y, angle, length, widthStep) => {
    let px = x;
    let py = y;
    let a = angle;
    const segments = 8 + Math.floor(Math.random() * 5);
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let i = 0; i < segments; i += 1) {
      a += (Math.random() - 0.5) * 0.7;
      const step = length * (0.35 + Math.random() * 0.6);
      px += Math.cos(a) * step;
      py += Math.sin(a) * step;
      ctx.lineTo(px, py);
      if (Math.random() < 0.32) drawCrack(px, py, a + (Math.random() - 0.5) * 1.3, length * 0.55, widthStep * 0.6);
    }
    ctx.lineWidth = widthStep;
    ctx.strokeStyle = "rgba(180, 244, 255, 0.55)";
    ctx.stroke();
    ctx.lineWidth = Math.max(0.5, widthStep - 0.8);
    ctx.strokeStyle = "rgba(255, 45, 149, 0.4)";
    ctx.stroke();
  };

  const origins = [
    [width * 0.18, height * 0.22],
    [width * 0.52, height * 0.12],
    [width * 0.82, height * 0.28],
    [width * 0.3, height * 0.74],
    [width * 0.72, height * 0.7],
  ];
  origins.forEach(([x, y]) => drawCrack(x, y, Math.random() * Math.PI * 2, 72, 1.5));

  const entry = track(canvas);
  schedule(() => {
    canvas.style.transition = "opacity .6s ease";
    canvas.style.opacity = "0";
    schedule(() => release(entry), 650);
  }, reduced() ? 900 : 2600);
}

function growMascot() {
  const mascot = document.querySelector(".mascot");
  if (!mascot) return;
  mascot.dataset.rage = "furious";
  if (reduced()) {
    showStatic("MASCOT EXPANDED");
    return;
  }
  gsap.fromTo(
    mascot,
    { scale: 1 },
    {
      scale: 1.45,
      transformOrigin: "left bottom",
      duration: 0.35,
      ease: "back.out(2.2)",
      yoyo: true,
      repeat: 1,
      repeatDelay: 2.2,
      onComplete: () => gsap.set(mascot, { scale: 1 }),
    },
  );
}

function removePiece() {
  hooks.hit?.(copy.rage.humanityOnFurious, "Deep Chrome removed a Humanity piece");
  tone(140, 0.12, "sawtooth", 0.025);
}

function wipe() {
  hooks.wipe?.();
}

function unresponsive() {
  const data = copy.rage.unresponsive;
  const el = makeOverlay("cw-rage-dialog");
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-labelledby", "cw-rage-unresponsive-title");
  el.innerHTML = `
    <div class="cw-rage-dialog__box">
      <div class="kicker">DEEP CHROME // PROCESS MANAGER</div>
      <h2 id="cw-rage-unresponsive-title">${data.title}</h2>
      <p>${data.body}</p>
      <div class="cw-rage-dialog__actions">
        <button type="button" class="btn btn--ghost" data-rage-wait>${data.wait}</button>
        <button type="button" class="btn btn--danger" data-rage-close>${data.close}</button>
      </div>
    </div>`;

  const entry = track(el);
  const finish = (kind) => {
    release(entry);
    if (kind === "close") {
      say(data.closeLine);
      hooks.hit?.(3, "attempted to close Deep Chrome");
    } else {
      say(data.waitLine);
    }
  };

  el.querySelector("[data-rage-wait]")?.addEventListener("click", () => finish("wait"));
  el.querySelector("[data-rage-close]")?.addEventListener("click", () => finish("close"));
  el.addEventListener("keydown", (event) => {
    if (event.key === "Escape") finish("wait");
  });
  el.querySelector("[data-rage-wait]")?.focus();
  tone(180, 0.08, "square", 0.02);
}

function glitch() {
  if (reduced()) {
    showStatic("SIGNAL CORRUPTED");
    return;
  }
  const target = document.getElementById("screen");
  if (!target) return;
  const band = () => `${Math.random() * 24}%`;
  const keyframes = [];
  for (let i = 0; i < 6; i += 1) {
    keyframes.push({
      clipPath: `inset(${band()} 0 ${band()} 0)`,
      x: (Math.random() - 0.5) * 18,
      filter: i % 2 ? "hue-rotate(120deg) saturate(2)" : "invert(1) hue-rotate(300deg)",
      duration: 0.055,
    });
  }
  keyframes.push({ clipPath: "inset(0 0 0 0)", x: 0, filter: "none", duration: 0.08 });
  gsap.to(target, {
    keyframes,
    ease: "steps(2, end)",
    clearProps: "clipPath,filter,x",
  });
  tone(240, 0.08, "sawtooth", 0.02);
}

function pixelDissolve() {
  if (reduced()) {
    showStatic("PIXEL DISSOLVE");
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.className = "cw-rage-pixel cw-rage-ui";
  canvas.dataset.cwRageUi = "true";
  document.body.appendChild(canvas);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = width;
  canvas.height = height;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext("2d");
  const colors = ["#00e5ff", "#ff2d95", "#e8ff3b", "#0a0f1a", "#171b27"];
  for (let i = 0; i < 260; i += 1) {
    ctx.fillStyle = colors[Math.floor(Math.random() * colors.length)];
    const size = 4 + Math.random() * 26;
    ctx.fillRect(Math.random() * width, Math.random() * height, size, size);
  }
  const entry = track(canvas);
  gsap.fromTo(
    canvas,
    { opacity: 0 },
    {
      opacity: 0.78,
      duration: 0.1,
      yoyo: true,
      repeat: 1,
      onComplete: () => {
        gsap.to(canvas, {
          opacity: 0,
          duration: 0.35,
          onComplete: () => release(entry),
        });
      },
    },
  );
}

function eyeZoom() {
  if (reduced()) {
    showStatic("EYE CONTACT");
    return;
  }
  const el = makeOverlay("cw-rage-eyezoom");
  el.innerHTML = `
    <div class="cw-rage-eye">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <ellipse cx="50" cy="50" rx="46" ry="28" fill="#d9fbff" stroke="#00e5ff" stroke-width="2"/>
        <circle cx="50" cy="50" r="21" fill="#00a5ba" stroke="#004b55" stroke-width="2"/>
        <circle cx="50" cy="50" r="10" fill="#050a12"/>
        <circle cx="43" cy="43" r="4" fill="#ffffff" opacity="0.8"/>
      </svg>
    </div>`;
  const eye = el.querySelector(".cw-rage-eye");
  const entry = track(el);
  gsap.fromTo(
    eye,
    { scale: 0.35, opacity: 0 },
    {
      scale: 7,
      opacity: 1,
      duration: 1.15,
      ease: "power2.in",
      onComplete: () => {
        gsap.to(el, { opacity: 0, duration: 0.3, onComplete: () => release(entry) });
      },
    },
  );
  tone(90, 0.3, "sine", 0.02);
}

function bsod() {
  const data = copy.rage.bsod;
  const el = makeOverlay("cw-rage-bsod");
  el.setAttribute("role", "alertdialog");
  el.setAttribute("aria-label", data.title);
  el.innerHTML = `
    <div class="cw-rage-bsod__inner">
      <div class="cw-rage-bsod__face">:(</div>
      <h2>${data.title}</h2>
      <p>${data.body}</p>
      <p class="cw-rage-bsod__code">${data.code}</p>
      <p class="cw-rage-bsod__foot">${data.footer}</p>
    </div>`;
  const entry = track(el);
  const onKey = () => close();
  const close = () => {
    window.removeEventListener("keydown", onKey);
    release(entry);
  };
  el.addEventListener("click", close);
  window.addEventListener("keydown", onKey, { once: true });
  schedule(close, 3600);
  tone(70, 0.4, "square", 0.025);
}

function slam() {
  if (reduced()) {
    showStatic("SCREEN SLAM");
    return;
  }
  const screen = document.getElementById("screen");
  if (!screen) return;
  screen.classList.remove("cw-rage-slam");
  void screen.offsetWidth;
  screen.classList.add("cw-rage-slam");
  schedule(() => screen.classList.remove("cw-rage-slam"), 420);
  noise(0.08, 0.025);
}

function flash() {
  if (reduced()) {
    showStatic("MELTDOWN");
    return;
  }
  // 2 pulses in 0.9s = ~2.2 flashes per second, under the 3/sec cap.
  const el = makeOverlay("cw-rage-flash");
  const entry = track(el);
  schedule(() => release(entry), 1000);
  noise(0.1, 0.02);
}

export function breakThing({ count = 1 } = {}) {
  if (state.screen === 0) return 0;
  const candidates = [
    ...document.querySelectorAll(
      "#screen .kicker, #screen .screen__pct, #screen .screen__blurb, #screen .progress-rail, #screen .s6-thermal, #screen .s4-promo, #screen .s2-card, .hud__badge, .site-footer__parody",
    ),
  ].filter(
    (el) =>
      el.isConnected &&
      el.dataset.cwBroken !== "true" &&
      !el.closest?.(".mascot, .cw-rage-ui, .cw-cookie, .cw-catapult, .cw-rick"),
  );

  if (!candidates.length) return 0;
  let broken = 0;

  for (let i = 0; i < count && candidates.length; i += 1) {
    const idx = Math.floor(Math.random() * candidates.length);
    const target = candidates.splice(idx, 1)[0];
    const rect = target.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) continue;

    target.dataset.cwBroken = "true";
    target.style.visibility = "hidden";
    broken += 1;

    if (reduced()) continue;

    const clone = target.cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    Object.assign(clone.style, {
      position: "fixed",
      left: `${rect.left}px`,
      top: `${rect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      margin: "0",
      zIndex: "95",
      pointerEvents: "none",
      outline: "1px solid #ff2d95",
      boxShadow: "0 0 14px rgba(255, 45, 149, 0.45)",
    });
    document.body.appendChild(clone);

    const body = bodyFromElement(clone, {
      vx: (Math.random() > 0.5 ? 1 : -1) * (1.5 + Math.random() * 2.8),
      vy: -1.8 - Math.random() * 1.8,
      angularVelocity: (Math.random() - 0.5) * 0.28,
      restitution: 0.35,
      removeOnExit: true,
      zIndex: 95,
      label: "rage-broken",
    });
    if (!body) fall(clone, { remove: true, distance: 420 });
  }

  if (broken > 0) {
    noise(0.09, 0.03);
    tone(110, 0.08, "sawtooth", 0.025);
  }
  return broken;
}

function breakThings() {
  return breakThing({ count: 3 });
}

const ACTIONS = {
  shake: shakeUI,
  breakThing,
  breakThings,
  clearField,
  hijackCursor,
  bigBubble,
  crack,
  growMascot,
  removePiece,
  wipe,
  unresponsive,
  glitch,
  pixelDissolve,
  eyeZoom,
  bsod,
  slam,
  flash,
};

function runAction(action, ctx = {}) {
  if (!action || busy) return;
  const fn = ACTIONS[action];
  if (!fn) return;
  try {
    fn(ctx);
  } catch (error) {
    console.warn(`[chromewell] rage action "${action}" failed`, error);
  }
}

/* --------------------------------------------------------------------------
   Meltdown: boot log -> collapse -> breakout
   -------------------------------------------------------------------------- */

function collectBrickLabels() {
  const root = document.getElementById("screen");
  const labels = [];
  const seen = new Set();
  if (root) {
    const nodes = root.querySelectorAll(
      "button, h1, h2, h3, p, [data-card], .s4-card, .s3-clause, .s7-card",
    );
    for (const el of nodes) {
      if (el.closest?.(".cw-rage-ui, .mascot, .toast-stack")) continue;
      const text = (el.textContent || "").replace(/\s+/g, " ").trim().toUpperCase();
      if (text.length < 2) continue;
      const label = text.slice(0, 16);
      if (seen.has(label)) continue;
      seen.add(label);
      labels.push(label);
      if (labels.length >= 24) break;
    }
  }
  return labels.length ? labels : [...copy.rage.breakout.brickFallback];
}

function runBootLog({ third = false } = {}) {
  return new Promise((resolve) => {
    const el = makeOverlay("cw-rage-boot");
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", "CHROMEWELL Recovery Console");
    el.innerHTML = `
      <div class="cw-rage-boot__box">
        <div class="kicker">RECOVERY CONSOLE // DO NOT BLINK</div>
        <pre class="cw-rage-boot__log" data-boot-log></pre>
        <button type="button" class="btn btn--danger cw-rage-boot__skip" data-boot-skip hidden>
          ${third ? copy.rage.breakout.thirdSkip : copy.rage.breakout.skip}
        </button>
      </div>`;

    const log = el.querySelector("[data-boot-log]");
    const skip = el.querySelector("[data-boot-skip]");
    const entry = track(el);
    const lines = copy.rage.bootLog;
    let done = false;
    let timer = 0;

    const finish = (skipped = false) => {
      if (done) return;
      done = true;
      if (timer) window.clearTimeout(timer);
      release(entry);
      resolve({ skipped });
    };

    skip?.addEventListener("click", () => finish(true));
    el.addEventListener("keydown", (event) => {
      if (event.key === "Escape") finish(true);
    });

    if (third) {
      skip.hidden = false;
      skip.textContent = copy.rage.breakout.thirdSkip;
      window.setTimeout(() => skip.focus(), 120);
    } else {
      // Fairness valve: even on meltdowns 1–2, offer a skip if the user is stuck.
      window.setTimeout(() => {
        if (!done) {
          skip.hidden = false;
          skip.textContent = copy.rage.breakout.lateSkip;
        }
      }, 12000);
    }

    if (reduced()) {
      log.textContent = lines.join("\n");
      timer = window.setTimeout(() => finish(false), 1500);
      return;
    }

    lines.forEach((line, index) => {
      window.setTimeout(() => {
        if (done) return;
        log.textContent += `${index ? "\n" : ""}${line}`;
        log.scrollTop = log.scrollHeight;
        tone(440 + index * 35, 0.025, "square", 0.008);
      }, index * 170);
    });

    timer = window.setTimeout(() => finish(false), lines.length * 170 + 650);
  });
}

function makeBreakout(labels, { third = false } = {}) {
  return new Promise((resolve) => {
    const el = makeOverlay("cw-breakout");
    el.innerHTML = `
      <div class="cw-breakout__hud">
        <span class="cw-breakout__title">${copy.rage.breakout.title}</span>
        <span class="cw-breakout__count" data-bo-count>${copy.rage.breakout.score}: 0</span>
        <button type="button" class="btn btn--sm btn--ghost" data-bo-mute>${
          isMuted() ? copy.rage.breakout.muted : copy.rage.breakout.unmuted
        }</button>
        <button type="button" class="btn btn--sm btn--danger" data-bo-skip hidden>${
          third ? copy.rage.breakout.thirdSkip : copy.rage.breakout.skip
        }</button>
      </div>
      <canvas class="cw-breakout__canvas" data-bo-canvas></canvas>
      <p class="cw-breakout__hint">${copy.rage.breakout.hint}</p>
      <div class="cw-breakout__win" data-bo-win hidden>
        <div class="kicker">RECOVERY COMPLETE</div>
        <h2>${copy.rage.breakout.win}</h2>
        <p>${pick(copy.rage.breakout.winLines)}</p>
        <p class="cw-breakout__restoring">${copy.rage.breakout.restoring}</p>
      </div>`;

    const canvas = el.querySelector("[data-bo-canvas]");
    const ctx = canvas.getContext("2d");
    const countEl = el.querySelector("[data-bo-count]");
    const skipBtn = el.querySelector("[data-bo-skip]");
    const muteBtn = el.querySelector("[data-bo-mute]");
    const winEl = el.querySelector("[data-bo-win]");

    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.scale(dpr, dpr);

    const source = (labels && labels.length ? labels : copy.rage.breakout.brickFallback).slice(0, 24);
    const cols = Math.min(6, Math.max(3, Math.ceil(Math.sqrt(source.length * 1.4))));
    const rows = Math.ceil(source.length / cols);
    const margin = Math.max(18, width * 0.045);
    const gap = 8;
    const brickW = (width - margin * 2 - gap * (cols - 1)) / cols;
    const brickH = 42;
    const brickTop = 116;
    const palette = ["#00e5ff", "#ff2d95", "#e8ff3b"];

    let bricks = source.map((label, index) => ({
      label,
      x: margin + (index % cols) * (brickW + gap),
      y: brickTop + Math.floor(index / cols) * (brickH + gap),
      w: brickW,
      h: brickH,
      color: palette[index % palette.length],
      alive: true,
    }));

    const paddle = {
      x: width / 2 - 60,
      y: height - 66,
      w: Math.min(170, Math.max(96, width * 0.12)),
      h: 14,
    };
    const ball = {
      x: width / 2,
      y: paddle.y - 20,
      r: 11,
      vx: 0,
      vy: 0,
      speed: 6.4,
      launched: false,
    };
    const particles = [];
    let remaining = bricks.length;
    let finished = false;
    let resolved = false;
    let raf = 0;
    let last = 0;

    const setCount = () => {
      if (countEl) countEl.textContent = `${copy.rage.breakout.score}: ${remaining}`;
    };
    setCount();

    const resetBall = () => {
      ball.launched = false;
      ball.vx = 0;
      ball.vy = 0;
      ball.x = paddle.x + paddle.w / 2;
      ball.y = paddle.y - ball.r - 6;
    };

    const launch = () => {
      if (finished || ball.launched) return;
      ball.launched = true;
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.7;
      ball.vx = Math.cos(angle) * ball.speed;
      ball.vy = Math.sin(angle) * ball.speed;
      tone(880, 0.05, "square", 0.015);
    };

    const spawnParticles = (x, y, color) => {
      if (reduced()) return;
      for (let i = 0; i < 8; i += 1) {
        particles.push({
          x,
          y,
          vx: (Math.random() - 0.5) * 5,
          vy: (Math.random() - 0.5) * 5,
          life: 26,
          color,
        });
      }
    };

    const finish = (result) => {
      // `finished` stops the game loop as soon as a brick clears the board.
      // `resolved` is the one-shot guard for the promise, so the delayed
      // finish after a win can still resolve even though `finished` is true.
      if (resolved) return;
      resolved = true;
      finished = true;
      window.cancelAnimationFrame(raf);
      clearListeners();
      release(entry);
      resolve(result);
    };

    const win = () => {
      if (finished) return;
      finished = true;
      window.cancelAnimationFrame(raf);
      tone(660, 0.08, "sine", 0.02);
      if (winEl) winEl.hidden = false;
      schedule(() => finish({ won: true }), 1400);
    };

    const onPointerMove = (event) => {
      paddle.x = clamp(event.clientX - paddle.w / 2, 10, width - paddle.w - 10);
      if (!ball.launched) {
        ball.x = paddle.x + paddle.w / 2;
        ball.y = paddle.y - ball.r - 6;
      }
    };

    const onPointerDown = (event) => {
      if (event.target.closest("button")) return;
      launch();
    };

    const onKeyDown = (event) => {
      if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
        if (event.target?.closest?.("button")) return;
        event.preventDefault();
        launch();
      }
    };

    const onMute = () => {
      toggleMuted();
      if (muteBtn) {
        muteBtn.textContent = isMuted()
          ? copy.rage.breakout.muted
          : copy.rage.breakout.unmuted;
      }
    };

    const onSkip = () => finish({ skipped: true });

    function clearListeners() {
      window.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
      muteBtn?.removeEventListener("click", onMute);
      skipBtn?.removeEventListener("click", onSkip);
    }

    const entry = track(el, clearListeners);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    el.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    muteBtn?.addEventListener("click", onMute);
    skipBtn?.addEventListener("click", onSkip);

    if (third) {
      skipBtn.hidden = false;
      window.setTimeout(() => skipBtn.focus(), 100);
    } else {
      window.setTimeout(() => {
        if (!finished) {
          skipBtn.hidden = false;
          skipBtn.textContent = copy.rage.breakout.lateSkip;
        }
      }, 22000);
    }

    const update = (dt) => {
      for (const particle of particles) {
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.life -= dt;
      }
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        if (particles[i].life <= 0) particles.splice(i, 1);
      }

      if (!ball.launched) return;

      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      if (ball.x - ball.r < 0) {
        ball.x = ball.r;
        ball.vx = Math.abs(ball.vx);
        tone(500, 0.02, "square", 0.006);
      } else if (ball.x + ball.r > width) {
        ball.x = width - ball.r;
        ball.vx = -Math.abs(ball.vx);
        tone(500, 0.02, "square", 0.006);
      }
      if (ball.y - ball.r < 0) {
        ball.y = ball.r;
        ball.vy = Math.abs(ball.vy);
        tone(500, 0.02, "square", 0.006);
      }

      if (
        ball.vy > 0 &&
        ball.y + ball.r >= paddle.y &&
        ball.y - ball.r <= paddle.y + paddle.h &&
        ball.x > paddle.x - ball.r &&
        ball.x < paddle.x + paddle.w + ball.r
      ) {
        const hit = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
        const angle = clamp(hit, -1, 1) * 1.05;
        const speed = Math.min(13, Math.hypot(ball.vx, ball.vy) * 1.015);
        ball.vx = Math.sin(angle) * speed;
        ball.vy = -Math.abs(Math.cos(angle) * speed);
        ball.y = paddle.y - ball.r - 1;
        tone(320, 0.03, "sine", 0.008);
      }

      for (const brick of bricks) {
        if (!brick.alive) continue;
        const nearX = clamp(ball.x, brick.x, brick.x + brick.w);
        const nearY = clamp(ball.y, brick.y, brick.y + brick.h);
        if (Math.hypot(ball.x - nearX, ball.y - nearY) > ball.r) continue;

        brick.alive = false;
        remaining -= 1;
        setCount();
        spawnParticles(brick.x + brick.w / 2, brick.y + brick.h / 2, brick.color);
        tone(360 + remaining * 18, 0.04, "square", 0.012);

        const overlapX = Math.min(
          Math.abs(ball.x - brick.x),
          Math.abs(ball.x - (brick.x + brick.w)),
        );
        const overlapY = Math.min(
          Math.abs(ball.y - brick.y),
          Math.abs(ball.y - (brick.y + brick.h)),
        );
        if (overlapX < overlapY) ball.vx *= -1;
        else ball.vy *= -1;

        if (remaining <= 0) {
          win();
          return;
        }
        break;
      }

      if (ball.y - ball.r > height) {
        resetBall();
        tone(140, 0.1, "sawtooth", 0.015);
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#04070d";
      ctx.fillRect(0, 0, width, height);

      ctx.strokeStyle = "rgba(0, 229, 255, 0.07)";
      ctx.lineWidth = 1;
      for (let x = 0; x < width; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += 48) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      ctx.font = "600 11px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const brick of bricks) {
        if (!brick.alive) continue;
        ctx.fillStyle = `${brick.color}22`;
        ctx.fillRect(brick.x, brick.y, brick.w, brick.h);
        ctx.strokeStyle = brick.color;
        ctx.globalAlpha = 0.72;
        ctx.strokeRect(brick.x + 0.5, brick.y + 0.5, brick.w - 1, brick.h - 1);
        ctx.globalAlpha = 1;
        ctx.fillStyle = brick.color;
        ctx.fillText(brick.label, brick.x + brick.w / 2, brick.y + brick.h / 2 + 1, brick.w - 10);
      }

      for (const particle of particles) {
        ctx.fillStyle = particle.color;
        ctx.globalAlpha = Math.max(0, particle.life / 26);
        ctx.fillRect(particle.x - 2, particle.y - 2, 4, 4);
      }
      ctx.globalAlpha = 1;

      ctx.fillStyle = "#00e5ff";
      ctx.shadowColor = "rgba(0, 229, 255, 0.7)";
      ctx.shadowBlur = 14;
      ctx.fillRect(paddle.x, paddle.y, paddle.w, paddle.h);
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#00181c";
      ctx.font = "700 8px 'JetBrains Mono', monospace";
      ctx.fillText("CURSOR", paddle.x + paddle.w / 2, paddle.y + paddle.h / 2 + 0.5);

      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
      ctx.fillStyle = "#d9fbff";
      ctx.fill();
      ctx.strokeStyle = "#00e5ff";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r * 0.52, 0, Math.PI * 2);
      ctx.fillStyle = "#00a5ba";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ball.r * 0.25, 0, Math.PI * 2);
      ctx.fillStyle = "#050a12";
      ctx.fill();

      if (!ball.launched) {
        ctx.fillStyle = "rgba(232, 255, 59, 0.9)";
        ctx.font = "700 11px 'JetBrains Mono', monospace";
        ctx.fillText(copy.rage.breakout.launch, width / 2, height - 110);
      }
    };

    const loop = (ts) => {
      if (finished) return;
      if (!last) last = ts;
      const dt = Math.min(2.4, (ts - last) / 16.666);
      last = ts;
      update(dt);
      draw();
      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    canvas.focus?.();
  });
}

async function finishMeltdown() {
  const el = makeOverlay("cw-rage-restore");
  el.innerHTML = `
    <div class="cw-rage-restore__box">
      <div class="kicker">RECOVERY // CHECKPOINT</div>
      <p>${copy.rage.breakout.restoring}<br><span class="mono">${copy.rage.breakout.backupFile}</span></p>
      <div class="cw-rage-restore__bar"><i></i></div>
    </div>`;
  const entry = track(el);
  window.dispatchEvent(
    new CustomEvent("cw:rickroll-open", {
      detail: { trigger: "meltdown", source: "rage" },
    }),
  );
  tone(440, 0.06, "sine", 0.02);
  await wait(reduced() ? 650 : 1400);
  release(entry);

  hooks.restore?.(checkpoint);
  window.dispatchEvent(
    new CustomEvent("cw:decay-heal", { detail: { fraction: 0.5 } }),
  );
  await wait(60);
  setRage(copy.rage.restoreRage, { silent: true });
  hooks.hit?.(copy.rage.humanityOnMeltdown, "meltdown recovery");
  say(lineFor("restore"));
  busy = false;
  broadcast();
}

async function startMeltdown() {
  if (busy) return;

  if (meltdowns >= copy.rage.maxMeltdowns) {
    say(pick(copy.rage.lines.tired));
    setRage(copy.rage.restoreRage, { silent: true });
    return;
  }

  busy = true;
  meltdowns += 1;
  const third = meltdowns >= copy.rage.maxMeltdowns;
  broadcast();

  // A meltdown replaces whatever smaller retaliation was still on screen.
  // Clear those overlays before the meltdown's own effects are created.
  clearTransientEffects();

  noise(0.12, 0.03);
  tone(65, 0.3, "sawtooth", 0.03);

  flash();
  schedule(() => crack(), 90);
  if (!reduced()) {
    schedule(() => glitch(), 200);
  }

  const labels = collectBrickLabels();

  try {
    const boot = await runBootLog({ third });
    if (boot.skipped) {
      await finishMeltdown();
      return;
    }

    collapseAll(document.body);
    await wait(reduced() ? 350 : 900);

    await makeBreakout(labels, { third });
    await finishMeltdown();
  } catch (error) {
    console.warn("[chromewell] meltdown sequence failed", error);
    clearTransientEffects();
    try {
      hooks.restore?.(checkpoint);
    } catch {
      // The screen may already be gone; recovery is best-effort.
    }
    setRage(copy.rage.restoreRage, { silent: true });
    busy = false;
  }
}

/* --------------------------------------------------------------------------
   Public lifecycle
   -------------------------------------------------------------------------- */

export function setCheckpoint(next = {}) {
  checkpoint = {
    ...checkpoint,
    ...next,
    flags: { ...state.flags },
  };
  return { ...checkpoint };
}

export function getCheckpoint() {
  return { ...checkpoint, flags: { ...checkpoint.flags } };
}

export function getRageSnapshot() {
  const stage = stageFor(rage);
  return {
    rage: Math.round(rage),
    stage: stage.id,
    stageLabel: stage.label,
    meltdowns,
    maxMeltdowns: copy.rage.maxMeltdowns,
    busy,
    checkpoint: getCheckpoint(),
  };
}

function resetRage() {
  rage = copy.rage.start;
  stageIndex = 0;
  meltdowns = 0;
  busy = false;
  lastReactionAt = 0;
  ruleCooldowns.clear();
  stageTriggers.clear();
  clearTransientEffects();
  broadcast();
}

export function initRage(nextHooks = {}) {
  hooks = nextHooks || {};
  if (brain) return getRageSnapshot();

  brain = createBrain({ onSignal: handleSignal });

  unsubs.push(
    on("move", () => addRage(-copy.rage.decayOnProgress)),
    on("screen", () => addRage(-copy.rage.decayOnScreen)),
    on("popup:threefold", () => addRage(-6)),
    on("reset", resetRage),
  );

  broadcast();
  return getRageSnapshot();
}

export function destroyRage() {
  brain?.destroy();
  brain = null;
  unsubs.forEach((unsubscribe) => unsubscribe());
  unsubs.length = 0;
  clearTransientEffects();
  hooks = {};
}

export default {
  init: initRage,
  destroy: destroyRage,
  setRage,
  addRage,
  setCheckpoint,
  getCheckpoint,
  snapshot: getRageSnapshot,
  clearTransientEffects,
};
