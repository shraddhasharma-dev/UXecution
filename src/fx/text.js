import { gsap } from "gsap";

const GLYPHS = "!<>-_\\/[]{}—=+*^?#________";

export function prefersReducedMotion() {
  return Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

/**
 * Scramble a string into place. Used by Deep Chrome and the HUD.
 * Sets the final text immediately when reduced motion is requested.
 */
export function scrambleText(el, text, options = {}) {
  if (!el) return null;
  const finalText = String(text ?? "");
  const { duration = 0.42, glyphs = GLYPHS, onComplete } = options;

  if (prefersReducedMotion() || duration <= 0) {
    el.textContent = finalText;
    onComplete?.();
    return null;
  }

  const length = finalText.length;
  const state = { progress: 0 };
  const previous = el.textContent;

  return gsap.to(state, {
    progress: 1,
    duration,
    ease: "none",
    onUpdate() {
      const revealed = Math.floor(state.progress * length);
      let out = "";
      for (let i = 0; i < length; i += 1) {
        if (i < revealed) out += finalText[i];
        else if (finalText[i] === " ") out += " ";
        else out += glyphs[Math.floor(Math.random() * glyphs.length)];
      }
      el.textContent = out;
    },
    onComplete() {
      el.textContent = finalText;
      el.classList.add("is-scrambled");
      onComplete?.();
      // Keep the class briefly so CSS can style the settle, then clean up.
      window.setTimeout(() => el.classList.remove("is-scrambled"), 220);
    },
    onInterrupt() {
      el.textContent = previous || finalText;
    },
    overwrite: "auto",
  });
}

/** A short glitchy jolt for a DOM element. */
export function glitchPulse(el, options = {}) {
  if (!el || prefersReducedMotion()) return null;
  const { distance = 3, duration = 0.28, repeat = 2 } = options;
  const tl = gsap.timeline();
  for (let i = 0; i < repeat; i += 1) {
    tl.to(el, {
      x: gsap.utils.random(-distance, distance),
      y: gsap.utils.random(-distance / 2, distance / 2),
      duration: duration / (repeat * 2),
      ease: "steps(2)",
    });
  }
  tl.to(el, { x: 0, y: 0, duration: 0.12, ease: "power2.out" });
  return tl;
}

/** Tiny helper for screen titles. */
export function scrambleTitle(el, text, options = {}) {
  return scrambleText(el, text, { duration: 0.55, ...options });
}
