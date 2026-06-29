import { describe, it, expect } from 'vitest';
import { computeFrame } from '../../src/lib/pipeline.js';
import { createField } from '../../src/lib/targets.js';
import { createCaster, Element } from '../../src/lib/elements.js';
import { TargetState } from '../../src/lib/targets.js';
import { HANDS } from '../helpers/hands.js';

function rng32(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// 指先を原点・正面に向ける単純な deps
const deps = {
  unproject: () => ({ x: 0, y: 0, z: 0 }),
  handDir: () => ({ x: 0, y: 0, z: -1 }),
  motion: () => ({ speed: 0.1, forward: 0 }),
  fingertipIndex: 8,
};

describe('computeFrame', () => {
  it('パーの手が正面の的を炎で加熱する', () => {
    const field = createField({ count: 1, rng: rng32(7) });
    field.targets[0].pos = { x: 0, y: 0, z: -2 }; // 正面・範囲内に固定
    const hands = [{ landmarks: HANDS.par(), caster: createCaster() }];
    const out = computeFrame(hands, field, 0.1, deps);
    expect(out.hands[0].element).toBe(Element.FIRE);
    expect(out.hits.some((h) => h.element === Element.FIRE)).toBe(true);
    expect(field.targets[0].state).toBe(TargetState.BURNING);
  });

  it('手が無ければ何も起きない', () => {
    const field = createField({ count: 2, rng: rng32(8) });
    const out = computeFrame([], field, 0.1, deps);
    expect(out.hits).toHaveLength(0);
  });
});
