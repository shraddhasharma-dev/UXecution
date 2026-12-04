import { copy, pick } from "../copy.js";
import { failClick, logMove, on, state } from "../state.js";
import { hit, toast } from "../hud.js";
import { glitchPulse } from "../fx/text.js";

const STITCH_REF = {
  1: "01-name",
  2: "02-human",
  3: "03-consent",
  4: "04-pawn-shop",
  5: "05-neural-id",
  6: "06-checkout",
  7: "07-exit",
  8: "08-ending",
};

const pad = (n) => String(n).padStart(2, "0");

/**
 * Setup-only placeholder.
 *
 * Every real screen will replace this module with the actual interaction
 * described in /stitch/DESIGN.md. The placeholder keeps the shell navigable
 * end-to-end and exposes diagnostics for state, HUD, mascot and corruption.
 */
export function createPlaceholder(screen) {
  const meta = copy.screens[screen];
  const stitchRef = STITCH_REF[screen];
  let rootEl = null;
  let api = null;
  let unsubs = [];
  let shame = pick(copy.narrator.shame);

  function markup() {
    const pct = Math.round((screen / 8) * 100);
    return `
    <section class="screen screen--wide" aria-labelledby="screen-title-${screen}">
      <div class="screen__panel">
        <div class="screen__topline">
          <span class="kicker">${meta.kicker}</span>
          <span class="screen__pct">STEP ${pad(screen)} / 08 // ${pct}%</span>
        </div>
        <div class="progress-rail" role="progressbar" aria-valuemin="0" aria-valuemax="100"
          aria-valuenow="${pct}" aria-label="Onboarding progress">
          <div class="progress-fill" style="width:${pct}%"></div>
        </div>

        <div class="placeholder">
          <div class="placeholder__main">
            <div class="placeholder__num" aria-hidden="true">${pad(screen)}</div>
            <span class="placeholder__status">
              <span class="dot dot--yellow" aria-hidden="true"></span>
              MODULE PENDING // SCAFFOLD ONLY
            </span>
            <h1 class="screen-title" id="screen-title-${screen}">${meta.title}</h1>
            <p class="screen-sub">${meta.blurb}</p>
            <div class="placeholder__note">${meta.note}</div>

            <div class="screen__actions screen__actions--split">
              <button class="btn btn--ghost" type="button" data-back ${screen === 1 ? "disabled" : ""}>
                ← ${meta.back}
              </button>
              <div class="screen__actions-group">
                <button class="btn btn--magenta" type="button" data-diag>${meta.debugLabel}</button>
                <button class="btn btn--primary" type="button" data-next>${meta.next} →</button>
              </div>
            </div>
          </div>

          <aside class="placeholder__aside" aria-label="Setup diagnostics">
            <div class="diag">
              <div class="diag__title">SYSTEM DIAGNOSTIC</div>
              <p class="diag__text">
                Setup build. The real screen lands next. Use these controls to verify the
                humanity meter, notation log, mascot and corruption states.
              </p>
              <div class="diag__row">
                <button class="btn btn--sm btn--ghost" type="button" data-drain>−8 humanity</button>
                <button class="btn btn--sm btn--ghost" type="button" data-fail>fail a click</button>
              </div>
            </div>

            <div class="panel panel--tight">
              <div class="panel__head">
                <span class="panel__title">LIVE STATE</span>
                <span class="panel__meta">IN MEMORY</span>
              </div>
              <div class="kv"><span class="kv__k">HUMANITY</span><span class="kv__v kv__v--cyan" data-kv-humanity>100%</span></div>
              <div class="kv"><span class="kv__k">CLICK FAILS</span><span class="kv__v" data-kv-fails>0</span></div>
              <div class="kv"><span class="kv__k">MOVES</span><span class="kv__v" data-kv-moves>00 / 19</span></div>
              <div class="kv"><span class="kv__k">SCREEN</span><span class="kv__v kv__v--yellow" data-kv-screen>${pad(screen)} / 08</span></div>
            </div>

            <div class="panel panel--tight panel--magenta">
              <div class="panel__head">
                <span class="panel__title">SHAME STAT</span>
                <span class="panel__meta">UNVERIFIED</span>
              </div>
              <p class="diag__text" data-shame>${shame}</p>
            </div>

            <div class="panel panel--tight">
              <div class="panel__head">
                <span class="panel__title">DESIGN REFERENCE</span>
                <span class="panel__meta">IN REPO</span>
              </div>
              <p class="diag__text">
                Raw Stitch export: <span class="mono cyan">stitch/screens/${stitchRef}.html</span>.
                Full context in <span class="mono cyan">stitch/DESIGN.md</span>.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </section>`;
  }

  function setText(selector, text) {
    const el = rootEl?.querySelector(selector);
    if (el) el.textContent = text;
  }

  function sync() {
    if (!rootEl) return;
    setText("[data-kv-humanity]", `${Math.round(state.humanity)}%`);
    setText("[data-kv-fails]", String(state.clickFails));
    setText("[data-kv-moves]", `${pad(state.moveLog.length)} / 19`);
    setText("[data-kv-screen]", `${pad(screen)} / 08`);
  }

  function drain() {
    hit(8, meta.debugLabel);
    const script = copy.moveScript[state.moveLog.length];
    if (script) logMove(script.notation, script.label);
    failClick(meta.debugLabel);
    toast(
      script ? `MOVE LOGGED // ${script.notation}` : "MOVE LOG FULL // The board is out of moves.",
      "magenta",
      3200,
    );

    shame = pick(copy.narrator.shame);
    setText("[data-shame]", shame);
    glitchPulse(rootEl?.querySelector(".screen-title"), { distance: 3 });
    sync();
  }

  function failOnce() {
    const count = failClick(meta.debugLabel);
    toast(`Failed click registered. Total: ${count}.`, "red", 3200);
    sync();
  }

  function onClick(event) {
    const button = event.target.closest("button");
    if (!button || !rootEl?.contains(button)) return;

    if (button.matches("[data-next]")) {
      api?.next?.();
      return;
    }
    if (button.matches("[data-back]")) {
      api?.back?.();
      return;
    }
    if (button.matches("[data-diag]")) {
      drain();
      return;
    }
    if (button.matches("[data-drain]")) {
      hit(8, "manual drain");
      sync();
      return;
    }
    if (button.matches("[data-fail]")) {
      failOnce();
    }
  }

  return {
    mount(el, screenApi) {
      rootEl = el;
      api = screenApi;
      shame = pick(copy.narrator.shame);
      rootEl.innerHTML = markup();
      rootEl.addEventListener("click", onClick);
      unsubs = [
        on("humanity", sync),
        on("fail", sync),
        on("move", sync),
        on("reset", sync),
      ];
      sync();
    },

    unmount() {
      rootEl?.removeEventListener("click", onClick);
      unsubs.forEach((unsubscribe) => unsubscribe());
      unsubs = [];
      rootEl = null;
      api = null;
    },
  };
}
