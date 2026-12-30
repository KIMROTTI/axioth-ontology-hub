// One tab stop per map. Cycle every matching node, even those at identical coordinates.
export function stepNode(order: number[], current: number | null, key: string) {
  const at = current === null ? -1 : order.indexOf(current);
  if (key === 'ArrowRight' || key === 'ArrowDown') return order[(at + 1) % order.length];
  if (key === 'ArrowLeft' || key === 'ArrowUp') return order[at <= 0 ? order.length - 1 : at - 1];
}

// Reserve space for dots first, then labels in priority order. Index by horizontal band.
export function labelSpace(width: number, height: number) {
  type Rect = [number, number, number, number];
  const bands = new Map<number, Rect[]>();
  function reserve(x: number, y: number, w: number, h: number, dot = false) {
    const right = x + w, bottom = y + h;
    if (!dot && (x < 0 || right > width || y < 0 || bottom > height)) return false;
    const start = Math.floor(y / 20), end = Math.floor(bottom / 20);
    for (let i = start; !dot && i <= end; i++) {
      if (bands.get(i)?.some(([l, t, r, b]) => l < right && r > x && t < bottom && b > y)) return false;
    }
    const rect: Rect = [x, y, right, bottom];
    for (let i = start; i <= end; i++) {
      if (!bands.has(i)) bands.set(i, []);
      bands.get(i)!.push(rect);
    }
    return true;
  }
  return reserve;
}
