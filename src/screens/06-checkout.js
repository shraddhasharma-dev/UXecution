import { copy, pick } from "../copy.js";
import { bodyFromElement, fall, wind } from "../fx/physics.js";
import { prefersReducedMotion } from "../fx/text.js";
import { state } from "../state.js";

const TEAL = "#00e5ff";
const MAGENTA = "#e1007f";
const YELLOW = "#e2f934";

const STAGE_MS = 760;
const DODGE_LIMIT = 3;
const MAX_MISSING = 2; // receipt lines allowed in the air at once
const MAX_BLOWS = 4; // total lines blown away per visit
const BLOW_AT = 50; // the fan strikes when the install bar climbs past this %
const CATCH_MS = 8000; // time to drag a line back before it doubles
const SIGN_ATTEMPTS = 3;
const PEN_WIND = 90; // sideways pen push, pixels per second
const WARRANTY_PRICE = 199; // keep equal to META_WARRANTY_PRICE in screen 4

const PROGRESS_STOPS = [3, 11, 27, 48, 76, 99];
const PROGRESS_START = PROGRESS_STOPS[0];
const PROGRESS_END = PROGRESS_STOPS[PROGRESS_STOPS.length - 1];

function clampProgress(n) {
  return Math.min(100, Math.max(0, Number.isFinite(Number(n)) ? Number(n) : 0));
}

function createScreen06() {
  let rootEl = null;
  let api = null;
  let installTimer = 0;
  let cookieTimer = 0;
  let stageIndex = 0;
  let dodgeCount = 0;
  let dodging = false;
  let resolved = false;
  let cancelRestoreTimer = 0;
  let paused = false;
  let progress = PROGRESS_START;
  let lastFillWidth = PROGRESS_START;
  let progressDragging = false;
  let progressTimer = 0;
  let progressTween = null;
  const windTimers = new Set();
  const clones = new Set();

  // Blown-away receipt lines
  let manifest = { items: [], sum: 0 };
  let surcharge = 0;
  let blows = 0;
  const missing = new Map(); // row index -> { chip, timer, raf }
  const doubled = new Set();

  // Signature box
  let signTries = 0;
  let pen = null; // { id, start, drift }
  let inkLength = 0;

  function currentProgress() {
    return clampProgress(progress);
  }

  function setProgress(value, label, { source = "auto" } = {}) {
    if (!rootEl) return;
    const next = clampProgress(value);
    const crossed = progress < BLOW_AT && next >= BLOW_AT;
    progress = next;
    if (crossed) blowLine();

    const fill = rootEl.querySelector("[data-install-fill]");
    const pct = rootEl.querySelector("[data-install-pct]");
    const text = rootEl.querySelector("[data-install-label]");
    const bar = rootEl.querySelector("[data-install-bar]");

    if (fill) {
      fill.style.width = `${next.toFixed(1)}%`;
      if (next + 0.01 < lastFillWidth && !prefersReducedMotion()) {
        fill.classList.remove("is-stall", "is-misbehaving");
        void fill.offsetWidth;
        fill.classList.add("is-misbehaving");
        clearTimeout(progressTimer);
        progressTimer = setTimeout(() => {
          progressTimer = 0;
          fill.classList.remove("is-misbehaving");
          fill.classList.add("is-stall");
        }, 480);
      } else if (source !== "drag") {
        clearTimeout(progressTimer);
        progressTimer = 0;
        fill.classList.remove("is-stall", "is-misbehaving");
      }
      lastFillWidth = next;
    }

    if (pct) pct.textContent = `${Math.round(next)}%`;
    if (text) text.textContent = label;
    if (bar) bar.setAttribute("aria-valuenow", String(Math.round(next)));
  }

  function progressLabel(value) {
    return `${copy.checkout.installLabel} ${Math.round(clampProgress(value))}%`;
  }

  function onGamePause(event) {
    paused = Boolean(event.detail?.paused);
  }

  function tickInstall() {
    if (!rootEl || resolved || paused) return;

    const reduced = prefersReducedMotion();
    const stageMs = STAGE_MS;

    if (!reduced) {
      const stopIndex = stageIndex % PROGRESS_STOPS.length;
      const nextStopIndex = (stageIndex + 1) % PROGRESS_STOPS.length;
      const from = stageIndex === 0 ? PROGRESS_START : PROGRESS_STOPS[stopIndex];
      const to = PROGRESS_STOPS[nextStopIndex];
      const duration = Math.max(180, Math.round(stageMs * 0.62));
      const startedAt = performance.now();
      const token = {};
      progressTween = token;

      const frame = (now) => {
        if (progressTween !== token) return;
        if (!rootEl || resolved || paused || progressDragging) {
          requestAnimationFrame(frame);
          return;
        }
        const t = Math.min(1, (now - startedAt) / duration);
        const eased = t * t * (3 - 2 * t);
        const current = from + (to - from) * eased;
        setProgress(current, progressLabel(current));
        if (t < 1) requestAnimationFrame(frame);
        else progressTween = null;
      };
      requestAnimationFrame(frame);
    }

    stageIndex = (stageIndex + 1) % PROGRESS_STOPS.length;
    const value = PROGRESS_STOPS[stageIndex];
    if (reduced) setProgress(value, progressLabel(value));

    const near = rootEl.querySelector("[data-near]");
    if (near) {
      near.classList.toggle("is-loud", value === 99);
    }
    if (value === 99) {
      api?.cookie?.show?.(6);
    }

    if (value === 3 && stageIndex === 0) {
      api?.hit?.(1, "near-miss reset");
      api?.toast?.(pick(copy.narrator.nearMiss), "warn", 3400);
      const thermal = rootEl.querySelector("[data-thermal]");
      if (thermal) {
        thermal.classList.add("is-hot");
        setTimeout(() => thermal?.classList.remove("is-hot"), 900);
      }
    }
  }

  function progressValueFromPointer(event, bar) {
    const rect = bar.getBoundingClientRect();
    if (!rect.width) return currentProgress();
    return clampProgress(((event.clientX - rect.left) / rect.width) * 100);
  }

  function onProgressPointerDown(event) {
    const bar = event.target.closest("[data-install-bar]");
    if (!bar || !rootEl?.contains(bar)) return;
    progressDragging = true;
    progressTween = null;
    bar.classList.add("is-dragging");
    try {
      bar.setPointerCapture?.(event.pointerId);
    } catch {
      // Pointer capture is a nicety; the drag still works without it.
    }
    const value = progressValueFromPointer(event, bar);
    setProgress(value, progressLabel(value), { source: "drag" });
    event.preventDefault();
  }

  function onProgressPointerMove(event) {
    if (!progressDragging) return;
    const bar = rootEl?.querySelector("[data-install-bar]");
    if (!bar) return;
    const value = progressValueFromPointer(event, bar);
    setProgress(value, progressLabel(value), { source: "drag" });
    event.preventDefault();
  }

  function onProgressPointerUp() {
    if (!progressDragging) return;
    progressDragging = false;
    rootEl?.querySelector("[data-install-bar]")?.classList.remove("is-dragging");
  }

  function onProgressKeyDown(event) {
    const bar = event.target.closest("[data-install-bar]");
    if (!bar || !rootEl?.contains(bar)) return;
    const step = event.shiftKey ? 10 : 1;
    let value = currentProgress();
    if (event.key === "ArrowRight" || event.key === "ArrowUp") value += step;
    else if (event.key === "ArrowLeft" || event.key === "ArrowDown") value -= step;
    else if (event.key === "Home") value = 0;
    else if (event.key === "End") value = 100;
    else return;
    event.preventDefault();
    progressTween = null;
    setProgress(value, progressLabel(value), { source: "drag" });
  }

  function releaseClone(clone) {
    clones.delete(clone);
    clone.remove();
  }

  function spawnCancelClone() {
    if (!rootEl || prefersReducedMotion()) return;
    const cancel = rootEl.querySelector("[data-cancel]");
    const fan = rootEl.querySelector("[data-fan]");
    if (!cancel) return;

    const rect = cancel.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;

    const clone = cancel.cloneNode(true);
    clone.removeAttribute("data-cancel");
    clone.setAttribute("aria-hidden", "true");
    clone.setAttribute("tabindex", "-1");
    clone.classList.add("s6-cancel--clone");
    document.body.appendChild(clone);
    clones.add(clone);

    const body = bodyFromElement(clone, {
      vx: -3.2,
      vy: -2.6,
      angularVelocity: -0.16,
      frictionAir: 0.012,
      restitution: 0.34,
      removeOnExit: true,
      zIndex: 220,
      label: "cancel-button",
    });

    if (!body) {
      fall(clone, { remove: true, distance: 420, rotation: -24 });
      return;
    }

    const fanRect = fan?.getBoundingClientRect();
    if (fanRect) {
      const fanX = fanRect.left + fanRect.width / 2;
      const fanY = fanRect.top + fanRect.height / 2;
      let ticks = 0;
      const timer = setInterval(() => {
        ticks += 1;
        wind(fanX, fanY, 0.02, 620);
        if (ticks >= 28) {
          clearInterval(timer);
          windTimers.delete(timer);
        }
      }, 50);
      windTimers.add(timer);
    }

    setTimeout(() => {
      if (!clones.has(clone)) return;
      releaseClone(clone);
    }, 2800);
  }

  function dodge() {
    if (resolved) return;
    if (dodgeCount >= DODGE_LIMIT) {
      api?.toast?.("The fan has run out of wind. Cancel is available. For now.", "ok", 3200);
      return;
    }

    if (dodging) return;
    dodging = true;
    dodgeCount += 1;

    const cancel = rootEl?.querySelector("[data-cancel]");
    if (cancel) cancel.style.visibility = "hidden";
    spawnCancelClone();

    api?.hit?.(1, "cancel dodged the fan");
    api?.failClick?.();
    api?.toast?.(
      dodgeCount >= DODGE_LIMIT
        ? "The fan has exhausted itself. Cancel is now catchable."
        : `The fan redirected your cancellation. Attempt ${dodgeCount}/${DODGE_LIMIT}. −1 humanity.`,
      dodgeCount >= DODGE_LIMIT ? "ok" : "warn",
      3400,
    );

    if (cancelRestoreTimer) clearTimeout(cancelRestoreTimer);
    cancelRestoreTimer = setTimeout(() => {
      cancelRestoreTimer = 0;
      dodging = false;
      if (cancel) cancel.style.visibility = "";
    }, 820);
  }

  /* ---------------- Fan blows the receipt away ---------------- */

  const money = (value) => `₡${Number(value).toLocaleString("en-US")}`;

  // Cookie rule: while a cookie is up, nothing of ours moves, counts down or accepts input.
  function cookieUp() {
    return Boolean(api?.cookie?.isOpen?.() || document.querySelector(".cw-cookie"));
  }
  const blocked = () => paused || cookieUp();

  // Hide our floating layers so they never sit on top of the cookie.
  function syncCookie() {
    const hide = cookieUp() ? "hidden" : "";
    missing.forEach(({ chip }) => {
      chip.style.visibility = hide;
    });
    const sign = rootEl?.querySelector("[data-sign]");
    if (sign) sign.style.visibility = hide;
    if (hide) pen = null;
  }

  function blowLine() {
    if (!rootEl || blocked() || resolved || rootEl.querySelector("[data-sign]") || blows >= MAX_BLOWS || missing.size >= MAX_MISSING) return;
    const rows = [...rootEl.querySelectorAll("[data-row]")].filter((row) => {
      const i = Number(row.dataset.row);
      return !missing.has(i) && !doubled.has(i) && manifest.items[i].value > 0;
    });
    // Fall back to any line still on the receipt, so free orders get blown too.
    const pool = rows.length
      ? rows
      : [...rootEl.querySelectorAll("[data-row]")].filter((row) => !missing.has(Number(row.dataset.row)));
    if (!pool.length) return;

    const row = pick(pool);
    const index = Number(row.dataset.row);
    const rect = row.getBoundingClientRect();
    blows += 1;

    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "s6-chip";
    chip.textContent = `${manifest.items[index].name} // DRAG ME BACK`;
    document.body.appendChild(chip);
    row.style.visibility = "hidden";

    const entry = { chip, raf: 0 };
    missing.set(index, entry);

    let x = rect.left;
    let y = rect.top;
    let vx = prefersReducedMotion() ? 0 : -160;
    let vy = prefersReducedMotion() ? 0 : -90;
    let last = performance.now();
    let held = false;
    let elapsed = 0; // only counts while no cookie is up
    let grab = { x: 0, y: 0 };

    const place = () => {
      x = Math.min(window.innerWidth - chip.offsetWidth - 4, Math.max(4, x));
      y = Math.min(window.innerHeight - chip.offsetHeight - 4, Math.max(4, y));
      chip.style.left = `${x}px`;
      chip.style.top = `${y}px`;
    };
    const float = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (blocked()) {
        held = false;
      } else {
        elapsed += dt * 1000;
        if (elapsed >= CATCH_MS) {
          returnLine(index, true);
          return;
        }
      }
      if (!held && !blocked()) {
        x += vx * dt;
        y += vy * dt;
        vx *= 0.985;
        vy *= 0.985;
        place();
      }
      entry.raf = requestAnimationFrame(float);
    };

    chip.addEventListener("pointerdown", (event) => {
      if (blocked()) return;
      held = true;
      grab = { x: event.clientX - x, y: event.clientY - y };
      chip.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    });
    chip.addEventListener("pointermove", (event) => {
      if (!held) return;
      x = event.clientX - grab.x;
      y = event.clientY - grab.y;
      place();
    });
    chip.addEventListener("pointerup", (event) => {
      held = false;
      const box = rootEl?.querySelector(".s6-manifest")?.getBoundingClientRect();
      const inside =
        box &&
        event.clientX >= box.left &&
        event.clientX <= box.right &&
        event.clientY >= box.top &&
        event.clientY <= box.bottom;
      if (inside) returnLine(index, false);
    });
    chip.addEventListener("pointercancel", () => {
      held = false;
    });
    // Keyboard users press Enter to bring the line back.
    chip.addEventListener("click", (event) => {
      if (event.detail === 0 && !blocked()) returnLine(index, false);
    });

    place();
    entry.raf = requestAnimationFrame(float);
    api?.toast?.("The fan took part of your order. Drag it back onto the receipt.", "warn", 3200);
  }

  function dropChip(entry) {
    cancelAnimationFrame(entry.raf);
    entry.chip.remove();
  }

  function returnLine(index, late) {
    const entry = missing.get(index);
    if (!entry || !rootEl) return;
    dropChip(entry);
    missing.delete(index);

    const row = rootEl.querySelector(`[data-row="${index}"]`);
    if (row) row.style.visibility = "";

    const value = manifest.items[index].value;
    if (late && value > 0 && !doubled.has(index)) {
      doubled.add(index);
      surcharge += value;
      const price = row?.querySelector("[data-price]");
      if (price) price.textContent = `${money(value * 2)} (x2)`;
      rootEl.querySelector("[data-total]").textContent = money(manifest.sum + surcharge);
      api?.hit?.(1, "late receipt retrieval");
      api?.toast?.("Too slow. The line came back at double the price.", "magenta", 3400);
    } else {
      api?.toast?.(late ? "The line came back on its own." : "Line recovered. The fan is offended.", "ok", 2600);
    }
  }

  /* ---------------- Signature box ---------------- */

  // Streaks and paper scraps that travel from the fan across the pad.
  function windMarkup() {
    const streaks = Array.from({ length: 14 }, (_, i) =>
      `<i style="top:${4 + i * 6.6}%;width:${30 + ((i * 37) % 60)}px;animation-duration:${0.45 + (i % 5) * 0.12}s;animation-delay:-${(i * 0.17).toFixed(2)}s"></i>`,
    );
    const scraps = Array.from({ length: 5 }, (_, i) =>
      `<b style="top:${10 + i * 18}%;animation-duration:${1.1 + (i % 3) * 0.35}s;animation-delay:-${(i * 0.41).toFixed(2)}s"></b>`,
    );
    return streaks.join("") + scraps.join("");
  }

  function openSignature() {
    if (!rootEl || resolved || rootEl.querySelector("[data-sign]")) return;
    rootEl.insertAdjacentHTML(
      "beforeend",
      `<div class="s6-sign" data-sign role="dialog" aria-label="Signature required">
        <div class="s6-sign__box">
          <div class="mono">SIGN TO PLACE ORDER // ATTEMPT <span data-sign-try>${Math.min(signTries + 1, SIGN_ATTEMPTS)}</span></div>
          <div class="s6-stage">
            <div class="s6-padwrap">
              <canvas data-pad width="320" height="140"></canvas>
              <div class="s6-wind" aria-hidden="true">${windMarkup()}</div>
            </div>
            <div class="s6-bigfan" aria-hidden="true">
              <div class="s6-bigfan__rotor"><i></i><i></i><i></i><i></i></div>
            </div>
          </div>
          <p data-sign-msg>Draw your signature. The fan is also helping.</p>
          <div class="s6-sign__actions">
            <button type="button" class="btn btn--ghost" data-sign-close>Close</button>
            <button type="button" class="btn btn--ghost" data-sign-clear>Clear</button>
            <button type="button" class="btn btn--primary" data-sign-submit>Submit</button>
          </div>
        </div>
      </div>`,
    );
    const canvas = rootEl.querySelector("[data-pad]");
    canvas.addEventListener("pointerdown", onPenDown);
    canvas.addEventListener("pointermove", onPenMove);
    canvas.addEventListener("pointerup", onPenUp);
    canvas.addEventListener("pointercancel", onPenUp);
    inkLength = 0;
  }

  function penPoint(event) {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    // The longer the stroke lasts, the further the fan shoves the pen left.
    const seconds = (performance.now() - pen.start) / 1000;
    const shove = prefersReducedMotion() ? 0 : seconds * PEN_WIND + Math.sin(seconds * 14) * 6;
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width - shove,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onPenDown(event) {
    if (blocked()) return;
    pen = { id: event.pointerId, start: performance.now(), last: null };
    pen.last = penPoint(event);
    event.currentTarget.setPointerCapture?.(event.pointerId);
    event.preventDefault();
  }

  function onPenMove(event) {
    if (pen?.id !== event.pointerId || blocked()) return;
    const next = penPoint(event);
    const ctx = event.currentTarget.getContext("2d");
    ctx.strokeStyle = TEAL;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pen.last.x, pen.last.y);
    ctx.lineTo(next.x, next.y);
    ctx.stroke();
    inkLength += Math.hypot(next.x - pen.last.x, next.y - pen.last.y);
    pen.last = next;
  }

  function onPenUp() {
    pen = null;
  }

  function clearPad() {
    const canvas = rootEl?.querySelector("[data-pad]");
    canvas?.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
    inkLength = 0;
  }

  function submitSignature(byKeyboard) {
    const message = rootEl?.querySelector("[data-sign-msg]");
    if (!message) return;
    if (!byKeyboard && inkLength < 60) {
      message.textContent = "That is a dot, not a signature.";
      return;
    }
    signTries += 1;
    if (signTries < SIGN_ATTEMPTS) {
      clearPad();
      message.textContent =
        signTries === 1
          ? "Signature does not match your previous version."
          : "Still no match. Previous version had steadier hands.";
      rootEl.querySelector("[data-sign-try]").textContent = String(signTries + 1);
      api?.hit?.(1, "signature mismatch");
      api?.failClick?.();
      return;
    }
    rootEl.querySelector("[data-sign]")?.remove();
    api?.toast?.("Signature accepted. It was never checked.", "ok", 3000);
    resolve("place");
  }

  function tryPlace() {
    if (missing.size) {
      api?.toast?.("Order incomplete. Part of it is still flying.", "warn", 3000);
      return;
    }
    openSignature();
  }

  function resolve(reason) {
    if (!rootEl || resolved) return;
    resolved = true;
    clearInterval(installTimer);
    installTimer = 0;

    if (reason === "cancel") {
      api?.toast?.("Cancel accepted. The exit is this way. It has always been this way.", "yellow", 3600);
    } else {
      api?.toast?.(copy.checkout.queued, "yellow", 3600);
    }

    setTimeout(() => {
      if (rootEl) api?.next?.();
    }, prefersReducedMotion() ? 80 : 520);
  }

  function onClick(event) {
    const button = event.target.closest("button");
    if (!button || !rootEl?.contains(button) || cookieUp()) return;

    if (button.matches("[data-cancel]")) {
      if (dodgeCount < DODGE_LIMIT) dodge();
      else resolve("cancel");
      return;
    }

    if (button.matches("[data-place]")) {
      tryPlace();
      return;
    }

    if (button.matches("[data-sign-submit]")) {
      submitSignature(event.detail === 0);
      return;
    }

    if (button.matches("[data-sign-clear]")) {
      clearPad();
      return;
    }

    if (button.matches("[data-sign-close]")) {
      rootEl.querySelector("[data-sign]")?.remove();
      return;
    }

    if (button.matches("[data-back]")) {
      api?.back?.();
      return;
    }

    if (dodgeCount < DODGE_LIMIT && Math.random() < 0.2) {
      api?.hit?.(1, "misbehaving button");
      api?.failClick?.();
    }
  }

  function onCancelEnter() {
    if (dodgeCount < DODGE_LIMIT) dodge();
  }

  function manifestData() {
    const selectedIds = Array.isArray(state.upgrades) ? state.upgrades : [];
    if (!selectedIds.length) {
      return {
        items: copy.checkout.items.map((item) => ({
          ...item,
          value: Number(String(item.price).replace(/[^0-9]/g, "")) || 0,
        })),
        sum: 4200,
        totalValue: copy.checkout.totalValue,
      };
    }

    const byId = new Map(copy.pawnShop.items.map((item) => [item.id, item]));
    let sum = 0;
    const items = [];

    for (const id of selectedIds) {
      const mod = byId.get(id);
      if (!mod) continue;
      sum += mod.price || 0;
      items.push({
        name: mod.name,
        note: mod.subtitle,
        value: mod.price || 0,
        price: mod.price === 0 ? "FREE" : `₡${Number(mod.price).toLocaleString("en-US")}`,
      });
    }

    for (let i = 1; i <= (state.extraWarranties || 0); i += 1) {
      sum += WARRANTY_PRICE;
      items.push({
        name: `${"WARRANTY FOR ".repeat(i)}WARRANTY`,
        note: "Added by a wrong Confirm click",
        value: WARRANTY_PRICE,
        price: money(WARRANTY_PRICE),
      });
    }

    if (state.kidneyPending) {
      items.push({
        name: copy.pawnShop.promo.kidney,
        note: "Queen's Gambit activation deposit",
        price: "₡0.00",
      });
    }

    const sanity = copy.checkout.items.find((item) => item.price === "BOUNCES");
    if (sanity) items.push(sanity);

    return {
      items,
      sum,
      totalValue: `₡${sum.toLocaleString("en-US")}`,
    };
  }

  function rowsMarkup(items) {
    return items
      .map((item, index) => {
        const bouncing = item.price === "BOUNCES";
        return `
          <div class="s6-row${bouncing ? " s6-row--bounce" : ""}" data-row="${index}">
            <div>
              <div class="s6-row__name">${item.name}</div>
              <div class="s6-row__note">${item.note}</div>
            </div>
            <span data-price class="${bouncing ? "s6-bounce" : ""}">${item.price}</span>
          </div>`;
      })
      .join("");
  }

  function markup() {
    const meta = copy.screens?.[6] || {};
    const kicker = meta.kicker || "06 // CHECKOUT";
    const title = meta.title || "CHECKOUT.";
    const blurb = meta.blurb || "Review your neural-link integration order.";
    const firstValue = PROGRESS_START;
    const first = `${firstValue}%`;
    manifest = manifestData();

    return `
      <section class="screen" aria-labelledby="screen-title-6">
        <style>
          .s6-grid { display:grid; grid-template-columns:minmax(0,1fr) minmax(250px,320px); gap:20px; align-items:start; margin-top:18px; }
          .s6-manifest { background:#090e19; border:1px solid #1d3a44; border-radius:8px; padding:18px; min-width:0; }
          .s6-manifest__head { display:flex; justify-content:space-between; gap:10px; padding-bottom:12px; border-bottom:1px solid #3b494c; font:700 10px 'JetBrains Mono',monospace; letter-spacing:0.14em; color:${TEAL}; }
          .s6-manifest__head span:last-child { color:#849396; font-size:9px; }
          .s6-row { display:flex; justify-content:space-between; gap:16px; padding:14px 0; border-bottom:1px solid #1d2432; }
          .s6-row__name { font:700 13px 'JetBrains Mono',monospace; color:#eef1ff; }
          .s6-row__note { margin-top:4px; font-size:11px; color:#849396; }
          .s6-row > span { font:700 12px 'JetBrains Mono',monospace; color:${YELLOW}; white-space:nowrap; }
          .s6-row--bounce { border-bottom-color:rgba(225,0,127,0.35); }
          .s6-bounce { color:${MAGENTA} !important; animation:s6-bounce 1.4s ease-in-out infinite; }
          @keyframes s6-bounce { 0%,100% { transform:translateY(0); } 40% { transform:translateY(-5px); } 55% { transform:translateY(2px); } }
          .s6-total { display:flex; justify-content:space-between; align-items:baseline; padding-top:16px; font:700 10px 'JetBrains Mono',monospace; letter-spacing:0.12em; color:#bac9cc; }
          .s6-total strong { font-size:28px; letter-spacing:-0.03em; color:#eef1ff; }
          .s6-deduction { margin-top:6px; font:10px 'JetBrains Mono',monospace; letter-spacing:0.08em; color:${MAGENTA}; }
          .s6-side { display:grid; gap:14px; }
          .s6-install { background:#090e19; border:1px solid #1d4b55; border-radius:8px; padding:18px; overflow:hidden; }
          .s6-install__head { display:flex; justify-content:space-between; gap:12px; font:700 11px 'JetBrains Mono',monospace; letter-spacing:0.06em; color:#eef1ff; }
          .s6-install__head span:last-child { color:${YELLOW}; }
          .s6-rail { height:12px; margin-top:12px; background:#1d2432; border:1px solid #3b494c; overflow:hidden; }
          .s6-fill { height:100%; width:3%; background:linear-gradient(90deg,${TEAL},${YELLOW}); transition:width 0.45s cubic-bezier(.2,.8,.2,1); box-shadow:0 0 14px rgba(0,229,255,0.4); }
          .s6-near { margin-top:8px; font:9px 'JetBrains Mono',monospace; letter-spacing:0.08em; color:#849396; }
          .s6-near.is-loud { color:${YELLOW}; }
          .s6-thermal { margin-top:16px; padding:8px 10px; border:1px solid rgba(225,0,127,0.55); background:rgba(225,0,127,0.1); font:700 9px 'JetBrains Mono',monospace; letter-spacing:0.12em; color:#ff8fcb; }
          .s6-thermal.is-hot { background:rgba(225,0,127,0.24); color:#fff; }
          .s6-fanwrap { display:flex; align-items:center; gap:14px; margin-top:16px; }
          .s6-fan { position:relative; flex:0 0 54px; width:54px; height:54px; border:2px solid #3b494c; border-radius:50%; background:radial-gradient(circle,#1d2432 0 18%,#0e131e 19% 100%); box-shadow:0 0 20px rgba(226,249,52,0.12); }
          .s6-fan::after { content:""; position:absolute; inset:23px; border-radius:50%; background:${YELLOW}; box-shadow:0 0 8px rgba(226,249,52,0.7); }
          .s6-blades { position:absolute; inset:5px; animation:s6-spin 0.55s linear infinite; }
          .s6-blades i { position:absolute; left:50%; top:50%; width:18px; height:7px; margin:-3.5px 0 0 0; background:#b9c6c9; border-radius:20px 2px 20px 2px; transform-origin:0 50%; }
          .s6-blades i:nth-child(2) { transform:rotate(120deg); }
          .s6-blades i:nth-child(3) { transform:rotate(240deg); }
          @keyframes s6-spin { to { transform:rotate(360deg); } }
          .s6-fanhint { font-size:10px; line-height:1.55; color:#849396; margin:0; }
          .s6-cancel--clone { filter:drop-shadow(0 12px 24px rgba(0,0,0,0.65)); }
          .s6-chip { position:fixed; z-index:9000; max-width:240px; padding:12px; background:#090e19; border:1px dashed ${YELLOW}; color:#eef1ff; font:700 10px 'JetBrains Mono',monospace; cursor:grab; touch-action:none; }
          .s6-sign { position:fixed; inset:0; z-index:8000; display:grid; place-items:center; background:rgba(0,0,0,0.75); padding:16px; }
          .s6-sign__box { width:min(460px,100%); background:#090e19; border:1px solid ${TEAL}; border-radius:8px; padding:18px; color:#eef1ff; font-size:11px; }
          .s6-sign canvas { display:block; width:100%; background:#0e131e; border:1px dashed #3b494c; touch-action:none; cursor:crosshair; }
          .s6-stage { animation:s6-buffet 0.18s linear infinite alternate; display:flex; align-items:center; gap:10px; margin-top:12px; }
          .s6-padwrap { position:relative; flex:1; min-width:0; overflow:hidden; }
          .s6-wind { position:absolute; inset:0; pointer-events:none; }
          .s6-wind i { position:absolute; left:100%; height:2px; border-radius:2px; background:linear-gradient(90deg,rgba(0,229,255,0.85),transparent); animation:s6-gust linear infinite; }
          .s6-wind b { position:absolute; left:100%; width:9px; height:7px; background:${YELLOW}; opacity:0.8; animation:s6-scrap linear infinite; }
          .s6-bigfan { position:relative; flex:0 0 76px; height:76px; border:3px solid #3b494c; border-radius:50%; background:#0e131e; box-shadow:-8px 0 22px rgba(0,229,255,0.35); }
          .s6-bigfan__rotor { position:absolute; inset:0; animation:s6-whirl 0.3s linear infinite; }
          .s6-bigfan__rotor i { position:absolute; left:50%; top:50%; width:30px; height:15px; margin-top:-7px; background:#b9c6c9; border-radius:30px 4px 30px 4px; transform-origin:0 50%; }
          .s6-bigfan__rotor i:nth-child(2) { transform:rotate(90deg); }
          .s6-bigfan__rotor i:nth-child(3) { transform:rotate(180deg); }
          .s6-bigfan__rotor i:nth-child(4) { transform:rotate(270deg); }
          .s6-bigfan::after { content:""; position:absolute; inset:29px; border-radius:50%; background:${YELLOW}; }
          @keyframes s6-whirl { to { transform:rotate(-360deg); } }
          @keyframes s6-gust { from { left:100%; } to { left:-35%; } }
          @keyframes s6-scrap { from { left:100%; transform:translateY(0) rotate(0); } 50% { transform:translateY(-14px) rotate(-260deg); } to { left:-8%; transform:translateY(8px) rotate(-540deg); } }
          @keyframes s6-buffet { from { transform:translateX(0); } to { transform:translateX(-3px) rotate(-0.25deg); } }
          @media (prefers-reduced-motion: reduce) { .s6-stage, .s6-bigfan__rotor { animation:none; } .s6-wind { display:none; } }
          .s6-sign__actions { display:flex; justify-content:flex-end; gap:8px; flex-wrap:wrap; }
          .s6-tell { margin-top:14px; padding-top:10px; border-top:1px dashed #1d2432; font:9px 'JetBrains Mono',monospace; color:#849396; letter-spacing:0.04em; }
          @media (max-width: 820px) { .s6-grid { grid-template-columns:1fr; } }
        </style>
        <div class="screen__panel">
          <div class="screen__topline">
            <span class="kicker">${kicker}</span>
            <span class="screen__pct">STEP 06 / 08 // 75%</span>
          </div>
          <div class="progress-rail" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="75">
            <div class="progress-fill" style="width:75%"></div>
          </div>

          <h1 id="screen-title-6" class="screen__title">${title}</h1>
          <p class="screen__blurb">${blurb}</p>

          <div class="s6-grid">
            <div class="s6-manifest">
              <div class="s6-manifest__head">
                <span>${copy.checkout.manifest}</span>
                <span>FINAL SALE</span>
              </div>
              ${rowsMarkup(manifest.items)}
              <div class="s6-total">
                <span>${copy.checkout.total}</span>
                <strong data-total>${manifest.totalValue}</strong>
              </div>
              <div class="s6-deduction">${copy.checkout.deduction}: PENDING / NON-REFUNDABLE</div>
            </div>

            <aside class="s6-side">
              <div class="s6-install">
                <div class="s6-install__head">
                  <span data-install-label>${copy.checkout.installLabel} ${first}</span>
                  <span data-install-pct>${first}</span>
                </div>
                <div class="s6-rail" data-install-bar role="progressbar" aria-label="Installing emotions" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${firstValue}">
                  <div class="s6-fill" data-install-fill style="width:${first}"></div>
                </div>
                <div class="s6-near" data-near>${copy.checkout.nearMiss}</div>
                <div class="s6-thermal" data-thermal>${copy.checkout.thermal}</div>
                <div class="s6-fanwrap">
                  <div class="s6-fan" data-fan aria-hidden="true">
                    <div class="s6-blades"><i></i><i></i><i></i></div>
                  </div>
                  <div>
                    <div class="mono" style="font-size:10px;color:${YELLOW};letter-spacing:0.12em;">${copy.checkout.fan}: ON</div>
                    <p class="s6-fanhint">${copy.checkout.fanHint}</p>
                  </div>
                </div>
              </div>
            </aside>
          </div>

          <div class="screen__actions" style="margin-top:18px; padding-top:18px; border-top:1px solid #1d2432; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
            <button type="button" class="btn btn--ghost" data-back>← BACK</button>
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              <button type="button" class="btn btn--danger" data-cancel>${copy.checkout.cancel}</button>
              <button type="button" class="btn btn--primary" data-place>${copy.checkout.place} →</button>
            </div>
          </div>

          <p class="s6-tell">${copy.checkout.cancelTell}</p>
        </div>
      </section>`;
  }

  return {
    mount(el, screenApi) {
      rootEl = el;
      api = screenApi;
      stageIndex = 0;
      dodgeCount = 0;
      dodging = false;
      resolved = false;
      if (cancelRestoreTimer) clearTimeout(cancelRestoreTimer);
      cancelRestoreTimer = 0;
      paused = false;
      surcharge = 0;
      blows = 0;
      doubled.clear();
      signTries = 0;
      pen = null;

      rootEl.innerHTML = markup();
      rootEl.addEventListener("click", onClick);
      window.addEventListener("cw:game-pause", onGamePause);

      const cancel = rootEl.querySelector("[data-cancel]");
      cancel?.addEventListener("pointerenter", onCancelEnter);

      installTimer = setInterval(tickInstall, STAGE_MS);
      cookieTimer = setInterval(syncCookie, 100);
      setProgress(PROGRESS_START, `${copy.checkout.installLabel} ${PROGRESS_START}%`);

      const installBar = rootEl.querySelector("[data-install-bar]");
      installBar?.setAttribute("tabindex", "0");
      installBar?.setAttribute(
        "aria-label",
        "Installing emotions. Drag to set progress. Arrow keys adjust.",
      );
      installBar?.addEventListener("pointerdown", onProgressPointerDown);
      installBar?.addEventListener("pointermove", onProgressPointerMove);
      installBar?.addEventListener("pointerup", onProgressPointerUp);
      installBar?.addEventListener("pointercancel", onProgressPointerUp);
      installBar?.addEventListener("keydown", onProgressKeyDown);
    },

    unmount() {
      clearInterval(cookieTimer);
      missing.forEach(dropChip);
      missing.clear();
      pen = null;
      clearInterval(installTimer);
      installTimer = 0;
      progressTween = null;
      progressDragging = false;
      clearTimeout(progressTimer);
      progressTimer = 0;
      const installBar = rootEl?.querySelector("[data-install-bar]");
      installBar?.removeEventListener("pointerdown", onProgressPointerDown);
      installBar?.removeEventListener("pointermove", onProgressPointerMove);
      installBar?.removeEventListener("pointerup", onProgressPointerUp);
      installBar?.removeEventListener("pointercancel", onProgressPointerUp);
      installBar?.removeEventListener("keydown", onProgressKeyDown);
      if (cancelRestoreTimer) clearTimeout(cancelRestoreTimer);
      cancelRestoreTimer = 0;
      windTimers.forEach((timer) => clearInterval(timer));
      windTimers.clear();
      clones.forEach((clone) => clone.remove());
      clones.clear();

      const cancel = rootEl?.querySelector("[data-cancel]");
      cancel?.removeEventListener("pointerenter", onCancelEnter);
      rootEl?.removeEventListener("click", onClick);
      window.removeEventListener("cw:game-pause", onGamePause);
      paused = false;
      rootEl = null;
      api = null;
    },
  };
}

export default createScreen06();