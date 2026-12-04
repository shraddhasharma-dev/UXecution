import { copy } from "../copy.js";
import { state } from "../state.js";

// 26 letters + underscore, split like the mockup (16 / 11)
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ_".split("");
const ROW_SIZES = [16, 11];


const TEAL = "#00e5ff";
const MAGENTA = "#e1007f";
const YELLOW = "#e2f934";

function createScreen01() {
  let rootEl = null;
  let api = null;
  let canvas = null;
  let ctx = null;
  let rafId = 0;
  let lastTime = 0;

  const W = 900;
  const H = 420;
  const MAX_NAME = 16;
  const SPEED_GAIN = 1.4;      // increase in ball speed per brick hit
  const MAX_BALL_SPEED = 800; 
  const BRICK_COOLDOWN = 2; // seconds before a brick can type again

  let lastHitBrick = null;
  let paddle = { x: W / 2 - 64, y: H - 28, w: 128, h: 12, speed: 520 };
  let ball = { x: W / 2, y: H - 44, r: 8, vx: 210, vy: -250, stuck: true };
  let bricks = [];
  let keys = { left: false, right: false };
  let particles = [];

  function initBricks() {
    bricks = [];
    const stepX = 54;
    const bw = 46;
    const bh = 40;
    const rowY = [38, 88]; // center y of each row
    let idx = 0;

    ROW_SIZES.forEach((count, r) => {
      const startX = (W - count * stepX) / 2 + stepX / 2;
      for (let c = 0; c < count; c++) {
        const label = LETTERS[idx];
        bricks.push({
          cx: startX + c * stepX,
          cy: rowY[r],
          x: startX + c * stepX - bw / 2,
          y: rowY[r] - bh / 2,
          w: bw,
          h: bh,
          label,
          color: idx % 3 === 1 ? MAGENTA : TEAL,
          cooldown: 0,
        });
        idx++;
      }
    });
  }

  function resetBall() {
    ball.stuck = true;
    ball.x = paddle.x + paddle.w / 2;
    ball.y = paddle.y - ball.r - 2;
    ball.vx = (Math.random() > 0.5 ? 1 : -1) * (190 + Math.random() * 50);
    ball.vy = -250;
    lastHitBrick = null;
  }

  function launchBall() {
    if (!ball.stuck) return;
    ball.stuck = false;
  }

  function spawnParticles(x, y, color) {
    for (let i = 0; i < 8; i++) {
      particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 200,
        vy: (Math.random() - 0.5) * 200,
        life: 0.35,
        color,
      });
    }
  }

  function syncNameUi() {
    if (!rootEl) return;
    const nameEl = rootEl.querySelector("[data-name-text]");
    const statusEl = rootEl.querySelector("[data-name-status]");
    const submitBtn = rootEl.querySelector("[data-submit-name]");
    const name = state.playerName || "";

    if (nameEl) nameEl.textContent = name;
    if (statusEl) {
      const ready = name.trim().length >= 2;
      statusEl.textContent = ready ? "SYNC READY" : "AWAITING INPUT";
      statusEl.style.color = ready ? YELLOW : "#849396";
    }
    if (submitBtn) submitBtn.disabled = name.trim().length < 2;
  }

  function applyBrickHit(brick) {
    let name = state.playerName || "";
    if (name.length < MAX_NAME) name += brick.label;
    state.playerName = name;
    syncNameUi();
    api?.logMove?.(`N${brick.label.toLowerCase()}`);
  }

  function update(dt) {
    if (keys.left) paddle.x -= paddle.speed * dt;
    if (keys.right) paddle.x += paddle.speed * dt;
    paddle.x = Math.max(8, Math.min(W - paddle.w - 8, paddle.x));

    for (const b of bricks) {
      if (b.cooldown > 0) b.cooldown = Math.max(0, b.cooldown - dt);
    }

    particles = particles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      return p.life > 0;
    });

    if (ball.stuck) {
      ball.x = paddle.x + paddle.w / 2;
      ball.y = paddle.y - ball.r - 2;
      return;
    }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Walls
    if (ball.x - ball.r < 0) {
      ball.x = ball.r;
      ball.vx = Math.abs(ball.vx);
    } else if (ball.x + ball.r > W) {
      ball.x = W - ball.r;
      ball.vx = -Math.abs(ball.vx);
    }
    if (ball.y - ball.r < 0) {
      ball.y = ball.r;
      ball.vy = Math.abs(ball.vy);
    }

    // Paddle
    if (
      ball.vy > 0 &&
      ball.y + ball.r >= paddle.y &&
      ball.y - ball.r <= paddle.y + paddle.h &&
      ball.x >= paddle.x - ball.r &&
      ball.x <= paddle.x + paddle.w + ball.r
    ) {
      const hitPos = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
      const speed = Math.hypot(ball.vx, ball.vy);
      const angle = hitPos * (Math.PI / 3);
      ball.vx = speed * Math.sin(angle);
      ball.vy = -Math.abs(speed * Math.cos(angle));
      ball.y = paddle.y - ball.r - 1;
      lastHitBrick = null;
    }

        // Bricks
    for (const b of bricks) {
      if (
        ball.x + ball.r > b.x &&
        ball.x - ball.r < b.x + b.w &&
        ball.y + ball.r > b.y &&
        ball.y - ball.r < b.y + b.h
      ) {
        const oL = ball.x + ball.r - b.x;
        const oR = b.x + b.w - (ball.x - ball.r);
        const oT = ball.y + ball.r - b.y;
        const oB = b.y + b.h - (ball.y - ball.r);
        const m = Math.min(oL, oR, oT, oB);

        // Every brick is solid: bounce and push the ball out of it
        if (m === oL) { ball.vx = -Math.abs(ball.vx); ball.x = b.x - ball.r; }
        else if (m === oR) { ball.vx = Math.abs(ball.vx); ball.x = b.x + b.w + ball.r; }
        else if (m === oT) { ball.vy = -Math.abs(ball.vy); ball.y = b.y - ball.r; }
        else { ball.vy = Math.abs(ball.vy); ball.y = b.y + b.h + ball.r; }

        // Only types a letter if cooled down AND not the same brick as last time
        if (b.cooldown <= 0 && b !== lastHitBrick) {
          b.cooldown = BRICK_COOLDOWN;
          lastHitBrick = b;
          spawnParticles(b.cx, b.cy, b.color);
          applyBrickHit(b);

          // Escalating speed: +3% per registered hit
          const sp = Math.hypot(ball.vx, ball.vy);
          const k = Math.min(sp * SPEED_GAIN, MAX_BALL_SPEED) / sp;
          ball.vx *= k;
          ball.vy *= k;
        }
        break; // one brick per frame, the ball always turns back
      }
    }

    // Missed
    if (ball.y - ball.r > H) {
      api?.hit?.(5, "dropped biometric ball");
      api?.failClick?.();
      api?.toast?.("Ball dropped. -5 HUMANITY. Your coordination is noted.", "danger");
      resetBall();
    }
  }

  function hexPath(cx, cy, w, h) {
    // pointy left/right hexagon, like the mockup
    const hw = w / 2;
    const hh = h / 2;
    const inset = w * 0.22;
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy);
    ctx.lineTo(cx - hw + inset, cy - hh);
    ctx.lineTo(cx + hw - inset, cy - hh);
    ctx.lineTo(cx + hw, cy);
    ctx.lineTo(cx + hw - inset, cy + hh);
    ctx.lineTo(cx - hw + inset, cy + hh);
    ctx.closePath();
  }

  function draw() {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);

    // Grid
    ctx.strokeStyle = "rgba(0, 229, 255, 0.05)";
    ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Hex bricks
    ctx.font = "700 14px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (const b of bricks) {
      const cooling = b.cooldown > 0;
      const isMagenta = b.color === MAGENTA;
      hexPath(b.cx, b.cy, b.w, b.h);
      ctx.fillStyle = cooling
        ? "rgba(23, 27, 39, 0.5)"
        : isMagenta
        ? "rgba(225, 0, 127, 0.28)"
        : "rgba(0, 229, 255, 0.16)";
      ctx.fill();
      ctx.strokeStyle = cooling ? "rgba(132, 147, 150, 0.25)" : b.color;
      ctx.lineWidth = 1;
      ctx.globalAlpha = cooling ? 1 : 0.55;
      ctx.stroke();
      ctx.globalAlpha = 1;

      ctx.fillStyle = cooling
        ? "rgba(222, 226, 242, 0.25)"
        : isMagenta
        ? "#ff8fcb"
        : "#7df3ff";
      ctx.fillText(b.label, b.cx, b.cy + 1);
    }

    // Particles
    for (const p of particles) {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = Math.max(0, p.life / 0.35);
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    // Paddle (rounded)
    ctx.fillStyle = TEAL;
    ctx.beginPath();
    ctx.roundRect(paddle.x, paddle.y, paddle.w, paddle.h, 6);
    ctx.fill();

    // Ball
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fillStyle = TEAL;
    ctx.fill();

    if (ball.stuck) {
      ctx.fillStyle = "rgba(222, 226, 242, 0.6)";
      ctx.font = "500 12px 'JetBrains Mono', monospace";
      ctx.fillText("CLICK CANVAS, PRESS SPACE OR HIT LAUNCH", W / 2, H / 2 + 40);
    }
  }

  function loop(ts) {
    if (!lastTime) lastTime = ts;
    const dt = Math.min(0.033, (ts - lastTime) / 1000);
    lastTime = ts;
    update(dt);
    draw();
    rafId = requestAnimationFrame(loop);
  }

  function onPointerMove(e) {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    const mx = (e.clientX - rect.left) * scaleX;
    paddle.x = Math.max(8, Math.min(W - paddle.w - 8, mx - paddle.w / 2));
  }

  function onKeyDown(e) {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = true;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = true;
    if (e.key === " " && ball.stuck) {
      e.preventDefault();
      launchBall();
    }
  }

  function onKeyUp(e) {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
  }

  function onClick(e) {
    const btn = e.target.closest("button");
    if (!btn) return;

    if (btn.matches("[data-launch]")) {
      launchBall();
      return;
    }

    if (btn.matches("[data-delete-letter]")) {
      state.playerName = (state.playerName || "").slice(0, -1);
      syncNameUi();
      return;
    }

    if (btn.matches("[data-clear-name]")) {
      state.playerName = "";
      syncNameUi();
      api?.toast?.("Designation purged. Kinetic progress reset.", "warn");
      return;
    }

    if (btn.matches("[data-submit-name]")) {
      const name = (state.playerName || "").trim();
      if (name.length < 2) {
        api?.hit?.(4, "premature designation submit");
        api?.toast?.("Minimum 2 characters required. Kinetic effort mandatory.", "warn");
        return;
      }
      api?.toast?.(`Designation "${name}" registered. Proceeding to humanity check.`, "ok");
      api?.next?.();
    }
  }

  function markup() {
    const meta = copy.screens[1];
    const btnBase =
      "font-family:'JetBrains Mono',monospace; font-size:13px; padding:12px 18px; cursor:pointer; background:transparent;";
    return `
      <section class="screen screen--wide" aria-labelledby="screen-title-1">
        <style>
          @keyframes s1-blink { 0%,49% {opacity:1} 50%,100% {opacity:0} }
        </style>
        <div class="screen__panel">
          <div class="screen__topline">
            <span class="kicker">${meta.kicker}</span>
            <span class="screen__pct">STEP 01 / 08 // 13%</span>
          </div>
          <div class="progress-rail" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="13">
            <div class="progress-fill" style="width:13%"></div>
          </div>

          <h1 id="screen-title-1" class="screen__title">${meta.title}</h1>
          <p class="screen__blurb">${meta.blurb}</p>

          <div style="display:grid; gap:12px; margin-top:12px;">
            <!-- Designation bar -->
            <div style="display:flex; align-items:center; justify-content:space-between; padding:12px 18px; background:#090e19; border:1px solid #3b494c; font-family:'JetBrains Mono',monospace;">
              <div style="display:flex; align-items:center; gap:10px; min-width:0;">
                <span style="font-size:12px; color:#bac9cc; letter-spacing:0.12em; white-space:nowrap;">DESIGNATION //</span>
                <span data-name-text style="font-size:22px; font-weight:700; color:${TEAL}; letter-spacing:0.12em; word-break:break-all;"></span>
                <span style="display:inline-block; width:12px; height:22px; background:${TEAL}; animation:s1-blink 1s steps(1) infinite;"></span>
              </div>
              <span data-name-status style="font-size:12px; letter-spacing:0.1em; color:#849396; white-space:nowrap;">AWAITING INPUT</span>
            </div>

            <!-- Game: scales with viewport height so everything stays on screen -->
            <div style="background:#090e19; border:1px solid #1d4b55; padding:0; width:100%; max-width:min(100%, calc((100vh - 470px) * 2.14)); min-width:480px; margin:0 auto;">
              <canvas
                data-breakout
                width="${W}"
                height="${H}"
                style="width:100%; height:auto; display:block; cursor:crosshair;"
              ></canvas>
            </div>
          </div>

          <div class="screen__actions" style="margin-top:14px; display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
            <button type="button" data-launch style="${btnBase} background:${TEAL}; color:#00181c; border:1px solid ${TEAL}; font-weight:700;">▷ Launch</button>
            <button type="button" data-delete-letter style="${btnBase} color:${TEAL}; border:1px solid #1d4b55;">⌫ Delete 1 letter</button>
            <button type="button" data-clear-name style="${btnBase} color:#ff8fcb; border:1px solid ${MAGENTA};">🗑 Erase ALL</button>
            <button type="button" class="btn btn--primary" data-submit-name disabled style="margin-left:auto;">Continue →</button>
          </div>
        </div>
      </section>
    `;
  }

  return {
    mount(el, screenApi) {
      rootEl = el;
      api = screenApi;
      rootEl.innerHTML = markup();
      canvas = rootEl.querySelector("[data-breakout]");
      ctx = canvas.getContext("2d");

      initBricks();
      resetBall();
      syncNameUi();

      canvas.addEventListener("pointermove", onPointerMove);
      canvas.addEventListener("click", launchBall);
      rootEl.addEventListener("click", onClick);
      window.addEventListener("keydown", onKeyDown);
      window.addEventListener("keyup", onKeyUp);

      lastTime = 0;
      rafId = requestAnimationFrame(loop);
    },

    unmount() {
      cancelAnimationFrame(rafId);
      canvas?.removeEventListener("pointermove", onPointerMove);
      canvas?.removeEventListener("click", launchBall);
      rootEl?.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      rootEl = null;
      api = null;
      canvas = null;
      ctx = null;
    },
  };
}

export default createScreen01();