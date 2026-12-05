import Matter from "matter-js";
import { gsap } from "gsap";
import { copy, fill, pick } from "../copy.js";
import { DeepChrome } from "../mascot.js";
import { hit, toast } from "../hud.js";
import { prefersReducedMotion } from "./text.js";

/**
 * CONSENT CATAPULT
 *
 * A Matter.js slingshot: drag the Like button back from its elastic anchor,
 * release, and hit the sliding rook sensor. The overlay owns its own engine and
 * tears it down on close, so nothing keeps simulating after unmount.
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
            <span class="cw-catapult__rook">♜</span>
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

  const engine = Engine.create({ enableSleeping: false });
  engine.gravity.y = 1;
  engine.gravity.scale = 0.001;

  let width = Math.max(320, stage.clientWidth);
  let height = Math.max(280, stage.clientHeight);
  let anchor = { x: clamp(width * 0.17, 84, width * 0.4), y: height - 78 };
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
  let bodyCount = 0;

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
      Bodies.rectangle(width / 2, -20, width + 160, 40, wallOpts),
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
    const w = likeEl.offsetWidth || 76;
    const h = likeEl.offsetHeight || 76;
    likeEl.style.transform = `translate3d(${(likeBody.position.x - w / 2).toFixed(1)}px, ${
      likeBody.position.y - h / 2
    }px, 0) rotate(${likeBody.angle.toFixed(3)}rad)`;
    likeEl.classList.toggle("is-flying", Boolean(flight));

    if (spring) {
      const showSpring = Boolean(dragging) || (!flight && !hitDone);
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

  function setMissUi() {
    if (missEl) missEl.textContent = String(misses);
    if (shotEl) shotEl.textContent = String(shots);
    if (misses >= 3) {
      aimSvg.style.display = "block";
      aimNote.hidden = false;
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

  function endShot(hit) {
    if (!flight || flight.ended) return;
    flight.ended = true;
    targetTween?.pause();
    if (!hit) {
      misses += 1;
      setMissUi();
      chatBurst(el, copy.catapult.jeers, targetEl);
      DeepChrome.say(pick(copy.catapult.missLines), { duration: 3200, mood: "smug" });
      if (misses % 3 === 0) hit(1, "catapult miss");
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
      x: clamp(dx * 0.085, -18, 18),
      y: clamp(dy * 0.085, -18, 18),
    });
    Body.setAngularVelocity(likeBody, rand(-0.12, 0.12));
    shots += 1;
    if (shotEl) shotEl.textContent = String(shots);
    flight = { startedAt: performance.now(), slowFrames: 0, hit: false, ended: false };
    targetTween?.pause();
    likeEl.classList.add("is-flying");
  }

  function onPointerDown(event) {
    if (flight || hitDone || closing) return;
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
    const x = clamp(anchor.x + dx * scale, 24, width - 24);
    const y = clamp(anchor.y + dy * scale, 24, height - 24);
    Body.setPosition(likeBody, { x, y });
    Body.setVelocity(likeBody, { x: 0, y: 0 });
  }

  function onPointerUp(event) {
    if (!dragging || dragging.id !== event.pointerId) return;
    launch();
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
    Events.off(engine);
    Engine.clear(engine);
    Composite.clear(engine.world, false, true);
    window.removeEventListener("keydown", onKeyDown, true);
    likeEl.removeEventListener("pointerdown", onPointerDown);
    likeEl.removeEventListener("pointermove", onPointerMove);
    likeEl.removeEventListener("pointerup", onPointerUp);
    likeEl.removeEventListener("pointercancel", onPointerUp);

    const finish = () => {
      targetTween?.kill();
      targetTween = null;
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
    anchor = { x: clamp(width * 0.17, 84, width * 0.4), y: height - 78 };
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
    resetBtn.addEventListener("click", resetShot);
    skipBtn.addEventListener("click", () => close("skip", { callSkip: true }));
    window.addEventListener("keydown", onKeyDown, true);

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
