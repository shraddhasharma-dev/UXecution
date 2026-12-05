import { gsap } from "gsap";
import { copy } from "../copy.js";
import { seePopup } from "../state.js";
import { bodyFromElement, fall } from "../fx/physics.js";
import { prefersReducedMotion } from "../fx/text.js";

const TEAL = "#00e5ff";
const MAGENTA = "#e1007f";
const YELLOW = "#e2f934";

const MAX_STACK = 6;

function createScreen07() {
  let rootEl = null;
  let api = null;
  let popupIndex = 0;
  let castled = false;
  let closeDodged = false;
  let logoutUnlocked = false;
  let dropped = 0;
  let moves = 0;
  let cookieTimer = 0;
  const clones = new Set();

  const popups = copy.zugzwang.popups;

  function unlockLogout() {
    if (logoutUnlocked || !rootEl) return;
    logoutUnlocked = true;

    const logout = rootEl.querySelector("[data-logout]");
    if (logout) logout.hidden = false;

    const stage = rootEl.querySelector("[data-stage]");
    stage?.classList.add("is-unlocked");

    api?.logMove?.("½–½", "Threefold repetition");
    api?.toast?.(copy.zugzwang.threefold, "yellow", 7600);

    if (cookieTimer) window.clearTimeout(cookieTimer);
    cookieTimer = window.setTimeout(() => {
      cookieTimer = 0;
      if (!rootEl || !logoutUnlocked) return;
      spawnFallenCard();
      api?.cookie?.show?.(7, {
        onAccept: () => onLogout(),
      });
    }, 900);
  }

  function spawnFallenCard() {
    if (!rootEl || dropped >= MAX_STACK) return;
    const card = rootEl.querySelector("[data-card]");
    if (!card) return;

    const rect = card.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return;

    const clone = card.cloneNode(true);
    clone.removeAttribute("data-card");
    clone.setAttribute("aria-hidden", "true");
    clone.querySelectorAll("button").forEach((button) => {
      button.setAttribute("tabindex", "-1");
      button.setAttribute("aria-hidden", "true");
    });
    clone.classList.add("s7-fallen");
    document.body.appendChild(clone);
    clones.add(clone);

    const body = bodyFromElement(clone, {
      vx: (Math.random() - 0.5) * 3.8,
      vy: -1.2 - Math.random() * 1.8,
      angularVelocity: (Math.random() - 0.5) * 0.22,
      frictionAir: 0.02,
      restitution: 0.2,
      removeOnExit: true,
      zIndex: 1,
      label: "zugzwang-popup",
    });

    if (!body) fall(clone, { remove: true, distance: 460 });
    dropped += 1;

    const count = rootEl.querySelector("[data-count]");
    if (count) count.textContent = `POPUP STACK // ${dropped} BOD${dropped === 1 ? "Y" : "IES"}`;
  }

  function setCardContent(popup) {
    if (!rootEl) return;
    const card = rootEl.querySelector("[data-card]");
    if (!card) return;

    const kicker = card.querySelector("[data-kicker]");
    const title = card.querySelector("[data-title]");
    const body = card.querySelector("[data-body]");
    const note = card.querySelector("[data-note]");
    const seen = card.querySelector("[data-seen]");
    const err = card.querySelector("[data-err]");

    if (kicker) kicker.textContent = popup.kicker;
    if (title) title.textContent = popup.title;
    if (body) body.textContent = popup.body;
    if (note) note.textContent = popup.note;
    if (err) err.textContent = copy.zugzwang.error;

    const count = seePopup(popup.id);
    if (seen) {
      seen.textContent = `REPETITION ${count}/3`;
      seen.style.color = count >= 3 ? YELLOW : "#849396";
    }

    card.dataset.popup = popup.id;
    card.classList.toggle("is-castled", castled);

    if (count >= 3) unlockLogout();
  }

  function jolt() {
    if (!rootEl || prefersReducedMotion()) return;
    const card = rootEl.querySelector("[data-card]");
    if (!card) return;
    gsap.fromTo(
      card,
      { x: 0, y: 0, rotate: 0 },
      {
        x: gsap.utils.random(-5, 5),
        y: gsap.utils.random(-4, 4),
        rotate: gsap.utils.random(-0.5, 0.5),
        duration: 0.07,
        repeat: 2,
        yoyo: true,
        ease: "steps(2)",
        clearProps: "x,y,rotate",
      },
    );
  }

  function showNext() {
    setCardContent(popups[popupIndex % popups.length]);
    popupIndex += 1;
    jolt();
  }

  function castledToast() {
    if (moves !== 1) return;
    api?.toast?.(copy.zugzwang.castleNote, "yellow", 4200);
  }

  function onAction(action) {
    if (!rootEl) return;
    moves += 1;
    castled = !castled;

    const actions = rootEl.querySelector("[data-actions]");
    actions?.classList.toggle("is-castled", castled);

    const label = action === "stay" ? copy.zugzwang.stay : copy.zugzwang.leave;
    api?.hit?.(1, `zugzwang: ${label}`);
    api?.failClick?.();
    spawnFallenCard();
    castledToast();

    api?.toast?.(
      action === "stay"
        ? "Stay logged. The board thanks you for your compliance."
        : "Leave logged. Leaving is a popup. The popup has been logged.",
      action === "leave" ? "magenta" : "warn",
      2600,
    );

    showNext();
  }

  function onClose() {
    if (!rootEl) return;
    const card = rootEl.querySelector("[data-card]");
    if (!card) return;

    if (!closeDodged) {
      closeDodged = true;
      if (!prefersReducedMotion()) {
        card.style.transform = `translate(${gsap.utils.random(-42, 42)}px, ${gsap.utils.random(-18, 18)}px)`;
        setTimeout(() => {
          if (card) card.style.transform = "";
        }, 780);
      }
      api?.toast?.("The close button has castled. The close button is learning.", "yellow", 3000);
      return;
    }

    onAction("stay");
  }

  function onLogout() {
    if (!rootEl || !logoutUnlocked) return;
    api?.logMove?.(copy.moveScript[17].notation, copy.moveScript[17].label);
    api?.logMove?.(copy.moveScript[18].notation, copy.moveScript[18].label);
    api?.toast?.("Real logout accepted. For the first time today.", "ok", 4200);
    api?.next?.();
  }

  function onClick(event) {
    const button = event.target.closest("button");
    if (!button || !rootEl?.contains(button)) return;

    if (button.matches("[data-action='stay']")) {
      onAction("stay");
      return;
    }
    if (button.matches("[data-action='leave']")) {
      onAction("leave");
      return;
    }
    if (button.matches("[data-close]")) {
      onClose();
      return;
    }
    if (button.matches("[data-logout]")) {
      onLogout();
    }
  }

  function markup() {
    const meta = copy.screens?.[7] || {};
    const kicker = meta.kicker || "07 // TERMINATION";
    const title = meta.title || "ZUGZWANG: YOU MUST MOVE.";

    return `
      <section class="screen screen--wide" aria-labelledby="screen-title-7">
        <style>
          .s7-stage { position:relative; overflow:hidden; min-height:430px; margin-top:18px; border:1px solid #1d3a44; border-radius:8px; background:#070b13; display:flex; align-items:center; justify-content:center; padding:28px 18px 58px; }
          .s7-stage::before { content:""; position:absolute; inset:0; background-image:repeating-conic-gradient(#141b27 0% 25%, #0a0f1a 0% 50%); background-size:64px 64px; opacity:0.44; mask-image:radial-gradient(circle at 50% 46%, #000 0, transparent 76%); }
          .s7-stage::after { content:""; position:absolute; inset:0; background:radial-gradient(circle at 50% 50%, transparent 0 34%, rgba(7,11,19,0.82) 82%); pointer-events:none; }
          .s7-card { position:relative; z-index:10; width:min(560px, 100%); max-height:330px; overflow:auto; background:#171b27; border:1px solid ${MAGENTA}; box-shadow:0 30px 80px rgba(0,0,0,0.65), 0 0 0 1px rgba(225,0,127,0.14); padding:0 0 18px; }
          .s7-card__bar { display:flex; justify-content:space-between; align-items:center; gap:10px; padding:10px 14px; background:#0e131e; border-bottom:1px solid #3b494c; font:700 9px 'JetBrains Mono',monospace; letter-spacing:0.1em; }
          .s7-card__bar span:first-child { color:${MAGENTA}; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
          .s7-card__bar span:last-child { color:${YELLOW}; }
          .s7-card h2 { margin:18px 20px 8px; font:700 clamp(18px, 3vw, 26px) 'JetBrains Mono',monospace; letter-spacing:-0.03em; color:#f0f3ff; line-height:1.16; }
          .s7-card p { margin:0 20px; font-size:12.5px; line-height:1.65; color:#bac9cc; }
          .s7-note { margin:14px 20px 0; padding:8px 10px; border:1px dashed #3b494c; font:9px 'JetBrains Mono',monospace; letter-spacing:0.1em; color:#849396; display:flex; justify-content:space-between; gap:10px; }
          .s7-actions { display:flex; gap:10px; margin:16px 20px 0; }
          .s7-actions.is-castled { flex-direction:row-reverse; }
          .s7-actions .btn { flex:1 1 0; }
          .s7-x { position:absolute; top:7px; right:44px; width:26px; height:26px; padding:0; border:1px solid #3b494c; background:#0e131e; color:#bac9cc; font:700 15px/1 'JetBrains Mono',monospace; cursor:pointer; transition:transform 0.15s ease, border-color 0.15s ease; }
          .s7-x:hover { border-color:${MAGENTA}; color:${MAGENTA}; }
          .s7-seen { font:9px 'JetBrains Mono',monospace; letter-spacing:0.08em; color:#849396; }
          .s7-castle { position:absolute; right:20px; bottom:48px; z-index:11; font:9px 'JetBrains Mono',monospace; letter-spacing:0.1em; color:#849396; }
          .s7-count { position:absolute; left:20px; bottom:18px; z-index:11; font:9px 'JetBrains Mono',monospace; letter-spacing:0.1em; color:#849396; }
          .s7-fallen { filter:brightness(0.86); opacity:0.95; }
          .s7-under { display:flex; justify-content:space-between; gap:14px; align-items:center; flex-wrap:wrap; margin-top:16px; }
          .s7-logout { min-height:44px; }
          .s7-logout[hidden] { display:none; }
          .s7-tell { margin:0; font:9px 'JetBrains Mono',monospace; line-height:1.6; letter-spacing:0.05em; color:#849396; max-width:56ch; }
          .s7-tell strong { color:${YELLOW}; }
          .is-unlocked .s7-card { border-color:${YELLOW}; box-shadow:0 0 0 1px rgba(226,249,52,0.22), 0 30px 80px rgba(0,0,0,0.65); }
          @media (max-width: 640px) { .s7-stage { min-height:460px; padding:18px 10px 56px; } .s7-card { max-height:360px; } }
        </style>
        <div class="screen__panel">
          <div class="screen__topline">
            <span class="kicker">${kicker}</span>
            <span class="screen__pct">STEP 07 / 08 // 88%</span>
          </div>
          <div class="progress-rail" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="88">
            <div class="progress-fill" style="width:88%"></div>
          </div>

          <h1 id="screen-title-7" class="screen__title">${title}</h1>
          <p class="screen__blurb">${copy.screens[7].blurb}</p>

          <div class="s7-stage" data-stage>
            <article class="s7-card" data-card aria-live="polite">
              <div class="s7-card__bar">
                <span data-kicker>CHESS_LOCK // ZUGZWANG</span>
                <span data-err>ERR_099</span>
              </div>
              <button type="button" class="s7-x" data-close aria-label="Close popup">×</button>
              <h2 data-title>${copy.zugzwang.title}</h2>
              <p data-body>${copy.zugzwang.body}</p>
              <div class="s7-note">
                <span data-note>ERR_099 // NO LEGAL MOVES</span>
                <span class="s7-seen" data-seen>REPETITION 0/3</span>
              </div>
              <div class="s7-actions" data-actions>
                <button type="button" class="btn btn--magenta" data-action="leave">${copy.zugzwang.leave}</button>
                <button type="button" class="btn btn--ghost" data-action="stay">${copy.zugzwang.stayAgain}</button>
              </div>
            </article>
            <div class="s7-count" data-count>POPUP STACK // 0 BODIES</div>
            <div class="s7-castle">THE BUTTONS CASTLE AFTER EVERY MOVE.</div>
          </div>

          <div class="s7-under">
            <p class="s7-tell">
              <strong>TELL:</strong> threefold repetition — see the same popup three times and a
              real logout appears. The exit is a chess rule, not a button.
            </p>
            <button type="button" class="btn btn--primary s7-logout" data-logout hidden>
              ${copy.zugzwang.logout} →
            </button>
          </div>

          <div class="screen__actions" style="margin-top:16px; padding-top:16px; border-top:1px solid #1d2432;">
            <button type="button" class="btn btn--ghost" data-back disabled title="Back is a capture. You have no captures.">← BACK (ILLEGAL)</button>
            <span class="mono" style="font-size:9px;color:#849396;letter-spacing:0.1em;">NO LEGAL MOVES // THE BOARD IS WAITING</span>
          </div>
        </div>
      </section>`;
  }

  return {
    mount(el, screenApi) {
      rootEl = el;
      api = screenApi;
      popupIndex = 0;
      castled = false;
      closeDodged = false;
      logoutUnlocked = false;
      dropped = 0;
      moves = 0;
      if (cookieTimer) window.clearTimeout(cookieTimer);
      cookieTimer = 0;
      clones.clear();

      rootEl.innerHTML = markup();
      rootEl.addEventListener("click", onClick);

      api?.logMove?.("7... Kh8", "Zugzwang popup");
      showNext();

      const countEl = rootEl.querySelector("[data-count]");
      if (countEl) countEl.textContent = "POPUP STACK // 0 BODIES";
    },

    unmount() {
      if (cookieTimer) window.clearTimeout(cookieTimer);
      cookieTimer = 0;
      clones.forEach((clone) => clone.remove());
      clones.clear();
      rootEl?.removeEventListener("click", onClick);
      rootEl = null;
      api = null;
    },
  };
}

export default createScreen07();
