import { copy } from "../copy.js";
import { state } from "../state.js";
import { DeepChrome } from "../mascot.js";
import { addRage } from "../mascot/rage.js";
import { flipOff } from "../mascot/gesture.js";
import { feedElementToJogendar } from "../fx/overload.js";
import { noise, tone } from "../fx/sfx.js";
import { gsap } from "gsap";

const TEAL = "#00e5ff";
const MAGENTA = "#e1007f";
const YELLOW = "#e2f934";

// Rank 8 at the top. Uppercase = white (player), lowercase = black.
const START = [
  "rnbqkb.r",
  "pppp.ppp",
  "..n..n..",
  "....p..Q",
  "..B.P...",
  "........",
  "PPPP.PPP",
  "RNB.K.NR",
];

// Round 2: Smothered Mate in 1 (Ng5-f7#) after Deep Chrome eats the first board.
const ROUND_2 = [
  "...q..rk",
  "ppp...pp",
  "........",
  "......N.",
  "..B.....",
  "........",
  "PPP..PPP",
  "....R.K.",
];

const GLYPH = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
const FILES = "abcdefgh";
const TIME_LIMIT_MS = 45000;
const FAST_MS = 10000; // solve faster than this (or with 0 wrong moves) = bonus challenge
const BUS_SECONDS = 2.8;   // time for the bus to cross (lower = harder)
const BUS_MIN_SECONDS = 1.4; // fastest it can get after failures
const BUS_COVER = 0.55;    // fraction of a square the bus must cover to count (higher = harder)

const isWhite = (p) => p && p === p.toUpperCase();
const isBlack = (p) => p && p === p.toLowerCase();

function createScreen02() {
  let rootEl = null;
  let api = null;
  let board = [];
  let round = 1;
  let selected = null; // { r, c }
  let targets = [];    // legal destinations for the selected piece
  let solved = false;
  let startTs = 0;
  let timerId = 0;
  let wrongCount = 0;
  let puzzleStartTs = 0; // never resets, unlike the 45s timer
  let paused = false;
  let pausedAt = 0;
  let matePending = false;
  let f7DeniedOnce = false;
  let panicWarned = false;
  let deselectTimer = 0;

  function resetBoard(layout = START) {
    board = layout.map((row) => row.split("").map((ch) => (ch === "." ? "" : ch)));
    selected = null;
    targets = [];
  }

  // ---------- move generation (white only, no castling/en passant/promotion) ----------
  function inBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
  }

  function movesFrom(r, c) {
    const piece = board[r][c];
    const type = piece.toLowerCase();
    const out = [];

    const slide = (dirs) => {
      for (const [dr, dc] of dirs) {
        let nr = r + dr;
        let nc = c + dc;
        while (inBounds(nr, nc)) {
          const t = board[nr][nc];
          if (!t) out.push([nr, nc]);
          else {
            if (isBlack(t)) out.push([nr, nc]);
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    };

    const step = (deltas) => {
      for (const [dr, dc] of deltas) {
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        const t = board[nr][nc];
        if (!t || isBlack(t)) out.push([nr, nc]);
      }
    };

    const ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const BISHOP = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

    if (type === "r") slide(ROOK);
    else if (type === "b") slide(BISHOP);
    else if (type === "q") slide([...ROOK, ...BISHOP]);
    else if (type === "n") step([[2, 1], [2, -1], [-2, 1], [-2, -1], [1, 2], [1, -2], [-1, 2], [-1, -2]]);
    else if (type === "k") step([...ROOK, ...BISHOP]);
    else if (type === "p") {
      if (inBounds(r - 1, c) && !board[r - 1][c]) {
        out.push([r - 1, c]);
        if (r === 6 && !board[r - 2][c]) out.push([r - 2, c]);
      }
      for (const dc of [-1, 1]) {
        if (inBounds(r - 1, c + dc) && isBlack(board[r - 1][c + dc])) out.push([r - 1, c + dc]);
      }
    }
    return out;
  }

  // ---------- timer ----------
  function fmt(ms) {
    const total = Math.max(0, ms);
    const m = Math.floor(total / 60000);
    const s = Math.floor((total % 60000) / 1000);
    const cs = Math.floor((total % 1000) / 10);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
  }

  function onGamePause(event) {
    const nextPaused = Boolean(event.detail?.paused);
    if (nextPaused === paused) return;
    if (nextPaused) {
      paused = true;
      pausedAt = performance.now();
    } else {
      const delta = performance.now() - pausedAt;
      startTs += delta;
      puzzleStartTs += delta;
      paused = false;
      pausedAt = 0;
    }
  }

  function tick() {
    if (!rootEl || solved || paused) return;
    let elapsed = performance.now() - startTs;

    if (elapsed > TIME_LIMIT_MS) {
      api?.hit?.(3, "neural latency exceeded");
      api?.failClick?.();
      api?.toast?.("Latency threshold exceeded. Are you even human? -3 HUMANITY.", "danger");
      startTs = performance.now();
      elapsed = 0;
    }

    const el = rootEl.querySelector("[data-timer]");
    if (el) {
      el.textContent = fmt(elapsed);
      el.style.color = elapsed > 25000 ? MAGENTA : YELLOW;
      el.style.textShadow = `0 0 14px ${elapsed > 25000 ? "rgba(225,0,127,0.5)" : "rgba(226,249,52,0.45)"}`;
    }
    if (elapsed > 25000 && !panicWarned) {
      panicWarned = true;
      api?.toast?.("HURRY UP. EVEN A TOASTER WOULD HAVE FOUND MATE BY NOW.", "danger");
      const boardEl = rootEl.querySelector("[data-board]");
      if (boardEl) boardEl.style.transform = "rotate(-1.8deg)";
    }
  }

  // ---------- rendering ----------
  function renderBoard() {
    const grid = rootEl?.querySelector("[data-board]");
    if (!grid) return;

    let html = "";
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        const light = (r + c) % 2 === 0;
        const isSel = selected && selected.r === r && selected.c === c;
        const isTarget = targets.some(([tr, tc]) => tr === r && tc === c);
        let color = "";
        if (p) {
          const t = p.toLowerCase();
          color = isWhite(p) ? TEAL : t === "p" ? "#9aa0ae" : MAGENTA;
        }
        const cls = ["s2-sq", light ? "s2-light" : "s2-dark", isSel ? "is-sel" : "", isTarget ? "is-target" : "", isTarget && p ? "is-capture" : ""]
          .filter(Boolean)
          .join(" ");
        html += `<button type="button" class="${cls}" data-r="${r}" data-c="${c}" aria-label="${FILES[c]}${8 - r}${p ? " " + p : ""}">${
          p ? `<span style="color:${color}">${GLYPH[p.toLowerCase()]}\uFE0E</span>` : ""
        }</button>`;
      }
    }
    grid.innerHTML = html;
  }

  function setLogRow4(text) {
    const el = rootEl?.querySelector("[data-log4]");
    if (!el) return;
    el.textContent = text;
    el.style.color = text === "..." ? TEAL : YELLOW;
  }

  function unlockNext() {
    if (!rootEl) return;
    const next = rootEl.querySelector("[data-next]");
    if (next) next.disabled = false;
    const status = rootEl.querySelector("[data-status]");
    if (status) status.textContent = "HUMANITY CONFIRMED // MATE";
    api?.toast?.("Checkmate. Humanity provisionally confirmed.", "ok");
  }

  // ---------- bonus challenge: moving-bus captcha ----------
    function openBusCaptcha() {
    if (!rootEl) return;
    const sel = new Set();
    let seconds = BUS_SECONDS;
    const ov = document.createElement("div");
    ov.dataset.overload = "ignore";
    ov.style.cssText =
      "position:fixed;inset:0;z-index:9999;background:rgba(5,8,15,0.88);display:flex;align-items:center;justify-content:center;padding:16px;";

    const cellsHtml = Array.from({ length: 9 }, (_, i) =>
      `<button type="button" data-cell="${i}" style="background:transparent;border:1px solid rgba(255,255,255,0.35);cursor:pointer;position:relative;"></button>`
    ).join("");

    ov.innerHTML = `
      <style>
        @keyframes s2-bus { from { left:-75%; } to { left:105%; } }
        .s2-cell-on { outline:3px solid ${TEAL}; outline-offset:-3px; background:rgba(0,229,255,0.18) !important; }
        .s2-cell-on::after { content:"✓"; position:absolute; top:4px; left:4px; width:18px; height:18px; border-radius:50%; background:${TEAL}; color:#00181c; font:700 12px/18px 'JetBrains Mono',monospace; }
        .s2-cell-bad { outline:3px solid ${MAGENTA}; outline-offset:-3px; background:rgba(225,0,127,0.25) !important; }
        .s2-cell-bad::after { content:"✕"; position:absolute; top:4px; left:4px; width:18px; height:18px; border-radius:50%; background:${MAGENTA}; color:#fff; font:700 12px/18px 'JetBrains Mono',monospace; }
      </style>
      <div style="width:min(340px,92vw);background:#171b27;border:1px solid #1d4b55;border-radius:8px;padding:16px;font-family:'JetBrains Mono',monospace;">
        <div style="background:${TEAL};color:#00181c;padding:12px 14px;border-radius:4px;">
          <div style="font-size:11px;letter-spacing:0.08em;">SELECT ALL SQUARES WITH</div>
          <div style="font-size:24px;font-weight:700;">A BUS</div>
        </div>
        <div style="position:relative;margin-top:12px;aspect-ratio:1/1;overflow:hidden;border-radius:4px;background:linear-gradient(#2a3a5c 0 33.3%, #3a3d46 33.3% 66.6%, #2d4a2f 66.6%);">
          <div style="position:absolute;top:50%;left:0;width:100%;height:2px;background:repeating-linear-gradient(90deg,#e2f934 0 14px,transparent 14px 28px);opacity:0.6;"></div>
          <div data-bus style="position:absolute;top:36%;height:28%;width:70%;animation:s2-bus ${seconds}s linear infinite;">
            <div style="position:absolute;inset:0 0 14% 0;background:#f5b800;border-radius:8px 14px 4px 4px;"></div>
            <div style="position:absolute;top:16%;left:6%;right:6%;height:34%;background:repeating-linear-gradient(90deg,#9fd8ff 0 12%,transparent 12% 15%);"></div>
            <div style="position:absolute;bottom:0;left:12%;width:14%;aspect-ratio:1/1;border-radius:50%;background:#111;border:2px solid #555;"></div>
            <div style="position:absolute;bottom:0;right:12%;width:14%;aspect-ratio:1/1;border-radius:50%;background:#111;border:2px solid #555;"></div>
          </div>
          <div style="position:absolute;inset:0;display:grid;grid-template:repeat(3,1fr)/repeat(3,1fr);">${cellsHtml}</div>
        </div>
        <button type="button" data-verify style="width:100%;margin-top:12px;padding:12px;background:${TEAL};color:#00181c;border:0;font:700 13px 'JetBrains Mono',monospace;cursor:pointer;">VERIFY</button>
      </div>
    `;

    const busEl = ov.querySelector("[data-bus]");
    const cellEls = Array.from(ov.querySelectorAll("[data-cell]"));

    // Which squares does the bus cover right now? (reads the live animated position)
    const coveredNow = () => {
      const bus = busEl.getBoundingClientRect();
      const out = new Set();
      cellEls.forEach((el, i) => {
        const cell = el.getBoundingClientRect();
        const ox = Math.min(bus.right, cell.right) - Math.max(bus.left, cell.left);
        const oy = Math.min(bus.bottom, cell.bottom) - Math.max(bus.top, cell.top);
        if (ox > cell.width * BUS_COVER && oy > 0) out.add(i);
      });
      return out;
    };

    // Live colouring: selected + bus present = teal, selected + bus gone = red
    const refresh = () => {
      if (!ov.isConnected) return; // overlay closed or screen unmounted
      const cov = coveredNow();
      cellEls.forEach((el, i) => {
        const picked = sel.has(i);
        el.classList.toggle("s2-cell-on", picked && cov.has(i));
        el.classList.toggle("s2-cell-bad", picked && !cov.has(i));
      });
      requestAnimationFrame(refresh);
    };

    ov.addEventListener("click", (e) => {
      const cell = e.target.closest("[data-cell]");
      if (cell) {
        const i = Number(cell.dataset.cell);
        if (sel.has(i)) sel.delete(i);
        else sel.add(i);
        return;
      }

      if (e.target.closest("[data-verify]")) {
        const cov = coveredNow(); // judged at this exact moment
        const wrong = [...sel].filter((i) => !cov.has(i));
        const missing = [...cov].filter((i) => !sel.has(i));

        if (sel.size > 0 && wrong.length === 0 && missing.length === 0) {
          ov.remove();
          unlockNext();
          return;
        }

        api?.hit?.(2, "failed bus verification");
        api?.failClick?.();
        api?.toast?.(
          wrong.length
            ? "A selected square has no bus in it. -2 HUMANITY."
            : "The bus is still in a square you missed. -2 HUMANITY.",
          "danger"
        );

        // Every failure makes the bus faster
        seconds = Math.max(BUS_MIN_SECONDS, seconds * 0.88);
        busEl.style.animationDuration = `${seconds}s`;
      }
    });

    rootEl.appendChild(ov);
    requestAnimationFrame(refresh);
  }

  function eatBoardAndStartRound2(from, to) {
    if (!rootEl) return;
    board[to.r][to.c] = board[from.r][from.c];
    board[from.r][from.c] = "";
    selected = null;
    targets = [];
    renderBoard();
    setLogRow4("Qxf7#");

    round = 2;
    matePending = true;
    addRage(15);
    DeepChrome.say("NO!! THAT DOES NOT COUNT. YOU DID NOT JUST CHECKMATE ME.", {
      duration: 5200,
      mood: "cracked",
    });

    const boardEl = rootEl.querySelector("[data-board]");
    const status = rootEl.querySelector("[data-status]");
    const mascotEl = document.querySelector(".mascot");
    if (status) status.textContent = "PROCTOR OVERRIDE // REJECTING CHECKMATE...";

    // 1. Deep Chrome grows huge, shakes, and flips you off
    if (boardEl && mascotEl) {
      const rect = boardEl.getBoundingClientRect();
      const size = { width: mascotEl.offsetWidth || 70, height: mascotEl.offsetHeight || 110 };
      const centerX = rect.left + rect.width / 2 - size.width / 2;
      const centerY = rect.top + rect.height / 2 - size.height / 2;
      DeepChrome.lookAt(boardEl, { hold: 2000 });
      gsap.to(mascotEl, {
        left: centerX,
        top: centerY,
        scale: 1.85,
        duration: 0.35,
        ease: "back.out(1.6)",
        overwrite: "auto",
      });
      gsap.fromTo(
        mascotEl,
        { rotation: -6 },
        { rotation: 6, duration: 0.06, delay: 0.3, repeat: 7, yoyo: true, clearProps: "rotation" },
      );
      setTimeout(() => {
        if (rootEl) flipOff(boardEl);
      }, 260);
    }

    // 2. Deep Chrome feeds the chessboard straight to Jogendar!
    setTimeout(() => {
      if (!rootEl) return;
      DeepChrome.say("JOGENDAR! EAT THIS GARBAGE!", { duration: 3600, mood: "cracked" });
      api?.toast?.("DEEP CHROME FED YOUR CHECKMATE TO JOGENDAR.", "danger", 4800);
      if (status) status.textContent = "PROCTOR OVERRIDE // FEEDING BOARD TO JOGENDAR...";
      if (boardEl) {
        feedElementToJogendar(boardEl);
        boardEl.style.opacity = "0";
      }
      noise(0.12, 0.035);
    }, 760);

    // 3. Deep Chrome shrinks back, laughs in your face, and slams down Round 2
    setTimeout(() => {
      if (!rootEl) return;
      resetBoard(ROUND_2);
      renderBoard();
      setLogRow4("...");
      startTs = performance.now();
      panicWarned = false;
      matePending = false;
      if (status) status.textContent = "ROUND 2 // WHITE TO MOVE — SMOTHERED MATE IN 1";

      if (mascotEl) {
        gsap.to(mascotEl, { scale: 1, duration: 0.3, ease: "power2.out" });
        gsap.fromTo(
          mascotEl,
          { y: 0 },
          { y: -12, duration: 0.1, delay: 0.25, repeat: 5, yoyo: true, clearProps: "y" },
        );
      }
      if (boardEl) {
        DeepChrome.roamTo(boardEl, { force: true, duration: 0.35 });
        gsap.fromTo(
          boardEl,
          { scale: 0.65, rotation: 5, opacity: 0 },
          { scale: 1, rotation: 0, opacity: 1, duration: 0.38, ease: "back.out(1.7)", clearProps: "transform,opacity" },
        );
      }
      tone(520, 0.07, "square", 0.02);
      setTimeout(() => tone(680, 0.09, "square", 0.02), 110);
      DeepChrome.say("HAHAHA! GOOD LUCK WITH THIS ONE!", { duration: 4800, mood: "smug" });
    }, 1700);
  }

  function registerMate(from, to) {
    if (!rootEl) return;
    if (round === 1) {
      eatBoardAndStartRound2(from, to);
      return;
    }
    board[to.r][to.c] = board[from.r][from.c];
    board[from.r][from.c] = "";
    selected = null;
    targets = [];
    solved = true;
    renderBoard();
    setLogRow4("Nf7#");

    const solveMs = performance.now() - puzzleStartTs;
    if (wrongCount === 0 || solveMs < FAST_MS) {
      const status = rootEl.querySelector("[data-status]");
      if (status) status.textContent = "ANOMALY DETECTED // ADDITIONAL VERIFICATION";
      api?.toast?.("Solved suspiciously well. Additional verification required.", "warn");
      setTimeout(openBusCaptcha, 900);
    } else {
      unlockNext();
    }
  }

  // ---------- interaction ----------
  function attemptMove(from, to) {
    const isMate =
      round === 1
        ? from.r === 3 && from.c === 7 && to.r === 1 && to.c === 5 // Qh5xf7#
        : from.r === 3 && from.c === 6 && to.r === 1 && to.c === 5; // Ng5-f7#

    if (isMate) {
      if (!f7DeniedOnce) {
        f7DeniedOnce = true;
        selected = null;
        targets = [];
        renderBoard();
        setLogRow4("Qxf7?? (rejected)");
        const boardEl = rootEl?.querySelector("[data-board]");
        if (boardEl) {
          boardEl.style.transition = "transform 0.25s ease";
          boardEl.style.transform = "rotate(180deg)";
          setTimeout(() => {
            if (boardEl.isConnected) boardEl.style.transform = "rotate(1.4deg)";
          }, 950);
        }
        api?.hit?.(1, "premature checkmate");
        api?.failClick?.();
        api?.toast?.("Square f7 is temporarily out of service. Try again. -1 HUMANITY.", "danger");
        return;
      }
      if (matePending) return;
      const boardEl = rootEl?.querySelector("[data-board]");
      if (boardEl) boardEl.style.transform = "";
      matePending = true;
      const finish = () => {
        matePending = false;
        registerMate(from, to);
      };
      const pending = api?.cookie?.show?.(2);
      if (pending?.then) {
        pending.then(finish, finish);
      } else {
        finish();
      }
      return;
    }

    // Legal move, but not mate: board stays as is, player pays for it
    wrongCount++;
    selected = null;
    targets = [];
    renderBoard();
    setLogRow4(["?? (blunder)", "?? (painful)", "?? (why)"][wrongCount % 3]);
    api?.hit?.(2, "not checkmate");
    api?.failClick?.();
    api?.toast?.("THAT IS NOT CHECKMATE. USE YOUR EYES. -2 HUMANITY.", "danger");
  }

  function onBoardClick(e) {
    const sq = e.target.closest("[data-r]");
    if (!sq || solved) return;
    const r = Number(sq.dataset.r);
    const c = Number(sq.dataset.c);
    const p = board[r][c];

    if (selected) {
      if (selected.r === r && selected.c === c) {
        selected = null;
        targets = [];
        renderBoard();
        return;
      }
      if (isWhite(p)) {
        selected = { r, c };
        targets = movesFrom(r, c);
        renderBoard();
        return;
      }
      if (targets.some(([tr, tc]) => tr === r && tc === c)) {
        attemptMove(selected, { r, c });
        return;
      }
      api?.hit?.(1, "illegal move");
      api?.toast?.("Illegal move. Even bots know the rules. -1 HUMANITY.", "warn");
      return;
    }

    if (isWhite(p)) {
      selected = { r, c };
      targets = movesFrom(r, c);
      renderBoard();
      if (deselectTimer) clearTimeout(deselectTimer);
      const heroPiece = round === 1 ? "Q" : "N";
      if (p !== heroPiece) {
        deselectTimer = setTimeout(() => {
          deselectTimer = 0;
          if (!rootEl || solved || !selected || selected.r !== r || selected.c !== c) return;
          selected = null;
          targets = [];
          renderBoard();
          api?.toast?.("That piece refuses to move for you.", "warn");
        }, 900);
      }
    } else if (isBlack(p)) {
      api?.hit?.(1, "touched opponent piece");
      api?.failClick?.();
      api?.toast?.("Hands off Black's pieces. Those belong to Deep Chrome. -1 HUMANITY.", "danger");
    } else {
      api?.toast?.("Select one of your pieces first. Obviously.", "info");
    }
  }

  function onClick(e) {
    const btn = e.target.closest("button");
    if (!btn) return;

    if (btn.matches("[data-back]")) {
      api?.back?.();
      return;
    }
    if (btn.matches("[data-next]")) {
      if (!solved) {
        api?.toast?.("Prove you're human first.", "warn");
        return;
      }
      api?.next?.();
    }
  }

  // ---------- markup ----------
  function markup() {
    const meta = copy.screens?.[2] || {};
    const kicker = meta.kicker || "02 // HUMANITY CHECK";
    const title = meta.title || "PROVE YOU'RE HUMAN.";
    const blurb = meta.blurb || "Checkmate in 1 to continue.";

    const files = FILES.split("").map((f) => `<span>${f}</span>`).join("");
    const ranks = [8, 7, 6, 5, 4, 3, 2, 1].map((n) => `<span>${n}</span>`).join("");

    return `
      <section class="screen screen--wide" aria-labelledby="screen-title-2">
        <style>
          .s2-layout { display:flex; gap:28px; flex-wrap:wrap; align-items:flex-start; margin-top:16px; }
          .s2-boardwrap { flex:0 1 auto; padding:16px; background:#090e19; border:1px solid #1d4b55; border-radius:8px; }
          .s2-boardrow { display:flex; gap:10px; }
          .s2-ranks { display:grid; grid-template-rows:repeat(8, 1fr); font:12px 'JetBrains Mono',monospace; color:${TEAL}; text-align:center; align-items:center; }
          .s2-files { display:grid; grid-template-columns:repeat(8, 1fr); font:12px 'JetBrains Mono',monospace; color:${TEAL}; text-align:center; margin:10px 0 0 22px; }
          .s2-board { display:grid; grid-template-columns:repeat(8, 1fr); width:min(448px, 78vw, calc(100vh - 430px)); min-width:260px; aspect-ratio:1/1; border:1px solid #1d4b55; }
          .s2-sq { position:relative; border:0; padding:0; margin:0; font-size:clamp(20px, 4.2vw, 34px); line-height:1; cursor:pointer; display:flex; align-items:center; justify-content:center; background:transparent; }
          .s2-light { background:#252a36; }
          .s2-dark { background:#0e131e; }
          .s2-sq:hover { outline:1px solid ${TEAL}; outline-offset:-1px; }
          .s2-sq.is-sel { outline:2px solid ${YELLOW}; outline-offset:-2px; background:rgba(226,249,52,0.12); }
          .s2-sq.is-target::after { content:""; position:absolute; width:26%; height:26%; border-radius:50%; background:rgba(0,229,255,0.45); }
          .s2-sq.is-capture::after { width:82%; height:82%; background:transparent; border:2px solid ${MAGENTA}; }
          .s2-caption { font:11px 'JetBrains Mono',monospace; letter-spacing:0.12em; color:#bac9cc; text-align:center; margin-top:12px; }
          .s2-side { flex:1 1 280px; min-width:260px; display:grid; gap:18px; }
          .s2-card { background:#090e19; border:1px solid #1d3a44; border-radius:8px; padding:18px 20px; font-family:'JetBrains Mono',monospace; }
          .s2-label { font-size:11px; letter-spacing:0.12em; color:#bac9cc; }
          .s2-timer { font-size:44px; font-weight:700; letter-spacing:0.04em; margin:10px 0 8px; }
          .s2-log-head { display:flex; justify-content:space-between; font-size:12px; letter-spacing:0.12em; padding-bottom:10px; border-bottom:1px solid #3b494c; }
          .s2-log-row { display:grid; grid-template-columns:44px 1fr 1fr; padding:10px 0; border-bottom:1px solid #1d2432; font-size:14px; color:#dee2f2; }
          .s2-log-row:last-child { border-bottom:0; }
          .s2-log-row .n { color:${TEAL}; }
          .s2-log-row .b { color:#ff8fcb; }
        </style>
        <div class="screen__panel">
          <div class="screen__topline">
            <span class="kicker">${kicker}</span>
            <span class="screen__pct">STEP 02 / 08 // 25%</span>
          </div>
          <div class="progress-rail" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="25">
            <div class="progress-fill" style="width:25%"></div>
          </div>

          <h1 id="screen-title-2" class="screen__title">${title}</h1>
          <p class="screen__blurb">${blurb}</p>

          <div class="s2-layout">
            <div>
              <div class="s2-boardwrap">
                <div class="s2-boardrow">
                  <div class="s2-ranks">${ranks}</div>
                  <div class="s2-board" data-board></div>
                </div>
                <div class="s2-files">${files}</div>
              </div>
              <div class="s2-caption" data-status>WHITE TO MOVE // SELECT DESTINATION SQUARE FOR MATE</div>
            </div>

            <div class="s2-side">
              <div class="s2-card">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <span class="s2-label">NEURAL LATENCY TIMER</span>
                  <span style="width:8px; height:8px; border-radius:50%; background:${YELLOW};"></span>
                </div>
                <div class="s2-timer" data-timer style="color:${YELLOW}; text-shadow:0 0 14px rgba(226,249,52,0.45);">00:00.00</div>
                <div class="s2-label" style="font-size:10px;">THRESHOLD: &lt; 00:45.00</div>
              </div>

              <div class="s2-card">
                <div class="s2-log-head">
                  <span style="color:${TEAL}; font-weight:700;">MOVE LOG</span>
                  <span style="color:#bac9cc; font-size:11px;">ALGEBRAIC</span>
                </div>
                <div class="s2-log-row"><span class="n">1.</span><span>e4</span><span class="b">e5</span></div>
                <div class="s2-log-row"><span class="n">2.</span><span>Qh5</span><span class="b">Nc6</span></div>
                <div class="s2-log-row"><span class="n">3.</span><span>Bc4</span><span class="b">Nf6</span></div>
                <div class="s2-log-row"><span class="n">4.</span><span data-log4 style="color:${TEAL};">...</span><span></span></div>
              </div>
            </div>
          </div>

          <div class="screen__actions" style="margin-top:18px; padding-top:18px; border-top:1px solid #1d2432; display:flex; justify-content:space-between; align-items:center;">
            <button type="button" class="btn btn--ghost" data-back>← BACK</button>
            <button type="button" class="btn btn--primary" data-next disabled>NEXT →</button>
          </div>
        </div>
      </section>
    `;
  }

  return {
    mount(el, screenApi) {
      rootEl = el;
      api = screenApi;
      solved = false;
      round = 1;
      wrongCount = 0;
      matePending = false;
      f7DeniedOnce = false;
      panicWarned = false;
      if (deselectTimer) clearTimeout(deselectTimer);
      deselectTimer = 0;
      paused = false;
      pausedAt = 0;
      resetBoard();
      rootEl.innerHTML = markup();
      renderBoard();

      rootEl.querySelector("[data-board]").addEventListener("click", onBoardClick);
      rootEl.addEventListener("click", onClick);
      window.addEventListener("cw:game-pause", onGamePause);

      startTs = performance.now();
      puzzleStartTs = performance.now();
      timerId = setInterval(tick, 50);
    },

    unmount() {
      clearInterval(timerId);
      if (deselectTimer) clearTimeout(deselectTimer);
      deselectTimer = 0;
      rootEl?.querySelector("[data-board]")?.removeEventListener("click", onBoardClick);
      rootEl?.removeEventListener("click", onClick);
      window.removeEventListener("cw:game-pause", onGamePause);
      matePending = false;
      paused = false;
      rootEl = null;
      api = null;
    },
  };
}

export default createScreen02();