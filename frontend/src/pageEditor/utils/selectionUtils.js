export const PAGE_EDITOR_CANVAS_SELECTION_ID = "__canvas__";

export const setSingleSelection = (id) => (id ? [id] : []);

export const toggleSelection = (currentIds, id) => {
  if (!id) return currentIds;
  const has = currentIds.includes(id);
  if (has) {
    return currentIds.filter((item) => item !== id);
  }
  return [...currentIds.filter((item) => item !== PAGE_EDITOR_CANVAS_SELECTION_ID), id];
};

export const normalizeMarqueeRect = (startPoint, endPoint) => {
  const left = Math.min(startPoint.x, endPoint.x);
  const top = Math.min(startPoint.y, endPoint.y);
  const right = Math.max(startPoint.x, endPoint.x);
  const bottom = Math.max(startPoint.y, endPoint.y);
  return {
    left,
    top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
    right,
    bottom,
  };
};

export const rectsIntersect = (a, b) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

export const applyMarqueeSelection = ({
  currentIds,
  hitIds,
  shiftKey,
}) => {
  if (!shiftKey) {
    return [...hitIds];
  }
  const next = [...currentIds.filter((id) => id !== PAGE_EDITOR_CANVAS_SELECTION_ID)];
  hitIds.forEach((id) => {
    const index = next.indexOf(id);
    if (index === -1) next.push(id);
    else next.splice(index, 1);
  });
  return next;
};

