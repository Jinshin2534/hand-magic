import { describe, it, expect } from 'vitest';
import { Gesture } from '../../src/lib/gesture.js';
import { Element, gestureToElement, createCaster } from '../../src/lib/elements.js';

describe('gestureToElement', () => {
  it('形→属性の対応', () => {
    expect(gestureToElement(Gesture.PAR)).toBe(Element.FIRE);
    expect(gestureToElement(Gesture.CHOKI)).toBe(Element.LIGHTNING);
    expect(gestureToElement(Gesture.GU)).toBe(Element.FROST);
    expect(gestureToElement(Gesture.NONE)).toBe(Element.NONE);
  });
});

describe('createCaster: 炎', () => {
  it('パーの間は stream を出し続ける', () => {
    const up = createCaster();
    const i = up(Gesture.PAR, { speed: 0.1, forward: 0 }, 0.016);
    expect(i.element).toBe(Element.FIRE);
    expect(i.action).toBe('stream');
    expect(i.power).toBeGreaterThan(0);
  });
});

describe('createCaster: 雷', () => {
  it('lightningInterval ごとに burst（連続フレームでは間引かれる）', () => {
    const up = createCaster({ lightningInterval: 0.1 });
    const a = up(Gesture.CHOKI, { speed: 0 }, 0.05); // 0.05 < 0.1 → まだ
    const b = up(Gesture.CHOKI, { speed: 0 }, 0.06); // 累計0.11 → burst
    expect(a.action).toBe('none');
    expect(b.action).toBe('burst');
    expect(b.element).toBe(Element.LIGHTNING);
  });
});

describe('createCaster: 氷', () => {
  it('溜め不足や前方突き無しでは発射しない', () => {
    const up = createCaster({ thrustThreshold: 0.04 });
    const i = up(Gesture.GU, { speed: 0, forward: 0 }, 0.3); // charge=0.3だが forward=0
    expect(i.action).toBe('none');
  });
  it('溜め＋前方突きで burst、その後クールダウン中は出ない', () => {
    const up = createCaster({ thrustThreshold: 0.04, cooldown: 0.5 });
    up(Gesture.GU, { forward: 0 }, 0.3);                       // charge=0.3
    const fire = up(Gesture.GU, { forward: 0.1 }, 0.016);      // 突き → burst
    expect(fire.action).toBe('burst');
    expect(fire.element).toBe(Element.FROST);
    const blocked = up(Gesture.GU, { forward: 0.1 }, 0.016);   // cooldown中
    expect(blocked.action).toBe('none');
  });
});
