export function calculateSquareFeet(width = 0, length = 0) {
  const w = Number(width) || 0;
  const l = Number(length) || 0;
  return Math.max(0, w * l);
}

export function calculateTotalWithWaste(squareFeet = 0, wastePercent = 10) {
  const waste = Number(wastePercent) || 0;
  return Math.max(0, squareFeet * (1 + waste / 100));
}
