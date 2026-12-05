/**
 * DEEP CHROME — BRAIN
 *
 * Lightweight DOM/state tracker that turns user behaviour into named signals.
 * It has no opinions about retaliation; rage.js decides what to do with them.
 *
 * Signals emitted:
 *   rageClicks, mouseShake, tabAway, keyboardBypass, hintFollowed,
 *   hintIgnored, contextMenu, copy, resize, giveUp, idle, elementRepeat,
 *   screenTime, humanityLow, failClick, elementClick
 *
 * Fairness:
 *   - keyboard activation and hint-following are tracked, not punished by the
 *     tracker itself. Rage can choose a negative delta or just comment.
 *   - rage UI and the breakout overlay are ignored entirely.
 */

import { on, state } from "../state.js";

const HINT_SELECTOR =
  "[data-hint], .tell, [class*='-tell'], [class*='tell'], [class*='hint'], [title*='Tell'], [data-tell]";
const CLICKABLE_SELECTOR =
  "button, [role='button'], a[href], canvas, input, [data-track]";
const IGNORE_SELECTOR =
  ".cw-rage-ui, .cw-breakout, [data-cw-rage-ui], .cw-hostile-ui, .cw-cookie, .cw-rick, .cw-catapult, .cw-gesture, [data-cw-ui], [data-mute]";

function now() {
  return performance.now();
}

function labelOf(el) {
  if (!el || el.nodeType !== 1) return "that";
  const text = (el.textContent || "").replace(/\s+/g, " ").trim();
  if (text) return text.slice(0, 34);
  return (
    el.getAttribute?.("aria-label") ||
    el.getAttribute?.("title") ||
    el.tagName?.toLowerCase?.() ||
    "that"
  );
}

function keyOf(el) {
  if (!el || el.nodeType !== 1) return "unknown";
  const attrs = (el.getAttributeNames?.() || [])
    .filter((name) => name.startsWith("data-"))
    .sort();
  return `${el.tagName}|${attrs.map((name) => `${name}=${el.getAttribute(name)}`).join(",")}|${labelOf(el)}`;
}

function isIgnored(el) {
  return Boolean(el?.closest?.(IGNORE_SELECTOR));
}

export function createBrain({ onSignal } = {}) {
  let destroyed = false;
  const unsubs = [];
  const clickTimes = [];
  const elementCounts = new Map();
  const pointerSamples = [];

  let lastActivity = now();
  let idleEmitted = false;
  let awayAt = 0;
  let screenEnteredAt = now();
  let screenTimeEmitted = false;
  let hintFollowedOnScreen = false;
  let hintIgnoredEmitted = false;

  let lastDx = 0;
  let lastReversalAt = 0;
  let reversals = 0;
  let lastShakeAt = 0;

  let contextAt = 0;
  let resizeTimer = 0;
  let timeTimer = 0;

  function emit(type, value = 1, extra = {}) {
    if (destroyed || state.screen === 0) return;
    onSignal?.({
      type,
      value,
      at: now(),
      screen: state.screen,
      humanity: state.humanity,
      ...extra,
    });
  }

  function markActivity() {
    lastActivity = now();
    idleEmitted = false;
  }

  function resetScreen() {
    clickTimes.length = 0;
    elementCounts.clear();
    pointerSamples.length = 0;
    reversals = 0;
    lastDx = 0;
    screenEnteredAt = now();
    screenTimeEmitted = false;
    hintFollowedOnScreen = false;
    hintIgnoredEmitted = false;
    lastActivity = now();
    idleEmitted = false;
  }

  function onClick(event) {
    const el = event.target?.closest?.(CLICKABLE_SELECTOR) || event.target;
    if (!el || el.nodeType !== 1 || isIgnored(el)) return;

    markActivity();
    const t = now();
    clickTimes.push(t);
    while (clickTimes.length && t - clickTimes[0] > 2000) clickTimes.shift();

    const label = labelOf(el);
    const key = keyOf(el);
    const count = (elementCounts.get(key) || 0) + 1;
    elementCounts.set(key, count);

    const hint = el.closest?.(HINT_SELECTOR);
    if (hint) {
      hintFollowedOnScreen = true;
      emit("hintFollowed", 1, { label: labelOf(hint) });
    }

    if (el.closest?.("[data-giveup]")) emit("giveUp", 1, { label });

    emit("elementClick", count, { label, count });
    if (count >= 4) emit("elementRepeat", count, { label, count });
    if (clickTimes.length >= 3) {
      emit("rageClicks", clickTimes.length, { label, count: clickTimes.length });
    }
  }

  function onPointerMove(event) {
    if (event.pointerType === "touch") {
      markActivity();
      return;
    }
    markActivity();

    const t = now();
    pointerSamples.push({ x: event.clientX, t });
    while (pointerSamples.length && t - pointerSamples[0].t > 900) pointerSamples.shift();
    if (pointerSamples.length < 4) return;

    const a = pointerSamples[pointerSamples.length - 3];
    const b = pointerSamples[pointerSamples.length - 1];
    const dx = b.x - a.x;
    if (Math.abs(dx) < 22) return;

    const dir = Math.sign(dx);
    if (lastDx && dir !== lastDx && t - lastReversalAt < 420) {
      reversals += 1;
      lastReversalAt = t;
      if (reversals >= 3 && t - lastShakeAt > 2600) {
        lastShakeAt = t;
        emit("mouseShake", reversals, { n: reversals });
        reversals = 0;
      }
    } else if (dir !== lastDx) {
      lastReversalAt = t;
    }
    lastDx = dir;
  }

  function onKeyDown(event) {
    markActivity();
    if (event.key !== "Enter" && event.key !== " " && event.key !== "Spacebar") return;
    const el = document.activeElement;
    if (!el || !el.matches?.("[data-hostile]") || el.disabled) return;
    if (el.closest?.("[data-mute]")) return;
    emit("keyboardBypass", 1, { label: labelOf(el) });
  }

  function onContextMenu(event) {
    if (isIgnored(event.target)) return;
    markActivity();
    const t = now();
    if (t - contextAt < 500) return;
    contextAt = t;
    emit("contextMenu", 1, { label: labelOf(event.target) });
  }

  function onCopy() {
    markActivity();
    emit("copy", 1, {});
  }

  function onVisibility() {
    if (document.hidden) {
      awayAt = now();
    } else if (awayAt) {
      const seconds = Math.round((now() - awayAt) / 1000);
      awayAt = 0;
      markActivity();
      if (seconds >= 4) emit("tabAway", seconds, { n: seconds });
    }
  }

  function onResize() {
    if (resizeTimer) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      resizeTimer = 0;
      emit("resize", window.innerWidth, { n: window.innerWidth });
    }, 700);
  }

  document.addEventListener("click", onClick, true);
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("keydown", onKeyDown, true);
  document.addEventListener("contextmenu", onContextMenu, true);
  document.addEventListener("copy", onCopy);
  document.addEventListener("cut", onCopy);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("resize", onResize, { passive: true });

  unsubs.push(
    on("screen", resetScreen),
    on("humanity", ({ humanity, delta }) => {
      if (delta < 0 && humanity > 0 && humanity <= 25) {
        emit("humanityLow", humanity, { humanity });
      }
    }),
    on("fail", ({ count, label }) => emit("failClick", 1, { label, n: count })),
  );

  timeTimer = window.setInterval(() => {
    if (destroyed) return;
    const t = now();
    const idleSeconds = Math.round((t - lastActivity) / 1000);
    if (idleSeconds >= 8 && !idleEmitted) {
      idleEmitted = true;
      emit("idle", idleSeconds, { n: idleSeconds });
    }

    const screenSeconds = Math.round((t - screenEnteredAt) / 1000);
    if (screenSeconds >= 25 && !screenTimeEmitted) {
      screenTimeEmitted = true;
      emit("screenTime", screenSeconds, { n: screenSeconds, seconds: screenSeconds });
    }
    if (screenSeconds >= 12 && !hintFollowedOnScreen && !hintIgnoredEmitted) {
      hintIgnoredEmitted = true;
      emit("hintIgnored", screenSeconds, { seconds: screenSeconds });
    }
  }, 1000);

  return {
    get snapshot() {
      const t = now();
      return {
        screen: state.screen,
        humanity: state.humanity,
        timeOnScreen: Math.round((t - screenEnteredAt) / 1000),
        idle: Math.round((t - lastActivity) / 1000),
        trackedControls: elementCounts.size,
        visible: !document.hidden,
      };
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("contextmenu", onContextMenu, true);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCopy);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", onResize);
      if (resizeTimer) window.clearTimeout(resizeTimer);
      if (timeTimer) window.clearInterval(timeTimer);
      timeTimer = 0;
      unsubs.forEach((unsubscribe) => unsubscribe());
      unsubs.length = 0;
    },
  };
}
