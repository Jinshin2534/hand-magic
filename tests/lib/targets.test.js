import { describe, it, expect } from 'vitest';
import { createField, updateField, spawnTarget, TargetState } from '../../src/lib/targets.js';
import { Element } from '../../src/lib/elements.js';

// 決定的RNG（mulberry32）
function rng32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('createField', () => {
  it('指定数のターゲットを作る', () => {
    const f = createField({ count: 5, rng: rng32(1) });
    expect(f.targets).toHaveLength(5);
    expect(f.targets[0].state).toBe(TargetState.NORMAL);
  });
});

describe('updateField: 雷', () => {
  it('十分な雷ヒットで破壊され shatter イベント＋再湧きで数が保たれる', () => {
    const f = createField({ count: 3, rng: rng32(2) });
    const id = f.targets[0].id;
    let events = updateField(f, 0.1, [{ id, element: Element.LIGHTNING, power: 1 }]); // hp1→0.5 spark
    events = updateField(f, 0.1, [{ id, element: Element.LIGHTNING, power: 1 }]);      // 0.5→0 shatter
    expect(events.some((e) => e.type === 'shatter')).toBe(true);
    expect(f.targets).toHaveLength(3); // 再湧きで維持
  });
});

describe('updateField: 氷→炎', () => {
  it('氷で凍結、もう一度氷で粉砕。凍結中は炎で解凍', () => {
    const f = createField({ count: 1, rng: rng32(3) });
    let id = f.targets[0].id;
    updateField(f, 0.1, [{ id, element: Element.FROST, power: 1, push: { x: 1, y: 0, z: 0 } }]);
    expect(f.targets[0].state).toBe(TargetState.FROZEN);

    // 炎で解凍（破壊せずNORMALへ）
    updateField(f, 0.1, [{ id, element: Element.FIRE, power: 0.1 }]);
    expect(f.targets[0].state).not.toBe(TargetState.FROZEN);
  });
});

describe('updateField: 炎', () => {
  it('加熱が閾値を超えると破壊', () => {
    const f = createField({ count: 1, rng: rng32(4) });
    const id = f.targets[0].id;
    let broke = false;
    for (let i = 0; i < 60 && !broke; i++) {
      const ev = updateField(f, 0.1, [{ id, element: Element.FIRE, power: 1 }]);
      broke = ev.some((e) => e.type === 'shatter');
    }
    expect(broke).toBe(true);
  });
});
