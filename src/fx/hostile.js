import { gsap } from "gsap";
import { copy, pick } from "../copy.js";
import { prefersReducedMotion } from "./text.js";
import { getHostileModifiers } from "./overload.js";

/**
 * HOSTILE CLICK ENGINE
 *
 * One controller per clickable element. Assignments live in copy.hostile so a
 * designer can re-cast the entire portal without touching screen modules.
 *
 * Fairness contract:
 *  - every dodging personality yields after 3–5 attempts (corruption-scaled)
 *  - keyboard activation (Enter/Space) always passes through untouched
 *  - reduced-motion users get a short delay instead of movement
 *  - only 2–3 controls per screen are activated; everything else is registered
 *    with a personality but stays polite.
 */

const PERSONALITIES = new Set([
  "knight",
  "bishop",
  "rook",
  "pawn",
  "queen",
  "king",
  "lag",
  "ghost",
  "ice",
  "shrink",
  "hold",
]);

const instances = new WeakMap();
const records = new Set();
const dynamicSeen = new WeakSet();

let observer = null;
let stylesInjected = false;

function corruptionLevel() {
  const raw = Number(document.body?.dataset?.c || 0);
  return Number.isFinite(raw) ? Math.min(2, Math.max(0, raw)) : 0;
}

function yieldAttempts() {
  return copy.hostile.attemptsByCorruption[corruptionLevel()] ?? 3;
}

function emit(name, detail) {
  window.dispatchEvent(new CustomEvent(`cw:hostile-${name}`, { detail }));
}

function notify(message, tone = "cyan", ttl = 3200) {
  if (!message) return;
  emit("toast", { message, tone, ttl });
}

function say(message) {
  if (!message) return;
  emit("say", { message });
}

function fail(amount = 1, label = "hostile click") {
  emit("fail", { amount, label });
}

function labelOf(el) {
  const text = (el.textContent || "").replace(/\s+/g, " ").trim();
  if (text) return text.slice(0, 42);
  return el.getAttribute("aria-label") || el.getAttribute("title") || el.tagName.toLowerCase();
}

function ensureStyles() {
  if (stylesInjected || typeof document === "undefined") return;
  if (document.getElementById("cw-hostile-styles")) {
    stylesInjected = true;
    return;
  }

  const style = document.createElement("style");
  style.id = "cw-hostile-styles";
  style.textContent = `
    .cw-hostile-active { position: relative; }
    .cw-hostile-anchor { position: relative; }

    .cw-hostile-check::after {
      content: "CHECK";
      position: absolute; top: -11px; right: -9px; z-index: 9;
      padding: 2px 5px; background: var(--yellow, #e8ff3b); color: #10130a;
      font: 700 8px/1 "JetBrains Mono", monospace; letter-spacing: 0.08em;
      pointer-events: none;
    }

    .cw-hostile-premium::after {
      content: "PREMIUM";
      position: absolute; top: -11px; right: -9px; z-index: 9;
      padding: 2px 5px; background: var(--magenta, #ff2d95); color: #fff;
      font: 700 8px/1 "JetBrains Mono", monospace; letter-spacing: 0.08em;
      pointer-events: none;
    }

    .cw-hostile-yielded {
      outline: 1px dashed rgba(0, 229, 255, 0.42);
      outline-offset: 2px;
    }

    .cw-hold-meter {
      position: absolute; left: 0; right: 0; bottom: -7px; height: 4px;
      background: #1d2432; opacity: 0; pointer-events: none; z-index: 8;
    }
    .cw-hold-meter.is-on { opacity: 1; }
    .cw-hold-meter > i {
      display: block; height: 100%; width: var(--p, 0%);
      background: var(--yellow, #e8ff3b);
      box-shadow: 0 0 8px rgba(232, 255, 59, 0.5);
    }

    .cw-ghost-real {
      position: absolute; opacity: 0; margin: 0; padding: 0; border: 0;
      background: transparent; z-index: 6; pointer-events: auto; cursor: crosshair;
      outline-offset: 2px;
    }
    .cw-ghost-real:focus { outline: none; }

    .cw-ice {
      position: fixed; inset: 0; z-index: 9998; display: grid; place-items: center;
      padding: 20px; background: rgba(3, 6, 12, 0.86); backdrop-filter: blur(4px);
    }
    .cw-ice__box {
      width: min(430px, 100%); border: 1px solid var(--magenta, #ff2d95);
      background: #151a27; padding: 22px; font-family: "JetBrains Mono", monospace;
      box-shadow: 0 30px 90px rgba(0, 0, 0, 0.7);
    }
    .cw-ice__kicker { font-size: 9px; letter-spacing: 0.16em; color: var(--magenta, #ff2d95); }
    .cw-ice h2 { margin: 8px 0; font-size: 22px; color: #f3f5ff; letter-spacing: -0.02em; }
    .cw-ice p { font-size: 11px; line-height: 1.6; color: #bac9cc; margin: 0 0 14px; }
    .cw-ice__nodes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
    .cw-ice__nodes button {
      min-height: 52px; background: #0e131e; border: 1px solid #3b494c;
      color: #dee2f2; font: 700 20px "JetBrains Mono", monospace; cursor: pointer;
    }
    .cw-ice__nodes button:hover { border-color: var(--cyan, #00e5ff); color: var(--cyan, #00e5ff); }
    .cw-ice__status { margin: 12px 0; font-size: 10px; letter-spacing: 0.08em; color: var(--yellow, #e8ff3b); }
    .cw-ice__status.is-bad { color: var(--red, #ff4d6d); }
    .cw-ice__abort { width: 100%; margin-top: 8px; }
  `;
  document.head.appendChild(style);
  stylesInjected = true;
}

function clickableSelector() {
  return [
    "button",
    "[role='button']",
    "a[href]",
    "input[type='button']",
    "input[type='submit']",
    "input[type='reset']",
    "canvas[data-breakout]",
    "[data-track]",
  ].join(",");
}

function isIgnored(el) {
  if (!el || el.nodeType !== 1 || !el.closest) return true;
  if (
    el.closest(
      ".cw-hostile-ui, .cw-ghost-real, .is-physics, .cw-falling, .cw-cookie, .cw-rick, .cw-catapult, .cw-gesture",
    )
  ) {
    return true;
  }
  if (el.closest("[data-cw-hostile-ui], [data-cw-ui]")) return true;
  // Rage overlays own their own interactions (dialogs, boot log, breakout).
  // The hostile engine must never register or dodge them.
  if (el.closest(".cw-rage-ui, .cw-breakout, [data-cw-rage-ui]")) return true;
  // The mute control is a safety valve. It must always work.
  if (el.closest("[data-mute]")) return true;
  if (el.getAttribute("aria-hidden") === "true") return true;
  return false;
}

function findAssignment(el) {
  for (const entry of copy.hostile.assignments) {
    try {
      if (el.matches(entry.selector)) return entry;
    } catch {
      // A bad selector in the config should never take down the portal.
    }
  }
  return { personality: copy.hostile.defaultPersonality };
}

export function registerClickables(root) {
  if (!root) return;
  ensureStyles();
  const selector = clickableSelector();
  const list = [];
  if (root.nodeType === 1 && root.matches?.(selector)) list.push(root);
  root.querySelectorAll?.(selector).forEach((el) => list.push(el));

  for (const el of list) {
    if (isIgnored(el)) continue;
    if (!el.dataset.hostile) {
      el.dataset.hostile = findAssignment(el).personality;
    }
  }
}

function containerFor(el) {
  return (
    el.closest(".hud") ||
    el.closest(".s7-card") ||
    el.closest(".screen__panel") ||
    el.closest(".modal") ||
    el.closest(".net-window") ||
    el.closest(".cw-cookie") ||
    el.closest(".cw-rick") ||
    el.closest(".cw-catapult") ||
    el.closest(".cookie") ||
    el.closest(".site-footer") ||
    document.body
  );
}

function boundsFor(el, container, padding = 6) {
  const rect = el.getBoundingClientRect();
  const box = container.getBoundingClientRect();
  const currentX = Number(gsap.getProperty(el, "x")) || 0;
  const currentY = Number(gsap.getProperty(el, "y")) || 0;
  const baseLeft = rect.left - currentX;
  const baseRight = rect.right - currentX;
  const baseTop = rect.top - currentY;
  const baseBottom = rect.bottom - currentY;

  return {
    x: currentX,
    y: currentY,
    minX: box.left - baseLeft + padding,
    maxX: box.right - baseRight - padding,
    minY: box.top - baseTop + padding,
    maxY: box.bottom - baseBottom - padding,
  };
}

function moveTo(el, container, targetX, targetY, options = {}) {
  if (prefersReducedMotion()) return null;
  const b = boundsFor(el, container);
  const x = Math.min(b.maxX, Math.max(b.minX, targetX));
  const y = Math.min(b.maxY, Math.max(b.minY, targetY));
  return gsap.to(el, {
    x,
    y,
    duration: options.duration ?? 0.24,
    ease: options.ease ?? "power2.out",
    overwrite: "auto",
  });
}

function activateNow(el) {
  if (!el || !el.isConnected) return;
  el.__cwHostileBypass = true;
  try {
    el.click();
  } finally {
    el.__cwHostileBypass = false;
  }
}

function activate(el) {
  if (!el || !el.isConnected) return;
  const lag = getHostileModifiers().lagMs;
  if (lag > 0) {
    window.setTimeout(() => activateNow(el), lag);
    return;
  }
  activateNow(el);
}

function makeController(el, personality, opts = {}) {
  ensureStyles();

  const ctrl = {
    el,
    personality,
    opts,
    attempts: 0,
    yieldAt: Number(opts.yieldAt) || yieldAttempts(),
    yielded: false,
    destroyed: false,
    reduced: prefersReducedMotion(),
    lastDodge: 0,
    lastCheck: 0,
    pendingLag: 0,
    kingChecked: false,
    holdState: "idle",
    holdRaf: 0,
    holdStart: 0,
    holdTarget: 0,
    holdExponent: 1.3,
    holdMeter: null,
    holdHandlers: null,
    ghostReal: null,
    ghostParent: null,
    ghostParentPrev: "",
    ghostHandlers: null,
    iceOverlay: null,
  };

  const label = opts.label || labelOf(el);

  function announceTaunt() {
    const line = copy.hostile.taunts[personality] || copy.hostile.taunts.rook;
    notify(line, "magenta", 3000);
    say(line);
  }

  function yieldNow(line) {
    if (ctrl.yielded) return;
    ctrl.yielded = true;
    el.dataset.hostileYielded = "true";
    el.classList.add("cw-hostile-yielded");
    cleanupBehavior();

    gsap.killTweensOf(el);
    if (personality !== "pawn") {
      gsap.to(el, {
        x: 0,
        y: 0,
        scale: 1,
        rotate: 0,
        duration: 0.22,
        ease: "power2.out",
        overwrite: "auto",
      });
    }

    const message = line || pick(copy.hostile.yieldLines);
    notify(`YIELDED // ${message}`, "yellow", 3400);
    say(message);
    emit("yield", { personality, message, label, el });
  }

  function scheduleReturn() {
    if (ctrl.returnTimer) window.clearTimeout(ctrl.returnTimer);
    ctrl.returnTimer = window.setTimeout(() => {
      ctrl.returnTimer = 0;
      if (ctrl.destroyed || ctrl.yielded || ctrl.reduced) return;
      ctrl.attempts = 0;
      gsap.to(el, {
        x: 0,
        y: 0,
        scale: 1,
        duration: 0.35,
        ease: "power2.out",
        overwrite: "auto",
      });
    }, 2600);
  }

  function dodge() {
    if (ctrl.destroyed || ctrl.yielded || ctrl.reduced) return;
    scheduleReturn();
    const container = containerFor(el);
    const b = boundsFor(el, container, 4);
    const navBoost = el.closest(".hud__nav") ? 2.3 : 1;
    const step = Math.max(20, Math.min(42, el.offsetWidth || 36)) * navBoost;

    if (personality === "knight") {
      const sx = Math.random() < 0.5 ? -1 : 1;
      const sy = Math.random() < 0.5 ? -1 : 1;
      moveTo(el, container, b.x + sx * step * 2, b.y + sy * step, { duration: 0.26 });
    } else if (personality === "bishop") {
      const sx = Math.random() < 0.5 ? -1 : 1;
      const sy = Math.random() < 0.5 ? -1 : 1;
      moveTo(el, container, b.x + sx * step * 2, b.y + sy * step * 2, { duration: 0.24 });
    } else if (personality === "rook") {
      const edges = [
        { distance: Math.abs(b.x - b.minX), x: b.minX, y: b.y },
        { distance: Math.abs(b.maxX - b.x), x: b.maxX, y: b.y },
        { distance: Math.abs(b.y - b.minY), x: b.x, y: b.minY },
        { distance: Math.abs(b.maxY - b.y), x: b.x, y: b.maxY },
      ].sort((a, z) => a.distance - z.distance);
      moveTo(el, container, edges[0].x, edges[0].y, { duration: 0.2, ease: "power3.out" });
    } else if (personality === "queen") {
      const x = b.minX + Math.random() * Math.max(1, b.maxX - b.minX);
      const y = b.minY + Math.random() * Math.max(1, b.maxY - b.minY);
      moveTo(el, container, x, y, { duration: 0.32, ease: "power3.out" });
    }
  }

  function stepPawn() {
    const container = containerFor(el);
    const b = boundsFor(el, container, 4);
    const step = Math.max(26, Math.min(46, el.offsetHeight || 36));
    moveTo(el, container, b.x, b.y - step, { duration: 0.22 });
  }

  function setupGhost() {
    if (ctrl.reduced || ctrl.ghostReal || !el.parentElement) return;
    const parent = el.parentElement;
    ctrl.ghostParent = parent;
    ctrl.ghostParentPrev = parent.style.position;
    if (getComputedStyle(parent).position === "static") {
      parent.style.position = "relative";
    }

    const rect = el.getBoundingClientRect();
    const real = document.createElement("button");
    real.type = "button";
    real.className = "cw-ghost-real";
    real.dataset.cwHostileUi = "true";
    real.setAttribute("aria-hidden", "true");
    real.tabIndex = -1;
    real.style.width = `${Math.max(26, rect.width)}px`;
    real.style.height = `${Math.max(26, rect.height)}px`;

    const offsetX = Math.min(Math.max(44, rect.width * 0.72), 96);
    const offsetY = Math.min(30, Math.max(18, rect.height * 0.62));
    real.style.left = `${el.offsetLeft + offsetX}px`;
    real.style.top = `${el.offsetTop - offsetY}px`;

    const onRealEnter = () => {
      real.style.outline = "1px dashed rgba(0,229,255,0.55)";
    };
    const onRealLeave = () => {
      real.style.outline = "none";
    };
    const onRealClick = (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (ctrl.destroyed) return;
      ctrl.yielded = true;
      el.dataset.hostileYielded = "true";
      cleanupGhost();
      notify("Real button located. The decoy was a subscription.", "ok", 3200);
      say("You found the real button. It was here the whole time.");
      activate(el);
    };

    real.addEventListener("pointerenter", onRealEnter);
    real.addEventListener("pointerleave", onRealLeave);
    real.addEventListener("click", onRealClick, true);

    ctrl.ghostReal = real;
    ctrl.ghostHandlers = { onRealEnter, onRealLeave, onRealClick };
    parent.appendChild(real);
  }

  function cleanupGhost() {
    if (!ctrl.ghostReal) return;
    const real = ctrl.ghostReal;
    const handlers = ctrl.ghostHandlers;
    if (handlers) {
      real.removeEventListener("pointerenter", handlers.onRealEnter);
      real.removeEventListener("pointerleave", handlers.onRealLeave);
      real.removeEventListener("click", handlers.onRealClick, true);
    }
    real.remove();
    ctrl.ghostReal = null;
    ctrl.ghostHandlers = null;
    if (ctrl.ghostParent) {
      ctrl.ghostParent.style.position = ctrl.ghostParentPrev;
      ctrl.ghostParent = null;
    }
  }

  function cleanupIce() {
    if (!ctrl.iceOverlay) return;
    ctrl.iceOverlay.remove();
    ctrl.iceOverlay = null;
  }

  function openIce() {
    if (ctrl.iceOverlay) return;

    const overlay = document.createElement("div");
    overlay.className = "cw-ice cw-hostile-ui";
    overlay.dataset.cwHostileUi = "true";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "ICE breaker security check");

    const nodes = [1, 2, 3]
      .map((value) => ({ value, sort: Math.random() }))
      .sort((a, b) => a.sort - b.sort)
      .map((entry) => entry.value);

    overlay.innerHTML = `
      <div class="cw-ice__box">
        <div class="cw-ice__kicker">ICE BREAKER // SECURITY THEATRE</div>
        <h2>BREAK THE ICE</h2>
        <p>Click the nodes in ascending order: 1 → 2 → 3. This measures nothing, but it measures it securely.</p>
        <div class="cw-ice__nodes">
          ${nodes.map((value) => `<button type="button" data-cw-ice-node="${value}">${value}</button>`).join("")}
        </div>
        <div class="cw-ice__status" data-cw-ice-status>SEQUENCE: 1 → 2 → 3</div>
        <button type="button" class="btn btn--ghost cw-ice__abort" data-cw-ice-abort>ABORT HACK</button>
      </div>`;

    document.body.appendChild(overlay);
    ctrl.iceOverlay = overlay;

    let next = 1;
    const status = overlay.querySelector("[data-cw-ice-status]");

    const close = () => {
      cleanupIce();
      el.focus?.();
    };

    const onKey = (event) => {
      if (event.key === "Escape") close();
    };

    overlay.addEventListener("keydown", onKey);
    overlay.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;

      if (button.matches("[data-cw-ice-abort]")) {
        close();
        return;
      }

      const value = Number(button.dataset.cwIceNode);
      if (!value) return;

      if (value === next) {
        button.style.borderColor = "var(--cyan, #00e5ff)";
        button.style.color = "var(--cyan, #00e5ff)";
        next += 1;

        if (status) {
          status.textContent = next > 3 ? "ICE BROKEN" : `SEQUENCE: ${next} → 3`;
          status.classList.remove("is-bad");
        }

        if (next > 3) {
          ctrl.yielded = true;
          el.dataset.hostileYielded = "true";
          cleanupIce();
          notify("ICE broken. Access granted. This time.", "ok", 3200);
          say("ICE broken. The button was never the hard part.");
          activate(el);
        }
        return;
      }

      next = 1;
      ctrl.attempts += 1;
      fail(1, "failed ICE sequence");
      if (status) {
        status.textContent = "SEQUENCE RESET // WRONG NODE";
        status.classList.add("is-bad");
        setTimeout(() => status?.classList.remove("is-bad"), 700);
      }

      if (ctrl.attempts >= ctrl.yieldAt) {
        ctrl.yielded = true;
        el.dataset.hostileYielded = "true";
        cleanupIce();
        notify("ICE melted from shame. Access granted.", "ok", 3200);
        say("The ICE melted. Please do not tell security.");
        activate(el);
      }
    });

    overlay.querySelector("[data-cw-ice-node]")?.focus();
  }

  function cleanupHold() {
    if (ctrl.holdRaf) cancelAnimationFrame(ctrl.holdRaf);
    ctrl.holdRaf = 0;
    if (ctrl.holdMeter) {
      ctrl.holdMeter.remove();
      ctrl.holdMeter = null;
    }
    el.classList.remove("cw-hostile-anchor");
    if (ctrl.holdHandlers) {
      el.removeEventListener("pointerdown", ctrl.holdHandlers.onDown);
      el.removeEventListener("pointerup", ctrl.holdHandlers.onUp);
      el.removeEventListener("pointercancel", ctrl.holdHandlers.onUp);
      el.removeEventListener("pointerleave", ctrl.holdHandlers.onUp);
      ctrl.holdHandlers = null;
    }
  }

  function setupHold() {
    if (ctrl.reduced || ctrl.holdMeter) return;

    const meter = document.createElement("span");
    meter.className = "cw-hold-meter cw-hostile-ui";
    meter.dataset.cwHostileUi = "true";
    meter.innerHTML = "<i></i>";
    el.classList.add("cw-hostile-anchor");
    el.appendChild(meter);
    ctrl.holdMeter = meter;

    const onDown = (event) => {
      if (ctrl.destroyed || ctrl.yielded || ctrl.reduced) return;
      if (event.button !== undefined && event.button !== 0) return;

      ctrl.holdState = "holding";
      ctrl.holdStart = performance.now();
      ctrl.holdTarget = 850 + Math.random() * 1100;
      ctrl.holdExponent = 1.15 + Math.random() * 0.5;
      meter.classList.add("is-on");
      meter.style.setProperty("--p", "0%");

      const tick = (now) => {
        if (ctrl.destroyed || ctrl.holdState !== "holding") return;
        const raw = Math.min(1, (now - ctrl.holdStart) / ctrl.holdTarget);
        const progress = Math.pow(raw, ctrl.holdExponent);
        meter.style.setProperty("--p", `${Math.round(progress * 100)}%`);

        if (progress >= 1) {
          ctrl.holdState = "success";
          ctrl.yielded = true;
          el.dataset.hostileYielded = "true";
          meter.classList.remove("is-on");
          notify("HOLD COMPLETE // The button is now your friend.", "ok", 3000);
          say(pick(copy.hostile.yieldLines));
          cleanupHold();
          return;
        }

        ctrl.holdRaf = requestAnimationFrame(tick);
      };

      cancelAnimationFrame(ctrl.holdRaf);
      ctrl.holdRaf = requestAnimationFrame(tick);
    };

    const onUp = () => {
      if (ctrl.holdState !== "holding") return;

      ctrl.holdState = "fail";
      cancelAnimationFrame(ctrl.holdRaf);
      ctrl.holdRaf = 0;
      meter.classList.remove("is-on");
      ctrl.attempts += 1;
      fail(1, "failed hold");

      if (ctrl.attempts >= ctrl.yieldAt) {
        ctrl.yielded = true;
        el.dataset.hostileYielded = "true";
        cleanupHold();
        notify("The button gave up waiting. Normal clicks are legal now.", "ok", 3400);
        say(pick(copy.hostile.yieldLines));
      } else {
        const progress = meter.style.getPropertyValue("--p") || "0%";
        notify(`Hold released at ${progress}. Try again. Or don't.`, "warn", 3000);
      }
    };

    ctrl.holdHandlers = { onDown, onUp };
    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    el.addEventListener("pointerleave", onUp);
  }

  function cleanupBehavior() {
    window.removeEventListener("pointermove", onPointerMove);
    cleanupGhost();
    cleanupIce();
    cleanupHold();
    if (ctrl.pendingLag) {
      clearTimeout(ctrl.pendingLag);
      ctrl.pendingLag = 0;
    }
  }

  function handleClick() {
    ctrl.attempts += 1;
    ctrl.yieldAt = Number(opts.yieldAt) || yieldAttempts();

    if (personality === "knight" || personality === "bishop" || personality === "rook" || personality === "queen") {
      dodge();
      fail(1, label);
      if (ctrl.attempts >= ctrl.yieldAt) yieldNow();
      else announceTaunt();
      return;
    }

    if (personality === "pawn") {
      stepPawn();
      if (ctrl.attempts >= ctrl.yieldAt) {
        el.classList.add("cw-hostile-premium");
        el.dataset.hostilePremium = "true";
        yieldNow("Pawn promoted. PREMIUM is still a subscription.");
      } else {
        fail(1, label);
        announceTaunt();
      }
      return;
    }

    if (personality === "king") {
      if (!ctrl.kingChecked) {
        ctrl.kingChecked = true;
        el.classList.add("cw-hostile-check");
        el.dataset.hostileCheck = "1";
        fail(1, "check acknowledgment");
        notify(copy.hostile.taunts.king, "yellow", 3800);
        say(copy.hostile.taunts.king);
        return;
      }

      ctrl.kingChecked = false;
      el.classList.remove("cw-hostile-check");
      delete el.dataset.hostileCheck;
      ctrl.yielded = true;
      el.dataset.hostileYielded = "true";
      notify("CHECK acknowledged. The button is legal.", "ok", 2800);
      activate(el);
      return;
    }

    if (personality === "lag") {
      if (ctrl.pendingLag) {
        notify("Already buffering. PING still pending.", "warn", 1800);
        return;
      }
      const ping = 1900 + Math.floor(Math.random() * 120);
      notify(`PING: ${ping}ms // ${label}`, "magenta", 2300);
      say(copy.hostile.taunts.lag);
      ctrl.pendingLag = window.setTimeout(() => {
        ctrl.pendingLag = 0;
        if (ctrl.destroyed) return;
        if (ctrl.attempts >= ctrl.yieldAt) {
          ctrl.yielded = true;
          el.dataset.hostileYielded = "true";
          notify("Latency normalized. The button is local now.", "ok", 2800);
        }
        activate(el);
      }, 2000);
      return;
    }

    if (personality === "ghost") {
      if (ctrl.attempts >= ctrl.yieldAt) {
        cleanupGhost();
        ctrl.yielded = true;
        el.dataset.hostileYielded = "true";
        notify("The decoy resigned. The visible button works now.", "ok", 3400);
        say(pick(copy.hostile.yieldLines));
      } else {
        fail(1, "decoy click");
        notify(copy.hostile.taunts.ghost, "magenta", 3600);
        say(copy.hostile.taunts.ghost);
      }
      return;
    }

    if (personality === "ice") {
      openIce();
      return;
    }

    if (personality === "shrink") {
      gsap.to(el, { scale: 0.4, duration: 0.16, overwrite: "auto" });
      if (ctrl.attempts >= ctrl.yieldAt) {
        ctrl.yielded = true;
        el.dataset.hostileYielded = "true";
        gsap.to(el, { scale: 1, duration: 0.25, overwrite: "auto" });
        notify("The button stopped shrinking. It is tired.", "ok", 3000);
        say(pick(copy.hostile.yieldLines));
      } else {
        fail(1, label);
        notify(copy.hostile.taunts.shrink, "magenta", 3000);
      }
      return;
    }

    dodge();
    fail(1, label);
    if (ctrl.attempts >= ctrl.yieldAt) yieldNow();
    else announceTaunt();
  }

  function onClickCapture(event) {
    if (ctrl.destroyed) return;

    if (event.__cwHostileBypass || event.detail === 0 || ctrl.yielded) return;
    if (event.button !== undefined && event.button !== 0) return;

    if (ctrl.reduced) {
      event.preventDefault();
      event.stopImmediatePropagation();
      notify("REDUCED MOTION // hostile delay 250ms", "cyan", 1800);
      window.setTimeout(() => {
        if (!ctrl.destroyed && el.isConnected) activate(el);
      }, 250);
      return;
    }

    if (personality === "hold") {
      if (ctrl.holdState === "success") {
        ctrl.holdState = "idle";
        return;
      }
      if (ctrl.holdState === "fail") {
        ctrl.holdState = "idle";
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();
    handleClick();
  }

  function onPointerMove(event) {
    if (ctrl.destroyed || ctrl.yielded || ctrl.reduced) return;
    const now = performance.now();
    if (now - ctrl.lastCheck < 38) return;
    ctrl.lastCheck = now;

    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;

    const nearX = Math.max(rect.left, Math.min(rect.right, event.clientX));
    const nearY = Math.max(rect.top, Math.min(rect.bottom, event.clientY));
    const distance = Math.hypot(event.clientX - nearX, event.clientY - nearY);

    if (personality === "shrink") {
      const scale = Math.max(0.38, Math.min(1, distance / 150));
      gsap.to(el, { scale, duration: 0.16, ease: "power2.out", overwrite: "auto" });
      return;
    }

    const isNav = Boolean(el.closest(".hud__nav"));
    const radius =
      (isNav ? 128 : personality === "knight" ? 80 : 64) *
      getHostileModifiers().radius;
    if (distance > radius) return;
    if (now - ctrl.lastDodge < (isNav ? 220 : 420)) return;

    ctrl.lastDodge = now;
    ctrl.attempts += 1;
    ctrl.yieldAt = Number(opts.yieldAt) || yieldAttempts();
    dodge();

    if (ctrl.attempts >= ctrl.yieldAt) yieldNow();
    else {
      if (personality === "shrink") scheduleReturn();
      announceTaunt();
    }
  }

  function destroy() {
    if (ctrl.destroyed) return;
    ctrl.destroyed = true;
    if (ctrl.returnTimer) window.clearTimeout(ctrl.returnTimer);
    ctrl.returnTimer = 0;
    cleanupBehavior();
    el.removeEventListener("click", onClickCapture, true);
    gsap.killTweensOf(el);
    gsap.set(el, { x: 0, y: 0, scale: 1, rotate: 0, clearProps: "transform" });
    el.classList.remove(
      "cw-hostile-active",
      "cw-hostile-anchor",
      "cw-hostile-check",
      "cw-hostile-premium",
      "cw-hostile-yielded",
    );
    delete el.dataset.hostileActive;
    delete el.dataset.hostileYielded;
    delete el.dataset.hostileCheck;
    delete el.dataset.hostilePremium;
    instances.delete(el);
    records.delete(ctrl);
  }

  el.addEventListener("click", onClickCapture, true);

  if (!ctrl.reduced && ["knight", "bishop", "rook", "queen", "shrink"].includes(personality)) {
    window.addEventListener("pointermove", onPointerMove, { passive: true });
  }

  if (personality === "ghost" && !ctrl.reduced) setupGhost();
  if (personality === "hold" && !ctrl.reduced) setupHold();

  ctrl.destroy = destroy;
  ctrl.yieldNow = yieldNow;
  return ctrl;
}

export function makeHostile(el, personality, opts = {}) {
  if (!el || el.nodeType !== 1) return null;
  if (isIgnored(el)) return null;
  if (instances.has(el)) return instances.get(el);

  const next = PERSONALITIES.has(personality) ? personality : copy.hostile.defaultPersonality;
  const ctrl = makeController(el, next, opts);
  instances.set(el, ctrl);
  records.add(ctrl);

  el.dataset.hostile = next;
  el.dataset.hostileActive = "true";
  el.classList.add("cw-hostile-active");
  return ctrl;
}

export function activateHostiles(root, { screen = "global", max, yieldAt } = {}) {
  if (!root) return [];
  registerClickables(root);

  const entries = copy.hostile.active[screen];
  if (!entries || !entries.length) return [];

  const limit = max ?? copy.hostile.activeByCorruption[corruptionLevel()] ?? 3;
  if (limit <= 0) return [];

  const controllers = [];

  for (const entry of entries) {
    if (controllers.length >= limit) break;

    const matches = [];
    if (root.nodeType === 1 && root.matches?.(entry.selector)) matches.push(root);
    root.querySelectorAll?.(entry.selector).forEach((el) => matches.push(el));

    for (const el of matches) {
      if (controllers.length >= limit) break;
      if (instances.has(el) || isIgnored(el)) continue;
      const ctrl = makeHostile(el, entry.personality, {
        ...entry.opts,
        ...(yieldAt ? { yieldAt } : {}),
        label: entry.label,
      });
      if (ctrl) controllers.push(ctrl);
    }
  }

  return controllers;
}

export function destroyHostiles(root) {
  for (const ctrl of [...records]) {
    if (!root || root === ctrl.el || root.contains?.(ctrl.el)) ctrl.destroy();
  }
}

export function initHostileObserver() {
  if (observer || typeof MutationObserver === "undefined") return;
  ensureStyles();

  observer = new MutationObserver((mutations) => {
    let activated = 0;

    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (!(node instanceof Element)) continue;
        if (
          node.closest?.(
            ".cw-hostile-ui, .cw-ghost-real, .is-physics, .cw-falling, .cw-cookie, .cw-rick, .cw-catapult, .cw-gesture",
          )
        ) {
          continue;
        }
        if (node.closest?.("[data-cw-hostile-ui], [data-cw-ui]")) continue;
        if (node.closest?.(".cw-rage-ui, .cw-breakout, [data-cw-rage-ui]")) continue;

        registerClickables(node);

        if (activated >= 2) continue;
        if (node.closest?.("#screen, #hud")) continue;

        for (const entry of copy.hostile.active.dynamic) {
          if (activated >= 2) break;

          const matches = [];
          if (node.matches?.(entry.selector)) matches.push(node);
          node.querySelectorAll?.(entry.selector).forEach((el) => matches.push(el));

          for (const el of matches) {
            if (activated >= 2) break;
            if (instances.has(el) || dynamicSeen.has(el) || isIgnored(el)) continue;
            dynamicSeen.add(el);
            const ctrl = makeHostile(el, entry.personality, { label: "dynamic" });
            if (ctrl) activated += 1;
          }
        }
      }
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });
}
