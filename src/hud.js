import { gsap } from "gsap";
import { copy, pick } from "./copy.js";
import {
  GIVE_UP_THRESHOLD,
  HUMANITY_MAX,
  PIECE_COUNT,
  on,
  spendHumanity,
  state,
} from "./state.js";
import { bodyFromElement, fall, isPhysicsEnabled } from "./fx/physics.js";
import { prefersReducedMotion } from "./fx/text.js";
import { isMuted, toggleMuted } from "./fx/sfx.js";

const LOGO = `
<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <path d="M2 12c2.7-4.2 6-6.3 10-6.3S19.3 7.8 22 12c-2.7 4.2-6 6.3-10 6.3S4.7 16.2 2 12Z" stroke="currentColor" stroke-width="1.6"/>
  <circle cx="12" cy="12" r="3.4" stroke="currentColor" stroke-width="1.6"/>
  <circle cx="12" cy="12" r="1.2" fill="currentColor"/>
</svg>`;

let instance = null;

function pad(n) {
  return String(n).padStart(2, "0");
}

function statusFor(humanity) {
  if (humanity < 33) return { key: "deprecated", label: copy.chrome.status.deprecated };
  if (humanity < 66) return { key: "compromised", label: copy.chrome.status.compromised };
  return { key: "stable", label: copy.chrome.status.stable };
}

function hudMarkup() {
  const nav = copy.chrome.nav
    .map(
      (item) => `
      <button type="button" class="nav-link${item.isNet ? " nav-link--net" : ""}"
        data-nav="${item.id}" aria-label="${item.label}${item.isNet ? " (1998)" : ""}">
        ${item.label}
      </button>`,
    )
    .join("");

  const pieces = copy.hud.pieces
    .map(
      (glyph, i) =>
        `<span class="piece" data-piece="${i}" aria-hidden="true">${glyph}</span>`,
    )
    .join("");

  const steps = copy.hud.steps
    .map(
      (step) => `
      <span class="step" data-step="${Number(step.n)}">
        <span class="step__n">${step.n}</span>
        <span class="step__label">${step.label}</span>
      </span>`,
    )
    .join("");

  return `
  <div class="hud__top">
    <div class="hud__brand">
      <span class="hud__logo">${LOGO}</span>
      <span class="hud__wordmark">${copy.brand.name}</span>
      <span class="hud__badge">${copy.brand.portal}</span>
    </div>
    <nav class="hud__nav" aria-label="Primary">${nav}</nav>
    <div class="hud__meta">
      <span class="rage-pill" data-rage-pill data-stage="smug" title="Deep Chrome's rage. Keep it low.">
        <span class="rage-pill__label">RAGE</span>
        <span class="rage-pill__value" data-rage-value>0</span>
        <span class="rage-pill__bar" aria-hidden="true"><i data-rage-fill></i></span>
      </span>
      <span class="hud__online"><span class="dot"></span> ${copy.chrome.offline}</span>
      <button type="button" class="btn btn--sm btn--ghost" data-mute aria-pressed="false"
        title="Mute synthesized sound effects">SND ON</button>
      <button type="button" class="btn btn--sm btn--danger btn--giveup" data-giveup
        title="${copy.hud.giveUpTitle}">${copy.hud.giveUp}</button>
    </div>
  </div>

  <div class="hud__meter-row">
    <div class="humanity">
      <span class="humanity__label">${copy.hud.humanity}</span>
      <span class="humanity__pieces" data-pieces role="img" aria-label="Humanity: 100 percent">${pieces}</span>
      <span class="humanity__pct" data-pct aria-live="polite">100%</span>
    </div>
    <div class="humanity__bar" aria-hidden="true">
      <div class="humanity__fill" data-fill></div>
    </div>
    <div class="hud__capacity">
      <span data-capacity>${copy.hud.capacity}: 100% (13/13 ${copy.hud.units})</span>
      <span class="status-pill" data-status data-status-key="stable">${copy.chrome.status.stable}</span>
      <span title="Unverified shame stat">PREV: ${copy.stats.previousVersions}</span>
    </div>
  </div>

  <div class="hud__warning" data-warning>
    <div class="hud__warning-inner red-on-red" data-warning-inner></div>
  </div>

  <div class="hud__steps" data-steps aria-label="Onboarding progress">${steps}</div>`;
}

function notationMarkup() {
  return `
  <aside class="notation is-collapsed" data-notation aria-label="Chess notation move log">
    <button type="button" class="notation__toggle" data-notation-toggle aria-expanded="false">
      <span class="notation__title">${copy.hud.moveLog}</span>
      <span class="notation__count" data-notation-count>00 / 19</span>
      <span class="notation__chev" aria-hidden="true">▾</span>
    </button>
    <div class="notation__body">
      <div class="notation__meta">
        <span>KASPAROV–DEEP BLUE '97</span>
        <span>19 MOVES</span>
      </div>
      <ol class="notation__list" data-notation-list></ol>
      <div class="notation__empty" data-notation-empty>No moves. The board is waiting.</div>
      <p class="notation__tell"><strong>TELL:</strong> ${copy.hud.tells}</p>
    </div>
  </aside>`;
}

function createHud(root, api = {}) {
  const notationRoot = document.getElementById("notation-root");
  root.innerHTML = hudMarkup();
  if (notationRoot) notationRoot.innerHTML = notationMarkup();

  const els = {
    root,
    nav: root.querySelector(".hud__nav"),
    pieces: root.querySelector("[data-pieces]"),
    pct: root.querySelector("[data-pct]"),
    fill: root.querySelector("[data-fill]"),
    capacity: root.querySelector("[data-capacity]"),
    status: root.querySelector("[data-status]"),
    warning: root.querySelector("[data-warning]"),
    warningInner: root.querySelector("[data-warning-inner]"),
    steps: root.querySelector("[data-steps]"),
    giveUp: root.querySelector("[data-giveup]"),
    mute: root.querySelector("[data-mute]"),
    notation: notationRoot?.querySelector("[data-notation]"),
    notationToggle: notationRoot?.querySelector("[data-notation-toggle]"),
    notationList: notationRoot?.querySelector("[data-notation-list]"),
    notationEmpty: notationRoot?.querySelector("[data-notation-empty]"),
    notationCount: notationRoot?.querySelector("[data-notation-count]"),
  };

  let lastLost = 0;
  let lastLevel = -1;
  let warningTimer = 0;
  let giveUpAnnounced = false;
  let netWindow = null;
  let netKeyHandler = null;
  let netDodged = false;
  const unsubs = [];

  const isMobile = () => window.matchMedia("(max-width: 680px)").matches;

  function setNotationCollapsed(collapsed) {
    if (!els.notation) return;
    els.notation.classList.toggle("is-collapsed", collapsed);
    els.notationToggle?.setAttribute("aria-expanded", String(!collapsed));
  }

  function renderHumanity(initial = false) {
    const humanity = state.humanity;
    const lost = Math.min(
      PIECE_COUNT,
      Math.floor(((HUMANITY_MAX - humanity) / HUMANITY_MAX) * PIECE_COUNT),
    );
    const active = PIECE_COUNT - lost;
    const pct = Math.round(humanity);
    const status = statusFor(humanity);

    els.pct.textContent = `${pct}%`;
    els.pct.style.color =
      status.key === "deprecated" ? "var(--magenta)" : status.key === "compromised" ? "var(--yellow)" : "";
    els.fill.style.width = `${humanity}%`;
    els.capacity.textContent = `${copy.hud.capacity}: ${pct}% (${active}/${PIECE_COUNT} ${copy.hud.units})`;
    els.status.textContent = status.label;
    els.status.dataset.status = status.key;
    els.status.dataset.statusKey = status.key;
    els.pieces.setAttribute(
      "aria-label",
      `Humanity: ${pct} percent, ${active} of ${PIECE_COUNT} units remaining`,
    );

    const pieceEls = [...els.pieces.children];
    pieceEls.forEach((piece, index) => {
      const shouldLose = index >= active;
      piece.classList.toggle("is-lost", shouldLose);
    });

    if (!initial && lost > lastLost) {
      for (let index = active; index < PIECE_COUNT - lastLost; index += 1) {
        dropPiece(pieceEls[index], index);
      }
    }

    if (!initial && lastLevel !== -1 && lastLevel !== status.key) {
      if (status.key === "deprecated") toast(copy.hud.checkmate, "red", 5200);
      else if (status.key === "compromised") toast(copy.hud.check, "yellow", 4800);
    }

    lastLost = lost;
    lastLevel = status.key;
  }

  function dropPiece(pieceEl, index) {
    if (!pieceEl) return;
    const rect = pieceEl.getBoundingClientRect();
    if (rect.width < 2) return;

    const clone = pieceEl.cloneNode(true);
    clone.classList.remove("is-lost");
    clone.setAttribute("aria-hidden", "true");
    Object.assign(clone.style, {
      position: "fixed",
      left: `${rect.left}px`,
      top: `${rect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      margin: "0",
      zIndex: "88",
      pointerEvents: "none",
      color: "var(--cyan)",
      textShadow: "0 0 10px rgba(0, 229, 255, 0.55)",
    });
    document.body.appendChild(clone);

    if (isPhysicsEnabled()) {
      const body = bodyFromElement(clone, {
        removeOnExit: true,
        vx: (index % 2 === 0 ? 1 : -1) * (0.6 + Math.random() * 1.4),
        vy: -0.8 - Math.random() * 1.2,
        angularVelocity: (Math.random() - 0.5) * 0.4,
        frictionAir: 0.012,
        restitution: 0.25,
        label: "humanity-piece",
      });
      if (!body) fall(clone, { remove: true });
    } else {
      fall(clone, { remove: true });
    }
  }

  function shake() {
    if (prefersReducedMotion()) return;
    gsap.fromTo(
      root,
      { x: 0, y: 0 },
      {
        x: -3,
        y: 2,
        duration: 0.055,
        repeat: 3,
        yoyo: true,
        ease: "power1.inOut",
        clearProps: "x,y",
      },
    );
  }

  function showWarning(message, tone = "red") {
    if (!els.warning || !els.warningInner) return;
    els.warningInner.className = `hud__warning-inner red-on-red${tone === "yellow" ? " warning--yellow" : ""}`;
    els.warningInner.innerHTML = '<span class="warn-icon" aria-hidden="true">⚠</span><span data-warning-text></span>';
    const text = els.warningInner.querySelector("[data-warning-text]");
    if (text) text.textContent = message;
    els.warning.classList.add("is-visible");
    if (warningTimer) window.clearTimeout(warningTimer);
    warningTimer = window.setTimeout(() => {
      els.warning?.classList.remove("is-visible");
    }, 3000);
  }

  function hit(amount, label) {
    const before = state.humanity;
    const after = spendHumanity(amount, label);
    if (after < before) {
      shake();
      showWarning(`${copy.hud.warning} // ${label} // -${Math.round(before - after)} ${copy.hud.units}`);
    }
    return after;
  }

  function setGiveUpVisible(visible) {
    if (!els.giveUp) return;
    els.giveUp.classList.toggle("is-visible", visible);
    els.giveUp.disabled = !visible;
  }

  function toast(message, tone = "cyan", ttl = 4500) {
    const stack = document.getElementById("toast-root");
    if (!stack || !message) return;
    while (stack.children.length >= 3) stack.firstElementChild?.remove();

    const el = document.createElement("div");
    el.className = `toast${tone !== "cyan" ? ` toast--${tone}` : ""}`;
    el.textContent = message;
    stack.appendChild(el);

    window.setTimeout(() => {
      el.classList.add("is-leaving");
      window.setTimeout(() => el.remove(), 240);
    }, ttl);
  }

  function setScreen(screen) {
    if (!els.steps) return;
    [...els.steps.children].forEach((stepEl) => {
      const n = Number(stepEl.dataset.step);
      stepEl.classList.toggle("is-active", n === screen);
      stepEl.classList.toggle("is-done", n < screen);
      if (n === screen) stepEl.setAttribute("aria-current", "step");
      else stepEl.removeAttribute("aria-current");
    });

    const activeNav =
      screen === 1 ? "home" : screen === 4 ? "upgrades" : screen === 6 ? "orders" : null;
    els.nav?.querySelectorAll("[data-nav]").forEach((button) => {
      const isActive = button.dataset.nav === activeNav;
      button.classList.toggle("is-active", isActive);
      if (isActive) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    });
  }

  function renderLog() {
    if (!els.notationList) return;
    const entries = state.moveLog;
    els.notationCount.textContent = `${pad(entries.length)} / 19`;
    els.notationEmpty.style.display = entries.length ? "none" : "block";
    els.notationList.innerHTML = "";

    entries.forEach((entry, index) => {
      const row = document.createElement("li");
      row.className = "notation__row";
      if (index === entries.length - 1) row.classList.add("is-new");

      const notation = document.createElement("span");
      notation.className = "notation__notation";
      notation.textContent = entry.notation;

      const label = document.createElement("span");
      label.className = "notation__label";
      label.textContent = entry.label;

      row.append(notation, label);
      els.notationList.appendChild(row);
    });

    els.notationToggle?.setAttribute(
      "aria-label",
      `Move log, ${entries.length} of 19 moves`,
    );

    const body = els.notation?.querySelector(".notation__body");
    if (body) body.scrollTop = body.scrollHeight;
  }

  function openNet() {
    const netRoot = document.getElementById("net-root");
    if (!netRoot) return;

    if (netWindow) {
      closeNet();
      return;
    }

    const banners = copy.net.banners
      .map(
        (banner) => `
        <div class="net-banner net-banner--${banner.tone}">
          <span>${banner.text}</span>
          <button type="button" class="net-banner__cta" data-net-cta="${banner.cta}">${banner.cta}</button>
        </div>`,
      )
      .join("");

    netRoot.innerHTML = `
      <div class="net-window" role="dialog" aria-label="Chromewell Net, 1998">
        <div class="net-window__bar">
          <span>${copy.net.title}</span>
          <button type="button" class="net-window__close" data-net-close>${copy.net.close}</button>
        </div>
        <div class="net-window__body">
          <div class="net-marquee"><span>${copy.net.marquee}</span></div>
          <div class="mono" style="font-size:9px;color:var(--muted)">${copy.net.status}</div>
          ${banners}
          <div class="net-window__foot">
            <span>${copy.net.guestbook}</span>
            <span>${copy.net.webring}</span>
          </div>
        </div>
      </div>`;

    netWindow = netRoot.querySelector(".net-window");
    const close = netRoot.querySelector("[data-net-close]");
    netDodged = false;

    close?.addEventListener("pointerenter", () => {
      if (netDodged || prefersReducedMotion()) return;
      netDodged = true;
      close.style.transform = `translate(${gsap.utils.random(-38, 38)}px, ${gsap.utils.random(-18, 18)}px)`;
      toast(copy.net.dodge, "yellow", 3000);
    });
    close?.addEventListener("click", closeNet);

    netRoot.querySelectorAll("[data-net-cta]").forEach((button) => {
      button.addEventListener("click", () => {
        toast(
          pick([
            "Your prize has been donated to a previous version of you.",
            "Location denied. Your kidney has been located instead.",
            "Reunification scheduled. Please remain still.",
          ]),
          "magenta",
        );
      });
    });

    netKeyHandler = (event) => {
      if (event.key === "Escape") closeNet();
    };
    window.addEventListener("keydown", netKeyHandler);
  }

  function closeNet() {
    const netRoot = document.getElementById("net-root");
    if (netRoot) netRoot.innerHTML = "";
    if (netKeyHandler) window.removeEventListener("keydown", netKeyHandler);
    netKeyHandler = null;
    netWindow = null;
  }

  function mountCookie() {
    const cookieRoot = document.getElementById("cookie-root");
    if (!cookieRoot || state.flags.cookiesDismissed) return;

    cookieRoot.innerHTML = `
      <div class="cookie" role="region" aria-label="Cookie consent">
        <div class="cookie__inner">
          <div class="cookie__text">
            <div class="cookie__title">${copy.chrome.cookie.text}</div>
            <div class="cookie__sub">${copy.chrome.cookie.sub}</div>
          </div>
          <div class="cookie__actions">
            <button type="button" class="btn btn--sm btn--ghost" data-cookie-reject>${copy.chrome.cookie.reject}</button>
            <button type="button" class="btn btn--sm btn--primary" data-cookie-accept>${copy.chrome.cookie.accept}</button>
          </div>
        </div>
      </div>`;

    const dismiss = (kind) => {
      state.flags.cookiesDismissed = true;
      state.flags.cookies = kind;
      if (kind === "rejected") toast(copy.chrome.cookie.rejected, "magenta");
      cookieRoot.innerHTML = "";
    };

    cookieRoot.querySelector("[data-cookie-accept]")?.addEventListener("click", () => dismiss("accepted"));
    cookieRoot.querySelector("[data-cookie-reject]")?.addEventListener("click", () => dismiss("rejected"));
  }

  // Wire nav / global controls
  els.nav?.addEventListener("click", (event) => {
    const button = event.target.closest("[data-nav]");
    if (!button) return;
    const id = button.dataset.nav;
    if (id === "net") return openNet();
    if (id === "home") return api.go?.(1);
    if (id === "upgrades") return api.go?.(4);
    if (id === "orders") return api.go?.(6);
    if (id === "help") return toast(copy.chrome.help, "yellow");
    return undefined;
  });

  els.giveUp?.addEventListener("click", () => {
    if (typeof api.giveUp === "function") api.giveUp();
    else toast("You cannot give up. You are the product.", "red");
  });

  function syncMute() {
    if (!els.mute) return;
    const muted = isMuted();
    els.mute.textContent = muted ? "SND OFF" : "SND ON";
    els.mute.setAttribute("aria-pressed", String(muted));
    els.mute.classList.toggle("is-muted", muted);
  }
  const onMuteChange = () => syncMute();
  els.mute?.addEventListener("click", () => {
    toggleMuted();
    syncMute();
  });
  window.addEventListener("cw:sfx-mute", onMuteChange);
  unsubs.push(() => window.removeEventListener("cw:sfx-mute", onMuteChange));
  syncMute();

  els.notationToggle?.addEventListener("click", () => {
    setNotationCollapsed(!els.notation.classList.contains("is-collapsed"));
  });

  // Subscriptions
  unsubs.push(
    on("humanity", () => renderHumanity(false)),
    on("move", () => renderLog()),
    on("fail", ({ count }) => {
      if (count >= GIVE_UP_THRESHOLD) {
        setGiveUpVisible(true);
        if (!giveUpAnnounced) {
          giveUpAnnounced = true;
          toast("The board offers a draw. It is not a draw.", "yellow", 5200);
        }
      }
    }),
    on("reset", () => {
      lastLost = 0;
      lastLevel = -1;
      giveUpAnnounced = false;
      setGiveUpVisible(false);
      renderHumanity(true);
      renderLog();
      els.warning?.classList.remove("is-visible");
    }),
    on("screen", (screen) => setScreen(screen)),
    on("popup:threefold", () => toast(copy.zugzwang.threefold, "yellow", 7000)),
  );

  // Initial paint
  setNotationCollapsed(isMobile());
  renderHumanity(true);
  renderLog();
  setScreen(state.screen);
  setGiveUpVisible(state.clickFails >= GIVE_UP_THRESHOLD);
  mountCookie();

  return {
    element: root,
    setScreen,
    toast,
    openNet,
    closeNet,
    hit,
    renderHumanity,
    renderLog,
    destroy() {
      unsubs.forEach((unsubscribe) => unsubscribe());
      unsubs.length = 0;
      if (warningTimer) window.clearTimeout(warningTimer);
      closeNet();
      if (notationRoot) notationRoot.innerHTML = "";
      const cookieRoot = document.getElementById("cookie-root");
      if (cookieRoot) cookieRoot.innerHTML = "";
      root.innerHTML = "";
    },
  };
}

export function mountHud(root, api = {}) {
  instance?.destroy();
  instance = createHud(root, api);
  return instance;
}

export function unmountHud() {
  instance?.destroy();
  instance = null;
}

/** Global humanity hit used by every screen. */
export function hit(amount, label) {
  if (instance) return instance.hit(amount, label);
  return spendHumanity(amount, label);
}

export function toast(message, tone = "cyan", ttl = 4500) {
  instance?.toast(message, tone, ttl);
}
