function sub(a, b) { return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z }; }
function len(v) { return Math.hypot(v.x, v.y, v.z); }
function dot(a, b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
function norm(v) { const l = len(v) || 1; return { x: v.x / l, y: v.y / l, z: v.z / l }; }

export function coneHits(origin, dir, targets, { range = 6, halfAngleRad = 0.5 } = {}) {
  const d = norm(dir);
  const cosLimit = Math.cos(halfAngleRad);
  const out = [];
  for (const t of targets) {
    const v = sub(t.pos, origin);
    const dist = len(v);
    if (dist > range || dist < 1e-4) continue;
    if (dot(norm(v), d) >= cosLimit) out.push({ id: t.id, dist });
  }
  return out;
}

export function chainHits(origin, targets, { range = 8, chainRadius = 2.5, maxChain = 4 } = {}) {
  const inRange = targets.filter((t) => len(sub(t.pos, origin)) <= range);
  if (!inRange.length) return [];
  inRange.sort((a, b) => len(sub(a.pos, origin)) - len(sub(b.pos, origin)));
  const chain = [inRange[0]];
  const used = new Set([inRange[0].id]);
  while (chain.length < maxChain) {
    const last = chain[chain.length - 1];
    let next = null, best = Infinity;
    for (const t of targets) {
      if (used.has(t.id)) continue;
      const dd = len(sub(t.pos, last.pos));
      if (dd <= chainRadius && dd < best) { best = dd; next = t; }
    }
    if (!next) break;
    chain.push(next); used.add(next.id);
  }
  return chain.map((t) => ({ id: t.id }));
}

export function radiusHits(origin, targets, radius) {
  const out = [];
  for (const t of targets) {
    const v = sub(t.pos, origin);
    const d = len(v);
    if (d <= radius) out.push({ id: t.id, dist: d, push: norm(v) });
  }
  return out;
}
