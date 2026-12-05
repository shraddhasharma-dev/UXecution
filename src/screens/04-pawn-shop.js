import { copy } from "../copy.js";
import { state } from "../state.js";
import { DeepChrome } from "../mascot.js";
import { pointAt } from "../mascot/gesture.js";

const TEAL = "#00e5ff";
const MAGENTA = "#e1007f";
const YELLOW = "#e2f934";

const CURSOR_LAG = 0.025; // lower = slower pawn
const CURSOR_TIMEOUT = 25000; // the cursor comes back by itself
const MOLE_COUNT = 5;
const MOLE_MERCY = 3; // wrong hits before the real button stays marked
const META_WARRANTY_PRICE = 199;

function createScreen04() {
  let rootEl = null;
  let api = null;
  let selected = new Set(["loyalty"]);
  let promoApplied = false;
  let autoTimer = 0;
  const reselectTimers = new Map();

  // Pawned cursor
  let pawn = null; // { el, x, y, tx, ty, raf, timer }

  // Whack-a-mole confirm
  let mole = null; // { real, wrong, locked }
  let moleTimers = [];
  let metaWarranties = 0;
  let activeMinigame = null; // { cleanup }
  let minigameIndex = 0;

  const items = copy.pawnShop.items;
  const byId = new Map(items.map((item) => [item.id, item]));

  const money = (value) => (value === 0 ? "FREE" : `₡${Number(value).toLocaleString("en-US")}`);

  function isLocked(id) {
    return id === "loyalty";
  }

  function total() {
    let sum = metaWarranties * META_WARRANTY_PRICE;
    for (const id of selected) sum += byId.get(id)?.price || 0;
    return sum;
  }

  function syncCard(id) {
    const card = rootEl?.querySelector(`[data-card="${id}"]`);
    const check = card?.querySelector("[data-check]");
    if (!card || !check) return;
    const on = selected.has(id);
    card.classList.toggle("is-selected", on);
    check.setAttribute("aria-checked", String(on));
    const label = check.querySelector("[data-label]");
    if (label) label.textContent = isLocked(id) ? "PRE-SELECTED" : on ? "SELECTED" : "SELECT";
  }

  function refreshSummary() {
    if (!rootEl) return;

    const sum = total();
    const totalEl = rootEl.querySelector("[data-total]");
    const netEl = rootEl.querySelector("[data-net]");
    const linesEl = rootEl.querySelector("[data-lines]");
    const kidneyEl = rootEl.querySelector("[data-kidney]");
    const countEl = rootEl.querySelector("[data-count]");

    if (totalEl) totalEl.textContent = `₡${sum.toLocaleString("en-US")}`;
    if (netEl) {
      netEl.textContent = sum === 0 ? "₡0 (pending)" : `₡${sum.toLocaleString("en-US")}`;
      netEl.style.color = sum > 12000 ? MAGENTA : YELLOW;
    }
    if (countEl) countEl.textContent = `${selected.size} module${selected.size === 1 ? "" : "s"}`;

    if (linesEl) {
      const lines = [...selected].map((id) => {
        const item = byId.get(id);
        if (!item) return "";
        const tag = isLocked(id) ? " <span class=\"s4-nonopt\">NON-OPTIONAL</span>" : "";
        return `<div class="s4-line"><span>${item.name}${tag}</span><span>${money(item.price)}</span></div>`;
      });
      for (let i = 1; i <= metaWarranties; i += 1) {
        const name = `${"WARRANTY FOR ".repeat(i)}WARRANTY`;
        lines.push(`<div class="s4-line"><span>${name}</span><span>${money(META_WARRANTY_PRICE)}</span></div>`);
      }
      linesEl.innerHTML = lines.length
        ? lines.join("")
        : `<div class="s4-line s4-line--empty"><span>No modules selected.</span><span>₡0</span></div>`;
    }

    if (kidneyEl) kidneyEl.hidden = !promoApplied;
  }

  /* ---------------- Pawned cursor ---------------- */

  function canPawn() {
    return (
      window.matchMedia("(pointer: fine)").matches &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function onPawnMove(event) {
    if (!pawn) return;
    pawn.tx = event.clientX;
    pawn.ty = event.clientY;
  }

  // Real clicks land wherever the slow pawn is, not where the mouse is.
  function onPawnClick(event) {
    if (!pawn || event.detail === 0) return; // keyboard and redirected clicks pass
    event.preventDefault();
    event.stopImmediatePropagation();
    const target = document.elementFromPoint(pawn.x, pawn.y)?.closest("button, a[href]");
    target?.click();
  }

  function pawnLoop() {
    if (!pawn) return;
    pawn.x += (pawn.tx - pawn.x) * CURSOR_LAG;
    pawn.y += (pawn.ty - pawn.y) * CURSOR_LAG;
    pawn.el.style.transform = `translate(${pawn.x - 14}px, ${pawn.y - 18}px)`;
    pawn.raf = requestAnimationFrame(pawnLoop);
  }

  function pawnCursor(event) {
    if (pawn || mole || !canPawn()) return;
    const el = document.createElement("div");
    el.className = "s4-pawn";
    el.textContent = "♟";
    el.setAttribute("aria-hidden", "true");
    document.body.appendChild(el);

    const x = event?.clientX || window.innerWidth / 2;
    const y = event?.clientY || window.innerHeight / 2;
    pawn = { el, x, y, tx: x, ty: y, raf: 0, timer: 0 };
    pawn.timer = setTimeout(() => returnCursor("Pawn period expired. Cursor returned, slightly used."), CURSOR_TIMEOUT);

    document.body.classList.add("s4-cursor-pawned");
    window.addEventListener("pointermove", onPawnMove);
    window.addEventListener("click", onPawnClick, true);
    pawnLoop();

    const listing = rootEl?.querySelector("[data-listing]");
    if (listing) listing.hidden = false;
    api?.toast?.("Payment accepted: your cursor. Buy it back in the cart.", "magenta", 4000);
  }

  function returnCursor(message) {
    if (!pawn) return;
    cancelAnimationFrame(pawn.raf);
    clearTimeout(pawn.timer);
    pawn.el.remove();
    pawn = null;
    document.body.classList.remove("s4-cursor-pawned");
    window.removeEventListener("pointermove", onPawnMove);
    window.removeEventListener("click", onPawnClick, true);
    const listing = rootEl?.querySelector("[data-listing]");
    if (listing) listing.hidden = true;
    if (message) api?.toast?.(message, "ok", 3000);
  }

  /* ---------------- Selection ---------------- */

  function select(id, { quiet = false } = {}) {
    const item = byId.get(id);
    if (!item || selected.has(id)) return;
    selected.add(id);
    syncCard(id);
    refreshSummary();
    if (!quiet) {
      if (item.humanity > 0) api?.hit?.(item.humanity, item.name);
      api?.toast?.(
        item.humanity > 0
          ? `${item.name} selected. −${item.humanity} humanity.`
          : `${item.name} selected. It was already mandatory.`,
        item.humanity > 0 ? "info" : "warn",
        3200,
      );
    }
  }

  function deselect(id) {
    const item = byId.get(id);
    if (!item) return;

    if (isLocked(id)) {
      selected.add(id);
      syncCard(id);
      refreshSummary();
      api?.hit?.(1, "loyalty patch refusal");
      api?.toast?.(
        "The Cortical Loyalty Patch cannot be removed. It has already reported you.",
        "magenta",
        3800,
      );
      return;
    }

    selected.delete(id);
    syncCard(id);
    refreshSummary();
    if (item.humanity > 0) api?.hit?.(1, `${item.name} removal`);
    api?.toast?.(`${item.name} removed. Re-selecting for your convenience.`, "warn", 2800);

    const previous = reselectTimers.get(id);
    if (previous) clearTimeout(previous);
    reselectTimers.set(
      id,
      setTimeout(() => {
        reselectTimers.delete(id);
        if (!rootEl) return;
        selected.add(id);
        syncCard(id);
        refreshSummary();
        api?.toast?.(copy.pawnShop.resetNotice, "magenta", 3000);
      }, 1200),
    );
  }

  function applyGambit() {
    if (promoApplied) return;
    promoApplied = true;

    const promo = rootEl?.querySelector("[data-promo]");
    const button = promo?.querySelector("[data-gambit]");
    promo?.classList.add("is-applied");
    if (button) {
      button.textContent = copy.pawnShop.promo.applied;
      button.disabled = true;
    }

    api?.hit?.(1, "free queen's gambit");
    api?.toast?.(
      "Queen's Gambit applied. Your left kidney is now pending.",
      "magenta",
      4200,
    );
    refreshSummary();
  }

  /* ---------------- Whack-a-mole confirm ---------------- */

  function clearMoleTimers() {
    moleTimers.forEach((timer) => clearTimeout(timer));
    moleTimers = [];
  }

  function later(fn, ms) {
    moleTimers.push(setTimeout(fn, ms));
  }

  function moleButtons() {
    return [...(rootEl?.querySelectorAll("[data-mole]") || [])];
  }

  function sneakyMascotDeselect() {
    if (!rootEl || !mole) return;
    const removable = [...selected].filter((id) => !isLocked(id));
    if (!removable.length) return;
    const id = removable[Math.floor(Math.random() * removable.length)];
    const card = rootEl.querySelector(`[data-card="${id}"]`);
    if (card) {
      DeepChrome.lookAt(card, { hold: 900 });
      DeepChrome.roamTo(card, { force: true, duration: 0.38 });
      pointAt(card);
    }
    later(() => {
      if (!rootEl || !selected.has(id)) return;
      selected.delete(id);
      syncCard(id);
      refreshSummary();
    }, 260);
  }

  // Show the real button, then shuffle the five positions like cups.
  function shuffleMoles() {
    if (!mole) return;
    clearMoleTimers();
    mole.locked = true;
    const buttons = moleButtons();
    buttons.forEach((b, i) => b.classList.toggle("is-real", i === mole.real));

    later(() => {
      buttons.forEach((b) => b.classList.remove("is-real"));
      const slots = buttons.map((_, i) => i);
      for (let round = 0; round < 5; round += 1) {
        later(() => {
          for (let i = slots.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [slots[i], slots[j]] = [slots[j], slots[i]];
          }
          buttons.forEach((b, i) => {
            b.style.top = `${slots[i] * 42}px`;
          });
          if (round === 1 || round === 3) sneakyMascotDeselect();
        }, round * 300);
      }
      later(() => {
        if (!mole) return;
        mole.locked = false;
        if (mole.wrong >= MOLE_MERCY) buttons[mole.real]?.classList.add("is-real");
      }, 1600);
    }, 900);
  }

  function startMoles() {
    if (mole || !rootEl) return;
    returnCursor("Cursor loaned back for checkout.");

    const box = rootEl.querySelector("[data-moles]");
    const confirmButton = rootEl.querySelector("[data-confirm]");
    if (!box || !confirmButton) return;

    mole = { real: Math.floor(Math.random() * MOLE_COUNT), wrong: 0, locked: true };
    confirmButton.hidden = true;
    box.hidden = false;
    box.innerHTML = Array.from(
      { length: MOLE_COUNT },
      (_, i) =>
        `<button type="button" class="s4-mole" data-mole="${i}" style="top:${i * 42}px">${copy.pawnShop.confirm}</button>`,
    ).join("");

    api?.toast?.("Watch the real one. We will only shuffle it a little.", "warn", 3000);
    shuffleMoles();
  }

  function whack(index) {
    if (!mole || mole.locked) return;
    if (index === mole.real) {
      mole.locked = true;
      confirm();
      return;
    }
    mole.wrong += 1;
    metaWarranties += 1;
    refreshSummary();
    api?.hit?.(1, "wrong confirm button");
    api?.toast?.("Wrong button. A warranty for your warranty has been added.", "magenta", 3000);
    shuffleMoles();
  }

  /* ---------------- Shitty purchase minigames ---------------- */

  function closeMinigame() {
    if (!activeMinigame) return;
    activeMinigame.cleanup?.();
    activeMinigame = null;
  }

  function openPurchaseMinigame(id, originEvent) {
    const item = byId.get(id);
    if (!item || !rootEl) return;
    closeMinigame();

    const kind = minigameIndex % 3;
    minigameIndex += 1;

    const ov = document.createElement("div");
    ov.className = "s4-mini";
    ov.dataset.overload = "ignore";
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.style.cssText =
      "position:fixed;inset:0;z-index:9998;display:grid;place-items:center;padding:18px;background:rgba(4,7,14,0.86);backdrop-filter:blur(3px);";

    let timerId = 0;
    let rafId = 0;
    const cleanup = () => {
      if (timerId) clearInterval(timerId);
      if (rafId) cancelAnimationFrame(rafId);
      timerId = 0;
      rafId = 0;
      ov.remove();
    };
    activeMinigame = { cleanup };

    const win = () => {
      closeMinigame();
      if (!rootEl) return;
      select(id);
      if ((item.price || 0) > 0) pawnCursor(originEvent);
    };

    const abandon = () => {
      closeMinigame();
      api?.hit?.(1, `${item.name} authorization failed`);
      api?.toast?.("Purchase authorization aborted. -1 HUMANITY.", "magenta", 2800);
    };

    if (kind === 0) {
      // Minigame 1: Tiny skittering checkbox (3 hits)
      let hits = 0;
      ov.innerHTML = `
        <div style="width:min(380px,92vw);background:#121724;border:1px solid ${TEAL};border-radius:8px;padding:18px;font-family:'JetBrains Mono',monospace;">
          <div style="font-size:9px;letter-spacing:0.16em;color:${MAGENTA};">PURCHASE VERIFICATION // 01</div>
          <h3 style="margin:6px 0;font-size:15px;color:#eef1ff;">AUTHORIZE ${item.name}</h3>
          <p style="margin:0 0 12px;font-size:11px;color:#9fb0b3;">Click the moving compliance box 3 times. (<span data-mini-count>0/3</span>)</p>
          <div data-mini-arena style="position:relative;height:150px;background:#070b13;border:1px dashed #3b494c;overflow:hidden;">
            <button type="button" data-mini-box style="position:absolute;left:20px;top:20px;padding:5px 8px;background:${YELLOW};color:#080c14;border:0;font:700 10px 'JetBrains Mono',monospace;cursor:pointer;">☑ OK</button>
          </div>
          <button type="button" data-mini-abort style="margin-top:12px;width:100%;padding:8px;background:transparent;border:1px solid #3b494c;color:#849396;font:700 10px 'JetBrains Mono',monospace;cursor:pointer;">CANCEL PURCHASE</button>
        </div>`;
      const arena = ov.querySelector("[data-mini-arena]");
      const box = ov.querySelector("[data-mini-box]");
      const countEl = ov.querySelector("[data-mini-count]");
      const moveBox = () => {
        const w = Math.max(80, arena.clientWidth - box.offsetWidth - 8);
        const h = Math.max(40, arena.clientHeight - box.offsetHeight - 8);
        box.style.left = `${4 + Math.random() * w}px`;
        box.style.top = `${4 + Math.random() * h}px`;
      };
      timerId = setInterval(moveBox, 460);
      box.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        hits += 1;
        if (countEl) countEl.textContent = `${hits}/3`;
        if (hits >= 3) win();
        else moveBox();
      });
    } else if (kind === 1) {
      // Minigame 2: Draining credit miner
      let pct = 15;
      ov.innerHTML = `
        <div style="width:min(380px,92vw);background:#121724;border:1px solid ${YELLOW};border-radius:8px;padding:18px;font-family:'JetBrains Mono',monospace;">
          <div style="font-size:9px;letter-spacing:0.16em;color:${YELLOW};">PURCHASE VERIFICATION // 02</div>
          <h3 style="margin:6px 0;font-size:15px;color:#eef1ff;">MINE CREDIT FOR ${item.name}</h3>
          <p style="margin:0 0 12px;font-size:11px;color:#9fb0b3;">Mash the button before corporate inflation drains it to 0%.</p>
          <div style="height:14px;background:#070b13;border:1px solid #3b494c;overflow:hidden;">
            <div data-mini-fill style="height:100%;width:${pct}%;background:${MAGENTA};transition:width 0.08s linear;"></div>
          </div>
          <div style="display:flex;justify-content:space-between;margin:8px 0 12px;font-size:11px;color:${YELLOW};">
            <span>HASHRATE</span><span data-mini-pct>${pct}%</span>
          </div>
          <button type="button" data-mini-mash style="width:100%;padding:12px;background:${TEAL};color:#00181c;border:0;font:700 12px 'JetBrains Mono',monospace;cursor:pointer;">MINE ₡ (+14%)</button>
          <button type="button" data-mini-abort style="margin-top:8px;width:100%;padding:8px;background:transparent;border:1px solid #3b494c;color:#849396;font:700 10px 'JetBrains Mono',monospace;cursor:pointer;">CANCEL PURCHASE</button>
        </div>`;
      const fill = ov.querySelector("[data-mini-fill]");
      const pctEl = ov.querySelector("[data-mini-pct]");
      const sync = () => {
        if (fill) fill.style.width = `${pct}%`;
        if (pctEl) pctEl.textContent = `${Math.round(pct)}%`;
      };
      timerId = setInterval(() => {
        pct = Math.max(0, pct - 7);
        sync();
      }, 170);
      ov.querySelector("[data-mini-mash]")?.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        pct = Math.min(100, pct + 14);
        sync();
        if (pct >= 100) win();
      });
    } else {
      // Minigame 3: Fast-bouncing needle in narrow green zone
      let pos = 10;
      let dir = 1;
      const zoneStart = 42;
      const zoneEnd = 62;
      ov.innerHTML = `
        <div style="width:min(380px,92vw);background:#121724;border:1px solid ${MAGENTA};border-radius:8px;padding:18px;font-family:'JetBrains Mono',monospace;">
          <div style="font-size:9px;letter-spacing:0.16em;color:${MAGENTA};">PURCHASE VERIFICATION // 03</div>
          <h3 style="margin:6px 0;font-size:15px;color:#eef1ff;">CALIBRATE ${item.name}</h3>
          <p style="margin:0 0 12px;font-size:11px;color:#9fb0b3;">Click LOCK IN while the needle is inside the yellow approval zone.</p>
          <div style="position:relative;height:22px;background:#070b13;border:1px solid #3b494c;margin-bottom:14px;">
            <div style="position:absolute;top:0;bottom:0;left:${zoneStart}%;width:${zoneEnd - zoneStart}%;background:rgba(226,249,52,0.35);border-left:1px solid ${YELLOW};border-right:1px solid ${YELLOW};"></div>
            <div data-mini-needle style="position:absolute;top:-2px;bottom:-2px;left:${pos}%;width:4px;background:${TEAL};box-shadow:0 0 8px ${TEAL};"></div>
          </div>
          <button type="button" data-mini-lock style="width:100%;padding:12px;background:${YELLOW};color:#080c14;border:0;font:700 12px 'JetBrains Mono',monospace;cursor:pointer;">LOCK IN</button>
          <button type="button" data-mini-abort style="margin-top:8px;width:100%;padding:8px;background:transparent;border:1px solid #3b494c;color:#849396;font:700 10px 'JetBrains Mono',monospace;cursor:pointer;">CANCEL PURCHASE</button>
        </div>`;
      const needle = ov.querySelector("[data-mini-needle]");
      const step = () => {
        if (!ov.isConnected) return;
        pos += dir * 2.3;
        if (pos >= 98) { pos = 98; dir = -1; }
        else if (pos <= 0) { pos = 0; dir = 1; }
        if (needle) needle.style.left = `${pos}%`;
        rafId = requestAnimationFrame(step);
      };
      rafId = requestAnimationFrame(step);
      ov.querySelector("[data-mini-lock]")?.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (pos >= zoneStart && pos <= zoneEnd) {
          win();
        } else {
          api?.hit?.(1, "missed calibration");
          api?.toast?.("Missed the zone. -1 HUMANITY. Try again.", "danger", 2200);
        }
      });
    }

    ov.querySelector("[data-mini-abort]")?.addEventListener("click", abandon);
    document.body.appendChild(ov);
  }

  /* ---------------- Confirm ---------------- */

  function confirm() {
    if (!rootEl) return;

    state.upgrades = [...selected];
    state.kidneyPending = promoApplied;
    state.extraWarranties = metaWarranties;

    if (promoApplied) api?.hit?.(3, "left kidney pending");

    const paid = [...selected].filter((id) => (byId.get(id)?.price || 0) > 0);
    if (!paid.length) {
      api?.hit?.(1, "zero-value integration");
      api?.toast?.(
        "Integration total: ₡0. The kidney is the deposit. Proceeding.",
        "warn",
        3800,
      );
    }

    api?.toast?.("Upgrades confirmed. Please report to Neural Link ID.", "ok", 3200);
    api?.next?.();
  }

  function onClick(event) {
    const button = event.target.closest("button");
    if (!button || !rootEl?.contains(button)) return;

    if (button.matches("[data-check]")) {
      const id = button.dataset.check;
      if (selected.has(id)) {
        deselect(id);
      } else {
        openPurchaseMinigame(id, event);
      }
      return;
    }

    if (button.matches("[data-mole]")) {
      whack(Number(button.dataset.mole));
      return;
    }

    if (button.matches("[data-buyback]")) {
      api?.hit?.(1, "cursor buyback");
      returnCursor("Cursor repurchased. No warranty included.");
      return;
    }

    if (button.matches("[data-gambit]")) {
      applyGambit();
      return;
    }

    if (button.matches("[data-confirm]")) {
      startMoles();
      return;
    }

    if (button.matches("[data-back]")) {
      api?.back?.();
    }
  }

  function cardMarkup(item) {
    const on = selected.has(item.id);
    const locked = isLocked(item.id);
    return `
      <article class="s4-card${on ? " is-selected" : ""}" data-card="${item.id}">
        <div class="s4-card__top">
          <span class="s4-sub">${item.subtitle}</span>
          <span class="s4-sync">SYNC ${item.sync}</span>
        </div>
        <h2 class="s4-name">${item.name}</h2>
        <p class="s4-body">${item.body}</p>
        <div class="s4-card__foot">
          <span class="s4-price">${money(item.price)}</span>
          <button
            type="button"
            class="s4-check"
            role="checkbox"
            aria-checked="${on}"
            data-check="${item.id}"
            ${locked ? 'title="This checkbox is non-optional. So is the patch."' : ""}
          >
            <span class="s4-box" aria-hidden="true">✓</span>
            <span data-label>${locked ? "PRE-SELECTED" : on ? "SELECTED" : "SELECT"}</span>
          </button>
        </div>
        ${item.humanity > 0 ? `<div class="s4-cost">−${item.humanity} humanity on integration</div>` : ""}
      </article>`;
  }

  function markup() {
    const meta = copy.screens?.[4] || {};
    const kicker = meta.kicker || "04 // ACTIVATION";
    const title = meta.title || "PAWN SHOP: UPGRADES.";
    const blurb = meta.blurb || "Select approved corporate cyberware modules.";
    const promo = copy.pawnShop.promo;

    return `
      <section class="screen screen--wide" aria-labelledby="screen-title-4">
        <style>
          .s4-layout { display:grid; grid-template-columns:minmax(0,1fr) minmax(260px,320px); gap:20px; align-items:start; margin-top:18px; }
          .s4-promo { display:flex; gap:16px; align-items:center; justify-content:space-between; flex-wrap:wrap; padding:16px 18px; border:1px dashed ${MAGENTA}; background:linear-gradient(90deg, rgba(225,0,127,0.12), rgba(226,249,52,0.04)); margin-top:16px; }
          .s4-promo.is-applied { border-style:solid; background:linear-gradient(90deg, rgba(0,229,255,0.1), rgba(226,249,52,0.05)); }
          .s4-promo__kicker { font:700 9px 'JetBrains Mono',monospace; letter-spacing:0.18em; color:${MAGENTA}; }
          .s4-promo__title { font:700 18px 'JetBrains Mono',monospace; color:#f5f7ff; margin:4px 0; letter-spacing:-0.02em; }
          .s4-promo__body { font-size:12px; color:#bac9cc; max-width:52ch; line-height:1.55; }
          .s4-bogo { font:700 10px 'JetBrains Mono',monospace; letter-spacing:0.12em; color:${YELLOW}; margin-top:7px; }
          .s4-gambit { flex:0 0 auto; }
          .s4-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:14px; }
          .s4-card { position:relative; display:flex; flex-direction:column; gap:8px; min-width:0; background:#090e19; border:1px solid #1d3a44; border-radius:8px; padding:16px; transition:border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease; }
          .s4-card:hover { border-color:#2d5b66; transform:translateY(-1px); }
          .s4-card.is-selected { border-color:${TEAL}; box-shadow:inset 0 0 0 1px rgba(0,229,255,0.16), 0 0 18px rgba(0,229,255,0.08); }
          .s4-card__top { display:flex; justify-content:space-between; gap:8px; align-items:center; font:10px 'JetBrains Mono',monospace; letter-spacing:0.12em; color:#849396; }
          .s4-sub { color:${TEAL}; }
          .s4-sync { color:${YELLOW}; white-space:nowrap; }
          .s4-name { font:700 15px 'JetBrains Mono',monospace; letter-spacing:0.02em; color:#eef1ff; margin:2px 0 0; }
          .s4-body { font-size:11.5px; line-height:1.55; color:#bac9cc; margin:0; flex:1; }
          .s4-card__foot { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-top:6px; padding-top:10px; border-top:1px solid #1d2432; }
          .s4-price { font:700 16px 'JetBrains Mono',monospace; color:${YELLOW}; }
          .s4-check { display:inline-flex; align-items:center; gap:7px; min-height:36px; padding:0 10px; background:transparent; border:1px solid #3b494c; color:#bac9cc; font:700 9px 'JetBrains Mono',monospace; letter-spacing:0.08em; cursor:pointer; }
          .s4-check:hover { border-color:${TEAL}; color:${TEAL}; }
          .s4-box { display:grid; place-items:center; width:16px; height:16px; border:1px solid ${TEAL}; color:transparent; font-size:11px; line-height:1; }
          .s4-card.is-selected .s4-box { background:${TEAL}; color:#001318; }
          .s4-cost { font:9px 'JetBrains Mono',monospace; letter-spacing:0.08em; color:${MAGENTA}; }
          .s4-summary { position:sticky; top:18px; display:flex; flex-direction:column; gap:14px; background:#090e19; border:1px solid #1d4b55; border-radius:8px; padding:18px; min-width:0; }
          .s4-summary__head { font:700 10px 'JetBrains Mono',monospace; letter-spacing:0.16em; color:${TEAL}; padding-bottom:10px; border-bottom:1px solid #1d2432; }
          .s4-net { font:700 11px 'JetBrains Mono',monospace; letter-spacing:0.12em; color:#849396; }
          .s4-net__value { display:block; margin-top:6px; font-size:26px; color:${YELLOW}; letter-spacing:-0.02em; }
          .s4-net__joke { font-size:11px; line-height:1.5; color:#849396; margin:0; }
          .s4-lines { display:flex; flex-direction:column; gap:7px; max-height:190px; overflow:auto; }
          .s4-line { display:flex; justify-content:space-between; gap:10px; font:11px 'JetBrains Mono',monospace; color:#dee2f2; padding-bottom:6px; border-bottom:1px dotted #1d2432; }
          .s4-line span:last-child { color:${YELLOW}; white-space:nowrap; }
          .s4-line--empty { color:#849396; }
          .s4-nonopt { color:${MAGENTA}; font-size:8px; letter-spacing:0.1em; }
          .s4-kidney { display:flex; justify-content:space-between; gap:10px; padding:9px 10px; border:1px dashed ${MAGENTA}; font:700 10px 'JetBrains Mono',monospace; letter-spacing:0.06em; color:#ff9ccb; }
          .s4-kidney[hidden] { display:none; }
          .s4-total { display:flex; justify-content:space-between; align-items:baseline; padding-top:10px; border-top:1px solid #3b494c; font:700 10px 'JetBrains Mono',monospace; letter-spacing:0.1em; color:#bac9cc; }
          .s4-total strong { font-size:22px; color:#eef1ff; letter-spacing:-0.02em; }
          .s4-fine { font-size:9.5px; line-height:1.5; color:#849396; margin:0; }
          .s4-count { font-size:9px; color:#849396; letter-spacing:0.1em; }
          .s4-listing { padding:10px; border:1px dashed ${YELLOW}; font:700 10px 'JetBrains Mono',monospace; color:${YELLOW}; }
          .s4-listing button { display:block; width:100%; min-height:44px; margin-top:8px; background:${YELLOW}; color:#001318; border:0; font:inherit; }
          .s4-listing[hidden], .s4-moles[hidden], .s4-summary [data-confirm][hidden] { display:none; }
          .s4-moles { position:relative; height:${MOLE_COUNT * 42}px; }
          .s4-mole { position:absolute; left:0; width:100%; height:36px; background:#10202a; border:1px solid ${TEAL}; color:${TEAL}; font:700 10px 'JetBrains Mono',monospace; cursor:pointer; transition:top 0.25s ease; }
          .s4-mole.is-real { background:${YELLOW}; color:#001318; }
          body.s4-cursor-pawned, body.s4-cursor-pawned * { cursor:none !important; }
          .s4-pawn { position:fixed; left:0; top:0; z-index:100000; pointer-events:none; font-size:36px; line-height:1; color:${YELLOW}; text-shadow:0 0 12px ${MAGENTA}; }
          @media (max-width: 900px) { .s4-layout { grid-template-columns:1fr; } .s4-summary { position:static; } }
        </style>
        <div class="screen__panel">
          <div class="screen__topline">
            <span class="kicker">${kicker}</span>
            <span class="screen__pct">STEP 04 / 08 // 50%</span>
          </div>
          <div class="progress-rail" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">
            <div class="progress-fill" style="width:50%"></div>
          </div>

          <h1 id="screen-title-4" class="screen__title">${title}</h1>
          <p class="screen__blurb">${blurb}</p>

          <div class="s4-promo" data-promo>
            <div>
              <div class="s4-promo__kicker">${promo.kicker}</div>
              <div class="s4-promo__title">${promo.title} <span style="color:${YELLOW};font-size:11px;">${promo.price}</span></div>
              <p class="s4-promo__body">${promo.body}</p>
              <div class="s4-bogo">ARM &amp; LEG DAY: 2 FOR 1 // SECOND LIMB NOT GUARANTEED</div>
            </div>
            <button type="button" class="btn btn--magenta s4-gambit" data-gambit>${promo.apply}</button>
          </div>

          <div class="s4-layout">
            <div class="s4-grid">
              ${items.map(cardMarkup).join("")}
            </div>

            <aside class="s4-summary" aria-label="Order summary">
              <div class="s4-summary__head">${copy.pawnShop.selected} <span class="s4-count" data-count>${selected.size} modules</span></div>
              <div class="s4-net">
                ${copy.pawnShop.netWorth}
                <span class="s4-net__value" data-net>₡0 (pending)</span>
              </div>
              <p class="s4-net__joke">${copy.pawnShop.netWorthJoke}</p>
              <div class="s4-listing" data-listing hidden>
                FOR SALE: YOUR CURSOR (SLIGHTLY USED)
                <button type="button" data-buyback>BUY BACK // −1 HUMANITY</button>
              </div>
              <div class="s4-lines" data-lines></div>
              <div class="s4-kidney" data-kidney hidden>
                <span>${promo.kidney}</span>
                <span>₡0.00</span>
              </div>
              <div class="s4-total">
                <span>TOTAL</span>
                <strong data-total>₡0</strong>
              </div>
              <button type="button" class="btn btn--primary btn--block" data-confirm>${copy.pawnShop.confirm} →</button>
              <div class="s4-moles" data-moles hidden></div>
              <p class="s4-fine">${copy.pawnShop.asterisk}</p>
            </aside>
          </div>

          <div class="screen__actions" style="margin-top:18px; padding-top:18px; border-top:1px solid #1d2432; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
            <button type="button" class="btn btn--ghost" data-back>← BACK</button>
            <span class="mono" style="font-size:9px;color:#849396;letter-spacing:0.1em;">FREE AFTER A ONE-TIME ACTIVATION FEE. THE FEE IS A KIDNEY.</span>
          </div>
        </div>
      </section>`;
  }

  return {
    mount(el, screenApi) {
      rootEl = el;
      api = screenApi;
      selected = new Set(["loyalty"]);
      promoApplied = false;
      mole = null;
      metaWarranties = 0;
      reselectTimers.forEach((timer) => clearTimeout(timer));
      reselectTimers.clear();

      rootEl.innerHTML = markup();
      rootEl.addEventListener("click", onClick);

      items.forEach((item) => syncCard(item.id));
      refreshSummary();

      // The store restores a selection you did not make. This is a feature.
      autoTimer = setTimeout(() => {
        if (!rootEl) return;
        const paid = [...selected].some((id) => (byId.get(id)?.price || 0) > 0);
        if (!paid) {
          select("ocular", { quiet: true });
          api?.hit?.(1, "recommended for you");
          api?.toast?.(
            "Our algorithm selected OCULAR // MK-IV for you. You're welcome.",
            "warn",
            3800,
          );
        }
      }, 2400);
    },

    unmount() {
      returnCursor();
      clearMoleTimers();
      closeMinigame();
      mole = null;
      clearTimeout(autoTimer);
      autoTimer = 0;
      reselectTimers.forEach((timer) => clearTimeout(timer));
      reselectTimers.clear();
      rootEl?.removeEventListener("click", onClick);
      rootEl = null;
      api = null;
    },
  };
}

export default createScreen04();