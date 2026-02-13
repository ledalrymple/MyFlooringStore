const toIdSet = (ids) => new Set((Array.isArray(ids) ? ids : []).filter(Boolean));

const idsMatch = (left, right) =>
  left.length === right.length && left.every((item, index) => item === right[index]);

export const getLayerDisplayName = (element, fallbackIndex = 0) => {
  const explicit = typeof element?.displayName === "string" ? element.displayName.trim() : "";
  if (explicit) return explicit;
  const type = typeof element?.type === "string" && element.type.trim() ? element.type.trim() : "element";
  return `${type} ${fallbackIndex + 1}`;
};

export const reorderElementByDrop = (elements, dragId, overId, position = "after") => {
  const list = Array.isArray(elements) ? [...elements] : [];
  if (!dragId || !overId || dragId === overId) return list;
  const fromIndex = list.findIndex((item) => item?.id === dragId);
  const overIndex = list.findIndex((item) => item?.id === overId);
  if (fromIndex < 0 || overIndex < 0) return list;

  const [moved] = list.splice(fromIndex, 1);
  let insertAt = overIndex;
  if (fromIndex < overIndex) {
    insertAt -= 1;
  }
  if (position !== "before") {
    insertAt += 1;
  }
  insertAt = Math.max(0, Math.min(list.length, insertAt));
  list.splice(insertAt, 0, moved);
  return list;
};

export const bringSelectionForward = (elements, selectedIds) => {
  const list = Array.isArray(elements) ? [...elements] : [];
  const selected = toIdSet(selectedIds);
  if (!selected.size) return list;
  for (let index = list.length - 2; index >= 0; index -= 1) {
    const current = list[index];
    const next = list[index + 1];
    if (!selected.has(current?.id) || selected.has(next?.id)) continue;
    list[index] = next;
    list[index + 1] = current;
  }
  return list;
};

export const bringSelectionBackward = (elements, selectedIds) => {
  const list = Array.isArray(elements) ? [...elements] : [];
  const selected = toIdSet(selectedIds);
  if (!selected.size) return list;
  for (let index = 1; index < list.length; index += 1) {
    const current = list[index];
    const prev = list[index - 1];
    if (!selected.has(current?.id) || selected.has(prev?.id)) continue;
    list[index] = prev;
    list[index - 1] = current;
  }
  return list;
};

export const sendSelectionToFront = (elements, selectedIds) => {
  const list = Array.isArray(elements) ? [...elements] : [];
  const selected = toIdSet(selectedIds);
  if (!selected.size) return list;
  const leading = list.filter((item) => !selected.has(item?.id));
  const trailing = list.filter((item) => selected.has(item?.id));
  const next = [...leading, ...trailing];
  return idsMatch(
    list.map((item) => item?.id),
    next.map((item) => item?.id)
  )
    ? list
    : next;
};

export const sendSelectionToBack = (elements, selectedIds) => {
  const list = Array.isArray(elements) ? [...elements] : [];
  const selected = toIdSet(selectedIds);
  if (!selected.size) return list;
  const leading = list.filter((item) => selected.has(item?.id));
  const trailing = list.filter((item) => !selected.has(item?.id));
  const next = [...leading, ...trailing];
  return idsMatch(
    list.map((item) => item?.id),
    next.map((item) => item?.id)
  )
    ? list
    : next;
};
