import { copy } from "../copy.js";
import { state } from "../state.js";

const TEAL = "#00e5ff";
const MAGENTA = "#e1007f";
const YELLOW = "#e2f934";

const STALL_MS = 4000;     // "Finalizing consent..." stall before Accept can unlock
const FAKE_DONE_MS = 1300; // bar shows 100% and Accept lights up before the revision lands
const MAX_FONT = 15;       // clause 01 body size (px)
const MIN_FONT = 5;        // roughly "4pt"
const INITIAL_CLAUSE = 7;  // the clause the checkbox refers to

const BASE_CLAUSES = [
  ["NEURAL-LINK TELEMETRY & CORTICAL ACCESS",
    `By proceeding with surgical or non-invasive cybernetic integration at any CHROMEWELL Corp. facility, the Subject ("Recipient") grants CHROMEWELL Corp., its subsidiaries, and automated diagnostic daemons perpetual, irrevocable, royalty-free access to all sub-dermal, ocular, and cortical telemetry streams. Telemetry packets may be sampled at 1000Hz for quality assurance, predictive maintenance, and corporate compliance auditing.`],
  ["LIMB FINALITY & BIOLOGICAL DISCARD",
    `All organic tissue, bone structure, or neural pathways excised during the installation of CHROMEWELL hardware become the immediate intellectual and physical property of CHROMEWELL Corp. Biological material is incinerated or repurposed within 180 seconds of excision. Limb replacement is strictly final; organic re-attachment is neither supported nor covered under any corporate tier.`],
  ["DATA RETENTION & POSTHUMOUS ANALYTICS",
    `Telemetry is retained for the lifetime of the Recipient plus ninety-nine (99) years. Recipient consents to continued analysis of stored neural patterns after death, including but not limited to preference modelling, dream reconstruction, and targeted bereavement offers sent to next of kin.`],
  ["SOFTWARE-DEFINED PERCEPTION",
    `Recipient acknowledges that visual, auditory, and proprioceptive output may be adjusted, throttled, or monetized at CHROMEWELL's discretion. Reduced colour depth, ambient latency, and phantom sensations are considered normal operation and do not constitute a defect.`],
  ["FIRMWARE UPDATES & CONSENT BY CONTINUED EXISTENCE",
    `Firmware may be installed at any time, including during sleep, surgery, or conversation. Continued existence following an update constitutes full acceptance of the update, its terms, and any behavioural changes it introduces.`],
  ["AMBIENT SPONSORED CONTENT",
    `Recipient agrees to receive sponsored overlays at a frequency not exceeding four (4) impressions per waking minute. Impressions during emergencies, funerals, or moments of silence are classified as premium placements.`],
  ["LIABILITY CEILING",
    `CHROMEWELL's aggregate liability to the Recipient for any cause whatsoever shall not exceed the cost of one (1) replacement thumb, refurbished, delivered at the Recipient's own expense and risk.`],
  ["WARRANTY VOID CONDITIONS",
    `The warranty is voided by sweat, regret, third-party repair, unauthorized walking, sudden movements, or the opening of the Recipient by anyone other than a CHROMEWELL-certified technician.`],
  ["SUBSCRIPTION & GRACEFUL DEGRADATION",
    `Core functions require monthly activation. A lapsed subscription results in graceful degradation to Comfort Mode, characterized by gradual limb stiffening and the loss of fine motor control, effective immediately and without notice.`],
  ["DISPUTE RESOLUTION",
    `All disputes shall be resolved by binding arbitration conducted by an arbiter selected, trained, and employed by CHROMEWELL, in a jurisdiction to be determined after the dispute arises.`],
  ["EMOTIONAL ADJACENCY ANALYTICS",
    `Recipient consents to the measurement of hesitation, delight, and regret during all interactions with CHROMEWELL products, and to the sale of aggregated regret scores to approved partners.`],
  ["ASSIGNMENT & SURVIVING PARTIES",
    `CHROMEWELL may assign this agreement, the Recipient's telemetry, and the Recipient to any successor, affiliate, or creditor. Surviving spouses inherit all obligations and none of the hardware.`],
  ["SEVERABILITY",
    `If any clause is found unenforceable, the remaining clauses become more enforceable.`],
  ["WAIVER OF REFUSAL",
    `By reading, scrolling, or merely being present, Recipient forfeits the right to decline, withdraw, revoke, or dispute any foregoing clause, including this one.`],
];

// Content appended while the player is reading (feature: terms update mid-session)
const REVISIONS = [
  {
    rev: "4.2.1",
    note: "REVISION 4.2.1 // CLAUSES 15-18 ADDED",
    clauses: [
      ["RETROACTIVE APPLICABILITY", `These terms apply retroactively to all procedures, thoughts, and consents given prior to the existence of these terms.`],
      ["FEE ADJUSTMENT", `Fees may be adjusted in accordance with Recipient sentiment, sampled at checkout, during recovery, and at 3:00 a.m.`],
      ["ARBITER UTILITIES", `The Recipient shall bear all electricity, travel, and emotional costs incurred by the arbiter named in Clause 10.`],
      ["EXPANDED OVERLAYS", `The limit in Clause 06 is increased to nine (9) impressions per waking minute where the Recipient appears calm.`],
    ],
  },
  {
    rev: "4.2.2",
    note: "REVISION 4.2.2 // CLAUSES 19-20 ADDED",
    clauses: [
      ["CLARIFICATION OF CLAUSE 14", `Clause 14 is final. Clause 14 was always final. Any belief to the contrary is a firmware error.`],
      ["ACKNOWLEDGEMENT OF ACKNOWLEDGEMENT", `Recipient acknowledges that this acknowledgement has been acknowledged and may not be acknowledged otherwise.`],
    ],
  },
];

function createScreen03() {
  let rootEl = null;
  let api = null;
  let docEl = null;
  let revisions = 0;
  let revising = false;
  let finalizing = false;
  let finalised = false;
  let checked = false;
  let fakeDone = false;
  let modalOpen = false;
  let reviseTimer = 0;
  let finalizeTimer = 0;
  let nextClauseNo = BASE_CLAUSES.length + 1;
  let paused = false;
  let pendingRevision = false;
  let pendingFinalize = false;
  let cookieTriggered = false;

  const pad = (n) => String(n).padStart(2, "0");

  // ---------- clause rendering ----------
  function clauseHtml(no, title, body, size, revised) {
    const head = Math.max(MIN_FONT, size - 1);
    return `
      <div class="s3-clause" data-clause>
        <div class="s3-clause-title" style="font-size:${head}px; ${revised ? `color:${MAGENTA};` : ""}">CLAUSE ${pad(no)} // ${title}</div>
        <div class="s3-clause-body" style="font-size:${size}px;">${body}</div>
      </div>`;
  }

  function initialsRowHtml() {
    return `
      <div class="s3-init">
        <button type="button" class="s3-box" role="checkbox" aria-checked="false" aria-label="Initial Clause ${pad(INITIAL_CLAUSE)}" data-init></button>
        <span class="s3-init-label">Initial here: I have read and understood Clause ${pad(INITIAL_CLAUSE)} (Liability Ceiling).</span>
        <span class="s3-tick" data-tick aria-hidden="true">✓</span>
      </div>`;
  }

  function baseDocHtml() {
    const last = BASE_CLAUSES.length - 1;
    return BASE_CLAUSES.map(([title, body], i) => {
      // font shrinks steadily from MAX_FONT to MIN_FONT; the last clause is the smallest
      const size = Math.round((MAX_FONT - ((MAX_FONT - MIN_FONT) * i) / last) * 10) / 10;
      const html = clauseHtml(i + 1, title, body, size, false);
      return i + 1 === INITIAL_CLAUSE ? html + initialsRowHtml() : html;
    }).join("");
  }

  // ---------- progress ----------
  function rawProgress() {
    if (!docEl) return 0;
    const max = docEl.scrollHeight - docEl.clientHeight;
    return max <= 0 ? 100 : Math.min(100, (docEl.scrollTop / max) * 100);
  }

  function isAtBottom() {
    return docEl && docEl.scrollTop + docEl.clientHeight >= docEl.scrollHeight - 2;
  }

  function updateUi() {
    if (!rootEl) return;
    let pct = Math.floor(rawProgress());
    let msg;
    let color = YELLOW;

    if (modalOpen) {
      msg = "DOCUMENT REVISED — PROGRESS RESET";
      color = MAGENTA;
    } else if (fakeDone) {
      pct = 100;
      msg = "READING COMPLETE — CONSENT READY";
      color = TEAL;
    } else if (finalised) {
      pct = 100;
      if (checked) {
        msg = "CONSENT READY — ACCEPT TO CONTINUE";
        color = TEAL;
      } else {
        msg = `READING COMPLETE — INITIALS MISSING AT CLAUSE ${pad(INITIAL_CLAUSE)}`;
      }
    } else if (finalizing) {
      pct = 99; // stall at 99%
      msg = "FINALIZING CONSENT...";
    } else {
      if (revisions >= 2) pct = Math.min(99, pct);
      msg = `READING PROGRESS: ${pct}% — SCROLL TO BOTTOM TO UNLOCK`;
    }

    const label = rootEl.querySelector("[data-prog-label]");
    const pctEl = rootEl.querySelector("[data-prog-pct]");
    const fill = rootEl.querySelector("[data-prog-fill]");
    const accept = rootEl.querySelector("[data-accept]");

    if (label) {
      label.textContent = msg;
      label.style.color = color;
    }
    if (pctEl) pctEl.textContent = `${pct}%`;
    if (fill) {
      fill.style.width = `${pct}%`;
      fill.style.background = color;
    }
    // While fakeDone, Accept lights up as bait (clicking it is rejected)
    if (accept) accept.disabled = fakeDone ? false : !(finalised && checked);
  }

  // ---------- mid-session revisions ----------
  function commitRevision() {
    if (!rootEl || !docEl) return;
    fakeDone = false;
    modalOpen = true; // set first so the scroll reset below is ignored by onScroll

    const next = REVISIONS[revisions];
    const first = revisions === 0;

    let html = `<div class="s3-revnote">${next.note}</div>`;
    next.clauses.forEach(([title, body]) => {
      html += clauseHtml(nextClauseNo++, title, body, MIN_FONT, true);
    });
    docEl.insertAdjacentHTML("beforeend", html);

    const revEl = rootEl.querySelector("[data-rev]");
    if (revEl) revEl.textContent = `REV ${next.rev}`;

    // The first revision voids the initials
    const voided = first && checked;
    if (voided) {
      checked = false;
      rootEl.querySelector("[data-init]")?.setAttribute("aria-checked", "false");
      rootEl.querySelector("[data-tick]")?.classList.remove("on");
    }

    // Lock scrolling and throw the player back
    docEl.style.overflowY = "hidden";
    if (first) {
      docEl.scrollTop = 0;
    } else {
      const firstNote = docEl.querySelector(".s3-revnote");
      docEl.scrollTop = Math.max(0, (firstNote ? firstNote.offsetTop : 0) - 200);
    }

    const text = first
      ? `The terms changed while you were reading. Your reading progress has been reset to protect you.${voided ? ` Initials on Clause ${pad(INITIAL_CLAUSE)} are voided.` : ""}`
      : "The terms changed again. Please re-read everything from the first revised section.";

    rootEl.querySelector(".s3-doc").insertAdjacentHTML("beforeend", `
      <div class="s3-modal" data-modal>
        <div class="s3-modal-box">
          <div class="s3-modal-title">DOCUMENT REVISED // REV ${next.rev}</div>
          <div class="s3-modal-text">${text}</div>
          <button type="button" class="s3-modal-btn" data-ack>I ACKNOWLEDGE THE CHANGES</button>
        </div>
      </div>`);

    revisions++;
    revising = false;
    api?.failClick?.();
    updateUi();
  }

  function startRevision() {
    revising = true;
    fakeDone = true; // the tease: looks finished, Accept lights up
    updateUi();

    reviseTimer = setTimeout(() => {
      if (paused) {
        pendingRevision = true;
        return;
      }
      commitRevision();
    }, FAKE_DONE_MS);
  }

  function acknowledge() {
    rootEl?.querySelector("[data-modal]")?.remove();
    modalOpen = false;
    if (docEl) {
      docEl.style.overflowY = "auto";
      // If the reset clamped to the very bottom, nudge up so the player must scroll down again
      if (isAtBottom()) docEl.scrollTop = Math.max(0, docEl.scrollTop - 80);
    }
    updateUi();
  }

  function commitFinalize() {
    if (!rootEl) return;
    finalizing = false;
    finalised = true;
    updateUi();
  }

  function startFinalizing() {
    finalizing = true;
    updateUi();
    finalizeTimer = setTimeout(() => {
      if (paused) {
        pendingFinalize = true;
        return;
      }
      commitFinalize();
    }, STALL_MS);
  }

  function onGamePause(event) {
    const nextPaused = Boolean(event.detail?.paused);
    if (nextPaused === paused) return;
    paused = nextPaused;
    if (paused) return;
    if (pendingRevision) {
      pendingRevision = false;
      commitRevision();
    } else if (pendingFinalize) {
      pendingFinalize = false;
      commitFinalize();
    }
  }

  function maybeShowCookie() {
    if (cookieTriggered || !docEl) return;
    if (rawProgress() < 32) return;
    cookieTriggered = true;
    api?.cookie?.show?.(3);
  }

  // ---------- events ----------
  function onScroll() {
    if (!docEl) return;
    if (!modalOpen && !fakeDone) maybeShowCookie();
    if (modalOpen || fakeDone) return; // ignore scroll while the tease / modal is active
    if (isAtBottom() && !revising && !finalizing && !finalised) {
      if (revisions < 2) startRevision();
      else startFinalizing();
    }
    updateUi();
  }

  function toggleInitials(btn) {
    checked = !checked;
    btn.setAttribute("aria-checked", String(checked));
    // The box stays empty on purpose. The tick shows up at the opposite end of the row.
    rootEl.querySelector("[data-tick]")?.classList.toggle("on", checked);
    updateUi();
  }

  function jumpToRandomClause() {
    if (!docEl || modalOpen) return;
    const nodes = docEl.querySelectorAll("[data-clause]");
    if (!nodes.length) return;
    const el = nodes[Math.floor(Math.random() * nodes.length)];
    docEl.scrollTo({ top: Math.max(0, el.offsetTop - 8), behavior: "smooth" });
    api?.hit?.(1, "section 404 lookup");
    api?.failClick?.();
    api?.toast?.("Section 404: Consent not found. Redirected to a random clause. -1 HUMANITY.", "warn");
  }

  function onClick(e) {
    const btn = e.target.closest("button");
    if (!btn) return;

    if (btn.matches("[data-ack]")) return acknowledge();
    if (btn.matches("[data-init]")) return toggleInitials(btn);
    if (btn.matches("[data-jump]")) return jumpToRandomClause();
    if (btn.matches("[data-back]")) return api?.back?.();
    if (btn.matches("[data-accept]")) {
      if (fakeDone) {
        api?.hit?.(1, "accepted outdated terms");
        api?.toast?.("Accept rejected: the document changed while you were clicking. -1 HUMANITY.", "danger");
        return;
      }
      if (!(finalised && checked)) return;
      if (api?.catapult?.open) {
        api?.toast?.("Consent pending. The I AGREE target is on the far rail.", "ok");
        api.catapult.open({
          screen: 3,
          targetLabel: copy.catapult.target3,
          clauses: docEl?.querySelectorAll("[data-clause]").length || copy.catapult.clauses,
          onHit: () => api?.next?.(),
          onSkip: () => {
            api?.toast?.(copy.catapult.skipNote, "warn");
            api?.next?.();
          },
        });
      } else {
        api?.toast?.("Consent recorded. You had no choice anyway.", "ok");
        api?.next?.();
      }
    }
  }

  // ---------- markup ----------
  function markup() {
    const meta = copy.screens?.[3] || {};
    const kicker = meta.kicker || "03 // COMPLIANCE";
    const title = meta.title || "CONSENT GAUNTLET.";
    const blurb = meta.blurb || "Mandatory neural-link liability waiver and biometric indemnification.";

    return `
      <section class="screen screen--wide" aria-labelledby="screen-title-3">
        <style>
          .s3-doc { position:relative; margin-top:16px; background:#090e19; border:1px solid #1d3a44; }
          .s3-dochead { display:flex; justify-content:space-between; padding:14px 22px; border-bottom:1px solid #1d2432; font:12px 'JetBrains Mono',monospace; letter-spacing:0.1em; color:${TEAL}; }
          .s3-scroll { position:relative; height:clamp(200px, calc(100vh - 560px), 330px); overflow-y:auto; padding:18px 22px; }
          .s3-clause { margin-bottom:18px; }
          .s3-clause-title { font-family:'JetBrains Mono',monospace; font-weight:700; letter-spacing:0.06em; color:#dee2f2; margin-bottom:6px; }
          .s3-clause-body { line-height:1.55; color:#bac9cc; }
          .s3-revnote { font:700 11px 'JetBrains Mono',monospace; letter-spacing:0.1em; color:${MAGENTA}; border-top:1px dashed ${MAGENTA}; border-bottom:1px dashed ${MAGENTA}; padding:6px 0; margin:6px 0 16px; }
          .s3-init { display:flex; align-items:center; gap:12px; margin:6px 0 18px; padding:10px 12px; border:1px dashed #1d4b55; }
          .s3-box { flex:0 0 22px; width:22px; height:22px; padding:0; border:2px solid ${TEAL}; background:transparent; border-radius:3px; cursor:pointer; }
          .s3-box:hover { background:rgba(0,229,255,0.12); }
          .s3-init-label { font:12px 'JetBrains Mono',monospace; color:#dee2f2; }
          .s3-tick { margin-left:auto; font-size:24px; font-weight:700; color:${YELLOW}; visibility:hidden; }
          .s3-tick.on { visibility:visible; }
          .s3-prog { display:flex; justify-content:space-between; margin-top:12px; font:11px 'JetBrains Mono',monospace; letter-spacing:0.08em; }
          .s3-rail { height:4px; background:#1d2432; margin-top:6px; }
          .s3-fill { height:100%; width:0; background:${YELLOW}; transition:width 0.15s linear; }
          .s3-jump { margin-left:auto; background:none; border:0; padding:0 0 2px; cursor:pointer; font:14px 'JetBrains Mono',monospace; color:#bac9cc; text-decoration:underline; text-decoration-color:${MAGENTA}; text-underline-offset:4px; }
          .s3-jump:hover { color:#dee2f2; }
          .s3-modal { position:absolute; inset:0; z-index:5; display:flex; align-items:center; justify-content:center; padding:16px; background:rgba(5,8,15,0.93); }
          .s3-modal-box { max-width:440px; border:1px solid ${MAGENTA}; background:#171b27; padding:20px; font-family:'JetBrains Mono',monospace; }
          .s3-modal-title { color:${MAGENTA}; font-weight:700; letter-spacing:0.08em; font-size:13px; margin-bottom:10px; }
          .s3-modal-text { color:#dee2f2; font-size:12px; line-height:1.6; margin-bottom:16px; }
          .s3-modal-btn { width:100%; padding:12px; background:${MAGENTA}; color:#fff; border:0; font:700 12px 'JetBrains Mono',monospace; cursor:pointer; }
        </style>
        <div class="screen__panel">
          <div class="screen__topline">
            <span class="kicker">${kicker}</span>
            <span class="screen__pct">STEP 03 / 08 // 38%</span>
          </div>
          <div class="progress-rail" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="38">
            <div class="progress-fill" style="width:38%"></div>
          </div>

          <h1 id="screen-title-3" class="screen__title">${title}</h1>
          <p class="screen__blurb">${blurb}</p>

          <div class="s3-doc">
            <div class="s3-dochead">
              <span>DOC_ID: CW-994-INDEMNITY</span>
              <span data-rev>REV 4.2.0</span>
            </div>
            <div class="s3-scroll" data-scroll>${baseDocHtml()}</div>
          </div>

          <div class="s3-prog">
            <span data-prog-label style="color:${YELLOW};">READING PROGRESS: 0% — SCROLL TO BOTTOM TO UNLOCK</span>
            <span data-prog-pct style="color:#bac9cc;">0%</span>
          </div>
          <div class="s3-rail"><div class="s3-fill" data-prog-fill></div></div>

          <div class="screen__actions" style="margin-top:18px; padding-top:18px; border-top:1px solid #1d2432; display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
            <button type="button" class="btn btn--ghost" data-back>BACK</button>
            <button type="button" class="btn btn--primary" data-accept disabled>ACCEPT</button>
            <button type="button" class="s3-jump" data-jump>Section 404: Consent not found</button>
          </div>
        </div>
      </section>
    `;
  }

  return {
    mount(el, screenApi) {
      rootEl = el;
      api = screenApi;
      revisions = 0;
      revising = false;
      finalizing = false;
      finalised = false;
      checked = false;
      fakeDone = false;
      modalOpen = false;
      paused = false;
      pendingRevision = false;
      pendingFinalize = false;
      cookieTriggered = false;
      nextClauseNo = BASE_CLAUSES.length + 1;

      rootEl.innerHTML = markup();
      docEl = rootEl.querySelector("[data-scroll]");

      docEl.addEventListener("scroll", onScroll);
      rootEl.addEventListener("click", onClick);
      window.addEventListener("cw:game-pause", onGamePause);
      updateUi();
    },

    unmount() {
      clearTimeout(reviseTimer);
      clearTimeout(finalizeTimer);
      docEl?.removeEventListener("scroll", onScroll);
      rootEl?.removeEventListener("click", onClick);
      window.removeEventListener("cw:game-pause", onGamePause);
      paused = false;
      pendingRevision = false;
      pendingFinalize = false;
      rootEl = null;
      api = null;
      docEl = null;
    },
  };
}

export default createScreen03();