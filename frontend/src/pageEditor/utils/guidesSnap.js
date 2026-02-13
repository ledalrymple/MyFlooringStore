const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const toNumber = (value, fallback = 0) => {
  const next = Number(value);
  return Number.isFinite(next) ? next : fallback;
};

const getBounds = (layout) => {
  const x = toNumber(layout?.x, 0);
  const y = toNumber(layout?.y, 0);
  const w = Math.max(24, toNumber(layout?.w, 24));
  const h = Math.max(24, toNumber(layout?.h, 24));
  return {
    left: x,
    right: x + w,
    centerX: x + w / 2,
    top: y,
    bottom: y + h,
    centerY: y + h / 2,
  };
};

const closestSnap = (target, candidates, threshold) => {
  let best = null;
  candidates.forEach((candidate) => {
    const delta = candidate - target;
    const distance = Math.abs(delta);
    if (distance > threshold) return;
    if (!best || distance < best.distance) {
      best = { candidate, delta, distance };
    }
  });
  return best;
};

export const resolveGuidesSnap = ({
  layout,
  movingElementId,
  mode = "drag",
  handle = "se",
  elements = [],
  breakpoint = "desktop",
  threshold = 6,
  canvasWidth = 2200,
  canvasHeight = 2200,
  minW = 24,
  minH = 24,
}) => {
  const nextLayout = {
    x: toNumber(layout?.x, 0),
    y: toNumber(layout?.y, 0),
    w: Math.max(minW, toNumber(layout?.w, minW)),
    h: Math.max(minH, toNumber(layout?.h, minH)),
  };
  const candidatesX = [];
  const candidatesY = [];

  elements.forEach((element) => {
    if (!element || element.id === movingElementId || element.locked || element.hidden) return;
    const sourceLayout = element.layout?.[breakpoint] || element.layout?.desktop || element.layout?.tablet || element.layout?.mobile;
    if (!sourceLayout) return;
    const bounds = getBounds(sourceLayout);
    candidatesX.push(bounds.left, bounds.centerX, bounds.right);
    candidatesY.push(bounds.top, bounds.centerY, bounds.bottom);
  });

  if (!candidatesX.length || !candidatesY.length) {
    return { layout: nextLayout, guides: [] };
  }

  const targetBounds = getBounds(nextLayout);
  const guides = [];

  const applyHorizontalSnap = (target, applyDelta) => {
    const snap = closestSnap(target, candidatesX, threshold);
    if (!snap) return;
    applyDelta(snap.delta);
    guides.push({ axis: "x", value: snap.candidate });
  };

  const applyVerticalSnap = (target, applyDelta) => {
    const snap = closestSnap(target, candidatesY, threshold);
    if (!snap) return;
    applyDelta(snap.delta);
    guides.push({ axis: "y", value: snap.candidate });
  };

  if (mode === "drag") {
    const leftSnap = closestSnap(targetBounds.left, candidatesX, threshold);
    const centerXSnap = closestSnap(targetBounds.centerX, candidatesX, threshold);
    const rightSnap = closestSnap(targetBounds.right, candidatesX, threshold);
    const xBest = [leftSnap, centerXSnap, rightSnap].filter(Boolean).sort((a, b) => a.distance - b.distance)[0];
    if (xBest) {
      nextLayout.x += xBest.delta;
      guides.push({ axis: "x", value: xBest.candidate });
    }

    const topSnap = closestSnap(targetBounds.top, candidatesY, threshold);
    const centerYSnap = closestSnap(targetBounds.centerY, candidatesY, threshold);
    const bottomSnap = closestSnap(targetBounds.bottom, candidatesY, threshold);
    const yBest = [topSnap, centerYSnap, bottomSnap].filter(Boolean).sort((a, b) => a.distance - b.distance)[0];
    if (yBest) {
      nextLayout.y += yBest.delta;
      guides.push({ axis: "y", value: yBest.candidate });
    }
  } else {
    if (handle.includes("e")) {
      applyHorizontalSnap(targetBounds.right, (delta) => {
        nextLayout.w = Math.max(minW, nextLayout.w + delta);
      });
    }
    if (handle.includes("w")) {
      applyHorizontalSnap(targetBounds.left, (delta) => {
        nextLayout.x += delta;
        nextLayout.w = Math.max(minW, nextLayout.w - delta);
      });
    }
    if (handle.includes("s")) {
      applyVerticalSnap(targetBounds.bottom, (delta) => {
        nextLayout.h = Math.max(minH, nextLayout.h + delta);
      });
    }
    if (handle.includes("n")) {
      applyVerticalSnap(targetBounds.top, (delta) => {
        nextLayout.y += delta;
        nextLayout.h = Math.max(minH, nextLayout.h - delta);
      });
    }
  }

  nextLayout.w = clamp(nextLayout.w, minW, canvasWidth);
  nextLayout.h = clamp(nextLayout.h, minH, canvasHeight);
  nextLayout.x = clamp(nextLayout.x, 0, Math.max(0, canvasWidth - nextLayout.w));
  nextLayout.y = clamp(nextLayout.y, 0, Math.max(0, canvasHeight - nextLayout.h));

  return {
    layout: nextLayout,
    guides,
  };
};
