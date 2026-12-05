/**
 * CHROMEWELL — in-memory game state.
 *
 * Deliberately no localStorage/sessionStorage for gameplay. Refresh = new
 * human. That is the joke, and also the privacy policy.
 */

export const HUMANITY_MAX = 100;
export const PIECE_COUNT = 13;
export const GIVE_UP_THRESHOLD = 50;
export const TOTAL_MOVES = 19;

const listeners = new Map();

export const state = {
  /** 0..8 — which onboarding screen is mounted (0 = lore briefing). */
  screen: 0,
  /** 100 → 0. Drains on bad clicks, failed CAPTCHAs, tiny mistakes. */
  humanity: HUMANITY_MAX,
  /** Global count of clicks the portal has judged. */
  clickFails: 0,
  /** Overload crashes survived this run (max 3). */
  overloads: 0,
  /** Threefold-repetition tracking: popup kind → times seen. */
  popupCounts: {},
  /** Whatever the breakout game spelled. */
  playerName: "",
  /** Assigned neural uplink from screen 5. */
  neuralId: "",
  /** Cycles since last reboot from screen 5. */
  cycles: null,
  /** Upgrade IDs selected in screen 4. */
  upgrades: [],
  /** Whether Queen's Gambit kidney deposit was applied in screen 4. */
  kidneyPending: false,
  /** Number of reboots witnessed. */
  runs: 0,
  /** Screen-specific flags (stalemate, twist seen, etc.). */
  flags: {},
  /** Shame stats. Displayed, never verified. */
  stats: {
    previousVersions: 47,
    checkoutReachRate: "3%",
    humansRefunded: 0,
  },
};

export function on(event, handler) {
  if (!listeners.has(event)) listeners.set(event, new Set());
  listeners.get(event).add(handler);
  return () => off(event, handler);
}

export function once(event, handler) {
  const unsubscribe = on(event, (payload) => {
    unsubscribe();
    handler(payload);
  });
  return unsubscribe;
}

export function off(event, handler) {
  listeners.get(event)?.delete(handler);
}

export function emit(event, payload) {
  const handlers = listeners.get(event);
  if (!handlers) return;
  for (const handler of [...handlers]) {
    try {
      handler(payload);
    } catch (error) {
      // A broken listener must never take down the onboarding experience.
      console.error(`[chromewell] listener for "${event}" failed`, error);
    }
  }
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function setScreen(screen) {
  state.screen = screen;
  emit("screen", screen);
}

/** Drain humanity. Returns the new value. */
export function spendHumanity(amount, label = "unauthorized humanity use") {
  const cost = Math.abs(Number(amount) || 0);
  const before = state.humanity;
  state.humanity = clamp(before - cost, 0, HUMANITY_MAX);
  const delta = state.humanity - before;
  const payload = { humanity: state.humanity, delta, label, cost };
  emit("humanity", payload);
  if (state.humanity === 0) emit("humanity:zero", payload);
  return state.humanity;
}

export function restoreHumanity(amount, label = "corporate goodwill") {
  const before = state.humanity;
  state.humanity = clamp(before + Math.abs(amount), 0, HUMANITY_MAX);
  emit("humanity", {
    humanity: state.humanity,
    delta: state.humanity - before,
    label,
    cost: 0,
  });
  return state.humanity;
}

/** Count a failed click. The "i give up" escape hatch unlocks at 50. */
export function failClick(label = "bad click") {
  state.clickFails += 1;
  const payload = { count: state.clickFails, label };
  emit("fail", payload);
  if (state.clickFails === GIVE_UP_THRESHOLD) emit("giveup:available", payload);
  return state.clickFails;
}

/** Count a popup kind for the threefold-repetition fairness rule. */
export function seePopup(kind) {
  state.popupCounts[kind] = (state.popupCounts[kind] || 0) + 1;
  const count = state.popupCounts[kind];
  emit("popup", { kind, count });
  if (count === 3) emit("popup:threefold", kind);
  return count;
}

export function popupSeen(kind) {
  return state.popupCounts[kind] || 0;
}

export function setPlayerName(name) {
  state.playerName = String(name || "").slice(0, 24);
  emit("name", state.playerName);
  return state.playerName;
}

export function setFlag(key, value = true) {
  state.flags[key] = value;
  emit("flag", { key, value });
  return value;
}

export function resetGame({ countRun = true } = {}) {
  state.humanity = HUMANITY_MAX;
  state.clickFails = 0;
  state.overloads = 0;
  state.popupCounts = {};
  state.playerName = "";
  state.neuralId = "";
  state.cycles = null;
  state.upgrades = [];
  state.kidneyPending = false;
  state.flags = {};
  if (countRun) state.runs += 1;
  emit("reset", state);
  emit("humanity", {
    humanity: state.humanity,
    delta: 0,
    label: "hard reboot",
    cost: 0,
  });
  return state;
}

/** Debug helper for `?screen=N` and agent-driven checks. */
export function debugSnapshot() {
  return JSON.parse(JSON.stringify(state));
}
