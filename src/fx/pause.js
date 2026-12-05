/**
 * Shared pause bus for overlays that temporarily freeze game timers.
 *
 * Overlays call pause(source) on open and resume(source) on close. The source
 * name is ref-counted so a rickroll opened over a cookie cannot accidentally
 * resume the game while the cookie is still blocking input.
 */

const sources = new Set();

function dispatch(paused) {
  window.dispatchEvent(
    new CustomEvent("cw:game-pause", {
      detail: { paused, sources: [...sources] },
    }),
  );
}

export function pause(source = "overlay") {
  const wasPaused = sources.size > 0;
  sources.add(source);
  if (!wasPaused) dispatch(true);
}

export function resume(source = "overlay") {
  if (!sources.delete(source)) return;
  if (sources.size === 0) dispatch(false);
}

export function isPaused() {
  return sources.size > 0;
}

export function pauseSources() {
  return [...sources];
}
