import Matter from "matter-js";
import { gsap } from "gsap";
import { copy, fill, pick } from "../copy.js";
import { DeepChrome } from "../mascot.js";
import { hit, toast } from "../hud.js";
import { prefersReducedMotion } from "./text.js";
import { bodyFromElement } from "./physics.js";

/**
 * CONSENT CATAPULT
 *
 * A Matter.js slingshot: drag the Like button back from its elastic anchor,
 * release, and hit the sliding rook sensor. The overlay owns its own engine and
 * tears it down on close, so nothing keeps simulating after unmount.
 *
 * Two appearances:
 *  - screen 3: after 3 misses the game freezes; the real way out is holding the target.
 *  - screen 5 (options.screen === 5): same freeze, but holding the target does nothing.
 *    The real way out is silence: no click or keypress for IDLE_EXIT_MS.
 */

const { Engine, Composite, Bodies, Body, Constraint, Events } = Matter;
const FIXED_STEP = 1000 / 60;
const MAX_BODIES = 18;

let active = null;

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const rand = (min, max) => min + Math.random() * (max - min);

function chatBurst(host, lines, anchor) {
  const burst = document.createElement("div");
  burst.className = "cw-catapult__chat";
  const rect = anchor?.getBoundingClientRect?.();
  const hostRect = host.getBoundingClientRect();
  burst.style.left = `${clamp((rect?.left ?? hostRect.left + 40) - hostRect.left, 8, hostRect.width - 220)}px`;
  burst.style.top = `${clamp((rect?.top ?? hostRect.top + 40) - hostRect.top - 34, 8, hostRect.height - 110)}px`;
  burst.innerHTML = lines
    .slice(0, 3)
    .map((line, index) => `<span style="--i:${index}">${line}</span>`)
    .join("");
  host.appendChild(burst);
  window.setTimeout(() => burst.remove(), 2200);
}

function aimLine(svg) {
  return svg?.querySelector("[data-catapult-aim-line]");
}

export function openCatapult(options = {}) {
  if (active) return active.promise;
  if (typeof document === "undefined") return Promise.resolve({ skipped: true });

  const root = document.getElementById("catapult-root") || document.body;
  const silenceMode = options.screen === 5; // second appearance: silence is the way out

  const el = document.createElement("div");
  el.className = "cw-catapult";
  el.dataset.cwUi = "catapult";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-labelledby", "cw-catapult-title");
  el.innerHTML = `
    <div class="cw-catapult__backdrop" aria-hidden="true"></div>
    <div class="cw-catapult__panel">
      <div class="cw-catapult__head">
        <div>
          <div class="cw-catapult__kicker">${copy.catapult.kicker}</div>
          <h2 class="cw-catapult__title" id="cw-catapult-title">${copy.catapult.title}</h2>
        </div>
        <div class="cw-catapult__stats">
          <span>MISSES <b data-catapult-misses>0</b></span>
          <span>SHOTS <b data-catapult-shots>0</b></span>
        </div>
      </div>
      <p class="cw-catapult__body">
        ${options.small ? copy.catapult.body5 : copy.catapult.body3}
      </p>
      <div class="cw-catapult__stage" data-catapult-stage data-overload="ignore">
        <div class="cw-catapult__rail" data-catapult-rail>
          <div class="cw-catapult__target${options.small ? " is-small" : ""}" data-catapult-target>
            <span class="cw-catapult__rook">◎</span>
            <span>${options.targetLabel || copy.catapult.target3}</span>
          </div>
        </div>
        <svg class="cw-catapult__aim" data-catapult-aim style="display:none" aria-hidden="true">
          <line data-catapult-aim-line stroke="rgba(226,249,52,0.75)" stroke-width="2" stroke-dasharray="3 9" />
        </svg>
        <svg class="cw-catapult__spring" data-catapult-spring aria-hidden="true">
          <line data-catapult-spring-line stroke="rgba(0,229,255,0.6)" stroke-width="2" stroke-dasharray="2 5" />
        </svg>
        <div class="cw-catapult__anchor" data-catapult-anchor aria-hidden="true"></div>
        <button type="button" class="cw-catapult__like" data-catapult-like aria-label="Like button. Drag back and release to launch.">
          <span>${copy.catapult.like}</span>
        </button>
        <div class="cw-catapult__hitline" data-catapult-hitline hidden></div>
      </div>
      <div class="cw-catapult__foot">
        <span class="cw-catapult__instruction">${copy.catapult.instruction}</span>
        <div class="cw-catapult__buttons">
          <button type="button" class="cw-catapult__btn" data-catapult-reset>${copy.catapult.reset}</button>
          <button type="button" class="cw-catapult__btn cw-catapult__btn--skip" data-catapult-skip hidden>${copy.catapult.skip}</button>
        </div>
      </div>
      <div class="cw-catapult__note" data-catapult-note>${copy.catapult.instruction}</div>
      <div class="cw-catapult__aimnote" data-catapult-aimnote hidden>${copy.catapult.aim}</div>
      <div class="cw-catapult__skipnote" data-catapult-skipnote hidden>${copy.catapult.skipNote}</div>
      <div class="cw-catapult__secret" data-catapult-secret style="font-size:10px;opacity:0.18;margin-top:4px;text-align:right;user-select:none;" hidden>psst: the actual way out is just holding the Agree button</div>
    </div>`;

  root.appendChild(el);

  const stage = el.querySelector("[data-catapult-stage]");
  const rail = el.querySelector("[data-catapult-rail]");
  const targetEl = el.querySelector("[data-catapult-target]");
  const likeEl = el.querySelector("[data-catapult-like]");
  const anchorEl = el.querySelector("[data-catapult-anchor]");
  const aimSvg = el.querySelector("[data-catapult-aim]");
  const aim = aimLine(aimSvg);
  const spring = el.querySelector("[data-catapult-spring-line]");
  const hitline = el.querySelector("[data-catapult-hitline]");
  const missEl = el.querySelector("[data-catapult-misses]");
  const shotEl = el.querySelector("[data-catapult-shots]");
  const resetBtn = el.querySelector("[data-catapult-reset]");
  const skipBtn = el.querySelector("[data-catapult-skip]");
  const aimNote = el.querySelector("[data-catapult-aimnote]");
  const skipNote = el.querySelector("[data-catapult-skipnote]");
  const noteEl = el.querySelector("[data-catapult-note]");
  const secretEl = el.querySelector("[data-catapult-secret]");

  // Screen 5 gets a different (cryptic) secret, since holding the target does nothing there
  if (silenceMode && secretEl) {
    secretEl.textContent = copy.catapult.silenceSecret ?? "psst: stop trying.";
  }

  const engine = Engine.create({ enableSleeping: false });
  engine.gravity.y = 1;
  engine.gravity.scale = 0.001;

  let width = Math.max(320, stage.clientWidth);
  let height = Math.max(280, stage.clientHeight);
  let anchor = { x: clamp(width * 0.24, 110, width * 0.42), y: height - 96 };
  let walls = [];
  let cookieBody = null;
  let targetBody = null;
  let likeBody = null;
  let springConstraint = null;
  let targetTween = null;
  let targetScale = 1;
  let misses = 0;
  let shots = 0;
  let running = true;
  let rafId = 0;
  let lastTs = 0;
  let accumulator = 0;
  let dragging = null;
  let flight = null;
  let resetTimer = 0;
  let hitDone = false;
  let pendingHit = false;
  let closing = false;
  let frozen = false;
  let bodyCount = 0;
  let holdRaf = 0;
  let holdStart = 0;
  const HOLD_MS = 1400;
  const IDLE_HINT_MS = 6000;  // screen 5: Proctor nudges after this much silence
  const IDLE_EXIT_MS = 12000; // screen 5: silence this long counts as consent
  let lastActivity = performance.now();
  let idleHinted = false;
  let idleTimer = 0;
  let resetTween = null;
  let likeTween = null;

  let resolvePromise = null;
  const promise = new Promise((resolve) => {
    resolvePromise = resolve;
  });

  const stagePoint = (clientX, clientY) => {
    const rect = stage.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const addBody = (body) => {
    if (bodyCount >= MAX_BODIES) return false;
    Composite.add(engine.world, body);
    bodyCount += 1;
    return true;
  };

  const removeBody = (body) => {
    if (!body) return;
    Composite.remove(engine.world, body);
    bodyCount = Math.max(0, bodyCount - 1);
  };

  function buildWorld() {
    walls.forEach(removeBody);
    walls = [];
    const wallOpts = { isStatic: true, friction: 0.18, restitution: 0.62, label: "wall" };
    walls = [
      Bodies.rectangle(width / 2, -60, width + 160, 40, wallOpts),
      Bodies.rectangle(width / 2, height + 20, width + 160, 40, wallOpts),
      Bodies.rectangle(-20, height / 2, 40, height * 2, wallOpts),
      Bodies.rectangle(width + 20, height / 2, 40, height * 2, wallOpts),
    ];
    walls.forEach(addBody);

    if (likeBody) removeBody(likeBody);
    likeBody = Bodies.circle(anchor.x, anchor.y, 29, {
      label: "like",
      restitution: 0.66,
      friction: 0.08,
      frictionAir: 0.006,
      density: 0.0022,
      angularVelocity: 0,
    });
    Body.setStatic(likeBody, true);
    addBody(likeBody);

    if (springConstraint) Composite.remove(engine.world, springConstraint);
    springConstraint = Constraint.create({
      pointA: { ...anchor },
      bodyB: likeBody,
      pointB: { x: 0, y: 0 },
      stiffness: 0.04,
      damping: 0.004,
      length: 0,
    });
    Composite.add(engine.world, springConstraint);

    if (targetBody) removeBody(targetBody);
    const targetRect = targetEl.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    targetBody = Bodies.rectangle(
      targetRect.left - stageRect.left + targetRect.width / 2,
      targetRect.top - stageRect.top + targetRect.height / 2,
      targetRect.width,
      targetRect.height,
      { isStatic: true, isSensor: true, label: "target" },
    );
    addBody(targetBody);
  }

  function syncTargetBody() {
    if (!targetBody || !targetEl) return;
    const rect = targetEl.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    Body.setPosition(targetBody, {
      x: rect.left - stageRect.left + rect.width / 2,
      y: rect.top - stageRect.top + rect.height / 2,
    });
  }

  function ensureCookieObstacle() {
    const cookie = document.querySelector(".cw-cookie");
    if (!cookie) {
      if (cookieBody) {
        removeBody(cookieBody);
        cookieBody = null;
      }
      return;
    }
    const rect = cookie.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    const intersects =
      rect.right > stageRect.left &&
      rect.left < stageRect.right &&
      rect.bottom > stageRect.top &&
      rect.top < stageRect.bottom;
    if (!intersects) {
      if (cookieBody) {
        removeBody(cookieBody);
        cookieBody = null;
      }
      return;
    }

    const w = clamp(rect.width, 80, width * 0.82);
    const h = 16;
    if (!cookieBody) {
      cookieBody = Bodies.rectangle(rect.left + rect.width / 2, rect.top + rect.height / 2, w, h, {
        isStatic: true,
        restitution: 0.8,
        friction: 0.05,
        label: "cookie",
      });
      addBody(cookieBody);
    }
    Body.setPosition(cookieBody, {
      x: clamp(rect.left - stageRect.left + rect.width / 2, w / 2, width - w / 2),
      y: clamp(rect.top - stageRect.top + rect.height / 2, h / 2, height - h / 2),
    });
  }

  function syncLike() {
    if (!likeBody || !likeEl) return;
    if (!likeEl.__cwPhysId) {
      const w = likeEl.offsetWidth || 76;
      const h = likeEl.offsetHeight || 76;
      likeEl.style.transform = `translate3d(${(likeBody.position.x - w / 2).toFixed(1)}px, ${
        likeBody.position.y - h / 2
      }px, 0) rotate(${likeBody.angle.toFixed(3)}rad)`;
      likeEl.classList.toggle("is-flying", Boolean(flight));
    }

    if (spring) {
      const showSpring = !likeEl.__cwPhysId && (Boolean(dragging) || (!flight && !hitDone));
      spring.parentElement.style.opacity = showSpring ? "0.85" : "0";
      spring.setAttribute("x1", String(anchor.x));
      spring.setAttribute("y1", String(anchor.y));
      spring.setAttribute("x2", String(likeBody.position.x));
      spring.setAttribute("y2", String(likeBody.position.y));
    }
  }

  function updateAim() {
    if (!aim || aimSvg.style.display === "none" || !targetBody || !likeBody) return;
    const target = targetBody.position;
    aim.setAttribute("x1", String(anchor.x));
    aim.setAttribute("y1", String(anchor.y));
    aim.setAttribute("x2", String(target.x));
    aim.setAttribute("y2", String(target.y));
  }

  function applyFanWind() {
    const fan = document.querySelector("[data-fan]");
    if (!fan || !likeBody || !flight) return;
    const rect = fan.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();
    const fx = rect.left - stageRect.left + rect.width / 2;
    const fy = rect.top - stageRect.top + rect.height / 2;
    const dx = likeBody.position.x - fx;
    const dy = likeBody.position.y - fy;
    const dist = Math.hypot(dx, dy);
    if (dist < 1 || dist > 420) return;
    const force = 0.0016 * (1 - dist / 420) * Math.max(likeBody.mass, 0.4);
    Body.applyForce(likeBody, likeBody.position, {
      x: (dx / dist) * force,
      y: (dy / dist) * force - force * 0.18,
    });
  }

  // ---------- screen 5: silence is consent ----------
  function markActive() {
    lastActivity = performance.now();
    idleHinted = false;
  }

  function idleTick() {
    if (closing || hitDone || !silenceMode || misses < 3) return;
    const idle = performance.now() - lastActivity;
    if (idle >= IDLE_EXIT_MS) {
      finishSilence();
    } else if (idle >= IDLE_HINT_MS && !idleHinted) {
      idleHinted = true;
      DeepChrome.say(copy.catapult.silenceHint ?? "Awaiting your response...", { duration: 2800, mood: "smug" });
    }
  }

  function finishSilence() {
    if (hitDone || closing) return;
    hitDone = true;
    flight && (flight.ended = true);
    targetTween?.pause();
    const line = copy.catapult.silenceLine ?? "No response recorded. Silence is consent. Deleting.";
    chatBurst(el, copy.catapult.hitChat, targetEl);
    DeepChrome.say(line, { duration: 3600, mood: "smug" });
    toast(line, "ok", 3200);
    close("silence", { callHit: true, delay: prefersReducedMotion() ? 180 : 720 });
  }

  function setMissUi() {
    if (missEl) missEl.textContent = String(misses);
    if (shotEl) shotEl.textContent = String(shots);
    if (misses >= 3) {
      aimSvg.style.display = "block";
      aimNote.hidden = false;
      if (secretEl) secretEl.hidden = false;
      // Screen 5: the target never becomes clickable, so holding it can't be the way out
      if (targetEl && !silenceMode) {
        targetEl.style.pointerEvents = "auto";
        targetEl.style.cursor = "pointer";
        targetEl.style.position = "relative";
        targetEl.style.zIndex = "6";
      }
      // Screen 5: the idle clock starts the moment the game freezes
      if (misses === 3) markActive();
    }
    if (misses >= 5 && targetScale < 1.2) {
      targetScale = 1.2;
      gsap.to(targetEl, { scale: 1.2, duration: prefersReducedMotion() ? 0 : 0.3 });
      if (targetBody) Body.scale(targetBody, 1.2, 1.2);
      toast(copy.catapult.bigger, "yellow", 3200);
    }
    if (misses >= 10) {
      skipBtn.hidden = false;
      skipNote.hidden = false;
    }
  }

  function endShot(didHit) {
    if (!flight || flight.ended) return;
    flight.ended = true;
    targetTween?.pause();
    if (!didHit) {
      misses += 1;
      setMissUi();
      chatBurst(el, copy.catapult.jeers, targetEl);
      DeepChrome.say(pick(copy.catapult.missLines), { duration: 3200, mood: "smug" });
      if (misses % 3 === 0) hit(1, "catapult miss");
      if (misses >= 3) {
        frozen = true;
        running = false;
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        return;
      }
    }
    resetTimer = window.setTimeout(resetShot, prefersReducedMotion() ? 260 : 760);
  }

  function finishHit() {
    if (hitDone || closing) return;
    hitDone = true;
    flight && (flight.ended = true);
    targetTween?.pause();
    targetEl.classList.add("is-hit");
    const clauses = options.clauses ?? copy.catapult.clauses ?? 47;
    const line = fill(copy.catapult.hitLine, { n: clauses });
    if (hitline) {
      hitline.hidden = false;
      hitline.textContent = line;
    }
    chatBurst(el, copy.catapult.hitChat, targetEl);
    DeepChrome.say(line, { duration: 3600, mood: "smug" });
    toast(line, "ok", 3200);
    close("hit", { callHit: true, delay: prefersReducedMotion() ? 180 : 720 });
  }

  function resetShot() {
    if (closing || !likeBody) return;
    if (resetTimer) window.clearTimeout(resetTimer);
    resetTimer = 0;
    flight = null;
    hitDone = false;
    dragging = null;
    Body.setStatic(likeBody, true);
    Body.setPosition(likeBody, anchor);
    Body.setVelocity(likeBody, { x: 0, y: 0 });
    Body.setAngularVelocity(likeBody, 0);
    Body.setAngle(likeBody, 0);
    if (springConstraint) springConstraint.stiffness = 0.04;
    targetTween?.resume();
    hitline.hidden = true;
    targetEl.classList.remove("is-hit");
    likeEl.classList.remove("is-flying");
    syncLike();
  }

  function launch() {
    if (!dragging || !likeBody || flight || hitDone) return;
    const pos = { ...likeBody.position };
    const dx = anchor.x - pos.x;
    const dy = anchor.y - pos.y;
    const dist = Math.hypot(dx, dy);
    dragging = null;
    if (dist < 16) {
      Body.setPosition(likeBody, anchor);
      Body.setVelocity(likeBody, { x: 0, y: 0 });
      return;
    }

    Body.setStatic(likeBody, false);
    if (springConstraint) springConstraint.stiffness = 0;
    Body.setPosition(likeBody, pos);
    Body.setVelocity(likeBody, {
      x: clamp(dx * 0.21, -32, 32),
      y: clamp(dy * 0.21, -32, 32),
    });
    Body.setAngularVelocity(likeBody, rand(-0.12, 0.12));
    shots += 1;
    if (shotEl) shotEl.textContent = String(shots);
    flight = { startedAt: performance.now(), slowFrames: 0, hit: false, ended: false };
    targetTween?.pause();
    likeEl.classList.add("is-flying");
  }

  function onPointerDown(event) {
    if (flight || hitDone || closing || frozen) return;
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault();
    try {
      likeEl.setPointerCapture?.(event.pointerId);
    } catch {
      // Older browsers can reject capture; pointermove still works while over the button.
    }
    dragging = { id: event.pointerId };
    Body.setStatic(likeBody, true);
    Body.setVelocity(likeBody, { x: 0, y: 0 });
  }

  function onPointerMove(event) {
    if (!dragging || dragging.id !== event.pointerId || !likeBody) return;
    event.preventDefault();
    const point = stagePoint(event.clientX, event.clientY);
    const dx = point.x - anchor.x;
    const dy = point.y - anchor.y;
    const dist = Math.hypot(dx, dy);
    const maxDrag = 190;
    const scale = dist > maxDrag ? maxDrag / dist : 1;
    const x = clamp(anchor.x + dx * scale, -40, width - 24);
    const y = clamp(anchor.y + dy * scale, 24, height + 40);
    Body.setPosition(likeBody, { x, y });
    Body.setVelocity(likeBody, { x: 0, y: 0 });
  }

  function onPointerUp(event) {
    if (!dragging || dragging.id !== event.pointerId) return;
    launch();
  }

  function cancelTargetHold() {
    if (holdRaf) window.cancelAnimationFrame(holdRaf);
    holdRaf = 0;
    holdStart = 0;
    if (targetEl) targetEl.style.backgroundImage = "";
  }

  function onTargetDown(event) {
    if (silenceMode) return; // screen 5: holding the target is not the way out
    if (misses < 3 || hitDone || closing) return;
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault();
    cancelTargetHold();
    holdStart = performance.now();
    const tick = (now) => {
      if (closing || hitDone || !holdStart) return;
      const pct = clamp(((now - holdStart) / HOLD_MS) * 100, 0, 100);
      targetEl.style.backgroundImage = `linear-gradient(90deg, rgba(0, 229, 255, 0.35) ${pct}%, transparent ${pct}%)`;
      if (pct >= 100) {
        cancelTargetHold();
        finishHit();
        return;
      }
      holdRaf = window.requestAnimationFrame(tick);
    };
    holdRaf = window.requestAnimationFrame(tick);
  }

  function onResetClick() {
    if (misses >= 3) {
      if (spring) spring.parentElement.style.opacity = "0";
      if (likeBody) Body.setStatic(likeBody, true);
      if (!likeEl.__cwPhysId) {
        likeEl.classList.add("is-flying");
        const b1 = bodyFromElement(likeEl, { restitution: 0.9, frictionAir: 0.008 });
        if (b1) {
          Body.setVelocity(b1, { x: rand(-14, 14), y: rand(-18, -8) });
          Body.setAngularVelocity(b1, rand(-0.25, 0.25));
        }
      }
      if (!resetBtn.__cwPhysId) {
        const b2 = bodyFromElement(resetBtn, { restitution: 0.9, frictionAir: 0.008 });
        if (b2) {
          Body.setVelocity(b2, { x: rand(-14, 14), y: rand(-18, -8) });
          Body.setAngularVelocity(b2, rand(-0.25, 0.25));
        }
      }
      return;
    }
    resetShot();
  }

  function onKeyDown(event) {
    if (event.key === "Escape" && !closing) {
      event.preventDefault();
      close("esc");
    }
  }

  function close(reason = "closed", closeOptions = {}) {
    if (closing) return;
    closing = true;
    running = false;
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = 0;
    if (resetTimer) window.clearTimeout(resetTimer);
    resetTimer = 0;
    window.clearInterval(idleTimer);
    idleTimer = 0;
    Events.off(engine);
    Engine.clear(engine);
    Composite.clear(engine.world, false, true);
    window.removeEventListener("keydown", onKeyDown, true);
    el.removeEventListener("pointerdown", markActive, true);
    window.removeEventListener("keydown", markActive, true);
    likeEl.removeEventListener("pointerdown", onPointerDown);
    likeEl.removeEventListener("pointermove", onPointerMove);
    likeEl.removeEventListener("pointerup", onPointerUp);
    likeEl.removeEventListener("pointercancel", onPointerUp);
    targetEl.removeEventListener("pointerdown", onTargetDown);
    targetEl.removeEventListener("pointerup", cancelTargetHold);
    targetEl.removeEventListener("pointerleave", cancelTargetHold);
    targetEl.removeEventListener("pointercancel", cancelTargetHold);
    cancelTargetHold();

    const finish = () => {
      targetTween?.kill();
      targetTween = null;
      resetTween?.kill();
      resetTween = null;
      likeTween?.kill();
      likeTween = null;
      el.remove();
      active = null;
      resolvePromise({ result: reason, misses, shots });
      if (closeOptions.callHit) options.onHit?.();
      if (closeOptions.callSkip) options.onSkip?.();
    };
    if (closeOptions.delay) window.setTimeout(finish, closeOptions.delay);
    else finish();
  }

  function loop(ts) {
    if (!running) return;
    if (!lastTs) lastTs = ts;
    const frame = Math.min(50, ts - lastTs);
    lastTs = ts;
    accumulator += frame;

    while (accumulator >= FIXED_STEP) {
      if (dragging && likeBody) {
        Body.setVelocity(likeBody, { x: 0, y: 0 });
      }
      if (flight && !flight.ended) applyFanWind();
      Engine.update(engine, FIXED_STEP);
      accumulator -= FIXED_STEP;
    }

    if (pendingHit) {
      pendingHit = false;
      finishHit();
      return;
    }

    if (flight && !flight.ended) {
      if (likeBody.speed < 0.34) flight.slowFrames += 1;
      else flight.slowFrames = 0;
      if (
        flight.slowFrames > 22 ||
        performance.now() - flight.startedAt > 4600 ||
        likeBody.position.y > height + 120
      ) {
        endShot(false);
      }
    }

    syncTargetBody();
    ensureCookieObstacle();
    syncLike();
    updateAim();
    if (running) rafId = window.requestAnimationFrame(loop);
  }

  Events.on(engine, "collisionStart", (event) => {
    if (hitDone || !flight || flight.ended) return;
    for (const pair of event.pairs) {
      const labels = [pair.bodyA.label, pair.bodyB.label];
      if (labels.includes("like") && labels.includes("target")) {
        flight.hit = true;
        pendingHit = true;
        break;
      }
    }
  });

  // Initial layout. Wait one frame so the rail/target have measurable widths.
  requestAnimationFrame(() => {
    if (!running) return;
    width = Math.max(320, stage.clientWidth);
    height = Math.max(280, stage.clientHeight);
    anchor = { x: clamp(width * 0.24, 110, width * 0.42), y: height - 96 };
    anchorEl.style.left = `${anchor.x}px`;
    anchorEl.style.top = `${anchor.y}px`;
    buildWorld();
    syncTargetBody();
    syncLike();

    targetTween = gsap.fromTo(
      targetEl,
      { x: 0 },
      {
        x: () => Math.max(0, rail.clientWidth - targetEl.offsetWidth),
        duration: 2.8,
        yoyo: true,
        repeat: -1,
        ease: "sine.inOut",
      },
    );

    likeEl.addEventListener("pointerdown", onPointerDown);
    likeEl.addEventListener("pointermove", onPointerMove);
    likeEl.addEventListener("pointerup", onPointerUp);
    likeEl.addEventListener("pointercancel", onPointerUp);
    targetEl.addEventListener("pointerdown", onTargetDown);
    targetEl.addEventListener("pointerup", cancelTargetHold);
    targetEl.addEventListener("pointerleave", cancelTargetHold);
    targetEl.addEventListener("pointercancel", cancelTargetHold);
    resetBtn.addEventListener("click", onResetClick);
    skipBtn.addEventListener("click", () => close("skip", { callSkip: true }));
    window.addEventListener("keydown", onKeyDown, true);

    // Screen 5: any click or keypress restarts the silence timer (mouse movement doesn't count)
    if (silenceMode) {
      el.addEventListener("pointerdown", markActive, true);
      window.addEventListener("keydown", markActive, true);
      idleTimer = window.setInterval(idleTick, 250);
    }

    if (prefersReducedMotion()) {
      noteEl.textContent = `${copy.catapult.instruction} ${copy.catapult.reduced}`;
    }
    if (document.querySelector("[data-fan]")) {
      noteEl.textContent = copy.catapult.fanObstacle;
    } else if (document.querySelector(".cw-cookie")) {
      noteEl.textContent = copy.catapult.cookieObstacle;
    }

    rafId = window.requestAnimationFrame(loop);
  });

  active = { el, promise, close, engine };
  return promise;
}

export function isCatapultOpen() {
  return Boolean(active);
}

export function closeCatapult(reason = "navigation") {
  active?.close?.(reason);
}

export default { open: openCatapult, close: closeCatapult, isOpen: isCatapultOpen };