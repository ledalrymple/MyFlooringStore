const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const clampZoom = (value, min = 50, max = 200) => {
  const next = Number(value);
  const fallback = 100;
  return clamp(Number.isFinite(next) ? next : fallback, min, max);
};

export const zoomToScale = (zoom) => clampZoom(zoom) / 100;

export const clientToCanvasPoint = ({
  clientX,
  clientY,
  viewportRect,
  zoom,
  panX = 0,
  panY = 0,
}) => {
  const scale = zoomToScale(zoom);
  const left = Number(viewportRect?.left) || 0;
  const top = Number(viewportRect?.top) || 0;
  return {
    x: (clientX - left - panX) / scale,
    y: (clientY - top - panY) / scale,
  };
};

export const getPanForZoomAroundPoint = ({
  clientX,
  clientY,
  viewportRect,
  currentZoom,
  nextZoom,
  panX = 0,
  panY = 0,
}) => {
  const point = clientToCanvasPoint({
    clientX,
    clientY,
    viewportRect,
    zoom: currentZoom,
    panX,
    panY,
  });
  const nextScale = zoomToScale(nextZoom);
  const left = Number(viewportRect?.left) || 0;
  const top = Number(viewportRect?.top) || 0;
  return {
    panX: clientX - left - point.x * nextScale,
    panY: clientY - top - point.y * nextScale,
  };
};
