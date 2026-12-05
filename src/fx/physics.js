import Matter from "matter-js";
import { gsap } from "gsap";
import { prefersReducedMotion } from "./text.js";

/**
 * DOM-synced Matter.js world.
 *
 * Rules:
 *  - Never more than ~60 bodies.
 *  - Every body can be removed/restored cleanly on screen unmount.
 *  - Reduced-motion users get the GSAP fake-fall instead.
 */

const { Engine, Composite, Bodies, Body } = Matter;
const MAX_BODIES = 60;
const FIXED_STEP = 1000 / 60; // Matter's recommended max delta

let engine = null;
let rafId = 0;
let running = false;
let lastTime = 0;
let boundaries = [];
let resizeHandler = null;

/** body.id → { body, el, w, h, prevStyle, removeOnExit } */
const records = new Map();
/** Elements hidden by the reduced-motion fake collapse; restored by stop(). */
const fakeCollapsed = new Set();

export function isPhysicsEnabled() {
  return !prefersReducedMotion() && typeof window !== "undefined";
}

function ensureEngine() {
  if (engine) return engine;
  engine = Engine.create({ enableSleeping: false });
  engine.gravity.y = 1;
  engine.gravity.scale = 0.001;
  ensureBounds();
  return engine;
}

function ensureBounds() {
  if (!engine) return;
  if (boundaries.length) Composite.remove(engine.world, boundaries);

  const w = window.innerWidth;
  const h = window.innerHeight;
  const t = 240;
  const staticOpts = { isStatic: true, friction: 0.7, restitution: 0.02 };

  const floor = Bodies.rectangle(w / 2, h + t / 2 - 16, w + 600, t, staticOpts);
  const left = Bodies.rectangle(-t / 2 + 6, h / 2, t, h * 4, staticOpts);
  const right = Bodies.rectangle(w + t / 2 - 6, h / 2, t, h * 4, staticOpts);

  boundaries = [floor, left, right];
  Composite.add(engine.world, boundaries);
}

function restoreElement(record, { hide = false } = {}) {
  const { el, prevStyle } = record;
  if (!el || !el.isConnected) return;
  el.classList.remove("is-physics");
  if (hide) {
    el.style.display = "none";
    return;
  }
  if (prevStyle == null) el.removeAttribute("style");
  else el.setAttribute("style", prevStyle);
}

function removeRecord(record, options = {}) {
  if (!record) return;
  if (engine) Composite.remove(engine.world, record.body);
  records.delete(record.body.id);
  if (record.removeOnExit) {
    record.el?.remove();
  } else {
    restoreElement(record, options);
  }
}

function capBodies() {
  while (records.size >= MAX_BODIES) {
    const oldest = records.values().next().value;
    if (!oldest) break;
    removeRecord(oldest, { hide: false });
  }
}

/**
 * Turn a DOM element into a fixed-position physics body.
 * Returns the Matter body, or null when physics is disabled.
 */
export function bodyFromElement(el, options = {}) {
  if (!isPhysicsEnabled() || !el || !el.isConnected) return null;
  if (el.__cwPhysId && records.has(el.__cwPhysId)) {
    return records.get(el.__cwPhysId).body;
  }

  const rect = el.getBoundingClientRect();
  if (rect.width < 2 || rect.height < 2) return null;

  ensureEngine();
  ensureBounds();
  capBodies();

  const prevStyle = el.getAttribute("style");
  const body = Bodies.rectangle(
    rect.left + rect.width / 2,
    rect.top + rect.height / 2,
    rect.width,
    rect.height,
    {
      angle: options.angle ?? 0,
      frictionAir: options.frictionAir ?? 0.018,
      friction: options.friction ?? 0.5,
      restitution: options.restitution ?? 0.12,
      density: options.density ?? 0.0012,
      label: options.label || el.className || el.tagName,
    },
  );

  Body.setVelocity(body, {
    x: options.vx ?? gsap.utils.random(-1.2, 1.2),
    y: options.vy ?? gsap.utils.random(-1.5, 0.2),
  });
  Body.setAngularVelocity(body, options.angularVelocity ?? gsap.utils.random(-0.12, 0.12));

  el.classList.add("is-physics");
  el.style.position = "fixed";
  el.style.left = "0";
  el.style.top = "0";
  el.style.width = `${rect.width}px`;
  el.style.height = `${rect.height}px`;
  el.style.margin = "0";
  el.style.boxSizing = "border-box";
  el.style.transformOrigin = "0 0";
  el.style.zIndex = String(options.zIndex ?? 85);
  el.style.pointerEvents = "none";
  el.style.willChange = "transform";
  el.style.display = el.style.display || "";

  const record = {
    body,
    el,
    w: rect.width,
    h: rect.height,
    prevStyle,
    removeOnExit: Boolean(options.removeOnExit),
  };

  body.__cw = record;
  records.set(body.id, record);
  el.__cwPhysId = body.id;
  Composite.add(engine.world, body);
  startLoop();
  return body;
}

function tick(now) {
  if (!running || !engine) return;

  const frameDelta = Math.min(now - (lastTime || now - FIXED_STEP), 50);
  lastTime = now;

  if (!document.hidden) {
    // Matter recommends <= 16.667ms per step. Use a small fixed-step
    // accumulator so slow frames don't trigger the warning or destabilize
    // the simulation.
    let remaining = frameDelta;
    while (remaining > 0) {
      const step = Math.min(remaining, FIXED_STEP);
      Engine.update(engine, step);
      remaining -= step;
    }

    for (const record of [...records.values()]) {
      const { body, el, w, h } = record;
      if (!el.isConnected) {
        removeRecord(record, { hide: false });
        continue;
      }

      const x = body.position.x - w / 2;
      const y = body.position.y - h / 2;
      el.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${body.angle.toFixed(4)}rad)`;

      const farBelow = body.position.y > window.innerHeight + 500;
      const farLeft = body.position.x < -500;
      const farRight = body.position.x > window.innerWidth + 500;
      if (farBelow || farLeft || farRight) {
        removeRecord(record, { hide: !record.removeOnExit });
      }
    }
  }

  rafId = window.requestAnimationFrame(tick);
}

export function syncLoop() {
  startLoop();
}

function startLoop() {
  if (running) return;
  running = true;
  lastTime = performance.now();

  if (!resizeHandler) {
    resizeHandler = () => {
      if (!engine) return;
      ensureBounds();
    };
    window.addEventListener("resize", resizeHandler, { passive: true });
  }

  rafId = window.requestAnimationFrame(tick);
}

/** Push bodies away from a point (the overheating checkout fan). */
export function wind(x, y, strength = 0.006, radius = 360) {
  if (!engine || !running) return 0;
  let affected = 0;

  for (const record of records.values()) {
    const { body } = record;
    const dx = body.position.x - x;
    const dy = body.position.y - y;
    const distance = Math.hypot(dx, dy);
    if (distance > radius || distance < 1) continue;

    const falloff = 1 - distance / radius;
    const force = strength * falloff * Math.max(body.mass, 0.2);
    Body.applyForce(body, body.position, {
      x: (dx / distance) * force,
      y: (dy / distance) * force - force * 0.15,
    });
    affected += 1;
  }

  return affected;
}

/** GSAP fallback used by HUD piece drops and reduced-motion mode. */
export function fall(el, options = {}) {
  if (!el) return null;
  const {
    distance = window.innerHeight * 0.8,
    rotation = gsap.utils.random(-140, 140),
    duration = gsap.utils.random(0.75, 1.3),
    remove = true,
    onComplete,
  } = options;

  el.classList.add("cw-falling");
  if (getComputedStyle(el).position !== "fixed") {
    const rect = el.getBoundingClientRect();
    el.style.position = "fixed";
    el.style.left = `${rect.left}px`;
    el.style.top = `${rect.top}px`;
    el.style.width = `${rect.width}px`;
    el.style.height = `${rect.height}px`;
    el.style.margin = "0";
    el.style.zIndex = "88";
    el.style.pointerEvents = "none";
  }

  if (prefersReducedMotion()) {
    el.style.opacity = "0";
    if (remove) el.remove();
    onComplete?.();
    return null;
  }

  return gsap.to(el, {
    y: distance,
    x: gsap.utils.random(-60, 60),
    rotation,
    opacity: 0,
    duration,
    ease: "power1.in",
    onComplete() {
      if (remove) el.remove();
      else el.style.display = "none";
      onComplete?.();
    },
  });
}

/** Collapse a subtree. Explicit [data-collapse] nodes win. */
export function collapseAll(rootEl, options = {}) {
  if (!rootEl) return 0;

  if (!isPhysicsEnabled()) {
    fakeCollapseAll(rootEl, options);
    return 0;
  }

  const explicit = [...rootEl.querySelectorAll("[data-collapse]")];
  const candidates = explicit.length
    ? explicit
    : [...rootEl.querySelectorAll("h1, h2, h3, p, button, .panel, .screen__panel")];

  let made = 0;
  for (const el of candidates) {
    if (made >= MAX_BODIES) break;
    if (el.closest(".notation, .mascot, .toast-stack")) continue;
    if (el.__cwPhysId) continue;
    const body = bodyFromElement(el, {
      vx: gsap.utils.random(-3.4, 3.4),
      vy: gsap.utils.random(-2.4, 0.4),
      angularVelocity: gsap.utils.random(-0.22, 0.22),
      zIndex: 86 + made,
      label: "collapse",
    });
    if (body) made += 1;
  }

  if (made) startLoop();
  return made;
}

export function fakeCollapseAll(rootEl, options = {}) {
  const selector = options.selector || "[data-collapse]";
  let els = [...rootEl.querySelectorAll(selector)];
  if (!els.length) els = [...rootEl.querySelectorAll("h1, h2, h3, p, button, .panel")];

  els.slice(0, MAX_BODIES).forEach((el, index) => {
    if (el.closest(".notation, .mascot, .toast-stack")) return;
    fakeCollapsed.add(el);
    const reduced = prefersReducedMotion();
    gsap.to(el, {
      y: reduced ? 0 : gsap.utils.random(80, window.innerHeight * 0.7),
      x: reduced ? 0 : gsap.utils.random(-120, 120),
      rotation: reduced ? 0 : gsap.utils.random(-12, 12),
      opacity: 0,
      duration: reduced ? 0.2 : gsap.utils.random(0.7, 1.3),
      delay: reduced ? 0 : index * 0.015,
      ease: "power1.in",
      onComplete: () => {
        el.style.visibility = "hidden";
      },
    });
  });
}

export function bodyCount() {
  return records.size;
}

/** Stop the world and restore every element we borrowed. */
export function stop() {
  running = false;
  if (rafId) window.cancelAnimationFrame(rafId);
  rafId = 0;

  for (const record of [...records.values()]) {
    removeRecord(record, { hide: false });
  }
  records.clear();

  // The reduced-motion collapse hides elements with visibility instead of
  // handing them to Matter. Restore them here, or HUD controls stay invisible
  // after a checkpoint restore.
  for (const el of fakeCollapsed) {
    gsap.killTweensOf(el);
    gsap.set(el, { clearProps: "opacity,transform,x,y,rotation" });
    el.style.visibility = "";
  }
  fakeCollapsed.clear();

  if (engine) {
    Composite.clear(engine.world, false, true);
    Engine.clear(engine);
    engine = null;
  }

  boundaries = [];
  lastTime = 0;

  if (resizeHandler) {
    window.removeEventListener("resize", resizeHandler);
    resizeHandler = null;
  }

  // Clean up HUD piece clones and any fake-fall leftovers.
  document.querySelectorAll(".cw-falling").forEach((el) => el.remove());
}

export function destroy() {
  stop();
}
