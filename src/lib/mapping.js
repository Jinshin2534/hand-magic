export function mirrorX(nx) { return 1 - nx; }

export function toScreen(landmark, width, height) {
  return { x: mirrorX(landmark.x) * width, y: landmark.y * height };
}

export function toNDC(landmark) {
  return { x: mirrorX(landmark.x) * 2 - 1, y: -(landmark.y * 2 - 1) };
}

export function smooth(prev, next, alpha = 0.4) {
  if (!prev) return { x: next.x, y: next.y, z: next.z ?? 0 };
  return {
    x: prev.x + (next.x - prev.x) * alpha,
    y: prev.y + (next.y - prev.y) * alpha,
    z: (prev.z ?? 0) + ((next.z ?? 0) - (prev.z ?? 0)) * alpha,
  };
}
