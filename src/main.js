import "./styles/base.css";
import "./styles/corruption.css";
import "./styles/screens.css";
import "./styles/rage.css";
import "./styles/fx.css";

import { gsap } from "gsap";
import { copy, pick } from "./copy.js";
import { DeepChrome } from "./mascot.js";
import { hit, mountHud, toast } from "./hud.js";
import {
  closeActive as closeCookie,
  isOpen as isCookieOpen,
  show as showCookie,
} from "./fx/cookie.js";
import {
  initRickroll,
  isRickOpen,
  openRick,
  warmRickroll,
} from "./fx/rickroll.js";
import {
  closeCatapult,
  isCatapultOpen,
  openCatapult,
} from "./fx/catapult.js";
import { isPaused as isGamePaused, pauseSources } from "./fx/pause.js";
import {
  destroyDecay,
  forceDecayTick,
  getDecay,
  getScars,
  healScars,
  initDecay,
  scanDecay,
} from "./fx/decay.js";
import {
  destroyFlowGlitch,
  initFlowGlitch,
  triggerFlowGlitch,
} from "./fx/flow-glitch.js";
import {
  destroyOverload,
  forceOverload,
  getOverloadSnapshot,
  initOverload,
} from "./fx/overload.js";
import { activateHostiles, destroyHostiles, initHostileObserver } from "./fx/hostile.js";
import { stop as stopPhysics } from "./fx/physics.js";
import { prefersReducedMotion } from "./fx/text.js";
import {
  addRage,
  destroyRage,
  getRageSnapshot,
  initRage,
  setCheckpoint,
  setRage,
} from "./mascot/rage.js";
import {
  destroyGestures,
  flipOff,
  getGestureCount,
  initGestures,
  setGestureMode,
} from "./mascot/gesture.js";
import {
  debugSnapshot,
  failClick,
  on,
  resetGame,
  setFlag,
  setScreen,
  state,
} from "./state.js";

import screen00 from "./screens/00-landing.js";
import screen01 from "./screens/01-name.js";
import screen02 from "./screens/02-human.js";
import screen03 from "./screens/03-consent.js";
import screen04 from "./screens/04-pawn-shop.js";
import screen05 from "./screens/05-neural-id.js";
import screen06 from "./screens/06-checkout.js";
import screen07 from "./screens/07-exit.js";
import screen08 from "./screens/08-ending.js";

const SCREENS = new Map([
  [0, screen00],
  [1, screen01],
  [2, screen02],
  [3, screen03],
  [4, screen04],
  [5, screen05],
  [6, screen06],
  [7, screen07],
  [8, screen08],
]);

const screenRoot = document.getElementById("screen");
const hudRoot = document.getElementById("hud");
const mascotRoot = document.getElementById("mascot-root");

if (!screenRoot || !hudRoot || !mascotRoot) {
  throw new Error("CHROMEWELL shell is missing mount points (#screen, #hud, #mascot-root).");
}

const params = new URLSearchParams(window.location.search);
const noStalemate = params.has("nostalemate");
const IDLE_MS = 60_000;

let currentScreen = 0;
let currentModule = null;
let idleTimer = 0;
let zeroTimer = 0;
let lastFailQuoteAt = 0;
let legalBackdrop = null;
let legalReturnFocus = null;

const pad = (n) => String(n).padStart(2, "0");
const clampScreen = (n) => Math.min(8, Math.max(0, Number(n) || 0));

function screenFromUrl() {
  const raw = params.get("screen");
  if (raw === null) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 && n <= 8 ? n : null;
}

function updateUrl(screen) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("screen", String(screen));
    window.history.replaceState({}, "", url);
  } catch {
    // file:// previews can reject replaceState; the app still works.
  }
}

function screenApi(screen) {
  return {
    go,
    next: () => {
      if (screen >= 8) reboot();
      else go(screen + 1);
    },
    back: () => {
      if (screen > 1) go(screen - 1);
    },
    hit,
    toast,
    copy,
    state,
    failClick,
    giveUp,
    reboot,
    cookie: { show: showCookie, isOpen: isCookieOpen },
    rickroll: (trigger = "giveup") => openRick({ trigger }),
    catapult: { open: openCatapult, isOpen: isCatapultOpen },
  };
}

function go(target, options = {}) {
  const screen = clampScreen(target);
  const { replace = true, force = false } = options;

  if (screen === currentScreen && currentModule && !force) return;

  closeCookie("navigation");
  closeCatapult("navigation");
  const previous = currentModule;
  previous?.unmount?.();
  destroyHostiles(screenRoot);
  stopPhysics();
  gsap.killTweensOf(screenRoot);
  screenRoot.innerHTML = "";
  currentModule = null;
  currentScreen = screen;
  setScreen(screen);

  const module = SCREENS.get(screen);
  try {
    module.mount(screenRoot, screenApi(screen));
    currentModule = module;
    scanDecay(screenRoot);
    if (Math.random() < 0.82) {
      window.setTimeout(() => triggerFlowGlitch(), 260);
    }
    if (isGamePaused()) {
      window.dispatchEvent(
        new CustomEvent("cw:game-pause", {
          detail: { paused: true, sources: pauseSources() },
        }),
      );
    }
    activateHostiles(screenRoot, { screen });
    setCheckpoint({ screen });
  } catch (error) {
    renderPanic(error, screen);
  }

  if (replace) updateUrl(screen);
  resetIdle();

  DeepChrome.intro(screen);

  if (!prefersReducedMotion()) {
    gsap.fromTo(
      screenRoot,
      { opacity: 0, y: 8 },
      {
        opacity: 1,
        y: 0,
        duration: 0.28,
        ease: "power2.out",
        clearProps: "opacity,transform",
      },
    );
  }
}

function renderPanic(error, screen) {
  console.error(`[chromewell] screen ${screen} failed to mount`, error);
  const panic = copy.chrome.panic;
  screenRoot.innerHTML = `
    <section class="screen" aria-labelledby="panic-title">
      <div class="screen__panel">
        <div class="screen__topline">
          <span class="kicker">${panic.kicker} // SCREEN ${pad(screen)}</span>
          <span class="screen__pct">RECOVERY MODE</span>
        </div>
        <div class="progress-rail"><div class="progress-fill" style="width:100%"></div></div>
        <h1 class="screen-title" id="panic-title">${panic.title}</h1>
        <p class="screen-sub">${panic.body}</p>
        <div class="placeholder__note mono">${String(error?.message || error)}</div>
        <div class="screen__actions">
          <button class="btn btn--primary" type="button" data-panic-next>${panic.cta} →</button>
        </div>
      </div>
    </section>`;
  screenRoot.querySelector("[data-panic-next]")?.addEventListener("click", () => {
    if (screen >= 8) reboot();
    else go(screen + 1);
  });
}

function reboot() {
  if (zeroTimer) {
    window.clearTimeout(zeroTimer);
    zeroTimer = 0;
  }
  resetGame();
  toast(copy.narrator.reboot, "yellow", 5200);
  go(1);
}

function giveUp() {
  if (currentScreen >= 8) {
    reboot();
    return;
  }
  hit(15, "i give up");
  toast("The board accepts your resignation. It does not accept your exit.", "yellow", 5200);
  openRick({ trigger: "giveup" });
  go(currentScreen + 1);
}

function resetIdle() {
  if (noStalemate) return;
  if (idleTimer) window.clearTimeout(idleTimer);
  idleTimer = window.setTimeout(triggerStalemate, IDLE_MS);
}

function triggerStalemate() {
  if (currentScreen === 0 || currentScreen >= 8 || state.flags.stalemate) return;
  if (document.hidden) {
    resetIdle();
    return;
  }
  setFlag("stalemate", true);
  toast(copy.narrator.idle, "yellow", 7000);
  DeepChrome.say(copy.narrator.idle, { duration: 7000, mood: "smug" });
  go(8);
}

function handleZeroHumanity() {
  if (state.flags.humanityZero) return;
  setFlag("humanityZero", true);
  toast(copy.narrator.zero, "red", 6000);
  DeepChrome.say(copy.narrator.zero, { duration: 6000, mood: "cracked" });
  if (zeroTimer) window.clearTimeout(zeroTimer);
  zeroTimer = window.setTimeout(() => {
    zeroTimer = 0;
    if (currentScreen !== 8) go(8);
  }, 1400);
}

function wireState() {
  on("humanity", ({ humanity, delta }) => {
    if (delta >= 0 || humanity <= 0 || state.screen === 0) return;
    const now = Date.now();
    if (now - lastFailQuoteAt > 2_500 && Math.random() < 0.9) {
      lastFailQuoteAt = now;
      DeepChrome.say(pick(copy.narrator.fail), { duration: 4200, mood: "cracked" });
    }
    if (
      !isRickOpen() &&
      !isCookieOpen() &&
      !isCatapultOpen() &&
      now - lastFailQuoteAt < 100 &&
      Math.random() < 0.22
    ) {
      openRick({ trigger: "giveup" });
    }
  });

  on("humanity:zero", handleZeroHumanity);

  on("reset", () => {
    if (zeroTimer) {
      window.clearTimeout(zeroTimer);
      zeroTimer = 0;
    }
    lastFailQuoteAt = 0;
  });
}

function wireHostiles() {
  window.addEventListener("cw:hostile-fail", (event) => {
    const { amount = 1, label = "hostile click" } = event.detail || {};
    hit(amount, label);
  });

  window.addEventListener("cw:hostile-toast", (event) => {
    const { message, tone = "cyan", ttl = 3200 } = event.detail || {};
    toast(message, tone, ttl);
  });

  window.addEventListener("cw:hostile-say", (event) => {
    const { message } = event.detail || {};
    if (message) DeepChrome.say(message, { duration: 4200, mood: "smug" });
  });

  window.addEventListener("cw:hostile-yield", (event) => {
    const el = event.detail?.el;
    if (!el?.matches?.("[data-rickroll-nav]")) return;
    if (el.dataset.rickrollSpent === "true") return;
    el.dataset.rickrollSpent = "true";
    openRick({ trigger: "rook" });
  });
}

function wireActivity() {
  const reset = () => resetIdle();
  ["pointerdown", "keydown", "touchstart", "wheel", "scroll"].forEach((event) => {
    window.addEventListener(event, reset, { passive: true });
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) resetIdle();
  });
}

function wireLegal() {
  document.querySelectorAll("[data-legal]").forEach((button) => {
    button.addEventListener("click", () => openLegal(button.dataset.legal));
  });
}

function openLegal(kind) {
  const entry = copy.legal[kind];
  if (!entry) return;
  closeLegal();

  legalReturnFocus = document.activeElement;
  const backdrop = document.createElement("div");
  backdrop.className = "modal-backdrop";
  backdrop.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="legal-title">
      <div class="kicker">LEGAL // ${kind.toUpperCase()}</div>
      <h2 class="modal__title" id="legal-title">${entry.title}</h2>
      <p class="modal__body">${entry.body}</p>
      <p class="modal__foot">${entry.footnote}</p>
      <div class="modal__actions">
        ${
          kind === "terms"
            ? `<button class="btn btn--ghost" type="button" data-rick-tos>${copy.rickroll.easter.tosLabel}</button>`
            : ""
        }
        <button class="btn btn--primary" type="button" data-legal-close>I have not read this</button>
      </div>
    </div>`;

  const close = () => closeLegal();
  const onKey = (event) => {
    if (event.key === "Escape") close();
  };

  backdrop.addEventListener("click", (event) => {
    if (event.target === backdrop) close();
  });
  backdrop.querySelector("[data-legal-close]")?.addEventListener("click", close);
  backdrop.querySelector("[data-rick-tos]")?.addEventListener("click", () => {
    close();
    openRick({ trigger: "tos" });
  });
  document.addEventListener("keydown", onKey);

  backdrop.__cwKey = onKey;
  legalBackdrop = backdrop;
  document.body.appendChild(backdrop);
  backdrop.querySelector("[data-legal-close]")?.focus();
}

function closeLegal() {
  if (!legalBackdrop) return;
  document.removeEventListener("keydown", legalBackdrop.__cwKey);
  legalBackdrop.remove();
  legalBackdrop = null;
  legalReturnFocus?.focus?.();
  legalReturnFocus = null;
}

function boot() {
  warmRickroll();
  initDecay();
  initFlowGlitch();
  mountHud(hudRoot, {
    go,
    giveUp,
    rickroll: (trigger = "rook") => openRick({ trigger }),
  });
  scanDecay(hudRoot);
  scanDecay(document.querySelector(".site-footer"));
  activateHostiles(hudRoot, { screen: "hud", max: 5, yieldAt: 10 });
  initHostileObserver();
  DeepChrome.mount(mascotRoot);
  initGestures();
  initRickroll();
  wireState();
  wireHostiles();
  wireActivity();
  wireLegal();

  initRage({
    hit,
    toast,
    wipe: () => go(currentScreen, { force: true }),
    restore: (checkpoint) => go(checkpoint?.screen ?? currentScreen, { force: true }),
  });
  initOverload();

  const requested = screenFromUrl();
  if (params.has("screen") && requested === null) {
    toast(copy.chrome.notFound.body, "red", 5200);
  }

  go(requested ?? 0);

  if (requested !== null && requested !== 0) {
    toast(`DEBUG JUMP // screen ${pad(requested)}`, "yellow", 2600);
  }

  window.__CHROMEWELL__ = {
    go,
    hit,
    toast,
    state,
    copy,
    cookie: { show: showCookie, isOpen: isCookieOpen },
    rickroll: { open: openRick, isOpen: isRickOpen },
    catapult: { open: openCatapult, isOpen: isCatapultOpen },
    decay: { value: getDecay, scars: getScars, tick: forceDecayTick, heal: healScars },
    gesture: {
      flipOff,
      count: getGestureCount,
      setMode: setGestureMode,
    },
    glitch: triggerFlowGlitch,
    overload: { force: forceOverload, snapshot: getOverloadSnapshot },
    mascot: {
      lookAt: DeepChrome.lookAt,
      roamTo: DeepChrome.roamTo,
      roamHome: DeepChrome.roamHome,
    },
    snapshot: debugSnapshot,
    rage: getRageSnapshot,
    setRage,
    addRage,
    reboot,
    get screen() {
      return currentScreen;
    },
  };
}

window.addEventListener("pagehide", () => {
  destroyRage();
  destroyGestures();
  destroyOverload();
  destroyDecay();
  destroyFlowGlitch();
  stopPhysics();
});

boot();
