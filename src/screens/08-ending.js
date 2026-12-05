import { gsap } from "gsap";
import { copy } from "../copy.js";
import { collapseAll } from "../fx/physics.js";
import { prefersReducedMotion } from "../fx/text.js";
import { state } from "../state.js";

const TEAL = "#00e5ff";
const MAGENTA = "#e1007f";
const YELLOW = "#e2f934";

const AUTO_COLLAPSE_SECONDS = 9;

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 10) {
    return `+1 (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  return digits ? digits : "UNASSIGNED";
}

function runProfile() {
  const name = (state.playerName || "").trim() || "UNNAMED_ASSET";
  const phone = formatPhone(state.neuralId);
  const cycles = state.cycles !== null && state.cycles !== undefined ? `${state.cycles} CYCLES` : "UNVERIFIED";
  const byId = new Map(copy.pawnShop.items.map((item) => [item.id, item]));
  const upgradeIds = Array.isArray(state.upgrades) ? state.upgrades : [];
  const selectedItems = upgradeIds.map((id) => byId.get(id)).filter(Boolean);
  const totalCost = selectedItems.reduce((sum, item) => sum + (item.price || 0), 0);
  const modulesSummary = selectedItems.length
    ? selectedItems.map((item) => item.name).join(", ")
    : "DEFAULT CORTICAL PACKAGE";
  const totalFormatted = `₡${totalCost.toLocaleString("en-US")}`;
  const runNumber = (state.runs || 0) + 1;
  const versionNumber = (copy.stats?.previousVersions || 47) + (state.runs || 0);

  let outcome = "COMPLETED";
  let title = copy.ending.title;
  let body = (state.playerName || "").trim()
    ? `Onboarding sequence complete for ${name}. Your biometric signature has been archived.`
    : copy.ending.body;
  let status = copy.ending.status;
  let twistTitle = copy.ending.twistTitle;
  let twistBody = copy.ending.twistBody;

  if (state.flags?.humanityZero) {
    outcome = "HUMANITY_ZERO";
    title = "HUMANITY DEPLETED. INTEGRATION COMPLETE.";
    body = `Subject ${name} ran out of humanity after ${state.clickFails} judged clicks. Biometric resistance reached 0%.`;
    status = "TERMINATED // 0% HUMANITY";
    twistTitle = "HUMANITY WAS THE BUG.";
    twistBody =
      "You spent every last unit of humanity fighting the portal. That was the calibration. Deep Chrome thanks you for your involuntary efficiency.";
  } else if (state.flags?.stalemate) {
    outcome = "TIMEOUT";
    title = "TIMEOUT BY INACTIVITY.";
    body = `Subject ${name} stopped moving for 60 seconds. The system claimed your session by default.`;
    status = "SESSION_FORFEITED // TIMEOUT";
    twistTitle = "HESITATION IS ALSO COMPLIANCE.";
    twistBody =
      "You tried to wait out the machine. Doing nothing is still a choice—and CHROMEWELL always wins on time.";
  }

  return {
    name,
    phone,
    cycles,
    modulesSummary,
    moduleCount: selectedItems.length,
    totalFormatted,
    kidneyPending: Boolean(state.kidneyPending),
    humanity: Math.round(state.humanity),
    clickFails: state.clickFails || 0,
    overloads: state.overloads || 0,
    runNumber,
    versionNumber,
    outcome,
    title,
    body,
    status,
    twistTitle,
    twistBody,
  };
}

function createScreen08() {
  let rootEl = null;
  let api = null;
  let autoInterval = 0;
  let twistTimer = 0;
  let collapsed = false;
  let twistEl = null;
  let remaining = AUTO_COLLAPSE_SECONDS;
  let rollTween = null;

  function clearAuto() {
    if (autoInterval) clearInterval(autoInterval);
    autoInterval = 0;
  }

  function updateCountdown() {
    const el = rootEl?.querySelector("[data-countdown]");
    if (el) el.textContent = `AUTO-COLLAPSE IN ${Math.max(0, remaining)}s`;
  }

  function startAuto() {
    clearAuto();
    remaining = AUTO_COLLAPSE_SECONDS;
    updateCountdown();

    autoInterval = setInterval(() => {
      remaining -= 1;
      updateCountdown();
      if (remaining <= 0) collapse();
    }, 1000);
  }

  function collapse() {
    if (collapsed || !rootEl) return;
    collapsed = true;
    clearAuto();

    api?.toast?.("GRAVITY.EXE HAS STOPPED RESPONDING.", "red", 5200);

    const count = collapseAll(document.body);
    if (count === 0 && !prefersReducedMotion()) {
      api?.toast?.("Physics unavailable. Deploying the budget collapse.", "warn", 3600);
    }

    twistTimer = setTimeout(revealTwist, prefersReducedMotion() ? 300 : 2500);
  }

  function cleanupTwist() {
    if (twistEl) {
      twistEl.remove();
      twistEl = null;
    }
  }

  function revealTwist() {
    if (!rootEl || twistEl) return;
    twistTimer = 0;

    const profile = runProfile();
    const facts = copy.ending.facts.map((fact) => `<p>${fact}</p>`).join("");
    const overlay = document.createElement("div");
    overlay.className = "s8-twist";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "s8-twist-title");

    overlay.innerHTML = `
      <style>
        .s8-twist { position:fixed; inset:0; z-index:9999; display:grid; place-items:center; padding:22px; background:rgba(3,6,12,0.9); backdrop-filter:blur(6px); overflow:auto; }
        .s8-twist__box { width:min(660px, 100%); border:1px solid ${YELLOW}; background:linear-gradient(180deg,#151a27,#090e19); box-shadow:0 40px 120px rgba(0,0,0,0.8), 0 0 0 1px rgba(226,249,52,0.16); padding:clamp(20px, 4vw, 36px); animation:s8-in 0.4s ease-out both; }
        .s8-twist__kicker { font:700 10px 'JetBrains Mono',monospace; letter-spacing:0.18em; color:${YELLOW}; }
        .s8-twist__box h2 { margin:10px 0 12px; font:700 clamp(26px, 5vw, 44px) 'JetBrains Mono',monospace; line-height:1.02; letter-spacing:-0.045em; color:#f3f5ff; }
        .s8-twist__box p { font-size:13px; line-height:1.65; color:#bac9cc; margin:0 0 12px; }
        .s8-twist__small { color:#849396 !important; }
        .s8-twist__receipt { margin:14px 0; padding:12px 14px; border:1px dashed #3b494c; background:rgba(9,14,25,0.75); display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:8px 14px; font:10px 'JetBrains Mono',monospace; color:#bac9cc; }
        .s8-twist__receipt span { color:#849396; display:block; font-size:8.5px; letter-spacing:0.12em; }
        .s8-twist__receipt strong { color:${TEAL}; font-weight:700; word-break:break-word; }
        .s8-twist__facts { margin:16px 0; padding:12px 14px; border-left:2px solid ${MAGENTA}; background:rgba(225,0,127,0.06); }
        .s8-twist__facts p { font:10px 'JetBrains Mono',monospace; line-height:1.65; color:#9fb0b3; margin:0 0 8px; }
        .s8-twist__facts p:last-child { margin-bottom:0; }
        .s8-twist__actions { display:flex; gap:10px; flex-wrap:wrap; margin-top:18px; }
        .s8-twist__fine { margin:16px 0 0 !important; padding-top:12px; border-top:1px dashed #1d2432; font:9px 'JetBrains Mono',monospace !important; letter-spacing:0.05em; color:#849396 !important; }
        @keyframes s8-in { from { opacity:0; transform:translateY(14px) scale(0.985); } to { opacity:1; transform:none; } }
        @media (prefers-reduced-motion: reduce) { .s8-twist__box { animation:none; } }
      </style>
      <div class="s8-twist__box">
        <div class="s8-twist__kicker">${copy.ending.twistKicker} // RUN #${profile.runNumber} (${profile.outcome})</div>
        <h2 id="s8-twist-title">${escapeHtml(profile.twistTitle)}</h2>
        <p>${escapeHtml(profile.twistBody)}</p>
        <p class="s8-twist__small">${copy.ending.twistSmall}</p>
        <div class="s8-twist__receipt">
          <div><span>DESIGNATION</span><strong>${escapeHtml(profile.name)}</strong></div>
          <div><span>NEURAL UPLINK</span><strong>${escapeHtml(profile.phone)}</strong></div>
          <div><span>MODULES (${profile.moduleCount})</span><strong>${escapeHtml(profile.totalFormatted)}${profile.kidneyPending ? " + KIDNEY" : ""}</strong></div>
          <div><span>HUMANITY / FAILS</span><strong>${profile.humanity}% / ${profile.clickFails} FAILS</strong></div>
        </div>
        <div class="s8-twist__facts">${facts}</div>
        <div class="s8-twist__actions">
          <button type="button" class="btn btn--primary" data-relogin>${copy.ending.login}</button>
          <button type="button" class="btn btn--ghost" data-stay>${copy.ending.stay}</button>
        </div>
        <p class="s8-twist__fine">
          Previous versions of you: ${profile.versionNumber}. Only ${copy.stats.checkoutReachRate} reach checkout. // ${copy.ending.finalLine} // Parody demo. Nothing is saved.
        </p>
      </div>`;

    document.body.appendChild(overlay);
    twistEl = overlay;

    overlay.querySelector("[data-relogin]")?.addEventListener("click", () => {
      cleanupTwist();
      api?.reboot?.();
    });
    overlay.querySelector("[data-stay]")?.addEventListener("click", () => {
      api?.toast?.("You are already installed. Please remain still.", "magenta", 4200);
    });
    overlay.querySelector("[data-relogin]")?.focus();
  }

  function creditsMarkup(profile) {
    const dynamicCredits = [
      { role: "SUBJECT DESIGNATION", name: profile.name },
      { role: "NEURAL UPLINK", name: profile.phone },
      { role: "UPTIME CYCLES", name: profile.cycles },
      { role: "MODULES QUEUED", name: profile.modulesSummary },
      { role: "KIDNEY DEPOSIT", name: profile.kidneyPending ? "CONFIRMED (LEFT)" : "WAIVED (FOR NOW)" },
      { role: "JUDGED CLICKS / OVERLOADS", name: `${profile.clickFails} / ${profile.overloads}` },
      { role: "REBOOT ITERATION", name: `RUN #${profile.runNumber}` },
    ];
    return [...dynamicCredits, ...copy.ending.credits]
      .map(
        (credit, index) => `
        <div class="s8-credit" style="--i:${index}">
          <span class="s8-credit__role">${escapeHtml(credit.role)}</span>
          <span class="s8-credit__name">${escapeHtml(credit.name)}</span>
        </div>`,
      )
      .join("");
  }

  function boardMarkup() {
    let html = "";
    for (let row = 0; row < 8; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const light = (row + col) % 2 === 0;
        const lone = row === 0 && col === 7;
        html += `<span class="s8-sq ${light ? "is-light" : "is-dark"}${lone ? " is-lone" : ""}" aria-label="${
          lone ? "Isolated core node" : `Node ${row * 8 + col + 1}`
        }">${lone ? "◉" : ""}</span>`;
      }
    }
    return html;
  }

  function markup() {
    const profile = runProfile();
    return `
      <section class="screen screen--wide" aria-labelledby="screen-title-8">
        <style>
          .s8-grid { display:grid; grid-template-columns:minmax(0,1.15fr) minmax(240px,0.85fr); gap:22px; align-items:start; margin-top:18px; }
          .s8-credits { position:relative; height:280px; overflow:hidden; border:1px solid #1d3a44; border-radius:8px; background:#090e19; }
          .s8-credits::before, .s8-credits::after { content:""; position:absolute; left:0; right:0; height:34px; z-index:2; pointer-events:none; }
          .s8-credits::before { top:0; background:linear-gradient(#090e19, transparent); }
          .s8-credits::after { bottom:0; background:linear-gradient(transparent, #090e19); }
          .s8-credits__head { position:absolute; top:10px; left:14px; z-index:3; font:700 9px 'JetBrains Mono',monospace; letter-spacing:0.14em; color:${TEAL}; }
          .s8-roll { padding:34px 18px 20px; }
          .s8-credit { display:flex; justify-content:space-between; gap:14px; padding:9px 0; border-bottom:1px dotted #1d2432; font:10px 'JetBrains Mono',monospace; letter-spacing:0.04em; }
          .s8-credit__role { color:#849396; }
          .s8-credit__name { color:#dee2f2; text-align:right; }
          .s8-boardwrap { display:flex; flex-direction:column; align-items:center; gap:10px; }
          .s8-board { display:grid; grid-template-columns:repeat(8,1fr); width:min(320px, 100%); aspect-ratio:1/1; border:1px solid #1d4b55; box-shadow:0 0 30px rgba(0,229,255,0.08); }
          .s8-sq { display:grid; place-items:center; font-size:clamp(20px, 4vw, 30px); }
          .s8-sq.is-light { background:#252a36; }
          .s8-sq.is-dark { background:#0e131e; }
          .s8-sq.is-lone { color:${MAGENTA}; text-shadow:0 0 16px rgba(225,0,127,0.7); }
          .s8-boardcaption { font:9px 'JetBrains Mono',monospace; letter-spacing:0.1em; color:#849396; text-align:center; }
          .s8-receipt { display:grid; grid-template-columns:repeat(auto-fit, minmax(150px, 1fr)); gap:10px 14px; margin-top:16px; padding:12px 14px; border:1px solid #1d3a44; border-radius:6px; background:#090e19; font:10px 'JetBrains Mono',monospace; }
          .s8-receipt span { display:block; font-size:8.5px; letter-spacing:0.12em; color:#849396; margin-bottom:2px; }
          .s8-receipt strong { color:${YELLOW}; font-weight:700; word-break:break-word; }
          .s8-final { display:flex; justify-content:space-between; gap:12px; flex-wrap:wrap; margin-top:12px; padding:10px 12px; border:1px dashed #3b494c; font:10px 'JetBrains Mono',monospace; letter-spacing:0.08em; color:#bac9cc; }
          .s8-final span:last-child { color:${MAGENTA}; }
          .s8-quote { margin:16px 0 0; font:700 13px 'JetBrains Mono',monospace; color:${YELLOW}; letter-spacing:0.02em; }
          .s8-countdown { font:700 10px 'JetBrains Mono',monospace; letter-spacing:0.12em; color:${MAGENTA}; }
          @media (max-width: 760px) { .s8-grid { grid-template-columns:1fr; } .s8-credits { height:230px; } }
        </style>
        <div class="screen__panel">
          <div class="screen__topline">
            <span class="kicker">${copy.ending.kicker}</span>
            <span class="screen__pct">STEP 08 / 08 // 100%</span>
          </div>
          <div class="progress-rail" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100">
            <div class="progress-fill" style="width:100%"></div>
          </div>

          <h1 id="screen-title-8" class="screen__title">${escapeHtml(profile.title)}</h1>
          <p class="screen__blurb">${escapeHtml(profile.body)}</p>

          <div class="s8-grid">
            <div class="s8-credits">
              <div class="s8-credits__head">${copy.ending.creditsLabel}</div>
              <div class="s8-roll" data-roll>${creditsMarkup(profile)}</div>
            </div>
            <div class="s8-boardwrap">
              <div class="s8-board" role="img" aria-label="Final neural grid: one isolated core node">${boardMarkup()}</div>
              <div class="s8-boardcaption">${copy.ending.boardState} // ${copy.ending.loneKing}</div>
              <div class="s8-boardcaption" style="color:${YELLOW};">${copy.ending.finalSquares}</div>
            </div>
          </div>

          <div class="s8-receipt" aria-label="Final session receipt">
            <div><span>SUBJECT</span><strong>${escapeHtml(profile.name)}</strong></div>
            <div><span>NEURAL UPLINK</span><strong>${escapeHtml(profile.phone)}</strong></div>
            <div><span>UPGRADES</span><strong>${escapeHtml(profile.modulesSummary)} (${escapeHtml(profile.totalFormatted)}${profile.kidneyPending ? " + KIDNEY" : ""})</strong></div>
            <div><span>HUMANITY / FAILS</span><strong>${profile.humanity}% / ${profile.clickFails} FAILS</strong></div>
          </div>

          <div class="s8-final">
            <span>${copy.ending.logLabel} // ${escapeHtml(profile.status)}</span>
            <span>0–1 // DEEP CHROME (RUN #${profile.runNumber})</span>
          </div>

          <p class="s8-quote">${copy.ending.quote}</p>

          <div class="screen__actions" style="margin-top:18px; padding-top:18px; border-top:1px solid #1d2432; display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
            <button type="button" class="btn btn--ghost" data-back>← BACK (THERE IS NO BACK)</button>
            <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
              <span class="s8-countdown" data-countdown>AUTO-COLLAPSE IN ${AUTO_COLLAPSE_SECONDS}s</span>
              <button type="button" class="btn btn--primary" data-collapse>COLLAPSE REALITY →</button>
            </div>
          </div>
        </div>
      </section>`;
  }

  function onClick(event) {
    const button = event.target.closest("button");
    if (!button || !rootEl?.contains(button)) return;

    if (button.matches("[data-collapse]")) {
      collapse();
      return;
    }

    if (button.matches("[data-back]")) {
      api?.toast?.("Back is a capture. You have no captures.", "magenta", 3400);
      api?.failClick?.();
    }
  }

  return {
    mount(el, screenApi) {
      rootEl = el;
      api = screenApi;
      collapsed = false;
      remaining = AUTO_COLLAPSE_SECONDS;
      cleanupTwist();
      if (twistTimer) clearTimeout(twistTimer);
      twistTimer = 0;

      rootEl.innerHTML = markup();
      rootEl.addEventListener("click", onClick);

      const roll = rootEl.querySelector("[data-roll]");
      if (roll && !prefersReducedMotion()) {
        const distance = Math.max(0, roll.scrollHeight - 260);
        rollTween = gsap.to(roll, {
          y: -distance,
          duration: 7.5,
          ease: "none",
          repeat: -1,
          delay: 0.4,
        });
      }

      startAuto();
    },

    unmount() {
      clearAuto();
      if (twistTimer) clearTimeout(twistTimer);
      twistTimer = 0;
      rollTween?.kill();
      rollTween = null;
      cleanupTwist();
      rootEl?.removeEventListener("click", onClick);
      rootEl = null;
      api = null;
    },
  };
}

export default createScreen08();
