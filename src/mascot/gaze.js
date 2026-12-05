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

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function overlapArea(a, b) {
  const width = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const height = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return width * height;
}

/**
 * Pick where the roaming eye should sit so it is fully on screen, close to the
 * thing it is watching, and does not cover that thing when there is room.
 */
export function roamPosition({ targetRect, viewport, size, padding = 12, gap = 18 }) {
  if (!targetRect || !viewport || !size) return { x: padding, y: padding, side: "home" };

  const maxX = Math.max(padding, viewport.width - size.width - padding);
  const maxY = Math.max(padding, viewport.height - size.height - padding);
  const targetWidth = targetRect.width ?? Math.max(0, targetRect.right - targetRect.left);
  const targetHeight = targetRect.height ?? Math.max(0, targetRect.bottom - targetRect.top);
  const targetCenterX = targetRect.left + targetWidth / 2;
  const targetCenterY = targetRect.top + targetHeight / 2;

  const raw = [
    {
      side: "left",
      x: targetRect.left - size.width - gap,
      y: targetCenterY - size.height / 2,
    },
    {
      side: "right",
      x: targetRect.right + gap,
      y: targetCenterY - size.height / 2,
    },
    {
      side: "above",
      x: targetCenterX - size.width / 2,
      y: targetRect.top - size.height - gap,
    },
    {
      side: "below",
      x: targetCenterX - size.width / 2,
      y: targetRect.bottom + gap,
    },
  ];

  const candidates = raw.map((candidate) => {
    const x = clamp(candidate.x, padding, maxX);
    const y = clamp(candidate.y, padding, maxY);
    const rect = { left: x, top: y, right: x + size.width, bottom: y + size.height };
    const overlap = overlapArea(rect, targetRect);
    const distance = Math.hypot(
      x + size.width / 2 - targetCenterX,
      y + size.height / 2 - targetCenterY,
    );
    return { ...candidate, x, y, overlap, distance, score: overlap * 200 + distance };
  });

  candidates.sort((a, b) => a.score - b.score);
  return candidates[0];
}

export function targetCenter(el) {
  if (!el?.getBoundingClientRect) return null;
  const rect = el.getBoundingClientRect();
  if (rect.width < 1 || rect.height < 1) return null;
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}
