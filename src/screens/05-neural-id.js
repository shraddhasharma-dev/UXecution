import { copy } from "../copy.js";
import { state } from "../state.js";

const TEAL = "#00e5ff";
const MAGENTA = "#e1007f";
const YELLOW = "#e2f934";

const HOLD_MS = 1500;       // a pair must be held steady this long to lock
const CURVE = 1.9;          // >1 = slow in the middle, jumpy at the ends (values get skipped)
const PHONE_LEN = 10;       // 5 pairs
const AGE_START = 128;
const AGE_OK_MAX = 120;     // verify rejects anything above this
const COL_H = 190;          // dial column height (px)
const THUMB_H = 30;
const TRAVEL = COL_H - 2 - THUMB_H; // thumb travel inside the 1px-bordered track
const REVEAL_PX = 40;       // extend the column by this much to expose the hidden input
const KEY_TOAST_GAP = 2500;

const pad2 = (n) => String(n).padStart(2, "0");

// Jumbled non-sequential dial values: ~32 numbers (00-99) are omitted completely
// so they can never be reached by dragging the slider.
const DIAL_VALUES = (() => {
  const pool = [];
  for (let i = 0; i < 100; i++) {
    // Deterministically drop ~32% of numbers
    if ((i * 7 + 3) % 10 < 3) continue;
    pool.push(i);
  }
  // Deterministic Fisher-Yates shuffle
  let seed = 1337;
  for (let i = pool.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
})();

function createScreen05() {
  let rootEl = null;
  let api = null;
  let trackEl = null;
  let thumbEl = null;
  let colEl = null;
  let ro = null;
  let holdTimer = 0;

  let phone = "";
  let age = AGE_START;
  let dragging = false;
  let pointerId = null;
  let thumbY = TRAVEL / 2;
  let curValue = DIAL_VALUES[Math.floor(DIAL_VALUES.length / 2)];
  let lastChange = 0;
  let revealed = false;
  let ageRevealed = false;
  let lastKeyToast = 0;

  // ---------- dial maths ----------
  // Jumbled & incomplete: values are shuffled and ~30% of 00-99 are missing entirely.
  function valueFromY(y) {
    const t = Math.max(0, Math.min(1, y / TRAVEL));
    const idx = Math.min(DIAL_VALUES.length - 1, Math.floor(t * DIAL_VALUES.length));
    return DIAL_VALUES[idx];
  }

  function setThumb(y) {
    thumbY = Math.max(0, Math.min(TRAVEL, y));
    if (thumbEl) thumbEl.style.top = `${thumbY}px`;
    const v = valueFromY(thumbY);
    if (v !== curValue) {
      curValue = v;
      lastChange = performance.now(); // any change restarts the hold
    }
  }

  function yFromEvent(e) {
    const r = trackEl.getBoundingClientRect();
    return Math.round(e.clientY - r.top - 1 - THUMB_H / 2);
  }

  function holdPct() {
    return Math.min(100, Math.floor(((performance.now() - lastChange) / HOLD_MS) * 100));
  }

  // ---------- rendering ----------
  function renderPhone() {
    const el = rootEl?.querySelector("[data-phone]");
    if (!el) return;
    const pending = dragging && phone.length < PHONE_LEN ? pad2(curValue) : "";
    let k = 0;
    let out = "";
    for (const ch of "+1 (###) ###-####") {
      if (ch !== "#") {
        out += ch;
        continue;
      }
      if (k < phone.length) out += phone[k];
      else if (pending && k - phone.length < 2) out += `<span class="s5-pend">${pending[k - phone.length]}</span>`;
      else out += `<span class="s5-blank">_</span>`;
      k++;
    }
    el.innerHTML = out;
  }

  function renderHint(pct) {
    const hint = rootEl?.querySelector("[data-hint]");
    const sync = rootEl?.querySelector("[data-sync]");
    if (!hint || !sync) return;
    const full = phone.length >= PHONE_LEN;

    if (dragging && !full) {
      hint.textContent = `HOLD STEADY ${pct}%`;
      sync.textContent = "SYNC: SEEKING";
      sync.style.color = YELLOW;
    } else {
      hint.textContent = full ? "UPLINK FULL // CLEAR TO RETUNE" : "DRAG DIAL TO TUNE";
      sync.textContent = "SYNC: LOCKED"; // a lie until a pair is actually stored
      sync.style.color = TEAL;
    }
  }

  function refresh() {
    renderPhone();
    renderHint(holdPct());
  }

  function renderAge() {
    const el = rootEl?.querySelector("[data-age]");
    if (el) el.textContent = String(age);
  }

  // ---------- pair locking ----------
  function endDrag() {
    if (!dragging) return;
    dragging = false;
    try {
      trackEl.releasePointerCapture(pointerId);
    } catch (_) {}
    pointerId = null;
  }

  function lockPair() {
    const pair = pad2(curValue);
    phone = (phone + pair).slice(0, PHONE_LEN);
    endDrag();
    setThumb(TRAVEL / 2); // dial snaps back to centre for the next pair
    refresh();
    api?.toast?.(`Pair ${Math.min(5, Math.ceil(phone.length / 2))}/5 stored: ${pair}`, "ok");
  }

  function tickHold() {
    if (!rootEl || !dragging) return;
    if (phone.length >= PHONE_LEN) {
      refresh();
      return;
    }
    if (holdPct() >= 100) lockPair();
    else refresh();
  }

  // ---------- pointer handlers (dial) ----------
  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    dragging = true;
    pointerId = e.pointerId;
    try {
      trackEl.setPointerCapture(e.pointerId);
    } catch (_) {}
    setThumb(yFromEvent(e));
    lastChange = performance.now();
    refresh();
  }

  function onPointerMove(e) {
    if (!dragging) return;
    setThumb(yFromEvent(e));
    refresh();
  }

  function onPointerUp() {
    endDrag();
    refresh();
  }

  // ---------- keyboard: deliberately useless ----------
  function onKeyDown(e) {
    if (e.target?.matches?.("[data-manual], [data-age-manual]")) return; // the hidden inputs are allowed to work
    if (e.repeat && e.target?.closest?.("button")) {
      e.preventDefault(); // no hold-to-repeat on the cycle buttons
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[0-9]$/.test(e.key) || e.key.startsWith("Arrow")) {
      const now = performance.now();
      if (now - lastKeyToast < KEY_TOAST_GAP) return;
      lastKeyToast = now;
      api?.hit?.(1, "manual entry attempt");
      api?.failClick?.();
      api?.toast?.("Manual entry deprecated for neural security. Use the dial.", "danger");
    }
  }

  // ---------- clicks ----------
  function onClick(e) {
    const btn = e.target.closest("button");
    if (!btn) return;

    if (btn.matches("[data-clear]")) {
      phone = "";
      const manual = rootEl.querySelector("[data-manual]");
      if (manual) manual.value = "";
      refresh();
      api?.toast?.("Uplink cleared. Retune from pair 1.", "info");
      return;
    }

    if (btn.matches("[data-minus]")) {
      age = Math.max(0, age - 1);
      renderAge();
      return;
    }

    if (btn.matches("[data-plus]")) {
      age = Math.min(999, age + 1);
      renderAge();
      return;
    }

    if (btn.matches("[data-verify]")) {
      if (phone.length < PHONE_LEN) {
        api?.hit?.(2, "premature uplink verify");
        api?.failClick?.();
        api?.toast?.(`Uplink incomplete: ${Math.floor(phone.length / 2)}/5 pairs stored. -2 HUMANITY.`, "danger");
        return;
      }
      if (age > AGE_OK_MAX) {
        api?.hit?.(1, "cycle count out of range");
        api?.failClick?.();
        api?.toast?.(`${age} cycles exceeds the supported biological range. Please reduce. -1 HUMANITY.`, "warn");
        return;
      }
      state.neuralId = phone;
      state.cycles = age;
      if (api?.catapult?.open) {
        api?.toast?.("Neural link verified. Consent catapult armed.", "ok");
        api.catapult.open({
          screen: 5,
          small: true,
          targetLabel: copy.catapult.target5,
          clauses: 1,
          onHit: () => api?.next?.(),
          onSkip: () => {
            api?.toast?.(copy.catapult.skipNote, "warn");
            api?.next?.();
          },
        });
      } else {
        api?.toast?.("Neural link verified. Please hold.", "ok");
        api?.next?.();
      }
    }
  }

  // Easter egg: typing into the hidden inputs overrides the dial or cycle counter
  function onInput(e) {
    const manualInput = e.target.closest("[data-manual]");
    if (manualInput) {
      phone = manualInput.value.replace(/\D/g, "").slice(0, PHONE_LEN);
      manualInput.value = phone;
      refresh();
      return;
    }

    const ageInput = e.target.closest("[data-age-manual]");
    if (ageInput) {
      const digits = ageInput.value.replace(/\D/g, "").slice(0, 3);
      ageInput.value = digits;
      age = digits ? Math.min(999, Number(digits)) : 0;
      renderAge();
    }
  }

  // ---------- markup ----------
  function markup() {
    const meta = copy.screens?.[5] || {};
    const kicker = meta.kicker || "05 // NEURAL LINK ID";
    const title = meta.title || "NEURAL LINK ID.";
    const blurb = meta.blurb || "Synchronize your cortical comms frequency and system uptime.";

    return `
      <section class="screen" aria-labelledby="screen-title-5">
        <style>
          .s5-wrap { max-width:760px; margin:0 auto; }
          .s5-label { font:12px 'JetBrains Mono',monospace; letter-spacing:0.12em; color:#bac9cc; }
          .s5-row { display:flex; justify-content:space-between; align-items:center; margin:22px 0 10px; }
          .s5-freq { display:flex; align-items:center; gap:28px; padding:26px 28px; background:#090e19; border:1px solid #1d3a44; }
          .s5-col { position:relative; flex:0 0 116px; width:116px; height:${COL_H}px; min-height:${COL_H}px; max-height:330px; overflow:hidden; resize:vertical; }
          .s5-dialrow { display:flex; gap:12px; height:${COL_H}px; }
          .s5-scale { display:flex; flex-direction:column; justify-content:space-between; padding:6px 0; font:11px 'JetBrains Mono',monospace; color:#849396; text-align:right; width:28px; }
          .s5-scale .hi { color:${TEAL}; }
          .s5-track { position:relative; box-sizing:border-box; width:44px; height:${COL_H}px; background:#0e131e; border:1px solid #3b494c; border-radius:6px; touch-action:none; user-select:none; cursor:grab;
            background-image:repeating-linear-gradient(#0e131e 0 36px, #1d2432 36px 37px); }
          .s5-track::before { content:""; position:absolute; left:50%; top:6px; bottom:6px; width:1px; background:#3b494c; }
          .s5-thumb { position:absolute; left:3px; right:3px; height:${THUMB_H}px; top:${TRAVEL / 2}px; border:1px solid ${TEAL}; background:rgba(0,229,255,0.15); border-radius:3px; }
          .s5-thumb::after { content:""; position:absolute; left:30%; right:30%; top:50%; height:2px; background:${TEAL}; }
          .s5-manual { margin-top:14px; width:116px; }
          .s5-manual-label { font:9px 'JetBrains Mono',monospace; letter-spacing:0.1em; color:#849396; margin-bottom:4px; }
          .s5-manual input { width:100%; box-sizing:border-box; padding:6px; background:#171b27; border:1px dashed #1d4b55; color:${TEAL}; font:12px 'JetBrains Mono',monospace; }
          .s5-uplink { flex:1; min-width:0; }
          .s5-uplink-head { display:flex; justify-content:space-between; align-items:center; }
          .s5-uplink-head .s5-label { font-size:11px; }
          .s5-clear { background:none; border:0; padding:0; cursor:pointer; font:10px 'JetBrains Mono',monospace; letter-spacing:0.1em; color:#849396; text-decoration:underline; }
          .s5-clear:hover { color:#dee2f2; }
          .s5-phone { white-space:pre; font:700 28px 'JetBrains Mono',monospace; letter-spacing:0.04em; color:${TEAL}; margin:8px 0 14px; overflow:hidden; }
          .s5-blank { color:#1d4b55; }
          .s5-pend { color:${YELLOW}; }
          .s5-band { display:flex; justify-content:space-between; gap:12px; padding-top:12px; border-top:1px solid #1d2432; font:12px 'JetBrains Mono',monospace; color:#bac9cc; }
          .s5-hint { color:${YELLOW}; letter-spacing:0.08em; font-size:11px; text-align:right; }
          .s5-age-wrap { position:relative; height:82px; min-height:82px; max-height:170px; overflow:hidden; resize:vertical; }
          .s5-age-card { display:flex; align-items:center; justify-content:space-between; padding:18px 20px; background:#090e19; border:1px solid #1d3a44; }
          .s5-age-manual { margin-top:12px; }
          .s5-age-manual input { width:100%; box-sizing:border-box; padding:6px; background:#171b27; border:1px dashed #1d4b55; color:${TEAL}; font:12px 'JetBrains Mono',monospace; }
          .s5-step { width:44px; height:44px; background:#252a36; border:1px solid #3b494c; color:#dee2f2; font:400 24px 'JetBrains Mono',monospace; cursor:pointer; user-select:none; }
          .s5-step:hover { border-color:${TEAL}; }
          .s5-age { font:700 32px 'JetBrains Mono',monospace; color:#dee2f2; }
          .s5-unit { font:700 11px 'JetBrains Mono',monospace; letter-spacing:0.1em; color:${TEAL}; margin-left:8px; }
        </style>
        <div class="screen__panel s5-wrap">
          <div class="screen__topline">
            <span class="kicker">${kicker}</span>
            <span class="screen__pct">STEP 05 / 08 // 63%</span>
          </div>
          <div class="progress-rail" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="63">
            <div class="progress-fill" style="width:63%"></div>
          </div>

          <h1 id="screen-title-5" class="screen__title">${title}</h1>
          <p class="screen__blurb">${blurb}</p>

          <div class="s5-row">
            <span class="s5-label">CORTICAL COMMS FREQUENCY</span>
            <span data-sync style="font:11px 'JetBrains Mono',monospace; letter-spacing:0.1em; color:${TEAL};">SYNC: LOCKED</span>
          </div>

          <div class="s5-freq">
            <div class="s5-col" data-col>
              <div class="s5-dialrow">
                <div class="s5-scale"><span class="hi">99</span><span>75</span><span class="hi">50</span><span>25</span><span>00</span></div>
                <div class="s5-track" data-track><div class="s5-thumb" data-thumb></div></div>
              </div>
              <div class="s5-manual">
                <div class="s5-manual-label">MANUAL OVERRIDE</div>
                <input type="text" data-manual inputmode="numeric" maxlength="10" tabindex="-1" placeholder="##########" autocomplete="off" aria-label="Manual uplink override" />
              </div>
            </div>

            <div class="s5-uplink">
              <div class="s5-uplink-head">
                <span class="s5-label">ASSIGNED NEURAL UPLINK</span>
                <button type="button" class="s5-clear" data-clear>CLEAR</button>
              </div>
              <div class="s5-phone" data-phone></div>
              <div class="s5-band">
                <span>BAND: 2.4 GHz SUB-CORTICAL</span>
                <span class="s5-hint" data-hint>DRAG DIAL TO TUNE</span>
              </div>
            </div>
          </div>

          <div class="s5-row" style="margin-top:26px;">
            <span class="s5-label">CYCLES SINCE LAST REBOOT</span>
          </div>
          <div class="s5-age-wrap" data-age-wrap>
            <div class="s5-age-card">
              <button type="button" class="s5-step" data-minus aria-label="Decrease cycles">−</button>
              <div><span class="s5-age" data-age>${AGE_START}</span><span class="s5-unit">CYCLES</span></div>
              <button type="button" class="s5-step" data-plus aria-label="Increase cycles">+</button>
            </div>
            <div class="s5-age-manual">
              <div class="s5-manual-label">CYCLE OVERRIDE</div>
              <input type="text" data-age-manual inputmode="numeric" maxlength="3" tabindex="-1" placeholder="###" autocomplete="off" aria-label="Manual cycle override" />
            </div>
          </div>

          <div class="screen__actions" style="margin-top:26px;">
            <button type="button" class="btn btn--primary" data-verify style="width:100%;">VERIFY ✓</button>
          </div>
        </div>
      </section>
    `;
  }

  return {
    mount(el, screenApi) {
      rootEl = el;
      api = screenApi;
      phone = "";
      age = AGE_START;
      dragging = false;
      pointerId = null;
      curValue = null;
      revealed = false;
      ageRevealed = false;
      lastKeyToast = 0;

      rootEl.innerHTML = markup();
      trackEl = rootEl.querySelector("[data-track]");
      thumbEl = rootEl.querySelector("[data-thumb]");
      colEl = rootEl.querySelector("[data-col]");
      const ageWrapEl = rootEl.querySelector("[data-age-wrap]");

      setThumb(TRAVEL / 2);
      refresh();
      renderAge();

      trackEl.addEventListener("pointerdown", onPointerDown);
      trackEl.addEventListener("pointermove", onPointerMove);
      trackEl.addEventListener("pointerup", onPointerUp);
      trackEl.addEventListener("pointercancel", onPointerUp);
      rootEl.addEventListener("click", onClick);
      rootEl.addEventListener("input", onInput);
      window.addEventListener("keydown", onKeyDown);

      holdTimer = setInterval(tickHold, 50);

      // Easter egg: dragging the column's or cycle card's resize grip downward exposes the hidden input
      if (typeof ResizeObserver !== "undefined") {
        ro = new ResizeObserver(() => {
          if (!revealed && colEl && colEl.clientHeight > COL_H + REVEAL_PX) {
            revealed = true;
            api?.toast?.("Maintenance bay exposed. Manual override unlocked.", "info");
          }
          if (!ageRevealed && ageWrapEl && ageWrapEl.clientHeight > 82 + REVEAL_PX) {
            ageRevealed = true;
            api?.toast?.("Cycle bay exposed. Manual cycle override unlocked.", "info");
          }
        });
        ro.observe(colEl);
        if (ageWrapEl) ro.observe(ageWrapEl);
      }
    },

    unmount() {
      clearInterval(holdTimer);
      ro?.disconnect();
      ro = null;
      trackEl?.removeEventListener("pointerdown", onPointerDown);
      trackEl?.removeEventListener("pointermove", onPointerMove);
      trackEl?.removeEventListener("pointerup", onPointerUp);
      trackEl?.removeEventListener("pointercancel", onPointerUp);
      rootEl?.removeEventListener("click", onClick);
      rootEl?.removeEventListener("input", onInput);
      window.removeEventListener("keydown", onKeyDown);
      rootEl = null;
      api = null;
      trackEl = null;
      thumbEl = null;
      colEl = null;
    },
  };
}

export default createScreen05();