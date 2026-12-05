import { DeepChrome } from "../mascot.js";

const TEAL = "#00e5ff";
const MAGENTA = "#e1007f";
const YELLOW = "#e2f934";

function createScreen00() {
  let rootEl = null;
  let api = null;

  function markup() {
    return `
      <section class="screen screen--wide" aria-labelledby="screen-title-0">
        <style>
          .s0-lead { max-width:68ch; font-size:13.5px; line-height:1.65; color:#c8d6d9; margin:0 0 18px; }
          .s0-grid { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:16px; margin-top:14px; }
          .s0-card { background:#090e19; border:1px solid #1d3a44; border-radius:8px; padding:18px; display:flex; flex-direction:column; gap:10px; }
          .s0-card--proctor { border-color:rgba(0,229,255,0.35); box-shadow:inset 0 0 24px rgba(0,229,255,0.04); }
          .s0-card--jogendar { border-color:rgba(226,249,52,0.35); box-shadow:inset 0 0 24px rgba(226,249,52,0.04); }
          .s0-card__head { display:flex; justify-content:space-between; align-items:center; gap:8px; padding-bottom:8px; border-bottom:1px solid #1d2432; font:700 10px 'JetBrains Mono',monospace; letter-spacing:0.14em; }
          .s0-card--proctor .s0-card__head { color:${TEAL}; }
          .s0-card--jogendar .s0-card__head { color:${YELLOW}; }
          .s0-card__tag { font-size:9px; color:#849396; letter-spacing:0.1em; }
          .s0-card h2 { margin:0; font:700 18px 'JetBrains Mono',monospace; color:#f0f3ff; letter-spacing:-0.02em; }
          .s0-card p { margin:0; font-size:12px; line-height:1.6; color:#bac9cc; }
          .s0-list { margin:2px 0 0; padding:0 0 0 16px; display:grid; gap:5px; font:11px 'JetBrains Mono',monospace; color:#9fb0b3; line-height:1.5; }
          .s0-list strong { color:#eef1ff; }
          .s0-stages { display:flex; flex-wrap:wrap; gap:6px; margin-top:4px; }
          .s0-stage { font:700 9px 'JetBrains Mono',monospace; letter-spacing:0.08em; padding:4px 7px; border:1px solid #3b494c; border-radius:4px; color:#bac9cc; background:#0e131e; }
          .s0-stage--active { border-color:${TEAL}; color:${TEAL}; }
          .s0-brief { margin-top:16px; padding:14px 16px; border:1px dashed #1d4b55; border-radius:6px; background:rgba(9,14,25,0.72); display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:12px 18px; }
          .s0-brief__item span { display:block; font:700 9px 'JetBrains Mono',monospace; letter-spacing:0.14em; color:${TEAL}; margin-bottom:4px; }
          .s0-brief__item p { margin:0; font-size:11.5px; line-height:1.5; color:#9fb0b3; }
          .s0-actions { margin-top:20px; padding-top:18px; border-top:1px solid #1d2432; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap; }
          .s0-note { font:9px 'JetBrains Mono',monospace; letter-spacing:0.08em; color:#849396; }
          @media (max-width: 780px) { .s0-grid { grid-template-columns:1fr; } }
        </style>
        <div class="screen__panel">
          <div class="screen__topline">
            <span class="kicker" data-decay="glitch">00 // PATIENT ORIENTATION</span>
            <span class="screen__pct" data-decay="text">PRE-INTAKE // 00%</span>
          </div>
          <div class="progress-rail" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
            <div class="progress-fill" style="width:0%"></div>
          </div>

          <h1 id="screen-title-0" class="screen__title">WELCOME TO CHROMEWELL.</h1>
          <p class="s0-lead">
            Thank you for choosing <strong>CHROMEWELL Corp.</strong> for your upcoming cybernetic integration.
            Our streamlined <strong>8-step intake portal</strong> verifies your identity, calibrates your neural link,
            and prepares your surgical bay. Throughout intake, your <strong>Humanity Index (100% / 13 units)</strong>
            tracks biometric readiness—please proceed calmly and accurately, as sessions automatically finalize
            if readiness reaches 0% or after 60 seconds of inactivity.
          </p>

          <div class="s0-grid">
            <article class="s0-card s0-card--proctor">
              <div class="s0-card__head">
                <span>ONBOARDING CONCIERGE // ACTIVE</span>
                <span class="s0-card__tag">LOWER-LEFT MONITOR</span>
              </div>
              <h2>DEEP CHROME</h2>
              <p>
                Your dedicated proctor and quality-assurance companion. Deep Chrome is deeply committed to
                a calm, orderly clinic experience and closely monitors interaction etiquette.
              </p>
              <ul class="s0-list">
                <li><strong>Preferred etiquette:</strong> steady pointer pacing, staying on this browser tab, following on-screen guidance, and avoiding rapid or erratic clicking.</li>
                <li><strong>Please note:</strong> right-clicking, copying forms, resizing the window, or bypassing controls can stress Deep Chrome's diagnostics.</li>
              </ul>
              <div class="s0-stages" aria-label="Deep Chrome diagnostic states">
                <span class="s0-stage s0-stage--active">CALM</span>
                <span class="s0-stage">ATTENTIVE</span>
                <span class="s0-stage">ELEVATED</span>
                <span class="s0-stage">DIAGNOSTIC RESET</span>
              </div>
            </article>

            <article class="s0-card s0-card--jogendar">
              <div class="s0-card__head">
                <span>BANDWIDTH &amp; AD MANAGER // STANDBY</span>
                <span class="s0-card__tag">NEURAL BANDWIDTH</span>
              </div>
              <h2>JOGENDAR, THE DESTROYER</h2>
              <p>
                CHROMEWELL's automated resource-moderation daemon. Under normal pacing, Jogendar rests quietly
                while your <strong>Neural Bandwidth</strong> meter stays within recommended limits.
              </p>
              <ul class="s0-list">
                <li><strong>When he assists:</strong> if rapid input pushes Neural Bandwidth to <strong>100%</strong>, sponsored clinic notices may appear while the queue clears.</li>
                <li><strong>Clearing notices:</strong> simply drag any open notice directly to Jogendar so he can archive it for you.</li>
              </ul>
            </article>
          </div>

          <div class="s0-brief">
            <div class="s0-brief__item">
              <span>01 // GUIDED INTERACTION</span>
              <p>Each step is calibrated for deliberate, intentional input. Standard keyboard navigation remains supported for accessibility.</p>
            </div>
            <div class="s0-brief__item">
              <span>02 // HELPFUL DOCUMENTATION</span>
              <p>Contextual notes, footer references, and proctor remarks are provided throughout intake to clarify corporate policy.</p>
            </div>
            <div class="s0-brief__item">
              <span>03 // PRIVACY-FIRST SESSION</span>
              <p>No personal data or session history is stored on our servers. Refreshing your browser begins a clean intake.</p>
            </div>
          </div>

          <div class="s0-actions">
            <span class="s0-note" data-decay="text">DEEP CHROME IS STANDING BY IN THE CORNER IF YOU NEED ASSISTANCE.</span>
            <button type="button" class="btn btn--primary" data-begin>BEGIN ONBOARDING →</button>
          </div>
        </div>
      </section>
    `;
  }

  function onClick(event) {
    if (event.target.closest("[data-begin]")) {
      api?.next?.();
    }
  }

  return {
    mount(el, screenApi) {
      rootEl = el;
      api = screenApi;
      rootEl.innerHTML = markup();
      rootEl.addEventListener("click", onClick);
      DeepChrome.say("Welcome to CHROMEWELL. Please review your orientation at a calm, respectful pace.", {
        duration: 5500,
        mood: "calm",
      });
    },

    unmount() {
      rootEl?.removeEventListener("click", onClick);
      rootEl = null;
      api = null;
    },
  };
}

export default createScreen00();
