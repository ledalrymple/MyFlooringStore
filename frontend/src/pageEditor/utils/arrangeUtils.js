const average = (values) => {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
};

const sortByAxis = (items, axis) =>
  [...items].sort((a, b) =>
    axis === "x" ? a.layout.x - b.layout.x : a.layout.y - b.layout.y
  );

export const alignSelectionLayouts = (items, mode) => {
  if (!Array.isArray(items) || items.length < 2) return null;
  const nextById = {};
  const left = Math.min(...items.map((item) => item.layout.x));
  const right = Math.max(...items.map((item) => item.layout.x + item.layout.w));
  const top = Math.min(...items.map((item) => item.layout.y));
  const bottom = Math.max(...items.map((item) => item.layout.y + item.layout.h));
  const centerX = average(items.map((item) => item.layout.x + item.layout.w / 2));
  const centerY = average(items.map((item) => item.layout.y + item.layout.h / 2));

  items.forEach((item) => {
    const layout = { ...item.layout };
    if (mode === "left") layout.x = left;
    if (mode === "center") layout.x = centerX - layout.w / 2;
    if (mode === "right") layout.x = right - layout.w;
    if (mode === "top") layout.y = top;
    if (mode === "middle") layout.y = centerY - layout.h / 2;
    if (mode === "bottom") layout.y = bottom - layout.h;
    nextById[item.id] = layout;
  });

  return nextById;
};

export const distributeSelectionLayouts = (items, axis) => {
  if (!Array.isArray(items) || items.length < 3) return null;
  const sorted = sortByAxis(items, axis);
  const isHorizontal = axis === "x";
  const start = isHorizontal ? sorted[0].layout.x : sorted[0].layout.y;
  const endSource = sorted[sorted.length - 1].layout;
  const end = isHorizontal
    ? endSource.x + endSource.w
    : endSource.y + endSource.h;
  const totalSize = sorted.reduce(
    (sum, item) => sum + (isHorizontal ? item.layout.w : item.layout.h),
    0
  );
  const space = end - start - totalSize;
  const gap = space / (sorted.length - 1);

  let cursor = start;
  const nextById = {};
  sorted.forEach((item) => {
    const layout = { ...item.layout };
    if (isHorizontal) {
      layout.x = cursor;
      cursor += layout.w + gap;
    } else {
      layout.y = cursor;
      cursor += layout.h + gap;
    }
    nextById[item.id] = layout;
  });
  return nextById;
};

