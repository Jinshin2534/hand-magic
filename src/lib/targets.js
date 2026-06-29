import { Element } from './elements.js';

export const TargetState = { NORMAL: 'normal', BURNING: 'burning', FROZEN: 'frozen', BROKEN: 'broken' };

let nextId = 1;

export function spawnTarget(rng = Math.random) {
  return {
    id: nextId++,
    pos: { x: (rng() * 2 - 1) * 4, y: (rng() * 2 - 1) * 2.5 + 0.5, z: -3 - rng() * 3 },
    vel: { x: (rng() * 2 - 1) * 0.2, y: (rng() * 2 - 1) * 0.1, z: 0 },
    state: TargetState.NORMAL,
    heat: 0, freeze: 0, hp: 1,
  };
}

export function createField({ count = 8, rng = Math.random } = {}) {
  const targets = [];
  for (let i = 0; i < count; i++) targets.push(spawnTarget(rng));
  return { targets, count, rng };
}

export function updateField(field, dt, hits = []) {
  const events = [];
  const byId = new Map(field.targets.map((t) => [t.id, t]));

  for (const h of hits) {
    const t = byId.get(h.id);
    if (!t || t.state === TargetState.BROKEN) continue;
    const power = h.power ?? 1;

    if (h.element === Element.FIRE) {
      if (t.state === TargetState.FROZEN) { t.state = TargetState.NORMAL; t.freeze = 0; continue; } // 解凍
      t.heat += power * dt * 1.5;
      t.state = TargetState.BURNING;
      if (t.heat >= 1) { t.state = TargetState.BROKEN; events.push({ type: 'shatter', cause: 'FIRE', pos: { ...t.pos } }); }
    } else if (h.element === Element.LIGHTNING) {
      t.hp -= 0.5;
      if (t.hp <= 0) { t.state = TargetState.BROKEN; events.push({ type: 'shatter', cause: 'LIGHTNING', pos: { ...t.pos } }); }
      else events.push({ type: 'spark', pos: { ...t.pos } });
    } else if (h.element === Element.FROST) {
      if (t.state === TargetState.FROZEN) { t.state = TargetState.BROKEN; events.push({ type: 'shatter', cause: 'FROST', pos: { ...t.pos } }); }
      else { t.state = TargetState.FROZEN; t.freeze = 1; events.push({ type: 'freeze', pos: { ...t.pos } }); }
      if (h.push) { t.vel.x += h.push.x * power * 2; t.vel.y += h.push.y * power * 2; t.vel.z += h.push.z * power * 2; }
    }
  }

  for (const t of field.targets) {
    if (t.state === TargetState.BROKEN) continue;
    const slow = t.state === TargetState.FROZEN ? 0.2 : 1;
    t.pos.x += t.vel.x * dt * slow; t.pos.y += t.vel.y * dt * slow; t.pos.z += t.vel.z * dt * slow;
    if (t.pos.x > 5) t.vel.x = -Math.abs(t.vel.x);
    if (t.pos.x < -5) t.vel.x = Math.abs(t.vel.x);
    if (t.pos.y > 3.5) t.vel.y = -Math.abs(t.vel.y);
    if (t.pos.y < -1.5) t.vel.y = Math.abs(t.vel.y);
  }

  const alive = field.targets.filter((t) => t.state !== TargetState.BROKEN);
  while (alive.length < field.count) {
    const n = spawnTarget(field.rng);
    alive.push(n);
    events.push({ type: 'spawn', id: n.id });
  }
  field.targets = alive;
  return events;
}
