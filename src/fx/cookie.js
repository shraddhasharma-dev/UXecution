import { gsap } from "gsap";
import { copy, fill, pick } from "../copy.js";
import { DeepChrome } from "../mascot.js";
import { addRage, getRageSnapshot } from "../mascot/rage.js";
import { bodyFromElement, fall } from "./physics.js";
import { pause, resume } from "./pause.js";
import { prefersReducedMotion } from "./text.js";
import { hit, toast } from "../hud.js";
import { on, state } from "../state.js";

/**
 * COOKIE INTERRUPTER + SCREENSAVER
 *
 * One cookie per screen (max five per run), never during meltdown. The module
 * owns all cookie variants, the ignored-cookie chomp, crumbs, cups, and the
 * DVD-logo screensaver mode. Screens only call cookie.show(screenId).
 */

const VARIANT_SCREENS = new Set([1, 2, 3, 6, 7]);
const MAX_PER_RUN = copy.cookie.maxPerRun;
const CORNER_PX = 12;

let shown = new Set();
let declined = 0;
let ignoredCount = 0;
let active = null;
let crumbEls = new Set();
let lastFocus = null;

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const rand = (min, max) => min + Math.random() * (max - min);

function updateFooter() {
  document.querySelectorAll("[data-cookie-counter]").forEach((el) => {
    el.textContent = fill(copy.cookie.counter, { n: declined });
  });
}

function stopCrumbs() {
  crumbEls.forEach((el) => el.remove());
  crumbEls.clear();
}

function spawnCrumbs(originRect, count = 16) {
  const place =
    document.querySelector("[data-place]") ||
    document.querySelector("[data-order]") ||
    document.querySelector(".s6-place");
  const source = place?.getBoundingClientRect() || originRect;
  if (!source) return;

  const reduced = prefersReducedMotion();
  const made = reduced ? Math.min(8, count) : count;

  for (let i = 0; i < made; i += 1) {
    if (crumbEls.size >= copy.cookie.maxCrumbs) {
      const oldest = crumbEls.values().next().value;
      oldest?.remove();
      if (oldest) crumbEls.delete(oldest);
    }

    const crumb = document.createElement("span");
    crumb.className = "cw-cookie-crumb";
    crumb.textContent = pick(["✦", "•", "▴", "●", "▪", "▿"]);
    crumb.style.left = `${source.left + rand(0, source.width)}px`;
    crumb.style.top = `${source.top + rand(-18, 10)}px`;
    crumb.style.color = pick(["#e2f934", "#00e5ff", "#e1007f", "#9fb0c8"]);
    document.body.appendChild(crumb);
    crumbEls.add(crumb);

    if (reduced) {
      crumb.style.transition = "opacity 0.6s ease, transform 0.6s ease";
      window.setTimeout(() => {
        crumb.style.opacity = "0";
        crumb.style.transform = `translate(${rand(-20, 20)}px, ${rand(8, 24)}px)`;
      }, 20);
    } else {
      const body =
        bodyFromElement(crumb, {
          vx: rand(-2.4, 2.4),
          vy: rand(-2.8, 0.4),
          angularVelocity: rand(-0.24, 0.24),
          restitution: 0.45,
          friction: 0.42,
          zIndex: 10060,
          label: "cookie-crumb",
          removeOnExit: true,
        }) || null;
      if (!body) fall(crumb, { distance: 180, duration: rand(0.45, 0.8) });
    }

    window.setTimeout(() => {
      if (crumb.isConnected) crumb.remove();
      crumbEls.delete(crumb);
    }, 4600);
  }
}

function chatBurst(lines, anchorEl) {
  const host = document.createElement("div");
  host.className = "cw-cookie-chatburst";
  const rect = (anchorEl || active?.el)?.getBoundingClientRect();
  const x = rect ? clamp(rect.left + rect.width / 2 - 110, 8, window.innerWidth - 228) : 24;
  const y = rect ? clamp(rect.top - 54, 8, window.innerHeight - 140) : 80;
  host.style.left = `${x}px`;
  host.style.top = `${y}px`;
  host.innerHTML = lines
    .slice(0, 3)
    .map((line, index) => `<span style="--i:${index}">${line}</span>`)
    .join("");
  document.body.appendChild(host);
  window.setTimeout(() => host.remove(), 2500);
}

function crtFlash() {
  const crt = document.createElement("div");
  crt.className = "cw-cookie-crt";
  document.body.appendChild(crt);
  window.setTimeout(() => crt.remove(), 950);
}

function makeToggles() {
  return `
    <div class="cw-cookie__toggles" aria-label="Forty re-enabling cookie toggles">
      ${Array.from(
        { length: 40 },
        (_, i) =>
          `<button type="button" class="cw-cookie__toggle is-on" data-cookie-toggle="${i}" aria-label="Cookie setting ${i + 1}, on"><i></i><span>ON</span></button>`,
      ).join("")}
    </div>
    <div class="cw-cookie__toggles-note" data-cookie-toggles-note>${fill(
      copy.cookie.togglesLabel,
      { n: 40 },
    )}</div>`;
}

function makeCups() {
  return `
    <div class="cw-cookie__cups" data-cookie-cups>
      ${Array.from(
        { length: 3 },
        (_, i) =>
          `<button type="button" class="cw-cookie__cup" data-cookie-cup="${i}" aria-label="Cup ${i + 1}"><span>CUP ${i + 1}</span><b>?</b></button>`,
      ).join("")}
    </div>
    <div class="cw-cookie__cup-line" data-cookie-cup-line>${copy.cookie.cups.body}</div>`;
}

function variantInner(id) {
  const v = copy.cookie.variants[id];
  const isFinal = id === 7;
  const acceptLabel = isFinal ? copy.cookie.variants[7].accept : v.accept;
  const rejectLabel = v.reject;

  return `
    <div class="cw-cookie__backdrop" aria-hidden="true"></div>
    <div class="cw-cookie__panel" role="document">
      <div class="cw-cookie__kicker"><span>${v.kicker}</span><span class="cw-cookie__status" data-cookie-status>LIVE</span></div>
      <h2 class="cw-cookie__title" data-cookie-title>${v.title}</h2>
      <p class="cw-cookie__body" data-cookie-body>${v.body}</p>
      <p class="cw-cookie__note">${v.note}</p>
      ${id === 3 ? makeToggles() : ""}
      ${isFinal ? makeCups() : ""}
      ${isFinal ? "" : `<div class="cw-cookie__actions">
        <button type="button" class="cw-cookie__btn cw-cookie__btn--reject ${
          id === 1 ? "cw-cookie__brick" : ""
        }" data-cookie-reject>${rejectLabel}</button>
        <button type="button" class="cw-cookie__btn cw-cookie__btn--accept" data-cookie-accept>${acceptLabel}</button>
      </div>`}
      ${isFinal ? `<div class="cw-cookie__actions cw-cookie__actions--final">
        <button type="button" class="cw-cookie__btn cw-cookie__btn--accept" data-cookie-accept>${acceptLabel}</button>
      </div>` : ""}
      <div class="cw-cookie__foot">
        <button type="button" class="cw-cookie__partner" data-cookie-partner>${copy.cookie.partner}</button>
        <button type="button" class="cw-cookie__keyboard" data-cookie-keyboard>${copy.cookie.keyboardHint}</button>
      </div>
      <div class="cw-cookie__standby" data-cookie-standby hidden>${copy.cookie.screensaver.standby}</div>
    </div>`;
}

function setupToggles(el) {
  const note = el.querySelector("[data-cookie-toggles-note]");
  el.querySelectorAll("[data-cookie-toggle]").forEach((toggle) => {
    toggle.addEventListener("click", () => {
      if (toggle.dataset.busy === "true") return;
      toggle.dataset.busy = "true";
      toggle.classList.remove("is-on");
      toggle.classList.add("is-off");
      toggle.querySelector("span").textContent = "OFF";
      window.setTimeout(() => {
        toggle.classList.remove("is-off");
        toggle.classList.add("is-on");
        toggle.querySelector("span").textContent = "ON";
        toggle.dataset.busy = "false";
        if (note) note.textContent = copy.cookie.screensaver.toggles;
      }, 360);
    });
  });
}

function shuffleCups(el, activeCookie) {
  const cups = [...el.querySelectorAll("[data-cookie-cup]")];
  if (!cups.length) return;
  activeCookie.correctCup = Math.floor(Math.random() * cups.length);
  const orders = [0, 1, 2].sort(() => Math.random() - 0.5);
  cups.forEach((cup, index) => {
    cup.style.order = String(orders[index]);
    if (!prefersReducedMotion()) {
      gsap.fromTo(
        cup,
        { y: -8, rotate: rand(-7, 7) },
        { y: 0, rotate: 0, duration: 0.28, ease: "back.out(2)" },
      );
    }
  });
  el.querySelector("[data-cookie-cups]")?.classList.add("is-shuffled");
}

function setupCups(el, activeCookie) {
  shuffleCups(el, activeCookie);
  el.querySelectorAll("[data-cookie-cup]").forEach((cup) => {
    cup.addEventListener("click", () => {
      if (activeCookie.closing) return;
      const line = el.querySelector("[data-cookie-cup-line]");
      const index = Number(cup.dataset.cookieCup);
      if (index === activeCookie.correctCup) {
        cup.classList.add("is-reject");
        if (line) line.textContent = copy.cookie.cups.right;
        activeCookie.close("reject", { declined: true, delay: 380 });
      } else {
        cup.classList.add("is-wrong");
        if (line) line.textContent = pick(copy.cookie.cups.wrong);
        addRage(1);
        window.setTimeout(() => cup.classList.remove("is-wrong"), 500);
        shuffleCups(el, activeCookie);
      }
    });
  });
}

function setupKnight(el, activeCookie) {
  const reject = el.querySelector("[data-cookie-reject]");
  if (!reject) return;
  activeCookie.knightAttempts = 0;
  activeCookie.knightYieldAt = 3 + Math.floor(Math.random() * 3);

  const dodge = (event) => {
    if (activeCookie.closing || activeCookie.knightAttempts >= activeCookie.knightYieldAt) {
      return false;
    }
    event?.preventDefault?.();
    event?.stopPropagation?.();
    activeCookie.knightAttempts += 1;
    if (activeCookie.knightAttempts >= activeCookie.knightYieldAt) {
      reject.classList.add("is-yielded");
      reject.textContent = copy.cookie.variants[2].reject + " (tired)";
      reject.style.transform = "";
      return false;
    }

    const panel = el.querySelector(".cw-cookie__panel")?.getBoundingClientRect();
    const rect = reject.getBoundingClientRect();
    if (!panel) return false;
    const maxX = Math.max(12, panel.width - rect.width - 16);
    const maxY = Math.max(12, panel.height - rect.height - 16);
    const x = rand(-maxX * 0.38, maxX * 0.38);
    const y = rand(-maxY * 0.24, maxY * 0.24);
    gsap.to(reject, {
      x,
      y,
      duration: prefersReducedMotion() ? 0 : 0.15,
      ease: "power2.out",
      overwrite: "auto",
    });
    return true;
  };

  reject.addEventListener("pointerenter", dodge);
  reject.addEventListener("click", (event) => {
    if (dodge(event)) return;
    activeCookie.close("reject", { declined: true });
  });
}

function setupBrick(el, activeCookie) {
  const reject = el.querySelector("[data-cookie-reject]");
  if (!reject) return;

  const MAX_HP = 8;
  const REGEN_MS = 1800;
  let hp = MAX_HP;
  let lastHitAt = 0;
  let regenTimer = 0;
  const baseLabel = copy.cookie.variants[1].reject;

  const syncLabel = () => {
    if (hp >= MAX_HP) {
      reject.textContent = baseLabel;
      reject.style.boxShadow = "";
    } else {
      const pct = Math.round(((MAX_HP - hp) / MAX_HP) * 100);
      reject.textContent = `SMASH BRICK (${hp}/${MAX_HP} HP)`;
      reject.style.boxShadow = `inset ${pct}% 0 0 rgba(225, 0, 127, 0.28)`;
    }
  };

  const scheduleRegen = () => {
    if (regenTimer) window.clearTimeout(regenTimer);
    regenTimer = window.setTimeout(() => {
      regenTimer = 0;
      if (activeCookie.brickBroken || activeCookie.closing || !reject.isConnected) return;
      if (hp < MAX_HP) {
        hp = Math.min(MAX_HP, hp + 1);
        syncLabel();
        if (hp < MAX_HP) scheduleRegen();
      }
    }, REGEN_MS);
  };

  const handleHit = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (activeCookie.brickBroken || activeCookie.closing) return;

    const now = performance.now();
    const rapid = lastHitAt && now - lastHitAt < 320;
    lastHitAt = now;
    const damage = rapid ? 2 : 1;
    hp = Math.max(0, hp - damage);

    if (hp > 0) {
      syncLabel();
      scheduleRegen();
      spawnCrumbs(reject.getBoundingClientRect(), rapid ? 5 : 3);
      if (!prefersReducedMotion()) {
        gsap.fromTo(
          reject,
          { x: -2, scale: 0.98 },
          { x: 2, scale: 1, duration: 0.035, repeat: 2, yoyo: true, clearProps: "x,scale" },
        );
      }
      if (hp === MAX_HP - 1) {
        DeepChrome.say("Hit it harder. That barely scratched it.", { duration: 3000, mood: "smug" });
      } else if (hp <= 3) {
        DeepChrome.say("Stop hammering my brick!", { duration: 2800, mood: "cracked" });
      }
      return;
    }

    if (regenTimer) window.clearTimeout(regenTimer);
    activeCookie.brickBroken = true;
    reject.textContent = "SHATTERED!";
    reject.classList.add("is-breaking");
    spawnCrumbs(reject.getBoundingClientRect(), 16);
    DeepChrome.say(copy.cookie.variants[1].rejectLine, { duration: 4200 });
    activeCookie.close("reject", {
      declined: true,
      delay: prefersReducedMotion() ? 60 : 140,
    });
  };

  reject.addEventListener("pointerdown", (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    handleHit(event);
  });

  reject.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    handleHit(event);
  });
}

function setupEasterPartner(el, activeCookie) {
  const partner = el.querySelector("[data-cookie-partner]");
  if (!partner) return;
  partner.addEventListener("click", (event) => {
    event.preventDefault();
    if (activeCookie.closing) return;
    DeepChrome.say(copy.cookie.partnerLine, { duration: 5200 });
    activeCookie.close("partner", { declined: false });
    window.setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent("cw:rickroll-open", {
          detail: { trigger: "partner", source: "cookie" },
        }),
      );
    }, 40);
  });
}

function showNow(screenId, options = {}) {
  const promise = new Promise((resolve) => {
    shown.add(screenId);
    const root = document.getElementById("cookie-root") || document.body;
    lastFocus = document.activeElement;

    const el = document.createElement("div");
    el.className = `cw-cookie cw-cookie--${screenId}`;
    el.dataset.overload = "ignore";
    if (screenId === 2 || screenId === 7) el.classList.add("cw-cookie--modal");
    el.dataset.cookieScreen = String(screenId);
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", copy.cookie.variants[screenId].title);
    if (screenId !== 2 && screenId !== 7) el.setAttribute("aria-modal", "false");
    if (screenId === 2 || screenId === 7) el.setAttribute("aria-modal", "true");
    el.tabIndex = -1;
    el.innerHTML = variantInner(screenId);
    root.appendChild(el);

    const reduce = prefersReducedMotion();
    const cookie = {
      el,
      screenId,
      options,
      closing: false,
      screensaver: false,
      cornered: false,
      brickBroken: false,
      ignoreTimer: 0,
      eatTimer: 0,
      closeTimer: 0,
      raf: 0,
      bounce: null,
      correctCup: 0,
      promise: null,
      close: null,
    };

    const clearTimers = () => {
      window.clearTimeout(cookie.ignoreTimer);
      window.clearTimeout(cookie.eatTimer);
      window.clearTimeout(cookie.closeTimer);
      if (cookie.raf) window.cancelAnimationFrame(cookie.raf);
      cookie.raf = 0;
      cookie.ignoreTimer = 0;
      cookie.eatTimer = 0;
      cookie.closeTimer = 0;
    };

    const finish = (result, closeOptions = {}) => {
      if (cookie.closed) return;
      if (cookie.closing && !closeOptions._scheduled) return;
      cookie.closing = true;
      if (closeOptions.delay) {
        cookie.closeTimer = window.setTimeout(
          () => finish(result, { ...closeOptions, delay: 0, _scheduled: true }),
          closeOptions.delay,
        );
        return;
      }
      cookie.closed = true;

      clearTimers();
      window.removeEventListener("keydown", onGlobalKey, true);
      el.removeEventListener("pointerdown", onInteract, true);
      el.removeEventListener("keydown", onInteract, true);
      document.querySelectorAll(".cw-cookie-crt, .cw-cookie-chatburst").forEach((node) => node.remove());
      el.remove();
      resume("cookie");

      const countIt = closeOptions.declined ?? (result !== "accept" && result !== "partner");
      if (countIt) {
        declined += 1;
        updateFooter();
      }

      if (active === cookie) active = null;
      if (lastFocus?.isConnected) {
        try {
          lastFocus.focus({ preventScroll: true });
        } catch {
          // Focus restoration is a nicety; never let it break dismissal.
        }
      }
      resolve({ result, screen: screenId });
    };
    cookie.close = finish;

    const armIgnoreTimer = () => {
      if (cookie.screensaver || cookie.closing) return;
      window.clearTimeout(cookie.ignoreTimer);
      cookie.ignoreTimer = window.setTimeout(
        () => startScreensaver(true),
        copy.cookie.ignoreMs,
      );
    };

    const eat = () => {
      if (cookie.closing) return;
      clearTimers();
      el.classList.add("is-chomped");
      const rect = el.getBoundingClientRect();
      spawnCrumbs(rect, 14);
      chatBurst(copy.cookie.chatMiss, el);
      const mascot = document.querySelector(".mascot");
      mascot?.classList.add("is-cookie-chomp");
      window.setTimeout(() => mascot?.classList.remove("is-cookie-chomp"), 900);
      const amount =
        copy.cookie.ignoredRageBase + ignoredCount * copy.cookie.ignoredRageStep;
      ignoredCount += 1;
      addRage(amount);
      DeepChrome.say(
        `${pick(copy.cookie.eatLines)} (+${amount} rage)`,
        { duration: 5600, mood: "smug" },
      );
      cookie.closeTimer = window.setTimeout(
        () => finish("eaten", { declined: true }),
        reduce ? 120 : 760,
      );
    };

    const triggerCorner = () => {
      if (cookie.cornered || cookie.closing) return;
      cookie.cornered = true;
      clearTimers();
      el.classList.add("is-corner");
      const badge = document.createElement("div");
      badge.className = "cw-cookie__corner";
      badge.textContent = copy.cookie.screensaver.corner;
      el.appendChild(badge);
      chatBurst(copy.cookie.chatCorner, el);
      addRage(-15);
      DeepChrome.say(copy.cookie.cornerLine, { duration: 6000, mood: "smug" });
      cookie.closeTimer = window.setTimeout(
        () => finish("corner", { declined: true }),
        reduce ? 160 : 1200,
      );
    };

    const bounceLoop = (ts) => {
      if (!active || active !== cookie || !cookie.bounce || cookie.closing) return;
      const b = cookie.bounce;
      const prev = b.last || ts;
      const dt = Math.min(34, ts - prev) / 16.666;
      b.last = ts;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      const w = window.innerWidth;
      const h = window.innerHeight;
      let wall = false;
      if (b.x <= 0) {
        b.x = 0;
        b.vx = Math.abs(b.vx);
        wall = true;
      } else if (b.x + b.w >= w) {
        b.x = Math.max(0, w - b.w);
        b.vx = -Math.abs(b.vx);
        wall = true;
      }
      if (b.y <= 0) {
        b.y = 0;
        b.vy = Math.abs(b.vy);
        wall = true;
      } else if (b.y + b.h >= h) {
        b.y = Math.max(0, h - b.h);
        b.vy = -Math.abs(b.vy);
        wall = true;
      }

      const nearL = b.x <= CORNER_PX;
      const nearR = b.x + b.w >= w - CORNER_PX;
      const nearT = b.y <= CORNER_PX;
      const nearB = b.y + b.h >= h - CORNER_PX;
      if ((nearL || nearR) && (nearT || nearB)) {
        el.style.transform = `translate3d(${b.x}px, ${b.y}px, 0)`;
        triggerCorner();
        return;
      }

      if (wall) {
        const speed = Math.min(22, Math.hypot(b.vx, b.vy) * 1.08);
        const angle = Math.atan2(b.vy, b.vx);
        b.vx = Math.cos(angle) * speed;
        b.vy = Math.sin(angle) * speed;
      }

      el.style.transform = `translate3d(${b.x}px, ${b.y}px, 0)`;
      cookie.raf = window.requestAnimationFrame(bounceLoop);
    };

    const startScreensaver = (automatic = false) => {
      if (cookie.screensaver || cookie.closing) return;
      cookie.screensaver = true;
      window.clearTimeout(cookie.ignoreTimer);
      el.classList.add("cw-cookie--screensaver", "is-screensaver");
      const status = el.querySelector("[data-cookie-status]");
      if (status) status.textContent = "DETACHED";
      const standby = el.querySelector("[data-cookie-standby]");
      if (standby) standby.hidden = false;
      const kicker = el.querySelector(".cw-cookie__kicker span");
      if (kicker) kicker.textContent = copy.cookie.screensaver.kicker;
      const title = el.querySelector("[data-cookie-title]");
      if (title) title.textContent = copy.cookie.screensaver.title;
      const body = el.querySelector("[data-cookie-body]");
      if (body) body.textContent = copy.cookie.screensaver.body;

      if (reduce) {
        el.classList.add("is-static");
        el.style.transform = "";
        cookie.eatTimer = window.setTimeout(eat, copy.cookie.screensaverMs);
        return;
      }

      const rect = el.getBoundingClientRect();
      const w = clamp(rect.width, 300, Math.min(460, window.innerWidth - 16));
      const h = clamp(rect.height, 100, window.innerHeight - 16);
      const x = clamp(rect.left + rect.width / 2 - w / 2, 8, window.innerWidth - w - 8);
      const y = clamp(
        automatic ? rect.top + rect.height / 2 - h / 2 : rect.top,
        8,
        window.innerHeight - h - 8,
      );

      el.style.position = "fixed";
      el.style.left = "0";
      el.style.top = "0";
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      el.style.margin = "0";
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;

      const speed = rand(3.2, 4.8);
      const angle = rand(-Math.PI * 0.85, -Math.PI * 0.15);
      cookie.bounce = {
        x,
        y,
        w,
        h,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        last: 0,
      };
      crtFlash();
      cookie.raf = window.requestAnimationFrame(bounceLoop);
      cookie.eatTimer = window.setTimeout(eat, copy.cookie.screensaverMs);
    };

    const handleKeyboardClose = () => {
      if (cookie.closing) return;
      addRage(copy.cookie.declineRage);
      DeepChrome.say(copy.cookie.escLine, { duration: 4200 });
      toast(copy.cookie.escLine, "warn", 2800);
      finish("esc", { declined: true });
    };

    const onGlobalKey = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        handleKeyboardClose();
      } else if (
        (event.key === "Enter" || event.key === " ") &&
        (event.target === el || event.target?.matches?.("[data-cookie-keyboard]"))
      ) {
        event.preventDefault();
        handleKeyboardClose();
      }
    };

    const onInteract = () => {
      if (!cookie.screensaver) armIgnoreTimer();
    };

    el.addEventListener("pointerdown", onInteract, true);
    el.addEventListener("keydown", onInteract, true);
    window.addEventListener("keydown", onGlobalKey, true);

    const accept = el.querySelector("[data-cookie-accept]");
    accept?.addEventListener("click", () => {
      if (cookie.closing) return;
      if (screenId === 1) {
        const amount = copy.cookie.variants[1].humanity;
        hit(amount, "accepted a cookie");
        toast(copy.cookie.variants[1].acceptLine, "danger", 3600);
        DeepChrome.say(copy.cookie.variants[1].acceptLine, { duration: 4300 });
      } else if (screenId === 7) {
        DeepChrome.say(copy.cookie.variants[7].acceptLine, { duration: 4200 });
        options.onAccept?.();
      } else {
        DeepChrome.say(copy.cookie.variants[screenId].acceptLine, { duration: 4200 });
      }

      if (screenId === 6) {
        spawnCrumbs(el.getBoundingClientRect(), 18);
        toast(copy.cookie.crumbLine, "ok", 3200);
        finish("accept", { declined: false, delay: reduce ? 60 : 620 });
        return;
      }
      if (screenId === 1) {
        finish("accept", { declined: false, delay: reduce ? 60 : 180 });
        return;
      }
      finish("accept", { declined: false });
    });

    const reject = el.querySelector("[data-cookie-reject]");
    if (screenId === 1) setupBrick(el, cookie);
    else if (screenId === 2) setupKnight(el, cookie);
    else if (reject) {
      reject.addEventListener("click", () => {
        if (cookie.closing) return;
        DeepChrome.say(copy.cookie.variants[screenId].rejectLine, { duration: 4200 });
        finish("reject", { declined: true });
      });
    }

    if (screenId === 7) setupCups(el, cookie);
    if (screenId === 3) setupToggles(el);
    setupEasterPartner(el, cookie);

    el.querySelector("[data-cookie-keyboard]")?.addEventListener("click", (event) => {
      event.preventDefault();
      handleKeyboardClose();
    });

    active = cookie;
    pause("cookie");
    updateFooter();
    armIgnoreTimer();
    el.focus({ preventScroll: true });

    if (screenId === 3) {
      window.setTimeout(() => {
        if (active === cookie && !cookie.closing) startScreensaver(false);
      }, reduce ? 0 : 280);
    }

  });

  if (active) active.promise = promise;
  return promise;
}

export function show(screenId, options = {}) {
  const id = Number(screenId);
  if (!VARIANT_SCREENS.has(id)) return Promise.resolve({ skipped: true });
  if (shown.has(id)) return Promise.resolve({ skipped: true });
  if (shown.size >= MAX_PER_RUN) return Promise.resolve({ skipped: true });

  const snapshot = getRageSnapshot();
  if (snapshot.busy || snapshot.stage === "meltdown") {
    return Promise.resolve({ skipped: true });
  }
  if (state.screen && Number(state.screen) !== id) {
    return Promise.resolve({ skipped: true });
  }

  if (active) {
    return active.promise.then(() => show(id, options));
  }

  return showNow(id, options);
}

export function isOpen() {
  return Boolean(active);
}

export function closeActive(reason = "navigation") {
  active?.close?.(reason, { declined: false });
}

export function resetCookies() {
  active?.close?.("reset", { declined: false });
  shown = new Set();
  declined = 0;
  ignoredCount = 0;
  stopCrumbs();
  document.querySelectorAll(".cw-cookie-crt, .cw-cookie-chatburst").forEach((el) => el.remove());
  updateFooter();
}

on("reset", resetCookies);
if (typeof window !== "undefined") {
  window.addEventListener("cw:rage-change", (event) => {
    if (event.detail?.stage === "meltdown") {
      active?.close?.("meltdown", { declined: false });
    }
  });
}
if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", updateFooter, { once: true });
  } else {
    updateFooter();
  }
}

export default { show, isOpen, closeActive, resetCookies };
