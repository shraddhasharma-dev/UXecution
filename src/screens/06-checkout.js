import { copy, pick } from "../copy.js";
import { bodyFromElement, fall, wind } from "../fx/physics.js";
import { prefersReducedMotion } from "../fx/text.js";
import { state } from "../state.js";

const TEAL = "#00e5ff";
const MAGENTA = "#e1007f";
const YELLOW = "#e2f934";

const STAGE_MS = 760;
const DODGE_LIMIT = 3;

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

  function currentProgress() {
    return clampProgress(progress);
  }

  function setProgress(value, label, { source = "auto" } = {}) {
    if (!rootEl) return;
    const next = clampProgress(value);
    progress = next;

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
    if (!button || !rootEl?.contains(button)) return;

    if (button.matches("[data-cancel]")) {
      if (dodgeCount < DODGE_LIMIT) dodge();
      else resolve("cancel");
      return;
    }

    if (button.matches("[data-place]")) {
      resolve("place");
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
        items: copy.checkout.items,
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
        price: mod.price === 0 ? "FREE" : `₡${Number(mod.price).toLocaleString("en-US")}`,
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
      totalValue: `₡${sum.toLocaleString("en-US")}`,
    };
  }

  function rowsMarkup(items) {
    return items
      .map((item) => {
        const bouncing = item.price === "BOUNCES";
        return `
          <div class="s6-row${bouncing ? " s6-row--bounce" : ""}">
            <div>
              <div class="s6-row__name">${item.name}</div>
              <div class="s6-row__note">${item.note}</div>
            </div>
            <span class="${bouncing ? "s6-bounce" : ""}">${item.price}</span>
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
    const manifest = manifestData();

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
                <strong>${manifest.totalValue}</strong>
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

      rootEl.innerHTML = markup();
      rootEl.addEventListener("click", onClick);
      window.addEventListener("cw:game-pause", onGamePause);

      const cancel = rootEl.querySelector("[data-cancel]");
      cancel?.addEventListener("pointerenter", onCancelEnter);

      installTimer = setInterval(tickInstall, STAGE_MS);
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
