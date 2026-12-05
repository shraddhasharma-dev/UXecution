/**
 * Pure gaze math for Deep Chrome's iris.
 *
 * The iris is clamped inside the eye's real geometry, so the mascot can only
 * look at points that are actually reachable inside the rendered eye.
 */

export function gazeOffset({ eyeRect, irisRect, target, reachDistance = 220, padding = 5 }) {
  if (!eyeRect || !irisRect || !target) return { x: 0, y: 0, distance: 0 };

  const centerX = eyeRect.left + eyeRect.width / 2;
  const centerY = eyeRect.top + eyeRect.height / 2;
  const dx = Number(target.x) - centerX;
  const dy = Number(target.y) - centerY;
  const distance = Math.hypot(dx, dy);
  if (!Number.isFinite(distance) || distance < 1) return { x: 0, y: 0, distance: 0 };

  const maxX = Math.max(0, (eyeRect.width - irisRect.width) / 2 - padding);
  const maxY = Math.max(0, (eyeRect.height - irisRect.height) / 2 - padding);
  const reach = Math.min(1, distance / reachDistance);

  return {
    x: (dx / distance) * maxX * reach,
    y: (dy / distance) * maxY * reach,
    distance,
    maxX,
    maxY,
  };
}

export function targetCenter(el) {
  if (!el?.getBoundingClientRect) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return null;
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}
